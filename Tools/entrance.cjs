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
// IMG_2262–2277, December. Coordinates in the existing metre grid.
if(l.materials.length!==191)throw Error('Run after facades.cjs')
const zero=[0,0,0],world=(x,y,z)=>[x,y,z],patched=new Map()
const rose=mat('Bush hammered granite','895954'),rim=mat('Step nosing','c5b7ac'),shadow=mat('Recessed joint','3e3938'),sky=mat('W8 sky glass','91afc3'),cool=mat('W8 reflection','7999ae'),tint=mat('W8 bronze glass','a69a90'),night=mat('Lobby glass','364956'),gold=mat('Anodised brass','ba925e'),al=mat('Brushed steel','b9c1c3'),sand=mat('Tactile path','e2b758'),dark=mat('Gate frame','414244'),concrete=mat('Gate fascia','d3cec2'),soil=mat('Leaf bed','957045'),yellow=mat('Ginkgo autumn','cb8725'),ochre=mat('Ginkgo lights','edb944'),branch=mat('Winter bark','524236'),hedge=mat('Hedge','626838')
const pavers=['888583','aaa49d','968e88','777777','b5aea6','878485'].map((v,i)=>mat('Setts '+i,v))
const axis=(x,z,c,d)=>(u,y,v)=>[x+c*u-d*v,y,z+d*u+c*v]
const c=Math.cos(.1367),s=Math.sin(.1367),W=axis(-60.35,-43.1,c,-s),G=axis(151,122,c,-s)
const local=([x,y,z])=>[(x+60.35)*c-(z+43.1)*s,y,(x+60.35)*s+(z+43.1)*c]
const building=l.parts.find(p=>p.name==='Facade'&&p.group.includes('西8号館(E)'))
const E=(a,y,b)=>W(52.65+b,y,a-8.5).map((q,i)=>q-building.origin[i])
const pane=(P,m,x,y,z,w,h)=>quad(m,P(x-w/2,y-h/2,z),P(x+w/2,y-h/2,z),P(x+w/2,y+h/2,z),P(x-w/2,y+h/2,z))
function flat(P,m,x,z,w,d,y){quad(m,P(x-w/2,y,z-d/2),P(x-w/2,y,z+d/2),P(x+w/2,y,z+d/2),P(x+w/2,y,z-d/2))}
function cut(poly,f){
 const v=[]
 for(let i=0;i<poly.length;i++){
 const a=poly[i],b=poly[(i+1)%poly.length],u=f(a),w=f(b)
 if(u>=0)v.push(a)
 if(u*w<0)v.push(a.map((t,j)=>t+(b[j]-t)*u/(u-w)))
 }
 return v
}
function write(p,v){p.count=v.length/3;patched.set(p,Buffer.from(new Float32Array(v).buffer))}
function hole(u,v){return -5.85*Math.max(0,Math.min(1,(u-19)/9,(58-u)/5,(v+1)/2,(5.2-v)/2))}
function carve(poly,j,out){
 const lines=[p=>(p[0]-19)/9,p=>(58-p[0])/5,p=>(p[2]+1)/2,p=>(5.2-p[2])/2]
 if(j===0&&lines.some(f=>poly.every(q=>f(q)<=0)))j=14
 for(;j<14;j++){
 const pair=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]][j-8]
 const f=j<8?p=>lines[j>>1](p)-j%2:p=>lines[pair[0]](p)-lines[pair[1]](p)
 let a=poly.map(f)
 if(Math.min(...a)<-1e-6&&Math.max(...a)>1e-6){
 carve(cut(poly,f),j+1,out);carve(cut(poly,p=>-f(p)),j+1,out);return
 }
 }
 for(let k=1;k+1<poly.length;k++)for(let [u,y,v] of [poly[0],poly[k],poly[k+1]])out.push(...W(u,y+hole(u,v),v))
}
// GSI seamlessphoto z18 232786/103295. Keep the central portico at native scale.
const front=-6
function fitMain(p){
 const b=Buffer.from(raw.subarray(p.offset,p.offset+p.count*32))
 const data=new Float32Array(b.buffer,b.byteOffset,b.length/4)
 const k=p.count*5
 for(let i=0;i<p.count*3;i+=3){
 const [u,y,v]=local(p.origin.map((x,j)=>x+data[i+j]))
 const dx=u-147,fx=Math.abs(dx)>12?1.59:1,fz=v< -20?.78:1
 const a=u+Math.sign(dx)*Math.max(0,Math.abs(dx)-12)*.59
 const h=v+front+Math.max(0,-20-v)*.22
 const pt=W(a,y,h)
 for(let j=0;j<3;j++)data[i+j]=pt[j]-p.origin[j]
 const x=data[k+i],z=data[k+i+2],nx=(x*c-z*s)/fx,nz=(x*s+z*c)/fz
 const len=Math.hypot(nx,data[k+i+1],nz)||1
 data[k+i]=(nx*c+nz*s)/len;data[k+i+1]/=len;data[k+i+2]=(nz*c-nx*s)/len
 }
 patched.set(p,b)
}
// Subtract the rebuilt corridor from legacy paving, preserving edges across the cut.
function outside(t,out){
 let a=t
 for(let f of [p=>p[0]-61,p=>81.5-p[0],p=>p[2]+95,p=>5.9-p[2]]){
 const b=cut(a,p=>-f(p))
 for(let j=2;j<b.length;j++)for(let q of [b[0],b[j-1],b[j]])out.push(...W(...q))
 a=cut(a,f)
 }
}
for(let p of l.parts){
 if(p.group==='Landmarks/本館'){if(!p.uv||!p.normals)throw Error(p.name);fitMain(p);continue}
 if(p.group===building.group&&!['Facade','Roof'].includes(p.name)){
 const v=pts(p),out=[]
 for(let i=0;i<v.length;i+=3){
 const t=v.slice(i,i+3),q=t.map(a=>local(a.map((x,j)=>x+p.origin[j])))
 if(q.every(([u,y,z])=>u>52.38&&y<32.7&&z<.18&&z> -17.15))continue
 out.push(...t.flat())
 }
 if(out.length)write(p,out)
 }
 if(p.group==='Landscape/W8 entrance'&&p.mat===162){p.drop=true;continue}
 if(p.group==='Landscape/W8 entrance'&&p.mat===164){
 const v=pts(p),out=[]
 for(let i=0;i<v.length;i+=3)if(v[i][0]>-49)out.push(...v.slice(i,i+3).flat())
 write(p,out)
 }
 if(!/^Landscape\/(Ground|Campus|Gardens|Paths|Honkan streets|W8 entrance)$/.test(p.group))continue
 if(p.mat===164)continue
 const v=pts(p),out=[]
 for(let i=0;i<v.length;i+=3){
 const tri=v.slice(i,i+3)
 if(p.group==='Landscape/Paths'||p.group==='Landscape/Honkan streets'||(p.group==='Landscape/W8 entrance'&&p.mat===160)){
 const coords=tri.map(local)
 if(!coords.every(q=>q[0]<61)&&!coords.every(q=>q[0]>81.5)&&!coords.every(q=>q[2]<-95)&&!coords.every(q=>q[2]>5.9)){
 outside(coords,out);continue
 }
 }
 if(tri.every(q=>q[0]>4)){out.push(...tri.flat());continue}
 const q=tri.map(local)
 if(p.group.endsWith('Honkan streets')&&[160,157].includes(p.mat)&&q.some(a=>a[0]<65))continue
 if(q.every(a=>a[0]<19)||q.every(a=>a[0]>58)||q.every(a=>a[2]<-1)||q.every(a=>a[2]>5.2))out.push(...tri.flat())
 else carve(q,0,out)
 }
 if(out.length)write(p,out);else p.drop=true
}
l.parts=l.parts.filter(p=>!p.drop)
const base=l.parts.length
function reverseWinding(){
 for(const v of batches.values())for(let j=0;j<v.length;j+=9)for(let k=0;k<3;k++){
 const t=v[j+k];v[j+k]=v[j+3+k];v[j+3+k]=t
 }
}
// East entrance curtain wall with a curved upper bay and recessed glazed lobby.
box(E,shadow,0,16.45,.26,16.99,32.94,.61)
for(let j=0;j<24;j++)for(let i=0;i<12;i++){
 const y=1.64+(j+.5)*1.3,x=(i-5.5)*1.41
 const m=j<4?night:(j%4===1||j%4===2)?tint:(i+j)%4?sky:cool
 pane(E,m,x,y,.58,1.375,1.263)
}
for(let i=0;i<=12;i++)box(E,al,(i-6)*1.41,17.24,.594,.036,31.2,.06)
for(let i=0;i<=24;i++)box(E,al,0,1.64+i*1.3,.594,16.96,.038,.065)
for(let j=0;j<6;j++)pane(E,cool,8.55,8.9+j*4,.605,.035,3.9)
function bow(i,y){let t=(i-7)*.117;return E(Math.sin(t)*5.24,y,.61+5.24*(Math.cos(t)-Math.cos(.819)))}
for(let i=0;i<14;i++){
 for(let j=0;j<6;j++){
 let y=25.04+j*1.3
 quad(j<4?cool:tint,bow(i,y),bow(i+1,y),bow(i+1,y+1.3),bow(i,y+1.3))
 }
 const B=(u,y,d)=>{let t=(i-7+u)*.117;return E(Math.sin(t)*5.24,y,.64+d+5.24*(Math.cos(t)-Math.cos(.819)))}
 box(B,ink8(),0,28.94,0,.065,7.82,.045)
 for(let j=0;j<=6;j++)box(B,ink8(),.5,25.04+j*1.3,0,1,.045,.05)
 for(let y of [25.04,32.84])quad(shadow,bow(i,y),bow(i+1,y),E(3.85,y,.58),E(-3.85,y,.58))
}
function ink8(){return 151}
box(E,night,0,3.34,.9,6.45,3.41,.83)
for(let i=-3;i<=3;i++)box(E,al,i*1.02,3.35,1.34,.065,3.4,.08)
for(let side of [-1,1])box(E,al,side*2.98,3.3,2.84,.16,3.4,.16)
box(E,shadow,0,5.13,2,8.46,.34,3.53)
const canopy=(x,y,z)=>E(x,y,z+.55*(1-x*x/18))
for(let k=0;k<12;k++)box(canopy,gold,(k-5.5)*.7,5.27,3.66,.692,.46,.21)
reverseWinding();flush(building.group,building.origin)
const D=(u,y,v)=>W(52.65+v,y,u-8.5)
box(D,rose,0,.83,2.41,18.4,1.66,4.82)
for(let j=0;j<10;j++){
 const h=.14+.152*(10-j),z=4.82+.38*j
 box(D,rose,0,h/2,z+.19,18.4,h,.38)
 box(D,rim,0,h-.027,z+.378,18.42,.05,.026)
}
reverseWinding();flush('Landscape/W8 entry steps',zero)
for(let p of l.parts.slice(base))if(p.group==='Landscape/W8 entry steps'&&p.mat===rose)p.solid=true
for(let side of [-1,1]){
 for(let i=0;i<=5;i++)box(D,al,side*.13,2.06-i*.304,4.86+i*.76,.045,.88,.045)
 box((x,y,z)=>D(x,y-.4*(z-4.86),z),al,side*.13,2.55,6.76,.065,.067,4.11)
}
for(let i=0;i<2;i++){
 let x=-5.6+i*3.25
 box(D,rim,x,.64,9.96,2.75,.16,.66)
 for(let a of [-1,1])box(D,rose,x+a*1.08,.37,9.96,.42,.51,.66)
}
box(D,dark,8.42,1.08,9.25,1.16,1.96,.25)
box(D,gold,7.99,1.91,9.39,.26,.26,.028)
flat(D,rose,0,9.9,18.5,2.7,.121)
reverseWinding()
// Side stair, landings and railings down to the first-floor court.
for(let i=0;i<42;i++){
 const x=57.42-i*.48,y=1.66-i*.179
 box(W,rose,x,(y-6)/2,1.93,.484,y+6,2.24)
 for(let z of [.84,3.02]){
 if(i%3===0)box(W,al,x,y+.46,z,.06,.92,.06)
 box((a,h,b)=>W(a,h+(a-x)*.179/.48,b),al,x,y+.91,z,.5,.075,.065)
 }
}
flush('Landscape/W8 side stair',zero)
for(let p of l.parts)if(p.group==='Landscape/W8 side stair'&&p.mat===rose)p.solid=true
for(let i=0;i<30;i++){
 let x=24+i*1.15
 box(W,al,x,.6,5.36,.115,1.16,.115)
 for(let y of [.47,.79,1.1])box(W,al,x+.575,y,5.36,1.17,.07,.075)
}


