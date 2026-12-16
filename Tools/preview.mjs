// Refreshes what depends on Tools/build.mjs output:
//  - Assets/Resources/Ookayama/CampusMap.bytes  the plan used by the Unity and web mini maps
//  - Preview/index.html                         geometry, layout, people, slides, ground height,
//                                               camera spots lifted onto the new terrain
// Run after build.mjs:  node Tools/preview.mjs
// The page is rebuilt from the V0.2 page in git, so running this twice is harmless.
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
import zlib from 'node:zlib';
import {execSync} from 'node:child_process';
import {loadTerrain, GRID, X0, Z0, NX, NZ} from './terrain.mjs';

const LEGACY = '5345be7', OUT = 'Assets/Resources/Ookayama/';
const layout = JSON.parse(fs.readFileSync(OUT + 'Layout.json', 'utf8'));
const geo = fs.readFileSync(OUT + 'Geometry.bytes');
const osm = JSON.parse(fs.readFileSync('Tools/data/osm.json', 'utf8'));
const lift = JSON.parse(fs.readFileSync('Tools/data/lift.json', 'utf8'));
const {S, node} = loadTerrain();
const liftAt = (x, z) => {
  const fx = Math.max(0, Math.min(lift.nx - 1.001, (x - lift.x0) / lift.step)), fz = Math.max(0, Math.min(lift.nz - 1.001, (z - lift.z0) / lift.step));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = (a, b) => lift.v[b * lift.nx + a];
  return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
};

