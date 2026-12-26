import * as THREE from 'three';
import { addMesh, rbox, cyl, sphere, setPart } from '../utils.js';
import { createPorcelainCup, createTumbler } from './cup.js';

/* ------------------------------------------------------------------ */
/*  Top cup warmer: tray, rail, porcelain cups, glass tumbler          */
/* ------------------------------------------------------------------ */
export function createWarmingRack(mats) {
  const g = new THREE.Group();
  g.name = 'warming-rack';

  // warming tray base + trim edge + silicone warming mat
  addMesh(g, rbox(2.98, 0.035, 1.88, 0.03, 3), mats.trim, { pos: [0, 3.112, 0.20] });
  addMesh(g, rbox(2.94, 0.06, 1.84, 0.04, 4), mats.sideInset, { pos: [0, 3.14, 0.20] });
  addMesh(g, rbox(2.68, 0.024, 1.58, 0.06, 3), mats.charcoal, { pos: [0, 3.176, 0.20] });

  // rail geometry
  const railY = 3.64;
  const xEdge = 1.41, zFront = 1.09, zBack = -0.69;
  const barR = 0.031;
  // top rails
  addMesh(g, cyl(barR, barR, xEdge * 2, 18), mats.trim, { pos: [0, railY, zFront], rot: [0, 0, Math.PI / 2] });
  addMesh(g, cyl(barR, barR, xEdge * 2, 18), mats.trim, { pos: [0, railY, zBack], rot: [0, 0, Math.PI / 2] });
  addMesh(g, cyl(barR, barR, zFront - zBack, 18), mats.trim, { pos: [-xEdge, railY, (zFront + zBack) / 2], rot: [Math.PI / 2, 0, 0] });
  addMesh(g, cyl(barR, barR, zFront - zBack, 18), mats.trim, { pos: [xEdge, railY, (zFront + zBack) / 2], rot: [Math.PI / 2, 0, 0] });

  // corner joints + finials
  for (const sx of [-1, 1]) {
    for (const sz of [zFront, zBack]) {
      addMesh(g, sphere(0.045, 20, 14), mats.trim, { pos: [sx * xEdge, railY, sz] });
    }
  }

  // posts
  const postH = railY - 3.17;
  for (const sx of [-1, 1]) {
    for (const sz of [zFront, zBack]) {
      addMesh(g, cyl(0.027, 0.027, postH, 16), mats.trim, { pos: [sx * xEdge, 3.17 + postH / 2, sz] });
    }
    addMesh(g, cyl(0.024, 0.024, postH, 16), mats.trim, { pos: [sx * xEdge, 3.17 + postH / 2, 0.20] });
  }
  for (const sz of [zFront, zBack]) {
    addMesh(g, cyl(0.024, 0.024, postH, 16), mats.trim, { pos: [0, 3.17 + postH / 2, sz] });
  }

  // small center loop handle on the front rail
  addMesh(g, new THREE.TorusGeometry(0.085, 0.022, 10, 28, Math.PI), mats.trim, {
    pos: [0, railY + 0.02, zFront + 0.02], rot: [0, 0, Math.PI],
  });

  // cups on the warming surface
  const cupA = createPorcelainCup(mats, { withSaucer: true });
  cupA.position.set(-0.74, 3.19, 0.60);
  cupA.rotation.y = 0.45;
  cupA.scale.setScalar(1.04);
  g.add(cupA);

  const cupB = createPorcelainCup(mats, { withSaucer: true });
  cupB.position.set(0.56, 3.19, 0.60);
  cupB.rotation.y = 2.35;
  cupB.scale.setScalar(1.0);
  g.add(cupB);

  const cupC = createPorcelainCup(mats, { withSaucer: true });
  cupC.position.set(0.99, 3.19, -0.14);
  cupC.rotation.y = 1.15;
  cupC.scale.setScalar(0.88);
  g.add(cupC);

  const tumbler = createTumbler(mats);
  tumbler.position.set(-0.52, 3.19, -0.14);
  tumbler.rotation.y = 0.3;
  tumbler.scale.setScalar(0.86);
  g.add(tumbler);

  return setPart(g, 'warmingRack');
}

