import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SKINS, CAMERA_PRESETS } from './config.js';
import { buildStudioEnvironment, buildStudio } from './studio.js';
import { createMaterialLibrary } from './materials.js';
import { buildChassis } from './parts/chassis.js';
import { buildGroupheadAndPortafilter } from './parts/grouphead.js';
import { buildGaugesAndControls } from './parts/gaugesControls.js';
import { buildWands } from './parts/wands.js';
import { buildDripTrayAndCup } from './parts/dripTray.js';
import { buildInternals } from './parts/internals.js';
import { createAnimator } from './animations.js';
import { createUI } from './ui.js';

const container = document.getElementById('viewport');

// Renderer setup with warm filmic tone mapping and crisp soft shadows
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// Scene & Studio Environment
const scene = new THREE.Scene();
scene.background = new THREE.Color('#eae2d7');
scene.environment = buildStudioEnvironment(renderer);

const studio = buildStudio(scene);

// Camera & Damped OrbitControls
const defaultPreset = CAMERA_PRESETS[0];
const camera = new THREE.PerspectiveCamera(defaultPreset.fov, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(...defaultPreset.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(...defaultPreset.target);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 2.0;
controls.maxDistance = 18.0;
controls.minPolarAngle = 0.18;
controls.maxPolarAngle = Math.PI * 0.492; // never clip below showroom floor!
controls.update();

// Material library (100% procedural Canvas PBR textures)
const matLib = createMaterialLibrary(SKINS[0]);

// Assemble modular E61 dual-boiler machine
const machineRoot = new THREE.Group();
machineRoot.name = 'belliniE61';
scene.add(machineRoot);

const chassis = buildChassis(matLib.mats);
const group = buildGroupheadAndPortafilter(matLib.mats);
const controlsGroup = buildGaugesAndControls(matLib.mats);
const wands = buildWands(matLib.mats);
const tray = buildDripTrayAndCup(matLib.mats);
const internals = buildInternals(matLib.mats);

const parts = {
  ...chassis,
  ...group,
  ...controlsGroup,
  ...wands,
  ...tray,
  ...internals,
};

Object.values(parts).forEach((obj) => {
  if (
    obj &&
    obj.isObject3D &&
    obj !== parts.brewLeverPivot &&
    obj !== parts.steamNeedle &&
    obj !== parts.brewNeedle &&
    obj !== parts.steamKnob &&
    obj !== parts.waterKnob &&
    obj !== parts.liquidGroup &&
    obj !== parts.liquidMesh &&
    obj !== parts.cremaMesh &&
    obj !== parts.brewStreams
  ) {
    machineRoot.add(obj);
  }
});
// Ensure brewStreams sits directly on scene (world aligned beneath spouts)
scene.add(parts.brewStreams);

// Live anchor map for 3D annotation pins (spread cleanly to avoid overlap in exploded view!)
const pinObjectMap = {
  grouphead: { obj: parts.grouphead, local: new THREE.Vector3(-0.42, 0.78, 0.25) },
  portafilter: { obj: parts.portafilter, local: new THREE.Vector3(0.0, -0.14, 1.38) },
  gauges: { obj: parts.brewGauge, local: new THREE.Vector3(0.18, 0.32, 0.18) },
  brewBoiler: { obj: parts.brewBoiler, local: new THREE.Vector3(-0.35, 1.18, 0.28) },
  steamBoiler: { obj: parts.steamBoiler, local: new THREE.Vector3(0.26, 1.24, 0.28) },
  waterTank: { obj: parts.waterTank, local: new THREE.Vector3(-0.65, 2.38, 0.18) },
  pump: { obj: parts.pumpUnit, local: new THREE.Vector3(-0.28, -0.16, 0.24) },
  controlBox: { obj: parts.controlBox, local: new THREE.Vector3(0.32, -0.10, 0.26) },
  steamWand: { obj: parts.steamWand, local: new THREE.Vector3(-0.46, -0.58, 0.56) },
  dripTray: { obj: parts.dripTrayOuter, local: new THREE.Vector3(0.45, 0.22, 0.85) },
  copperPipes: { obj: parts.copperPipes, local: new THREE.Vector3(0.05, 3.05, 0.08) },
  sidePanels: { obj: parts.sidePanelRight, local: new THREE.Vector3(0.18, -0.25, -0.35) },
};
const anchorWorldMap = new Map();
const updateAnchors = () => {
  for (const [id, entry] of Object.entries(pinObjectMap)) {
    entry.obj.updateWorldMatrix(true, false);
    const v = anchorWorldMap.get(id) || new THREE.Vector3();
    v.copy(entry.local).applyMatrix4(entry.obj.matrixWorld);
    anchorWorldMap.set(id, v);
  }
};

let ui;
const animator = createAnimator({
  scene,
  camera,
  controls,
  parts,
  updatePid: matLib.updatePid,
  onStatusChange: (info) => {
    if (ui) ui.updateStatus(info);
  },
});

ui = createUI({
  camera,
  animator,
  onSelectSkin: (skin) => {
    matLib.applySkin(skin);
    studio.setStudioTint(skin.studioTint);
  },
  onSelectCamera: (preset) => animator.flyToPreset(preset, false),
  onReset: () => {
    animator.resetAll();
    animator.flyToPreset(CAMERA_PRESETS[0], false);
  },
});

// Raycasting: click E61 lever to toggle brew, or click any part to inspect its craft card!
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downX = 0, downY = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  downX = e.clientX;
  downY = e.clientY;
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return; // ignore drags
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(machineRoot.children, true);
  if (!hits.length) {
    ui.hidePart();
    return;
  }
  const hitObj = hits[0].object;
  // Check if user clicked the mechanical brew lever directly
  let curr = hitObj;
  while (curr) {
    if (curr === parts.brewLeverPivot) {
      animator.toggleBrew();
      return;
    }
    if (curr === parts.steamKnob) {
      animator.toggleSteam();
      return;
    }
    curr = curr.parent;
  }
  if (hitObj.userData?.partId) {
    ui.showPart(hitObj.userData.partId);
  }
});

