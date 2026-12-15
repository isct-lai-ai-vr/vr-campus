Shader "Campus/Glass" {
 Properties {
  _Color ("Color", Color) = (1,1,1,1)
  _MainTex ("Albedo", 2D) = "white" {}
  _Glossiness ("Smoothness", Range(0,1)) = 0.28
  _Metallic ("Metallic", Range(0,1)) = 0
 }
 SubShader {
  Tags { "Queue"="Transparent" "RenderType"="Transparent" }
  LOD 300
  Cull Off
  CGPROGRAM
  #pragma surface surf Standard fullforwardshadows alpha:fade
  #pragma target 3.0
  sampler2D _MainTex;
  fixed4 _Color;
  half _Glossiness;
  half _Metallic;
  struct Input { float2 uv_MainTex; };
  void surf(Input IN, inout SurfaceOutputStandard o) {
   fixed4 c=tex2D(_MainTex,IN.uv_MainTex)*_Color;
   o.Albedo=c.rgb;
   o.Metallic=_Metallic;
   o.Smoothness=_Glossiness;
   o.Alpha=c.a;
  }
  ENDCG
 }
 // 軽量モード用（Shader.globalMaximumLOD=150 で選択される）
 SubShader {
  Tags { "Queue"="Transparent" "RenderType"="Transparent" }
  LOD 100
  Cull Off
  CGPROGRAM
  #pragma surface surf Lambert noforwardadd nolightmap nodynlightmap nodirlightmap nometa alpha:fade
  sampler2D _MainTex;
  fixed4 _Color;
  struct Input { float2 uv_MainTex; };
  void surf(Input IN, inout SurfaceOutput o) {
   fixed4 c=tex2D(_MainTex,IN.uv_MainTex)*_Color;
   o.Albedo=c.rgb;
   o.Alpha=c.a;
  }
  ENDCG
 }
 Fallback "Diffuse"
}
