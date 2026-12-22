using UnityEngine;

// The people of Tools/campus-people.mjs (`crowd` in Life.json), the traffic lights and the ball.
// Tools/preview-crowd.js does the same on the web page: everything is a function of the time, so both
// show the same scene. The people outdoors are one mesh with colours in its vertices (one draw call), and so
// are the people of every room, which are only there for someone near it.
public partial class CampusTour
{
    [System.Serializable] class Held { public int part; public float[] at,size; public string color; }
    [System.Serializable] class Person {
        public string act,look;       // walk, cross, stay, chase; coat,thigh,shin,hair,bag
        public int kind;              // set of 48 poses
        public int room;              // 0 outdoors, n = rooms[n-1]
        public float[] path,at;       // x,y,z of every point; the place of `stay`
        public float speed,phase,yaw,rate,stop,wait,delay,dash,period,shift,lag,x,z;
        public bool fair;             // only in fair weather
        public Held[] hold;
        [System.NonSerialized] public float[] dist;
        [System.NonSerialized] public int first,bits;
        [System.NonSerialized] public bool bag,gone;
    }
    [System.Serializable] class Ball { public float x,y,z,w,d,rate,size; }
    [System.Serializable] class Lamp { public int axis; public string who,color; public float[] at,size; }
    [System.Serializable] class Signals { public float period; public float[] walk,car; public Lamp[] lamps; }
    [System.Serializable] class Box { public float[] at,size; public string color; }
    [System.Serializable] class Room { public string name; public float x,y,z,w,d,far; }
    class Crew { public Mesh mesh; public Vector3[] points,normals; public MeshRenderer view; public Room room; public System.Collections.Generic.List<int> who=new System.Collections.Generic.List<int>(); public int bits; }
    struct Stand { public Vector3 at; public float yaw,rate,size; public int kind; }

    const int Corners=24;            // of one box
    const float CrowdRange=260;      // m; PeopleRange in the light mode
    Crew[] crews;
    Vector3[] crewPoints,crewNormals; // of the crew that is being moved
    static Vector3[] boxPoints,boxNormals;
    Transform football;
    MeshRenderer[] lampFaces;
    Material[] lampPaint;            // g on, g off, y on, y off, r on, r off
    float crowdTime=-1;

    static float Wrap(float a,float b){ return Mathf.Repeat(a,b); }
    static Vector3 Triple(float[] v){ return new Vector3(v[0],v[1],v[2]); }

    static int[] BoxShape(){
        boxPoints=new Vector3[Corners];boxNormals=new Vector3[Corners];
        var order=new int[36];
        for(int f=0;f<6;f++){
            int a=f/2;float s=f%2==0?1:-1;
            Vector3 n=Vector3.zero,u=Vector3.zero,v=Vector3.zero;
            n[a]=s;u[(a+1)%3]=1;v[(a+2)%3]=1;
            for(int k=0;k<4;k++){
                boxPoints[f*4+k]=(n+(k==1||k==2?u:-u)+(k>1?v:-v))*.5f;
                boxNormals[f*4+k]=n;
            }
            int o=f*6,c=f*4;bool front=s>0;
            order[o]=c;order[o+1]=c+(front?1:2);order[o+2]=c+(front?2:1);
            order[o+3]=c;order[o+4]=c+(front?2:3);order[o+5]=c+(front?3:2);
        }
        return order;
    }
    // Puts box number `n` of the crowd mesh in its place.
    void SetBox(int n,Vector3 at,Quaternion turn,Vector3 size){
        Vector3 x=turn*Vector3.right,y=turn*Vector3.up,z=turn*Vector3.forward;
        int o=n*Corners;
        for(int k=0;k<Corners;k++){
            Vector3 p=boxPoints[k],m=boxNormals[k];
            crewPoints[o+k]=at+x*(p.x*size.x)+y*(p.y*size.y)+z*(p.z*size.z);
            crewNormals[o+k]=x*m.x+y*m.y+z*m.z;
        }
    }