// Resize listener
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

// Main animation loop
const clock = new THREE.Clock();
function renderFrame() {
  requestAnimationFrame(renderFrame);
  const dt = clock.getDelta();
  animator.step(dt);
  controls.update();
  updateAnchors();
  ui.updatePins(anchorWorldMap);
  renderer.render(scene, camera);
}

// Render initial frame synchronously & smoothly dismiss loader
updateAnchors();
renderer.render(scene, camera);
const loader = document.getElementById('loader');
if (loader) {
  requestAnimationFrame(() => loader.classList.add('done'));
}
renderFrame();

// Expose clean read-only inspection & state-jump API for automated capture verification
window.__espressoShowroom = {
  setCamera(id, instant = true) {
    const p = CAMERA_PRESETS.find((c) => c.id === id);
    if (!p) return false;
    ui.markCameraActive(id);
    animator.flyToPreset(p, instant);
    controls.update();
    renderer.render(scene, camera);
    return true;
  },
  setExplode(value, instant = true) {
    animator.setExplode(value, instant);
    ui.syncSliderVisual(value * 100);
    updateAnchors();
    renderer.render(scene, camera);
  },
  setSkin(skinId) {
    ui.setSkin(skinId);
    renderer.render(scene, camera);
  },
  startBrewDemo(withSteam = true) {
    animator.jumpToBrewDemo(6.8, withSteam);
    renderer.render(scene, camera);
  },
  setSteam(on) {
    animator.setSteam(on);
    renderer.render(scene, camera);
  },
  showLabels(on) {
    ui.setLabelsVisible(on);
    updateAnchors();
    ui.updatePins(anchorWorldMap);
  },
  inspectPart(id) {
    ui.showPart(id);
  },
  getState() {
    return {
      explode: animator.state.explodeCurrent,
      brewing: animator.state.brewing,
      steamOn: animator.state.steamOn,
      pressure: animator.state.brewPressure,
      fillLevel: animator.state.fillLevel,
    };
  },
};
