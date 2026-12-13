import {westGrade,gradeGrid,buildWestSteps} from './west-steps.js?v=7'
import {crossing,field,mainField,railPath,tunnels} from './alignment.js';
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

// --- Ookayama Hilly Topography & Sunken Tokyu Railway Cutting ---
// Real Ookayama slopes ~6m up from the West Athletic Ground valley (0m) to the East Main Gate/Honkan plateau (+6m),
// while the Tokyu Oimachi & Meguro Lines cut through a deep trench (y = -1.2m) passing UNDERNEATH the campus overpass bridge
// and into the tunnel portal beneath Ookayama Station!

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Railway cutting centerline from West (s=0) to Tunnel Portal under Station (s≈154)
const RAIL_P0 = { x: -115.0, z: -96.5 };
const RAIL_TX = 0.9325;
const RAIL_TZ = -0.3608;
const RAIL_NX = 0.3608;
const RAIL_NZ = 0.9325;
const RAIL_FLOOR_Y = -1.2;

function railCoords(x, z) {
  const dx = x - RAIL_P0.x;
  const dz = z - RAIL_P0.z;
  return {
    s: dx * RAIL_TX + dz * RAIL_TZ,
    d: dx * RAIL_NX + dz * RAIL_NZ,
  };
}

// Metric X east, Z south. The cadastral stair runs from the plaza to the Green Hill.
function campusTrees(source,rails,roads) {
  const corridors=rails.map(p=>[p,5]);
  for(const {p,k} of roads) corridors.push([p,k==='major'?4.3:k==='road'?2.9:1.6]);
  corridors.push([crossing,6.1]);
  const keep = source.filter(([x,z]) => {
    if (x>12 && x<130 && z>-81 && z<55) return false;
    if (x>77 && x<124 && z>=-155 && z<=-81) return false;
    for (const [p,clearance] of corridors) for (let i=2;i<p.length;i+=2) {
      const dx=p[i]-p[i-2], dz=p[i+1]-p[i-1];
      const u=x-p[i-2], v=z-p[i-1];
      const t=Math.min(1,Math.max(0,(dx*u+dz*v)/(dx*dx+dz*dz||1)));
      if (Math.hypot(u-t*dx,v-t*dz)<clearance) return false;
    }
    return true;
  });
  // Match the Honkan promenade's centerline. Both trees of each pair share one station.
  const a = 7.8*Math.PI/180;
  for (let k=-6;k<=6;k++) {
    const d=9*k;
    for (const side of [-1,1]) {
      const u=side*5.7;
      keep.push([92.95+u*Math.cos(a)-d*Math.sin(a), -9+u*Math.sin(a)+d*Math.cos(a),1,1.04+.055*Math.cos(k)]);
    }
  }
  return keep;
}

function greenHill() {
  const out=[], angle=8.07*Math.PI/180, c=Math.cos(angle),s=Math.sin(angle);
  const clamp=v=>Math.max(0,Math.min(1,v));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
  // Local u runs across the steps, d goes uphill. The existing model includes
  // a sloping lawn, 26 treads and a landing at model height 3.8.
  function point(u,d) {
    const edge=smooth((u+21)/6)*smooth((21-u)/7)*smooth((42-d)/10.5);
    const start=4.35+9.4*smooth((6-u)/6);
    const rise=clamp((d-start)/(25.5-start));
    const height=(3.8*rise-.065)*edge-.18*(1-edge);
    return [97.09+.92*(u*c+d*s),.92*height,-111.12+.92*(u*s-d*c)];
  }
  for(let i=-42;i<42;i++) for(let k=8;k<84;k++){
    const u=i/2,d=k/2;
    const a=point(u,d),b=point(u+.5,d),e=point(u,d+.5),f=point(u+.5,d+.5);
    out.push(...a,...b,...f,...a,...f,...e);
  }
  return out;
}


function baseHillY(x, z) {
  // Smooth east-west Ookayama hillside: West Athletic Valley (~0m) -> East Honkan/Library/Taki Plaza Plateau (+6.0m)
  let h = 6.0 * smoothstep(-88, 42, x);
  // North Campus wooded hill around tennis courts & North bldgs (rises gently above valley)
  const ndx = (x + 58) / 105;
  const ndz = (z + 218) / 68;
  const nDist2 = ndx * ndx + ndz * ndz;
  if (nDist2 < 1.0) {
    const mound = (1 - nDist2);
    h += 3.2 * mound * mound;
  }
  // Gentle Midorigaoka NW slope
  const mdx = (x + 270) / 150;
  const mdz = (z + 275) / 130;
  const mDist2 = mdx * mdx + mdz * mdz;
  if (mDist2 < 1.0) {
    const m = 1 - mDist2;
    h += 2.6 * m * m;
  }
  return westGrade(x,z,h);
}

function terrainY(x, z) {
  const bh = baseHillY(x, z);
  const { s, d } = railCoords(x, z);
  // Carve deep sunken Tokyu railway trench across campus, closing back over the tunnel east of s≈154
  const along = smoothstep(-55, -8, s) * (1 - smoothstep(156, 166, s));
  if (along <= 0.0001) return bh;
  const cross = 1 - smoothstep(9.5, 20.5, Math.abs(d));
  const cut = along * cross;
  return bh * (1 - cut) + RAIL_FLOOR_Y * cut;
}

// Check if a road/walkway point lies on the Campus Overpass Bridge spanning over the railway cutting
function isOnOverpassBridge(x, z) {
  const { s, d } = railCoords(x, z);
  return s >= 166 && s <= 204 && Math.abs(d) <= 24;
}

function roadSurfaceY(x, z) {
  if (isOnOverpassBridge(x, z)) return baseHillY(x, z);
  return terrainY(x, z);
}

// --- Procedural Realistic Campus Textures ---

