using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

public class CampusLoader : MonoBehaviour
{
    [Serializable] public class Layout { public Part[] parts; public Finish[] materials; public Mark[] marks; }
    [Serializable] public class Part {
        public string group,name;
        public int mat,offset,count;
        public bool uv,normals,solid;
        public float[] origin;
    }
    [Serializable] public class Finish {
        public string name,texture;
        public float[] color;
        public float rough,metal;
        public bool doubleSide;
    }
    [Serializable] public class Mark { public string name; public float x,z,height; }
    public const string Folder="Ookayama/";
    void Awake() { Assemble(transform); }

    public static void Assemble(Transform root, Action<UnityEngine.Object> save=null)
    {
        var layout=JsonUtility.FromJson<Layout>(Resources.Load<TextAsset>(Folder+"Layout").text);
        byte[] data=Resources.Load<TextAsset>(Folder+"Geometry").bytes;
        var groups=new Dictionary<string,Transform>();
        Transform Group(string key, float[] origin) {
            if(groups.TryGetValue(key,out var result)) return result;
            int split=key.IndexOf('/');
            string category=key.Substring(0,split);
            if(!groups.TryGetValue(category,out var parent)){
                parent=new GameObject(category).transform;
                parent.SetParent(root,false);
                groups.Add(category,parent);
            }
            result=new GameObject(key.Substring(split+1)).transform;
            result.SetParent(parent,false);
            result.localPosition=new Vector3(origin[0],origin[1],origin[2]);
            groups.Add(key,result);
            return result;
        }

        var materials=new List<Material>();
        foreach(var f in layout.materials){
            var c=f.color;
            bool glass=c[3]<.999f;
            var mat=new Material(Resources.Load<Shader>(Folder+(glass?"Glass":"Solid")));
            mat.name=f.name;
            mat.color=new Color(c[0],c[1],c[2],c[3]).gamma;
            mat.SetFloat("_Glossiness",1-f.rough);
            mat.SetFloat("_Metallic",f.metal);
            if(!string.IsNullOrEmpty(f.texture))
                mat.mainTexture=Resources.Load<Texture2D>(Folder+System.IO.Path.GetFileNameWithoutExtension(f.texture));
            save?.Invoke(mat);
            materials.Add(mat);
        }
        foreach(var p in layout.parts){
            int cursor=p.offset;
            float[] Read(int length){
                var array=new float[length];
                Buffer.BlockCopy(data,cursor,array,0,length*4);
                cursor+=length*4;
                return array;
            }
            Vector3[] Triples(){
                var v=new Vector3[p.count]; var a=Read(p.count*3);
                for(int j=0;j<v.Length;j++)v[j]=new Vector3(a[j*3],a[j*3+1],a[j*3+2]);
                return v;
            }
            var mesh=new Mesh{name=p.name,indexFormat=p.count>65535?IndexFormat.UInt32:IndexFormat.UInt16};
            mesh.vertices=Triples();
            if(p.uv){
                var a=Read(p.count*2); var uv=new Vector2[p.count];
                for(int j=0;j<p.count;j++)uv[j]=new Vector2(a[j*2],a[j*2+1]);
                mesh.uv=uv;
            }
            int[] indices=new int[p.count];
            for(int j=0;j<p.count;j++)indices[j]=j;
            mesh.triangles=indices;
            if(p.normals)mesh.normals=Triples();else mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            save?.Invoke(mesh);
            var obj=new GameObject(p.name);
            obj.transform.SetParent(Group(p.group,p.origin),false);
            obj.AddComponent<MeshFilter>().sharedMesh=mesh;
            var renderer=obj.AddComponent<MeshRenderer>();
            renderer.sharedMaterial=materials[p.mat];
            if(p.group.StartsWith("Landscape/") && p.group!="Landscape/Trees" && p.group!="Landscape/District")
                renderer.shadowCastingMode=ShadowCastingMode.Off;
            if(p.solid)obj.AddComponent<MeshCollider>().sharedMesh=mesh;
        }
        if(!System.Array.Exists(layout.parts, p=>p.name=="West terrace" && p.solid)){
        var ground=new GameObject("Walkable surface");
        ground.transform.SetParent(root,false);
        var box=ground.AddComponent<BoxCollider>();
        box.center=new Vector3(0,-.5f,0);
        box.size=new Vector3(1240,1,1320);
        }
        var sun=new GameObject("Afternoon sun").AddComponent<Light>();
        sun.transform.SetParent(root,false);
        sun.type=LightType.Directional;
        sun.transform.rotation=Quaternion.Euler(48,-38,0);
        sun.color=new Color(1,.945f,.85f);
        sun.intensity=1.13f;
        sun.shadows=LightShadows.Soft;
        var cam=new GameObject("Main Camera").AddComponent<Camera>();
        cam.transform.SetParent(root,false);
        cam.tag="MainCamera";
        cam.clearFlags=CameraClearFlags.SolidColor;
        cam.backgroundColor=new Color(.68f,.82f,.91f);
        cam.nearClipPlane=.12f;
        cam.farClipPlane=1450;
        cam.fieldOfView=58;
        cam.gameObject.AddComponent<AudioListener>();
        var body=cam.gameObject.AddComponent<CharacterController>();
        body.radius=.32f;body.height=1.76f;body.center=new Vector3(0,-.68f,0);
        var tour=cam.gameObject.AddComponent<CampusTour>();
        tour.marks=layout.marks;
        tour.Overview();
        CampusTour.Lighting();
    }
}
