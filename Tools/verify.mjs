// Checks the data of Assets/Resources/Ookayama and the web page:  node Tools/verify.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {OUT, FLOOR, load, readPart, floors, floorAt} from './campus-data.mjs';
import {ABOUT, FLOORS} from './campus-spots.mjs';
import {CREDIT, REASONS, PHOTOS, SOURCES, CARDS} from './campus-photos.mjs';

const {layout, data} = load(), {parts, materials, marks, buildings, spots, places, map, rails, lights, daylight} = layout;
const magic = f => fs.readFileSync(OUT + f).readUInt32BE(0), PNG = 0x89504e47, isJpeg = f => magic(f) >>> 8 === 0xffd8ff;

// geometry
let cursor = 0, triangles = 0, solid = 0;
const groups = new Set();
for (const p of parts) {
  const at = p.group + '/' + p.name;
  assert.equal(p.offset, cursor, at);
  assert(p.count > 0 && p.count <= 65536 && p.indices > 0 && p.indices % 3 === 0, at);
  assert(p.origin.length === 3 && p.origin.every(Number.isFinite), at);
  assert(p.mat === -1 || materials[p.mat], at);
  assert(!p.solid || p.solid % 3 === 0 && p.solid <= p.indices, at);
  assert(p.mat >= 0 || p.solid, at + ' is neither drawn nor solid');
  const r = readPart(p, data);
  assert(r.pos.every(v => Math.abs(v) < 1600), at);
  assert(r.idx.every(i => i < p.count), at);
  if (r.light) assert(r.light[2].every(v => v <= lights.length), at);
  cursor = r.end; if (p.mat >= 0) triangles += p.indices / 3; solid += (p.solid || 0) / 3;
  groups.add(p.group);
}
assert.equal(cursor, data.length, 'Geometry.bytes has another length than Layout.json says');

// materials and pictures
const used = new Set(lights);
for (const m of materials) {
  assert(m.color.length === 4 && m.color.every(Number.isFinite), m.name);
  if (m.texture) { used.add(m.texture); assert(m.texture.endsWith('.png') ? magic(m.texture) === PNG : isJpeg(m.texture), m.texture); }
  if (m.normal) { used.add(m.normal); assert(isJpeg(m.normal), m.normal); }
}
for (const l of lights) assert(isJpeg(l), l);
assert(lights.length === 7 && daylight.length === 3);
for (const f of fs.readdirSync(OUT)) if (/^(map|t|n|light)\d+\.\w+$/.test(f)) assert(used.has(f), f + ' is not used');
assert.equal(magic('CampusMap.bytes'), PNG);

