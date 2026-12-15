// Video coordinates are estimates in the project's metre grid. Run after detail.cjs.
const fs=require('fs'),dir=process.argv[2]||'Assets/Resources/Ookayama/'
const l=JSON.parse(fs.readFileSync(dir+'Layout.json')),raw=fs.readFileSync(dir+'Geometry.bytes')
if(l.materials.length!==154||l.materials[152].name!=='Patinated roof')throw Error('Run once after detail.cjs')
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

const zero=[0,0,0],world=(x,y,z)=>[x,y,z]
const coord=(x,z,c,d)=>(u,y,v)=>[x+c*u-d*v,y,z+c*v+d*u]
const color=h=>h.match(/../g).map(v=>(parseInt(v,16)/255)**2.2).concat(1)
const turf=mat('Artificial turf','386d42'),stripe=mat('Turf bands','457948'),white=mat('Pitch markings','efeeda'),ochre=mat('Guidance strip','d2ac50'),clay=mat('Infield','994b39'),steel=mat('North fins','49565e'),pale=mat('Paving','bcb7af'),joint=mat('Paver joints','888782')
const flat=(P,m,x,z,w,d,y)=>quad(m,P(x-w/2,y,z-d/2),P(x-w/2,y,z+d/2),P(x+w/2,y,z+d/2),P(x+w/2,y,z-d/2))
function ring(P,m,x,z,r,width,y,a=0,b=2*Math.PI){
 for(let i=0;i<64;i++){
 const pt=(j,t)=>P(x+t*Math.cos(a+(b-a)*j/64),y,z+t*Math.sin(a+(b-a)*j/64))
 quad(m,pt(i,r),pt(i,r-width),pt(i+1,r-width),pt(i+1,r))
 }
}
// 01:45-02:01. The avenue has a yellow strip and a green canopy in the footage.
for(const [i,h] of Object.entries({144:'527043',145:'769151',146:'618347',147:'405f39',125:'819653',126:'386e42',129:'b5afa6',131:'65696b',132:'b5aea0',137:'928d85',138:'c7c4bc',139:'a49d94'}))l.materials[i].color=color(h)
const A=coord(92.95,9,.99075,-.13572)
flat(A,pale,0,0,7.1,129,.135)
flat(A,ochre,0,0,.29,129,.151)
for(let i=-64;i<=64;i+=2)flat(A,joint,0,i,7.1,.032,.141)
for(let i=-3;i<=3;i++)if(i)flat(A,joint,i,0,.024,129,.143)
for(let side of [-1,1]){
 box(A,ivory,side*3.62,.102,0,.19,.12,129)
 for(let k=-6;k<=6;k++){
  flat(A,125,side*5.7,k*9,3.45,7.7,.136)
  for(let j of [-1,1])box(A,metal,side*5.7,.1,k*9+3.88,3.5,.116,.09)
 }
}
flat(A,pale,0,-62,20,7,.158)
flat(A,ochre,0,-62,.29,7,.17)
for(let side of [-1,1])for(let j=0;j<4;j++)box(A,steel,side*(2.6+j*1.8),.56,-59,.16,.88,.16)
flush('Landscape/Promenade paving',zero)
// Walkable lawn relief with smooth falloff to nearby paths.
const roads=[]
for(let p of l.parts.filter(p=>[131,132].includes(p.mat))){
 const v=pts(p)
 for(let i=0;i<v.length;i+=6){
 const [x,,z]=v[i],[u,,w]=v[i+1],[a,,b]=v[i+5]
 if(x<5||x>120||z< -95||z>95)continue
 roads.push([(x+a)/2,(z+b)/2,u-x,w-z,Math.hypot(a-x,b-z)/2])
 }
}
function hill(x,z){
 let edge=Math.min(x-32,73+.135*z-x,z+34,34-z)
 for(const [a,b,u,v,r] of roads){
  const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
  edge=Math.min(edge,Math.hypot(x-a-u*t,z-b-v*t)-r-1.1)
 }
 const f=Math.max(0,Math.min(1,edge/6))
 return [x,.022+f*f*(3-2*f)*(1.05+.35*Math.cos(z*.23)),z]
}
for(let x=31;x<79;x++)for(let z=-35;z<35;z++){
 const v=[hill(x,z),hill(x,z+1),hill(x+1,z+1),hill(x+1,z)]
 if(v.some(q=>q[1]>.035))quad(125,...v)
}
flush('Landscape/Lawn relief',zero)
l.parts.at(-1).solid=true
// 03:02. North-south football field and overlapping baseball practice area.
const F=coord(-162,-19,.9896,.144)
for(let i=0;i<14;i++)flat(F,i%2?turf:stripe,0,(i-6.5)*7,66,7,.112)
for(const sign of [-1,1]){
 flat(F,white,sign*30,0,.14,94,.125)
 flat(F,white,0,sign*47,60,.14,.125)
 for(const [w,d] of [[40,16.5],[18,5.5]]){
  flat(F,white,0,sign*(47-d),w,.14,.125)
  for(let s of [-1,1])flat(F,white,s*w/2,sign*(47-d/2),.14,d,.125)
 }
 for(let s of [-1,1])box(F,white,s*3.66,1.34,sign*47,.12,2.44,.12)
 box(F,white,0,2.56,sign*47,7.45,.12,.12)
 for(let j=-40;j<=40;j+=5)flat(F,ochre,sign*18,j,.95,.11,.132)
 flat(F,ochre,sign*24,0,.1,87,.134)
}
flat(F,white,0,0,60,.14,.127)
ring(F,white,0,0,9.15,.15,.128)
for(const [x,z] of [[54,-17],[35,2],[16,-17],[35,-36],[35,-17]]){
 ring(F,clay,x,z,2.65,2.64,.141)
 flat(F,white,x,z,.48,.48,.149)
}
ring(F,white,54,-17,46,.14,.145,Math.PI*.75,Math.PI*1.25)
for(let z of [-47,47])for(let x of [-31,31]){
 box(F,metal,x,9,z,.27,18,.27)
 box(F,frame,x,18,z,3,1,.35)
 box(F,ivory,x,18,z-Math.sign(z)*.2,2.85,.87,.08)
}
flush('Landscape/Sports ground',zero)
// 02:49 and 03:14. Use local building coordinates for facade details.
for(let p of l.parts.filter(p=>p.name==='Roof')){
 if(/西1号館|北実験棟/.test(p.group))p.mat=green
 if(/北3号館/.test(p.group))p.mat=frame
}
for(let p of l.parts.filter(p=>p.name==='Facade'&&/北3号館|西1号館|Annex 99$|サークル棟3 /.test(p.group))){
 const v=pts(p),north=p.group.includes('北3'),west=p.group.includes('西1')
 p.mat=north?frame:west?115:118
 for(let j=0;j<v.length;j+=6){
  const [x,,z]=v[j],[a,H,b]=v[j+2],L=Math.hypot(a-x,b-z)
  if(L<4)continue
  const P=coord(x,z,(a-x)/L,(b-z)/L)
  if(north){
   for(let y=3;y<H;y+=.79)box(P,steel,L/2,y,.64,L,.18,.92)
   for(let u=.35;u<L;u+=1.6)box(P,metal,u,H/2+1.4,.55,.071,H-2.8,.15)
   for(let y=4;y<H;y+=5.7)box(P,glass,L/2,y,.68,L,.65,.98)
  }else if(west){
   for(let y of [4.4,9,13.6,17.45])box(P,ivory,L/2,y,.14,L,.26,.45)
   if(L>30){
    box(P,green,L/2,4.25,1.2,8,.25,2.5)
    for(let s of [-1,1])box(P,115,L/2+s*3.6,2,2.15,.34,4,.34)
   }
  }else if(L>30){
   for(let u=0;u<L;u+=3.6)box(P,ivory,u,H/2,.12,.22,H,.36)
   if(H>11&&j===6)box(P,ivory,L/2,H+.75,-9.5,L,1.4,19)
  }
 }
 flush(p.group,p.origin)
}
// Raise the existing track and rail meshes together. Ramp back to grade outside the field.
function rise(x){let t=Math.max(0,Math.min(1,(x+365)/105,(-53-x)/90));return 6.1*t*t*(3-2*t)}
for(const p of l.parts.filter(p=>[133,134].includes(p.mat))){
 const v=pts(p),buf=vertices(p)
 for(let i=0;i<p.count;i++)buf[3*i+1]+=rise(v[i][0])
 if(p.mat!==133)continue
 for(let j=0;j<v.length;j+=6){
  const [a,,b]=v[j],[u,,w]=v[j+1],[c,,d]=v[j+5]
  const x=(a+c)/2,z=(b+d)/2,L=Math.hypot(u-a,w-b)
  if(!L||Math.max(rise(x),rise(x+u-a))<.01)continue
  const P=coord(x,z,(u-a)/L,(w-b)/L)
  const n=Math.ceil(L/15)
  for(let i=0;i<n;i++){
   const t=L*(i+.5)/n,h=rise(P(t,0,0)[0])
   if(h>1.2)box(P,metal,t,(h-.65)/2,0,1.1,h-.65,1.45)
  }
  for(let side of [-1,1]){
   const q=(t,k)=>{let pt=P(t,0,side*1.5);pt[1]=rise(pt[0])+k;return pt}
   quad(metal,q(0,-.77),q(L,-.77),q(L,.09),q(0,.09))
  }
 }
}
flush('Landscape/Railway piers',zero)
// Entrance street visible behind Taki Plaza at 00:21.
const street=[[190.79,153.38],[179.46,135.29],[177.77,123.6],[182.42,109.9],[172.04,48.86]]
for(let i=1;i<street.length;i++){
 const [x,z]=street[i-1],[a,b]=street[i],L=Math.hypot(a-x,b-z),P=coord(x,z,(a-x)/L,(b-z)/L)
 flat(P,131,L/2,0,L+.7,6.6,.092+i*.001)
 for(const side of [-1,1]){
  flat(P,white,L/2,side*2.91,L,.10,.112)
  flat(P,pale,L/2,side*3.9,L,1.15,.101+i*.001)
  box(P,ivory,L/2,.086,side*3.28,L,.145,.14)
 }
 if(i===4){
  for(let k=-3;k<=3;k++)flat(P,white,9,k*.82,3.3,.41,.125)
  for(let u=15;u<L-2;u+=6)flat(P,white,u,0,2.9,.1,.119)
  flat(P,white,12,1.47,.32,2.75,.121)
 }
}
for(let k=0;k<8;k++)box(world,steel,161+k*1.65,.46,122+k*.43,.15,.80,.15)
flush('Landscape/Gate street',zero)

