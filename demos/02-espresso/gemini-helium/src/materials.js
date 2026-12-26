import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configTex(canvas, { isColor = true, repeat = [1, 1], aniso = 6 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = aniso;
  return tex;
}

/** Anisotropic brushed metal PBR set (ultra-fine satin Italian stainless steel). */
function createBrushedMetalMaps(seed = 11, baseHex = '#d4d8db', minR = 0.20, maxR = 0.29, vertical = false) {
  const w = 1024, h = 1024;
  const colC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const rnd = mulberry32(seed);

  const base = new THREE.Color(baseHex);
  const rBase = Math.round(base.r * 255);
  const gBase = Math.round(base.g * 255);
  const bBase = Math.round(base.b * 255);
  cCtx.fillStyle = `rgb(${rBase},${gBase},${bBase})`;
  cCtx.fillRect(0, 0, w, h);

  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, w, h);

  const midR = Math.round(((minR + maxR) * 0.5) * 255);
  rCtx.fillStyle = `rgb(${midR},${midR},${midR})`;
  rCtx.fillRect(0, 0, w, h);

  // Subtle broad tonal sheen gradient bands (satin rolling mill finish)
  const bands = 18;
  for (let i = 0; i < bands; i++) {
    const pos = rnd() * (vertical ? w : h);
    const thick = 24 + rnd() * 68;
    const d = (rnd() - 0.5) * 6.5;
    cCtx.fillStyle = d >= 0 ? `rgba(255,255,255,${d / 255})` : `rgba(0,0,0,${-d / 255})`;
    if (vertical) cCtx.fillRect(pos, 0, thick, h);
    else cCtx.fillRect(0, pos, w, thick);
  }

  // Ultra-fine hairline anisotropic brushed grain (never coarse slats!)
  for (let i = 0; i < 6200; i++) {
    const y = rnd() * h;
    const x = rnd() * w;
    const len = 80 + rnd() * 340;
    const delta = (rnd() - 0.5) * 11;
    const alpha = 0.028 + rnd() * 0.055;
    const bVal = Math.max(96, Math.min(162, Math.round(128 + delta * 1.4)));
    const rVal = Math.round((minR + rnd() * (maxR - minR)) * 255);

    cCtx.strokeStyle = delta >= 0
      ? `rgba(255,255,255,${alpha})`
      : `rgba(28,30,34,${alpha * 0.8})`;
    bCtx.strokeStyle = `rgba(${bVal},${bVal},${bVal},0.32)`;
    rCtx.strokeStyle = `rgba(${rVal},${rVal},${rVal},0.28)`;

    cCtx.lineWidth = bCtx.lineWidth = rCtx.lineWidth = 0.45 + rnd() * 0.55;
    const drawSeg = (ctx) => {
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + len);
      } else {
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y);
      }
      ctx.stroke();
    };
    drawSeg(cCtx);
    drawSeg(bCtx);
    drawSeg(rCtx);
  }

  return {
    map: configTex(colC, { isColor: true }),
    bumpMap: configTex(bumpC, { isColor: false }),
    roughnessMap: configTex(roughC, { isColor: false }),
  };
}

/** Fine sandblasted powder-coat texture for matte black / cream panels. */
function createPowderCoatMaps(seed = 29, baseHex = '#242529', minR = 0.44, maxR = 0.62) {
  const s = 256;
  const colC = makeCanvas(s, s);
  const bumpC = makeCanvas(s, s);
  const roughC = makeCanvas(s, s);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const rnd = mulberry32(seed);

  const cImg = cCtx.createImageData(s, s);
  const bImg = bCtx.createImageData(s, s);
  const rImg = rCtx.createImageData(s, s);
  const base = new THREE.Color(baseHex);
  const br = base.r * 255, bg = base.g * 255, bb = base.b * 255;

  for (let i = 0; i < s * s; i++) {
    const n = (rnd() - 0.5) * 14;
    const bVal = 128 + (rnd() - 0.5) * 76;
    const rVal = (minR + rnd() * (maxR - minR)) * 255;
    const p = i * 4;
    cImg.data[p] = Math.max(0, Math.min(255, br + n));
    cImg.data[p + 1] = Math.max(0, Math.min(255, bg + n));
    cImg.data[p + 2] = Math.max(0, Math.min(255, bb + n));
    cImg.data[p + 3] = 255;
    bImg.data[p] = bImg.data[p + 1] = bImg.data[p + 2] = Math.max(0, Math.min(255, bVal));
    bImg.data[p + 3] = 255;
    rImg.data[p] = rImg.data[p + 1] = rImg.data[p + 2] = Math.max(0, Math.min(255, rVal));
    rImg.data[p + 3] = 255;
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: configTex(colC, { isColor: true, repeat: [2, 2] }),
    bumpMap: configTex(bumpC, { isColor: false, repeat: [2, 2] }),
    roughnessMap: configTex(roughC, { isColor: false, repeat: [2, 2] }),
  };
}

