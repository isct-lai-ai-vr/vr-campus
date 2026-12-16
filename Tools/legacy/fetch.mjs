// Downloads the source data for Tools/legacy/build.mjs. Run from the project root with Node 22+:
//   node Tools/legacy/fetch.mjs
// Writes Tools/legacy/data/osm.json (OpenStreetMap, ODbL) and Tools/legacy/data/terrain.bin/.json
// (GSI DEM5A, falling back to DEM10B where the laser survey has gaps).
// The results are committed, so a normal build does not need the network.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {ORIGIN, toLocal} from './geo.mjs';

const UA = {'User-Agent': 'ookayama-campus-builder/1.0'};
const BOX = {s: 35.5995, w: 139.6760, n: 35.6115, e: 139.6900};
fs.mkdirSync('Tools/legacy/data', {recursive: true});

// ---------- OpenStreetMap ----------
const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const bbox = `${BOX.s},${BOX.w},${BOX.n},${BOX.e}`;
const query = `[out:json][timeout:120];
(way(${bbox})[building];way(${bbox})[highway];way(${bbox})[railway];
 way(${bbox})[landuse];way(${bbox})[leisure];way(${bbox})[natural];way(${bbox})[amenity=parking];
 relation(${bbox})[building];relation(${bbox})[amenity=university];);
out body geom;`;

async function overpass() {
  for (let round = 0; round < 4; round++) for (const url of MIRRORS) {
    try {
      const r = await fetch(url, {method: 'POST', headers: UA, body: new URLSearchParams({data: query})});
      const text = await r.text();
      if (r.ok && text.startsWith('{')) return JSON.parse(text);
      console.warn(url, r.status, text.slice(0, 80).replace(/\s+/g, ' '));
    } catch (e) { console.warn(url, e.message); }
    await new Promise(ok => setTimeout(ok, 4000 * (round + 1)));
  }
  throw Error('All Overpass mirrors failed');
}

const ring = geometry => {
  const p = [];
  for (const g of geometry) { const [x, z] = toLocal(g.lon, g.lat); p.push(+x.toFixed(2), +z.toFixed(2)); }
  return p;
};
const pick = (t, keys) => Object.fromEntries(keys.filter(k => t[k] !== undefined).map(k => [k, t[k]]));
const KEEP = ['name', 'building', 'building:levels', 'building:min_level', 'height', 'min_height', 'roof:shape',
  'highway', 'railway', 'bridge', 'tunnel', 'layer', 'level', 'width', 'lanes', 'area', 'service', 'covered',
  'landuse', 'leisure', 'natural', 'amenity', 'surface', 'sport', 'location'];

const raw = await overpass();
const out = {source: 'OpenStreetMap contributors, ODbL 1.0', fetched: raw.osm3s?.timestamp_osm_base, origin: ORIGIN, ways: []};
for (const e of raw.elements) {
  const tags = pick(e.tags || {}, KEEP);
  if (e.type === 'way' && e.geometry) out.ways.push({id: e.id, t: tags, p: ring(e.geometry)});
  else if (e.type === 'relation' && e.members) {
    // Multipolygon: keep every outer ring as its own way, holes as 'inner'.
    for (const m of e.members) if (m.type === 'way' && m.geometry)
      out.ways.push({id: e.id, t: tags, p: ring(m.geometry), role: m.role || 'outer'});
  }
}
fs.writeFileSync('Tools/legacy/data/osm.json', JSON.stringify(out));
console.log('osm ways', out.ways.length, out.fetched);

// ---------- GSI elevation tiles ----------
function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw Error('not png');
  let o = 8, w, h, type, idat = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o), kind = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
    if (kind === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9]; if (d[8] !== 8) throw Error('depth'); }
    if (kind === 'IDAT') idat.push(d);
    o += 12 + len;
  }
  const bpp = type === 6 ? 4 : type === 2 ? 3 : (() => { throw Error('color type ' + type); })();
  const data = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = data[y * (stride + 1)], src = data.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? px[y * stride + i - bpp] : 0, b = y ? px[(y - 1) * stride + i] : 0,
        c = i >= bpp && y ? px[(y - 1) * stride + i - bpp] : 0;
      let v = src[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * stride + i] = v & 255;
    }
  }
  return {w, h, bpp, px};
}
const tileXY = (lon, lat, z) => [(lon + 180) / 360 * 2 ** z, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z];
async function heightTile(kind, z, x, y) {
  const r = await fetch(`https://cyberjapandata.gsi.go.jp/xyz/${kind}/${z}/${x}/${y}.png`, {headers: UA});
  if (!r.ok) return null;
  const {w, h, bpp, px} = decodePNG(Buffer.from(await r.arrayBuffer()));
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const v = px[i * bpp] * 65536 + px[i * bpp + 1] * 256 + px[i * bpp + 2];
    out[i] = v === 8388608 ? NaN : (v < 8388608 ? v : v - 16777216) * .01;
  }
  return out;
}
async function mosaic(kind, z) {
  const [x0, y0] = tileXY(BOX.w, BOX.n, z).map(Math.floor), [x1, y1] = tileXY(BOX.e, BOX.s, z).map(Math.floor);
  const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, grid = new Float32Array(W * H).fill(NaN);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const t = await heightTile(kind, z, x, y);
    if (t) for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) grid[((y - y0) * 256 + j) * W + (x - x0) * 256 + i] = t[j * 256 + i];
  }
  // Pixel centre lookup in lon/lat
  const at = (lon, lat) => {
    let [fx, fy] = tileXY(lon, lat, z); fx = (fx - x0) * 256 - .5; fy = (fy - y0) * 256 - .5;
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return NaN;
    const q = (a, b) => grid[b * W + a];
    const s = [[q(i, j), (1 - u) * (1 - v)], [q(i + 1, j), u * (1 - v)], [q(i, j + 1), (1 - u) * v], [q(i + 1, j + 1), u * v]];
    let sum = 0, wt = 0;
    for (const [h, k] of s) if (!Number.isNaN(h)) { sum += h * k; wt += k; }
    return wt > .5 ? sum / wt : NaN;
  };
  return at;
}
const fine = await mosaic('dem5a_png', 15), coarse = await mosaic('dem_png', 14);
// Resample to a metric grid aligned with the scene (X east, Z north, metres).
const STEP = 2, X0 = -640, Z0 = -640, NX = 641, NZ = 661;
const grid = new Float32Array(NX * NZ);
let filled = 0;
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = X0 + i * STEP, z = Z0 + j * STEP;
  const lon = ORIGIN.lon + x / ORIGIN.mLon, lat = ORIGIN.lat + z / ORIGIN.mLat;
  let h = fine(lon, lat);
  if (Number.isNaN(h)) { h = coarse(lon, lat); filled++; }
  grid[j * NX + i] = h;
}
fs.writeFileSync('Tools/legacy/data/terrain.bin', Buffer.from(grid.buffer));
fs.writeFileSync('Tools/legacy/data/terrain.json', JSON.stringify({
  source: '国土地理院 標高タイル DEM5A (fallback DEM10B), metres above Tokyo Bay mean sea level',
  x0: X0, z0: Z0, step: STEP, nx: NX, nz: NZ, layout: 'Float32 little-endian, row = z, column = x'}, null, 1));
console.log('terrain', NX, NZ, 'filled from DEM10B', filled);
