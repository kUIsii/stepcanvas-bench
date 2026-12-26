import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DIM } from '../config.js';

function tagPart(obj, partId) {
  obj.traverse((c) => {
    if (c.isMesh) {
      c.userData.partId = partId;
      if (!c.material?.transparent) c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

function buildGauge(dialMat, mats, name) {
  const g = new THREE.Group();
  g.name = name;

  const r = 0.285;
  // Machined bezel outer housing cylinder (front cap strictly at z = +0.088, behind dial at +0.105!)
  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(r + 0.042, r + 0.048, 0.108, 48),
    mats.trim
  );
  housing.rotation.x = Math.PI / 2;
  housing.position.z = 0.034;
  g.add(housing);

  // Recessed hollow bezel sleeve wall surrounding dial cleanly (open front!)
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(r + 0.040, r + 0.040, 0.042, 48, 1, true),
    mats.trim
  );
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.z = 0.105;
  g.add(sleeve);

  // Polished inner chamfer ring framing dial face
  const bezelRing = new THREE.Mesh(
    new THREE.TorusGeometry(r + 0.022, 0.026, 16, 48),
    mats.chrome
  );
  bezelRing.position.z = 0.124;
  g.add(bezelRing);

  // Enamel printed dial face (fully exposed, crisp ticks & green/red zones!)
  const dial = new THREE.Mesh(new THREE.CircleGeometry(r + 0.008, 48), dialMat);
  dial.position.z = 0.105;
  dial.castShadow = false;
  dial.receiveShadow = false;
  g.add(dial);

  // Dynamic rotating needle pivot (zero = bottom-left 135° clockwise to 405°)
  const needlePivot = new THREE.Group();
  needlePivot.position.z = 0.116;

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.013, -0.055);
  bladeShape.lineTo(0.013, -0.055);
  bladeShape.lineTo(0.0045, r * 0.78);
  bladeShape.lineTo(0.0, r * 0.86);
  bladeShape.lineTo(-0.0045, r * 0.78);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.007, bevelEnabled: false });
  const blade = new THREE.Mesh(bladeGeo, mats.needle);
  blade.castShadow = false;
  needlePivot.add(blade);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.022, 20), mats.brassPolished);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.008;
  needlePivot.add(hub);
  g.add(needlePivot);

  // Domed high-clarity glass cover curving cleanly in front of needle
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(r + 0.018, 36, 16, 0, Math.PI * 2, 0, 0.42),
    mats.gaugeGlass
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.z = -0.132;
  lens.renderOrder = 4;
  lens.castShadow = false;
  g.add(lens);

  tagPart(g, 'gauges');
  return { group: g, needlePivot };
}

/**
 * Helper to convert normalized gauge value [0..max] to needlePivot.rotation.z.
 * Dial zero sits at 135° (CW from +X = canvas angle 135° => pointing bottom-left).
 * In Three.js plane where blade points +Y (angle 90°):
 *   +135° bottom-left = rotation.z = +3*PI/4 (+135° CCW from +Y is bottom-left!)
 *   +405° bottom-right = rotation.z = -3*PI/4 (-135° CW from +Y is bottom-right!)
 */
export function setGaugeNeedle(needlePivot, value, maxVal) {
  const t = Math.max(0, Math.min(1, value / maxVal));
  needlePivot.rotation.z = (Math.PI * 0.75) - t * (Math.PI * 1.5);
}

export function buildGaugesAndControls(mats) {
  const apronFaceZ = DIM.frontZ + 0.02;

  // Dual vintage pressure gauges
  const steamGauge = buildGauge(mats.steamDial, mats, 'steamGauge');
  steamGauge.group.position.set(-0.88, 2.74, apronFaceZ);
  setGaugeNeedle(steamGauge.needlePivot, 1.25, 3.0);

  const brewGauge = buildGauge(mats.brewDial, mats, 'brewGauge');
  brewGauge.group.position.set(0.88, 2.74, apronFaceZ);
  setGaugeNeedle(brewGauge.needlePivot, 0.0, 16.0);

  // Brand nameplate badge centered above E61 grouphead
  const brandBadge = new THREE.Group();
  brandBadge.name = 'brandBadge';
  const badgeFrame = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.32, 0.036, 3, 0.014), mats.trim);
  brandBadge.add(badgeFrame);
  const badgePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.285), mats.badgeFace);
  badgePlane.position.z = 0.020;
  brandBadge.add(badgePlane);
  brandBadge.position.set(0, 3.24, apronFaceZ + 0.012);
  tagPart(brandBadge, 'sidePanels');

  // Lower-left PID Digital OLED Controller Module
  const pidPanel = new THREE.Group();
  pidPanel.name = 'pidPanel';
  const pidBezel = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.38, 0.045, 3, 0.018), mats.trim);
  pidPanel.add(pidBezel);
  const pidScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.31), mats.pidScreen);
  pidScreen.position.z = 0.025;
  pidPanel.add(pidScreen);
  const pidGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.325), mats.gaugeGlass);
  pidGlass.position.z = 0.028;
  pidGlass.renderOrder = 3;
  pidPanel.add(pidGlass);

  // Two tiny tactile chrome adjustment buttons beneath PID
  for (const bx of [-0.14, 0.14]) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.04, 18), mats.chrome);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(bx, -0.25, 0.022);
    pidPanel.add(btn);
  }
  pidPanel.position.set(-0.90, 1.38, apronFaceZ + 0.012);
  tagPart(pidPanel, 'controlBox');

  // Lower-right Vintage Power Toggle Switch + Warm Amber Pilot Jewel Lamp
  const powerCluster = new THREE.Group();
  powerCluster.name = 'powerCluster';

  // Toggle hex plate & nut
  const swPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.025, 28), mats.trim);
  swPlate.rotation.x = Math.PI / 2;
  swPlate.position.set(-0.18, 0, 0.012);
  powerCluster.add(swPlate);
  const swNut = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.048, 6), mats.chrome);
  swNut.rotation.x = Math.PI / 2;
  swNut.position.set(-0.18, 0, 0.032);
  powerCluster.add(swNut);
  const swBat = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.15, 16), mats.chrome);
  swBat.position.set(-0.18, 0.04, 0.095);
  swBat.rotation.x = 0.65; // tilted UP = ON
  powerCluster.add(swBat);
  const swTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 16), mats.chrome);
  swTip.position.set(-0.18, 0.096, 0.14);
  powerCluster.add(swTip);

  // Pilot jewel bezel & glowing amber cabochon dome
  const lampBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.098, 0.038, 28), mats.trim);
  lampBezel.rotation.x = Math.PI / 2;
  lampBezel.position.set(0.18, 0, 0.018);
  powerCluster.add(lampBezel);
  const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 16), mats.pilotLamp);
  jewel.scale.set(1, 1, 0.62);
  jewel.position.set(0.18, 0, 0.036);
  jewel.castShadow = false;
  powerCluster.add(jewel);

  powerCluster.position.set(0.90, 1.38, apronFaceZ + 0.012);
  tagPart(powerCluster, 'controlBox');

  return {
    steamGauge: steamGauge.group,
    steamNeedle: steamGauge.needlePivot,
    brewGauge: brewGauge.group,
    brewNeedle: brewGauge.needlePivot,
    brandBadge,
    pidPanel,
    powerCluster,
  };
}
