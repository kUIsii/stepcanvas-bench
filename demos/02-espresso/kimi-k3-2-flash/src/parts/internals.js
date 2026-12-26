import * as THREE from 'three';
import { mesh, rboxMesh, lathe, pipe, hexNut, addBoltCircle, coil } from './helpers.js';

// 铜管段并在两端加黄铜卡套六角螺母
function pipeWithNuts(parent, pts, radius, mats) {
  parent.add(pipe(pts, radius, mats.copper, 52, 12));
  for (const idx of [0, pts.length - 1]) {
    const p = new THREE.Vector3(...pts[idx]);
    const other = new THREE.Vector3(...pts[idx === 0 ? 1 : pts.length - 2]);
    const dir = p.clone().sub(other).normalize();
    const nut = hexNut(radius * 1.75, radius * 1.6, mats.brassPolished);
    nut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    nut.position.copy(p);
    parent.add(nut);
    // 铜套环
    const sleeve = mesh(new THREE.CylinderGeometry(radius * 1.35, radius * 1.35, radius * 1.8, 16), mats.brass);
    sleeve.quaternion.copy(nut.quaternion);
    sleeve.position.copy(p).addScaledVector(dir, -radius * 1.4);
    parent.add(sleeve);
  }
}

function createBoiler(mats, { radius, length, isSteam }) {
  const g = new THREE.Group();
  // 黄铜主筒体（沿 Z 轴）
  const shell = mesh(new THREE.CylinderGeometry(radius, radius, length, 56), mats.brass, 0, 0, 0);
  shell.rotation.x = Math.PI / 2;
  g.add(shell);

  // 两端碟形封头与法兰盘
  for (const s of [-1, 1]) {
    const fz = s * (length / 2);
    const flange = mesh(new THREE.CylinderGeometry(radius * 1.13, radius * 1.13, 0.065, 56), mats.brassPolished, 0, 0, fz + s * 0.03);
    flange.rotation.x = Math.PI / 2;
    g.add(flange);

    // 封头鼓包
    const cap = mesh(new THREE.SphereGeometry(radius, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), mats.brass, 0, 0, fz + s * 0.06);
    cap.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    cap.scale.set(1, 0.22, 1); // 压扁成浅碟形（旋转后沿 Z）
    g.add(cap);

    addBoltCircle(g, isSteam ? 10 : 8, radius * 1.04, radius * 0.042, 0.06, fz + s * 0.08, mats.steelFine, 'z');
  }

  // 不锈钢抱箍带 + 鞍座
  for (const bz of [-length * 0.28, length * 0.28]) {
    const band = mesh(new THREE.TorusGeometry(radius + 0.008, 0.018, 12, 56), mats.chromeSoft, 0, 0, bz);
    g.add(band);
    g.add(rboxMesh(radius * 0.95, 0.10, 0.12, 0.015, mats.steelFine, 0, -radius - 0.035, bz));
  }

  // 顶部铜接头与陶瓷探针
  const outlet = hexNut(radius * 0.13, radius * 0.18, mats.brassPolished);
  outlet.position.set(radius * 0.35, radius + 0.07, length * 0.22);
  g.add(outlet);
  const nipple = mesh(new THREE.CylinderGeometry(radius * 0.07, radius * 0.07, 0.12, 16), mats.brass, radius * 0.35, radius + 0.18, length * 0.22);
  g.add(nipple);

  const probe = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 20), mats.ceramic, -radius * 0.38, radius + 0.06, length * 0.15);
  g.add(probe);
  const probeNut = hexNut(0.055, 0.045, mats.brassPolished);
  probeNut.position.set(-radius * 0.38, radius + 0.12, length * 0.15);
  g.add(probeNut);

  if (isSteam) {
    // 蒸汽锅炉安全阀（弹簧铜帽）
    const sv = mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.2, 24), mats.brassPolished, 0.05, radius + 0.1, -length * 0.28);
    g.add(sv);
    const svCap = lathe([[0, 0], [0.07, 0], [0.075, 0.04], [0.03, 0.07], [0, 0.07]], mats.chrome, 24);
    svCap.position.set(0.05, radius + 0.2, -length * 0.28);
    g.add(svCap);

    // 后部加热管法兰端子（陶瓷绝缘子 + 铜螺杆 + 红/黑线）
    for (const sx of [-0.16, 0.16]) {
      const ins = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 16), mats.ceramic, sx, -radius * 0.42, -length / 2 - 0.11);
      ins.rotation.x = Math.PI / 2;
      g.add(ins);
      const stud = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 12), mats.brass, sx, -radius * 0.42, -length / 2 - 0.18);
      stud.rotation.x = Math.PI / 2;
      g.add(stud);
      const wire = pipe([
        [sx, -radius * 0.42, -length / 2 - 0.24],
        [sx * 1.6, -radius * 0.85, -length / 2 - 0.3],
        [sx * 2.0, -radius * 1.4, -length / 2 + 0.1],
      ], 0.018, sx < 0 ? mats.rubber : new THREE.MeshStandardMaterial({ color: 0xb83026, roughness: 0.5 }), 16, 8);
      g.add(wire);
    }
  }

  return g;
}

