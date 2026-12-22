// The world around the campus: sky with clouds, the neighbourhood, Tokyo's skyline and Mt. Fuji.
// Data: Town.json, TownThings.bytes and TownMap.bytes (Tools/campus-town.mjs). Assets/CampusTour.Horizon.cs
// and Assets/Resources/Ookayama/Horizon.cginc do the same in Unity. sky() in preview-daytime.js sets
// the colours. Tools/preview.mjs inserts this file into Preview/index.html.
const town={{TOWN}},H={ // uniforms of everything here
 haze:{value:new T.Color()},zenith:{value:new T.Color()},cloudLit:{value:new T.Color()},cloudDark:{value:new T.Color()},
 sunLight:{value:new T.Color()},airLight:{value:new T.Color()},sunDir:{value:new T.Vector3(0,1,0)},
 mist:{value:new T.Vector2(1e8,2e8)},cover:{value:.4},dark:{value:0},whiteness:{value:0},clock:{value:0}
}
const AIR=`uniform vec3 haze,zenith,cloudLit,cloudDark,sunLight,airLight,sunDir;uniform vec2 mist;uniform float cover,dark,whiteness,clock;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// how much of a thing at distance d is lost in the air
float veil(float d){return max(clamp((d-mist.x)/(mist.y-mist.x),0.,1.),1.-exp(-sqrt(d/90000.)));}
vec3 lightOn(vec3 n){return airLight*(.75+.25*n.y)+sunLight*max(dot(n,sunDir),0.);}
// windows of a wall: x along the wall, y above the foot. Returns glass (0-1) and lit (0-1)
vec2 windows(vec2 at,vec2 cell,float id){
 vec2 q=at/cell,f=fract(q),w=fwidth(q);float far=clamp(max(w.x,w.y)*1.6-.4,0.,1.);
 float g=step(.22,f.x)*step(f.x,.78)*step(.34,f.y)*step(f.y,.8),on=step(.62,hash(floor(q)+id*61.));
 return vec2(mix(g,.26,far),mix(g*on,.1,far));
}`
const skyMaterial=(o,vs,fs)=>new T.ShaderMaterial({...o,uniforms:{...H,...o.uniforms},vertexShader:vs,fragmentShader:AIR+fs.replace(/}\s*$/,'#include <colorspace_fragment>\n}')})
const horizon=new T.Group();scene.add(horizon);cam.far=3600;cam.updateProjectionMatrix()
const add=(mesh,order)=>{mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;if(order!==undefined)mesh.renderOrder=order;horizon.add(mesh);return mesh}

// ---------------------------------------------------------------- sky, drawn where nothing else is
const dome=add(new T.Mesh(new T.BoxGeometry(2,2,2),skyMaterial({side:T.DoubleSide,transparent:true,depthWrite:false},
`varying vec3 dir;void main(){dir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww*vec4(1.,1.,.9999999,1.);}`,
`varying vec3 dir;
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 p){float s=0.,a=.5;for(int i=0;i<${modest?3:5};i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
void main(){
 vec3 d=normalize(dir),c;
 if(d.y>0.){
  c=mix(haze,zenith,1.-exp(-d.y*3.4));
  float glow=max(dot(d,sunDir),0.);
  if(dark<.5&&cover<.9)c+=vec3(1.,.93,.8)*(pow(glow,900.)*6.+pow(glow,24.)*.16);
  vec2 p=d.xz/(d.y+.16)*1.5+clock*vec2(.0035,.0012);
  float n=cloud(p),thick=smoothstep(.98-cover*.62,1.2-cover*.42,n+.12),lit=${modest?'.7':'clamp(.62+(n-cloud(p+sunDir.xz*.22+.04))*2.6,0.,1.)'};
  c=mix(c,mix(cloudDark,cloudLit,lit),thick*smoothstep(.015,.2,d.y)*.94);
 }else{
  // the city goes on to the horizon
  float up=max(cameraPosition.y+18.,3.),far=up/max(-d.y,1e-4);vec2 g=cameraPosition.xz+d.xz*far,k=floor(g/vec2(15.,12.)),w=fwidth(g/15.);
  float blur=clamp(max(w.x,w.y)*1.3-.2,0.,1.),h=mix(hash(k),.5,blur);
  c=mix(vec3(.08,.085,.08),vec3(.36,.35,.33),h)*lightOn(vec3(0,1,0));
  c=mix(c,vec3(.8,.84,.88)*lightOn(vec3(0,1,0)),whiteness*.8);
  c+=dark*vec3(1.,.7,.38)*mix(step(.86,hash(k+9.)),.14,blur)*.5;
  c=mix(c,haze,max(veil(far),1.-exp(-sqrt(far/14000.)))); // thick air close to the ground
 }
 gl_FragColor=vec4(c,1.);
}`)),-30)
dome.onBeforeRender=()=>{H.clock.value=clock;if(clouds)H.mist.value.set(scene.fog.near,scene.fog.far);else H.mist.value.set(1e8,2e8)}

