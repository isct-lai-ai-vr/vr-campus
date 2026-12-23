// The campus itself: decodes Geometry.bytes, builds materials and meshes, and answers height
// questions. Tools/preview.mjs inserts this file into Preview/index.html right after three.js.
const layout=JSON.parse(document.getElementById('layout').textContent),pictures=JSON.parse(document.getElementById('pictures').textContent)
const bytesOf=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const data=new Uint8Array(await new Response(new Blob([bytesOf(document.getElementById('geometry').textContent)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
for(const id of ['layout','pictures','geometry'])document.getElementById(id).remove()
clearInterval(arriving);progress(.76)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,innerWidth/innerHeight,.12,1800),r=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
// Phones, small machines and weak graphics chips get half-size pictures, no bump maps and a smaller shadow map.
const chip=(()=>{const gl=r.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info');return String(gl.getParameter(x?x.UNMASKED_RENDERER_WEBGL:gl.RENDERER))})()
const wish=new URLSearchParams(location.search).get('quality'),modest=wish?wish==='low':matchMedia('(pointer:coarse)').matches||(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=2||r.capabilities.maxTextureSize<8192||/SwiftShader|llvmpipe|Basic Render|Mali-[4T]|Adreno \(TM\) [345]\d\d|[^U]HD Graphics( [2-5]\d{3})?(?! [56]\d\d)\b/i.test(chip)
r.setSize(innerWidth,innerHeight);document.body.appendChild(r.domElement)
r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
scene.background=new T.Color(0xc4dfec);scene.fog=new T.Fog(0xc4dfec,270,900)
scene.add(new T.HemisphereLight(0xfffaff,0xe1dcce,1.8)) // only people, the train and rain: the campus has light maps
const sun=new T.DirectionalLight(0xfff2dd,Math.PI)
sun.position.set(-11,366,194);sun.castShadow=true;sun.shadow.mapSize.setScalar(modest?2048:4096)
Object.assign(sun.shadow.camera,{left:-310,right:310,top:310,bottom:-310,near:20,far:900});sun.shadow.normalBias=.12;sun.shadow.bias=-.0004
sun.target.position.set(0,0,-30);scene.add(sun,sun.target)

// ---------------------------------------------------------------- geometry (format: Tools/campus-data.mjs)
const STEP=[1/256,1/512,1/256]
function readPart(p){
 let o=p.offset;const n=p.count
 const run=wide=>{
  const a=wide?new Uint16Array(n):new Uint8Array(n);let last=0
  for(let i=0;i<n;i++){const z=wide?data[o+i]|data[o+n+i]<<8:data[o+i];a[i]=last=last+(z&1?-(z+1)/2:z/2)}
  o+=wide?2*n:n;return a
 }
 const q=[run(1),run(1),run(1)],k=p.scale||1,pos=new Float32Array(3*n),normal=new Int8Array(4*n)
 for(let j=0;j<3;j++)for(let i=0;i<n;i++)pos[3*i+j]=p.origin[j]+q[j][i]*STEP[j]*k
 const s=run(0),t=run(0)
 for(let i=0;i<n;i++){
  let x=s[i]/127-1,z=t[i]/127-1;const y=1-Math.abs(x)-Math.abs(z)
  if(y<0)[x,z]=[(1-Math.abs(z))*(x<0?-1:1),(1-Math.abs(x))*(z<0?-1:1)]
  const l=127/Math.hypot(x,y,z);normal[4*i]=x*l;normal[4*i+1]=y*l;normal[4*i+2]=z*l
 }
 let uv=null;if(p.uv){const u=run(1),v=run(1);uv=new Float32Array(2*n);for(let i=0;i<n;i++){uv[2*i]=p.uv[0]+u[i]*p.uv[2];uv[2*i+1]=p.uv[1]+v[i]*p.uv[3]}}
 const light=new Uint16Array(4*n);if(p.light){const u=run(1),v=run(1),w=run(0);for(let i=0;i<n;i++){light[4*i]=u[i];light[4*i+1]=v[i];light[4*i+2]=w[i]}}else for(let i=0;i<n;i++)light[4*i+2]=7
 let color=null;if(p.color){const c=[run(0),run(0),run(0)];color=new Uint8Array(4*n);for(let j=0;j<3;j++)for(let i=0;i<n;i++)color[4*i+j]=c[j][i]}
 const m=p.indices,idx=new Uint16Array(m);let next=0
 for(let i=0;i<m;i++){const c=data[o+i]|data[o+m+i]<<8;idx[i]=next-c;if(!c)next++}
 return{pos,normal,uv,light,color,idx}
}

// ---------------------------------------------------------------- heights
// Every surface one can stand on, at 1 m spacing (several per cell: bridges, stairs, storeys),
// and the highest thing over each cell, roofs and trees alike.
const FLOOR={x0:-440,z0:-440,nx:900,nz:780},levels=Array(FLOOR.nx*FLOOR.nz),roof=new Float32Array(FLOOR.nx*FLOOR.nz).fill(-30),crown=new Float32Array(FLOOR.nx*FLOOR.nz).fill(-30)
function stand(v,idx){
 const{x0,z0,nx,nz}=FLOOR
 for(let t=0;t<idx.length;t+=3){
  const a=idx[t]*3,b=idx[t+1]*3,c=idx[t+2]*3,abx=v[b]-v[a],aby=v[b+1]-v[a+1],abz=v[b+2]-v[a+2],acx=v[c]-v[a],acy=v[c+1]-v[a+1],acz=v[c+2]-v[a+2]
  const up=abz*acx-abx*acz;if(!(up>.55*Math.hypot(aby*acz-abz*acy,up,abx*acy-aby*acx)))continue
  const x1=Math.max(0,Math.ceil(Math.min(v[a],v[b],v[c])-x0)),x2=Math.min(nx-1,Math.floor(Math.max(v[a],v[b],v[c])-x0)),z1=Math.max(0,Math.ceil(Math.min(v[a+2],v[b+2],v[c+2])-z0)),z2=Math.min(nz-1,Math.floor(Math.max(v[a+2],v[b+2],v[c+2])-z0))
  for(let z=z1;z<=z2;z++)for(let x=x1;x<=x2;x++){
   const px=x+x0-v[a],pz=z+z0-v[a+2],s=(px*acz-pz*acx)/-up,w=(abx*pz-abz*px)/-up
   if(s>-1e-4&&w>-1e-4&&s+w<1.0001)(levels[z*nx+x]??=[]).push(v[a+1]+s*aby+w*acy)
  }
 }
}
const cell=(x,z)=>Math.max(0,Math.min(FLOOR.nz-1,Math.round(z-FLOOR.z0)))*FLOOR.nx+Math.max(0,Math.min(FLOOR.nx-1,Math.round(x-FLOOR.x0)))
function levelAt(i,y){const c=levels[i];if(!c)return -30;let f=c[0];for(const h of c)if(h<=y-.95)f=h;return f}
// The floor under someone whose eyes are at y (steps up to 0.6 m are climbed).
function floorAt({x,y=Infinity,z}){
 const f=levelAt(cell(x,z),y),i=Math.floor(x-FLOOR.x0),j=Math.floor(z-FLOOR.z0)
 if(i<0||j<0||i>=FLOOR.nx-1||j>=FLOOR.nz-1)return f
 const u=x-FLOOR.x0-i,v=z-FLOOR.z0-j,h=k=>{const g=levelAt(k,y+.3);return Math.abs(g-f)<.75?g:f},k=j*FLOOR.nx+i
 return(h(k)*(1-u)+h(k+1)*u)*(1-v)+(h(k+FLOOR.nx)*(1-u)+h(k+FLOOR.nx+1)*u)*v
}
const roofAt=(x,z)=>roof[cell(x,z)],crownAt=(x,z)=>crown[cell(x,z)]

// ---------------------------------------------------------------- materials
// The light of the scene was baked in Unity into seven light maps. They are the layers of one
// array texture, so parts do not have to be split by light map. Layer 7 is plain daylight.
const common={lightMaps:{value:null},lightGain:{value:new T.Color(1,1,1)},roomLight:{value:new T.Color(1,1,1)},snowfall:{value:0},wetness:{value:0},roofMap:{value:null},landMap:{value:null},landArea:{value:new T.Vector3()},windowGlow:{value:0},reach:1}
let drawn=0
const picture=async(file,max)=>{
 const img=await createImageBitmap(new Blob([bytesOf(pictures[file])],{type:file.endsWith('png')?'image/png':'image/jpeg'}),{imageOrientation:'none'})
 const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas')
 c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k));c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();progress(Math.min(.97,.76+.21*++drawn/Object.keys(pictures).length));return c
}
async function lightMaps(){
 const gl=r.getContext(),size=modest?1024:2048,tex=new T.DataArrayTexture(null,size,size,8),id=gl.createTexture(),c=document.createElement('canvas');c.width=c.height=size
 const g=c.getContext('2d')
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,id);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,3,gl.RGBA8,size,size,8)
 for(let i=0;i<8;i++){
  if(i<7)g.drawImage(await picture(layout.lights[i],size),0,0,size,size);else{g.fillStyle='rgb('+layout.daylight+')';g.fillRect(0,0,size,size)}
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,id);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,c)
 }
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
 for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D_ARRAY,k,v)
 Object.assign(r.properties.get(tex),{__webglTexture:id,__webglInit:true,__version:0});r.resetState();return tex
}
// Rooms: which places have a roof over them, and the light of the ceiling lamps there. Baked.cginc does the same in Unity.
const ROOMS=`uniform sampler2D roofMap;uniform vec3 roomLight;
// how far a point lies above (or below) the highest surface at x, z
float overRoof(vec3 p){return p.y-texture2D(roofMap,(p.xz-vec2(${FLOOR.x0}.,${FLOOR.z0}.)+.5)/vec2(${FLOOR.nx}.,${FLOOR.nz}.)).r;}
// 0 in a room, 1 in the open air. Each metre of the map is judged by itself and then blended, for a soft edge.
float openAir(vec3 p){vec2 q=p.xz-vec2(${FLOOR.x0}.,${FLOOR.z0}.),f=fract(q);ivec2 c=ivec2(floor(q));
 vec4 h=vec4(texelFetch(roofMap,c,0).r,texelFetch(roofMap,c+ivec2(1,0),0).r,texelFetch(roofMap,c+ivec2(0,1),0).r,texelFetch(roofMap,c+ivec2(1,1),0).r);
 h=smoothstep(-.7,-.3,p.y-h);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
// Lamps everywhere: the same light in every corner. The baked light only adds a little depth, so its dark patches are gone.
vec3 lampLight(vec3 baked,vec3 up){return roomLight*(.86+.08*up.y+.05*up.x+.03*up.z)+baked*.3/(1.+dot(baked,vec3(.333)));}
`
const isWindow=/glass|ガラス|窓/i,notWindow=/rail|手すり|枠|半透明|Mu|Holo|Prop/
function patch(m,info){
 const ground=/Asphalt|Paint$|横断/.test(info.name)?.35:.81,painted=/BgFacade/.test(info.name),clear=info.color[3]<1,base=/Underlay/.test(info.name),windows=painted||isWindow.test(info.name)&&!notWindow.test(info.name)
 // glass that faces the sky is a skylight or a solar panel and stays dark; on painted fronts the dark panes are the windows
 const pane=painted?'(1.-smoothstep(.03,.12,dot(diffuseColor.rgb,vec3(.333))))':'step(normalize(vUp).y,.7)'+(clear?'*lookIn()':'')
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,common)
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 light;varying vec3 vLight,vPlace,vUp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLight=vec3(light.xy/65528.,light.z);vPlace=position;vUp=normal;')
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
precision highp sampler2DArray;
uniform sampler2DArray lightMaps;uniform sampler2D landMap;uniform vec3 landArea,lightGain;uniform float snowfall,wetness,windowGlow;varying vec3 vLight,vPlace,vUp;
${ROOMS}// clear glass shines when seen from the open air and stays clear from inside a room
float lookIn(){vec3 n=vec3(vUp.x,0.,vUp.z)*1.6;float a=overRoof(vPlace+n),b=overRoof(vPlace-n);
 return .15+2.*smoothstep(-2.6,-1.6,max(a,b))*step(0.,dot(cameraPosition-vPlace,a>b?n:-n));}`)
  .replace('#include <map_fragment>',base?'diffuseColor.rgb=texture2D(landMap,(vPlace.xz-landArea.xy)/landArea.z).rgb*.8;':'#include <map_fragment>') // the bare base shows the streets of preview-horizon.js
  .replace('#include <color_fragment>',`#ifdef USE_COLOR