// Evergreen groups lining the Honkan approach. Keep the diagonal walkways clear.
l.materials[66].color=color('688646')
const trees=[]
for(let [x,z,h] of [[38,-26,15],[42,-26,12],[49,-29,16],[56,-31,13],[62,-31,17],[66,-27,12],[39,17,12],[43,22,13],[47,24,11],[58,6,14],[52,10,10],[104,-29,14],[102,-35,16],[103,-22,12],[99,-41,15],[105,-15,10]]){
 if(roads.some(([a,b,u,v,r])=>{const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));return Math.hypot(x-a-t*u,z-b-t*v)<r+1}))continue
 box(world,140,x,h*.23,z,.58,h*.46,.58)
 for(let k=0;k<5;k++){
 const base=h*(.18+.132*k),R=h*(.25-.033*k)
 for(let i=0;i<10;i++){
 const point=(j,r,y)=>[x+r*Math.cos(.628319*j+k),y,z+r*Math.sin(.628319*j+k)]
 quad([143,141,142,141,143][k],point(i,R,base),point(i,R*.09,base+h*.29),point(i+1,R*.09,base+h*.29),point(i+1,R,base))
 }
 }
 trees.push([x,z])
}
console.log('Evergreens',trees.length)
flush('Landscape/Trees',zero)

fs.writeFileSync(dir+'Geometry.bytes',Buffer.concat([raw,...extra]))
fs.writeFileSync(dir+'Layout.json',JSON.stringify(l,null,1))


