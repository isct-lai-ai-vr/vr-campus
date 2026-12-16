// Day and night (昼 / 夜) for every weather. sky() takes over the sky, fog and light values that
// climate() used to set, so the weather buttons and the 昼 / 夜 buttons both end up here.
// At night the moon replaces the sun, windows and lamps glow, and on clear nights stars come out.
let night=location.hash.split('/').includes('night')||new URLSearchParams(location.search).get('time')==='night'
const dusk={ // [day, night][sun, rain, snow]
 bg:[[0xc4dfec,0x708898,0xdbe4eb],[0x0c1729,0x121a23,0x2a3441]],
 near:[[270,30,24],[160,24,20]],far:[[900,320,245],[820,270,215]],
 sun:[[Math.PI,.35,.7],[.42,.08,.16]],hemi:[[1.8,1.32,2.02],[.5,.34,.55]],
 gain:[[[1,1,1],[.62,.68,.76],[.86,.9,.96]],[[.1,.13,.22],[.07,.09,.14],[.13,.16,.23]]], // baked light outdoors
 room:[[1,1,1],[1.05,.93,.75]],lamps:[[0,0,0],[.34,.28,.2]],glow:[[0,.1,0],[.75,.75,.75]] // rooms: baked light and, at night, all lamps on; lit windows
}
const sunAt=sun.position.clone(),moonDir=new T.Vector3(.62,.42,-.66).normalize(),moonAt=moonDir.clone().multiplyScalar(330)
// lamps keep their own colour in the day and turn warm and brighter at night; windows are lit in the shader
const lamp=/LampGlow|LightLens|LEDLight|MuLED$|StaLight|ダウンライト/
const lit=[...mats.entries()].filter(([i])=>lamp.test(layout.materials[i].name)).map(([,m])=>[m,m.emissive.clone(),m.emissiveIntensity])
const heavens=new T.Group(),starAt=[]
for(let i=0;i<900;i++){const y=.06+Math.random()*.94,a=Math.random()*Math.PI*2,s=Math.sqrt(1-y*y);starAt.push(Math.cos(a)*s*900,y*900,Math.sin(a)*s*900)}
const starGeo=new T.BufferGeometry();starGeo.setAttribute('position',new T.Float32BufferAttribute(starAt,3))
const stars=new T.Points(starGeo,new T.PointsMaterial({color:0xdfe8ff,size:1.7,sizeAttenuation:false,fog:false,transparent:true,opacity:.85,depthWrite:false}))
const moon=new T.Mesh(new T.CircleGeometry(20,48),new T.MeshBasicMaterial({color:0xf3f0e2,fog:false}))
const halo=new T.Mesh(new T.CircleGeometry(64,48),new T.MeshBasicMaterial({color:0x8fa6d6,fog:false,transparent:true,opacity:.14,depthWrite:false}))
moon.position.copy(moonDir).multiplyScalar(850);halo.position.copy(moonDir).multiplyScalar(860);moon.lookAt(0,0,0);halo.lookAt(0,0,0)
heavens.add(stars,halo,moon);heavens.visible=false;scene.add(heavens)
// the sky stays around the eye: move it to the camera right before it is drawn
for(const o of [stars,halo,moon]){o.frustumCulled=false;o.onBeforeRender=(_,__,c)=>{heavens.position.copy(c.position);heavens.updateMatrixWorld(true)}}
const times=document.createElement('span');times.id='daytime';times.append('　時間帯　');bar.append(times)
;['昼','夜'].forEach((s,i)=>{const b=document.createElement('button');b.textContent=s;b.onclick=()=>{night=i===1;sky()};times.append(b)})
document.head.append(Object.assign(document.createElement('style'),{textContent:'@media(max-width:760px){#daytime{display:block;margin-top:5px;text-align:right}}'}))
function sky(){
 const t=+night,k=weather
 scene.background.setHex(dusk.bg[t][k]);scene.fog.color.copy(scene.background)
 haze[0]=dusk.near[t][k];haze[1]=dusk.far[t][k];clouds=k
 sun.intensity=dusk.sun[t][k];skyLight.intensity=dusk.hemi[t][k]
 sun.color.setHex(night?0xa9bfff:0xfff2dd);sun.position.copy(night?moonAt:sunAt)
 skyLight.color.setHex(night?0x7088c4:0xfffaff);skyLight.groundColor.setHex(night?0x34323d:0xe1dcce)
 for(const [m,c,s] of lit){if(night)m.emissive.setHex(0xffe2b0);else m.emissive.copy(c);m.emissiveIntensity=night?1.6:s}
 common.lightGain.value.setRGB(...dusk.gain[t][k]);common.indoorGain.value.setRGB(...dusk.room[t]);common.roomLight.value.setRGB(...dusk.lamps[t]);common.windowGlow.value=dusk.glow[t][k]
 for(const m of mats)m.envMapIntensity=[[1,.55,.8],[.1,.07,.13]][t][k]
 heavens.visible=night&&k===0;rain.material.opacity=night?.3:.5
 Array.from(times.children).forEach((b,i)=>{b.classList.toggle('active',i===t);b.setAttribute('aria-pressed',i===t?'true':'false')})
 r.shadowMap.needsUpdate=true;dirty=true
}
