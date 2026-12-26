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

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2, hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function makeSlotPath(cx, cy, w, h) {
  const p = new THREE.Path();
  const r = Math.min(w, h) / 2;
  const hw = w / 2, hh = h / 2;
  if (w >= h) {
    p.moveTo(cx - hw + r, cy - hh);
    p.lineTo(cx + hw - r, cy - hh);
    p.absarc(cx + hw - r, cy, r, -Math.PI / 2, Math.PI / 2, false);
    p.lineTo(cx - hw + r, cy + hh);
    p.absarc(cx - hw + r, cy, r, Math.PI / 2, Math.PI * 1.5, false);
  } else {
    p.moveTo(cx - hw, cy - hh + r);
    p.absarc(cx, cy - hh + r, r, Math.PI, Math.PI * 2, false);
    p.lineTo(cx + hw, cy + hh - r);
    p.absarc(cx, cy + hh - r, r, 0, Math.PI, false);
  }
  return p;
}

/** Builds a stamped panel with extruded horizontal cooling louver slots. */
function buildSidePanel(isRight, mats) {
  const depth = DIM.frontZ - DIM.rearZ - 0.04; // 2.46
  const height = DIM.bodyH - 0.03; // 3.09
  const thick = DIM.panelThick;

  const g = new THREE.Group();
  g.name = isRight ? 'sidePanelRight' : 'sidePanelLeft';

  // Panel shape in local (z, y) extruded along thickness then rotated to sit on ±X
  const shape = makeRoundedRectShape(depth, height, 0.075);

  // Add 6 clean horizontal stamped cooling slots near upper-rear half
  const slotCenterX = isRight ? -0.38 : 0.38;
  for (let i = 0; i < 6; i++) {
    const sy = 0.25 + i * 0.165;
    shape.holes.push(makeSlotPath(slotCenterX, sy, 0.88, 0.048));
  }
  // Add 4 subtle lower ventilation slots
  for (let i = 0; i < 4; i++) {
    const sy = -0.92 + i * 0.15;
    shape.holes.push(makeSlotPath(slotCenterX, sy, 0.72, 0.042));
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 10,
  });
  // Normalize UVs smoothly so brushed steel streaks run horizontally cleanly
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 0.4, uv.getY(i) * 0.36);
  }
  const mesh = new THREE.Mesh(geo, mats.panel);
  mesh.rotation.y = isRight ? Math.PI / 2 : -Math.PI / 2;
  mesh.position.x = isRight ? -thick / 2 : thick / 2;
  g.add(mesh);

  // Dark inner acoustic baffle behind louver slots (prevents bright studio light bleeding straight through)
  const baffle = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 2.38, 1.12),
    mats.chassisDark
  );
  baffle.position.set(isRight ? -0.052 : 0.052, -0.05, -0.38);
  g.add(baffle);

  // Decorative angled louver fins inside top slots
  for (let i = 0; i < 6; i++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.018, 0.86),
      mats.trim
    );
    fin.position.set(isRight ? -0.008 : 0.008, 0.25 + i * 0.165 + 0.012, -0.38);
    fin.rotation.z = isRight ? 0.35 : -0.35;
    g.add(fin);
  }

  // 4 stainless corner hex socket bolts
  const boltGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.018, 6);
  boltGeo.rotateZ(Math.PI / 2);
  const bz = depth / 2 - 0.16;
  const by = height / 2 - 0.18;
  for (const sz of [-bz, bz]) {
    for (const sy of [-by, by]) {
      const bolt = new THREE.Mesh(boltGeo, mats.trim);
      bolt.position.set(isRight ? thick / 2 + 0.012 : -thick / 2 - 0.012, sy, sz);
      g.add(bolt);
    }
  }

  // Position panel cleanly along outer cabinet plane
  const xPlane = (DIM.bodyW / 2) - thick / 2 - 0.012;
  g.position.set(isRight ? xPlane : -xPlane, DIM.baseY + DIM.baseH + DIM.bodyH / 2 - 0.005, (DIM.frontZ + DIM.rearZ) / 2);

  tagPart(g, 'sidePanels');
  return g;
}

