using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Rendering;

// The world around the campus: sky, neighbourhood, Tokyo's skyline and Mt. Fuji. Reads Town.json,
// TownThings.bytes and TownMap.bytes (Tools/campus-town.mjs describes them). Tools/preview-horizon.js
// does the same on the web page.
public partial class CampusTour
{
    [System.Serializable] class Land { public float x0,z0,size; }
    [System.Serializable] class Ridge { public int[] points; }           // distance / 100 m and height, for every `step` degrees
    [System.Serializable] class Tower { public float x,z,foot,top,w,d; public string color; }
    [System.Serializable] class Town {
        public Land land; public int[] xs,zs,heights,model;              // heights in 0.1 m; squares filled by the campus model
        public float from,step; public Ridge[] ridges; public Tower[] towers;
    }
    [StructLayout(LayoutKind.Sequential)] struct TownCorner { public Vector3 at; public Color32 normal,color; public ushort u,v; }

    const int Scenery=9;             // layer: seen from everywhere (SetGrade limits the others in the light mode)
    static readonly string[] wallColors={"e4dfd4","d9d5cc","cfc8ba","c4bfb6","e9e6df","b9b2a6","d8cdbb","aab0b4"},
        roofColors={"33373c","8a4438","4b5359","6d4c40","3f8068","2c3034"},topColors={"a9a8a3","8b8f91","b9b5ab","5f9a84"},leafColors={"5f7f45","6d8b4c","54733f","7a9455"};

    static Color Hex(string hex){ Color c;ColorUtility.TryParseHtmlString("#"+hex,out c);return c; }
    static Color32[] Shades(string[] list){ return System.Array.ConvertAll(list,h=>(Color32)Hex(h)); }
    static T Ookayama<T>(string file) where T:Object { return Resources.Load<T>("Ookayama/"+file); }

    // Where the rooms are: Baked.cginc gives everything below a roof the light of the lamps.
    void SetupRooms(){
        var file=Ookayama<TextAsset>("Roofs");if(!file)return;
        var roofs=new Texture2D(2,2,TextureFormat.RGB24,false,true);roofs.name="Roofs";
        roofs.LoadImage(file.bytes,true);roofs.wrapMode=TextureWrapMode.Clamp;roofs.filterMode=FilterMode.Point;
        Shader.SetGlobalTexture("_RoofMap",roofs);
        Shader.SetGlobalVector("_RoofArea",new Vector4(-440,-440,1f/roofs.width,1f/roofs.height)); // FLOOR in campus-data.mjs
    }
    void SetupHorizon(){
        var file=Ookayama<TextAsset>("Town");if(!file)return;
        var town=JsonUtility.FromJson<Town>(file.text);
        var root=Group("Surroundings",transform.parent);
        var map=new Texture2D(2,2,TextureFormat.RGB24,true);map.name="Town map";
        map.LoadImage(Ookayama<TextAsset>("TownMap").bytes,true);map.wrapMode=TextureWrapMode.Clamp;map.anisoLevel=8;
        Shader.SetGlobalTexture("_LandMap",map);
        Shader.SetGlobalVector("_LandArea",new Vector4(town.land.x0,town.land.z0,town.land.size,0));
        RenderSettings.skybox=new Material(Ookayama<Shader>("Sky"));
        GetComponent<Camera>().clearFlags=CameraClearFlags.Skybox;

        var shader=Ookayama<Shader>("Neighbourhood");
        var houses=new Material(shader);houses.name="Town houses";
        var ground=new Material(shader);ground.name="Town ground";ground.SetFloat("_Ground",1);ground.SetFloat("_Bias",-2);
        Scene("Ground",root,TownGround(town),ground);
        Scene("Houses",root,TownHouses(Ookayama<TextAsset>("TownThings").bytes,CampusDevice.LowEndHint()?2500:int.MaxValue),houses);
        Scene("Skyline",root,Skyline(town),new Material(Ookayama<Shader>("Skyline")));

        // the bare base of the model shows the streets as well (_Land: Baked.cginc)
        Material bare=null;
        foreach(var r in transform.parent.GetComponentsInChildren<MeshRenderer>()){
            var m=r.sharedMaterial;if(!m||!m.name.Contains("Underlay"))continue;
            if(!bare){bare=new Material(m);bare.SetFloat("_Land",1);}
            r.sharedMaterial=bare;
        }
    }
    void Scene(string title,Transform root,Mesh mesh,Material mat){
        mesh.bounds=new Bounds(Vector3.zero,Vector3.one*9000); // never culled
        Show(title,root,mesh,mat).gameObject.layer=Scenery;
    }

