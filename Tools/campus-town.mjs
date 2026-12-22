// Everything around the campus model: the neighbourhood, the towers on the skyline and the mountains.
//   TownThings.bytes  houses, blocks and trees up to 1.6 km away (12 bytes each, nearest first)
//   TownMap.bytes     PNG of the ground: streets, railways, parks, water
//   Town.json         heights of the ground, high-rise buildings of Tokyo, outlines of the mountains
// Real data: OpenStreetMap (ODbL) and the elevation tiles of the Geospatial Information Authority of
// Japan (GSI). The campus model uses x = east, z = north in metres, and its origin fits the maps to
// within a metre. Downloads are kept in a folder of the system's temporary directory. The results are
// committed: run this only to renew them, and then Tools/preview.mjs.   node Tools/campus-town.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {OUT, save, load, readPart} from './campus-data.mjs';
import {png} from './png.mjs';

const ORIGIN = {lon: 139.683, lat: 35.6054, x: 90512, z: 110950};
const toLocal = p => [(p.lon - ORIGIN.lon) * ORIGIN.x, (p.lat - ORIGIN.lat) * ORIGIN.z];
const toGlobe = (x, z) => [ORIGIN.lon + x / ORIGIN.x, ORIGIN.lat + z / ORIGIN.z];
const HOLE = {x0: -306, x1: 408, z0: -396, z1: 294};          // the model has its own surroundings here
const LAND = {x0: -1500, z0: -1600, size: 3200};              // the neighbourhood
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- downloads
const CACHE = path.join(os.tmpdir(), 'campus-town'); fs.mkdirSync(CACHE, {recursive: true});
const AGENT = {'User-Agent': 'campus-model-script'};
async function cached(name, get) {
  const f = path.join(CACHE, name);
  if (!fs.existsSync(f)) fs.writeFileSync(f, await get());
  return fs.readFileSync(f);
}
async function overpass(name, query) {
  return JSON.parse(await cached(name, async () => {
    for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter']) {
      try {
        const r = await fetch(url, {method: 'POST', headers: AGENT, body: new URLSearchParams({data: query}), signal: AbortSignal.timeout(45000)}), text = await r.text();
        if (r.ok && text.startsWith('{')) return text;
        console.warn(name, url, r.status);
      } catch (e) { console.warn(name, url, e.message); }
      await new Promise(ok => setTimeout(ok, 3000));
    }
    throw Error('Overpass did not answer: run the script again');
  })).elements;
}
function pixels(buf) {
  let o = 8, w, h, n; const parts = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o), kind = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
    if (kind === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); n = {2: 3, 6: 4}[d[9]]; }
    if (kind === 'IDAT') parts.push(d); o += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts)), row = w * n, px = Buffer.alloc(h * row);
  for (let y = 0; y < h; y++) for (let i = 0, f = raw[y * (row + 1)]; i < row; i++) {
    const a = i >= n ? px[y * row + i - n] : 0, b = y ? px[(y - 1) * row + i] : 0, c = i >= n && y ? px[(y - 1) * row + i - n] : 0;
    let v = raw[y * (row + 1) + 1 + i];
    if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
    else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
    px[y * row + i] = v;
  }
  return {n, px};
}
// Elevation of the land between two corners, from GSI tiles of one zoom level.
async function elevation(z, [w, s], [e, n]) {
  const tile = (lon, lat) => [(lon + 180) / 360 * 2 ** z, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z];
  const [x0, y0] = tile(w, n).map(Math.floor), [x1, y1] = tile(e, s).map(Math.floor), W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, grid = new Float32Array(W * H), jobs = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push([x, y]);
  await Promise.all(Array.from({length: 4}, async () => {
    for (let job; job = jobs.pop();) {
      const [x, y] = job, data = await cached(`dem-${z}-${x}-${y}.png`, async () => {
        const r = await fetch(`https://cyberjapandata.gsi.go.jp/xyz/dem_png/${z}/${x}/${y}.png`, {headers: AGENT, signal: AbortSignal.timeout(20000)});
        if (r.status === 404) return Buffer.alloc(0); // open sea
        if (!r.ok) throw Error('GSI ' + r.status); return Buffer.from(await r.arrayBuffer());
      });
      if (!data.length) continue;
      const {n, px} = pixels(data);
      for (let i = 0; i < 65536; i++) {
        const v = px[i * n] * 65536 + px[i * n + 1] * 256 + px[i * n + 2];
        grid[((y - y0) * 256 + (i >> 8)) * W + (x - x0) * 256 + (i & 255)] = v === 8388608 ? 0 : (v < 8388608 ? v : v - 16777216) * .01;
      }
    }
  }));
  return (lon, lat) => {
    let [u, v] = tile(lon, lat); u = clamp((u - x0) * 256 - .5, 0, W - 1.001); v = clamp((v - y0) * 256 - .5, 0, H - 1.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i;
    return (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + W] * (1 - a) + grid[k + W + 1] * a) * b;
  };
}
const box = (s, w, n, e) => `[bbox:${s},${w},${n},${e}]`;
const corner = [toGlobe(LAND.x0 - 60, LAND.z0 - 60), toGlobe(LAND.x0 + LAND.size + 60, LAND.z0 + LAND.size + 60)];
const near = await overpass('near.json', `[out:json][timeout:40]${box(35.5905, 139.6660, 35.6205, 139.7030)};
(way[building];relation[building];way[highway];way[railway=rail];way[natural=water];relation[natural=water];way[leisure=park];way[natural=wood];way[landuse~"grass|forest|cemetery"];way[leisure~"garden|pitch|playground"];way[waterway];);
out geom qt;`);
// high-rise areas that can be seen from Ookayama
const AREAS = {shinjuku: [35.682, 139.682, 35.702, 139.715], shibuya: [35.640, 139.688, 35.672, 139.722], minato: [35.645, 139.722, 35.682, 139.775], shinagawa: [35.605, 139.715, 35.645, 139.760], kosugi: [35.568, 139.650, 35.592, 139.675], futako: [35.605, 139.622, 35.618, 139.636]};
const tall = [];
for (const [name, b] of Object.entries(AREAS)) {
  if (process.argv.includes('--offline') && !fs.existsSync(path.join(CACHE, name + '.json'))) { console.warn('without', name); continue; }
  tall.push(...await overpass(name + '.json', `[out:json][timeout:40]${box(...b)};
(way[building][height];relation[building][height];way[building]["building:levels"~"^[2-9][0-9]$"];relation[building]["building:levels"~"^[2-9][0-9]$"];);out tags bb;`));
}
const ground = await elevation(14, ...corner), far = await elevation(10, [138.4, 34.95], [139.75, 36.25]);

