// Finishes the data written by Tools/campus.mjs and builds the web page from it:
//  - Layout.json       camera spots, mini map labels and map area from Tools/campus-spots.mjs
//  - Life.json         people on the ground, the train on the modelled rails
//  - Roofs.bytes       the height of the roofs, which tells the Unity shaders where the rooms are
//  - CampusMap.bytes   the plan used by the Unity and web mini maps, drawn from the geometry
//  - Preview/index.html  Tools/preview.html filled with data, pictures and the preview-*.js files
// Running it twice is harmless:  node Tools/preview.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import {OUT, FLOOR, save, load, readPart, floors, floorAt} from './campus-data.mjs';
import {MAP, SPOTS, PLACES, LANES, ABOUT, FLOORS} from './campus-spots.mjs';
import {CREDIT, REASONS, PHOTOS, SOURCES, CARDS} from './campus-photos.mjs';
import {populate} from './campus-people.mjs';
import {png} from './png.mjs';

const campus = load(), {layout, data} = campus, cells = floors(campus);
const xyz = ([x, y, z]) => ({x, y, z});
layout.map = MAP;
layout.spots = Object.entries(SPOTS).map(([key, [pos, aim]]) => ({key, pos: xyz(pos), aim: xyz(aim)}));
layout.places = PLACES.map(([name, spot, x, z]) => ({name, spot, x, z}));
for (const p of layout.places) if (!SPOTS[p.spot]) throw Error('no spot ' + p.spot);
// the lamps of the traffic lights are dark in the model: the ones that are on come from Life.json
for (const m of layout.materials) if (/^CL_Lamp(Green|Red|Yellow)$/.test(m.name)) delete m.glow;
save(OUT + 'Layout.json', JSON.stringify(layout));

// ---------------------------------------------------------------- people and train
const life = JSON.parse(fs.readFileSync(OUT + 'Life.json', 'utf8'));
for (const [i, [a, b]] of Object.entries(LANES)) { Object.assign(life.walks[i].a, {x: a[0], z: a[1]}); Object.assign(life.walks[i].b, {x: b[0], z: b[1]}); }
for (const w of life.walks) for (const p of [w.a, w.b]) p.y = +floorAt(cells, p.x, p.z, p.y + 2.6).toFixed(3);
const low = Math.min(...life.cars.map(c => c.pos.y - c.size.y / 2));
if (layout.rails) life.route = layout.rails.map(([x, y, z]) => ({x, y: +(y - low).toFixed(3), z}));
const {people, odd} = populate(campus, life);
for (const s of odd) console.warn('people:', s);
save(OUT + 'Life.json', JSON.stringify(life));

// ---------------------------------------------------------------- roofs, for the indoor light in Unity
// The highest surface of every square metre, 1/256 m above -40 m in red and green; the bottom row is z0.
// The web page works it out by itself (roofMap in preview-map.js).
{
  const {nx, nz} = FLOOR, rgb = Buffer.alloc(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const v = Math.max(0, Math.min(65535, Math.round(((cells[j * nx + i].at(-1) ?? -30) + 40) * 256))), o = ((nz - 1 - j) * nx + i) * 3; rgb[o] = v >> 8; rgb[o + 1] = v & 255; }
  save(OUT + 'Roofs.bytes', png(nx, nz, rgb));
}

// ---------------------------------------------------------------- mini map (seen from above)
const MW = 960, MH = 880, SS = 2, W = MW * SS, H = MH * SS, px = new Uint8Array(W * H * 3), depth = new Float32Array(W * H).fill(-1e9);
const hex = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
for (let i = 0; i < W * H; i++) px.set(hex('f3f5fb'), i * 3);
function draw({pos: v, idx}, color, rank) {
  const c = hex(color), X = k => (v[k] - MAP.x) / MAP.w * W, Y = k => (MAP.z - v[k + 2]) / MAP.h * H;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, e = idx[t + 2] * 3;
    const x0 = X(a), y0 = Y(a), x1 = X(b), y1 = Y(b), x2 = X(e), y2 = Y(e), d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(d) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(H - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(W - 1, Math.max(x0, x1, x2)); x++) {
      const s = ((y1 - y2) * (x + .5 - x2) + (x2 - x1) * (y + .5 - y2)) / d, r = ((y2 - y0) * (x + .5 - x2) + (x0 - x2) * (y + .5 - y2)) / d;
      if (s < 0 || r < 0 || s + r > 1) continue;
      const h = rank + v[a + 1] * s + v[b + 1] * r + v[e + 1] * (1 - s - r), i = y * W + x;
      if (h >= depth[i]) { depth[i] = h; px.set(c, i * 3); }
    }
  }
}
// colour by material; things of a higher rank always cover lower ones
const GROUND = [[/Lawn|GroundMix|Grass|Shrub|Ivy/, 'b2c9ee'], [/Water/, '9fb8e6'], [/Asphalt|Paint$|Manhole|Gutter/, 'ffffff'], [/Underlay/, 'e6ebf6'], [/Soil|Gravel/, 'd6e0f4'], [/./, 'eef2fa']];
for (const p of layout.parts) {
  if (p.mat < 0 || p.far || p.group === 'Landscape/Trees') continue;
  const [kind] = p.group.split('/'), name = layout.materials[p.mat].name, part = readPart(p, data);
  if (kind === 'Landmarks') draw(part, '3e4f8b', 2000);
  else if (kind === 'Buildings') draw(part, '7086bd', 2000);
  else if (p.group === 'Landscape/District') draw(part, /Asphalt|Paint$|Lawn|Paver|Slab|Curb|Gutter/.test(name) ? GROUND.find(([re]) => re.test(name))[1] : 'd3dbeb', 0);
  else draw(part, GROUND.find(([re]) => re.test(name))[1], 0);
}
const dot = (x, z, size, color) => { const c = hex(color), i = (x - MAP.x) / MAP.w * W, j = (MAP.z - z) / MAP.h * H; for (let b = Math.round(j - size); b <= j + size; b++) for (let a = Math.round(i - size); a <= i + size; a++) if (a >= 0 && b >= 0 && a < W && b < H && depth[b * W + a] < 1000) px.set(c, (b * W + a) * 3); };
for (let i = 1; i < life.route.length; i++) { const a = life.route[i - 1], b = life.route[i], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 3); for (let k = 0; k < n; k++) dot(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n, 2.4, '2d3d6a'); }
const rgb = Buffer.alloc(MW * MH * 3);
for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) for (let c = 0; c < 3; c++) {
  let s = 0; for (let a = 0; a < SS; a++) for (let b = 0; b < SS; b++) s += px[((y * SS + a) * W + x * SS + b) * 3 + c];
  rgb[(y * MW + x) * 3 + c] = Math.round(s / SS / SS);
}
const plan = png(MW, MH, rgb);
save(OUT + 'CampusMap.bytes', plan);

