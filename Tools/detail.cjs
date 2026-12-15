const fs=require('fs'),dir='Assets/Resources/Ookayama/'
const l=JSON.parse(fs.readFileSync(dir+'Layout.json')),raw=fs.readFileSync(dir+'Geometry.bytes')
if(l.materials.some(m=>m.name==='Patinated roof')||l.materials[118].name!=='c3c9c9')throw Error('Expected original prepare.mjs layout')
function pts(p){let f=new Float32Array(raw.buffer,raw.byteOffset+p.offset,p.count*3);return Array.from({length:p.count},(_,i)=>Array.from(f.slice(i*3,i*3+3),v=>+v.toFixed(3)))}
const extra=[], batches=new Map()
let offset=raw.length
function mat(name,hex){
 const color=hex.match(/../g).map(x=>(parseInt(x,16)/255)**2.2)
 return l.materials.push({name,color:[...color,1],rough:.59})-1
}
const ivory=mat('Porcelain','e2e1dc'),metal=mat('Titanium','939798'),glass=mat('Smoke glass','30414a'),frame=mat('Bronze mullions','263136'),green=mat('Patinated roof','669e99'),solar=mat('PV','39465d')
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
for(const p of l.parts.filter(p=>p.name==='Facade')){
 const [X,,Z]=p.origin,V=pts(p),H=V[2][1],special=p.group.includes('百年')
 if(special){
 p.mat=ivory
 const win=l.parts.find(q=>q.group===p.group&&q.name==='Windows')
 win.remove=true
 // Replace repetitive punched windows with inset-looking stepped curtain walls.

 }
 if(H<7||p.group.includes('Annex'))continue
 let longest=0,roof
 for(let j=0;j<V.length;j+=6){
 const [x,,z]=V[j],[u,,v]=V[j+1],L=Math.hypot(u-x,v-z)
 if(L<.2)continue
 const c=(u-x)/L,d=(v-z)/L
 const P=(a,y,b)=>[X+x+c*a-d*b,y,Z+z+d*a+c*b]
 if(L>longest){longest=L;roof=P}
 box(P,ivory,L/2,H+.25,0,L+.1,.52,.24)
 box(P,metal,L/2,H+.53,0,L+.11,.07,.32)
 if(special){
 const n=Math.max(2,Math.round(L/1.55)),w=L/n
 for(let i=0;i<n;i++){
 const x=(i+.5)*w,h=3.45*(6-Math.floor(4*i/n))
 box(P,glass,x,h/2,.055,w-.04,h,.09)
 box(P,frame,x-w/2,h/2,.12,.075,h,.11)
 for(let y=1.725;y<h;y+=1.725)box(P,frame,x,y,.12,w,.064,.09)
 }
 }else if(L>10){
 box(P,ivory,L/2,H-.32,.04,L,.32,.38)
 box(P,metal,L/2,.42,.04,L,.84,.13)
 if(H>=30)for(let t=1;t<L;t+=4.2)box(P,ivory,t,H/2,.16,.2,H,.42)
 }
 }
 if(special){
 const P=(x,y,z)=>[X+15+.956*x-.293*z,y,Z-6+.293*x+.956*z]
 // Suspended half-cylinder with a glazed end and paired metal rims.
 const edge=(i,r,z)=>P(r*Math.cos(Math.PI*i/36),21.95-r*Math.sin(Math.PI*i/36),z)
 for(let i=0;i<36;i++){
 const A=(r,z)=>edge(i,r,z),B=(r,z)=>edge(i+1,r,z)
 quad(metal,A(7,-19),B(7,-19),B(7,-6),A(7,-6))
 quad(ivory,A(7,-19),A(5.25,-19),B(5.25,-19),B(7,-19))
 quad(glass,A(5.25,-18.94),P(0,21.95,-18.94),B(5.25,-18.94),B(5.25,-18.94))
 for(const z of [-19,-16,-13,-10])quad(frame,A(7.03,z),B(7.03,z),B(7.03,z+.055),A(7.03,z+.055))
 }
 box(P,metal,0,22,-12.5,14,.16,13)
 for(let i=-4.5;i<=4.5;i+=1.5){
 let h=Math.sqrt(5.25**2-i*i)
 box(P,frame,i,21.95-h/2,-19,h*.012+.035,h,.12)
 }
 box(P,metal,0,21.2,-19.04,13.8,1.48,.22)
 box(P,ivory,0,23,2,5,3.4,4)
 box(P,metal,0,26,2,.14,4,.14)
 for(const arr of batches.values())for(let k=0;k<arr.length;k+=3){arr[k]-=X;arr[k+2]-=Z} flush(p.group,p.origin)
 }else if(longest>28&&V.length===24&&Math.min(...V.filter((_,i)=>i%6===0).map(([x,,z],i)=>Math.hypot(x-V[i*6+1][0],z-V[i*6+1][2])))>11){
 const P=roof
 box(P,118,6,H+1.46,-5,6,2.9,5)
 box(P,ivory,6,H+3,-5,6.35,.2,5.35)
 for(let i=0;i<4;i++)box(P,frame,6,H+.8+i*.36,-2.45,4,.18,.12)
 if(H>15){
 for(let x=12;x<longest-3;x+=2.08)for(let z=-3;z>=-9;z-=2.6){
 box(P,metal,x,H+.34,z,2.05,.32,1.86)
 box(P,solar,x,H+.52,z,1.98,.06,1.78)
 }
 }else l.parts.find(q=>q.group===p.group&&q.name==='Roof').mat=green
 }

}
flush('Landscape/Academic facades',[0,0,0])
const all=Buffer.concat([raw,...extra])
l.parts=l.parts.filter(p=>!p.remove)
let off=0
const data=Buffer.concat(l.parts.map(p=>{
 const len=p.count*(3+(p.uv?2:0)+(p.normals?3:0))*4
 const buf=all.subarray(p.offset,p.offset+len)
 p.offset=off;off+=len;return buf
}))
fs.writeFileSync(dir+'Geometry.bytes',data)
fs.writeFileSync(dir+'Layout.json',JSON.stringify(l,null,1))
