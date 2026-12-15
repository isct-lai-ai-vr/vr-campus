// Video coordinates are estimates in the project's metre grid. Run after detail.cjs.
const fs=require('fs'),dir=process.argv[2]||'Assets/Resources/Ookayama/'
const l=JSON.parse(fs.readFileSync(dir+'Layout.json')),raw=fs.readFileSync(dir+'Geometry.bytes')
const extra=[], batches=new Map()
let offset=raw.length
function vertices(p){return new Float32Array(raw.buffer,raw.byteOffset+p.offset,p.count*3)}
function pts(p){const v=vertices(p);return Array.from({length:p.count},(_,i)=>Array.from(v.subarray(i*3,i*3+3)))}
function mat(name,hex){
 const color=hex.match(/../g).map(x=>(parseInt(x,16)/255)**2.2)
 return l.materials.push({name,color:[...color,1],rough:.59})-1
}
const ivory=148,metal=149,glass=150,frame=151,green=152,solar=153
function quad(m,...v){
 if(!batches.has(m))batches.set(m,[])
 batches.get(m).push(...v[0],...v[1],...v[2],...v[0],...v[2],...v[3])
}
function box(P,m,x,y,z,w,h,d){
 const v=Array.from({length:8},(_,i)=>P(x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2))
 for(const q of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]])quad(m,...q.map(i=>v[i]))
}
function flush(group,origin){
 for(const [m,v] of batches){
 const buf=Buffer.from(new Float32Array(v).buffer)
 l.parts.push({group,origin,name:l.materials[m].name+' detail',mat:m,offset,count:v.length/3,solid:false,uv:false,normals:false})
 offset+=buf.length;extra.push(buf)
 }
 batches.clear()
}
// Metre axes along the north wall of W8E. Datum: Honkan forecourt.
const c=Math.cos(.1367),s=Math.sin(.1367)
const basis=(x,z)=>(u,y,v)=>[x+c*u+s*v,y,z-s*u+c*v]
const local=(x,z)=>([X,y,Z])=>[c*(X-x)-s*(Z-z),y,s*(X-x)+c*(Z-z)]
const W=basis(-60.35,-43.1),H=basis(79.017,-108.065),west=local(-60.35,-43.1),hon=local(79.017,-108.065)
const D=8.24,zero=[0,0,0]
if(l.parts.some(p=>p.name==='West terrace'))throw Error('Already applied')
// Height is a piecewise planar surface shared by the renderer and walking collider.
const U=[-39,-25,-6,-3,0,36,53,60],V=[-59,-53,-34,-28,-24,-21,-19.5,-18,-17.03,-16,-10,-4,-1,0,1.5,2.6]
function level(u,v){
 const end=Math.min((u+39)/14,(60-u)/7,1)
 const e=Math.min(v<=-17.02?(60-u)/24:1,end,(0-v)/1,(v+24)/4.5,(v+20)/.5+Math.max(0,(36-u)/17))
 const w=Math.min(end,(2.6-v)/1.1,(v+59)/6,(-u-3)/3)
 return -D*Math.max(0,e,w)
}
function depth(u,v){
 let i=U.findIndex(a=>a>=u),j=V.findIndex(a=>a>=v)
 if(i<=0||j<=0)return 0
 let a=U[i-1],b=V[j-1],t=(u-a)/(U[i]-a),r=(v-b)/(V[j]-b)
 return (1-Math.max(t,r))*level(a,b)+Math.min(t,r)*level(U[i],V[j])+Math.max(0,t-r)*level(U[i],b)+Math.max(0,r-t)*level(a,V[j])
}
const buffers=new Map()
function replace(p,v){p.count=v.length/3;buffers.set(p,Buffer.from(new Float32Array(v).buffer))}
function cut(poly,fn){
 const out=[]
 for(let i=0;i<poly.length;i++){
  let a=poly[i],b=poly[(i+1)%poly.length],x=fn(a),y=fn(b)
  if(x>=0)out.push(a)
  if(x*y<0)out.push(a.map((q,j)=>q+(b[j]-q)*x/(x-y)))
 }
 return out
}
function emit(out,poly){
 for(let i=1;i+1<poly.length;i++){
  let a=poly[0],b=poly[i],d=poly[i+1]
  if(Math.abs((b[0]-a[0])*(d[2]-a[2])-(b[2]-a[2])*(d[0]-a[0]))<1e-6)continue
  for(let [u,y,v] of [a,b,d])out.push(...W(u,y+depth(u,v),v))
 }
}
function drape(out,tri){
 let poly=tri.map(west)
 const planes=[p=>p[0]+39,p=>60-p[0],p=>p[2]+59,p=>2.6-p[2]]
 if(planes.some(f=>poly.every(a=>f(a)<=0))){out.push(...tri.flat());return}
 for(let f of planes){
  emit(out,cut(poly,p=>-f(p)));poly=cut(poly,f)
 }
 for(let i=1;i<U.length;i++){
  const col=cut(cut(poly,p=>p[0]-U[i-1]),p=>U[i]-p[0])
  if(!col.length)continue
  for(let j=1;j<V.length;j++){
   const cell=cut(cut(col,p=>p[2]-V[j-1]),p=>V[j]-p[2])
   const diag=p=>(p[0]-U[i-1])/(U[i]-U[i-1])-(p[2]-V[j-1])/(V[j]-V[j-1])
   emit(out,cut(cell,diag));emit(out,cut(cell,p=>-diag(p)))
  }
 }
}
// Trim legacy west-side paving to the neighbouring footprints.
const masks=[]
for(const p of l.parts.filter(p=>p.name==='Roof'&&/Annex 80$|西2号館 |西講義棟1 |西8号館\(W\)/.test(p.group))){
 const v=pts(p).map(q=>q.map((a,i)=>a+p.origin[i]))
 for(let i=0;i<v.length;i+=3){
  let tri=v.slice(i,i+3)
  let edges=tri.map(([x,,z],j)=>{
   const [u,,w]=tri[(j+1)%3],normal=([a,,b])=>((u-x)*(b-z)-(w-z)*(a-x))/(Math.hypot(u-x,w-z)||1)
   let sign=Math.sign(normal(tri[(j+2)%3]))
   return q=>sign*normal(q)+.025
  })
  masks.push(edges)
 }
}
function trim(poly,idx,output){
 for(let k=idx;k<masks.length;k++){
  const tests=masks[k]
  if(tests.some(f=>poly.every(q=>f(q)<=0)))continue
  for(const f of tests){
   const outside=cut(poly,q=>-f(q))
   if(outside.length>=3)trim(outside,k+1,output)
   poly=cut(poly,f)
  }
  return
 }
 for(let j=1;j+1<poly.length;j++)drape(output,[poly[0],poly[j],poly[j+1]])
}