    void SetupCrowd(Transform root){
        if(life.crowd==null||life.crowd.Length==0)return;
        // the finish of the campus: it knows the light maps, the weather and the shadow of the sun
        Material finish=null;
        foreach(var r in transform.parent.GetComponentsInChildren<MeshRenderer>())
            if(r.sharedMaterial&&r.sharedMaterial.shader.name=="Campus/Baked"){finish=new Material(r.sharedMaterial);break;}
        if(finish==null)return;
        finish.name="People";
        finish.mainTexture=null;finish.SetTexture("_BumpMap",null);
        finish.SetVector("_Tint",Vector4.one);finish.SetVector("_Glow",Vector4.zero);
        finish.SetFloat("_GlowMap",0);finish.SetFloat("_Metallic",0);finish.SetFloat("_Glossiness",.15f);finish.SetFloat("_Vertex",1);finish.SetFloat("_Person",1);

        int limbs=life.shapes.Length,rooms=life.rooms==null?0:life.rooms.Length;
        crews=new Crew[rooms+1];
        for(int i=0;i<=rooms;i++)crews[i]=new Crew{room=i>0?life.rooms[i-1]:null};
        for(int n=0;n<life.crowd.Length;n++){
            var e=life.crowd[n];var crew=crews[e.room];crew.who.Add(n);
            e.first=crew.bits;e.bits=limbs+(e.hold==null?0:e.hold.Length);crew.bits+=e.bits;
            if(e.path==null||e.path.Length<6)continue;
            e.dist=new float[e.path.Length/3];
            for(int i=1;i<e.dist.Length;i++){
                float dx=e.path[i*3]-e.path[i*3-3],dz=e.path[i*3+2]-e.path[i*3-1];
                e.dist[i]=e.dist[i-1]+Mathf.Sqrt(dx*dx+dz*dz);
            }
        }
        var order=BoxShape();
        foreach(var crew in crews)Build(crew,root,finish,order);

        if(life.ball!=null&&life.ball.size>0)football=Show("ボール",root,Globe(life.ball.size/2),Paint("ffffff")).transform;

        if(life.signal==null||life.signal.lamps==null)return;
        lampPaint=new Material[6];
        string[] shine={"22f0b0","06231b","ffc21f","2a1e05","ff3524","2a0806"};
        for(int i=0;i<6;i++){
            var m=lampPaint[i]=new Material(finish);Color c;ColorUtility.TryParseHtmlString("#"+shine[i],out c);c=c.linear;
            m.name="Lamp";m.SetFloat("_Vertex",0);m.SetVector("_Tint",Vector4.zero);m.SetVector("_Glow",new Vector4(c.r,c.g,c.b,0));
        }
        lampFaces=new MeshRenderer[life.signal.lamps.Length];
        for(int i=0;i<lampFaces.Length;i++){
            var l=life.signal.lamps[i];
            lampFaces[i]=Show("信号",root,unit,lampPaint[1]);
            lampFaces[i].transform.localPosition=Triple(l.at);lampFaces[i].transform.localScale=Triple(l.size);
        }
    }
    void Build(Crew crew,Transform root,Material finish,int[] order){
        int limbs=life.shapes.Length,count=crew.bits,boxes=crew.room!=null||life.boxes==null?0:life.boxes.Length,total=count+boxes;
        if(total==0)return;
        crewPoints=new Vector3[total*Corners];crewNormals=new Vector3[total*Corners];
        var colors=new Color32[total*Corners];var baked=new Vector3[total*Corners];var triangles=new int[total*order.Length];
        var sky=new Vector3(.5f,.5f,finish.GetTexture("_LightMaps") is Texture2DArray?((Texture2DArray)finish.GetTexture("_LightMaps")).depth-1:0); // the last layer is plain daylight
        for(int i=0;i<total;i++){
            for(int k=0;k<order.Length;k++)triangles[i*order.Length+k]=i*Corners+order[k];
            for(int k=0;k<Corners;k++){baked[i*Corners+k]=sky;crewNormals[i*Corners+k]=boxNormals[k];}
        }
        foreach(int who in crew.who){
            var e=life.crowd[who];var wear=e.look.Split(',');e.bag=wear.Length>4&&wear[4]!="";
            for(int j=0;j<limbs;j++){
                string c=life.shapes[j].color;
                if(j==2)c=wear[3];else if(j==3)c=e.bag?wear[4]:wear[0];
                else if(j==5||j==12)c=wear[1];else if(j==6||j==13)c=wear[2];else if(c=="coat")c=wear[0];
                Tint(colors,e.first+j,c);
            }
            for(int k=limbs;k<e.bits;k++)Tint(colors,e.first+k,e.hold[k-limbs].color);
        }
        for(int i=0;i<boxes;i++){
            Tint(colors,count+i,life.boxes[i].color);
            SetBox(count+i,Triple(life.boxes[i].at),Quaternion.identity,Triple(life.boxes[i].size));
        }
        var mesh=new Mesh();mesh.name="People";mesh.MarkDynamic();
        if(crewPoints.Length>65535)mesh.indexFormat=UnityEngine.Rendering.IndexFormat.UInt32;
        mesh.vertices=crewPoints;mesh.normals=crewNormals;mesh.colors32=colors;mesh.SetUVs(1,baked);mesh.triangles=triangles;
        mesh.bounds=new Bounds(Vector3.zero,Vector3.one*1400);
        crew.mesh=mesh;crew.points=crewPoints;crew.normals=crewNormals;
        crew.view=Show(crew.room==null?"人々":"人々 "+crew.room.name,root,mesh,finish);
    }
    MeshRenderer Show(string title,Transform root,Mesh mesh,Material mat){
        var t=Group(title,root);
        t.gameObject.AddComponent<MeshFilter>().sharedMesh=mesh;
        var r=t.gameObject.AddComponent<MeshRenderer>();r.sharedMaterial=mat;
        r.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        return r;
    }
    // Baked.cginc squares the colours of the vertices.
    static void Tint(Color32[] colors,int box,string hex){
        Color c;ColorUtility.TryParseHtmlString("#"+hex,out c);c=c.linear;
        var v=(Color32)new Color(Mathf.Sqrt(c.r),Mathf.Sqrt(c.g),Mathf.Sqrt(c.b),1);
        for(int k=0;k<Corners;k++)colors[box*Corners+k]=v;
    }
    static Mesh Globe(float radius){
        const int round=14,high=10;
        var p=new Vector3[(round+1)*(high+1)];var n=new Vector3[p.Length];var t=new int[round*high*6];
        for(int j=0,i=0;j<=high;j++)for(int k=0;k<=round;k++,i++){
            float a=Mathf.PI*j/high,b=2*Mathf.PI*k/round;
            n[i]=new Vector3(Mathf.Sin(a)*Mathf.Cos(b),Mathf.Cos(a),Mathf.Sin(a)*Mathf.Sin(b));p[i]=n[i]*radius;
        }
        for(int j=0,o=0;j<high;j++)for(int k=0;k<round;k++,o+=6){
            int a=j*(round+1)+k,b=a+round+1;
            t[o]=a;t[o+1]=a+1;t[o+2]=b;t[o+3]=a+1;t[o+4]=b+1;t[o+5]=b;
        }
        var mesh=new Mesh();mesh.name="Ball";mesh.vertices=p;mesh.normals=n;mesh.triangles=t;return mesh;
    }

