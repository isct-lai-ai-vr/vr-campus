// Shared by Baked, BakedLeaf and BakedGlass. The sun is a real light; its shadows come from one
// picture of the whole campus taken from the sun at start (CampusTour.SunShadows), so they reach as
// far as the view and cost nothing per frame. All other light comes from the light maps
// (layer = z of the second uv set). Colours in vertices are square roots.
#ifndef CAMPUS_BAKED
#define CAMPUS_BAKED
sampler2D _MainTex,_BumpMap;
float4 _Tint,_Glow;
half _Glossiness,_Metallic,_BumpScale,_Vertex,_GlowMap,_Land;
sampler2D _LandMap;float4 _LandArea; // CampusTour.Horizon.cs
float3 _CampusDim; // how much of the baked light the weather takes away (0 = none)
UNITY_DECLARE_TEX2DARRAY(_LightMaps);
sampler2D_float _SunDepth;
float4 _SunDepth_TexelSize;
float4x4 _SunMatrix;
float _SunReady;
struct Input { float2 uv_MainTex; float3 baked; float3 sun; float4 tint:COLOR; float3 worldPos; };
struct SurfaceCampus { half3 Albedo; float3 Normal; half3 Emission; half Metallic,Smoothness,Occlusion,Alpha,Sunlit; };
void vert(inout appdata_full v,out Input o){
 UNITY_INITIALIZE_OUTPUT(Input,o);
 o.baked=v.texcoord1.xyz;
 float3 at=mul(unity_ObjectToWorld,v.vertex).xyz+UnityObjectToWorldNormal(v.normal)*.14;
 o.sun=mul(_SunMatrix,float4(at,1)).xyz;
}
float4 Surface(Input IN){
 float4 c=tex2D(_MainTex,IN.uv_MainTex)*_Tint;
 c.rgb*=lerp(1,IN.tint.rgb*IN.tint.rgb,_Vertex);
 if(_Land>.5)c.rgb=tex2Dlod(_LandMap,float4((IN.worldPos.xz-_LandArea.xy)/_LandArea.z,0,0)).rgb*.8;
 return c;
}
float Seen(float2 uv,float depth){ return step(depth,DecodeFloatRGBA(tex2Dlod(_SunDepth,float4(uv,0,0)))); }
half Sunlit(float3 p){
 float2 size=_SunDepth_TexelSize.xy,t=p.xy*_SunDepth_TexelSize.zw-.5,f=frac(t),a=(floor(t)+.5)*size;
 float z=p.z-.0001;
 float lit=lerp(lerp(Seen(a,z),Seen(a+float2(size.x,0),z),f.x),lerp(Seen(a+float2(0,size.y),z),Seen(a+size,z),f.x),f.y);
 float2 edge=abs(p.xy-.5);
 return _SunReady<.5||max(edge.x,edge.y)>.498?1:lit;
}
float3 Baked(Input IN){ return pow(UNITY_SAMPLE_TEX2DARRAY(_LightMaps,IN.baked).rgb,2.2)*4*(1-_CampusDim); }
float3 Glow(Input IN){ return _Glow.rgb*lerp(1,tex2D(_MainTex,IN.uv_MainTex).rgb,_GlowMap); }
#endif
