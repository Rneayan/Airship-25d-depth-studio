import * as THREE from '../vendor/three.module.min.js';
import { DEPTH_LAYER_VERT, DEPTH_LAYER_FRAG } from './shaders.js';
import { PRESETS } from './presets.js';

const DURATION = 10.0;
const VIEW_W = 1280;
const VIEW_H = 720;
const BASE_PLANE_W = 16.0;
const BASE_PLANE_H = 9.0;

// DOM Elements
const canvas = document.getElementById('glCanvas');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingText = document.getElementById('loadingText');
const sceneSubtitle = document.getElementById('sceneSubtitle');
const recHud = document.getElementById('recHud');
const recHudText = document.getElementById('recHudText');

const btnPresetClockwork = document.getElementById('btnPresetClockwork');
const btnPresetFilm = document.getElementById('btnPresetFilm');
const btnModeCustom = document.getElementById('btnModeCustom');
const btnRecord = document.getElementById('btnRecord');
const btnRecordLabel = document.getElementById('btnRecordLabel');
const btnTogglePanel = document.getElementById('btnTogglePanel');
const controlPanel = document.getElementById('controlPanel');

const btnPlayPause = document.getElementById('btnPlayPause');
const btnRestart = document.getElementById('btnRestart');
const timelineSlider = document.getElementById('timelineSlider');
const timeCurrent = document.getElementById('timeCurrent');
const camBtns = Array.from(document.querySelectorAll('.cam-btn'));

const tabSpaceBtn = document.getElementById('tabSpaceBtn');
const tabCustomBtn = document.getElementById('tabCustomBtn');
const tabSpace = document.getElementById('tabSpace');
const tabCustom = document.getElementById('tabCustom');

// Sliders & Toggles
const ctrlDepth = document.getElementById('ctrlDepth');
const valDepth = document.getElementById('valDepth');
const ctrlRings = document.getElementById('ctrlRings');
const valRings = document.getElementById('valRings');
const ctrlRotSpeed = document.getElementById('ctrlRotSpeed');
const valRotSpeed = document.getElementById('valRotSpeed');
const ctrlCounterRotate = document.getElementById('ctrlCounterRotate');
const ctrlDof = document.getElementById('ctrlDof');
const valDof = document.getElementById('valDof');
const ctrlParticles = document.getElementById('ctrlParticles');
const ctrlGrain = document.getElementById('ctrlGrain');

// Custom Uploader DOM
const dropLayers = document.getElementById('dropLayers');
const inputLayers = document.getElementById('inputLayers');
const dropDepth = document.getElementById('dropDepth');
const inputDepth = document.getElementById('inputDepth');
const depthLabel = document.getElementById('depthLabel');
const customLayerList = document.getElementById('customLayerList');
const customLayerCount = document.getElementById('customLayerCount');
const btnClearCustom = document.getElementById('btnClearCustom');
const btnApplyCustom = document.getElementById('btnApplyCustom');

// Three.js Core
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setSize(VIEW_W, VIEW_H, false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, VIEW_W / VIEW_H, 0.1, 160);
camera.position.set(0, 0, 9.0);

const textureLoader = new THREE.TextureLoader();
const sharedGeo = new THREE.PlaneGeometry(BASE_PLANE_W, BASE_PLANE_H, 96, 54);
const flatGeo = new THREE.PlaneGeometry(BASE_PLANE_W, BASE_PLANE_H, 16, 9);

// Dummy 1x1 white depth texture for shaders when no depth map is bound
const dummyDepthTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
dummyDepthTex.needsUpdate = true;

// App State
const state = {
  activeId: 'clockwork',
  isCustomActive: false,
  isPlaying: true,
  camMode: 'auto', // 'auto' | 'parallax'
  timeline: 0.0,
  elapsed: 0.0,
  parallaxTargetX: 0,
  parallaxTargetY: 0,
  parallaxX: 0,
  parallaxY: 0,
  parallaxZ: 6.5,
  isRecording: false,
  recorder: null,
  recordedChunks: [],
  params: {
    depthStrength: 1.55,
    ringCount: 10,
    ringSpeed: 1.0,
    counterRotate: true,
    dofAmount: 0.58,
    showParticles: true,
    showGrain: true,
  },
  customLayers: [], // { id, name, url, z, scale, rotSpeed, repeatTunnel }
  customDepthUrl: null,
  customDepthName: '',
};

