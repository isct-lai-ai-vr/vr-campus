// Ground surface shared by the build and the preview.
// S(x,z) is the piecewise-linear surface of the terrain mesh itself (GRID metres, each
// cell split along its (i,j)-(i+1,j+1) diagonal), so anything draped with S lies exactly on it.
import fs from 'node:fs';

export const GRID = 5, X0 = -620, Z0 = -620, NX = 248, NZ = 256; // covers x -620..620, z -620..660
// Scene y = 0 is the cherry promenade between the main gate and the Honkan entrance,
// 34 m above Tokyo Bay mean sea level. Honkan's west side and courtyards lie near -4,
// West 8 / the sports ground / the North district near -13.
export const DATUM = 34.0;

export function loadTerrain(dir = 'Tools/legacy/data/') {
  const meta = JSON.parse(fs.readFileSync(dir + 'terrain.json', 'utf8'));
  const b = fs.readFileSync(dir + 'terrain.bin');
  const dem = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  const raw = (x, z) => {
    let fx = (x - meta.x0) / meta.step, fz = (z - meta.z0) / meta.step;
    fx = Math.max(0, Math.min(meta.nx - 1.001, fx)); fz = Math.max(0, Math.min(meta.nz - 1.001, fz));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = (a, c) => dem[c * meta.nx + a];
    return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
  };
  // Light 3x3 smoothing at the mesh nodes removes single-cell survey noise.
  const node = new Float32Array((NX + 1) * (NZ + 1));
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = X0 + i * GRID, z = Z0 + j * GRID;
    let s = 0, w = 0;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const k = a || c ? (a && c ? .5 : 1) : 2; s += raw(x + a * 2, z + c * 2) * k; w += k; }
    node[j * (NX + 1) + i] = s / w - DATUM;
  }
  levelSurfaces(node, dir);
  holdZones(node);
  const h = (i, j) => node[Math.max(0, Math.min(NZ, j)) * (NX + 1) + Math.max(0, Math.min(NX, i))];
  function S(x, z) {
    const fx = (x - X0) / GRID, fz = (z - Z0) / GRID;
    const i = Math.max(0, Math.min(NX - 1, Math.floor(fx))), j = Math.max(0, Math.min(NZ - 1, Math.floor(fz)));
    const u = fx - i, v = fz - j, h00 = h(i, j), h10 = h(i + 1, j), h01 = h(i, j + 1), h11 = h(i + 1, j + 1);
    return u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + v * (h01 - h00) + u * (h11 - h01);
  }
  return {S, node, h, raw: (x, z) => raw(x, z) - DATUM};
}

// Clip a 2D triangle (x,z pairs) to the terrain cells, returning convex pieces lying in one
// mesh triangle each. Every piece is fanned into triangles and handed to emit(x,z) callbacks.
export function drapeTriangle(ax, az, bx, bz, cx, cz, emit) {
  const minX = Math.min(ax, bx, cx), maxX = Math.max(ax, bx, cx), minZ = Math.min(az, bz, cz), maxZ = Math.max(az, bz, cz);
  const i0 = Math.max(0, Math.floor((minX - X0) / GRID)), i1 = Math.min(NX - 1, Math.floor((maxX - X0) / GRID));
  const j0 = Math.max(0, Math.floor((minZ - Z0) / GRID)), j1 = Math.min(NZ - 1, Math.floor((maxZ - Z0) / GRID));
  const tri = [[ax, az], [bx, bz], [cx, cz]];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x0 = X0 + i * GRID, z0 = Z0 + j * GRID;
    let poly = tri;
    poly = clip(poly, p => p[0] - x0); poly = clip(poly, p => x0 + GRID - p[0]);
    poly = clip(poly, p => p[1] - z0); poly = clip(poly, p => z0 + GRID - p[1]);
    if (poly.length < 3) continue;
    for (const side of [1, -1]) {
      const piece = clip(poly, p => side * ((p[0] - x0) - (p[1] - z0)));
      for (let k = 1; k + 1 < piece.length; k++) {
        const a = piece[0], b = piece[k], c = piece[k + 1];
        if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6) continue;
        emit(a, b, c);
      }
    }
  }
}
function clip(poly, f) {
  const out = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k], q = poly[(k + 1) % poly.length], fp = f(p), fq = f(q);
    if (fp >= 0) out.push(p);
    if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}

// The laser survey cannot see water and smooths sports grounds: level them.
//  - ponds and pools: flat at their lowest node
//  - rivers (long water areas): channel bed = lowest node within 12 m, so the bed still descends
//  - pitches and tracks: flat at their median
function levelSurfaces(node, dir) {
  let osm;
  try { osm = JSON.parse(fs.readFileSync(dir + 'osm.json', 'utf8')); } catch { return; }
  const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  for (const w of osm.ways) {
    const t = w.t, p = w.p;
    const water = t.natural === 'water', field = t.leisure === 'pitch' || t.leisure === 'track';
    if (!water && !field || w.role || p.length < 8 || p[0] !== p.at(-2) || p[1] !== p.at(-1)) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); }
    const cells = [];
    for (let j = Math.max(0, Math.floor((z0 - Z0) / GRID)); j <= Math.min(NZ, Math.ceil((z1 - Z0) / GRID)); j++)
      for (let i = Math.max(0, Math.floor((x0 - X0) / GRID)); i <= Math.min(NX, Math.ceil((x1 - X0) / GRID)); i++)
        if (inPoly(X0 + i * GRID, Z0 + j * GRID, p)) cells.push(j * (NX + 1) + i);
    if (!cells.length) continue;
    const hs = cells.map(c => node[c]).sort((a, b) => a - b);
    const river = water && Math.max(x1 - x0, z1 - z0) > 300;
    if (river) {
      const orig = Float32Array.from(cells, c => node[c]), R = Math.ceil(12 / GRID);
      const set = new Map(cells.map((c, k) => [c, orig[k]]));
      for (const c of cells) {
        const i = c % (NX + 1), j = Math.floor(c / (NX + 1));
        let lo = Infinity;
        for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const v = set.get((j + b) * (NX + 1) + i + a); if (v !== undefined && v < lo) lo = v; }
        node[c] = lo - .6;
      }
    } else {
      const level = water ? hs[0] - .3 : hs[Math.floor(hs.length / 2)];
      for (const c of cells) node[c] = level;
    }
  }
}

// Areas whose ground is modelled by hand in the landmark scenes. The 5 m grid would smear
// the library's sunken garden and lawn mound into the gate plaza, so the terrain is held at
// the plaza level there and blends into the survey over BLEND metres.
const ZONES = [
  {name: 'Main gate, Taki Plaza, library', level: 0, p: [68, 74, 186, 74, 186, 160, 68, 160]},
];
const BLEND = 8;
function holdZones(node) {
  for (const zone of ZONES) {
    const p = zone.p, n = p.length / 2;
    const inside = (x, z) => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = p[2 * i], zi = p[2 * i + 1], xj = p[2 * j], zj = p[2 * j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
    const dist = (x, z) => { let d = Infinity; for (let i = 0, j = n - 1; i < n; j = i++) { const ax = p[2 * j], az = p[2 * j + 1], bx = p[2 * i], bz = p[2 * i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return d; };
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const x = X0 + i * GRID, z = Z0 + j * GRID, k = j * (NX + 1) + i;
      const w = inside(x, z) ? 1 : Math.max(0, 1 - dist(x, z) / BLEND);
      if (w > 0) node[k] = node[k] * (1 - w) + zone.level * w;
    }
  }
}
