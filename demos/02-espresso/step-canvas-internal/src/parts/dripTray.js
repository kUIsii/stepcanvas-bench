import * as THREE from 'three';
import { roundedBox, cylinder, torus, lathe, makePartGroup, anchor } from '../geometry.js';

export function createDripTray(materials) {
  const root = makePartGroup('Drip tray assembly');
  const explodables = [];
  const tray = makePartGroup('Drip tray and cup', {
    title: '抽拉式滴水盘',
    copy: '一体冲孔不锈钢格栅快速排水，下方接水盒可整体抽出清洁。',
    material: '拉丝不锈钢 · 陶瓷', process: '激光冲孔 · 圆角拉伸',
  });
  const basin = roundedBox(3.42, .18, 1.34, .09, materials.darkSteel, 4);
  basin.position.set(0, .75, 1.47);
  tray.add(basin);
  const lip = roundedBox(3.47, .105, .08, .035, materials.chrome, 4);
  lip.position.set(0, .8, 2.11);
  tray.add(lip);
  const grate = roundedBox(3.12, .045, 1.05, .07, materials.steel, 4);
  grate.position.set(0, .868, 1.47);
  tray.add(grate);
  const holeTemplate = cylinder(.032, .032, .047, materials.black, 12);
  const grateHoles = new THREE.InstancedMesh(holeTemplate.geometry, materials.black, 52);
  const holeDummy = new THREE.Object3D();
  let holeIndex = 0;
  for (let ix = 0; ix < 13; ix++) {
    for (let iz = 0; iz < 4; iz++) {
      holeDummy.position.set(-1.35 + ix * .225, .87, 1.16 + iz * .205);
      holeDummy.updateMatrix();
      grateHoles.setMatrixAt(holeIndex++, holeDummy.matrix);
    }
  }
  grateHoles.instanceMatrix.needsUpdate = true;
  grateHoles.castShadow = false;
  tray.add(grateHoles);
  for (const x of [-1.49, 1.49]) {
    const runner = roundedBox(.07, .055, 1.12, .02, materials.chrome, 3);
    runner.position.set(x, .72, 1.47);
    tray.add(runner);
  }

  const saucer = cylinder(.53, .48, .035, materials.porcelain, 64);
  saucer.position.set(0, .905, 1.76);
  tray.add(saucer);
  const saucerRing = torus(.46, .018, materials.porcelain, 10, 64);
  saucerRing.rotation.x = Math.PI / 2;
  saucerRing.position.set(0, .927, 1.76);
  tray.add(saucerRing);

  const cup = makePartGroup('Espresso cup', {
    title: '厚壁浓缩杯', copy: '高温瓷胎保留香气，杯壁厚度减缓冷却； Crema 油脂在液面缓慢展开。',
    material: '高白瓷 · 咖啡油脂', process: '高温釉烧 · 手工抛光',
  });
  const cupBody = lathe([
    [0,0],[.22,0],[.255,.035],[.285,.13],[.33,.34],[.355,.43],[.35,.465],
    [.315,.465],[.305,.425],[.275,.16],[.225,.065],[0,.065],
  ], materials.porcelain, 72);
  cup.add(cupBody);
  const handle = torus(.175, .042, materials.porcelain, 14, 56);
  handle.position.set(.355, .27, 0);
  cup.add(handle);
  const coffeeSurface = cylinder(.292, .292, .012, materials.coffee, 64);
  coffeeSurface.position.y = .13;
  cup.add(coffeeSurface);
  const crema = cylinder(.291, .291, .009, materials.crema, 64);
  crema.position.y = .141;
  cup.add(crema);
  const cremaRim = torus(.278, .013, new THREE.MeshStandardMaterial({ color: '#d3a064', roughness: .76 }), 8, 64);
  cremaRim.rotation.x = Math.PI / 2;
  cremaRim.position.y = .147;
  cup.add(cremaRim);
  cup.position.set(0, .934, 1.76);
  tray.add(cup);
  root.add(tray);
  explodables.push({ object: tray, offset: new THREE.Vector3(0, -.16, 2.22), spin: new THREE.Vector3(0, 0, 0) });

  const anchors = { tray: anchor(tray, [1.2, .9, 1.65]), cup: anchor(cup, [0, .5, 0]) };
  return { root, explodables, anchors, tray, cup, coffeeSurface, crema, cremaRim };
}
