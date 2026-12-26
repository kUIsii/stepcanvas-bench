import * as THREE from 'three';
import { addMesh, rbox, cyl, torus, lathe, tube, setPart } from '../utils.js';

function boilerProfile(r, h) {
  const half = h / 2;
  return [
    [0.001, -half], [r - 0.12, -half], [r - 0.045, -half + 0.022], [r - 0.008, -half + 0.075],
    [r, -half + 0.12], [r, half - 0.12], [r - 0.008, half - 0.075], [r - 0.045, half - 0.022],
    [r - 0.12, half], [0.001, half],
  ];
}

function makeCoil(x, z, radius, y0, y1, turns, tubeR, material) {
  const pts = [];
  const N = 180;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(x + Math.cos(a) * radius, y0 + (y1 - y0) * t, z + Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 220, tubeR, 10, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function collarAt(curve, t, radius, material, length = 0.075) {
  const p = curve.getPointAt(t);
  const tan = curve.getTangentAt(t).normalize();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 20), material);
  mesh.position.copy(p);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/* ------------------------------------------------------------------ */
/*  Dual brass boilers + copper heating coils                          */
/* ------------------------------------------------------------------ */
export function createBoilers(mats) {
  const g = new THREE.Group();
  g.name = 'boilers';

  // ---- left brew boiler ----
  const L = { x: -0.68, y: 1.45, z: 0.0, r: 0.42, h: 1.50 };
  addMesh(g, lathe(boilerProfile(L.r, L.h), 56), mats.brass, { pos: [L.x, L.y, L.z] });
  // polished reinforcement bands
  addMesh(g, cyl(L.r + 0.012, L.r + 0.012, 0.055, 56), mats.brassPolished, { pos: [L.x, 1.06, L.z] });
  addMesh(g, cyl(L.r + 0.012, L.r + 0.012, 0.055, 56), mats.brassPolished, { pos: [L.x, 1.84, L.z] });
  // top flange bolts
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(g, cyl(0.032, 0.032, 0.045, 6), mats.brassPolished, { pos: [L.x + Math.cos(a) * 0.29, 2.175, L.z + Math.sin(a) * 0.29] });
  }
  // top port + bottom drain
  addMesh(g, cyl(0.10, 0.115, 0.085, 6), mats.brassPolished, { pos: [L.x, 2.235, L.z] });
  addMesh(g, cyl(0.062, 0.07, 0.06, 24), mats.copperPolished, { pos: [L.x, 2.295, L.z] });
  addMesh(g, cyl(0.07, 0.08, 0.11, 24), mats.brassPolished, { pos: [L.x, 0.665, L.z + 0.05] });
  // heating coil around brew boiler
  g.add(makeCoil(L.x, L.z, 0.478, 0.84, 1.40, 4.25, 0.035, mats.copperPolished));
  // small copper element terminal on boiler front
  addMesh(g, rbox(0.17, 0.14, 0.09, 0.03, 2), mats.brassPolished, { pos: [L.x, 1.50, L.z + 0.445] });
  addMesh(g, cyl(0.045, 0.045, 0.08, 20), mats.copperPolished, { pos: [L.x - 0.04, 1.50, L.z + 0.515], rot: [Math.PI / 2, 0, 0] });

  // ---- right steam boiler ----
  const R = { x: 0.72, y: 1.38, z: -0.10, r: 0.37, h: 1.32 };
  addMesh(g, lathe(boilerProfile(R.r, R.h), 56), mats.brass, { pos: [R.x, R.y, R.z] });
  addMesh(g, cyl(R.r + 0.012, R.r + 0.012, 0.05, 56), mats.brassPolished, { pos: [R.x, 1.04, R.z] });
  addMesh(g, cyl(R.r + 0.012, R.r + 0.012, 0.05, 56), mats.brassPolished, { pos: [R.x, 1.70, R.z] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(g, cyl(0.03, 0.03, 0.04, 6), mats.brassPolished, { pos: [R.x + Math.cos(a) * 0.255, 2.012, R.z + Math.sin(a) * 0.255] });
  }
  addMesh(g, cyl(0.09, 0.105, 0.08, 6), mats.brassPolished, { pos: [R.x, 2.065, R.z] });
  addMesh(g, cyl(0.058, 0.065, 0.055, 24), mats.copperPolished, { pos: [R.x, 2.12, R.z] });
  // secondary steam port
  addMesh(g, cyl(0.05, 0.058, 0.07, 6), mats.brassPolished, { pos: [R.x + 0.19, 1.99, R.z] });
  addMesh(g, cyl(0.06, 0.07, 0.10, 24), mats.brassPolished, { pos: [R.x, 0.68, R.z] });
  g.add(makeCoil(R.x, R.z, 0.428, 0.86, 1.36, 4.0, 0.033, mats.copperPolished));

  // support saddles under boilers
  for (const [bx, bz, br] of [[L.x, L.z, 0.34], [R.x, R.z, 0.30]]) {
    addMesh(g, rbox(br * 2, 0.05, 0.36, 0.02, 2), mats.steelDark, { pos: [bx, 0.705, bz] });
  }

  return setPart(g, 'boilers');
}

/* ------------------------------------------------------------------ */
/*  Copper plumbing network                                            */
/* ------------------------------------------------------------------ */
export function createPipes(mats) {
  const g = new THREE.Group();
  g.name = 'pipes';

  const addPipe = (pts, radius, { collarStart = true, collarEnd = true, segs = 72 } = {}) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const mesh = tube(pts, radius, mats.copperPolished, { tubularSegments: segs, radialSegments: 14, tension: 0.5 });
    g.add(mesh);
    if (collarStart) g.add(collarAt(curve, 0.015, radius + 0.026, mats.brassPolished, 0.075));
    if (collarEnd) g.add(collarAt(curve, 0.985, radius + 0.026, mats.brassPolished, 0.075));
    return curve;
  };

  // brew boiler → group head
  addPipe([
    [-0.68, 2.28, 0.0], [-0.68, 2.52, 0.03], [-0.50, 2.67, 0.24],
    [-0.18, 2.67, 0.56], [-0.03, 2.53, 0.84], [-0.02, 2.32, 1.02],
  ], 0.042);
  // steam boiler → steam valve
  addPipe([
    [0.72, 2.11, -0.10], [0.72, 2.42, -0.04], [0.94, 2.57, 0.18],
    [1.18, 2.42, 0.52], [1.33, 2.22, 0.88], [1.39, 2.08, 1.02],
  ], 0.038);
  // brew boiler → hot water valve
  addPipe([
    [-0.68, 2.28, 0.0], [-0.86, 2.48, 0.14], [-1.10, 2.44, 0.46],
    [-1.24, 2.24, 0.82], [-1.27, 2.08, 1.02],
  ], 0.036);
  // bridge between the two boilers (above the coils)
  addPipe([
    [-0.34, 1.60, -0.20], [-0.12, 1.69, -0.38], [0.16, 1.68, -0.40],
    [0.36, 1.60, -0.30], [0.44, 1.52, -0.22],
  ], 0.032, { collarStart: true, collarEnd: true, segs: 56 });
  // pump outlet → steam boiler bottom
  addPipe([
    [0.36, 0.68, 0.62], [0.50, 0.62, 0.48], [0.66, 0.58, 0.12],
    [0.72, 0.65, -0.08], [0.72, 0.75, -0.10],
  ], 0.034, { collarEnd: true, segs: 64 });
  // water inlet line (silicone look, back toward tank feed)
  const inlet = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.28, 0.64, 0.62), new THREE.Vector3(-0.52, 0.58, 0.50),
    new THREE.Vector3(-0.80, 0.60, 0.16), new THREE.Vector3(-0.95, 0.70, -0.25),
    new THREE.Vector3(-0.98, 0.92, -0.42),
  ]);
  const inletMesh = addMesh(g, new THREE.TubeGeometry(inlet, 56, 0.032, 12, false), mats.rubber, { cast: true, receive: true });
  inletMesh.name = 'inlet-hose';
  g.add(collarAt(inlet, 0.02, 0.054, mats.brassPolished, 0.07));

  // small pipe clips
  for (const [x, y, z] of [[-0.68, 2.46, 0.06], [0.72, 2.33, 0.02], [-0.97, 2.42, 0.30]]) {
    addMesh(g, torus(0.062, 0.014, 8, 24), mats.brassPolished, { pos: [x, y, z], rot: [0.2, 0, 0] });
  }

  return setPart(g, 'pipes');
}