// ---------------------------------------------------------------- mountains and towers
// True positions, many kilometres away: drawn 200 times smaller around the eye, which looks the same.
{
 const pos=[],normal=[],color=[],kind=[],index=[],tint=new T.Color(),quad=(p,n,c,k)=>{const o=pos.length/3;for(let i=0;i<4;i++){pos.push(...p[i]);normal.push(...n);color.push(c.r,c.g,c.b);kind.push(k[i])}index.push(o,o+1,o+2,o,o+2,o+3)}
 for(const{points:r}of town.ridges)for(let i=0;i+3<r.length;i+=2){
  const at=k=>{const a=(town.from+k*town.step)*Math.PI/180;return[Math.sin(a)*r[2*k]*100,Math.cos(a)*r[2*k]*100]},[ax,az]=at(i/2),[bx,bz]=at(i/2+1)
  // slopes that face the sun are brighter
  const n=new T.Vector3(-(r[i+3]-r[i+1])*Math.cos(Math.atan2(ax,az)),800,(r[i+3]-r[i+1])*Math.sin(Math.atan2(ax,az))).normalize()
  quad([[ax,-60,az],[bx,-60,bz],[bx,r[i+3],bz],[ax,r[i+1],az]],[n.x,n.y,n.z],tint.setHex(0x6f879c),[2,2,1,1])
 }
 for(const{x,z,foot,top,w,d,color:c}of town.towers){
  tint.set('#'+c);const X=w/2,Z=d/2,p=(i,j,y)=>[x+i*X,y,z+j*Z]
  for(const[i,j]of[[1,0],[-1,0],[0,1],[0,-1]])if(i*x+j*z<0)quad([p(i-j,j-i,foot),p(i+j,j+i,foot),p(i+j,j+i,top),p(i-j,j-i,top)],[i,0,j],tint,[0,0,0,0]) // only the sides that face the campus
  quad([p(-1,-1,top),p(1,-1,top),p(1,1,top),p(-1,1,top)],[0,1,0],tint,[0,0,0,0])
 }
 const g=new T.BufferGeometry();for(const[k,a,n]of[['position',pos,3],['normal',normal,3],['color',color,3],['kind',kind,1]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));g.setIndex(index)
 add(new T.Mesh(g,skyMaterial({side:T.DoubleSide,transparent:true,depthWrite:false},
`attribute vec3 color;attribute float kind;varying vec3 vC,vN,vP;varying float vK;
void main(){vC=color;vN=normal;vP=position;vK=kind;vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+(position-cameraPosition)*.005,1.);gl_Position=vec4(p.xy,p.w*.999999,p.w);}`,
`varying vec3 vC,vN,vP;varying float vK;
void main(){
 float d=distance(vP,cameraPosition),lost=veil(d);vec3 c=vC;
 if(vK>.5){
  c=mix(c,vec3(.95,.97,1.),max(smoothstep(1750.,2250.,vP.y+260.*hash(floor(vP.xz/400.))),whiteness*.6));
  c*=lightOn(normalize(vN));lost=1.-(1.-lost)*(1.-.75*(vK-1.));
 }else{
  vec2 w=vN.y>.5?vec2(0.):windows(vec2(dot(vP.xz,vec2(vN.z,vN.x)),vP.y),vec2(9.,8.),vC.r);
  c=c*(1.-.45*w.x)*lightOn(vN)+dark*w.y*vec3(1.,.78,.5)*1.3;
  lost=max(lost,(1.-exp(-sqrt(d/14000.)))*smoothstep(110.,-20.,vP.y));
 }
 gl_FragColor=vec4(mix(c,haze,lost),1.);
}`)),-29)
}

