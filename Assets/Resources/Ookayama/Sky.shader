// Sky with clouds; below the horizon the city goes on
Shader "Campus/Sky" {
 SubShader {
  Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
  LOD 100
  Cull Off ZWrite Off
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #pragma target 3.0
   #include "Horizon.cginc"
   struct v2f { float4 pos:SV_POSITION; float3 dir:TEXCOORD0; };
   v2f vert(float4 v:POSITION){ v2f o;o.pos=UnityObjectToClipPos(v);o.dir=v.xyz;return o; }
   float noise(float2 p){
    float2 i=floor(p),f=frac(p);f=f*f*(3-2*f);
    return lerp(lerp(hash(i),hash(i+float2(1,0)),f.x),lerp(hash(i+float2(0,1)),hash(i+float2(1,1)),f.x),f.y);
   }
   float cloud(float2 p){
    float s=0,a=.5;
    for(int i=0;i<4;i++){s+=a*noise(p);p=float2(1.6*p.x-1.2*p.y,1.2*p.x+1.6*p.y)+7.3;a*=.5;}
    return s;
   }
   float4 frag(v2f i):SV_Target {
    float3 d=normalize(i.dir),c;
    if(d.y>0){
     float cover=_Mist.z,glow=max(dot(d,_TownSunDir.xyz),0);
     c=lerp(_Haze.rgb,_Zenith.rgb,1-exp(-d.y*3.4));
     if(cover<.9)c+=float3(1,.93,.8)*(pow(glow,900)*6+pow(glow,24)*.16);
     float2 p=d.xz/(d.y+.16)*1.5+_Time.y*float2(.0035,.0012);
     float n=cloud(p),thick=smoothstep(.98-cover*.62,1.2-cover*.42,n+.12),lit=saturate(.62+(n-cloud(p+_TownSunDir.xz*.22+.04))*2.6);
     c=lerp(c,lerp(_CloudDark.rgb,_CloudLit.rgb,lit),thick*smoothstep(.015,.2,d.y)*.94);
    }else{
     float up=max(_WorldSpaceCameraPos.y+18,3),far=up/max(-d.y,1e-4);
     float2 g=_WorldSpaceCameraPos.xz+d.xz*far,k=floor(g/float2(15,12)),w=fwidth(g/15);
     float blur=saturate(max(w.x,w.y)*1.3-.2);
     c=lerp(float3(.08,.085,.08),float3(.36,.35,.33),lerp(hash(k),.5,blur))*lightOn(float3(0,1,0));
     c=lerp(c,SNOW*lightOn(float3(0,1,0)),_Mist.w*.8);
     c=lerp(c,_Haze.rgb,max(veil(far),1-exp(-sqrt(far/14000)))); // thick air close to the ground
    }
    return float4(c,1);
   }
   ENDCG
  }
 }
}