/* ------------------------------------------------------------------ */
/*  Vibration pump                                                     */
/* ------------------------------------------------------------------ */
export function createPump(mats) {
  const g = new THREE.Group();
  g.name = 'pump';

  const py = 0.64, pz = 0.62;
  // motor body
  addMesh(g, cyl(0.152, 0.152, 0.50, 40), mats.steelDark, { pos: [-0.03, py, pz], rot: [0, 0, Math.PI / 2] });
  // end caps + cooling fins
  addMesh(g, cyl(0.162, 0.162, 0.055, 40), mats.chromeSoft, { pos: [-0.29, py, pz], rot: [0, 0, Math.PI / 2] });
  addMesh(g, cyl(0.162, 0.162, 0.055, 40), mats.chromeSoft, { pos: [0.22, py, pz], rot: [0, 0, Math.PI / 2] });
  for (const dx of [-0.18, -0.08, 0.02, 0.12]) {
    addMesh(g, torus(0.155, 0.013, 8, 36), mats.steelDark, { pos: [dx, py, pz], rot: [0, Math.PI / 2, 0] });
  }
  // brass pump head
  addMesh(g, cyl(0.125, 0.135, 0.13, 36), mats.brassPolished, { pos: [0.325, py, pz], rot: [0, 0, Math.PI / 2] });
  addMesh(g, cyl(0.06, 0.07, 0.09, 24), mats.brassPolished, { pos: [0.32, py + 0.10, pz + 0.05], rot: [0.55, 0, 0] });
  addMesh(g, cyl(0.055, 0.06, 0.08, 24), mats.brassPolished, { pos: [-0.24, py + 0.10, pz - 0.02], rot: [-0.4, 0, 0] });
  // mounting brackets + rubber feet
  for (const dx of [-0.16, 0.12]) {
    addMesh(g, rbox(0.075, 0.055, 0.25, 0.015, 2), mats.rubber, { pos: [dx, 0.478, pz] });
    addMesh(g, rbox(0.035, 0.15, 0.26, 0.012, 2), mats.steelDark, { pos: [dx, 0.56, pz] });
  }
  // small brass label plate
  addMesh(g, rbox(0.24, 0.08, 0.02, 0.015, 2), mats.brassPolished, { pos: [-0.03, py + 0.155, pz - 0.02] });

  return setPart(g, 'pump');
}

