// Leaves, nets and gratings: cut out, seen from both sides
Shader "Campus/BakedLeaf" {
 Properties {
  _Tint ("Color (linear)", Vector) = (1,1,1,1)
  _MainTex ("Albedo", 2D) = "white" {}
  [Normal] _BumpMap ("Normal", 2D) = "bump" {}
  _BumpScale ("Normal strength", Float) = 1
  _Glossiness ("Smoothness", Range(0,1)) = 0.28
  _Metallic ("Metallic", Range(0,1)) = 0
  _Vertex ("Vertex colour", Range(0,1)) = 0
  _Glow ("Glow", Vector) = (0,0,0,0)
  _GlowMap ("Glow uses albedo", Range(0,1)) = 0
  _Cutoff ("Cutoff", Range(0,1)) = 0.45
  _LightMaps ("Light maps", 2DArray) = "" {}
 }
 SubShader {
  Tags { "Queue"="AlphaTest" "RenderType"="TransparentCutout" }
  LOD 300
  Cull Off
  CGPROGRAM
  #pragma surface surf Campus vertex:vert alphatest:_Cutoff fullforwardshadows addshadow nolightmap nodynlightmap nodirlightmap nometa
  #pragma target 3.5
  #include "UnityPBSLighting.cginc"
  #include "Baked.cginc"
  // Standard without the ambient light of the scene: the light maps hold it already
  SurfaceOutputStandard Plain(SurfaceCampus s){
   SurfaceOutputStandard o;
   o.Albedo=s.Albedo;o.Normal=s.Normal;o.Emission=s.Emission;o.Metallic=s.Metallic;o.Smoothness=s.Smoothness;o.Occlusion=s.Occlusion;o.Alpha=s.Alpha;
   return o;
  }
  inline half4 LightingCampus(SurfaceCampus s,float3 viewDir,UnityGI gi){ return LightingStandard(Plain(s),viewDir,gi); }
  inline void LightingCampus_GI(SurfaceCampus s,UnityGIInput data,inout UnityGI gi){
   LightingStandard_GI(Plain(s),data,gi);gi.indirect.diffuse=0;gi.light.color*=s.Sunlit;
  }
  void surf(Input IN, inout SurfaceCampus o) {
   float4 c=Surface(IN);float3 light=Baked(IN);
   o.Albedo=c.rgb;
   o.Normal=UnpackScaleNormal(tex2D(_BumpMap,IN.uv_MainTex),_BumpScale);
   o.Metallic=_Metallic*.75;
   o.Smoothness=_Glossiness;
   o.Occlusion=saturate(dot(light,.5)); // dims reflections in dark rooms
   o.Emission=c.rgb*(1-o.Metallic)*light+Glow(IN);
   o.Alpha=c.a;
   o.Sunlit=Sunlit(IN.sun);
  }
  ENDCG
 }
 // 軽量モード用（Shader.globalMaximumLOD=150 で選択される）
 SubShader {
  Tags { "Queue"="AlphaTest" "RenderType"="TransparentCutout" }
  LOD 100
  Cull Off
  CGPROGRAM
  #pragma surface surf Simple vertex:vert noambient noforwardadd nolightmap nodynlightmap nodirlightmap nometa alphatest:_Cutoff
  #pragma target 3.5
  #include "Baked.cginc"
  half4 LightingSimple(SurfaceCampus s,half3 lightDir,half atten){
   return half4(s.Albedo*_LightColor0.rgb*(saturate(dot(s.Normal,lightDir))*atten*s.Sunlit),s.Alpha);
  }
  void surf(Input IN, inout SurfaceCampus o) {
   float4 c=Surface(IN);
   o.Albedo=c.rgb;
   o.Emission=c.rgb*Baked(IN)+Glow(IN);
   o.Alpha=c.a;
   o.Sunlit=Sunlit(IN.sun);
  }
  ENDCG
 }
 Fallback "Transparent/Cutout/Diffuse"
}