// names, camera spots, slides, people
assert.equal(marks.length, 6);
assert.equal(new Set(buildings.map(b => b.name)).size, buildings.length);
for (const b of buildings) {
  assert(groups.has('Landmarks/' + b.name) || groups.has('Buildings/' + b.name), b.name + ' has no geometry');
  assert([b.x, b.y, b.z].every(Number.isFinite) && b.height > 2 && b.w > 1 && b.d > 1, b.name);
}
for (const m of marks) assert(groups.has('Landmarks/' + m.name), m.name);
const keys = new Set(spots.map(s => s.key)), inMap = (x, z) => x > map.x && x < map.x + map.w && z < map.z && z > map.z - map.h;
for (const k of ['overview', 'gate', 'cherry', 'honkan', 'hall70', 'library', 'taki', 'west9', 'terrace']) assert(keys.has(k), 'no camera spot ' + k);
for (const p of places) assert(keys.has(p.spot) && inMap(p.x, p.z), p.name);
const cells = floors({layout, data});
for (const s of spots) {
  const f = floorAt(cells, s.pos.x, s.pos.z, s.pos.y);
  assert(Number.isFinite(f) && s.pos.y - f > .8, `camera spot ${s.key} is ${(s.pos.y - f).toFixed(2)} m above the floor`);
}
// the storeys offered on the web page: the camera stands on that floor, below a roof, and clear of walls and furniture
for (const [key, name] of Object.entries(ABOUT)) assert(keys.has(key) && buildings.some(b => b.name === name), 'about ' + key);
const eyes = Object.entries(FLOORS).flatMap(([name, list]) => {
  const b = buildings.find(b => b.name === name); assert(b, name);
  assert(list.every((f, i) => !i || f[2] > list[i - 1][2] + 2.5), name + ': storeys from bottom to top');
  return list.map(([storey, , y, pos, aim]) => ({at: name + ' ' + storey, b, y, pos, aim, room: 9}));
});
for (const {at, b, y, pos: [px, py, pz]} of eyes) {
  // the web page mixes the four cells around the camera, so all of them have to be floor
  for (const [x, z] of [[Math.floor(px), Math.floor(pz)], [Math.ceil(px), Math.floor(pz)], [Math.floor(px), Math.ceil(pz)], [Math.ceil(px), Math.ceil(pz)]]) {
    const f = floorAt(cells, x, z, py); assert(Math.abs(f - y) < .3, `${at}: the floor at ${x}, ${z} is at ${f}, not ${y}`);
    assert(cells[(z - FLOOR.z0) * FLOOR.nx + x - FLOOR.x0].at(-1) > py + .5, at + ' has no roof');
  }
  assert(py - y > 1.55 && py - y < 2, at + ': height of the eyes'); assert(Math.abs(px - b.x) < b.w / 2 && Math.abs(pz - b.z) < b.d / 2, at + ' is outside');
}
for (const p of parts) if (p.mat >= 0) {
  const {pos: v, idx} = readPart(p, data);
  for (let t = 0; t < idx.length; t += 3) for (const e of eyes) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]; let far = false;
    for (let k = 0; k < 3 && !far; k++) far = Math.min(v[a + k], v[b + k], v[c + k]) > e.pos[k] + .5 || Math.max(v[a + k], v[b + k], v[c + k]) < e.pos[k] - .5;
    if (far) continue;
    const u = [0, 1, 2].map(k => v[b + k] - v[a + k]), w = [0, 1, 2].map(k => v[c + k] - v[a + k]), n = Math.min(400, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...w)) / .1)) || 1;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) e.room = Math.min(e.room, Math.hypot(...[0, 1, 2].map(k => v[a + k] + (u[k] * i + w[k] * j) / n - e.pos[k])));
  }
}
for (const e of eyes) assert(e.room > .45, `${e.at}: something is ${e.room.toFixed(2)} m from the camera`);
// the avatar of the web page can walk from the open air to every one of these storeys and is stopped by the walls
{
  const {solidGrid, walkBy, solidParts, leapBy, headroom, wayBack, barred, JUMP, PULL} = new Function(fs.readFileSync('Tools/preview-solids.js', 'utf8') + ';return{solidGrid,walkBy,solidParts,leapBy,headroom,wayBack,barred,JUMP,PULL}')(), body = solidParts(parts);
  const grid = solidGrid(parts.flatMap(p => {
    const m = materials[p.mat], clear = m && (m.color[3] < 1 || m.cutoff) || p.group === 'Landscape/Trees', b = body(p); if (clear && !b) return [];
    const {pos, idx} = readPart(p, data); return [{pos, idx: clear ? idx.subarray(0, b) : idx, body: b}];
  }), FLOOR);
  const panes = solidGrid(parts.flatMap(p => { const m = materials[p.mat]; return m && p.group !== 'Landscape/Trees' && (m.color[3] < 1 || m.cutoff) ? [{...readPart(p, data), body: 0}] : []; }), FLOOR);
  // A jump from p towards dx, dz at v m/s, in steps of 1/30 s. Returns the landing.
  const leap = (p, dx, dz, v, at) => {
    const q = {...p}, room = Math.min(1.6, headroom(grid, p)); let vy = JUMP, top = p.y;
    for (let t = 0; t < 200; t++) {
      const old = {...q}, from = vy; vy = Math.max(-22, vy - PULL / 30); const end = leapBy(grid, panes, q, dx * v / 30, (from + vy) / 60, dz * v / 30); if (end === 'ceiling') vy = 0; top = Math.max(top, q.y);
      const l = Math.hypot(q.x - old.x, q.z - old.z), y = Math.max(q.y, old.y) + 1; if (l > 1e-3) assert(grid.cast(grid.within(Math.min(q.x, old.x) - .1, y - .1, Math.min(q.z, old.z) - .1, Math.max(q.x, old.x) + .1, y + .1, Math.max(q.z, old.z) + .1), old.x, y, old.z, (q.x - old.x) / l, 0, (q.z - old.z) / l, l) >= l, at + ': a jump leads through a wall');
      if (end !== 'floor') assert(headroom(grid, q) > room - .15, `${at}: the head is ${(1.6 - headroom(grid, q)).toFixed(2)} m in the ceiling`);
      if (end === 'floor') return {...q, top};
    }
    assert.fail(at + ': a jump does not end');
  };
  {
    const y = grid.ground(60, 20, 5), up = leap({x: 60, y, z: 20}, 0, 0, 0, 'lawn'); assert(Math.abs(up.y - y) < .06 && up.top - y > .7 && up.top - y < .9, 'height of a jump: ' + (up.top - y));
    // a pit 2 m deep behind a low wall: one can jump in but not out, and the page has to notice it
    const search = (g, from, to) => { let r; const way = wayBack(g, panes, from, to); do r = way.next(); while (!r.done); return r.value; };
    const pos = [], idx = [], quad = (...c) => { const n = pos.length / 3; pos.push(...c.flat()); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }, box = (x0, x1, y0, y1, z0, z1) => { for (const [x, u] of [[x0, x0], [x1, x1]]) quad([x, y0, z0], [u, y0, z1], [u, y1, z1], [x, y1, z0]); for (const z of [z0, z1]) quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]); };
    for (const deep of [2, 0]) {
      pos.length = idx.length = 0; box(600, 610, -3, 0, 600, 620); box(610, 610.2, -3, .7, 600, 620); box(610.2, 614, -3, -deep, 600, 620); box(614, 616, -3, 3, 600, 620);
      const pit = solidGrid([{pos, idx, body: 0}], {x0: 590, z0: 590, nx: 40, nz: 40}); assert(search(pit, {x: 612, y: -deep, z: 610}, {x: 609, y: 0, z: 610}) === (deep < 1), 'the way out of a pit of ' + deep + ' m');
    }
    assert(search(grid, {x: 60, y, z: 20}, {x: 64, y: grid.ground(64, 22, 5), z: 22}), 'the lawn is no trap');
  }
  for (const [name, [sx, sz]] of Object.entries({本館: [62, -46], 'Taki Plaza': [155, 110], 百年記念館: [160, 140]})) {
    const b = buildings.find(b => b.name === name), missing = new Set(FLOORS[name]), seen = new Set(), next = [];
    // what is nearer to a storey that is still missing comes first
    const add = (x, y, z) => { let d = 1e9; for (const f of missing) d = Math.min(d, Math.hypot(x / 2 - f[3][0], (y - f[2]) * 5, z / 2 - f[3][2]) | 0); (next[d] ??= []).push([x, y, z]); };
    add(sx * 2, grid.ground(sx, sz, 2), sz * 2);
    let steps = 0, through = 0; const walked = [];
    for (let from; missing.size && (from = next.find(l => l?.length)?.pop());) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [x, y, z] = from, tx = (x + dx) / 2, tz = (z + dz) / 2, p = {x: x / 2, y, z: z / 2};
      if (Math.abs(tx - b.x) > b.w / 2 + 12 || Math.abs(tz - b.z) > b.d / 2 + 12) continue;
      const floor = walkBy(grid, p, dx / 2, dz / 2); if (floor === null || p.y - floor > .6 || Math.hypot(p.x - tx, p.z - tz) > .12) continue;
      const key = tx + '|' + tz + '|' + Math.round(p.y / 1.5); if (seen.has(key)) continue;
      seen.add(key); add(x + dx, p.y, z + dz); steps++; if (grid.ground(p.x, p.z, p.y + 1.2) <= p.y + .1) walked.push(p); // not where a table or a second floor lies over the feet
      if (grid.cast(grid.within(Math.min(x / 2, tx), y + .9, Math.min(z / 2, tz), Math.max(x / 2, tx), y + 1.1, Math.max(z / 2, tz)), x / 2, y + 1, z / 2, dx, 0, dz, .5) < .5) through++;
      for (const f of missing) if (Math.abs(p.y - f[2]) < .1 && Math.hypot(tx - f[3][0], tz - f[3][2]) < 1.5) missing.delete(f);
    }
    assert(!missing.size, name + ': one cannot walk to ' + [...missing].map(f => f[0]).join(', '));
    assert(through < steps / 1000, `${name}: ${through} of ${steps} steps lead through a wall`);
    // jumps from all over the building, stairs included, stay below the ceilings and between the walls
    for (let i = 0, step = Math.max(1, Math.floor(walked.length / 300)); i < walked.length; i += step) for (let k = 0; k < 4; k++) leap(walked[i], Math.sin(i + k * Math.PI / 2), Math.cos(i + k * Math.PI / 2), k % 2 ? 7 : 2.6, `${name} at ${walked[i].x}, ${walked[i].y.toFixed(1)}, ${walked[i].z}`);
  }
}
// the characters: every choice of the wardrobe gives a complete figure whose feet touch the ground
let dressed = 0;
{
  const T = await import('./vendor/three.module.min.js'), {CAST, COLOURS, MOST, lookOf, makeFigure} = new Function('T', fs.readFileSync('Tools/preview-characters.js', 'utf8') + ';return{CAST,COLOURS,MOST,lookOf,makeFigure}')(T);
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), MOST), figure = makeFigure(mesh), m = new T.Matrix4(), corner = new T.Vector3();
  assert(CAST.length >= 4 && new Set(CAST.map(c => c.id)).size === CAST.length);
  for (const c of CAST) for (const [key, title, list] of c.parts) {
    assert(title && list.includes(c.look[key]) && new Set(list).size === list.length, c.id + ' ' + key);
    for (const v of list) {
      if (key !== 'style') assert(COLOURS[v], `${c.id}: no colour ${v}`);
      const look = {...c.look, [key]: v}, at = `${c.id} ${v}`; assert.deepEqual(lookOf(c, look), look, at); figure.dress(c, look); figure.rest(); dressed++; assert(mesh.count > 10 && mesh.count <= MOST, at);
      for (const pace of [0, 2.6, 7]) for (let k = 0; k < 40; k++) {
        figure.move(.025, {pace, vy: 0, mode: 'ground', tilt: 0, hit: 0}); if (k < 30) continue; figure.draw(new T.Matrix4()); let low = 9;
        for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); assert(m.elements.every(Number.isFinite), at); if (Math.abs(m.determinant()) > 1e-9) for (let n = 0; n < 8; n++) low = Math.min(low, corner.set((n & 1) - .5, (n >> 1 & 1) - .5, (n >> 2) - .5).applyMatrix4(m).y); }
        assert(low > -.06 && low < (pace > 3 ? .2 : .05), `${at} at ${pace} m/s: the feet are at ${low.toFixed(3)}`);
      }
    }
  }
  assert.deepEqual(lookOf(CAST[0], {style: '?', hair: 3}), CAST[0].look, 'an old choice that no longer exists');
}
const deck = JSON.parse(fs.readFileSync(OUT + 'Deck.json', 'utf8')), life = JSON.parse(fs.readFileSync(OUT + 'Life.json', 'utf8'));
assert(deck.slides.length > 0 && life.walks.length > 0 && rails.length > 50);
for (const [i, s] of deck.slides.entries()) {
  const at = 'slide ' + (i + 1);
  assert(typeof s.title === 'string' && typeof s.text === 'string' && [s.pos, s.aim].every(p => [p.x, p.y, p.z].every(Number.isFinite)), at);
  assert([undefined, 'auto', 'orbit', 'pan', 'push', 'still'].includes(s.motion), at + ' motion');
  // both are optional: without them the page keeps the weather and time of day of the visitor
  assert([undefined, 'sun', 'rain', 'snow'].includes(s.weather) && [undefined, 'day', 'night'].includes(s.time), at + ' weather or time');
}