// ---------------------------------------------------------------- ground
// Model heights are elevation minus `lift`: compare the two where the model has streets and lawns.
const campus = load(), top = new Map();
for (const p of campus.layout.parts) if (/^Landscape\/(Ground|Underlay)$/.test(p.group)) {
  const {pos} = readPart(p, campus.data);
  for (let i = 0; i < pos.length; i += 3) { const k = Math.round(pos[i] / 10) + ',' + Math.round(pos[i + 2] / 10); if (!(top.get(k) > pos[i + 1])) top.set(k, pos[i + 1]); }
}
// where the model has more than its bare base (10 m squares)
const busy = new Set();
for (const p of campus.layout.parts) if (p.group !== 'Landscape/Underlay' && p.group !== 'Landscape/Trees') {
  const {pos, idx} = readPart(p, campus.data);
  for (let t = 0; t < idx.length; t += 3) {
    const v = [0, 1, 2].map(k => idx[t + k] * 3), X = v.map(k => pos[k] / 10), Z = v.map(k => pos[k + 2] / 10);
    for (let i = Math.floor(Math.min(...X)); i <= Math.max(...X); i++) for (let j = Math.floor(Math.min(...Z)); j <= Math.max(...Z); j++) busy.add(i + ',' + j);
  }
}
const taken = (x0, x1, z0, z1) => { for (let i = Math.floor(x0 / 10); i < x1 / 10; i++) for (let j = Math.floor(z0 / 10); j < z1 / 10; j++) if (busy.has(i + ',' + j)) return true; return false; };
const gaps = [];
for (const [k, y] of top) { const [i, j] = k.split(',').map(Number), g = toGlobe(i * 10, j * 10); gaps.push(ground(...g) - y); }
gaps.sort((a, b) => a - b); const lift = gaps[gaps.length >> 1];
const heightAt = (x, z) => ground(...toGlobe(x, z)) - lift;
const inside = (x, z, m = 0) => x > HOLE.x0 + m && x < HOLE.x1 - m && z > HOLE.z0 + m && z < HOLE.z1 - m;
// lines of the grid run along the edge of the model
const lines = (a, b, from, to) => { const l = []; for (let v = a; v > from; v -= 40) l.unshift(v); l.unshift(from); for (let k = 1; k < 18; k++) l.push(a + (b - a) * k / 18); for (let v = b; v < to; v += 40) l.push(v); l.push(to); return l.map(Math.round); };
const xs = lines(HOLE.x0, HOLE.x1, LAND.x0, LAND.x0 + LAND.size), zs = lines(HOLE.z0, HOLE.z1, LAND.z0, LAND.z0 + LAND.size), heights = [];
const modelAt = (x, z) => { let best = null, d0 = 9; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const y = top.get((Math.round(x / 10) + i) + ',' + (Math.round(z / 10) + j)), d = Math.hypot(i, j); if (y !== undefined && d < d0) { d0 = d; best = y; } } return best; };
// The model does not follow the survey everywhere: start from its edge and drift to the survey within 200 m.
const outline = [];
for (const x of xs) for (const z of [HOLE.z0, HOLE.z1]) if (x >= HOLE.x0 && x <= HOLE.x1) outline.push([x, z]);
for (const z of zs) for (const x of [HOLE.x0, HOLE.x1]) if (z > HOLE.z0 && z < HOLE.z1) outline.push([x, z]);
const errors = outline.map(([x, z]) => { const m = modelAt(x, z); return m === null ? 0 : m - heightAt(x, z); });
for (const z of zs) for (const x of xs) {
  if (inside(x, z)) { const m = modelAt(x, z); heights.push(Math.round((m ?? heightAt(x, z)) * 10)); continue; }
  let sum = 0, weight = 0, gap = 1e9;
  outline.forEach(([u, v], i) => { const d = Math.hypot(x - u, z - v), w = 1 / (d + .5) ** 3; gap = Math.min(gap, d); sum += errors[i] * w; weight += w; });
  heights.push(Math.round((heightAt(x, z) + sum / weight * Math.exp(-((gap / 110) ** 2)) - .1) * 10));
}
const model = []; // squares of this grid that the campus model fills
for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < xs.length; i++) if (inside((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2) && taken(xs[i], xs[i + 1], zs[j], zs[j + 1])) model.push(j * xs.length + i);
const landAt = (x, z) => { const f = (l, v) => { let i = 0; while (i < l.length - 2 && l[i + 1] <= v) i++; return [i, clamp((v - l[i]) / (l[i + 1] - l[i]), 0, 1)]; }, [i, a] = f(xs, x), [j, b] = f(zs, z), n = xs.length, q = (u, v) => heights[v * n + u] / 10; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };

// ---------------------------------------------------------------- picture of the ground
const SIZE = 1024, FINE = 2048, paint = new Uint8Array(FINE * FINE), at = v => v / LAND.size * FINE;
const COLORS = ['b3aea3', '87898c', '7f9868', '5d7a4c', '6787a0', '8d8378', 'b89f80', '96989b'], [LOT, ROAD, GRASS, WOOD, WATER, RAIL, PITCH] = COLORS.keys();
function area(rings, c) {
  const e = []; let lo = 1e9, hi = -1e9;
  for (const r of rings) for (let i = 0; i + 1 < r.length; i++) { const a = [at(r[i][0] - LAND.x0), at(r[i][1] - LAND.z0)], b = [at(r[i + 1][0] - LAND.x0), at(r[i + 1][1] - LAND.z0)]; e.push([a, b]); lo = Math.min(lo, a[1], b[1]); hi = Math.max(hi, a[1], b[1]); }
  for (let y = Math.max(0, Math.ceil(lo - .5)); y + .5 <= Math.min(FINE - .5, hi); y++) {
    const cut = []; for (const [a, b] of e) if (a[1] <= y + .5 !== b[1] <= y + .5) cut.push(a[0] + (y + .5 - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); cut.sort((p, q) => p - q);
    for (let k = 0; k + 1 < cut.length; k += 2) for (let x = Math.max(0, Math.ceil(cut[k] - .5)); x + .5 < Math.min(FINE, cut[k + 1]); x++) paint[y * FINE + x] = c;
  }
}
function line(p, width, c) { for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; const u = (b[0] - a[0]) / l * width / 2, v = (b[1] - a[1]) / l * width / 2; area([[[a[0] - v - u, a[1] + u - v], [b[0] - v + u, b[1] + u + v], [b[0] + v + u, b[1] - u + v], [a[0] + v - u, a[1] - u - v], [a[0] - v - u, a[1] + u - v]]], c); } }
const ringsOf = e => e.geometry ? [e.geometry.map(toLocal)] : (e.members || []).filter(m => m.geometry && m.role !== 'part').map(m => m.geometry.map(toLocal));
const sunken = t => t.tunnel && t.tunnel !== 'no' || t.layer < 0 || t.location === 'underground';
const layers = [[], [], [], [], []];
for (const e of near) {
  const t = e.tags || {}, r = ringsOf(e); if (t.building || sunken(t)) continue;
  if (t.leisure === 'park' || t.landuse || t.leisure === 'garden' || t.leisure === 'playground') layers[0].push([area, r, t.landuse === 'forest' ? WOOD : GRASS]);
  else if (t.natural === 'wood') layers[1].push([area, r, WOOD]);
  else if (t.leisure === 'pitch') layers[1].push([area, r, PITCH]);
  else if (t.natural === 'water') layers[2].push([area, r, WATER]);
  else if (t.waterway) layers[2].push([line, r[0], t.waterway === 'river' ? 9 : 3, WATER]);
  else if (t.highway && !/proposed|construction|corridor|steps|elevator/.test(t.highway)) layers[3].push([line, r[0], /motorway|trunk|primary/.test(t.highway) ? 18 : /secondary/.test(t.highway) ? 13 : /tertiary/.test(t.highway) ? 9 : /residential|unclassified/.test(t.highway) ? 5.5 : 3, ROAD]);
  else if (t.railway) layers[4].push([line, r[0], 5, RAIL]);
}
for (const l of layers) for (const [f, ...a] of l) f(...a);
const kindAt = (x, z) => paint[clamp(at(z - LAND.z0) | 0, 0, FINE - 1) * FINE + clamp(at(x - LAND.x0) | 0, 0, FINE - 1)];
const rgb = Buffer.alloc(SIZE * SIZE * 3), shades = COLORS.map(c => [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)));
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) for (let c = 0; c < 3; c++) { // north is up
  let s = 0; for (let k = 0; k < 4; k++) s += shades[paint[((SIZE - 1 - y) * 2 + (k >> 1)) * FINE + x * 2 + (k & 1)]][c]; rgb[(y * SIZE + x) * 3 + c] = Math.round(s / 16) * 4;
}
save(OUT + 'TownMap.bytes', png(SIZE, SIZE, rgb));