function makeFacadeTexture({ wallHex, bandHex, winHex, frameHex, accentHex, floors = 4, cols = 6, brick = false }) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 256);

  if (brick) {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 0; y < 256; y += 8) {
      ctx.fillRect(0, y, 256, 1);
      const off = (y % 16 === 0) ? 0 : 12;
      for (let x = off; x < 256; x += 24) ctx.fillRect(x, y, 1, 8);
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.035)';
    for (let y = 0; y < 256; y += 16) ctx.fillRect(0, y, 256, 1);
    for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 1, 256);
  }

  const fh = 256 / floors;
  const cw = 256 / cols;
  for (let f = 0; f < floors; f++) {
    const y0 = f * fh;
    ctx.fillStyle = bandHex;
    ctx.fillRect(0, y0, 256, fh * 0.34);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, y0 + fh * 0.34, 256, 2);

    const wy = y0 + fh * 0.38;
    const wh = fh * 0.50;
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + 5;
      const ww = cw - 10;
      ctx.fillStyle = frameHex;
      ctx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);
      const grad = ctx.createLinearGradient(0, wy, 0, wy + wh);
      grad.addColorStop(0, winHex);
      grad.addColorStop(1, accentHex || '#1e2c3a');
      ctx.fillStyle = grad;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(220,234,248,0.14)';
      ctx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.35);
      ctx.fillStyle = frameHex;
      ctx.fillRect(wx + ww * 0.5 - 0.7, wy, 1.4, wh);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeNoiseTexture(baseHex, speckleDark, speckleLight, size = 256, repeat = 18) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 3200; i++) {
    const x = rnd() * size, y = rnd() * size, s = 1 + rnd() * 2.5;
    ctx.fillStyle = rnd() > 0.5 ? speckleDark : speckleLight;
    ctx.fillRect(x, y, s, s);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeTurfTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#5b8a47' : '#63944e';
    ctx.fillRect(0, i * 32, 512, 32);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 464, 464);
  ctx.beginPath();
  ctx.moveTo(24, 256);
  ctx.lineTo(488, 256);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(256,256,464*9.15/field.width,464*9.15/field.length,0,0,Math.PI*2);
  for(const end of [-1,1])ctx.strokeRect(256-464*20/field.width,256+end*232,464*40/field.width,-end*464*16/field.length);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeWoodDeckTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a4835e';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    ctx.fillStyle = (y % 20 === 0) ? 'rgba(255,240,220,0.08)' : 'rgba(60,35,15,0.08)';
    ctx.fillRect(0, y, 256, 9);
    ctx.fillStyle = 'rgba(45,28,12,0.28)';
    ctx.fillRect(0, y + 9, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makePavingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cfc9bc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(95,90,82,0.18)';
  ctx.lineWidth = 1.5;
  for (let y = 0; y < 256; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  for (let x = 0; x < 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createSkyDome() {
  const geo = new THREE.SphereGeometry(1800, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3a6fb5) },
      midColor: { value: new THREE.Color(0x88b8e6) },
      horizonColor: { value: new THREE.Color(0xdce8f4) },
      bottomColor: { value: new THREE.Color(0xc5ccd4) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col;
        if (h >= 0.0) {
          float t1 = smoothstep(0.0, 0.22, h);
          float t2 = smoothstep(0.18, 0.85, h);
          col = mix(horizonColor, midColor, t1);
          col = mix(col, topColor, t2);
        } else {
          col = mix(horizonColor, bottomColor, smoothstep(0.0, 0.25, -h));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function createEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(createSkyDome());
  const sun = new THREE.DirectionalLight(0xfff6e8, 2.0);
  sun.position.set(60, 80, 50);
  envScene.add(sun);
  envScene.add(new THREE.HemisphereLight(0xd6eaff, 0x827f78, 1.2));
  const tex = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  return tex;
}

// --- Geometry Builders (Terrain-Conforming Polygons, Plinth Buildings, Sloped Roads) ---

function makeShapeFromFlatXZ(flat) {
  if (!flat || flat.length < 6) return null;
  const shape = new THREE.Shape();
  shape.moveTo(flat[0], -flat[1]);
  for (let i = 2; i < flat.length - 1; i += 2) shape.lineTo(flat[i], -flat[i + 1]);
  shape.closePath();
  return shape;
}

function buildTerrainPolygonGeo(flat, yOffset, useBaseHill = false) {
  const shape = makeShapeFromFlatXZ(flat);
  if (!shape) return null;
  const geom = new THREE.ShapeGeometry(shape);
  geom.rotateX(-Math.PI / 2);
  const g = geom.index ? geom.toNonIndexed() : geom;
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = (useBaseHill ? baseHillY(x, z) : terrainY(x, z)) + yOffset;
    pos.setY(i, y);
  }
  g.computeVertexNormals();
  return g;
}

function buildExtrudedBuildingParts(flat, height, wallTileW = 16, wallTileH = 14) {
  const pts = [];
  let sumX = 0, sumZ = 0;
  for (let i = 0; i < flat.length - 1; i += 2) {
    pts.push([flat[i], flat[i + 1]]);
    sumX += flat[i];
    sumZ += flat[i + 1];
  }
  if (pts.length < 3) return null;

  // Ground each building solidly into the hillside: top at maxTerrain + height, base skirt buried 5m below minTerrain!
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const ty = terrainY(pts[i][0], pts[i][1]);
    if (ty < minY) minY = ty;
    if (ty > maxY) maxY = ty;
  }
  const cy = terrainY(sumX / pts.length, sumZ / pts.length);
  const y0 = Math.min(minY, cy) - 3.5;
  const y1 = Math.max(cy, (minY + maxY) * 0.5) + height;
  const totalH = y1 - y0;

  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    area2 += a[0] * (-b[1]) - b[0] * (-a[1]);
  }
  if (area2 < 0) pts.reverse();

  const wPos = [];
  const wUv = [];
  const vMax = Math.max(0.5, totalH / wallTileH);

  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.15) continue;
    const uMax = len / wallTileW;
    wPos.push(
      a[0], y0, a[1],  b[0], y0, b[1],  b[0], y1, b[1],
      a[0], y0, a[1],  b[0], y1, b[1],  a[0], y1, a[1]
    );
    wUv.push(
      0, 0,  uMax, 0,  uMax, vMax,
      0, 0,  uMax, vMax,  0, vMax
    );
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
  wallGeo.computeVertexNormals();

  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], -pts[i][1]);
  shape.closePath();
  let roofGeo = new THREE.ShapeGeometry(shape);
  roofGeo.rotateX(-Math.PI / 2);
  roofGeo.translate(0, y1 + 0.02, 0);
  roofGeo = roofGeo.index ? roofGeo.toNonIndexed() : roofGeo;
  roofGeo.computeVertexNormals();

  return { wallGeo, roofGeo };
}

