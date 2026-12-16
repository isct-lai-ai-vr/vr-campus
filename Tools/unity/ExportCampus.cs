// Exports the campus scene made by the VRChat team so that Tools/campus.mjs can pack it for the web.
// This file does not belong to this Unity project: copy it to Assets/Editor of the project that
// holds LectureroomScene.unity and run
//   Unity -batchmode -projectPath <project> -executeMethod ExportCampus.Run -quit
// with CAMPUS_EXPORT set to an output folder. It writes scene.json, scene.bin, tex/ and light/.
using System; using System.Collections.Generic; using System.IO; using System.Linq;
using Unity.Collections; using UnityEditor; using UnityEditor.SceneManagement; using UnityEngine; using UnityEngine.Rendering;

public static class ExportCampus {
  const string Scene="Assets/Scenes/LectureroomScene.unity";
  static readonly string[] Roots={"OookayamaCampas","CampusGapCover"};
  // VRChat exhibits, not part of the campus
  static readonly string[] SkipGroups={"MirrorSystem","Portal","教室_合体"};
  static readonly string[] SkipShaders={"Custom/EnergyPortal","Custom/OrbitalVolumeSlice","Honkan/LightPool","Honkan/HoloGlass","Sprites/Default","Hidden/InternalErrorShader"};
  const int MaxTexture=1024,MaxNormal=512;
  static string outDir;
  static readonly Dictionary<string,string> files=new Dictionary<string,string>();
  static readonly List<string> textures=new List<string>();

  static string PathOf(Transform t){ var s=t.name; while(t.parent){t=t.parent;s=t.name+"/"+s;} return s; }
  static string J(string s)=>s==null?"null":"\""+s.Replace("\\","\\\\").Replace("\"","\\\"")+"\"";
  static string F(float f)=>f.ToString("R",System.Globalization.CultureInfo.InvariantCulture);
  static string C(Color c)=>$"[{F(c.r)},{F(c.g)},{F(c.b)},{F(c.a)}]";
  static string B(bool b)=>b?"true":"false";

  // Reads the source image (not the imported, block-compressed copy), halves it down to max and saves it.
  static string SaveTexture(Texture tex,bool alpha,int max){
    if(!tex)return null;
    string path=AssetDatabase.GetAssetPath(tex),key=path+tex.name+(alpha?"#a":"")+max;
    if(files.TryGetValue(key,out var known))return known;
    Texture2D src=null;bool own=false;
    if(new[]{".png",".jpg",".jpeg"}.Contains(Path.GetExtension(path).ToLowerInvariant())){
      src=new Texture2D(2,2,TextureFormat.RGBA32,true,true);own=src.LoadImage(File.ReadAllBytes(path));
    }
    if(!own)src=tex as Texture2D;
    if(!src)return null;
    int w=src.width,h=src.height;float s=Mathf.Min(1f,max/(float)Mathf.Max(w,h));
    int tw=Mathf.Max(4,Mathf.RoundToInt(w*s)),th=Mathf.Max(4,Mathf.RoundToInt(h*s));
    var dst=Shrink(src,tw,th,own?RenderTextureReadWrite.Linear:RenderTextureReadWrite.sRGB,own);
    double a=0,b=0,c=0,d=0;bool cut=false;
    foreach(var p in dst.GetPixels32()){
      double q=alpha?p.a/255.0:1;a+=Math.Pow(p.r/255.0,2.2)*q;b+=Math.Pow(p.g/255.0,2.2)*q;c+=Math.Pow(p.b/255.0,2.2)*q;d+=q;
      if(p.a<250)cut=true;
    }
    bool png=alpha&&cut;d=Math.Max(d,1e-6);
    string name="t"+files.Count.ToString("D3")+(png?".png":".jpg");
    File.WriteAllBytes(outDir+"/tex/"+name,png?dst.EncodeToPNG():dst.EncodeToJPG(80));
    files[key]=name;
    textures.Add($"{{\"file\":{J(name)},\"src\":{J(path)},\"w\":{tw},\"h\":{th},\"alpha\":{B(png)},\"avg\":[{F((float)(a/d))},{F((float)(b/d))},{F((float)(c/d))}]}}");
    UnityEngine.Object.DestroyImmediate(dst);if(own)UnityEngine.Object.DestroyImmediate(src);
    return name;
  }
  static Texture2D Shrink(Texture src,int tw,int th,RenderTextureReadWrite rw,bool linear,Material mat=null){
    var temp=new List<RenderTexture>();Texture cur=src;int cw=src.width,ch=src.height;
    do{
      cw=Mathf.Max(tw,cw/2);ch=Mathf.Max(th,ch/2);
      var r=RenderTexture.GetTemporary(cw,ch,0,RenderTextureFormat.ARGB32,rw);r.filterMode=FilterMode.Bilinear;
      if(mat&&temp.Count==0)Graphics.Blit(cur,r,mat);else Graphics.Blit(cur,r);
      temp.Add(r);cur=r;
    }while(cw>tw||ch>th);
    var prev=RenderTexture.active;RenderTexture.active=(RenderTexture)cur;
    var dst=new Texture2D(tw,th,TextureFormat.RGBA32,false,linear);dst.ReadPixels(new Rect(0,0,tw,th),0,0);dst.Apply();
    RenderTexture.active=prev;foreach(var r in temp)RenderTexture.ReleaseTemporary(r);
    return dst;
  }

