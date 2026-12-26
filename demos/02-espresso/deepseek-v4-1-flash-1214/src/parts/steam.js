import * as THREE from 'three';
import { addMesh, rbox, cyl, torus, setPart } from '../utils.js';

function ringAt(parent, curve, t, radius, tube, material) {
  const p = curve.getPointAt(t);
  const tan = curve.getTangentAt(t).normalize();
  const m = addMesh(parent, torus(radius, tube, 10, 32), material, { pos: [p.x, p.y, p.z] });
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
  return m;
}

export function createSteamWand(mats) {
  const g = new THREE.Group();
  g.name = 'steam-wand';

  // valve mount on the front-right
  addMesh(g, cyl(0.135, 0.145, 0.11, 36), mats.chrome, { pos: [1.39, 2.06, 1.37], rot: [Math.PI / 2, 0, 0] });
  addMesh(g, torus(0.14, 0.02, 12, 48), mats.brassPolished, { pos: [1.39, 2.06, 1.43] });
  addMesh(g, new THREE.SphereGeometry(0.115, 28, 18), mats.chrome, { pos: [1.43, 2.04, 1.46] });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.43, 2.04, 1.44),
    new THREE.Vector3(1.58, 1.90, 1.52),
    new THREE.Vector3(1.69, 1.60, 1.70),
    new THREE.Vector3(1.63, 1.20, 1.95),
    new THREE.Vector3(1.48, 0.87, 2.12),
  ]);
  addMesh(g, new THREE.TubeGeometry(curve, 90, 0.042, 16, false), mats.chrome, { cast: true, receive: true });

  // anti-scald rubber sleeve around the middle bend
  const sleevePts = [];
  for (let i = 0; i <= 8; i++) sleevePts.push(curve.getPointAt(0.30 + (i / 8) * 0.30));
  const sleeveCurve = new THREE.CatmullRomCurve3(sleevePts);
  addMesh(g, new THREE.TubeGeometry(sleeveCurve, 36, 0.064, 16, false), mats.rubber, { cast: true, receive: true });
  // rib rings on sleeve
  for (const t of [0.34, 0.42, 0.50, 0.58]) {
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const ring = addMesh(g, torus(0.066, 0.008, 8, 28), mats.rubber, { pos: [p.x, p.y, p.z] });
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
  }
  // brass ferrules at both ends of sleeve
  ringAt(g, curve, 0.295, 0.068, 0.013, mats.brassPolished);
  ringAt(g, curve, 0.605, 0.068, 0.013, mats.brassPolished);

  // nozzle tip
  const endP = curve.getPointAt(1);
  const endT = curve.getTangentAt(1).normalize();
  const nozzle = addMesh(g, new THREE.CylinderGeometry(0.048, 0.068, 0.14, 28), mats.chrome, {
    pos: [endP.x + endT.x * 0.055, endP.y + endT.y * 0.055, endP.z + endT.z * 0.055],
  });
  nozzle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), endT);
  const tipRing = addMesh(g, torus(0.066, 0.012, 10, 32), mats.brassPolished, { pos: [endP.x, endP.y, endP.z] });
  tipRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), endT);
  // dark nozzle face with three tiny holes
  const face = addMesh(g, new THREE.CircleGeometry(0.046, 24), mats.screenBezel, {
    pos: [endP.x + endT.x * 0.127, endP.y + endT.y * 0.127, endP.z + endT.z * 0.127],
  });
  face.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), endT);
  for (const [ox, oz] of [[0, 0], [0.02, 0.01], [-0.02, 0.01]]) {
    addMesh(g, new THREE.CircleGeometry(0.009, 12), mats.brassPolished, {
      pos: [endP.x + endT.x * 0.129 + ox, endP.y + endT.y * 0.129, endP.z + endT.z * 0.129 + oz],
      cast: false, receive: false,
    }).quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), endT);
  }

  const nozzleAnchor = new THREE.Object3D();
  nozzleAnchor.position.set(endP.x + endT.x * 0.15, endP.y + endT.y * 0.15, endP.z + endT.z * 0.15);
  g.add(nozzleAnchor);

  setPart(g, 'steamWand');
  return { group: g, nozzleAnchor, curve };
}

export function createWaterSpout(mats) {
  const g = new THREE.Group();
  g.name = 'water-spout';

  // mount collar
  addMesh(g, cyl(0.10, 0.11, 0.09, 32), mats.chrome, { pos: [-1.27, 2.06, 1.37], rot: [Math.PI / 2, 0, 0] });
  addMesh(g, torus(0.105, 0.016, 10, 40), mats.brassPolished, { pos: [-1.27, 2.06, 1.42] });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.27, 2.06, 1.40),
    new THREE.Vector3(-1.27, 2.01, 1.52),
    new THREE.Vector3(-1.275, 1.91, 1.63),
    new THREE.Vector3(-1.275, 1.77, 1.68),
    new THREE.Vector3(-1.275, 1.69, 1.68),
  ]);
  addMesh(g, new THREE.TubeGeometry(curve, 48, 0.038, 14, false), mats.chrome, { cast: true, receive: true });

  // diffuser nozzle
  addMesh(g, cyl(0.066, 0.052, 0.09, 28), mats.chrome, { pos: [-1.275, 1.665, 1.68] });
  addMesh(g, torus(0.06, 0.012, 8, 28), mats.brassPolished, { pos: [-1.275, 1.62, 1.68], rot: [Math.PI / 2, 0, 0] });
  addMesh(g, new THREE.CircleGeometry(0.046, 24), mats.screenBezel, { pos: [-1.275, 1.619, 1.68], rot: [Math.PI / 2, 0, 0], cast: false, receive: false });

  // small chrome aerator collar
  ringAt(g, curve, 0.62, 0.046, 0.011, mats.brassPolished);

  setPart(g, 'waterSpout');
  return { group: g, curve };
}
