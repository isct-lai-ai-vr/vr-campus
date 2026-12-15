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
// After districts.cjs. Preserve footprint shells and generate the details in local metres.
if(l.materials.length!==180)throw Error('Expected districts.cjs output')
const targets=l.parts.filter(p=>p.name==='Facade'&&/大岡山(西1|南[78]|北[12])号館/.test(p.group))
if(targets.length!==5)throw Error('Check building groups')
const groups=new Set(targets.map(p=>p.group)),old=new Map(),edges=[]
const stone=mat('W1 limestone','b4a58f'),sand=mat('W1 cut stone','d8cdb9'),reveal=mat('Window reveal','232b30'),bronze=mat('Bronze','58473b'),zinc=mat('Weathered copper','568c84'),ice=mat('Reflected sky','7996a0'),smoke=mat('Low reflection','476270'),ink=mat('Mullions','344048'),silver=mat('Satin metal','b0b9bb'),white=mat('Render','e4e1d8'),tile=mat('North tiles','c4bdb1')
const orient=(x,z,c,d)=>(u,y,v)=>[x+c*u-d*v,y,z+d*u+c*v]
for(let p of targets){
 const v=pts(p)
 for(let i=0;i<v.length;i+=6){
 let [x,,z]=v[i],[a,,b]=v[i+1]
 edges.push([x+p.origin[0],z+p.origin[2],a-x,b-z])
 }
}
l.parts=l.parts.filter(p=>!groups.has(p.group)||['Facade','Roof'].includes(p.name))
for(let p of l.parts.filter(p=>(p.group.endsWith('/Academic facades')||p.group.includes('百年記念館'))&&[148,149].includes(p.mat))){
 const v=pts(p),keep=[]
 for(let i=0;i<v.length;i+=3){
 const x=p.origin[0]+(v[i][0]+v[i+1][0]+v[i+2][0])/3,z=p.origin[2]+(v[i][2]+v[i+1][2]+v[i+2][2])/3
 if(!edges.some(([a,b,u,w])=>{const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*w)/(u*u+w*w)));return Math.hypot(x-a-t*u,z-b-t*w)<.55}))keep.push(...v[i],...v[i+1],...v[i+2])
 }
 p.count=keep.length/3;old.set(p,Buffer.from(new Float32Array(keep).buffer))
}
const base=l.parts.length
function pane(P,m,x,y,d,w,h){quad(m,P(x-w/2,y-h/2,d),P(x+w/2,y-h/2,d),P(x+w/2,y+h/2,d),P(x-w/2,y+h/2,d))}
function arch(P,x,y,r,h,d,portico=false){
 const spring=y+h-r,edge=(i,k,z)=>P(x+k*Math.cos(i*Math.PI/20),spring+k*Math.sin(i*Math.PI/20),z)
 const R=r+.19
 for(let i=0;i<20;i++){
 const a=edge(i,r,d),b=edge(i+1,r,d)
 quad(i===9||i===10?white:sand,a,edge(i,R,d),edge(i+1,R,d),b)
 quad(stone,a,b,edge(i+1,r,.065),edge(i,r,.065))
 if(portico){
  const top=j=>P(x+R*Math.cos(j*Math.PI/20),y+h+.54,d-.04)
  quad(stone,edge(i,R,d-.04),top(i),top(i+1),edge(i+1,R,d-.04))
 }
 const q=P(x,spring,.062)
 if(!batches.has(reveal))batches.set(reveal,[])
 batches.get(reveal).push(...q,...edge(i,r,.062),...edge(i+1,r,.062))
 }
 pane(P,reveal,x,(y+spring)/2,.061,2*r,spring-y)
 pane(P,portico?bronze:glass,x,(y+spring)/2,.068,r*1.77,spring-y-.14)
 for(let t of [-1,1]){
 box(P,sand,x+t*(r+.095),(spring+y)/2,d/2,.19,spring-y,d)
 box(P,sand,x+t*(r+.095),spring,d/2,.32,.14,d+.12)
 }
 box(P,bronze,x,(y+spring)/2,.085,.055,spring-y,.052)
 box(P,bronze,x,spring,.088,r*2,.07,.064)
}
function windows(P,n,L,H,style){
 let pitch=(L-1.05)/n,w=pitch-.52
 for(let j=0;j<n;j++){
 const x=.525+(j+.5)*pitch
 const y=H[0],h=H[1],m=Math.max(2,Math.round(w/1.25))
 box(P,reveal,x,y,.055,w,h,.14)
 for(let i=0;i<m;i++)pane(P,(i+3*j+Math.floor(y))%6<2?ice:smoke,x-w/2+(i+.5)*w/m,y,.131,w/m-.075,h-.14)
 pane(P,ink,x,y+.29*h,.14,w,.065)
 box(P,silver,x,y-h/2,.17,w+.13,.088,.36)
 if(style==='south')box(P,white,x,y+h/2+.12,.29,w+.35,.14,.74)
 }
}
for(const p of targets){
 const g=p.group,W=g.includes('西1'),S=g.includes('南'),seven=g.includes('南7'),N=W?2:S?8:g.includes('北1')?4:6
 const roof=l.parts.find(q=>q.name==='Roof'&&q.group===g)
 p.mat=W?stone:S?white:tile
 const H=W?11.25:pts(p)[2][1],step=H/N
 if(W)for(let q of [p,roof]){let v=vertices(q);for(let k=1;k<v.length;k+=3)if(v[k]>1)v[k]=H}
 const v=pts(p)
 for(let i=0;i<v.length;i+=6){
 const [x,,z]=v[i],[a,,b]=v[i+1],L=Math.hypot(a-x,b-z),P=orient(x,z,(a-x)/L,(b-z)/L)
 box(P,p.mat,L/2,H+.26,0,L+.05,.55,.24)
 box(P,W?zinc:silver,L/2,H+.58,0,L+.16,.1,.42)
 box(P,W?bronze:ink,L/2,.35,.053,L,.7,.13)
 if(W){
 for(let y of [5.05,10.85])box(P,sand,L/2,y,.12,L+.18,.28,.47)
 const front=i===12,cx=L/2
 const n=Math.max(2,Math.round(L/2.85))
 for(let j=0;j<n;j++){
 const t=L*(j+.5)/n
 if(front&&Math.abs(t-cx)<6.1)continue
 for(let y of [1.14,6.25])arch(P,t,y,.64,2.84,.21)
 box(P,sand,t,1.05,.16,1.72,.18,.42)
 }
 if(front){
 for(let j=-1;j<=1;j++){
 arch(P,cx+j*3.2,.12,1.4,4.15,2.7,true)
 arch(P,cx+j*3.2,5.68,.94,2.83,.27)
 }
 box(P,stone,cx,4.94,1.3,9.94,.55,2.98)
 box(P,zinc,cx,5.27,1.36,10.32,.17,3.16)
 for(let t of [-1,1])box(P,sand,cx+t*4.84,2.36,1.35,.36,4.7,2.72)
 box(P,stone,cx,13.21,-4.7,10.52,4.1,8.55)
 box(P,sand,cx,15.23,-4.7,10.8,.44,8.85)
 box(P,zinc,cx,15.52,-4.7,11.1,.18,9.12)
 box(P,stone,cx+4.24,16.78,-7.72,.87,4.56,.87)
 box(P,sand,cx+4.24,19.1,-7.72,1.19,.31,1.19)
 const Q=(u,y,t)=>P(u,y,t-.425)
 arch(Q,cx,11.58,.68,2.77,.24)
 for(let s of [-1,1])for(let j=0;j<3;j++)arch(Q,cx+s*(1.86+.95*j),12.14,.25,1.44,.15)
 }
 continue
 }
 if(L<2)continue
 const rounded=g.includes('南8')&&L<10
 for(let k=0;k<N;k++){
 const y=(k+.5)*step
 if(rounded){
 box(P,ink,L/2,y,.045,L+.06,2.43,.135)
 for(let q=0;q<3;q++)pane(P,smoke,L*(q+.5)/3,y,.12,L/3-.055,2.27)
 box(P,white,L/2,y+1.3,.125,L+.15,.18,.41)
 }else{
 windows(P,Math.max(1,Math.round(L/(S?5.75:4.65))),L,[y,step*.49],S?'south':'north')
 if(!S&&k>0&&L>25){
 box(P,white,L/2,k*step,.45,L,.21,1.26)
 box(P,slateColor(),L/2,k*step+.55,1.06,L,.83,.09)
 box(P,trimColor(),L/2,k*step+1.07,1.09,L,.08,.11)
 for(let t=1;t<L;t+=2.4)box(P,ink,t,k*step+.63,1.07,.058,1,.07)
 }
 }
 }
 if(L>25){
 const middle=L/2
 for(let t of [-1,1])box(P,S?silver:white,middle+t*2.88,1.83,1.8,.29,3.66,.31)
 box(P,ink,middle,3.59,1.09,6.45,.31,2.62)
 box(P,silver,middle,3.8,1.1,6.66,.12,2.7)
 box(P,ink,middle,1.67,.28,5.64,3.26,.35)
 for(let t=-2;t<=2;t++)pane(P,smoke,middle+t*1.07,1.63,.47,1,3)
 }
 }
 flush(g,p.origin)
}
function trimColor(){return 175}
function slateColor(){return 179}
function passage(key,x,z,dx,dz,len,width,levels){
 const p=targets.find(q=>q.group.includes(key)),P=orient(x-p.origin[0],z-p.origin[2],dx,dz)
 for(let [low,high] of levels){
 const h=high-low
 box(P,ink,0,low+h/2,0,len,h,width)
 for(let y of [low,high])box(P,white,0,y,0,len+.08,.24,width+.42)
 for(let s of [-1,1]){
 const n=Math.ceil(len/1.28)
 for(let i=0;i<n;i++)pane((u,y,w)=>P(s*u,y,s*w),i%3===0?ice:smoke,(i+.5)*len/n-len/2,low+h*.55,width/2+.012,len/n-.065,h*.63)
 box(P,silver,0,low+.52,s*width/2,len,.33,.12)
 }
 }
 flush(p.group,p.origin)
}
passage('北1',-205.46,140.04,1,0,5.52,3.45,[[4.42,8.43],[8.65,12.68],[12.9,16.97]])
passage('南7',27.8,-234.95,.134,.991,11.9,3.4,[[17.7,21.39]])
let cursor=0
const data=Buffer.concat(l.parts.map((p,i)=>{
 const b=i>=base?extra[i-base]:old.get(p)||raw.subarray(p.offset,p.offset+p.count*4*(3+(p.uv?2:0)+(p.normals?3:0)))
 p.offset=cursor;cursor+=b.length;return b
}))
fs.writeFileSync(dir+'Geometry.bytes',data)
fs.writeFileSync(dir+'Layout.json',JSON.stringify(l,null,1))

