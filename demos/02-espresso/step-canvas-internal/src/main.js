import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createTextureLibrary, createMaterials, applySkin, updateSkin } from './materials.js';
import { createStudio } from './studio.js';
import { createMachineBody } from './parts/machineBody.js';
import { createGroupHead } from './parts/groupHead.js';
import { createWands } from './parts/steamWand.js';
import { createDripTray } from './parts/dripTray.js';
import { createInternals } from './parts/internals.js';
import { createTankAndRack } from './parts/waterTank.js';
import { createUI } from './ui.js';
import { createExplodeSystem, createCameraRig, createSteamSystem, createBrewState } from './animations.js';
import { updateGauge } from './parts/instruments.js';
import { mergeStaticPartMeshes } from './optimize.js';

const viewport = document.querySelector('#viewport');
const canvas = document.querySelector('#scene');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * .8);
renderer.setSize(viewport.clientWidth, viewport.clientHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .9;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e7e1d6');
scene.fog = new THREE.Fog('#e7e1d6', 19, 38);

const camera = new THREE.PerspectiveCamera(34, viewport.clientWidth / viewport.clientHeight, .1, 80);
camera.position.set(6.9, 5.15, 9.25);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = .065;
controls.minDistance = 3.4;
controls.maxDistance = 22;
controls.maxPolarAngle = Math.PI * .49;
controls.minPolarAngle = .12;
controls.target.set(0, 2.65, 0);
controls.update();

const pmrem = new THREE.PMREMGenerator(renderer);
const environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
scene.environment = environment;
scene.environmentIntensity = .62;
pmrem.dispose();

const textures = createTextureLibrary(renderer);
const materials = createMaterials(textures);
const studio = createStudio(scene, textures, renderer);

const machine = new THREE.Group();
machine.name = 'Officina E61 dual boiler espresso machine';
scene.add(machine);

const body = createMachineBody(materials);
const groupHead = createGroupHead(materials);
const wands = createWands(materials, textures.steam);
const dripTray = createDripTray(materials);
const internals = createInternals(materials);
const tankAndRack = createTankAndRack(materials);
const assemblies = [body, groupHead, wands, dripTray, internals, tankAndRack];
for (const assembly of assemblies) machine.add(assembly.root);

const explodables = assemblies.flatMap((assembly) => assembly.explodables);
const explodeSystem = createExplodeSystem(explodables);
explodeSystem.update(0);
mergeStaticPartMeshes(machine, explodables, [
  groupHead.leverPivot, groupHead.streamGroup,
  body.brewGauge.needlePivot, body.boilerGauge.needlePivot,
  dripTray.coffeeSurface, dripTray.crema, dripTray.cremaRim,
]);

// Tiny grille holes, screws and transparent surfaces should not enter the shadow pass.
machine.traverse((object) => {
  if (!object.isMesh) return;
  object.geometry.computeBoundingSphere();
  const radius = object.geometry.boundingSphere?.radius || 0;
  if (radius < .12 || object.material.transparent) object.castShadow = false;
  if (radius < .06) object.receiveShadow = false;
});

const anchors = Object.assign({}, body.anchors, groupHead.anchors, wands.anchors, dripTray.anchors, internals.anchors, tankAndRack.anchors);
const labelDefs = [
  { anchor: anchors.header, label: '双压力仪表' },
  { anchor: anchors.group, label: 'E61 冲煮头' },
  { anchor: anchors.handle, label: '58 mm 手柄' },
  { anchor: anchors.brewBoiler, label: '冲煮锅炉' },
  { anchor: anchors.serviceBoiler, label: '热水锅炉' },
  { anchor: anchors.pump, label: '旋转泵' },
  { anchor: anchors.tank, label: '半透明水箱' },
  { anchor: anchors.tray, label: '抽拉滴水盘' },
  { anchor: anchors.rack, label: '温杯架' },
];

let explodeTarget = 0;
let explodeCurrent = 0;
let currentSkin = 'silver';
let steamOn = false;
let labelsOn = false;
let ui;
const brew = createBrewState();
const cameraRig = createCameraRig(camera, controls, viewport);
const steam = createSteamSystem(scene, textures.steam, 58);

function setExplode(value, moveCamera = false) {
  explodeTarget = THREE.MathUtils.clamp(value, 0, 1);
  ui.setExplode(explodeTarget);
  if (moveCamera) cameraRig.setView(explodeTarget > .5 ? 'explode' : 'overview');
}

function setSkin(key) {
  currentSkin = key in { silver: 1, noir: 1, cream: 1 } ? key : 'silver';
  applySkin(materials, currentSkin);
  ui.setSkin(currentSkin);
}

function handleBrewEvent(event) {
  if (event === 'started') {
    ui.setBrewing(true);
    if (explodeTarget > .02) setExplode(0, true);
  } else if (event === 'stopped') {
    ui.setBrewing(false, false);
  } else if (event === 'completed') {
    ui.setBrewing(false, true);
  }
}

ui = createUI({
  labelDefs,
  onExplode(value) { setExplode(value, false); },
  onExplodeToggle() { setExplode(explodeTarget > .5 ? 0 : 1, true); },
  onSkin(key) { setSkin(key); },
  onBrewToggle() { handleBrewEvent(brew.toggle()); },
  onSteamToggle() { steamOn = !steamOn; ui.setSteam(steamOn); },
  onLabels(enabled) { labelsOn = enabled; },
  onView(key) {
    if (key === 'explode') setExplode(1, false);
    else if (explodeTarget > .5) setExplode(0, false);
    cameraRig.setView(key);
    ui.setView(key);
  },
});
ui.setExplode(0);
ui.setSkin('silver');
ui.setBrewing(false, false);
ui.setSteam(false);
ui.setReadout(0, 0);

// Click a component to reveal its material and manufacturing note.
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerStart = null;
canvas.addEventListener('pointerdown', (event) => { pointerStart = { x: event.clientX, y: event.clientY }; });
canvas.addEventListener('pointerup', (event) => {
  if (!pointerStart || Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) return;
  const rect = canvas.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(machine, true);
  for (const hit of hits) {
    let object = hit.object;
    while (object && object !== machine) {
      if (object.userData.partInfo) { ui.showPart(object.userData.partInfo); return; }
      object = object.parent;
    }
  }
  ui.showPart(null);
});

const surfaceWorld = new THREE.Vector3();
const spoutWorld = [new THREE.Vector3(), new THREE.Vector3()];
const up = new THREE.Vector3(0, 1, 0);
const streamDirection = new THREE.Vector3();

function updateBrewVisuals(delta) {
  const state = brew.state;
  updateGauge(body.brewGauge, state.pressure);
  updateGauge(body.boilerGauge, 1.15 + Math.sin(performance.now() * .0007) * .045 + (state.active ? .12 : 0));

  groupHead.leverPivot.rotation.z = -.25 - brew.leverAmount * .82;
  dripTray.coffeeSurface.position.y = .13 + state.fill * .22;
  dripTray.crema.position.y = dripTray.coffeeSurface.position.y + .012;
  dripTray.cremaRim.position.y = dripTray.crema.position.y + .006;
  dripTray.crema.visible = state.fill > .035;
  dripTray.cremaRim.visible = state.fill > .12;
  const cremaScale = .45 + brew.cremaAmount * .55;
  dripTray.crema.scale.set(cremaScale, 1, cremaScale);
  dripTray.cremaRim.scale.set(cremaScale, cremaScale, cremaScale);

  groupHead.streamGroup.visible = brew.streamVisible && explodeCurrent < .06;
  if (groupHead.streamGroup.visible) {
    machine.updateMatrixWorld(true);
    dripTray.coffeeSurface.getWorldPosition(surfaceWorld);
    surfaceWorld.y += .012;
    const localSpouts = [new THREE.Vector3(-.1625, -.35, .055), new THREE.Vector3(.1625, -.35, .055)];
    groupHead.streams.forEach((stream, index) => {
      spoutWorld[index].copy(localSpouts[index]);
      groupHead.portafilter.localToWorld(spoutWorld[index]);
      const top = spoutWorld[index];
      const bottom = surfaceWorld;
      streamDirection.copy(top).sub(bottom);
      const length = streamDirection.length();
      stream.position.copy(top).add(bottom).multiplyScalar(.5);
      stream.scale.set(1 + Math.sin(performance.now() * .018 + index) * .08, length, 1);
      stream.quaternion.setFromUnitVectors(up, streamDirection.normalize());
    });
  }

  ui.setReadout(state.pressure, state.time, 93 + (state.active ? Math.min(.4, state.time * .04) : 0));
}

const clock = new THREE.Clock();
let firstFrame = true;
let avgFrameMs = 16.7;
let frameCount = 0;
let lastShadowExplode = -1;
function animate() {
  requestAnimationFrame(animate);
  const rawDelta = clock.getDelta();
  const delta = Math.min(rawDelta, 5);
  avgFrameMs = avgFrameMs * .92 + rawDelta * 1000 * .08;
  frameCount++;
  explodeCurrent = THREE.MathUtils.damp(explodeCurrent, explodeTarget, 4.4, delta);
  explodeSystem.update(explodeCurrent);
  if (Math.abs(explodeCurrent - lastShadowExplode) > .012) {
    renderer.shadowMap.needsUpdate = true;
    lastShadowExplode = explodeCurrent;
  }
  updateSkin(materials, delta);

  const event = brew.update(delta);
  if (event) handleBrewEvent(event);
  updateBrewVisuals(delta);
  machine.updateMatrixWorld(true);

  steam.update(clock.elapsedTime, anchors.cup, anchors.steam, brew.cupSteam, steamOn ? 1 : 0);
  wands.steamPlume.visible = steamOn;
  if (steamOn) {
    const pulse = .28 + Math.sin(clock.elapsedTime * 5.5) * .045;
    for (const material of wands.plumeMaterials) material.opacity = pulse;
    wands.steamPlume.scale.set(1 + Math.sin(clock.elapsedTime * 3.1) * .06, 1 + Math.sin(clock.elapsedTime * 4.3) * .09, 1);
  }
  cameraRig.update(delta);
  ui.updateLabels(camera, labelsOn);
  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    setTimeout(() => document.querySelector('#loading').classList.add('hidden'), 80);
  }
}
animate();

function resize() {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / Math.max(1, height);
  cameraRig.resize();
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(viewport);

// A tiny deterministic API is used by the visual QA capture script.
window.__espresso = {
  setExplode(value) { setExplode(value, true); },
  setView(key) { cameraRig.setView(key); ui.setView(key); },
  setSkin,
  startBrew() { if (!brew.state.active) handleBrewEvent(brew.toggle()); },
  stopBrew() { brew.stop(); handleBrewEvent('stopped'); },
  toggleSteam(force) { steamOn = typeof force === 'boolean' ? force : !steamOn; ui.setSteam(steamOn); },
  showPart(info) { ui.showPart(info); },
  getState() {
    return {
      explode: explodeCurrent,
      explodeTarget,
      skin: currentSkin,
      brewing: brew.state.active,
      brewTime: brew.state.time,
      pressure: brew.state.pressure,
      fill: brew.state.fill,
      steam: steamOn,
      labels: labelsOn,
      view: cameraRig.view,
      meshes: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      frameCount,
      avgFrameMs: Math.round(avgFrameMs * 10) / 10,
    };
  },
};
