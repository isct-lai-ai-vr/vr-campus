// The neighbourhood: its ground (_Ground = 1, colour from the map) and its houses and trees
Shader "Campus/Neighbourhood" {
 Properties { _Ground ("Ground", Float) = 0 _Bias ("Depth bias", Float) = 0 }
 SubShader {
  Tags { "Queue"="Geometry+10" "RenderType"="Opaque" }
  LOD 100
  Cull Off
  Offset [_Bias],[_Bias]
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma target 3.0
   #include "Horizon.cginc"
   sampler2D _LandMap;float4 _LandArea;float _Ground;
   struct appdata { float4 at:POSITION; float3 normal:NORMAL; float4 color:COLOR; float2 wall:TEXCOORD0; };
   struct v2f { float4 pos:SV_POSITION; float3 color:TEXCOORD0; float3 n:TEXCOORD1; float3 at:TEXCOORD2; float2 wall:TEXCOORD3; };
   v2f vert(appdata v){
    v2f o;o.pos=mul(UNITY_MATRIX_VP,float4(v.at.xyz,1));o.color=GammaToLinearSpace(v.color.rgb);o.n=v.normal;o.at=v.at.xyz;o.wall=v.wall;return o;
   }
   float4 frag(v2f i):SV_Target {
    float3 land=tex2D(_LandMap,(i.at.xz-_LandArea.xy)/_LandArea.z).rgb*.8;
    float glass=windows(i.wall,float2(2.7,3.05))*step(0,i.wall.y)*(1-_Ground);
    float3 n=normalize(i.n),c=lerp(i.color*.85,land,_Ground);
    c=lerp(c,float3(.1,.13,.16),glass*.62);
    if(i.wall.y>=0)c*=.72+.28*smoothstep(0,5,i.wall.y);
    c=lerp(c,SNOW,_Mist.w*smoothstep(.35,.75,n.y)*.9)*lightOn(n);
    return float4(lerp(c,_Haze.rgb,veil(distance(i.at,_WorldSpaceCameraPos))),1);
   }
   ENDCG
  }
 }
}
