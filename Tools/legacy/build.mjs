// SUPERSEDED: this built the OSM/PLATEAU campus of early December 2026. Running it overwrites the data of
// Tools/campus.mjs in Assets/Resources/Ookayama with a format that the current loader cannot read.
// Builds Assets/Resources/Ookayama/{Geometry.bytes,Layout.json,Life.json,Deck.json,CampusMap.bytes}.
// Run from the project root with Node 22+:  node Tools/legacy/build.mjs && node Tools/verify.mjs
//
// Sources
//  - Tools/legacy/data/terrain.*        GSI DEM5A ground surface (Tools/legacy/fetch.mjs)
//  - Tools/legacy/data/osm.json         roads, rails, land cover, campus boundary (Tools/legacy/fetch.mjs)
//  - Tools/legacy/data/plateau-heights  district footprints with PLATEAU heights
//  - Tools/legacy/buildings.mjs         campus buildings that the V0.2 scene lacked
//  - git LEGACY                  the hand-made V0.2 scene: landmarks, detailed buildings,
//                                gate, West 8 stairs, cherry decks, trees. It was modelled on a
//                                flat ground; here every piece is moved onto the real terrain.
// The script never reads its own output, so it can be run any number of times.
import fs from 'node:fs';
// Box Drive briefly locks files it is uploading: retry for a while.
function save(file, data) {
  for (let k = 0; ; k++) {
    try { return fs.writeFileSync(file, data); } catch (e) {
      if (k > 40 || !['UNKNOWN', 'EBUSY', 'EPERM'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500);
    }
  }
}
import {execSync} from 'node:child_process';
import * as T from '../vendor/three.module.min.js';
import {loadTerrain, drapeTriangle, GRID, X0, Z0, NX, NZ} from './terrain.mjs';
import {NEW_BUILDINGS, STYLES, RENAME, DEFAULT_STYLE} from './buildings.mjs';
import {facadeBuilding} from './facade.mjs';

const LEGACY = '5345be7';
const OUT = 'Assets/Resources/Ookayama/';
const git = f => execSync(`git show ${LEGACY}:${f}`, {maxBuffer: 1 << 30});
const legacyGeo = git(OUT + 'Geometry.bytes');
const legacy = JSON.parse(git(OUT + 'Layout.json').toString('utf8'));
const legacyLife = JSON.parse(git(OUT + 'Life.json').toString('utf8'));
const legacyDeck = JSON.parse(git(OUT + 'Deck.json').toString('utf8'));
const osm = JSON.parse(fs.readFileSync('Tools/legacy/data/osm.json', 'utf8'));
const heights = JSON.parse(fs.readFileSync('Tools/legacy/data/plateau-heights.json', 'utf8'));
const {S} = loadTerrain();

// ---------------------------------------------------------------- output
const parts = [], buf = [];
let bytes = 0;
const materials = legacy.materials.map(m => ({...m}));
const legacyCount = materials.length;
function material(hex, name = hex, extra = {}) {
  if (!/^[0-9a-f]{6}$/.test(hex)) throw Error('bad colour ' + hex + ' for ' + name);
  const color = [...new T.Color('#' + hex).toArray(), 1];
  let i = materials.findIndex((m, k) => k >= legacyCount && m.name === name && m.color.every((c, j) => Math.abs(c - color[j]) < 1e-6));
  if (i < 0) i = materials.push({name, color, rough: .8, ...extra}) - 1;
  return i;
}
function mesh(group, name, mat, v, uv = [], n = [], solid = false, origin = [0, 0, 0]) {
  if (!v.length) return;
  const a = Float32Array.from(v);
  if (a.length % 9 || !a.every(Number.isFinite)) throw Error('bad mesh ' + group + '/' + name);
  parts.push({group, name, mat, offset: bytes, count: a.length / 3, uv: !!uv.length, normals: !!n.length, solid, origin});
  for (const arr of [a, uv, n]) if (arr.length) { const b = Buffer.from(Float32Array.from(arr).buffer); buf.push(b); bytes += b.length; }
}
const batches = new Map();
function batch(group, hex, name = hex, solid = false) {
  const key = group + '|' + name + '|' + hex;
  if (!batches.has(key)) batches.set(key, {group, hex, name, solid, v: []});
  return batches.get(key).v;
}

// ---------------------------------------------------------------- legacy reading
function readPart(p, src = legacyGeo) {
  let o = src.byteOffset + p.offset;
  const take = n => { const a = new Float32Array(src.buffer.slice(o, o + n * 4)); o += n * 4; return a; };
  const v = take(p.count * 3), uv = p.uv ? take(p.count * 2) : null, n = p.normals ? take(p.count * 3) : null;
  return {v, uv, n};
}

// Old ground (the surface people walked on in V0.2), rasterised at 2 m.
const G = 2, GX = 620, GZ = 640, GW = 1240 / G + 1, GH = 1300 / G + 1;
const oldGround = new Float32Array(GW * GH).fill(-Infinity);
const groundParts = new Set(['Landscape/Ground', 'Landscape/Campus', 'Landscape/Lawn relief']);
function rasterise(tri, cell, w, h, ox, oz, fn) {
  const [ax, az, bx, bz, cx, cz] = tri;
  const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) + ox) / cell)), i1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx, cx) + ox) / cell));
  const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) + oz) / cell)), j1 = Math.min(h - 1, Math.ceil((Math.max(az, bz, cz) + oz) / cell));
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * cell - ox, z = j * cell - oz;
    const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
    if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) fn(j * w + i, l1, l2, l3);
  }
}
for (const p of legacy.parts) if (groundParts.has(p.group)) {
  const {v} = readPart(p), [ox, oy, oz] = p.origin;
  for (let k = 0; k < v.length; k += 9) {
    const ys = [v[k + 1] + oy, v[k + 4] + oy, v[k + 7] + oy];
    rasterise([v[k] + ox, v[k + 2] + oz, v[k + 3] + ox, v[k + 5] + oz, v[k + 6] + ox, v[k + 8] + oz], G, GW, GH, GX, GZ,
      (c, a, b, e) => { const y = a * ys[0] + b * ys[1] + e * ys[2]; if (y > oldGround[c]) oldGround[c] = y; });
  }
}
const oldAt = (x, z) => {
  const i = Math.round((x + GX) / G), j = Math.round((z + GZ) / G);
  const y = i >= 0 && j >= 0 && i < GW && j < GH ? oldGround[j * GW + i] : -Infinity;
  return Number.isFinite(y) ? y : 0;
};
// Vertical move from the old flat ground to the real terrain, smoothed over `r` metres so
// that small steps of the old model do not tear the pieces lying across them.
function makeField(r) {
  const step = 2, w = 1240 / step + 1, h = 1300 / step + 1, f = new Float32Array(w * h), tmp = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i * step - 620, z = j * step - 640; f[j * w + i] = S(x, z) - oldAt(x, z); }
  const k = Math.round(r / step);
  for (let pass = 0; pass < 2; pass++) {
    const [src, dst, di, dj] = pass ? [tmp, f, 0, 1] : [f, tmp, 1, 0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let s = 0, n = 0;
      for (let t = -k; t <= k; t++) { const a = i + t * di, b = j + t * dj; if (a >= 0 && b >= 0 && a < w && b < h) { s += src[b * w + a]; n++; } }
      dst[j * w + i] = s / n;
    }
  }
  return (x, z) => {
    const fx = Math.max(0, Math.min(w - 1.001, (x + 620) / step)), fz = Math.max(0, Math.min(h - 1.001, (z + 640) / step));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = (a, b) => f[b * w + a];
    return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
  };
}
const lift = makeField(3), liftTree = makeField(7);