// ---------------------------------------------------------------- houses and trees
let seed = 7; const random = () => (seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff) / 0x7fffffff;
const FLAT = 0, GABLE = 1, TREE = 2, things = [], filled = new Uint8Array(FINE * FINE);
const away = (x, z) => Math.hypot(Math.max(HOLE.x0 - x, 0, x - HOLE.x1), Math.max(HOLE.z0 - z, 0, z - HOLE.z1));
for (const e of near) {
  const t = e.tags || {}; if (!t.building || t.building === 'roof' || sunken(t)) continue;
  for (const ring of ringsOf(e).slice(0, 1)) {
    if (ring.length < 4) continue;
    let size = 0; for (let i = 0; i + 1 < ring.length; i++) size += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]; size = Math.abs(size) / 2;
    // the smallest rectangle around the outline
    let best = null;
    for (let i = 0; i + 1 < ring.length; i++) {
      const a = Math.atan2(ring[i + 1][1] - ring[i][1], ring[i + 1][0] - ring[i][0]), c = Math.cos(a), s = Math.sin(a), u = ring.map(p => p[0] * c + p[1] * s), v = ring.map(p => p[1] * c - p[0] * s);
      const u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), full = (u1 - u0) * (v1 - v0);
      if (!best || full < best.full) best = {full, a, w: u1 - u0, d: v1 - v0, x: (u0 + u1) / 2 * c - (v0 + v1) / 2 * s, z: (u0 + u1) / 2 * s + (v0 + v1) / 2 * c};
    }
    const {full, a, x, z} = best, fit = Math.sqrt(Math.max(size / full, .3)), w = best.w * fit, d = best.d * fit, gap = away(x, z);
    const reach = Math.max(w, d) / 2; if (inside(x, z, -reach) && taken(x - reach, x + reach, z - reach, z + reach) || x < LAND.x0 + 8 || z < LAND.z0 + 8 || x > LAND.x0 + LAND.size - 8 || z > LAND.z0 + LAND.size - 8) continue;
    const floors = parseFloat(t['building:levels']), h = clamp(parseFloat(t.height) || floors * 3.1 + 1 || (size > 900 ? 15 : size > 350 ? 11.5 : size > 160 ? 9 : 6.6) + random() * 2.4, 3, 127);
    area([ring], 1 + 8); // remember where houses stand, for the trees
    if (h < 20 && size < (gap < 350 ? 28 : gap < 700 ? 48 : 90)) continue;
    const gable = h < 10.5 && size < 190 && random() < .72;
    things.push({x, z, y: landAt(x, z), w, d, h, a, kind: gable ? GABLE : FLAT, shade: random() * 256 | 0, gap});
  }
}
for (let i = 0; i < 60000; i++) {
  const x = LAND.x0 + random() * LAND.size, z = LAND.z0 + random() * LAND.size, gap = away(x, z); if (gap < 6 && taken(x - 5, x + 5, z - 5, z + 5) || gap > 900) continue;
  const k = kindAt(x, z), chance = k === WOOD ? 1 : k === GRASS ? .55 : k === LOT ? .055 : 0; if (random() > chance) continue;
  const h = k === LOT ? 4 + random() * 4 : 8 + random() * 7;
  things.push({x, z, y: landAt(x, z), w: h * .75, d: h * .75, h, a: random() * 3, kind: TREE, shade: random() * 256 | 0, gap});
}
things.sort((a, b) => a.gap - b.gap);
const bytes = Buffer.alloc(things.length * 12);
things.forEach((o, i) => {
  const b = i * 12; bytes.writeInt16LE(Math.round(o.x * 10), b); bytes.writeInt16LE(Math.round(o.z * 10), b + 2); bytes.writeInt16LE(Math.round(o.y * 10), b + 4);
  bytes[b + 6] = clamp(Math.round(o.w * 2), 1, 255); bytes[b + 7] = clamp(Math.round(o.d * 2), 1, 255); bytes[b + 8] = clamp(Math.round(o.h * 2), 1, 255);
  bytes[b + 9] = Math.round(((o.a / Math.PI) % 1 + 1) % 1 * 256) & 255; bytes[b + 10] = o.kind; bytes[b + 11] = o.shade;
});
save(OUT + 'TownThings.bytes', bytes);