    // Colours for sunshine, rain and snow: the day columns of `dusk` in Tools/preview-daytime.js.
    static readonly string[] hazeOf={"c6dcea","76899a","d5dfe7"},zenithOf={"3f7dc0","5d6d79","b3c1cd"},cloudOf={"ffffff","96a4ae","e9eef2"},shadeOf={"a9bccd","5c6b76","b7c3cd"};
    static readonly Vector4[] townSun={new Vector4(1.05f,.98f,.88f),new Vector4(.02f,.02f,.02f),new Vector4(.06f,.06f,.06f)},
        townAir={new Vector4(.42f,.47f,.54f),new Vector4(.3f,.34f,.38f),new Vector4(.62f,.66f,.7f)};
    void Sky(int mode){
        Shader.SetGlobalVector("_Haze",Hex(hazeOf[mode]).linear);Shader.SetGlobalVector("_Zenith",Hex(zenithOf[mode]).linear);
        Shader.SetGlobalVector("_CloudLit",Hex(cloudOf[mode]).linear);Shader.SetGlobalVector("_CloudDark",Hex(shadeOf[mode]).linear);
        Shader.SetGlobalVector("_TownSun",townSun[mode]);Shader.SetGlobalVector("_TownAir",townAir[mode]);
        Shader.SetGlobalVector("_TownSunDir",-sunlight.transform.forward);
        GetComponent<Camera>().backgroundColor=RenderSettings.fogColor=Hex(hazeOf[mode]);
    }
    // In fine weather only the air itself hides the distance; rain and snow end where the fog ends.
    void Mist(){
        Shader.SetGlobalVector("_Mist",weather==0?new Vector4(1e8f,2e8f,.56f,0):new Vector4(RenderSettings.fogStartDistance,RenderSettings.fogEndDistance,1,weather==2?1:0));
    }

    static Mesh TownGround(Town town){
        int n=town.xs.Length,rows=town.zs.Length;
        var points=new Vector3[n*rows];var normals=new Vector3[points.Length];var walls=new Vector2[points.Length];
        for(int j=0;j<rows;j++)for(int i=0;i<n;i++){
            int o=j*n+i;points[o]=new Vector3(town.xs[i],town.heights[o]*.1f,town.zs[j]);normals[o]=Vector3.up;walls[o]=new Vector2(0,-1);
        }
        var filled=new System.Collections.Generic.HashSet<int>(town.model);
        var order=new System.Collections.Generic.List<int>();
        for(int j=0;j+1<rows;j++)for(int i=0;i+1<n;i++){
            int o=j*n+i;if(filled.Contains(o))continue;
            order.AddRange(new[]{o,o+n,o+1,o+1,o+n,o+n+1});
        }
        var mesh=new Mesh();mesh.name="Town ground";
        mesh.vertices=points;mesh.normals=normals;mesh.uv=walls;mesh.SetTriangles(order,0);return mesh;
    }