/** Rich walnut / dark oak wood grain PBR maps. */
function createWoodMaps(seed = 77, { base = '#6e4529', grain = '#3f2311', highlight = '#94613b' } = {}) {
  const w = 512, h = 512;
  const colC = makeCanvas(w, h);
  const bumpC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const rnd = mulberry32(seed);

  const cBase = new THREE.Color(base);
  const cGrain = new THREE.Color(grain);
  const cHi = new THREE.Color(highlight);

  cCtx.fillStyle = base;
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = 'rgb(138,138,138)';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = 'rgb(112,112,112)';
  rCtx.fillRect(0, 0, w, h);

  // Fast ImageData wavy wood grain bands (instant on skin switch!)
  const phase1 = rnd() * Math.PI * 2;
  const phase2 = rnd() * Math.PI * 2;
  const cImg = cCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);
  const cd = cImg.data, bd = bImg.data, rd = rImg.data;
  const br = cBase.r, bg = cBase.g, bb = cBase.b;
  const gr = cGrain.r, gg = cGrain.g, gb = cGrain.b;
  const hr = cHi.r, hg = cHi.g, hb = cHi.b;

  for (let y = 0; y < h; y++) {
    const t = y / h;
    for (let x = 0; x < w; x++) {
      const s = x / w;
      const warp = Math.sin(s * Math.PI * 2 + phase1) * 0.06
        + Math.sin(s * Math.PI * 4 + t * 5 + phase2) * 0.025;
      const ring = Math.sin((t + warp) * 58 + Math.cos(s * 6.28) * 1.6) * 0.5 + 0.5;
      const sharp = Math.pow(ring, 2.2);
      const hiAmt = Math.pow(1 - ring, 3.0) * 0.42;
      const gAmt = sharp * 0.65;
      const rCol = ((br + (gr - br) * gAmt) + (hr - (br + (gr - br) * gAmt)) * hiAmt) * 255;
      const gCol = ((bg + (gg - bg) * gAmt) + (hg - (bg + (gg - bg) * gAmt)) * hiAmt) * 255;
      const bCol = ((bb + (gb - bb) * gAmt) + (hb - (bb + (gb - bb) * gAmt)) * hiAmt) * 255;
      const p = (y * w + x) * 4;
      cd[p] = rCol; cd[p + 1] = gCol; cd[p + 2] = bCol; cd[p + 3] = 255;
      const bv = 115 + (1 - sharp) * 44;
      bd[p] = bd[p + 1] = bd[p + 2] = bv; bd[p + 3] = 255;
      const rv = 88 + sharp * 58;
      rd[p] = rd[p + 1] = rd[p + 2] = rv; rd[p + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Fine wood vessel pores
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const len = 10 + rnd() * 34;
    cCtx.strokeStyle = `rgba(28, 14, 6, ${0.14 + rnd() * 0.16})`;
    bCtx.strokeStyle = `rgba(60, 60, 60, ${0.32 + rnd() * 0.25})`;
    rCtx.strokeStyle = `rgba(175, 175, 175, 0.35)`;
    cCtx.lineWidth = bCtx.lineWidth = rCtx.lineWidth = 0.8 + rnd() * 0.8;
    cCtx.beginPath(); cCtx.moveTo(x, y); cCtx.lineTo(x + len, y + (rnd() - 0.5) * 2); cCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(x, y); bCtx.lineTo(x + len, y + (rnd() - 0.5) * 2); bCtx.stroke();
    rCtx.beginPath(); rCtx.moveTo(x, y); rCtx.lineTo(x + len, y + (rnd() - 0.5) * 2); rCtx.stroke();
  }

  return {
    map: configTex(colC, { isColor: true }),
    bumpMap: configTex(bumpC, { isColor: false }),
    roughnessMap: configTex(roughC, { isColor: false }),
  };
}

/** Tamped dark espresso puck granular maps. */
function createCoffeePuckMaps() {
  const s = 256;
  const colC = makeCanvas(s, s);
  const bumpC = makeCanvas(s, s);
  const cCtx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rnd = mulberry32(908);

  cCtx.fillStyle = '#331f13';
  cCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, s, s);

  for (let i = 0; i < 8500; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const r = 0.7 + rnd() * 1.9;
    const shade = rnd();
    const cr = Math.round(36 + shade * 48);
    const cg = Math.round(20 + shade * 28);
    const cb = Math.round(12 + shade * 16);
    cCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bv = Math.round(65 + shade * 140);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: configTex(colC, { isColor: true }),
    bumpMap: configTex(bumpC, { isColor: false }),
  };
}