// ---------------------------------------------------------------- web page
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n').trimEnd(), base64 = f => fs.readFileSync(f).toString('base64');
const pictures = {};
for (const m of layout.materials) { if (m.texture) pictures[m.texture] ??= base64(OUT + m.texture); if (m.normal) pictures[m.normal] ??= base64(OUT + m.normal); }
for (const f of layout.lights) pictures[f] = base64(OUT + f);
const town = {...JSON.parse(read(OUT + 'Town.json')), things: base64(OUT + 'TownThings.bytes'), map: 'data:image/png;base64,' + base64(OUT + 'TownMap.bytes')};
// the storeys are only offered on the web page, so they are not part of Layout.json
const storeys = Object.entries(FLOORS).map(([building, list]) => ({building, floors: list.map(([name, room, y, pos, aim]) => ({name, room, y, pos: xyz(pos), aim: xyz(aim)}))}));
const fill = {
  THREE: 'data:text/javascript;base64,' + Buffer.from(read('Tools/vendor/three.module.min.js')).toString('base64'),
  CHARACTERS: read('Tools/preview-characters.js') + '\n' + read('Tools/preview-cast.js'),
  LOGO: 'data:image/webp;base64,' + base64('Tools/vendor/logo.webp'),
  PLAN: 'data:image/png;base64,' + plan.toString('base64'),
  LAYOUT: JSON.stringify({...layout, about: ABOUT, floors: storeys}).replace(/</g, '\\u003c'), PICTURES: JSON.stringify(pictures), GEOMETRY: zlib.gzipSync(data, {level: 9}).toString('base64'),
  LIFE: JSON.stringify(life), DECK: JSON.stringify(JSON.parse(read(OUT + 'Deck.json'))),
  MAP: read('Tools/preview-map.js'), SOLIDS: read('Tools/preview-solids.js'), AVATAR: read('Tools/preview-avatar.js'), ZOOM: read('Tools/preview-zoom.js'), BUILDINGS: read('Tools/preview-buildings.js'), FLOORS: read('Tools/preview-floors.js'), CONTROLS: read('Tools/preview-controls.js'), QUALITY: read('Tools/preview-quality.js'), DAYTIME: read('Tools/preview-daytime.js'), CROWD: read('Tools/preview-crowd.js'),
  LANG: read('Tools/preview-lang.js'),
  VIDEO: read('Tools/preview-video.js'),
  SIGHTS: read('Tools/preview-sights.js').replace('{{SIGHTS_DATA}}', () => JSON.stringify({credit: CREDIT, reasons: REASONS, photos: PHOTOS, sources: SOURCES, cards: CARDS}).replace(/</g, '\\u003c')),
  WIND: read('Tools/preview-wind.js').replace('{{WINDINFO}}', () => read('Tools/data/wind.json')),
  WINDDATA: base64('Tools/data/wind.bin'),
  HORIZON: read('Tools/preview-horizon.js').replace('{{TOWN}}', () => JSON.stringify(town)),
};
fill.SIZE = String(Object.entries(fill).reduce((n, [k, v]) => k === 'LOGO' || k === 'PLAN' ? n : n + v.length, 0)); // what the bar of the opening counts
const html = read('Tools/preview.html').replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in fill)) throw Error('unknown ' + m); return fill[k]; });
save('Preview/index.html', html + '\n');
console.log(people, 'people, map', (plan.length / 1e3).toFixed(0), 'KB, page', (html.length / 1e6).toFixed(1), 'MB');
