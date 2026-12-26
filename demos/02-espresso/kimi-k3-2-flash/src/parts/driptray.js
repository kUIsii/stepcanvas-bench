import * as THREE from 'three';
import { rboxMesh, mesh, pipe } from './helpers.js';
import { createGlassCup } from './cup.js';

export function buildDripTray(mats, pitcher) {
  // 接水盒（沿导轨前拉）
  const dripTray = new THREE.Group();
  dripTray.name = 'dripTray';

  dripTray.add(rboxMesh(3.36, 0.05, 2.82, 0.015, mats.steelFine, 0, 0.365, 2.03));
  const front = rboxMesh(3.36, 0.54, 0.065, 0.025, mats.shellPaint, 0, 0.61, 3.415);
  front.userData.role = 'shell';
  dripTray.add(front);

  // 机身主铭牌置于滴水盘前脸正中（视线无遮挡）
  dripTray.add(rboxMesh(1.62, 0.37, 0.018, 0.008, mats.brass, 0, 0.61, 3.452));
  const npFace = mesh(new THREE.PlaneGeometry(1.56, 0.33), mats.nameplate, 0, 0.61, 3.463, false, true);
  dripTray.add(npFace);

  // 两侧与后侧立板（围成真实容水腔，非实心方块）
  for (const sx of [-1.66, 1.66]) {
    dripTray.add(rboxMesh(0.035, 0.50, 2.80, 0.01, mats.steelFine, sx, 0.59, 2.03));
  }
  dripTray.add(rboxMesh(3.30, 0.50, 0.035, 0.01, mats.steelFine, 0, 0.59, 0.64));

  // 内腔少量积水与深色底
  dripTray.add(mesh(new THREE.PlaneGeometry(3.24, 2.70), mats.darkMetal, 0, 0.395, 2.03).rotateX(-Math.PI / 2));
  const puddle = mesh(new THREE.PlaneGeometry(3.20, 2.66), mats.tankWater, 0, 0.41, 2.03, false, false);
  puddle.rotation.x = -Math.PI / 2;
  puddle.renderOrder = 1;
  dripTray.add(puddle);

  // 前拉镀铬把手
  const bar = pipe([[-0.78, 0.60, 3.49], [0, 0.60, 3.52], [0.78, 0.60, 3.49]], 0.032, mats.chrome, 24, 12);
  dripTray.add(bar);
  for (const sx of [-0.78, 0.78]) {
    const stand = mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.06, 16), mats.chrome, sx, 0.60, 3.465);
    stand.rotation.x = Math.PI / 2;
    dripTray.add(stand);
  }

  // 冲孔格栅组件（包含玻璃杯与拉花缸）
  const dripGrille = new THREE.Group();
  dripGrille.name = 'dripGrille';

  const frameMat = mats.chromeSoft;
  dripGrille.add(rboxMesh(3.38, 0.055, 0.055, 0.012, frameMat, 0, 0.865, 3.41));
  dripGrille.add(rboxMesh(3.38, 0.055, 0.055, 0.012, frameMat, 0, 0.865, 0.65));
  dripGrille.add(rboxMesh(0.055, 0.055, 2.82, 0.012, frameMat, -1.66, 0.865, 2.03));
  dripGrille.add(rboxMesh(0.055, 0.055, 2.82, 0.012, frameMat, 1.66, 0.865, 2.03));

  const grillePlane = mesh(new THREE.PlaneGeometry(3.26, 2.74), mats.grille, 0, 0.885, 2.03, true, true);
  grillePlane.rotation.x = -Math.PI / 2;
  dripGrille.add(grillePlane);

  // 萃取玻璃杯（正对双导流嘴下方：x=0, z=2.88）
  const glassCup = createGlassCup(mats);
  glassCup.group.position.set(0, 0.888, 2.88);
  dripGrille.add(glassCup.group);

  // 拉花缸放在右侧蒸汽喷嘴下方
  pitcher.position.set(1.26, 0.888, 2.80);
  pitcher.rotation.y = -0.65; // 鹰嘴朝前偏左，方便拉出花嘴角度
  dripGrille.add(pitcher);

  return { dripTray, dripGrille, glassCup };
}
