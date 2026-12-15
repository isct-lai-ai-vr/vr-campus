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
// Rebuild after site.cjs. Local X/Z in metres, Y up.
// https://www.ssc.titech.ac.jp/amap/home/ookayama/west/bldg8e_bldg8w/
if(l.materials.some(m=>m.name==='W8 stone'))throw Error('West 8 already processed')
const stone=mat('W8 stone','d5cbbb'),shade=mat('W8 reveals','414140'),cap=mat('W8 aluminium','adb4b5'),blue=mat('W8 glazing','507484'),sky=mat('W8 reflected sky','829da5'),dark=mat('W8 core','293a40'),deck=mat('W8 membrane','89a69f')
const wings=l.parts.filter(p=>p.name==='Facade'&&p.group.includes('西8号館'))
if(wings.length!==2)throw Error('Missing original footprints')
const link=l.parts.find(p=>p.group.endsWith('/Annex 102')&&p.name==='Facade')
if(!link||Math.abs(link.origin[0]+61.99)>.01)throw Error('Check passage footprint')
const segments=[]
for(let p of [...wings,link]){
 const v=pts(p)
 for(let i=0;i<v.length;i+=6){
 const [x,,z]=v[i],[u,,w]=v[i+1]
 segments.push([x+p.origin[0],z+p.origin[2],u-x,w-z])
 }
}
// The earlier detailing pass batched facade strips as 36-vertex boxes.
const chunks=[]
for(const p of l.parts){
 if(p.group===link.group)continue
 if(p.group.includes('西8号館')&&p.name==='Windows')continue
 const size=p.count*(3+(p.uv?2:0)+(p.normals?3:0))*4
 let buf=raw.subarray(p.offset,p.offset+size)
 if(p.group==='Landscape/Academic facades'&&[148,149].includes(p.mat)){
  const keep=[],v=vertices(p)
  for(let k=0;k<v.length;k+=108){
   let x=0,z=0
   for(let j=k;j<k+108;j+=3){x+=v[j]/36;z+=v[j+2]/36}
   if(!segments.some(([a,b,u,w])=>{
    const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*w)/(u*u+w*w)))
    return Math.hypot(x-a-t*u,z-b-t*w)<.27
   }))keep.push(buf.subarray(k*4,(k+108)*4))
  }
  buf=Buffer.concat(keep);p.count=buf.length/12
 }
 chunks.push([p,buf])
}
l.parts=chunks.map(q=>q[0])
const original=l.parts.length
const basis=(x,z,c,d)=>(u,y,v)=>[x+c*u-d*v,y,z+d*u+c*v]
const glassPanel=(P,m,x,y,z,w,h)=>quad(m,P(x-w/2,y-h/2,z),P(x+w/2,y-h/2,z),P(x+w/2,y+h/2,z),P(x-w/2,y+h/2,z))
for(const p of wings){
 const east=p.group.includes('(E)'),N=east?10:11,S=4.12,H=N*S
 const roof=l.parts.find(q=>q.group===p.group&&q.name==='Roof')
 p.mat=stone;roof.mat=deck
 for(let q of [p,roof]){
  const f=vertices(q)
  for(let j=1;j<f.length;j+=3)if(f[j]>1)f[j]=H
 }
 const v=pts(p)
 for(let i=0;i<v.length;i+=6){
  const [x,,z]=v[i],[u,,w]=v[i+1],L=Math.hypot(u-x,w-z),P=basis(x,z,(u-x)/L,(w-z)/L)
  box(P,stone,L/2,H+.43,0,L+.09,.86,.28)
  box(P,cap,L/2,H+.9,0,L+.14,.1,.36)
  box(P,shade,L/2,.38,.05,L,.76,.14)
  const round=!east&&i<66
  if(round){
   for(let k=0;k<N;k++)box(P,dark,L/2,k*S+2.2,.04,L+.02,1.65,.15)
   continue
  }
  if(L<3)continue
  const bays=Math.max(1,Math.round((L-1)/6.45)),pitch=(L-1)/bays
  for(let k=0;k<N;k++){
   const y=k*S+2.18
   for(let j=0;j<bays;j++){
    const cx=.5+pitch*(j+.5),width=pitch-.65
    const entrance=k===2&&((east&&i===36&&j===0)||(!east&&i===72&&j===0))
    const h=entrance?3.2:1.82,cy=entrance?k*S+1.64:y
    box(P,shade,cx,cy,.065,width,h,.16)
    const n=Math.max(2,Math.round(width/1.21)),step=(width-.18)/n
    for(let m=0;m<n;m++){
     const a=cx+(m-(n-1)*.5)*step
     const tint=(j*37+m*7+k*13)%11
     glassPanel(P,tint<1?sky:tint<9?blue:dark,a,cy,.155,step-.056,h-.19)
    }
    box(P,cap,cx,cy-h*.5,.18,width+.06,.095,.34)
    box(P,shade,cx,cy+h*.5,.145,width+.08,.12,.29)
    if(width>4)glassPanel(P,shade,cx,cy+.39,.17,width,.06)
   }
  }
  if(L>30){
   for(let j=1;j<bays;j++)box(P,118,.5+j*pitch,H/2,.025,.052,H,.058)
   box(P,ivory,L/2,H-.13,.13,L,.27,.39)
  }
 }
 const R=east?basis(-2.1,-8,.991,-.134):basis(7,-6,-.132,-.991)
 box(R,stone,12,H+1.78,0,10,3.56,7)
 box(R,ivory,12,H+3.6,0,10.5,.19,7.5)
 for(let k=0;k<6;k++)box(R,shade,12,H+.61+k*.36,3.55,7.8,.17,.15)
 for(let j=0;j<6;j++){
  const t=22+j*3.65
  box(R,cap,t,H+.8,2,2.95,1.6,2.45)
  for(let a of [-.69,.69])box(R,dark,t+a,H+1.62,2,1.12,.065,1.47)
  for(let k=0;k<4;k++)box(R,shade,t,H+.4+k*.27,3.25,2.6,.11,.09)
 }
 for(let k=0;k<3;k++)box(R,ivory,26,H+.33,-1.3-k*.43,32,.22,.22)
 if(!east){
  // Circular rooftop lantern above the rounded stair core.
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16,P=basis(12.55+4.72*Math.cos(a),-6.04+4.72*Math.sin(a),Math.sin(a),-Math.cos(a))
   box(P,dark,0,H+1.93,0,1,3.86,.28)
   box(P,cap,0,H+2.2,.17,.085,3.2,.09)
   box(P,stone,0,H+3.96,0,1.06,.47,.8)
   quad(deck,P(-.53,H+4.21,.37),P(.53,H+4.21,.37),[12.55,H+4.21,-6.04],[12.55,H+4.21,-6.04])
  }
 }
 flush(p.group,p.origin)
}
// Replace full-height generic infill using its surveyed footprint.
const B=basis(-2.72,3.43,.991,-.134)
for(let y of [8.19,11.92])box(B,stone,0,y,0,6.65,.36,6.32)
box(B,blue,0,10.05,0,6.56,3.44,5.87)
for(let s of [-1,1]){
 for(let j=-3;j<=3;j++)box(B,shade,j,10.05,s*2.95,.09,3.45,.12)
 box(B,cap,0,9.32,s*2.99,6.45,.09,.12)
}
flush(link.group,link.origin)
for(const p of l.parts.filter(p=>p.group===link.group)){p.solid=p.mat===stone||p.mat===blue;p.name='W8 3F '+p.name}
let cursor=0
const data=Buffer.concat(l.parts.map((p,i)=>{
 const b=i<original?chunks[i][1]:extra[i-original]
 p.offset=cursor;cursor+=b.length;return b
}))
fs.writeFileSync(dir+'Geometry.bytes',data)
fs.writeFileSync(dir+'Layout.json',JSON.stringify(l,null,1))

