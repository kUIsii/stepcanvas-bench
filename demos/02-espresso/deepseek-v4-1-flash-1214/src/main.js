import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { createMaterials, backgroundTexture } from './materials.js';
import { setPart } from './utils.js';
import { PARTS } from './partsInfo.js';

import { createGauges } from './parts/gauges.js';
import { createStaticBase, createSidePanel, createTopCover, createBackPanel, createFrontPanel } from './parts/body.js';
import { createWarmingRack, createWaterTank } from './parts/topRack.js';
import { createGroupHead, createPortafilter } from './parts/groupHead.js';
import { createGlassCup } from './parts/cup.js';
import { createDripTray, createTrayGrate } from './parts/dripTray.js';
import { createBoilers, createPipes, createPump, createMainboard } from './parts/internals.js';
import { createSteamWand, createWaterSpout } from './parts/steam.js';
import { createEffects } from './effects.js';
import { createExplodeController, createCameraRig, createBrewSimulation } from './animations.js';
import { createUI } from './ui.js';

/* ------------------------------------------------------------------ */
/*  Renderer + scene                                                   */
/* ------------------------------------------------------------------ */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
const __gl = renderer.getContext();
const __dbgInfo = __gl.getExtension('WEBGL_debug_renderer_info');
const __glName = __dbgInfo ? String(__gl.getParameter(__dbgInfo.UNMASKED_RENDERER_WEBGL)) : '';
const isSoftwareGPU = /swiftshader|llvmpipe|software|basic render/i.test(__glName);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const bgTex = new THREE.CanvasTexture(backgroundTexture());
bgTex.colorSpace = THREE.SRGBColorSpace;
scene.background = bgTex;
scene.backgroundIntensity = 1.0;
scene.fog = new THREE.Fog(0xcfc4b5, 24, 50);

// Studio environment reflections
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new RoomEnvironment();
const envRT = pmrem.fromScene(envScene, 0.035);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.78;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 120);
camera.position.set(7.25, 5.15, 8.45);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.8;
controls.panSpeed = 0.7;
controls.minDistance = 3.0;
controls.maxDistance = 23;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = Math.PI * 0.492;

/* ------------------------------------------------------------------ */
/*  Lighting — warm restrained studio                                  */
/* ------------------------------------------------------------------ */
const hemi = new THREE.HemisphereLight(0xfff0dc, 0x74624f, 0.27);
scene.add(hemi);

// key from front-left so the soft shadow falls visibly to the right/back
const keyLight = new THREE.DirectionalLight(0xffe9d0, 2.6);
keyLight.position.set(-5.2, 9.6, 7.8);
keyLight.target.position.set(0.2, 1.3, 0.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -8;
keyLight.shadow.camera.right = 8;
keyLight.shadow.camera.top = 8;
keyLight.shadow.camera.bottom = -8;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 34;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.035;
keyLight.shadow.radius = 3.5;
scene.add(keyLight, keyLight.target);

// cool soft fill from camera-right
const fillLight = new THREE.DirectionalLight(0xd9e6f6, 0.36);
fillLight.position.set(7.5, 4.2, 6.0);
scene.add(fillLight);

// warm rim from back-right for crisp metal edges
const rimLight = new THREE.DirectionalLight(0xffd9ad, 1.05);
rimLight.position.set(5.8, 7.2, -6.2);
scene.add(rimLight);

const frontFill = new THREE.DirectionalLight(0xffffff, 0.1);
frontFill.position.set(1, 3.2, 10);
scene.add(frontFill);

/* ------------------------------------------------------------------ */
/*  Materials + parts                                                  */
/* ------------------------------------------------------------------ */
const matLib = createMaterials(renderer);
const { mats, textures, drawDisplay } = matLib;

// ---- studio platform & seamless floor ----
const platform = new THREE.Mesh(new RoundedBoxGeometry(10.4, 0.22, 8.8, 8, 0.9), mats.platform);
platform.position.set(0, -0.11, 1.2);
platform.castShadow = true;
platform.receiveShadow = true;
platform.name = 'studio-platform';
scene.add(platform);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), mats.floor);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, -0.225, 0);
floor.receiveShadow = true;
floor.name = 'studio-floor';
scene.add(floor);