// the photographs, introductions and stamps of the sightseeing mode (Tools/campus-photos.mjs)
const listed = fs.existsSync('Preview/photos/photos.json') ? JSON.parse(fs.readFileSync('Preview/photos/photos.json', 'utf8')) : null, laid = [];
if (listed) assert(listed.credit === CREDIT && listed.photos.length === Object.keys(PHOTOS).length, 'photos.json and campus-photos.mjs list different photos');
else console.warn('Preview/photos/photos.json is missing: the pictures themselves are not checked');
for (const [name, p] of Object.entries(PHOTOS)) {
  const at = 'photo ' + name, card = Object.entries(CARDS).find(([, c]) => c.photos.includes(name));
  assert(card && p.title && /^\d{4}\.(0[1-9]|1[0-2])$/.test(p.when) && p.size.length === 2, at);
  if (listed) {
    const l = listed.photos.find(l => l.file === name + '.jpg'); assert(l && l.width === p.size[0] && l.height === p.size[1], at + ' has another size in photos.json');
    assert(fs.readFileSync('Preview/photos/' + l.file).readUInt32BE(0) >>> 8 === 0xffd8ff, at + ' is not a JPEG');
  }
  assert(!p.pose !== !p.why && (!p.why || REASONS[p.why]), at + ' needs either a camera or a reason'); if (!p.pose) continue;
  const {pos, turn: [yaw, pitch, roll], fov, off} = p.pose; laid.push(name);
  assert([...pos, yaw, pitch, roll, fov].every(Number.isFinite) && pos.length === 3 && fov > 10 && fov < 90 && Math.abs(pitch) < .8 && Math.abs(roll) < .06 && off < 40 && (p.cut === undefined || p.cut > 0 && p.cut < 1), at + ' camera');
  // the page keeps the camera 1.55 m above the ground: lower ones would be moved away from their photo
  const [x, y, z] = pos, f = floorAt(cells, x, z, y); assert(Number.isFinite(f) && y - f > 1.45, `${at}: the camera is ${(y - f).toFixed(2)} m above the ground`);
  assert(cells[Math.round(z - FLOOR.z0) * FLOOR.nx + Math.round(x - FLOOR.x0)].at(-1) < y, at + ': the camera is below a roof');
  // the building it is about (else 本館, which all the others show) lies in the picture
  const b = buildings.find(b => b.name === (ABOUT[card[0]] || '本館')), [dx, dy, dz] = [b.x - x, b.y + b.height / 2 - y, b.z - z];
  const sx = dx * Math.cos(yaw) - dz * Math.sin(yaw), d = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)), deep = d * Math.cos(pitch) + dy * Math.sin(pitch), up = dy * Math.cos(pitch) - d * Math.sin(pitch), t = Math.tan(fov * Math.PI / 360);
  assert(deep > 5 && Math.abs(sx / deep / t / (p.size[0] / p.size[1])) < 1 && Math.abs(up / deep / t) < 1, `${at}: ${b.name} is not in the picture`);
}
assert(laid.length > 5, 'photos to compare');
for (const k of ['gate', 'honkan', 'library', 'taki', 'hall', 'cherry']) assert(CARDS[k]?.stamp && CARDS[k].photos.length, 'sightseeing: ' + k);
for (const [key, c] of Object.entries(CARDS)) {
  const at = 'introduction ' + key; assert((key === 'train' || keys.has(key)) && c.name && c.photos.every(n => PHOTOS[n]) && (!c.also || c.photos.includes(c.also) && PHOTOS[c.also].pose), at);
  assert(!c.text === !c.from.length && c.from.every(k => SOURCES[k]), at + ' names no source'); assert((c.text.match(/。/g) || []).length <= 3, at + ' is too long');
  if (c.stamp === true) assert(ABOUT[key], at + ' stamp'); else if (c.stamp) assert(c.stamp.length === 4 && c.stamp[0] < c.stamp[1] && c.stamp[2] < c.stamp[3] && inMap(c.stamp[0], c.stamp[2]) && inMap(c.stamp[1], c.stamp[3]), at + ' stamp');
}
for (const [name, url] of Object.values(SOURCES)) assert(name && (!url || url.startsWith('https://')), 'source ' + name);
for (const w of life.walks) for (const e of [w.a, w.b]) {
  const f = floorAt(cells, e.x, e.z, e.y + 1.5);
  assert(Math.abs(f - e.y) < .6, `walker at ${e.x}, ${e.z} is ${(e.y - f).toFixed(2)} m above the floor`);
}

