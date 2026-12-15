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
if(l.materials.length!==169)throw Error('Requires relief.cjs output')
const base=l.parts.length,zero=[0,0,0],wall=mat('Warm precast','c7c3ba'),oak=mat('Cedar seats','996945'),bark=mat('Street bark','59483b'),leaf=mat('Evergreen','345734'),mid=mat('Canopy','507638'),tip=mat('Leaf tips','71934a'),trim=mat('Handrail','e1e4e2'),amber=mat('Campus lane','d59743'),curb=mat('Granite curb','aaa89e'),lawn=mat('Grass bank','829553'),slate=mat('Louvres','65747b')
const world=(x,y,z)=>[x,y,z]
const axis=(x,z,c,d)=>(a,y,b)=>[x+c*a-d*b,y,z+d*a+c*b]
function district(x,z){
 const ramp=(a,b)=>Math.max(0,Math.min(1,a,b))
 return -5.6*Math.max(ramp((-105-x)/37,(z-68)/20),ramp((85-x)/10,(z-117)/55))+3.2*ramp((-268-x)/21,(z-210)/27)
}
const limits=[[-1/37,0,-105/37],[0,1/20,-68/20],[-.1,0,8.5],[0,1/55,-117/55],[-1/21,0,-268/21],[0,1/27,-210/27]]
const planes=[]
for(let [i,f] of limits.entries()){
 for(let d of [0,1])planes.push([f[0],f[1],f[2]-d])
 for(let j=0;j<i;j++)if(i<4||i===5&&j===4)planes.push(f.map((v,k)=>v-limits[j][k]))
}
function split(poly,j,out){
 for(;j<planes.length;j++){
 const [a,b,d]=planes[j],q=poly.map(([x,y,z])=>a*x+b*z+d)
 if(Math.min(...q)>=-1e-7||Math.max(...q)<=1e-7)continue
 const sides=[[],[]]
 for(let k=0;k<q.length;k++){
 const n=(k+1)%q.length
 if(q[k]>=0)sides[0].push(poly[k])
 if(q[k]<=0)sides[1].push(poly[k])
 if(q[k]*q[n]<0){
 const v=poly[k].map((x,i)=>x+(poly[n][i]-x)*q[k]/(q[k]-q[n]))
 for(let side of sides)side.push(v)
 }
 }
 for(let side of sides)split(side,j+1,out)
 return
 }
 for(let k=1;k<poly.length-1;k++){
 const [a,b,c]=[poly[0],poly[k],poly[k+1]]
 if(Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))<1e-7)continue
 for(let [x,y,z] of [a,b,c])out.push(x,y+district(x,z),z)
 }
}
const replace=new Map(),footprints=[],edges=[]
for(let p of l.parts){
 if(p.name==='Facade'){
 const v=pts(p).filter((_,i)=>i%6===0).map(([x,y,z])=>[x+p.origin[0],z+p.origin[2]])
 footprints.push(v)
 }
 if(p.group.startsWith('Buildings/')){
 const [x,,z]=p.origin;p.origin[1]+=district(x,z)
 }else if(p.group.startsWith('Landscape/')){
 if([123,124,125,126,127,128,129,130,131,132,133,134].includes(p.mat)&&/\/(Ground|Campus|Gardens|Paths)$/.test(p.group)){
 const v=pts(p),out=[]
 for(let k=0;k<v.length;k+=3){
 const tri=v.slice(k,k+3)
 if(tri.every(t=>t[2]<68))out.push(...tri.flat())
 else split(tri,0,out)
 }
 replace.set(p,Buffer.from(new Float32Array(out).buffer));p.count=out.length/3
 }else{
 let f=vertices(p)
 for(let i=0;i<f.length;i+=3)f[i+1]+=district(f[i],f[i+2])
 }
 }
}
const unit=(x,z,a,b)=>axis(x,z,(a-x)/Math.hypot(a-x,b-z),(b-z)/Math.hypot(a-x,b-z))
function clear(x,z,r){
 for(const v of footprints){
 let inside=false
 for(let i=0;i<v.length;i++){
 const [a,b]=v[i],[u,w]=v[(i+1)%v.length],dx=u-a,dz=w-b
 if((z>b)!=(z>w)&&x<a+(z-b)*dx/dz)inside=!inside
 const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
 if(Math.hypot(x-a-t*dx,z-b-t*dz)<r)return false
 }
 if(inside)return false
 }
 return true
}
function crown(x,y,z,h,r,k){
 const layers=[[0,.38],[.18,.91],[.5,1],[.8,.71],[1,.12]]
 const point=(i,j)=>{let [v,w]=layers[i],a=j*Math.PI/4+.21*i+k,R=r*w*(1+.09*Math.sin(j*13+k));return [x+R*Math.cos(a),y+h*v,z+R*Math.sin(a)]}
 for(let i=0;i<4;i++)for(let j=0;j<8;j++)quad([leaf,leaf,mid,k%2?mid:tip][i],point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1))
 for(let i of [0,4])for(let j=0;j<8;j+=2)quad(i?mid:leaf,[x,y+layers[i][0]*h,z],point(i,j),point(i,j+1),point(i,j+2))
}
let count=0
function tree(x,z,k,narrow){
 if(!clear(x,z,1.5))return
 const h=10.5+2*Math.sin(k*4.32)+(narrow?3:0),r=(narrow?2.1:3.15)+.32*Math.cos(k)
 box(world,bark,x,2.36,z,.42,5,.43)
 crown(x,3,z,h-3,r,k)
 for(let side of [-1,1]){
 const P=(u,y,v)=>[x+u+side*.54*y,2.4+y,z+v+.13*y]
 box(P,bark,0,1.15,0,.16,2.35,.16)
}
if(!narrow)crown(x+r*.48,3.1,z-r*.4,h*.48,r*.76,k+3)
 count++
}
function lamp(P){
 box(P,steel,0,2.43,0,.105,4.9,.105)
 box(P,steel,0,4.94,-.24,.34,.12,.76)
 box(P,ivory,0,4.86,-.45,.27,.055,.32)
}
const steel=159
function bench(P){
 for(let x of [-.77,.77]){
 box(P,steel,x,.28,0,.11,.56,.54)
 box(P,steel,x,.73,.24,.08,.68,.08)
 }
 for(let i=-2;i<=2;i++)box(P,oak,0,.57,i*.116,2.05,.065,.097)
 for(let i=0;i<3;i++)box(P,oak,0,.75+i*.138,.19,2.05,.116,.056)
}
function road(nodes,opt={}){
 for(let i=1;i<nodes.length;i++){
 const [x,z]=nodes[i-1],[a,b]=nodes[i],L=Math.hypot(a-x,b-z),P=unit(x,z,a,b)
 const n=Math.ceil(L/2),width=opt.width||5.2
 for(let k=0;k<n;k++){
 const t=k*L/n,u=(k+1)*L/n
 const strip=(m,o,w,y)=>quad(m,P(t,y,o-w/2),P(t,y,o+w/2),P(u,y,o+w/2),P(u,y,o-w/2))
 if(opt.pave)strip(131,0,width,.105)
 strip(amber,0,.126,.146)
 for(let side of [-1,1]){
 const edge=side*width/2
 strip(curb,edge,.22,.126)
 if(opt.rail){
 for(let y of [.49,.92])box(P,trim,(t+u)/2,y,edge,u-t+.018,.084,.084)
 box(P,trim,t,.51,edge,.11,1,.11)
 }
 if(opt.bank===side){
 const h=1.75*Math.min(1,t/6,(L-t)/6),g=1.75*Math.min(1,u/6,(L-u)/6)
 const pt=(s,v,y)=>P(s,y,edge+side*v)
 for(let [r,w,f,j] of [[.2,3,0,1],[3,5,1,1],[5,8,1,0]])quad(lawn,pt(t,r,.055+h*f),pt(t,w,.055+h*j),pt(u,w,.055+g*j),pt(u,r,.055+g*f))
 }
 }
 }
 for(let k=0;k<Math.floor(L/9);k++){
 let t=4.5+k*9
 for(let side of [-1,1]){
 const [X,,Z]=P(t,0,(opt.bank===side?6.3:4.45)*side)
 if(!opt.noTrees&&!(X>140&&X<160&&Z< -372&&Z> -395))tree(X,Z,k+i*3,opt.narrow)
 }
 if(k%3===0){
 const [X,,Z]=P(t+2.3,0,3.13)
 if(clear(X,Z,.6)&&!(X>140&&X<160&&Z< -372&&Z> -395))lamp((u,y,v)=>P(t+2.3+u,y,3.13+v))
 }
 }
 }
}
road([[-409,384],[-406,354],[-404,327],[-399,306],[-384,277],[-372,258]],{bank:1})
road([[-315,396],[-306,345],[-301,310],[-295,269],[-290,239]],{bank:-1})
road([[-290,239],[-270,140]],{bank:1})
for(let i=0;i<5;i++){let P=unit(-290,239,-270,140);bench((u,y,v)=>P(26+9*i+u,y,3.13+v))}
road([[-261,123],[-215,121.5],[-205,121],[-138,120]],{narrow:true})
road([[-148,161],[-193,162]],{narrow:true})
road([[90,80],[80,112],[70,140],[59,175]],{rail:true,noTrees:true})
road([[139,-197],[136,-216],[132,-248],[129,-271],[125,-299],[121,-336],[120,-349]],{narrow:true})
road([[120,-349],[124,-359],[152,-374]],{rail:true,noTrees:true,pave:true})
road([[152,-374],[147,-414],[142,-452],[142,-455]],{narrow:true})
road([[142,-452],[95,-446],[91,-483]],{narrow:true})
road([[155,-57],[144,-163],[139,-194]],{narrow:true})
flush('Landscape/District streets',zero)
console.log('trees',count)
// Timber decks in the cherry avenue, with an open central tactile route.
const A=axis(92.95,9,.99075,-.13572)
for(let side of [-1,1])for(let j=-5;j<=5;j++){
 const z=j*9
 for(let k=-4;k<=4;k++)box(A,oak,side*(5.7+k*.355),.146,z,.337,.09,7.6)
 // Open planting pit, with tree grate at its centre
 box(A,bark,side*5.7,.194,z,1.38,.03,1.38)
 if(j%3===0)bench((u,y,v)=>A(side*(6.82+v),y+.15,z+2.35+u))
}
flush('Landscape/Cherry decks',zero)
// Added facade elements are in each building's local frame, not world space.
for(let p of l.parts.filter(q=>q.name==='Facade'&&/緑が丘|石川台|大岡山北[12]号|大岡山南[1368]号/.test(q.group))){
 const v=pts(p),g=p.group
 for(let j=0;j<v.length;j+=6){
 const [x,,z]=v[j],[a,h,b]=v[j+2],L=Math.hypot(a-x,b-z)
 if(L<18)continue
 const P=unit(x,z,a,b),floors=Math.max(2,Math.round(h/3.8)),step=h/floors
 if(/緑が丘[12]号/.test(g)){
 const n=Math.max(2,Math.round(L/9))
 for(let i=0;i<n;i++)for(let k=0;k<floors-1;k+=2){
 const w=L/n,hh=Math.min(h-.35,(k+2)*step)-k*step-.25
 for(let sign of [1,-1]){
 const beam=(u,y,t)=>P((i+.5)*w+u,k*step+.25+hh*.5+y+sign*u*hh/w,.63+t)
 box(beam,trim,0,0,0,w,.49,.32)
 }
 box(P,wall,i*w,h/2,.48,.32,h,.65)
 }
 }else if(/北[12]号|緑が丘[36]号/.test(g)){
 for(let k=1;k<floors;k++){
 box(P,wall,L/2,k*step,.47,L,.25,1.48)
 box(P,slate,L/2,k*step+.55,1.13,L,.87,.14)
 box(P,trim,L/2,k*step+1.08,1.14,L,.075,.11)
 for(let t=.5;t<L;t+=3.5)box(P,slate,t,k*step+.6,1.15,.07,1.07,.07)
 }
 }else if(/石川台[78]号/.test(g)){
 for(let k=1;k<floors;k++){
 box(P,glass,L/2,k*step+.15,.22,L-.45,step*.68,.22)
 for(let t=.4;t<L;t+=1.65)box(P,capColor(),t,k*step+.15,.47,.12,step*.78,.45)
 box(P,trim,L/2,k*step+step*.39,.24,L,.17,.82)
 }
 }else{
 for(let k=1;k<floors;k++)for(let r=0;r<3;r++)box(P,slate,L/2,k*step-.29+r*.195,.32,L-.22,.095,.44)
 if(L>30)for(let t of [2,L-2])box(P,metal,t,h/2,.51,.17,h,.2)
 }
 }
 flush(g,p.origin)
}
function capColor(){return 164}
for(let p of l.parts.slice(base)){
 if(p.group==='Landscape/District streets'){
 const b=extra[l.parts.indexOf(p)-base],v=new Float32Array(b.buffer,b.byteOffset,b.length/4)
 for(let j=0;j<v.length;j+=3)v[j+1]+=district(v[j],v[j+2])
 }
}
// Model the covered route at Ishikawadai. Keep the two upper volumes connected.
const elsi=l.parts.find(p=>p.name==='Facade'&&p.group.includes('ELSI-1'))
const localU=([x,y,z])=>(x-152)*.992-(z+374)*.124
const localV=([x,y,z])=>(x-152)*.124+(z+374)*.992
function clipPoly(poly,fn){
 const output=[]
 for(let i=0;i<poly.length;i++){
 const a=poly[i],b=poly[(i+1)%poly.length],x=fn(a),y=fn(b)
 if(x>=0)output.push(a)
 if(x*y<0)output.push(a.map((q,j)=>q+(b[j]-q)*x/(x-y)))
 }
 return output
}
for(let [i,p] of l.parts.entries()){
 if(p.group!==elsi.group&&!p.group.endsWith('/Academic facades'))continue
 const buf=i<base?raw.subarray(p.offset,p.offset+p.count*12):extra[i-base],f=new Float32Array(buf.buffer,buf.byteOffset,p.count*3)
 const out=[]
 function bake(poly){
 for(let n=1;n<poly.length-1;n++)for(let q of [poly[0],poly[n],poly[n+1]])out.push(...q.map((a,j)=>a-p.origin[j]))
 }
 for(let k=0;k<f.length;k+=9){
 let tri=[0,3,6].map(t=>p.origin.map((v,j)=>v+f[k+t+j]))
 for(const plane of [q=>4.6-q[1],q=>4.6-localU(q),q=>localU(q)+4.6,q=>localV(q)+21,q=>1-localV(q)]){
 if(tri.every(q=>plane(q)<0)){bake(tri);break}
 bake(clipPoly(tri,q=>-plane(q)))
 tri=clipPoly(tri,plane);if(!tri.length)break
 }
 }
 if(out.length!==f.length||p.group===elsi.group){
 p.count=out.length/3
 const b=Buffer.from(new Float32Array(out).buffer)
 if(i<base)replace.set(p,b);else extra[i-base]=b
 }
}
const T=axis(152-elsi.origin[0],-374-elsi.origin[2],.9923,-.124)
const start=l.parts.length
box(T,wall,0,4.6,-10.1,9.36,.34,14.32)
for(let side of [-1,1]){
 box(T,glass,side*4.61,2.3,-10.1,.16,4.6,13.6)
 for(let j=0;j<7;j++)box(T,trim,side*4.48,2.25,-4.15-2*j,.105,4.5,.082)
 for(let z of [-4.1,-10.1,-16.1])box(T,wall,side*3.94,2.23,z,.54,4.46,.67)
}
for(let i=0;i<12;i++)box(T,curb,-4.13+.75*i,4.34,-10.1,.13,.25,14.15)
for(let z of [-4.1,-10.1,-16.1])box(T,wall,0,4.17,z,8.62,.43,.6)
flush(elsi.group,elsi.origin)
for(let p of l.parts.slice(start)){p.name='ELSI passage '+p.name;p.solid=true}

let cursor=0
const data=Buffer.concat(l.parts.map((p,i)=>{
 const b=i>=base?extra[i-base]:replace.get(p)||raw.subarray(p.offset,p.offset+p.count*4*(3+(p.uv?2:0)+(p.normals?3:0)))
 p.offset=cursor;cursor+=b.length;return b
}))
fs.writeFileSync(dir+'Geometry.bytes',data)
fs.writeFileSync(dir+'Layout.json',JSON.stringify(l,null,1))
module.exports=district
