import * as THREE from 'three';
import { rbox, rboxMesh, mesh, lathe, pipe, setRole } from './helpers.js';
import { createPressureGauge } from './gauges.js';
import { createPorcelainCup, createSaucer } from './cup.js';

export function buildBody(mats, pidScreen) {
  // ---------- 1. 固定底盘框架与橡胶机脚 ----------
  const baseChassis = new THREE.Group();
  baseChassis.name = 'baseChassis';
  // 底部不锈钢底盘
  baseChassis.add(rboxMesh(3.40, 0.12, 5.60, 0.04, mats.steelFine, 0, 0.28, 0.60));

  // 四只橡胶减震机脚（带不锈钢垫片）
  const footProfile = [
    [0.0, 0.0], [0.19, 0.0], [0.225, 0.03], [0.225, 0.13], [0.19, 0.19], [0.16, 0.2], [0.0, 0.2],
  ];
  for (const [fx, fz] of [[-1.40, -1.85], [1.40, -1.85], [-1.40, 3.05], [1.40, 3.05]]) {
    const foot = lathe(footProfile, mats.rubber, 32);
    foot.position.set(fx, 0, fz);
    baseChassis.add(foot);
    const washer = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.022, 32), mats.chromeSoft, fx, 0.21, fz);
    baseChassis.add(washer);
  }

  // 背部内壁封板（固定于机架）
  baseChassis.add(rboxMesh(3.40, 4.80, 0.08, 0.025, mats.steelFine, 0, 2.70, -2.17));

  // ---------- 2. 左 / 右侧板 ----------
  function makeSidePanel(side) {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-2.14, 0.25);
    shape.lineTo(1.95, 0.25);
    shape.quadraticCurveTo(2.025, 0.25, 2.025, 0.33);
    shape.lineTo(2.025, 4.95);
    shape.quadraticCurveTo(2.025, 5.11, 1.87, 5.11);
    shape.lineTo(-2.03, 5.11);
    shape.quadraticCurveTo(-2.19, 5.11, -2.19, 4.95);
    shape.lineTo(-2.19, 0.25);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.068, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.016, bevelSegments: 3, curveSegments: 12,
    });
    const panel = mesh(geo, mats.steelBrushed, 0, 0, 0);
    // 局部 x -> 世界 z，局部 -z -> 世界 x（绕 Y 转 -90°）
    panel.rotation.y = -Math.PI / 2;
    panel.position.x = side > 0 ? 1.784 : -1.716;
    panel.userData.role = 'shell';
    g.add(panel);

    // 侧面散热百叶（上下两组）
    for (const baseY of [0.95, 4.28]) {
      for (let i = 0; i < 6; i++) {
        const y = baseY + i * 0.088;
        const slot = rboxMesh(0.01, 0.034, 0.92, 0.004, mats.bakelite, side * 1.802, y, -1.12);
        g.add(slot);
        // 百叶上沿金属挑唇
        const lip = rboxMesh(0.022, 0.011, 0.93, 0.004, mats.steelFine, side * 1.806, y + 0.022, -1.12);
        lip.rotation.z = -side * 0.32;
        g.add(lip);
      }
    }

    // 侧面下部镀铬/黄铜装饰腰线
    const trim = rboxMesh(0.018, 0.055, 3.88, 0.006, mats.chrome, side * 1.803, 0.44, -0.08);
    trim.userData.role = 'accent';
    g.add(trim);

    // 侧面黄铜铭徽（齐平贴合，无缝隙黑孔）
    const badge = mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.018, 40), mats.brassPolished, side * 1.809, 3.86, -0.82);
    badge.rotation.z = Math.PI / 2;
    g.add(badge);
    const badgeRim = mesh(new THREE.TorusGeometry(0.155, 0.011, 10, 40), mats.chrome, side * 1.814, 3.86, -0.82);
    badgeRim.rotation.y = Math.PI / 2;
    badgeRim.userData.role = 'accent';
    g.add(badgeRim);
    const badgeCenter = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.006, 24), mats.brass, side * 1.818, 3.86, -0.82);
    badgeCenter.rotation.z = Math.PI / 2;
    g.add(badgeCenter);

    return g;
  }
  const leftPanel = makeSidePanel(-1);
  const rightPanel = makeSidePanel(1);
  leftPanel.name = 'leftPanel'; rightPanel.name = 'rightPanel';

  // ---------- 3. 前面板总成 ----------
  const frontFascia = new THREE.Group();
  frontFascia.name = 'frontFascia';
  const fasciaPlate = rboxMesh(3.36, 4.16, 0.09, 0.032, mats.shellPaint, 0, 3.02, 1.995);
  fasciaPlate.userData.role = 'shell';
  frontFascia.add(fasciaPlate);

  // 上下细装饰条
  for (const y of [5.065, 0.975]) {
    const strip = rboxMesh(3.30, 0.026, 0.014, 0.005, mats.chrome, 0, y, 2.043);
    strip.userData.role = 'accent';
    frontFascia.add(strip);
  }

  // 双压力表左右分列，中间留给 E61 机械拨杆抬起通道，避免遮挡表盘
  const brewGauge = createPressureGauge(mats, { bezelR: 0.38, dialR: 0.33, isBoiler: false });
  brewGauge.group.position.set(-1.12, 4.64, 2.042);
  frontFascia.add(brewGauge.group);

  const boilerGauge = createPressureGauge(mats, { bezelR: 0.27, dialR: 0.228, isBoiler: true });
  boilerGauge.group.position.set(1.12, 4.68, 2.042);
  frontFascia.add(boilerGauge.group);

  // PID 数字温控屏组件（右列压力表下方）
  const pidGroup = new THREE.Group();
  const pidFrame = rboxMesh(0.88, 0.42, 0.065, 0.02, mats.chrome, 1.12, 3.96, 2.07);
  pidFrame.userData.role = 'accent';
  pidGroup.add(pidFrame);
  const pidMat = new THREE.MeshStandardMaterial({
    color: 0x10161c, roughness: 0.16, metalness: 0.1,
    map: pidScreen.texture, emissiveMap: pidScreen.texture, emissive: 0xffffff, emissiveIntensity: 0.85,
  });
  const pidScreenMesh = mesh(new THREE.PlaneGeometry(0.76, 0.31), pidMat, 1.12, 3.96, 2.104, false, false);
  pidGroup.add(pidScreenMesh);

  // PID 调节按钮 ×2（位于 PID 屏与锅炉表之间）
  for (const bx of [0.92, 1.32]) {
    const btn = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.045, 24), mats.chrome, bx, 4.29, 2.065);
    btn.rotation.x = Math.PI / 2;
    pidGroup.add(btn);
  }

  // 左列主萃取表下方：船型电源开关 + 琥珀指示灯
  pidGroup.add(rboxMesh(0.25, 0.18, 0.045, 0.012, mats.chrome, -1.20, 3.92, 2.06));
  const rocker = rboxMesh(0.17, 0.11, 0.05, 0.012, mats.bakelite, -1.20, 3.92, 2.085);
  rocker.rotation.x = -0.12;
  pidGroup.add(rocker);
  const pilotBezel = mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.035, 24), mats.chrome, -0.88, 3.92, 2.055);
  pilotBezel.rotation.x = Math.PI / 2;
  pidGroup.add(pilotBezel);
  const pilotLens = mesh(new THREE.SphereGeometry(0.032, 20, 12), mats.orangePilot, -0.88, 3.92, 2.072);
  pilotLens.scale.z = 0.6;
  pidGroup.add(pilotLens);
  frontFascia.add(pidGroup);

  // 机身铭牌移至滴水盘前脸（在 driptray.js 中装配，避免被杯子遮挡）

  // 前面板下方左右状态小灯 / 铆钉细节
  for (const sx of [-1.36, 1.36]) {
    const rivet = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 16), mats.chromeSoft, sx, 1.05, 2.05);
    rivet.rotation.x = Math.PI / 2;
    frontFascia.add(rivet);
  }

  // ---------- 4. 顶盖与温杯架 ----------
  const topCover = new THREE.Group();
  topCover.name = 'topCover';
  topCover.add(rboxMesh(3.56, 0.11, 4.24, 0.045, mats.steelBrushed, 0, 5.165, -0.08));

  // 顶部冲孔温杯盘嵌件
  const warmerInsert = mesh(new THREE.PlaneGeometry(2.86, 3.12), mats.grille, 0, 5.223, -0.12, false, true);
  warmerInsert.rotation.x = -Math.PI / 2;
  topCover.add(warmerInsert);

  // 双层 U 形镀铬护栏（左、后、右三侧，前端开放）
  const railPts = (y, xExt, zBack, zFront) => [
    [-xExt, y, zFront], [-xExt, y, (zFront + zBack) * 0.4], [-xExt, y, zBack + 0.28],
    [-xExt + 0.16, y, zBack], [0, y, zBack], [xExt - 0.16, y, zBack],
    [xExt, y, zBack + 0.28], [xExt, y, (zFront + zBack) * 0.4], [xExt, y, zFront],
  ];
  for (const ry of [5.62, 5.43]) {
    const curve = new THREE.CatmullRomCurve3(railPts(ry, 1.58, -2.02, 1.42).map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.08);
    const rail = mesh(new THREE.TubeGeometry(curve, 96, 0.03, 12, false), mats.chrome);
    topCover.add(rail);
  }
  // 护栏立柱与底座套环
  const postXZ = [[-1.58, 1.40], [-1.58, -0.3], [-1.58, -1.96], [0, -2.02], [1.58, -1.96], [1.58, -0.3], [1.58, 1.40]];
  for (const [px, pz] of postXZ) {
    const post = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.41, 16), mats.chrome, px, 5.425, pz);
    topCover.add(post);
    const collar = mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.03, 20), mats.chrome, px, 5.235, pz);
    topCover.add(collar);
  }

  // 预置瓷杯（随顶盖一起拆下或独立上浮）
  const warmerCups = new THREE.Group();
  warmerCups.name = 'warmerCups';
  // 左后叠放两只浓缩杯
  const cupA1 = createPorcelainCup(mats, { radius: 0.31, height: 0.44 });
  cupA1.position.set(-0.82, 5.228, -0.92);
  cupA1.rotation.y = 0.6;
  warmerCups.add(cupA1);
  const cupA2 = createPorcelainCup(mats, { radius: 0.31, height: 0.44 });
  cupA2.position.set(-0.82, 5.56, -0.92);
  cupA2.rotation.y = -0.9;
  warmerCups.add(cupA2);

  // 右侧卡布奇诺杯碟套装
  const saucer = createSaucer(mats, 0.54);
  saucer.position.set(0.86, 5.226, -0.68);
  warmerCups.add(saucer);
  const capCup = createPorcelainCup(mats, { cream: true, radius: 0.38, height: 0.50 });
  capCup.position.set(0.86, 5.275, -0.68);
  capCup.rotation.y = Math.PI * 0.85;
  warmerCups.add(capCup);

  // 前方单只瓷杯与玻璃杯
  const cupB = createPorcelainCup(mats, { radius: 0.30, height: 0.42 });
  cupB.position.set(-0.86, 5.228, 0.56);
  cupB.rotation.y = 0.25;
  warmerCups.add(cupB);

  topCover.add(warmerCups);

  // ---------- 5. 背部半透明水箱 ----------
  const waterTank = new THREE.Group();
  waterTank.name = 'waterTank';

  // 透明水箱壳体
  const tankShell = rboxMesh(2.92, 3.84, 1.08, 0.13, mats.glass, 0, 3.03, -2.80);
  tankShell.castShadow = false; tankShell.receiveShadow = false;
  tankShell.renderOrder = 3;
  waterTank.add(tankShell);

  // 箱体底部与顶部深色卡环，让玻璃水箱有结构感
  waterTank.add(rboxMesh(2.94, 0.13, 1.10, 0.04, mats.absBox, 0, 1.14, -2.80));
  waterTank.add(rboxMesh(2.86, 0.07, 1.04, 0.03, mats.absBox, 0, 4.93, -2.80));

  // 四角透明加强棱条
  for (const sx of [-1.43, 1.43]) {
    for (const sz of [-3.31, -2.29]) {
      const rib = rboxMesh(0.05, 3.6, 0.05, 0.02, mats.glassEdge, sx, 3.04, sz);
      rib.renderOrder = 4; rib.castShadow = false;
      waterTank.add(rib);
    }
  }

  // 水体（高水位约 92% 满，便于从上部与侧面观察）
  const waterBody = rboxMesh(2.74, 3.46, 0.90, 0.09, mats.tankWater, 0, 2.91, -2.80);
  waterBody.castShadow = false; waterBody.receiveShadow = false;
  waterBody.renderOrder = 1;
  waterTank.add(waterBody);
  const waterTop = rboxMesh(2.72, 0.018, 0.88, 0.008, mats.waterSurface, 0, 4.65, -2.80);
  waterTop.castShadow = false; waterTop.receiveShadow = false;
  waterTop.renderOrder = 2;
  waterTank.add(waterTop);

  // 水位浮子杆与醒目橙红浮球
  waterTank.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 3.4, 12), mats.chromeSoft, 1.02, 2.95, -2.80));
  const floatBall = mesh(new THREE.SphereGeometry(0.085, 24, 16), new THREE.MeshStandardMaterial({ color: 0xe8582a, roughness: 0.3 }), 1.02, 4.65, -2.80, false, false);
  waterTank.add(floatBall);

  // 外侧右壁白色水位刻度条（默认视角可见）
  const tickMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
  waterTank.add(mesh(new THREE.PlaneGeometry(0.022, 2.9), tickMat, 1.468, 2.95, -2.62, false, false).rotateY(Math.PI / 2));
  for (let i = 0; i < 9; i++) {
    const w = i % 2 === 0 ? 0.11 : 0.065;
    const t = mesh(new THREE.PlaneGeometry(w, 0.022), tickMat, 1.469, 1.65 + i * 0.32, -2.62, false, false);
    t.rotation.y = Math.PI / 2;
    waterTank.add(t);
  }

  // 水箱背板安装桥接件（连接机身背板与水箱，不悬空）
  for (const bx of [-0.85, 0.85]) {
    waterTank.add(rboxMesh(0.34, 0.42, 0.12, 0.02, mats.darkMetal, bx, 1.48, -2.21));
  }
  // 底部出水铜嘴 + 外接短管（沿 -Z 与机身背板外部快接座对插，不穿背板）
  const outlet = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 20), mats.brass, 0.4, 1.02, -2.62);
  waterTank.add(outlet);
  const spoutTube = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.40, 16), mats.brassPolished, 0.4, 1.02, -2.36);
  spoutTube.rotation.x = Math.PI / 2;
  waterTank.add(spoutTube);

  // 机身背板外侧黄铜快接母座（固定于 baseChassis）
  const bulkhead = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.10, 6), mats.brassPolished, 0.4, 1.02, -2.23);
  bulkhead.rotation.x = Math.PI / 2;
  baseChassis.add(bulkhead);

  // 水箱盖（透明玻璃盖 + 细边框 + 镀铬提手，可直接看到内部水面）
  const tankLid = new THREE.Group();
  tankLid.name = 'tankLid';
  tankLid.position.set(0, 0, 0);
  const lidGlass = rboxMesh(2.90, 0.08, 1.06, 0.03, mats.glass, 0, 5.02, -2.80);
  lidGlass.renderOrder = 4; lidGlass.castShadow = false;
  tankLid.add(lidGlass);
  for (const sz of [-3.32, -2.28]) {
    tankLid.add(rboxMesh(2.96, 0.10, 0.06, 0.02, mats.absBox, 0, 5.02, sz));
  }
  for (const sx of [-1.45, 1.45]) {
    tankLid.add(rboxMesh(0.06, 0.10, 1.08, 0.02, mats.absBox, sx, 5.02, -2.80));
  }
  // 提手
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.48, 5.06, -2.80),
    new THREE.Vector3(-0.42, 5.20, -2.80),
    new THREE.Vector3(0.42, 5.20, -2.80),
    new THREE.Vector3(0.48, 5.06, -2.80),
  ]);
  tankLid.add(mesh(new THREE.TubeGeometry(handleCurve, 24, 0.03, 10, false), mats.chrome));
  // 内部吸水管与滤网头
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xeef2f0, transparent: true, opacity: 0.7, roughness: 0.3 });
  tankLid.add(mesh(new THREE.CylinderGeometry(0.042, 0.042, 3.5, 16), tubeMat, 0.38, 3.25, -2.80, false, false));
  tankLid.add(mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 20), mats.steelFine, 0.38, 1.52, -2.80, false, false));
  waterTank.add(tankLid);

  return {
    groups: { baseChassis, leftPanel, rightPanel, frontFascia, topCover, warmerCups, waterTank, tankLid, pidGroup },
    refs: { brewGauge, boilerGauge },
  };
}
