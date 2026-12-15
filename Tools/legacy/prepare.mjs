import {campusTrees,greenHill} from './landscape.mjs';
// Run from project root with Node 22+, passing the vr-campus directory.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const base=path.resolve(process.argv[2]||'../vr-campus');
const T=await import(pathToFileURL(path.join(base,process.argv[2]==='.'?'three.mjs':'viewer/vendor/three.module.min.js')));
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const data=JSON.parse(read('plateau/campus-map-data.js').split('window.OOKAYAMA_MAP_DATA = ')[1].trim().replace(/;$/,''));
const items=JSON.parse(fs.readFileSync('Tools/legacy/sites.json','utf8'));
const parts=[],materials=[],buf=[];
let bytes=0;
function append(b){buf.push(b);bytes+=b.length}
function material(hex){
 let i=materials.findIndex(m=>m.name===hex);
 if(i<0)i=materials.push({name:hex,color:[...new T.Color('#'+hex).toArray(),1],rough:.76})-1;
 return i;
}
function mesh(group,name,mat,vertices,uv=[],normals=[],solid=false,origin=[0,0,0]){
 if(!vertices.length)return;
 const arr=new Float32Array(vertices);
 if(arr.length%9||!arr.every(Number.isFinite))throw Error(name);
 parts.push({group,name,mat,offset:bytes,count:arr.length/3,uv:!!uv.length,normals:!!normals.length,solid,origin});
 for(const a of [arr,uv,normals])if(a.length)append(Buffer.from(new Float32Array(a).buffer));
}
const marks=[];
for(const site of items){
 const {lon,lat,scale,rotYDeg,modelUrl,name}=site;
 const x=(lon-data.origin.lon)*data.origin.mLon,z=(lat-data.origin.lat)*data.origin.mLat;
 const b=fs.readFileSync(path.join(base,modelUrl)),size=b.readUInt32LE(12);
 const gl=JSON.parse(b.subarray(20,20+size)),bin=b.subarray(size+28);
 function view(i){let v=gl.bufferViews[i];return bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)}
 function values(i){
  if(i===undefined)return [];
  let a=gl.accessors[i],v=view(a.bufferView);
  if(a.componentType!==5126||a.byteOffset||gl.bufferViews[a.bufferView].byteStride>4*(a.type==="VEC3"?3:2))throw Error('Unexpected layout');
  return new Float32Array(v.buffer,v.byteOffset,v.length/4);
 }
 const offset=materials.length;
 for(let m of gl.materials){
  let p=m.pbrMetallicRoughness,texture='';
  if(p.baseColorTexture){
   const im=gl.images[gl.textures[p.baseColorTexture.index].source];
   texture='map'+materials.length+'.png';
   fs.writeFileSync('Assets/Resources/Ookayama/'+texture,view(im.bufferView));
  }
  materials.push({name:m.name,color:p.baseColorFactor||[1,1,1,1],rough:p.roughnessFactor??1,metal:p.metallicFactor||0,texture,doubleSide:!!m.doubleSided});
 }
 const s=Array.isArray(scale)?scale:[scale,scale,scale];
 let bounds=new T.Box3();
 function visit(i,parent){
  let node=gl.nodes[i],matrix=parent.clone();
  if(node.matrix)matrix.multiply(new T.Matrix4().fromArray(node.matrix));
  if(node.translation||node.rotation||node.scale)throw Error('Unexpected TRS');
  for(const c of node.children||[])visit(c,matrix);
  if(node.mesh===undefined)return;
  const nm=new T.Matrix3().getNormalMatrix(matrix);
  for(let p of gl.meshes[node.mesh].primitives){
   if(p.indices!==undefined||p.mode!==4)throw Error('Unexpected primitive');
   let a=p.attributes,v=values(a.POSITION),n=values(a.NORMAL),u=values(a.TEXCOORD_0);
   const vec=new T.Vector3();
   for(let k=0;k<v.length;k+=3){
    vec.fromArray(v,k).applyMatrix4(matrix);vec.z*=-1;bounds.expandByPoint(vec);vec.toArray(v,k);
    if(n.length){vec.fromArray(n,k).applyNormalMatrix(nm);vec.z*=-1;vec.toArray(n,k)}
   }
   for(let k=1;k<u.length;k+=2)u[k]=1-u[k];
   // Reflection changes handedness. Reverse the triangle for Unity's outward normal.
   if(matrix.determinant()>0) for(const [arr,d] of [[v,3],[n,3],[u,2]])for(let j=0;j<arr.length;j+=3*d)
    for(let h=j;h<j+d;h++) [arr[h],arr[h+d]]=[arr[h+d],arr[h]];
   mesh('Landmarks/'+name,node.name||site.id,offset+p.material,v,u,n,true,[x,.14,z]);
  }
 }
 for(let i of gl.scenes[0].nodes)visit(i,new T.Matrix4().makeRotationY(rotYDeg*Math.PI/180).scale(new T.Vector3(...s)));
 console.log(name,x.toFixed(1),z.toFixed(1),bounds.min.toArray().map(Math.round),bounds.max.toArray().map(Math.round));
 marks.push({name,x,z,height:bounds.max.y});
}
const pts=p=>Array.from({length:p.length/2},(_,i)=>new T.Vector2(p[i*2],p[i*2+1]));
function plane(out,p,y){
 let a=pts(p);if(!T.ShapeUtils.isClockWise(a))a.reverse();
 for(let face of T.ShapeUtils.triangulateShape(a,[])){
  for(let i of face)out.push(a[i].x,y,-a[i].y);
 }
}
function quad(out,a,b,c,d){out.push(...a,...b,...c,...a,...c,...d)}
function each(p,closed,cb){
 const a=pts(p);
 if(closed&&T.ShapeUtils.isClockWise(a))a.reverse();
 for(let i=0;i<a.length-(closed?0:1);i++){
  let l=a[i],r=a[(i+1)%a.length],v=r.clone().sub(l),len=v.length();
  if(len>.01)cb(l.x,l.y,r.x,r.y,v.y/len,-v.x/len,len);
 }
}
const batches=new Map();
function batch(group,hex){
 let key=group+'|'+hex;
 if(!batches.has(key))batches.set(key,[]);
 return batches.get(key)
}
plane(batch('Ground','c7c9ba'),[-620,-620,620,-620,620,660,-620,660],-.04);
for(let a of data.campusPolys)plane(batch('Campus','bbcb9f'),a.pts,0);
for(let a of data.areas)plane(batch('Gardens',({grass:'8eb76a',wood:'598959',pitch:'a0b977',water:'69aabe',plaza:'e2d6c3',tennis:'6ba89b'})[a.k]),a.p,.035);
function strip(p,width,y,col,off=0){
 each(p,false,(x,z,X,Z,n,m)=>{
  let f=(u,v,t)=>[u+n*(off+t),y,-v-m*(off+t)],w=width/2;
  quad(batch('Paths',col),f(x,z,w),f(X,Z,w),f(X,Z,-w),f(x,z,-w));
 })
}
for(let r of data.roads){
 if(r.k==='steps'&&r.p[0]===109.52)continue;
 if(r.k==='major'||r.k==='road')strip(r.p,r.k==='major'?8.2:r.c?5.2:4.4,r.k==='major'?.06:.07,'73797b');
 else strip(r.p,r.k==='steps'?2.5:2.9,.09,'ddd2bc');
}
for(let p of data.rails){strip(p,3,.1,'72665b');for(let o of [-.7,.7])strip(p,.16,.12,'bdc3c6',o)}
for(let [i,b] of [...data.campusBuildings,...data.surroundBuildings].entries()){
 let local=i<data.campusBuildings.length,h=b.h||8,p=b.p;
 const g=local?'Buildings/'+(b.n||'Annex')+' '+(i+1):'District';
 let wall=local?[]:batch(g,'d3cfc6'),roof=local?[]:batch(g,'b4b6b3'),glass=[];
 plane(roof,p,h);
 each(p,true,(x,z,X,Z,n,m,len)=>{
  const point=(t,y,d=0)=>[x+(X-x)*t+n*d,y,-z-(Z-z)*t-m*d];
  quad(wall,point(0,0),point(1,0),point(1,h),point(0,h));
  if(!local||len<3)return;
  for(let j=0;j<Math.floor(h/3.45);j++)for(let k=0,N=Math.max(1,Math.floor(len/3));k<N;k++){
   let a=(k+.1)/N,c=(k+.89)/N,y=1.05+j*3.45;
   quad(glass,point(a,y,.035),point(c,y,.035),point(c,y+1.72,.035),point(a,y+1.72,.035));
  }
 });
 if(local){
  const origin=[p[0],0,-p[1]];
  for(let [arr,label,color] of [[wall,'Facade',['dfd9cd','dfcdb9','c3c9c9','bd9981','d5d3c9'][b.s]],[roof,'Roof','939fa2'],[glass,'Windows','516975']]){
   for(let k=0;k<arr.length;k++)arr[k]-=origin[k%3];
   mesh(g,label,material(color),arr,[],[],label==='Facade',origin);
  }
 }
}
const promenade=[85.9,51,103.6,-77];
strip(promenade,12,.105,'b5a697');
strip(promenade,7,.115,'e1d6c6');
for(let side of [-1,1])strip(promenade,.28,.12,'fff0dc',side*3.5);
const hill=greenHill();
for(let i=0;i<hill.length;i+=9){
 for(let k=0;k<9;k+=3){hill[i+k+1]+=.14;hill[i+k+2]*=-1}
 for(let k=i;k<i+3;k++) [hill[k],hill[k+3]]=[hill[k+3],hill[k]];
}
mesh('Landscape/Green Hill','Library slope',material('80a963'),hill,[],[],true);
const trees=campusTrees(data.trees,data.rails);
console.log('trees',trees.length);
for(let [i,[x,z,type,s]] of trees.entries()){
 if(type){
  for(let k=0;k<8;k++){
   const angle=2.4*k+i,r=k===7?0:1.65+.44*Math.sin(i+k),y=k===7?7:4.85+.61*Math.cos(k*3+i);
   const cap=new T.IcosahedronGeometry(1,1).scale(2.21*s,1.67*s,2.08*s).rotateY(angle)
      .translate(x+s*r*Math.cos(angle),s*y,-z+s*r*Math.sin(angle));
   batch('Trees',['f1b9c6','ffdfe1','facbd4','f8c3cb'][k===7?1:(k+i)%4]).push(...cap.attributes.position.array);
   if(k<4){
    let branch=new T.CylinderGeometry(.085,.16,3.25,6).rotateZ(-.62).rotateY(-angle)
     .translate(x+.9*Math.cos(angle),3.2*s,-z+.9*Math.sin(angle)).toNonIndexed();
    batch('Trees','795f4b').push(...branch.attributes.position.array);
   }
  }
 }
 for(let [geo,y,col] of [[new T.CylinderGeometry(.16,.26,4,7),2,'795f4b'],[new T.DodecahedronGeometry(2.65,0),5,['538154','759c53','468366'][i%3]]]){
  if(type&&y===5)continue;  let a=geo.index?geo.toNonIndexed():geo;
  a.scale(s,s*1.15,s).rotateY(i).translate(x,y*s,-z);
  batch('Trees',col).push(...a.attributes.position.array);
 }
}
for(let [key,v] of batches){
 let [name,col]=key.split('|');
 mesh('Landscape/'+name,col,material(col),v);
}
fs.writeFileSync('Assets/Resources/Ookayama/Geometry.bytes',Buffer.concat(buf));
fs.writeFileSync('Assets/Resources/Ookayama/Layout.json',JSON.stringify({parts,materials,marks},null,1));
console.log(parts.length,bytes);




