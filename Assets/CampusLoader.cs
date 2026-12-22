using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Builds the campus from Resources/Ookayama at start. Tools/campus.mjs writes the data and
// Tools/campus-data.mjs describes the format of Geometry.bytes.
public class CampusLoader : MonoBehaviour
{
    [Serializable] public class Layout {
        public Part[] parts; public Finish[] materials; public Mark[] marks,buildings;
        public string[] lights; public int[] daylight;
        public Area map; public Spot[] spots; public Place[] places;
    }
    [Serializable] public class Part {
        public string group,name;
        public int mat,offset,count,indices;
        public int solid;            // the first indices of the part that people collide with
        public float[] origin,uv;
        public int scale;
        public bool light,color;
        public float far;            // small things are drawn up to this distance
    }
    [Serializable] public class Finish {
        public string name,texture,normal;
        public float[] color,glow;
        public float rough,metal,cutoff,bump;
        public bool leaf,vertexColor,glowTexture;
    }
    [Serializable] public class Mark { public string name; public float x,y,z,height,w,d; }
    [Serializable] public class Area { public float x,z,w,h; }
    [Serializable] public class Spot { public string key; public Vector3 pos,aim; }
    [Serializable] public class Place { public string name,spot; public float x,z; }
    public const string Folder="Ookayama/";
    const int Details=8; // layer of the small things
    void Awake() { Assemble(transform); }

    static T Get<T>(string file) where T:UnityEngine.Object => Resources.Load<T>(Folder+System.IO.Path.GetFileNameWithoutExtension(file));
    static void Drop(UnityEngine.Object o){ if(Application.isPlaying)Destroy(o);else DestroyImmediate(o); }

    // The light maps baked in Unity become the layers of one texture; the last layer is plain daylight.
    // Stored as (value/4)^(1/2.2).
    static Texture2DArray LightMaps(Layout layout,bool keep){
        int n=layout.lights.Length,mip=!keep&&CampusDevice.LowEndHint()?1:0;
        Texture2DArray array=null;
        for(int i=0;i<=n;i++){
            var page=new Texture2D(2,2,TextureFormat.RGB24,true,true);
            if(i<n)page.LoadImage(Get<TextAsset>(layout.lights[i]).bytes);
            else{
                page.Reinitialize(array.width<<mip,array.height<<mip);
                var flat=new Color32[page.width*page.height];
                for(int k=0;k<flat.Length;k++)flat[k]=new Color32((byte)layout.daylight[0],(byte)layout.daylight[1],(byte)layout.daylight[2],255);
                page.SetPixels32(flat);page.Apply();
            }
            if(keep)page.Compress(true);
            if(array==null)array=new Texture2DArray(page.width>>mip,page.height>>mip,n+1,keep?page.format:TextureFormat.RGBA32,true,true){name="Light maps",wrapMode=TextureWrapMode.Clamp};
            if(keep)for(int m=0;m<page.mipmapCount;m++)array.SetPixelData(page.GetPixelData<byte>(m),m,i);
            else array.SetPixels32(page.GetPixels32(mip),i);
            Drop(page);
        }
        array.Apply(!keep,!keep);
        return array;
    }

    static Material Create(Finish f,Texture lights){
        var c=f.color;
        var mat=new Material(Resources.Load<Shader>(Folder+(c[3]<.999f?"BakedGlass":f.cutoff>0?"BakedLeaf":"Baked")));
        mat.name=f.name;
        // colours are linear and may exceed 1, so they go in as a plain vector
        mat.SetVector("_Tint",new Vector4(c[0],c[1],c[2],c[3]));
        mat.SetFloat("_Glossiness",1-f.rough);
        mat.SetFloat("_Metallic",f.metal);
        mat.SetFloat("_Cutoff",f.cutoff);
        mat.SetFloat("_Vertex",f.vertexColor?1:0);
        mat.SetTexture("_LightMaps",lights);
        if(!string.IsNullOrEmpty(f.texture))mat.mainTexture=Get<Texture2D>(f.texture);
        if(!string.IsNullOrEmpty(f.normal)){mat.SetTexture("_BumpMap",Get<Texture2D>(f.normal));mat.SetFloat("_BumpScale",f.bump);}
        if(f.glow!=null&&f.glow.Length==3){mat.SetVector("_Glow",new Vector4(f.glow[0],f.glow[1],f.glow[2]));mat.SetFloat("_GlowMap",f.glowTexture?1:0);}
        return mat;
    }