/** Rich marbled hazelnut Crema texture (radial tiger-striping foam). */
function createCremaTexture() {
  const s = 512;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const rnd = mulberry32(31415);

  const grad = ctx.createRadialGradient(256, 256, 12, 256, 256, 256);
  grad.addColorStop(0.0, '#c88c4b');
  grad.addColorStop(0.45, '#b07234');
  grad.addColorStop(0.78, '#8d5323');
  grad.addColorStop(1.0, '#5d3213');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Subtle concentric espresso tiger mottling
  for (let i = 0; i < 650; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = Math.sqrt(rnd()) * 238;
    const x = 256 + Math.cos(a) * rad;
    const y = 256 + Math.sin(a) * rad;
    const rx = 6 + rnd() * 20;
    const ry = 3 + rnd() * 11;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI * 0.5 + (rnd() - 0.5) * 0.6);
    ctx.fillStyle = rnd() > 0.42
      ? `rgba(74, 34, 11, ${0.12 + rnd() * 0.16})`
      : `rgba(222, 168, 102, ${0.10 + rnd() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Tiny micro-bubbles around perimeter
  for (let i = 0; i < 240; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 120 + rnd() * 124;
    ctx.fillStyle = `rgba(244, 210, 158, ${0.18 + rnd() * 0.28})`;
    ctx.beginPath();
    ctx.arc(256 + Math.cos(a) * rad, 256 + Math.sin(a) * rad, 1.0 + rnd() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  return configTex(c, { isColor: true, aniso: 4 });
}

/** High-resolution vintage enamel dial face for Brew (0–16 BAR) or Steam (0–3 BAR). */
export function createGaugeDialTexture({
  maxVal = 16,
  majorStep = 2,
  minorDiv = 4,
  greenRange = [8, 10],
  redRange = [12, 16],
  title = 'BREW',
  unit = 'BAR',
  decimals = 0,
}) {
  const s = 1024;
  const cx = s / 2, cy = s / 2;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');

  // Subtle cream enamel base with warm outer vignette
  const bg = ctx.createRadialGradient(cx - 40, cy - 60, 40, cx, cy, s * 0.5);
  bg.addColorStop(0.0, '#fbf6ec');
  bg.addColorStop(0.72, '#f0e7d6');
  bg.addColorStop(0.93, '#ddd0ba');
  bg.addColorStop(1.0, '#bfa98d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  // Outer fine double bezel rings
  ctx.strokeStyle = 'rgba(42, 32, 24, 0.72)';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(cx, cy, 456, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(42, 32, 24, 0.35)';
  ctx.beginPath(); ctx.arc(cx, cy, 438, 0, Math.PI * 2); ctx.stroke();

  // Sweep from 135 deg (bottom-left) to 405 deg (bottom-right) -> 270 deg span
  const startA = Math.PI * 0.75;
  const spanA = Math.PI * 1.5;
  const valToA = (v) => startA + (v / maxVal) * spanA;

  // Color zone arcs
  ctx.lineCap = 'butt';
  ctx.lineWidth = 36;
  ctx.strokeStyle = '#3c8557';
  ctx.beginPath();
  ctx.arc(cx, cy, 386, valToA(greenRange[0]), valToA(greenRange[1]));
  ctx.stroke();

  ctx.strokeStyle = '#b94430';
  ctx.beginPath();
  ctx.arc(cx, cy, 386, valToA(redRange[0]), valToA(redRange[1]));
  ctx.stroke();

  // Subtle gray baseline track
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(40, 32, 24, 0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy, 362, startA, startA + spanA);
  ctx.stroke();

  // Ticks & numbers
  const totalMajor = Math.round(maxVal / majorStep);
  const totalSteps = totalMajor * minorDiv;
  for (let i = 0; i <= totalSteps; i++) {
    const v = (i / totalSteps) * maxVal;
    const a = valToA(v);
    const isMajor = i % minorDiv === 0;
    const isHalf = !isMajor && minorDiv % 2 === 0 && i % (minorDiv / 2) === 0;
    const rOuter = 416;
    const rInner = isMajor ? 344 : isHalf ? 364 : 380;

    ctx.strokeStyle = v >= redRange[0] ? '#8f2f20' : '#261d17';
    ctx.lineWidth = isMajor ? 8 : isHalf ? 4.5 : 2.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
    ctx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
    ctx.stroke();

    if (isMajor) {
      const rTxt = 286;
      const tx = cx + Math.cos(a) * rTxt;
      const ty = cy + Math.sin(a) * rTxt;
      ctx.fillStyle = v >= redRange[0] ? '#8f2f20' : '#221a14';
      ctx.font = '700 58px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(decimals > 0 ? v.toFixed(decimals) : String(Math.round(v)), tx, ty);
    }
  }

  // Labels
  ctx.fillStyle = '#261d17';
  ctx.textAlign = 'center';
  ctx.font = '700 42px "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(title, cx, cy - 118);

  ctx.fillStyle = '#7e5a32';
  ctx.font = '600 32px "Cascadia Mono", Consolas, monospace';
  ctx.fillText(unit, cx, cy + 166);

  ctx.fillStyle = 'rgba(42, 32, 24, 0.56)';
  ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
  ctx.fillText('BELLINI · MILANO', cx, cy + 236);
  ctx.font = '500 18px "Cascadia Mono", Consolas, monospace';
  ctx.fillText('CL. 1.0 · DUAL BOILER', cx, cy + 268);

  // Subtle decorative inner ring
  ctx.strokeStyle = 'rgba(130, 96, 54, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 198, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Dynamic PID OLED display canvas painter. */
export function createPidDisplay() {
  const c = makeCanvas(512, 240);
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  let lastKey = '';
  const draw = ({ brewTemp = 93.5, steamTemp = 126, shotSec = 0, brewing = false, pressure = 0 }) => {
    const key = `${brewTemp.toFixed(1)}|${Math.round(steamTemp)}|${shotSec.toFixed(1)}|${brewing ? 1 : 0}|${pressure.toFixed(1)}`;
    if (key === lastKey) return;
    lastKey = key;

    // Smoked dark OLED glass background
    const g = ctx.createLinearGradient(0, 0, 0, 240);
    g.addColorStop(0, '#141110');
    g.addColorStop(1, '#0b0908');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 240);

    // Inner subtle hairline bezel
    ctx.strokeStyle = 'rgba(220, 168, 96, 0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 220);

    // Divider
    ctx.strokeStyle = 'rgba(220, 168, 96, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(270, 28);
    ctx.lineTo(270, 212);
    ctx.stroke();

    // Left: Brew Boiler Temperature (amber LED digits)
    ctx.fillStyle = 'rgba(235, 198, 138, 0.65)';
    ctx.font = '600 22px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('BREW PID', 34, 52);

    ctx.fillStyle = '#ffb559';
    ctx.shadowColor = 'rgba(255, 164, 56, 0.55)';
    ctx.shadowBlur = 12;
    ctx.font = '700 76px "Cascadia Mono", Consolas, monospace';
    ctx.fillText(`${brewTemp.toFixed(1)}`, 32, 140);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#d99848';
    ctx.font = '600 32px "Cascadia Mono", Consolas, monospace';
    ctx.fillText('°C', 214, 104);

    // Tiny status bar bottom-left
    ctx.fillStyle = brewing ? '#5ed18b' : 'rgba(235, 198, 138, 0.48)';
    ctx.font = '600 20px "Cascadia Mono", Consolas, monospace';
    ctx.fillText(brewing ? `SHOT ${shotSec.toFixed(1)}s` : 'READY · STABLE', 34, 196);

    // Right: Steam Temp & Live Pressure
    ctx.fillStyle = 'rgba(235, 198, 138, 0.65)';
    ctx.font = '600 22px "Cascadia Mono", Consolas, monospace';
    ctx.fillText('STEAM', 298, 52);

    ctx.fillStyle = '#f2d9b4';
    ctx.font = '700 52px "Cascadia Mono", Consolas, monospace';
    ctx.fillText(`${Math.round(steamTemp)}°C`, 298, 118);

    ctx.fillStyle = 'rgba(235, 198, 138, 0.58)';
    ctx.font = '600 20px "Cascadia Mono", Consolas, monospace';
    ctx.fillText('PUMP BAR', 298, 158);

    ctx.fillStyle = brewing ? '#63dc92' : '#cfac7c';
    ctx.font = '700 34px "Cascadia Mono", Consolas, monospace';
    ctx.fillText(`${pressure.toFixed(1)}`, 298, 200);

    tex.needsUpdate = true;
  };

  draw({});
  return { texture: tex, update: draw };
}

/** Brand nameplate badge painter (front emblem above grouphead). */
export function createBadgePainter() {
  const c = makeCanvas(512, 168);
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const paint = (bgHex = '#231c15', fgHex = '#d9b170') => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 168);

    // Chamfered gold/silver inner border
    ctx.strokeStyle = fgHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 488, 144);
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5;
    ctx.strokeRect(22, 22, 468, 124);
    ctx.globalAlpha = 1;

    // Corner rivets
    for (const [rx, ry] of [[34, 34], [478, 34], [34, 134], [478, 134]]) {
      ctx.fillStyle = fgHex;
      ctx.beginPath();
      ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = fgHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 58px "Segoe UI", Georgia, serif';
    ctx.fillText('BELLINI', 256, 70);

    ctx.font = '600 22px "Cascadia Mono", Consolas, monospace';
    ctx.fillText('MILANO · E61-DB SOLARE', 256, 118);
    tex.needsUpdate = true;
  };
  paint();
  return { texture: tex, paint };
}

/** Rear riveted technical specification plate. */
export function createSpecPlateTexture() {
  const c = makeCanvas(512, 280);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#201c19';
  ctx.fillRect(0, 0, 512, 280);
  ctx.strokeStyle = '#c8aa78';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 488, 256);

  ctx.fillStyle = '#dec293';
  ctx.font = '700 32px "Segoe UI", Arial, sans-serif';
  ctx.fillText('BELLINI ESPRESSO S.r.l.', 36, 58);

  ctx.fillStyle = 'rgba(222, 194, 147, 0.78)';
  ctx.font = '600 18px "Cascadia Mono", Consolas, monospace';
  const lines = [
    'MODEL    :  E61-DB SOLARE',
    'BOILERS  :  0.8L BREW + 1.8L STEAM',
    'POWER    :  220–240V ~ 50/60Hz  2450W',
    'PUMP     :  9.0 BAR · OPV REGULATED',
    'SERIAL   :  BLN-2026-0418-MI',
    'ORIGIN   :  HAND BUILT IN MILANO, IT',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 36, 102 + i * 27));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** PCB silkscreen texture for internal PID electronics box. */
export function createPcbTexture() {
  const c = makeCanvas(512, 320);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b4735';
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = 'rgba(116, 185, 138, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const y = 18 + i * 12;
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(140 + (i % 5) * 32, y);
    ctx.lineTo(180 + (i % 5) * 32, y + 18);
    ctx.lineTo(480, y + 18);
    ctx.stroke();
  }

  // IC chips
  ctx.fillStyle = '#16181a';
  ctx.fillRect(140, 88, 120, 120);
  ctx.fillRect(320, 74, 88, 66);
  ctx.fillRect(320, 174, 96, 70);

  // Gold solder pads
  ctx.fillStyle = '#d3b264';
  for (let x = 28; x < 490; x += 26) {
    ctx.beginPath(); ctx.arc(x, 22, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, 298, 5, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = '#e7f0ea';
  ctx.font = '700 22px "Cascadia Mono", Consolas, monospace';
  ctx.fillText('BELLINI PID-CTRL v4.2', 28, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Fine warm ceramic subtle speckle map for porcelain cups. */
function createPorcelainMaps() {
  const s = 256;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4eee4';
  ctx.fillRect(0, 0, s, s);
  const rnd = mulberry32(551);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(120, 96, 72, ${0.03 + rnd() * 0.04})`;
    ctx.fillRect(rnd() * s, rnd() * s, 1.5, 1.5);
  }
  return configTex(c, { isColor: true });
}

