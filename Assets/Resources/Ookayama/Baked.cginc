// Shared by Baked, BakedLeaf and BakedGlass. The sun is a real light; its shadows come from one
// picture of the whole campus taken from the sun at start (CampusTour.SunShadows), so they reach as
// far as the view and cost nothing per frame. All other light comes from the light maps
// (layer = z of the second uv set). Colours in vertices are square roots.
#ifndef CAMPUS_BAKED
#define CAMPUS_BAKED
sampler2D _MainTex,_BumpMap;
float4 _Tint,_Glow;
half _Glossiness,_Metallic,_BumpScale,_Vertex,_GlowMap,_Land,_Person;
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
// Rooms: which places have a roof over them, and the light of the ceiling lamps there. preview-map.js does the same.
sampler2D_float _RoofMap;      // Roofs.bytes: the highest surface of every square metre
float4 _RoofArea;              // west edge, south edge, 1/width, 1/depth; zero while there is no map
static const float3 RoomLight=float3(.92,.89,.84);
float Roof(float2 c){ float2 v=tex2Dlod(_RoofMap,float4((c+.5)*_RoofArea.zw,0,0)).rg*255;return floor(v.x+.5)+floor(v.y+.5)/256-40; }
// 0 in a room, 1 in the open air. Each metre of the map is judged by itself and then blended, for a soft edge.
float OpenAir(float3 p){
 if(_RoofArea.z<=0)return 1;
 float2 q=p.xz-_RoofArea.xy,c=floor(q),f=q-c;
 float4 h=smoothstep(-.7,-.3,p.y-float4(Roof(c),Roof(c+float2(1,0)),Roof(c+float2(0,1)),Roof(c+1)));
 return lerp(lerp(h.x,h.y,f.x),lerp(h.z,h.w,f.x),f.y);
}
float3 Baked(Input IN){
 float3 baked=pow(UNITY_SAMPLE_TEX2DARRAY(_LightMaps,IN.baked).rgb,2.2)*4,p=IN.worldPos;
 float3 up=normalize(cross(ddx(p),ddy(p))+1e-9);
 if(dot(up,_WorldSpaceCameraPos-p)<0)up=-up;
 // what counts is the space in front of a surface: a floor looks up, a wall sideways and a ceiling down
 float outside=OpenAir(p+lerp(up*1.6,float3(0,.4,0),_Person));
 // Lamps everywhere: the same light in every corner. The baked light only adds a little depth.
 float3 lamps=RoomLight*(.86+.08*up.y+.05*up.x+.03*up.z)+baked*.3/(1+dot(baked,1/3.));
 return lerp(lamps,baked*(1-_CampusDim),outside);
}
float3 Glow(Input IN){ return _Glow.rgb*lerp(1,tex2D(_MainTex,IN.uv_MainTex).rgb,_GlowMap); }
#endif