    static int cursor;
    static int[] Run(byte[] data,int n,bool wide){
        var a=new int[n];int last=0,o=cursor,mask=wide?65535:255;
        for(int i=0;i<n;i++){
            int z=wide?data[o+i]|data[o+n+i]<<8:data[o+i];
            a[i]=last=last+((z&1)!=0?-(z+1)/2:z/2)&mask;
        }
        cursor+=wide?2*n:n;
        return a;
    }
    static Mesh Read(Part p,byte[] data,bool bumpy,out int[] triangles){
        cursor=p.offset;
        int n=p.count;float k=Mathf.Max(1,p.scale);
        int[] x=Run(data,n,true),y=Run(data,n,true),z=Run(data,n,true),s=Run(data,n,false),t=Run(data,n,false);
        var mesh=new Mesh{name=p.name};
        var points=new Vector3[n];var normals=new Vector3[n];
        for(int i=0;i<n;i++){
            points[i]=new Vector3(x[i]*k/256f,y[i]*k/512f,z[i]*k/256f);
            float a=s[i]/127f-1,b=t[i]/127f-1,up=1-Mathf.Abs(a)-Mathf.Abs(b);
            if(up<0){float c=a;a=(1-Mathf.Abs(b))*(c<0?-1:1);b=(1-Mathf.Abs(c))*(b<0?-1:1);}
            normals[i]=new Vector3(a,up,b).normalized;
        }
        mesh.vertices=points;mesh.normals=normals;
        if(p.uv!=null&&p.uv.Length==4){
            int[] u=Run(data,n,true),v=Run(data,n,true);var uv=new Vector2[n];
            for(int i=0;i<n;i++)uv[i]=new Vector2(p.uv[0]+u[i]*p.uv[2],p.uv[1]+v[i]*p.uv[3]);
            mesh.uv=uv;
        }
        if(p.mat>=0){
            var baked=new Vector3[n];
            if(p.light){
                int[] u=Run(data,n,true),v=Run(data,n,true),page=Run(data,n,false);
                for(int i=0;i<n;i++)baked[i]=new Vector3(u[i]/65528f,v[i]/65528f,page[i]);
            }else for(int i=0;i<n;i++)baked[i]=new Vector3(.5f,.5f,7);
            mesh.SetUVs(1,baked);
        }
        if(p.color){
            int[] r=Run(data,n,false),g=Run(data,n,false),b=Run(data,n,false);var c=new Color32[n];
            for(int i=0;i<n;i++)c[i]=new Color32((byte)r[i],(byte)g[i],(byte)b[i],255);
            mesh.colors32=c;
        }
        triangles=new int[p.indices];int next=0;
        for(int i=0;i<p.indices;i++){
            int c=data[cursor+i]|data[cursor+p.indices+i]<<8;
            triangles[i]=next-c;if(c==0)next++;
        }
        mesh.triangles=triangles;
        if(bumpy)mesh.RecalculateTangents();
        return mesh;
    }

