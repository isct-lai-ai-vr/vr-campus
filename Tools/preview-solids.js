// Collision for the avatar (preview-avatar.js): all triangles that people or the camera cannot pass, sorted
// into columns of CELL metres. Nothing here needs the page, so Tools/verify.mjs tests the same code.
// Tools/preview.mjs inserts this file into Preview/index.html.
const CELL=2
// parts: [{pos, idx, body}], where the first `body` indices are the collider of the original scene. Many walls
// that one sees have none, so everything large counts as well.
function solidGrid(parts,{x0,z0,nx,nz}){
 const wide=Math.ceil(nx/CELL),deep=Math.ceil(nz/CELL);let n=0
 // small things (chairs, handles, leaves of a book) are only in the way if the original scene says so
 const counts=({pos:v,idx},t,body)=>{
  if(t<body)return true
  const a=idx[t]*3,b=idx[t+1]*3,c=idx[t+2]*3;let long=0
  for(let k=0;k<3;k++)long=Math.max(long,Math.max(v[a+k],v[b+k],v[c+k])-Math.min(v[a+k],v[b+k],v[c+k]))
  return long>.8
 }
 for(const p of parts)for(let t=0;t<p.idx.length;t+=3)if(counts(p,t,p.body))n++
 const tri=new Float32Array(9*n),start=new Uint32Array(wide*deep+1),up=new Float32Array(n);n=0
 for(const p of parts)for(let t=0;t<p.idx.length;t+=3)if(counts(p,t,p.body)){
  for(let j=0;j<3;j++)for(let k=0;k<3;k++)tri[9*n+3*j+k]=p.pos[p.idx[t+j]*3+k]
  const o=9*n,ax=tri[o+3]-tri[o],ay=tri[o+4]-tri[o+1],az=tri[o+5]-tri[o+2],bx=tri[o+6]-tri[o],by=tri[o+7]-tri[o+1],bz=tri[o+8]-tri[o+2],l=Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)
  up[n]=l>1e-9?Math.abs(az*bx-ax*bz)/l:-1;n++
 }
 const col=x=>Math.max(0,Math.min(wide-1,Math.floor((x-x0)/CELL))),row=z=>Math.max(0,Math.min(deep-1,Math.floor((z-z0)/CELL)))
 const each=fn=>{for(let i=0;i<n;i++){
  if(up[i]<0)continue
  const o=9*i,a=col(Math.min(tri[o],tri[o+3],tri[o+6])),b=col(Math.max(tri[o],tri[o+3],tri[o+6])),c=row(Math.min(tri[o+2],tri[o+5],tri[o+8])),d=row(Math.max(tri[o+2],tri[o+5],tri[o+8]))
  for(let z=c;z<=d;z++)for(let x=a;x<=b;x++)fn(z*wide+x,i)
 }}
 each(k=>start[k+1]++);for(let k=0;k<wide*deep;k++)start[k+1]+=start[k]
 const list=new Uint32Array(start[wide*deep]),fill=start.slice();each((k,i)=>{list[fill[k]++]=i})
 const seen=new Uint32Array(n);let round=0
 // the triangles that reach into a box
 function within(ax,ay,az,bx,by,bz,out=[]){
  round++;out.length=0
  for(let z=row(az),z1=row(bz);z<=z1;z++)for(let x=col(ax),x1=col(bx);x<=x1;x++)for(let k=start[z*wide+x],e=start[z*wide+x+1];k<e;k++){
   const i=list[k];if(seen[i]===round)continue;seen[i]=round
   const o=9*i
   if(tri[o]<ax&&tri[o+3]<ax&&tri[o+6]<ax||tri[o]>bx&&tri[o+3]>bx&&tri[o+6]>bx||tri[o+1]<ay&&tri[o+4]<ay&&tri[o+7]<ay||tri[o+1]>by&&tri[o+4]>by&&tri[o+7]>by||tri[o+2]<az&&tri[o+5]<az&&tri[o+8]<az||tri[o+2]>bz&&tri[o+5]>bz&&tri[o+8]>bz)continue
   out.push(i)
  }
  return out
 }
 // the point of triangle i that is nearest to p
 const q=[0,0,0]
 function nearest(i,x,y,z){
  const o=9*i,ax=tri[o],ay=tri[o+1],az=tri[o+2],ux=tri[o+3]-ax,uy=tri[o+4]-ay,uz=tri[o+5]-az,wx=tri[o+6]-ax,wy=tri[o+7]-ay,wz=tri[o+8]-az
  const px=x-ax,py=y-ay,pz=z-az,uu=ux*ux+uy*uy+uz*uz,uw=ux*wx+uy*wy+uz*wz,ww=wx*wx+wy*wy+wz*wz,pu=px*ux+py*uy+pz*uz,pw=px*wx+py*wy+pz*wz,d=uu*ww-uw*uw
  let s=(ww*pu-uw*pw)/d,t=(uu*pw-uw*pu)/d
  if(!(s>=0&&t>=0&&s+t<=1)){ // outside: the nearest of the three edges
   let best=Infinity;const edge=(ex,ey,ez,fx,fy,fz,s0,t0,ds,dt)=>{const l=fx*fx+fy*fy+fz*fz,k=l?Math.max(0,Math.min(1,((px-ex)*fx+(py-ey)*fy+(pz-ez)*fz)/l)):0,g=(px-ex-fx*k)**2+(py-ey-fy*k)**2+(pz-ez-fz*k)**2;if(g<best){best=g;s=s0+ds*k;t=t0+dt*k}}
   edge(0,0,0,ux,uy,uz,0,0,1,0);edge(0,0,0,wx,wy,wz,0,0,0,1);edge(ux,uy,uz,wx-ux,wy-uy,wz-uz,1,0,-1,1)
  }
  q[0]=ax+ux*s+wx*t;q[1]=ay+uy*s+wy*t;q[2]=az+uz*s+wz*t
 }
 // Moves p {x, y, z} (the feet) out of the walls. `spheres` are heights over the feet. With `flat` it only
 // moves sideways and leaves slopes and steps to the ground() below.
 function push(p,radius,spheres,tris,flat){
  for(let turn=0;turn<4;turn++){
   let hit=false
   for(const h of spheres)for(const i of tris){
    if(flat&&up[i]>.7)continue
    nearest(i,p.x,p.y+h,p.z);let dx=p.x-q[0],dy=p.y+h-q[1],dz=p.z-q[2];const d=Math.hypot(dx,dy,dz);if(d>=radius-1e-4)continue
    if(flat){const s=Math.hypot(dx,dz),room=Math.sqrt(Math.max(0,radius*radius-dy*dy));if(s<1e-5||room<=s)continue;p.x+=dx/s*(room-s);p.z+=dz/s*(room-s)}
    else{if(d<1e-5)continue;const k=(radius-d)/d;p.x+=dx*k;p.y+=dy*k;p.z+=dz*k}
    hit=true
   }
   if(!hit)return
  }
 }
 // the highest surface at x, z that is not above `top`, or null
 function ground(x,z,top,low=-1e9){
  const c=row(z)*wide+col(x);let best=null
  for(let k=start[c],e=start[c+1];k<e;k++){
   const i=list[k];if(up[i]<.55)continue
   const o=9*i,ux=tri[o+3]-tri[o],uz=tri[o+5]-tri[o+2],wx=tri[o+6]-tri[o],wz=tri[o+8]-tri[o+2],px=x-tri[o],pz=z-tri[o+2],d=ux*wz-uz*wx,s=(px*wz-pz*wx)/d,t=(ux*pz-uz*px)/d
   if(s<-1e-4||t<-1e-4||s+t>1.0001)continue
   const y=tri[o+1]+s*(tri[o+4]-tri[o+1])+t*(tri[o+7]-tri[o+1]);if(y<=top&&y>=low&&(best===null||y>best))best=y
  }
  return best
 }
 // how far one can see from a towards the unit vector d, at most `far`
 function cast(tris,ax,ay,az,dx,dy,dz,far){
  for(const i of tris){
   const o=9*i,ux=tri[o+3]-tri[o],uy=tri[o+4]-tri[o+1],uz=tri[o+5]-tri[o+2],wx=tri[o+6]-tri[o],wy=tri[o+7]-tri[o+1],wz=tri[o+8]-tri[o+2]
   const hx=dy*wz-dz*wy,hy=dz*wx-dx*wz,hz=dx*wy-dy*wx,det=ux*hx+uy*hy+uz*hz;if(Math.abs(det)<1e-10)continue
   const sx=ax-tri[o],sy=ay-tri[o+1],sz=az-tri[o+2],s=(sx*hx+sy*hy+sz*hz)/det;if(s<0||s>1)continue
   const kx=sy*uz-sz*uy,ky=sz*ux-sx*uz,kz=sx*uy-sy*ux,t=(dx*kx+dy*ky+dz*kz)/det;if(t<0||s+t>1)continue
   const l=(wx*kx+wy*ky+wz*kz)/det;if(l>1e-4&&l<far)far=l
  }
  return far
 }
 return{within,push,ground,cast,size:n,entries:list.length}
}
// One step of a walk: feet at p, moved by dx, dz (metres), no more than STRIDE at a time. Returns the ground
// under the feet, or null where nothing is near.
const RADIUS=.3,STRIDE=.2,CLIMB=.5
function walkBy(grid,p,dx,dz){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/STRIDE)),reach=Math.hypot(dx,dz)+1
 const tris=grid.within(p.x-reach,p.y-1.5,p.z-reach,p.x+reach,p.y+3.5,p.z+reach);let floor=null
 for(let i=0;i<n;i++){
  p.x+=dx/n;p.z+=dz/n;grid.push(p,RADIUS,[CLIMB+RADIUS,1.45],tris,true)
  floor=underFoot(grid,p);if(floor!==null&&p.y-floor<.6)p.y=floor
 }
 return floor
}
function underFoot(grid,{x,y,z},climb=CLIMB){
 let best=grid.ground(x,z,y+climb)
 if(best===null||best<y-.05)for(const[a,b]of[[.14,0],[-.14,0],[0,.14],[0,-.14]]){const g=grid.ground(x+a,z+b,y+climb);if(g!==null&&(best===null||g>best))best=g}
 return best
}
// The collider of a part: the marked triangles, or all of a building that has none (as in CampusLoader.cs).
function solidParts(parts){
 const some=new Set(parts.filter(p=>p.solid>0||p.group.startsWith('Landscape')).map(p=>p.group))
 return p=>!some.has(p.group)&&!p.far?p.indices:p.solid||0
}
// A jump. In the air the feet do not step up onto things (only REACH helps at an edge), the head stops at a
// ceiling, and `panes` count: a second grid with the glass, railings and fences that a walker passes, because
// doors are among them. Without that one could jump through a window into a building that is only a shell.
const REACH=.2,TALL=1.72,JUMP=4.8,PULL=14 // m, m, m/s, m/s²: it rises 0.8 m, less than any railing
// free height over the feet, at most `far`
function headroom(grid,p,far=TALL,tris=grid.within(p.x-.3,p.y+.5,p.z-.3,p.x+.3,p.y+far+.1,p.z+.3)){
 let free=far;for(const[a,b]of[[0,0],[.16,0],[-.16,0],[0,.16],[0,-.16]])free=Math.min(free,.8+grid.cast(tris,p.x+a,p.y+.8,p.z+b,0,1,0,far-.8))
 return free
}
// One step through the air by dx, dy, dz. Returns 'floor' when the feet land, 'ceiling' when the head hits something, or ''.
function leapBy(grid,panes,p,dx,dy,dz){
 const l=Math.hypot(dx,dy,dz),n=Math.max(1,Math.ceil(l/STRIDE)),m=l+.8,box=[p.x-m,p.y-m,p.z-m,p.x+m,p.y+m+2,p.z+m],tris=grid.within(...box),glass=panes?panes.within(...box):[]
 let hit='',room=headroom(grid,p,TALL,tris)
 for(let i=0;i<n;i++){
  const x=p.x,z=p.z,low=cut(grid,p);p.x+=dx/n;p.z+=dz/n
  for(let k=0;k<2;k++){grid.push(p,RADIUS,[REACH+RADIUS,1,1.45],tris,true);if(glass.length)panes.push(p,RADIUS*.8,[.25,.6,1,1.45],glass,true)}
  let now=headroom(grid,p,TALL,tris)
  if(now<Math.min(TALL,room)-.01||!low&&cut(grid,p)||crosses(grid,tris,x,p.y,z,p)||glass.length&&crosses(panes,glass,x,p.y,z,p)){p.x=x;p.z=z;now=room} // below stairs or a low ceiling it goes no further, and a push out of one wall must not lead through the next
  room=now
  if(dy>0){const up=Math.min(dy/n,Math.max(0,headroom(grid,p,TALL+dy/n,tris)-TALL));p.y+=up;if(up<dy/n-1e-6){hit='ceiling';dy=0}}
  else{
   const floor=underFoot(grid,p,REACH),deep=REACH-dy/n,bank=grid.cast(tris,p.x,p.y+REACH,p.z,0,-1,0,deep);p.y+=dy/n
   if(floor!==null&&p.y<=floor){p.y=floor;return'floor'}
   if(bank<deep){p.y+=deep-bank;return'floor'} // wedged between a steep bank and a wall
  }
 }
 return hit
}
// a floor between the feet and the chest: many steps and terraces have no side that would stop the feet
const cut=(grid,p)=>grid.ground(p.x,p.z,p.y+.85,p.y+REACH)!==null
const crosses=(panes,glass,x,y,z,p)=>{const dx=p.x-x,dz=p.z-z,l=Math.hypot(dx,dz);return l>1e-6&&[.25,1,1.45].some(h=>panes.cast(glass,x,y+h,z,dx/l,0,dz/l,l)<l)}
// A walker passes glass only where the floor goes on behind it (a door). From a window sill or at a railing it is a wall.
function barred(grid,panes,x,y,z,p){
 const dx=p.x-x,dz=p.z-z,l=Math.hypot(dx,dz);if(l<1e-6)return false
 const glass=panes.within(Math.min(x,p.x)-.1,y,Math.min(z,p.z)-.1,Math.max(x,p.x)+.1,y+1.6,Math.max(z,p.z)+.1);if(!glass.length||!crosses(panes,glass,x,y,z,p))return false
 const beyond=underFoot(grid,{x:p.x+dx/l*.45,y:p.y,z:p.z+dz/l*.45});return beyond===null||p.y-beyond>CLIMB
}
// Is there a way from a landing back to where the feet left the ground? Some yards and light wells have none:
// one jumps in over a wall and cannot get out. It looks at half a metre at a time, nearest to the goal first,
// and yields after every place, so that the page can spread the work over many frames. More than `most` places
// are not a trap any more. Returns false for a trap.
function* wayBack(grid,panes,from,to,most=5000){
 const seen=new Set(),next=[],key=p=>Math.round(p.x*2)+'|'+Math.round(p.z*2)+'|'+Math.round(p.y/.6)
 if(grid.ground(to.x,to.z,to.y+1.2)>to.y+.3)return true // the start itself lay below the pavement (a gap at the edge of the model)
 const add=p=>{const k=key(p);if(seen.has(k))return;seen.add(k);const d=Math.min(400,Math.hypot(p.x-to.x,p.z-to.z)*2|0);(next[d]??=[]).push(p)}
 add({...from})
 for(let a;a=next.find(l=>l?.length)?.pop();){
  if(Math.hypot(a.x-to.x,a.z-to.z)<.8&&Math.abs(a.y-to.y)<.6||seen.size>most)return true
  for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){
   const p={...a};walkBy(grid,p,dx*.5,dz*.5);const floor=underFoot(grid,p)
   if(floor!==null&&Math.hypot(p.x-a.x,p.z-a.z)>.2&&!barred(grid,panes,a.x,a.y,a.z,p)){const deep=p.y-floor>.6;p.y=floor;add(p);if(!deep)continue}
   for(const v of[2.6,7]){const q={...a};let vy=JUMP;for(let t=0;t<120;t++){const from=vy;vy=Math.max(-22,vy-PULL/30);const end=leapBy(grid,panes,q,dx*v/30,(from+vy)/60,dz*v/30);if(end==='ceiling')vy=0;if(end==='floor'){add(q);break}}}
  }
  yield
 }
 return false
}
