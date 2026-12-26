import * as THREE from 'three';
import { mesh, lathe, hexNut, setRole } from './helpers.js';

// 分水网专用细密圆孔贴图
function createShowerScreenMaterial() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cfd3d7'; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#9ea3a8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.46, 0, Math.PI * 2); ctx.stroke();
  for (const rr of [0.14, 0.22, 0.30, 0.38]) {
    const count = Math.round(rr * 90);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const x = S / 2 + Math.cos(a) * S * rr, y = S / 2 + Math.sin(a) * S * rr;
      ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = '#2b2e31'; ctx.fill();
    }
  }
  ctx.beginPath(); ctx.arc(S / 2, S / 2, 18, 0, Math.PI * 2);
  ctx.fillStyle = '#9a9ea3'; ctx.fill();
  ctx.strokeStyle = '#55585c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(S / 2 - 10, S / 2); ctx.lineTo(S / 2 + 10, S / 2); ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, metalness: 0.88, roughness: 0.34, side: THREE.DoubleSide });
}

export function buildGroupHead(mats) {
  const group = new THREE.Group();
  group.name = 'grouphead';

  // 1. 墙面安装法兰盘（紧贴前面板 z=2.04）
  const flange = mesh(new THREE.CylinderGeometry(0.61, 0.61, 0.08, 64), mats.chrome, 0, 3.62, 2.08);
  flange.rotation.x = Math.PI / 2;
  group.add(flange);
  const flangeRing = mesh(new THREE.TorusGeometry(0.585, 0.016, 12, 64), mats.chromeSoft, 0, 3.62, 2.12);
  group.add(flangeRing);

  // 2. 水平主筒体（车削轮廓，沿 Z 轴）
  const barrel = lathe([
    [0.0, 2.11],
    [0.49, 2.11],
    [0.515, 2.15],
    [0.515, 2.34],
    [0.482, 2.39],
    [0.482, 2.50],
    [0.522, 2.54],
    [0.522, 2.96],
    [0.552, 3.00],
    [0.552, 3.15],
    [0.53, 3.20],
    [0.49, 3.23],
    [0.0, 3.23],
  ], mats.chrome, 72);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.y = 3.62;
  group.add(barrel);

  // 3. E61 经典正面圆盖 + 同心环 + 中心六角螺母
  const noseCap = mesh(new THREE.CylinderGeometry(0.495, 0.495, 0.06, 64), mats.chromeSoft, 0, 3.62, 3.245);
  noseCap.rotation.x = Math.PI / 2;
  group.add(noseCap);
  for (const rr of [0.39, 0.26]) {
    group.add(mesh(new THREE.TorusGeometry(rr, 0.007, 8, 64), mats.brassPolished, 0, 3.62, 3.278));
  }
  const centerHex = hexNut(0.15, 0.12, mats.chrome);
  centerHex.rotation.x = Math.PI / 2;
  centerHex.position.set(0, 3.62, 3.32);
  group.add(centerHex);
  const centerDome = mesh(new THREE.SphereGeometry(0.075, 24, 16), mats.chrome, 0, 3.62, 3.38);
  centerDome.scale.z = 0.6;
  group.add(centerDome);

  // 两侧热虹吸检修六角堵头
  for (const sx of [-1, 1]) {
    const plug = hexNut(0.09, 0.09, mats.brassPolished);
    plug.rotation.z = Math.PI / 2;
    plug.position.set(sx * 0.53, 3.74, 2.74);
    group.add(plug);
  }

  // 4. 垂直冲煮腔与卡扣钟形座（轴线 z=2.88）
  const bell = lathe([
    [0.535, 2.86],
    [0.625, 2.86],
    [0.65, 2.89],
    [0.65, 3.06],
    [0.60, 3.11],
    [0.55, 3.15],
    [0.51, 3.24],
    [0.47, 3.36],
    [0.0, 3.38],
  ], mats.chrome, 64);
  bell.position.set(0, 0, 2.88);
  group.add(bell);

  // 密封圈（黑色硅胶圈，拆解或卸手柄后清晰可见）
  const gasket = mesh(new THREE.TorusGeometry(0.506, 0.029, 16, 64), mats.rubber, 0, 2.875, 2.88);
  gasket.rotation.x = Math.PI / 2;
  group.add(gasket);
  const gasketSeat = mesh(new THREE.RingGeometry(0.48, 0.535, 48), mats.rubber, 0, 2.905, 2.88);
  gasketSeat.rotation.x = Math.PI / 2;
  group.add(gasketSeat);

  // 分水网（朝下）
  const screen = mesh(new THREE.CircleGeometry(0.49, 56), createShowerScreenMaterial(), 0, 2.95, 2.88, false, true);
  screen.rotation.x = Math.PI / 2; // 法线朝下 -Y
  group.add(screen);

  // 5. 顶部拨杆阀座与机械拨杆
  const valveNeck = mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.14, 32), mats.chrome, 0, 4.09, 3.02);
  group.add(valveNeck);
  const glandHex = hexNut(0.135, 0.09, mats.chrome);
  glandHex.position.set(0, 4.18, 3.02);
  group.add(glandHex);

  // 拨杆枢轴：局部 +Y 为杆身方向，绕 X 旋转控制抬起/放下
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0, 4.20, 3.02);
  // 连接叉头
  leverPivot.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 24), mats.chrome, 0, 0.03, 0));
  const leverStem = lathe([
    [0.0, 0.04], [0.048, 0.04], [0.042, 0.22], [0.034, 0.58], [0.052, 0.62], [0.0, 0.62],
  ], mats.chrome, 28);
  leverPivot.add(leverStem);

  // 胡桃木握柄球（车削曲线）
  const woodGrip = lathe([
    [0.0, 0.58], [0.065, 0.58], [0.098, 0.68], [0.102, 0.84], [0.088, 1.02], [0.055, 1.11], [0.0, 1.12],
  ], mats.walnut, 40);
  woodGrip.userData.role = 'wood';
  leverPivot.add(woodGrip);
  const leverCap = mesh(new THREE.SphereGeometry(0.036, 20, 12), mats.chrome, 0, 1.115, 0);
  leverCap.scale.y = 0.5;
  leverPivot.add(leverCap);

  group.add(leverPivot);
  // 放下（关闭）：前倾略向下（绕 X 转 102°）；抬起（开启）：立起（绕 X 转 20°）
  leverPivot.rotation.x = THREE.MathUtils.degToRad(102);

  // 顶部排气管小铜帽（热虹吸排气管接口）
  const topFitting = hexNut(0.07, 0.08, mats.brass);
  topFitting.position.set(0, 4.13, 2.38);
  group.add(topFitting);

  function setLever(t) {
    // t: 0 = 放下关闭, 1 = 抬起开启
    leverPivot.rotation.x = THREE.MathUtils.degToRad(102 - 82 * t);
  }

  return { group, leverPivot, setLever };
}