flush('Landscape/W8 handrails',zero)
flat(W,160,63.7,3.28,2.45,7.9,.149)
flat(W,sand,63.7,2.9,.28,9.32,.165)
flat(W,160,70,7.55,10,3.18,.207)
flat(W,sand,69.4,7.3,11.75,.29,.221)
flat(W,131,71.2,11.52,3.7,4.88,.114)
// Continuous carriageway and sidewalks between Honkan and W8.
const stations=[[-95,68.38],[-90,68.34],[-62.55,68.14],[-42.25,67.88],[-8.48,67.05],[6.4,67.03]]
for(let i=1;i<stations.length;i++){
 const [a,x]=stations[i-1],[b,y]=stations[i]
 for(const [m,left,right,h] of [[131,-.08,5.28,.112],[160,-3.65,0,.136],[160,5.2,8.52,.137],[rim,-.15,0,.151],[rim,5.2,5.35,.151]]){
 quad(m,W(x+left,h,a),W(y+left,h,b),W(y+right,h,b),W(x+right,h,a))
 }
}
flat(W,160,62.98,-25.7,3.98,63.2,.139)
for(let v of [-90,-61,-56.65,-42.25,-36,-18])flat(W,160,63,v,4.55,2.94,.144)
flat(W,160,61.8,-90,5.86,3.08,.15)
for(let v of [-91.48,-88.52]){
 box(W,al,61.81,1.15,v,5.8,.08,.08)
 box(W,al,61.81,.62,v,5.8,.055,.055)
 for(let i=0;i<5;i++)box(W,al,59.06+i*1.38,.63,v,.08,1.08,.08)
}
flat(W,160,78.5,-15,7,2.9,.146)
flat(W,160,147,0,24,12,.135)
flat(W,160,80.25,-46,2.1,80,.141)
flat(W,160,106,-4.85,62,2.15,.143)
flat(W,160,185,-4.85,52,2.15,.143)
flat(W,160,146,-88.6,131,2.1,.142)
for(let v of [-81,-68,-54,-40,-25,-9]){
 flat(W,125,77.5,v,3.1,8,.094)
 for(let j=0;j<6;j++)box(W,hedge,77.7,.54,v-3+j*1.2,1.52,.89+.09*Math.sin(j+v),1.24)
}
for(let v of [-75,-68,-83,-94])for(let y of [.55,1.04])box(W,al,64.48,y,v,.066,.07,5.65)
for(let v of [-75,-68,-83,-94])for(let j=-2;j<=2;j++)box(W,al,64.48,.57,v+j*1.38,.075,1.04,.075)



