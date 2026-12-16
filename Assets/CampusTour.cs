using UnityEngine;

public partial class CampusTour : MonoBehaviour
{
    // all from Layout.json: the six landmarks, every named building, mini map area, camera spots, map labels
    public CampusLoader.Mark[] marks,buildings;
    public CampusLoader.Area map;
    public CampusLoader.Spot[] spots;
    public CampusLoader.Place[] places;
    bool flying=true,show=true;
    CharacterController body;
    float pitch,yaw;
    public static void Lighting(){
        RenderSettings.ambientMode=UnityEngine.Rendering.AmbientMode.Trilight;
        RenderSettings.ambientSkyColor=new Color(.78f,.84f,.93f);
        RenderSettings.ambientEquatorColor=new Color(.65f,.68f,.72f);
        RenderSettings.ambientGroundColor=new Color(.43f,.42f,.38f);
        RenderSettings.fog=true;
        RenderSettings.fogMode=FogMode.Linear;
        RenderSettings.fogStartDistance=280;
        RenderSettings.fogEndDistance=1020;
        RenderSettings.fogColor=new Color(.68f,.82f,.91f);
    }
    void Start(){ Lighting(); SunShadows(); SetupLife(); Overview(); InitDevice(); }
    // One picture of the distances from the sun holds the shadows of everything that stands still
    // (Baked.cginc reads it). Only people and the train use Unity's own shadows.
    void SunShadows(){
        const float half=310,near=20,far=900;
        var sun=GameObject.Find("Afternoon sun").transform;
        var eye=new GameObject("Sun camera").AddComponent<Camera>();
        eye.enabled=false;
        eye.transform.rotation=sun.rotation;
        eye.transform.position=new Vector3(0,0,-30)-sun.forward*415;
        eye.orthographic=true;eye.orthographicSize=half;eye.aspect=1;eye.nearClipPlane=near;eye.farClipPlane=far;
        eye.clearFlags=CameraClearFlags.SolidColor;eye.backgroundColor=Color.white;eye.allowMSAA=false;eye.allowHDR=false;
        Shader.SetGlobalMatrix("_SunMatrix",Matrix4x4.TRS(Vector3.one*.5f,Quaternion.identity,Vector3.one*.5f)
            *Matrix4x4.Ortho(-half,half,-half,half,near,far)*eye.worldToCameraMatrix);
        int size=Mathf.Min(SystemInfo.maxTextureSize,CampusDevice.LowEndHint()?2048:4096);
        var work=RenderTexture.GetTemporary(size,size,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear);
        var depth=new RenderTexture(size,size,0,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear){name="Sun depth",filterMode=FilterMode.Point,wrapMode=TextureWrapMode.Clamp};
        work.filterMode=FilterMode.Point;
        eye.targetTexture=work;
        eye.RenderWithShader(Resources.Load<Shader>("Ookayama/SunDepth"),"RenderType");
        Graphics.Blit(work,depth);
        eye.targetTexture=null;
        RenderTexture.ReleaseTemporary(work);
        Destroy(eye.gameObject);
        Shader.SetGlobalTexture("_SunDepth",depth);
        Shader.SetGlobalFloat("_SunReady",1);
        foreach(var r in transform.parent.GetComponentsInChildren<MeshRenderer>())r.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
    }
    void Place(Vector3 pos, Vector3 target,bool fly){
        tagged=null;
        body=GetComponent<CharacterController>();
        body.enabled=false;
        transform.position=pos;
        transform.LookAt(target);
        yaw=transform.eulerAngles.y;
        pitch=Mathf.DeltaAngle(0,transform.eulerAngles.x);
        flying=fly;
        body.enabled=!fly;
    }
    void Go(string key,bool fly=true){
        foreach(var s in spots)if(s.key==key){Place(s.pos,s.aim,fly);return;}
    }
    public void Overview(){Go("overview");}
    void Gate(){Go("gate",false);}
    void Visit(int i){Go(new[]{"honkan","hall70","library","taki","west9","terrace"}[i]);}
    // Looks at any named building from the side where nothing stands in between.
    void Visit(CampusLoader.Mark m){
        var target=new Vector3(m.x,m.y+m.height*.45f,m.z);
        float reach=Mathf.Max(40,new Vector2(m.w,m.d).magnitude*.7f+m.height),best=-1e9f;
        var at=target+Vector3.up*reach;
        foreach(float up in new[]{24f,36f,54f})for(int k=0;k<24;k++){
            var dir=Quaternion.Euler(-up,k*15,0)*Vector3.forward;
            // from the camera inwards: the first thing hit should be the building itself
            float free=Physics.Raycast(target+dir*reach,-dir,out var hit,reach)?hit.distance/reach:1;
            if(hit.collider&&hit.collider.transform.parent.name==m.name)free=1.4f;
            float score=free*3+dir.z*.25f-up*.01f;
            if(score>best){best=score;at=target+dir*reach;}
        }
        Place(at,target,true);
        ShowName(m.name,new Vector2(Screen.width,Screen.height)/2);
    }
    // The highest surface below a point: ground, stairs, decks, floors inside buildings, roofs.
    readonly RaycastHit[] hits=new RaycastHit[64];
    float GroundAt(Vector3 point){
        int n=Physics.RaycastNonAlloc(new Ray(new Vector3(point.x,400,point.z),Vector3.down),hits,800,~0,QueryTriggerInteraction.Ignore);
        float ground=-60,lowest=1e9f;
        for(int i=0;i<n;i++){
            if(hits[i].collider==body)continue;
            float y=hits[i].point.y;
            lowest=Mathf.Min(lowest,y);
            if(y>ground && y<=point.y-.3f)ground=y;
        }
        if(ground==-60&&lowest<1e9f)ground=lowest; // below everything: come up again
        return ground+.04f;
    }
    [System.Serializable] class Slide {
        public string title,text,image,motion;
        public Vector3 pos,aim;
    }
    [System.Serializable] class Deck { public Slide[] slides; }
    Slide[] slides;
    int slideIndex=-1;
    bool autoPlay,oldFly;
    float due;
    Vector3 oldPosition,oldForward;
    Vector2 slideScroll;
    Texture2D slidePhoto;
    bool motionEnabled=true,blendShot,fadeShot;
    float originalLens,shotTime,sourceLens;
    Vector3 sourcePoint;
    Quaternion sourceRotation;
    Camera lensCamera;
    void AnimateTour(){
        if(!motionEnabled||slideIndex<0)return;
        var s=slides[slideIndex];
        float t=Time.unscaledTime-shotTime;
        float a=Mathf.SmoothStep(0,1,t/1.18f);
        if(fadeShot&&t<.42f)return;
        var delta=s.pos-s.aim;
        Quaternion target=delta.sqrMagnitude>.0001f?Quaternion.LookRotation(-delta):sourceRotation;
        if(blendShot&&a<1){
            transform.SetPositionAndRotation(Vector3.Lerp(sourcePoint,s.pos,a),Quaternion.Slerp(sourceRotation,target,a));
            lensCamera.fieldOfView=Mathf.Lerp(sourceLens,originalLens,a);
            return;
        }
        float f=Mathf.SmoothStep(0,1,(t-(blendShot?1.18f:.15f))/8.4f);
        float angle=f*(slideIndex%2==0?1:-1);
        string kind=s.motion;
        if(string.IsNullOrEmpty(kind)||kind=="auto")kind=s.pos.y>=32?"orbit":"pan";
        var point=s.pos;
        if(kind=="orbit"&&point.y>=12){
            float radius=Mathf.Max(1,new Vector2(delta.x,delta.z).magnitude);
            var turn=Quaternion.AngleAxis(angle*Mathf.Min(.2f,Mathf.Min(20,point.y*.27f)/radius)*Mathf.Rad2Deg,Vector3.up);
            point=s.aim+turn*delta;
            target=turn*target;
        }else if(kind=="pan"||kind=="orbit"){
            target=Quaternion.AngleAxis(angle*.155f*Mathf.Rad2Deg,Vector3.up)*target;
        }
        transform.SetPositionAndRotation(point,target);
        lensCamera.fieldOfView=originalLens-(kind=="push"?5.8f:kind=="still"?0:2.1f)*f;
    }

