import * as THREE from 'three';
import { cylinder, sphere, torus, lathe, tube, roundedBox, makePartGroup, anchor } from '../geometry.js';

export function createWands(materials, steamTexture) {
  const root = makePartGroup('Steam and hot water wands');
  const explodables = [];
  const register = (object, offset, spin = null) => explodables.push({ object, offset: new THREE.Vector3(...offset), spin: spin ? new THREE.Vector3(...spin) : null });

  function knob(material = materials.walnut) {
    const group = new THREE.Group();
    const base = cylinder(.15, .15, .08, materials.brass, 40);
    base.rotation.x = Math.PI / 2;
    group.add(base);
    const grip = lathe([[0,-.09],[.12,-.09],[.17,-.04],[.18,.06],[.15,.12],[.08,.15],[0,.15]], material, 48);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = .12;
    group.add(grip);
    const indicator = roundedBox(.018, .07, .012, .004, materials.brass, 2);
    indicator.position.set(0, .105, .27);
    group.add(indicator);
    return group;
  }

  const steamWand = makePartGroup('Steam wand', {
    title: '可弯折蒸汽棒',
    copy: '球关节允许调整喷嘴角度，防烫胶套与胡桃木旋钮共同隔绝高温。',
    material: '不锈钢 · 橡胶 · 胡桃木', process: '球头定位 · 弯管成形',
  });
  const steamKnob = knob();
  steamKnob.position.set(0, .59, .08);
  steamWand.add(steamKnob);
  const steamJoint = sphere(.11, materials.chrome, 32);
  steamWand.add(steamJoint);
  const steamPipe = tube([[0,0,0],[-.035,-.25,.02],[-.1,-.55,.12],[-.2,-.9,.27],[-.27,-1.13,.38]], .038, materials.chrome, 56, 12);
  steamWand.add(steamPipe);
  const sleeve = tube([[0,-.02,0],[-.035,-.22,.02],[-.075,-.4,.07]], .067, materials.rubber, 24, 12);
  steamWand.add(sleeve);
  const steamTip = lathe([[0,-.12],[.035,-.12],[.058,-.07],[.06,.07],[.045,.12],[0,.12]], materials.chrome, 32);
  steamTip.position.set(-.27, -1.18, .38);
  steamTip.rotation.z = -.2;
  steamWand.add(steamTip);
  for (const y of [-1.15, -1.21]) {
    const hole = cylinder(.009, .009, .122, materials.black, 8);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(-.27, y, .38);
    steamWand.add(hole);
  }
  const steamPlume = new THREE.Group();
  steamPlume.position.set(-.27, -1.5, .4);
  steamPlume.rotation.z = -.18;
  const plumeMaterials = [];
  for (let i = 0; i < 3; i++) {
    const material = new THREE.MeshBasicMaterial({
      map: steamTexture, color: '#f8fbf7', transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(.62, 1.05), material);
    plane.rotation.y = i * Math.PI / 3;
    plane.position.y = -.12;
    plane.castShadow = false;
    plane.receiveShadow = false;
    steamPlume.add(plane);
    plumeMaterials.push(material);
  }
  steamPlume.visible = false;
  steamWand.add(steamPlume);
  steamWand.position.set(-1.33, 2.62, 1.58);
  root.add(steamWand);
  register(steamWand, [-1.3, -.15, .75], [0, 0, .12]);

  const hotWater = makePartGroup('Hot water outlet', {
    title: '独立热水嘴', copy: '独立出液通道用于预热杯具或制作美式，黄铜阀体精确控制水流。',
    material: '镀铬铜 · 黄铜', process: '精车阀芯 · 镜面抛光',
  });
  const hotKnob = knob(materials.brass);
  hotKnob.scale.setScalar(.9);
  hotKnob.position.set(0, .59, .08);
  hotWater.add(hotKnob);
  hotWater.add(sphere(.1, materials.chrome, 28));
  const hotPipe = tube([[0,0,0],[.02,-.26,.05],[.08,-.55,.16],[.13,-.79,.24]], .034, materials.chrome, 42, 10);
  hotWater.add(hotPipe);
  const hotTip = cylinder(.052, .04, .16, materials.chrome, 28);
  hotTip.position.set(.13, -.86, .24);
  hotTip.rotation.z = .15;
  hotWater.add(hotTip);
  hotWater.position.set(1.33, 2.62, 1.58);
  root.add(hotWater);
  register(hotWater, [1.3, -.15, .75], [0, 0, -.12]);

  const anchors = {
    steam: anchor(steamWand, [-.25, -1.22, .39]),
    hotWater: anchor(hotWater, [.1, -.65, .2]),
    steamKnob: anchor(steamWand, [0, .62, .3]),
  };
  return { root, explodables, anchors, steamWand, hotWater, steamPlume, plumeMaterials };
}