// ---------------------------------------------------------------- legacy buildings
// Footprint mask at 1 m: which building or landmark owns each cell.
const M = 1, MW = 1241, MH = 1301, MX = 620, MZ = 640;
const mask = new Int16Array(MW * MH).fill(-1);
const owners = [];   // {key, landmark, cells: []}
const ownerOf = new Map();
const dropGroups = new Set(['Landscape/Ground', 'Landscape/Campus', 'Landscape/Gardens', 'Landscape/Paths', 'Landscape/District',
  'Landscape/Lawn relief', 'Landscape/Railway piers']);
const dropNames = new Set(['Campus lane detail', 'Granite curb detail', 'Grass bank detail', '73797b detail']);
const keepAll = legacy.parts.filter(p => !dropGroups.has(p.group) && !(p.group === 'Landscape/District streets' && dropNames.has(p.name)));
// Plain V0.2 extrusions are rebuilt by Tools/legacy/facade.mjs; hand-detailed buildings are kept.
const PLAIN = new Set(['Facade', 'Roof', 'Windows', 'Louvres detail', 'Titanium detail', 'Porcelain detail']);
const groupNames = new Map();
for (const p of legacy.parts) if (p.group.startsWith('Buildings/')) { if (!groupNames.has(p.group)) groupNames.set(p.group, []); groupNames.get(p.group).push(p.name); }
const baseName = g => g.slice(10).replace(/ \d+$/, '');
const rebuild = new Set([...groupNames].filter(([g, names]) => names.every(n => PLAIN.has(n)) && !/Annex 102$/.test(g)).map(([g]) => g));
const keep = keepAll.filter(p => !rebuild.has(p.group));
function ownerKey(group) { return group === 'Landscape/Green Hill' ? 'Landmarks/大岡山図書館' : group; }
for (const p of keepAll) {
  const key = ownerKey(p.group), landmark = key.startsWith('Landmarks/');
  if (!landmark && !key.startsWith('Buildings/')) continue;
  // Footprints: roofs of extruded buildings, any upward face of the landmarks.
  if (!landmark && p.name !== 'Roof' && !(key === 'Buildings/Annex 102' && p.solid)) continue;
  if (!ownerOf.has(key)) ownerOf.set(key, owners.push({key, landmark}) - 1);
  const id = ownerOf.get(key), {v, n} = readPart(p), [ox, , oz] = p.origin;
  for (let k = 0; k < v.length; k += 9) {
    const ax = v[k] + ox, az = v[k + 2] + oz, bx = v[k + 3] + ox, bz = v[k + 5] + oz, cx = v[k + 6] + ox, cz = v[k + 8] + oz;
    const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(area) < .02) continue;
    rasterise([ax, az, bx, bz, cx, cz], M, MW, MH, MX, MZ, c => { if (mask[c] < 0) mask[c] = id; });
  }
}
const at = (x, z) => { const i = Math.round(x + MX), j = Math.round(z + MZ); return i >= 0 && j >= 0 && i < MW && j < MH ? mask[j * MW + i] : -1; };
// Each building moves rigidly by the terrain change along its outline (70th percentile:
// the uphill side keeps its entrance at grade, a plinth fills the downhill side).
for (const o of owners) o.samples = [];
for (let j = 1; j < MH - 1; j++) for (let i = 1; i < MW - 1; i++) {
  const id = mask[j * MW + i];
  if (id < 0) continue;
  if (mask[j * MW + i - 1] !== id || mask[j * MW + i + 1] !== id || mask[(j - 1) * MW + i] !== id || mask[(j + 1) * MW + i] !== id) {
    const x = i - MX, z = j - MZ;
    // sample just outside the edge, where people actually stand
    let best = 0;
    for (const [dx, dz] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) if (at(x + dx, z + dz) !== id) best = lift(x + dx, z + dz);
    owners[id].samples.push(best);
  }
}
const OVERRIDE = {
  // The DEM inside Honkan is interpolated from its sunken courtyards; its entrance faces the promenade.
  'Landmarks/本館': o => lift(90, -48),
};
for (const o of owners) {
  const s = o.samples.sort((a, b) => a - b);
  o.dy = OVERRIDE[o.key] ? OVERRIDE[o.key](o) : s.length ? s[Math.floor(s.length * .7)] : 0;
}
// Dilated mask so that fins, balconies and canopies follow their building.
const near = Int16Array.from(mask);
for (let pass = 0; pass < 3; pass++) {
  const src = Int16Array.from(near);
  for (let j = 1; j < MH - 1; j++) for (let i = 1; i < MW - 1; i++) if (src[j * MW + i] < 0) {
    for (const d of [-1, 1, -MW, MW]) if (src[j * MW + i + d] >= 0) { near[j * MW + i] = src[j * MW + i + d]; break; }
  }
}
const nearAt = (x, z) => { const i = Math.round(x + MX), j = Math.round(z + MZ); return i >= 0 && j >= 0 && i < MW && j < MH ? near[j * MW + i] : -1; };