    void StartTour(){
        var asset=Resources.Load<TextAsset>("Ookayama/Deck");
        if(!asset)return;
        slides=JsonUtility.FromJson<Deck>(asset.text).slides;
        if(slides==null||slides.Length==0)return;
        lensCamera=GetComponent<Camera>();originalLens=lensCamera.fieldOfView;oldPosition=transform.position;oldForward=transform.forward;oldFly=flying;
        autoPlay=false;
        ShowSlide(0);
    }
    void ShowSlide(int index){
        bool first=slideIndex<0;
        sourcePoint=transform.position;sourceRotation=transform.rotation;sourceLens=lensCamera.fieldOfView;
        slideIndex=Mathf.Clamp(index,0,slides.Length-1);
        var slide=slides[slideIndex];
        if(slidePhoto)Destroy(slidePhoto);
        slidePhoto=null;
        if(!string.IsNullOrEmpty(slide.image)){
            try{
                var bytes=System.Convert.FromBase64String(slide.image.Substring(slide.image.IndexOf(',')+1));
                slidePhoto=new Texture2D(2,2);
                if(!slidePhoto.LoadImage(bytes)){Destroy(slidePhoto);slidePhoto=null;}
            }catch(System.FormatException){Debug.LogWarning("画像を読み込めませんでした");}
        }
        slideScroll=Vector2.zero;
        shotTime=Time.unscaledTime;
        blendShot=!first&&motionEnabled&&Vector3.Distance(sourcePoint,slide.pos)<(Mathf.Min(sourcePoint.y,slide.pos.y)>42?75:3);
        fadeShot=!first&&motionEnabled&&!blendShot;
        if(first||!motionEnabled){Place(slide.pos,slide.aim,true);lensCamera.fieldOfView=originalLens;}
        due=Time.unscaledTime+10;
        if(slideIndex==slides.Length-1)autoPlay=false;
    }
    void EndTour(){
        slideIndex=-1;autoPlay=false;lensCamera.fieldOfView=originalLens;
        if(slidePhoto)Destroy(slidePhoto);
        slidePhoto=null;
        Place(oldPosition,oldPosition+oldForward,oldFly);
    }
    void TourInput(){
        if(Input.GetKeyDown(KeyCode.Escape)){EndTour();return;}
        if(TourSwipe())return;
        if(Input.GetKeyDown(KeyCode.RightArrow)||Input.GetKeyDown(KeyCode.Space)||Input.GetKeyDown(KeyCode.PageDown)){
            autoPlay=false;ShowSlide(slideIndex+1);
        }else if(Input.GetKeyDown(KeyCode.LeftArrow)||Input.GetKeyDown(KeyCode.PageUp)){
            autoPlay=false;ShowSlide(slideIndex-1);
        }else if(autoPlay&&Time.unscaledTime>=due)ShowSlide(slideIndex+1);
    }
    void TourGUI(){
        var saved=GUI.matrix;
        float scale=Mathf.Min(UiPixel(),Screen.width/690f,Screen.height/420f);
        GUI.matrix=Matrix4x4.Scale(new Vector3(scale,scale,1));
        float width=Screen.width/scale,height=Screen.height/scale;
        var slide=slides[slideIndex];
        if(fadeShot&&motionEnabled){
            float opacity=1-Mathf.Clamp01(Mathf.Abs(Time.unscaledTime-shotTime-.42f)/.42f);
            var before=GUI.color;
            GUI.color=new Color(.86f,.9f,.98f,Mathf.SmoothStep(0,1,opacity));
            GUI.DrawTexture(new Rect(0,0,width,height),Texture2D.whiteTexture);
            GUI.color=before;
        }
        Block(new Rect(width-224,18,206,34));Block(new Rect(18,16,142,70));
        Block(new Rect(18,height-225,slidePhoto?650:430,155));Block(new Rect(width/2-154,height-54,308,34));
        if(GUI.Button(new Rect(width-224,18,106,34),motionEnabled?"カメラ ON":"カメラ OFF")){
            motionEnabled=!motionEnabled;
            if(motionEnabled||Time.unscaledTime-shotTime<1.18f)ShowSlide(slideIndex);
        }
        GUI.Box(new Rect(18,16,142,70),"");GUI.DrawTexture(new Rect(26,21,126,60),identity,ScaleMode.ScaleToFit);
        GUI.Box(new Rect(18,height-225,slidePhoto?650:430,155),"");
        GUI.Label(new Rect(34,height-216,397,32),(slideIndex+1)+" / "+slides.Length+"   "+slide.title,new GUIStyle(GUI.skin.label){fontSize=18,fontStyle=FontStyle.Bold,richText=false});
        var st=new GUIStyle(GUI.skin.label){wordWrap=true,richText=false,fontSize=15};
        float h=Mathf.Max(92,st.CalcHeight(new GUIContent(slide.text),370));
        slideScroll=GUI.BeginScrollView(new Rect(34,height-181,395,99),slideScroll,new Rect(0,0,372,h));
        GUI.Label(new Rect(0,0,370,h),slide.text,st);GUI.EndScrollView();
        if(slidePhoto)GUI.DrawTexture(new Rect(443,height-218,218,141),slidePhoto,ScaleMode.ScaleToFit);
        if(GUI.Button(new Rect(width/2-154,height-54,94,34),"← 前へ")){autoPlay=false;ShowSlide(slideIndex-1);}
        if(GUI.Button(new Rect(width/2-48,height-54,96,34),autoPlay?"停止":"自動")){
            if(slideIndex==slides.Length-1)ShowSlide(0);
            autoPlay=!autoPlay;due=Time.unscaledTime+10;
        }
        if(GUI.Button(new Rect(width/2+60,height-54,94,34),"次へ →")){autoPlay=false;ShowSlide(slideIndex+1);}
        if(GUI.Button(new Rect(width-110,18,92,34),"終了 ×"))EndTour();
        GUI.matrix=saved;
    }

