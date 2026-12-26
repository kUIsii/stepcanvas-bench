import * as THREE from 'three';
import { addMesh, rbox, cyl, torus, lathe, setPart } from '../utils.js';

function labelTexture(text, { width = 512, height = 64, size = 24, color = 'rgba(42,33,26,0.78)', spacing = 3 } = {}) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  ctx.font = `600 ${size}px "Segoe UI", Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = [...text];
  const gap = spacing;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = (width - total) / 2;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x + widths[i] / 2, height / 2 + 1);
    x += widths[i] + gap;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ */
/*  Static base: rubber feet, bottom plate, inner skeleton frame       */
/* ------------------------------------------------------------------ */
export function createStaticBase(mats) {
  const g = new THREE.Group();
  g.name = 'static-base';

  // rubber feet
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(g, cyl(0.16, 0.185, 0.18, 32), mats.rubber, { pos: [sx * 1.22, 0.09, sz * 0.92] });
      addMesh(g, cyl(0.175, 0.175, 0.03, 32), mats.trim, { pos: [sx * 1.22, 0.185, sz * 0.92] });
    }
  }

  // bottom plate
  addMesh(g, rbox(3.30, 0.14, 2.56, 0.05, 4), mats.steelDark, { pos: [0, 0.25, 0] });

  // inner skeleton frame
  addMesh(g, rbox(3.08, 0.08, 2.24, 0.025, 3), mats.steelDark, { pos: [0, 0.41, 0] });
  addMesh(g, rbox(3.0, 2.42, 0.06, 0.02, 3), mats.steelDark, { pos: [0, 1.66, -1.08] });

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(g, rbox(0.085, 2.50, 0.085, 0.02, 2), mats.steelDark, { pos: [sx * 1.49, 1.67, sz * 1.10] });
    }
    // upper side rails
    addMesh(g, rbox(0.07, 0.07, 2.18, 0.02, 2), mats.steelDark, { pos: [sx * 1.49, 2.90, 0] });
  }
  // top cross rails
  for (const sz of [-1, 1]) {
    addMesh(g, rbox(2.98, 0.07, 0.075, 0.02, 2), mats.steelDark, { pos: [0, 2.90, sz * 1.10] });
  }
  // rear crossbars
  addMesh(g, rbox(2.95, 0.06, 0.075, 0.02, 2), mats.steelDark, { pos: [0, 1.16, -1.03] });
  addMesh(g, rbox(2.95, 0.06, 0.075, 0.02, 2), mats.steelDark, { pos: [0, 2.22, -1.03] });

  return g;
}

/* ------------------------------------------------------------------ */
/*  Side panels with sandblasted inset, vents and wood knobs           */
/* ------------------------------------------------------------------ */
export function createSidePanel(mats, side) {
  const g = new THREE.Group();
  g.name = side > 0 ? 'right-side' : 'left-side';

  // main rounded side slab
  addMesh(g, rbox(0.13, 2.78, 2.64, 0.055, 5), mats.body, { pos: [side * 1.655, 1.71, 0] });

  // trim frame + inset plate
  addMesh(g, rbox(0.028, 1.46, 1.94, 0.035, 3), mats.trim, { pos: [side * 1.722, 1.62, -0.02] });
  addMesh(g, rbox(0.032, 1.38, 1.86, 0.045, 4), mats.sideInset, { pos: [side * 1.736, 1.62, -0.02] });

  // four screws on inset
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(g, cyl(0.022, 0.022, 0.014, 16), mats.trim, {
        pos: [side * 1.754, 1.62 + sy * 0.60, -0.02 + sz * 0.83], rot: [0, 0, Math.PI / 2],
      });
    }
  }

  // vent plate + slots (upper rear)
  addMesh(g, rbox(0.022, 0.40, 0.70, 0.035, 3), mats.trim, { pos: [side * 1.724, 2.70, -0.68] });
  for (let i = 0; i < 5; i++) {
    addMesh(g, rbox(0.014, 0.032, 0.56, 0.015, 2), mats.rubber, { pos: [side * 1.738, 2.56 + i * 0.07, -0.68] });
  }

  // small brass badge on right side panel
  if (side > 0) {
    addMesh(g, rbox(0.016, 0.125, 0.46, 0.02, 2), mats.trim, { pos: [1.752, 1.02, 0.42] });
    const badgeTex = labelTexture('LIRA 61  ·  E61', { width: 512, height: 96, size: 40, color: '#2a2019', spacing: 2 });
    const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, depthWrite: false });
    addMesh(g, new THREE.PlaneGeometry(0.41, 0.095), badgeMat, { pos: [1.7615, 1.02, 0.42], rot: [0, Math.PI / 2, 0], cast: false, receive: false });
  }

  // knob mount disc
  const ky = 2.39, kz = 0.52;
  addMesh(g, cyl(0.165, 0.175, 0.026, 40), mats.trim, {
    pos: [side * 1.756, ky, kz], rot: [0, 0, Math.PI / 2],
  });

  // rotating knob (pivot around X)
  const knobPivot = new THREE.Group();
  knobPivot.position.set(side * 1.76, ky, kz);

  addMesh(knobPivot, cyl(0.048, 0.055, 0.14, 28), mats.brassPolished, {
    pos: [side * 0.07, 0, 0], rot: [0, 0, -side * Math.PI / 2],
  });

  // turned walnut knob
  const profile = [
    [0.02, -0.062], [0.10, -0.062], [0.152, -0.056], [0.172, -0.032],
    [0.178, 0.0], [0.172, 0.032], [0.152, 0.056], [0.10, 0.062], [0.02, 0.062],
  ];
  addMesh(knobPivot, lathe(profile, 40), mats.wood, {
    pos: [side * 0.148, 0, 0], rot: [0, 0, -side * Math.PI / 2],
  });
  // brass end caps
  addMesh(knobPivot, cyl(0.034, 0.036, 0.02, 24), mats.brassPolished, {
    pos: [side * 0.213, 0, 0], rot: [0, 0, -side * Math.PI / 2],
  });
  // brass index pin on the outer face
  addMesh(knobPivot, new THREE.SphereGeometry(0.018, 14, 10), mats.brassPolished, {
    pos: [side * 0.216, 0.092, 0],
  });

  g.add(knobPivot);
  return { group: g, knobPivot };
}

/* ------------------------------------------------------------------ */
/*  Top cover                                                          */
/* ------------------------------------------------------------------ */
export function createTopCover(mats) {
  const g = new THREE.Group();
  g.name = 'top-cover';
  addMesh(g, rbox(3.30, 0.13, 2.58, 0.06, 5), mats.body, { pos: [0, 3.035, 0] });
  // subtle front trim inlay
  addMesh(g, rbox(2.72, 0.018, 0.035, 0.01, 2), mats.trim, { pos: [0, 3.104, 1.19] });
  return g;
}

/* ------------------------------------------------------------------ */
/*  Back panel                                                         */
/* ------------------------------------------------------------------ */
export function createBackPanel(mats) {
  const g = new THREE.Group();
  g.name = 'back-panel';
  addMesh(g, rbox(3.28, 2.74, 0.10, 0.055, 5), mats.body, { pos: [0, 1.70, -1.27] });

  // rear vent plate
  addMesh(g, rbox(1.02, 0.48, 0.02, 0.03, 2), mats.trim, { pos: [0.52, 2.62, -1.326] });
  for (let i = 0; i < 6; i++) {
    addMesh(g, rbox(0.84, 0.032, 0.014, 0.015, 2), mats.rubber, { pos: [0.52, 2.455 + i * 0.066, -1.341] });
  }

  // power socket + switch
  addMesh(g, rbox(0.28, 0.19, 0.045, 0.025, 2), mats.screenBezel, { pos: [-0.92, 0.68, -1.332] });
  for (const dx of [-0.055, 0.055]) {
    addMesh(g, cyl(0.022, 0.022, 0.02, 14), mats.brassPolished, { pos: [-0.92 + dx, 0.67, -1.357], rot: [Math.PI / 2, 0, 0] });
  }
  addMesh(g, rbox(0.11, 0.065, 0.03, 0.015, 2), mats.brassPolished, { pos: [-0.42, 0.68, -1.333] });

  // serial plate
  addMesh(g, rbox(0.62, 0.22, 0.016, 0.02, 2), mats.brassPolished, { pos: [-0.72, 1.85, -1.327] });
  for (let i = 0; i < 4; i++) {
    addMesh(g, rbox(0.40 - i * 0.07, 0.014, 0.008, 0.006, 1), mats.screenBezel, { pos: [-0.78, 1.92 - i * 0.04, -1.339] });
  }
  return g;
}

/* ------------------------------------------------------------------ */
/*  Front control panel (fascia, gauges, PID display, buttons, plate)  */
/* ------------------------------------------------------------------ */
export function createFrontPanel(mats, gauges) {
  const g = new THREE.Group();
  g.name = 'front-panel';

  // front slab
  addMesh(g, rbox(3.28, 2.74, 0.12, 0.055, 5), mats.body, { pos: [0, 1.70, 1.26] });

  // fascia trim + face plate
  addMesh(g, rbox(3.085, 0.98, 0.03, 0.055, 4), mats.trim, { pos: [0, 2.62, 1.335] });
  addMesh(g, rbox(3.03, 0.93, 0.055, 0.06, 5), mats.fascia, { pos: [0, 2.62, 1.36] });
  // seam trim below fascia
  addMesh(g, rbox(3.02, 0.028, 0.04, 0.012, 2), mats.trim, { pos: [0, 2.132, 1.33] });

  // recessed dark extraction bay behind the group head (makes chrome, coffee streams and steam pop)
  addMesh(g, rbox(1.34, 0.98, 0.022, 0.07, 4), mats.trim, { pos: [0, 1.70, 1.324] });
  addMesh(g, rbox(1.26, 0.90, 0.03, 0.06, 4), mats.sideInset, { pos: [0, 1.70, 1.333] });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      addMesh(g, cyl(0.02, 0.02, 0.016, 14), mats.trim, { pos: [sx * 0.575, 1.70 + sy * 0.405, 1.35], rot: [Math.PI / 2, 0, 0] });
    }
  }

  // corner screws on fascia
  for (const sx of [-1, 1]) {
    for (const sy of [2.215, 3.03]) {
      addMesh(g, cyl(0.022, 0.022, 0.018, 16), mats.trim, { pos: [sx * 1.425, sy, 1.392], rot: [Math.PI / 2, 0, 0] });
    }
  }

  // gauges
  g.add(gauges.group);

  // PID display bezel + screen
  addMesh(g, rbox(0.68, 0.32, 0.035, 0.05, 3), mats.trim, { pos: [0, 2.885, 1.381] });
  addMesh(g, rbox(0.625, 0.265, 0.03, 0.035, 3), mats.screenBezel, { pos: [0, 2.885, 1.398] });
  addMesh(g, new THREE.PlaneGeometry(0.565, 0.225), mats.display, { pos: [0, 2.885, 1.4155], cast: false, receive: false });

  // push buttons with LED dots
  const ledAmber = new THREE.MeshBasicMaterial({ color: 0xffb259, toneMapped: false });
  const ledCream = new THREE.MeshBasicMaterial({ color: 0xffe2b8, toneMapped: false });
  const ledOff = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.5 });
  const btnX = [-0.22, 0, 0.22];
  btnX.forEach((x, i) => {
    addMesh(g, cyl(0.068, 0.074, 0.026, 28), mats.trim, { pos: [x, 2.64, 1.394], rot: [Math.PI / 2, 0, 0] });
    addMesh(g, cyl(0.05, 0.054, 0.03, 24), i === 1 ? mats.brassPolished : mats.charcoal, { pos: [x, 2.64, 1.401], rot: [Math.PI / 2, 0, 0] });
    addMesh(g, cyl(0.016, 0.016, 0.012, 16), i === 0 ? ledAmber : i === 1 ? ledCream : ledOff, { pos: [x, 2.64, 1.42], rot: [Math.PI / 2, 0, 0], cast: false, receive: false });
  });

  // button label strip
  const btnLabel = labelTexture('CAFFÈ   ·   ACQUA   ·   VAPORE', { width: 512, height: 48, size: 22, color: 'rgba(42,33,26,0.7)', spacing: 2 });
  addMesh(g, new THREE.PlaneGeometry(0.64, 0.06), new THREE.MeshBasicMaterial({ map: btnLabel, transparent: true, depthWrite: false }), {
    pos: [0, 2.535, 1.392], cast: false, receive: false,
  });

  // nameplate (lower left)
  addMesh(g, rbox(0.68, 0.19, 0.024, 0.03, 3), mats.trim, { pos: [-1.02, 1.92, 1.328] });
  addMesh(g, new THREE.PlaneGeometry(0.62, 0.155), mats.nameplate, { pos: [-1.02, 1.92, 1.3415], cast: false, receive: false });

  // indicator cluster (lower right)
  addMesh(g, rbox(0.56, 0.21, 0.024, 0.035, 3), mats.trim, { pos: [1.02, 1.92, 1.328] });
  addMesh(g, rbox(0.50, 0.155, 0.016, 0.028, 3), mats.screenBezel, { pos: [1.02, 1.92, 1.339] });
  const lampColors = [0xffb259, 0x9fd28a, 0x5c534a];
  lampColors.forEach((col, i) => {
    const x = 0.88 + i * 0.14;
    addMesh(g, cyl(0.042, 0.046, 0.02, 24), mats.brassPolished, { pos: [x, 1.94, 1.352], rot: [Math.PI / 2, 0, 0] });
    addMesh(g, new THREE.SphereGeometry(0.026, 16, 10), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }), {
      pos: [x, 1.94, 1.363], scale: [1, 1, 0.6], cast: false, receive: false,
    });
  });
  const lampLabel = labelTexture('PRONTA   ·   VAPORE   ·   RETE', { width: 512, height: 40, size: 18, color: 'rgba(232,210,180,0.75)', spacing: 1.5 });
  addMesh(g, new THREE.PlaneGeometry(0.44, 0.045), new THREE.MeshBasicMaterial({ map: lampLabel, transparent: true, depthWrite: false }), {
    pos: [1.02, 1.885, 1.349], cast: false, receive: false,
  });

  return g;
}