/** Builds a glazed porcelain espresso cup + saucer sitting at local y = 0. */
function buildWarmingCup(mats, scale = 1.0, saucer = true, accent = true) {
  const g = new THREE.Group();

  if (saucer) {
    const sPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.18 * scale, 0.0),
      new THREE.Vector2(0.28 * scale, 0.025 * scale),
      new THREE.Vector2(0.36 * scale, 0.068 * scale),
      new THREE.Vector2(0.368 * scale, 0.076 * scale),
      new THREE.Vector2(0.355 * scale, 0.084 * scale),
      new THREE.Vector2(0.24 * scale, 0.042 * scale),
      new THREE.Vector2(0.16 * scale, 0.032 * scale),
      new THREE.Vector2(0.0, 0.032 * scale),
    ];
    const sGeo = new THREE.LatheGeometry(sPts, 36);
    g.add(new THREE.Mesh(sGeo, mats.porcelain));
  }

  const cupBaseY = saucer ? 0.030 * scale : 0.0;
  const cPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.125 * scale, 0.0),
    new THREE.Vector2(0.145 * scale, 0.04 * scale),
    new THREE.Vector2(0.188 * scale, 0.16 * scale),
    new THREE.Vector2(0.215 * scale, 0.31 * scale),
    new THREE.Vector2(0.218 * scale, 0.345 * scale),
    new THREE.Vector2(0.194 * scale, 0.348 * scale),
    new THREE.Vector2(0.172 * scale, 0.21 * scale),
    new THREE.Vector2(0.128 * scale, 0.065 * scale),
    new THREE.Vector2(0.0, 0.055 * scale),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cPts, 36), mats.porcelain);
  cup.position.y = cupBaseY;
  g.add(cup);

  if (accent) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.207 * scale, 0.0085 * scale, 10, 36),
      mats.cupAccent
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = cupBaseY + 0.285 * scale;
    g.add(band);
  }

  const hCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.19 * scale, cupBaseY + 0.275 * scale, 0),
    new THREE.Vector3(0.30 * scale, cupBaseY + 0.265 * scale, 0),
    new THREE.Vector3(0.31 * scale, cupBaseY + 0.155 * scale, 0),
    new THREE.Vector3(0.17 * scale, cupBaseY + 0.115 * scale, 0),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(hCurve, 20, 0.022 * scale, 12, false), mats.porcelain));

  return g;
}

/** Builds a thick-walled small glass cortado cup for the top warmer rack. */
function buildTopGlassCup(mats) {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.135, 0.0),
    new THREE.Vector2(0.15, 0.025),
    new THREE.Vector2(0.195, 0.34),
    new THREE.Vector2(0.19, 0.365),
    new THREE.Vector2(0.168, 0.362),
    new THREE.Vector2(0.13, 0.06),
    new THREE.Vector2(0.0, 0.055),
  ];
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), mats.glass);
  m.renderOrder = 3;
  g.add(m);
  return g;
}

