// Videos on the pages of the presentation: play, pause and seek with the controls of the browser. A video
// stops when the page is turned, the page is edited or the presentation ends; starting one stops the
// automatic page turning. slide.video is the file itself (data: URL, added in the editor) or a path like
// 'videos/tour.mp4' next to Preview/index.html, for files that are too large to be embedded.
// Tools/preview.mjs inserts this file into Preview/index.html.
function videoPart({lock,notice,pause}){
 const most=40e6,embedded=/^data:video\/(mp4|webm)[;,]/,nearby=/^videos\/(?!.*\.\.)[^\\:*?"<>|]+\.(mp4|webm)$/i
 const el=(tag,props)=>Object.assign(document.createElement(tag),props),photo=document.getElementById('photo')
 const clip=el('video',{id:'clip',controls:true,playsInline:true,preload:'metadata',hidden:true}),lost=el('p',{id:'lost',hidden:true,textContent:'動画を再生できませんでした。'})
 clip.setAttribute('aria-label','紹介動画');photo.after(clip,lost)
 const pick=el('input',{type:'file',id:'film',accept:'video/mp4,video/webm'}),label=el('label',{textContent:'動画を追加・変更（MP4・WebM、40 MB まで）'}),small=el('video',{id:'filmThumb',muted:true,playsInline:true,preload:'metadata',hidden:true}),off=el('button',{id:'filmOff',textContent:'動画を外す',hidden:true})
 label.append(pick);document.getElementById('remove').after(label,small,off)
 document.head.append(el('style',{textContent:`#clip{max-width:min(38vw,560px);max-height:34vh;border-radius:10px;background:#0d1b33;pointer-events:auto}#clip[hidden],#filmThumb[hidden]{display:none}#deck #lost{font-size:13px;max-width:14em}#filmThumb{max-height:90px;max-width:150px;margin-right:6px;border-radius:6px;vertical-align:bottom}
@media(max-width:720px){#clip{max-width:min(76vw,420px);max-height:24vh}}`}))
 let draft='',turn=0
 function load(v,src){if(src){if(v.getAttribute('src')!==src)v.src=src}else if(v.hasAttribute('src')){v.removeAttribute('src');v.load()}}
 function stop(){clip.pause();clip.hidden=lost.hidden=true;load(clip)}
 clip.onplay=pause
 clip.onerror=()=>{if(clip.hasAttribute('src')){clip.hidden=true;lost.hidden=false}}
 function preview(src){draft=src;load(small,src);small.hidden=off.hidden=!src}
 // can this browser play it?
 const plays=src=>new Promise(ok=>{const v=el('video',{muted:true,preload:'metadata'}),end=yes=>{clearTimeout(wait);v.onerror=v.onloadedmetadata=null;v.removeAttribute('src');v.load();ok(yes)},wait=setTimeout(()=>end(false),15000);v.onloadedmetadata=()=>end(true);v.onerror=()=>end(false);v.src=src})
 pick.onchange=async()=>{
  const f=pick.files[0];if(!f)return
  if(f.size>most){pick.value='';return notice('動画は 40 MB までです。短くするか、画質を下げてください。')}
  const mine=++turn;lock(true)
  try{
   const src=await new Promise((ok,no)=>{const q=new FileReader();q.onload=()=>ok(q.result);q.onerror=no;q.readAsDataURL(f)})
   if(!embedded.test(src)||!await plays(src))throw Error()
   if(mine===turn){preview(src);notice('保存すると反映されます。')}
  }catch{pick.value='';notice('動画を開けません。MP4 または WebM を選択してください。')}finally{lock(false)}
 }
 off.onclick=()=>{turn++;pick.value='';preview('')}
 return{
  show(s){stop();if(s.video){clip.hidden=false;load(clip,s.video)}},
  stop,pause:()=>clip.pause(),
  edit(s){stop();turn++;pick.value='';preview(s.video||'')},
  close(){turn++;preview('')},
  field:()=>draft?{video:draft}:{},
  valid:v=>v===undefined||v===''||typeof v==='string'&&(embedded.test(v)||nearby.test(v)),
  owns:e=>e.target===clip
 }
}
