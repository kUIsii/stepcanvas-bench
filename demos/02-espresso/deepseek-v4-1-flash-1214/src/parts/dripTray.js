import * as THREE from 'three';
import { addMesh, rbox, setPart } from '../utils.js';

/** Pull-out drip tray housing + collector basin + water box. */
export function createDripTray(mats) {
  const g = new THREE.Group();
  g.name = 'drip-tray';

  // bottom slab
  addMesh(g, rbox(3.06, 0.10, 1.28, 0.04, 3), mats.steelDark, { pos: [0, 0.09, 2.0] });
  // four outer walls (hollow basin)
  addMesh(g, rbox(3.06, 0.42, 0.08, 0.035, 3), mats.body, { pos: [0, 0.34, 2.60] });
  addMesh(g, rbox(3.06, 0.42, 0.08, 0.035, 3), mats.body, { pos: [0, 0.34, 1.40] });
  addMesh(g, rbox(0.08, 0.42, 1.20, 0.035, 3), mats.body, { pos: [-1.49, 0.34, 2.0] });
  addMesh(g, rbox(0.08, 0.42, 1.20, 0.035, 3), mats.body, { pos: [1.49, 0.34, 2.0] });

  // trim along the top rim of the housing
  addMesh(g, rbox(3.08, 0.03, 0.06, 0.012, 2), mats.trim, { pos: [0, 0.55, 2.61] });
  addMesh(g, rbox(3.08, 0.03, 0.06, 0.012, 2), mats.trim, { pos: [0, 0.55, 1.39] });
  addMesh(g, rbox(0.06, 0.03, 1.22, 0.012, 2), mats.trim, { pos: [-1.505, 0.55, 2.0] });
  addMesh(g, rbox(0.06, 0.03, 1.22, 0.012, 2), mats.trim, { pos: [1.505, 0.55, 2.0] });

  // inner dark basin
  addMesh(g, rbox(2.86, 0.045, 1.06, 0.025, 2), mats.screenBezel, { pos: [0, 0.152, 2.0] });
  // removable water collector box
  addMesh(g, rbox(2.74, 0.125, 0.94, 0.04, 3), mats.charcoal, { pos: [0, 0.225, 2.0] });
  addMesh(g, rbox(2.62, 0.014, 0.82, 0.05, 2), mats.waterTop, { pos: [0, 0.288, 2.0], cast: false, receive: false });

  // front handle lip + grip
  addMesh(g, rbox(0.78, 0.055, 0.045, 0.02, 2), mats.trim, { pos: [0, 0.435, 2.642] });
  addMesh(g, rbox(0.60, 0.022, 0.02, 0.01, 1), mats.rubber, { pos: [0, 0.435, 2.665] });

  // rubber pads touching the tabletop
  for (const sx of [-1, 1]) {
    addMesh(g, rbox(0.86, 0.04, 0.14, 0.015, 2), mats.rubber, { pos: [sx * 0.86, 0.02, 2.50] });
  }

  return setPart(g, 'dripTray');
}

/** Removable perforated stainless grate resting on the drip tray. */
export function createTrayGrate(mats) {
  const g = new THREE.Group();
  g.name = 'tray-grate';

  addMesh(g, rbox(3.02, 0.055, 1.22, 0.028, 3), mats.trim, { pos: [0, 0.577, 2.0] });
  const plane = addMesh(g, new THREE.PlaneGeometry(2.90, 1.10), mats.grate, {
    pos: [0, 0.606, 2.0], rot: [-Math.PI / 2, 0, 0], cast: false, receive: true,
  });
  plane.name = 'perforated-grate';

  // fine outer lip around perforated field
  addMesh(g, rbox(2.94, 0.012, 0.025, 0.006, 1), mats.trim, { pos: [0, 0.612, 1.455] });
  addMesh(g, rbox(2.94, 0.012, 0.025, 0.006, 1), mats.trim, { pos: [0, 0.612, 2.545] });
  addMesh(g, rbox(0.025, 0.012, 1.09, 0.006, 1), mats.trim, { pos: [-1.465, 0.612, 2.0] });
  addMesh(g, rbox(0.025, 0.012, 1.09, 0.006, 1), mats.trim, { pos: [1.465, 0.612, 2.0] });

  return setPart(g, 'trayGrate');
}