// Split triangles longer than `max` so that the vertex-wise lift follows the slope.
function subdivide(v, uv, n, max) {
  const V = [], U = [], N = [];
  const mid = (arr, d, a, b) => Array.from({length: d}, (_, k) => (arr[a * d + k] + arr[b * d + k]) / 2);
  function go(tri, depth) {
    const P = i => tri.v.slice(i * 3, i * 3 + 3), len = (a, b) => Math.hypot(P(a)[0] - P(b)[0], P(a)[2] - P(b)[2]);
    const e = [len(0, 1), len(1, 2), len(2, 0)], m = Math.max(...e);
    if (m <= max || depth > 8) { V.push(...tri.v); if (tri.uv) U.push(...tri.uv); if (tri.n) N.push(...tri.n); return; }
    const k = e.indexOf(m), a = k, b = (k + 1) % 3, c = (k + 2) % 3;
    const pick = (arr, d, ids) => ids.flatMap(i => Array.isArray(i) ? i : Array.from(arr.slice(i * d, i * d + d)));
    const split = (arr, d) => arr && {m: mid(arr, d, a, b)};
    const sv = split(tri.v, 3), su = split(tri.uv, 2), sn = split(tri.n, 3);
    for (const ids of [[a, 'm', c], ['m', b, c]]) go({
      v: pick(tri.v, 3, ids.map(i => i === 'm' ? sv.m : i)),
      uv: tri.uv && pick(tri.uv, 2, ids.map(i => i === 'm' ? su.m : i)),
      n: tri.n && pick(tri.n, 3, ids.map(i => i === 'm' ? sn.m : i)),
    }, depth + 1);
  }
  for (let t = 0; t < v.length / 9; t++) go({v: Array.from(v.slice(t * 9, t * 9 + 9)), uv: uv && Array.from(uv.slice(t * 6, t * 6 + 6)), n: n && Array.from(n.slice(t * 9, t * 9 + 9))}, 0);
  return {v: Float32Array.from(V), uv: uv && Float32Array.from(U), n: n && Float32Array.from(N)};
}