flat(W,160,65.7,-8.5,2.3,3,.148)
for(let j=0;j<9;j++)flat(W,156,67.3+j*.57,-8.5,.29,2.75,.133)
for(let v of [-52,-48,-38,-34,-30,-26,-19,-15,-12,-5,-2,1,4]){
 const x=v< -20?67.45:66.53
 box(W,dark,x,.53,v,.14,.82,.14)
 box(W,rim,x,.85,v,.15,.07,.15)
}

flat(W,160,43.9,7.3,43.9,3.43,.153)
flat(W,131,45.9,11.5,47.9,4.96,.105)
for(let i=0;i<9;i++)flat(W,156,64.4,9.34+i*.54,2.25,.265,.118)
flat(W,160,20.5,5.35,3.4,7.32,.15)
flat(W,160,11.5,2.14,18,1.93,.15)
flat(W,sand,43.9,7.3,43.9,.29,.164)
for(let x=26;x<64;x+=3.2){
 for(let j=0;j<12;j++){
 const pt=(k,r,y)=>W(x+r*Math.cos(k*Math.PI/6),y,8.71+r*Math.sin(k*Math.PI/6))
 for(let t=0;t<5;t++){
 const a=t*Math.PI/8,b=(t+1)*Math.PI/8
 const v=(k,q)=>pt(k,.205*Math.cos(q),.58+.205*Math.sin(q))
 if(!t)quad(rim,pt(j,.205,.13),pt(j+1,.205,.13),v(j+1,0),v(j,0))
 if(t<4)quad(rim,v(j,a),v(j+1,a),v(j+1,b),v(j,b))
 }
 }
}
function curb8(){return 177}
flush('Landscape/W8 walk',zero)
// Stone paving and tactile junction at the gate.
let seed=2262
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function pave(x0,x1,z0,z1){
 for(let z=z0;z<z1-.01;z+=.27){
 let x=x0
 while(x<x1-.01){
 let w=Math.min(x1-x,.56+.46*rand())
 flat(G,pavers[Math.floor(6*rand())],x+w/2,z+.134,w-.01,.258,.161)
 x+=w
 }
 }
}
pave(-27,21,-6,7)
pave(-14,21,7,13)
pave(-8,21,-10,-6)
function strip(P,a,b,m,width,h){
 const [x,z]=a,u=b[0]-x,v=b[1]-z,L=Math.hypot(u,v)
 const Q=(t,y,k)=>P(x+(u*t-v*k)/L,y,z+(v*t+u*k)/L)
 flat(Q,m,L/2,0,L,width,h)
 if(m===sand)for(let d=-2;d<=2;d++)box(Q,178,L/2,h+.01,d*.069,L,.015,.023)
}
strip(G,[-25,.6],[21,.6],sand,.39,.185)
strip(G,[6,.6],[6,-10],sand,.39,.19)
strip(G,[6,.6],[6,12],sand,.39,.192)
strip(G,[-8,.6],[-15,-6],sand,.39,.19)
for(let x of [-8,6])flat(G,sand,x,.6,.74,.74,.216)
for(let t of [0,.19])strip(G,[10+t,-6],[10+t,12],dark,.055,.18)
// Glazed gate lodge, asymmetric swept roof.
const L=(x,y,z)=>G(15.5+x,y,-5.53+z)
box(L,night,0,1.76,0,7.95,3.2,4.3)
for(let k of [-1,1]){
 for(let i=-4;i<=4;i++)box(L,dark,i,1.86,k*2.18,.072,3.42,.095)
 box(L,concrete,0,.57,k*2.19,8,.77,.15)
 box(L,dark,0,2.43,k*2.19,8,.085,.18)
 for(let j=-2;j<=2;j++)box(L,dark,k*4.01,1.84,j,.11,3.42,.065)
}
for(let i=0;i<16;i++)box(L,bronze8(),-3.88+i*.187,1.53,2.29,.075,2.68,.12)
function bronze8(){return 183}
flush('Landscape/Gate lodge',zero)
for(let p of l.parts)if(p.group==='Landscape/Gate lodge'&&p.mat===night)p.solid=true
function wing(j,side,dy){
 const x=-5.35+j*.535,z=side*(3.05+.48*Math.cos(x*.67))
 return L(x,3.68+.044*x*x+.048*z+dy,z)
}
for(let i=0;i<20;i++){
 for(let h of [0,.19])quad(h?al:concrete,wing(i,-1,h),wing(i,1,h),wing(i+1,1,h),wing(i+1,-1,h))
 for(let k of [-1,1])quad(rim,wing(i,k,0),wing(i+1,k,0),wing(i+1,k,.19),wing(i,k,.19))
}
for(let k of [-1,1]){
 for(let j of [-1,1])box(L,dark,k*3.88,2.28,j*2.08,.14,4.38,.14)
 for(let j=0;j<16;j++){
 const x=-3.75+.5*j,top=3.68+.044*x*x+.048*k*2.17
 box(L,night,x,(3.29+top)/2,k*2.17,.51,top-3.23,.12)
 }
 box(L,night,k*3.99,3.78,0,.13,1.04,4.34)
 box(L,concrete,k*4.07,.54,0,.12,.76,4.34)
 for(let z of [-1.5,-.5,.5,1.5])box(L,cool,k*4.074,1.68,z,.065,1.41,.935)
 box(L,dark,k*4.1,2.42,0,.08,.11,4.34)
}
for(let x of [-23,-10,2,10]){
 box(G,dark,x,2.74,6.53,.15,5.2,.15)
 box(G,dark,x,5.32,5.89,.15,.11,1.43)
 box(G,ivory,x,5.23,5.42,.22,.08,.57)
}
for(let x=-26;x<4;x+=1.35){
 box(G,hedge,x,.58,7.71,1.39,.81+rand()*.25,1.13)
 box(G,hedge,x,.5,-6.61,1.4,.7+rand()*.19,1)
}
// South face of the Centennial Hall: square panels, service pipe and diamond lattice.
const C=axis(159.14,145.39,.9558,.2942)
box(C,concrete,8,8,-.35,16.32,16,.35)
for(let i=0;i<12;i++)for(let j=0;j<11;j++)pane(C,(i+j)%4?ivory:concrete,.66+i*1.33,.74+1.47*j,-.546,1.304,1.446)
for(let i=0;i<2;i++)box(C,al,1.3+i*.36,8,-.79,.23,16,.22)
box(C,ivory,8,.38,-1.8,16,.72,.39)
for(let j=0;j<80;j++)for(let sign of [-1,1])box((x,y,z)=>C(x+sign*(y-1.3)*.39,y,z),al,j*.195+.27,1.31,-1.8,.026,1.26,.035)
flush('Landscape/Entrance plaza',zero)
// December foliage and leaf litter on the central lawn.
for(let m of [144,145,146,147])l.materials[m].color=l.materials[[171,soil,174,173][m-144]].color
function ginkgo(x,z,h){
 box(world,branch,x,h*.31,z,.61,h*.63,.61)
 for(let j=0;j<13;j++){
 let a=rand()*6.28,r=rand()*2.34,y=h*(.43+rand()*.47)
 const pt=(i,v)=>[x+r*Math.cos(a)+2.3*Math.sin(v)*Math.sin(i*.7854),y+3.45*Math.cos(v),z+r*Math.sin(a)+2.3*Math.sin(v)*Math.cos(i*.7854)]
 for(let i=0;i<8;i++)for(let v=0;v<5;v++)quad(rand()>.64?ochre:yellow,pt(i,v*.6283),pt(i+1,v*.6283),pt(i+1,(v+1)*.6283),pt(i,(v+1)*.6283))
 }
 for(let k=0;k<310;k++){
 const a=rand()*6.28,r=rand()*6.6
 flat(world,k%2?yellow:ochre,x+r*Math.sin(a),z+r*Math.cos(a),.093+rand()*.12,.082,.117+rand()*.014)
 }
}
for(let q of [[76,-32,13],[75,28,15],[97,68,13],[114,115,12],[103,-38,14],[14,-29,14]])ginkgo(...q)
for(let [u,v] of [[77,-76],[77,-47],[77,-20],[88,-1],[99,-1],[110,-1],[121,-1],[130,-1],[166,-1],[178,-1],[189,-1],[200,-1]]){
 const [x,,z]=W(u,0,v)
 ginkgo(x,z,8+rand()*2.3)
}
flush('Landscape/December Trees',zero)
let cursor=0
const data=Buffer.concat(l.parts.map((p,i)=>{
 const b=i>=base?extra[i-base]:patched.get(p)||raw.subarray(p.offset,p.offset+p.count*4*(3+(p.uv?2:0)+(p.normals?3:0)))
 p.offset=cursor;cursor+=b.length;return b
}))
fs.writeFileSync(dir+'Geometry.bytes',data)
fs.writeFileSync(dir+'Layout.json',JSON.stringify(l,null,1))
module.exports=hole


