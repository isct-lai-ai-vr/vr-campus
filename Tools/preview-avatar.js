// The avatar mode: a figure of one's own that walks and flies through the campus, seen from behind. It stands
// beside the campus tour; looking around without it stays in the first person. `avatar` is null while it is off.
// Walls, floors and stairs come from preview-solids.js. Tools/preview.mjs inserts this file into Preview/index.html.
const WALK=2.6,RUN=7,FLY=12,DASH=34,EYES=1.5,CEILING=220
let tips=()=>{} // preview-controls.js: the hints at the bottom
let grid=null,home=null // home: the view to go back to
const figure=new T.InstancedMesh(cube,paint,limbs);figure.frustumCulled=false;figure.visible=false;scene.add(figure)
{
 const hair='3a2a22',coat='2f6fe0',legs='39425e',bag='f08a3c'
 life.shapes.forEach(({color},j)=>figure.setColorAt(j,new T.Color('#'+(j===2?hair:j===3?bag:color==='coat'?coat:[5,6,12,13].includes(j)?legs:color))))
}
// a soft spot on the ground shows how high one flies
const spotLight=document.createElement('canvas');spotLight.width=spotLight.height=64
{const g=spotLight.getContext('2d'),f=g.createRadialGradient(32,32,4,32,32,32);f.addColorStop(0,'#000a');f.addColorStop(1,'#0000');g.fillStyle=f;g.fillRect(0,0,64,64)}
const shade=new T.Mesh(new T.PlaneGeometry(1.3,1.3).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(spotLight),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}))
shade.visible=false;scene.add(shade)