// ---------------------------------------------------------------- mini map (X -255..225, Z 180..-260, 2 px/m)
const MW = 960, MH = 880, SS = 2, W = MW * SS, H = MH * SS;
const px = new Float32Array(W * H * 3);
const hex = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
const fillRGB = hex('f3f5fb');
for (let i = 0; i < W * H; i++) px.set(fillRGB, i * 3);
const toPx = (x, z) => [(x + 255) * 2 * SS, (180 - z) * 2 * SS];
function fillPolys(rings, color) {
  // even-odd scanline fill of rings given in metres
  const c = hex(color), edges = [];
  for (const r of rings) for (let i = 0; i + 1 < r.length / 2; i++) {
    const [ax, ay] = toPx(r[2 * i], r[2 * i + 1]), [bx, by] = toPx(r[2 * i + 2], r[2 * i + 3]);
    if (ay !== by) edges.push(ay < by ? [ax, ay, bx, by] : [bx, by, ax, ay]);
  }
  if (!edges.length) return;
  let y0 = Math.max(0, Math.floor(Math.min(...edges.map(e => e[1])))), y1 = Math.min(H - 1, Math.ceil(Math.max(...edges.map(e => e[3]))));
  for (let y = y0; y <= y1; y++) {
    const sy = y + .5, xs = [];
    for (const [ax, ay, bx, by] of edges) if (sy >= ay && sy < by) xs.push(ax + (sy - ay) / (by - ay) * (bx - ax));
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - .5)); x < Math.min(W, xs[k + 1] - .5); x++) px.set(c, (y * W + x) * 3);
  }
}
const closed = p => p.length >= 8 && p[0] === p.at(-2) && p[1] === p.at(-1);
const line = (p, w) => {
  const out = [];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * w / 2, nz = (bx - ax) / l * w / 2;
    out.push([ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz, ax + nx, az + nz]);
    const r = [];
    for (let k = 0; k <= 8; k++) r.push(bx + w / 2 * Math.cos(k * Math.PI / 4), bz + w / 2 * Math.sin(k * Math.PI / 4));
    out.push(r);
  }
  return out;
};
const ways = osm.ways.filter(w => w.p.some((v, i) => i % 2 === 0 && v > -300 && v < 270));
for (const w of ways) if (w.t.amenity === 'university' && w.role === 'outer' && closed(w.p)) fillPolys([w.p], 'd6e0f4');
// university multipolygon pieces are open; fall back to the campus ground mesh outline drawn below
const groundCover = layout.parts.filter(p => p.group === 'Landscape/Ground cover');
function fillMesh(p, color, src = geo) {
  const v = new Float32Array(src.buffer, src.byteOffset + p.offset, p.count * 3);
  const c = hex(color);
  for (let k = 0; k < v.length; k += 9) {
    const t = [toPx(v[k] + p.origin[0], v[k + 2] + p.origin[2]), toPx(v[k + 3] + p.origin[0], v[k + 5] + p.origin[2]), toPx(v[k + 6] + p.origin[0], v[k + 8] + p.origin[2])];
    const minX = Math.max(0, Math.floor(Math.min(t[0][0], t[1][0], t[2][0]))), maxX = Math.min(W - 1, Math.ceil(Math.max(t[0][0], t[1][0], t[2][0])));
    const minY = Math.max(0, Math.floor(Math.min(t[0][1], t[1][1], t[2][1]))), maxY = Math.min(H - 1, Math.ceil(Math.max(t[0][1], t[1][1], t[2][1])));
    const d = (t[1][1] - t[2][1]) * (t[0][0] - t[2][0]) + (t[2][0] - t[1][0]) * (t[0][1] - t[2][1]);
    if (Math.abs(d) < 1e-9) continue;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const a = ((t[1][1] - t[2][1]) * (x + .5 - t[2][0]) + (t[2][0] - t[1][0]) * (y + .5 - t[2][1])) / d;
      const b = ((t[2][1] - t[0][1]) * (x + .5 - t[2][0]) + (t[0][0] - t[2][0]) * (y + .5 - t[2][1])) / d;
      if (a >= 0 && b >= 0 && a + b <= 1) px.set(c, (y * W + x) * 3);
    }
  }
}
const MAPCOL = {'Campus ground': 'd6e0f4', Grass: 'b2c9ee', Woodland: 'a3bde8', Pitch: 'b2c9ee', 'Tennis court': 'a6c0ec', 'Running track': 'b9c8e6', Water: '9fb8e6', Parking: 'e2e7f2', Plaza: 'e9eef8', Playground: 'dfe6f5', Cemetery: 'e2e7f2'};
for (const name of Object.keys(MAPCOL)) for (const p of groundCover.filter(p => p.name === name)) fillMesh(p, MAPCOL[name]);
for (const p of layout.parts.filter(p => p.group === 'Landscape/District' && p.name.startsWith('District roof'))) fillMesh(p, 'e1e6f1');
const roadW = {primary: 12, secondary: 9, tertiary: 8, unclassified: 5, residential: 5, living_street: 4.5, service: 4, pedestrian: 4, footway: 2.4, path: 1.6, steps: 2.4, cycleway: 2};
for (const w of ways) {
  const t = w.t, wd = roadW[t.highway];
  if (wd && t.area !== 'yes' && !(t.tunnel && t.tunnel !== 'no') && !(+t.layer < 0)) fillPolys(line(w.p, Math.max(wd, 2.2)), 'ffffff');
}
for (const w of ways) if (w.t.railway === 'rail' && !(w.t.tunnel === 'yes' || w.t.level === '-1' || (+w.t.layer < 0 && /目黒/.test(w.t.name || '')))) fillPolys(line(w.p, 1.6), '2d3d6a');
for (const p of layout.parts) {
  const g = p.group;
  if (g.startsWith('Buildings/') && (p.name === 'Roof')) fillMesh(p, '7086bd');
  if (g.startsWith('Landmarks/')) {
    // upward faces only
    const v = new Float32Array(geo.buffer, geo.byteOffset + p.offset, p.count * 3), up = [];
    for (let k = 0; k < v.length; k += 9) {
      const ax = v[k + 3] - v[k], ay = v[k + 4] - v[k + 1], az = v[k + 5] - v[k + 2], bx = v[k + 6] - v[k], by = v[k + 7] - v[k + 1], bz = v[k + 8] - v[k + 2];
      const ny = az * bx - ax * bz, l = Math.hypot(ay * bz - az * by, ny, ax * by - ay * bx);
      if (l && Math.abs(ny / l) > .6) up.push(...v.subarray(k, k + 9));
    }
    const tmp = Buffer.from(Float32Array.from(up).buffer);
    fillMesh({offset: 0, count: up.length / 3, origin: p.origin}, '3e4f8b', tmp);
  }
}
// downsample and encode
const rgb = Buffer.alloc(MW * MH * 3);
for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) for (let c = 0; c < 3; c++) {
  let s = 0; for (let a = 0; a < SS; a++) for (let b = 0; b < SS; b++) s += px[((y * SS + a) * W + x * SS + b) * 3 + c];
  rgb[(y * MW + x) * 3 + c] = Math.round(s / SS / SS);
}
function png(w, h, data) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) data.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const crcT = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(type), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}
const mapPng = png(MW, MH, rgb);
save(OUT + 'CampusMap.bytes', mapPng);
console.log('map', mapPng.length, 'bytes');