// soft contact shadow under the machine
function blobTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 6, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(46,31,18,0.62)');
  g.addColorStop(0.42, 'rgba(46,31,18,0.36)');
  g.addColorStop(0.75, 'rgba(46,31,18,0.10)');
  g.addColorStop(1, 'rgba(46,31,18,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const blob = new THREE.Mesh(
  new THREE.PlaneGeometry(5.4, 4.5),
  new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity: 0.68, depthWrite: false, toneMapped: true }),
);
blob.rotation.x = -Math.PI / 2;
blob.position.set(0, 0.004, 0.58);
blob.renderOrder = 0;
scene.add(blob);

// ---- machine parts ----
const staticBase = createStaticBase(mats);
scene.add(staticBase);

const gauges = createGauges(mats);
gauges.setBrew(0);
gauges.setBoiler(1.2);

const left = createSidePanel(mats, -1);
const right = createSidePanel(mats, 1);
setPart(left.group, 'leftSide');
setPart(right.group, 'rightSide');

const topCover = setPart(createTopCover(mats), 'topCover');
const backPanel = setPart(createBackPanel(mats), 'backPanel');
const frontPanel = setPart(createFrontPanel(mats, gauges), 'frontPanel');
const warmingRack = createWarmingRack(mats);
const waterTank = createWaterTank(mats);
const groupHead = createGroupHead(mats);
const portafilter = createPortafilter(mats);
const cup = createGlassCup(mats);
const dripTray = createDripTray(mats);
const trayGrate = createTrayGrate(mats);
const boilers = createBoilers(mats);
const pipes = createPipes(mats);
const pump = createPump(mats);
const mainboard = createMainboard(mats);
const steamWand = createSteamWand(mats);
const waterSpout = createWaterSpout(mats);

const partsMap = {
  leftSide: left.group,
  rightSide: right.group,
  topCover,
  backPanel,
  frontPanel,
  warmingRack,
  waterTank,
  groupHead: groupHead.group,
  portafilter: portafilter.group,
  cup: cup.group,
  dripTray,
  trayGrate,
  boilers,
  pipes,
  pump,
  mainboard,
  steamWand: steamWand.group,
  waterSpout: waterSpout.group,
};
for (const p of Object.values(partsMap)) scene.add(p);

// ---- effects (coffee streams, cup steam, wand mist) ----
const effects = createEffects(mats, textures);
effects.wandNozzle = steamWand.nozzleAnchor;
scene.add(effects.cupSteam.points, effects.wandMist.points, effects.streams.group);

/* ------------------------------------------------------------------ */
/*  Controllers                                                        */
/* ------------------------------------------------------------------ */
// On software rasterizers camera / explode transitions snap to their final pose
// so interactions stay deterministic even when a single frame takes seconds.
const explode = createExplodeController(partsMap, { instant: isSoftwareGPU });
const cameraRig = createCameraRig(camera, controls, { instant: isSoftwareGPU });
cameraRig.goTo('hero', { immediate: true });

const brew = createBrewSimulation({
  gauges,
  leverGroup: groupHead.leverGroup,
  steamKnob: right.knobPivot,
  cup,
  portafilter,
  effects,
  mats: matLib,
  drawDisplay,
  isExploded: () => explode.current,
  onStateChange: null,
});

let forceFrames = 2;
let renderHoldUntil = 0;
let ui;

function handleBrewClick() {
  if (brew.state.mode === 'brewing') return;
  const wasExploded = explode.target > 0.01 || explode.current > 0.05;
  const view = ui ? ui.getActiveCamera() : 'hero';
  if (wasExploded || view === 'top' || view === 'exploded') {
    explode.setTarget(0);
    cameraRig.goTo('hero');
    if (ui) ui.setActiveCamera('hero');
  }
  forceFrames = Math.max(forceFrames, 2);
  brew.startBrew();
}

ui = createUI({
  explode, cameraRig, brew, mats: matLib, camera,
  onBrewClick: handleBrewClick,
  // Give the browser a short window to commit DOM state (active chips, button
  // labels) before the next heavy WebGL frame starts.
  onInteract: () => {
    forceFrames = Math.max(forceFrames, 2);
    renderHoldUntil = performance.now() + 170;
  },
});

