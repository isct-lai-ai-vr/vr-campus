// Mountains and high-rise buildings, many kilometres away. They are drawn 200 times smaller around the
// eye, which looks the same, after the sky and behind everything else. The mesh is sorted: farthest first.
Shader "Campus/Skyline" {
 SubShader {
  Tags { "Queue"="Transparent-100" "RenderType"="Background" "IgnoreProjector"="True" }
  LOD 100
  Cull Off ZWrite Off
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma target 3.0
   #include "Horizon.cginc"
   struct appdata { float4 at:POSITION; float3 normal:NORMAL; float4 color:COLOR; float2 kind:TEXCOORD0; };
   struct v2f { float4 pos:SV_POSITION; float3 color:TEXCOORD0; float3 n:TEXCOORD1; float3 at:TEXCOORD2; float kind:TEXCOORD3; };
   v2f vert(appdata v){
    v2f o;float3 eye=_WorldSpaceCameraPos;
    o.pos=farthest(mul(UNITY_MATRIX_VP,float4(eye+(v.at.xyz-eye)*.005,1)));
    o.color=GammaToLinearSpace(v.color.rgb);o.n=v.normal;o.at=v.at.xyz;o.kind=v.kind.x;return o;
   }
   float4 frag(v2f i):SV_Target {
    float d=distance(i.at,_WorldSpaceCameraPos),lost=veil(d);float3 c=i.color;
    if(i.kind>.5){ // mountains: 1 at the ridge, 2 at the foot
     c=lerp(c,float3(.95,.97,1),max(smoothstep(1750,2250,i.at.y+260*hash(floor(i.at.xz/400))),_Mist.w*.6));
     c*=lightOn(normalize(i.n));lost=1-(1-lost)*(1-.75*(i.kind-1));
    }else{
     float w=windows(float2(dot(i.at.xz,float2(i.n.z,i.n.x)),i.at.y),float2(9,8))*step(i.n.y,.5);
     c*=(1-.45*w)*lightOn(i.n);
     lost=max(lost,(1-exp(-sqrt(d/14000)))*smoothstep(110,-20,i.at.y));
    }
    return float4(lerp(c,_Haze.rgb,lost),1);
   }
   ENDCG
  }
 }
}
