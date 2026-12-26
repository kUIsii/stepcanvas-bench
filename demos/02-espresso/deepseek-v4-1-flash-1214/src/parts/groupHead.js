import * as THREE from 'three';
import { addMesh, rbox, cyl, torus, cylinderBetween, setPart } from '../utils.js';

function badgeTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(100, 90, 10, 128, 128, 140);
  g.addColorStop(0, '#4a3420'); g.addColorStop(1, '#1a120c');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(128, 128, 126, 0, 6.28); ctx.fill();
  ctx.strokeStyle = '#e2bf7c'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(128, 128, 114, 0, 6.28); ctx.stroke();
  ctx.strokeStyle = 'rgba(226,191,124,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(128, 128, 99, 0, 6.28); ctx.stroke();
  ctx.fillStyle = '#f0d59f';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'italic 700 86px Georgia, "Times New Roman", serif';
  ctx.fillText('61', 128, 118);
  ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#d9b77d';
  ctx.fillText('E 6 1  ·  L I R A', 128, 182);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const LEVER_REST = -1.02;
export const LEVER_BREW = -0.10;

export function createGroupHead(mats) {
  const g = new THREE.Group();
  g.name = 'group-head';
  const z = 1.66;

  // chrome mounting flange against the front panel
  addMesh(g, rbox(0.66, 0.74, 0.085, 0.085, 4), mats.chrome, { pos: [0, 2.04, 1.375] });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      addMesh(g, cyl(0.042, 0.042, 0.035, 6), mats.chrome, {
        pos: [sx * 0.235, 2.04 + sy * 0.27, 1.432], rot: [Math.PI / 2, 0, 0],
      });
    }
  }

  // main horizontal barrel (E61-style)
  addMesh(g, cyl(0.33, 0.33, 0.64, 56), mats.chrome, { pos: [0, 2.04, z], rot: [Math.PI / 2, 0, 0] });
  // rounded front dome
  addMesh(g, new THREE.SphereGeometry(0.33, 56, 28), mats.chrome, { pos: [0, 2.04, 1.976], scale: [1, 1, 0.36] });
  // decorative brass ring on the dome
  addMesh(g, torus(0.17, 0.016, 10, 56), mats.brassPolished, { pos: [0, 2.04, 2.088] });
  // front badge
  const badge = addMesh(g, new THREE.CircleGeometry(0.105, 40), new THREE.MeshStandardMaterial({
    map: badgeTexture(), roughness: 0.35, metalness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.08,
  }), { pos: [0, 2.04, 2.101], cast: false, receive: false });
  badge.material.map.colorSpace = THREE.SRGBColorSpace;

  // upper mushroom / neck
  addMesh(g, cyl(0.195, 0.21, 0.27, 48), mats.chrome, { pos: [0, 2.325, 1.62] });
  addMesh(g, cyl(0.215, 0.215, 0.055, 48), mats.chrome, { pos: [0, 2.468, 1.62] });
  addMesh(g, new THREE.SphereGeometry(0.075, 24, 14), mats.brassPolished, { pos: [0, 2.495, 1.62], scale: [1, 0.55, 1] });
  addMesh(g, torus(0.213, 0.018, 10, 56), mats.chrome, { pos: [0, 2.228, 1.62], rot: [Math.PI / 2, 0, 0] });

  // lower brew bell + locking collar + group gasket
  addMesh(g, cyl(0.30, 0.30, 0.24, 56), mats.chrome, { pos: [0, 1.86, z] });
  addMesh(g, cyl(0.345, 0.345, 0.09, 56), mats.chrome, { pos: [0, 1.775, z] });
  addMesh(g, torus(0.342, 0.016, 10, 64), mats.chrome, { pos: [0, 1.815, z], rot: [Math.PI / 2, 0, 0] });
  addMesh(g, torus(0.283, 0.026, 14, 64), mats.gasket, { pos: [0, 1.738, z], rot: [Math.PI / 2, 0, 0] });
  // small drain spout at front-bottom
  addMesh(g, cyl(0.032, 0.026, 0.13, 16), mats.chrome, { pos: [0, 1.80, 2.0], rot: [0.95, 0, 0] });

  // lever pivot hub on the right side
  addMesh(g, cyl(0.108, 0.108, 0.13, 36), mats.chrome, { pos: [0.365, 2.09, z], rot: [0, 0, Math.PI / 2] });
  addMesh(g, torus(0.108, 0.014, 10, 36), mats.brassPolished, { pos: [0.425, 2.09, z], rot: [0, Math.PI / 2, 0] });

  // lever group (pivots around X)
  const leverGroup = new THREE.Group();
  leverGroup.position.set(0.405, 2.09, z);
  // pivot cap
  addMesh(leverGroup, cyl(0.082, 0.082, 0.055, 32), mats.chrome, { pos: [0.03, 0, 0], rot: [0, 0, Math.PI / 2] });
  // arm
  addMesh(leverGroup, rbox(0.072, 0.62, 0.105, 0.032, 3), mats.chrome, { pos: [0, 0.345, 0] });
  // cam link
  addMesh(leverGroup, rbox(0.05, 0.24, 0.06, 0.022, 2), mats.chrome, { pos: [-0.055, 0.08, 0], rot: [0, 0, 0.42] });
  // ferrule
  addMesh(leverGroup, cyl(0.074, 0.08, 0.08, 28), mats.brassPolished, { pos: [0, 0.665, 0] });
  // wooden grip
  addMesh(leverGroup, new THREE.CapsuleGeometry(0.088, 0.25, 10, 28), mats.wood, { pos: [0, 0.83, 0] });
  // tiny brass tip
  addMesh(leverGroup, new THREE.SphereGeometry(0.028, 16, 10), mats.brassPolished, { pos: [0, 1.005, 0], scale: [1, 0.5, 1] });
  leverGroup.rotation.z = LEVER_REST;
  g.add(leverGroup);

  setPart(g, 'groupHead');
  // clicking the lever triggers the brew demo
  leverGroup.traverse((o) => { if (o.isMesh) o.userData.partId = 'lever'; });

  return {
    group: g,
    leverGroup,
    setLeverAngle: (a) => { leverGroup.rotation.z = a; },
  };
}