function buildSlopedRibbonGeo(flat, width, yOffset, heightFn, uvScale = 10, maxSegLen = 10) {
  const n = Math.floor(flat.length / 2);
  if (n < 2) return null;
  const hw = width * 0.5;
  const pos = [];
  const uv = [];
  let accum = 0;

  for (let i = 0; i < n - 1; i++) {
    const sx0 = flat[i * 2], sz0 = flat[i * 2 + 1];
    const sx1 = flat[(i + 1) * 2], sz1 = flat[(i + 1) * 2 + 1];
    const segDx = sx1 - sx0, segDz = sz1 - sz0;
    const segLen = Math.hypot(segDx, segDz);
    if (segLen < 0.08) continue;

    const steps = Math.max(1, Math.ceil(segLen / maxSegLen));
    const nx = (-segDz / segLen) * hw;
    const nz = (segDx / segLen) * hw;

    for (let st = 0; st < steps; st++) {
      const t0 = st / steps;
      const t1 = (st + 1) / steps;
      const x0 = sx0 + segDx * t0, z0 = sz0 + segDz * t0;
      const x1 = sx0 + segDx * t1, z1 = sz0 + segDz * t1;
      const subLen = segLen / steps;
      const ext = st === 0 || st === steps - 1 ? Math.min(hw * 0.35, 0.9) : 0;
      const ux = segDx / segLen, uz = segDz / segLen;
      const ax = x0 - (st === 0 ? ux * ext : 0);
      const az = z0 - (st === 0 ? uz * ext : 0);
      const bx = x1 + (st === steps - 1 ? ux * ext : 0);
      const bz = z1 + (st === steps - 1 ? uz * ext : 0);

      const yAL = heightFn(ax + nx, az + nz) + yOffset;
      const yAR = heightFn(ax - nx, az - nz) + yOffset;
      const yBL = heightFn(bx + nx, bz + nz) + yOffset;
      const yBR = heightFn(bx - nx, bz - nz) + yOffset;

      const u0 = accum / uvScale;
      const u1 = (accum + subLen) / uvScale;
      accum += subLen;

      pos.push(
        ax + nx, yAL, az + nz,
        bx + nx, yBL, bz + nz,
        bx - nx, yBR, bz - nz,

        ax + nx, yAL, az + nz,
        bx - nx, yBR, bz - nz,
        ax - nx, yAR, az - nz
      );
      uv.push(
        0, u0,  0, u1,  1, u1,
        0, u0,  1, u1,  1, u0
      );
    }
  }
  if (!pos.length) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geom.computeVertexNormals();
  return geom;
}

function safeMerge(geos) {
  const valid = geos.filter((g) => g && g.attributes.position && g.attributes.position.count > 0);
  if (!valid.length) return null;
  const normalized = valid.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    if (!ng.attributes.normal) ng.computeVertexNormals();
    if (!ng.attributes.uv) {
      const cnt = ng.attributes.position.count;
      ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(cnt * 2), 2));
    }
    return ng;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged;
}

function pointInFlatPoly(x, z, flat) {
  let inside = false;
  const n = Math.floor(flat.length / 2);
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = flat[i * 2], zi = flat[i * 2 + 1];
    const xj = flat[j * 2], zj = flat[j * 2 + 1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) + 1e-12) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

// --- Main Campus 3D Map Controller ---

