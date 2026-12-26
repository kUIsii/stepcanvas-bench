import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DIM } from '../config.js';

function tagPart(obj, partId) {
  obj.traverse((c) => {
    if (c.isMesh) {
      c.userData.partId = partId;
      if (!c.material?.transparent) c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

/** Creates a 3D helical copper immersion heating coil curve + brass mounting nut bases. */
function buildHelicalCoil(radius, height, turns, tubeR, mats) {
  const g = new THREE.Group();
  const pts = [];
  const segs = turns * 20;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, t * height, Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, tubeR, 12, false), mats.copper));

  // Two vertical lead legs dropping down to terminal plate
  const endTop = pts[pts.length - 1];
  const legDownCurve = new THREE.CatmullRomCurve3([
    endTop,
    new THREE.Vector3(endTop.x * 0.55, height + 0.06, endTop.z * 0.55),
    new THREE.Vector3(0.08, height * 0.3, 0),
    new THREE.Vector3(0.08, -0.18, 0),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(legDownCurve, 24, tubeR, 10, false), mats.copper));

  const legStartCurve = new THREE.CatmullRomCurve3([
    pts[0],
    new THREE.Vector3(-0.08, -0.02, 0),
    new THREE.Vector3(-0.08, -0.18, 0),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(legStartCurve, 12, tubeR, 10, false), mats.copper));

  // Brass bottom mounting flange hex nut
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 6), mats.brassPolished);
  flange.position.y = -0.16;
  g.add(flange);

  return g;
}

/** Builds a detailed brass boiler cylinder shell with bolted flange, safety valve & sensor. */
function buildBoilerShell({ radius, height, mats, isSteam = false }) {
  const g = new THREE.Group();

  // Main thick forged brass cylinder body
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 40), mats.brass);
  cyl.position.y = height / 2;
  g.add(cyl);

  // Subtle decorative spun band seams
  for (const hy of [0.10, height - 0.10]) {
    const seam = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.008, 0.015, 10, 40), mats.brassPolished);
    seam.rotation.x = Math.PI / 2;
    seam.position.y = hy;
    g.add(seam);
  }

  // Heavy top bolted flange disk
  const topFlange = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.075, radius + 0.075, 0.095, 40), mats.brassPolished);
  topFlange.position.y = height + 0.02;
  g.add(topFlange);

  // 8 stainless hex flange bolts
  const boltGeo = new THREE.CylinderGeometry(0.030, 0.030, 0.055, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = new THREE.Mesh(boltGeo, mats.chrome);
    b.position.set(Math.cos(a) * (radius + 0.015), height + 0.075, Math.sin(a) * (radius + 0.015));
    g.add(b);
  }

  // Domed top brass endcap
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.90, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    mats.brass
  );
  dome.scale.set(1, 0.36, 1);
  dome.position.y = height + 0.065;
  g.add(dome);

  // Brass fittings on top
  const relief = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.18, 6), mats.brassPolished);
  relief.position.set(isSteam ? -0.16 : 0.14, height + 0.24, 0.04);
  g.add(relief);
  const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.22, 12), mats.chrome);
  probe.position.set(isSteam ? 0.18 : -0.14, height + 0.25, -0.06);
  g.add(probe);

  // Bottom mounting skirt flange ring
  const botFlange = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.045, radius + 0.055, 0.08, 36), mats.brassPolished);
  botFlange.position.y = 0.02;
  g.add(botFlange);

  // Steel mounting bracket feet
  const footBar = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.15, 0.05, 0.24), mats.chassisDark);
  footBar.position.y = -0.02;
  g.add(footBar);

  return g;
}

/** Builds a copper pipe along a 3D spline with brass hex flare nuts at both ends. */
function makeCopperPipe(points, r, mats) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, r, 12, false), mats.copper));

  for (const t of [0.02, 0.98]) {
    const pos = curve.getPoint(t);
    const dir = curve.getTangent(t).normalize();
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(r * 2.0, r * 2.0, r * 2.6, 6), mats.brassPolished);
    nut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    nut.position.copy(pos);
    g.add(nut);
  }
  return g;
}