const TREE_GROUPS = new Set(['Landscape/Trees', 'Landscape/December Trees']);
const TREE_NAMES = new Set(['Street bark detail', 'Evergreen detail', 'Canopy detail', 'Leaf tips detail']);
const marks = [];
const footprintEdges = new Map(); // building key -> bottom edges (world) for plinths
for (const p of keep) {
  let {v, uv, n} = readPart(p);
  const key = ownerKey(p.group), own = ownerOf.has(key) ? owners[ownerOf.get(key)] : null;
  const origin = [...p.origin];
  if (own && (key.startsWith('Landmarks/') || p.group.startsWith('Buildings/'))) {
    // Rigid move of the group; triangles that physically sit on another building follow that one.
    origin[1] += own.dy;
    if (p.group.startsWith('Buildings/')) {
      const kept = [];
      for (let k = 0; k < v.length; k += 9) {
        const cx = (v[k] + v[k + 3] + v[k + 6]) / 3 + origin[0], cz = (v[k + 2] + v[k + 5] + v[k + 8]) / 3 + origin[2];
        const id = nearAt(cx, cz);
        if (id >= 0 && owners[id] !== own) {
          if (rebuild.has(owners[id].key)) continue; // generic kit left on a rebuilt building
          for (let q = 1; q < 9; q += 3) v[k + q] += owners[id].dy - own.dy;
        }
        kept.push(...v.subarray(k, k + 9));
      }
      if (kept.length !== v.length) { if (uv || n) throw Error('cannot filter textured part ' + p.group); v = Float32Array.from(kept); }
      if (!v.length) continue;
    }
    if (p.name === 'Facade' && p.group.startsWith('Buildings/')) {
      let lo = Infinity; for (let k = 1; k < v.length; k += 3) lo = Math.min(lo, v[k]);
      const edges = footprintEdges.get(key) || [];
      for (let k = 0; k < v.length; k += 9) {
        const low = [0, 1, 2].filter(q => Math.abs(v[k + q * 3 + 1] - lo) < .06);
        if (low.length === 2) {
          const [a, b] = low.map(q => [v[k + q * 3] + origin[0], lo + origin[1], v[k + q * 3 + 2] + origin[2]]);
          edges.push([a, b]);
        }
      }
      footprintEdges.set(key, edges);
    }
  } else {
    if (p.group === 'Landscape/Academic facades') {
      // V0.2 parapets and roof kit of the plain buildings; the rebuilt ones bring their own.
      const kept = [];
      for (let k = 0; k < v.length; k += 9) {
        const id = nearAt((v[k] + v[k + 3] + v[k + 6]) / 3 + origin[0], (v[k + 2] + v[k + 5] + v[k + 8]) / 3 + origin[2]);
        if (id < 0 || !rebuild.has(owners[id].key)) kept.push(...v.subarray(k, k + 9));
      }
      v = Float32Array.from(kept);
      if (!v.length) continue;
    }
    const tree = TREE_GROUPS.has(p.group) || TREE_NAMES.has(p.name);
    if (!tree) ({v, uv, n} = subdivide(v, uv, n, 4));
    for (let k = 0; k < v.length; k += 9) {
      const cx = (v[k] + v[k + 3] + v[k + 6]) / 3 + origin[0], cz = (v[k + 2] + v[k + 5] + v[k + 8]) / 3 + origin[2];
      const top = Math.max(v[k + 1], v[k + 4], v[k + 7]) + origin[1], id = tree ? -1 : nearAt(cx, cz);
      if (id >= 0 && top - oldAt(cx, cz) > 2) { for (let q = 1; q < 9; q += 3) v[k + q] += owners[id].dy; continue; }
      for (let q = 0; q < 9; q += 3) v[k + q + 1] += (tree ? liftTree : lift)(v[k + q] + origin[0], v[k + q + 2] + origin[2]);
    }
  }
  mesh(p.group, p.name, p.mat, v, uv || [], n || [], p.solid, origin);
}
for (const m of legacy.marks) {
  const o = owners[ownerOf.get('Landmarks/' + m.name)];
  marks.push({...m, y: +(0.14 + o.dy).toFixed(3)});
}
console.table(owners.filter(o => o.landmark || /西8|北[123]|本館|西1号|百年|南[78]/.test(o.key)).map(o => ({key: o.key, dy: o.dy.toFixed(2)})));

// Plinths under buildings that now stand on a slope.
for (const [key, edges] of footprintEdges) {
  const out = batch('Landscape/Plinths', '8d8a82', 'Plinth', true);
  for (const [a, b] of edges) {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]), steps = Math.max(1, Math.ceil(len / 4));
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps, t1 = (s + 1) / steps, P = t => [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t];
      const [x0, z0] = P(t0), [x1, z1] = P(t1), top = a[1] + .02;
      const g0 = S(x0, z0) - .4, g1 = S(x1, z1) - .4;
      if (Math.min(g0, g1) >= top - .05) continue;
      out.push(x0, top, z0, x1, top, z1, x1, Math.min(g1, top), z1, x0, top, z0, x1, Math.min(g1, top), z1, x0, Math.min(g0, top), z0);
    }
  }
}

// ---------------------------------------------------------------- terrain
{
  const v = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * GRID, z = Z0 + j * GRID, X = x + GRID, Z = z + GRID;
    v.push(x, S(x, z), z, X, S(X, z), z, X, S(X, Z), Z, x, S(x, z), z, X, S(X, Z), Z, x, S(x, Z), Z);
  }
  mesh('Landscape/Terrain', 'Terrain', material('c3c2b4', 'Urban ground'), v, [], [], true);
}

