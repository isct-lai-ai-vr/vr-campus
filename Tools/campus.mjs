// Packs the exported VRChat campus scene into the data that Unity and the web page share:
//   Assets/Resources/Ookayama/{Geometry.bytes,Layout.json,t*.jpg|png,n*.jpg,light*.bytes}
//   t = colour, n = normal map, light = baked light (JPEG files; .bytes so that Unity leaves them alone)
// Run Tools/preview.mjs afterwards: it adds the camera spots, the mini map and the web page.
// No triangle is dropped except those smaller than the 4 mm position grid. The savings come from
// merging objects that share a material, rounding to that grid, and 1024 px JPEG textures.
//   node Tools/campus.mjs <folder written by Tools/unity/ExportCampus.cs>
import fs from 'node:fs';
import {deflateSync} from 'node:zlib';
import {ALIGN, LANDMARKS, BUILDINGS, LANDSCAPE, MISSING} from './campus-names.mjs';
import {OUT, STEP, save, writeRun, writeIndex, load, readPart, floors, floorAt} from './campus-data.mjs';

const src = process.argv[2];
if (!src || !fs.existsSync(src + '/scene.json')) throw Error('usage: node Tools/campus.mjs <export folder>');
const scene = JSON.parse(fs.readFileSync(src + '/scene.json', 'utf8')), bin = fs.readFileSync(src + '/scene.bin');
const CELL = 160, SPLIT = 12000;      // materials with more indices than SPLIT in one group are cut into tiles of CELL metres
const SMALL = 3.5, SMALL_FAR = 120;   // objects below SMALL metres are only drawn up to SMALL_FAR metres away

// ---------------------------------------------------------------- names
const rules = [...LANDMARKS.map(([n, k]) => ['Landmarks/' + n, k]), ...BUILDINGS.map(([n, k]) => ['Buildings/' + n, k])]
  .flatMap(([g, keys]) => keys.map(k => [g, k.replace(/\*$/, ''), k.endsWith('*')]));
