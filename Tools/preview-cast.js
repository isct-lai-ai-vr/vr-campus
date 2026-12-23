// The screen to choose a character (preview-characters.js) before the avatar mode starts, or on the way with
// 「キャラクター」. It has a small picture of its own, so the campus behind it stays as it is.
// Tools/preview.mjs inserts this file into Preview/index.html.
const openCast=(()=>{
const cast=document.createElement('dialog');cast.id='cast';cast.setAttribute('aria-labelledby','castTitle')
cast.innerHTML=`<header><strong id="castTitle">キャラクターを選ぶ</strong><button id="castClose" aria-label="閉じる" title="閉じる">×</button></header>
<div class="stage"><canvas aria-label="キャラクターの立体プレビュー。左右にドラッグすると回ります"></canvas><p><b></b><span></span></p><div class="moves" role="group" aria-label="動きを見る"></div></div>
<div class="who" role="group" aria-label="キャラクター"></div><div class="wardrobe"></div><footer><button id="castGo"></button></footer>`
document.body.append(cast)
document.head.append(Object.assign(document.createElement('style'),{textContent:`#cast{width:min(860px,calc(100vw - 32px));max-width:none;height:min(600px,calc(100dvh - 32px));max-height:none;box-sizing:border-box;padding:16px;border:0;border-radius:18px;background:white;color:var(--blue);box-shadow:0 18px 60px #0e1b4450;user-select:none;-webkit-user-select:none}
#cast[open]{display:grid;grid-template:auto auto minmax(0,1fr) auto/minmax(0,41fr) minmax(0,59fr);gap:12px 18px}#cast::backdrop{background:#1b274f73}
#cast header{grid-column:1/-1;border:0;padding:0}#cast header strong{font-size:16px}#castClose{width:36px;height:36px;padding:0;font-size:18px}
#cast .stage{grid-row:2/5;position:relative;min-height:0;border-radius:14px;overflow:hidden;background:radial-gradient(ellipse 60% 14% at 50% 80%,#758bbc59,transparent),linear-gradient(#f4f7fd,#dbe4f6)}
#cast canvas{position:absolute;inset:0;width:100%;height:100%;transform:scaleX(-1);cursor:grab;touch-action:pan-y}
#cast .stage p{position:absolute;left:14px;right:14px;top:12px;margin:0;pointer-events:none;line-height:1.5}#cast .stage b{display:block;font-size:22px;letter-spacing:.06em}#cast .stage span{font-size:12px;font-weight:600;color:#51689e}
#cast .moves{position:absolute;left:10px;right:10px;bottom:10px;display:flex;justify-content:center;gap:5px}#cast .moves button{padding:7px 9px;font-size:12px;white-space:nowrap}#cast .moves button:not(.active,:hover){background:#fffffff0}
#cast .who{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px}#cast .who button{padding:4px 0 6px;font-size:12px;border:2px solid transparent;border-radius:11px}#cast .who img{display:block;width:100%;aspect-ratio:1;object-fit:contain}
#cast .who button.active{background:white;color:var(--blue);border-color:var(--blue)}
#cast .wardrobe{overflow-y:auto;overscroll-behavior:contain;padding:2px 5px}#cast fieldset{border:0;margin:0 0 13px;padding:0;min-width:0}#cast legend{padding:0;margin-bottom:6px;font-size:12px;font-weight:700;color:#51689e}
#cast fieldset div{display:flex;flex-wrap:wrap;gap:6px}#cast fieldset button{padding:8px 11px}#cast fieldset button.dye{width:34px;height:34px;padding:0;border-radius:50%;border:1px solid #2d397933;background:var(--dye)}
#cast fieldset button.dye.active{outline:3px solid var(--blue);outline-offset:2px}#cast fieldset button.dye:focus-visible{outline:3px solid #8da5d9;outline-offset:2px}
#cast footer{position:static;max-width:none;padding:0;border:0;box-shadow:none;background:none;transform:none;overflow:visible;display:block}#castGo{width:100%;padding:13px;font-size:15px;border-radius:10px;background:var(--blue);color:white}#castGo:hover{background:#435698}
@media(max-width:700px){#cast{width:calc(100vw - 16px);height:calc(100dvh - 16px);padding:12px;border-radius:14px}#cast[open]{grid-template:auto minmax(150px,36dvh) auto minmax(0,1fr) auto/minmax(0,1fr);gap:9px}#cast .stage{grid-row:2}#cast .who{gap:4px}#cast .who button{font-size:11px}
#cast fieldset{margin-bottom:10px}#cast .stage b{font-size:18px}#cast .stage span{font-size:11px}#cast .stage p{left:11px;top:8px}#cast .moves{flex-direction:column;left:auto;right:8px;bottom:8px}#cast .moves button{padding:8px 10px;font-size:11px}}
@media(max-height:490px) and (min-width:560px){#cast{height:calc(100dvh - 12px);padding:9px}#cast[open]{grid-template:auto auto minmax(0,1fr) auto/minmax(0,34fr) minmax(0,66fr);gap:6px 12px}#cast .stage{grid-row:2/5}#castGo{padding:9px}#cast .who img{height:38px;aspect-ratio:auto}#cast .stage span{display:none}#cast .moves{flex-direction:column;left:auto;right:7px;bottom:7px;gap:4px}#cast .moves button{padding:5px 9px;font-size:11px}#castClose{height:30px}}`}))
const screenOf={mesh:null,r:null,scene:new T.Scene(),cam:new T.PerspectiveCamera(28,1,.1,30),figure:null}
let pick_=null // while the screen is open: {id, looks, done, turn, spin, act, since, last}
const MOVES=[['stand','立つ'],['walk','歩く'],['run','走る'],['jump','ジャンプ'],['fly','飛ぶ']]
function stageUp(){
 if(screenOf.r)return
 const s=screenOf;s.r=new T.WebGLRenderer({canvas:cast.querySelector('canvas'),antialias:true,alpha:true});s.r.setPixelRatio(Math.min(2,devicePixelRatio||1))
 s.mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.85}),MOST);s.figure=makeFigure(s.mesh);s.scene.add(s.mesh,new T.HemisphereLight(0xffffff,0xcfd6e6,2.3))
 const l=new T.DirectionalLight(0xfff4e4,2.2);l.position.set(-2,4,5);s.scene.add(l)
 // one picture of each character for the buttons
 const c=document.createElement('canvas');c.width=c.height=144;const g=c.getContext('2d');s.r.setPixelRatio(1);s.r.setSize(144,144,false);s.cam.aspect=1;s.cam.updateProjectionMatrix()
 cast.querySelector('.who').replaceChildren(...CAST.map(p=>{
  s.figure.dress(p,p.look);s.figure.rest();s.figure.move(0,{pace:0,vy:0,mode:'ground',tilt:0,hit:0});s.figure.draw(new T.Matrix4().makeRotationY(-.35));const y=p.body.tall*(p.body.thigh+p.body.shin+p.body.sole+p.body.neck+.19)
  s.cam.position.set(0,y,1.75);s.cam.lookAt(0,y,0);s.r.render(s.scene,s.cam);g.setTransform(-1,0,0,1,144,0);g.clearRect(0,0,144,144);g.drawImage(s.r.domElement,0,0)
  const b=document.createElement('button'),i=new Image();i.src=c.toDataURL();i.alt='';b.append(i,p.name);b.dataset.id=p.id;b.onclick=()=>choosePerson(p.id);return b
 }))
 s.r.setPixelRatio(Math.min(2,devicePixelRatio||1))
 cast.querySelector('.moves').replaceChildren(...MOVES.map(([k,name])=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>act(k);return b}))
}
const press_=(b,on)=>{b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))}
function act(k){pick_.act=k;pick_.since=0;[...cast.querySelectorAll('.moves button')].forEach((b,i)=>press_(b,MOVES[i][0]===k))}
function choosePerson(id,quiet){
 const p=personOf(id);pick_.id=p.id;pick_.looks[p.id]=lookOf(p,pick_.looks[p.id])
 for(const b of cast.querySelectorAll('.who button'))press_(b,b.dataset.id===p.id)
 cast.querySelector('.stage b').textContent=p.name;cast.querySelector('.stage span').textContent=p.about
 cast.querySelector('.wardrobe').replaceChildren(...p.parts.map(([key,title,list])=>{
  const f=document.createElement('fieldset'),row=document.createElement('div'),l=document.createElement('legend');l.textContent=title;f.append(l,row)
  for(const v of list){
   const b=document.createElement('button');if(key==='style')b.textContent=v;else{b.className='dye';b.style.setProperty('--dye','#'+COLOURS[v]);b.title=v;b.setAttribute('aria-label',v)}
   press_(b,pick_.looks[p.id][key]===v);b.onclick=()=>{pick_.looks[p.id][key]=v;for(const o of row.children)press_(o,o===b);screenOf.figure.dress(p,pick_.looks[p.id])};row.append(b)
  }
  return f
 }))
 cast.querySelector('.wardrobe').scrollTop=0;screenOf.figure.dress(p,pick_.looks[p.id]);if(!quiet)act('jump')
}
// Shows the screen; done() is called when one is chosen, not when the screen is closed.
function openCast(go,done){
 if(pick_)return
 stageUp();keys.clear();stopDrag();document.body.classList.add('choosing')
 pick_={id:chosen.id,looks:JSON.parse(JSON.stringify(chosen.looks)),done,turn:-.45,spin:0,act:'stand',since:0,last:performance.now(),buttons:null,vy:0,y:0}
 cast.querySelector('#castGo').textContent=go;cast.showModal();screenOf.figure.rest();choosePerson(chosen.id,true);act('stand');cast.querySelector('#castGo').focus({preventScroll:true});requestAnimationFrame(playCast)
}
function shut(){pick_=null;cast.close();document.body.classList.remove('choosing');keys.clear();dirty=true}
function takeCast(){const{id,looks,done}=pick_;Object.assign(chosen,{id,looks});keepChoice();shut();done()}
cast.addEventListener('close',()=>{if(pick_&&!cast.open)shut()}) // closed by the browser itself, for example with the back gesture
cast.querySelector('#castClose').onclick=shut;cast.querySelector('#castGo').onclick=takeCast
// the keys belong to this screen: the camera behind it stays where it is
for(const k of['keydown','keyup'])addEventListener(k,e=>{if(pick_&&e.key!=='Escape')e.stopImmediatePropagation();else if(pick_&&k==='keydown'){e.stopImmediatePropagation();e.preventDefault();shut()}},true)
{
 const c=cast.querySelector('canvas');let x=null
 c.onpointerdown=e=>{x=e.clientX;c.setPointerCapture(e.pointerId);pick_.spin=0;pick_.held=true};c.onpointermove=e=>{if(x===null)return;pick_.turn-=(e.clientX-x)*.012;x=e.clientX}
 c.onpointerup=c.onpointercancel=()=>x=null
}
// gamepad: left / right for the character, A to start, B to close
function padCast(){
 const g=navigator.getGamepads?[...navigator.getGamepads()].find(p=>p&&p.connected):null;if(!g)return
 const on=i=>g.buttons[i]?.pressed||false,x=g.axes[0]||0,now=[on(0),on(1),on(14)||x<-.6,on(15)||x>.6],was=pick_.buttons||now,hit=i=>now[i]&&!was[i];pick_.buttons=now
 const n=hit(3)-hit(2);if(n){const i=CAST.findIndex(c=>c.id===pick_.id);choosePerson(CAST[(i+n+CAST.length)%CAST.length].id)}
 if(hit(1))shut();else if(hit(0))takeCast()
}
function playCast(t){
 if(!pick_)return;padCast();if(!pick_)return
 requestAnimationFrame(playCast)
 const s=screenOf,o=pick_,dt=Math.min(.05,Math.max(0,t-o.last)/1000),box=s.r.domElement.parentElement;o.last=t;o.since+=dt
 const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;if(w!==s.w||h!==s.h||s.cam.aspect!==w/h){s.w=w;s.h=h;s.r.setSize(w,h,false);s.cam.aspect=w/h;s.cam.updateProjectionMatrix()}
 // it turns slowly until one takes hold of it
 if(!o.held&&!matchMedia('(prefers-reduced-motion: reduce)').matches)o.turn=-.45+.6*Math.sin(t/2600)
 let hit=0,mode='ground',pace=0,tilt=0
 if(o.act==='jump'){if(o.y===0&&o.vy===0&&o.since>.12&&o.since<.5){o.vy=JUMP*.75}else if(o.since>1.7)o.since=0}
 else if(o.act==='walk')pace=2.2;else if(o.act==='run')pace=7;else if(o.act==='fly'){mode='fly';tilt=.35*soft01((o.since-1)/1)}
 if(mode!=='fly'&&(o.vy||o.y>0)){mode='air';o.vy-=PULL*dt;o.y+=o.vy*dt;if(o.y<=0){hit=-o.vy;o.y=o.vy=0;mode='ground'}}
 else if(mode==='fly'){o.vy=0;o.y+=(.22+.04*Math.sin(t/500)-o.y)*(1-Math.exp(-dt*5))}
 s.figure.move(dt,{pace,vy:mode==='air'?o.vy:0,mode,tilt,hit});s.figure.draw(new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt,o.turn,0,'YXZ')).setPosition(0,o.y,0))
 // the whole figure with room for a jump, above the buttons
 const tall=innerWidth<=700||innerHeight<=490?2.5:2.75,far=Math.max(tall/2,.85/s.cam.aspect)/Math.tan(s.cam.fov*Math.PI/360),mid=innerWidth<=700||innerHeight<=490?1.08:.98
 s.cam.position.set(0,mid+.35,far);s.cam.lookAt(0,mid,0);s.r.render(s.scene,s.cam)
}
const soft01=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
return openCast
})()
