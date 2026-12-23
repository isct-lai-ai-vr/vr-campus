// The named buildings: a click on the mini map goes to one, and a name tag shows when one is
// visited or clicked in the view. Tools/preview.mjs inserts this file into Preview/index.html.
const tag=document.createElement('div')
tag.id='tag';tag.hidden=true;document.body.append(tag)
document.head.append(Object.assign(document.createElement('style'),{textContent:`#tag{position:fixed;z-index:3;transform:translate(-50%,-135%);padding:6px 12px;border-radius:9px;background:var(--blue);color:white;font:600 13px system-ui;box-shadow:var(--shadow);pointer-events:none;white-space:nowrap}
#tag:after{content:'';position:absolute;left:clamp(12px,50% + var(--off,0px),100% - 12px);bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:var(--blue)}body.showing #tag{display:none}`}))
let fading
function showName(b,x,y){
 clearTimeout(fading);tag.hidden=false;tag.textContent=b.name;tag.style.top=y+'px'
 lang.apply(tag);const half=tag.offsetWidth/2+6,left=Math.max(half,Math.min(innerWidth-half,x));tag.style.left=left+'px';tag.style.setProperty('--off',x-left+'px') // long names stay on the screen
 fading=setTimeout(()=>tag.hidden=true,3200)
}
// Looks at a building from the side with the freest view (roofs and trees count as obstacles).
function visit(b){
 const aim=new T.Vector3(b.x,b.y+b.height*.45,b.z),reach=Math.max(40,Math.hypot(b.w,b.d)*.7+b.height);let best=-1e9,at=null
 for(const up of[.42,.62,.95])for(let k=0;k<24;k++){
  const a=k/24*2*Math.PI,p=new T.Vector3(Math.sin(a)*Math.cos(up),Math.sin(up),Math.cos(a)*Math.cos(up)).multiplyScalar(reach).add(aim);let free=0,n=0
  for(let t=.04;t<=1;t+=.04){
   const x=aim.x+(p.x-aim.x)*t,y=aim.y+(p.y-aim.y)*t,z=aim.z+(p.z-aim.z)*t
   if(Math.abs(x-b.x)<b.w/2+1&&Math.abs(z-b.z)<b.d/2+1)continue
   n++;if(crownAt(x,z)+1.5<y)free++
  }
  const score=free/n*3+(free===n?1:0)+Math.cos(a)*.25-up*.6 // the sun stands in the +z half
  if(score>best){best=score;at=p}
 }
 look({pos:at,aim});arrive({building:b,names:[b.name,...shortNames(b)],back:()=>visit(b)});showName(b,innerWidth/2,innerHeight/2)
}
const gap=(b,x,z)=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2),Math.max(0,Math.abs(z-b.z)-b.d/2))+Math.hypot(x-b.x,z-b.z)*.01
map.onclick=e=>{
 const box=map.getBoundingClientRect(),x=shown.x+(e.clientX-box.left)/box.width*shown.w,z=shown.z-(e.clientY-box.top)/box.height*shown.h
 const b=layout.buildings.slice().sort((a,b)=>gap(a,x,z)-gap(b,x,z))[0],p=layout.places.filter(p=>p.x>shown.x&&p.x<shown.x+shown.w&&p.z<shown.z&&p.z>shown.z-shown.h).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0]
 if(gap(b,x,z)<8||!p)visit(b);else selectPlace(p)
}
const beam=new T.Raycaster()
function nameAt(e){
 // the canvas is mirrored, so the x of the pointer is too
 beam.setFromCamera(new T.Vector2(1-e.clientX/innerWidth*2,1-e.clientY/innerHeight*2),cam)
 const hit=beam.intersectObjects(solids.filter(m=>m.visible),false)[0],name=hit?.object.userData.group.split('/')[1],b=layout.buildings.find(b=>b.name===name)
 if(b)showName(b,e.clientX,e.clientY);else tag.hidden=true
 cardFor(b?.name)
}
canvas.addEventListener('wheel',()=>tag.hidden=true)
canvas.addEventListener('pointermove',e=>{if(drag&&press&&Math.hypot(e.clientX-press[0],e.clientY-press[1])>=5)tag.hidden=true})