const groupOf = path => {
  const p = path.replace(/^OookayamaCampas\//, '').replace(/^CampusGapCover/, 'GapCover');
  const r = /Trees\//.test(p) ? null : rules.find(([, k, open]) => open ? p.startsWith(k) : p === k);
  return r ? r[0] : 'Landscape/' + LANDSCAPE.find(([re]) => re.test(p))[1];
};

// ---------------------------------------------------------------- materials
const average = new Map(scene.textures.map(t => [t.file, t.avg])), lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
// Plain colours become vertex colours of three shared materials: 120 materials fewer to draw.
const PAINT = [['Paint_matte', .8, 0], ['Paint_satin', .45, 0], ['Paint_metal', .4, .6]], KEEP = /glass|ガラス|窓|lamp|light|LED|water|ダウンライト|Underlay/i;
const materials = [], made = new Map(), usedTextures = new Set(), usedNormals = new Set();
function material(id, variant = '') {
  const key = id + variant;
  if (made.has(key)) return made.get(key);
  let m;
  if (id >= 100000) {
    const name = scene.missing[id - 100000], c = MISSING[name];
    if (!c) throw Error('no colour for ' + name);
    m = {name, color: c.slice(0, 4), rough: c[4], metal: c[5]};
  } else {
    const s = scene.materials[id], c = s[variant === 'flat' ? 'flat' : 'color'];
    m = {name: s.name + (variant ? '_' + variant : ''), color: [lin(c[0]), lin(c[1]), lin(c[2]), s.transparent ? c[3] : 1], rough: +(1 - s.smooth).toFixed(3), metal: +s.metallic.toFixed(3)};
    if (s.shader === 'Campus/WindowBlind') m.rough = variant === 'flat' ? .12 : .25;
    if (s.tex) { m.texture = s.tex; usedTextures.add(s.tex); }
    if (s.normal && s.normalScale > 0) { m.normal = s.normal.replace('t', 'n'); m.bump = s.normalScale; usedNormals.add(s.normal); }
    if (s.cutout) m.cutoff = s.cutoff;
    if (s.shader === 'Honkan/Foliage') m.leaf = m.vertexColor = true;
    if (s.shader === 'Campus/GroundBlend') {
      // one texture with a tint per vertex: grass where the weight is 1, the colour of the soil at 0
      const g = average.get(s.tex), e = average.get(s.soil);
      s.soilTint = [0, 1, 2].map(i => e[i] * lin(s.soilColor[i]) / (g[i] * lin(s.color[i])));
      s.gain = Math.max(1, ...s.soilTint);
      for (let i = 0; i < 3; i++) m.color[i] *= s.gain;
      m.vertexColor = true;
    }
    if (s.emission.slice(0, 3).some(v => v > 0)) { const e = s.emissionTex ? average.get(s.emissionTex) : [1, 1, 1]; m.glow = [0, 1, 2].map(i => +(s.emission[i] * (s.emissionTex === s.tex ? 1 : e[i])).toFixed(4)); if (s.emissionTex && s.emissionTex === s.tex) m.glowTexture = true; }
  }
  m.color = m.color.map(v => +v.toFixed(5));
  let entry = {index: materials.length, tint: null};
  if (!m.texture && !m.normal && !m.glow && m.color[3] === 1 && !KEEP.test(m.name)) {
    const [name, rough, metal] = PAINT[m.metal >= .3 ? 2 : m.rough < .6 ? 1 : 0];
    let i = materials.findIndex(o => o.name === name);
    if (i < 0) i = materials.push({name, color: [1, 1, 1, 1], rough, metal, vertexColor: true}) - 1;
    entry = {index: i, tint: m.color.slice(0, 3).map(v => Math.round(255 * Math.sqrt(v)))};
  } else materials.push(m);
  made.set(key, entry);
  return entry;
}

// ---------------------------------------------------------------- batches
const th = ALIGN.deg * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
const batches = new Map(), bounds = new Map();
function batch(o, key) {
  let b = batches.get(key)?.at(-1);
  if (!b || b.count >= 65000) {
    b = {...o, count: 0, q: [[], [], []], n: [[], []], uv: [[], []], l: [[], [], []], c: [[], [], []], idx: [], seen: new Map()};
    if (batches.has(key)) batches.get(key).push(b); else batches.set(key, [b]);
  }
  return b;
}
const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / s, v = z / s; if (y < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]; return [Math.round((u + 1) * 127), Math.round((v + 1) * 127)]; };
let inTriangles = 0, tiny = 0;
const load2 = new Map(), heavy = k => load2.get(k) > SPLIT;
for (const o of scene.objects) { o.group = groupOf(o.path); if (o.mat !== -2) { const k = o.group + '|' + material(o.mat).index; load2.set(k, (load2.get(k) || 0) + o.i); } }
// solid objects first, so that the collider of a part is the beginning of its index list
for (const o of [...scene.objects].sort((a, b) => b.solid - a.solid)) {
  const group = o.group, hidden = o.mat === -2, s = o.mat >= 0 && o.mat < 100000 ? scene.materials[o.mat] : null;
  const f = new Float32Array(bin.buffer.slice(bin.byteOffset + o.off, bin.byteOffset + o.off + o.v * 44)), u8 = new Uint8Array(f.buffer), ids = new Int32Array(bin.buffer.slice(bin.byteOffset + o.off + o.v * 44, bin.byteOffset + o.off + o.v * 44 + o.i * 4));
  const P = new Float64Array(o.v * 3), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < o.v; i++) {
    const k = i * 11, a = f[k] - ALIGN.x, b = f[k + 2] - ALIGN.z, p = [cs * a + sn * b, f[k + 1] + ALIGN.y, -sn * a + cs * b];
    for (let j = 0; j < 3; j++) { P[3 * i + j] = p[j]; lo[j] = Math.min(lo[j], p[j]); hi[j] = Math.max(hi[j], p[j]); }
  }
  const land = group.startsWith('Landscape/'), size = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const small = !hidden && size < SMALL && !/Trees|District/.test(group), wide = land && Math.max(hi[0] - lo[0], hi[2] - lo[2]) > CELL * .75;
  const ground = s?.shader === 'Campus/GroundBlend', blind = s?.shader === 'Campus/WindowBlind', st = s?.st || [1, 1, 0, 0];
  if (!land && !hidden) { const b = bounds.get(group) || bounds.set(group, []).get(group); b.push([P, lo, hi]); }
  // texture coordinates only matter up to whole repeats: start each object near zero
  let u0 = Infinity, v0 = Infinity;
  for (let i = 0; i < o.v; i++) { u0 = Math.min(u0, f[i * 11 + 6] * st[0] + st[2]); v0 = Math.min(v0, f[i * 11 + 7] * st[1] + st[3]); }
  u0 = Math.floor(u0); v0 = Math.floor(v0);
  for (let t = 0; t < o.i; t += 3) {
    inTriangles++;
    const tri = [ids[t], ids[t + 1], ids[t + 2]];
    const cx = wide ? (P[3 * tri[0]] + P[3 * tri[1]] + P[3 * tri[2]]) / 3 : (lo[0] + hi[0]) / 2, cz = wide ? (P[3 * tri[0] + 2] + P[3 * tri[1] + 2] + P[3 * tri[2] + 2]) / 3 : (lo[2] + hi[2]) / 2;
    const g = tri.map(i => [0, 1, 2].map(j => Math.round(P[3 * i + j] / STEP[j])));
    if ([[0, 1], [1, 2], [0, 2]].some(([a, b]) => g[a][0] === g[b][0] && g[a][1] === g[b][1] && g[a][2] === g[b][2])) { tiny++; continue; }
    const flat = blind && Math.abs(f[tri[0] * 11 + 4]) > .35;
    const look = hidden ? {index: -1} : material(o.mat, flat ? 'flat' : ''), tile = land && (hidden || heavy(group + '|' + look.index));
    const b = batch({group, mat: look.index, small, hidden}, [group, look.index, small, tile ? Math.floor(cx / CELL) + ',' + Math.floor(cz / CELL) : ''].join('|'));
    const m = hidden ? {} : materials[b.mat], uses = m.texture || m.normal;
    for (let c = 0; c < 3; c++) {
      const i = tri[c], k = i * 11, nx = f[k + 3], nz = f[k + 5], n = oct(cs * nx + sn * nz, f[k + 4], -sn * nx + cs * nz);
      const uv = uses ? [f[k + 6] * st[0] + st[2] - u0, f[k + 7] * st[1] + st[3] - v0].map(v => Math.round(v * 2048)) : [0, 0];
      const l = o.light >= 0 ? [f[k + 8], f[k + 9]].map(v => Math.round(Math.max(0, Math.min(1, v)) * 8191) * 8) : [0, 0];
      l.push(o.light >= 0 ? o.light : 7);
      let col = look.tint || [255, 255, 255];
      if (m.vertexColor && !look.tint) { col = [u8[k * 4 + 40], u8[k * 4 + 41], u8[k * 4 + 42]]; if (ground) { const w = col[0] / 255; col = s.soilTint.map(e => 255 * (e + (1 - e) * w) / s.gain); } col = col.map(v => Math.round(Math.sqrt(v / 255) * 255)); }
      const id = g[c].join() + ',' + (hidden ? '' : n + ',' + uv + ',' + l + ',' + col);
      let j = b.seen.get(id);
      if (j === undefined) {
        j = b.count++; b.seen.set(id, j);
        for (let a = 0; a < 3; a++) { b.q[a].push(g[c][a]); b.c[a].push(col[a]); }
        for (let a = 0; a < 2; a++) { b.n[a].push(n[a]); b.uv[a].push(uv[a]); b.l[a].push(l[a]); }
        b.l[2].push(l[2]);
      }
      b.idx.push(j);
      if (o.solid) b.solid = b.idx.length;
    }
  }
}

