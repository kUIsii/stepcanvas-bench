import * as THREE from 'three';
import { addMesh, cyl, torus } from '../utils.js';

const DEG = Math.PI / 180;

function needleGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.014, -0.058);
  s.lineTo(0.014, -0.058);
  s.lineTo(0.010, -0.016);
  s.lineTo(0.0035, 0.012);
  s.lineTo(0.0026, 0.205);
  s.lineTo(-0.0026, 0.205);
  s.lineTo(-0.0035, 0.012);
  s.lineTo(-0.010, -0.016);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

function buildGauge(mats, cx, cy, dialMat, needleMat) {
  const g = new THREE.Group();
  const zHousing = 1.405;
  const zDial = 1.432;
  const zNeedle = 1.438;
  const zBezel = 1.448;
  const zGlass = 1.456;

  // outer barrel (front face sits just behind dial)
  addMesh(g, cyl(0.305, 0.305, 0.052, 56), mats.trim, { pos: [cx, cy, zHousing], rot: [Math.PI / 2, 0, 0] });
  // thin back collar for depth
  addMesh(g, cyl(0.322, 0.322, 0.018, 56), mats.trim, { pos: [cx, cy, 1.384], rot: [Math.PI / 2, 0, 0] });

  // printed dial
  const dial = addMesh(g, new THREE.CircleGeometry(0.276, 72), dialMat, { pos: [cx, cy, zDial], cast: false, receive: false });
  dial.renderOrder = 1;

  // bezel ring
  addMesh(g, torus(0.284, 0.031, 20, 80), mats.trim, { pos: [cx, cy, zBezel], cast: true, receive: true });
  // inner hairline ring
  addMesh(g, torus(0.262, 0.005, 8, 72), mats.brassPolished, { pos: [cx, cy, zDial + 0.004], cast: false, receive: false });

  // glass
  const glass = addMesh(g, new THREE.CircleGeometry(0.283, 72), mats.gaugeGlass, { pos: [cx, cy, zGlass], cast: false, receive: false });
  glass.renderOrder = 6;

  // needle
  const needle = new THREE.Group();
  needle.position.set(cx, cy, zNeedle);
  const nMesh = addMesh(needle, needleGeometry(), needleMat, { cast: false, receive: false });
  nMesh.renderOrder = 2;
  const cw = addMesh(needle, new THREE.CircleGeometry(0.03, 24), needleMat, { pos: [0, -0.052, 0], cast: false, receive: false });
  cw.renderOrder = 2;
  // center cap
  addMesh(needle, cyl(0.038, 0.044, 0.014, 28), mats.trim, { pos: [0, 0, 0.007], rot: [Math.PI / 2, 0, 0], cast: false, receive: false });
  addMesh(needle, new THREE.SphereGeometry(0.018, 16, 10), mats.brassPolished, { pos: [0, 0, 0.017], scale: [1, 1, 0.45], cast: false, receive: false });
  needle.rotation.z = 135 * DEG;
  g.add(needle);

  return { group: g, needle };
}

export function createGauges(mats) {
  const group = new THREE.Group();
  group.name = 'gauges';

  const brewCenter = [-1.03, 2.625];
  const boilerCenter = [1.03, 2.625];

  const brew = buildGauge(mats, brewCenter[0], brewCenter[1], mats.dialBrew, mats.needle);
  const boiler = buildGauge(mats, boilerCenter[0], boilerCenter[1], mats.dialBoiler, mats.needleBlack);
  group.add(brew.group, boiler.group);

  const setNeedle = (needle, value, max = 16) => {
    const v = Math.max(0, Math.min(max, value));
    needle.rotation.z = (135 - (v / max) * 270) * DEG;
  };

  return {
    group,
    setBrew: (v) => setNeedle(brew.needle, v),
    setBoiler: (v) => setNeedle(boiler.needle, v, 16),
    centers: { brew: brewCenter, boiler: boilerCenter },
  };
}
