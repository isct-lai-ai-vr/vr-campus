const fs=require('fs'),dir='../OokayamaUnity/Assets/Resources/Ookayama/',buf=fs.readFileSync(dir+'Geometry.bytes'),layout=JSON.parse(fs.readFileSync(dir+'Layout.json'))
let result={}
for(const {id,name} of JSON.parse(fs.readFileSync('../OokayamaUnity/Tools/sites.json'))){
 const cells=new Set()
 for(const p of layout.parts.filter(p=>p.group==='Landmarks/'+name)){
  const v=new Float32Array(buf.buffer,buf.byteOffset+p.offset,p.count*3)
  for(let k=0;k<v.length;k+=9){
   if(Math.min(v[k+1],v[k+4],v[k+7])<3)continue
   let [a,b,c,d,e,f]=[0,3,6].flatMap(i=>[2*(v[k+i]+p.origin[0]),-2*(v[k+i+2]+p.origin[2])])
   let det=(c-a)*(f-b)-(d-b)*(e-a)
   if(!det)continue
   for(let x=Math.floor(Math.min(a,c,e));x<=Math.max(a,c,e);x++)for(let z=Math.floor(Math.min(b,d,f));z<=Math.max(b,d,f);z++){
    let u=((x-a)*(f-b)-(z-b)*(e-a))/det,w=((z-b)*(c-a)-(x-a)*(d-b))/det
    if(u>=0&&w>=0&&u+w<=1)cells.add(x+','+z)
   }
  }
 }
 const ranges=[]
 for(let z=-350;z<400;z++)for(let x=-200;x<430;x++)if(cells.has(x+','+z)){
  let start=x;while(cells.has((x+1)+','+z))x++
  ranges.push(start/2,z/2,(x-start+1)/2)
 }
 result[id]=ranges;console.log(id,cells.size/4)
}
fs.writeFileSync('viewer/footprints.js','export default '+JSON.stringify(result))