    static bool LampOn(Signals s,Lamp l,float t){
        float u=Wrap(t,s.period);
        if(l.who=="walk"){
            float to=s.walk[l.axis*2+1];bool go=u>=s.walk[l.axis*2]&&u<to;
            return l.color=="r"?!go:go&&(u<to-3||Wrap(t*2,1)<.5f);
        }
        int k=l.axis*3;
        return l.color==(u>=s.car[k]&&u<s.car[k+1]?"g":u>=s.car[k+1]&&u<s.car[k+2]?"y":"r");
    }
    static Vector2 BallAt(Ball b,float t){
        float w=b.rate;
        return new Vector2(b.x+b.w*Mathf.Sin(2*w*t)+1.5f*Mathf.Sin(5*w*t),b.z+b.d*Mathf.Sin(w*t)+1.5f*Mathf.Cos(4*w*t));
    }
    // The point `s` metres along the path.
    static void Follow(Person e,float s,bool back,ref Stand o){
        float[] d=e.dist,p=e.path;int a=0,b=d.Length-1;
        while(b-a>1){int m=(a+b)/2;if(d[m]<=s)a=m;else b=m;}
        float gap=d[b]-d[a],f=Mathf.Clamp01((s-d[a])/(gap>0?gap:1));
        o.at=Vector3.Lerp(new Vector3(p[a*3],p[a*3+1],p[a*3+2]),new Vector3(p[b*3],p[b*3+1],p[b*3+2]),f);
        // look a little ahead, so that corners are round
        int k=b,n=a;
        while(k<d.Length-1&&d[k]<s+.8f)k++;
        while(n>0&&d[n]>s-.8f)n--;
        o.yaw=Mathf.Atan2(p[k*3]-p[n*3],p[k*3+2]-p[n*3+2])+(back?Mathf.PI:0);
    }
    static Stand Behave(Person e,Ball ball,float t,bool wet){
        var o=new Stand();
        o.size=e.fair&&wet?0:1;o.kind=e.kind;o.rate=e.kind==1?1.56f:.88f;
        if(e.act=="walk"){
            float len=e.dist[e.dist.Length-1],u=Wrap(t*e.speed/len+e.phase,2);
            Follow(e,(u>1?2-u:u)*len,u>1,ref o);
        }else if(e.act=="cross"){
            float len=e.dist[e.dist.Length-1],before=e.stop/1.3f+e.wait,u=Wrap(t-e.shift-e.delay+before,e.period)-before,s;
            if(u<0){float left=Mathf.Max(0,-u-e.wait)*1.3f;s=e.stop-left;o.kind=left>0?0:5;}
            else{
                bool run=u*e.speed<e.dash;
                s=e.stop+(run?u*e.speed:e.dash+(u-e.dash/e.speed)*1.3f);o.kind=run?1:0;
            }
            if(o.kind==5)o.rate=.14f;
            Follow(e,s,false,ref o);
            o.size=Mathf.Clamp01(Mathf.Min(s,len-s)/.8f);
        }else if(e.act=="chase"){
            Vector2 now=BallAt(ball,t-e.lag),next=BallAt(ball,t-e.lag+.2f)-now;
            o.at=new Vector3(now.x+e.x,ball.y,now.y+e.z);o.yaw=Mathf.Atan2(next.x,next.y);
            if(next.magnitude<.35f)o.kind=0;
        }else{o.at=Triple(e.at);o.yaw=e.yaw;o.rate=e.rate;}
        return o;
    }