  // The library's materials live inside a .blend file, which Unity only reads when Blender is
  // installed. Without it the renderers have none, so they are named after the mesh part instead.
  static string MissingMaterial(string renderer){
    var n=renderer.StartsWith("図書館_ver2_")?renderer.Substring("図書館_ver2_".Length):"コンクリート";
    n=System.Text.RegularExpressions.Regex.Replace(n,@"(_-?\d+){2}$","");
    return "図書館_"+n;
  }

  public static void Run(){
    EditorSceneManager.OpenScene(Scene);
    outDir=Environment.GetEnvironmentVariable("CAMPUS_EXPORT");
    foreach(var d in new[]{"tex","light"})Directory.CreateDirectory(outDir+"/"+d);
    var mats=new List<Material>();var matId=new Dictionary<Material,int>();var loose=new List<string>();var objects=new List<string>();
    long bytes=0;int skipped=0;
    using var bin=new BinaryWriter(File.Create(outDir+"/scene.bin"));

    void Write(Transform t,Mesh mesh,string path,Func<int,int> material,int light,Vector4 st,bool solid){
      var M=t.localToWorldMatrix;var N=M.inverse.transpose;bool flip=M.determinant<0;
      using var arr=MeshUtility.AcquireReadOnlyMeshData(mesh);var md=arr[0];int vc=md.vertexCount;
      var v=new NativeArray<Vector3>(vc,Allocator.Temp);md.GetVertices(v);
      var n=new NativeArray<Vector3>(vc,Allocator.Temp);if(md.HasVertexAttribute(VertexAttribute.Normal))md.GetNormals(n);
      var uv=new NativeArray<Vector2>(vc,Allocator.Temp);if(md.HasVertexAttribute(VertexAttribute.TexCoord0))md.GetUVs(0,uv);
      var uv2=new NativeArray<Vector2>(vc,Allocator.Temp);if(md.HasVertexAttribute(VertexAttribute.TexCoord1))md.GetUVs(1,uv2);else uv2.CopyFrom(uv);
      var col=new NativeArray<Color32>(vc,Allocator.Temp);bool hasColor=md.HasVertexAttribute(VertexAttribute.Color);if(hasColor)md.GetColors(col);
      for(int s=0;s<md.subMeshCount;s++){
        var d=md.GetSubMesh(s);if(d.topology!=MeshTopology.Triangles||d.indexCount==0)continue;
        int mat=material(s);if(mat<-2)continue;
        var idx=new NativeArray<int>(d.indexCount,Allocator.Temp);md.GetIndices(idx,s);
        var map=new Dictionary<int,int>();var order=new List<int>();var ids=new int[idx.Length];
        for(int i=0;i<idx.Length;i++){if(!map.TryGetValue(idx[i],out var q)){q=order.Count;map[idx[i]]=q;order.Add(idx[i]);}ids[i]=q;}
        long off=bytes;
        foreach(var i in order){
          var p=M.MultiplyPoint3x4(v[i]);var nn=N.MultiplyVector(n[i]).normalized;
          foreach(var f in new[]{p.x,p.y,p.z,nn.x,nn.y,nn.z,uv[i].x,uv[i].y,uv2[i].x*st.x+st.z,uv2[i].y*st.y+st.w})bin.Write(f);
          var c=hasColor?col[i]:new Color32(255,255,255,255);bin.Write(c.r);bin.Write(c.g);bin.Write(c.b);bin.Write(c.a);
        }
        for(int i=0;i+2<ids.Length;i+=3){bin.Write(ids[i]);bin.Write(ids[i+(flip?2:1)]);bin.Write(ids[i+(flip?1:2)]);}
        bytes+=order.Count*44L+ids.Length*4L;
        objects.Add($"{{\"path\":{J(path)},\"mat\":{mat},\"off\":{bytes-order.Count*44L-ids.Length*4L},\"v\":{order.Count},\"i\":{ids.Length},\"light\":{light},\"solid\":{B(solid)}}}");
        idx.Dispose();
      }
      v.Dispose();n.Dispose();uv.Dispose();uv2.Dispose();col.Dispose();
    }
    bool Wanted(string path){var k=path.Split('/');return Roots.Contains(k[0])&&!(k.Length>1&&SkipGroups.Contains(k[1]));}

    foreach(var r in UnityEngine.Object.FindObjectsByType<MeshRenderer>(FindObjectsInactive.Exclude).OrderBy(x=>PathOf(x.transform),StringComparer.Ordinal)){
      var path=PathOf(r.transform);if(!r.enabled||!Wanted(path))continue;
      var mf=r.GetComponent<MeshFilter>();if(!mf||!mf.sharedMesh){skipped++;Debug.LogWarning("no mesh: "+path);continue;}
      var shared=r.sharedMaterials;int light=r.lightmapIndex;if(light<0||light>=LightmapSettings.lightmaps.Length)light=-1;
      var hit=r.GetComponent<Collider>();
      Write(r.transform,mf.sharedMesh,path,s=>{
        var m=shared.Length>0?shared[Mathf.Min(s,shared.Length-1)]:null;
        if(!m){var name=MissingMaterial(r.name);int k=loose.IndexOf(name);if(k<0){k=loose.Count;loose.Add(name);}return 100000+k;}
        if(SkipShaders.Contains(m.shader.name))return -9;
        if(!matId.TryGetValue(m,out var id)){id=mats.Count;mats.Add(m);matId[m]=id;}
        return id;
      },light,r.lightmapScaleOffset,hit&&hit.enabled&&!hit.isTrigger);
    }
    // surfaces that can be walked on but are not drawn (ramps over kerbs, fills between ground tiles)
    foreach(var c in UnityEngine.Object.FindObjectsByType<MeshCollider>(FindObjectsInactive.Exclude).OrderBy(x=>PathOf(x.transform),StringComparer.Ordinal)){
      var path=PathOf(c.transform);var r=c.GetComponent<MeshRenderer>();
      if(!c.enabled||c.isTrigger||!c.sharedMesh||r&&r.enabled||!Wanted(path))continue;
      Write(c.transform,c.sharedMesh,path,s=>-2,-1,new Vector4(1,1,0,0),true);
    }

    var json=new List<string>();
    foreach(var m in mats){
      string sh=m.shader.name,main=null,normal=null,extra="";float G(string p,float d)=>m.HasProperty(p)?m.GetFloat(p):d;
      int mode=(int)G("_Mode",0);bool cut=sh=="Honkan/Foliage"||mode==1,clear=mode==2||mode==3;
      var st=new Vector4(1,1,0,0);var color=m.HasProperty("_Color")?m.GetColor("_Color"):Color.white;
      void Scale(string p){var a=m.GetTextureScale(p);var b=m.GetTextureOffset(p);st=new Vector4(a.x,a.y,b.x,b.y);}
      if(sh=="Campus/GroundBlend"){
        main=SaveTexture(m.GetTexture("_GrassTex"),false,MaxTexture);color=m.GetColor("_GrassColor");Scale("_GrassTex");
        extra=$",\"soil\":{J(SaveTexture(m.GetTexture("_SoilTex"),false,MaxTexture))},\"soilColor\":{C(m.GetColor("_SoilColor"))}";
      }else if(sh=="Campus/WindowBlind"){color=m.GetColor("_BlindColor");extra=$",\"flat\":{C(m.GetColor("_GlassColor"))}";}
      else if(m.HasProperty("_MainTex")){main=SaveTexture(m.GetTexture("_MainTex"),cut||clear,MaxTexture);Scale("_MainTex");}
      if(m.HasProperty("_BumpMap"))normal=SaveTexture(m.GetTexture("_BumpMap"),false,MaxNormal);
      bool glow=m.IsKeywordEnabled("_EMISSION")&&m.HasProperty("_EmissionColor");
      json.Add($"{{\"name\":{J(m.name)},\"shader\":{J(sh)},\"cutout\":{B(cut)},\"transparent\":{B(clear)},\"cutoff\":{F(G("_Cutoff",.5f))},\"color\":{C(color)},\"st\":[{F(st.x)},{F(st.y)},{F(st.z)},{F(st.w)}],\"tex\":{J(main)},\"normal\":{J(normal)},\"normalScale\":{F(G("_BumpScale",1))},\"emission\":{C(glow?m.GetColor("_EmissionColor"):Color.black)},\"emissionTex\":{J(glow&&m.HasProperty("_EmissionMap")?SaveTexture(m.GetTexture("_EmissionMap"),false,MaxTexture):null)},\"metallic\":{F(G("_Metallic",0))},\"smooth\":{F(G("_Glossiness",.5f))}{extra}}}");
    }
    // baked light (bounce light and lamps, without direct sun): stored as (value / 4) ^ (1 / 2.2)
    var lights=new List<string>();var encode=new Material(Shader.Find("Hidden/CampusLightEncode"));
    for(int i=0;i<LightmapSettings.lightmaps.Length;i++){
      var map=LightmapSettings.lightmaps[i].lightmapColor;Debug.Log($"lightmap {i} {map.width}x{map.height} {map.format}");
      var small=Shrink(map,Mathf.Min(map.width,2048),Mathf.Min(map.height,2048),RenderTextureReadWrite.Linear,true,encode);
      File.WriteAllBytes($"{outDir}/light/{i}.jpg",small.EncodeToJPG(82));lights.Add(J(i+".jpg"));
    }
    File.WriteAllText(outDir+"/scene.json","{\"materials\":[\n"+string.Join(",\n",json)+"\n],\"missing\":["+string.Join(",",loose.Select(J))+"],\"textures\":[\n"+string.Join(",\n",textures)+"\n],\"lights\":["+string.Join(",",lights)+"],\"objects\":[\n"+string.Join(",\n",objects)+"\n]}");
    Debug.Log($"EXPORT DONE {objects.Count} objects, {mats.Count} materials, {files.Count} textures, {bytes} bytes, {skipped} without mesh");
  }
}
