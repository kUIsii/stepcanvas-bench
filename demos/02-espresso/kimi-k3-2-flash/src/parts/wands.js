import * as THREE from 'three';
import { mesh, lathe, pipe, hexNut, rboxMesh } from './helpers.js';

export function buildWands(mats) {
  // ---------- 1. 蒸汽棒（世界坐标建模，便于与喷嘴定位） ----------
  const steamWand = new THREE.Group();
  steamWand.name = 'steamWand';

  const mountX = 1.18, mountY = 3.50;
  const boss = mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.12, 36), mats.chrome, mountX, mountY, 2.10);
  boss.rotation.x = Math.PI / 2;
  steamWand.add(boss);
  const bossNut = hexNut(0.13, 0.06, mats.chromeSoft);
  bossNut.rotation.x = Math.PI / 2;
  bossNut.position.set(mountX, mountY, 2.18);
  steamWand.add(bossNut);

  // 万向球头
  const ball = mesh(new THREE.SphereGeometry(0.112, 32, 24), mats.chrome, mountX, mountY, 2.25);
  steamWand.add(ball);
  const ballRing = mesh(new THREE.TorusGeometry(0.104, 0.014, 10, 32), mats.rubber, mountX, mountY, 2.25);
  ballRing.rotation.y = 0.5;
  steamWand.add(ballRing);

  // 弯折金属管
  steamWand.add(pipe([
    [mountX, mountY, 2.25],
    [1.24, 3.42, 2.52],
    [1.28, 3.08, 2.74],
    [1.28, 2.62, 2.80],
    [1.28, 2.18, 2.80],
  ], 0.041, mats.chrome, 56, 16));

  // 防烫橡胶套（中段，带防滑环纹）
  steamWand.add(mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.34, 28), mats.rubber, 1.28, 2.72, 2.80));
  for (let i = 0; i < 4; i++) {
    const r = mesh(new THREE.TorusGeometry(0.066, 0.006, 8, 28), mats.bakelite, 1.28, 2.61 + i * 0.075, 2.80);
    r.rotation.x = Math.PI / 2;
    steamWand.add(r);
  }

  // 四孔黄铜镀铬蒸汽喷嘴
  const nozzle = lathe([
    [0.0, 0.0], [0.048, 0.0], [0.072, 0.05], [0.072, 0.13], [0.046, 0.16], [0.0, 0.16],
  ], mats.brassPolished, 32);
  nozzle.position.set(1.28, 1.98, 2.80);
  steamWand.add(nozzle);
  const nozzleTipDark = mesh(new THREE.CircleGeometry(0.034, 20), mats.bakelite, 1.28, 1.979, 2.80, false, false);
  nozzleTipDark.rotation.x = Math.PI / 2;
  steamWand.add(nozzleTipDark);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const hole = mesh(new THREE.SphereGeometry(0.011, 8, 8), mats.bakelite, 1.28 + Math.cos(a) * 0.07, 2.06, 2.80 + Math.sin(a) * 0.07, false, false);
    steamWand.add(hole);
  }

  const steamTipAnchor = new THREE.Object3D();
  steamTipAnchor.position.set(1.28, 1.96, 2.80);
  steamWand.add(steamTipAnchor);

  // ---------- 2. 热水嘴（外移至 x=-1.32，避免被冲煮头法兰遮挡） ----------
  const waterSpout = new THREE.Group();
  waterSpout.name = 'waterSpout';
  const hBoss = mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.12, 32), mats.chrome, -1.32, 3.50, 2.10);
  hBoss.rotation.x = Math.PI / 2;
  waterSpout.add(hBoss);
  waterSpout.add(pipe([
    [-1.32, 3.50, 2.14],
    [-1.34, 3.36, 2.46],
    [-1.36, 2.92, 2.64],
    [-1.36, 2.46, 2.68],
  ], 0.038, mats.chrome, 44, 14));
  // 防烫小胶圈与起泡嘴
  waterSpout.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.17, 20), mats.rubber, -1.355, 2.74, 2.635));
  const hTip = mesh(new THREE.CylinderGeometry(0.045, 0.054, 0.1, 24), mats.chrome, -1.36, 2.43, 2.68);
  waterSpout.add(hTip);

  // ---------- 2b. 右侧水位观测玻璃管（外接式 sight glass，直观显示蓝水位） ----------
  const sightGlass = new THREE.Group();
  sightGlass.name = 'sightGlass';
  const sgX = 1.90, sgZ = -0.08, sgY0 = 1.78, sgY1 = 3.12;
  // 两端黄铜阀座与六角接头
  for (const yy of [sgY0 - 0.08, sgY1 + 0.08]) {
    sightGlass.add(rboxMesh(0.16, 0.14, 0.18, 0.025, mats.brass, sgX - 0.02, yy, sgZ));
    const collar = mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.08, 6), mats.brassPolished, sgX, yy + (yy > 2 ? -0.08 : 0.08), sgZ);
    sightGlass.add(collar);
    const stand = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 12), mats.brass, sgX - 0.09, yy, sgZ);
    stand.rotation.z = Math.PI / 2;
    sightGlass.add(stand);
  }
  // 玻璃外管
  const sgGlass = mesh(new THREE.CylinderGeometry(0.062, 0.062, sgY1 - sgY0, 32, 1, true), mats.glass, sgX, (sgY0 + sgY1) / 2, sgZ, false, false);
  sgGlass.renderOrder = 4;
  sightGlass.add(sgGlass);
  // 内部蓝色水柱（水位约 70%）
  const sgWaterMat = new THREE.MeshStandardMaterial({
    color: 0x1585d4, transparent: true, opacity: 0.92, roughness: 0.15, metalness: 0.0, depthWrite: false, envMapIntensity: 0.6,
  });
  const sgWater = mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.96, 24), sgWaterMat, sgX, sgY0 + 0.48, sgZ, false, false);
  sgWater.renderOrder = 2;
  sightGlass.add(sgWater);
  // 水位红刻线
  const marker = mesh(new THREE.TorusGeometry(0.063, 0.005, 8, 32), new THREE.MeshBasicMaterial({ color: 0xd9432e }), sgX, sgY0 + 0.96, sgZ, false, false);
  marker.rotation.x = Math.PI / 2;
  sightGlass.add(marker);

  // ---------- 3. 左右胡桃木旋钮（分别挂到左右侧板，局部坐标） ----------
  function makeWoodKnob(isRight) {
    const holder = new THREE.Group();
    // 阀杆铜座
    const stem = mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 32), mats.chrome, isRight ? 0.05 : -0.05, 0, 0);
    stem.rotation.z = Math.PI / 2;
    holder.add(stem);

    const spin = new THREE.Group();
    spin.position.x = isRight ? 0.10 : -0.10;
    holder.add(spin);

    const rScale = isRight ? 1 : 0.88;
    const knob = lathe([
      [0.0, 0.0], [0.25, 0.0], [0.305, 0.045], [0.325, 0.15], [0.305, 0.26], [0.22, 0.32], [0.0, 0.335],
    ].map(([r, y]) => [r * rScale, y * rScale]), mats.walnut, 48);
    // 让 +Y 指向外侧 ±X
    knob.rotation.z = isRight ? -Math.PI / 2 : Math.PI / 2;
    knob.userData.role = 'wood';
    spin.add(knob);

    // 金属端盖与刻度指示点
    const cap = mesh(new THREE.CylinderGeometry(0.12 * rScale, 0.14 * rScale, 0.018, 32), mats.chrome, isRight ? 0.335 * rScale : -0.335 * rScale, 0, 0);
    cap.rotation.z = Math.PI / 2;
    spin.add(cap);

    const dot = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12), mats.brass, isRight ? 0.346 * rScale : -0.346 * rScale, 0.075 * rScale, 0);
    dot.rotation.z = Math.PI / 2;
    spin.add(dot);

    return { holder, spin };
  }

  const rightKnob = makeWoodKnob(true);
  rightKnob.holder.position.set(1.80, 3.50, 1.12);
  const leftKnob = makeWoodKnob(false);
  leftKnob.holder.position.set(-1.80, 3.46, 1.12);

  // ---------- 4. 不锈钢拉花缸（放滴水盘格栅上，杯口带鹰嘴） ----------
  const pitcher = new THREE.Group();
  pitcher.name = 'milkPitcher';
  const pGeoProfile = [
    [0.0, 0.0], [0.28, 0.0], [0.30, 0.025], [0.32, 0.18], [0.345, 0.56], [0.365, 0.80], [0.362, 0.82],
    [0.35, 0.82], [0.332, 0.58], [0.308, 0.18], [0.0, 0.05],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const pGeo = new THREE.LatheGeometry(pGeoProfile, 64);
  // 捏出鹰嘴（局部 +Z 方向且靠近杯口处外拉）
  const pos = pGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (z > 0 && y > 0.5) {
      const angleFactor = Math.pow(Math.max(0, z / Math.max(0.001, Math.hypot(x, z))), 14);
      const heightFactor = THREE.MathUtils.smoothstep(y, 0.5, 0.82);
      const pull = angleFactor * heightFactor * 0.15;
      pos.setX(i, x * (1 + pull * 1.2));
      pos.setZ(i, z + pull);
      pos.setY(i, y + pull * 0.22);
    }
  }
  pGeo.computeVertexNormals();
  const pBody = new THREE.Mesh(pGeo, mats.steelFine);
  pBody.castShadow = true; pBody.receiveShadow = true;
  pitcher.add(pBody);

  // 拉花缸手柄
  pitcher.add(pipe([
    [0.33, 0.70, 0], [0.52, 0.68, 0], [0.56, 0.42, 0], [0.31, 0.20, 0],
  ], 0.024, mats.chrome, 24, 10));

  return {
    steamWand, waterSpout, sightGlass,
    steamKnobHolder: rightKnob.holder, steamKnobSpin: rightKnob.spin,
    waterKnobHolder: leftKnob.holder, waterKnobSpin: leftKnob.spin,
    pitcher, steamTipAnchor,
  };
}