/* ------------------------------------------------------------------ */
/*  PID control board box                                              */
/* ------------------------------------------------------------------ */
export function createMainboard(mats) {
  const g = new THREE.Group();
  g.name = 'mainboard';

  const bx = 0.0, by = 2.62, bz = -0.82;
  // enclosure
  addMesh(g, rbox(1.06, 0.42, 0.13, 0.03, 3), mats.charcoal, { pos: [bx, by, bz] });
  // PCB face
  addMesh(g, rbox(0.90, 0.29, 0.02, 0.015, 2), mats.pcb, { pos: [bx, by + 0.015, bz + 0.072] });
  // main chips
  addMesh(g, rbox(0.17, 0.17, 0.03, 0.01, 2), mats.chip, { pos: [-0.24, 2.655, bz + 0.095] });
  addMesh(g, rbox(0.13, 0.13, 0.026, 0.01, 2), mats.chip, { pos: [0.02, 2.64, bz + 0.093] });
  addMesh(g, rbox(0.10, 0.10, 0.024, 0.01, 2), mats.chip, { pos: [0.24, 2.65, bz + 0.092] });
  // heat sink
  for (let i = 0; i < 6; i++) {
    addMesh(g, rbox(0.016, 0.17, 0.06, 0.004, 1), mats.brassPolished, { pos: [-0.42 + i * 0.022, 2.66, bz + 0.105] });
  }
  // capacitors
  for (let i = 0; i < 4; i++) {
    addMesh(g, cyl(0.032, 0.032, 0.11, 18), i % 2 ? mats.wireBlue : mats.charcoal, { pos: [-0.22 + i * 0.11, 2.53, bz + 0.10] });
    addMesh(g, cyl(0.026, 0.026, 0.01, 16), mats.brassPolished, { pos: [-0.22 + i * 0.11, 2.59, bz + 0.10] });
  }
  // terminal block
  addMesh(g, rbox(0.17, 0.11, 0.06, 0.015, 2), mats.pcb, { pos: [0.35, 2.545, bz + 0.095] });
  for (let i = 0; i < 3; i++) {
    addMesh(g, cyl(0.014, 0.014, 0.02, 10), mats.brassPolished, { pos: [0.30 + i * 0.05, 2.545, bz + 0.132], rot: [Math.PI / 2, 0, 0] });
  }
  // copper traces
  for (let i = 0; i < 4; i++) {
    addMesh(g, rbox(0.24, 0.012, 0.006, 0.004, 1), mats.brassPolished, { pos: [-0.04 + (i % 2) * 0.06, 2.555 + i * 0.02, bz + 0.085] });
  }

  // wiring harness (moves with the board)
  const wires = [
    { mat: mats.wireRed, pts: [[-0.42, 2.48, -0.78], [-0.56, 2.30, -0.70], [-0.68, 2.14, -0.55], [-0.72, 2.04, -0.36]] },
    { mat: mats.wireBlue, pts: [[-0.12, 2.46, -0.78], [-0.02, 2.24, -0.68], [0.22, 2.02, -0.54], [0.46, 1.80, -0.42], [0.56, 1.62, -0.36]] },
    { mat: mats.wireYellow, pts: [[0.18, 2.46, -0.78], [0.24, 2.18, -0.66], [0.40, 1.88, -0.50], [0.58, 1.60, -0.40], [0.64, 1.40, -0.34]] },
  ];
  for (const w of wires) {
    const curve = new THREE.CatmullRomCurve3(w.pts.map((p) => new THREE.Vector3(...p)));
    addMesh(g, new THREE.TubeGeometry(curve, 44, 0.018, 10, false), w.mat, { cast: true, receive: true });
  }

  return setPart(g, 'mainboard');
}