    // ---- houses and trees: one mesh with small vertices (24 bytes)
    TownCorner[] corners;int[] order;int cornerCount,orderCount;
    static Color32 Pack(Vector3 n){ return new Color32((byte)(sbyte)Mathf.RoundToInt(n.x*127),(byte)(sbyte)Mathf.RoundToInt(n.y*127),(byte)(sbyte)Mathf.RoundToInt(n.z*127),0); }
    // A flat polygon. `along`: the points in metres, x along the wall; roofs and trees have none.
    void Face(Vector3 at,Vector2 turn,Vector3 n,Color32 color,bool wall,bool side,Vector3 half,Vector3[] p,int count){
        var packed=Pack(new Vector3(n.x*turn.x-n.z*turn.y,n.y,n.x*turn.y+n.z*turn.x));
        for(int i=0;i<count;i++){
            Vector3 q=p[i];
            corners[cornerCount+i]=new TownCorner{at=at+new Vector3(q.x*turn.x-q.z*turn.y,q.y,q.x*turn.y+q.z*turn.x),normal=packed,color=color,
                u=Mathf.FloatToHalf(side?q.z+half.z:q.x+half.x),v=Mathf.FloatToHalf(wall?q.y:-1)};
        }
        for(int i=1;i+1<count;i++){order[orderCount++]=cornerCount;order[orderCount++]=cornerCount+i;order[orderCount++]=cornerCount+i+1;}
        cornerCount+=count;
    }
    // `all`: how many of the nearest things are drawn; farther away only larger houses are
    Mesh TownHouses(byte[] data,int all){
        int count=data.Length/12;
        Color32[] walls=Shades(wallColors),roofs=Shades(roofColors),tops=Shades(topColors),leaves=Shades(leafColors);
        var ball=Leaves();
        corners=new TownCorner[count*30];order=new int[count*60];cornerCount=orderCount=0;
        var p=new Vector3[4];
        for(int i=0;i<count;i++){
            int b=i*12,kind=data[b+10],s=data[b+11];
            var at=new Vector3(System.BitConverter.ToInt16(data,b)*.1f,System.BitConverter.ToInt16(data,b+4)*.1f,System.BitConverter.ToInt16(data,b+2)*.1f);
            float w=data[b+6]*.5f,d=data[b+7]*.5f,h=data[b+8]*.5f,a=data[b+9]/256f*Mathf.PI;
            if(i>=all&&(kind==2||w*d<130))continue;
            if(d>w){float c=w;w=d;d=c;a+=Mathf.PI/2;}
            var turn=new Vector2(Mathf.Cos(a),Mathf.Sin(a));
            if(kind==2){
                foreach(var v in ball){
                    var n=v.normalized;
                    corners[cornerCount++]=new TownCorner{at=at+new Vector3(v.x*w,(v.y*.9f+.54f)*h,v.z*d),normal=Pack(n),color=leaves[s&3],v=Mathf.FloatToHalf(-1)};
                }
                for(int k=0;k<leafOrder.Length;k++)order[orderCount++]=cornerCount-ball.Length+leafOrder[k];
                continue;
            }
            var half=new Vector3(w/2,h,d/2);float eaves=kind==1?h*.68f:h;var wall=walls[s&7];
            for(int k=0;k<4;k++){
                int x=k==0?1:k==1?-1:0,z=k==2?1:k==3?-1:0;
                Vector3 l=new Vector3((x-z)*half.x,-.2f,(z-x)*half.z),r=new Vector3((x+z)*half.x,-.2f,(z+x)*half.z);
                p[0]=l;p[1]=r;p[2]=new Vector3(r.x,eaves,r.z);p[3]=new Vector3(l.x,eaves,l.z);
                Face(at,turn,new Vector3(x,0,z),wall,true,x!=0,half,p,4);
            }
            if(kind==0){
                p[0]=new Vector3(-half.x,h,-half.z);p[1]=new Vector3(half.x,h,-half.z);p[2]=new Vector3(half.x,h,half.z);p[3]=new Vector3(-half.x,h,half.z);
                Face(at,turn,Vector3.up,tops[s>>3&3],false,false,half,p,4);continue;
            }
            int tone=(s>>3)%6;var roof=roofs[tone==4&&(s&128)!=0?0:tone];
            for(int side=1;side>-2;side-=2){
                float edge=side*.57f*d;
                p[0]=new Vector3(-.54f*w,.66f*h,edge);p[1]=new Vector3(.54f*w,.66f*h,edge);p[2]=new Vector3(.54f*w,h,0);p[3]=new Vector3(-.54f*w,h,0);
                Face(at,turn,new Vector3(0,.82f/h,side*.57f/d).normalized,roof,false,false,half,p,4);
                p[0]=new Vector3(side*half.x,eaves,-half.z);p[1]=new Vector3(side*half.x,eaves,half.z);p[2]=new Vector3(side*half.x,h,0);
                Face(at,turn,new Vector3(side,0,0),wall,true,true,half,p,3);
            }
        }
        var mesh=new Mesh();mesh.name="Town houses";
        mesh.SetVertexBufferParams(cornerCount,new VertexAttributeDescriptor(VertexAttribute.Position),
            new VertexAttributeDescriptor(VertexAttribute.Normal,VertexAttributeFormat.SNorm8,4),new VertexAttributeDescriptor(VertexAttribute.Color,VertexAttributeFormat.UNorm8,4),
            new VertexAttributeDescriptor(VertexAttribute.TexCoord0,VertexAttributeFormat.Float16,2));
        mesh.SetVertexBufferData(corners,0,0,cornerCount);
        mesh.SetIndexBufferParams(orderCount,IndexFormat.UInt32);mesh.SetIndexBufferData(order,0,0,orderCount);
        mesh.subMeshCount=1;
        mesh.SetSubMesh(0,new SubMeshDescriptor(0,orderCount),MeshUpdateFlags.DontRecalculateBounds);
        mesh.UploadMeshData(true); // the campus needs the memory
        corners=null;order=null;return mesh;
    }
    static readonly int[] leafOrder={0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1};
    static Vector3[] Leaves(){ // icosahedron, 1 m across
        float t=(1+Mathf.Sqrt(5))/2;
        var v=new[]{new Vector3(-1,t,0),new Vector3(1,t,0),new Vector3(-1,-t,0),new Vector3(1,-t,0),new Vector3(0,-1,t),new Vector3(0,1,t),new Vector3(0,-1,-t),new Vector3(0,1,-t),new Vector3(t,0,-1),new Vector3(t,0,1),new Vector3(-t,0,-1),new Vector3(-t,0,1)};
        for(int i=0;i<v.Length;i++)v[i]=v[i].normalized*.5f;
        return v;
    }

