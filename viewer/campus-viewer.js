import * as THREE from './vendor/three.module.min.js';
import { FBXLoader } from './vendor/FBXLoader.js';

const NAV_ITEMS = [
  { id: 'home', label: '← 地図', href: '../' },
  { id: 'honkan', label: '本館', href: '../honkan/' },
  { id: 'collab', label: 'Collaboration Room', href: '../campus/?scene=collab' },
  { id: 'tsubame', label: 'つばめテラス', href: '../tsubame-terrace/' },
  { id: 'hall70', label: '70周年記念講堂', href: '../hall70/' },
  { id: 'library', label: '大岡山図書館', href: '../library/' },
  { id: 'taki-plaza', label: 'Taki Plaza', href: '../taki-plaza/' },
  { id: 'west9', label: '西9号館', href: '../west9/' },
];

function createSkyDome() {
  const skyGeo = new THREE.SphereGeometry(600, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3a6aa8) },
      horizonColor: { value: new THREE.Color(0xb8d4ee) },
      bottomColor: { value: new THREE.Color(0x8c8a85) },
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
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(horizonColor, bottomColor, pow(clamp(-h, 0.0, 1.0), 0.35));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

function createEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(createSkyDome());
  const sun = new THREE.DirectionalLight(0xfff6e8, 2.0);
  sun.position.set(40, 60, 30);
  envScene.add(sun);
  const hemi = new THREE.HemisphereLight(0xd8ebff, 0x807d76, 1.2);
  envScene.add(hemi);
  const envTex = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  return envTex;
}

function createGroundSkirt(bounds, fullGround = false) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x98968f,
    roughness: 0.92,
    metalness: 0.0,
  });
  if (fullGround) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, -0.04, 0);
    mesh.receiveShadow = true;
    group.add(mesh);
    return group;
  }
  const pad = 0.05;
  const minX = bounds.min.x - pad;
  const maxX = bounds.max.x + pad;
  const minZ = bounds.min.z - pad;
  const maxZ = bounds.max.z + pad;
  const extent = 360;
  const y = -0.06;

  const rects = [
    [(-extent + minX) * 0.5, 0, minX + extent, extent * 2],
    [(maxX + extent) * 0.5, 0, extent - maxX, extent * 2],
    [(minX + maxX) * 0.5, (-extent + minZ) * 0.5, maxX - minX, minZ + extent],
    [(minX + maxX) * 0.5, (maxZ + extent) * 0.5, maxX - minX, extent - maxZ],
  ];

  for (const [cx, cz, w, d] of rects) {
    if (w <= 0 || d <= 0) continue;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, y, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function buildMaterialMap(specs, texturesBase, maxAnisotropy) {
  const texLoader = new THREE.TextureLoader();
  const texCache = new Map();
  const loadTex = (filename, isSRGB) => {
    if (!filename) return null;
    const key = filename + (isSRGB ? ':srgb' : ':lin');
    if (texCache.has(key)) return texCache.get(key);
    const t = texLoader.load(texturesBase + filename);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAnisotropy;
    if (isSRGB) t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, t);
    return t;
  };

  const map = new Map();
  for (const s of (specs || [])) {
    const mode = s.mode || 0;
    const alpha = s.alpha !== undefined ? s.alpha : 1.0;
    const color = s.rgbLinear
      ? new THREE.Color().setRGB(s.rgbLinear[0], s.rgbLinear[1], s.rgbLinear[2], THREE.LinearSRGBColorSpace)
      : s.rgbSRGB
        ? new THREE.Color().setRGB(s.rgbSRGB[0], s.rgbSRGB[1], s.rgbSRGB[2], THREE.SRGBColorSpace)
        : new THREE.Color(s.hex || '#ffffff');
    const roughness = s.roughness !== undefined
      ? Math.max(0.05, s.roughness)
      : Math.max(0.06, 1.0 - (s.smoothness ?? 0.2));
    const params = {
      color,
      metalness: s.metallic ?? 0.0,
      roughness,
      envMapIntensity: mode === 3 ? 1.35 : 0.85,
    };

    if (s.mainTex) params.map = loadTex(s.mainTex, true);
    if (s.normalMap) {
      params.normalMap = loadTex(s.normalMap, false);
      const ns = s.normalScale !== undefined ? s.normalScale : 0.6;
      params.normalScale = new THREE.Vector2(ns, ns);
    }
    if (mode === 1) {
      params.alphaTest = s.alphaTest !== undefined ? s.alphaTest : 0.42;
      params.side = THREE.DoubleSide;
    } else if (mode === 3) {
      params.transparent = true;
      params.opacity = alpha;
      params.depthWrite = false;
      params.side = THREE.DoubleSide;
    } else if (s.doubleSide) {
      params.side = THREE.DoubleSide;
    }
    if (s.emission) {
      params.emissive = new THREE.Color(s.emission[0], s.emission[1], s.emission[2]);
      params.emissiveIntensity = s.emissionStrength !== undefined ? s.emissionStrength : 1.1;
    }

    const mat = new THREE.MeshStandardMaterial(params);
    mat.name = s.name;
    map.set(s.name, mat);
  }
  return map;
}

