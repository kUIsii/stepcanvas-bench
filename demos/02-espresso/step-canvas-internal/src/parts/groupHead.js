import * as THREE from 'three';
import { roundedBox, cylinder, sphere, torus, lathe, tube, makePartGroup, anchor } from '../geometry.js';

export function createGroupHead(materials) {
  const root = makePartGroup('E61 brewing assembly');
  const explodables = [];
  const register = (object, offset, spin = null) => explodables.push({ object, offset: new THREE.Vector3(...offset), spin: spin ? new THREE.Vector3(...spin) : null });

  const groupHead = makePartGroup('E61 group head', {
    title: 'E61 热虹吸冲煮头',
    copy: '经典凸轮拨杆结构，厚重镀铬铸件利用热虹吸维持冲煮头温度，密封圈锁紧手柄。',
    material: '镀铬黄铜 · 食品级密封圈', process: '砂铸 · 手工抛光 ·  E61 凸轮',
  });
  const body = lathe([
    [0, -.51], [.3, -.51], [.43, -.47], [.53, -.35], [.58, -.17], [.585, .04],
    [.55, .22], [.45, .37], [.34, .45], [.23, .48], [0, .48],
  ], materials.chrome, 80);
  groupHead.add(body);
  const collar = cylinder(.36, .4, .25, materials.darkSteel, 64);
  collar.position.set(0, .49, -.09);
  groupHead.add(collar);
  const collarRing = torus(.37, .028, materials.chrome, 10, 64);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.set(0, .57, -.09);
  groupHead.add(collarRing);
  const lowerRing = torus(.48, .027, materials.chrome, 10, 72);
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = -.43;
  groupHead.add(lowerRing);
  const gasket = torus(.407, .035, materials.rubber, 12, 64);
  gasket.rotation.x = Math.PI / 2;
  gasket.position.y = -.515;
  groupHead.add(gasket);
  const shower = cylinder(.355, .355, .035, materials.darkSteel, 64);
  shower.position.y = -.535;
  groupHead.add(shower);
  const holeTemplate = cylinder(.008, .008, .037, materials.black, 8);
  const showerHoles = new THREE.InstancedMesh(holeTemplate.geometry, materials.black, 36);
  const holeDummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    const a = i * 2.399963;
    const r = .29 * Math.sqrt(i / 36);
    holeDummy.position.set(Math.cos(a) * r, -.538, Math.sin(a) * r);
    holeDummy.updateMatrix();
    showerHoles.setMatrixAt(i, holeDummy.matrix);
  }
  showerHoles.instanceMatrix.needsUpdate = true;
  showerHoles.castShadow = false;
  groupHead.add(showerHoles);
  const frontBadge = roundedBox(.19, .065, .025, .018, materials.brass, 3);
  frontBadge.position.set(0, .13, .579);
  groupHead.add(frontBadge);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(.59, .11, .03);
  const pivot = sphere(.095, materials.chrome, 32);
  leverPivot.add(pivot);
  const leverShaft = tube([[0,0,0],[.08,.22,.015],[.14,.47,.03],[.12,.66,.04]], .032, materials.chrome, 30, 10);
  leverPivot.add(leverShaft);
  const leverKnob = lathe([[0,-.1],[.07,-.1],[.1,-.05],[.105,.08],[.07,.14],[0,.15]], materials.walnut, 40);
  leverKnob.position.set(.12, .76, .04);
  leverKnob.rotation.z = -.18;
  leverPivot.add(leverKnob);
  const leverCollar = cylinder(.075, .075, .08, materials.brass, 32);
  leverCollar.position.set(.12, .64, .04);
  leverPivot.add(leverCollar);
  leverPivot.rotation.z = -.25;
  groupHead.add(leverPivot);

  groupHead.position.set(0, 2.64, 1.5);
  root.add(groupHead);
  register(groupHead, [0, -.02, 1.62], [0, 0, 0]);

  const portafilter = makePartGroup('Portafilter', {
    title: '58 mm 可拆式手柄',
    copy: '双耳卡扣锁紧冲煮头，双嘴分流导出浓缩；胡桃木握柄以螺纹与金属柄头连接。',
    material: '镀铬铜 · 胡桃木', process: '车削 · 木纹清漆 · 双嘴抛光',
  });
  const basket = lathe([[0,-.18],[.29,-.18],[.37,-.13],[.405,-.04],[.405,.12],[.36,.18],[0,.18]], materials.chrome, 64);
  portafilter.add(basket);
  const basketRim = torus(.395, .022, materials.chrome, 10, 64);
  basketRim.rotation.x = Math.PI / 2;
  basketRim.position.y = .13;
  portafilter.add(basketRim);
  const coffeeBed = cylinder(.345, .345, .025, materials.coffee, 48);
  coffeeBed.position.y = .125;
  portafilter.add(coffeeBed);
  for (const x of [-.49, .49]) {
    const ear = roundedBox(.23, .105, .18, .035, materials.chrome, 3);
    ear.position.set(x, .09, 0);
    portafilter.add(ear);
    const earInset = roundedBox(.11, .045, .185, .018, materials.darkSteel, 2);
    earInset.position.set(x, .105, 0);
    portafilter.add(earInset);
  }
  const handleNeck = cylinder(.105, .13, .24, materials.chrome, 40);
  handleNeck.rotation.x = Math.PI / 2;
  handleNeck.position.set(0, -.035, .35);
  portafilter.add(handleNeck);
  const handle = lathe([[0,-.58],[.075,-.58],[.115,-.48],[.135,-.28],[.14,.05],[.12,.28],[.09,.42],[0,.44]], materials.walnut, 56);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, -.035, .96);
  portafilter.add(handle);
  const handleRing = cylinder(.102, .102, .045, materials.brass, 40);
  handleRing.rotation.x = Math.PI / 2;
  handleRing.position.set(0, -.035, .49);
  portafilter.add(handleRing);
  for (const x of [-.13, .13]) {
    const spout = tube([[x,-.12,.02],[x * 1.25,-.22,.02],[x * 1.25,-.32,.055]], .038, materials.chrome, 18, 10);
    portafilter.add(spout);
    const tip = cylinder(.031, .025, .05, materials.darkSteel, 20);
    tip.position.set(x * 1.25, -.34, .055);
    portafilter.add(tip);
  }
  portafilter.position.set(0, 2.075, 1.69);
  portafilter.rotation.y = -.1;
  root.add(portafilter);
  register(portafilter, [.18, -.36, 2.52], [-.12, -.08, -.04]);

  const streamGroup = new THREE.Group();
  streamGroup.name = 'Coffee streams';
  const streamMaterial = new THREE.MeshStandardMaterial({
    color: '#3b1a0c', roughness: .2, metalness: 0,
    transparent: true, opacity: .92,
  });
  const streams = [];
  for (const x of [-.155, .155]) {
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(.014, .023, 1, 12), streamMaterial);
    stream.position.set(x, 1.49, 1.755);
    stream.scale.y = .48;
    stream.castShadow = false;
    streamGroup.add(stream);
    streams.push(stream);
  }
  streamGroup.visible = false;
  root.add(streamGroup);

  const anchors = { group: anchor(groupHead, [.25, .2, .5]), handle: anchor(portafilter, [0, .1, .9]) };
  return { root, explodables, anchors, leverPivot, groupHead, portafilter, streamGroup, streams };
}