diffuseColor.rgb*=vColor.rgb*vColor.rgb;
#endif
float open=0.;
if(snowfall+wetness>0.){
 // snow and rain reach what faces up and has nothing above it
 open=smoothstep(-.8,-.3,overRoof(vPlace))*smoothstep(.5,.85,normalize(vUp).y);
 diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.45*wetness*open),vec3(.78,.83,.88),snowfall*open*${ground});
}`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.24,wetness*open);')
  .replace('#include <emissivemap_fragment>',windows?`#include <emissivemap_fragment>
{vec3 room=floor(vPlace/vec3(3.4,3.5,3.4)+vec3(.13,.31,.27));float n=fract(sin(dot(room,vec3(12.99,78.23,37.72)))*43758.55);
totalEmissiveRadiance+=${pane}*windowGlow*(.6+.4*fract(n*17.))*(.7+.3*fract(vPlace.y/3.5+.31))*vec3(1.,.66,.34);}`:'#include <emissivemap_fragment>')
  .replace('#include <lights_fragment_maps>',`vec3 baked=pow(texture(lightMaps,vLight).rgb,vec3(2.2))*4.;
// what counts is the space in front of a surface: a floor looks up, a wall sideways and a ceiling down
vec3 front=vPlace+normalize(vUp)*1.6;
float outside=${modest?'openAir(front)':'(openAir(front+vec3(.5,0,.25))+openAir(front+vec3(-.25,0,.5))+openAir(front-vec3(.5,0,.25))+openAir(front-vec3(-.25,0,.5)))*.25'};
irradiance=mix(lampLight(baked,normalize(vUp)),baked*lightGain,outside)*PI;
#ifdef USE_ENVMAP
radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*min(1.,mix(.5,dot(baked,vec3(.5)),outside));
#endif`)
 }
 m.customProgramCacheKey=()=>'campus'+ground+base+windows+painted+clear
}
// People and the train are not baked: outdoors the sun and the sky light them, in a room the lamps.
function underRoof(m){
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,common)
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPlace,vUp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPlace=(instanceMatrix*vec4(position,1.)).xyz;vUp=mat3(instanceMatrix)*normal;')
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPlace,vUp;\n'+ROOMS)
  .replace('#include <lights_fragment_maps>','float outside=openAir(vPlace+vec3(0.,.4,0.));reflectedLight.directDiffuse*=outside;reflectedLight.directSpecular*=outside;irradiance=mix(lampLight(vec3(1.),normalize(vUp))*PI,irradiance,outside);')
 }
 return m
}
// A plain sky for reflections in glass and metal.
const heaven=new T.Scene();heaven.add(new T.Mesh(new T.SphereGeometry(50,32,16),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 d;void main(){float y=normalize(d).y;gl_FragColor=vec4(y>0.?mix(vec3(.72,.8,.86),vec3(.2,.38,.66),pow(y,.55)):mix(vec3(.5,.52,.5),vec3(.16,.16,.15),min(1.,-y*4.)),1.);}'})))
const reflection=new T.PMREMGenerator(r).fromScene(heaven).texture
const clearGlass=new Set()
const mats=await Promise.all(layout.materials.map(async(m,i)=>{
 const tex=async(file,max,srgb)=>{
  const t=new T.CanvasTexture(await picture(file,max));t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;return t
 }
 const bump=m.normal&&!modest,o={color:new T.Color(...m.color),roughness:Math.max(.05,m.rough),metalness:m.metal*.75,envMap:reflection,vertexColors:!!m.vertexColor,
  map:m.texture?await tex(m.texture,modest?512:1024,true):null,normalMap:bump?await tex(m.normal,512):null}
 if(bump)o.normalScale=new T.Vector2(m.bump,m.bump)
 if(m.cutoff)Object.assign(o,{alphaTest:m.cutoff,side:T.DoubleSide,alphaToCoverage:true})
 if(m.color[3]<1){Object.assign(o,{transparent:true,opacity:m.color[3],depthWrite:false,side:T.DoubleSide});clearGlass.add(i)}
 if(m.glow){o.emissive=new T.Color(...m.glow);if(m.glowTexture)o.emissiveMap=o.map}
 const made=new T.MeshStandardMaterial(o);made.shadowSide=T.DoubleSide;patch(made,m);return made
}))
common.lightMaps.value=await lightMaps()

// ---------------------------------------------------------------- meshes
const details=[],solids=[],blocks=[],panes=[],stops=solidParts(layout.parts),haze=[270,900];let clouds=0
for(const p of layout.parts){
 const{pos,normal,uv,light,color,idx}=readPart(p)
 if(p.walk!==false)stand(pos,idx)
 else if(p.group==='Landscape/Trees')for(let i=0;i<pos.length;i+=3){const k=cell(pos[i],pos[i+2]);if(crown[k]<pos[i+1])crown[k]=pos[i+1]}
 // what the avatar and its camera cannot pass; glass and leaves do not block the view
 const body=stops(p),clear=p.mat>=0&&(clearGlass.has(p.mat)||!!layout.materials[p.mat].cutoff)||p.group==='Landscape/Trees'
 if(body||!clear)blocks.push({pos,idx:clear?idx.subarray(0,body):idx,body})
 if(clear&&p.group!=='Landscape/Trees')panes.push({pos,idx,body:0}) // glass, railings and fences: a wall for whoever jumps
 if(p.mat<0)continue
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(normal,4,true));g.setAttribute('light',new T.BufferAttribute(light,4))
 if(uv)g.setAttribute('uv',new T.BufferAttribute(uv,2));if(color)g.setAttribute('color',new T.BufferAttribute(color,4,true))
 g.setIndex(new T.BufferAttribute(idx,1));g.computeBoundingSphere()
 const mesh=new T.Mesh(g,mats[p.mat]);mesh.matrixAutoUpdate=false;mesh.receiveShadow=true;mesh.castShadow=p.group!=='Landscape/Underlay'&&!clearGlass.has(p.mat)
 mesh.userData.group=p.group;scene.add(mesh)
 if(p.far){mesh.userData.far=p.far;details.push(mesh)}
 if(p.group!=='Landscape/Trees')solids.push(mesh)
}
for(let i=0;i<levels.length;i++){
 const c=levels[i];if(!c)continue
 c.sort((a,b)=>a-b);levels[i]=c.filter((h,k)=>k===c.length-1||c[k+1]-h>.4)
 roof[i]=c[c.length-1];if(crown[i]<roof[i])crown[i]=roof[i]
}
common.roofMap.value=new T.DataTexture(Uint16Array.from(roof,v=>T.DataUtils.toHalfFloat(v)),FLOOR.nx,FLOOR.nz,T.RedFormat,T.HalfFloatType)
Object.assign(common.roofMap.value,{magFilter:T.LinearFilter,minFilter:T.LinearFilter,unpackAlignment:2,needsUpdate:true})
// Benches, lamps and other small things are only drawn nearby (all of them while shadows are redrawn).
function cull(){
 // rain and snow hide the distance; seen from high up they would hide the whole campus
 const high=clouds?1+Math.max(0,cam.position.y-15)/65:1;scene.fog.near=haze[0]*high;scene.fog.far=haze[1]*high
 const all=r.shadowMap.needsUpdate
 for(const m of details){const s=m.geometry.boundingSphere;m.visible=all||s.center.distanceTo(cam.position)<m.userData.far*common.reach+s.radius}
}
