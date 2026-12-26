import * as THREE from 'three';
import { addMesh, lathe, torus, setPart } from '../utils.js';

export const CUP_BASE_Y = 0.607;
export const CUP_Z = 1.84;
export const CUP_MAX_FILL = 0.31;

function glassProfile() {
  return [
    [0.001, 0.0], [0.165, 0.0], [0.184, 0.012], [0.20, 0.062], [0.224, 0.20],
    [0.25, 0.38], [0.268, 0.452], [0.274, 0.472], [0.267, 0.477], [0.258, 0.462],
    [0.238, 0.378], [0.213, 0.20], [0.189, 0.066], [0.166, 0.043], [0.001, 0.042],
  ];
}

/** Transparent glass espresso cup with animated coffee / crema inside. */
export function createGlassCup(mats) {
  const g = new THREE.Group();
  g.name = 'glass-cup';
  g.position.set(0, CUP_BASE_Y, CUP_Z);

  // glass body
  const body = addMesh(g, lathe(glassProfile(), 64), mats.glass, { cast: true, receive: false });
  body.renderOrder = 2;

  // glass handle
  const handle = addMesh(g, torus(0.125, 0.026, 14, 40, Math.PI * 1.5), mats.glass, {
    pos: [0.305, 0.275, 0], rot: [0, 0, -Math.PI * 0.75],
  });
  handle.renderOrder = 2;

  // thin brass accent ring
  addMesh(g, torus(0.264, 0.006, 8, 64), mats.brassPolished, { pos: [0, 0.43, 0], rot: [Math.PI / 2, 0, 0] });

  // coffee liquid (unit height, scaled)
  const liquidGeo = new THREE.CylinderGeometry(0.226, 0.158, 1, 48, 1, false);
  liquidGeo.translate(0, 0.5, 0);
  const fillMesh = addMesh(g, liquidGeo, mats.coffee, { pos: [0, 0.045, 0], scale: [1, 0.001, 1], cast: false, receive: false });
  fillMesh.visible = false;

  // crema layer
  const cremaGeo = new THREE.CylinderGeometry(0.229, 0.229, 1, 48, 1, false);
  cremaGeo.translate(0, 0.5, 0);
  const cremaMesh = addMesh(g, cremaGeo, mats.crema, { pos: [0, 0.046, 0], scale: [1, 0.001, 1], cast: false, receive: false });
  cremaMesh.visible = false;

  // anchor at rim centre
  const rimAnchor = new THREE.Object3D();
  rimAnchor.position.set(0, 0.475, 0);
  g.add(rimAnchor);

  setPart(g, 'cup');

  function setFill(fill, cremaAmount) {
    const f = Math.max(0, Math.min(1, fill));
    const h = f * CUP_MAX_FILL;
    const c = Math.max(0, Math.min(1, cremaAmount)) * 0.032;
    fillMesh.visible = f > 0.003;
    cremaMesh.visible = f > 0.003;
    if (f > 0.003) {
      fillMesh.scale.set(1, Math.max(0.002, h), 1);
      cremaMesh.position.y = 0.045 + h - 0.001;
      cremaMesh.scale.set(1, Math.max(0.003, c), 1);
    }
  }

  function liquidSurfaceWorld(out = new THREE.Vector3()) {
    const fh = fillMesh.visible ? fillMesh.scale.y : 0;
    const ct = cremaMesh.visible ? cremaMesh.scale.y : 0;
    out.set(0, 0.045 + fh + ct, 0);
    return g.localToWorld(out);
  }

  function rimWorld(out = new THREE.Vector3()) {
    return rimAnchor.getWorldPosition(out);
  }

  return { group: g, setFill, liquidSurfaceWorld, rimWorld, rimAnchor, fillMesh, cremaMesh };
}

/** Porcelain espresso cup + saucer for the top warmer (local origin at base). */
export function createPorcelainCup(mats, { withSaucer = true } = {}) {
  const g = new THREE.Group();
  if (withSaucer) {
    const saucerProfile = [
      [0.001, 0.0], [0.19, 0.0], [0.285, 0.016], [0.33, 0.042], [0.328, 0.052],
      [0.292, 0.036], [0.19, 0.021], [0.12, 0.022], [0.001, 0.022],
    ];
    addMesh(g, lathe(saucerProfile, 56), mats.porcelain, { cast: true, receive: true });
  }
  const y0 = withSaucer ? 0.02 : 0.0;
  const cupProfile = [
    [0.001, y0], [0.135, y0], [0.155, y0 + 0.014], [0.192, y0 + 0.10], [0.232, y0 + 0.24],
    [0.252, y0 + 0.305], [0.258, y0 + 0.322], [0.247, y0 + 0.326], [0.238, y0 + 0.306],
    [0.218, y0 + 0.24], [0.178, y0 + 0.11], [0.142, y0 + 0.055], [0.001, y0 + 0.05],
  ];
  addMesh(g, lathe(cupProfile, 56), mats.porcelain, { cast: true, receive: true });
  // handle
  addMesh(g, torus(0.088, 0.024, 12, 32, Math.PI * 1.45), mats.porcelain, {
    pos: [0.255, y0 + 0.175, 0], rot: [0, 0, -Math.PI * 0.725],
  });
  // coffee surface inside (a warm dark espresso)
  addMesh(g, new THREE.CircleGeometry(0.228, 40), mats.coffee, {
    pos: [0, y0 + 0.285, 0], rot: [-Math.PI / 2, 0, 0], cast: false, receive: false,
  });
  // crema swirl disc on top, leaving a dark espresso ring around the edge
  addMesh(g, new THREE.CircleGeometry(0.168, 40), mats.crema, {
    pos: [0, y0 + 0.287, 0], rot: [-Math.PI / 2, 0, 0], cast: false, receive: false,
  });
  return g;
}

/** Small glass tumbler for the top warmer. */
export function createTumbler(mats) {
  const g = new THREE.Group();
  const profile = [
    [0.001, 0.0], [0.185, 0.0], [0.2, 0.012], [0.212, 0.08], [0.232, 0.30],
    [0.238, 0.375], [0.23, 0.38], [0.223, 0.30], [0.204, 0.085], [0.19, 0.032], [0.001, 0.03],
  ];
  addMesh(g, lathe(profile, 48), mats.glass, { cast: true, receive: false });
  // water inside
  const water = addMesh(g, lathe([[0.001, 0.04], [0.183, 0.04], [0.196, 0.10], [0.208, 0.225], [0.001, 0.225]], 40), mats.water, { cast: false, receive: false });
  water.renderOrder = 1;
  addMesh(g, new THREE.CircleGeometry(0.207, 36), mats.waterTop, { pos: [0, 0.228, 0], rot: [-Math.PI / 2, 0, 0], cast: false, receive: false });
  return g;
}