// the crowd, the traffic lights and the ball (Tools/campus-people.mjs)
const {crowd, signal, ball, boxes, rooms} = life, limbs = life.shapes.length, colour = /^[0-9a-f]{6}$/i;
assert(life.poses.length % 48 === 0 && life.poses.every(o => o.p.length === limbs * 5 && o.p.every(Number.isFinite)), 'poses');
for (const [i, e] of crowd.entries()) {
  const at = `crowd ${i} (${e.act})`, look = e.look.split(',');
  assert(['walk', 'cross', 'stay', 'chase'].includes(e.act) && e.kind * 48 < life.poses.length, at);
  assert(look.length === 5 && look.every((c, k) => colour.test(c) || k === 4 && c === ''), at + ' look');
  for (const h of e.hold || []) assert(h.part < limbs && h.at.length === 3 && h.size.length === 3 && colour.test(h.color), at + ' hold');
  const points = e.act === 'stay' ? e.at : e.act === 'chase' ? [] : e.path;
  assert(points.length % 3 === 0 && points.every(Number.isFinite) && (e.act !== 'walk' && e.act !== 'cross' || points.length >= 6 && e.speed > 0), at);
  for (let k = 0; k < points.length; k += 3) {
    const f = floorAt(cells, points[k], points[k + 2], points[k + 1] + 1.5);
    assert(Math.abs(f - points[k + 1]) < .6, `${at} at ${points[k]}, ${points[k + 2]} is ${(points[k + 1] - f).toFixed(2)} m above the floor`);
  }
}
// the people inside: in their room, on its floor (or on a chair) and below a roof
const inside = rooms.map(() => 0);
for (const [i, e] of crowd.entries()) if (e.room) {
  const o = rooms[e.room - 1], points = e.path ?? e.at, at = `crowd ${i} in ${o?.name}`; assert(o, at); inside[e.room - 1]++;
  for (let k = 0; k < points.length; k += 3) {
    const [x, y, z] = points.slice(k, k + 3), c = cells[Math.round(z - FLOOR.z0) * FLOOR.nx + Math.round(x - FLOOR.x0)];
    assert(Math.abs(x - o.x) <= o.w / 2 && Math.abs(z - o.z) <= o.d / 2 && Math.abs(y - o.y) < .4, at + ' is outside of it');
    assert(c.at(-1) > y + 1.8, `${at} has no roof at ${x}, ${z}`);
  }
}
assert(rooms.length > 5 && inside.every(n => n > 2), 'an empty room');
// Roofs.bytes holds the same heights as the floors above
{
  const b = fs.readFileSync(OUT + 'Roofs.bytes'), {nx, nz} = FLOOR; let o = 8; const idat = [];
  assert(b.readUInt32BE(16) === nx && b.readUInt32BE(20) === nz, 'size of Roofs.bytes');
  while (o < b.length) { const l = b.readUInt32BE(o); if (b.toString('latin1', o + 4, o + 8) === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + l)); o += l + 12; }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  for (let j = 0; j < nz; j += 7) for (let i = 0; i < nx; i += 7) { const p = (nz - 1 - j) * (nx * 3 + 1) + 1 + i * 3; assert(Math.abs(raw.readUInt16BE(p) / 256 - 40 - (cells[j * nx + i].at(-1) ?? -30)) < .01, `roof at ${i}, ${j}`); }
}
assert(ball.size > 0 && [ball.x, ball.y, ball.z].every(Number.isFinite) && boxes.every(b => colour.test(b.color)));
assert(signal.period > 0 && signal.walk.length === 4 && signal.car.length === 6);
for (const l of signal.lamps) assert('gyr'.includes(l.color) && ['walk', 'car'].includes(l.who) && [0, 1].includes(l.axis) && l.at.length === 3, 'lamp');
// cars and people of one street must not have green at the same moment as the other street
for (let u = 0; u < signal.period; u += .25) assert(![0, 1].every(a => u >= signal.car[a * 3] && u < signal.car[a * 3 + 2]), 'both streets have green at ' + u);