export function initCampusMap({ container, pinLayer, data, buildings, onSelect }) {
  const origin = data.origin;
  const toXZ = (lon, lat) => [
    (lon - origin.lon) * origin.mLon,
    -(lat - origin.lat) * origin.mLat,
  ];

  // Renderer
  const compact = matchMedia("(max-width:850px), (pointer:coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: !compact, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.35 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd2e1f0);
  scene.fog = new THREE.FogExp2(0xd6e3f0, 0.00095);
  scene.environment = createEnvironment(renderer);
  scene.add(createSkyDome());

  // Camera & OrbitControls
  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 1, 3200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.touches.ONE = THREE.TOUCH.PAN;
  controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
  controls.screenSpacePanning = false;
  controls.dampingFactor = 0.075;
  controls.maxPolarAngle = Math.PI * 0.455;
  controls.minPolarAngle = 0.14;
  controls.minDistance = 15;
  controls.maxDistance = 880;
  controls.panSpeed = 0.9;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 1.05;

  // Lighting
  scene.add(new THREE.HemisphereLight(0xd8ecff, 0x76746b, 0.92));

  const sun = new THREE.DirectionalLight(0xfff5e4, 2.25);
  sun.position.set(220, 340, 240);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(compact ? 1024 : 2048);
  sun.shadow.camera.near = 60;
  sun.shadow.camera.far = 1150;
  const sd = 390;
  sun.shadow.camera.left = -sd;
  sun.shadow.camera.right = sd;
  sun.shadow.camera.top = sd;
  sun.shadow.camera.bottom = -sd;
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.06;
  sun.target.position.set(10, 2, 15);
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xb8d4f4, 0.45);
  fill.position.set(-220, 140, -180);
  scene.add(fill);

  // Layer groups
  const layers = {
    ground: new THREE.Group(),
    roads: new THREE.Group(),
    context: new THREE.Group(),
    surround: new THREE.Group(),
    trees: new THREE.Group(),
    models: new THREE.Group(),
  };
  Object.values(layers).forEach((g) => scene.add(g));

  // --- 1. Sculpted Continuous Hilly Terrain Mesh (with carved railway cutting & colored embankments!) ---
  const campusPolys = data.campusPolys || [];
  const tWidth = 1280, tDepth = 1280, tSeg = 180;
  const terrainGeo = gradeGrid(tWidth,tDepth,tSeg);

  const tPos = terrainGeo.attributes.position;
  const tCol = new Float32Array(tPos.count * 3);
  const cUrban = new THREE.Color(0xcbc8bf);
  const cCampus = new THREE.Color(0xb8b5aa);
  const cSlopeGreen = new THREE.Color(0x5b7c46);
  const cTrenchFloor = new THREE.Color(0x6e685e);
  const cTmp = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const y = terrainY(x, z);
    tPos.setY(i, y);

    const { s, d } = railCoords(x, z);
    const inCutting = s > -45 && s < 161;
    const absD = Math.abs(d);
    let inCampus = false;
    for (let k = 0; k < campusPolys.length; k++) {
      if (pointInFlatPoly(x, z, campusPolys[k].pts)) { inCampus = true; break; }
    }

    if (inCutting && absD < 10.5) {
      cTmp.copy(cTrenchFloor);
    } else if (inCutting && absD < 21.0) {
      // Green sloped grass embankment along both sides of the railway cutting!
      cTmp.copy(cSlopeGreen).lerp(inCampus ? cCampus : cUrban, smoothstep(14, 21, absD) * 0.45);
    } else if (inCampus) {
      cTmp.copy(cCampus);
    } else {
      cTmp.copy(cUrban);
    }
    tCol[i * 3] = cTmp.r;
    tCol[i * 3 + 1] = cTmp.g;
    tCol[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: makeNoiseTexture('#ffffff', 'rgba(0,0,0,0.045)', 'rgba(255,255,255,0.04)', 256, 36),
    roughness: 0.93,
    metalness: 0.0,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  layers.ground.add(terrainMesh);

  // Far horizon skirt beyond sculpted terrain so fog blends infinitely
  const farPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3600, 3600),
    new THREE.MeshStandardMaterial({ color: 0xcbc8bf, roughness: 0.95 })
  );
  farPlane.rotation.x = -Math.PI / 2;
  farPlane.position.y = -2.2;
  layers.ground.add(farPlane);

  // Subtle campus boundary outline conforming to terrain
  const borderLineMat = new THREE.LineBasicMaterial({ color: 0x6f8d63, transparent: true, opacity: 0.55 });
  campusPolys.forEach((cp) => {
    const lPts = [];
    for (let i = 0; i < cp.pts.length - 1; i += 2) {
      const px = cp.pts[i], pz = cp.pts[i + 1];
      lPts.push(new THREE.Vector3(px, terrainY(px, pz) + 0.16, pz));
    }
    if (lPts.length > 2) {
      lPts.push(lPts[0].clone());
      layers.ground.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lPts), borderLineMat));
    }
  });

  // OSM Landcover areas conforming to terrain
  const grassMat = new THREE.MeshStandardMaterial({
    map: makeNoiseTexture('#63894c', 'rgba(30,55,20,0.09)', 'rgba(180,210,120,0.08)', 256, 16),
    roughness: 0.95,
  });
  const woodFloorMat = new THREE.MeshStandardMaterial({
    map: makeNoiseTexture('#4d723c', 'rgba(20,40,15,0.12)', 'rgba(130,170,90,0.07)', 256, 12),
    roughness: 0.96,
  });
  const turfMat = new THREE.MeshStandardMaterial({ map: makeTurfTexture(), roughness: 0.88 });
  const tennisMat = new THREE.MeshStandardMaterial({ color: 0x3f7b84, roughness: 0.78 });
  const plazaMat = new THREE.MeshStandardMaterial({ map: makePavingTexture(), roughness: 0.86 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x5c8098, roughness: 0.22, metalness: 0.14 });

  const pickableMeshes = [];
  const groundArea=mainField(data);
  const lcBuckets = { grass: [], wood: [], plaza: [], water: [], tennis: [] };
  (data.areas || []).forEach((ar) => {
    if (ar.k === 'pitch' && ar!==groundArea){
      const court=buildTerrainPolygonGeo(ar.p,.12);
      if(court)lcBuckets.grass.push(court);
    } else if(ar===groundArea) {
      const g = buildTerrainPolygonGeo(ar.p, 0.12);
      if (!g) return;
      const pos = g.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const dx=pos.getX(i)-field.x,dz=pos.getZ(i)-field.z;
        const ca=Math.cos(field.angle),sa=Math.sin(field.angle);
        uvs[i*2]=.5+(ca*dx+sa*dz)*464/(512*field.width);
        uvs[i*2+1]=.5+(-sa*dx+ca*dz)*464/(512*field.length);
      }
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      const m = new THREE.Mesh(g, turfMat);
      m.receiveShadow = true;
      m.userData.buildingId='field';
      pickableMeshes.push(m);
      layers.ground.add(m);
    } else if (lcBuckets[ar.k]) {
      const yOff = ar.k === 'water' ? 0.10 : ar.k === 'tennis' ? 0.14 : 0.11;
      const g = buildTerrainPolygonGeo(ar.p, yOff);
      if (g) lcBuckets[ar.k].push(g);
    }
  });
  const addMergedGround = (geos, mat) => {
    const mGeo = safeMerge(geos);
    if (!mGeo) return;
    const mesh = new THREE.Mesh(mGeo, mat);
    mesh.receiveShadow = true;
    layers.ground.add(mesh);
  };
  addMergedGround(lcBuckets.grass, grassMat);
  addMergedGround(lcBuckets.wood, woodFloorMat);
  addMergedGround(lcBuckets.plaza, plazaMat);
  addMergedGround(lcBuckets.water, waterMat);
  addMergedGround(lcBuckets.tennis, tennisMat);

  // Iconic Honkan Front Lawn (sloping gently with the hillside!) + Wood Deck Promenade
  const lawnCoords = [
    toXZ(139.68328, 35.60562),
    toXZ(139.68405, 35.60565),
    toXZ(139.68388, 35.60502),
    toXZ(139.68324, 35.60506),
  ].flat();
  const honkanLawnGeo = buildTerrainPolygonGeo(lawnCoords, 0.13);
  if (honkanLawnGeo) {
    const m = new THREE.Mesh(honkanLawnGeo, grassMat);
    m.receiveShadow = true;
    layers.ground.add(m);
  }
  const [dx, dz] = [92.95,-9];
  const deckY = terrainY(dx, dz);
  const deckMesh = new THREE.Mesh(
    new THREE.BoxGeometry(9.0, 0.35, 108),
    new THREE.MeshStandardMaterial({ map: makeWoodDeckTexture(), roughness: 0.78 })
  );
  deckMesh.position.set(dx, deckY + 0.18, dz);
  deckMesh.rotation.y = THREE.MathUtils.degToRad(-7.8);
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  layers.ground.add(deckMesh);

  // Tennis court white outlines
  const tennisLineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  (data.areas || []).filter((a) => a.k === 'tennis').forEach((tc) => {
    const lPts = [];
    for (let i = 0; i < tc.p.length - 1; i += 2) {
      const px = tc.p[i], pz = tc.p[i + 1];
      lPts.push(new THREE.Vector3(px, terrainY(px, pz) + 0.19, pz));
    }
    if (lPts.length > 2) {
      lPts.push(lPts[0].clone());
      layers.ground.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lPts), tennisLineMat));
    }
  });

  // --- 2. Terrain-Conforming Roads, Walkways, Sunken Tokyu Railway, Overpass Bridge & Tunnel Portal ---
  const asphaltMajorMat = new THREE.MeshStandardMaterial({
    map: makeNoiseTexture('#464c55', 'rgba(0,0,0,0.08)', 'rgba(255,255,255,0.05)', 256, 2),
    roughness: 0.90,
  });
  const asphaltRoadMat = new THREE.MeshStandardMaterial({
    map: makeNoiseTexture('#5b626c', 'rgba(0,0,0,0.07)', 'rgba(255,255,255,0.05)', 256, 2),
    roughness: 0.91,
  });
  const walkMat = new THREE.MeshStandardMaterial({ map: makePavingTexture(), roughness: 0.85 });
  const railBallastMat = new THREE.MeshStandardMaterial({
    map: makeNoiseTexture('#6c645a', 'rgba(20,16,12,0.18)', 'rgba(210,200,185,0.12)', 128, 3),
    roughness: 0.96,
  });
  const railSteelMat = new THREE.MeshStandardMaterial({ color: 0xbcc4ce, metalness: 0.72, roughness: 0.35 });

  const hillGeo = new THREE.BufferGeometry();
  hillGeo.setAttribute('position',new THREE.Float32BufferAttribute(greenHill(),3));
  hillGeo.computeVertexNormals();
  const hill = new THREE.Mesh(hillGeo,grassMat);
  hill.name = 'Library / Green Hill';
  hill.position.y = baseHillY(97.09,-111.12)+.29;
  hill.receiveShadow = true;
  layers.ground.add(hill);

  const stairs=buildWestSteps();
  stairs.traverse(o=>{if(o.isMesh){o.userData.buildingId='west-steps';pickableMeshes.push(o)}});
  layers.roads.add(stairs);
  const roadBuckets = { major: [], road: [], path: [], railBed: [], railSteel: [] };
  (data.roads || []).forEach((rd) => {
    if (rd.k === 'steps' && [15.28,13.73,11.17].includes(rd.p[0])) return;
    if (rd.k === 'steps' && rd.p[0] === 109.52) return; // Model has the full stair
    if (rd.k === 'major') {
      const g = buildSlopedRibbonGeo(rd.p, 8.2, 0.20, roadSurfaceY, 10, 10);
      if (g) roadBuckets.major.push(g);
    } else if (rd.k === 'road') {
      // Sample the road at shorter intervals by the retaining wall.
      const westRoad=rd.p.includes(19.87)&&rd.p.includes(8.28);
      const top=(x,z)=>Math.max(roadSurfaceY(x,z),roadSurfaceY(x+1.5,z));
      const g = buildSlopedRibbonGeo(rd.p, rd.c ? 5.2 : 4.4, 0.22, westRoad?top:roadSurfaceY, 8, westRoad?1:9);
      if (g) roadBuckets.road.push(g);
    } else {
      const upperApproach=rd.p[0]===24.13&&rd.p[1]===8.92;
      const path=upperApproach?[24.13,8.92,19.87,8.28,16.99,7.82]:rd.p;
      const g = buildSlopedRibbonGeo(path, upperApproach?1.8:rd.k==='steps'?2.5:2.9, upperApproach ? .27 : .25, upperApproach?()=>6:roadSurfaceY, 5, 8);
      if (g) roadBuckets.path.push(g);
    }
  });

  // Sunken Tokyu railway tracks running down at RAIL_FLOOR_Y (-1.2m) inside the cutting!
  const railTrackY = (x, z) => {
    const { s } = railCoords(x, z);
    if (s >= -8) return RAIL_FLOOR_Y;
    return terrainY(x, z);
  };
  (data.rails || []).forEach((rl) => {
    const gBed = buildSlopedRibbonGeo(rl, 4.4, 0.16, railTrackY, 6, 10);
    const gSteel = buildSlopedRibbonGeo(rl, 1.25, 0.26, railTrackY, 4, 10);
    if (gBed) roadBuckets.railBed.push(gBed);
    if (gSteel) roadBuckets.railSteel.push(gSteel);
  });

  const addMergedRoad = (geos, mat) => {
    const mGeo = safeMerge(geos);
    if (!mGeo) return;
    const mesh = new THREE.Mesh(mGeo, mat);
    mesh.receiveShadow = true;
    layers.roads.add(mesh);
  };
  addMergedRoad(roadBuckets.major, asphaltMajorMat);
  addMergedRoad(roadBuckets.road, asphaltRoadMat);
  addMergedRoad(roadBuckets.path, walkMat);
  addMergedRoad(roadBuckets.railBed, railBallastMat);
  addMergedRoad(roadBuckets.railSteel, railSteelMat);

  // --- 2B. Iconic Ookayama Campus Overpass Bridge (跨線橋) & Tunnel Portal (大岡山駅トンネル坑口) ---
  const bridgeGroup = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: 0.84 });
  const darkConcreteMat = new THREE.MeshStandardMaterial({ color: 0x76787c, roughness: 0.88 });
  const bridgeRailMat = new THREE.MeshStandardMaterial({ color: 0x48505a, metalness: 0.55, roughness: 0.42 });

  // Exact OSM bridge coordinates: (58.8, -174.7) -> (68.5, -146.1) (spanning right across the sunken railway trench!)
  const bStart = new THREE.Vector2(crossing[0],crossing[1]);
  const bEnd = new THREE.Vector2(crossing[2],crossing[3]);
  const bMidX = (bStart.x + bEnd.x) * 0.5;
  const bMidZ = (bStart.y + bEnd.y) * 0.5;
  const bLen = bEnd.distanceTo(bStart);
  const bAngle = Math.atan2(bEnd.x - bStart.x, bEnd.y - bStart.y); // rotation around Y so +Z points along bridge
  const bTopY = baseHillY(bMidX, bMidZ) + 0.18;

  const overpass = new THREE.Group();
  overpass.position.set(bMidX, bTopY, bMidZ);
  overpass.rotation.y = bAngle;

  // Main concrete girder slab
  const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.05, bLen), concreteMat);
  deckSlab.position.y = -0.52;
  deckSlab.castShadow = true;
  deckSlab.receiveShadow = true;
  overpass.add(deckSlab);

  // Asphalt roadway + two raised stone pedestrian sidewalks on the bridge
  const bridgeAsphalt = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.08, bLen + 0.4), asphaltRoadMat);
  bridgeAsphalt.position.y = 0.04;
  bridgeAsphalt.receiveShadow = true;
  overpass.add(bridgeAsphalt);

  [-4.4, 4.4].forEach((sx) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, bLen + 0.4), walkMat);
    sw.position.set(sx, 0.11, 0);
    sw.receiveShadow = true;
    overpass.add(sw);

    // Steel parapet handrail
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, bLen), bridgeRailMat);
    railTop.position.set(sx + (sx > 0 ? 1.0 : -1.0), 0.72, 0);
    railTop.castShadow = true;
    overpass.add(railTop);
  });

  // Concrete bridge abutments & central support pier down to the sunken railway floor!
  const pierH = (bTopY - 0.9) - RAIL_FLOOR_Y;
  const centerPier = new THREE.Mesh(new THREE.BoxGeometry(10.4, pierH, 1.2), darkConcreteMat);
  centerPier.position.set(0, -0.9 - pierH * 0.5, 0);
  centerPier.castShadow = true;
  centerPier.receiveShadow = true;
  overpass.add(centerPier);

  [-bLen * 0.43, bLen * 0.43].forEach((az) => {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(12.2, pierH + 1.0, 3.6), darkConcreteMat);
    abut.position.set(0, -0.9 - pierH * 0.5, az);
    abut.castShadow = true;
    abut.receiveShadow = true;
    overpass.add(abut);
  });
  bridgeGroup.add(overpass);
  overpass.traverse(o=>{if(o.isMesh){o.userData.buildingId='bridge';pickableMeshes.push(o)}});

  // Surface tracks terminate west of the bridge. Center the headwall
  // between the four mapped tunnel entries.
  const portalX = tunnels.reduce((sum,p)=>sum+p[0],0)/tunnels.length;
  const portalZ = tunnels.reduce((sum,p)=>sum+p[1],0)/tunnels.length;
  const portalY = RAIL_FLOOR_Y;
  const railYaw = Math.atan2(-RAIL_TZ, RAIL_TX);

  const portal = new THREE.Group();
  portal.position.set(portalX, portalY, portalZ);
  portal.rotation.y = railYaw;

  // Concrete headwall retaining the +6m station plaza above
  const headwall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 7.6, 22.0), darkConcreteMat);
  headwall.position.set(0, 3.8, 0);
  headwall.castShadow = true;
  headwall.receiveShadow = true;
  portal.add(headwall);

  // Top parapet cap along tunnel portal
  const portalCap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 23.0), concreteMat);
  portalCap.position.set(0, 7.6, 0);
  portal.add(portalCap);

  // Dark twin tunnel mouths (Oimachi Line + Meguro Line)
  const darkVoidMat = new THREE.MeshBasicMaterial({ color: 0x0c0f14 });
  [-4.4, 4.4].forEach((tz) => {
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(3.1, 4.7, 6.8), darkVoidMat);
    mouth.position.set(-0.2, 2.35, tz);
    portal.add(mouth);
  });
  bridgeGroup.add(portal);
  layers.roads.add(bridgeGroup);

  const track=railPath(data);
  const cars=[];
  const trainBodyMat = new THREE.MeshStandardMaterial({ color: 0xe4e8ee, metalness: 0.45, roughness: 0.28 });
  const trainStripeMat = new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.4 });
  const trainWinMat = new THREE.MeshStandardMaterial({ color: 0x222c38, metalness: 0.4, roughness: 0.15 });
  for (let car = 0; car < 4; car++) {
    const cx=0;
    const trainGroup=new THREE.Group();
    cars.push(trainGroup);
    layers.roads.add(trainGroup);
    const body = new THREE.Mesh(new THREE.BoxGeometry(15.6, 3.1, 2.7), trainBodyMat);
    body.position.set(cx, 1.75, 0);
    body.castShadow = true;
    trainGroup.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(15.65, 0.44, 2.74), trainStripeMat);
    stripe.position.set(cx, 1.15, 0);
    trainGroup.add(stripe);
    const win = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.95, 2.74), trainWinMat);
    win.position.set(cx, 2.12, 0);
    trainGroup.add(win);
  }
  function updateTrainPosition(timeSec) {
    const lead=(timeSec*.045%1)*(track.length+80)-10;
    cars.forEach((car,i)=>{
      const station=lead-16.4*i;
      car.visible=station<track.length+8;
      const {x,z,yaw}=track.at(station);
      car.position.set(x,railTrackY(x,z)+.22,z);
      car.rotation.y=yaw;
    });
  }
  updateTrainPosition(12);

  // --- 3. Realistic Everyday Campus Context Buildings (grounded into hillside!) ---
  const campusWallMats = [
    new THREE.MeshStandardMaterial({
      map: makeFacadeTexture({ wallHex: '#dbd4c6', bandHex: '#cdc5b5', winHex: '#2f4356', frameHex: '#50565e', floors: 4, cols: 6 }),
      roughness: 0.72,
    }),
    new THREE.MeshStandardMaterial({
      map: makeFacadeTexture({ wallHex: '#c4c7ca', bandHex: '#b3b7bc', winHex: '#2a3c4e', frameHex: '#3f454d', floors: 4, cols: 5 }),
      roughness: 0.78,
    }),
    new THREE.MeshStandardMaterial({
      map: makeFacadeTexture({ wallHex: '#a57661', bandHex: '#c8bfb2', winHex: '#2c3d4c', frameHex: '#4b403a', floors: 4, cols: 6, brick: true }),
      roughness: 0.80,
    }),
    new THREE.MeshStandardMaterial({
      map: makeFacadeTexture({ wallHex: '#aeb8c4', bandHex: '#8d99a8', winHex: '#26425c', frameHex: '#3a4654', accentHex: '#182b3f', floors: 5, cols: 6 }),
      metalness: 0.25,
      roughness: 0.42,
    }),
    new THREE.MeshStandardMaterial({
      map: makeFacadeTexture({ wallHex: '#c8c5be', bandHex: '#b6b2a9', winHex: '#32414e', frameHex: '#4b5057', floors: 2, cols: 5 }),
      roughness: 0.82,
    }),
  ];
  const campusRoofMat = new THREE.MeshStandardMaterial({
    map: makeNoiseTexture('#7e8389', 'rgba(0,0,0,0.08)', 'rgba(255,255,255,0.05)', 128, 6),
    roughness: 0.86,
  });
  const gymRoofMat = new THREE.MeshStandardMaterial({ color: 0x52575e, roughness: 0.78 });

  
  function registerBlocks(mesh,geos){
    let last=0;
    mesh.userData.ranges=geos.map(g=>{
      last+=(g.index?.count || g.attributes.position.count)/3;
      return {last,id:g.userData.id};
    });
    pickableMeshes.push(mesh);
  }
  const wallGeosByStyle = [[], [], [], [], []];
  const roofGeos = [];
  const gymRoofGeos = [];

  (data.campusBuildings || []).forEach((b,i) => {
    const sty = Math.max(0, Math.min(4, b.s || 0));
    const parts = buildExtrudedBuildingParts(b.p, b.h, 16, 13.5);
    if (!parts) return;
    parts.wallGeo.userData.id=parts.roofGeo.userData.id=b.n?'block-'+i:null;
    wallGeosByStyle[sty].push(parts.wallGeo);
    if (sty === 4) gymRoofGeos.push(parts.roofGeo);
    else roofGeos.push(parts.roofGeo);
  });

  wallGeosByStyle.forEach((geos, idx) => {
    const mGeo = safeMerge(geos);
    if (!mGeo) return;
    const mesh = new THREE.Mesh(mGeo, campusWallMats[idx]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    layers.context.add(mesh);
    registerBlocks(mesh,geos);
  });
  [[roofGeos, campusRoofMat], [gymRoofGeos, gymRoofMat]].forEach(([geos, mat]) => {
    const mGeo = safeMerge(geos);
    if (!mGeo) return;
    const mesh = new THREE.Mesh(mGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    layers.context.add(mesh);
    registerBlocks(mesh,geos);
  });

  // --- 4. Surrounding Tokyo Neighborhood Blocks (grounded into hillside!) ---
  const surWallMat = new THREE.MeshStandardMaterial({ color: 0xd8d5cd, roughness: 0.90 });
  const surRoofMat = new THREE.MeshStandardMaterial({ color: 0xb7b4ac, roughness: 0.88 });
  const surWalls = [], surRoofs = [];
  (data.surroundBuildings || []).forEach((b) => {
    const parts = buildExtrudedBuildingParts(b.p, b.h, 16, 14);
    if (!parts) return;
    surWalls.push(parts.wallGeo);
    surRoofs.push(parts.roofGeo);
  });
  const surWallMerged = safeMerge(surWalls);
  if (surWallMerged) {
    const m = new THREE.Mesh(surWallMerged, surWallMat);
    m.receiveShadow = true;
    layers.surround.add(m);
  }
  const surRoofMerged = safeMerge(surRoofs);
  if (surRoofMerged) {
    const m = new THREE.Mesh(surRoofMerged, surRoofMat);
    m.receiveShadow = true;
    layers.surround.add(m);
  }

  // --- 5. Realistic Instanced 3D Campus Trees grounded on hilly terrainY(x, z) ---
  const treeList = campusTrees(data.trees || [],data.rails || [],data.roads || []);
  if (treeList.length) {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 3.6, 6);
    trunkGeo.translate(0, 1.8, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4432, roughness: 0.92 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeList.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const crownGeo = new THREE.DodecahedronGeometry(2.55, 1);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeList.length * 2);
    crownInst.castShadow = true;
    crownInst.receiveShadow = true;

    const palettes = [
      [0x3f6e37, 0x4b7d40, 0x366030],
      [0xf4b2c6, 0xee9cb6, 0xf8c5d6],
      [0xe1b233, 0xd49d23, 0xebc44b],
    ];

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    treeList.forEach((tr, i) => {
      const [x, z, tp, sc] = tr;
      const s = sc || 1.0;
      const ty = terrainY(x, z);

      dummy.position.set(x, ty, z);
      dummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      const pal = palettes[tp] || palettes[0];
      col.setHex(pal[i % pal.length]);

      dummy.position.set(x, ty + 4.3 * s, z);
      dummy.rotation.set(0.1 * (i % 3), i * 0.9, 0.08 * (i % 2));
      dummy.scale.set(1.05 * s, 0.86 * s, 1.02 * s);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i * 2, dummy.matrix);
      crownInst.setColorAt(i * 2, col);

      const ang = i * 2.1;
      dummy.position.set(x + Math.cos(ang) * 0.75 * s, ty + 5.6 * s, z + Math.sin(ang) * 0.75 * s);
      dummy.scale.set(0.72 * s, 0.68 * s, 0.72 * s);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i * 2 + 1, dummy.matrix);
      crownInst.setColorAt(i * 2 + 1, col.clone().offsetHSL(0, 0.02, 0.05));
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    layers.trees.add(trunkInst);
    layers.trees.add(crownInst);
  }

  // --- 6. Load All 6 High-Detail Embedded GLB Models (grounded on hilly terrain + plinth!) ---
  const gltfLoader = new GLTFLoader();
  const buildingPositions = {};
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x9b9992, roughness: 0.90 });

  buildings.forEach((b) => {
    const [x, z] = toXZ(b.lon, b.lat);
    const [px, pz] = b.pinLon !== undefined ? toXZ(b.pinLon, b.pinLat) : [x, z];
    const groundY = baseHillY(x, z);
    buildingPositions[b.id] = { x, y: groundY, z, px, pz, pinY: groundY + (b.pinY || 24) };

    if (!b.modelUrl) return;
    gltfLoader.load(
      b.modelUrl,
      (gltf) => {
        const root = gltf.scene;
        const rotRad = THREE.MathUtils.degToRad(b.rotYDeg || 0);
        if (Array.isArray(b.scale)) root.scale.set(b.scale[0], b.scale[1], b.scale[2]);
        else root.scale.setScalar(b.scale || 1.0);

        // Measure tight local (oriented) bounding box BEFORE rotating so plinth never sticks out!
        root.position.set(0, 0, 0);
        root.rotation.y = 0;
        root.updateMatrixWorld(true);
        const localBox = new THREE.Box3().setFromObject(root);
        const localSize = localBox.getSize(new THREE.Vector3());
        const localCenter = localBox.getCenter(new THREE.Vector3());

        root.position.set(x, groundY + (b.yOffset || 0.12), z);
        root.rotation.y = rotRad;

        root.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.userData.buildingId = b.id;
          pickableMeshes.push(obj);
        });
        layers.models.add(root);

        // Add tightly-fitted oriented foundation plinth only where needed (the Library rests on Green Hill)
        if (b.id !== 'library') {
          const insetX = b.plinthInsetX || 0.86;
          const insetZ = b.plinthInsetZ || 0.78;
          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(localSize.x * insetX, 4.8, localSize.z * insetZ),
            plinthMat
          );
          const off = new THREE.Vector3(localCenter.x, 0, localCenter.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotRad);
          plinth.position.set(x + off.x, groundY - 2.38, z + off.z);
          plinth.rotation.y = rotRad;
          plinth.receiveShadow = true;
          layers.models.add(plinth);
        }
      },
      undefined,
      (err) => console.warn('Failed to load GLB ' + b.modelUrl, err)
    );
  });

  // --- 7. Crisp HTML 3D-Projected Landmark Pins ---
  const pinEls = {};
  buildings.forEach((b) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'map-pin';
    el.dataset.id = b.id;
    el.style.setProperty('--pin-color', b.color);
    el.innerHTML =
      '<span class="pin-label">' + b.name + '</span>' +
      '<span class="pin-dot"></span>' +
      '<span class="pin-stem"></span>';
    el.addEventListener('click', (ev) => { ev.stopPropagation(); onSelect(b); });
    
    pinLayer.appendChild(el);
    pinEls[b.id] = el;
  });

  // --- 8. Smooth Camera Fly-To & Presets ---
  let flyAnim = null;
  function flyTo(targetVec, camVec, duration = 900) {
    flyAnim = {
      startTime: performance.now(),
      duration,
      fromTarget: controls.target.clone(),
      toTarget: targetVec.clone(),
      fromPos: camera.position.clone(),
      toPos: camVec.clone(),
    };
  }

  const PRESETS = {
    overview: { target: new THREE.Vector3(-42, 3, 12), pos: new THREE.Vector3(-125, 295, 420) },
    mainGate: { target: new THREE.Vector3(80, 6, -15), pos: new THREE.Vector3(5, 128, 200) },
    bridge:   { target: new THREE.Vector3(43, 2, -156), pos: new THREE.Vector3(-35, 58, -82) },
  };

  function resetView(instant = false) {
    if (instant) {
      flyAnim = null;
      controls.target.copy(PRESETS.overview.target);
      camera.position.copy(PRESETS.overview.pos);
      controls.update();
    } else {
      flyTo(PRESETS.overview.target, PRESETS.overview.pos, 950);
    }
  }
  resetView(true);
  controls.addEventListener('start', () => { flyAnim = null; });

  let activeId = null;

  function selectBuilding(id, fly = true) {
    const b = buildings.find((item) => item.id === id);
    if (!b) return;
    activeId = id;
    Object.keys(pinEls).forEach((k) => pinEls[k].classList.toggle('active', k === id));
    

    const bp = buildingPositions[id];
    if (fly && bp) {
      const target = new THREE.Vector3(bp.x, bp.y + (b.h || 16)*.5, bp.z);
      if(id==='west-steps')target.y=4.25;
      const fo = b.camOffset || [65, 85, 125];
      const pos = new THREE.Vector3(bp.x + fo[0], bp.y + fo[1], bp.z + fo[2]);
      if(innerWidth<700)pos.sub(target).multiplyScalar(1.4).add(target);
      flyTo(target, pos, 700);
    }
  }

  function clearSelection() {
    activeId = null;
    Object.keys(pinEls).forEach((k) => pinEls[k].classList.remove('active'));
  }

  // --- 9. 3D Building Picking ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0, downY = 0;

  function pickBuildingAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickableMeshes, false);
    if(!hits.length)return null;
    const hit=hits[0], info=hit.object.userData;
    return info.buildingId || info.ranges?.find(r=>hit.faceIndex<r.last)?.id;
  }

  const pointers=new Set();
  let tapping=false;
  const surface=renderer.domElement;
  surface.addEventListener('pointerdown',e=>{
    pointers.add(e.pointerId);
    tapping=pointers.size===1&&e.button===0;
    downX=e.clientX;downY=e.clientY;
  });
  surface.addEventListener('pointermove',e=>{
    if(Math.hypot(e.clientX-downX,e.clientY-downY)>7)tapping=false;
  });
  surface.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);tapping=false;});
  surface.addEventListener('pointerup',e=>{
    pointers.delete(e.pointerId);
    if(!tapping||pointers.size)return;
    tapping=false;
    const id=pickBuildingAt(e.clientX,e.clientY);
    const item=buildings.find(b=>b.id===id);
    if(item)onSelect(item);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // --- 10. Animation Loop (Moving Tokyu Train + Smooth Camera + Pin Projection) ---
  const projVec = new THREE.Vector3();
  const tStart = performance.now();
  let paused=false,previous=-100;
  function animate(now) {
    if(paused)return;
    requestAnimationFrame(animate);

    if(document.hidden || (compact && now-previous<30))return;
    previous=now;
    // Move Tokyu train gently along sunken railway cutting & under the bridge
    updateTrainPosition((now - tStart) * 0.001 + 14.5);

    if (flyAnim) {
      const t = Math.min(1, (now - flyAnim.startTime) / flyAnim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      controls.target.lerpVectors(flyAnim.fromTarget, flyAnim.toTarget, ease);
      camera.position.lerpVectors(flyAnim.fromPos, flyAnim.toPos, ease);
      if (t >= 1) flyAnim = null;
    }

    controls.update();
    renderer.render(scene, camera);

    const w = window.innerWidth, h = window.innerHeight;
    const used=[];
    const visibleOrder=activeId?[buildings.find(b=>b.id===activeId),...buildings.filter(b=>b.id!==activeId)]:buildings;
    visibleOrder.forEach((b) => {
      const bp = buildingPositions[b.id];
      const el = pinEls[b.id];
      if(b.id==='west-steps'&&b.id!==activeId&&camera.position.distanceTo(controls.target)>125){el.style.display='none';return;}
      if(b.p && !b.landmark && b.id!==activeId){el.style.display='none';return;}
      if (!bp || !el) return;
      projVec.set(bp.px, bp.pinY, bp.pz).project(camera);
      if (projVec.z > 1 || projVec.z < -1) { el.style.display = 'none'; return; }
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      if(b.id!==activeId&&used.some(([x,y])=>Math.abs(x-sx)<105&&Math.abs(y-sy)<50)){
        el.style.display='none';return;
      }
      used.push([sx,sy]);
      el.style.display = 'flex';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.zIndex = (b.id === activeId) ? '9' : String(Math.max(1, Math.round((1 - projVec.z) * 5)));
    });
  }
  requestAnimationFrame(animate);

  return {
    pause(value){
      if(paused===value)return;
      paused=value;
      if(!value)requestAnimationFrame(animate);
    },
    zoom(factor){
      flyAnim=null;
      camera.position.sub(controls.target).multiplyScalar(1/factor).add(controls.target);
      controls.update();
    },
    resetView,
    selectBuilding,
    clearSelection,
    goPreset: (name) => {
      const p = PRESETS[name];
      if (p) flyTo(p.target, p.pos, 900);
    },
  };
}
