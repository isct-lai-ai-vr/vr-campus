// The people of Tools/campus-people.mjs (life.crowd), the traffic lights and the ball. Everything is
// a function of `clock`; Assets/CampusTour.Crowd.cs does the same in Unity.
const limbs=life.shapes.length,white=new T.Color(1,1,1),crowd=life.crowd.map((e,i)=>{
 const p=e.path,dist=[0];if(p)for(let k=3;k<p.length;k+=3)dist.push(dist.at(-1)+Math.hypot(p[k]-p[k-3],p[k+2]-p[k-1]))
 const[coat,thigh,shin,hair,bag]=e.look.split(',')
 return{...e,i,dist,len:dist.at(-1),bag,tint:j=>j===2?hair:j===3?bag||coat:j===5||j===12?thigh:j===6||j===13?shin:life.shapes[j].color==='coat'?coat:life.shapes[j].color}
})
const boxed=life.boxes.length
// one mesh for the people outdoors and one for every room, which is only there for someone near it
const crews=[null,...life.rooms].map((room,n)=>{
 const who=crowd.filter(e=>(e.room||0)===n);let count=0;for(const e of who){e.first=count;count+=limbs+(e.hold||[]).length}
 const crew=new T.InstancedMesh(cube,paint,count+(n?0:boxed));crew.frustumCulled=false;scene.add(crew)
 for(const e of who){e.crew=crew;for(let j=0;j<limbs;j++)crew.setColorAt(e.first+j,new T.Color('#'+e.tint(j)));(e.hold||[]).forEach((h,k)=>crew.setColorAt(e.first+limbs+k,new T.Color('#'+h.color)))}
 return{crew,room,who,count}
})
const near=({x,y,z,w,d,far},p)=>Math.hypot(Math.max(0,Math.abs(p.x-x)-w/2),Math.max(0,Math.abs(p.z-z)-d/2),p.y-y)<far
life.boxes.forEach((b,k)=>{const{crew,count}=crews[0],n=count+k;crew.setColorAt(n,new T.Color('#'+b.color));crew.setMatrixAt(n,new T.Matrix4().makeScale(...b.size).setPosition(...b.at))})
const football=new T.Mesh(new T.SphereGeometry(life.ball.size/2,14,10),new T.MeshStandardMaterial({color:0xffffff,roughness:.5}));scene.add(football)
// lamps shine by themselves, so they are not lit
const lamps=new T.InstancedMesh(cube,new T.MeshBasicMaterial(),life.signal.lamps.length);lamps.frustumCulled=false;scene.add(lamps)
life.signal.lamps.forEach((l,i)=>lamps.setMatrixAt(i,new T.Matrix4().makeScale(...l.size).setPosition(...l.at)))
const glow={g:[new T.Color(0x22f0b0),new T.Color(0x06231b)],y:[new T.Color(0xffc21f),new T.Color(0x2a1e05)],r:[new T.Color(0xff3524),new T.Color(0x2a0806)]}
function lampOn({axis,who,color},t){
 const s=life.signal,u=t%s.period
 if(who==='walk'){const[from,to]=s.walk.slice(axis*2),go=u>=from&&u<to;return color==='r'?!go:go&&(u<to-3||t*2%1<.5)}
 const[g,y,r]=s.car.slice(axis*3);return color===(u>=g&&u<y?'g':u>=y&&u<r?'y':'r')
}
const ballAt=t=>{const b=life.ball,w=b.rate;return[b.x+b.w*Math.sin(2*w*t)+1.5*Math.sin(5*w*t),b.z+b.d*Math.sin(w*t)+1.5*Math.cos(4*w*t)]}
const mod=(a,b)=>(a%b+b)%b,spot={x:0,y:0,z:0,yaw:0,kind:0,rate:0,size:1}
function along(e,s,back){
 const{dist:d,path:p}=e;let a=0,b=d.length-1;while(b-a>1){const m=a+b>>1;if(d[m]<=s)a=m;else b=m}
 const f=Math.min(1,Math.max(0,(s-d[a])/(d[b]-d[a]||1))),i=a*3,j=b*3;spot.x=p[i]+(p[j]-p[i])*f;spot.y=p[i+1]+(p[j+1]-p[i+1])*f;spot.z=p[i+2]+(p[j+2]-p[i+2])*f
 // look a little ahead, so that corners are round
 let k=b;while(k<d.length-1&&d[k]<s+.8)k++;let n=a;while(n>0&&d[n]>s-.8)n--
 spot.yaw=Math.atan2(p[k*3]-p[n*3],p[k*3+2]-p[n*3+2])+(back?Math.PI:0)
}
function behave(e,t){
 spot.size=e.fair&&weather?0:1;spot.kind=e.kind;spot.rate=e.kind===1?1.56:.88
 if(e.act==='walk'){const u=mod(t*e.speed/e.len+e.phase,2);along(e,(u>1?2-u:u)*e.len,u>1)}
 else if(e.act==='cross'){
  const before=e.stop/1.3+e.wait,u=mod(t-e.shift-e.delay+before,e.period)-before;let s
  if(u<0){const left=Math.max(0,-u-e.wait)*1.3;s=e.stop-left;spot.kind=left?0:5}
  else{s=e.stop+(u*e.speed<e.dash?u*e.speed:e.dash+(u-e.dash/e.speed)*1.3);spot.kind=u*e.speed<e.dash?1:0}
  if(spot.kind===5)spot.rate=.14
  along(e,s);spot.size=Math.max(0,Math.min(1,s/.8,(e.len-s)/.8))
 }else if(e.act==='chase'){
  const[x,z]=ballAt(t-e.lag),[a,b]=ballAt(t-e.lag+.2);spot.x=x+e.x;spot.z=z+e.z;spot.y=life.ball.y;spot.yaw=Math.atan2(a-x,b-z)
  if(Math.hypot(a-x,b-z)<.35){spot.kind=0}
 }else{[spot.x,spot.y,spot.z]=e.at;spot.yaw=e.yaw;spot.rate=e.rate}
}
const body=new T.Object3D(),bit=new T.Object3D(),gone=new T.Matrix4().makeScale(0,0,0);body.rotation.order=bit.rotation.order='YXZ'
function place(e){
 const{crew}=e;behave(e,clock);body.position.set(spot.x,spot.y,spot.z);body.rotation.set(0,spot.yaw,0);body.scale.setScalar(spot.size||1e-4);body.updateMatrix()
 const p=life.poses[spot.kind*48+Math.floor(mod(clock*spot.rate+(e.phase||0)+(e.kind===7?0:e.i*.29),1)*48)].p
 for(let j=0;j<limbs;j++){
  if(j===3&&!e.bag){crew.setMatrixAt(e.first+j,gone);continue}
  const k=j*5;bit.position.set(p[k],p[k+1],p[k+2]);bit.rotation.set(p[k+3],p[k+4],0);bit.scale.copy(life.shapes[j].size);bit.updateMatrix();crew.setMatrixAt(e.first+j,tmp.multiplyMatrices(body.matrix,bit.matrix))
 }
 let h=e.first+limbs;for(const o of e.hold||[]){const k=o.part*5,at=o.part<0?[0,0,0]:[p[k],p[k+1],p[k+2]];bit.position.set(at[0]+o.at[0],at[1]+o.at[1],at[2]+o.at[2]);bit.rotation.set(0,0,0);bit.scale.set(...o.size);bit.updateMatrix();crew.setMatrixAt(h++,tmp.multiplyMatrices(body.matrix,bit.matrix))}
}
function moveCrowd(){
 for(const{crew,room,who}of crews){
  crew.visible=!room||near(room,cam.position);if(!crew.visible)continue
  for(const e of who)place(e)
  crew.instanceMatrix.needsUpdate=true
 }
 const[x,z]=ballAt(clock);football.position.set(x,life.ball.y+.12+.35*Math.abs(Math.sin(clock*2.1))*Math.max(0,Math.sin(clock*.7)),z)
 life.signal.lamps.forEach((l,i)=>lamps.setColorAt(i,glow[l.color][lampOn(l,clock)?0:1]));lamps.instanceColor.needsUpdate=true
}
