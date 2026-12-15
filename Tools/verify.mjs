import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir='Assets/Resources/Ookayama/';
const data=fs.readFileSync(dir+'Geometry.bytes');
const {parts,materials,marks}=JSON.parse(fs.readFileSync(dir+'Layout.json'));
let cursor=0,tris=0;
const groups=new Map();
for(const p of parts){
 assert.equal(cursor,p.offset);
 assert(p.count>0&&p.count%3===0&&materials[p.mat]);
 assert(p.origin.every(Number.isFinite));
 if(groups.has(p.group))assert.deepEqual(groups.get(p.group),p.origin);
 groups.set(p.group,p.origin);
 const n=p.count*(3+(p.uv?2:0)+(p.normals?3:0));
 const v=new Float32Array(data.buffer,data.byteOffset+p.offset,n);
 assert(v.every(Number.isFinite),p.name);
 assert(v.subarray(0,p.count*3).every(x=>Math.abs(x)<1600));
 cursor+=4*n;tris+=p.count/3;
}
assert.equal(cursor,data.length);
for(const m of materials){
 assert(m.color.length===4&&m.color.every(Number.isFinite));
 if(m.texture)assert.equal(fs.readFileSync(dir+m.texture).readUInt32BE(0),0x89504e47);
}
assert.equal(marks.length,6);
for(const m of marks)assert(groups.has('Landmarks/'+m.name)&&m.height>5&&Number.isFinite(m.y)&&Math.abs(m.y)<15);
// 105 V0.2 outlines plus 石川台5号館 and 石川台9号館 (Tools/buildings.mjs)
assert.equal([...groups.keys()].filter(k=>k.startsWith('Buildings/')).length,107);
const terrain=parts.find(p=>p.group==='Landscape/Terrain'&&p.name==='Terrain');
assert(terrain&&terrain.solid,'walkable terrain mesh missing');
assert.equal(fs.readFileSync(dir+'CampusMap.bytes').readUInt32BE(0),0x89504e47);
const life=JSON.parse(fs.readFileSync(dir+'Life.json','utf8'));
assert(life&&typeof life==='object');
const scene=fs.readFileSync('Assets/Scenes/Start.unity','utf8');
const guid=f=>fs.readFileSync(f+'.meta','utf8').match(/guid: (\w+)/)[1];
assert(scene.includes(guid('Assets/CampusLoader.cs')));
assert(fs.readFileSync('ProjectSettings/EditorBuildSettings.asset','utf8').includes(guid('Assets/Scenes/Start.unity')));
console.log('PASS',parts.length,'meshes',tris,'triangles',materials.length,'materials',cursor,'bytes');
