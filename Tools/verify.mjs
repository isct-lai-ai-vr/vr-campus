// Checks the data of Assets/Resources/Ookayama and the web page:  node Tools/verify.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {OUT, load, readPart, floors, floorAt} from './campus-data.mjs';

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
const deck = JSON.parse(fs.readFileSync(OUT + 'Deck.json', 'utf8')), life = JSON.parse(fs.readFileSync(OUT + 'Life.json', 'utf8'));
assert(deck.slides.length > 0 && life.walks.length > 0 && rails.length > 50);
for (const w of life.walks) for (const e of [w.a, w.b]) {
  const f = floorAt(cells, e.x, e.z, e.y + 1.5);
  assert(Math.abs(f - e.y) < .6, `walker at ${e.x}, ${e.z} is ${(e.y - f).toFixed(2)} m above the floor`);
}

// start scene and web page
const scene = fs.readFileSync('Assets/Scenes/Start.unity', 'utf8'), guid = f => fs.readFileSync(f + '.meta', 'utf8').match(/guid: (\w+)/)[1];
assert(scene.includes(guid('Assets/CampusLoader.cs')));
assert(fs.readFileSync('ProjectSettings/EditorBuildSettings.asset', 'utf8').includes(guid('Assets/Scenes/Start.unity')));
const page = fs.readFileSync('Preview/index.html', 'utf8');
assert(!/\{\{[A-Z]+\}\}/.test(page), 'the page still has an empty placeholder');
assert(page.includes(`"offset":${parts.at(-1).offset}`), 'the page is older than the data: run Tools/preview.mjs');
// the script of the page is put together from several files: do they fit together?
const script = page.slice(page.lastIndexOf('<script type=module>') + 20, page.lastIndexOf('</script>')).replace(/^\s*import [^\n]*\n/, '');
new (async () => {}).constructor(script);
console.log('PASS', parts.length, 'parts,', triangles, 'triangles drawn,', solid, 'solid,', materials.length, 'materials,',
  buildings.length, 'buildings,', spots.length, 'camera spots,', deck.slides.length, 'slides,', (page.length / 1e6).toFixed(1), 'MB page');
