// Shared by Sky, Skyline and Neighbourhood: the world around the campus (Assets/CampusTour.Horizon.cs sets the
// colours for each weather). The web page does the same in Tools/preview-horizon.js. All colours are linear.
#ifndef CAMPUS_HORIZON
#define CAMPUS_HORIZON
#include "UnityCG.cginc"
float4 _Haze,_Zenith,_CloudLit,_CloudDark,_TownSun,_TownAir,_TownSunDir;
float4 _Mist;                  // x, y: start and end of the fog; z: clouds (0-1); w: snow (0 or 1)
float hash(float2 p){ float3 q=frac(float3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return frac((q.x+q.y)*q.z); }
// how much of a thing at distance d is lost in the air
float veil(float d){ return max(saturate((d-_Mist.x)/(_Mist.y-_Mist.x)),1-exp(-sqrt(d/90000))); }
float3 lightOn(float3 n){ return _TownAir.rgb*(.75+.25*n.y)+_TownSun.rgb*max(dot(n,_TownSunDir.xyz),0); }
static const float3 SNOW=float3(.8,.84,.88);
// glass of a wall (0-1): x along the wall, y above the foot
float windows(float2 at,float2 cell){
 float2 q=at/cell,f=frac(q),w=fwidth(q);float blur=saturate(max(w.x,w.y)*1.6-.4);
 return lerp(step(.22,f.x)*step(f.x,.78)*step(.34,f.y)*step(f.y,.8),.26,blur);
}
// right behind everything else
float4 farthest(float4 p){
#if UNITY_REVERSED_Z
 p.z=p.w*1e-6;
#else
 p.z=p.w*.999999;
#endif
 return p;
}
#endif