/* ------------------------------------------------------------------ */
/*  Pointer interaction: orbit, raycast info, lever                    */
/* ------------------------------------------------------------------ */
let orbitStart = null;
controls.addEventListener('start', () => {
  cameraRig.cancel();
  canvas.classList.add('is-dragging');
  orbitStart = { pos: camera.position.clone(), target: controls.target.clone() };
});
controls.addEventListener('end', () => {
  canvas.classList.remove('is-dragging');
  // only clear the active preset chip when the camera really moved (not on a simple click)
  if (orbitStart && ui) {
    const moved = orbitStart.pos.distanceTo(camera.position) > 0.03 || orbitStart.target.distanceTo(controls.target) > 0.03;
    if (moved) ui.setActiveCamera('');
  }
  orbitStart = null;
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const interactiveRoots = Object.values(partsMap);

function pickPart(ev) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveRoots, true);
  for (const hit of hits) {
    let o = hit.object;
    while (o) {
      if (o.userData && o.userData.partId) return o.userData.partId;
      o = o.parent;
    }
  }
  return null;
}

let downInfo = null;
canvas.addEventListener('pointerdown', (ev) => {
  if (ev.button === 0) downInfo = { x: ev.clientX, y: ev.clientY };
});
canvas.addEventListener('pointerup', (ev) => {
  if (!downInfo) return;
  const moved = Math.hypot(ev.clientX - downInfo.x, ev.clientY - downInfo.y);
  downInfo = null;
  if (moved > 6 || ev.button !== 0) return;
  const id = pickPart(ev);
  if (!id) { ui.hideInfo(); return; }
  if (id === 'lever') { handleBrewClick(); return; }
  if (PARTS[id]) ui.showInfo(id, 'part');
});

let lastHover = 0;
canvas.addEventListener('pointermove', (ev) => {
  if (ev.buttons !== 0) { canvas.classList.remove('is-hover'); return; }
  const now = performance.now();
  if (now - lastHover < 75) return;
  lastHover = now;
  const id = pickPart(ev);
  canvas.classList.toggle('is-hover', !!id);
});
canvas.addEventListener('pointerleave', () => canvas.classList.remove('is-hover'));

/* ------------------------------------------------------------------ */
/*  Viewport                                                           */
/* ------------------------------------------------------------------ */
function applyViewport() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;
  const dprCap = isSoftwareGPU ? 0.86 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(w, h, false);
  camera.aspect = aspect;
  camera.fov = aspect < 0.9 ? 46 : aspect < 1.25 ? 38 : 32;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', () => {
  applyViewport();
  forceFrames = Math.max(forceFrames, 2);
});
applyViewport();

/* ------------------------------------------------------------------ */
/*  Animation loop                                                     */
/* ------------------------------------------------------------------ */
const clock = new THREE.Clock();
let firstFrame = true;
let lastShadowT = -1;
let lastRenderEnd = 0;
// On software rasterizers (SwiftShader / llvmpipe) leave short idle gaps between
// frames so clicks, screenshots and the browser UI stay responsive.
const minFrameGap = isSoftwareGPU ? 260 : 0;

function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();

  const explodeBefore = explode.isTweening();
  explode.update();
  const explodeChanged = Math.abs(explode.current - lastShadowT) > 0.0008;
  const explodeActive = explodeBefore || explode.isTweening() || explodeChanged;

  const brewActive = brew.isAnimating();
  if (brewActive || firstFrame) brew.update(Math.min(rawDt, 5.0));

  const camBefore = cameraRig.isTweening();
  cameraRig.update();
  const camActive = camBefore || cameraRig.isTweening();
  const controlsMoved = controls.update();

  // On-demand rendering: once idle, stop re-rendering so weak / software GPUs
  // stay responsive. Any tween, brew, steam, orbit or skin change wakes it up.
  const active = firstFrame || explodeActive || brewActive || camActive || controlsMoved || forceFrames > 0;
  if (!active) return;

  ui.update();

  const now = performance.now();
  if (!firstFrame && now < renderHoldUntil) return;
  if (!firstFrame && minFrameGap && now - lastRenderEnd < minFrameGap) return;
  if (forceFrames > 0) forceFrames -= 1;

  if (explodeChanged) {
    lastShadowT = explode.current;
    renderer.shadowMap.needsUpdate = true;
  }
  renderer.render(scene, camera);
  lastRenderEnd = performance.now();
  if (firstFrame) {
    firstFrame = false;
    ui.hideLoading();
    window.__APP_READY__ = true;
  }
}
// Schedule the first frame asynchronously so the page skeleton is never blocked
// waiting for shader compilation / first paint.
requestAnimationFrame(animate);

window.__LIRA__ = { scene, camera, controls, explode, cameraRig, brew, matLib, ui, partsMap, renderer, isSoftwareGPU, glName: __glName };