// ---------------------------------------------------------------- the ground of the neighbourhood
const landPicture=new T.TextureLoader().load(town.map,()=>{dirty=true});landPicture.colorSpace=T.SRGBColorSpace;landPicture.anisotropy=8
common.landMap.value=landPicture;common.landArea.value.set(town.land.x0,town.land.z0,town.land.size)
{
 const{xs,zs,heights,land}=town,n=xs.length,pos=[],uv=[],index=[]
 zs.forEach((z,j)=>xs.forEach((x,i)=>{pos.push(x,heights[j*n+i]/10,z);uv.push((x-land.x0)/land.size,(z-land.z0)/land.size)}))
 for(let j=0;j+1<zs.length;j++)for(let i=0;i+1<n;i++){
  if(town.model.includes(j*n+i))continue // the campus model is here
  const o=j*n+i;index.push(o,o+n,o+1,o+1,o+n,o+n+1)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index)
 add(new T.Mesh(g,skyMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-8,uniforms:{map:{value:landPicture}}},
`varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
`uniform sampler2D map;varying vec2 vUv;varying vec3 vP;
void main(){
 vec3 a=texture2D(map,vUv).rgb,c=mix(a*.8,vec3(.8,.84,.88),whiteness*.85)*lightOn(vec3(0,1,0));
 // street lamps
 c+=dark*vec3(1.,.72,.42)*.12*smoothstep(.02,.0,abs(a.b-a.r-.02));
 gl_FragColor=vec4(mix(c,haze,veil(distance(vP,cameraPosition))),1.);
}`)))
}

// ---------------------------------------------------------------- houses and trees
{
 const raw=bytesOf(town.things),view=new DataView(raw.buffer),count=raw.length/12,lists=[[],[],[]]
 const WALL=[0xe4dfd4,0xd9d5cc,0xcfc8ba,0xc4bfb6,0xe9e6df,0xb9b2a6,0xd8cdbb,0xaab0b4],ROOF=[0x33373c,0x8a4438,0x4b5359,0x6d4c40,0x3f8068,0x2c3034],TOP=[0xa9a8a3,0x8b8f91,0xb9b5ab,0x5f9a84],LEAF=[0x5f7f45,0x6d8b4c,0x54733f,0x7a9455]
 const c=new T.Color(),all=modest?2500:count // weak devices: the nearest things, and farther away only larger houses
 for(let i=0;i<count;i++){
  const b=i*12,k=raw[b+10],s=raw[b+11];let w=raw[b+6]/2,d=raw[b+7]/2,a=raw[b+9]/256*Math.PI
  if(i>=all&&(k===2||w*d<130))continue
  if(d>w){[w,d]=[d,w];a+=Math.PI/2}
  lists[k].push({at:[view.getInt16(b,true)/10,view.getInt16(b+4,true)/10,view.getInt16(b+2,true)/10,a],size:[w,raw[b+8]/2,d],wall:k===2?LEAF[s&3]:WALL[s&7],roof:k===2?LEAF[s&3]:k===1?ROOF[(s>>3)%6===4&&s&128?0:(s>>3)%6]:TOP[s>>3&3]})
 }
 const box=[],face=(p,n,roof)=>{for(let i=1;i+1<p.length;i++)for(const v of[p[0],p[i],p[i+1]])box.push([...v,...n,roof])}
 const walls=y=>{for(const[i,j]of[[1,0],[-1,0],[0,1],[0,-1]])face([[(i-j)/2,-.2,(j-i)/2],[(i+j)/2,-.2,(j+i)/2],[(i+j)/2,y,(j+i)/2],[(i-j)/2,y,(j-i)/2]],[i,0,j],0)}
 const shape=fn=>{box.length=0;fn();const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(box.flatMap(v=>v.slice(0,3)),3));g.setAttribute('normal',new T.Float32BufferAttribute(box.flatMap(v=>v.slice(3,6)),3));g.setAttribute('roof',new T.Float32BufferAttribute(box.map(v=>v[6]),1));return g}
 const shapes=[
  shape(()=>{walls(1);face([[-.5,1,-.5],[.5,1,-.5],[.5,1,.5],[-.5,1,.5]],[0,1,0],1)}),
  shape(()=>{walls(.68);for(const s of[1,-1]){face([[-.54,.66,s*.57],[.54,.66,s*.57],[.54,1,0],[-.54,1,0]],[0,.82,s*.57],1);face([[s*.5,.68,-.5],[s*.5,.68,.5],[s*.5,1,0]],[s,0,0],0)}}),
  shape(()=>{const g=new T.IcosahedronGeometry(.5,modest?0:1).toNonIndexed().attributes.position;for(let i=0;i<g.count;i++){const v=[g.getX(i),g.getY(i),g.getZ(i)];box.push([v[0],v[1]*.9+.54,v[2],v[0]*2,v[1]*2,v[2]*2,1])}}),
 ]
 const m=skyMaterial({side:T.DoubleSide},
`attribute vec4 at;attribute vec3 size,wall,top;attribute float roof;varying vec3 vC,vN,vP;varying vec2 vW;varying float vI;
void main(){float c=cos(at.w),s=sin(at.w);vec3 q=position*size,n=normalize(normal/size);
 vP=vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c)+at.xyz;vN=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c);vC=roof>.5?top:wall;
 vW=vec2(abs(normal.x)>.5?q.z+size.z*.5:q.x+size.x*.5,roof>.5?-1.:q.y);vI=fract(at.x*.173+at.z*.311);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
`varying vec3 vC,vN,vP;varying vec2 vW;varying float vI;
void main(){
 vec3 n=normalize(vN),c=vC*.85;vec2 w=vW.y<0.?vec2(0.):windows(vW,vec2(2.7,3.05),vI);
 c=mix(c,vec3(.1,.13,.16),w.x*.62);if(vW.y>=0.)c*=.72+.28*smoothstep(0.,5.,vW.y);
 c=mix(c,vec3(.8,.84,.88),whiteness*smoothstep(.35,.75,n.y)*.9)*lightOn(n)+dark*w.y*vec3(1.,.72,.4)*.95;
 gl_FragColor=vec4(mix(c,haze,veil(distance(vP,cameraPosition))),1.);
}`)
 lists.forEach((l,k)=>{
  const g=shapes[k],put=(name,n,f)=>g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(l.flatMap(f)),n))
  put('at',4,o=>o.at);put('size',3,o=>o.size);put('wall',3,o=>c.setHex(o.wall).toArray());put('top',3,o=>c.setHex(o.roof).toArray());g.instanceCount=l.length
  add(new T.Mesh(g,m))
 })
}
