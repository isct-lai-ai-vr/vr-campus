// The avatar mode: a figure of one's own (preview-characters.js) that walks, jumps and flies through the campus, seen from behind. It stands
// beside the campus tour; looking around without it stays in the first person. `avatar` is null while it is off.
// Walls, floors and stairs come from preview-solids.js. Tools/preview.mjs inserts this file into Preview/index.html.
const WALK=2.6,RUN=7,FLY=12,DASH=34,EYES=1.5,CEILING=220
let tips=()=>{} // preview-controls.js: the hints at the bottom
let grid=null,glass=null,home=null // home: the view to go back to
const figure=new T.InstancedMesh(cube,paint,MOST),rig=makeFigure(figure),wearNow=()=>rig.dress(personOf(chosen.id),chosen.looks[chosen.id]);figure.visible=false;scene.add(figure);wearNow()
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
 const a=avatar,low=pos.y-floorAt(pos)<3;a.vx=a.vy=a.vz=a.pace=a.bank=0;a.air=false;a.safe=a.landed=a.search=null;a.near=a.want
 if(low&&!high){
  const y=floorAt(pos);a.flying=false;Object.assign(a.p,{x:pos.x,y:grid.ground(pos.x,pos.z,y+CLIMB,y-.6)??y,z:pos.z});walkBy(grid,a.p,0,0)
  cam.rotation.x=T.MathUtils.clamp(cam.rotation.x,-.3,.05)
 }else if(high||a.flying){
  a.flying=true;const d=new T.Vector3().copy(aim).sub(pos).normalize().multiplyScalar(a.want);Object.assign(a.p,{x:pos.x+d.x,y:pos.y+d.y-EYES,z:pos.z+d.z})
 }else{
  Object.assign(a.p,landing(pos));cam.rotation.set(-.12,Math.atan2(a.p.x-aim.x,a.p.z-aim.z),0)
 }
 a.yaw=cam.rotation.y+Math.PI;a.tilt=0;rig.rest();follow(0);pose(0);buttons()
}
// First one chooses who to be, then the walk begins.
function enterAvatar(){if(!avatar)openCast('この姿で出発',startAvatar)}
function changeAvatar(){if(avatar)openCast('この姿に変更',()=>{wearNow();if(avatar){rig.rest();pose(0)}dirty=true})}
function startAvatar(){
 if(avatar)return
 grid??=solidGrid(blocks,FLOOR);glass??=solidGrid(panes,FLOOR);wearNow()
 home={pos:cam.position.clone(),rot:cam.quaternion.clone(),picked,zone,goal,whole,house:house?.b,leave}
 const eye=cam.position.clone(),aim=cam.getWorldDirection(new T.Vector3()).multiplyScalar(30).add(eye),here=eye.y-floorAt(eye)<60&&onCampus(eye.x,eye.z)
 avatar={p:{x:0,y:0,z:0},vx:0,vy:0,vz:0,yaw:0,tilt:0,pace:0,bank:0,flying:false,air:false,wish:0,off:0,safe:null,landed:null,search:null,want:4.2,near:4.2,eye:new T.Vector3()}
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
function setFlight(on){if(!avatar||avatar.flying===on)return;avatar.flying=on;avatar.air=!on;avatar.safe=avatar.landed=avatar.search=null;avatar.vy=on?4:0;buttons()}
// A jump is remembered for a moment, so that a key pressed just before landing counts too.
function jump(){if(avatar&&!avatar.flying)avatar.wish=.13}
// After a landing: a few places per frame, until it is clear whether one can get back from there. If not, one is put
// back to where the feet left the ground. `safe` stays the same until then, however often one jumps in the meantime.
function findWay(){
 const a=avatar;if(!a.search){a.search=wayBack(grid,glass,a.landed,a.safe);a.landed=null}
 for(const end=performance.now()+2;performance.now()<end;){
  const{done,value}=a.search.next();if(!done)continue
  a.search=null
  if(!value){Object.assign(a.p,a.safe);a.vx=a.vy=a.vz=0;a.air=false;a.safe=a.landed=null;remark('出られない場所だったので、ジャンプする前の場所に戻りました')}
  else if(!a.landed&&!a.air)a.safe=null
  return
 }
}
const note=document.createElement('div');let noting;note.id='note';note.setAttribute('role','status');document.body.append(note)
document.head.append(Object.assign(document.createElement('style'),{textContent:'#note{position:fixed;z-index:3;left:50%;top:38%;transform:translateX(-50%);box-sizing:border-box;width:max-content;max-width:calc(100vw - 40px);padding:10px 16px;border-radius:12px;background:#fffffff7;color:var(--blue);box-shadow:var(--shadow);font:600 13px/1.6 system-ui;text-align:center;pointer-events:none;opacity:0;transition:opacity .4s}#note.on{opacity:1}'}))
function remark(text){note.textContent=text;note.classList.add('on');clearTimeout(noting);noting=setTimeout(()=>note.classList.remove('on'),4500)}

// One frame: the keys, the stick and the gamepad move the figure relative to the view.
function driveAvatar(dt){
 const a=avatar,p=a.p,has=k=>+keys.has(k),fast=keys.has('shift')||pad.run||pad.dash
 let side=has('d')-has('a')+pad.x,ahead=has('w')-has('s')+pad.y;const rise=Math.max(-1,Math.min(1,has('e')-has('q')+pad.z+(a.flying?Math.max(has(' '),+pad.jump):0))),l=Math.max(1,Math.hypot(side,ahead));side/=l;ahead/=l
 if(rise>0&&!a.flying)setFlight(true)
 // the canvas is mirrored: the right of the screen is the -x side of the camera
 const s=Math.sin(cam.rotation.y),c=Math.cos(cam.rotation.y),v=a.flying?fast?DASH:FLY:fast?RUN:WALK,soft=1-Math.exp(-dt*(a.flying?4:a.air?3.5:11))
 a.vx+=((-s*ahead-c*side)*v-a.vx)*soft;a.vz+=((-c*ahead+s*side)*v-a.vz)*soft
 const old={...p};let floor,hit=0
 if(a.flying){
  a.vy+=(rise*(fast?16:7)-a.vy)*soft
  const dx=a.vx*dt,dy=a.vy*dt,dz=a.vz*dt,n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/STRIDE)),m=1+Math.hypot(dx,dy,dz)
  const tris=grid.within(p.x-m,p.y-m,p.z-m,p.x+m,p.y+m+1.8,p.z+m)
  for(let i=0;i<n;i++){p.x+=dx/n;p.y+=dy/n;p.z+=dz/n;grid.push(p,RADIUS,[RADIUS+.02,.9,EYES],tris,false)}
  p.x=Math.max(FLOOR.x0+2,Math.min(FLOOR.x0+FLOOR.nx-2,p.x));p.z=Math.max(FLOOR.z0+2,Math.min(FLOOR.z0+FLOOR.nz-2,p.z))
  floor=groundOf(p);p.y=Math.min(CEILING,Math.max(floor,p.y))
  if(rise<0&&p.y-floor<.12){a.flying=a.air=false;hit=-a.vy;a.vy=0;buttons()}
 }else{
  a.wish-=dt
  if(a.wish>0&&(!a.air||a.off<.1&&a.vy<=0)&&headroom(grid,p)>1.6){if(!a.air)a.safe??={...p};a.air=true;a.vy=JUMP;a.wish=0;a.off=1}
  if(a.air){
   a.off+=dt;const from=a.vy;a.vy=Math.max(-22,from-PULL*dt);const speed=a.vy,end=leapBy(grid,glass,p,a.vx*dt,(from+speed)/2*dt,a.vz*dt);if(end==='ceiling')a.vy=0
   floor=groundOf(p);if(end==='floor'||p.y<=floor){p.y=Math.max(p.y,floor);a.air=false;hit=-speed;a.vy=0;if(a.safe)a.landed={...p}}
  }else{
   walkBy(grid,p,a.vx*dt,a.vz*dt);if(barred(grid,glass,old.x,old.y,old.z,p))Object.assign(p,old)
   floor=groundOf(p);if(p.y-floor>.03){a.air=true;a.off=0;a.vy=0;a.safe??={...old}}else p.y=floor
  }
  if(a.landed||a.search)findWay()
  if(!onCampus(p.x,p.z)&&onCampus(old.x,old.z)){p.x=old.x;p.z=old.z;floor=groundOf(p)} // the streets beyond the model are only scenery
 }
 // what the figure really did: it does not walk on the spot in front of a wall
 const went=dt?Math.hypot(p.x-old.x,p.z-old.z)/dt:0;a.pace=went
 if(Math.hypot(a.vx,a.vz)>.35){const d=Math.atan2(a.vx,a.vz)-a.yaw;const by=Math.atan2(Math.sin(d),Math.cos(d))*(1-Math.exp(-dt*10));a.yaw+=by;a.lean=dt?by/dt:0}else a.lean=0
 // it leans into a curve
 a.bank+=(Math.max(-.3,Math.min(.3,-a.lean*went*(a.flying?.02:.012)))-a.bank)*(1-Math.exp(-dt*6))
 a.tilt+=((a.flying?Math.min(1.2,went/FLY*1.1):0)-a.tilt)*(1-Math.exp(-dt*6))
 shade.position.set(p.x,floor+.03,p.z);const high=Math.max(0,p.y-floor);shade.scale.setScalar(1+Math.min(3,high*.08));shade.material.opacity=Math.max(.25,1-high*.03)
 const moved=went>.01||Math.abs(p.y-old.y)>1e-4;follow(dt);pose(dt,hit);if(moved||a.near!==a.shown){a.shown=a.near;dirty=true}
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
 figure.visible=a.near>1.1 // too close: one looks through its eyes
}
function pose(dt,hit=0){
 const a=avatar,air=a.air&&(a.vy>0||a.off>.12)
 rig.move(dt,{pace:a.pace,vy:a.air||a.flying?a.vy:0,mode:a.flying?'fly':air?'air':'ground',tilt:a.tilt,hit})
 // flying it leans forward around the hips
 body.rotation.set(a.tilt,a.yaw,a.bank);body.scale.setScalar(1)
 body.position.set(a.p.x,a.p.y+1-Math.cos(a.tilt)+(a.flying?.1+.06*Math.sin(clock*2):0),a.p.z).x-=Math.sin(a.tilt)*Math.sin(a.yaw);body.position.z-=Math.sin(a.tilt)*Math.cos(a.yaw);body.updateMatrix()
 rig.draw(body.matrix)
}
const zoomAvatar=k=>{avatar.want=T.MathUtils.clamp(avatar.want*k,1.4,18);dirty=true}