// ---------------------------------------------------------------- skyline: [x, z, foot, top, width, depth, colour]
const drop = d => d * d / (2 * 7.4e6), towers = [], TINT = ['a9b4c0', 'b9b8b4', '9aa7b5', 'c3c1bb', '8f9dab'];
for (const e of tall) {
  const t = e.tags, b = e.bounds; if (!b) continue;
  const h = parseFloat(t.height) || t['building:levels'] * 3.4, [x0, z0] = toLocal({lon: b.minlon, lat: b.minlat}), [x1, z1] = toLocal({lon: b.maxlon, lat: b.maxlat}), x = (x0 + x1) / 2, z = (z0 + z1) / 2, d = Math.hypot(x, z);
  if (!(h > 70 && h < 420) || h / d < .017 || d < 1500 || Math.max(x1 - x0, z1 - z0) > 160 || /東京タワー|Tokyo Tower/.test(t.name)) continue;
  if (towers.some(o => Math.hypot(o[0] - x, o[1] - z) < 25)) continue;
  const base = -lift; towers.push([x, z, base - drop(d) - 20, base + 12 + h - drop(d), clamp((x1 - x0) * .85, 14, 90), clamp((z1 - z0) * .85, 14, 90), TINT[towers.length % 5]]);
}
const spire = (lon, lat, foot, steps) => { const [x, z] = toLocal({lon, lat}), y = foot - lift - drop(Math.hypot(x, z)); steps.forEach(([a, b, w, c]) => towers.push([x, z, y + a, y + b, w, w, c])); };
spire(139.74543, 35.65858, 18, [[-20, 40, 70, 'd9573a'], [40, 85, 42, 'd9573a'], [85, 145, 25, 'e8e4dc'], [145, 160, 30, 'e8e4dc'], [160, 220, 13, 'd9573a'], [220, 260, 10, 'e8e4dc'], [260, 333, 5, 'd9573a']]);
spire(139.81072, 35.71006, 2, [[-40, 120, 58, 'c9d6e2'], [120, 340, 38, 'c9d6e2'], [340, 375, 60, 'aebfce'], [375, 440, 30, 'c9d6e2'], [440, 458, 46, 'aebfce'], [458, 500, 20, 'c9d6e2'], [500, 634, 9, 'dfe7ee']]);
towers.sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]));