export function buildInternals(mats) {
  const baseTop = DIM.baseY + DIM.baseH; // 0.44

  // ---------------- 1. REAR TRANSLUCENT WATER TANK ----------------
  const waterTank = new THREE.Group();
  waterTank.name = 'waterTank';
  waterTank.position.set(0, baseTop + 0.22, -1.50);

  const tankW = 2.34, tankH = 2.68, tankD = 0.88;
  // High-clarity acrylic/glass shell
  const tankShell = new THREE.Mesh(new RoundedBoxGeometry(tankW, tankH, tankD, 4, 0.09), mats.glass);
  tankShell.position.y = tankH / 2;
  tankShell.renderOrder = 3;
  waterTank.add(tankShell);

  // Subtle stainless base trim lip
  const tankBase = new THREE.Mesh(new RoundedBoxGeometry(tankW + 0.02, 0.08, tankD + 0.02, 2, 0.03), mats.brushedSteel);
  tankBase.position.y = 0.04;
  waterTank.add(tankBase);

  // Stainless wire bail carrying handle folded inside top rim
  const bailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.72, tankH - 0.06, 0),
    new THREE.Vector3(-0.62, tankH + 0.14, 0),
    new THREE.Vector3(0, tankH + 0.16, 0),
    new THREE.Vector3(0.62, tankH + 0.14, 0),
    new THREE.Vector3(0.72, tankH - 0.06, 0),
  ]);
  waterTank.add(new THREE.Mesh(new THREE.TubeGeometry(bailCurve, 28, 0.018, 10, false), mats.chrome));

  // Translucent water volume inside (~74% full)
  const waterH = tankH * 0.74;
  const waterVol = new THREE.Mesh(
    new RoundedBoxGeometry(tankW - 0.12, waterH, tankD - 0.12, 3, 0.05),
    mats.tankWater
  );
  waterVol.position.y = 0.09 + waterH / 2;
  waterVol.renderOrder = 1;
  waterTank.add(waterVol);

  // Water meniscus highlight top cap
  const waterTop = new THREE.Mesh(new THREE.PlaneGeometry(tankW - 0.14, tankD - 0.14), mats.tankWaterTop);
  waterTop.rotation.x = -Math.PI / 2;
  waterTop.position.y = 0.09 + waterH + 0.002;
  waterTop.renderOrder = 2;
  waterTank.add(waterTop);

  // Internal resin filter cartridge & silicone pickup tube
  const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 0.34, 20), mats.porcelain);
  filter.position.set(-0.68, 0.25, 0.12);
  waterTank.add(filter);

  const pickupCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.68, 0.42, 0.12),
    new THREE.Vector3(-0.64, 1.45, 0.18),
    new THREE.Vector3(-0.46, 2.38, 0.16),
    new THREE.Vector3(-0.46, 2.48, 0.38),
  ]);
  waterTank.add(new THREE.Mesh(new THREE.TubeGeometry(pickupCurve, 28, 0.024, 10, false), mats.siliconeTube));

  tagPart(waterTank, 'waterTank');

  // ---------------- 2. BREW BRASS BOILER & COAXIAL COPPER COIL ----------------
  const brewPos = [-0.62, 1.48, -0.22];
  const brewBoiler = buildBoilerShell({ radius: 0.46, height: 1.24, mats, isSteam: false });
  brewBoiler.name = 'brewBoiler';
  brewBoiler.position.set(brewPos[0], brewPos[1], brewPos[2]);
  tagPart(brewBoiler, 'brewBoiler');

  const brewCoil = buildHelicalCoil(0.28, 0.92, 6, 0.036, mats);
  brewCoil.name = 'brewCoil';
  brewCoil.position.set(brewPos[0], brewPos[1] + 0.16, brewPos[2]);
  tagPart(brewCoil, 'brewBoiler');

  // ---------------- 3. STEAM BRASS BOILER & COAXIAL COPPER COIL ----------------
  const steamPos = [0.60, 1.44, -0.26];
  const steamBoiler = buildBoilerShell({ radius: 0.54, height: 1.42, mats, isSteam: true });
  steamBoiler.name = 'steamBoiler';
  steamBoiler.position.set(steamPos[0], steamPos[1], steamPos[2]);
  tagPart(steamBoiler, 'steamBoiler');

  const steamCoil = buildHelicalCoil(0.34, 1.06, 7, 0.038, mats);
  steamCoil.name = 'steamCoil';
  steamCoil.position.set(steamPos[0], steamPos[1] + 0.16, steamPos[2]);
  tagPart(steamCoil, 'steamBoiler');

  // ---------------- 4. COPPER PLUMBING MANIFOLD ----------------
  const copperPipes = new THREE.Group();
  copperPipes.name = 'copperPipes';

  // Brew boiler top thermosiphon feed -> E61 upper inlet
  copperPipes.add(makeCopperPipe([
    new THREE.Vector3(-0.62, 2.86, -0.22),
    new THREE.Vector3(-0.56, 3.06, -0.02),
    new THREE.Vector3(-0.22, 2.96, 0.18),
    new THREE.Vector3(-0.08, 2.66, 0.36),
  ], 0.038, mats));

  // E61 lower thermosiphon return -> Brew boiler side
  copperPipes.add(makeCopperPipe([
    new THREE.Vector3(0.08, 2.26, 0.34),
    new THREE.Vector3(-0.18, 2.18, 0.16),
    new THREE.Vector3(-0.32, 1.98, -0.02),
    new THREE.Vector3(-0.42, 1.72, -0.18),
  ], 0.034, mats));

  // Cold water feed from pump up to brew boiler base
  copperPipes.add(makeCopperPipe([
    new THREE.Vector3(-0.78, 1.02, -0.66),
    new THREE.Vector3(-0.78, 1.24, -0.52),
    new THREE.Vector3(-0.66, 1.44, -0.28),
  ], 0.030, mats));

  // Steam boiler top manifold -> Left Steam Valve
  copperPipes.add(makeCopperPipe([
    new THREE.Vector3(0.58, 3.04, -0.26),
    new THREE.Vector3(0.28, 3.16, -0.08),
    new THREE.Vector3(-0.35, 3.06, 0.08),
    new THREE.Vector3(-0.88, 2.58, 0.22),
    new THREE.Vector3(-0.90, 2.14, 0.34),
  ], 0.036, mats));

  // Steam boiler secondary -> Right Hot Water Valve
  copperPipes.add(makeCopperPipe([
    new THREE.Vector3(0.72, 2.96, -0.22),
    new THREE.Vector3(0.92, 2.86, 0.06),
    new THREE.Vector3(0.94, 2.42, 0.24),
    new THREE.Vector3(0.90, 2.14, 0.34),
  ], 0.032, mats));

  // Fine copper capillary lines feeding both pressure gauges
  copperPipes.add(makeCopperPipe([
    new THREE.Vector3(0.42, 2.98, -0.12),
    new THREE.Vector3(-0.12, 2.90, 0.08),
    new THREE.Vector3(-0.86, 2.74, 0.32),
  ], 0.014, mats));
  copperPipes.add(makeCopperPipe([
    new THREE.Vector3(-0.30, 2.82, -0.02),
    new THREE.Vector3(0.32, 2.78, 0.14),
    new THREE.Vector3(0.86, 2.74, 0.32),
  ], 0.014, mats));

  tagPart(copperPipes, 'copperPipes');

  // ---------------- 5. HIGH-PRESSURE PUMP & OPV ASSEMBLY ----------------
  const pumpUnit = new THREE.Group();
  pumpUnit.name = 'pumpUnit';
  pumpUnit.position.set(-0.76, baseTop + 0.34, -0.58);

  // Rubber vibration isolator feet
  for (const fx of [-0.22, 0.22]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 16), mats.rubber);
    pad.position.set(fx, -0.27, 0);
    pumpUnit.add(pad);
  }
  // Ribbed cylindrical electric motor body
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 28), mats.pumpMotor);
  motor.rotation.z = Math.PI / 2;
  motor.position.x = -0.16;
  pumpUnit.add(motor);
  for (let i = 0; i < 6; i++) {
    const fin = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.012, 8, 28), mats.pumpMotor);
    fin.rotation.y = Math.PI / 2;
    fin.position.x = -0.36 + i * 0.08;
    pumpUnit.add(fin);
  }
  // Forged brass pump head & OPV regulator block
  const pumpHead = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.26, 8), mats.brass);
  pumpHead.rotation.z = Math.PI / 2;
  pumpHead.position.x = 0.24;
  pumpUnit.add(pumpHead);
  const opv = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.26, 6), mats.brassPolished);
  opv.position.set(0.24, 0.20, 0);
  pumpUnit.add(opv);
  tagPart(pumpUnit, 'pump');

  // ---------------- 6. PID ELECTRONICS & HEATSINK BOX ----------------
  const controlBox = new THREE.Group();
  controlBox.name = 'controlBox';
  controlBox.position.set(0.68, baseTop + 0.32, -0.58);

  // Lower anodized housing
  const boxBody = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.44, 0.62, 3, 0.03), mats.anodizedDark);
  controlBox.add(boxBody);

  // Top silkscreened green PCB board slightly proud for explode inspection
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.52), mats.pcb);
  pcb.position.y = 0.235;
  controlBox.add(pcb);

  // Aluminum heatsink fins flanking rear side
  for (let i = 0; i < 7; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.40, 0.10), mats.brushedSteel);
    fin.position.set(-0.30 + i * 0.10, 0.02, -0.34);
    controlBox.add(fin);
  }

  // Braided wire harness arcs toward front apron PID display
  for (const [offset, col] of [[-0.08, '#282524'], [0.0, '#b55c32'], [0.08, '#4a6b54']]) {
    const wCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22 + offset, 0.24, 0.28),
      new THREE.Vector3(-0.35 + offset, 0.48, 0.52),
      new THREE.Vector3(-0.78 + offset, 0.72, 0.78),
    ]);
    const wireMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 });
    controlBox.add(new THREE.Mesh(new THREE.TubeGeometry(wCurve, 20, 0.015, 8, false), wireMat));
  }
  tagPart(controlBox, 'controlBox');

  return {
    waterTank,
    brewBoiler,
    brewCoil,
    steamBoiler,
    steamCoil,
    copperPipes,
    pumpUnit,
    controlBox,
  };
}