// Active Scene Objects Registry for Clean Updates & Disposal
let sceneObjects = {
  root: new THREE.Group(),
  materials: [],
  textures: [],
  bgMesh: null,
  heroMesh: null,
  ringMeshes: [],
  fgMeshes: [],
  customMeshes: [],
  particles: null,
  activePreset: PRESETS.clockwork,
};
scene.add(sceneObjects.root);

function createSoftParticleTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 245, 220, 0.75)');
  grad.addColorStop(1, 'rgba(255, 245, 220, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const particleSpriteTex = createSoftParticleTexture();

function loadTexture(url) {
  return new Promise((resolve, reject) => {
    textureLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        sceneObjects.textures.push(tex);
        resolve(tex);
      },
      undefined,
      (err) => reject(err)
    );
  });
}

function loadDepthTexture(url) {
  return new Promise((resolve, reject) => {
    textureLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.NoColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        sceneObjects.textures.push(tex);
        resolve(tex);
      },
      undefined,
      (err) => reject(err)
    );
  });
}

function createLayerMaterial({
  map,
  depthMap = null,
  depthStrength = 0.0,
  curveAmount = 0.0,
  opacity = 1.0,
  fogColor = '#1a110a',
  fogDensity = 0.04,
  isBackground = false,
  lightLeak = 0.0,
  grain = 0.0,
}) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: DEPTH_LAYER_VERT,
    fragmentShader: DEPTH_LAYER_FRAG,
    transparent: !isBackground,
    depthWrite: isBackground,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: map },
      uDepthMap: { value: depthMap || dummyDepthTex },
      uHasDepth: { value: depthMap ? 1.0 : 0.0 },
      uDepthStrength: { value: depthStrength },
      uCurveAmount: { value: curveAmount },
      uOpacity: { value: opacity },
      uFocusDist: { value: 7.0 },
      uDofAmount: { value: state.params.dofAmount },
      uTexelSize: { value: new THREE.Vector2(1.0 / VIEW_W, 1.0 / VIEW_H) },
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogDensity: { value: fogDensity },
      uNearFadeStart: { value: 0.45 },
      uNearFadeEnd: { value: 1.95 },
      uGrain: { value: state.params.showGrain ? grain : 0.0 },
      uLightLeak: { value: state.params.showGrain ? lightLeak : 0.0 },
      uTime: { value: 0.0 },
      uIsBackground: { value: isBackground ? 1.0 : 0.0 },
    },
  });
  sceneObjects.materials.push(mat);
  return mat;
}

function clearSceneObjects() {
  while (sceneObjects.root.children.length > 0) {
    sceneObjects.root.remove(sceneObjects.root.children[0]);
  }
  for (const mat of sceneObjects.materials) {
    mat.dispose();
  }
  for (const tex of sceneObjects.textures) {
    tex.dispose();
  }
  if (sceneObjects.particles) {
    sceneObjects.particles.geometry.dispose();
    sceneObjects.particles.material.dispose();
  }
  sceneObjects.materials = [];
  sceneObjects.textures = [];
  sceneObjects.bgMesh = null;
  sceneObjects.heroMesh = null;
  sceneObjects.ringMeshes = [];
  sceneObjects.fgMeshes = [];
  sceneObjects.customMeshes = [];
  sceneObjects.particles = null;
}

const zRenderOrder = (z) => Math.max(1, Math.round((z + 100) * 10));

