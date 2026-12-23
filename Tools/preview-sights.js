// The sightseeing mode (観光モード) is the presentation of Tools/preview.html together with this file: real
// photographs laid over the model with a slider, a list of places, a card with a short introduction for the
// places of Tools/campus-photos.mjs, and stamps for the places visited in the tour or on foot.
// The photographs lie in Preview/photos and are loaded when they are looked at; without them everything
// else goes on working. Tools/preview.mjs inserts this file into Preview/index.html.
const sights={{SIGHTS_DATA}}
const make=(tag,props={},...inside)=>{const e=Object.assign(document.createElement(tag),props);e.append(...inside);return e}
const say=(text,cls='')=>make('span',{textContent:text,className:cls}),photoFile=name=>'photos/'+name+'.jpg'
document.head.append(make('style',{textContent:`#spots b{margin-left:6px;font-size:11px;opacity:.85}#deck.roaming article{display:none}#more{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}#more:not(:has(button:not([hidden]))){display:none}
#sight{position:fixed;z-index:3;right:16px;top:84px;width:min(330px,calc(100vw - 32px));max-height:calc(100dvh - 160px);overflow:auto;box-sizing:border-box;padding:14px;border-radius:16px;background:#fffffffa;color:var(--blue);border:1px solid #ffffffb8;box-shadow:var(--shadow)}
#sight[hidden],body.viewing #sight{display:none}body.showing #sight{z-index:5}#sight h2{margin:0;font-size:18px;flex:1}#sight .head{display:flex;align-items:center;gap:6px;margin-bottom:10px}
#sight p{margin:10px 0;font-size:13.5px;line-height:1.75;color:#24325c}#sight figure{margin:0;position:relative;cursor:pointer;border:0;padding:0;background:none;display:block;width:100%;text-align:left}
#sight figure img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:10px;background:var(--tint)}#sight .credit,#sight .from{display:block;margin-top:5px;font-size:11px;line-height:1.6;color:#51689e}#sight .from a{color:inherit}
#sight .acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}#sight .acts button{flex:1 1 auto;padding:10px 12px}#sight .main{background:var(--blue);color:white}#sight .main:hover{background:#435698}
#stamps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}#sight .stamp{aspect-ratio:1;text-wrap:balance;padding:3px;border-radius:50%;font-size:10.5px;line-height:1.25;background:white;color:#6b7daa;border:1.5px dashed #a9b8dc;overflow-wrap:anywhere}
#sight .stamp:hover{background:var(--tint);color:var(--blue)}#sight .stamp.got{background:var(--blue);color:white;border:0;box-shadow:inset 0 0 0 2px var(--blue),inset 0 0 0 3.5px #ffffffd0;transform:rotate(-7deg)}
#sight .more{display:flex;flex-wrap:wrap;gap:5px}#sight .more button{padding:7px 9px}#sight h3{margin:14px 0 7px;font-size:12px}
#toast{position:fixed;z-index:6;left:50%;top:22%;transform:translate(-50%,-50%) rotate(-8deg);width:132px;height:132px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;box-sizing:border-box;padding:12px;text-align:center;background:var(--blue);color:white;font:700 14px/1.3 system-ui;box-shadow:inset 0 0 0 4px var(--blue),inset 0 0 0 6px #ffffffd8,var(--shadow);pointer-events:none;transition:opacity .35s,scale .35s cubic-bezier(.2,1.6,.5,1)}
#toast.gone{opacity:0;scale:1.5}#toast span:first-child{font-size:11px;font-weight:600;opacity:.85}body.viewing #toast{display:none}
body.viewing #deck{visibility:hidden}#viewer{position:fixed;inset:0;z-index:7;color:var(--blue);touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden}#viewer[hidden]{display:none}
#viewer.plain{background:#e9eef9f5}#frame{position:absolute;box-shadow:0 0 0 2px #fffffff0,0 8px 34px #152b5955;cursor:ew-resize}#viewer.plain #frame{cursor:default}
#frame img{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}#frame img[hidden]{display:none}
#handle{position:absolute;top:0;bottom:0;width:3px;margin-left:-1.5px;background:white;box-shadow:0 0 7px #0b1c4488;pointer-events:none}#handle:after{content:'◂ ▸';position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:50%;background:white;color:var(--blue);font:700 14px/44px system-ui;text-align:center;box-shadow:0 2px 12px #0b1c4466}
#viewer.plain #handle,#viewer.plain .side,#viewer.lost #handle,#viewer.lost .side{display:none}#frame .side{position:absolute;top:10px;padding:4px 10px;border-radius:8px;background:#fffffff0;font:700 12px system-ui;pointer-events:none;transition:opacity .2s}#frame .side.photo{left:10px}#frame .side.model{right:10px}
#slide{position:absolute;left:0;bottom:0;width:100%;height:100%;margin:0;opacity:0;pointer-events:none}#frame:has(#slide:focus-visible){outline:3px solid #8da5d9;outline-offset:3px}
#failed{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:12px 16px;border-radius:12px;background:#fffffff2;font:600 13px/1.6 system-ui;text-align:center;box-shadow:var(--shadow)}#failed[hidden]{display:none}
#viewer .top,#viewer .foot{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;box-sizing:border-box;padding:8px 10px 8px 16px;border-radius:14px;background:#fffffff7;box-shadow:var(--shadow);width:max-content;max-width:calc(100vw - 20px)}
#viewer .top{top:calc(10px + env(safe-area-inset-top))}#viewer .top strong{font-size:15px;letter-spacing:0}#viewer .foot{bottom:calc(10px + env(safe-area-inset-bottom));padding:8px 10px}#viewer .foot div{font-size:12px;line-height:1.6;min-width:0}#viewer .foot div span{display:inline-block;margin-right:.9em}#viewer .foot div .note{display:block;margin:0;color:#51689e}
#viewer .foot button{min-width:42px;padding:11px 10px}#viewer .foot button:disabled{opacity:.35;cursor:default}#viewer .foot b{font-size:12px;white-space:nowrap}
#veil{position:fixed;inset:0;z-index:6;width:100%;height:100%;pointer-events:none;opacity:0}#more button[hidden]{display:none}#deck #more button{padding:8px 12px;font-size:13px}
@media(max-width:480px){#deck .decktop{gap:4px;padding-left:10px;padding-right:8px}#deck .decktop button{padding:8px 7px;font-size:12.5px;white-space:nowrap}#spots b,#deck .decktop:has(button:nth-of-type(5)) img{display:none}}
@media(max-width:759px){#sight{left:8px;right:8px;top:auto;bottom:calc(8px + env(safe-area-inset-bottom));width:auto;max-height:56dvh;z-index:4}#toast{top:44%}#sight.card figure{display:grid;grid-template-columns:42% 1fr;gap:10px;align-items:end}#sight figure img{min-height:0}#stamps{grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}#sight .stamp{font-size:9.5px}#viewer .foot{width:calc(100vw - 20px)}#viewer .foot div{flex:1}}
@media(max-width:480px){html[lang=en] #sight .stamp{padding:0;font-size:8.5px;letter-spacing:-.1px}}
@media(max-height:490px){#sight{top:8px;bottom:8px;max-height:none}#viewer .top{top:4px;padding:4px 6px 4px 12px}#viewer .foot{bottom:4px;padding:4px 6px}#viewer .foot button{padding:7px 10px}}`}))