// ---------------------------------------------------------------- web preview
let html = execSync(`git show ${LEGACY}:Preview/index.html`, {maxBuffer: 1 << 30}).toString('utf8');
const lines = html.split('\n');
const find = re => { const i = lines.findIndex(l => re.test(l)); if (i < 0) throw Error('preview line not found: ' + re); return i; };
// geometry
let i = find(/^const data=Uint8Array\.from\(atob\('/);
// gzip keeps the page small (47 MB of floats -> about 10 MB); the browser inflates it.
lines[i] = `const data=await new Response(new Blob([Uint8Array.from(atob('${zlib.gzipSync(geo, {level: 9}).toString('base64')}'),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()`;
// layout (keep the texture list that follows it)
i = find(/^let layout=\{/);
const imagesAt = lines[i].indexOf('},images=[');
if (imagesAt < 0) throw Error('images list not found');
lines[i] = 'let layout=' + JSON.stringify(layout) + lines[i].slice(imagesAt + 1);
// people and train
i = find(/^const life=\{/);
lines[i] = 'const life=' + fs.readFileSync(OUT + 'Life.json', 'utf8');
// slides shipped with the page
i = find(/^let slides=\(\{"slides"/);
lines[i] = lines[i].replace(/^let slides=\((\{"slides".*?\})\)\.slides/, (m, json) => {
  const deck = JSON.parse(fs.readFileSync(OUT + 'Deck.json', 'utf8'));
  return 'let slides=(' + JSON.stringify(deck) + ').slides';
});
// ground height: the terrain mesh surface replaces the V0.2 hand-made relief
const a = find(/^function district\(x,z\)\{/), b = find(/^function floorAt\(\{x,z\}\)\{/);
const e = find(/^const life=\{/) - 1; // floorAt ends right before the people data
if (lines[e] !== '}') throw Error('floorAt end not found');
const nodes = Int16Array.from(node, h => Math.round(h * 100));
lines.splice(a, e - a + 1,
  `const ground=new Int16Array(Uint8Array.from(atob('${Buffer.from(nodes.buffer).toString('base64')}'),c=>c.charCodeAt(0)).buffer)`,
  `function floorAt({x,z}){const fx=(x-(${X0}))/${GRID},fz=(z-(${Z0}))/${GRID},i=Math.max(0,Math.min(${NX - 1},Math.floor(fx))),j=Math.max(0,Math.min(${NZ - 1},Math.floor(fz))),u=Math.min(1,Math.max(0,fx-i)),v=Math.min(1,Math.max(0,fz-j)),h=(a,c)=>ground[c*${NX + 1}+a]/100,h00=h(i,j),h10=h(i+1,j),h01=h(i,j+1),h11=h(i+1,j+1);return u>=v?h00+u*(h10-h00)+v*(h11-h10):h00+v*(h01-h00)+u*(h11-h01)}`);
// camera spots: keep their height above the ground they were set on
const L = (x, y, z) => [x, +(y + liftAt(x, z)).toFixed(2), z];
const triple = s => s.replace(/\[(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\]/g, (m, x, y, z) => '[' + L(+x, +y, +z).join(',') + ']');
i = find(/^const views=\[/);
lines[i] = lines[i]
  .replace("['全景',[-70,166,223],[55,0,7]],['正門',[166,1.65,124],[119,2,99]],['桜並木',[95,2.3,15],[78,14,-94]]", m => triple(m))
  .replace('layout.marks.map(({x,z,height:h},i)=>', 'layout.marks.map(({x,z,height:h,y},i)=>')
  .replace('i===3?[x-54,35,z+8]:[x-d*.26,h*.33+d*.67,z+(i===0||i===4?d:-d)],[x,h*.33,z]', 'i===3?[x-54,y+35,z+8]:[x-d*.26,y+h*.33+d*.67,z+(i===0||i===4?d:-d)],[x,y+h*.33,z]');
if (!lines[i].includes('y+h*.33')) throw Error('views not patched');
i = find(/^const walks=\{/); lines[i] = triple(lines[i]);
i = find(/^if\(Array\.isArray\(stop\)\)/);
lines[i] = lines[i].replace(/(set|lookAt)\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/g, (m, f, x, y, z) => f + '(' + L(+x, +y, +z).join(',') + ')');
i = find(/^walks\.field=/); lines[i] = triple(lines[i]);
// Touch joystick and gamepad, read by the frame loop through controls() and pad.
i = find(/^let last=performance\.now\(\)$/);
lines.splice(i, 0, fs.readFileSync('Tools/preview-controls.js', 'utf8').replace(/\r\n/g, '\n').trimEnd());
// Day and night: sky() sets the sky, fog and lights for the weather and the time of day.
// It goes after the weather buttons and before the first climate() call.
i = find(/^climate\(Math\.max\(0,/);
lines.splice(i, 0, fs.readFileSync('Tools/preview-daytime.js', 'utf8').replace(/\r\n/g, '\n').trimEnd());
// Rain and snow drop each particle that falls below the ground. district() went with the
// V0.2 relief above, so they test against the new floorAt() instead.
i = find(/if\(y<district\(x,z\)\)y-=1000/);
lines[i] = lines[i].replace('if(y<district(x,z))y-=1000', 'if(y<floorAt({x,z}))y-=1000');
html = lines.join('\n');
if (/\bdistrict\(/.test(html)) throw Error('district() still referenced');
// Weather recolours the ground: darker and wet in rain, white in snow (roads only partly).
// V0.2 listed its ground materials by index; the rebuilt terrain, ground cover, streets and
// bridges have new materials, so the list is taken from the layout.
const ground = new Set([124, 125, 131, 132, 137, 138, 160]), asphalt = new Set([131]);
for (const p of layout.parts) {
  const name = layout.materials[p.mat].name;
  if (!/^Landscape\/(Terrain|Ground cover|Streets|Bridges|Green Hill)$/.test(p.group) || name === 'Water' || name === 'Lane marking') continue;
  ground.add(p.mat);
  if (/^(Road|Bridge) (primary|secondary|tertiary|residential|unclassified|service)$|^Parking$/.test(name)) asphalt.add(p.mat);
}
const list = s => '[' + [...s].sort((a, b) => a - b).join(',') + ']';
const wetFrom = 'if([124,125,131,132,137,138,160].includes(i)){', snowFrom = 'i===131?.35:.81';
if (!html.includes(wetFrom) || !html.includes(snowFrom)) throw Error('weather materials not found');
html = html.replace(wetFrom, `if(${list(ground)}.includes(i)){`).replace(snowFrom, `${list(asphalt)}.includes(i)?.35:.81`);
for (const [from, to] of [
  ["let speed=Math.min(.1,(t-last)/1000)*(keys.has('shift')?36:", "const moving=controls(Math.min(.1,(t-last)/1000));let speed=Math.min(.1,(t-last)/1000)*(keys.has('shift')||pad.run||pad.dash?36:"],
  ["if(keys.size){cam.translateX((keys.has('a')-keys.has('d'))*speed);cam.translateZ((keys.has('s')-keys.has('w'))*speed);cam.position.y+=(keys.has('e')-keys.has('q'))*speed;dirty=true}",
   "if(keys.size||moving){cam.translateX((keys.has('a')-keys.has('d')-pad.x)*speed);cam.translateZ((keys.has('s')-keys.has('w')-pad.y)*speed);cam.position.y+=(keys.has('e')-keys.has('q')+pad.z)*speed;dirty=true}"],
  ['if(eye<2.5&&keys.size)', 'if(eye<2.5&&(keys.size||moving))'],
  [" scene.background.setHex([0xc4dfec,0x708898,0xdbe4eb][k]);scene.fog.color.copy(scene.background)\n scene.fog.near=[270,30,24][k];scene.fog.far=[900,320,245][k]\n sun.intensity=[2,.44,.69][k];skyLight.intensity=[1.8,1.32,2.02][k]\n", ' sky()\n'],
]) {
  if (html.split(from).length !== 2) throw Error('frame line not found: ' + from);
  html = html.replace(from, to);
}
// Like Unity's CampusLoader: the ground does not cast shadows (self-shadowing on slopes shows as stripes).
const cast = "mesh.castShadow=p.solid||p.group.endsWith('Trees');";
if (!html.includes(cast)) throw Error('shadow line not found');
html = html.replace(cast, "mesh.castShadow=(p.solid&&!/^Landscape\\/(Terrain|Ground cover|Streets|Railway)$/.test(p.group))||p.group.endsWith('Trees');");
if (process.env.PREVIEW_DEBUG) html = html.replace("cam.rotation.order='YXZ'\n", "cam.rotation.order='YXZ';window.cam=cam;window.r=r;window.scene=scene;window.go=(p,a)=>{cam.position.set(...p);cam.lookAt(...a);dirty=true};window.redraw=()=>{dirty=true}\n");
// the mini map background
html = html.replace(/(id="plan"[^>]*background-image:url\(data:image\/png;base64,)[A-Za-z0-9+/=]+/, (m, p) => p + mapPng.toString('base64'));
save('Preview/index.html', html);
console.log('preview', (html.length / 1e6).toFixed(1), 'MB');