function buildParticles(colorHex, count, startZ, endZ) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.6 + Math.random() * 7.5;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = Math.sin(angle) * radius * 0.68;
    positions[i * 3 + 2] = endZ - 6 + Math.random() * (startZ - endZ + 8);
    speeds[i] = 0.4 + Math.random() * 0.9;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

  const mat = new THREE.PointsMaterial({
    size: 0.16,
    map: particleSpriteTex,
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const pts = new THREE.Points(geo, mat);
  pts.visible = state.params.showParticles;
  pts.renderOrder = 2000;
  sceneObjects.root.add(pts);
  sceneObjects.particles = pts;
}

function rebuildRingsFromCachedTexture(ringTex, preset) {
  // Remove old rings cleanly
  for (const item of sceneObjects.ringMeshes) {
    sceneObjects.root.remove(item.mesh);
    item.mesh.material.dispose();
  }
  sceneObjects.ringMeshes = [];

  const rc = preset.layers.rings;
  const count = state.params.ringCount;
  for (let i = 0; i < count; i++) {
    const mat = createLayerMaterial({
      map: ringTex,
      fogColor: preset.fogColor,
      fogDensity: preset.fogDensity,
      opacity: rc.opacity,
      grain: preset.grain,
    });
    const mesh = new THREE.Mesh(flatGeo, mat);
    const z = rc.zStart - i * rc.zStep;
    const scale = rc.baseScale + (i % 3) * rc.scaleStep;
    const baseAngle = i * rc.angleStep;
    mesh.position.set(0, 0, z);
    mesh.scale.set(scale, scale, 1);
    mesh.rotation.z = baseAngle;
    mesh.renderOrder = zRenderOrder(z);

    sceneObjects.root.add(mesh);
    sceneObjects.ringMeshes.push({
      mesh,
      index: i,
      baseAngle,
      baseSpeed: rc.baseRotSpeed * (1.0 + (i % 4) * 0.08),
    });
  }
}

let cachedRingTex = null;

async function loadPresetScene(presetId) {
  const preset = PRESETS[presetId];
  if (!preset) return;

  showLoading(`${preset.name} 자산을 불러오는 중...`);
  state.activeId = presetId;
  state.isCustomActive = false;
  sceneObjects.activePreset = preset;
  sceneSubtitle.textContent = preset.subtitle;

  // Apply preset defaults to UI & state
  Object.assign(state.params, preset.defaults);
  syncControlsToState();

  updatePresetPills(presetId);

  try {
    clearSceneObjects();
    renderer.setClearColor(new THREE.Color(preset.bgColor), 1);
    camera.fov = preset.camera.fov;
    camera.updateProjectionMatrix();

    const [bgTex, bgDepthTex, ringTex, heroTex, heroDepthTex, ...fgTextures] = await Promise.all([
      loadTexture(preset.layers.bg.map),
      loadDepthTexture(preset.layers.bg.depthMap),
      loadTexture(preset.layers.rings.map),
      loadTexture(preset.layers.hero.map),
      loadDepthTexture(preset.layers.hero.depthMap),
      ...preset.layers.foregrounds.map((fg) => loadTexture(fg.map)),
    ]);

    cachedRingTex = ringTex;

    // 1. Background Tunnel Plate
    const bgCfg = preset.layers.bg;
    const bgMat = createLayerMaterial({
      map: bgTex,
      depthMap: bgDepthTex,
      depthStrength: state.params.depthStrength * bgCfg.depthMult,
      curveAmount: bgCfg.curve,
      fogColor: preset.fogColor,
      fogDensity: preset.fogDensity,
      isBackground: true,
      lightLeak: preset.lightLeak,
      grain: preset.grain,
    });
    const bgMesh = new THREE.Mesh(sharedGeo, bgMat);
    bgMesh.position.set(0, 0, bgCfg.z);
    bgMesh.scale.set(bgCfg.scale, bgCfg.scale, 1);
    bgMesh.renderOrder = 0;
    sceneObjects.root.add(bgMesh);
    sceneObjects.bgMesh = { mesh: bgMesh, cfg: bgCfg };

    // 2. Z-Stacked Tunnel Rings
    rebuildRingsFromCachedTexture(ringTex, preset);

    // 3. Hero Subject Layer (with volumetric Depth Map)
    const heroCfg = preset.layers.hero;
    const heroMat = createLayerMaterial({
      map: heroTex,
      depthMap: heroDepthTex,
      depthStrength: state.params.depthStrength * heroCfg.depthMult,
      fogColor: preset.fogColor,
      fogDensity: preset.fogDensity,
      grain: preset.grain,
    });
    const heroMesh = new THREE.Mesh(sharedGeo, heroMat);
    heroMesh.position.set(heroCfg.offsetX || 0, heroCfg.offsetY || 0, heroCfg.z);
    heroMesh.scale.set(heroCfg.scale, heroCfg.scale, 1);
    heroMesh.renderOrder = zRenderOrder(heroCfg.z);
    sceneObjects.root.add(heroMesh);
    sceneObjects.heroMesh = { mesh: heroMesh, cfg: heroCfg };

    // 4. Foreground Corner Wipes
    preset.layers.foregrounds.forEach((fgCfg) => {
      const fgMat = createLayerMaterial({
        map: fgTextures[preset.layers.foregrounds.indexOf(fgCfg)],
        fogColor: preset.fogColor,
        fogDensity: preset.fogDensity,
        opacity: fgCfg.opacity,
        grain: preset.grain,
      });
      const fgMesh = new THREE.Mesh(flatGeo, fgMat);
      fgMesh.position.set(0, 0, fgCfg.z);
      fgMesh.scale.set(fgCfg.scale, fgCfg.scale, 1);
      fgMesh.rotation.z = fgCfg.initRot || 0;
      fgMesh.renderOrder = zRenderOrder(fgCfg.z);
      sceneObjects.root.add(fgMesh);
      sceneObjects.fgMeshes.push({ mesh: fgMesh, cfg: fgCfg });
    });

    // 5. Floating Dust Particles
    buildParticles(
      preset.particleColor,
      preset.particleCount,
      preset.camera.startZ,
      preset.camera.endZ
    );

    // Reset timeline
    state.timeline = 0.0;
    state.parallaxZ = preset.camera.startZ - 1.5;
    hideLoading();
  } catch (err) {
    console.error('Failed to load preset:', err);
    loadingText.textContent = '자산 로딩 오류: ' + err.message;
  }
}

async function applyCustomScene() {
  if (state.customLayers.length === 0) return;
  showLoading('커스텀 나노바나나 3 레이어를 3D 공간에 배치 중...');
  state.isCustomActive = true;
  state.activeId = 'custom';
  updatePresetPills('custom');
  sceneSubtitle.textContent = `커스텀 NB3 공간 · 업로드된 ${state.customLayers.length}개 레이어`;

  try {
    clearSceneObjects();
    cachedRingTex = null;
    const customFog = '#18141c';
    renderer.setClearColor(new THREE.Color('#0c0b10'), 1);

    const depthTex = state.customDepthUrl ? await loadDepthTexture(state.customDepthUrl) : null;
    const loadedTextures = await Promise.all(state.customLayers.map((l) => loadTexture(l.url)));

    state.customLayers.forEach((layerCfg, idx) => {
      const tex = loadedTextures[idx];
      const useDepth = depthTex && idx === Math.min(1, state.customLayers.length - 1);

      if (layerCfg.repeatTunnel) {
        const count = state.params.ringCount;
        for (let r = 0; r < count; r++) {
          const mat = createLayerMaterial({
            map: tex,
            depthMap: useDepth ? depthTex : null,
            depthStrength: useDepth ? state.params.depthStrength : 0.0,
            fogColor: customFog,
            fogDensity: 0.038,
            grain: 0.25,
          });
          const mesh = new THREE.Mesh(useDepth ? sharedGeo : flatGeo, mat);
          const z = layerCfg.z - r * 3.2;
          mesh.position.set(0, 0, z);
          mesh.scale.set(layerCfg.scale, layerCfg.scale, 1);
          mesh.rotation.z = r * 0.45;
          mesh.renderOrder = zRenderOrder(z);
          sceneObjects.root.add(mesh);
          sceneObjects.customMeshes.push({
            mesh,
            cfg: layerCfg,
            ringIndex: r,
            isRepeated: true,
          });
        }
      } else {
        const isBg = idx === 0 && layerCfg.z < -15;
        const mat = createLayerMaterial({
          map: tex,
          depthMap: useDepth || isBg ? depthTex : null,
          depthStrength: useDepth || isBg ? state.params.depthStrength : 0.0,
          fogColor: customFog,
          fogDensity: 0.035,
          isBackground: isBg,
          grain: 0.25,
        });
        const mesh = new THREE.Mesh(useDepth || isBg ? sharedGeo : flatGeo, mat);
        mesh.position.set(0, 0, layerCfg.z);
        mesh.scale.set(layerCfg.scale, layerCfg.scale, 1);
        mesh.renderOrder = isBg ? 0 : zRenderOrder(layerCfg.z);
        sceneObjects.root.add(mesh);
        sceneObjects.customMeshes.push({
          mesh,
          cfg: layerCfg,
          ringIndex: 0,
          isRepeated: false,
          isBg,
        });
      }
    });

    buildParticles('#d9e4ff', 160, 9.0, -24.0);
    state.timeline = 0.0;
    hideLoading();
  } catch (err) {
    console.error('Custom scene error:', err);
    loadingText.textContent = '커스텀 레이어 적용 실패: ' + err.message;
  }
}

function showLoading(msg) {
  loadingText.textContent = msg;
  loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
  loadingOverlay.classList.add('hidden');
}

function updatePresetPills(activeId) {
  [btnPresetClockwork, btnPresetFilm, btnModeCustom].forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === activeId);
  });
}

