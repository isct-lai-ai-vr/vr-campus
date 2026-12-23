// Makes the wind that the mini map of the web page can show. It is a demonstration, not a measurement and not
// a simulation to rely on: a steady wind that flows around the buildings of the model and is weaker behind them.
// The speeds at each height (FREE, m/s in the open) follow the averages of the team's 02m data set, which is not included.
//   Tools/data/wind.bin   gzip; one byte per value (0 = building, 1-255 = up to TOP m/s), height by height,
//                         rows from south to north, each value as the difference to its west and south neighbours
//   Tools/data/wind.json  grid and heights
// Only needed when the buildings change:  node Tools/campus-wind.mjs   and then Tools/preview.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import {FLOOR, load, floors} from './campus-data.mjs';
import {MAP} from './campus-spots.mjs';

const STEP = 2, TOP = 10, HEIGHTS = [5, 10, 20, 30, 40], FREE = [4.1, 4.6, 4.85, 5.3, 5.5], TO = 78 * Math.PI / 180; // metres above the ground; the wind blows to the north, slightly east
const nx = Math.floor(MAP.w / STEP), nz = Math.floor(MAP.h / STEP), n = nx * nz, x0 = MAP.x, z0 = MAP.z - MAP.h, ux = Math.cos(TO), uz = Math.sin(TO);

// how far the highest surface of each cell lies above the lowest one nearby
const cells = floors(load()), REACH = 8, tall = new Float32Array(n);
const cell = (x, z) => cells[(Math.round(z) - FLOOR.z0) * FLOOR.nx + Math.round(x) - FLOOR.x0];
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
  const x = x0 + (i + .5) * STEP, z = z0 + (j + .5) * STEP, top = cell(x, z)?.at(-1); if (top === undefined) continue;
  let low = top; for (let b = -REACH; b <= REACH; b += 2) for (let a = -REACH; a <= REACH; a += 2) { const h = cell(x + a, z + b)?.[0]; if (h < low) low = h; }
  tall[j * nx + i] = top - low;
}

const out = [];
let most = 0;
for (const [level, h] of HEIGHTS.entries()) {
  const solid = Uint8Array.from(tall, t => +(t > h)), flow = new Float64Array(n);
  // potential flow: air passes around the buildings and faster through the gaps
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) flow[j * nx + i] = ux * i + uz * j;
  for (let round = 0; round < 700; round++) for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i; if (solid[k]) continue;
    let sum = 0, count = 0; for (const o of [k - 1, k + 1, k - nx, k + nx]) if (!solid[o]) { sum += flow[o]; count++; }
    if (count) flow[k] += 1.8 * (sum / count - flow[k]);
  }
  let speed = new Float64Array(n);
  const slope = (k, o) => { const a = solid[k + o] ? null : flow[k + o] - flow[k], b = solid[k - o] ? null : flow[k] - flow[k - o]; return ((a ?? 0) + (b ?? 0)) / 2; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; if (solid[k]) continue;
    const inside = i && j && i < nx - 1 && j < nz - 1, v = inside ? Math.min(2.1, Math.hypot(slope(k, 1), slope(k, nx))) : 1;
    let calm = 0; // the lee of a building fades over some five times its height
    for (let d = STEP; d < 150; d += STEP) {
      const a = Math.round(i - ux * d / STEP), b = Math.round(j - uz * d / STEP); if (a < 0 || b < 0 || a >= nx) break;
      const o = b * nx + a; if (solid[o]) { calm = Math.exp(-d / (5 * Math.min(25, tall[o] - h + 4))); break; }
    }
    speed[k] = v * (1 - .72 * calm);
  }
  for (let round = 0; round < 3; round++) { // soft edges, without mixing in the buildings
    const next = speed.slice();
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (solid[k]) continue; let s = 0, c = 0; for (const o of [k, k - 1, k + 1, k - nx, k + nx]) if (!solid[o]) { s += speed[o]; c++; } next[k] = s / c; }
    speed = next;
  }
  const free = FREE[level], value = Uint8Array.from(speed, (v, k) => { if (solid[k]) return 0; most = Math.max(most, v * free); return Math.max(1, Math.min(255, Math.round(v * free / TOP * 255))); });
  const packed = Buffer.alloc(n);
  for (let k = 0; k < n; k++) { const w = k % nx > 0, s = k >= nx; packed[k] = value[k] - (w && value[k - 1]) - (s && value[k - nx]) + (w && s && value[k - nx - 1]); }
  out.push(packed); console.log(h, 'm:', (solid.reduce((a, b) => a + b) / n * 100).toFixed(1), '% buildings');
}
fs.mkdirSync('Tools/data', {recursive: true});
fs.writeFileSync('Tools/data/wind.bin', zlib.gzipSync(Buffer.concat(out), {level: 9}));
fs.writeFileSync('Tools/data/wind.json', JSON.stringify({nx, nz, x: x0, z: z0, step: STEP, heights: HEIGHTS, top: TOP, to: [+ux.toFixed(4), +uz.toFixed(4)]}) + '\n');
console.log('up to', most.toFixed(1), 'm/s,', (fs.statSync('Tools/data/wind.bin').size / 1e3).toFixed(0), 'KB');
