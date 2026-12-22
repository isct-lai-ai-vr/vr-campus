// Day and night (昼 / 夜) for every weather. sky() takes over the sky, fog and light values that
// climate() used to set, so the weather buttons and the 昼 / 夜 buttons both end up here.
// At night the moon replaces the sun, windows and lamps glow, and on clear nights stars come out.
let night=location.hash.split('/').includes('night')||new URLSearchParams(location.search).get('time')==='night'
const dusk={ // [day, night][sun, rain, snow]
 // the haze at the horizon is also the colour of the fog; preview-horizon.js draws the sky and what lies around the campus
 bg:[[0xc6dcea,0x76899a,0xd5dfe7],[0x1d2a45,0x18212b,0x303b49]],zenith:[[0x3f7dc0,0x5d6d79,0xb3c1cd],[0x050a1a,0x0d131b,0x1e2733]],
 lit:[[0xffffff,0x96a4ae,0xe9eef2],[0x3c4a69,0x2a343f,0x465262]],shade:[[0xa9bccd,0x5c6b76,0xb7c3cd],[0x17213a,0x121920,0x272f3b]],cover:[[.56,1,1],[.36,1,1]],
 town:[[[1.05,.98,.88],[.02,.02,.02],[.06,.06,.06]],[[.035,.045,.08],[.008,.01,.014],[.03,.035,.045]]],air:[[[.42,.47,.54],[.3,.34,.38],[.62,.66,.7]],[[.022,.028,.05],[.02,.025,.034],[.07,.08,.1]]],
 near:[[400,30,24],[300,24,20]],far:[[9000,320,245],[7000,270,215]],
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
;['昼','夜'].forEach((s,i)=>{times.append(iconButton(s,()=>{night=i===1;sky()}))})
document.head.append(Object.assign(document.createElement('style'),{textContent:'@media(max-width:760px){#daytime{display:block;margin-top:5px;text-align:right}}'}))
function sky(){
 const t=+night,k=weather
 scene.background.setHex(dusk.bg[t][k]);scene.fog.color.copy(scene.background)
 H.haze.value.copy(scene.background);H.zenith.value.setHex(dusk.zenith[t][k]);H.cloudLit.value.setHex(dusk.lit[t][k]);H.cloudDark.value.setHex(dusk.shade[t][k]);H.cover.value=dusk.cover[t][k]
 H.sunLight.value.setRGB(...dusk.town[t][k]);H.airLight.value.setRGB(...dusk.air[t][k]);H.sunDir.value.copy(night?moonAt:sunAt).normalize();H.dark.value=t;H.whiteness.value=+(k===2)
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
