import {entrance,fieldEdge} from './alignment.js'
// Only use connected campus road segments. Never bridge a gap with a straight line.
export function paths(roads) {
  const nodes=new Map()
  function point(x,z){
    const key=x+','+z
    if(!nodes.has(key))nodes.set(key,{x,z,links:[],dist:Infinity})
    return nodes.get(key)
  }
  for(const {c,k,p} of roads){
    if(!c)continue
    let prev
    for(let i=0;i<p.length;i+=2){
      const next=point(p[i],p[i+1])
      if(prev){
        let length=Math.hypot(next.x-prev.x,next.z-prev.z)
        prev.links.push([next,length,k]);next.links.push([prev,length,k])
      }
      prev=next
    }
  }
  const gate=nodes.get(entrance.join(','))
  gate.dist=0
  let pending=[gate]
  while(pending.length){
    pending.sort((a,b)=>b.dist-a.dist)
    const n=pending.pop()
    for(const [to,length,k] of n.links)if(to.dist>n.dist+length){
      to.dist=n.dist+length;to.from=n;to.via=k;to.stairs=k==='steps'||n.stairs;pending.push(to)
    }
  }
  // Targets are points on the mapped paths near each landmark, not door coordinates.
  const anchors={field:fieldEdge,bridge:[68.45,-146.12],hill:[109.52,-133.26],honkan:[86.23,51.19],library:[108.32,-110.67],'taki-plaza':[165.54,-117.76],
    hall70:[53.85,-86.35],west9:[-15.2,-62.78],collab:[-31.77,-41.79],tsubame:[-29.49,-67.45]}
  return b=>{
    const [x,z]=b.approach||anchors[b.id]||[b.x,b.z]
    let best=anchors[b.id]?2:Math.min(48,14+(b.radius||0)),end
    for(const n of nodes.values()){
      const gap=Math.hypot(x-n.x,z-n.z)
      if(isFinite(n.dist)&&gap<best){best=gap;end=n}
    }
    if(!end||!end.dist)return null
    let points=[]
    for(let n=end;n;n=n.from)points.push(n)
    return {points:points.reverse(),meters:Math.round(end.dist),stairs:end.stairs}
  }
}

