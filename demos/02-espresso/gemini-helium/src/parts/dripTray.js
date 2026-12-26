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

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2, hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function makeSlotPath(cx, cy, w, h) {
  const p = new THREE.Path();
  const r = Math.min(w, h) / 2;
  const hw = w / 2, hh = h / 2;
  p.moveTo(cx - hw + r, cy - hh);
  p.lineTo(cx + hw - r, cy - hh);
  p.absarc(cx + hw - r, cy, r, -Math.PI / 2, Math.PI / 2, false);
  p.lineTo(cx - hw + r, cy + hh);
  p.absarc(cx - hw + r, cy, r, Math.PI / 2, Math.PI * 1.5, false);
  return p;
}

export function buildDripTrayAndCup(mats) {
  const trayW = DIM.bodyW - 0.14; // 2.86
  const trayZ0 = DIM.frontZ - 0.02; // 0.38
  const trayZ1 = DIM.trayFrontZ; // 1.76
  const trayD = trayZ1 - trayZ0; // 1.38
  const trayMidZ = (trayZ0 + trayZ1) / 2; // 1.07
  const trayBottomY = DIM.baseY + DIM.baseH + 0.002; // 0.442
  const trayBodyH = DIM.trayTopY - trayBottomY - 0.032; // 0.526

  // ---------------- DRIP TRAY HOUSING & CATCH BASIN ----------------
  const dripTrayOuter = new THREE.Group();
  dripTrayOuter.name = 'dripTrayOuter';
  dripTrayOuter.position.set(0, trayBottomY, trayMidZ);

  // Outer U-shaped front fascia (skin-responsive: brushed steel / matte black / cream!)
  const frontLip = new THREE.Mesh(
    new RoundedBoxGeometry(trayW, trayBodyH + 0.028, 0.09, 4, 0.025),
    mats.dripFront
  );
  frontLip.position.set(0, (trayBodyH + 0.028) / 2, trayD / 2 - 0.045);
  dripTrayOuter.add(frontLip);

  // Sleek side walls framing the basin (unified skin-responsive finish!)
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(
      new RoundedBoxGeometry(0.06, trayBodyH, trayD - 0.06, 2, 0.014),
      mats.dripFront
    );
    side.position.set(sx * (trayW / 2 - 0.03), trayBodyH / 2, -0.02);
    dripTrayOuter.add(side);
  }

  // Dark inner removable polypropylene catch basin floor & rear wall
  const basinFloor = new THREE.Mesh(new THREE.BoxGeometry(trayW - 0.12, 0.06, trayD - 0.14), mats.trayBasin);
  basinFloor.position.set(0, 0.03, -0.02);
  dripTrayOuter.add(basinFloor);
  const basinRear = new THREE.Mesh(new THREE.BoxGeometry(trayW - 0.12, trayBodyH - 0.04, 0.055), mats.trayBasin);
  basinRear.position.set(0, trayBodyH / 2, -trayD / 2 + 0.03);
  dripTrayOuter.add(basinRear);

  // Recessed stainless center finger-pull notch
  const pullSlot = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.04, 0.03, 2, 0.01), mats.chassisDark);
  pullSlot.position.set(0, trayBodyH - 0.08, trayD / 2 + 0.002);
  dripTrayOuter.add(pullSlot);

  // Red water-level float indicator visible when pulled forward / exploded
  const floatGuide = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 16), mats.chassisDark);
  floatGuide.position.set(0.82, 0.18, -0.18);
  dripTrayOuter.add(floatGuide);
  const floatBob = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.09, 16), mats.floatRed);
  floatBob.position.set(0.82, 0.30, -0.18);
  dripTrayOuter.add(floatBob);

  tagPart(dripTrayOuter, 'dripTray');

  // ---------------- REAL EXTRUDED PERFORATED GRATE ----------------
  const dripTrayGrate = new THREE.Group();
  dripTrayGrate.name = 'dripTrayGrate';
  dripTrayGrate.position.set(0, DIM.trayTopY - 0.028, trayMidZ - 0.02);

  const grateW = trayW - 0.10;
  const grateD = trayD - 0.10;
  const grateShape = makeRoundedRectShape(grateW, grateD, 0.045);

  // Real through-cut rounded slot matrix (5 rows x 7 columns = 35 crisp drainage slots!)
  const cols = 7;
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = -1.05 + c * (2.10 / (cols - 1));
      const cy = -0.44 + r * (0.88 / (rows - 1));
      grateShape.holes.push(makeSlotPath(cx, cy, 0.21, 0.068));
    }
  }
  const grateGeo = new THREE.ExtrudeGeometry(grateShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  grateGeo.rotateX(Math.PI / 2);
  const guv = grateGeo.attributes.uv;
  for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) * 0.42, guv.getY(i) * 0.42);
  const grateMesh = new THREE.Mesh(grateGeo, mats.brushedSteel);
  grateMesh.position.y = 0.028;
  dripTrayGrate.add(grateMesh);

  tagPart(dripTrayGrate, 'dripTray');

  // ---------------- EXTRACTION GLASS ESPRESSO CUP + SAUCER ----------------
  const espressoCup = new THREE.Group();
  espressoCup.name = 'espressoCup';
  espressoCup.position.set(0, DIM.trayTopY, DIM.groupZ);

  // Glazed porcelain saucer sitting flush on grate (y = 0 .. 0.036)
  const sPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.38, 0.022),
    new THREE.Vector2(0.49, 0.068),
    new THREE.Vector2(0.495, 0.078),
    new THREE.Vector2(0.478, 0.086),
    new THREE.Vector2(0.32, 0.042),
    new THREE.Vector2(0.20, 0.032),
    new THREE.Vector2(0.0, 0.032),
  ];
  const saucer = new THREE.Mesh(new THREE.LatheGeometry(sPts, 48), mats.porcelain);
  espressoCup.add(saucer);

  const saucerRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.008, 10, 48), mats.cupAccent);
  saucerRing.rotation.x = Math.PI / 2;
  saucerRing.position.y = 0.076;
  espressoCup.add(saucerRing);

  // Thick-walled clear fluted double-layer glass cup (inner bottom y=0.088, rim y=0.495)
  const cupBaseY = 0.032;
  const cupPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.185, 0.0),
    new THREE.Vector2(0.225, 0.04),
    new THREE.Vector2(0.278, 0.16),
    new THREE.Vector2(0.302, 0.34),
    new THREE.Vector2(0.312, 0.44),
    new THREE.Vector2(0.304, 0.465),
    new THREE.Vector2(0.276, 0.465),
    new THREE.Vector2(0.264, 0.33),
    new THREE.Vector2(0.236, 0.17),
    new THREE.Vector2(0.182, 0.068),
    new THREE.Vector2(0.0, 0.060),
  ];
  const glassCup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 48), mats.glass);
  glassCup.position.y = cupBaseY;
  glassCup.renderOrder = 5;
  glassCup.castShadow = false;
  espressoCup.add(glassCup);

  // Crisp subtle glass rim highlight torus
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.292, 0.011, 10, 48), mats.glass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = cupBaseY + 0.456;
  rim.renderOrder = 6;
  rim.castShadow = false;
  espressoCup.add(rim);

  // Sculpted glass cup ear handle (rotated cleanly toward +X so clear from 3/4 view)
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.285, cupBaseY + 0.37, 0),
    new THREE.Vector3(0.435, cupBaseY + 0.355, 0),
    new THREE.Vector3(0.455, cupBaseY + 0.215, 0),
    new THREE.Vector3(0.265, cupBaseY + 0.155, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 24, 0.025, 14, false), mats.glass);
  handle.renderOrder = 5;
  handle.castShadow = false;
  espressoCup.add(handle);

  // Animated Espresso Liquid Column & Velvety Crema Disc (hidden/empty initially!)
  const liquidGroup = new THREE.Group();
  liquidGroup.name = 'espressoLiquidGroup';
  liquidGroup.position.y = cupBaseY + 0.064; // rests right on glass inner floor!

  // Normalized unit-height tapered cylinder matching cup interior profile!
  const liqMaxH = 0.30; // world height when 100% full (~60 ml double espresso + crema!)
  const liqGeo = new THREE.CylinderGeometry(0.256, 0.180, liqMaxH, 36);
  liqGeo.translate(0, liqMaxH / 2, 0);
  const liquidMesh = new THREE.Mesh(liqGeo, mats.espressoLiquid);
  liquidMesh.castShadow = false;
  liquidMesh.renderOrder = 3;
  liquidGroup.add(liquidMesh);

  // Rich marbled hazelnut Crema foam crown layer riding on top of liquid surface
  const cremaH = 0.036;
  const cremaGeo = new THREE.CylinderGeometry(0.258, 0.246, cremaH, 36);
  cremaGeo.translate(0, cremaH / 2, 0);
  const cremaMesh = new THREE.Mesh(cremaGeo, mats.crema);
  cremaMesh.castShadow = false;
  cremaMesh.renderOrder = 4;
  liquidGroup.add(cremaMesh);

  liquidGroup.visible = false;
  espressoCup.add(liquidGroup);

  // Dual glossy espresso pouring streams (world coords directly under portafilter spouts -> cup!)
  const brewStreams = new THREE.Group();
  brewStreams.name = 'brewStreams';
  for (const sx of [-0.132, 0.132]) {
    const sGeo = new THREE.CylinderGeometry(0.011, 0.0085, 1.0, 12, 12);
    sGeo.translate(0, -0.5, 0); // hangs downward from spout tip!
    const stream = new THREE.Mesh(sGeo, mats.espressoLiquid);
    stream.position.set(sx, DIM.groupHeadY - 0.48, DIM.groupZ);
    stream.castShadow = false;
    brewStreams.add(stream);
  }
  brewStreams.visible = false;

  tagPart(dripTrayGrate, 'dripTray');
  espressoCup.traverse((c) => {
    if (c.isMesh && !c.userData.partId) c.userData.partId = 'dripTray';
  });

  return {
    dripTrayOuter,
    dripTrayGrate,
    espressoCup,
    liquidGroup,
    liquidMesh,
    cremaMesh,
    liqMaxH,
    brewStreams,
  };
}
