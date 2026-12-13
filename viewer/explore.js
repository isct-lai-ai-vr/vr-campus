import {entrance,centroid,mainField,crossing} from './alignment.js'
import {BUILDINGS} from './locations.js'
import {makePlan} from './plan.js?v=6'
import {paths} from './paths.js?v=4'
const $=id=>document.getElementById(id)
const data=window.OOKAYAMA_MAP_DATA,{origin}=data
const mobile=matchMedia('(max-width:850px),(max-height:570px)')
const routeNote='参考経路 · 現地の案内を優先してください'
const gate={id:'gate',name:'正門',en:'Main Gate',x:entrance[0],z:entrance[1],camOffset:[48,42,-40],desc:'大岡山駅側の歩行者用入口。経路案内はここから始まります。'}
for(const b of BUILDINGS){
  b.x=(b.lon-origin.lon)*origin.mLon;b.z=(origin.lat-b.lat)*origin.mLat
}
const ground=mainField(data)
const westSteps={id:'west-steps',name:'西1号館前階段',en:'West 1 Stairs',x:13.73,z:7.25,approach:[15.28,7.52],pinY:8,camOffset:[-9,19,14],landmark:true,desc:'本館前の芝生側から西1号館へ下りる折り返し階段。経路は階段上部の踊り場までです。'}
const places=[...BUILDINGS,gate,westSteps,
  {id:'field',name:'グラウンド',en:'Athletic Ground',landmark:true,...centroid(ground.p),pinY:3,camOffset:[29,150,134],desc:'屋内運動場の西側にある屋外グラウンド。経路は東側の歩道まで表示します。'},
  {id:'hill',name:'緑の丘',en:'Green Hill',landmark:true,x:103,z:-135,pinY:6,camOffset:[36,29,42],desc:'図書館東側の階段を上がった先にある広場です。'},
  {id:'bridge',name:'跨線橋',en:'Campus Overpass',landmark:true,x:(crossing[0]+crossing[2])/2,z:(crossing[1]+crossing[3])/2,pinY:5,camOffset:[-40,50,54],desc:'大岡山北地区へ渡る橋です。正門からの経路は橋の南側までを表示します。'}
]
for(const [i,{n,p,h}] of data.campusBuildings.entries()){
  if(!n)continue
  const xs=p.filter((_,i)=>!(i%2)),zs=p.filter((_,i)=>i%2)
  const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2
  const radius=Math.max(Math.max(...xs)-x,Math.max(...zs)-z)
  places.push({id:'block-'+i,name:n,p,h,x,z,radius,en:n.replace('大岡山','').replace('西','West ').replace('南','South ').replace('北','North ').replace('東','East ').replace('緑が丘','Midorigaoka ').replace('石川台','Ishikawadai ').replace('号館','')})
}
const museum=places.find(b=>b.name==='百年記念館')
Object.assign(museum,centroid(museum.p),{landmark:true,en:'Centennial Hall · Museum',approach:[176.33,-142.17],camOffset:[48,55,32],desc:'正門の西側にある博物館。経路は建物南東側の歩道までです。'})
for(const b of places){
  b.lon??=origin.lon+b.x/origin.mLon;b.lat??=origin.lat-b.z/origin.mLat;b.pinY??=(b.h||0)+5
}
const plan=makePlan($('plan'),data,places,select),getRoute=paths(data.roads)
let space,loading,selected,showAll=false,mode='flat',timer
function message(text){
  clearTimeout(timer);$('message').textContent=text;$('message').hidden=!text
  if(text)timer=setTimeout(()=>$('message').hidden=true,3500)
}
function expand(open){
  $('directory').hidden=!open;$('fold').setAttribute('aria-expanded',open)
}
function normalize(v){
 return v.normalize('NFKC').toLowerCase().replace(/[\s・\-]/g,'').replace(/^(运动场|操场|運動場|体育场|グランド)$/,'グラウンド').replace(/博物館|博物馆/g,'百年記念館').replace(/馆/g,'館').replace(/图书/g,'図書').replace(/楼梯|台阶|臺階/g,'階段').replace(/楼/g,'').replace(/号館/g,'').replace(/绿丘/g,'緑の丘').replace(/绿/g,'緑').replace(/跨线桥/g,'跨線橋').replace(/冈/g,'岡').replace(/东/g,'東').replace(/[纪紀]念/g,'記念').replace(/讲/g,'講').replace(/实验/g,'実験').replace(/号$/,'').replace(/门/g,'門')
}
function list(){
 const q=normalize($('query').value.trim())
 $('clear').hidden=!q
 const items=q?places.filter(b=>normalize(b.name+' '+b.en+' '+b.id+' '+({tsubame:'燕子露台 食堂',hall70:'70周年讲堂',west9:'W9',honkan:'主楼',collab:'协作室'}[b.id]||'')).includes(q)):showAll?places:BUILDINGS
 $('feature').classList.toggle('active',!showAll&&!q)
 $('all').classList.toggle('active',showAll&&!q)
 $('all').textContent='全施設 '+places.length
 $('results').replaceChildren()
 for(const b of items){
   const row=document.createElement('button')
   row.className='place';row.classList.toggle('active',selected===b)
   if(b.thumb){const img=new Image();img.src=b.thumb;img.alt='';row.append(img)}
   const label=document.createElement('div');label.textContent=b.name
   if(b.en&&b.en!==b.name){const sub=document.createElement('span');sub.textContent=b.en;label.append(sub)}
   row.append(label);row.onclick=()=>select(b);$('results').append(row)
 }
 if(!items.length)$('results').textContent='該当する施設がありません'
}
function select(b){
 document.getElementById('route').dataset.open='';selected=b
 if(mobile.matches||innerWidth<1130)expand(false)
 $('query').blur()
 $('card').hidden=false;$('info').textContent=''
 $('title').textContent=b.name;$('en').textContent=b.en===b.name?'':b.en
 $('category').textContent=b.href?'3D WALKTHROUGH':'CAMPUS MAP'
 $('photo').hidden=!b.thumb;if(b.thumb)$('photo').src=b.thumb
 $('desc').textContent=b.desc||'';$('desc').hidden=!b.desc
 $('enter').hidden=!b.href;if(b.href)$('enter').href=b.href
 $('route').hidden=b===gate;$('route').textContent='正門からの経路'
 if(mode==='flat')plan.focus(b)
 else space?.selectBuilding(b.id)
 list()
}
function clear(){
 selected=null;$('card').hidden=true;space?.clearSelection();plan.clear();list()
}
function preset(name){
 clear();if(mobile.matches)expand(false)
 else expand(true)
 if(mode==='flat')plan.preset(name)
 else space?.goPreset(name)
}
async function switchMode(next){
 mode=next
 const flat=mode==='flat'
 $('flat').classList.toggle('active',flat);$('three').classList.toggle('active',!flat)
 $('space').hidden=flat;$('plan').hidden=!flat
 $('tips').textContent=flat?'ドラッグで移動 · ホイールで拡大縮小':'ドラッグで回転 · 右ドラッグで移動'
 if(mobile.matches)expand(false)
 message('')
 if(flat){
   if(selected)select(selected)
   space?.pause(true)
   if(!selected)plan.draw()
   return
 }
 if(!space){
   message('3D マップを読み込み中…')
   try{
     loading??=import('./campus-map.js?rev=west7').then(({initCampusMap})=>initCampusMap({
       container:$('mapContainer'),pinLayer:$('pinLayer'),data,buildings:places,onSelect:select
     }))
     space=await loading;window.campusMap=space;message('')
   }catch(error){
     console.error(error);loading=null;switchMode('flat');message('3D を表示できないため平面図に切り替えました');return
   }
 }
 space.pause(mode!=='three')
 if(mode!=='three')return
 if(selected)select(selected);else space.goPreset('mainGate')
}
$('flat').onclick=()=>switchMode('flat')
$('three').onclick=()=>switchMode('three')
$('route').onclick=()=>{
 if($('route').dataset.open===selected.id){
   $('route').dataset.open='';select(selected);return
 }
 const line=getRoute(selected)
 if(!line){$('info').textContent='接続する道路データが不足しています';return}
 switchMode('flat');plan.focus(selected,line)
 $('route').dataset.open=selected.id;$('route').textContent='経路を閉じる'
 $('info').textContent='正門 → 施設付近　約 '+line.meters+' m'+(line.stairs?'（橙色は階段）':'')+' · '+routeNote
}
$('close').onclick=clear
$('fold').onclick=()=>expand($('directory').hidden)
$('query').onfocus=()=>expand(true)
$('query').oninput=()=>{expand(true);list();$('results').scrollTop=0}
$('query').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('results').querySelector('button')?.click()}
$('clear').onclick=()=>{$('query').value='';list();$('query').focus()}
for(const id of ['feature','all'])$(id).onclick=()=>{
 showAll=id==='all';$('query').value='';list();$('results').scrollTop=0
}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>preset(b.dataset.view)
$('home').onclick=()=>preset('mainGate')
function zoom(f){if(mode==='flat')plan.zoom(f);else space?.zoom(f)}
$('plus').onclick=()=>zoom(1.45);$('minus').onclick=()=>zoom(1/1.45)
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){clear();$('query').blur();if(mobile.matches)expand(false)}
 if(e.target.tagName==='INPUT')return
 if(e.key==='+'||e.key==='=')zoom(1.4)
 if(e.key==='-')zoom(1/1.4)
 if(e.key==='/'){e.preventDefault();$('query').focus()}
})
mobile.onchange=()=>expand(!mobile.matches)
expand(!mobile.matches);list()
if(location.hash==='#west-steps'){
  selected=westSteps
  switchMode('three')
}else switchMode(mobile.matches?'flat':'three')