    public static void Assemble(Transform root, Action<UnityEngine.Object> save=null)
    {
        var layout=JsonUtility.FromJson<Layout>(Get<TextAsset>("Layout").text);
        byte[] data=Get<TextAsset>("Geometry").bytes;
        var pivots=new Dictionary<string,Vector3>();
        foreach(var b in layout.buildings)pivots[b.name]=new Vector3(b.x,b.y,b.z);
        var groups=new Dictionary<string,Transform>();
        Transform Group(string key) {
            if(groups.TryGetValue(key,out var result)) return result;
            int split=key.IndexOf('/');
            string category=key.Substring(0,split),title=key.Substring(split+1);
            if(!groups.TryGetValue(category,out var parent)){
                parent=new GameObject(category).transform;
                parent.SetParent(root,false);
                groups.Add(category,parent);
            }
            result=new GameObject(title).transform;
            result.SetParent(parent,false);
            if(pivots.TryGetValue(title,out var at))result.localPosition=at;
            groups.Add(key,result);
            return result;
        }

        var lights=LightMaps(layout,save!=null);
        save?.Invoke(lights);
        var materials=new List<Material>();
        foreach(var f in layout.materials){
            var mat=Create(f,lights);
            save?.Invoke(mat);
            materials.Add(mat);
        }
        // a few buildings (West 9, East 1, the terrace ...) have no collision shapes of their own
        var solid=new HashSet<string>();
        foreach(var p in layout.parts)if(p.solid>0||p.group.StartsWith("Landscape"))solid.Add(p.group);
        foreach(var p in layout.parts){
            if(!solid.Contains(p.group)&&p.far==0)p.solid=p.indices;
            var mesh=Read(p,data,p.mat>=0&&!string.IsNullOrEmpty(layout.materials[p.mat].normal),out var triangles);
            save?.Invoke(mesh);
            var obj=new GameObject(p.name);
            var group=Group(p.group);
            obj.transform.SetParent(group,false);
            obj.transform.localPosition=new Vector3(p.origin[0],p.origin[1],p.origin[2])-group.localPosition;
            if(p.mat>=0){
                obj.AddComponent<MeshFilter>().sharedMesh=mesh;
                var renderer=obj.AddComponent<MeshRenderer>();
                renderer.sharedMaterial=materials[p.mat];
                if(p.group=="Landscape/Underlay"||layout.materials[p.mat].color[3]<.999f)renderer.shadowCastingMode=ShadowCastingMode.Off;
                if(p.far>0)obj.layer=Details;
            }
            if(p.solid>0){
                var shape=mesh;
                if(p.solid<p.indices){
                    shape=new Mesh{name=p.name+" (collider)",vertices=mesh.vertices};
                    var part=new int[p.solid];Array.Copy(triangles,part,p.solid);
                    shape.triangles=part;
                    save?.Invoke(shape);
                }
                var collider=obj.AddComponent<MeshCollider>();
                collider.cookingOptions=MeshColliderCookingOptions.UseFastMidphase;
                collider.sharedMesh=shape;
            }
        }
        var sun=new GameObject("Afternoon sun").AddComponent<Light>();
        sun.transform.SetParent(root,false);
        sun.type=LightType.Directional;
        sun.transform.rotation=Quaternion.LookRotation(new Vector3(.027f,-.883f,-.468f)); // the direction the light maps were baked with
        sun.color=new Color(1,.95f,.87f);
        sun.intensity=1;
        sun.shadows=LightShadows.Soft;
        var cam=new GameObject("Main Camera").AddComponent<Camera>();
        cam.transform.SetParent(root,false);
        cam.tag="MainCamera";
        cam.clearFlags=CameraClearFlags.SolidColor;
        cam.backgroundColor=new Color32(198,220,234,255);
        cam.nearClipPlane=.12f;
        cam.farClipPlane=3600;
        cam.fieldOfView=58;
        var reach=new float[32];
        foreach(var p in layout.parts)reach[Details]=Mathf.Max(reach[Details],p.far);
        cam.layerCullDistances=reach;cam.layerCullSpherical=true;
        cam.gameObject.AddComponent<AudioListener>();
        var body=cam.gameObject.AddComponent<CharacterController>();
        body.radius=.32f;body.height=1.76f;body.center=new Vector3(0,-.68f,0);
        var tour=cam.gameObject.AddComponent<CampusTour>();
        tour.marks=layout.marks;tour.buildings=layout.buildings;
        tour.map=layout.map;tour.spots=layout.spots;tour.places=layout.places;
        tour.Overview();
        CampusTour.Lighting();
    }
}