// ---------------------------------------------------------------- draped overlays
function drape(out, tris, off) {
  for (let k = 0; k < tris.length; k += 6) drapeTriangle(tris[k], tris[k + 1], tris[k + 2], tris[k + 3], tris[k + 4], tris[k + 5],
    (a, b, c) => out.push(a[0], S(a[0], a[1]) + off, a[1], b[0], S(b[0], b[1]) + off, b[1], c[0], S(c[0], c[1]) + off, c[1]));
}
function polygonTris(p, holes = []) {
  const pts = q => { const a = []; for (let i = 0; i + 1 < q.length; i += 2) a.push(new T.Vector2(q[i], q[i + 1])); if (a.length > 2 && a[0].equals(a.at(-1))) a.pop(); return a; };
  const outer = pts(p), inner = holes.map(pts);
  if (outer.length < 3) return [];
  const all = [outer, ...inner].flat(), out = [];
  for (const f of T.ShapeUtils.triangulateShape(outer, inner)) for (const i of f) out.push(all[i].x, all[i].y);
  return out;
}
function strip(p, width, round = true) {
  const out = [], w = width / 2;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], len = Math.hypot(bx - ax, bz - az);
    if (len < .01) continue;
    const nx = -(bz - az) / len * w, nz = (bx - ax) / len * w;
    out.push(ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax + nx, az + nz, bx - nx, bz - nz, ax - nx, az - nz);
  }
  if (round) for (let i = 2; i + 2 < p.length; i += 2) {
    const a1 = Math.atan2(p[i + 1] - p[i - 1], p[i] - p[i - 2]), a2 = Math.atan2(p[i + 3] - p[i + 1], p[i + 2] - p[i]);
    let turn = Math.abs(a2 - a1); if (turn > Math.PI) turn = 2 * Math.PI - turn;
    if (turn < .12) continue;
    const N = 6;
    for (let k = 0; k < N; k++) {
      const a = k / N * 2 * Math.PI, b = (k + 1) / N * 2 * Math.PI;
      out.push(p[i], p[i + 1], p[i] + w * Math.cos(a), p[i + 1] + w * Math.sin(a), p[i] + w * Math.cos(b), p[i + 1] + w * Math.sin(b));
    }
  }
  return out;
}
const inside = (x, z) => x > -620 && x < 620 && z > -620 && z < 660;
// Multipolygon members arrive as open pieces: join them into closed rings.
function assemble(list) {
  const out = [], byRel = new Map();
  for (const w of list) {
    if (!w.role) { out.push(w); continue; }
    const k = w.id + '|' + (w.role === 'inner' ? 'inner' : 'outer');
    if (!byRel.has(k)) byRel.set(k, []);
    byRel.get(k).push(w);
  }
  const same = (p, i, q, j) => Math.abs(p[i] - q[j]) < .02 && Math.abs(p[i + 1] - q[j + 1]) < .02;
  for (const pieces of byRel.values()) {
    const left = pieces.map(w => w.p.slice());
    while (left.length) {
      let ring = left.shift();
      for (let grown = true; grown && !same(ring, 0, ring, ring.length - 2);) {
        grown = false;
        for (let k = 0; k < left.length; k++) {
          const q = left[k], e = ring.length - 2, rev = a => { const r = []; for (let i = a.length - 2; i >= 0; i -= 2) r.push(a[i], a[i + 1]); return r; };
          if (same(ring, e, q, 0)) ring = ring.concat(q.slice(2));
          else if (same(ring, e, q, q.length - 2)) ring = ring.concat(rev(q).slice(2));
          else if (same(ring, 0, q, q.length - 2)) ring = q.concat(ring.slice(2));
          else if (same(ring, 0, q, 0)) ring = rev(q).concat(ring.slice(2));
          else continue;
          left.splice(k, 1); grown = true; break;
        }
      }
      if (same(ring, 0, ring, ring.length - 2)) out.push({...pieces[0], p: ring, role: pieces[0].role === 'inner' ? 'inner' : 'outer'});
    }
  }
  return out;
}
const areaOf = p => { let a = 0; for (let i = 0; i + 3 < p.length; i += 2) a += p[i] * p[i + 3] - p[i + 2] * p[i + 1]; return Math.abs(a / 2); };
const ways = assemble(osm.ways).filter(w => {
  // Areas must be closed rings.
  const isArea = !w.t.highway && !w.t.railway || w.t.area === 'yes';
  if (isArea && !(w.p.length >= 8 && w.p[0] === w.p.at(-2) && w.p[1] === w.p.at(-1)) && !w.role) return false;
  for (let i = 0; i < w.p.length; i += 2) if (inside(w.p[i], w.p[i + 1])) return true;
  return false;
});
const holesOf = w => ways.filter(h => h.role === 'inner' && h.id === w.id).map(h => h.p);