/**
 * Creates the full shared PBR material library and exposes live skin switching.
 */
export function createMaterialLibrary(initialSkin) {
  const brushedSilverMaps = createBrushedMetalMaps(101, '#d6dade', 0.16, 0.30, false);
  const brushedVertMaps = createBrushedMetalMaps(107, '#cfd4d8', 0.18, 0.32, true);
  const powderMaps = createPowderCoatMaps(203, '#ffffff', 0.44, 0.62);
  const brassMaps = createBrushedMetalMaps(307, '#d4a654', 0.18, 0.34, false);
  const copperMaps = createBrushedMetalMaps(409, '#cf794d', 0.20, 0.36, true);
  const woodMapsDefault = createWoodMaps(512, initialSkin.wood);
  const puckMaps = createCoffeePuckMaps();
  const cremaTex = createCremaTexture();
  const porcelainTex = createPorcelainMaps();

  const brewDialTex = createGaugeDialTexture({
    maxVal: 16, majorStep: 2, minorDiv: 4, greenRange: [8, 10], redRange: [12, 16],
    title: 'BREW', unit: 'BAR', decimals: 0,
  });
  const steamDialTex = createGaugeDialTexture({
    maxVal: 3, majorStep: 0.5, minorDiv: 5, greenRange: [1.0, 1.5], redRange: [2.2, 3.0],
    title: 'STEAM', unit: 'BAR', decimals: 1,
  });
  const pid = createPidDisplay();
  const badge = createBadgePainter();
  const specPlateTex = createSpecPlateTexture();
  const pcbTex = createPcbTexture();

  const woodCache = new Map();
  woodCache.set(initialSkin.id, woodMapsDefault);
  const getWoodMaps = (skin) => {
    if (!woodCache.has(skin.id)) {
      woodCache.set(skin.id, createWoodMaps(512 + skin.id.length * 19, skin.wood));
    }
    return woodCache.get(skin.id);
  };

  const mats = {
    // Skin-responsive outer cabinet panel (swaps between brushed stainless and powder coat!)
    panel: new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialSkin.panel.color),
      map: brushedSilverMaps.map,
      bumpMap: brushedSilverMaps.bumpMap,
      bumpScale: 0.0012,
      roughnessMap: brushedSilverMaps.roughnessMap,
      metalness: initialSkin.panel.metalness,
      roughness: 1.0,
      envMapIntensity: 1.18,
    }),
    // Secondary brushed stainless (always authentic steel: apron, drip tray grate, interior bulkhead)
    brushedSteel: new THREE.MeshStandardMaterial({
      color: '#dfe3e6',
      map: brushedSilverMaps.map,
      bumpMap: brushedSilverMaps.bumpMap,
      bumpScale: 0.0011,
      roughnessMap: brushedSilverMaps.roughnessMap,
      metalness: 0.94,
      roughness: 1.0,
      envMapIntensity: 1.28,
    }),
    brushedSteelVert: new THREE.MeshStandardMaterial({
      color: '#d6dade',
      map: brushedVertMaps.map,
      bumpMap: brushedVertMaps.bumpMap,
      bumpScale: 0.0011,
      roughnessMap: brushedVertMaps.roughnessMap,
      metalness: 0.92,
      roughness: 1.0,
      envMapIntensity: 1.22,
    }),
    // Drip tray body (matches panel on painted skins, fine brushed steel on silver)
    dripFront: new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialSkin.panel.color),
      map: brushedSilverMaps.map,
      bumpMap: brushedSilverMaps.bumpMap,
      bumpScale: 0.0012,
      roughnessMap: brushedSilverMaps.roughnessMap,
      metalness: initialSkin.panel.metalness,
      roughness: 1.0,
      envMapIntensity: 1.18,
    }),
    // Skin trim (bezels, badge frame, knob end-caps)
    trim: new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialSkin.trim.color),
      metalness: initialSkin.trim.metalness,
      roughness: initialSkin.trim.roughness,
      envMapIntensity: 1.35,
    }),
    // Top cup guard rail
    rail: new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialSkin.rail.color),
      metalness: initialSkin.rail.metalness,
      roughness: initialSkin.rail.roughness,
      envMapIntensity: 1.35,
    }),
    // Mirror chrome (E61 grouphead, wands, portafilter head, feet collars)
    chrome: new THREE.MeshStandardMaterial({
      color: '#f0f2f4',
      metalness: 0.98,
      roughness: 0.065,
      envMapIntensity: 1.45,
    }),
    // Dark recessed steel / louver cavity
    chassisDark: new THREE.MeshStandardMaterial({
      color: '#201e1c',
      metalness: 0.55,
      roughness: 0.62,
      envMapIntensity: 0.7,
    }),
    // Internal brass boilers & flare nuts
    brass: new THREE.MeshStandardMaterial({
      color: '#d8aa54',
      map: brassMaps.map,
      bumpMap: brassMaps.bumpMap,
      bumpScale: 0.005,
      roughnessMap: brassMaps.roughnessMap,
      metalness: 0.93,
      roughness: 1.0,
      envMapIntensity: 1.25,
    }),
    // Polished brass accents (end caps, fittings)
    brassPolished: new THREE.MeshStandardMaterial({
      color: '#e0b768',
      metalness: 0.95,
      roughness: 0.14,
      envMapIntensity: 1.35,
    }),
    // Copper plumbing & helical heating coils
    copper: new THREE.MeshStandardMaterial({
      color: '#d47c50',
      map: copperMaps.map,
      bumpMap: copperMaps.bumpMap,
      bumpScale: 0.004,
      roughnessMap: copperMaps.roughnessMap,
      metalness: 0.92,
      roughness: 1.0,
      envMapIntensity: 1.22,
    }),
    // Hardwood handles & rotary knobs
    wood: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: woodMapsDefault.map,
      bumpMap: woodMapsDefault.bumpMap,
      bumpScale: 0.012,
      roughnessMap: woodMapsDefault.roughnessMap,
      metalness: 0.0,
      roughness: initialSkin.wood.roughness * 2.1, // modulated by roughnessMap ~0.36..0.56
      envMapIntensity: 0.85,
    }),
    // Black rubber feet, gasket, steam wand burn guard
    rubber: new THREE.MeshStandardMaterial({
      color: '#1f1e1e',
      bumpMap: powderMaps.bumpMap,
      bumpScale: 0.004,
      metalness: 0.02,
      roughness: 0.88,
      envMapIntensity: 0.4,
    }),
    // High-clarity glass (water tank, espresso cup) — subtle cool-mineral rim reads clearly on warm sweep
    glass: new THREE.MeshPhysicalMaterial({
      color: '#dde9ed',
      metalness: 0.06,
      roughness: 0.04,
      ior: 1.5,
      reflectivity: 0.95,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 1.65,
    }),
    // Domed gauge lens (ultra clear so enamel dial ticks stay razor-sharp!)
    gaugeGlass: new THREE.MeshPhysicalMaterial({
      color: '#f8fafc',
      metalness: 0.02,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      envMapIntensity: 1.4,
    }),
    // Water body inside rear translucent tank
    tankWater: new THREE.MeshPhysicalMaterial({
      color: '#88c4d8',
      metalness: 0.0,
      roughness: 0.06,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      envMapIntensity: 1.15,
    }),
    // Water meniscus top ring
    tankWaterTop: new THREE.MeshPhysicalMaterial({
      color: '#b4e1ee',
      metalness: 0.0,
      roughness: 0.04,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 1.3,
    }),
    // Tamped coffee puck
    coffeePuck: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: puckMaps.map,
      bumpMap: puckMaps.bumpMap,
      bumpScale: 0.018,
      roughness: 0.92,
      metalness: 0.0,
    }),
    // Glossy dark espresso liquid & pour streams
    espressoLiquid: new THREE.MeshPhysicalMaterial({
      color: '#200f07',
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.2,
    }),
    // Velvety hazelnut Crema foam top layer
    crema: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: cremaTex,
      roughness: 0.46,
      metalness: 0.0,
      envMapIntensity: 0.5,
    }),
    // Porcelain cups & saucers
    porcelain: new THREE.MeshPhysicalMaterial({
      color: '#f8f4ec',
      map: porcelainTex,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.72,
      clearcoatRoughness: 0.10,
      envMapIntensity: 0.95,
    }),
    cupAccent: new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialSkin.cupAccent),
      roughness: 0.25,
      metalness: 0.15,
    }),
    // Gauge dials & dynamic needles
    brewDial: new THREE.MeshStandardMaterial({
      map: brewDialTex,
      roughness: 0.42,
      metalness: 0.02,
    }),
    steamDial: new THREE.MeshStandardMaterial({
      map: steamDialTex,
      roughness: 0.42,
      metalness: 0.02,
    }),
    needle: new THREE.MeshStandardMaterial({
      color: '#b83524',
      roughness: 0.35,
      metalness: 0.2,
    }),
    // PID screen
    pidScreen: new THREE.MeshBasicMaterial({
      map: pid.texture,
    }),
    // Brand nameplate
    badgeFace: new THREE.MeshStandardMaterial({
      map: badge.texture,
      roughness: 0.32,
      metalness: 0.42,
    }),
    // Rear spec plate
    specPlate: new THREE.MeshStandardMaterial({
      map: specPlateTex,
      roughness: 0.44,
      metalness: 0.35,
    }),
    // Heating power pilot jewel lamp
    pilotLamp: new THREE.MeshStandardMaterial({
      color: '#f0a642',
      emissive: new THREE.Color('#e88a22'),
      emissiveIntensity: 1.6,
      roughness: 0.18,
      metalness: 0.05,
    }),
    // Internal pump motor housing
    pumpMotor: new THREE.MeshStandardMaterial({
      color: '#5a6672',
      metalness: 0.78,
      roughness: 0.36,
      envMapIntensity: 1.0,
    }),
    // Internal anodized electronics box & PCB
    anodizedDark: new THREE.MeshStandardMaterial({
      color: '#25272b',
      bumpMap: powderMaps.bumpMap,
      bumpScale: 0.004,
      metalness: 0.65,
      roughness: 0.45,
      envMapIntensity: 0.9,
    }),
    pcb: new THREE.MeshStandardMaterial({
      map: pcbTex,
      roughness: 0.52,
      metalness: 0.15,
    }),
    // Red water-level float inside drip tray
    floatRed: new THREE.MeshStandardMaterial({
      color: '#c9432d',
      roughness: 0.36,
      metalness: 0.05,
    }),
    // Translucent silicone pickup tube inside water tank
    siliconeTube: new THREE.MeshPhysicalMaterial({
      color: '#d9edf5',
      roughness: 0.25,
      transparent: true,
      opacity: 0.68,
    }),
    // Drip tray inner polypropylene catch basin
    trayBasin: new THREE.MeshStandardMaterial({
      color: '#272625',
      roughness: 0.58,
      metalness: 0.08,
    }),
    // Knob center medallion cap
    knobCap: new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialSkin.knobCap),
      metalness: 0.95,
      roughness: 0.14,
      envMapIntensity: 1.3,
    }),
  };

  function applySkin(skin) {
    // Update outer cabinet panel material cleanly
    if (skin.panel.brushed) {
      mats.panel.map = brushedSilverMaps.map;
      mats.panel.bumpMap = brushedSilverMaps.bumpMap;
      mats.panel.bumpScale = 0.0012;
      mats.panel.roughnessMap = brushedSilverMaps.roughnessMap;
      mats.panel.roughness = 1.0;
      mats.panel.envMapIntensity = 1.18;
    } else {
      mats.panel.map = powderMaps.map;
      mats.panel.bumpMap = powderMaps.bumpMap;
      mats.panel.bumpScale = 0.0065;
      mats.panel.roughnessMap = powderMaps.roughnessMap;
      mats.panel.roughness = skin.panel.roughnessScale;
      mats.panel.envMapIntensity = 0.78;
    }
    mats.panel.color.set(skin.panel.color);
    mats.panel.metalness = skin.panel.metalness;
    mats.panel.needsUpdate = true;

    // Drip tray outer body matches panel seamlessly on matte/cream skins
    if (skin.dripFront === 'brushed') {
      mats.dripFront.map = brushedSilverMaps.map;
      mats.dripFront.bumpMap = brushedSilverMaps.bumpMap;
      mats.dripFront.bumpScale = 0.0012;
      mats.dripFront.roughnessMap = brushedSilverMaps.roughnessMap;
      mats.dripFront.color.set('#d8dcdf');
      mats.dripFront.metalness = 0.94;
      mats.dripFront.roughness = 1.0;
      mats.dripFront.envMapIntensity = 1.18;
    } else {
      mats.dripFront.map = powderMaps.map;
      mats.dripFront.bumpMap = powderMaps.bumpMap;
      mats.dripFront.bumpScale = 0.0065;
      mats.dripFront.roughnessMap = powderMaps.roughnessMap;
      mats.dripFront.color.set(skin.panel.color);
      mats.dripFront.metalness = skin.panel.metalness;
      mats.dripFront.roughness = skin.panel.roughnessScale;
      mats.dripFront.envMapIntensity = 0.78;
    }
    mats.dripFront.needsUpdate = true;

    mats.trim.color.set(skin.trim.color);
    mats.trim.metalness = skin.trim.metalness;
    mats.trim.roughness = skin.trim.roughness;

    mats.rail.color.set(skin.rail.color);
    mats.rail.metalness = skin.rail.metalness;
    mats.rail.roughness = skin.rail.roughness;

    mats.knobCap.color.set(skin.knobCap);
    mats.cupAccent.color.set(skin.cupAccent);

    const wMaps = getWoodMaps(skin);
    mats.wood.map = wMaps.map;
    mats.wood.bumpMap = wMaps.bumpMap;
    mats.wood.roughnessMap = wMaps.roughnessMap;
    mats.wood.roughness = skin.wood.roughness * 2.1;
    mats.wood.needsUpdate = true;

    badge.paint(skin.badgeBg, skin.badgeFg);
  }

  return {
    mats,
    applySkin,
    updatePid: pid.update,
  };
}
