import * as THREE from './vendor/three.module.min.js'
import {mergeGeometries} from './vendor/BufferGeometryUtils.js'

// West 1: local X uphill toward the lawn, Z along the retaining wall.
// Axes from the plaza path and the two OSM switchbacks (85970071,1399148363).
const angle=Math.atan2(.27,1.55), c=Math.cos(angle),s=Math.sin(angle)
const lower=1.85, upper=6.25, landing=3.05, middle=4.65
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
export function westGrade(x,z,original){
  if(x< -46||x>40||z< -31||z>45)return original
  const u=(x-15.28)*c+(z-7.52)*s,v=-(x-15.28)*s+(z-7.52)*c
  const weight=ease((u+48)/27)*ease((21-u)/13)*ease((34-Math.abs(v))/18)
  const edge=1.1-1.9*ease((Math.abs(v)-12)/13)
  const grade=lower-.25+(upper-lower)*ease((u-edge)/.7)
  return original+(grade-original)*weight
}

// Retain the coarse grid elsewhere, add sub-metre samples only around the cut.
export function gradeGrid(width,depth,n){
  const axis=(length,offset,lo,hi)=>{
    const values=[]
    for(let i=0;i<=n;i++){
      const a=offset+length*(i/n-.5)
      if(a<lo||a>hi)values.push(a)
    }
    for(let a=lo;a<=hi;a+=.5)values.push(a)
    return values.sort((a,b)=>a-b)
  }
  const xs=axis(width,-60,6,25),zs=axis(depth,10,-12,27)
  const geo=new THREE.PlaneGeometry(width,depth,xs.length-1,zs.length-1)
  zs.forEach((z,j)=>xs.forEach((x,i)=>{
    const k=j*xs.length+i
    geo.attributes.position.setXYZ(k,x,0,z)
    geo.attributes.uv.setXY(k,(x+60)/width+.5,.5-(z-10)/depth)
  }))
  return geo
}

export function buildWestSteps(){
  const root=new THREE.Group()
  root.name='West 1 / paired stairs'
  root.position.set(15.28,0,7.52)
  root.rotation.y=-angle
  const parts={stone:[],edge:[],wall:[],rail:[],cap:[]}
  const palette={stone:0xc6c0b3,edge:0x837e73,wall:0x96958e,rail:0x49565b,cap:0xe3ddcf}
  function box(type,x,y,z,w,h,d){
    parts[type].push(new THREE.BoxGeometry(w,h,d).translate(x,y,z))
  }
  function bar(a,b,r=.042){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b)
    const v=end.clone().sub(start)
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize())
    parts.rail.push(new THREE.CylinderGeometry(r,r,v.length(),8).applyQuaternion(q)
      .translate(...start.lerp(end,.5).toArray()))
  }
  function guard(x,z,y,X,Z,Y){
    for(const h of [.48,.94])bar([x,y+h,z],[X,Y+h,Z],h>.5?.048:.028)
    const count=Math.ceil(Math.hypot(X-x,Z-z)/1.45)
    for(let i=0;i<=count;i++){
      const t=i/count,u=x+t*(X-x),v=z+t*(Z-z),h=y+t*(Y-y)
      bar([u,h-.1,v],[u,h+.94,v],.034)
    }
  }
  function slab(x,z,y,w,d){
    box('stone',x,(y+1.25)/2,z,w,y-1.25,d)
  }
  // Upper approach and the lower central landing.
  slab(.76,0,upper,3.02,1.8)
  slab(-4.87,0,lower+.012,1.42,2.85)
  slab(-1.55,0,landing,1.58,1.8)
  for(let i=0;i<8;i++){
    const x=-4.16+(i+.5)*.29,y=lower+(i+1)*.15
    slab(x,0,y,.29,1.8)
    box('edge',x-.115,y+.008,0,.06,.016,1.8)
  }
  for(const sign of [-1,1]){
    slab(-.775,sign*4.8,middle,3.12,1.4)
    for(let j=0;j<10;j++){
      const z=sign*(.9+(j+.5)*.32)
      for(const [x,y,dir] of [[0,upper-(j+1)*.16,1],[-1.55,landing+(j+1)*.16,-1]]){
        slab(x,z,y,1.55,.32)
        box('edge',x,y+.01,z+sign*dir*.13,1.54,.02,.06)
      }
    }
    guard(.74,sign*.9,upper,.74,sign*4.1,middle)
    guard(-.77,sign*.9,upper,-.77,sign*4.1,middle)
    guard(-2.3,sign*.9,landing,-2.3,sign*4.1,middle)
    guard(-2.3,sign*4.1,middle,-2.3,sign*5.45,middle)
    guard(-2.3,sign*5.45,middle,.74,sign*5.45,middle)
    // Continue the upper pavement past the two landings.
    box('wall',1.29,3.78,sign*8.55,1.02,4.58,15.3)
    box('cap',1.29,6.08,sign*8.55,1.02,.16,15.3)
    guard(1,sign*.9,6.16,1,sign*16.2,6.16)
  }
  guard(-.74,-.88,upper,-.74,.88,upper)
  for(const [type,geos] of Object.entries(parts)){
    const geometry=mergeGeometries(geos,false)
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:palette[type],roughness:.79}))
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
    geos.forEach(g=>g.dispose())
  }
  return root
}