// Campus ground and land cover
for (const w of ways) if (w.t.amenity === 'university' && w.role !== 'inner')
  drape(batch('Landscape/Ground cover', 'bfcca3', 'Campus ground'), polygonTris(w.p, holesOf(w)), .03);
const COVER = [
  [t => t.amenity === 'parking', '9fa19d', 'Parking', .04],
  [t => t.landuse === 'cemetery', 'a9ab9a', 'Cemetery', .04],
  [t => t.leisure === 'playground', 'd8caa5', 'Playground', .045],
  [t => t.landuse === 'grass' || t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'recreation_ground', '8eb76a', 'Grass', .05],
  [t => ['wood', 'scrub', 'shrubbery'].includes(t.natural) || t.landuse === 'forest', '5f8f5b', 'Woodland', .055],
  [t => t.leisure === 'pitch' && t.sport === 'tennis', '6ba89b', 'Tennis court', .06],
  [t => t.leisure === 'pitch', 'a0b977', 'Pitch', .06],
  [t => t.leisure === 'track', 'b56a52', 'Running track', .058],
  [t => t.natural === 'water' || t.leisure === 'swimming_pool', '69aabe', 'Water', .065],
  [t => t.highway === 'pedestrian' && t.area === 'yes', 'e2d6c3', 'Plaza', .075],
];
for (const w of ways) {
  const c = COVER.find(([f]) => f(w.t));
  if (c && w.role !== 'inner' && !(w.t.layer > 0) && !w.t.building) drape(batch('Landscape/Ground cover', c[1], c[2]), polygonTris(w.p, holesOf(w)), c[3]);
}

