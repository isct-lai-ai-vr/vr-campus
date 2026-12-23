// Touch and gamepad controls, inserted into Preview/index.html by Tools/preview.mjs before the frame loop.
// Touch: joystick at the lower left (the further it is pushed, the faster), drag elsewhere to look,
// two fingers apart or together to move forward or back, and 上昇 / 下降 / 走る at the lower right (on foot ジャンプ instead of 下降).
// Gamepad (standard layout): left stick moves, right stick looks, RB / RT up, LB / LT down,
// A jumps (in the air: up), X or a left stick click runs. frame() reads pad through controls().
const pad={tx:0,ty:0,x:0,y:0,z:0,run:false,dash:false,jump:false}
{
const css=document.createElement('style')
css.textContent=`#stick,#lift{position:fixed;z-index:3;display:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
body.touch #stick{display:block}body.touch #lift{display:flex}body.showing #stick,body.showing #lift{display:none}
#stick{left:calc(16px + env(safe-area-inset-left));bottom:calc(44px + env(safe-area-inset-bottom));width:124px;height:124px;border-radius:50%;background:#ffffffa6;border:1px solid #ffffffd9;box-shadow:var(--shadow);backdrop-filter:blur(6px)}
#stick:after{content:'';position:absolute;inset:30%;border-radius:50%;border:1px dashed #2d397955}
#knob{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:var(--blue);box-shadow:0 3px 10px #15295966;transition:transform .15s}
#stick.held #knob{transition:none}
#lift{right:calc(16px + env(safe-area-inset-right));bottom:calc(44px + env(safe-area-inset-bottom));flex-direction:column;gap:8px}
#lift button{width:66px;height:48px;border-radius:12px;font-size:13px;background:#fffffff2;box-shadow:var(--shadow);touch-action:none}
#lift button.on{background:var(--blue);color:white}
#lift .jump{padding:0}#lift .jump,body.avatar:not(.flying) #lift .down{display:none}body.avatar:not(.flying) #lift .jump{display:block}
body.touch footer{left:50%;transform:translateX(-50%);bottom:calc(6px + env(safe-area-inset-bottom));max-width:calc(100vw - 32px);box-sizing:border-box;padding:3px 12px;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#hint{position:fixed;z-index:3;left:50%;bottom:calc(228px + env(safe-area-inset-bottom));transform:translateX(-50%);width:max-content;max-width:calc(100vw - 48px);padding:9px 14px;border-radius:12px;background:#fffffff2;color:var(--blue);box-shadow:var(--shadow);font:600 12px/1.6 system-ui;text-align:center;pointer-events:none;transition:opacity .6s}
#hint.gone{opacity:0}body.showing #hint{display:none}
@media(max-width:759px){body.touch footer .tip{display:none}}
@media(min-width:760px){#hint{display:none}}
@media(max-height:490px){body.touch #stick,body.touch #lift{bottom:calc(10px + env(safe-area-inset-bottom))}body.touch #stick{width:108px;height:108px}#lift button{height:40px}#hint{bottom:calc(170px + env(safe-area-inset-bottom))}}`
document.head.append(css)

const stick=document.createElement('div'),knob=document.createElement('div')
stick.id='stick';knob.id='knob';stick.append(knob);stick.setAttribute('aria-label','移動スティック')
let held=null
function steer(e){
 const box=stick.getBoundingClientRect(),R=box.width/2
 let dx=e.clientX-box.left-R,dy=e.clientY-box.top-R
 const d=Math.hypot(dx,dy)
 if(d>R){dx*=R/d;dy*=R/d}
 knob.style.transform=`translate(${dx}px,${dy}px)`
 const m=Math.min(1,d/R),k=m<.15?0:(m-.15)/.85/m
 pad.tx=dx/R*k;pad.ty=-dy/R*k
}
function release(){held=null;stick.classList.remove('held');knob.style.transform='';pad.tx=pad.ty=0}
stick.onpointerdown=e=>{e.preventDefault();held=e.pointerId;stick.setPointerCapture(e.pointerId);stick.classList.add('held');steer(e)}
stick.onpointermove=e=>{if(e.pointerId===held)steer(e)}
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId===held)release()}

