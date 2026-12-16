// Reads Assets/Resources/Ookayama/{Layout.json,Geometry.bytes} (written by Tools/campus.mjs).
// The same decoder exists in Tools/preview-map.js (browser) and Assets/CampusLoader.cs (Unity).
//
// A part is `count` vertices and `indices` indices. Its streams follow each other at `offset`:
//   position  3 x u16, in steps of 1/256 m (x, z) and 1/512 m (y), times `scale`, from `origin`
//   normal    2 x u8, octahedral
//   uv        2 x u16, `uv` = [u0, v0, du, dv]        only when `uv` is present
//   light uv  2 x u16 over the lightmap, 1 x u8 layer  only when `light` (layer 7 = flat daylight)
//   colour    3 x u8, square root of the linear value  only when `color`
//   index     1 x u16: 0 = the next new vertex, k = the vertex k places before it
// Every component is its own run: zigzag difference from the previous vertex, low bytes first and
// then high bytes. That costs nothing to decode and lets gzip halve the file.
import fs from 'node:fs';
export const OUT = 'Assets/Resources/Ookayama/';
export const STEP = [1 / 256, 1 / 512, 1 / 256];
const zig = v => v < 0 ? -2 * v - 1 : 2 * v, zag = v => v & 1 ? -(v + 1) / 2 : v / 2;

// Box Drive briefly locks files it is uploading: retry for a while.
export function save(file, data) {
  for (let k = 0; ; k++) {
    try { return fs.writeFileSync(file, data); } catch (e) {
      if (k > 40 || !['UNKNOWN', 'EBUSY', 'EPERM'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500);
    }
  }
}
export function writeRun(out, values, wide) {
  const n = values.length, b = Buffer.alloc(wide ? 2 * n : n), range = wide ? 65536 : 256;
  let last = 0;
  for (let i = 0; i < n; i++) {
    let d = values[i] - last; last = values[i];
    if (d >= range / 2) d -= range; else if (d < -range / 2) d += range;
    const z = zig(d); b[i] = z & 255; if (wide) b[n + i] = z >> 8;
  }
  out.push(b); return b.length;
}
export function writeIndex(out, idx) {
  const n = idx.length, b = Buffer.alloc(2 * n);
  let next = 0;
  for (let i = 0; i < n; i++) { const c = next - idx[i]; if (c === 0) next++; b[i] = c & 255; b[n + i] = c >> 8; }
  out.push(b); return b.length;
}
export function readPart(p, data) {
  let o = p.offset; const n = p.count;
  const run = (wide, m = n) => {
    const a = wide ? new Uint16Array(m) : new Uint8Array(m); let last = 0;
    for (let i = 0; i < m; i++) a[i] = last = last + zag(wide ? data[o + i] | data[o + m + i] << 8 : data[o + i]);
    o += wide ? 2 * m : m; return a;
  };
  const q = [run(1), run(1), run(1)], k = p.scale || 1, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) pos[3 * i + j] = p.origin[j] + q[j][i] * STEP[j] * k;
  const normal = [run(0), run(0)], uv = p.uv && [run(1), run(1)], light = p.light && [run(1), run(1), run(0)], color = p.color && [run(0), run(0), run(0)];
  const idx = new Uint16Array(p.indices); let next = 0;
  for (let i = 0; i < p.indices; i++) { const c = data[o + i] | data[o + p.indices + i] << 8; idx[i] = next - c; if (c === 0) next++; }
  o += 2 * p.indices;
  return {pos, normal, uv, light, color, idx, end: o};
}
export const load = () => ({layout: JSON.parse(fs.readFileSync(OUT + 'Layout.json', 'utf8')), data: fs.readFileSync(OUT + 'Geometry.bytes')});

// Walkable heights: every upward surface at 1 m spacing, a few per cell, so that bridges, stairs
// and the floors inside buildings all count.
export const FLOOR = {x0: -440, z0: -440, nx: 900, nz: 780};
export function floors({layout, data}) {
  const {x0, z0, nx, nz} = FLOOR, cells = Array.from({length: nx * nz}, () => null);
  for (const p of layout.parts) {
    if (p.walk === false) continue;
    const {pos: v, idx} = readPart(p, data);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const abx = v[b] - v[a], aby = v[b + 1] - v[a + 1], abz = v[b + 2] - v[a + 2], acx = v[c] - v[a], acy = v[c + 1] - v[a + 1], acz = v[c + 2] - v[a + 2];
      const ny = abz * acx - abx * acz, l = Math.hypot(aby * acz - abz * acy, ny, abx * acy - aby * acx);
      if (!(ny / l > .55)) continue; // faces up
      const x1 = Math.max(0, Math.ceil(Math.min(v[a], v[b], v[c]) - x0)), x2 = Math.min(nx - 1, Math.floor(Math.max(v[a], v[b], v[c]) - x0));
      const z1 = Math.max(0, Math.ceil(Math.min(v[a + 2], v[b + 2], v[c + 2]) - z0)), z2 = Math.min(nz - 1, Math.floor(Math.max(v[a + 2], v[b + 2], v[c + 2]) - z0));
      for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) {
        const px = x + x0 - v[a], pz = z + z0 - v[a + 2], d = abx * acz - abz * acx;
        const s = (px * acz - pz * acx) / d, r = (abx * pz - abz * px) / d;
        if (s < -1e-4 || r < -1e-4 || s + r > 1.0001) continue;
        (cells[z * nx + x] ??= []).push(v[a + 1] + s * aby + r * acy);
      }
    }
  }
  // keep the top of surfaces that lie on each other
  return cells.map(c => { if (!c) return []; c.sort((a, b) => a - b); return c.filter((h, i) => i === c.length - 1 || c[i + 1] - h > .4).map(h => Math.round(h * 100) / 100); });
}
// Highest surface that someone with their eyes at y can stand on (a step up of 0.6 m is fine).
export function floorAt(cells, x, z, y = Infinity) {
  const {x0, z0, nx, nz} = FLOOR, i = Math.max(0, Math.min(nx - 1, Math.round(x - x0))), j = Math.max(0, Math.min(nz - 1, Math.round(z - z0)));
  const c = cells[j * nx + i]; let f = c[0] ?? -30;
  for (const h of c) if (h <= y - .95) f = h;
  return f;
}
