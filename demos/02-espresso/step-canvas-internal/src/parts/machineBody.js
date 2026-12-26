import * as THREE from 'three';
import { roundedBox, cylinder, torus, bolt, makePartGroup, anchor } from '../geometry.js';
import { createGauge, createDigitalDisplay, createNameplate } from './instruments.js';

export function createMachineBody(materials) {
  const root = makePartGroup('Machine body');
  const explodables = [];
  const anchors = {};
  const register = (object, offset, spin = null) => explodables.push({ object, offset: new THREE.Vector3(...offset), spin: spin ? new THREE.Vector3(...spin) : null });

  const base = roundedBox(4.34, .34, 3.22, .12, materials.darkSteel, 5);
  base.position.set(0, .47, 0);
  root.add(base);
  const baseTrim = roundedBox(4.2, .075, 3.1, .035, materials.chrome, 3);
  baseTrim.position.set(0, .665, 0);
  root.add(baseTrim);

  for (const x of [-1.63, 1.63]) {
    for (const z of [-1.08, 1.08]) {
      const foot = cylinder(.19, .22, .2, materials.rubber, 32);
      foot.position.set(x, .22, z);
      root.add(foot);
      const footRing = cylinder(.205, .205, .04, materials.chrome, 32);
      footRing.position.set(x, .33, z);
      root.add(footRing);
    }
  }

  // Internal chassis rails remain as the datum for the exploded assembly.
  for (const x of [-1.82, 1.82]) {
    const rail = roundedBox(.11, 3.62, .13, .025, materials.darkSteel, 2);
    rail.position.set(x, 2.57, -1.3);
    root.add(rail);
  }
  for (const y of [1.0, 4.25]) {
    const rail = roundedBox(3.72, .1, .12, .025, materials.darkSteel, 2);
    rail.position.set(0, y, -1.3);
    root.add(rail);
  }

  function sidePanel(side) {
    const group = makePartGroup(side > 0 ? 'Right side panel' : 'Left side panel', {
      title: side > 0 ? '右侧散热侧板' : '左侧机身侧板',
      copy: '圆角拉弯钢板包覆机身，纵向散热槽兼顾空气对流与安静运行。',
      material: '拉丝不锈钢', process: '圆角折弯 · 细纹拉丝',
    });
    const panel = roundedBox(.15, 3.73, 3.02, .07, materials.steel, 5);
    group.add(panel);
    const inset = roundedBox(.018, 3.34, 2.64, .06, materials.charcoal, 3);
    inset.position.x = side * .082;
    group.add(inset);
    const innerInset = roundedBox(.02, 3.22, 2.52, .055, materials.steel, 3);
    innerInset.position.x = side * .094;
    group.add(innerInset);
    const ventTemplate = roundedBox(.012, .042, 1.82, .014, materials.black, 2);
    const vents = new THREE.InstancedMesh(ventTemplate.geometry, materials.black, 11);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 11; i++) {
      dummy.position.set(side * .108, -1.12 + i * .215, -.04);
      dummy.scale.set(1, 1, 1 - Math.abs(i - 5) * .019);
      dummy.updateMatrix();
      vents.setMatrixAt(i, dummy.matrix);
    }
    vents.instanceMatrix.needsUpdate = true;
    vents.castShadow = false;
    group.add(vents);
    for (const y of [-1.62, 1.62]) {
      for (const z of [-1.25, 1.25]) {
        const screw = bolt(.028, materials.chrome);
        screw.rotation.z = side * Math.PI / 2;
        screw.position.set(side * .11, y, z);
        group.add(screw);
      }
    }
    group.position.set(side * 2.02, 2.58, 0);
    root.add(group);
    register(group, [side * 2.05, .08, -.15], [0, side * .04, 0]);
    return group;
  }
  const leftPanel = sidePanel(-1);
  const rightPanel = sidePanel(1);

  const backPanel = makePartGroup('Rear service panel', {
    title: '背部检修板', copy: '可拆卸背板为锅炉、泵与主板提供维护通道。', material: '喷砂钢板', process: '隐蔽式螺丝固定',
  });
  const back = roundedBox(4.02, 3.72, .14, .07, materials.charcoal, 5);
  backPanel.add(back);
  const bayLiner = roundedBox(3.56, 2.02, .065, .055, materials.charcoal, 4);
  bayLiner.position.set(0, -.43, 1.78);
  backPanel.add(bayLiner);
  for (const x of [-1.58, 1.58]) {
    const bracket = roundedBox(.055, 1.72, 1.7, .018, materials.darkSteel, 2);
    bracket.position.set(x, -.43, .91);
    backPanel.add(bracket);
  }
  for (let i = 0; i < 8; i++) {
    const vent = roundedBox(.08, 1.18, .015, .02, materials.black, 2);
    vent.position.set(-1.3 + i * .37, .45, -.078);
    backPanel.add(vent);
  }
  backPanel.position.set(0, 2.58, -1.48);
  root.add(backPanel);
  register(backPanel, [0, .15, -1.55], [.04, 0, 0]);

  const topCover = makePartGroup('Top cover', {
    title: '顶部温杯盖板', copy: '金属顶盖承托温杯架，并将水箱与锅炉热气导向背部。', material: '拉丝不锈钢', process: '卷边 · 圆角成形',
  });
  const top = roundedBox(4.16, .26, 3.14, .105, materials.steel, 6);
  topCover.add(top);
  const topInset = roundedBox(3.62, .025, 2.54, .08, materials.charcoal, 3);
  topInset.position.y = .142;
  topCover.add(topInset);
  const slitTemplate = roundedBox(.055, .012, .72, .015, materials.black, 2);
  const slits = new THREE.InstancedMesh(slitTemplate.geometry, materials.black, 12);
  const slitDummy = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    slitDummy.position.set(-1.35 + i * .245, .158, -.55);
    slitDummy.updateMatrix();
    slits.setMatrixAt(i, slitDummy.matrix);
  }
  slits.instanceMatrix.needsUpdate = true;
  slits.castShadow = false;
  topCover.add(slits);
  topCover.position.set(0, 4.57, 0);
  root.add(topCover);
  register(topCover, [0, 1.7, -.25], [0, 0, 0]);

  const frontHeader = makePartGroup('Instrument fascia', {
    title: '仪表与控制前面板', copy: '双压力表分别监看萃取与锅炉压力，PID 温屏保持冲煮稳定。',
    material: '喷砂面板 · 黄铜铭牌', process: '丝印 · 嵌入式仪表',
  });
  const header = roundedBox(4.04, 1.37, .24, .085, materials.steel, 5);
  frontHeader.add(header);
  const face = roundedBox(3.83, 1.16, .035, .06, materials.charcoal, 4);
  face.position.z = .135;
  frontHeader.add(face);

  const brewGauge = createGauge(.385, 'BREW');
  brewGauge.group.position.set(-.76, .1, .18);
  frontHeader.add(brewGauge.group);
  const boilerGauge = createGauge(.285, 'BOILER');
  boilerGauge.group.position.set(.27, .14, .18);
  frontHeader.add(boilerGauge.group);
  const display = createDigitalDisplay();
  display.scale.setScalar(.76);
  display.position.set(1.27, .16, .19);
  frontHeader.add(display);
  const plate = createNameplate();
  plate.scale.setScalar(.58);
  plate.position.set(-1.34, -.44, .18);
  frontHeader.add(plate);

  for (let i = 0; i < 3; i++) {
    const button = cylinder(.09, .09, .055, i === 0 ? materials.brass : materials.darkSteel, 32);
    button.rotation.x = Math.PI / 2;
    button.position.set(.95 + i * .29, -.39, .18);
    frontHeader.add(button);
    const light = cylinder(.028, .028, .058, new THREE.MeshStandardMaterial({
      color: i === 0 ? '#9aaf84' : '#6f7469', emissive: i === 0 ? '#526d42' : '#000000', emissiveIntensity: .65, roughness: .35,
    }), 20);
    light.rotation.x = Math.PI / 2;
    light.position.copy(button.position);
    light.position.z += .006;
    frontHeader.add(light);
  }
  const powerRing = torus(.105, .018, materials.brass, 8, 32);
  powerRing.position.set(1.73, -.39, .185);
  frontHeader.add(powerRing);
  const powerMark = roundedBox(.012, .065, .008, .003, materials.brass, 2);
  powerMark.position.set(1.73, -.365, .205);
  frontHeader.add(powerMark);

  frontHeader.position.set(0, 3.77, 1.48);
  root.add(frontHeader);
  register(frontHeader, [0, .42, 1.35], [-.03, 0, 0]);

  const lowerFascia = makePartGroup('Lower fascia', {
    title: '下部前面板', copy: '承托滴水盘并遮挡泵体，铭牌以微型螺丝固定。', material: '拉丝不锈钢', process: '平面精磨 · 螺丝紧固',
  });
  const lower = roundedBox(4.03, .82, .22, .075, materials.steel, 5);
  lowerFascia.add(lower);
  const lowerInset = roundedBox(3.66, .045, .025, .015, materials.charcoal, 2);
  lowerInset.position.set(0, -.31, .125);
  lowerFascia.add(lowerInset);
  lowerFascia.position.set(0, 1.08, 1.47);
  root.add(lowerFascia);
  register(lowerFascia, [0, -.18, 1.45], [0, 0, 0]);

  for (const x of [-1.92, 1.92]) {
    const pillar = roundedBox(.19, 1.54, .24, .055, materials.steel, 4);
    pillar.position.set(x, 2.38, 1.47);
    root.add(pillar);
    const seam = roundedBox(.025, 1.25, .012, .005, materials.black, 2);
    seam.position.set(x + (x > 0 ? -.102 : .102), 2.38, 1.6);
    root.add(seam);
  }

  anchors.header = anchor(frontHeader, [0, .25, .3]);
  anchors.side = anchor(rightPanel, [.2, .35, .2]);
  anchors.top = anchor(topCover, [0, .3, 0]);
  return { root, explodables, anchors, brewGauge, boilerGauge, frontHeader, topCover, leftPanel, rightPanel };
}