// ---------------------------------------------------------------- photographs over the model
const tour={open:()=>false,editing:()=>false,hold(){},visit:()=>false} // filled in by the presentation; hold stops its camera, its page turning and its video
const viewer=make('section',{id:'viewer',hidden:true}),frameBox=make('div',{id:'frame'}),shotImg=make('img',{alt:'',draggable:false}),handle=make('i',{id:'handle'}),slide=make('input',{type:'range',id:'slide',min:0,max:100,step:1})
const failed=make('p',{id:'failed',hidden:true,textContent:'写真を読み込めませんでした。'}),sideA=make('span',{className:'side photo',textContent:'実際の写真'}),sideB=make('span',{className:'side model',textContent:'3D'})
const shotName=make('strong'),shutViewer=make('button',{textContent:'閉じる　×'}),shotInfo=make('div'),shotBack=make('button',{textContent:'←'}),shotNext=make('button',{textContent:'→'}),shotCount=make('b')
const veil=make('canvas',{id:'veil'})
viewer.setAttribute('role','dialog');viewer.setAttribute('aria-label','写真と 3D の見比べ');slide.setAttribute('aria-label','写真と 3D の境目');shotBack.setAttribute('aria-label','前の写真');shotNext.setAttribute('aria-label','次の写真');failed.setAttribute('role','status')
frameBox.append(shotImg,sideA,sideB,handle,slide,failed);viewer.append(frameBox,make('div',{className:'top'},shotName,shutViewer),make('div',{className:'foot'},shotBack,shotInfo,shotCount,shotNext));document.body.append(viewer,veil)
let viewing=null // {list, n, kept, glide, wipe}
function split(u){
 u=Math.max(0,Math.min(1,u));if(viewing)viewing.u=u
 shotImg.style.clipPath=sights.photos[viewing?.list[viewing.n]]?.pose?`inset(0 ${(1-u)*100}% 0 0)`:''
 handle.style.left=u*100+'%';slide.value=Math.round(u*100);sideA.style.opacity=+(u>.2);sideB.style.opacity=+(u<.85)
}
// The photo gets all the room between the bars. The camera draws the same frame and goes on around it.
function fitPhoto(){
 if(!viewing)return
 const p=sights.photos[viewing.list[viewing.n]],[w,h]=p.size,low=innerHeight<=490,box=viewer.querySelector('.foot').getBoundingClientRect(),top=(low?46:66),room=Math.max(80,box.top-(low?6:12)-top),side=innerWidth<760?0:24
 const k=Math.min((innerWidth-2*side)/w,room/h),W=w*k,H=h*k,x=(innerWidth-W)/2,y=top+(room-H)/2
 Object.assign(frameBox.style,{left:x+'px',top:y+'px',width:W+'px',height:H+'px'})
 if(viewing.pose){cam.aspect=W/H;cam.setViewOffset(W,H,-x,-y,innerWidth,innerHeight);dirty=true}
}
function normalLens(){cam.clearViewOffset();cam.fov=viewing.kept.fov;cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
// Covers the change of place with the picture seen so far.
function fadeOver(){
 cull();r.render(scene,cam);veil.width=canvas.width;veil.height=canvas.height
 const g=veil.getContext('2d');g.setTransform(-1,0,0,1,veil.width,0);g.drawImage(canvas,0,0)
 veil.style.transition='none';veil.style.opacity=1;requestAnimationFrame(()=>requestAnimationFrame(()=>{veil.style.transition='opacity '+(noMotion?0:.6)+'s';veil.style.opacity=0}))
}
// people would walk right in front of the camera
function hidePeople(on){for(const m of [people,crews[0].crew])m.layers.set(on?1:0);dirty=true}
function setClimate(k,n){if(weather!==k||night!==n){night=n;climate(k)}}
function showPhoto(n){
 const v=viewing;v.n=n;const name=v.list[n],p=sights.photos[name],{pose}=p
 viewer.classList.toggle('plain',!pose);viewer.classList.remove('lost');failed.hidden=true
 shotName.textContent=p.title;shotCount.textContent=n+1+' / '+v.list.length;shotBack.disabled=!n;shotNext.disabled=n===v.list.length-1
 shotInfo.replaceChildren(make('span',{},say('撮影 '),say(p.when)),say(sights.credit),...(p.note||p.why?[say(p.note||sights.reasons[p.why],'note')]:[]))
 slide.disabled=!pose;v.glide=v.wipe=v.last=null
 if(pose){
  const pos=new T.Vector3(...pose.pos),turn=new T.Quaternion().setFromEuler(new T.Euler(pose.turn[1],pose.turn[0],pose.turn[2],'YXZ')),from=cam.position.clone(),near=!noMotion&&!v.pose&&from.distanceTo(pos)<45&&weather===0&&night===!!p.night
  if(!near)fadeOver()
  hidePeople(true)
  setClimate(0,!!p.night)
  v.glide={from,turn0:cam.quaternion.clone(),fov0:cam.fov,pos,turn,fov:pose.fov,time:performance.now(),long:near?1200:0};v.pose=pose
  v.cut=p.cut||.5;split(noMotion?v.cut:0);if(!noMotion)v.wipe={time:performance.now()+(near?1100:350)}
 }
 fitPhoto()
 // a photo that is still loading must not show the one before
 shotImg.hidden=true;shotImg.alt=p.title;shotImg.removeAttribute('src');shotImg.src=photoFile(name)
 split(pose?v.u:1);if(pose&&!v.steady){v.steady=true;requestAnimationFrame(steady)}
}
shotImg.onload=()=>{shotImg.hidden=false;if(viewing?.wipe)viewing.wipe.time=Math.max(viewing.wipe.time,performance.now()+150)}
shotImg.onerror=()=>{if(!viewing||!shotImg.hasAttribute('src'))return;shotImg.hidden=true;failed.hidden=false;viewer.classList.add('lost')}
// Moves the camera to the place of the photographer and keeps it there.
function steady(now){
 const v=viewing;if(!v)return
 const g=v.glide,ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
 if(g){
  const a=g.long?ease((now-g.time)/g.long):1
  if(v.last!==a||!cam.position.equals(v.at)||!cam.quaternion.equals(v.to)){
   cam.position.lerpVectors(g.from,g.pos,a);cam.quaternion.slerpQuaternions(g.turn0,g.turn,a);cam.fov=g.fov0+(g.fov-g.fov0)*a;cam.updateProjectionMatrix();dirty=true
   v.last=a;v.at=cam.position.clone();v.to=cam.quaternion.clone()
  }
 }
 if(v.wipe){const a=ease((now-v.wipe.time)/900);if(!shotImg.hidden)split(a*v.cut);if(a===1&&!shotImg.hidden)v.wipe=null}
 requestAnimationFrame(steady)
}
function openPhotos(list,n=0){
 if(viewing||!list.length)return
 tour.hold();keys.clear();stopDrag();tag.hidden=true
 const walker=avatar?{x:avatar.p.x,y:avatar.p.y+1.6,z:avatar.p.z}:null,rot=cam.quaternion.clone();if(walker)leaveAvatar()
 viewing={list,n,u:.5,kept:{walker,pos:cam.position.clone(),rot:walker?rot:cam.quaternion.clone(),fov:cam.fov,weather,night,house,leave,focus:document.activeElement,showing:document.body.classList.contains('showing')}}
 document.body.classList.add('showing','viewing');viewer.hidden=false;showPhoto(n);(slide.disabled?shutViewer:slide).focus({preventScroll:true})
}
function closePhotos(){
 if(!viewing)return
 const {kept,pose}=viewing;if(pose)fadeOver()
 normalLens();hidePeople(false);viewing=null;viewer.hidden=true;shotImg.removeAttribute('src');shotImg.hidden=true
 setClimate(kept.weather,kept.night);cam.position.copy(kept.walker||kept.pos);cam.quaternion.copy(kept.rot);dirty=true
 document.body.classList.remove('viewing');if(!kept.showing)document.body.classList.remove('showing')
 if(kept.walker)startAvatar();else if(kept.house&&house!==kept.house)offerFloors(kept.house.b,kept.leave)
 if(kept.focus?.isConnected)kept.focus.focus({preventScroll:true})
}
shutViewer.onclick=closePhotos;shotBack.onclick=()=>showPhoto(viewing.n-1);shotNext.onclick=()=>showPhoto(viewing.n+1)
slide.oninput=()=>{viewing.wipe=null;split(slide.value/100)}
const dragSplit=e=>{const b=frameBox.getBoundingClientRect();viewing.wipe=null;split((e.clientX-b.left)/b.width)}
let sliding=null
frameBox.onpointerdown=e=>{if(slide.disabled||e.button)return;e.preventDefault();sliding=e.pointerId;frameBox.setPointerCapture(sliding);slide.focus({preventScroll:true});dragSplit(e)}
frameBox.onpointermove=e=>{if(sliding===e.pointerId&&viewing)dragSplit(e)}
frameBox.onpointerup=frameBox.onpointercancel=frameBox.onlostpointercapture=e=>{if(sliding===e.pointerId)sliding=null}
addEventListener('resize',fitPhoto)
// before the keys of the presentation and of the camera; the arrow keys move the slider by themselves
addEventListener('keydown',e=>{
 if(!viewing){
  // in the tour Esc closes the list or the card first, and the space bar presses their buttons
  if(tour.open()&&!sight.hidden&&(e.key==='Escape'||e.key===' '&&sight.contains(e.target))){e.stopImmediatePropagation();if(e.key==='Escape')closeSight()}
  return
 }
 e.stopImmediatePropagation()
 if(e.key==='Escape')closePhotos()
 else if(slide.disabled&&/^Arrow(Left|Right)$/.test(e.key)){const n=viewing.n+(e.key==='ArrowLeft'?-1:1);if(viewing.list[n])showPhoto(n)}
 else if(e.key==='Tab'){const all=[...viewer.querySelectorAll('input,button')].filter(b=>!b.disabled),at=all.indexOf(document.activeElement);e.preventDefault();all[(at+(e.shiftKey?-1:1)+all.length)%all.length].focus()}
},true)

// ---------------------------------------------------------------- list of places and introductions
const sight=make('section',{id:'sight',hidden:true}),opener=make('button',{id:'spots'},say('スポット'),make('b')),stampsOf=Object.entries(sights.cards).filter(([,c])=>c.stamp)
sight.setAttribute('aria-label','観光案内');document.getElementById('motion').before(opener);document.body.append(sight)
let got=new Set(),sightNow=null
try{got=new Set(JSON.parse(localStorage.getItem('OokayamaStamps')||'[]').filter(k=>sights.cards[k]?.stamp))}catch{}
const keepStamps=()=>{try{localStorage.setItem('OokayamaStamps',JSON.stringify([...got]))}catch{}},countStamps=()=>{opener.lastChild.textContent=got.size+' / '+stampsOf.length}
countStamps()
const cardOf=name=>name&&Object.keys(sights.cards).find(k=>layout.about[k]===name)
function closeSight(){sight.hidden=true;sightNow=null}
const shutSight=()=>{const b=make('button',{textContent:'×',onclick:closeSight});b.setAttribute('aria-label','閉じる');return b}
function goTo(key){
 if(tour.open()){
  closeSight();if(tour.visit(key))return
  if(spots[key])look(spots[key]);else document.getElementById('ride').click()
  document.getElementById('deck').classList.add('roaming');stay=[key,performance.now()];return openCard(key)
 }
 const p=layout.places.find(p=>p.spot===key)
 if(key==='train')document.getElementById('ride').click();else if(key==='overview')document.getElementById('all').click()
 else if(p)selectPlace(p);else{const b=named(layout.about[key]);look(spots[key]);arrive({building:b,names:[b?.name],back:()=>goTo(key)})}
 openCard(key)
}
function openList(){
 tour.hold()
 sightNow='';sight.hidden=false;sight.className='';sight.scrollTop=0
 const again=make('button',{textContent:'スタンプを消す',disabled:!got.size,onclick(){if(confirm('集めたスタンプをすべて消しますか？')){got.clear();keepStamps();countStamps();openList()}}})
 sight.replaceChildren(make('div',{className:'head'},make('h2',{textContent:'スポット'}),shutSight()),
  make('p',{textContent:got.size===stampsOf.length?'すべてのスタンプが集まりました。':'場所を選ぶと、そこへ移動します。訪れた場所のスタンプがたまります。'}),
  make('div',{id:'stamps'},...stampsOf.map(([key,c])=>{const b=make('button',{className:'stamp'+(got.has(key)?' got':''),textContent:c.name,onclick:()=>goTo(key)});b.setAttribute('aria-label',c.name+(got.has(key)?'　スタンプ済み':''));return b})),
  make('h3',{textContent:'そのほかの場所'}),make('div',{className:'more'},...Object.entries(sights.cards).filter(([,c])=>!c.stamp).map(([key,c])=>make('button',{textContent:c.name,onclick:()=>goTo(key)}))),
  make('div',{className:'acts'},again))
}
const lookLabel=can=>can?'写真と見比べる':'写真を見る'
function openCard(key){
 const c=sights.cards[key];if(!c)return closeSight()
 if(sightNow===key&&!sight.hidden)return
 sightNow=key;sight.hidden=false;sight.className='card';sight.scrollTop=0
 const parts=[make('div',{className:'head'},make('h2',{textContent:c.name}),make('button',{textContent:'一覧',onclick:openList}),shutSight())]
 if(c.photos.length){
  const p=sights.photos[c.photos[0]],figure=make('figure',{onclick:()=>openPhotos(c.photos)}),img=make('img',{alt:p.title,loading:'lazy',onerror(){figure.remove()}})
  img.src=photoFile(c.photos[0]);figure.append(img,make('figcaption',{className:'credit'},say(p.title),make('br'),say(sights.credit)));parts.push(figure)
 }
 parts.push(make('p',{textContent:c.text||'紹介文は準備中です。'}))
 if(c.from.length)parts.push(make('span',{className:'from'},say('出典：'),...c.from.flatMap((k,i)=>{const [name,url]=sights.sources[k],e=url?make('a',{href:url,target:'_blank',rel:'noopener noreferrer',textContent:name}):say(name);return i?[document.createTextNode('、'),e]:[e]})))
 const acts=make('div',{className:'acts'})
 if(c.photos.length)acts.append(make('button',{className:'main',onclick:()=>openPhotos(c.photos)},say(lookLabel(sights.photos[c.photos[0]].pose)),document.createTextNode(' ('+c.photos.length+')')))
 if(c.also)acts.append(make('button',{textContent:'上空から見比べる',onclick:()=>openPhotos(c.photos,c.photos.indexOf(c.also))}))
 const eye=eyePoint(),here=tour.open()?stay[0]===key:layout.about[key]?gap(named(layout.about[key]),eye.x,eye.z)<60:c.stamp&&reached([key,c],eye)
 if(!here)acts.append(make('button',{textContent:'この場所へ移動',onclick:()=>{sightNow=null;goTo(key)}}))
 parts.push(acts);sight.replaceChildren(...parts)
}
opener.onclick=()=>sight.hidden?openList():closeSight()
// a building clicked in the view, or a place chosen on the map
function cardFor(name){if(tour.editing())return;const key=name&&cardOf(name);if(key)openCard(key);else if(sightNow)closeSight()}
map.addEventListener('click',e=>{if(e.target!==scope)setTimeout(()=>{
 const key=layout.places.find(p=>picked.includes(p.name)&&sights.cards[p.spot])?.spot||picked.map(cardOf).find(Boolean);if(key)openCard(key);else if(sightNow)closeSight()
})},true)

// ---------------------------------------------------------------- stamps for the places of the tour and for those who come near on foot
const toast=make('div',{id:'toast',className:'gone'},say('スタンプ獲得'),say(''));toast.setAttribute('role','status');document.body.append(toast)
let toastUntil=0,stay=[null,0] // the place of the page on show, and since when
function reached([key,c],{x,z}){
 if(c.stamp===true){const b=named(layout.about[key]);return Math.abs(x-b.x)<b.w/2+15&&Math.abs(z-b.z)<b.d/2+15}
 const [x0,x1,z0,z1]=c.stamp;return x>x0&&x<x1&&z>z0&&z<z1
}
setInterval(()=>{
 const now=performance.now();if(document.hidden||viewing||document.body.classList.contains('choosing')||tour.editing()||now<toastUntil)return
 const eye=eyePoint(),touring=tour.open();if(!touring&&eye.y-floorAt(eye)>12)return
 const next=stampsOf.find(s=>!got.has(s[0])&&(touring?s[0]===stay[0]&&now-stay[1]>1500:reached(s,eye)));if(!next)return
 got.add(next[0]);keepStamps();countStamps();toastUntil=now+3200
 toast.firstChild.textContent=got.size===stampsOf.length?'スタンプ完成':'スタンプ獲得';toast.lastChild.textContent=next[1].name;toast.classList.remove('gone');setTimeout(()=>toast.classList.add('gone'),2400)
 if(!sight.hidden&&sightNow==='')openList()
},500)

// ---------------------------------------------------------------- the photographs of a page of the presentation
const shots=make('button',{id:'shots',hidden:true},say(''),document.createTextNode('')),about=make('button',{hidden:true,textContent:'くわしい紹介'});document.getElementById('copy').append(make('div',{id:'more'},shots,about))
// A page belongs to the place whose view is most like its own; views from high up may differ more.
function placeOf({pos,aim}){
 const apart=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),same={entrance:'honkan',plaza:'taki',museum:'hall',lobby:'west8',side8:'west8'};let best=pos.y>60?100:40,key=null
 for(const s of layout.spots){const d=apart(aim,s.aim)+.3*apart(pos,s.pos);if(d<best){best=d;key=same[s.key]||s.key}}
 return sights.cards[key]?key:null
}
function pagePhotos(s){
 const key=placeOf(s),c=sights.cards[key];stay=[key,performance.now()];document.getElementById('deck').classList.remove('roaming');if(sightNow!==key)closeSight()
 about.hidden=!c?.text||c.from.join()==='tour';about.onclick=()=>{tour.hold();openCard(key)};shots.hidden=!c?.photos.length;if(shots.hidden)return
 const first=c.photos.findIndex(n=>sights.photos[n].pose);shots.firstChild.textContent=lookLabel(first>=0);shots.lastChild.textContent=' ('+c.photos.length+')';shots.onclick=()=>openPhotos(c.photos,Math.max(0,first))
}
// #sights opens the tour with the list, #sights/honkan-1 a photograph
{const [mode,name]=location.hash.slice(1).split('/');if(mode==='sights')setTimeout(()=>{const card=Object.values(sights.cards).find(c=>c.photos.includes(name));if(card)openPhotos(card.photos,card.photos.indexOf(name));else{document.getElementById('present').click();openList()}})}