export function buildInternals(mats) {
  // ---------- 固定内机架（与底盘相连，不参与侧板位移） ----------
  const frame = new THREE.Group();
  frame.name = 'internalFrame';
  for (const sx of [-1.52, 1.52]) {
    for (const sz of [-1.95, 1.70]) {
      frame.add(mesh(new THREE.CylinderGeometry(0.042, 0.042, 4.72, 16), mats.steelFine, sx, 2.70, sz));
    }
    // 底部纵梁与顶部纵梁
    frame.add(rboxMesh(0.07, 0.07, 3.72, 0.01, mats.steelFine, sx, 0.38, -0.12));
    frame.add(rboxMesh(0.07, 0.07, 3.72, 0.01, mats.steelFine, sx, 5.06, -0.12));
  }
  // 顶部与中部横梁、锅炉鞍座托梁、水泵托梁、主板托架
  for (const bz of [-1.95, 1.70]) {
    frame.add(rboxMesh(3.06, 0.07, 0.07, 0.01, mats.steelFine, 0, 5.06, bz));
  }
  frame.add(rboxMesh(3.06, 0.07, 0.07, 0.01, mats.steelFine, 0, 0.94, -0.35)); // 水泵横梁
  frame.add(rboxMesh(3.06, 0.07, 0.07, 0.01, mats.steelFine, 0, 1.68, -1.42)); // 主板横梁

  // ---------- 双黄铜锅炉 ----------
  const boilers = new THREE.Group();
  boilers.name = 'boilersGroup';

  const steamBoiler = createBoiler(mats, { radius: 0.52, length: 2.45, isSteam: true });
  steamBoiler.position.set(-0.68, 3.82, -0.35);
  boilers.add(steamBoiler);

  const brewBoiler = createBoiler(mats, { radius: 0.39, length: 1.95, isSteam: false });
  brewBoiler.position.set(0.76, 3.28, -0.30);
  boilers.add(brewBoiler);

  // 冲煮锅炉外螺旋紫铜换热盘管（与锅炉刚性钎焊一体，随锅炉一起拆解）
  const heatCoil = new THREE.Group();
  heatCoil.position.set(0, 0, 0);
  heatCoil.add(coil(0.435, 1.36, 12, 0.027, mats.copper, 'z'));
  heatCoil.add(pipe([
    [0.0, 0.435, -0.68], [-0.2, 0.50, -0.82], [-0.35, 0.38, -0.90],
  ], 0.027, mats.copper, 20, 10));
  heatCoil.add(pipe([
    [0.0, -0.435, 0.68], [0.2, -0.50, 0.82], [0.35, -0.38, 0.90],
  ], 0.027, mats.copper, 20, 10));
  brewBoiler.add(heatCoil);

  // 蒸汽锅炉顶部螺旋加热盘管组件（固定在锅炉上随其整体拆解）
  const heaterSpiral = new THREE.Group();
  heaterSpiral.position.set(0, 0.50, -0.32);
  heaterSpiral.add(coil(0.185, 0.92, 12, 0.021, mats.copper, 'z'));
  heaterSpiral.add(rboxMesh(0.10, 0.06, 0.96, 0.01, mats.brass, 0, -0.17, 0));
  steamBoiler.add(heaterSpiral);

  // ---------- 铜管路与电磁阀 ----------
  const pipesBrew = new THREE.Group();
  pipesBrew.name = 'pipesBrew';
  pipeWithNuts(pipesBrew, [
    [0.76, 3.60, 0.55], [0.62, 3.85, 1.08], [0.22, 3.80, 1.58], [0.06, 3.66, 2.02],
  ], 0.036, mats);
  pipeWithNuts(pipesBrew, [
    [-0.16, 3.46, 2.02], [-0.24, 3.22, 1.52], [0.28, 2.95, 0.88], [0.62, 2.98, 0.48],
  ], 0.032, mats);

  // 三通电磁阀（黄铜阀体 + 黑线圈）
  const solenoid = new THREE.Group();
  solenoid.position.set(0.05, 2.42, 1.38);
  solenoid.add(rboxMesh(0.34, 0.22, 0.26, 0.025, mats.brass, 0, 0, 0));
  const sNut1 = hexNut(0.075, 0.1, mats.brassPolished);
  sNut1.rotation.z = Math.PI / 2;
  sNut1.position.set(0.21, 0, 0);
  solenoid.add(sNut1);
  const sNut2 = hexNut(0.075, 0.1, mats.brassPolished); sNut2.position.set(0, -0.14, 0); solenoid.add(sNut2);
  solenoid.add(mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.28, 24), mats.bakelite, 0, 0.25, 0));
  solenoid.add(hexNut(0.055, 0.06, mats.steelFine).translateY(0.42));
  pipesBrew.add(solenoid);

  const pipesSteam = new THREE.Group();
  pipesSteam.name = 'pipesSteam';
  // 蒸汽管：蒸汽锅炉 -> 右侧蒸汽阀接口
  pipeWithNuts(pipesSteam, [
    [-0.50, 4.36, -0.35], [-0.10, 4.66, 0.22], [0.78, 4.46, 1.12], [1.16, 3.92, 1.62], [1.18, 3.56, 1.96],
  ], 0.038, mats);
  // 热水管：蒸汽锅炉 -> 左侧热水嘴接口（与 x=-1.32 热水阀座对接）
  pipeWithNuts(pipesSteam, [
    [-0.98, 4.22, 0.15], [-1.26, 4.05, 0.95], [-1.32, 3.50, 1.96],
  ], 0.03, mats);
  // 锅炉压力表细紫铜毛细管（连接蒸汽锅炉与右侧锅炉压力表背面）
  pipesSteam.add(pipe([
    [-0.45, 4.34, 0.05], [0.35, 4.72, 0.75], [1.05, 4.70, 1.45], [1.12, 4.68, 1.94],
  ], 0.014, mats.copper, 40, 8));

  const pipesWater = new THREE.Group();
  pipesWater.name = 'pipesWater';
  // 水泵出水 -> 冲煮锅炉底部
  pipeWithNuts(pipesWater, [
    [0.78, 1.80, 0.18], [0.96, 2.12, 0.24], [0.86, 2.62, 0.06], [0.76, 2.86, -0.06],
  ], 0.034, mats);
  // 水箱进水软管（不锈钢编织波纹管）
  const hoseMat = new THREE.MeshStandardMaterial({
    color: 0x9ea4aa, metalness: 0.85, roughness: 0.38, bumpScale: 0.01,
    bumpMap: mats.steelFine.bumpMap, roughnessMap: mats.steelFine.roughnessMap,
  });
  pipesWater.add(pipe([
    [0.40, 1.00, -2.06], [0.42, 0.78, -1.80], [0.58, 0.82, -1.22], [0.78, 1.20, -0.72],
  ], 0.048, hoseMat, 36, 12));
  // 泄压回水管
  pipeWithNuts(pipesWater, [
    [0.92, 1.72, 0.10], [1.24, 1.48, 0.45], [1.25, 1.18, 0.95],
  ], 0.022, mats);

  // ---------- 旋转水泵与电机 ----------
  const pump = new THREE.Group();
  pump.name = 'pump';
  pump.position.set(0.78, 1.32, -0.10);

  // 铸铝电机壳（沿 Z 轴，后部电机）
  const motor = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.92, 36), mats.castAluminum, 0, 0, -0.48);
  motor.rotation.x = Math.PI / 2;
  pump.add(motor);
  // 散热筋片
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const fin = rboxMesh(0.018, 0.055, 0.80, 0.004, mats.castAluminum, Math.cos(a) * 0.35, Math.sin(a) * 0.35, -0.48);
    fin.rotation.z = a - Math.PI / 2;
    pump.add(fin);
  }
  // 后风扇罩
  const fanCover = mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.16, 32), mats.bakelite, 0, 0, -0.98);
  fanCover.rotation.x = Math.PI / 2;
  pump.add(fanCover);

  // 不锈钢泵头与黄铜 manifold
  const pumpHead = mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.52, 36), mats.chromeSoft, 0, 0, 0.24);
  pumpHead.rotation.x = Math.PI / 2;
  pump.add(pumpHead);
  const pumpFlange = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 36), mats.brass, 0, 0, -0.03);
  pumpFlange.rotation.x = Math.PI / 2;
  pump.add(pumpFlange);
  pump.add(rboxMesh(0.32, 0.26, 0.34, 0.03, mats.brass, 0, 0.34, 0.24));
  // OPV 调压阀（黄铜圆柱 + 调节螺钉）
  const opv = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.32, 20), mats.brassPolished, 0.22, 0.34, 0.24);
  opv.rotation.z = Math.PI / 2;
  pump.add(opv);
  pump.add(hexNut(0.05, 0.06, mats.steelFine).translateX(0.40).translateY(0.34).translateZ(0.24).rotateZ(Math.PI / 2));

  // 减震底脚
  for (const sx of [-0.24, 0.24]) {
    for (const sz of [-0.72, 0.12]) {
      pump.add(rboxMesh(0.10, 0.06, 0.12, 0.015, mats.rubber, sx, -0.38, sz));
    }
  }

  // ---------- 主板盒与 PCB ----------
  const electronics = new THREE.Group();
  electronics.name = 'electronics';
  electronics.position.set(0.0, 1.78, -1.42);

  // 敞口金属/ABS 屏蔽底盒（不加盖，清楚看到 PCB）
  electronics.add(rboxMesh(1.46, 0.05, 0.92, 0.012, mats.absBox, 0, -0.09, 0));
  electronics.add(rboxMesh(1.46, 0.20, 0.04, 0.01, mats.absBox, 0, 0.0, -0.44));
  electronics.add(rboxMesh(1.46, 0.20, 0.04, 0.01, mats.absBox, 0, 0.0, 0.44));
  electronics.add(rboxMesh(0.04, 0.20, 0.88, 0.01, mats.absBox, -0.71, 0.0, 0));
  electronics.add(rboxMesh(0.04, 0.20, 0.88, 0.01, mats.absBox, 0.71, 0.0, 0));

  // 绿色 PCB 板
  electronics.add(rboxMesh(1.36, 0.022, 0.82, 0.004, mats.pcb, 0, -0.05, 0));

  // 主控芯片与针脚
  electronics.add(rboxMesh(0.30, 0.045, 0.30, 0.006, mats.bakelite, -0.25, -0.015, 0.05));
  for (let i = 0; i < 8; i++) {
    electronics.add(rboxMesh(0.012, 0.016, 0.34, 0.002, mats.chrome, -0.39 + i * 0.04, -0.03, 0.05));
  }
  // 铝电解电容（蓝黑圆柱 + 银色顶盖）
  const capBlue = new THREE.MeshStandardMaterial({ color: 0x1c3f78, metalness: 0.3, roughness: 0.35 });
  for (const [cx, cz, cr] of [[0.32, -0.2, 0.07], [0.48, -0.2, 0.07], [0.40, 0.04, 0.055]]) {
    electronics.add(mesh(new THREE.CylinderGeometry(cr, cr, 0.20, 20), capBlue, cx, 0.04, cz));
    electronics.add(mesh(new THREE.CylinderGeometry(cr * 0.92, cr * 0.92, 0.012, 20), mats.chromeSoft, cx, 0.142, cz));
  }
  // 蓝色继电器块
  const relayMat = new THREE.MeshStandardMaterial({ color: 0x2456a8, roughness: 0.4 });
  electronics.add(rboxMesh(0.24, 0.20, 0.20, 0.012, relayMat, -0.50, 0.05, -0.22));
  electronics.add(rboxMesh(0.24, 0.20, 0.20, 0.012, relayMat, -0.50, 0.05, 0.20));
  // 绿色接线端子排
  const termMat = new THREE.MeshStandardMaterial({ color: 0x2f8f4e, roughness: 0.45 });
  for (let i = 0; i < 4; i++) {
    electronics.add(rboxMesh(0.09, 0.12, 0.14, 0.008, termMat, -0.18 + i * 0.105, 0.02, -0.31));
  }
  // 散热片（铝鳍）
  electronics.add(rboxMesh(0.28, 0.02, 0.18, 0.004, mats.chromeSoft, 0.32, -0.02, 0.26));
  for (let i = 0; i < 6; i++) {
    electronics.add(rboxMesh(0.28, 0.09, 0.012, 0.002, mats.chromeSoft, 0.32, 0.03, 0.19 + i * 0.028));
  }

  // 彩色硅胶线束（整齐环形端子线束插接在 PCB 接线座之间，不悬空乱甩）
  const redWire = new THREE.MeshStandardMaterial({ color: 0xc0352b, roughness: 0.45 });
  const yellowWire = new THREE.MeshStandardMaterial({ color: 0xd9a527, roughness: 0.45 });
  electronics.add(pipe([[0.0, 0.08, -0.28], [0.04, 0.22, -0.16], [0.14, 0.22, -0.04], [0.18, 0.05, 0.04]], 0.018, redWire, 24, 8));
  electronics.add(pipe([[0.12, 0.08, -0.28], [0.18, 0.20, -0.14], [0.26, 0.19, -0.02], [0.28, 0.05, 0.06]], 0.018, yellowWire, 24, 8));
  electronics.add(rboxMesh(0.20, 0.07, 0.10, 0.01, mats.bakelite, 0.23, -0.01, 0.08));

  return {
    frame, boilers, steamBoiler, brewBoiler, heatCoil, heaterSpiral,
    pipesBrew, pipesSteam, pipesWater, pump, electronics,
  };
}