// Roads, paths and rails. Bridges are interpolated between their ends, tunnels are hidden.
const ROAD = {
  primary: [12, '676d70', .08], secondary: [9, '6b7174', .08], tertiary: [8, '6f7578', .078], unclassified: [5, '73797b', .074],
  residential: [5, '73797b', .074], living_street: [4.5, '7b7f80', .072], service: [4, '7b8082', .07],
  pedestrian: [4, 'ddd2bc', .085], footway: [2.4, 'ddd2bc', .088], path: [1.6, 'cdbf9f', .088], cycleway: [2, 'c99d86', .086],
  steps: [2.4, 'bdb4a3', .095], track: [3, 'b7a888', .07],
};
const width = (t, d) => { const w = parseFloat(String(t.width || '').replace(/[^\d.]/g, '')); return w > .5 && w < 30 ? w : d; };
function profile(p, y0, y1) {
  // Along-way linear height between the two ends.
  const d = [0]; for (let i = 2; i < p.length; i += 2) d.push(d.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  return t => y0 + (y1 - y0) * (d.at(-1) ? t / d.at(-1) : 0);
}
function resample(p, step) {
  const out = [p[0], p[1]];
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], az = p[i - 1], bx = p[i], bz = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 1; k <= n; k++) out.push(ax + (bx - ax) * k / n, az + (bz - az) * k / n);
  }
  return out;
}
// A raised ribbon following heights hy(arc length); returns the centreline samples.
function ribbon(out, p, w, hy, side = null, base = null) {
  const q = resample(p, 3), pts = [];
  let s = 0;
  for (let i = 0; i < q.length; i += 2) { if (i) s += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]); pts.push([q[i], hy(s), q[i + 1]]); }
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay, az] = pts[i - 1], [bx, by, bz] = pts[i], len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len * w / 2, nz = (bx - ax) / len * w / 2;
    out.push(ax + nx, ay, az + nz, bx + nx, by, bz + nz, bx - nx, by, bz - nz, ax + nx, ay, az + nz, bx - nx, by, bz - nz, ax - nx, ay, az - nz);
    if (side) for (const sgn of [1, -1]) {
      const t = .9; // deck edge
      side.push(ax + sgn * nx, ay, az + sgn * nz, bx + sgn * nx, by, bz + sgn * nz, bx + sgn * nx, by - t, bz + sgn * nz,
        ax + sgn * nx, ay, az + sgn * nz, bx + sgn * nx, by - t, bz + sgn * nz, ax + sgn * nx, ay - t, az + sgn * nz);
    }
  }
  return pts;
}
function box(out, x, y0, y1, z, sx, sz, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), P = (u, y, v) => [x + u * c - v * s, y, z + u * s + v * c];
  const q = [[-sx, -sz], [sx, -sz], [sx, sz], [-sx, sz]];
  for (let k = 0; k < 4; k++) { const [u0, v0] = q[k], [u1, v1] = q[(k + 1) % 4]; out.push(...P(u0, y0, v0), ...P(u1, y0, v1), ...P(u1, y1, v1), ...P(u0, y0, v0), ...P(u1, y1, v1), ...P(u0, y1, v0)); }
  out.push(...P(-sx, y1, -sz), ...P(sx, y1, -sz), ...P(sx, y1, sz), ...P(-sx, y1, -sz), ...P(sx, y1, sz), ...P(-sx, y1, sz));
}
const layer = t => parseInt(t.layer || 0);
// Heights of node positions on grade roads/rails, so bridges meet them.
function piers(p, pts, out, every, size) {
  let acc = every / 2;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
    acc += d;
    if (acc < every) continue;
    acc = 0;
    const [x, y, z] = pts[i], g = S(x, z);
    if (y - g > 2.2) box(out, x, g - .3, y - .9, z, size, size, Math.atan2(pts[i][2] - pts[i - 1][2], pts[i][0] - pts[i - 1][0]));
  }
}
const railTrack = [];
for (const w of ways) {
  const t = w.t, L = layer(t);
  if (t.highway && ROAD[t.highway] && !(t.area === 'yes')) {
    if (t.tunnel && t.tunnel !== 'no' || L < 0 || t.covered === 'yes' && t.highway !== 'footway') continue;
    const [d, col, off] = ROAD[t.highway], wd = width(t, d);
    if (t.bridge && t.bridge !== 'no' || L > 0) {
      const n = w.p.length;
      const y0 = S(w.p[0], w.p[1]) + off, y1 = S(w.p[n - 2], w.p[n - 1]) + off;
      const pts = ribbon(batch('Landscape/Bridges', col, 'Bridge ' + t.highway, true), w.p, wd, profile(w.p, y0, y1), batch('Landscape/Bridges', 'a9aaa6', 'Deck concrete'));
      piers(w.p, pts, batch('Landscape/Bridges', 'a9aaa6', 'Deck concrete'), 14, .45);
      continue;
    }
    drape(batch('Landscape/Streets', col, 'Road ' + t.highway, false), strip(w.p, wd), off);
    if (['primary', 'secondary', 'tertiary'].includes(t.highway)) {
      // dashed centre line
      const q = resample(w.p, 3), line = [];
      for (let i = 2; i < q.length; i += 4) line.push(q[i - 2], q[i - 1], q[i], q[i + 1]);
      for (let i = 0; i + 3 < line.length; i += 4) drape(batch('Landscape/Streets', 'f1efe6', 'Lane marking'), strip(line.slice(i, i + 4), .15, false), off + .012);
    }
  }
  if (t.railway === 'rail' || t.railway === 'light_rail') {
    const underground = t.tunnel === 'yes' || t.level === '-1' || (L < 0 && /目黒/.test(t.name || ''));
    if (underground) continue;
    const n = w.p.length, raised = t.bridge === 'yes' || L !== 0;
    const y0 = S(w.p[0], w.p[1]) + .15, y1 = S(w.p[n - 2], w.p[n - 1]) + .15;
    const hy = raised ? profile(w.p, y0, y1) : null;
    let pts;
    if (raised) {
      pts = ribbon(batch('Landscape/Railway', '72665b', 'Ballast', true), w.p, 3.6, hy, batch('Landscape/Railway', 'a9aaa6', 'Viaduct'));
      piers(w.p, pts, batch('Landscape/Railway', 'a9aaa6', 'Viaduct'), 12, .8);
    } else {
      drape(batch('Landscape/Railway', '72665b', 'Ballast', true), strip(w.p, 3.6), .15);
      const q = resample(w.p, 3); pts = [];
      for (let i = 0; i < q.length; i += 2) pts.push([q[i], S(q[i], q[i + 1]) + .15, q[i + 1]]);
    }
    for (const o of [-.72, .72]) {
      const r = [];
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay, az] = pts[i - 1], [bx, by, bz] = pts[i], len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len, nz = (bx - ax) / len;
        const A = [ax + nx * o, ay + .18, az + nz * o], B = [bx + nx * o, by + .18, bz + nz * o];
        r.push(...A, B[0] + nx * .07, B[1], B[2] + nz * .07, ...B, ...A, A[0] + nx * .07, A[1], A[2] + nz * .07, B[0] + nx * .07, B[1], B[2] + nz * .07);
      }
      batch('Landscape/Railway', 'bdc3c6', 'Rails').push(...r);
    }
    railTrack.push(pts);
  }
}

// ---------------------------------------------------------------- district buildings
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const WALLS = ['d3cfc6', 'cdc8bd', 'c7c5bf', 'ddd7cb', 'bfb9ae'], ROOFS = ['b4b6b3', 'a7a9a5', 'bdb8ad', '8f9596'];
function extrude(wall, roof, p, bottom, top) {
  const t = polygonTris(p);
  for (let k = 0; k < t.length; k += 6) roof.push(t[k], top, t[k + 1], t[k + 2], top, t[k + 3], t[k + 4], top, t[k + 5]);
  for (let i = 0; i < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length];
    if (Math.hypot(bx - ax, bz - az) < .01) continue;
    wall.push(ax, bottom, az, bx, bottom, bz, bx, top, bz, ax, bottom, az, bx, top, bz, ax, top, az);
  }
}
for (const b of heights.district) {
  const p = b.p; let lo = Infinity, sum = 0;
  for (let i = 0; i < p.length; i += 2) { const g = S(p[i], p[i + 1]); lo = Math.min(lo, g); sum += g; }
  const k = hash(p.join(','));
  extrude(batch('Landscape/District', WALLS[k % 5], 'District wall ' + k % 5), batch('Landscape/District', ROOFS[(k >>> 4) % 4], 'District roof ' + (k >>> 4) % 4),
    p, lo - .4, sum / (p.length / 2) + (b.h || 8));
}

