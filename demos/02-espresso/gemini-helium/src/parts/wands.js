import * as THREE from 'three';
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

/** Builds a sculpted fluted walnut wood rotary valve knob with metallic center medallion. */
function buildRotaryKnob(mats) {
  const g = new THREE.Group();

  // Rear chrome valve shaft & collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.09, 28), mats.chrome);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 0.04;
  g.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.10, 20), mats.chrome);
  neck.rotation.x = Math.PI / 2;
  neck.position.z = 0.12;
  g.add(neck);

  // Turned hardwood knob barrel
  const kPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.125, 0.0),
    new THREE.Vector2(0.19, 0.045),
    new THREE.Vector2(0.205, 0.11),
    new THREE.Vector2(0.192, 0.19),
    new THREE.Vector2(0.158, 0.235),
    new THREE.Vector2(0.0, 0.235),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(kPts, 32), mats.wood);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.16;
  g.add(body);

  // 8 subtle ergonomic vertical fluted grip lobes around knob perimeter
  const lobeGeo = new THREE.CapsuleGeometry(0.022, 0.12, 6, 12);
  lobeGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lobe = new THREE.Mesh(lobeGeo, mats.wood);
    lobe.position.set(Math.cos(a) * 0.188, Math.sin(a) * 0.188, 0.275);
    g.add(lobe);
  }

  // Front inset metallic medallion cap
  const capRing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.102, 0.022, 28), mats.trim);
  capRing.rotation.x = Math.PI / 2;
  capRing.position.z = 0.398;
  g.add(capRing);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.028, 28), mats.knobCap);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 0.402;
  g.add(cap);

  return g;
}

export function buildWands(mats) {
  const apronZ = DIM.frontZ + 0.02;
  const valveY = 2.02;
  const valveX = 0.90;

  // ---------------- LEFT: STEAM WAND ASSEMBLY ----------------
  const steamWand = new THREE.Group();
  steamWand.name = 'steamWand';
  steamWand.position.set(-valveX, valveY, apronZ);

  // Mounting escutcheon flange
  const sFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.05, 32), mats.trim);
  sFlange.rotation.x = Math.PI / 2;
  sFlange.position.z = 0.02;
  steamWand.add(sFlange);

  const steamKnob = buildRotaryKnob(mats);
  steamWand.add(steamKnob);

  // Lower ball-joint swivel nut below valve
  const sBallNut = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.09, 6), mats.chrome);
  sBallNut.position.set(-0.08, -0.15, 0.09);
  steamWand.add(sBallNut);
  const sBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 18, 18), mats.chrome);
  sBall.position.set(-0.08, -0.205, 0.09);
  steamWand.add(sBall);

  // Curved polished stainless steam wand arching forward-left over drip tray
  const sCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, -0.205, 0.09),
    new THREE.Vector3(-0.18, -0.44, 0.24),
    new THREE.Vector3(-0.28, -0.66, 0.48),
    new THREE.Vector3(-0.30, -0.84, 0.72),
    new THREE.Vector3(-0.24, -0.94, 0.88),
  ]);
  const sTube = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 32, 0.026, 16, false), mats.chrome);
  steamWand.add(sTube);

  // Black silicone anti-burn heat-guard sleeve gripping upper mid-section
  const sSleeveCurve = new THREE.CatmullRomCurve3([
    sCurve.getPoint(0.24),
    sCurve.getPoint(0.42),
    sCurve.getPoint(0.58),
  ]);
  const sSleeve = new THREE.Mesh(new THREE.TubeGeometry(sSleeveCurve, 16, 0.044, 16, false), mats.rubber);
  steamWand.add(sSleeve);

  // 4-hole chamfered steam nozzle tip
  const tipPos = sCurve.getPoint(1.0);
  const tipDir = sCurve.getTangent(1.0).normalize();
  const sTip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.042, 0.095, 20), mats.chrome);
  sTip.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tipDir);
  sTip.position.copy(tipPos).addScaledVector(tipDir, 0.03);
  steamWand.add(sTip);

  // Anchor point (local to steamWand) where steam vapor particles spawn
  const steamNozzleTipLocal = tipPos.clone().addScaledVector(tipDir, 0.08);
  const steamNozzleDir = tipDir.clone();

  tagPart(steamWand, 'steamWand');

  // ---------------- RIGHT: HOT WATER WAND ASSEMBLY ----------------
  const hotWaterWand = new THREE.Group();
  hotWaterWand.name = 'hotWaterWand';
  hotWaterWand.position.set(valveX, valveY, apronZ);

  const wFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.05, 32), mats.trim);
  wFlange.rotation.x = Math.PI / 2;
  wFlange.position.z = 0.02;
  hotWaterWand.add(wFlange);

  const waterKnob = buildRotaryKnob(mats);
  hotWaterWand.add(waterKnob);

  const wBallNut = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.09, 6), mats.chrome);
  wBallNut.position.set(0.08, -0.15, 0.09);
  hotWaterWand.add(wBallNut);
  const wBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 18, 18), mats.chrome);
  wBall.position.set(0.08, -0.205, 0.09);
  hotWaterWand.add(wBall);

  const wCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, -0.205, 0.09),
    new THREE.Vector3(0.17, -0.44, 0.24),
    new THREE.Vector3(0.24, -0.66, 0.48),
    new THREE.Vector3(0.24, -0.82, 0.68),
  ]);
  hotWaterWand.add(new THREE.Mesh(new THREE.TubeGeometry(wCurve, 28, 0.026, 16, false), mats.chrome));

  const wSleeveCurve = new THREE.CatmullRomCurve3([
    wCurve.getPoint(0.28),
    wCurve.getPoint(0.55),
  ]);
  hotWaterWand.add(new THREE.Mesh(new THREE.TubeGeometry(wSleeveCurve, 12, 0.043, 16, false), mats.rubber));

  // Wider aerator hot-water spout
  const wTipPos = wCurve.getPoint(1.0);
  const wTipDir = wCurve.getTangent(1.0).normalize();
  const wTip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.09, 20), mats.chrome);
  wTip.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), wTipDir);
  wTip.position.copy(wTipPos).addScaledVector(wTipDir, 0.035);
  hotWaterWand.add(wTip);

  tagPart(hotWaterWand, 'steamWand');

  return {
    steamWand,
    steamKnob,
    steamNozzleTipLocal,
    steamNozzleDir,
    hotWaterWand,
    waterKnob,
  };
}