const length=l.parts.length
for(let p of l.parts){
 if(/西8号館|Annex 102$/.test(p.group))p.origin[1]=-D
 if(p.group==='Landscape/Promenade paving'&&p.mat===160){
  const f=vertices(p)
  for(let k=18;k<36;k+=3){
   const [x,y,z]=hon([f[k],f[k+1],f[k+2]])
   const q=H(x,y,Math.max(z,53.25))
   f[k]=q[0];f[k+2]=q[2]
  }
 }
 if([123,124,125,126,127,128,129,130,131,132].includes(p.mat)&&/^Landscape\/(Ground|Paths|Gardens|Campus)$/.test(p.group)&&!p.group.includes('Lawn relief')){
  const v=pts(p),out=[]
  if(p.mat===131){
   for(let i of [3541,3542,3544]){
    const [x,y,z]=hon(v[i]);v[i]=H(x,y,-55.5)
   }
  }
  if(p.mat===132)for(let i of [451,452,454,493,494,496]){v[i][0]+=.58;v[i][2]-=.08}
  for(let k=0;k<v.length;k+=3){
   if(p.mat===131&&k>=3600&&k<3648)continue
   if(p.mat===132&&[468,516,462,1404,1410,1416,1422,1428,1434,1440,1470,1842,2448,2454,2460].includes(k-k%6))continue
   if([131,132].includes(p.mat)&&v[k][0]<0&&v[k][0]>-120&&v[k][2]<-25&&v[k][2]>-190)trim(v.slice(k,k+3),0,out);else drape(out,v.slice(k,k+3))
  }
  replace(p,out)
  if(p.mat===123){p.name='West terrace';p.solid=true}
 }
 // Set back the road-facing walls only. Keep the far edge and attached roof trim together.
 if(/大岡山東[12]号館/.test(p.group)||p.group.endsWith('Academic facades')){
  const f=vertices(p)
  for(let k=0;k<f.length;k+=3){
   let [x,,z]=hon([f[k]+p.origin[0],0,f[k+2]+p.origin[2]])
   if(x<13||x>61||z> -53.2||z< -79.5)continue
   const delta=(x<33?4.4:1.55)*Math.min(1,(z+79.5)/25)
   f[k]-=s*delta;f[k+2]-=c*delta
  }
 }
}
const path=(P,m,a,b,width,y)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],t=width/2/Math.hypot(dx,dz)
 const q=(r,k)=>P(r[0]-dz*t*k,y,r[1]+dx*t*k)
 quad(m,q(a,-1),q(a,1),q(b,1),q(b,-1))
}
function route(P,m,v,w,y){
 for(let j=1;j<v.length;j++){
  path(P,m,v[j-1],v[j],w,y+j*.00045)
  if(j<v.length-1){
   const [x,z]=v[j]
   for(let k=0;k<16;k++){
    const q=n=>P(x+w*.5*Math.cos(n*Math.PI/8),y-.001,z+w*.5*Math.sin(n*Math.PI/8))
    const a=P(x,y-.001,z)
    if(!batches.has(m))batches.set(m,[])
    batches.get(m).push(...a,...q(k+1),...q(k))
   }
  }
 }
}
// Narrow service lane behind Honkan; preserve connections at both ends.
const rear=[[-75.9,-53.4],[-30,-53.6],[-19,-55.6],[17,-55.6],[23,-52.45],[54,-52.45],[64,-45.85],[71.55,-45.85]]
route(H,131,rear,3.25,.081)
for(let side of [-1,1])route(H,156,rear.map(([x,z])=>[x,z+side*1.39]),.085,.097)
route(H,132,[[10.4,-55.55],[10.4,-53.65]],2,.102)
route(H,132,[[-21,-54.9],[-21,-59.8]],2,.103)
route(H,132,[[67,-45.9],[67,-43]],2.6,.108)
// North plaza to E entrance and 3F passage. Continue above the lower courtyard.
const approach=[[0,56.7],[-18,56.7],[-32,53.2],[-72,53.2],[-82,52.5],[-125,47.1],[-143,46.9]]
console.log('entry local',west(H(-143,0,48.9)))
route(H,160,approach,2.6,.184)
route(H,157,approach,.26,.201)
flush('Landscape/Honkan streets',zero)

