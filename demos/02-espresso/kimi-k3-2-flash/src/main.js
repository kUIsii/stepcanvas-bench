import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import {
  setMaxAnisotropy, createMaterialLibrary, createPIDScreen, createContactShadowTexture,
} from './materials.js';
import { assembleMachine } from './parts/index.js';
import { ShowroomAnimator, CameraRig } from './animations.js';
import { setupUI } from './ui.js';

// ---------------- 影棚背景与台面贴图 ----------------
function createStoneTextures(base = [230, 223, 211]) {
  const S = 512;
  const colC = document.createElement('canvas'); colC.width = S; colC.height = S;
  const rghC = document.createElement('canvas'); rghC.width = S; rghC.height = S;
  const bmpC = document.createElement('canvas'); bmpC.width = S; bmpC.height = S;
  const c = colC.getContext('2d'), r = rghC.getContext('2d'), b = bmpC.getContext('2d');

  c.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; c.fillRect(0, 0, S, S);
  r.fillStyle = '#d6d6d6'; r.fillRect(0, 0, S, S);
  b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);

  // 细腻石灰岩云斑
  for (let i = 0; i < 320; i++) {
    const x = Math.random() * S, y = Math.random() * S, rad = 12 + Math.random() * 60;
    const g = c.createRadialGradient(x, y, 1, x, y, rad);
    const d = Math.random() < 0.5 ? -5 : 4;
    g.addColorStop(0, `rgba(${base[0] + d},${base[1] + d},${base[2] + d},0.35)`);
    g.addColorStop(1, `rgba(${base[0]},${base[1]},${base[2]},0)`);
    c.fillStyle = g; c.fillRect(0, 0, S, S);
  }
  // 细颗粒
  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    const v = Math.floor((Math.random() - 0.5) * 18);
    c.fillStyle = `rgba(${base[0] + v},${base[1] + v},${base[2] + v},0.5)`;
    c.fillRect(x, y, 1.2, 1.2);
    const bv = 110 + Math.floor(Math.random() * 36);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(x, y, 1.2, 1.2);
  }

  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 4);
    return t;
  };
  return { map: mk(colC, true), roughnessMap: mk(rghC, false), bumpMap: mk(bmpC, false) };
}

// 无缝弧形摄影棚背景幕
function buildCyclorama(material) {
  const shape = new THREE.Shape();
  shape.moveTo(-30, -0.6);
  shape.lineTo(11, -0.6);
  shape.absarc(11, 13.4, 14, -Math.PI / 2, 0, false);
  shape.lineTo(25, 45);
  shape.lineTo(25.4, 45);
  shape.lineTo(25.4, -0.6);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 120, bevelEnabled: false, curveSegments: 40 });
  const m = new THREE.Mesh(geo, material);
  m.rotation.y = -Math.PI / 2; // 局部 x -> 世界 z
  m.position.x = 60; // 世界 X 覆盖 -60..+60
  m.receiveShadow = true;
  return m;
}