export function buildJsonModelGroup(jsonData, overrides) {
  const group = new THREE.Group();
  const mats = jsonData.materials.map((m) => {
    const ov = (overrides && overrides[m.name]) || {};
    const isGlass = ov.transparent !== undefined
      ? ov.transparent
      : (m.rgba[3] < 0.95 || m.name.includes('ガラス') || m.name.includes('手すり（亜鉛'));
    const isLight = ov.emissive !== undefined || m.name.includes('ライト');
    const col = new THREE.Color().setRGB(m.rgba[0], m.rgba[1], m.rgba[2], THREE.LinearSRGBColorSpace);
    const mat = new THREE.MeshStandardMaterial({
      color: ov.hex ? new THREE.Color(ov.hex) : col,
      metalness: ov.metallic !== undefined ? ov.metallic : (m.metallic || 0.05),
      roughness: ov.roughness !== undefined ? ov.roughness : Math.max(0.08, m.roughness || 0.6),
      envMapIntensity: isGlass ? 1.4 : 0.85,
      transparent: isGlass,
      opacity: ov.opacity !== undefined ? ov.opacity : (isGlass ? Math.min(m.rgba[3], 0.55) : 1.0),
      depthWrite: !isGlass,
      side: isGlass || ov.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (isLight) {
      mat.emissive = new THREE.Color(1.0, 0.92, 0.78);
      mat.emissiveIntensity = 1.2;
    }
    mat.name = m.name;
    return mat;
  });
  const defaultMat = new THREE.MeshStandardMaterial({ color: 0xc8c6c0, roughness: 0.75 });

  for (const g of jsonData.groups) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
    geom.computeVertexNormals();
    const mat = (g.mat >= 0 && g.mat < mats.length) ? mats[g.mat] : defaultMat;
    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = mat.name || ('group_' + g.mat);
    mesh.castShadow = !mat.transparent;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function initCampusViewer(config) {
  const params = new URLSearchParams(location.search);
  const previewMode = params.get('preview') === '1';
  if (previewMode) document.body.classList.add('preview-mode');

  const canvas = document.querySelector('#viewer-canvas');
  const overlay = document.querySelector('#overlay');
  const progressWrap = document.querySelector('#progress');
  const progressBar = document.querySelector('#progress > div');
  const startBtn = document.querySelector('#start');
  const fsBtn = document.querySelector('#fs');
  const travelEl = document.querySelector('#travel');
  const modeBadge = document.querySelector('#mode-badge');
  const warningEl = document.querySelector('#warning');

  const showError = (msg) => {
    const div = document.createElement('div');
    div.textContent = msg;
    warningEl.appendChild(div);
  };

  for (const item of NAV_ITEMS) {
    const a = document.createElement('a');
    a.href = item.href;
    a.textContent = item.label;
    if (item.id === config.id) {
      a.classList.add('active');
      a.addEventListener('click', (e) => e.preventDefault());
    } else {
      a.addEventListener('click', () => {
        if (document.pointerLockElement) document.exitPointerLock();
      });
    }
    travelEl.appendChild(a);
  }

  // Renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Scene & Camera
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fc2e4);
  scene.fog = new THREE.FogExp2(0xc4d8ea, 0.0018);
  scene.environment = createEnvironment(renderer);
  scene.add(createSkyDome());

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1200);
  camera.rotation.order = 'YXZ';

  // Lighting
  const hemi = new THREE.HemisphereLight(0xd4e8ff, 0x6f6b64, 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff5e6, 2.0);
  sun.position.set(55, 80, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  const d = config.shadowExtent || 75;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const fillLight = new THREE.DirectionalLight(0xc2d8f2, 0.45);
  fillLight.position.set(-45, 30, -40);
  scene.add(fillLight);

  if (config.previewLights) {
    for (const pl of config.previewLights) {
      const light = new THREE.PointLight(0xfff6e8, 2.5, 18, 1.6);
      light.position.set(pl.pos[0], pl.pos[1], pl.pos[2]);
      scene.add(light);
    }
  }

  // Movement settings aligned with CollabRoom.FirstPersonController (Unity)
  const moveCfg = config.move || {};
  const EYE_HEIGHT = 1.6;
  const WALK_SPEED = moveCfg.walkSpeed ?? 2.4;
  const RUN_SPEED = moveCfg.runSpeed ?? 5.5;
  const FLY_SPEED = moveCfg.flySpeed ?? 5.0;
  const FLY_RUN_SPEED = moveCfg.flyRunSpeed ?? 11.0;
  const GRAVITY = 9.81;
  const JUMP_HEIGHT = 0.5;
  const JUMP_VEL = Math.sqrt(2 * GRAVITY * JUMP_HEIGHT); // ~3.13 m/s (matches Unity)
  const MOUSE_SENS = 0.0020; // matches Unity mouseSensitivity = 2
  const PLAYER_RADIUS = 0.25;
  const STEP_OFFSET = 0.35;

  const state = {
    loaded: false,
    locked: false,
    flyMode: false,
    yaw: 0,
    pitch: 0,
    velY: 0,
    velHoriz: new THREE.Vector3(),
    grounded: false,
    keys: new Set(),
    spawnPos: new THREE.Vector3(...config.spawn.pos),
    spawnLook: new THREE.Vector3(...config.spawn.lookAt),
  };

  function applyLookAt(pos, target) {
    camera.position.copy(pos);
    const dir = new THREE.Vector3().subVectors(target, pos).normalize();
    state.yaw = Math.atan2(-dir.x, -dir.z);
    state.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.99, 0.99));
    camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
  }

  function respawn() {
    state.velY = 0;
    state.velHoriz.set(0, 0, 0);
    state.flyMode = false;
    applyLookAt(state.spawnPos, state.spawnLook);
    updateBadge();
  }

  function updateBadge() {
    if (!state.loaded || previewMode) return;
    modeBadge.style.display = 'block';
    modeBadge.textContent = state.flyMode
      ? '飛行モード / Fly Mode (F で解除 · Q/E 下降/上昇 · Shift 加速)'
      : '歩行モード / Walk Mode (F で飛行 · R リスポーン · H ヘルプ)';
  }

  const camParam = params.get('cam');
  if (camParam) {
    const nums = camParam.split(',').map(Number);
    if (nums.length === 6 && nums.every(Number.isFinite)) {
      state.spawnPos.set(nums[0], nums[1], nums[2]);
      state.spawnLook.set(nums[3], nums[4], nums[5]);
    }
  } else if (previewMode && config.previewCam) {
    state.spawnPos.set(...config.previewCam.pos);
    state.spawnLook.set(...config.previewCam.lookAt);
  }
  applyLookAt(state.spawnPos, state.spawnLook);

  // Load model (FBX or Blender-exported JSON)
  const colliders = [];
  const hiddenMeshes = new Set(config.colliderOnlyMeshes || []);
  const noColliderMeshes = new Set(config.noColliderMeshes || []);

  function finishSetup(root, matched, unmatched) {
    scene.add(root);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);

    const skirt = createGroundSkirt(box, !!config.fullGround);
    scene.add(skirt);
    skirt.traverse((m) => { if (m.isMesh) colliders.push(m); });

    if (typeof config.buildSurroundings === 'function') {
      config.buildSurroundings(THREE, scene, colliders, box);
    }

    const center = box.getCenter(new THREE.Vector3());
    sun.target.position.copy(center);
    scene.add(sun.target);
    sun.position.set(center.x + 58, center.y + 88, center.z + 52);

    window.__VR_CAMPUS_DEBUG = {
      id: config.id,
      boundsMin: box.min.toArray(),
      boundsMax: box.max.toArray(),
      size: box.getSize(new THREE.Vector3()).toArray(),
      matchedCount: matched.length,
      unmatched,
      colliderCount: colliders.length,
    };

    state.loaded = true;
    progressWrap.style.display = 'none';
    startBtn.style.display = 'block';
    updateBadge();
  }

  if (config.jsonModelUrl) {
    progressBar.style.width = '40%';
    fetch(config.jsonModelUrl)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        progressBar.style.width = '80%';
        return res.json();
      })
      .then((jsonData) => {
        const root = buildJsonModelGroup(jsonData, config.materialOverrides);
        if (config.modelRotationY) root.rotation.y = config.modelRotationY;
        const matched = [];
        root.traverse((obj) => {
          if (!obj.isMesh) return;
          matched.push(obj.name);
          if (!noColliderMeshes.has(obj.name)) colliders.push(obj);
        });
        finishSetup(root, matched, []);
      })
      .catch((err) => {
        console.error(err);
        showError('モデルの読み込みに失敗しました / Failed to load 3D model: ' + (err?.message || err));
      });
  } else {
    const materialsMap = buildMaterialMap(
      config.materials,
      config.texturesBase || '',
      renderer.capabilities.getMaxAnisotropy()
    );
    const loader = new FBXLoader();

    const applyFbxMaterials = (group, matched, unmatched, forceNoCollider = false) => {
      group.traverse((obj) => {
        if (!obj.isMesh) return;
        const name = obj.name;
        if (config.hideMeshPattern && config.hideMeshPattern.test(name)) {
          obj.visible = false;
          return;
        }
        if (hiddenMeshes.has(name)) {
          obj.visible = false;
          if (!forceNoCollider) colliders.push(obj);
          return;
        }
        let isTransparent = false;
        if (Array.isArray(obj.material)) {
          let anyMatched = false;
          obj.material = obj.material.map((subMat) => {
            const mName = subMat && subMat.name ? subMat.name : '';
            const mapped = materialsMap.get(mName) || materialsMap.get(name);
            if (mapped) {
              anyMatched = true;
              if (mapped.transparent) isTransparent = true;
              return mapped;
            }
            return subMat;
          });
          if (anyMatched) matched.push(name);
          else unmatched.push(name);
        } else {
          let mat = materialsMap.get(name);
          if (!mat && config.materialKeyMode === 'stripPrefix') {
            const idx = name.indexOf('_');
            if (idx > 0) mat = materialsMap.get(name.slice(idx + 1));
          }
          if (!mat && obj.material && obj.material.name) {
            mat = materialsMap.get(obj.material.name);
          }
          if (mat) {
            obj.material = mat;
            matched.push(name);
            isTransparent = !!mat.transparent;
          } else {
            unmatched.push(name);
          }
        }
        const noCol = forceNoCollider || noColliderMeshes.has(name);
        obj.castShadow = !isTransparent && !noColliderMeshes.has(name);
        obj.receiveShadow = true;
        if (!noCol) colliders.push(obj);
      });
    };

    const loadFbxPromise = (url, onProg) => new Promise((resolve, reject) => {
      loader.load(url, resolve, onProg, reject);
    });

    loadFbxPromise(config.fbxUrl, (xhr) => {
      if (xhr.total > 0) progressBar.style.width = Math.min(95, (xhr.loaded / xhr.total) * 95) + '%';
      else progressBar.style.width = '65%';
    })
      .then(async (root) => {
        if (config.modelRotationY) root.rotation.y = config.modelRotationY;
        root.updateMatrixWorld(true);
        let box = new THREE.Box3().setFromObject(root);
        let scaleApplied = 1;
        if (box.getSize(new THREE.Vector3()).y > 120) {
          scaleApplied = 0.01;
          root.scale.setScalar(scaleApplied);
          root.updateMatrixWorld(true);
        }

        const matched = [];
        const unmatched = [];
        applyFbxMaterials(root, matched, unmatched, false);

        if (Array.isArray(config.extraFbxUrls)) {
          for (const extra of config.extraFbxUrls) {
            const extraUrl = typeof extra === 'string' ? extra : extra.url;
            const extraNoCol = typeof extra === 'object' ? !!extra.noCollider : false;
            const extraRoot = await loadFbxPromise(extraUrl, null);
            applyFbxMaterials(extraRoot, matched, unmatched, extraNoCol);
            root.add(extraRoot);
          }
        }

        finishSetup(root, matched, unmatched);
      })
      .catch((err) => {
        console.error(err);
        showError('モデルの読み込みに失敗しました / Failed to load 3D model: ' + (err?.message || err));
      });
  }

  // Use independent pointer captures so movement and looking can happen together.
  const touchUI = !previewMode && (matchMedia('(pointer:coarse)').matches || innerWidth<=620);
  if(touchUI){
    document.body.classList.add('touch-view');
    const note=document.querySelector('#mobile-note');
    if(note){
      note.style.display='block';
      note.textContent='左のパッドで移動 · 画面をドラッグして見回す';
    }
    startBtn.textContent='タップして開始 · Tap to start';
    const pad=document.createElement('div'), actions=document.createElement('div');
    pad.id='movePad';pad.innerHTML='<i></i>';actions.id='touchActions';
    actions.innerHTML='<button>初期位置</button><button>飛行</button><button hidden>↑</button><button hidden>↓</button>';
    document.body.append(pad,actions);
    const [reset,fly,up,down]=actions.children;
    reset.onclick=()=>respawn();
    function refresh(){
      fly.textContent=state.flyMode?'歩行':'飛行';
      up.hidden=down.hidden=!state.flyMode;
    }
    refresh();
    fly.onclick=()=>{state.flyMode=!state.flyMode;state.velY=0;refresh()};
    for(const [button,code] of [[up,'KeyE'],[down,'KeyQ']]){
      button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);state.keys.add(code)};
      button.onlostpointercapture=()=>state.keys.delete(code);
    }
    let look=null;
    canvas.addEventListener('pointerdown',e=>{
      if(!state.loaded)return;
      e.preventDefault();
      state.locked=true;
      overlay.classList.add('hidden');
      document.body.classList.add('exploring');
      canvas.setPointerCapture(e.pointerId);
      look=[e.pointerId,e.clientX,e.clientY];
    });
    canvas.onpointermove=e=>{
      if(!look||look[0]!==e.pointerId)return;
      state.yaw-=(e.clientX-look[1])*.004;
      state.pitch=THREE.MathUtils.clamp(state.pitch-(e.clientY-look[2])*.004,-1.47,1.47);
      camera.rotation.set(state.pitch,state.yaw,0,'YXZ');
      look=[e.pointerId,e.clientX,e.clientY];
    };
    canvas.onlostpointercapture=()=>look=null;
    function move(x,y){
      const factor=34/Math.max(34,Math.hypot(x,y));
      pad.firstChild.style.transform='translate('+x*factor+'px,'+y*factor+'px)';
      for(const [code,n] of [['KeyA',-x],['KeyD',x],['KeyW',-y],['KeyS',y]])
        if(n*factor>10)state.keys.add(code);else state.keys.delete(code);
    }
    pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)};
    pad.onpointermove=e=>{
      if(!pad.hasPointerCapture(e.pointerId))return;
      const bounds=pad.getBoundingClientRect();
      move(e.clientX-bounds.left-bounds.width/2,e.clientY-bounds.top-bounds.height/2);
    };
    pad.onlostpointercapture=()=>move(0,0);
    window.addEventListener('blur',()=>{look=null;move(0,0)});
  }

  // Pointer Lock & Input (exact match to Unity WebGL behavior: pause immediately on Esc)
  canvas.addEventListener('mousedown', (e) => {
    if (!state.loaded || previewMode || touchUI || e.button !== 0) return;
    overlay.classList.add('hidden');
    if (canvas.requestPointerLock) {
      try { canvas.requestPointerLock(); } catch (_) {}
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!state.loaded || previewMode || touchUI || !state.locked) return;
    state.yaw -= e.movementX * MOUSE_SENS;
    state.pitch = THREE.MathUtils.clamp(state.pitch - e.movementY * MOUSE_SENS, -Math.PI * 0.47, Math.PI * 0.47);
    camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
  });

  document.addEventListener('pointerlockchange', () => {
    if (!state.loaded || previewMode) return;
    state.locked = (document.pointerLockElement === canvas);
    if (state.locked) {
      overlay.classList.add('hidden');
    } else {
      state.keys.clear();
      state.velHoriz.set(0, 0, 0);
      startBtn.textContent = 'クリックして再開 · Click to resume';
      overlay.classList.remove('hidden');
    }
  });

  window.addEventListener('blur', () => {
    state.keys.clear();
    state.velHoriz.set(0, 0, 0);
  });

  window.addEventListener('keydown', (e) => {
    if (!state.loaded || previewMode) return;
    const code = e.code;
    if (code === 'KeyH') {
      overlay.classList.toggle('hidden');
      return;
    }
    if (!state.locked) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    state.keys.add(code);
    if (code === 'KeyF' && !e.repeat) {
      state.flyMode = !state.flyMode;
      state.velY = 0;
      updateBadge();
    } else if (code === 'KeyR' && !e.repeat) {
      respawn();
    } else if (code === 'Space' && !e.repeat && !state.flyMode && state.grounded) {
      state.velY = JUMP_VEL;
      state.grounded = false;
    }
  });

  window.addEventListener('keyup', (e) => {
    state.keys.delete(e.code);
  });

  fsBtn.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // CharacterController-style collision & sliding helpers
  const downRay = new THREE.Raycaster();
  const moveRay = new THREE.Raycaster();
  const downDir = new THREE.Vector3(0, -1, 0);
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const probeOrigin = new THREE.Vector3();
  const hitNormal = new THREE.Vector3();
  const worldNormalMat = new THREE.Matrix3();

  function moveWithWallSlide(delta) {
    const len = delta.length();
    if (len < 1e-5) return;
    const step = delta.clone();

    // Up to 2 iterations to slide smoothly along walls and corners
    for (let iter = 0; iter < 2; iter++) {
      const slen = step.length();
      if (slen < 1e-5) break;
      const dir = step.clone().divideScalar(slen);
      let closest = null;

      // Probe at knee (feet + 0.55m, clears STEP_OFFSET) and chest (feet + 1.25m)
      const heights = [EYE_HEIGHT - 0.55, EYE_HEIGHT - 1.25];
      for (const dy of heights) {
        probeOrigin.set(camera.position.x, camera.position.y - dy, camera.position.z);
        moveRay.set(probeOrigin, dir);
        moveRay.near = 0.02;
        moveRay.far = slen + PLAYER_RADIUS;
        const hits = moveRay.intersectObjects(colliders, false);
        if (hits.length > 0 && (!closest || hits[0].distance < closest.distance)) {
          closest = hits[0];
        }
      }

      if (!closest) {
        camera.position.add(step);
        break;
      }

      // Advance up to skin distance
      const safeDist = Math.max(0, closest.distance - PLAYER_RADIUS);
      if (safeDist > 0) camera.position.addScaledVector(dir, safeDist);

      // Compute horizontal wall normal and project remaining step to slide smoothly
      if (closest.face) {
        worldNormalMat.getNormalMatrix(closest.object.matrixWorld);
        hitNormal.copy(closest.face.normal).applyMatrix3(worldNormalMat).normalize();
        hitNormal.y = 0;
        if (hitNormal.lengthSq() > 0.01) {
          hitNormal.normalize();
          const rem = slen - safeDist;
          const remVec = dir.multiplyScalar(rem);
          const into = remVec.dot(hitNormal);
          if (into < 0) {
            remVec.addScaledVector(hitNormal, -into);
          }
          step.copy(remVec);
          continue;
        }
      }
      break;
    }
  }

  let prevTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    if (state.loaded && !previewMode && state.locked) {
      const k = state.keys;
      const fIn = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      const rIn = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      const running = k.has('ShiftLeft') || k.has('ShiftRight');

      // Horizontal yaw-aligned forward/right (consistent between Walk and Fly, matching Unity FirstPersonController)
      forward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
      right.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));

      desired.set(0, 0, 0)
        .addScaledVector(forward, fIn)
        .addScaledVector(right, rIn);
      if (desired.lengthSq() > 0) desired.normalize();

      if (state.flyMode) {
        const speed = running ? FLY_RUN_SPEED : FLY_SPEED;
        const uIn = (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0);
        desired.multiplyScalar(speed);
        const targetVy = uIn * speed * 0.85;
        const smooth = 1 - Math.exp(-14 * dt);
        state.velHoriz.lerp(desired, smooth);
        state.velY = THREE.MathUtils.lerp(state.velY, targetVy, smooth);
        camera.position.addScaledVector(state.velHoriz, dt);
        camera.position.y += state.velY * dt;
      } else {
        const speed = running ? RUN_SPEED : WALK_SPEED;
        desired.multiplyScalar(speed);
        const smooth = 1 - Math.exp(-16 * dt);
        state.velHoriz.lerp(desired, smooth);

        if (state.velHoriz.lengthSq() > 1e-4) {
          moveWithWallSlide(state.velHoriz.clone().multiplyScalar(dt));
        }

        // Gravity & step/ramp floor following (Unity CharacterController feel)
        state.velY -= GRAVITY * dt;
        camera.position.y += state.velY * dt;

        const footRayY = camera.position.y - (EYE_HEIGHT - STEP_OFFSET - 0.25);
        downRay.set(new THREE.Vector3(camera.position.x, footRayY, camera.position.z), downDir);
        downRay.near = 0.01;
        downRay.far = STEP_OFFSET + 0.85;
        const groundHits = downRay.intersectObjects(colliders, false);
        if (groundHits.length > 0) {
          const floorY = groundHits[0].point.y;
          const targetCamY = floorY + EYE_HEIGHT;
          if (camera.position.y <= targetCamY + 0.14 && state.velY <= 0) {
            camera.position.y = targetCamY;
            state.velY = 0;
            state.grounded = true;
          } else {
            state.grounded = false;
          }
        } else {
          state.grounded = false;
          if (camera.position.y < -25) respawn();
        }
      }
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}
