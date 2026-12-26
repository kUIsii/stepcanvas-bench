import * as THREE from 'three';
import { mesh, lathe, pipe } from './helpers.js';

/**
 * 双层高硼硅玻璃杯（放在滴水盘上，杯底 y=0 局部）
 * 外半径约 0.52，高约 0.80
 */
export function createGlassCup(mats) {
  const group = new THREE.Group();
  const H = 0.80, R = 0.52, rBot = 0.42, wall = 0.032;

  // 闭合截面：外底 -> 外壁 -> 杯口卷边 -> 内壁 -> 内底（真实玻璃厚度）
  const profile = [
    [0.0, 0.0],
    [rBot - 0.04, 0.0],
    [rBot, 0.03],
    [rBot + 0.02, 0.12],
    [R - 0.012, H - 0.05],
    [R, H - 0.015],
    [R - 0.012, H],
    [R - wall, H],
    [R - wall - 0.006, H - 0.03],
    [rBot - wall + 0.02, 0.12],
    [rBot - wall, 0.085],
    [0.0, 0.085],
  ];
  const cupGlass = lathe(profile, mats.glass, 64);
  cupGlass.renderOrder = 4;
  group.add(cupGlass);

  // 底部玻璃圈足（中空细环，不遮挡杯内液体）
  const baseRing = mesh(new THREE.TorusGeometry(rBot - 0.012, 0.014, 12, 64), mats.glassEdge, 0, 0.014, 0, false, false);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.renderOrder = 5;
  group.add(baseRing);

  // 杯口亮边细环
  const rimRing = mesh(new THREE.TorusGeometry(R - wall * 0.5, 0.007, 10, 64), mats.glassEdge, 0, H - 0.008, 0, false, false);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.renderOrder = 5;
  group.add(rimRing);

  // 玻璃杯手柄（右侧 C 形玻璃环，强化杯具轮廓识别度）
  const glassHandle = pipe([
    [R - 0.03, H * 0.78, 0],
    [R + 0.20, H * 0.80, 0],
    [R + 0.24, H * 0.50, 0],
    [rBot + 0.06, H * 0.24, 0],
  ], 0.03, mats.glassEdge, 24, 10);
  glassHandle.renderOrder = 5;
  glassHandle.castShadow = false;
  group.add(glassHandle);

  // 咖啡液体：侧面深浓咖啡 + 顶面 Crema
  const innerBottom = 0.088;
  const maxFill = 0.56; // 最大液柱净高
  const liquidGroup = new THREE.Group();
  liquidGroup.position.y = innerBottom;
  // CylinderGeometry(rTop, rBottom, h) —— 随高度缩放
  const bodyGeo = new THREE.CylinderGeometry(1, 0.86, 1, 48, 1, true);
  bodyGeo.translate(0, 0.5, 0);
  const body = new THREE.Mesh(bodyGeo, mats.espressoLiquid);
  body.castShadow = false; body.receiveShadow = true;
  body.userData.noMerge = true;

  const capGeo = new THREE.CircleGeometry(1, 48);
  capGeo.rotateX(-Math.PI / 2);
  const topCap = new THREE.Mesh(capGeo, mats.cremaTop);
  topCap.receiveShadow = true;
  topCap.userData.noMerge = true;

  // 杯底半径随高度内插
  const rAt = (h) => (rBot - wall + 0.012) + ((R - wall - (rBot - wall + 0.012)) * (h / (H - innerBottom)));

  const cremaDark = new THREE.Color(0x7c421e);
  const cremaLight = new THREE.Color(0xffe0b5);

  body.scale.set(rAt(0.2), 1, rAt(0.2));
  liquidGroup.add(body, topCap);
  group.add(liquidGroup);

  // 液面滴落涟漪环
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xe9b980, transparent: true, opacity: 0, depthWrite: false });
  const ripple = mesh(new THREE.RingGeometry(0.5, 0.62, 32), rippleMat, 0, innerBottom + 0.003, 0, false, false);
  ripple.userData.noMerge = true;
  ripple.rotation.x = -Math.PI / 2;
  group.add(ripple);

  function updateLevel(fillRatio, time, brewing) {
    const f = THREE.MathUtils.clamp(fillRatio, 0, 1);
    liquidGroup.visible = f > 0.004;
    const h = Math.max(0.002, f * maxFill);
    const r = rAt(h) * 0.985;
    body.scale.set(r, h, r);
    topCap.position.y = h + 0.001;
    topCap.scale.set(r, 1, r);
    mats.cremaTop.color.copy(cremaDark).lerp(cremaLight, Math.min(1, 0.4 + f * 0.75));

    // 涟漪动画
    if (brewing && f > 0.01) {
      const p = (time * 2.6) % 1;
      const s = r * (0.2 + p * 1.35);
      ripple.position.y = innerBottom + h + 0.004;
      ripple.scale.set(s, s, 1);
      rippleMat.opacity = (1 - p) * 0.45;
    } else {
      rippleMat.opacity = 0;
    }
  }

  return {
    group,
    height: H,
    rimRadius: R,
    innerBottom,
    setLevel: updateLevel,
    getSurfaceLocalY(fillRatio) { return innerBottom + fillRatio * maxFill; },
  };
}

// 温杯架白瓷杯（带杯把），杯底 y=0
export function createPorcelainCup(mats, { cream = false, radius = 0.34, height = 0.46 } = {}) {
  const group = new THREE.Group();
  const mat = cream ? mats.porcelainCream : mats.ceramic;
  const r = radius, h = height;

  const body = lathe([
    [0.0, 0.0],
    [r * 0.56, 0.0],
    [r * 0.62, 0.03],
    [r * 0.86, h * 0.32],
    [r * 0.99, h * 0.78],
    [r, h * 0.97],
    [r * 0.97, h],
    [r * 0.92, h * 0.98],
    [r * 0.86, h * 0.72],
    [r * 0.7, h * 0.25],
    [0.0, h * 0.15],
  ], mat, 40);
  group.add(body);

  // 杯把：圆环局部弧
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(r * 0.93, h * 0.8, 0),
    new THREE.Vector3(r * 1.42, h * 0.82, 0),
    new THREE.Vector3(r * 1.5, h * 0.48, 0),
    new THREE.Vector3(r * 0.85, h * 0.28, 0),
  ]);
  const handle = mesh(new THREE.TubeGeometry(handleCurve, 20, r * 0.11, 10, false), mat);
  group.add(handle);

  return group;
}

export function createSaucer(mats, radius = 0.52) {
  const r = radius;
  return lathe([
    [0.0, 0.02],
    [r * 0.42, 0.02],
    [r * 0.46, 0.0],
    [r * 0.56, 0.0],
    [r * 0.95, 0.06],
    [r, 0.085],
    [r * 0.97, 0.095],
    [r * 0.5, 0.05],
    [0.0, 0.05],
  ], mats.ceramic, 48);
}