// ---------------------------------------------------------------- buttons
const gait=document.getElementById('gait'),enter=document.getElementById('enter'),[onFoot,onWings,home_]=gait.children,change=document.createElement('button')
change.textContent='キャラクター';change.title='キャラクターと服を変える';home_.before(change)
document.head.append(Object.assign(document.createElement('style'),{textContent:'#gait button{flex:auto;padding:7px 6px;white-space:nowrap}@media(max-width:550px){#gait{flex-wrap:wrap}#gait button{flex:1 1 40%}}'}))
function buttons(){
 document.body.classList.toggle('flying',!!avatar?.flying)
 enter.hidden=!!avatar;gait.hidden=!avatar
 for(const[b,on]of[[onFoot,avatar&&!avatar.flying],[onWings,avatar&&avatar.flying]]){b.classList.toggle('active',!!on);b.setAttribute('aria-pressed',String(!!on))}
}
enter.onclick=()=>{enterAvatar();enter.blur()};onFoot.onclick=()=>{setFlight(false);onFoot.blur()};onWings.onclick=()=>{setFlight(true);onWings.blur()};change.onclick=()=>{changeAvatar();change.blur()};home_.onclick=leaveAvatar
addEventListener('keydown',e=>{
 if(!avatar||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key===' '){
  // a button that was reached with the Tab key keeps its space bar
  if(e.target.closest?.('button,input,select,textarea,a'))return keys.delete(' ')
  e.preventDefault();jump()
 }else if(e.key.toLowerCase()==='f')setFlight(!avatar.flying);else if(e.key==='Escape')leaveAvatar()
})
// after a click on a button the space bar belongs to the figure again
addEventListener('click',e=>{if(avatar&&e.detail)document.activeElement?.closest?.('nav,aside,#floors,#lift')&&document.activeElement.blur()})
