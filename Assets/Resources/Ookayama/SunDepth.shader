// Distance from the sun, packed into the four channels of an ordinary picture (Baked.cginc reads it)
Shader "Campus/SunDepth" {
 CGINCLUDE
 #include "UnityCG.cginc"
 float4x4 _SunMatrix;
 sampler2D _MainTex;
 float4 _MainTex_ST,_Tint;
 float _Cutoff;
 struct v2f { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; float depth:TEXCOORD1; };
 v2f vert(appdata_base v){
  v2f o;
  o.pos=UnityObjectToClipPos(v.vertex);
  o.uv=TRANSFORM_TEX(v.texcoord,_MainTex);
  o.depth=mul(_SunMatrix,mul(unity_ObjectToWorld,v.vertex)).z;
  return o;
 }
 ENDCG
 SubShader {
  Tags { "RenderType"="Opaque" }
  Pass {
   Cull Off
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   float4 frag(v2f i):SV_Target { return EncodeFloatRGBA(min(i.depth,.9999)); }
   ENDCG
  }
 }
 SubShader {
  Tags { "RenderType"="TransparentCutout" }
  Pass {
   Cull Off
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   float4 frag(v2f i):SV_Target {
    clip(tex2D(_MainTex,i.uv).a*_Tint.a-_Cutoff);
    return EncodeFloatRGBA(min(i.depth,.9999));
   }
   ENDCG
  }
 }
}