// ---------------------------------------------------------------- streams
const parts = [], chunks = []; let bytes = 0, triangles = 0, vertices = 0;
const order = g => ['Landmarks', 'Buildings', 'Landscape'].indexOf(g.split('/')[0]);
for (const b of [...batches.values()].flat().sort((a, c) => order(a.group) - order(c.group) || a.group.localeCompare(c.group, 'ja') || a.mat - c.mat)) {
  if (!b.idx.length) continue;
  const min = a => a.reduce((p, v) => Math.min(p, v), Infinity), max = a => a.reduce((p, v) => Math.max(p, v), -Infinity), lo = b.q.map(min), span = Math.max(...b.q.map((a, i) => max(a) - lo[i]));
  let scale = 1; while (span / scale > 65535) scale *= 2;
  const base = lo.map(v => Math.floor(v / scale) * scale), m = b.hidden ? {} : materials[b.mat];
  const p = {group: b.group, name: b.hidden ? 'Collision' : m.name, mat: b.mat, offset: bytes, count: b.count, indices: b.idx.length, origin: base.map((v, i) => +(v * STEP[i]).toFixed(6))};
  if (scale > 1) p.scale = scale;
  b.q.forEach((a, i) => bytes += writeRun(chunks, a.map(v => Math.round((v - base[i]) / scale)), true));
  b.n.forEach(a => bytes += writeRun(chunks, a, false));
  if (m.texture || m.normal) {
    const o = b.uv.map(min), k = b.uv.map((a, i) => Math.max(1, Math.ceil((max(a) - o[i]) / 65535)));
    p.uv = [o[0] / 2048, o[1] / 2048, k[0] / 2048, k[1] / 2048];
    b.uv.forEach((a, i) => bytes += writeRun(chunks, a.map(v => Math.round((v - o[i]) / k[i])), true));
  }
  if (!b.hidden && b.l[2].some(v => v < 7)) { p.light = true; b.l.forEach((a, i) => bytes += writeRun(chunks, a, i < 2)); }
  if (m.vertexColor) { p.color = true; b.c.forEach(a => bytes += writeRun(chunks, a, false)); }
  bytes += writeIndex(chunks, b.idx);
  if (b.solid) p.solid = b.solid;
  if (b.small) p.far = SMALL_FAR;
  if (b.small || b.group === 'Landscape/Trees' || m.leaf) p.walk = false;
  parts.push(p); triangles += b.idx.length / 3; vertices += b.count;
}