    void ToggleWalk(){
        if(!flying){body.enabled=false;flying=true;return;}
        var pos=transform.position;pos.y=GroundAt(pos)+1.65f;
        if(!Physics.CheckCapsule(pos-Vector3.up*1.2f,pos,.35f)){
            transform.position=pos;body.enabled=true;flying=false;
        } else Gate();
    }
    void Update(){
        ProbePerformance();
        if(slideIndex>=0){TourInput();AnimateTour();return;}
        ReadTouches();
        if(Input.GetKeyDown(KeyCode.H))show=!show;
        if(Input.GetKeyDown(KeyCode.Alpha0))Overview();
        if(Input.GetKeyDown(KeyCode.G))Gate();
        if(Input.GetKeyDown(KeyCode.B))Go("cherry",false);
        for(int i=0;i<marks.Length;i++)if(Input.GetKeyDown((KeyCode)((int)KeyCode.Alpha1+i)))Visit(i);
        if(Input.GetKeyDown(KeyCode.F))ToggleWalk();
        if(Input.GetMouseButton(1)){
            yaw+=Input.GetAxis("Mouse X")*2.3f;
            pitch=Mathf.Clamp(pitch-Input.GetAxis("Mouse Y")*2.3f,-86,86);
        }
        transform.rotation=Quaternion.Euler(pitch,yaw,0);
        var dir=new Vector3(Input.GetAxisRaw("Horizontal"),0,Input.GetAxisRaw("Vertical"));
        if(touchMove.sqrMagnitude>0)dir=new Vector3(touchMove.x,0,touchMove.y);
        float speed=(Input.GetKey(KeyCode.LeftShift)||touchRun?3:1)*Time.deltaTime;
        if(flying){
            dir.y=Mathf.Clamp((Input.GetKey(KeyCode.E)?1:0)-(Input.GetKey(KeyCode.Q)?1:0)+touchLift,-1,1);
            var pos=transform.position+transform.rotation*Vector3.ClampMagnitude(dir,1)*speed*16;
            transform.position=new Vector3(Mathf.Clamp(pos.x,-540,540),Mathf.Clamp(pos.y,GroundAt(pos)+1.8f,430),Mathf.Clamp(pos.z,-595,540));
        } else {
            body.Move(Quaternion.Euler(0,yaw,0)*Vector3.ClampMagnitude(dir,1)*speed*3.6f-Vector3.up*Time.deltaTime*5);
            if(transform.position.y< -30f)Gate();
        }
    }
    [System.Serializable] class Part { public string color; public Vector3 pos,size; }
    [System.Serializable] class Walk { public Vector3 a,b; public int kind; public float phase,speed; }
    [System.Serializable] class Pose { public float[] p; }
    [System.Serializable] class LifeData {
        public Part[] cars,shapes;
        public string[] coats;
        public Walk[] walks;
        public Pose[] poses;
        public Vector3[] route;
    }
    LifeData life;
    float[] dist;
    Transform[] cars,actors,bones;
    Texture2D plan;
    Light sunlight;
    Mesh drops;
    Vector3[] verts,seeds;
    GameObject precipitation;
    int weather;
    bool expanded=true;
    float center;
    readonly System.Collections.Generic.Dictionary<string,Material> palette=new System.Collections.Generic.Dictionary<string,Material>();
    Material Paint(string hex){
        Material m;
        if(palette.TryGetValue(hex,out m))return m;
        m=new Material(Resources.Load<Shader>("Ookayama/Solid"));
        Color c; ColorUtility.TryParseHtmlString("#"+hex,out c); m.color=c;
        palette.Add(hex,m);return m;
    }
    Transform Group(string title,Transform parent){
        var t=new GameObject(title).transform;t.SetParent(parent,false);return t;
    }
    Mesh unit;
    Transform Piece(Transform root,Part p,string coat){
        Transform t=Group("Detail",root);
        t.localScale=p.size;t.localPosition=p.pos;
        t.gameObject.AddComponent<MeshFilter>().sharedMesh=unit;
        var renderer=t.gameObject.AddComponent<MeshRenderer>();
        renderer.sharedMaterial=Paint(p.color=="coat"?coat:p.color);
        renderer.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        return t;
    }
    // A click (not a drag) on a building shows its name.
    string tagged;Vector2 tagAt,pressAt;float tagUntil;
    // (GUI events, because a quick tap can begin and end within one frame.)
    void ReadClick(){
        var e=Event.current;
        if(e.button!=0||slideIndex>=0)return;
        var g=e.mousePosition;
        if(e.type==EventType.MouseDown)pressAt=g;
        if(e.type!=EventType.MouseUp||(g-pressAt).magnitude>6*UiPixel())return;
        if(OverUI(g)||(touchUI&&PadAt(g)>=0))return;
        tagged=null;
        if(!Physics.Raycast(GetComponent<Camera>().ScreenPointToRay(new Vector3(g.x,Screen.height-g.y)),out var hit,1400))return;
        string owner=hit.collider.transform.parent.name;
        foreach(var b in buildings)if(b.name==owner)ShowName(owner,g);
    }
    void ShowName(string name,Vector2 at){tagged=name;tagAt=at;tagUntil=Time.unscaledTime+3.2f;}
    void DrawTag(){
        if(tagged==null||Time.unscaledTime>tagUntil||slideIndex>=0)return;
        var saved=GUI.matrix;float s=UiPixel();
        GUI.matrix=Matrix4x4.Scale(new Vector3(s,s,1));
        var style=new GUIStyle(GUI.skin.label){alignment=TextAnchor.MiddleCenter,fontStyle=FontStyle.Bold};
        style.normal.textColor=Color.white;style.wordWrap=false;
        float w=style.CalcSize(new GUIContent(tagged)).x+24;
        var r=new Rect(tagAt.x/s-w/2,tagAt.y/s-40,w,28);
        var before=GUI.color;GUI.color=ink;GUI.DrawTexture(r,Texture2D.whiteTexture);GUI.color=before;
        GUI.Label(r,tagged,style);
        GUI.matrix=saved;
    }
    // Height of the ground along each walking lane.
    float[][] lanes;
    const int LaneSteps=40;
    void SetupLife(){
        life=JsonUtility.FromJson<LifeData>(Resources.Load<TextAsset>("Ookayama/Life").text);
        identity=new Texture2D(2,2);identity.LoadImage(Resources.Load<TextAsset>("Ookayama/ScienceTokyo").bytes);
        plan=new Texture2D(2,2);plan.LoadImage(Resources.Load<TextAsset>("Ookayama/CampusMap").bytes);
        unit=Resources.GetBuiltinResource<Mesh>("Cube.fbx");
        var root=Group("Campus life",transform.parent);
        dist=new float[life.route.Length];
        for(int i=1;i<dist.Length;i++)dist[i]=dist[i-1]+Vector3.Distance(life.route[i-1],life.route[i]);
        cars=new Transform[3];
        for(int i=0;i<3;i++){
            cars[i]=Group("電車",root);
            foreach(var p in life.cars)Piece(cars[i],p,null);
        }
        actors=new Transform[life.walks.Length];bones=new Transform[actors.Length*life.shapes.Length];
        for(int i=0;i<actors.Length;i++){
            actors[i]=Group("学生",root);
            for(int j=0;j<life.shapes.Length;j++)bones[i*life.shapes.Length+j]=Piece(actors[i],life.shapes[j],life.coats[i%life.coats.Length]);
        }
        lanes=new float[life.walks.Length][];
        for(int i=0;i<lanes.Length;i++){
            lanes[i]=new float[LaneSteps+1];
            for(int k=0;k<=LaneSteps;k++)lanes[i][k]=GroundAt(Vector3.Lerp(life.walks[i].a,life.walks[i].b,k/(float)LaneSteps)+Vector3.up*1.6f)-.04f;
        }
        sunlight=GameObject.Find("Afternoon sun").GetComponent<Light>();
        precipitation=Group("降水",root).gameObject;
        drops=new Mesh();drops.MarkDynamic();verts=new Vector3[2400*4];seeds=new Vector3[2400];
        int[] idx=new int[2400*6];var normals=new Vector3[verts.Length];
        for(int i=0;i<seeds.Length;i++){
            seeds[i]=new Vector3(Random.value,Random.value,Random.value);
            int k=4*i,j=6*i;
            idx[j]=k;idx[j+1]=k+2;idx[j+2]=k+1;idx[j+3]=k+1;idx[j+4]=k+2;idx[j+5]=k+3;
            for(int n=0;n<4;n++)normals[k+n]=Vector3.up;
        }
        drops.vertices=verts;drops.normals=normals;drops.triangles=idx;
        precipitation.AddComponent<MeshFilter>().sharedMesh=drops;
        var rend=precipitation.AddComponent<MeshRenderer>();rend.sharedMaterial=Paint("f4faff");
        rend.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        Weather(0);
    }
    Vector3 Rail(float d){
        int i=1;while(i<dist.Length-1&&dist[i]<d)i++;
        return Vector3.Lerp(life.route[i-1],life.route[i],Mathf.InverseLerp(dist[i-1],dist[i],d));
    }
    float fogNear,fogFar;
    void Weather(int mode){
        weather=mode;precipitation.SetActive(mode!=0);
        sunlight.intensity=mode==0?1:mode==1?.12f:.24f;
        // the baked light dims with the sun (_CampusDim: Baked.cginc)
        Shader.SetGlobalVector("_CampusDim",mode==0?Vector4.zero:mode==1?new Vector4(.38f,.32f,.24f):new Vector4(.14f,.1f,.04f));
        fogNear=mode==0?280:26;
        fogFar=mode==0?1020:mode==1?320:245;
        GetComponent<Camera>().backgroundColor=RenderSettings.fogColor=mode==0?new Color(.68f,.82f,.91f):mode==1?new Color(.44f,.53f,.6f):new Color(.86f,.9f,.94f);
        if(lowPower){fogNear=Mathf.Min(fogNear,180);fogFar=Mathf.Min(fogFar,LowFar-60);}
        Fog();
    }
    // Rain and snow hide the distance; from high up they would hide the whole campus.
    void Fog(){
        float high=weather==0?1:1+Mathf.Max(0,transform.position.y-15)/65;
        RenderSettings.fogStartDistance=fogNear*high;
        RenderSettings.fogEndDistance=lowPower?Mathf.Min(fogFar*high,LowFar-60):fogFar*high;
    }
    static float Along(float[] lane,float t){
        float k=Mathf.Clamp01(t)*LaneSteps;int i=Mathf.Min((int)k,LaneSteps-1);
        return Mathf.Lerp(lane[i],lane[i+1],k-i);
    }
    void LateUpdate(){
        if(life==null)return;
        float t=Time.time,span=dist[dist.Length-1]-56;
        center=28+span*(1+Mathf.Sin(t*22/span))*.5f;
        for(int i=0;i<3;i++){
            float d=center+(i-1)*16.55f;
            var a=Rail(d-5.5f);var b=Rail(d+5.5f);
            cars[i].SetPositionAndRotation((a+b)*.5f,Quaternion.LookRotation(b-a));
        }
        Vector3 viewer=transform.position;
        for(int i=0;i<actors.Length;i++){
            Walk w=life.walks[i];bool rest=w.kind>=3;
            if(lowPower){
                bool near=(Vector3.Lerp(w.a,w.b,.5f)-viewer).sqrMagnitude<PeopleRange*PeopleRange;
                if(actors[i].gameObject.activeSelf!=near)actors[i].gameObject.SetActive(near);
                if(!near)continue;
            }
            float phase=Mathf.Repeat(t*w.speed/Mathf.Max(1,Vector3.Distance(w.a,w.b))+w.phase,2);
            float way=Mathf.PingPong(phase,1);
            var spot=Vector3.Lerp(w.a,w.b,way);spot.y=Along(lanes[i],way);
            actors[i].position=spot;
            actors[i].rotation=rest?Quaternion.Euler(0,89+(i-13)*41,0):Quaternion.LookRotation((phase>1?-1:1)*(w.b-w.a));
            if(rest&&weather!=0){
                var lane=life.walks[i-3];
                float path=Mathf.Repeat(t/Vector3.Distance(lane.a,lane.b)+.48f+i*.224f,2);
                way=Mathf.PingPong(path,1);
                spot=Vector3.Lerp(lane.a,lane.b,way);spot.y=Along(lanes[i-3],way);
                actors[i].position=spot;
                actors[i].rotation=Quaternion.LookRotation((path>1?-1:1)*(lane.b-lane.a));
            }
            int mode=rest&&weather!=0?0:w.kind;
            float cycle=t*(rest&&weather==0 ? .18f:mode==1?1.56f:.88f)+i*.29f;
            var p=life.poses[48*mode+Mathf.FloorToInt(Mathf.Repeat(cycle,1)*48)%48].p;
            for(int j=0;j<life.shapes.Length;j++){
                int k=j*5;var part=bones[i*life.shapes.Length+j];
                part.localPosition=new Vector3(p[k],p[k+1],p[k+2]);
                part.localRotation=Quaternion.Euler(p[k+3]*Mathf.Rad2Deg,p[k+4]*Mathf.Rad2Deg,0);
            }
        }
        Fog();
        if(weather==0)return;
        // no rain or snow under a roof
        bool sheltered=Physics.Raycast(transform.position,Vector3.up,60);
        if(precipitation.activeSelf==sheltered)precipitation.SetActive(!sheltered);
        if(sheltered)return;
        bool ice=weather==2;Vector3 eye=transform.position;
        var right=transform.right*(ice?.036f:.009f);
        var up=ice?transform.up*.036f:new Vector3(-.032f,.32f,0);
        precipitation.transform.position=eye;
        int dropCount=DropCount;
        for(int i=0;i<dropCount;i++){
            var s=seeds[i];int j=4*i;
            var q=new Vector3(Mathf.Repeat(36*s.x+t*(ice?.46f:1.9f)-eye.x,36)-18,Mathf.Repeat(24*s.y-t*(ice?1.35f:17)-eye.y,24)-12,Mathf.Repeat(36*s.z-eye.z,36)-18);
            verts[j]=q-up-right;verts[j+1]=q-up+right;verts[j+2]=q+up-right;verts[j+3]=q+up+right;
        }
        drops.vertices=verts;drops.bounds=new Bounds(Vector3.zero,Vector3.one*45);
    }
    readonly string[] climates={"晴れ","雨","雪"};
    // Click on the mini map (metres): a building there, otherwise the nearest label.
    void Jump(float x,float z){
        CampusLoader.Mark building=null;float near=8;
        foreach(var b in buildings){
            float gap=new Vector2(Mathf.Max(0,Mathf.Abs(x-b.x)-b.w/2),Mathf.Max(0,Mathf.Abs(z-b.z)-b.d/2)).magnitude+new Vector2(x-b.x,z-b.z).magnitude*.01f;
            if(gap<near){near=gap;building=b;}
        }
        if(building!=null){Visit(building);return;}
        CampusLoader.Place place=places[0];near=float.MaxValue;
        foreach(var p in places){float d=new Vector2(p.x-x,p.z-z).sqrMagnitude;if(d<near){near=d;place=p;}}
        Go(place.spot,place.spot!="gate");
    }
    Texture2D identity;
    GUISkin brand;
    readonly Color ink=new Color32(45,57,121,255);
    Texture2D Swatch(Color c){
        var tex=new Texture2D(1,1);
        tex.SetPixel(0,0,c);tex.Apply();return tex;
    }
    void OnGUI(){
        var saved=GUI.skin;
        if(!brand){
            brand=Instantiate(saved);
            // browsers have no Japanese system font to fall back on
            brand.font=Resources.Load<Font>("Ookayama/NotoSansJP-Light");
            brand.box=new GUIStyle(saved.box);
            brand.label=new GUIStyle(saved.label);
            brand.button=new GUIStyle(saved.button);
            var white=Swatch(Color.white);var blue=Swatch(ink);
            var pale=Swatch(new Color32(234,240,253,255));
            brand.box.normal.background=white;brand.box.border=new RectOffset();
            brand.label.normal.textColor=ink;
            brand.button.normal.background=pale;brand.button.normal.textColor=ink;
            brand.button.border=new RectOffset();
            brand.button.hover.background=blue;brand.button.hover.textColor=Color.white;
            brand.button.active.background=blue;brand.button.active.textColor=Color.white;
            brand.button.padding=new RectOffset(1,1,1,1);
        }
        if(Event.current.type==EventType.Repaint)blocks.Clear();
        GUI.skin=brand;
        DrawUI();
        DrawTouchControls();
        DrawNotice();
        DrawTag();
        ReadClick();
        GUI.skin=saved;
    }