    static Mesh Skyline(Town town){
        var points=new System.Collections.Generic.List<Vector3>();var normals=new System.Collections.Generic.List<Vector3>();
        var colors=new System.Collections.Generic.List<Color32>();var kinds=new System.Collections.Generic.List<Vector2>();var order=new System.Collections.Generic.List<int>();
        System.Action<Vector3,Vector3,Vector3,Vector3,Vector3,Color32,float> quad=(a,b,c,d,n,color,foot)=>{
            int o=points.Count;points.Add(a);points.Add(b);points.Add(c);points.Add(d);
            for(int k=0;k<4;k++){normals.Add(n);colors.Add(color);kinds.Add(new Vector2(foot==0?0:k<2?foot:1,0));}
            order.AddRange(new[]{o,o+1,o+2,o,o+2,o+3});
        };
        Color32 rock=Hex("6f879c");
        foreach(var ridge in town.ridges){
            var r=ridge.points;
            for(int i=0;i+3<r.Length;i+=2){
                float a=(town.from+i/2*town.step)*Mathf.Deg2Rad,b=a+town.step*Mathf.Deg2Rad;
                Vector3 l=new Vector3(Mathf.Sin(a),0,Mathf.Cos(a))*(r[i]*100f),m=new Vector3(Mathf.Sin(b),0,Mathf.Cos(b))*(r[i+2]*100f);
                float rise=r[i+3]-r[i+1],foot=-60;
                quad(new Vector3(l.x,foot,l.z),new Vector3(m.x,foot,m.z),new Vector3(m.x,r[i+3],m.z),new Vector3(l.x,r[i+1],l.z),
                    new Vector3(-rise*Mathf.Cos(a),800,rise*Mathf.Sin(a)).normalized,rock,2);
            }
        }
        foreach(var t in town.towers){
            Color32 color=Hex(t.color);float x=t.w/2,z=t.d/2;
            for(int k=0;k<4;k++){
                int i=k==0?1:k==1?-1:0,j=k==2?1:k==3?-1:0;if(i*t.x+j*t.z>=0)continue; // only the sides that face the campus
                Vector3 a=new Vector3(t.x+(i-j)*x,t.foot,t.z+(j-i)*z),b=new Vector3(t.x+(i+j)*x,t.foot,t.z+(j+i)*z);
                quad(a,b,new Vector3(b.x,t.top,b.z),new Vector3(a.x,t.top,a.z),new Vector3(i,0,j),color,0);
            }
            quad(new Vector3(t.x-x,t.top,t.z-z),new Vector3(t.x+x,t.top,t.z-z),new Vector3(t.x+x,t.top,t.z+z),new Vector3(t.x-x,t.top,t.z+z),Vector3.up,color,0);
        }
        var mesh=new Mesh();mesh.name="Skyline";
        mesh.SetVertices(points);mesh.SetNormals(normals);mesh.SetColors(colors);mesh.SetUVs(0,kinds);mesh.SetTriangles(order,0);return mesh;
    }
}
