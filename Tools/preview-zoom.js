// The mini map shows the whole campus from far away and moves in on the place that is visited, so that
// the single buildings can be told apart. It goes on following the camera when one walks or flies low.
// Tools/preview.mjs inserts this file into Preview/index.html.
const shown={x:area.x,z:area.z,w:area.w,h:area.h},entire={...shown},noMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
let aimed={...entire},goal=null,whole=false,came=new T.Vector3(),drawnAt=0
const onPlan=(x,z)=>[(x-shown.x)/shown.w*100,(shown.z-z)/shown.h*100],named=name=>layout.buildings.find(b=>b.name===name)
const labels=[]
function label(name,x,z,rank,near,far,fn){
 const el=document.createElement('button');el.textContent=name;el.onclick=e=>{e.stopPropagation();fn()};map.append(el);labels.push({el,name,x,z,rank,near,far})
}
// From far away the short names of campus-spots.mjs, nearby every building by its own name.
for(const p of layout.places)label(p.name,p.x,p.z,/地区/.test(p.name)?3:1,!layout.about[p.spot],true,()=>selectPlace(p))
for(const b of layout.buildings.slice().sort((a,b)=>b.w*b.d-a.w*a.d))label(b.name,b.x,b.z,2,true,false,()=>visit(b))
const scope=document.createElement('button');scope.id='scope';map.append(scope)
scope.onclick=e=>{e.stopPropagation();whole=!whole;settle()}
document.head.append(Object.assign(document.createElement('style'),{textContent:`#plan{background-repeat:no-repeat}#plan button[hidden]{display:none}
#plan.near button,html[lang=en] #plan button{font-size:10px;padding:2px 4px}
html[lang=en] #plan.near button:not(#scope){white-space:normal;text-wrap:balance;width:max-content;max-width:82px;line-height:1.15}#plan .picked{z-index:1}
#plan #scope{left:6px;top:auto;bottom:6px;transform:none;z-index:3;font-size:11px;padding:4px 8px;border:1px solid var(--line)}`}))
let picked=[]
function pick(...names){picked=names;for(const l of labels)l.el.classList.toggle('picked',names.includes(l.name))}
// The part of the map around some points [x, z], at least `least` metres wide.
function around(points,least){
 const xs=points.map(p=>Math.max(area.x,Math.min(area.x+area.w,p[0]))),zs=points.map(p=>Math.max(area.z-area.h,Math.min(area.z,p[1]))),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),k=area.w/area.h
 const w=Math.max(least,(x1-x0)*1.2+24,((z1-z0)*1.2+24)*k),h=w/k;if(w>area.w*.8)return{...entire}
 return{x:Math.max(area.x,Math.min(area.x+area.w-w,(x0+x1-w)/2)),z:Math.min(area.z,Math.max(area.z-area.h+h,(z0+z1+h)/2)),w,h}
}
let zone={...entire} // what the map would show if nobody asked for the whole campus
const plain=new OffscreenCanvas(1,1).getContext('2d')
// Decides which names fit; the visited place comes first.
function settle(){
 aimed=whole?{...entire}:zone
 const near=aimed.w<area.w*.8,W=map.clientWidth||290,H=W*area.h/area.w,taken=[]
 map.classList.toggle('near',near);scope.hidden=zone.w>=area.w*.8;scope.textContent=whole?'拡大':'全体';scope.setAttribute('aria-label',whole?'地図を今の場所に拡大':'地図をキャンパス全体に戻す')
 plain.font='600 10px system-ui'
 const corner=(scope.offsetWidth||46)+8
 // names in other languages may take two lines, so their real size counts
 const sizes=new Map();if(near&&lang.now!=='ja'){for(const l of labels)l.el.hidden=false;for(const l of labels)sizes.set(l,[l.el.offsetWidth/2+1,l.el.offsetHeight/2+1])}
 for(const l of labels.slice().sort((a,b)=>picked.includes(b.name)-picked.includes(a.name)||a.rank-b.rank)){
  l.el.style.translate='';if(!near){l.el.hidden=!l.far;continue}
  let x=(l.x-aimed.x)/aimed.w*W,y=(aimed.z-l.z)/aimed.h*H;const [w,h]=sizes.get(l)||[plain.measureText(l.name).width/2+6,10]
  // the visited place keeps its name, moved inwards when it lies at the edge of the map
  if(picked.includes(l.name)&&l.near){const u=Math.max(w+3,Math.min(W-w-3,x)),v=Math.max(h+3,Math.min(H-h-3-(u-w<corner||u+w>W-34?26:0),y));l.el.style.translate=(u-x)+'px '+(v-y)+'px';x=u;y=v}
  l.el.hidden=!l.near||x<w||y<h||x>W-w||y>H-h||x-w<corner&&y+h>H-30||x+w>W-34&&y+h>H-24||taken.some(o=>Math.abs(o[0]-x)<o[2]+w&&Math.abs(o[1]-y)<o[3]+h)
  if(!l.el.hidden)taken.push([x,y,w,h])
 }
 if(!near&&lang.now!=='ja')spread(W,H)
 drawPlan()
}
// The places of the whole map stand where their Japanese names fit. Longer names push each other apart.
function spread(W,H){
 const all=labels.filter(l=>l.far).map(l=>({l,x:(l.x-aimed.x)/aimed.w*W,y:(aimed.z-l.z)/aimed.h*H,w:plain.measureText(lang.tr(l.name)).width/2+5,h:9.5})),from=all.map(a=>[a.x,a.y])
 for(let n=0,busy=true;n<200&&busy;n++){
  busy=false
  for(const a of all)for(const b of all){
   if(a===b)continue
   const dx=b.x-a.x,dy=b.y-a.y,u=a.w+b.w-Math.abs(dx),v=a.h+b.h-Math.abs(dy);if(u<=.1||v<=.1)continue
   busy=true;if(u<v){a.x-=Math.sign(dx||1)*u/2;b.x+=Math.sign(dx||1)*u/2}else{a.y-=Math.sign(dy||1)*v/2;b.y+=Math.sign(dy||1)*v/2}
  }
  for(const a of all){a.x=Math.max(a.w+2,Math.min(W-a.w-2,a.x));a.y=Math.max(a.h+2,Math.min(H-a.h-2,a.y))}
 }
 all.forEach((a,i)=>a.l.el.style.translate=(a.x-from[i][0])+'px '+(a.y-from[i][1])+'px')
}
function drawPlan(){
 const k=area.w/shown.w,room=Math.max(1e-6,area.w-shown.w)
 map.style.backgroundSize=k*100+'% '+k*100+'%'
 map.style.backgroundPosition=(shown.x-area.x)/room*100+'% '+(area.z-shown.z)/Math.max(1e-6,area.h-shown.h)*100+'%'
 for(const l of labels){const[left,top]=onPlan(l.x,l.z);l.el.style.left=left+'%';l.el.style.top=top+'%'}
}
// A new place: a building, a point {x, z} or neither (only the camera counts). `names` are marked on the
// map, `back` leads to the view of the building from outside.
function arrive({building,x,z,names=[],back}={}){
 pick(...names);came.copy(eyePoint());whole=false;goal='place'
 const points=[[eyePoint().x,eyePoint().z]];if(x!==undefined)points.push([x,z])
 if(building)points.push([building.x-building.w/2,building.z-building.d/2],[building.x+building.w/2,building.z+building.d/2])
 zone=around(points,building||x!==undefined?190:230);settle();offerFloors(building,back)
}
function seeAll(){pick();came.copy(eyePoint());whole=false;goal='all';zone={...entire};settle();offerFloors()}
function followPlan(now){
 const{x,y,z}=eyePoint(),moved=came.distanceTo(eyePoint())>3
 if(moved&&!document.body.classList.contains('showing')){
  const high=y-floorAt(eyePoint()),margin=zone.w*.06,out=x<zone.x+margin||x>zone.x+zone.w-margin||z>zone.z-margin||z<zone.z-zone.h+margin
  const zoomed=zone.w<area.w*.8,inMap=x>area.x&&x<area.x+area.w&&z<area.z&&z>area.z-area.h
  if(goal!=='place'||out){
   if(high>70||!inMap){if(zoomed&&(goal!=='place'||high>70)){goal=null;zone={...entire};pick();settle()}}
   else if(zoomed?out&&(goal='follow'):high<45){goal='follow';const next=around([[x,z]],230);if(Math.hypot(next.x-zone.x,next.z-zone.z)>2||!zoomed){pick();zone=next;settle()}}
  }
 }
 const f=noMotion?1:1-Math.exp(-Math.min(.4,(now-drawnAt)/1000)*8);drawnAt=now
 if(['x','z','w','h'].some(k=>shown[k]!==aimed[k])){
  const done=Math.abs(shown.w-aimed.w)+Math.abs(shown.x-aimed.x)+Math.abs(shown.z-aimed.z)<.3
  for(const k of ['x','z','w','h'])shown[k]=done?aimed[k]:shown[k]+(aimed[k]-shown[k])*f
  drawPlan()
 }
}
addEventListener('resize',()=>settle());lang.changed(settle)
