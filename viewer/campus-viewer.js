import * as THREE from './vendor/three.module.min.js';
import { FBXLoader } from './vendor/FBXLoader.js';

const NAV_ITEMS = [
  { id: 'home', label: '← 一覧', href: '../' },
  { id: 'collab', label: 'Collaboration Room', href: '../campus/?scene=collab' },
  { id: 'tsubame', label: 'つばめテラス', href: '../campus/?scene=tsubame' },
  { id: 'library', label: '大岡山図書館', href: '../library/' },
  { id: 'taki-plaza', label: 'Taki Plaza', href: '../taki-plaza/' },
  { id: 'west9', label: '西9号館', href: '../west9/' },
];

function createSkyDome() {
  const skyGeo = new THREE.SphereGeometry(500, 32, 20);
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
  // Surround the building footprint with a subtle campus ground plane at y = -0.05
  // (or a full plane at y = -0.04 when the building has no basement).
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x98968f,
    roughness: 0.92,
    metalness: 0.0,
  });
  if (fullGround) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), mat);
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
    [(-extent + minX) * 0.5, 0, minX + extent, extent * 2],            // West
    [(maxX + extent) * 0.5, 0, extent - maxX, extent * 2],             // East
    [(minX + maxX) * 0.5, (-extent + minZ) * 0.5, maxX - minX, minZ + extent], // North
    [(minX + maxX) * 0.5, (maxZ + extent) * 0.5, maxX - minX, extent - maxZ],  // South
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
  for (const s of specs) {
    const mode = s.mode || 0; // 0=Opaque, 1=Cutout, 3=Transparent
    const alpha = s.alpha !== undefined ? s.alpha : 1.0;
    const color = s.rgbLinear
      ? new THREE.Color().setRGB(s.rgbLinear[0], s.rgbLinear[1], s.rgbLinear[2], THREE.LinearSRGBColorSpace)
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

    if (s.mainTex) {
      params.map = loadTex(s.mainTex, true);
    }
    if (s.normalMap) {
      params.normalMap = loadTex(s.normalMap, false);
      const ns = s.normalScale !== undefined ? s.normalScale : 0.6;
      params.normalScale = new THREE.Vector2(ns, ns);
    }
    if (mode === 1) {
      params.alphaTest = 0.35;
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
      params.emissiveIntensity = 1.1;
    }

    const mat = new THREE.MeshStandardMaterial(params);
    mat.name = s.name;
    map.set(s.name, mat);
  }
  return map;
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

  if (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) {
    const mn = document.querySelector('#mobile-note');
    if (mn) mn.style.display = 'block';
  }

  // Build bottom-left navigation matching campus/index.html
  for (const item of NAV_ITEMS) {
    const a = document.createElement('a');
    a.href = item.href;
    a.textContent = item.label;
    if (item.id === config.id) {
      a.classList.add('active');
      a.addEventListener('click', (e) => e.preventDefault());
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
  scene.fog = new THREE.FogExp2(0xc4d8ea, 0.0022);
  scene.environment = createEnvironment(renderer);
  scene.add(createSkyDome());

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.rotation.order = 'YXZ';

  // Lighting
  const hemi = new THREE.HemisphereLight(0xd4e8ff, 0x6f6b64, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff5e6, 2.0);
  sun.position.set(55, 80, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 260;
  const d = config.shadowExtent || 65;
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

  // Interior preview lights from Sync scripts
  if (config.previewLights) {
    for (const pl of config.previewLights) {
      const light = new THREE.PointLight(0xfff6e8, 2.5, 18, 1.6);
      light.position.set(pl.pos[0], pl.pos[1], pl.pos[2]);
      scene.add(light);
    }
  }

  // Player state
  const EYE_HEIGHT = 1.68;
  const WALK_SPEED = 5.5;
  const RUN_MULT = 2.1;
  const GRAVITY = 22.0;
  const JUMP_VEL = 7.4;

  const state = {
    loaded: false,
    active: false,
    flyMode: false,
    yaw: 0,
    pitch: 0,
    velY: 0,
    grounded: false,
    dragging: false,
    lastX: 0,
    lastY: 0,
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
    state.flyMode = false;
    applyLookAt(state.spawnPos, state.spawnLook);
    updateBadge();
  }

  function updateBadge() {
    if (!state.loaded || previewMode) return;
    modeBadge.style.display = 'block';
    modeBadge.textContent = state.flyMode
      ? '飛行モード / Fly Mode (F で解除 · Q/E 上下)'
      : '歩行モード / Walk Mode (F で飛行 · R リスポーン · H ヘルプ)';
  }

  // Allow custom camera override via ?cam=x,y,z,tx,ty,tz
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

  // Load FBX
  const colliders = [];
  const hiddenMeshes = new Set(config.colliderOnlyMeshes || []);
  const noColliderMeshes = new Set(config.noColliderMeshes || []);
  const materialsMap = buildMaterialMap(
    config.materials,
    config.texturesBase || '',
    renderer.capabilities.getMaxAnisotropy()
  );

  const loader = new FBXLoader();
  loader.load(
    config.fbxUrl,
    (root) => {
      // Check scale (guard against cm vs m unit factor)
      if (config.modelRotationY) {
        root.rotation.y = config.modelRotationY;
      }
      root.updateMatrixWorld(true);
      let box = new THREE.Box3().setFromObject(root);
      const rawSize = box.getSize(new THREE.Vector3());
      if (rawSize.y > 120) {
        root.scale.setScalar(0.01);
        root.updateMatrixWorld(true);
        box = new THREE.Box3().setFromObject(root);
      }

      const matched = [];
      const unmatched = [];
      root.traverse((obj) => {
        if (!obj.isMesh) return;
        const name = obj.name;
        if (hiddenMeshes.has(name)) {
          obj.visible = false;
          colliders.push(obj);
          return;
        }
        let mat = materialsMap.get(name);
        if (!mat && config.materialKeyMode === 'stripPrefix') {
          const idx = name.indexOf('_');
          if (idx > 0) mat = materialsMap.get(name.slice(idx + 1));
        }
        if (!mat && obj.material && !Array.isArray(obj.material) && obj.material.name) {
          mat = materialsMap.get(obj.material.name);
        }
        if (mat) {
          obj.material = mat;
          matched.push(name);
        } else {
          unmatched.push(name);
        }
        const isTransparent = mat && mat.transparent;
        obj.castShadow = !isTransparent && !noColliderMeshes.has(name);
        obj.receiveShadow = true;
        if (!noColliderMeshes.has(name)) {
          colliders.push(obj);
        }
      });

      scene.add(root);
      const skirt = createGroundSkirt(box, !!config.fullGround);
      scene.add(skirt);
      skirt.traverse((m) => { if (m.isMesh) colliders.push(m); });

      // Center sun shadow frustum around building
      const center = box.getCenter(new THREE.Vector3());
      sun.target.position.copy(center);
      scene.add(sun.target);
      sun.position.set(center.x + 58, center.y + 88, center.z + 52);

      // Expose diagnostics for verification
      window.__VR_CAMPUS_DEBUG = {
        id: config.id,
        boundsMin: box.min.toArray(),
        boundsMax: box.max.toArray(),
        size: box.getSize(new THREE.Vector3()).toArray(),
        matchedCount: matched.length,
        unmatched,
        colliderCount: colliders.length,
        setCamera: (px, py, pz, tx, ty, tz) => {
          state.flyMode = true;
          applyLookAt(new THREE.Vector3(px, py, pz), new THREE.Vector3(tx, ty, tz));
          renderer.render(scene, camera);
        },
      };

      state.loaded = true;
      progressWrap.style.display = 'none';
      startBtn.style.display = 'block';
      updateBadge();
    },
    (xhr) => {
      if (xhr.total > 0) {
        progressBar.style.width = Math.min(100, (xhr.loaded / xhr.total) * 100) + '%';
      } else {
        progressBar.style.width = '65%';
      }
    },
    (err) => {
      console.error(err);
      showError('モデルの読み込みに失敗しました / Failed to load 3D model: ' + (err?.message || err));
    }
  );

  // Input & Pointer Lock
  canvas.addEventListener('mousedown', (e) => {
    if (!state.loaded || previewMode) return;
    if (e.button !== 0) return;
    overlay.classList.add('hidden');
    state.active = true;
    state.dragging = true;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    if (canvas.requestPointerLock) {
      try { canvas.requestPointerLock(); } catch (_) {}
    }
  });

  window.addEventListener('mouseup', () => {
    state.dragging = false;
  });

  window.addEventListener('mousemove', (e) => {
    if (!state.loaded || previewMode) return;
    let dx = 0;
    let dy = 0;
    if (document.pointerLockElement === canvas) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (state.dragging) {
      dx = e.clientX - state.lastX;
      dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
    } else {
      return;
    }
    const sens = 0.0022;
    state.yaw -= dx * sens;
    state.pitch = THREE.MathUtils.clamp(state.pitch - dy * sens, -Math.PI * 0.48, Math.PI * 0.48);
    camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
  });

  document.addEventListener('pointerlockchange', () => {
    if (!state.loaded || previewMode) return;
    if (document.pointerLockElement === canvas) {
      overlay.classList.add('hidden');
      state.active = true;
    } else {
      startBtn.textContent = 'クリックして再開 · Click to resume';
      overlay.classList.remove('hidden');
    }
  });

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    state.keys.add(code);
    if (!state.loaded || previewMode) return;
    if (code === 'KeyF') {
      state.flyMode = !state.flyMode;
      state.velY = 0;
      updateBadge();
    } else if (code === 'KeyR') {
      respawn();
    } else if (code === 'KeyH') {
      overlay.classList.toggle('hidden');
    } else if (code === 'Space' && !state.flyMode && state.grounded) {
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

  // Physics helpers
  const downRay = new THREE.Raycaster();
  const moveRay = new THREE.Raycaster();
  const downDir = new THREE.Vector3(0, -1, 0);
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const moveVec = new THREE.Vector3();

  let prevTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    if (state.loaded && !previewMode && (state.active || document.pointerLockElement === canvas)) {
      const k = state.keys;
      const fIn = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      const rIn = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      const speed = WALK_SPEED * (k.has('ShiftLeft') || k.has('ShiftRight') ? RUN_MULT : 1.0);

      if (state.flyMode) {
        camera.getWorldDirection(forward);
        right.crossVectors(forward, camera.up).normalize();
        const uIn = (k.has('KeyE') || k.has('Space') ? 1 : 0) - (k.has('KeyQ') || k.has('ControlLeft') ? 1 : 0);
        moveVec.set(0, 0, 0)
          .addScaledVector(forward, fIn)
          .addScaledVector(right, rIn);
        moveVec.y += uIn;
        if (moveVec.lengthSq() > 0) {
          moveVec.normalize().multiplyScalar(speed * 1.45 * dt);
          camera.position.add(moveVec);
        }
      } else {
        // Horizontal walking direction from yaw only
        forward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
        right.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
        moveVec.set(0, 0, 0)
          .addScaledVector(forward, fIn)
          .addScaledVector(right, rIn);

        if (moveVec.lengthSq() > 0) {
          moveVec.normalize();
          const dist = speed * dt;
          // Waist-height wall collision check
          const waistOrigin = camera.position.clone();
          waistOrigin.y -= 0.7;
          moveRay.set(waistOrigin, moveVec);
          moveRay.near = 0.05;
          moveRay.far = dist + 0.45;
          const hits = moveRay.intersectObjects(colliders, false);
          if (hits.length === 0) {
            camera.position.addScaledVector(moveVec, dist);
          }
        }

        // Gravity & floor/ramp snapping
        state.velY -= GRAVITY * dt;
        camera.position.y += state.velY * dt;

        const footOrigin = camera.position.clone();
        footOrigin.y -= 0.35; // cast from chest down so steps/ramps up to ~0.7m are climbable
        downRay.set(footOrigin, downDir);
        downRay.near = 0.01;
        downRay.far = EYE_HEIGHT + 0.6;
        const groundHits = downRay.intersectObjects(colliders, false);
        if (groundHits.length > 0) {
          const floorY = groundHits[0].point.y;
          const targetCamY = floorY + EYE_HEIGHT;
          if (camera.position.y <= targetCamY + 0.12 && state.velY <= 0) {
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