// ---------------------------------------------------------------- rebuilt plain buildings
const rebuilt = [];
for (const g of rebuild) {
  const fac = legacy.parts.find(p => p.group === g && p.name === 'Facade'), {v} = readPart(fac), [ox, oy, oz] = fac.origin;
  let lo = Infinity, hi = -Infinity; for (let k = 1; k < v.length; k += 3) { lo = Math.min(lo, v[k]); hi = Math.max(hi, v[k]); }
  const ring = []; for (let k = 0; k < v.length; k += 18) ring.push(v[k] + ox, v[k + 2] + oz);
  const own = owners[ownerOf.get(g)], name = RENAME[baseName(g)] || baseName(g);
  const cfg = {...DEFAULT_STYLE, ...(STYLES[name] || {}), h: hi - lo};
  let ground = Infinity; for (let k = 0; k < ring.length; k += 2) ground = Math.min(ground, S(ring[k], ring[k + 1]));
  const base = lo + oy + (own ? own.dy : 0), origin = [ring[0], base, ring[1]];
  for (const [part, hex, verts, solid] of facadeBuilding(ring, cfg, origin, ground - .4))
    mesh(g, part, material(hex, part === 'Facade' ? 'Wall ' + hex : part), verts, [], [], solid, origin);
  rebuilt.push({g, name, floors: cfg.floors, style: cfg.style, h: +(hi - lo).toFixed(1), dy: own ? +own.dy.toFixed(2) : 0});
}
console.log('rebuilt', rebuilt.length, 'plain buildings;', rebuilt.filter(r => !STYLES[r.name]).map(r => r.name).join(', '), 'use the default style');

// ---------------------------------------------------------------- campus buildings missing from V0.2
const osmByName = new Map();
for (const w of osm.ways) if (w.t.building && w.t.name && w.role !== 'inner') osmByName.set(w.t.name, w);
for (const [i, nb] of NEW_BUILDINGS.entries()) {
  const w = nb.osm ? (typeof nb.osm === 'number' ? osm.ways.find(x => x.id === nb.osm) : osmByName.get(nb.osm)) : null;
  const p = nb.p || w?.p;
  if (!p) { console.warn('missing footprint', nb.name); continue; }
  const ring = p.slice(); if (ring[0] === ring.at(-2) && ring[1] === ring.at(-1)) ring.splice(-2);
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < ring.length; k += 2) { const g = S(ring[k], ring[k + 1]); lo = Math.min(lo, g); hi = Math.max(hi, g); }
  const base = nb.base === 'low' ? lo : hi - .05, origin = [ring[0], base, ring[1]];
  const group = 'Buildings/' + nb.name + ' ' + (106 + i);
  for (const [name, hex, v, solid] of facadeBuilding(ring, nb, origin, lo - .4)) mesh(group, name, material(hex, name === 'Facade' ? 'Wall ' + hex : name), v, [], [], solid, origin);
}

// ---------------------------------------------------------------- flush batches
for (const b of batches.values()) mesh(b.group, b.name, material(b.hex, b.name), b.v, [], [], b.solid);

save(OUT + 'Geometry.bytes', Buffer.concat(buf));
save(OUT + 'Layout.json', JSON.stringify({parts, materials, marks}, null, 1));

// ---------------------------------------------------------------- people, trains, slides
const railAt = (x, z) => {
  let best = Infinity, y = S(x, z);
  for (const pts of railTrack) for (const [a, b, c] of pts) { const d = (a - x) ** 2 + (c - z) ** 2; if (d < best) { best = d; y = b; } }
  return y;
};
const life = structuredClone(legacyLife);
for (const r of life.route) r.y = +(railAt(r.x, r.z) + .3).toFixed(3);
for (const w of life.walks) for (const e of [w.a, w.b]) e.y = +(e.y + lift(e.x, e.z)).toFixed(3);
save(OUT + 'Life.json', JSON.stringify(life));
const deck = structuredClone(legacyDeck);
for (const s of deck.slides) for (const e of [s.pos, s.aim]) if (e) e.y = +(e.y + liftTree(e.x, e.z)).toFixed(2);
save(OUT + 'Deck.json', JSON.stringify(deck, null, 2));
// Lift table for the hard-coded camera spots of Unity and the web preview (Tools/cameras.mjs).
export const camLift = (x, z) => liftTree(x, z);
save('Tools/legacy/data/lift.json', JSON.stringify((() => {
  const step = 4, out = {x0: -620, z0: -640, step, nx: 311, nz: 326, v: []};
  for (let j = 0; j < out.nz; j++) for (let i = 0; i < out.nx; i++) out.v.push(+liftTree(-620 + i * step, -640 + j * step).toFixed(2));
  return out;
})()));
console.log(parts.length, 'parts', materials.length, 'materials', bytes, 'bytes');