function main() {
  const stage = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);

  setMaxAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe7e1d6);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 160);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 2.2;
  controls.maxDistance = 36;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.rotateSpeed = 0.75;

  // ---------- 环境反射（RoomEnvironment） ----------
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  scene.environment = pmrem.fromScene(roomEnv, 0.035).texture;
  scene.environmentIntensity = 0.68;
  roomEnv.dispose?.();
  pmrem.dispose();

  // ---------- 灯光布置（温暖棚拍三点布光） ----------
  const hemi = new THREE.HemisphereLight(0xfff8ee, 0xcabba4, 0.88);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff3e2, 2.85);
  keyLight.position.set(7.5, 14.5, 9.8);
  keyLight.target.position.set(0, 2.0, 0.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1536, 1536);
  keyLight.shadow.camera.left = -13.5;
  keyLight.shadow.camera.right = 13.5;
  keyLight.shadow.camera.top = 14;
  keyLight.shadow.camera.bottom = -11;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 45;
  keyLight.shadow.bias = -0.00035;
  keyLight.shadow.normalBias = 0.028;
  scene.add(keyLight, keyLight.target);

  const rimLight = new THREE.DirectionalLight(0xeef4ff, 1.35);
  rimLight.position.set(-9, 10.5, -9.5);
  scene.add(rimLight);

  // 正面补光由 hemisphere 环境光承担，减少 PBR 每像素平行光循环

  // 冲煮照明小射灯（萃取时点亮，照亮液柱与玻璃杯）
  const brewLight = new THREE.PointLight(0xffdca0, 0, 5.5, 2);
  brewLight.position.set(0, 2.45, 3.35);
  scene.add(brewLight);

  // ---------- 影棚台面与无缝背景 ----------
  const coveTex = createStoneTextures([232, 226, 215]);
  const coveMat = new THREE.MeshLambertMaterial({
    color: 0xffffff, map: coveTex.map, bumpMap: coveTex.bumpMap, bumpScale: 0.004,
  });
  scene.add(buildCyclorama(coveMat));

  const slabTex = createStoneTextures([226, 218, 205]);
  slabTex.map.repeat.set(3, 3);
  slabTex.bumpMap.repeat.set(3, 3);
  const slabMat = new THREE.MeshLambertMaterial({
    color: 0xfdfaf4, map: slabTex.map, bumpMap: slabTex.bumpMap, bumpScale: 0.005,
  });
  const plinthGeo = new THREE.CylinderGeometry(11.5, 11.65, 0.6, 96);
  const plinth = new THREE.Mesh(plinthGeo, slabMat);
  plinth.position.set(0, -0.3, 0.8);
  plinth.receiveShadow = true;
  scene.add(plinth);
  // 圆润台面倒角金属/石材细边环，柔化圆盘剪影
  const plinthRim = new THREE.Mesh(
    new THREE.TorusGeometry(11.49, 0.07, 12, 120),
    new THREE.MeshLambertMaterial({ color: 0xded6c7 }),
  );
  plinthRim.rotation.x = Math.PI / 2;
  plinthRim.position.set(0, -0.02, 0.8);
  plinthRim.receiveShadow = true;
  scene.add(plinthRim);

  // 接触柔影 AO 片（紧贴台面，强化机脚落地感）
  const aoPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 11.4),
    new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.95 }),
  );
  aoPlane.rotation.x = -Math.PI / 2;
  aoPlane.position.set(0, 0.003, 0.65);
  aoPlane.renderOrder = 1;
  scene.add(aoPlane);

  // ---------- 咖啡机与动画 ----------
  const { mats, applySkin } = createMaterialLibrary();
  const pidScreen = createPIDScreen();
  const machine = assembleMachine(mats, pidScreen);
  scene.add(machine.root);
  applySkin('silver', machine.root);

  const cameraRig = new CameraRig(camera, controls);
  cameraRig.goTo('main', true);

  let uiRef = null;
  const animator = new ShowroomAnimator(scene, machine, cameraRig, pidScreen, (type, active) => {
    uiRef?.onStateChange(type, active);
  });

  uiRef = setupUI({
    machine, animator, cameraRig,
    applySkin: (key, root) => applySkin(key, root),
  });

  // ---------- 3D 射线交互：拨杆 / 蒸汽旋钮 / 零件说明 ----------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0, downY = 0;

  function findAncestor(obj, target) {
    let cur = obj;
    while (cur) {
      if (cur === target) return true;
      cur = cur.parent;
    }
    return false;
  }

  function pickAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(machine.root, true);
    for (const h of hits) {
      if (h.object.isMesh) return h;
    }
    return null;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downX = e.clientX; downY = e.clientY;
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
    const hit = pickAt(e.clientX, e.clientY);
    if (!hit) return;
    const obj = hit.object;
    if (findAncestor(obj, machine.refs.leverPivot)) {
      animator.toggleBrew();
      return;
    }
    if (findAncestor(obj, machine.refs.steamKnobSpin) || findAncestor(obj, machine.refs.steamKnobSpin.parent)) {
      animator.toggleSteam();
      return;
    }
    const pid = obj.userData.partId;
    if (pid) uiRef.showPart(pid);
  });

  let lastHoverCheck = 0;
  renderer.domElement.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - lastHoverCheck < 70 || e.buttons !== 0) return;
    lastHoverCheck = now;
    const hit = pickAt(e.clientX, e.clientY);
    renderer.domElement.style.cursor = hit && hit.object.userData.partId ? 'pointer' : 'grab';
  });

  // ---------- 自适应尺寸 ----------
  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  });

  // ---------- 主循环（带 GPU fence 背压，防止软渲染队列无限积压） ----------
  const gl = renderer.getContext();
  let gpuFence = null;
  let lastFrameStart = 0;
  let firstFrameDone = false;

  function gpuFinished() {
    if (!gpuFence) return true;
    const status = gl.clientWaitSync(gpuFence, 0, 0);
    if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || status === gl.WAIT_FAILED) {
      gl.deleteSync(gpuFence);
      gpuFence = null;
      return true;
    }
    return false;
  }

  function frame(nowMs) {
    requestAnimationFrame(frame);
    // 上一帧 GPU 尚未完成则不继续压入新命令，避免合成器与截图请求被堵死
    if (!gpuFinished()) return;
    if (nowMs - lastFrameStart < 22) return; // 上限 ~45FPS
    const dtSinceRender = nowMs - lastFrameStart;
    lastFrameStart = nowMs;

    animator.update(nowMs, renderer.domElement.clientHeight, camera.fov);
    cameraRig.update();
    controls.update();

    // 萃取照明灯亮度随压力平滑点亮
    const targetLight = animator.brewActive ? 2.4 : 0;
    brewLight.intensity += (targetLight - brewLight.intensity) * (1 - Math.exp(-dtSinceRender * 0.004));

    uiRef.update(camera);
    renderer.render(scene, camera);

    gpuFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();

    if (!firstFrameDone) {
      firstFrameDone = true;
      const loader = document.getElementById('loader');
      if (loader) {
        loader.classList.add('done');
        setTimeout(() => loader.remove(), 550);
      }
    }
  }
  requestAnimationFrame(frame);

  // 调试与自动化验证接口
  window.__APP__ = {
    scene, camera, renderer, controls, machine, animator, cameraRig,
    get ui() { return uiRef; },
    setExplode(v) { uiRef.setExplodeUI(v); },
    setSkin(k) { uiRef.setSkin(k); },
    goPreset(k) { uiRef.goPreset(k); },
    toggleBrew(v) { animator.toggleBrew(v); },
    toggleSteam(v) { animator.toggleSteam(v); },
  };
}

try {
  main();
} catch (err) {
  console.error('Espresso Showroom init failed:', err);
  throw err;
}