    void Move(Crew crew,float t,float reach,Vector3 viewer,int limbs){
        crewPoints=crew.points;crewNormals=crew.normals;
        foreach(int i in crew.who){
            var e=life.crowd[i];var o=Behave(e,life.ball,t,weather!=0);
            if(o.size<=0||(o.at-viewer).sqrMagnitude>reach*reach){
                if(!e.gone){System.Array.Clear(crewPoints,e.first*Corners,e.bits*Corners);e.gone=true;}
                continue;
            }
            e.gone=false;
            var turn=Quaternion.Euler(0,o.yaw*Mathf.Rad2Deg,0);
            float cycle=t*o.rate+e.phase+(e.kind==7?0:i*.29f);
            var p=life.poses[48*o.kind+Mathf.FloorToInt(Mathf.Repeat(cycle,1)*48)%48].p;
            for(int j=0;j<limbs;j++){
                int k=j*5;
                SetBox(e.first+j,o.at+turn*new Vector3(p[k],p[k+1],p[k+2])*o.size,
                    turn*Quaternion.Euler(p[k+3]*Mathf.Rad2Deg,p[k+4]*Mathf.Rad2Deg,0),j==3&&!e.bag?Vector3.zero:life.shapes[j].size*o.size);
            }
            for(int k=limbs;k<e.bits;k++){
                var h=e.hold[k-limbs];int q=h.part*5;
                Vector3 hand=h.part<0?Vector3.zero:new Vector3(p[q],p[q+1],p[q+2]);
                SetBox(e.first+k,o.at+turn*(hand+Triple(h.at))*o.size,turn,Triple(h.size)*o.size);
            }
        }
        crew.mesh.vertices=crewPoints;crew.mesh.normals=crewNormals;
        crew.mesh.bounds=new Bounds(Vector3.zero,Vector3.one*1400);
    }

    void MoveCrowd(float t){
        if(crews==null||t-crowdTime<1/31f&&t>=crowdTime)return; // 30 times a second, like the web page
        crowdTime=t;
        int limbs=life.shapes.Length;
        float reach=lowPower?PeopleRange:CrowdRange;Vector3 viewer=transform.position;
        foreach(var crew in crews)if(crew.mesh){
            var near=crew.room;
            if(near!=null){
                float away=new Vector3(Mathf.Max(0,Mathf.Abs(viewer.x-near.x)-near.w/2),viewer.y-near.y,Mathf.Max(0,Mathf.Abs(viewer.z-near.z)-near.d/2)).magnitude;
                crew.view.enabled=away<near.far;if(!crew.view.enabled)continue;
            }
            Move(crew,t,reach,viewer,limbs);
        }
        if(football){
            Vector2 b=BallAt(life.ball,t);
            football.position=new Vector3(b.x,life.ball.y+.12f+.35f*Mathf.Abs(Mathf.Sin(t*2.1f))*Mathf.Max(0,Mathf.Sin(t*.7f)),b.y);
        }
        if(lampFaces!=null)for(int i=0;i<lampFaces.Length;i++){
            var l=life.signal.lamps[i];
            var paint=lampPaint[(l.color=="g"?0:l.color=="y"?2:4)+(LampOn(life.signal,l,t)?0:1)];
            if(lampFaces[i].sharedMaterial!=paint)lampFaces[i].sharedMaterial=paint;
        }
    }
}