    void DrawUI(){
        if(slideIndex>=0){TourGUI();return;}
        if(!show||!plan)return;
        float scale=MenuScale();
        var old=GUI.matrix;
        GUI.matrix=Matrix4x4.Scale(new Vector3(scale,scale,1));
        Block(new Rect(12,12,320,expanded?435:150));
        GUI.Box(new Rect(12,12,320,expanded?399:114),"");
        GUI.DrawTexture(new Rect(23,19,136,65),identity,ScaleMode.ScaleToFit);
        GUI.Label(new Rect(182,36,146,26),"大岡山キャンパス");
        GUI.Label(new Rect(24,91,100,26),"マップ");
        if(GUI.Button(new Rect(148,91,60,26),"全景"))Overview();
        if(GUI.Button(new Rect(212,91,64,26),"電車")){
            var pos=Rail(center);Place(pos+new Vector3(14,21,-20),pos+Vector3.up*1.5f,true);
        }
        if(GUI.Button(new Rect(280,91,40,26),expanded?"−":"＋"))expanded=!expanded;
        if(expanded){
            var rect=new Rect(22,125,300,275);GUI.DrawTexture(rect,plan);
            var mouse=Event.current.mousePosition;
            float kx=rect.width/map.w,kz=rect.height/map.h;
            foreach(var p in places){
                float w=p.name.Length>5?68:p.name.Length>2?49:36,px=rect.x+(p.x-map.x)*kx,py=rect.y+(map.z-p.z)*kz;
                if(GUI.Button(new Rect(px-w/2,py-10,w,20),p.name))Go(p.spot,p.spot!="gate");
            }
            if(Event.current.type==EventType.MouseUp&&Event.current.button==0&&rect.Contains(mouse)){
                Jump(map.x+(mouse.x-rect.x)/kx,map.z-(mouse.y-rect.y)/kz);Event.current.Use();
            }
            var eye=transform.position;
            var prev=GUI.color;GUI.color=ink;
            GUI.DrawTexture(new Rect(19+Mathf.Clamp((eye.x-map.x)*kx,4,296),122+Mathf.Clamp((map.z-eye.z)*kz,4,271),7,7),Texture2D.whiteTexture);
            GUI.color=prev;
        }
        if(GUI.Button(new Rect(12,expanded?416:131,320,31),"プレゼンを開始"))StartTour();
        float x=Screen.width/scale-208;
        Block(new Rect(x,12,195,82));
        GUI.Box(new Rect(x,12,195,42),"");GUI.Label(new Rect(x+8,22,40,25),"天気");
        for(int i=0;i<3;i++){
            var col=GUI.backgroundColor;if(weather==i)GUI.backgroundColor=new Color(.64f,.75f,1);
            if(GUI.Button(new Rect(x+44+i*49,19,46,27),climates[i]))Weather(i);
            GUI.backgroundColor=col;
        }
        GUI.Box(new Rect(x,58,195,36),"");GUI.Label(new Rect(x+8,64,40,25),"画質");
        for(int i=0;i<2;i++){
            var col=GUI.backgroundColor;if(lowPower==(i==1))GUI.backgroundColor=new Color(.64f,.75f,1);
            if(GUI.Button(new Rect(x+44+i*74,63,70,26),i==0?"標準":"軽量"))SetLowPower(i==1);
            GUI.backgroundColor=col;
        }
        float bar=Mathf.Min(780,Screen.width/scale-20);
        Block(new Rect(10,Screen.height/scale-34,bar,32));
        GUI.Box(new Rect(10,Screen.height/scale-34,bar,32),"");
        GUI.Label(new Rect(14,Screen.height/scale-29,850,26),touchUI
            ?"左下ドラッグ 移動　画面ドラッグ 視点　© OpenStreetMap contributors / MLIT PLATEAU"
            :"WASD 移動　右ドラッグ 回転　F 徒歩／飛行　H 表示切替　© OpenStreetMap contributors / MLIT PLATEAU");
        GUI.matrix=old;
    }
}
