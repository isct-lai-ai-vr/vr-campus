// The buildings with rooms inside (FLOORS in campus-spots.mjs) offer their storeys at the bottom of the
// screen while one looks at them. The storey the camera is on is marked, also when one walks there.
// Tools/preview.mjs inserts this file into Preview/index.html.
const lift=document.createElement('section'),houses=layout.floors.map(f=>({...f,b:named(f.building)}))
lift.id='floors';lift.hidden=true;lift.setAttribute('aria-label','階の選択')
lift.innerHTML='<p><strong></strong><span role="status"></span></p><div role="group"></div>'
document.querySelector('footer').before(lift)
document.head.append(Object.assign(document.createElement('style'),{textContent:`#floors{position:fixed;z-index:2;left:50%;bottom:calc(var(--foot,45px) + 10px);transform:translateX(-50%);display:flex;align-items:center;gap:12px;box-sizing:border-box;width:max-content;max-width:calc(100vw - 24px);padding:8px 9px 8px 14px;border-radius:14px;background:#fffffff7;color:var(--blue);border:1px solid #ffffffb8;box-shadow:var(--shadow);user-select:none}
#floors[hidden],body.showing #floors{display:none}#floors p{margin:0;line-height:1.35;white-space:nowrap}#floors strong{display:block;font-size:13px;letter-spacing:.5px}#floors span{font-size:11px;font-weight:600;color:#51689e}
#floors div{display:flex;gap:4px}#floors button{min-width:42px;padding:9px 8px;font-size:13px;white-space:nowrap}
/* upright phones: a column at the right edge like the buttons of a lift, the top storey first */
@media(max-width:759px) and (min-height:491px){#floors{left:auto;right:calc(16px + env(safe-area-inset-right));transform:none;flex-direction:column;gap:5px;width:66px;padding:6px 5px;border-radius:12px}
#floors p{width:100%;text-align:center;white-space:normal}#floors strong{font-size:10px;letter-spacing:0;line-height:1.3}#floors span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#floors div{flex-direction:column-reverse;width:100%;gap:3px}#floors button{min-width:0;padding:0;height:clamp(28px,5vh,36px);font-size:12px}
body.touch #floors{bottom:calc(214px + env(safe-area-inset-bottom))}body.touch #floors:not([hidden])~#hint{left:16px;transform:none;max-width:calc(100vw - 142px);box-sizing:border-box}}
@media(max-height:490px){body.touch #floors{max-width:calc(100vw - 236px)}}`}))
// it stands on the operating hints, however many lines they need
const foot=document.querySelector('footer'),lean=()=>document.body.style.setProperty('--foot',(foot.offsetHeight?innerHeight-foot.getBoundingClientRect().top:0)+'px')
new ResizeObserver(lean).observe(foot);addEventListener('resize',lean)
let house=null,leave=null,storey
function offerFloors(b,back){
 const next=houses.find(h=>h.b===b)||null;leave=back||(()=>visit(b))
 if(next!==house){
  house=next;lift.hidden=!house;storey=undefined
  if(house){
   lift.querySelector('strong').textContent=b.name
   lift.querySelector('div').replaceChildren(...[null,...house.floors].map(f=>{
    const k=document.createElement('button');k.textContent=f?f.name:'外観';k.title=f?f.name+' '+f.room:'建物の外から見る'
    k.onclick=()=>{if(!f)return leave();const back=leave;look(f);arrive({building:b,names:[b.name,...shortNames(b)],back});markFloor()};return k
   }))
  }
 }
 markFloor()
}
// The storey around the camera: inside the outline of the building, below its roof and above that floor.
function floorOf(h,{x,y,z}){
 if(gap(h.b,x,z)>Math.hypot(x-h.b.x,z-h.b.z)*.01+.01||roofAt(x,z)<y+.2)return null
 const f=h.floors.filter(f=>f.y<y-.9).at(-1);return f&&y<f.y+5?f:null
}
function markFloor(){
 let now=null;const inside=houses.find(h=>now=floorOf(h,cam.position))
 if(inside&&inside!==house)return offerFloors(inside.b)
 if(!house||now===storey)return
 storey=now;lift.querySelector('span').textContent=now?now.name+'　'+now.room:'階を選択'
 lift.querySelectorAll('button').forEach((k,i)=>{const on=i===(now?house.floors.indexOf(now)+1:0);k.classList.toggle('active',on);k.setAttribute('aria-pressed',on)})
}
// Someone who walks or flies far away is done with the building.
function followFloor(){
 markFloor();if(house&&!storey&&came.distanceTo(cam.position)>3&&gap(house.b,cam.position.x,cam.position.z)>130)offerFloors()
}