export function buildChassis(mats) {
  const chassisBase = new THREE.Group();
  chassisBase.name = 'chassisBase';

  // 4 tapered vintage chrome & rubber feet (Y = 0.00 to 0.30)
  const footCoords = [
    [-1.16, -1.74], [1.16, -1.74],
    [-1.16, 1.38], [1.16, 1.38],
  ];
  for (const [fx, fz] of footCoords) {
    const f = new THREE.Group();
    // Rubber floor pad
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.205, 0.065, 28), mats.rubber);
    pad.position.y = 0.0325;
    f.add(pad);
    // Tapered chrome pedestal cone
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.175, 0.19, 28), mats.chrome);
    cone.position.y = 0.16;
    f.add(cone);
    // Top mounting collar ring
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.048, 28), mats.trim);
    ring.position.y = 0.276;
    f.add(ring);
    f.position.set(fx, 0, fz);
    chassisBase.add(f);
  }

  // Structural bottom base plate spanning cabinet AND forward drip tray plinth
  const baseDepth = DIM.trayFrontZ - DIM.rearZ - 0.04;
  const basePlate = new THREE.Mesh(
    new RoundedBoxGeometry(DIM.bodyW - 0.02, DIM.baseH, baseDepth, 4, 0.035),
    mats.brushedSteel
  );
  basePlate.position.set(0, DIM.baseY + DIM.baseH / 2, (DIM.rearZ + DIM.trayFrontZ) / 2);
  chassisBase.add(basePlate);

  // Subtle dark drip-tray slide rails on top of forward base shelf
  for (const sx of [-1.32, 1.32]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 1.24), mats.chassisDark);
    rail.position.set(sx, DIM.baseY + DIM.baseH + 0.015, 1.06);
    chassisBase.add(rail);
  }

  // Internal rear divider bulkhead separating water tank (cool) from boilers (hot)
  const bulkhead = new THREE.Mesh(
    new THREE.BoxGeometry(DIM.bodyW - 0.22, DIM.bodyH - 0.18, 0.05),
    mats.brushedSteelVert
  );
  bulkhead.position.set(0, DIM.baseY + DIM.baseH + (DIM.bodyH - 0.18) / 2, -0.96);
  chassisBase.add(bulkhead);

  // Structural vertical corner stanchion posts (thin frame so internals stay visible on explode!)
  const postGeo = new THREE.BoxGeometry(0.075, DIM.bodyH - 0.08, 0.075);
  for (const px of [-1.38, 1.38]) {
    for (const pz of [-2.00, 0.31]) {
      const post = new THREE.Mesh(postGeo, mats.chassisDark);
      post.position.set(px, DIM.baseY + DIM.baseH + (DIM.bodyH - 0.08) / 2, pz);
      chassisBase.add(post);
    }
  }
  tagPart(chassisBase, 'sidePanels');

  // Removable Left & Right Side Panels
  const sidePanelLeft = buildSidePanel(false, mats);
  const sidePanelRight = buildSidePanel(true, mats);

  // Removable Back Panel with stamped vents + Italian spec plate + IEC inlet + rocker
  const backPanel = new THREE.Group();
  backPanel.name = 'backPanel';
  const backShape = makeRoundedRectShape(DIM.bodyW - 0.04, DIM.bodyH - 0.03, 0.08);
  for (let i = 0; i < 6; i++) {
    backShape.holes.push(makeSlotPath(0, 0.72 + i * 0.15, 1.48, 0.048));
  }
  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: DIM.panelThick,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 10,
  });
  const buv = backGeo.attributes.uv;
  for (let i = 0; i < buv.count; i++) buv.setXY(i, buv.getX(i) * 0.35, buv.getY(i) * 0.35);
  const backMesh = new THREE.Mesh(backGeo, mats.panel);
  backMesh.position.z = -DIM.panelThick / 2;
  backPanel.add(backMesh);

  // Dark inner baffle behind rear vents
  const backBaffle = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.15, 0.02), mats.chassisDark);
  backBaffle.position.set(0, 1.08, 0.045);
  backPanel.add(backBaffle);

  // Technical spec plate riveted lower-center
  const plateFrame = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.58, 0.026, 2, 0.012), mats.trim);
  plateFrame.position.set(0, -0.52, -DIM.panelThick / 2 - 0.018);
  backPanel.add(plateFrame);
  const plateFace = new THREE.Mesh(new THREE.PlaneGeometry(0.99, 0.53), mats.specPlate);
  plateFace.rotation.y = Math.PI;
  plateFace.position.set(0, -0.52, -DIM.panelThick / 2 - 0.032);
  backPanel.add(plateFace);

  // IEC power socket lower-right
  const iec = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.28, 0.06, 2, 0.015), mats.rubber);
  iec.position.set(-0.92, -1.08, -DIM.panelThick / 2 - 0.02);
  backPanel.add(iec);
  for (const px of [-0.10, 0.0, 0.10]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.075, 0.05), mats.brassPolished);
    prong.position.set(-0.92 + px, -1.08 + (px === 0 ? 0.04 : -0.02), -DIM.panelThick / 2 - 0.04);
    backPanel.add(prong);
  }
  backPanel.position.set(0, DIM.baseY + DIM.baseH + DIM.bodyH / 2 - 0.005, DIM.rearZ + DIM.panelThick / 2 + 0.01);
  tagPart(backPanel, 'sidePanels');

  // Removable Front Mirror-Stainless Fascia / Apron (above drip tray Y = 1.00 .. 3.56)
  const frontApron = new THREE.Group();
  frontApron.name = 'frontApron';
  const apronH = DIM.deckY - DIM.trayTopY - 0.01; // 2.55
  const apronY = DIM.trayTopY + apronH / 2 + 0.005;
  const apronBody = new THREE.Mesh(
    new RoundedBoxGeometry(DIM.bodyW - 0.06, apronH, 0.09, 4, 0.028),
    mats.brushedSteel
  );
  frontApron.add(apronBody);

  // Sleek outer front trim frame bevels (changes with skin!)
  const trimL = new THREE.Mesh(new RoundedBoxGeometry(0.065, apronH + 0.01, 0.06, 2, 0.016), mats.trim);
  trimL.position.set(-(DIM.bodyW / 2 - 0.03), 0, 0.03);
  const trimR = trimL.clone();
  trimR.position.x = DIM.bodyW / 2 - 0.03;
  frontApron.add(trimL, trimR);

  // Subtle lower front mirror skirt lip right behind the drip tray (Y = 0.44 .. 1.00)
  const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(DIM.bodyW - 0.14, 0.56, 0.045), mats.chassisDark);
  lowerLip.position.set(0, -(apronH / 2 + 0.28), -0.02);
  frontApron.add(lowerLip);

  frontApron.position.set(0, apronY, DIM.frontZ - 0.025);
  tagPart(frontApron, 'sidePanels');

  // Top Cup Warmer Deck + Perforated Heating Vent + Guard Rail + Pre-placed Cups
  const topDeck = new THREE.Group();
  topDeck.name = 'topDeck';

  const deckShape = makeRoundedRectShape(DIM.bodyW + 0.02, DIM.frontZ - DIM.rearZ + 0.08, 0.11);
  // Cut out rear water tank lid bay & front warming vent recess
  const lidCut = makeRoundedRectShape(2.42, 0.96, 0.08);
  const lidPath = new THREE.Path(lidCut.getPoints(24).map((p) => new THREE.Vector2(p.x, p.y - 0.66)));
  deckShape.holes.push(lidPath);

  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: DIM.deckH,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 14,
  });
  deckGeo.rotateX(Math.PI / 2);
  const duv = deckGeo.attributes.uv;
  for (let i = 0; i < duv.count; i++) duv.setXY(i, duv.getX(i) * 0.35, duv.getY(i) * 0.35);

  const deckMesh = new THREE.Mesh(deckGeo, mats.trim);
  deckMesh.position.y = DIM.deckH;
  topDeck.add(deckMesh);

  // Inner brushed stainless heated cup tray inset (front zone of top deck)
  const ventShape = makeRoundedRectShape(2.44, 1.06, 0.06);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 6; c++) {
      ventShape.holes.push(makeSlotPath(-0.92 + c * 0.368, -0.32 + r * 0.32, 0.24, 0.048));
    }
  }
  const ventGeo = new THREE.ExtrudeGeometry(ventShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  ventGeo.rotateX(Math.PI / 2);
  const ventTray = new THREE.Mesh(ventGeo, mats.brushedSteel);
  ventTray.position.set(0, DIM.deckH + 0.018, 0.56);
  topDeck.add(ventTray);

  // Dark backing beneath warming vents so internal light doesn't leak awkwardly
  const ventBack = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.015, 1.00), mats.chassisDark);
  ventBack.position.set(0, DIM.deckH - 0.008, 0.56);
  topDeck.add(ventBack);

  // Chrome/Brass wrap-around cup guard rail (U-shape along left, back, right)
  const railR = 0.029;
  const railY = DIM.deckH + DIM.railH;
  const hw = 1.38;
  const zFront = 1.06;
  const zBack = -1.16;
  const railCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-hw, railY - 0.06, zFront + 0.10),
      new THREE.Vector3(-hw, railY, zFront - 0.08),
      new THREE.Vector3(-hw, railY, zBack + 0.18),
      new THREE.Vector3(-hw + 0.14, railY, zBack),
      new THREE.Vector3(0, railY, zBack),
      new THREE.Vector3(hw - 0.14, railY, zBack),
      new THREE.Vector3(hw, railY, zBack + 0.18),
      new THREE.Vector3(hw, railY, zFront - 0.08),
      new THREE.Vector3(hw, railY - 0.06, zFront + 0.10),
    ],
    false,
    'catmullrom',
    0.22
  );
  topDeck.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 64, railR, 14, false), mats.rail));

  // Rail end finial balls & 6 turned stanchion posts
  const finialGeo = new THREE.SphereGeometry(railR * 1.48, 16, 16);
  for (const sx of [-hw, hw]) {
    const fin = new THREE.Mesh(finialGeo, mats.rail);
    fin.position.set(sx, railY - 0.06, zFront + 0.10);
    topDeck.add(fin);
  }
  const postPositions = [
    [-hw, zFront - 0.12], [-hw, -0.08], [-hw, zBack + 0.22],
    [hw, zFront - 0.12], [hw, -0.08], [hw, zBack + 0.22],
    [-0.55, zBack], [0.55, zBack],
  ];
  for (const [px, pz] of postPositions) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, DIM.railH - 0.02, 16), mats.rail);
    st.position.set(px, DIM.deckH + (DIM.railH - 0.02) / 2 + 0.01, pz);
    topDeck.add(st);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.032, 20), mats.rail);
    collar.position.set(px, DIM.deckH + 0.022, pz);
    topDeck.add(collar);
  }

  // Pre-placed porcelain cups & glass cortado cup resting solidly on heated vent deck
  const deckTopLocalY = DIM.deckH + 0.018;
  const cup1 = buildWarmingCup(mats, 1.04, true, true);
  cup1.position.set(-0.76, deckTopLocalY, 0.56);
  cup1.rotation.y = 0.55;
  topDeck.add(cup1);

  const cup2 = buildWarmingCup(mats, 0.90, true, true);
  cup2.position.set(0.06, deckTopLocalY, 0.54);
  cup2.rotation.y = -0.35;
  topDeck.add(cup2);

  // Small thick glass cortado cup on right side
  const gCup = buildTopGlassCup(mats);
  gCup.position.set(0.78, deckTopLocalY, 0.62);
  topDeck.add(gCup);

  const gCup2 = buildTopGlassCup(mats);
  gCup2.position.set(0.74, deckTopLocalY, 0.14);
  topDeck.add(gCup2);

  // Align top deck horizontally to span [-2.10, +0.44]
  topDeck.position.set(0, DIM.deckY, (DIM.frontZ + DIM.rearZ) / 2 + 0.02);
  tagPart(topDeck, 'sidePanels');

  // Separate removable Water Tank Lid (sits flush inside rear top deck cutout!)
  const tankLid = new THREE.Group();
  tankLid.name = 'tankLid';
  const lidGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(2.38, 0.92, 0.07), {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  lidGeo.rotateX(Math.PI / 2);
  const lidMesh = new THREE.Mesh(lidGeo, mats.panel);
  lidMesh.position.y = DIM.deckH + 0.006;
  tankLid.add(lidMesh);

  // Recessed walnut/chrome finger lift handle tab on top of tank lid
  const lidTabRecess = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.024, 0.13, 2, 0.01), mats.chassisDark);
  lidTabRecess.position.set(0, DIM.deckH + 0.008, -0.02);
  tankLid.add(lidTabRecess);
  const lidTab = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.036, 0.07, 2, 0.016), mats.wood);
  lidTab.position.set(0, DIM.deckH + 0.026, -0.02);
  tankLid.add(lidTab);

  // Match exact local position of cutout inside topDeck (z = -0.66 relative to topDeck)
  // Note: ExtrudeGeometry rotated +90 deg X maps shape +Y to world -Z, so local shape y-0.66 sits at +0.66Z!
  // Let's double check! Shape (x, y) extruded along +Z, then rotateX(+PI/2): (x, y, z) -> (x, -z, y)!
  // Wait!! So shape y = -0.66 maps to local z = -0.66!! Yes! Because rotateX(+90°): y' = -z, z' = y.
  tankLid.position.set(0, DIM.deckY, (DIM.frontZ + DIM.rearZ) / 2 + 0.02 - 0.66);
  tagPart(tankLid, 'waterTank');

  return {
    chassisBase,
    sidePanelLeft,
    sidePanelRight,
    backPanel,
    frontApron,
    topDeck,
    tankLid,
  };
}