function syncControlsToState() {
  ctrlDepth.value = state.params.depthStrength;
  valDepth.textContent = state.params.depthStrength.toFixed(2);
  ctrlRings.value = state.params.ringCount;
  valRings.textContent = String(state.params.ringCount);
  ctrlRotSpeed.value = state.params.ringSpeed;
  valRotSpeed.textContent = state.params.ringSpeed.toFixed(2) + 'x';
  ctrlCounterRotate.checked = state.params.counterRotate;
  ctrlDof.value = state.params.dofAmount;
  valDof.textContent = state.params.dofAmount.toFixed(2);
  ctrlParticles.checked = state.params.showParticles;
  ctrlGrain.checked = state.params.showGrain;
}

function easeInOutSine(t) {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

// Animation & Render Loop
let lastFrameTime = performance.now();

function updateAndRender(now) {
  requestAnimationFrame(updateAndRender);

  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  state.elapsed += dt;

  if (state.camMode === 'auto' && state.isPlaying) {
    state.timeline += dt;
    if (state.timeline >= DURATION) {
      if (state.isRecording) {
        state.timeline = DURATION;
        stopRecording();
      } else {
        state.timeline = state.timeline % DURATION;
      }
    }
    timelineSlider.value = state.timeline.toFixed(2);
  }

  timeCurrent.textContent = state.timeline.toFixed(1).padStart(4, '0') + 's';

  const preset = sceneObjects.activePreset || PRESETS.clockwork;
  const camCfg = preset.camera;
  const normT = Math.max(0, Math.min(1, state.timeline / DURATION));

  // Camera position & orientation
  let camZ;
  let camX = 0;
  let camY = 0;
  let camRoll = 0;

  if (state.camMode === 'auto') {
    const eased = easeInOutSine(normT);
    camZ = THREE.MathUtils.lerp(camCfg.startZ, camCfg.endZ, eased);
    camX = Math.sin(normT * Math.PI * 2.0) * camCfg.swayX * (1.0 - 0.35 * normT);
    camY = Math.sin(normT * Math.PI * 1.5) * camCfg.swayY * (1.0 - 0.35 * normT);
    camRoll = Math.sin(normT * Math.PI * 2.0) * camCfg.rollAmp;
  } else {
    state.parallaxX = THREE.MathUtils.lerp(state.parallaxX, state.parallaxTargetX, 0.08);
    state.parallaxY = THREE.MathUtils.lerp(state.parallaxY, state.parallaxTargetY, 0.08);
    camX = state.parallaxX * 1.65;
    camY = state.parallaxY * 1.05;
    camZ = state.parallaxZ;
    camRoll = -state.parallaxX * 0.04;
  }

  camera.position.set(camX, camY, camZ);
  camera.lookAt(camX * 0.22, camY * 0.22, camZ - 14.0);
  camera.rotation.z += camRoll;

  // Dynamic focus distance: tracks hero early, pulls deeper into tunnel later
  const focusDist = state.camMode === 'auto'
    ? THREE.MathUtils.lerp(6.8, 10.5, Math.min(1.0, normT * 1.5))
    : 7.5;

  // Keep backplate trailing gracefully ahead of camera so tunnel never clips
  if (sceneObjects.bgMesh) {
    const { mesh, cfg } = sceneObjects.bgMesh;
    if (cfg.followCameraZ) {
      mesh.position.z = camZ - 34.0;
    }
    mesh.material.uniforms.uDepthStrength.value = state.params.depthStrength * cfg.depthMult;
  }

  // Hero subtle floating bob
  if (sceneObjects.heroMesh) {
    const { mesh, cfg } = sceneObjects.heroMesh;
    const tAnim = state.camMode === 'auto' ? state.timeline : state.elapsed;
    mesh.position.y = (cfg.offsetY || 0) + Math.sin(tAnim * cfg.hoverSpeed) * cfg.hoverAmpY;
    mesh.position.x = (cfg.offsetX || 0) + Math.sin(tAnim * cfg.hoverSpeed * 0.7) * cfg.hoverAmpX;
    mesh.material.uniforms.uDepthStrength.value = state.params.depthStrength * cfg.depthMult;
  }

  // Rotate Z-stacked rings
  const tRot = state.camMode === 'auto' ? state.timeline : state.elapsed;
  for (const r of sceneObjects.ringMeshes) {
    const dir = state.params.counterRotate ? (r.index % 2 === 0 ? 1 : -1) : 1;
    r.mesh.rotation.z = r.baseAngle + tRot * r.baseSpeed * state.params.ringSpeed * dir;
  }

  // Foreground gentle drift
  for (const fg of sceneObjects.fgMeshes) {
    fg.mesh.rotation.z = (fg.cfg.initRot || 0) + tRot * fg.cfg.rotSpeed * state.params.ringSpeed;
  }

  // Custom layers rotation & depth update
  for (const cm of sceneObjects.customMeshes) {
    const dir = cm.isRepeated && state.params.counterRotate ? (cm.ringIndex % 2 === 0 ? 1 : -1) : 1;
    cm.mesh.rotation.z =
      (cm.isRepeated ? cm.ringIndex * 0.45 : 0) +
      tRot * cm.cfg.rotSpeed * state.params.ringSpeed * dir;
    if (cm.mesh.material.uniforms.uHasDepth.value > 0.5) {
      cm.mesh.material.uniforms.uDepthStrength.value = state.params.depthStrength;
    }
  }

  // Update shared shader uniforms
  const activeGrain = state.params.showGrain ? preset.grain : 0.0;
  const activeLeak = state.params.showGrain ? preset.lightLeak : 0.0;
  for (const mat of sceneObjects.materials) {
    mat.uniforms.uFocusDist.value = focusDist;
    mat.uniforms.uDofAmount.value = state.params.dofAmount;
    mat.uniforms.uTime.value = state.elapsed;
    mat.uniforms.uGrain.value = activeGrain;
    mat.uniforms.uLightLeak.value = activeLeak;
  }

  // Gentle particle drift
  if (sceneObjects.particles) {
    sceneObjects.particles.visible = state.params.showParticles;
    sceneObjects.particles.rotation.z = tRot * 0.04;
  }

  renderer.render(scene, camera);

  if (state.isRecording) {
    recHudText.textContent = `REC ${state.timeline.toFixed(1).padStart(4, '0')}s / 10.0s`;
  }
}

// Recording Controls
function getSupportedMimeType() {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

function startRecording() {
  if (state.isRecording) {
    stopRecording();
    return;
  }
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    alert('이 브라우저는 Canvas 영상 녹화(MediaRecorder)를 지원하지 않습니다.');
    return;
  }

  // Switch to auto 0.0s -> 10.0s cleanly
  setCameraMode('auto');
  state.timeline = 0.0;
  state.isPlaying = true;
  btnPlayPause.textContent = '❚❚';

  const stream = canvas.captureStream(60);
  const mimeType = getSupportedMimeType();
  const options = mimeType ? { mimeType, videoBitsPerSecond: 8_000_000 } : { videoBitsPerSecond: 8_000_000 };

  state.recordedChunks = [];
  state.recorder = new MediaRecorder(stream, options);
  state.recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) state.recordedChunks.push(e.data);
  };
  state.recorder.onstop = () => {
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(state.recordedChunks, { type: mimeType || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nano-banana-depth-${state.activeId}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  state.isRecording = true;
  state.recorder.start(100);
  btnRecord.classList.add('recording');
  btnRecordLabel.textContent = '녹화 중지';
  recHud.classList.remove('hidden');
}

function stopRecording() {
  if (!state.isRecording) return;
  state.isRecording = false;
  if (state.recorder && state.recorder.state !== 'inactive') {
    state.recorder.stop();
  }
  btnRecord.classList.remove('recording');
  btnRecordLabel.textContent = '10초 영상 녹화';
  recHud.classList.add('hidden');
}

// UI & Event Wiring
function setCameraMode(mode) {
  state.camMode = mode;
  camBtns.forEach((b) => b.classList.toggle('active', b.dataset.cam === mode));
}

btnPresetClockwork.addEventListener('click', () => {
  switchTab('space');
  loadPresetScene('clockwork');
});

btnPresetFilm.addEventListener('click', () => {
  switchTab('space');
  loadPresetScene('film_archive');
});

btnModeCustom.addEventListener('click', () => {
  switchTab('custom');
  controlPanel.classList.remove('collapsed');
  btnTogglePanel.textContent = '패널 숨기기';
});

btnRecord.addEventListener('click', startRecording);

btnTogglePanel.addEventListener('click', () => {
  const collapsed = controlPanel.classList.toggle('collapsed');
  btnTogglePanel.textContent = collapsed ? '패널 펼치기' : '패널 숨기기';
});

btnPlayPause.addEventListener('click', () => {
  state.isPlaying = !state.isPlaying;
  btnPlayPause.textContent = state.isPlaying ? '❚❚' : '▶';
});

btnRestart.addEventListener('click', () => {
  setCameraMode('auto');
  state.timeline = 0.0;
  state.isPlaying = true;
  btnPlayPause.textContent = '❚❚';
  timelineSlider.value = '0';
});

timelineSlider.addEventListener('input', () => {
  setCameraMode('auto');
  state.isPlaying = false;
  btnPlayPause.textContent = '▶';
  state.timeline = parseFloat(timelineSlider.value);
});

camBtns.forEach((btn) => {
  btn.addEventListener('click', () => setCameraMode(btn.dataset.cam));
});

// Mouse Parallax & Wheel Depth
canvas.addEventListener('pointermove', (e) => {
  if (state.camMode !== 'parallax') return;
  const rect = canvas.getBoundingClientRect();
  state.parallaxTargetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2.0;
  state.parallaxTargetY = -(((e.clientY - rect.top) / rect.height) - 0.5) * 2.0;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    if (state.camMode !== 'parallax') return;
    e.preventDefault();
    state.parallaxZ = THREE.MathUtils.clamp(state.parallaxZ + e.deltaY * 0.015, -26.0, 11.0);
  },
  { passive: false }
);

// Panel Tabs
function switchTab(tabName) {
  const isSpace = tabName === 'space';
  tabSpaceBtn.classList.toggle('active', isSpace);
  tabCustomBtn.classList.toggle('active', !isSpace);
  tabSpace.classList.toggle('hidden', !isSpace);
  tabCustom.classList.toggle('hidden', isSpace);
}
tabSpaceBtn.addEventListener('click', () => switchTab('space'));
tabCustomBtn.addEventListener('click', () => switchTab('custom'));

// Sliders & Checkboxes
ctrlDepth.addEventListener('input', () => {
  state.params.depthStrength = parseFloat(ctrlDepth.value);
  valDepth.textContent = state.params.depthStrength.toFixed(2);
});

ctrlRings.addEventListener('input', () => {
  state.params.ringCount = parseInt(ctrlRings.value, 10);
  valRings.textContent = String(state.params.ringCount);
  if (!state.isCustomActive && cachedRingTex) {
    rebuildRingsFromCachedTexture(cachedRingTex, sceneObjects.activePreset);
  }
});

ctrlRotSpeed.addEventListener('input', () => {
  state.params.ringSpeed = parseFloat(ctrlRotSpeed.value);
  valRotSpeed.textContent = state.params.ringSpeed.toFixed(2) + 'x';
});

ctrlCounterRotate.addEventListener('change', () => {
  state.params.counterRotate = ctrlCounterRotate.checked;
});

ctrlDof.addEventListener('input', () => {
  state.params.dofAmount = parseFloat(ctrlDof.value);
  valDof.textContent = state.params.dofAmount.toFixed(2);
});

ctrlParticles.addEventListener('change', () => {
  state.params.showParticles = ctrlParticles.checked;
});

ctrlGrain.addEventListener('change', () => {
  state.params.showGrain = ctrlGrain.checked;
});

// Custom Uploader Logic
function renderCustomLayerList() {
  customLayerCount.textContent = String(state.customLayers.length);
  btnApplyCustom.disabled = state.customLayers.length === 0;

  if (state.customLayers.length === 0) {
    customLayerList.innerHTML = '<div class="empty-list">아직 업로드된 레이어가 없습니다.</div>';
    return;
  }

  customLayerList.innerHTML = '';
  state.customLayers.forEach((layer, idx) => {
    const item = document.createElement('div');
    item.className = 'layer-item';
    item.innerHTML = `
      <div class="layer-item-top">
        <img class="layer-thumb" src="${layer.url}" alt="" />
        <span class="layer-name">${idx + 1}. ${layer.name}</span>
        <label style="font-size:11px;display:flex;align-items:center;gap:4px;cursor:pointer;">
          <input type="checkbox" class="chk-repeat" ${layer.repeatTunnel ? 'checked' : ''} />
          터널 반복
        </label>
      </div>
      <div class="layer-controls">
        <label>
          Z 깊이 (<span class="z-val">${layer.z.toFixed(1)}</span>)
          <input type="range" class="rng-z" min="-35" max="7" step="0.5" value="${layer.z}" />
        </label>
        <label>
          크기 (<span class="s-val">${layer.scale.toFixed(2)}</span>)
          <input type="range" class="rng-s" min="0.4" max="3.0" step="0.05" value="${layer.scale}" />
        </label>
      </div>
    `;

    const chkRepeat = item.querySelector('.chk-repeat');
    const rngZ = item.querySelector('.rng-z');
    const zVal = item.querySelector('.z-val');
    const rngS = item.querySelector('.rng-s');
    const sVal = item.querySelector('.s-val');

    chkRepeat.addEventListener('change', () => {
      layer.repeatTunnel = chkRepeat.checked;
    });
    rngZ.addEventListener('input', () => {
      layer.z = parseFloat(rngZ.value);
      zVal.textContent = layer.z.toFixed(1);
    });
    rngS.addEventListener('input', () => {
      layer.scale = parseFloat(rngS.value);
      sVal.textContent = layer.scale.toFixed(2);
    });

    customLayerList.appendChild(item);
  });
}

function addLayerFiles(fileList) {
  const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
  if (files.length === 0) return;

  const startIdx = state.customLayers.length;
  files.forEach((file, offset) => {
    const idx = startIdx + offset;
    const url = URL.createObjectURL(file);
    // Auto-distribute Z from back (-28) toward front (+5)
    const defaultZ = idx === 0 ? -24 : Math.min(5.5, -6 + idx * 4.5);
    const defaultScale = idx === 0 ? 2.6 : 1.1;
    state.customLayers.push({
      id: `${Date.now()}_${idx}`,
      name: file.name,
      url,
      z: defaultZ,
      scale: defaultScale,
      rotSpeed: idx === 1 ? 0.16 : 0.0,
      repeatTunnel: idx === 1,
    });
  });
  renderCustomLayerList();
}

dropLayers.addEventListener('click', () => inputLayers.click());
inputLayers.addEventListener('change', () => {
  addLayerFiles(inputLayers.files);
  inputLayers.value = '';
});

dropLayers.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropLayers.classList.add('dragover');
});
dropLayers.addEventListener('dragleave', () => dropLayers.classList.remove('dragover'));
dropLayers.addEventListener('drop', (e) => {
  e.preventDefault();
  dropLayers.classList.remove('dragover');
  addLayerFiles(e.dataTransfer.files);
});

dropDepth.addEventListener('click', () => inputDepth.click());
inputDepth.addEventListener('change', () => {
  const file = inputDepth.files[0];
  if (!file) return;
  if (state.customDepthUrl) URL.revokeObjectURL(state.customDepthUrl);
  state.customDepthUrl = URL.createObjectURL(file);
  state.customDepthName = file.name;
  depthLabel.textContent = `✓ 뎁스 맵: ${file.name}`;
  inputDepth.value = '';
});

btnClearCustom.addEventListener('click', () => {
  state.customLayers.forEach((l) => URL.revokeObjectURL(l.url));
  state.customLayers = [];
  if (state.customDepthUrl) URL.revokeObjectURL(state.customDepthUrl);
  state.customDepthUrl = null;
  depthLabel.textContent = '+ 선택: 뎁스 맵 PNG (Depth Map)';
  renderCustomLayerList();
});

btnApplyCustom.addEventListener('click', applyCustomScene);

// Boot
loadPresetScene('clockwork');
requestAnimationFrame(updateAndRender);
