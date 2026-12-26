import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DIM } from '../config.js';

function tagPart(obj, partId) {
  obj.traverse((c) => {
    if (c.isMesh) {
      c.userData.partId = partId;
      c.castShadow = !c.material?.transparent;
      c.receiveShadow = true;
    }
  });
}

export function buildGroupheadAndPortafilter(mats) {
  const gz = DIM.groupZ; // 1.22
  const gy = DIM.groupHeadY; // 2.04

  // ---------------- E61 CHROME GROUPHEAD ----------------
  const grouphead = new THREE.Group();
  grouphead.name = 'grouphead';
  grouphead.position.set(0, gy, gz);

  // Heavy square mounting flange flush against front apron (apron outer face ~ Z=0.42 -> local Z=-0.80)
  const flange = new THREE.Mesh(
    new RoundedBoxGeometry(0.92, 0.96, 0.14, 4, 0.045),
    mats.chrome
  );
  flange.position.set(0, 0.44, -0.74);
  grouphead.add(flange);

  // 4 chrome mounting flange bolts
  const boltGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.045, 6);
  boltGeo.rotateX(Math.PI / 2);
  for (const bx of [-0.34, 0.34]) {
    for (const by of [0.10, 0.78]) {
      const bolt = new THREE.Mesh(boltGeo, mats.trim);
      bolt.position.set(bx, by, -0.66);
      grouphead.add(bolt);
    }
  }

  // Thermosiphon horizontal neck bridging apron to E61 cylindrical bell
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.80, 32), mats.chrome);
  neck.rotation.x = Math.PI / 2;
  neck.position.set(0, 0.56, -0.34);
  grouphead.add(neck);

  // Lower thermosiphon return bar
  const lowerNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.72, 24), mats.chrome);
  lowerNeck.rotation.x = Math.PI / 2;
  lowerNeck.position.set(0, 0.22, -0.36);
  grouphead.add(lowerNeck);

  // Classic sculpted E61 vertical main body (Lathe profile)
  const bellPts = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(0.415, 0.02),
    new THREE.Vector2(0.435, 0.06),
    new THREE.Vector2(0.435, 0.16),
    new THREE.Vector2(0.39, 0.21),
    new THREE.Vector2(0.335, 0.24),
    new THREE.Vector2(0.33, 0.42),
    new THREE.Vector2(0.37, 0.47),
    new THREE.Vector2(0.37, 0.55),
    new THREE.Vector2(0.30, 0.62),
    new THREE.Vector2(0.265, 0.80),
    new THREE.Vector2(0.22, 0.82),
    new THREE.Vector2(0.0, 0.82),
  ];
  const bell = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 48), mats.chrome);
  grouphead.add(bell);

  // Recessed bottom cavity & stainless shower screen
  const screen = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.015, 32), mats.brushedSteel);
  screen.position.y = 0.018;
  grouphead.add(screen);
  const screenScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 16), mats.chrome);
  screenScrew.position.y = 0.012;
  grouphead.add(screenScrew);

  // Black silicone grouphead gasket ring visible underneath lip
  const gasket = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.024, 12, 42), mats.rubber);
  gasket.rotation.x = Math.PI / 2;
  gasket.position.y = 0.01;
  grouphead.add(gasket);

  // Iconic lower E61 thermosiphon exhaust drain valve & vertical trumpet straight into drip tray grate!
  const valveBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.26, 20), mats.chrome);
  valveBlock.position.set(0, -0.02, -0.44);
  grouphead.add(valveBlock);
  // Trumpet shaft reaching from local y=-0.12 down to drip tray top (world y=1.00 -> local y=-1.04)
  const drainPts = [
    new THREE.Vector2(0.048, -0.14),
    new THREE.Vector2(0.048, -0.78),
    new THREE.Vector2(0.068, -0.94),
    new THREE.Vector2(0.095, -1.03),
    new THREE.Vector2(0.072, -1.03),
  ];
  const drainTube = new THREE.Mesh(new THREE.LatheGeometry(drainPts, 28), mats.chrome);
  drainTube.position.set(0, 0, -0.44);
  grouphead.add(drainTube);

  // Right-side E61 cam housing (brass hex nut + chrome barrel)
  const camBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.16, 24), mats.chrome);
  camBase.rotation.z = Math.PI / 2;
  camBase.position.set(0.36, 0.44, -0.04);
  grouphead.add(camBase);
  const camHex = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 6), mats.trim);
  camHex.rotation.z = Math.PI / 2;
  camHex.position.set(0.46, 0.44, -0.04);
  grouphead.add(camHex);

  // Rotating Mechanical Brew Lever Pivot Group
  const brewLeverPivot = new THREE.Group();
  brewLeverPivot.name = 'brewLeverPivot';
  brewLeverPivot.position.set(0.48, 0.44, -0.04);

  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.072, 20, 20), mats.chrome);
  brewLeverPivot.add(hub);

  // Angled chrome rod extending forward (+Z)
  const rodCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.04, 0, 0.22),
    new THREE.Vector3(0.05, 0, 0.48),
  ]);
  brewLeverPivot.add(new THREE.Mesh(new THREE.TubeGeometry(rodCurve, 16, 0.024, 14, false), mats.chrome));

  // Lathe-turned walnut teardrop lever handle
  const leverPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.052, 0.04),
    new THREE.Vector2(0.078, 0.16),
    new THREE.Vector2(0.092, 0.28),
    new THREE.Vector2(0.078, 0.36),
    new THREE.Vector2(0.042, 0.395),
    new THREE.Vector2(0.0, 0.405),
  ];
  const leverKnob = new THREE.Mesh(new THREE.LatheGeometry(leverPts, 28), mats.wood);
  leverKnob.rotation.x = Math.PI / 2;
  leverKnob.position.set(0.05, 0, 0.46);
  brewLeverPivot.add(leverKnob);

  // End brass finial on lever knob
  const leverCap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 16), mats.knobCap);
  leverCap.position.set(0.05, 0, 0.865);
  brewLeverPivot.add(leverCap);

  // Default idle angle: tilted down (+X rotation bends +Z downward!)
  brewLeverPivot.rotation.x = 0.62;
  grouphead.add(brewLeverPivot);

  tagPart(grouphead, 'grouphead');

  // Separate Explodable E61 Top Mushroom Hex Cap
  const groupMushroom = new THREE.Group();
  groupMushroom.name = 'groupMushroom';
  groupMushroom.position.set(0, gy + 0.82, gz);

  const mushHex = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 6), mats.chrome);
  mushHex.position.y = 0.04;
  groupMushroom.add(mushHex);
  const mushDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    mats.chrome
  );
  mushDome.scale.set(1, 0.65, 1);
  mushDome.position.y = 0.08;
  groupMushroom.add(mushDome);
  const mushNut = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.055, 6), mats.brassPolished);
  mushNut.position.y = 0.23;
  groupMushroom.add(mushNut);
  tagPart(groupMushroom, 'grouphead');

  // ---------------- DETACHABLE PORTAFILTER ----------------
  const portafilter = new THREE.Group();
  portafilter.name = 'portafilter';
  portafilter.position.set(0, gy - 0.02, gz);

  // Heavy forged chrome locking bowl head
  const pfPts = [
    new THREE.Vector2(0.0, -0.30),
    new THREE.Vector2(0.11, -0.30),
    new THREE.Vector2(0.22, -0.25),
    new THREE.Vector2(0.35, -0.16),
    new THREE.Vector2(0.375, -0.02),
    new THREE.Vector2(0.382, 0.02),
    new THREE.Vector2(0.335, 0.02),
    new THREE.Vector2(0.315, -0.12),
    new THREE.Vector2(0.20, -0.20),
    new THREE.Vector2(0.0, -0.22),
  ];
  const pfHead = new THREE.Mesh(new THREE.LatheGeometry(pfPts, 42), mats.chrome);
  portafilter.add(pfHead);

  // Side bayonet locking ears (seated neatly into E61 collar)
  const earGeo = new THREE.BoxGeometry(0.16, 0.048, 0.22);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, mats.chrome);
    ear.position.set(sx * 0.37, -0.02, 0);
    portafilter.add(ear);
  }

  // Dual-spout diverter underneath
  const spoutBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.06, 20), mats.chrome);
  spoutBase.position.y = -0.315;
  portafilter.add(spoutBase);
  for (const sx of [-1, 1]) {
    const sCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.33, 0),
      new THREE.Vector3(sx * 0.09, -0.355, 0),
      new THREE.Vector3(sx * 0.132, -0.415, 0),
      new THREE.Vector3(sx * 0.132, -0.455, 0),
    ]);
    const spoutTube = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 16, 0.028, 12, false), mats.chrome);
    portafilter.add(spoutTube);
  }

  // Angled chrome ferrule joining bowl to ergonomic walnut handle
  const handleRoot = new THREE.Group();
  handleRoot.position.set(0, -0.10, 0.365);
  handleRoot.rotation.x = -0.09; // gentle upward ergonomic tilt

  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.20, 28), mats.chrome);
  ferrule.rotation.x = Math.PI / 2;
  ferrule.position.z = 0.08;
  handleRoot.add(ferrule);

  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.015, 10, 28), mats.trim);
  collarRing.position.z = 0.18;
  handleRoot.add(collarRing);

  // Sculpted ergonomic walnut handle (LatheGeometry)
  const hPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.098, 0.0),
    new THREE.Vector2(0.115, 0.18),
    new THREE.Vector2(0.132, 0.42),
    new THREE.Vector2(0.155, 0.78),
    new THREE.Vector2(0.165, 1.06),
    new THREE.Vector2(0.152, 1.18),
    new THREE.Vector2(0.112, 1.24),
    new THREE.Vector2(0.0, 1.26),
  ];
  const walnutHandle = new THREE.Mesh(new THREE.LatheGeometry(hPts, 36), mats.wood);
  walnutHandle.rotation.x = Math.PI / 2;
  walnutHandle.position.z = 0.18;
  handleRoot.add(walnutHandle);

  // Polished end medallion cap
  const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.118, 0.028, 28), mats.knobCap);
  endCap.rotation.x = Math.PI / 2;
  endCap.position.z = 1.44;
  handleRoot.add(endCap);
  const endRing = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.012, 10, 28), mats.brassPolished);
  endRing.position.z = 1.44;
  handleRoot.add(endRing);

  portafilter.add(handleRoot);
  tagPart(portafilter, 'portafilter');

  // Separate Explodable Stainless Filter Basket (sits inside portafilter bowl)
  const filterBasket = new THREE.Group();
  filterBasket.name = 'filterBasket';
  filterBasket.position.set(0, gy - 0.02, gz);
  const basketPts = [
    new THREE.Vector2(0.0, -0.185),
    new THREE.Vector2(0.28, -0.185),
    new THREE.Vector2(0.30, -0.155),
    new THREE.Vector2(0.305, -0.025),
    new THREE.Vector2(0.352, -0.008),
    new THREE.Vector2(0.352, 0.008),
    new THREE.Vector2(0.292, 0.008),
    new THREE.Vector2(0.286, -0.15),
    new THREE.Vector2(0.0, -0.17),
  ];
  filterBasket.add(new THREE.Mesh(new THREE.LatheGeometry(basketPts, 36), mats.brushedSteel));
  tagPart(filterBasket, 'portafilter');

  // Separate Explodable Tamped Espresso Coffee Puck
  const coffeePuck = new THREE.Group();
  coffeePuck.name = 'coffeePuck';
  coffeePuck.position.set(0, gy - 0.02, gz);
  const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.275, 0.095, 36), mats.coffeePuck);
  puck.position.y = -0.095;
  coffeePuck.add(puck);
  tagPart(coffeePuck, 'portafilter');

  return {
    grouphead,
    groupMushroom,
    brewLeverPivot,
    portafilter,
    filterBasket,
    coffeePuck,
  };
}
