// Exterior of a campus building from its footprint. Only the outside is modelled.
// Styles follow the photographs of the 大岡山 accessibility map (ssc.titech.ac.jp/amap):
//   punched  wall with individual windows and sills (most labs, tiled Ishikawadai blocks)
//   ribbon   continuous window bands with mullions
//   gallery  open corridors: slab edges and balustrades on the long sides (South 1/5, offices)
//   glass    curtain wall with floor and mullion lines
//   screen   perforated metal screen in front of the upper floors (West 6)
//   solid    almost blind masonry (80th Anniversary Hall)
// Optional: atrium (glazed stair tower on the longest side), fins (vertical concrete fins).
import * as T from '../vendor/three.module.min.js';

const GLASS = '3f5563', FRAME = '3b4246', SILL = 'd9d7d0', METAL = 'a9b0b2', ROOF = '9aa0a1', UNIT = 'c4c7c5', DOOR = '2f3a40';

export function facadeBuilding(ring, cfg, origin, groundY) {
  const out = new Map();
  const put = (name, hex, solid = false) => { const k = name + '|' + hex; if (!out.has(k)) out.set(k, [name, hex, [], solid]); return out.get(k)[2]; };
  const [ox, oy, oz] = origin;
  // CCW in (x,z) so that (dz,-dx) points outwards
  let pts = [];
  for (let i = 0; i < ring.length; i += 2) pts.push([ring[i] - ox, ring[i + 1] - oz]);
  pts = pts.filter((p, i) => Math.hypot(p[0] - pts[(i + 1) % pts.length][0], p[1] - pts[(i + 1) % pts.length][1]) > .05);
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) pts.reverse();
  area = Math.abs(area / 2);
  const H = cfg.h, style = cfg.style || 'punched', N = Math.max(1, cfg.floors || Math.round((H - .9) / 3.8));
  const parapet = style === 'glass' ? .6 : .9, top = H - parapet, storey = top / N;
  const bottom = groundY - oy, wall = cfg.wall || 'd6d3ca';
  const quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  const edges = pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    return {a, b, len, ux: dx / len, uz: dz / len, nx: dz / len, nz: -dx / len};
  });
  const P = (e, t, y, d = 0) => [e.a[0] + e.ux * t + e.nx * d, y, e.a[1] + e.uz * t + e.nz * d];
  const panel = (arr, e, t0, t1, y0, y1, d) => quad(arr, P(e, t0, y0, d), P(e, t1, y0, d), P(e, t1, y1, d), P(e, t0, y1, d));
  // a box sticking out of the wall: front, top, bottom and two ends
  const ledge = (arr, e, t0, t1, y0, y1, d0, d1) => {
    panel(arr, e, t0, t1, y0, y1, d1);
    quad(arr, P(e, t0, y1, d0), P(e, t1, y1, d0), P(e, t1, y1, d1), P(e, t0, y1, d1));
    quad(arr, P(e, t0, y0, d0), P(e, t1, y0, d0), P(e, t1, y0, d1), P(e, t0, y0, d1));
    for (const t of [t0, t1]) quad(arr, P(e, t, y0, d0), P(e, t, y0, d1), P(e, t, y1, d1), P(e, t, y1, d0));
  };
  // front and top of a shallow projection (sills, bands): the ends are too small to see
  const lip = (arr, e, t0, t1, y0, y1, d) => { panel(arr, e, t0, t1, y0, y1, d); quad(arr, P(e, t0, y1, 0), P(e, t1, y1, 0), P(e, t1, y1, d), P(e, t0, y1, d)); };
  const longest = edges.reduce((m, e) => e.len > m.len ? e : m, edges[0]);
  const sorted = edges.slice().sort((a, b) => b.len - a.len);

  // Walls and plinth
  const facade = put('Facade', wall, true);
  for (const e of edges) panel(facade, e, 0, e.len, bottom, H, 0);
  const plinth = put('Plinth', cfg.plinth || '8f8c85');
  for (const e of edges) panel(plinth, e, 0, e.len, bottom, Math.min(.55, top), .02);

  // Roof slab, parapet cap and inner face
  const inner = pts.map((p, i) => {
    const e0 = edges[(i - 1 + edges.length) % edges.length], e1 = edges[i];
    let nx = e0.nx + e1.nx, nz = e0.nz + e1.nz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const k = .28 / Math.max(.35, nx * e1.nx + nz * e1.nz);
    return [p[0] - nx * k, p[1] - nz * k];
  });
  const roof = put('Roof', cfg.roof || ROOF);
  const shape = inner.map(p => new T.Vector2(p[0], p[1]));
  for (const f of T.ShapeUtils.triangulateShape(shape, [])) for (const i of f) roof.push(shape[i].x, top, shape[i].y);
  const cap = put('Coping', 'b9bcba');
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    quad(cap, [pts[i][0], H, pts[i][1]], [pts[j][0], H, pts[j][1]], [inner[j][0], H, inner[j][1]], [inner[i][0], H, inner[i][1]]);
    quad(facade, [inner[i][0], top, inner[i][1]], [inner[j][0], top, inner[j][1]], [inner[j][0], H, inner[j][1]], [inner[i][0], H, inner[i][1]]);
  }

  // Openings
  const glass = put('Windows', cfg.glass || GLASS), frame = put('Window frames', FRAME), sill = put('Sills', cfg.sill || SILL);
  const atriumEdge = cfg.atrium ? longest : null, atriumT = atriumEdge ? [atriumEdge.len * .62, atriumEdge.len * .62 + Math.min(7, atriumEdge.len * .2)] : null;
  const galleryEdges = style === 'gallery' ? new Set(sorted.slice(0, Math.min(2, sorted.length))) : new Set();
  for (const e of edges) {
    if (e.len < 2.2) continue;
    const margin = Math.min(1.2, e.len * .12);
    for (let f = 0; f < N; f++) {
      const y0 = f * storey, ground = f === 0;
      if (style === 'solid') { if (f === N - 1 && e === longest) panel(glass, e, e.len * .3, e.len * .7, y0 + storey * .55, y0 + storey * .75, .03); continue; }
      if (style === 'glass' || style === 'screen' && ground) {
        panel(glass, e, .15, e.len - .15, y0 + .1, y0 + storey - .1, .03);
        panel(frame, e, 0, e.len, y0 + storey - .35, y0 + storey, .05);
        for (let t = 1.5; t < e.len - .5; t += 1.5) panel(frame, e, t - .04, t + .04, y0, y0 + storey, .05);
        continue;
      }
      if (style === 'ribbon' || galleryEdges.has(e) || style === 'screen') {
        const h = Math.min(1.7, storey * .5), s = y0 + (ground ? .35 : .9);
        panel(glass, e, margin, e.len - margin, s, s + h, .03);
        for (let t = margin; t <= e.len - margin + .01; t += 1.8) panel(frame, e, t - .03, t + .03, s, s + h, .045);
        lip(sill, e, margin, e.len - margin, s - .08, s, .12);
        continue;
      }
      // punched windows
      const pitch = cfg.pitch || 3.2, n = Math.max(1, Math.floor((e.len - 2 * margin) / pitch)), w = Math.min(cfg.window || 1.9, pitch * .64);
      const h = ground ? Math.min(2.2, storey * .62) : Math.min(1.75, storey * .5), s = y0 + (ground ? .6 : .9);
      for (let k = 0; k < n; k++) {
        const c = margin + (e.len - 2 * margin) * (k + .5) / n;
        if (atriumEdge === e && c > atriumT[0] - 1 && c < atriumT[1] + 1) continue;
        panel(glass, e, c - w / 2, c + w / 2, s, s + h, .03);
        panel(frame, e, c - .025, c + .025, s, s + h, .045);
        lip(sill, e, c - w / 2 - .08, c + w / 2 + .08, s - .1, s, .14);
      }
    }
    // floor lines on banded styles
    if (cfg.bands) for (let f = 1; f < N; f++) lip(put('Floor bands', cfg.bands), e, 0, e.len, f * storey - .12, f * storey + .12, .06);
  }
  // Open corridors: slab edges and balustrades
  for (const e of galleryEdges) {
    const rail = put('Balustrades', cfg.rail || 'c9cdcd');
    for (let f = 1; f <= N; f++) {
      const y = f * storey;
      if (f < N) ledge(sill, e, 0, e.len, y - .25, y, 0, 1.6);
      if (f < N) ledge(rail, e, 0, e.len, y, y + 1.05, 1.5, 1.6);
    }
    for (let t = 0; t <= e.len; t += Math.max(4, e.len / Math.round(e.len / 6))) ledge(sill, e, Math.max(0, t - .2), Math.min(e.len, t + .2), 0, top, 0, 1.6);
  }
  // Vertical fins
  if (cfg.fins) for (const e of sorted.slice(0, 2)) for (let t = .6; t < e.len; t += cfg.fins) ledge(put('Fins', cfg.finColor || wall), e, t - .1, t + .1, storey, top, 0, .7);
  // Metal screen
  if (style === 'screen') for (const e of edges) {
    const scr = put('Metal screen', cfg.screen || 'aeb5b7');
    panel(scr, e, -.4, e.len + .4, storey, H - .2, .75);
    for (let t = 0; t <= e.len; t += 1.2) panel(put('Screen ribs', '8d9496'), e, t - .03, t + .03, storey, H - .2, .78);
  }
  // Glazed stair tower
  if (atriumEdge) {
    const [t0, t1] = atriumT, gl = put('Atrium glass', cfg.atriumGlass || '6f8fa3');
    for (const [a, b, d0, d1] of [[t0, t1, 1.6, 1.6]]) {
      panel(gl, atriumEdge, a, b, 0, H + .8, d1);
      for (const t of [a, b]) quad(gl, P(atriumEdge, t, 0, 0), P(atriumEdge, t, 0, d0), P(atriumEdge, t, H + .8, d0), P(atriumEdge, t, H + .8, 0));
      quad(cap, P(atriumEdge, a, H + .8, 0), P(atriumEdge, b, H + .8, 0), P(atriumEdge, b, H + .8, d0), P(atriumEdge, a, H + .8, d0));
      for (let f = 1; f <= N; f++) panel(frame, atriumEdge, a, b, f * storey - .1, f * storey + .05, d1 + .02);
    }
  }
  // Entrance: canopy and door in the middle of the longest side
  if (style !== 'glass' && longest.len > 6) {
    const c = longest.len * (cfg.atrium ? .3 : .5), w = Math.min(4.5, longest.len * .3);
    panel(put('Doors', DOOR), longest, c - w / 2 + .3, c + w / 2 - .3, .05, 2.4, .04);
    ledge(put('Canopy', 'cfd2d1'), longest, c - w / 2, c + w / 2, 2.75, 2.95, 0, 2.2);
  }
  // Roof plant
  const plant = put('Roof plant', UNIT, true);
  const inside = (x, z) => { let c = false; for (let i = 0, j = inner.length - 1; i < inner.length; j = i++) { const [xi, zi] = inner[i], [xj, zj] = inner[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  let cx = 0, cz = 0; for (const p of inner) { cx += p[0]; cz += p[1]; } cx /= inner.length; cz /= inner.length;
  const units = Math.min(5, Math.max(1, Math.round(area / 260)));
  const ue = longest;
  for (let k = 0; k < units; k++) {
    const t = (k - (units - 1) / 2) * 5.5, x = cx + ue.ux * t, z = cz + ue.uz * t, sx = 1.6 + (k % 2), sz = 1.2 + ((k + 1) % 2) * .8;
    if (!inside(x + ue.ux * sx, z + ue.uz * sx) || !inside(x - ue.ux * sx, z - ue.uz * sx) || !inside(x + ue.nx * sz, z + ue.nz * sz) || !inside(x - ue.nx * sz, z - ue.nz * sz)) continue;
    const e = {a: [x - ue.ux * sx - ue.nx * sz, z - ue.uz * sx - ue.nz * sz], ux: ue.ux, uz: ue.uz, nx: ue.nx, nz: ue.nz};
    const hgt = 1.4 + (k % 3) * .5;
    ledge(plant, e, 0, 2 * sx, top, top + hgt, 0, 2 * sz);
  }
  return [...out.values()].map(([name, hex, v, solid]) => [name, hex, v, solid]);
}
