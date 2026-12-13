import {crossing,field,mainField,tunnels} from './alignment.js'
import outlines from './footprints.js'
export function makePlan(canvas,data,places,select) {
 const ctx=canvas.getContext('2d'), scale={x:54,z:-19,k:2}
 const polygons=[],labels=[],paths=[]
 function shape(p,close=true){
   const path=new Path2D()
   for(let i=0;i<p.length;i+=2)path.lineTo(p[i],p[i+1])
   if(close)path.closePath()
   return path
 }
 function group(list,color){
   const path=new Path2D()
   for(const p of list)path.addPath(shape(p))
   polygons.push([path,color])
 }
 group(data.campusPolys.map(a=>a.pts),'#e5eddf')
 group(data.surroundBuildings.map(a=>a.p),'#dadee1')
 for(const [k,color] of Object.entries({wood:'#97c994',grass:'#aad699',pitch:'#acd8ae',tennis:'#82c8c0',water:'#9fcde2',plaza:'#f2eada'}))
   group(data.areas.filter(a=>a.k===k).map(a=>a.p),color)
 for(const k of ['major','road','path','rail']){
   const path=new Path2D()
   const lines=k==='rail'?data.rails:data.roads.filter(a=>a.k===k||k==='path'&&a.k==='steps').map(a=>a.p)
   for(const p of lines)path.addPath(shape(p,false))
   paths.push([path,{major:8,road:5,path:2.8,rail:2}[k],k==='rail'])
 }
 const blocks=data.campusBuildings.map(a=>({path:shape(a.p),b:places.find(b=>b.p===a.p)}))
 for(const b of places.filter(b=>outlines[b.id])){
   const p=new Path2D(),a=outlines[b.id]
   for(let i=0;i<a.length;i+=3)p.rect(a[i]-.1,a[i+1]-.35,a[i+2]+.2,.7)
   blocks.push({path:p,b,feature:true})
 }
 // Draw plan features in the same metre-based coordinates as the 3D campus.
 const hill=shape([-19,15,-13,12,1,8,6,4.35,15,4.35,20,17,18,32,9,38,-12,38,-19,30])
 const steps=data.roads.filter(r=>r.k==='steps').map(({p})=>{
   const library=p[0]===109.52&&p[1]===-133.26
   const west=[15.28,13.73,11.17].includes(p[0]);const width=library?6.1:west?1.5:2.6, ticks=new Path2D()
   for(let i=2;i<p.length;i+=2){
     const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],len=Math.hypot(dx,dz)
     if(!len)continue
     const count=library?26:west?(p[0]===11.17?8:len<2?0:10):Math.max(1,Math.round(len/1.1))
     for(let j=0;j<count;j++){
       const x=p[i-2]+dx*(j+.5)/count,z=p[i-1]+dz*(j+.5)/count
       ticks.moveTo(x-dz/len*width/2,z+dx/len*width/2)
       ticks.lineTo(x+dz/len*width/2,z-dx/len*width/2)
     }
   }
   return {path:shape(p,false),width,ticks}
 })
 const bridge=shape(crossing,false)
 const ground=shape(mainField(data).p)
 const underground=tunnels.map(p=>shape(p,false))
 function drawField(c,k){
   c.save()
   c.clip(ground)
   c.fillStyle=selected?.id==='field'?'#efd4a1':'#9ecea2'
   c.fill(ground)
   c.translate(field.x,field.z);c.rotate(field.angle)
   c.lineWidth=Math.max(.38,.9/k);c.strokeStyle='#ffffffed'
   c.strokeRect(-field.width/2,-field.length/2,field.width,field.length)
   c.beginPath();c.arc(0,0,9.15,0,Math.PI*2);c.stroke()
   c.beginPath();c.moveTo(-field.width/2,0);c.lineTo(field.width/2,0);c.stroke()
   for(const end of [-1,1])c.strokeRect(-20,end*field.length/2,40,-end*16)
   c.restore()
 }
 const canopy=new Path2D()
 for(let i=-6;i<=6;i++)for(const side of [-1,1]){
   canopy.moveTo(5.7*side+2.65,i*9)
   canopy.arc(5.7*side,i*9,2.65,0,Math.PI*2)
 }
 function details(c,k){
   c.save()
   c.lineCap='butt'
   c.save()
   c.translate(92.95,-9);c.rotate(7.8*Math.PI/180)
   c.fillStyle='#e0c6a5';c.fillRect(-4.5,-54,9,108)
   c.fillStyle='#fff3dd';c.fillRect(-2.7,-54,5.4,108)
   if(k>.75){
     c.fillStyle='#efadc0';c.fill(canopy)
     c.lineWidth=.55;c.strokeStyle='#fff';c.stroke(canopy)
   }
   c.restore()
   for(const [width,color] of [[11.6,'#647788'],[10.2,'#fff'],[7,'#d1dbe3']]){
     c.strokeStyle=color;c.lineWidth=width;c.stroke(bridge)
   }
   for(const {path,width,ticks} of steps){
     c.strokeStyle='#aab1ac';c.lineWidth=width+.45;c.stroke(path)
     c.strokeStyle='#f9f7ef';c.lineWidth=width;c.stroke(path)
     if(k>1.7){
       c.strokeStyle='#879591';c.lineWidth=.24;c.stroke(ticks)
     }
   }
   c.restore()
 }


 let selected,route,w,h,dpr,lastFit
 function draw(){
   if(canvas.hidden)return
   const {x,z,k}=scale,c=ctx
   c.setTransform(dpr,0,0,dpr,0,0)
   c.fillStyle='#f0f2f2';c.fillRect(0,0,w,h)
   c.save();c.translate(w/2,h/2);c.scale(k,k);c.translate(-x,-z)
   for(const [p,color] of polygons){c.fillStyle=color;c.fill(p)}
   c.save()
   c.translate(97.09,-111.12);c.rotate(8.07*Math.PI/180);c.scale(.92,-.92)
   const green=c.createLinearGradient(0,5,0,36)
   green.addColorStop(0,'#b8df9b');green.addColorStop(1,'#70ad75')
   c.fillStyle=green;c.fill(hill);c.restore()
   c.lineJoin=c.lineCap='round'
   for(const [p,width,rail] of paths){
     c.lineWidth=width+.6;c.strokeStyle=rail?'#95a0ae':'#d3d7ce';c.stroke(p)
     c.lineWidth=width;c.strokeStyle=rail?'#b4bbc6':'white';c.stroke(p)
   }
   drawField(c,k)
   c.save()
   c.setLineDash([4,3]);c.lineCap='butt';c.strokeStyle='#7887a3aa';c.lineWidth=1.1
   for(const p of underground)c.stroke(p)
   c.restore()
   details(c,k)
   for(const {path,b,feature} of blocks){
     const current=b&&b===selected
     c.fillStyle=current?'#ed965b':feature?'#527ea8':'#becdd9'
     c.fill(path)
     if(!feature){c.lineWidth=.55;c.strokeStyle=current?'#b9511d':'#91a4b4';c.stroke(path)}
   }
   if(k>1.25&&!route&&w/2+(66-x)*k>0&&w/2+(66-x)*k<w){
     c.save();c.translate(75,-180);c.rotate(-.32)
     c.fillStyle='#425674';c.font='bold '+(11/k)+'px system-ui'
     c.fillText('東急線（地下）',0,0);c.restore()
   }
   if(route){
     const p=shape(route.points.flatMap(n=>[n.x,n.z]),false)
     c.strokeStyle='white';c.lineWidth=9/k;c.stroke(p)
     c.strokeStyle='#165af0';c.lineWidth=5/k;c.stroke(p)
     for(let i=1;i<route.points.length;i++){
       const a=route.points[i-1],b=route.points[i]
       if(b.via!=='steps')continue
       c.strokeStyle='#c55412';c.lineWidth=5/k;c.beginPath()
       c.moveTo(a.x,a.z);c.lineTo(b.x,b.z);c.stroke()
     }
     for(const n of [route.points[0],route.points.at(-1)]){
       c.beginPath();c.arc(n.x,n.z,6/k,0,Math.PI*2);c.fillStyle='#165af0';c.fill();c.strokeStyle='white';c.lineWidth=2/k;c.stroke()
     }
   }
   c.restore()
   labels.length=0
   const order=[selected,...['gate','honkan','library','west9','taki-plaza','hall70','tsubame'].map(id=>places.find(b=>b.id===id)),...places]
   for(const b of new Set(order)){
     if(route&&b!==selected&&b?.id!=='gate')continue
     if(!b||(!b.href&&!b.landmark&&b!==selected&&b.id!=='gate'&&k<2.1))continue
     const u=w/2+(b.x-x)*k,v=h/2+(b.z-z)*k
     if(b.id==='west-steps'&&b!==selected&&k<3.8)continue
     const main=b===selected||b.href||b.landmark||b.id==='gate'
     const short={library:'図書館',hall70:'70周年講堂',tsubame:'テラス',west9:'西9号館'}
     const name=(w<600&&!selected&&short[b.id])||b.name.replace(/^大岡山(?=西|東|南|北)/,'')
     c.font=main?'bold 13px system-ui':'12px system-ui'
     const width=c.measureText(name).width+18
     if(u<0||u>w||v<0||v>h)continue
     let left=Math.max(5,Math.min(w-width-5,u-width/2));let top=v-(main?37:12)
     const overlaps=y=>labels.some(l=>Math.abs(l.top-y)<31&&left<l.left+l.width+4&&left+width+4>l.left)
     if(b.id==='gate'&&route&&overlaps(top)){
       // The museum sits just west of the gate. Offset the entrance text
       // without moving its marker away from the mapped pedestrian crossing.
       const old=top
       top=[old-35,old+47,old-68].find(y=>!overlaps(y)&&y>10&&y<h-40)??old
       c.strokeStyle='#106e5b';c.lineWidth=1.4
       c.beginPath();c.moveTo(u,v);c.lineTo(left+width/2,top+13);c.stroke()
     }
     if(overlaps(top)){
       if(!main||overlaps(v+9)||route){
         if(main&&!route){c.fillStyle='#153c87';c.beginPath();c.arc(u,v,4,0,Math.PI*2);c.fill()}
         continue
       }
       top=v+9
     }
     labels.push({left,top,width,b})
     if(main){
       c.fillStyle=b===selected?'#b54314':(b.landmark||b.id==='gate')?'#106e5b':'#17375a'
       c.beginPath();c.roundRect(left,top,width,27,8);c.fill()
       c.beginPath();c.arc(u,v,4.5,0,Math.PI*2);c.fill()
       c.strokeStyle='white';c.lineWidth=2;c.stroke()
       c.fillStyle='white'
     }else{
       c.lineWidth=3;c.strokeStyle='#f7fafb';c.strokeText(name,left+9,top+18)
       c.fillStyle='#314762'
     }
     c.fillText(name,left+9,top+18)
   }
   const m=[1,2,5,10,20,50,100,200].find(a=>a*k>=42)||200
   c.font='bold 12px system-ui';c.fillStyle='#17375a'
   c.fillText('↑ N',14,h-95);c.fillText(m+' m',14,h-78);c.fillRect(14,h-73,m*k,2)
 }
 function fit(x,z,dx,dz,details=false){
   lastFit=[x,z,dx,dz,details]
   const small=w<=850||h<=570
   const landscape=small&&h<=570
   const l=small?(landscape&&!details?260:16):details&&w<1130?20:334,r=small?(landscape&&details?385:74):details?358:84
   const t=small?(landscape?96:178):75,b=landscape?48:details&&small?210:105
   scale.k=Math.max(.15,Math.min(6,(w-l-r)/dx,Math.max(100,h-t-b)/dz))
   scale.x=x-(l-r)/2/scale.k;scale.z=z-(t-b)/2/scale.k
   draw()
 }
 function preset(id){
   selected=route=null
   if(id==='overview')fit(-125,49,760,1090)
   else if(id==='bridge')fit(51,-161,166,152)
   else fit(65,-12,282,335)
 }
 function focus(b,line){
   selected=b;route=line
   if(line){
     const xs=[b.x,...line.points.map(n=>n.x)],zs=[b.z,...line.points.map(n=>n.z)]
     const dx=Math.max(...xs)-Math.min(...xs),dz=Math.max(...zs)-Math.min(...zs)
     fit(Math.min(...xs)+dx/2,Math.min(...zs)+dz/2,dx+65,dz+76,true)
   }else if(b.id==='west-steps')fit(b.x,b.z,46,52,true)
   else if(b.id==='field')fit(b.x,b.z,190,180,true)
   else if(b.landmark)fit(b.x,b.z,100,106,true)
   else fit(b.x,b.z,155,165,true)
 }
 function zoom(f,u=w/2,v=h/2){
   lastFit=null
   const old=scale.k
   scale.k=Math.max(.15,Math.min(15,old*f))
   scale.x+=(u-w/2)*(1/old-1/scale.k);scale.z+=(v-h/2)*(1/old-1/scale.k)
   draw()
 }
 function tap(x,y){
   const label=labels.find(l=>x>=l.left-3&&x<=l.left+l.width+3&&y>=l.top-5&&y<=l.top+40)
   const b=label?.b||blocks.findLast(a=>a.b&&ctx.isPointInPath(a.path,((x-w/2)/scale.k+scale.x)*dpr,((y-h/2)/scale.k+scale.z)*dpr))?.b
   if(b)select(b)
   else if(ctx.isPointInPath(ground,((x-w/2)/scale.k+scale.x)*dpr,((y-h/2)/scale.k+scale.z)*dpr))select(places.find(b=>b.id==='field'))
 }
 const fingers=new Map()
 let start
 function gesture(){
   const [a,b=a]=fingers.values()
   return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]
 }
 canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId)
   fingers.set(e.pointerId,[e.clientX,e.clientY])
   start=fingers.size===1?[e.clientX,e.clientY]:null
 }
 canvas.onpointermove=e=>{
   if(!fingers.has(e.pointerId))return
   const [a,b,r]=gesture()
   fingers.set(e.pointerId,[e.clientX,e.clientY])
   const [u,v,s]=gesture()
   if(start&&Math.hypot(start[0]-u,start[1]-v)>6)start=null
   scale.x-=(u-a)/scale.k;scale.z-=(v-b)/scale.k
   zoom(r>1?s/r:1,u,v)
 }
 canvas.onpointerup=e=>{
   fingers.delete(e.pointerId)
   if(start)tap(e.clientX,e.clientY)
   start=null
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{fingers.delete(e.pointerId);start=null}
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY)}
 function resize(){
   w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio,2)
   canvas.width=w*dpr;canvas.height=h*dpr;canvas.style.width=w+'px';canvas.style.height=h+'px'
   if(lastFit)fit(...lastFit);else draw()
 }
 window.addEventListener('resize',resize);resize();preset('mainGate')
 return {focus,preset,zoom,draw,clear(){selected=route=null;draw()}}
}