// West courtyard stair descending from the east road, on the south side of W8E.
const t=8.24/48
for(let j=0;j<48;j++){
 const x=59.75-j*.5,y=.1-t*j
 box(W,160,x,y-.24,-18.22,.501,.48,2.1)
 box(W,164,x+.19,y+.006,-18.22,.075,.014,2.1)
}
flush('Landscape/W8 stair',zero)
for(let p of l.parts.filter(p=>p.group==='Landscape/W8 stair'))p.solid=p.mat===160
for(let z of [-19.33,-17.11]){
 for(let j=0;j<=12;j++)box(W,164,60-j*2,.53-j*D/12,z,.075,1.05,.075)
 const P=(x,y,v)=>W(x,1.03+(x-60)*D/24+y,z+v)
 box(P,164,48,0,0,24.2,.085,.09)
}
route(W,160,[[.8,-18.28],[36,-18.28]],2.25,-D+.102)
route(W,160,[[60,-18.22],[65,-18.22],[70,-15],[70,-9]],2.1,.109)
route(W,160,[[57,1.7],[58,-7.7],[65,-8]],2.1,.114)
box(W,162,3.9,3.38,1.28,7.5,.26,2.7)
for(let x of [.6,7.18])box(W,164,x,1.65,2.5,.16,3.25,.16)
box(W,160,4,.036,1.34,7.8,.16,2.5)
flush('Landscape/W8 entrance',zero)
let cursor=0
const data=Buffer.concat(l.parts.map((p,i)=>{
 const b=i>=length?extra[i-length]:buffers.get(p)||raw.subarray(p.offset,p.offset+p.count*4*(3+(p.uv?2:0)+(p.normals?3:0)))
 p.offset=cursor;cursor+=b.length;return b
}))
fs.writeFileSync(dir+'Geometry.bytes',data)
fs.writeFileSync(dir+'Layout.json',JSON.stringify(l,null,1))
if(process.argv[2])fs.writeFileSync(dir+'surface.txt',[U,V,level,depth].map((x,i)=>i<2?'const '+(i?'V':'U')+'='+JSON.stringify(x):String(x)).join('\n'))