/* ------------------------------------------------------------------ */
/*  Translucent top-rear water reservoir with visible water level      */
/* ------------------------------------------------------------------ */
export function createWaterTank(mats) {
  const g = new THREE.Group();
  g.name = 'water-tank';

  const zc = -1.04;
  const width = 1.86, depth = 0.44;
  const bottomY = 3.16, height = 1.06, topY = bottomY + height;

  // base collar sitting on the top cover
  addMesh(g, rbox(1.96, 0.055, 0.54, 0.025, 3), mats.trim, { pos: [0, 3.13, zc] });

  // glass walls (thin panels)
  const panelOpts = { cast: false, receive: false };
  addMesh(g, rbox(width, height, 0.028, 0.012, 2), mats.glass, { pos: [0, bottomY + height / 2, zc + depth / 2], ...panelOpts });
  addMesh(g, rbox(width, height, 0.028, 0.012, 2), mats.glass, { pos: [0, bottomY + height / 2, zc - depth / 2], ...panelOpts });
  addMesh(g, rbox(0.028, height, depth - 0.03, 0.012, 2), mats.glass, { pos: [-width / 2 + 0.014, bottomY + height / 2, zc], ...panelOpts });
  addMesh(g, rbox(0.028, height, depth - 0.03, 0.012, 2), mats.glass, { pos: [width / 2 - 0.014, bottomY + height / 2, zc], ...panelOpts });
  addMesh(g, rbox(width - 0.03, 0.028, depth - 0.03, 0.012, 2), mats.glass, { pos: [0, bottomY + 0.014, zc], ...panelOpts });

  // corner frame trims at the bottom of the glass
  addMesh(g, rbox(width + 0.025, 0.035, 0.045, 0.012, 2), mats.trim, { pos: [0, bottomY + 0.02, zc + depth / 2] });
  addMesh(g, rbox(width + 0.025, 0.035, 0.045, 0.012, 2), mats.trim, { pos: [0, bottomY + 0.02, zc - depth / 2] });

  // thick glass corner edges + top rim make the tank silhouette readable
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(g, rbox(0.034, height + 0.01, 0.034, 0.012, 2), mats.glassEdge, {
        pos: [sx * (width / 2 - 0.008), bottomY + height / 2, zc + sz * (depth / 2 - 0.008)], ...panelOpts,
      });
    }
    addMesh(g, rbox(0.036, 0.03, depth, 0.012, 2), mats.glassEdge, {
      pos: [sx * (width / 2 - 0.008), topY, zc], ...panelOpts,
    });
  }
  for (const sz of [-1, 1]) {
    addMesh(g, rbox(width, 0.03, 0.036, 0.012, 2), mats.glassEdge, {
      pos: [0, topY, zc + sz * (depth / 2 - 0.008)], ...panelOpts,
    });
  }

  // water volume (about 70% full)
  const waterH = 0.74;
  const water = addMesh(g, rbox(width - 0.06, waterH, depth - 0.06, 0.035, 3), mats.water, {
    pos: [0, bottomY + 0.032 + waterH / 2, zc], cast: false, receive: false, renderOrder: 1,
  });
  water.name = 'tank-water';
  addMesh(g, rbox(width - 0.085, 0.014, depth - 0.085, 0.05, 2), mats.waterTop, {
    pos: [0, bottomY + 0.032 + waterH, zc], cast: false, receive: false, renderOrder: 3,
  });
  // a few tiny bubbles caught in the reservoir
  const bubbles = [
    [-0.66, 0.50, 0.12, 0.022], [-0.58, 0.60, -0.02, 0.014], [-0.72, 0.38, 0.06, 0.018],
    [0.42, 0.55, 0.10, 0.02], [0.55, 0.42, -0.05, 0.016], [0.33, 0.34, 0.08, 0.013],
    [0.02, 0.58, -0.06, 0.024], [-0.08, 0.44, 0.10, 0.014], [0.74, 0.52, 0.02, 0.017],
  ];
  for (const [bx, by, bz, br] of bubbles) {
    addMesh(g, new THREE.SphereGeometry(br, 12, 8), mats.glassEdge, {
      pos: [bx, bottomY + by, zc + bz], cast: false, receive: false, renderOrder: 2,
    });
  }

  // printed water-level decal on the front glass
  addMesh(g, new THREE.PlaneGeometry(0.21, 0.42), mats.waterLabel, {
    pos: [-0.78, 3.68, zc + depth / 2 + 0.017], cast: false, receive: false, renderOrder: 4,
  });

  // chrome lift tab on the front glass
  addMesh(g, rbox(0.34, 0.04, 0.065, 0.02, 2), mats.trim, { pos: [0.25, topY - 0.085, zc + depth / 2 + 0.04] });
  addMesh(g, rbox(0.06, 0.06, 0.05, 0.02, 2), mats.trim, { pos: [0.10, topY - 0.085, zc + depth / 2 + 0.022] });
  addMesh(g, rbox(0.06, 0.06, 0.05, 0.02, 2), mats.trim, { pos: [0.40, topY - 0.085, zc + depth / 2 + 0.022] });

  // outlet fitting + short feed tube at the base
  addMesh(g, cyl(0.06, 0.06, 0.08, 24), mats.brassPolished, { pos: [0.52, 3.26, zc + depth / 2 + 0.05], rot: [Math.PI / 2, 0, 0] });
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.52, 3.26, zc + depth / 2 + 0.09),
    new THREE.Vector3(0.52, 3.24, zc + depth / 2 + 0.20),
    new THREE.Vector3(0.52, 3.17, zc + depth / 2 + 0.25),
    new THREE.Vector3(0.52, 3.11, zc + depth / 2 + 0.23),
  ]);
  addMesh(g, new THREE.TubeGeometry(curve, 24, 0.028, 12, false), mats.glass, { cast: false, receive: false });

  // small brass lid / breather on top back edge
  addMesh(g, cyl(0.055, 0.065, 0.035, 24), mats.brassPolished, { pos: [-0.72, topY + 0.005, zc - depth / 2 + 0.06] });

  return setPart(g, 'waterTank');
}
