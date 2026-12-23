// The mini map can show the wind on top of the campus. It is a demonstration (デモ表示): the flow around the
// buildings comes from Tools/campus-wind.mjs, the gusts that drift through it are made up here.
// Tools/preview.mjs inserts this file into Preview/index.html. ?map=wind opens the page with the wind.
const wind={{WINDINFO}}
const placeWind=(()=>{
const {nx,nz,step,heights}=wind,FULL=8 // the darkest blue: 8 m/s and more
const el=(tag,o={},...inside)=>{const e=Object.assign(document.createElement(tag),o);e.append(...inside);return e}
document.head.append(el('style',{textContent:`header strong{flex:none}#windy{display:flex;align-items:center;gap:4px;margin:0 auto 0 4px;padding:5px 8px}#windy svg{display:block;width:18px;height:18px}
@media(max-width:1300px){#windy span{display:none}}@media(max-width:550px){header{gap:3px}#windy{padding:5px 4px;margin-left:0}#windy svg{width:16px;height:16px}}html[lang=en] #windy span{display:none}
#air{position:absolute;pointer-events:none;opacity:.86}#air[hidden],#wind[hidden],nav:has(#plan[hidden]) #wind{display:none}
#wind{font-size:12px;font-weight:600;margin-top:8px}#wind label{display:flex;align-items:center;gap:8px}#wind input{flex:1;min-width:0;margin:0;accent-color:var(--blue)}
#wind output{min-width:2.9em;text-align:right;font-variant-numeric:tabular-nums}#wind button{width:30px;padding:4px 0}
#wind .scale{height:9px;border-radius:5px;margin-top:8px}#wind .ticks,#wind .note{display:flex;justify-content:space-between;font-size:11px;margin-top:2px}#wind .note{font-weight:500}`}))

icons.風速='<path d="M3 9h11.500a2.800 2.800 0 1 0-2.700-3.600M3 13h16a2.600 2.600 0 1 1-2.500 3.400M3 17h8.500a2.200 2.200 0 1 1-2.100 2.900"/>'
// the switch beside the title of the map; it also opens a folded map
const turn=iconButton('風速',()=>{const folded=map.hidden;if(folded)document.getElementById('mini').click();show(folded||air.hidden)})
turn.id='windy';turn.append(el('span',{textContent:'風速'}));document.querySelector('header strong').after(turn)
const air=el('canvas',{id:'air',width:nx*2,height:nz*2,hidden:true});map.prepend(air)

const input=el('input',{type:'range',min:0,max:heights.length-1,step:1,value:1}),out=el('output'),play=el('button'),reading=el('span')
const stops=[[0,247,250,255],[.25,190,215,245],[.5,112,167,226],[.75,44,104,186],[1,13,44,112]] // white, then deeper and deeper blue
const table=Array.from({length:256},(_,n)=>{const t=Math.min(1,n/255*wind.top/FULL),k=Math.max(1,stops.findIndex(s=>s[0]>=t)),a=stops[k-1],b=stops[k],f=(t-a[0])/(b[0]-a[0]);return[1,2,3].map(i=>Math.round(a[i]+(b[i]-a[i])*f))})
const scale=el('div',{className:'scale'});scale.style.background='linear-gradient(90deg,'+stops.map(([t,...c])=>`rgb(${c}) ${t*100}%`)+')'
const panel=el('div',{id:'wind',hidden:true},el('label',{},el('span',{textContent:'高さ'}),input,out,play),scale,el('div',{className:'ticks'},...['0','2','4','6',FULL+'+ m/s'].map(s=>el('span',{textContent:s}))),el('div',{className:'note'},el('span',{textContent:'デモ表示（実測値ではありません）'}),reading))
map.after(panel)
// the slider keeps its keys to itself, so that they do not move the camera
for(const type of['keydown','keyup'])input.addEventListener(type,e=>{if(/^(Arrow|Page|Home|End)/.test(e.key))e.stopPropagation()})

// gusts: soft random patches, long in the direction of the wind, that repeat every 64 cells
const G=64,seed=Float32Array.from({length:G*G},()=>Math.random()*2-1)
function gust(u,v){
 const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j,a=s*s*(3-2*s),b=t*t*(3-2*t),g=(p,q)=>seed[((q%G+G)%G)*G+(p%G+G)%G]
 return(g(i,j)*(1-a)+g(i+1,j)*a)*(1-b)+(g(i,j+1)*(1-a)+g(i+1,j+1)*a)*b
}
const rough=heights.map(h=>.72-.008*h) // gusts are stronger near the ground
let values=null,loading=null,timer=null,pointed=null,age=0
async function load(){
 const box=document.getElementById('winddata'),v=new Uint8Array(await new Response(new Blob([bytesOf(box.textContent)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());box.remove()
 for(let i=0;i<v.length;i++){const w=i%nx!==0,s=i%(nx*nz)>=nx;v[i]+=(w?v[i-1]:0)+(s?v[i-nx]:0)-(w&&s?v[i-nx-1]:0)}
 values=v
}
function at(i,j){
 const v=values[(+input.value*nz+j)*nx+i];if(!v)return 0
 const x=i*step,z=j*step,along=x*wind.to[0]+z*wind.to[1]-age*9,across=x*wind.to[1]-z*wind.to[0]
 return Math.max(1,Math.min(255,v*(1+rough[input.value]*(gust(across/24,along/170)+.4*gust(across/10+9,along/55+5)))))|0
}
const small=new OffscreenCanvas(nx,nz),ink=small.getContext('2d'),image=ink.createImageData(nx,nz)
function draw(){
 out.textContent=heights[input.value]+' m';input.setAttribute('aria-valuetext',out.textContent)
 if(!values)return
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const v=at(i,j),o=((nz-1-j)*nx+i)*4,c=table[v];image.data[o]=c[0];image.data[o+1]=c[1];image.data[o+2]=c[2];image.data[o+3]=v?255:0}
 ink.putImageData(image,0,0);const g=air.getContext('2d');g.clearRect(0,0,air.width,air.height);g.imageSmoothingQuality='high';g.drawImage(small,0,0,air.width,air.height);read()
}
function read(){
 let text='';if(pointed&&values){const i=Math.floor((pointed[0]-wind.x)/step),j=Math.floor((pointed[1]-wind.z)/step);if(i>=0&&j>=0&&i<nx&&j<nz){const v=at(i,j);text=v?(v/255*wind.top).toFixed(1)+' m/s':'建物'}}
 reading.textContent=text
}
input.oninput=draw
map.addEventListener('pointermove',e=>{if(air.hidden)return;const b=map.getBoundingClientRect();pointed=[shown.x+(e.clientX-b.left)/b.width*shown.w,shown.z-(e.clientY-b.top)/b.height*shown.h];read()})
map.addEventListener('pointerleave',()=>{pointed=null;read()})
function run(on){
 clearInterval(timer);timer=on?setInterval(()=>{if(document.hidden||map.hidden||document.body.classList.contains('showing'))return;age+=.15;draw()},150):null
 play.textContent=on?'❚❚':'▶';play.title=on?'停止':'再生';play.setAttribute('aria-label',play.title)
}
play.onclick=e=>{e.preventDefault();run(!timer)}
function show(on){
 air.hidden=panel.hidden=!on;turn.classList.toggle('active',on);turn.setAttribute('aria-pressed',String(on));pointed=null
 if(on){draw();loading??=load().then(draw)}
 run(on&&!noMotion)
}
show(new URLSearchParams(location.search).get('map')==='wind')
// the wind moves and grows with the map
return()=>{
 if(air.hidden)return
 const[left,top]=onPlan(wind.x,wind.z+nz*step);Object.assign(air.style,{left:left+'%',top:top+'%',width:nx*step/shown.w*100+'%',height:nz*step/shown.h*100+'%'})
}
})()