// the height of the streets around the campus, where the model has no ground of its own
function townAt(x,z){
 const{xs,zs,heights}=town,find=(a,v)=>{let i=0;while(i<a.length-2&&a[i+1]<v)i++;return[i,Math.max(0,Math.min(1,(v-a[i])/(a[i+1]-a[i])))]},[i,u]=find(xs,x),[j,v]=find(zs,z),n=xs.length,h=(a,b)=>heights[b*n+a]/10
 return(h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v
}
const onCampus=(x,z)=>!!levels[cell(x,z)]
// the ground under feet at p; the drawn floor counts where the model has nothing solid
function groundOf(p){
 const g=underFoot(grid,p);if(g!==null)return g
 return onCampus(p.x,p.z)?Math.min(p.y+CLIMB,floorAt({x:p.x,y:p.y+EYES,z:p.z})):townAt(p.x,p.z)
}
// Open ground near a point in the air: not in or on a building, nothing overhead, room to stand.
function landing(at){
 for(let far=0;far<120;far+=2)for(let k=0,n=far?Math.ceil(far*1.6):1;k<n;k++){
  const x=at.x+Math.sin(k/n*2*Math.PI)*far,z=at.z+Math.cos(k/n*2*Math.PI)*far
  if(!onCampus(x,z)||layout.buildings.some(b=>Math.abs(x-b.x)<b.w/2+1.5&&Math.abs(z-b.z)<b.d/2+1.5))continue
  const y=grid.ground(x,z,1e9);if(y===null||crownAt(x,z)-y>.4||Math.abs(roofAt(x,z)-y)>.4)continue
  const p={x,y,z};grid.push(p,RADIUS,[CLIMB+RADIUS,EYES],grid.within(x-1,y,z-1,x+1,y+2,z+1),true)
  if(Math.hypot(p.x-x,p.z-z)<.05)return p
 }
 const g=spots.gate.pos;return{x:g.x,y:g.y-1.75,z:g.z}
}
// look() calls this when a place is chosen: a walker lands there, a flyer (or `high`) stays in the air.
function settleAvatar(pos,aim,high){
 const a=avatar,low=pos.y-floorAt(pos)<3;a.vx=a.vy=a.vz=a.pace=0;a.near=a.want
 if(low&&!high){
  const y=floorAt(pos);a.flying=false;Object.assign(a.p,{x:pos.x,y:grid.ground(pos.x,pos.z,y+CLIMB,y-.6)??y,z:pos.z});walkBy(grid,a.p,0,0)
  cam.rotation.x=T.MathUtils.clamp(cam.rotation.x,-.3,.05)
 }else if(high||a.flying){
  a.flying=true;const d=new T.Vector3().copy(aim).sub(pos).normalize().multiplyScalar(a.want);Object.assign(a.p,{x:pos.x+d.x,y:pos.y+d.y-EYES,z:pos.z+d.z})
 }else{
  Object.assign(a.p,landing(pos));cam.rotation.set(-.12,Math.atan2(a.p.x-aim.x,a.p.z-aim.z),0)
 }
 a.yaw=cam.rotation.y+Math.PI;a.tilt=0;follow(0);pose(0);buttons()
}
function enterAvatar(){
 if(avatar)return
 grid??=solidGrid(blocks,FLOOR)
 home={pos:cam.position.clone(),rot:cam.quaternion.clone(),picked,zone,goal,whole,house:house?.b,leave}
 const eye=cam.position.clone(),aim=cam.getWorldDirection(new T.Vector3()).multiplyScalar(30).add(eye),here=eye.y-floorAt(eye)<60&&onCampus(eye.x,eye.z)
 avatar={p:{x:0,y:0,z:0},vx:0,vy:0,vz:0,yaw:0,tilt:0,pace:0,step:0,flying:false,want:4.2,near:4.2,eye:new T.Vector3()}
 figure.visible=shade.visible=true;document.body.classList.add('avatar');tag.hidden=true;keys.clear();stopDrag()
 // from high above the visit starts at the main gate
 if(here){settleAvatar(eye,aim);came.copy(avatar.eye)}else selectPlace(layout.places.find(p=>p.spot==='gate'))
 tips();buttons();dirty=true
}
function leaveAvatar(){
 if(!avatar)return
 avatar=null;figure.visible=shade.visible=false;document.body.classList.remove('avatar');keys.clear();stopDrag()
 cam.position.copy(home.pos);cam.quaternion.copy(home.rot)
 pick(...home.picked);({zone,goal,whole}=home);came.copy(cam.position);settle();offerFloors(home.house,home.leave)
 tips();buttons();dirty=true
}
function setFlight(on){if(!avatar||avatar.flying===on)return;avatar.flying=on;avatar.vy=on?4:0;buttons()}

// One frame: the keys, the stick and the gamepad move the figure relative to the view.
function driveAvatar(dt){
 const a=avatar,p=a.p,has=k=>+keys.has(k),fast=keys.has('shift')||pad.run||pad.dash
 let side=has('d')-has('a')+pad.x,ahead=has('w')-has('s')+pad.y;const rise=Math.max(-1,Math.min(1,has('e')-has('q')+pad.z)),l=Math.max(1,Math.hypot(side,ahead));side/=l;ahead/=l
 if(rise>0&&!a.flying){a.flying=true;buttons()}
 // the canvas is mirrored: the right of the screen is the -x side of the camera
 const s=Math.sin(cam.rotation.y),c=Math.cos(cam.rotation.y),v=a.flying?fast?DASH:FLY:fast?RUN:WALK,soft=1-Math.exp(-dt*(a.flying?4:11))
 a.vx+=((-s*ahead-c*side)*v-a.vx)*soft;a.vz+=((-c*ahead+s*side)*v-a.vz)*soft
 const old={...p};let floor
 if(a.flying){
  a.vy+=(rise*(fast?16:7)-a.vy)*soft
  const dx=a.vx*dt,dy=a.vy*dt,dz=a.vz*dt,n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/STRIDE)),m=1+Math.hypot(dx,dy,dz)
  const tris=grid.within(p.x-m,p.y-m,p.z-m,p.x+m,p.y+m+1.8,p.z+m)
  for(let i=0;i<n;i++){p.x+=dx/n;p.y+=dy/n;p.z+=dz/n;grid.push(p,RADIUS,[RADIUS+.02,.9,EYES],tris,false)}
  p.x=Math.max(FLOOR.x0+2,Math.min(FLOOR.x0+FLOOR.nx-2,p.x));p.z=Math.max(FLOOR.z0+2,Math.min(FLOOR.z0+FLOOR.nz-2,p.z))
  floor=groundOf(p);p.y=Math.min(CEILING,Math.max(floor,p.y))
  if(rise<0&&p.y-floor<.12){a.flying=false;a.vy=0;buttons()}
 }else{
  walkBy(grid,p,a.vx*dt,a.vz*dt);if(!onCampus(p.x,p.z)&&onCampus(old.x,old.z))Object.assign(p,old) // the streets beyond the model are only scenery
  floor=groundOf(p)
  if(p.y-floor>.03){a.vy=Math.max(-22,a.vy-12*dt);p.y=Math.max(floor,p.y+a.vy*dt)}else{a.vy=0;p.y=floor}
 }
 // what the figure really did: it does not walk on the spot in front of a wall
 const went=dt?Math.hypot(p.x-old.x,p.z-old.z)/dt:0;a.pace=went
 if(Math.hypot(a.vx,a.vz)>.35){const d=Math.atan2(a.vx,a.vz)-a.yaw;a.yaw+=Math.atan2(Math.sin(d),Math.cos(d))*(1-Math.exp(-dt*10))}
 a.tilt+=((a.flying?Math.min(1.2,went/FLY*1.1):0)-a.tilt)*(1-Math.exp(-dt*6))
 shade.position.set(p.x,floor+.03,p.z);const high=Math.max(0,p.y-floor);shade.scale.setScalar(1+Math.min(3,high*.08));shade.material.opacity=Math.max(.25,1-high*.03)
 const moved=went>.01||Math.abs(p.y-old.y)>1e-4;follow(dt);pose(dt);if(moved||a.near!==a.shown){a.shown=a.near;dirty=true}
}
// The camera stands behind the head and comes closer when a wall, a floor or a ceiling is in the way.
const corners=[[0,0],[1,0],[-1,0],[0,1],[0,-1]],between=[],back=new T.Vector3(),sideways=new T.Vector3(),upwards=new T.Vector3()
function follow(dt){
 const a=avatar,e=a.eye.set(a.p.x,a.p.y+EYES,a.p.z);cam.rotation.x=T.MathUtils.clamp(cam.rotation.x,-1.45,.9);cam.updateMatrix()
 cam.matrix.extractBasis(sideways,upwards,back)
 const x=e.x+back.x*a.want,y=e.y+back.y*a.want,z=e.z+back.z*a.want;grid.within(Math.min(e.x,x)-.4,Math.min(e.y,y)-.4,Math.min(e.z,z)-.4,Math.max(e.x,x)+.4,Math.max(e.y,y)+.4,Math.max(e.z,z)+.4,between)
 // the rays spread from the head to the edges of the picture, so that a pillar beside the head does not count
 const far=a.want+.25,w=.11/far;let free=far;for(const[u,v]of corners){
  const ox=sideways.x*u+upwards.x*v,oy=sideways.y*u+upwards.y*v,oz=sideways.z*u+upwards.z*v,l=Math.hypot(1,w*Math.hypot(u,v))
  free=Math.min(free,grid.cast(between,e.x+ox*.09,e.y+oy*.09,e.z+oz*.09,(back.x+ox*w)/l,(back.y+oy*w)/l,(back.z+oz*w)/l,far))
 }
 free=Math.max(.02,free-.25);a.near=free<a.near||!dt?free:Math.min(free,a.near+(free-a.near)*(1-Math.exp(-dt*5))+.002)
 cam.position.copy(e).addScaledVector(back,a.near)
 if(!onCampus(cam.position.x,cam.position.z))cam.position.y=Math.max(cam.position.y,townAt(cam.position.x,cam.position.z)+.4)
 figure.visible=a.near>.75 // too close: one looks through its eyes
}
function pose(dt){
 const a=avatar,air=a.flying||a.vy<-3,kind=air||a.pace<.25?5:a.pace<4.2?0:1
 a.step=mod(a.step+dt*(kind===5?.14:kind?a.pace/3.2:a.pace/1.55),1)
 const p=life.poses[kind*48+Math.floor(a.step*48)].p,arms=Math.min(1,a.tilt/1.1)*Math.PI*.96
 body.rotation.set(a.tilt,a.yaw,0);body.scale.setScalar(1)
 // it leans forward around the hips
 body.position.set(a.p.x,a.p.y+1-Math.cos(a.tilt)+(a.flying?.1+.06*Math.sin(clock*2):0),a.p.z).x-=Math.sin(a.tilt)*Math.sin(a.yaw);body.position.z-=Math.sin(a.tilt)*Math.cos(a.yaw);body.updateMatrix()
 for(let j=0;j<limbs;j++){
  const k=j*5;let y=p[k+1],z=p[k+2],turn=p[k+3]
  if(j>=8&&j<=10||j>=15){const r=y-1.34,c=Math.cos(arms),s=Math.sin(arms);y=1.34+r*c+z*s;z=z*c-r*s;turn-=arms} // flying fast it stretches the arms ahead
  bit.position.set(p[k],y,z);bit.rotation.set(turn,p[k+4],0);bit.scale.copy(life.shapes[j].size);bit.updateMatrix();figure.setMatrixAt(j,tmp.multiplyMatrices(body.matrix,bit.matrix))
 }
 figure.instanceMatrix.needsUpdate=true
}
const zoomAvatar=k=>{avatar.want=T.MathUtils.clamp(avatar.want*k,1.4,18);dirty=true}

// ---------------------------------------------------------------- buttons
const gait=document.getElementById('gait'),enter=document.getElementById('enter'),[onFoot,onWings,home_]=gait.children
function buttons(){
 enter.hidden=!!avatar;gait.hidden=!avatar
 for(const[b,on]of[[onFoot,avatar&&!avatar.flying],[onWings,avatar&&avatar.flying]]){b.classList.toggle('active',!!on);b.setAttribute('aria-pressed',String(!!on))}
}
enter.onclick=()=>{enterAvatar();enter.blur()};onFoot.onclick=()=>{setFlight(false);onFoot.blur()};onWings.onclick=()=>{setFlight(true);onWings.blur()};home_.onclick=leaveAvatar
addEventListener('keydown',e=>{
 if(!avatar||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key.toLowerCase()==='f')setFlight(!avatar.flying);else if(e.key==='Escape')leaveAvatar()
})
