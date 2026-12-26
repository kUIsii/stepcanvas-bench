import * as THREE from 'three';
import { roundedBox, cylinder, torus, lathe, tube, makePartGroup, anchor, makeTextTexture } from '../geometry.js';

export function createTankAndRack(materials) {
  const root = makePartGroup('Water tank and cup warmer');
  const explodables = [];
  const register = (object, offset, spin = null) => explodables.push({ object, offset: new THREE.Vector3(...offset), spin: spin ? new THREE.Vector3(...spin) : null });

  const tank = makePartGroup('Water tank', {
    title: '半透明抽拉水箱', copy: '背部高位水箱利用重力预润水路，透明刻度方便随时检查水量。',
    material: '高透 Tritan · 饮用水', process: '注塑 · 无铅密封 · 液位刻度',
  });
  const shell = roundedBox(3.42, .9, 1.03, .12, materials.glass, 6);
  tank.add(shell);
  const water = roundedBox(3.2, .59, .84, .09, materials.water, 5);
  water.position.y = -.105;
  tank.add(water);
  const waterLine = roundedBox(3.12, .012, .78, .04, new THREE.MeshStandardMaterial({
    color: '#b9d8d3', transparent: true, opacity: .42, roughness: .04, metalness: 0, depthWrite: false,
  }), 4);
  waterLine.position.y = .195;
  tank.add(waterLine);
  const lid = roundedBox(3.5, .095, 1.1, .07, materials.charcoal, 5);
  lid.position.y = .49;
  tank.add(lid);
  const lidInset = roundedBox(2.9, .018, .68, .06, materials.darkSteel, 3);
  lidInset.position.y = .544;
  tank.add(lidInset);
  const handle = tube([[-.55,.55,0],[-.5,.68,0],[.5,.68,0],[.55,.55,0]], .045, materials.chrome, 36, 10);
  tank.add(handle);
  for (let i = 0; i < 5; i++) {
    const mark = roundedBox(i === 4 ? .24 : .14, .012, .008, .002, materials.darkSteel, 1);
    mark.position.set(-1.37, -.28 + i * .14, .522);
    tank.add(mark);
  }
  const levelTexture = makeTextTexture(256, 512, (ctx) => {
    ctx.clearRect(0, 0, 256, 512);
    ctx.fillStyle = '#5e6b67'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.font = '600 28px Segoe UI'; ctx.fillText('MAX', 104, 42);
    ctx.font = '22px Segoe UI'; ctx.fillText('1.5 L', 104, 458);
  });
  const levelLabel = new THREE.Mesh(new THREE.PlaneGeometry(.25, .5), new THREE.MeshBasicMaterial({ map: levelTexture, transparent: true, depthWrite: false }));
  levelLabel.position.set(-1.38, .02, .526);
  tank.add(levelLabel);
  tank.position.set(0, 4.74, -.87);
  root.add(tank);
  register(tank, [1.65, 1.05, -.72], [0, .04, -.03]);

  const rack = makePartGroup('Cup warming rack', {
    title: '顶部温杯架', copy: '开放式金属护栏利用锅炉余热预热杯具，细管结构不遮挡内部机械。',
    material: '镀铬不锈钢 · 瓷杯 · 玻璃', process: '连续弯管 · 镜面抛光',
  });
  for (const x of [-1.68, 1.68]) {
    for (const z of [-1.08, 1.08]) {
      const post = cylinder(.027, .027, .56, materials.chrome, 20);
      post.position.set(x, 4.98, z);
      rack.add(post);
    }
  }
  for (const z of [-1.08, 1.08]) {
    rack.add(tube([[-1.7,5.25,z],[-1.55,5.31,z],[1.55,5.31,z],[1.7,5.25,z]], .031, materials.chrome, 44, 9));
  }
  for (const x of [-1.68, 1.68]) {
    rack.add(tube([[x,5.25,-1.1],[x,5.31,-.95],[x,5.31,.95],[x,5.25,1.1]], .031, materials.chrome, 36, 9));
  }
  const rodTemplate = tube([[0,0,-1.02],[0,0,1.02]], .012, materials.chrome, 4, 6);
  const rods = new THREE.InstancedMesh(rodTemplate.geometry, materials.chrome, 11);
  const rodDummy = new THREE.Object3D();
  for (let i = 0; i < 11; i++) {
    rodDummy.position.set(-1.45 + i * .29, 5.29, 0);
    rodDummy.updateMatrix();
    rods.setMatrixAt(i, rodDummy.matrix);
  }
  rods.instanceMatrix.needsUpdate = true;
  rods.castShadow = false;
  rack.add(rods);

  const warmCup = new THREE.Group();
  const warmCupBody = lathe([[0,0],[.19,0],[.24,.05],[.28,.31],[.27,.35],[.23,.35],[.21,.08],[0,.07]], materials.porcelain, 56);
  warmCup.add(warmCupBody);
  const warmHandle = torus(.13, .032, materials.porcelain, 10, 40);
  warmHandle.position.set(.27, .2, 0);
  warmCup.add(warmHandle);
  warmCup.position.set(-.72, 5.3, -.08);
  rack.add(warmCup);

  const glassCup = new THREE.Group();
  const glassBody = lathe([[0,0],[.2,0],[.24,.06],[.28,.38],[.265,.43],[.235,.43],[.22,.09],[0,.08]], materials.glass, 56);
  glassCup.add(glassBody);
  const glassBase = cylinder(.2, .2, .025, materials.glass, 40);
  glassBase.position.y = .02;
  glassCup.add(glassBase);
  glassCup.position.set(.72, 5.3, -.15);
  rack.add(glassCup);
  root.add(rack);
  register(rack, [0, 2.0, -.1], [0, 0, 0]);

  const anchors = { tank: anchor(tank, [1.4,.25,.45]), rack: anchor(rack,[-.5,5.35,.4]) };
  return { root, explodables, anchors, tank, rack };
}
