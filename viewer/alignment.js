// Local metres, X east / Z south. OSM node 12959181270 is the pedestrian
// boundary crossing, distinct from the vehicle gate at 190.79,-153.38.
export const entrance=[184.92,-164.49]
export const crossing=[58.81,-174.66,68.45,-146.12]
export const field={x:-170,z:23,angle:-.109,width:64,length:102}
export const fieldEdge=[-87.49,37.67]
// OpenStreetMap ways 24475097, 894766170, 894766169, 384975451.
// First underground segment only. Never add these to the walking graph.
export const tunnels=[
  [26.31,-162.73,253.13,-241.07],
  [27.85,-156.91,255.7,-234.09],
  [29.37,-154.3,256.93,-230.73],
  [30.38,-149.02,261.12,-219.31]
]
export function centroid(p){
 let x=0,z=0,total=0
 for(let i=0;i<p.length;i+=2){
   const j=(i+2)%p.length,cross=p[i]*p[j+1]-p[j]*p[i+1]
   total+=cross;x+=cross*(p[i]+p[j]);z+=cross*(p[i+1]+p[j+1])
 }
 return {x:x/(3*total),z:z/(3*total)}
}
export function mainField(data){
 return data.areas.find(a=>a.k==='pitch'&&a.p.some((v,i)=>v===fieldEdge[0]&&a.p[i+1]===fieldEdge[1]))
}
// Sample the actual Oimachi line at fixed distances, including an underground
// lead-out so that the cars disappear behind the portal one by one.
export function railPath(data){
 const [x,z,tx,tz]=tunnels[1]
 const line=data.rails.find(p=>p.at(-2)===x&&p.at(-1)===z)
 const points=[...line,tx,tz],segments=[]
 let length=0
 for(let i=2;i<points.length;i+=2){
   const u=points[i-2],v=points[i-1],dx=points[i]-u,dz=points[i+1]-v
   const len=Math.hypot(dx,dz)
   segments.push({u,v,dx:dx/len,dz:dz/len,start:length,end:length+len})
   length+=len
 }
 return {length:segments.at(-1).start,at(s){
   const a=segments.find(a=>s<=a.end)||segments.at(-1)
   return {x:a.u+(s-a.start)*a.dx,z:a.v+(s-a.start)*a.dz,yaw:Math.atan2(-a.dz,a.dx)}
 }}
}
