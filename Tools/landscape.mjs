// Metric X east, Z south. The cadastral stair runs from the plaza to the Green Hill.
export function campusTrees(source,rails) {
  const keep = source.filter(([x,z]) => {
    if (x>12 && x<130 && z>-81 && z<55) return false;
    if (x>77 && x<124 && z>=-155 && z<=-81) return false;
    for (const p of rails) for (let i=2;i<p.length;i+=2) {
      const dx=p[i]-p[i-2], dz=p[i+1]-p[i-1];
      const u=x-p[i-2], v=z-p[i-1];
      const t=Math.min(1,Math.max(0,(dx*u+dz*v)/(dx*dx+dz*dz||1)));
      if (Math.hypot(u-t*dx,v-t*dz)<5) return false;
    }
    return true;
  });
  // Match the Honkan promenade's centerline. Both trees of each pair share one station.
  const a = 7.8*Math.PI/180;
  for (let k=-6;k<=6;k++) {
    const d=9*k;
    for (const side of [-1,1]) {
      const u=side*5.7;
      keep.push([92.95+u*Math.cos(a)-d*Math.sin(a), -9+u*Math.sin(a)+d*Math.cos(a),1,1.04+.055*Math.cos(k)]);
    }
  }
  return keep;
}

export function greenHill() {
  const out=[], angle=8.07*Math.PI/180, c=Math.cos(angle),s=Math.sin(angle);
  const clamp=v=>Math.max(0,Math.min(1,v));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
  // Local u runs across the steps, d goes uphill. The existing model includes
  // a sloping lawn, 26 treads and a landing at model height 3.8.
  function point(u,d) {
    const edge=smooth((u+21)/6)*smooth((21-u)/7)*smooth((42-d)/10.5);
    const start=4.35+9.4*smooth((6-u)/6);
    const rise=clamp((d-start)/(25.5-start));
    const height=(3.8*rise-.065)*edge-.18*(1-edge);
    return [97.09+.92*(u*c+d*s),.92*height,-111.12+.92*(u*s-d*c)];
  }
  for(let i=-42;i<42;i++) for(let k=8;k<84;k++){
    const u=i/2,d=k/2;
    const a=point(u,d),b=point(u+.5,d),e=point(u,d+.5),f=point(u+.5,d+.5);
    out.push(...a,...b,...f,...a,...f,...e);
  }
  return out;
}

