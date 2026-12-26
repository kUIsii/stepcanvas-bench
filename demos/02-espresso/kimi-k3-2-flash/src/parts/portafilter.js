import * as THREE from 'three';
import { mesh, rboxMesh, lathe, pipe, hexNut } from './helpers.js';

export function buildPortafilter(mats) {
  // 局部原点设在手柄粉碗中心：世界 (0, 2.62, 2.88)
  const group = new THREE.Group();
  group.name = 'portafilter';
  group.position.set(0, 2.62, 2.88);

  // 1. 精铸黄铜镀铬本体（车削杯体）
  const body = lathe([
    [0.0, -0.23],
    [0.42, -0.23],
    [0.55, -0.20],
    [0.64, -0.10],
    [0.665, 0.08],
    [0.665, 0.19],
    [0.635, 0.21],
    [0.59, 0.21],
    [0.575, 0.12],
    [0.0, -0.15],
  ], mats.chrome, 64);
  group.add(body);

  // 上下装饰环（accent 角色，哑光黑皮肤时变黄铜环）
  const band = mesh(new THREE.TorusGeometry(0.662, 0.012, 10, 64), mats.chrome, 0, 0.13, 0);
  band.rotation.x = Math.PI / 2;
  band.userData.role = 'accent';
  group.add(band);

  // 双耳金属卡扣
  for (const sx of [-1, 1]) {
    const lug = rboxMesh(0.27, 0.08, 0.30, 0.018, mats.chrome, sx * 0.72, 0.14, 0);
    group.add(lug);
    // 卡扣下方加强筋
    group.add(rboxMesh(0.12, 0.11, 0.18, 0.02, mats.chromeSoft, sx * 0.63, 0.07, 0));
  }

  // 2. 不锈钢粉碗（内胆可见）
  const basket = lathe([
    [0.0, -0.14],
    [0.48, -0.14],
    [0.555, 0.02],
    [0.57, 0.205],
    [0.555, 0.205],
    [0.538, 0.03],
    [0.0, -0.12],
  ], mats.steelFine, 56);
  group.add(basket);

  // 咖啡粉饼（带细腻颗粒凹凸）
  const puck = mesh(new THREE.CylinderGeometry(0.535, 0.525, 0.075, 48), mats.grounds, 0, 0.145, 0);
  puck.receiveShadow = true;
  group.add(puck);

  // 3. 手柄颈部 + 胡桃木握柄（朝向 3/4 视角右前方）
  const handleDir = new THREE.Group();
  handleDir.rotation.y = 0.62; // 向 +X 偏转约 35°，让双嘴与萃取杯正面无遮挡
  group.add(handleDir);

  // 下垂角子组（仅手柄有自然微倾，双嘴保持垂直）
  const handleTilt = new THREE.Group();
  handleTilt.position.set(0, -0.06, 0);
  handleTilt.rotation.x = 0.075;
  handleDir.add(handleTilt);

  // 铸铬颈
  handleTilt.add(rboxMesh(0.28, 0.18, 0.56, 0.055, mats.chrome, 0, 0, 0.80));
  // 卡环（accent）
  const ferrule = mesh(new THREE.CylinderGeometry(0.15, 0.125, 0.36, 40), mats.chrome, 0, 0, 1.24);
  ferrule.rotation.x = Math.PI / 2;
  ferrule.userData.role = 'accent';
  handleTilt.add(ferrule);
  const ferruleRing = mesh(new THREE.TorusGeometry(0.152, 0.012, 10, 40), mats.brassPolished, 0, 0, 1.08);
  handleTilt.add(ferruleRing);

  // 胡桃木车削握柄（沿局部 +Z）
  const grip = lathe([
    [0.0, 0.0],
    [0.122, 0.0],
    [0.135, 0.07],
    [0.155, 0.28],
    [0.192, 0.64],
    [0.202, 0.88],
    [0.184, 1.15],
    [0.142, 1.38],
    [0.09, 1.48],
    [0.0, 1.50],
  ], mats.walnut, 56);
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0, 0, 1.36);
  grip.userData.role = 'wood';
  handleTilt.add(grip);

  // 尾端金属圆帽
  const endCap = mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.045, 28), mats.chrome, 0, 0, 2.87);
  endCap.rotation.x = Math.PI / 2;
  handleTilt.add(endCap);

  // 4. 双嘴导流器（独立保持竖直向下，加长弯管使液柱段清晰可见）
  group.add(mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.16, 32), mats.chrome, 0, -0.30, 0));
  const nut = hexNut(0.145, 0.065, mats.chromeSoft);
  nut.position.set(0, -0.39, 0);
  group.add(nut);

  const spoutTips = [];
  for (const sx of [-1, 1]) {
    const spout = pipe([
      [sx * 0.04, -0.37, 0],
      [sx * 0.16, -0.40, 0],
      [sx * 0.245, -0.44, 0],
      [sx * 0.245, -0.50, 0],
    ], 0.044, mats.chrome, 28, 16);
    group.add(spout);
    const tipBell = lathe([
      [0.044, 0.0], [0.058, -0.024], [0.054, -0.04], [0.03, -0.04], [0.028, 0.0],
    ], mats.chrome, 28);
    tipBell.position.set(sx * 0.245, -0.49, 0);
    group.add(tipBell);

    const anchor = new THREE.Object3D();
    anchor.position.set(sx * 0.245, -0.53, 0);
    group.add(anchor);
    spoutTips.push(anchor);
  }

  return { group, spoutTips, handleDir, woodMesh: grip };
}