// ---------------------------------------------------------------- where the buildings are
const extent = group => {
  const all = bounds.get(group), lo = Math.min(...all.map(b => b[1][1])), hi = Math.max(...all.map(b => b[2][1])), cut = lo + .45 * (hi - lo), b = [1e9, -1e9, 1e9, -1e9];
  for (const [P] of all) for (let i = 0; i < P.length; i += 3) if (P[i + 1] > cut) { b[0] = Math.min(b[0], P[i]); b[1] = Math.max(b[1], P[i]); b[2] = Math.min(b[2], P[i + 2]); b[3] = Math.max(b[3], P[i + 2]); }
  return {x: +((b[0] + b[1]) / 2).toFixed(1), z: +((b[2] + b[3]) / 2).toFixed(1), w: +(b[1] - b[0]).toFixed(1), d: +(b[3] - b[2]).toFixed(1), top: +hi.toFixed(1)};
};
for (const f of fs.readdirSync(OUT)) if (/^(map\d+\.png|[tn]\d+\.(jpg|png)|light\d+\.(jpg|bytes))(\.meta)?$/.test(f)) fs.rmSync(OUT + f);
for (const f of usedTextures) save(OUT + f, fs.readFileSync(`${src}/tex/${f}`));
for (const f of usedNormals) save(OUT + f.replace('t', 'n'), fs.readFileSync(`${src}/tex/${f}`));
const lights = scene.lights.map((f, i) => { save(`${OUT}light${i}.bytes`, fs.readFileSync(`${src}/light/${f}`)); return `light${i}.bytes`; });
save(OUT + 'Geometry.bytes', Buffer.concat(chunks));
// The centre line of one track: the two longest rails that run closest to each other.
function track() {
  const o = scene.objects.find(o => /CampusRailway\/Railway_SignMetal$/.test(o.path)), P = [], root = [], at = i => root[i] === i ? i : root[i] = at(root[i]), seen = new Map(), node = [];
  for (let i = 0; i < o.v; i++) {
    const k = o.off + i * 44, a = bin.readFloatLE(k) - ALIGN.x, b = bin.readFloatLE(k + 8) - ALIGN.z, p = [cs * a + sn * b, bin.readFloatLE(k + 4) + ALIGN.y, -sn * a + cs * b], id = p.map(v => Math.round(v * 100)).join();
    if (!seen.has(id)) { seen.set(id, root.length); root.push(root.length); }
    P.push(p); node.push(seen.get(id));
  }
  for (let t = 0; t < o.i; t += 3) { const [a, b, c] = [0, 1, 2].map(j => at(node[bin.readInt32LE(o.off + o.v * 44 + 4 * (t + j))])); root[b] = a; root[at(c)] = at(a); }
  const rails = Map.groupBy(P.keys(), i => at(node[i])).values().map(ids => ids.map(i => P[i]).sort((a, b) => a[0] - b[0])).filter(r => r.at(-1)[0] - r[0][0] > 380).toArray();
  const near = (r, x) => { const c = r.filter(p => Math.abs(p[0] - x) < 2.5), n = c.length; return n ? [c.reduce((s, p) => s + p[2], 0) / n, Math.max(...c.map(p => p[1])), c.reduce((s, p) => s + p[0], 0) / n] : null; };
  let best = null;
  for (const a of rails) for (const b of rails) { if (a === b) continue; const d = Math.abs(near(a, 0)[0] - near(b, 0)[0]); if (!best || d < best[0]) best = [d, a, b]; }
  const line = [];
  for (let x = -284; x <= 105; x += 3) { const a = near(best[1], x), b = near(best[2], x); if (a && b) line.push([+((a[2] + b[2]) / 2).toFixed(2), +((a[1] + b[1]) / 2).toFixed(3), +((a[0] + b[0]) / 2).toFixed(2)]); }
  return line;
}
const layout = {parts, materials, lights, daylight: [107, 110, 114], rails: track()};
save(OUT + 'Layout.json', JSON.stringify(layout));
const cells = floors(load());
const place = (name, group) => {
  const e = extent(group), ring = [];
  for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI; ring.push(floorAt(cells, e.x + Math.cos(a) * (e.w / 2 + 5), e.z + Math.sin(a) * (e.d / 2 + 5), -25)); }
  const y = ring.sort((a, b) => a - b)[24];
  return {name, x: e.x, y: +y.toFixed(1), z: e.z, height: +(e.top - y).toFixed(1), w: e.w, d: e.d};
};
layout.marks = LANDMARKS.map(([n]) => place(n, 'Landmarks/' + n));
layout.buildings = [...layout.marks, ...BUILDINGS.map(([n]) => place(n, 'Buildings/' + n))];
save(OUT + 'Layout.json', JSON.stringify(layout));
console.log(`${scene.objects.length} objects -> ${parts.length} parts, ${triangles} triangles (${inTriangles} in, ${tiny} below 4 mm), ${vertices} vertices, ${(bytes / 1e6).toFixed(1)} MB, ${materials.length} materials, ${usedTextures.size} textures, ${usedNormals.size} normal maps`);
for (const b of layout.buildings) console.log(' ', b.name, b.x, b.y, b.z, 'h', b.height, b.w + 'x' + b.d);