const lift=document.createElement('div');lift.id='lift'
function hold(label,key){
 const b=document.createElement('button');b.textContent=label
 const up=()=>{keys.delete(key);b.classList.remove('on')}
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key);b.classList.add('on')}
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=up;b.oncontextmenu=e=>e.preventDefault()
 lift.append(b);return b
}
hold('上昇','e');hold('下降','q').className='down'
const leap=document.createElement('button');leap.textContent='ジャンプ';leap.className='jump'
leap.onpointerdown=e=>{e.preventDefault();leap.setPointerCapture(e.pointerId);jump();leap.classList.add('on')};leap.onclick=e=>{if(!e.detail)jump()}
leap.onpointerup=leap.onpointercancel=leap.onlostpointercapture=()=>leap.classList.remove('on');leap.oncontextmenu=e=>e.preventDefault()
lift.append(leap)
const run=document.createElement('button');run.textContent='走る';run.setAttribute('aria-pressed','false')
run.onclick=()=>{pad.run=!pad.run;run.classList.toggle('on',pad.run);run.setAttribute('aria-pressed',String(pad.run))}
lift.append(run)
document.body.append(stick,lift)

// Two fingers on the view: spread to move forward, pinch to move back, like the mouse wheel.
let pinch=0
const span=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY)
canvas.addEventListener('touchstart',e=>{if(e.touches.length===2){stopDrag();pinch=span(e)}},{passive:true})
canvas.addEventListener('touchmove',e=>{
 if(e.touches.length!==2||!pinch)return
 const s=span(e);if(avatar)zoomAvatar(pinch/s);else cam.translateZ((pinch-s)*Math.max(.04,cam.position.y*.004));pinch=s;dirty=true
},{passive:true})
canvas.addEventListener('touchend',e=>{if(e.touches.length<2)pinch=0},{passive:true})

const footer=document.querySelector('footer'),plainTips=lang.source(footer)
// The operating hints fit the device and the mode.
tips=()=>{
 const touch=document.body.classList.contains('touch'),credits='© OpenStreetMap contributors / MLIT PLATEAU / 国土地理院'
 footer.innerHTML=touch?`<span class="tip">${touchTip()}　·　</span>${credits}`:avatar?'WASD 移動　Shift 加速　Space ジャンプ　E 上昇（飛ぶ）　Q 下降　F 歩く / 飛ぶ　ドラッグで視点回転　ホイールで距離　Esc 終了　·　'+credits:plainTips
 const hint=document.getElementById('hint');if(hint)hint.textContent=shortTip()
}
const touchTip=()=>'左下のスティックで移動　画面をドラッグで視点回転　'+(avatar?'2 本指で距離の調整':'2 本指で前後移動'),shortTip=()=>touchTip().replace(/　/g,' · ')
tips()
function touchMode(fold){
 if(document.body.classList.contains('touch'))return
 document.body.classList.add('touch')
 tips()
 // Narrow screens drop the tip from the footer and show it for a few seconds instead.
 const hint=document.createElement('div');hint.id='hint';hint.textContent=shortTip();document.body.append(hint)
 setTimeout(()=>hint.classList.add('gone'),7000);hint.ontransitionend=()=>hint.remove()
 if(fold&&Math.min(innerWidth,innerHeight)<600&&!map.hidden)document.getElementById('mini').click()
}
if(matchMedia('(pointer:coarse)').matches)touchMode(true)
addEventListener('pointerdown',e=>{if(e.pointerType==='touch')touchMode(false)},true)
addEventListener('blur',release)
}
function controls(dt){
 let x=pad.tx,y=pad.ty,z=0;const held=pad.jump;pad.dash=pad.jump=false
 const g=navigator.getGamepads?[...navigator.getGamepads()].find(p=>p&&p.connected):null
 if(g&&document.body.classList.contains('choosing'))pad.jump=g.buttons[0]?.pressed||false // the A that chose a character does not jump
 else if(g&&!document.body.classList.contains('showing')){
  const a=i=>{const v=g.axes[i]||0;return Math.abs(v)<.15?0:(v-Math.sign(v)*.15)/.85},b=i=>g.buttons[i]?.value||0
  x+=a(0);y-=a(1);z=Math.max(b(5),b(7))-Math.max(b(4),b(6));pad.jump=b(0)>.5;pad.dash=b(2)>.5||b(10)>.5||!avatar&&pad.jump;if(pad.jump&&!held)jump()
  // The canvas is mirrored: a larger rotation.y turns the view to the right on screen.
  const rx=a(2),ry=a(3)
  if(rx||ry){cam.rotation.y+=rx*dt*2;cam.rotation.x=T.MathUtils.clamp(cam.rotation.x-ry*dt*1.6,-1.5,1.5);dirty=true}
 }
 pad.x=Math.max(-1,Math.min(1,x));pad.y=Math.max(-1,Math.min(1,y));pad.z=z
 return !!(pad.x||pad.y||pad.z)
}