// ---------------------------------------------------------------- mountains: what a viewer on the campus sees of them
// For every quarter of a degree, the highest point within each band of distances, farthest band first.
const eye = 45, STEP = .25, FROM = 190, TO = 345, ridges = [];
for (const [near, end] of [[78000, 112000], [56000, 78000], [38000, 56000], [22000, 38000]]) {
  const points = [];
  for (let a = FROM; a <= TO; a += STEP) {
    const s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180); let best = -1, at = near, y = 0;
    for (let d = near; d < end; d += 120) { const h = far(...toGlobe(s * d, c * d)) - drop(d), k = (h - eye) / d; if (k > best) { best = k; at = d; y = h; } }
    points.push(Math.round(at / 100), Math.round(y - lift));
  }
  ridges.push(points);
}
save(OUT + 'Town.json', JSON.stringify({land: LAND, lift: +lift.toFixed(2), xs, zs, heights, model, from: FROM, step: STEP, ridges: ridges.map(points => ({points})),
  towers: towers.map(([x, z, a, b, w, d, color]) => ({x: Math.round(x), z: Math.round(z), foot: Math.round(a), top: Math.round(b), w: Math.round(w), d: Math.round(d), color}))}));
const count = k => things.filter(o => o.kind === k).length, angle = (d, y) => Math.atan2(y, d) * 180 / Math.PI;
let fuji = [0, 0]; for (let i = 0; i < ridges[0].length; i += 2) { const v = angle(ridges[0][i] * 100, ridges[0][i + 1]); if (v > fuji[1]) fuji = [FROM + i / 2 * STEP, v]; }
console.log('lift', lift.toFixed(2), 'edge off by', Math.min(...errors).toFixed(1), Math.max(...errors).toFixed(1), 'spread', (gaps[gaps.length * .9 | 0] - gaps[gaps.length * .1 | 0]).toFixed(1), '| flat', count(FLAT), 'gable', count(GABLE), 'trees', count(TREE), '| towers', towers.length, '| highest summit at', fuji.map(v => v.toFixed(2)).join('°, '), '°');
for (const f of ['TownThings.bytes', 'TownMap.bytes', 'Town.json']) console.log(f, (fs.statSync(OUT + f).size / 1e3).toFixed(0), 'KB');