// the neighbourhood, the skyline and the mountains (Tools/campus-town.mjs)
const town = JSON.parse(fs.readFileSync(OUT + 'Town.json', 'utf8')), things = fs.readFileSync(OUT + 'TownThings.bytes');
assert(town.heights.length === town.xs.length * town.zs.length && town.heights.every(Number.isFinite), 'ground of the town');
assert(things.length % 12 === 0 && things.length > 12e4 && magic('TownMap.bytes') === PNG);
for (let i = 0; i < things.length; i += 12) assert(things[i + 10] < 3 && things[i + 6] && things[i + 7] && things[i + 8], 'thing ' + i / 12);
assert(town.towers.length > 100 && town.towers.every(t => t.top > t.foot && colour.test(t.color)));
const count = town.ridges[0].points.length; assert(town.ridges.every(o => o.points.length === count && o.points.every(Number.isFinite)));
let summit = [0, 0]; for (let i = 0; i < count; i += 2) { const k = town.ridges[0].points[i + 1] / town.ridges[0].points[i]; if (k > summit[1]) summit = [town.from + i / 2 * town.step, k]; }
assert(Math.abs(summit[0] - 252.5) < 1, 'Mt. Fuji is at ' + summit[0] + ' degrees');

// start scene and web page
const scene = fs.readFileSync('Assets/Scenes/Start.unity', 'utf8'), guid = f => fs.readFileSync(f + '.meta', 'utf8').match(/guid: (\w+)/)[1];
assert(scene.includes(guid('Assets/CampusLoader.cs')));
assert(fs.readFileSync('ProjectSettings/EditorBuildSettings.asset', 'utf8').includes(guid('Assets/Scenes/Start.unity')));
const page = fs.readFileSync('Preview/index.html', 'utf8');
assert(!/\{\{[A-Z]+\}\}/.test(page), 'the page still has an empty placeholder');
assert(page.includes(JSON.stringify(PHOTOS)) && page.includes(CREDIT) && !page.includes('{{SIGHTS_DATA}}'), 'the photos of the page are older than campus-photos.mjs: run Tools/preview.mjs');
assert(page.includes(`"offset":${parts.at(-1).offset}`), 'the page is older than the data: run Tools/preview.mjs');
// the script of the page is put together from several files: do they fit together?
const script = page.slice(page.lastIndexOf('<script type=module>') + 20, page.lastIndexOf('</script>')).replace(/^\s*import [^\n]*\n/, '');
new (async () => {}).constructor(script);
// English: every Japanese text of the page has to be in the dictionary of Tools/preview-lang.js. All that lack one are listed.
{
  const source = f => fs.readFileSync('Tools/' + f, 'utf8').replace(/\r\n/g, '\n'), lang = new Function(source('preview-lang.js') + ';return lang')(), lacking = new Map();
  lang.use('en');
  const check = (text, where, attribute) => { lang.missing.clear(); if (lang.JAPANESE.test(lang.tr(text, attribute))) for (const s of lang.missing) lacking.set(s, where); };
  const markup = (html, where) => {
    for (const [, name, value] of html.matchAll(/\b(title|aria-label|alt|placeholder)="([^"]*)"/g)) check(value, where, name);
    for (const text of html.replace(/<!--[^]*?-->/g, '').replace(/<(script|style)\b[^]*?<\/\1>/g, '<>').split(/<[^>]*>/)) check(text, where);
  };
  // the strings of a script, without its comments and regular expressions; returns the place after the closing brace
  const strings = (js, where, i = 0) => {
    for (let depth = 0, before = ''; i < js.length; i++) {
      const c = js[i];
      if (js.startsWith('//', i)) { i = js.indexOf('\n', i); if (i < 0) return js.length; continue; }
      if (js.startsWith('/*', i)) { i = js.indexOf('*/', i) + 1; continue; }
      if (c === '/' && /[=(,:;!&|?{}[\n]|^$/.test(before)) for (let set = false; js[++i] !== '/' || set;) { if (js[i] === '\\') i++; else if (js[i] === '[') set = true; else if (js[i] === ']') set = false; }
      else if (c === "'" || c === '"' || c === '`') {
        let text = '';
        while (js[++i] !== c) {
          if (js[i] === '\\') text += js[i] + js[++i];
          else if (c === '`' && js.startsWith('${', i)) { i = strings(js, where, i + 2); text += '<>'; } else text += js[i];
        }
        markup(text, where);
      } else if (c === '{') depth++; else if (c === '}' && !depth--) return i;
      if (/\S/.test(c)) before = c;
    }
    return i;
  };
  const template = source('preview.html'), [head, module] = template.split('<script type=module>');
  markup(head, 'preview.html'); for (const [, js] of head.matchAll(/<script>([^]*?)<\/script>/g)) strings(js, 'preview.html');
  strings(module.slice(0, module.lastIndexOf('</script>')), 'preview.html');
  for (const f of fs.readdirSync('Tools')) if (/^preview-.*\.js$/.test(f) && f !== 'preview-lang.js') strings(source(f), f);
  for (const b of buildings) check(b.name, 'campus-names.mjs');
  for (const p of places) check(p.name, 'campus-spots.mjs');
  for (const [storey, room] of Object.values(FLOORS).flat()) check(storey + '　' + room, 'campus-spots.mjs');
  for (const s of deck.slides) if (lang.SLIDES[s.title] === undefined || lang.SLIDES[s.text] === undefined) lacking.set(s.title + ' / ' + s.text, 'Deck.json (SLIDES)');
  for (const s of [CREDIT, ...Object.values(REASONS), ...Object.values(PHOTOS).flatMap(p => [p.title, p.note || '']), ...Object.values(SOURCES).map(s => s[0]), ...Object.values(CARDS).flatMap(c => [c.name, c.text])]) check(s, 'campus-photos.mjs');
  assert(!lacking.size, `${lacking.size} texts have no English in Tools/preview-lang.js:\n` + [...lacking].map(([s, where]) => `  ${where}: ${s}`).join('\n'));
}
console.log('PASS', parts.length, 'parts,', triangles, 'triangles drawn,', solid, 'solid,', materials.length, 'materials,',
  buildings.length, 'buildings,', spots.length, 'camera spots,', eyes.length, 'storeys,', crowd.length + life.walks.length, `people (${inside.reduce((a, b) => a + b)} indoors),`, dressed, 'looks of the avatar,', things.length / 12, 'houses and trees around,', deck.slides.length, 'slides,', laid.length, 'of', Object.keys(PHOTOS).length, 'photos to compare,', (page.length / 1e6).toFixed(1), 'MB page');