export function createPortafilter(mats) {
  const g = new THREE.Group();
  g.name = 'portafilter';
  const z = 1.66;

  // basket body
  addMesh(g, cyl(0.292, 0.245, 0.165, 56), mats.chrome, { pos: [0, 1.635, z] });
  // basket rim
  addMesh(g, torus(0.29, 0.025, 14, 64), mats.chrome, { pos: [0, 1.722, z], rot: [Math.PI / 2, 0, 0] });
  // inner lip
  addMesh(g, torus(0.263, 0.012, 10, 56), mats.chromeSoft, { pos: [0, 1.732, z], rot: [Math.PI / 2, 0, 0] });
  // locking ears
  addMesh(g, rbox(0.14, 0.05, 0.13, 0.022, 2), mats.chrome, { pos: [-0.31, 1.722, z] });
  addMesh(g, rbox(0.14, 0.05, 0.13, 0.022, 2), mats.chrome, { pos: [0.31, 1.722, z] });
  addMesh(g, rbox(0.13, 0.05, 0.12, 0.022, 2), mats.chrome, { pos: [0, 1.722, z - 0.30] });

  // tamped coffee puck
  addMesh(g, cyl(0.252, 0.245, 0.04, 48), mats.coffeeGrounds, { pos: [0, 1.708, z] });

  // lower bowl
  addMesh(g, new THREE.SphereGeometry(0.255, 40, 22), mats.chrome, { pos: [0, 1.55, z], scale: [1, 0.55, 1] });
  addMesh(g, cyl(0.14, 0.15, 0.10, 32), mats.chrome, { pos: [0, 1.45, z] });

  // spout manifold + dual spouts
  addMesh(g, rbox(0.23, 0.095, 0.15, 0.04, 3), mats.chrome, { pos: [0, 1.385, 1.675] });
  const spoutAnchors = [];
  for (const sx of [-1, 1]) {
    const a = new THREE.Vector3(sx * 0.072, 1.385, 1.68);
    const b = new THREE.Vector3(sx * 0.09, 1.295, 1.745);
    cylinderBetween(a, b, 0.05, 0.034, mats.chrome, 24, g);
    addMesh(g, torus(0.035, 0.009, 8, 24), mats.brassPolished, { pos: [sx * 0.088, 1.302, 1.74], rot: [Math.PI / 2 + 0.55, 0, 0] });
    const anchor = new THREE.Object3D();
    anchor.position.set(sx * 0.091, 1.288, 1.748);
    g.add(anchor);
    spoutAnchors.push(anchor);
  }

  // walnut handle aligned along +Z then rotated to the front-right
  const attach = new THREE.Vector3(0.03, 1.575, 1.83);
  const dir = new THREE.Vector3(0.34, -0.12, 0.93).normalize();
  const handle = new THREE.Group();
  handle.position.copy(attach);
  handle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);

  addMesh(handle, cyl(0.1, 0.105, 0.13, 32), mats.chrome, { pos: [0, 0, 0.03], rot: [Math.PI / 2, 0, 0] });
  addMesh(handle, cyl(0.082, 0.092, 0.17, 32), mats.chrome, { pos: [0, 0, 0.13], rot: [Math.PI / 2, 0, 0] });
  addMesh(handle, torus(0.096, 0.014, 10, 36), mats.brassPolished, { pos: [0, 0, 0.215] });
  addMesh(handle, new THREE.CapsuleGeometry(0.108, 0.5, 12, 32), mats.wood, { pos: [0, 0, 0.565], rot: [Math.PI / 2, 0, 0] });
  addMesh(handle, new THREE.SphereGeometry(0.035, 16, 10), mats.brassPolished, { pos: [0, 0, 0.918], scale: [1, 1, 0.55] });
  g.add(handle);

  setPart(g, 'portafilter');
  return { group: g, spoutAnchors };
}
