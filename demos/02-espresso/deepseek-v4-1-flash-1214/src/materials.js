import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Deterministic RNG + canvas helpers                                 */
/* ------------------------------------------------------------------ */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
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

function canvasTexture(canvas, { srgb = false, repeat = [1, 1], anisotropy = 4, wrap = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (wrap) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ */
/*  Procedural PBR texture generators                                  */
/* ------------------------------------------------------------------ */
function brushedMaps({ base, light, dark, seed = 1, lines = 1600, size = 512 }) {
  const rand = mulberry32(seed);
  const cColor = makeCanvas(size, size);
  const cBump = makeCanvas(size, size);
  const cRough = makeCanvas(size, size);
  const cc = cColor.getContext('2d');
  const cb = cBump.getContext('2d');
  const cr = cRough.getContext('2d');

  cc.fillStyle = base; cc.fillRect(0, 0, size, size);
  cb.fillStyle = '#808080'; cb.fillRect(0, 0, size, size);
  cr.fillStyle = '#9a9a9a'; cr.fillRect(0, 0, size, size);

  // soft wide bands (low frequency brushing sheen)
  for (let i = 0; i < 26; i++) {
    const y = rand() * size;
    const h = 6 + rand() * 26;
    const g = cc.createLinearGradient(0, y - h, 0, y + h);
    const bright = rand() > 0.5;
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, bright ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    cc.fillStyle = g;
    cc.fillRect(0, y - h, size, h * 2);
    cb.fillStyle = bright ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
    cb.fillRect(0, y - h, size, h * 2);
  }

  // fine horizontal hairline grain
  for (let i = 0; i < lines; i++) {
    const y = rand() * size;
    const x = rand() * size - size * 0.35;
    const len = size * (0.2 + rand() * 0.95);
    const a = 0.05 + rand() * 0.28;
    const bright = rand() > 0.42;
    cc.strokeStyle = bright ? `rgba(255,255,255,${a * 0.55})` : `rgba(20,18,16,${a * 0.42})`;
    cc.lineWidth = 0.5 + rand() * 1.2;
    cc.beginPath();
    cc.moveTo(x, y);
    cc.lineTo(x + len, y + (rand() - 0.5) * 0.8);
    cc.stroke();

    cb.strokeStyle = bright ? `rgba(255,255,255,${a * 0.75})` : `rgba(0,0,0,${a * 0.8})`;
    cb.lineWidth = 0.6 + rand() * 1.3;
    cb.beginPath(); cb.moveTo(x, y); cb.lineTo(x + len, y); cb.stroke();

    cr.strokeStyle = bright ? `rgba(255,255,255,${a * 0.55})` : `rgba(0,0,0,${a * 0.55})`;
    cr.lineWidth = 0.6 + rand() * 1.4;
    cr.beginPath(); cr.moveTo(x, y); cr.lineTo(x + len, y); cr.stroke();
  }

  // speckle / micro variation
  for (let i = 0; i < 2200; i++) {
    const x = rand() * size, y = rand() * size;
    const a = 0.03 + rand() * 0.08;
    cc.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    cc.fillRect(x, y, 1 + rand() * 2, 0.6 + rand() * 0.7);
  }

  // gentle vertical sheen
  const sheen = cc.createLinearGradient(0, 0, 0, size);
  sheen.addColorStop(0, 'rgba(255,255,255,0.07)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.07)');
  cc.fillStyle = sheen; cc.fillRect(0, 0, size, size);

  // rim accent colors slightly
  cc.fillStyle = 'rgba(255,255,255,0.015)';
  cc.fillRect(0, 0, size, size);
  void light; void dark;
  return { color: cColor, bump: cBump, rough: cRough };
}

function sandMaps({ base, light, dark, seed = 3, grains = 22000, size = 512 }) {
  const rand = mulberry32(seed);
  const cColor = makeCanvas(size, size);
  const cBump = makeCanvas(size, size);
  const cRough = makeCanvas(size, size);
  const cc = cColor.getContext('2d');
  const cb = cBump.getContext('2d');
  const cr = cRough.getContext('2d');
  cc.fillStyle = base; cc.fillRect(0, 0, size, size);
  cb.fillStyle = '#808080'; cb.fillRect(0, 0, size, size);
  cr.fillStyle = '#a0a0a0'; cr.fillRect(0, 0, size, size);

  // large soft clouds
  for (let i = 0; i < 26; i++) {
    const x = rand() * size, y = rand() * size, r = 50 + rand() * 120;
    const g = cc.createRadialGradient(x, y, 0, x, y, r);
    const b = rand() > 0.5;
    g.addColorStop(0, b ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cc.fillStyle = g; cc.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // fine powder-coat speckles
  for (let i = 0; i < grains; i++) {
    const x = rand() * size, y = rand() * size;
    const r = 0.35 + rand() * 0.95;
    const pick = rand();
    cc.fillStyle = pick > 0.55 ? light : dark;
    cc.globalAlpha = 0.10 + rand() * 0.26;
    cc.beginPath(); cc.arc(x, y, r, 0, Math.PI * 2); cc.fill();
    cb.fillStyle = pick > 0.5 ? '#e8e8e8' : '#181818';
    cb.globalAlpha = 0.3 + rand() * 0.4;
    cb.beginPath(); cb.arc(x, y, r, 0, Math.PI * 2); cb.fill();
    cr.fillStyle = pick > 0.5 ? '#d8d8d8' : '#606060';
    cr.globalAlpha = 0.35;
    cr.beginPath(); cr.arc(x, y, r, 0, Math.PI * 2); cr.fill();
  }
  cc.globalAlpha = 1; cb.globalAlpha = 1; cr.globalAlpha = 1;
  return { color: cColor, bump: cBump, rough: cRough };
}

function woodMaps({ base, dark, light, grain, seed = 5, size = 512, height = 1024 }) {
  const rand = mulberry32(seed);
  const cColor = makeCanvas(size, height);
  const cBump = makeCanvas(size, height);
  const cRough = makeCanvas(size, height);
  const cc = cColor.getContext('2d');
  const cb = cBump.getContext('2d');
  const cr = cRough.getContext('2d');
  cc.fillStyle = base; cc.fillRect(0, 0, size, height);
  cb.fillStyle = '#7a7a7a'; cb.fillRect(0, 0, size, height);
  cr.fillStyle = '#a4a4a4'; cr.fillRect(0, 0, size, height);

  // broad tonal bands along V (grain runs vertically on canvas)
  for (let i = 0; i < 22; i++) {
    const x = rand() * size;
    const w = 14 + rand() * 55;
    const g = cc.createLinearGradient(x - w, 0, x + w, 0);
    const bright = rand() > 0.45;
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, bright ? 'rgba(255,220,170,0.12)' : 'rgba(20,10,5,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cc.fillStyle = g; cc.fillRect(x - w, 0, w * 2, height);
  }

  const drawWave = (x0, amp, freq, phase, width, alpha, color) => {
    const pts = [];
    const steps = 46;
    for (let i = 0; i <= steps; i++) {
      const y = (i / steps) * height;
      const x = x0 + Math.sin(y * freq + phase) * amp + Math.sin(y * freq * 2.7 + phase * 1.7) * amp * 0.32 + (rand() - 0.5) * 2.5;
      pts.push([x, y]);
    }
    for (const [ctx, col, mul] of [[cc, color, alpha], [cb, alpha > 0.22 ? '#303030' : '#5a5a5a', alpha * 0.9], [cr, '#c8c8c8', alpha * 0.7]]) {
      ctx.strokeStyle = col;
      ctx.globalAlpha = Math.min(0.85, mul);
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    cc.globalAlpha = 1; cb.globalAlpha = 1; cr.globalAlpha = 1;
  };

  // dense fine grain
  for (let i = 0; i < 120; i++) {
    const x0 = rand() * size;
    const amp = 2 + rand() * 9;
    const freq = 0.004 + rand() * 0.012;
    const phase = rand() * Math.PI * 2;
    const width = 0.5 + rand() * 2.2;
    const alpha = 0.10 + rand() * 0.34;
    const col = rand() > 0.52 ? grain : (rand() > 0.5 ? light : dark);
    drawWave(x0, amp, freq, phase, width, alpha, col);
  }
  // a few strong cathedral streaks
  for (let i = 0; i < 12; i++) {
    const x0 = size * (0.08 + rand() * 0.84);
    drawWave(x0, 4 + rand() * 13, 0.003 + rand() * 0.006, rand() * 6.28, 1.5 + rand() * 3.2, 0.34 + rand() * 0.3, rand() > 0.5 ? dark : grain);
  }

  // knots
  for (let k = 0; k < 3; k++) {
    const kx = size * (0.18 + rand() * 0.64), ky = height * (0.12 + rand() * 0.76);
    for (let r = 4; r < 34; r += 4 + rand() * 3) {
      cc.strokeStyle = grain; cc.globalAlpha = 0.3 - r * 0.005;
      cc.lineWidth = 1 + rand() * 1.8;
      cc.beginPath(); cc.ellipse(kx, ky + r * 0.35, r * 0.52, r * 1.25, 0.12, 0, Math.PI * 2); cc.stroke();
      cb.strokeStyle = '#3a3a3a'; cb.globalAlpha = 0.3;
      cb.lineWidth = 1.5;
      cb.beginPath(); cb.ellipse(kx, ky + r * 0.35, r * 0.52, r * 1.25, 0.12, 0, Math.PI * 2); cb.stroke();
    }
    cc.globalAlpha = 1; cb.globalAlpha = 1;
  }

  // short pores
  for (let i = 0; i < 800; i++) {
    const x = rand() * size, y = rand() * size, h = 3 + rand() * 13;
    cc.strokeStyle = grain; cc.globalAlpha = 0.08 + rand() * 0.2;
    cc.lineWidth = 0.7 + rand() * 0.8;
    cc.beginPath(); cc.moveTo(x, y); cc.lineTo(x + (rand() - 0.5) * 2, y + h); cc.stroke();
    cb.strokeStyle = '#202020'; cb.globalAlpha = 0.28;
    cb.lineWidth = 1;
    cb.beginPath(); cb.moveTo(x, y); cb.lineTo(x, y + h); cb.stroke();
  }
  cc.globalAlpha = 1; cb.globalAlpha = 1;

  // subtle warm lacquer vignette
  const v = cc.createLinearGradient(0, 0, 0, height);
  v.addColorStop(0, 'rgba(255,230,190,0.08)');
  v.addColorStop(0.5, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.12)');
  cc.fillStyle = v; cc.fillRect(0, 0, size, height);

  return { color: cColor, bump: cBump, rough: cRough };
}

function cremaMaps(size = 256) {
  const rand = mulberry32(91);
  const cColor = makeCanvas(size, size);
  const cBump = makeCanvas(size, size);
  const cc = cColor.getContext('2d');
  const cb = cBump.getContext('2d');
  const g = cc.createRadialGradient(size * 0.48, size * 0.45, 6, size * 0.5, size * 0.5, size * 0.55);
  g.addColorStop(0, '#d7a66a');
  g.addColorStop(0.5, '#c18a4f');
  g.addColorStop(0.86, '#a76c37');
  g.addColorStop(1, '#7f4d26');
  cc.fillStyle = g; cc.fillRect(0, 0, size, size);
  cb.fillStyle = '#808080'; cb.fillRect(0, 0, size, size);
  // tiger flecks + spiral swirls
  for (let i = 0; i < 26; i++) {
    cc.strokeStyle = rand() > 0.45 ? 'rgba(240,205,150,0.35)' : 'rgba(90,48,18,0.28)';
    cc.lineWidth = 1 + rand() * 4;
    cc.beginPath();
    const r = 12 + rand() * 100, a0 = rand() * 6.28, a1 = a0 + 0.6 + rand() * 1.8;
    cc.arc(size / 2, size / 2, r, a0, a1);
    cc.stroke();
  }
  for (let i = 0; i < 2400; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * size * 0.48;
    const x = size / 2 + Math.cos(a) * r, y = size / 2 + Math.sin(a) * r;
    cc.fillStyle = rand() > 0.5 ? 'rgba(255,225,170,0.22)' : 'rgba(80,40,14,0.25)';
    cc.beginPath(); cc.arc(x, y, 0.5 + rand() * 1.8, 0, 6.28); cc.fill();
    cb.fillStyle = rand() > 0.5 ? '#c8c8c8' : '#383838';
    cb.globalAlpha = 0.35;
    cb.beginPath(); cb.arc(x, y, 1 + rand() * 2.4, 0, 6.28); cb.fill();
  }
  cb.globalAlpha = 1;
  return { color: cColor, bump: cBump };
}

function groundsMaps(size = 256) {
  const rand = mulberry32(77);
  const cColor = makeCanvas(size, size);
  const cBump = makeCanvas(size, size);
  const cc = cColor.getContext('2d');
  const cb = cBump.getContext('2d');
  cc.fillStyle = '#3a2416'; cc.fillRect(0, 0, size, size);
  cb.fillStyle = '#606060'; cb.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const x = rand() * size, y = rand() * size, r = 0.4 + rand() * 1.5;
    cc.fillStyle = ['#2a180d', '#4b2f1c', '#6a452a', '#1b0e07'][Math.floor(rand() * 4)];
    cc.globalAlpha = 0.55 + rand() * 0.4;
    cc.beginPath(); cc.arc(x, y, r, 0, 6.28); cc.fill();
    cb.fillStyle = rand() > 0.5 ? '#d0d0d0' : '#202020';
    cb.beginPath(); cb.arc(x, y, r * 1.1, 0, 6.28); cb.fill();
  }
  cc.globalAlpha = 1;
  return { color: cColor, bump: cBump };
}

function streamTexture() {
  const c = makeCanvas(64, 256);
  const ctx = c.getContext('2d');
  const rand = mulberry32(13);
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, '#3a1a0b');
  g.addColorStop(0.3, '#6a3619');
  g.addColorStop(0.52, '#a56535');
  g.addColorStop(0.72, '#5a2a12');
  g.addColorStop(1, '#2a1107');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 36; i++) {
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(232,178,112,0.35)' : 'rgba(30,12,5,0.3)';
    ctx.lineWidth = 1 + rand() * 3;
    const x = rand() * 64;
    ctx.beginPath(); ctx.moveTo(x, -10); ctx.bezierCurveTo(x + rand() * 8 - 4, 80, x + rand() * 8 - 4, 170, x, 266); ctx.stroke();
  }
  return c;
}

function perforatedGrateMaps() {
  const size = 512;
  const rand = mulberry32(33);
  const cColor = makeCanvas(size, size);
  const cBump = makeCanvas(size, size);
  const cRough = makeCanvas(size, size);
  const cc = cColor.getContext('2d');
  const cb = cBump.getContext('2d');
  const cr = cRough.getContext('2d');
  cc.fillStyle = '#c9c8c3'; cc.fillRect(0, 0, size, size);
  cb.fillStyle = '#c8c8c8'; cb.fillRect(0, 0, size, size);
  cr.fillStyle = '#5c5c5c'; cr.fillRect(0, 0, size, size);
  // brushed grain
  for (let i = 0; i < 900; i++) {
    const y = rand() * size;
    cc.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(40,36,32,0.12)';
    cc.lineWidth = 0.6 + rand();
    cc.beginPath(); cc.moveTo(rand() * size, y); cc.lineTo(rand() * size, y); cc.stroke();
  }
  // staggered circular perforations
  const cols = 16, rows = 12;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = ((c + (r % 2 ? 0.5 : 0)) / cols) * size + 4;
      const y = ((r + 0.5) / rows) * size;
      const rad = 9.5;
      cc.fillStyle = '#171513';
      cc.beginPath(); cc.arc(x, y, rad, 0, 6.28); cc.fill();
      cc.strokeStyle = 'rgba(255,255,255,0.5)';
      cc.lineWidth = 2.2;
      cc.beginPath(); cc.arc(x, y, rad + 1.4, Math.PI * 0.95, Math.PI * 1.85); cc.stroke();
      cc.strokeStyle = 'rgba(20,18,16,0.4)';
      cc.beginPath(); cc.arc(x, y, rad + 1.4, Math.PI * 0.05, Math.PI * 0.75); cc.stroke();
      cb.fillStyle = '#0c0c0c'; cb.beginPath(); cb.arc(x, y, rad + 0.5, 0, 6.28); cb.fill();
      cr.fillStyle = '#d8d8d8'; cr.beginPath(); cr.arc(x, y, rad, 0, 6.28); cr.fill();
    }
  }
  return { color: cColor, bump: cBump, rough: cRough };
}

function limestoneMaps() {
  const size = 512;
  const rand = mulberry32(55);
  const cColor = makeCanvas(size, size);
  const cBump = makeCanvas(size, size);
  const cRough = makeCanvas(size, size);
  const cc = cColor.getContext('2d');
  const cb = cBump.getContext('2d');
  const cr = cRough.getContext('2d');
  cc.fillStyle = '#d9cfc1'; cc.fillRect(0, 0, size, size);
  cb.fillStyle = '#808080'; cb.fillRect(0, 0, size, size);
  cr.fillStyle = '#b4b4b4'; cr.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    const x = rand() * size, y = rand() * size, r = 20 + rand() * 90;
    const g = cc.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(255,250,240,0.10)' : 'rgba(110,95,78,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cc.fillStyle = g; cc.fillRect(x - r, y - r, r * 2, r * 2);
    cb.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    cb.beginPath(); cb.arc(x, y, r * 0.6, 0, 6.28); cb.fill();
  }
  for (let i = 0; i < 6000; i++) {
    const x = rand() * size, y = rand() * size;
    cc.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.10)' : 'rgba(90,76,62,0.10)';
    cc.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 2);
    cb.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)';
    cb.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 2);
  }
  // faint mineral veins
  for (let i = 0; i < 10; i++) {
    cc.strokeStyle = 'rgba(255,250,240,0.10)';
    cc.lineWidth = 1 + rand() * 2;
    cc.beginPath();
    let x = rand() * size, y = rand() * size;
    cc.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (rand() - 0.3) * 70; y += (rand() - 0.3) * 50; cc.lineTo(x, y); }
    cc.stroke();
  }
  return { color: cColor, bump: cBump, rough: cRough };
}

/* ------------------------------------------------------------------ */
/*  Gauge dials, nameplate, PID display, labels                        */
/* ------------------------------------------------------------------ */
function dialTexture(kind) {
  const S = 1024;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  const rand = mulberry32(kind === 'brew' ? 201 : 202);
  const isBrew = kind === 'brew';

  const bg = ctx.createRadialGradient(cx - 80, cy - 110, 40, cx, cy, 520);
  bg.addColorStop(0, '#f8f2e4');
  bg.addColorStop(0.62, '#eee4d1');
  bg.addColorStop(0.92, '#d8cab2');
  bg.addColorStop(1, '#bfae94');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(cx, cy, 512, 0, 6.28); ctx.fill();

  // paper fibre
  for (let i = 0; i < 5200; i++) {
    const a = rand() * 6.28, r = Math.sqrt(rand()) * 500;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(90,70,45,0.07)';
    ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.5, 1.5);
  }

  // concentric rings
  ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(cx, cy, 500, 0, 6.28); ctx.stroke();
  ctx.strokeStyle = 'rgba(58,44,32,0.55)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, 480, 0, 6.28); ctx.stroke();
  ctx.strokeStyle = 'rgba(58,44,32,0.22)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 296, 0, 6.28); ctx.stroke();
  // inner hairline ticks around center
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 6.28;
    ctx.strokeStyle = 'rgba(58,44,32,0.18)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 290, cy + Math.sin(a) * 290);
    ctx.lineTo(cx + Math.cos(a) * 298, cy + Math.sin(a) * 298);
    ctx.stroke();
  }

  const valueToAngle = (v) => ((135 + (v / 16) * 270) * Math.PI) / 180;

  // colored extraction / boiler zones
  const zones = isBrew
    ? [{ from: 7.8, to: 10.2, color: '#4d7c4a' }, { from: 11.8, to: 16.0, color: '#a63a2a' }]
    : [{ from: 0.5, to: 2.0, color: '#4d7c4a' }, { from: 2.6, to: 4.2, color: '#a63a2a' }];
  ctx.lineCap = 'round';
  for (const z of zones) {
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(cx, cy, 390, valueToAngle(z.from), valueToAngle(z.to));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 398, valueToAngle(z.from) + 0.01, valueToAngle(z.to) - 0.01);
    ctx.stroke();
  }

  // ticks
  for (let q = 0; q <= 64; q++) {
    const v = q * 0.25;
    const a = valueToAngle(v);
    const isMajor = q % 4 === 0;
    const isHalf = q % 2 === 0 && !isMajor;
    const rOut = 458;
    const rIn = isMajor ? 412 : isHalf ? 430 : 440;
    ctx.strokeStyle = '#2b2119';
    ctx.lineWidth = isMajor ? 7 : isHalf ? 4 : 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.stroke();
  }

  // numerals 0..16
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= 16; v++) {
    const a = valueToAngle(v);
    const r = 356;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a - Math.PI / 2);
    ctx.fillStyle = v >= 12 && isBrew ? '#8f2e21' : '#2a2019';
    ctx.font = `${v % 2 === 0 ? '700' : '600'} ${v % 2 === 0 ? 52 : 44}px Georgia, "Times New Roman", serif`;
    ctx.fillText(String(v), 0, 0);
    ctx.restore();
  }

  // top title block
  ctx.fillStyle = '#2a2019';
  ctx.font = '700 46px Georgia, "Times New Roman", serif';
  ctx.fillText(isBrew ? 'POMPA' : 'CALDAIA', cx, 322);
  ctx.fillStyle = '#8a3f25';
  ctx.font = '700 21px "Segoe UI", Arial, sans-serif';
  ctx.fillText(isBrew ? 'PRESSIONE  ESTRAZIONE' : 'PRESSIONE  VAPORE', cx, 368);

  // center brand & unit
  ctx.fillStyle = '#3b2d22';
  ctx.font = 'italic 600 30px Georgia, "Times New Roman", serif';
  ctx.fillText('Lira 61', cx, 592);
  ctx.fillStyle = '#2a2019';
  ctx.font = '700 32px "Segoe UI", Arial, sans-serif';
  ctx.fillText('BAR', cx, 640);
  ctx.fillStyle = 'rgba(58,44,32,0.55)';
  ctx.font = '600 17px "Segoe UI", Arial, sans-serif';
  ctx.fillText('MILANO · 0—16 BAR', cx, 678);

  // lower zone legend
  ctx.fillStyle = '#4d7c4a';
  ctx.beginPath(); ctx.arc(cx - 96, 736, 8, 0, 6.28); ctx.fill();
  ctx.fillStyle = '#a63a2a';
  ctx.beginPath(); ctx.arc(cx + 42, 736, 8, 0, 6.28); ctx.fill();
  ctx.fillStyle = '#3b2d22';
  ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
  ctx.fillText(isBrew ? '8–10 BAR' : '0.8–1.4 BAR', cx - 40, 737);
  ctx.fillText(isBrew ? '12–16 BAR' : '2.6+ BAR', cx + 100, 737);

  // subtle vignette rim
  const rim = ctx.createRadialGradient(cx, cy, 360, cx, cy, 512);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, 'rgba(55,35,15,0.28)');
  ctx.fillStyle = rim;
  ctx.beginPath(); ctx.arc(cx, cy, 512, 0, 6.28); ctx.fill();

  return c;
}

function nameplateTexture() {
  const W = 768, H = 192;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#231a14');
  bg.addColorStop(0.5, '#33251b');
  bg.addColorStop(1, '#1c1410');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // gold double border
  const gold = ctx.createLinearGradient(0, 0, W, 0);
  gold.addColorStop(0, '#b98a4d');
  gold.addColorStop(0.35, '#f1d79c');
  gold.addColorStop(0.65, '#c89a58');
  gold.addColorStop(1, '#a4763d');
  ctx.strokeStyle = gold;
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(241,215,156,0.55)';
  ctx.strokeRect(20, 20, W - 40, H - 40);

  // tiny rivets
  for (const [x, y] of [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]]) {
    ctx.fillStyle = '#d8b574'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.28); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x + 1.5, y + 1.5, 4, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#e8cc95'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.28); ctx.fill();
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = gold;
  ctx.font = 'italic 700 82px Georgia, "Times New Roman", serif';
  ctx.fillText('Lira 61', 70, 92);
  ctx.fillStyle = '#ead7b4';
  ctx.font = '600 21px "Segoe UI", Arial, sans-serif';
  ctx.fillText('D O P P I A   C A L D A I A   ·   M I L A N O', 74, 148);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d3b47b';
  ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
  ctx.fillText('E61 · No. 061 / 200', W - 56, 66);
  ctx.fillStyle = 'rgba(234,215,180,0.62)';
  ctx.font = '500 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('MADE IN ITALY · 9 BAR', W - 56, 96);
  // horizontal hairline
  ctx.strokeStyle = 'rgba(230,203,150,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(500, 124); ctx.lineTo(W - 56, 124); ctx.stroke();
  return c;
}

function waterLabelTexture() {
  const W = 256, H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(32,50,53,0.82)';
  ctx.fillStyle = 'rgba(32,50,53,0.9)';
  ctx.lineWidth = 4;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const marks = [[0.16, '2.4 L'], [0.34, '1.8'], [0.52, '1.2'], [0.70, '0.6'], [0.86, 'MIN']];
  for (const [t, label] of marks) {
    const y = 24 + t * (H - 48);
    ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(92, y); ctx.stroke();
    ctx.font = '600 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(label, 104, y + 1);
    for (let k = 1; k < 4; k++) {
      const yy = y + (k / 4) * 72;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(24, yy); ctx.lineTo(54, yy); ctx.stroke();
    }
    ctx.lineWidth = 4;
  }
  ctx.save();
  ctx.translate(212, 380);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = 'rgba(32,50,53,0.72)';
  ctx.fillText('ACQUA · SERBATOIO 2.4 L', 0, 0);
  ctx.restore();
  return c;
}

function softParticleTexture() {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return c;
}

export function backgroundTexture() {
  const W = 512, H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#dfd4c4');
  g.addColorStop(0.4, '#d6c8b5');
  g.addColorStop(0.72, '#c6b7a1');
  g.addColorStop(1, '#b09f88');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rg = ctx.createRadialGradient(W * 0.5, H * 0.36, 30, W * 0.5, H * 0.42, W * 0.72);
  rg.addColorStop(0, 'rgba(255,248,235,0.3)');
  rg.addColorStop(0.55, 'rgba(255,248,235,0.03)');
  rg.addColorStop(1, 'rgba(80,58,36,0.26)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  return c;
}

/* ------------------------------------------------------------------ */
/*  Material library                                                   */
/* ------------------------------------------------------------------ */
export function createMaterials(renderer) {
  const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const mk = (maps, opts = {}) => ({
    map: canvasTexture(maps.color, { srgb: true, repeat: opts.repeat || [1, 1], anisotropy }),
    bumpMap: canvasTexture(maps.bump, { repeat: opts.repeat || [1, 1], anisotropy }),
    roughnessMap: maps.rough ? canvasTexture(maps.rough, { repeat: opts.repeat || [1, 1], anisotropy }) : null,
  });

  // --- source textures ---
  const brushedSteel = mk(brushedMaps({ base: '#c5c3be', light: '#f1efe9', dark: '#74726d', seed: 11, lines: 1500 }), { repeat: [1.4, 1.4] });
  const brushedDark = mk(brushedMaps({ base: '#4e4b47', light: '#817d76', dark: '#262421', seed: 12, lines: 1000 }), { repeat: [1.2, 1.2] });
  const brushedBrass = mk(brushedMaps({ base: '#b08036', light: '#f2cf85', dark: '#6f4c1c', seed: 13, lines: 1200 }), { repeat: [1.3, 1.3] });
  const brushedCopper = mk(brushedMaps({ base: '#ad633b', light: '#eeae82', dark: '#6e351b', seed: 14, lines: 1100 }), { repeat: [1.2, 1.2] });
  const sandBlack = mk(sandMaps({ base: '#1f1e1d', light: '#484440', dark: '#0a0909', seed: 21, grains: 9000 }), { repeat: [1.8, 1.8] });
  const sandCharcoal = mk(sandMaps({ base: '#33302d', light: '#5c5750', dark: '#181614', seed: 22, grains: 8500 }), { repeat: [1.8, 1.8] });
  const sandCream = mk(sandMaps({ base: '#e2d7c4', light: '#fbf4e7', dark: '#b6a68d', seed: 23, grains: 8000 }), { repeat: [1.8, 1.8] });
  const woodWalnut = mk(woodMaps({ base: '#432414', dark: '#1e0e07', light: '#744222', grain: '#1f0e07', seed: 31 }), { repeat: [2, 1] });
  const woodEbony = mk(woodMaps({ base: '#241510', dark: '#0c0705', light: '#442b20', grain: '#100a06', seed: 32 }), { repeat: [2, 1] });
  const woodOak = mk(woodMaps({ base: '#45311f', dark: '#23160e', light: '#745336', grain: '#24170e', seed: 33 }), { repeat: [2, 1] });
  const crema = mk(cremaMaps());
  const grounds = mk(groundsMaps());
  const grate = mk(perforatedGrateMaps(), { repeat: [2.5, 1.0] });
  const limestoneSrc = limestoneMaps();
  const limestone = mk(limestoneSrc, { repeat: [5, 5] });
  const limestoneFloor = mk(limestoneSrc, { repeat: [16, 16] });
  const streamTex = canvasTexture(streamTexture(), { srgb: true, repeat: [1, 1.5], anisotropy });
  const particleTex = canvasTexture(softParticleTexture(), { srgb: false, wrap: false, anisotropy: 1 });

  // dials & labels (not repeated)
  const dialBrewTex = canvasTexture(dialTexture('brew'), { srgb: true, wrap: false, anisotropy });
  const dialBoilerTex = canvasTexture(dialTexture('boiler'), { srgb: true, wrap: false, anisotropy });
  const nameplateTex = canvasTexture(nameplateTexture(), { srgb: true, wrap: false, anisotropy });
  const waterLabelTex = canvasTexture(waterLabelTexture(), { srgb: true, wrap: false, anisotropy });

  // dynamic PID display
  const displayCanvas = makeCanvas(512, 256);
  const displayCtx = displayCanvas.getContext('2d');
  const displayTexture = canvasTexture(displayCanvas, { srgb: true, wrap: false, anisotropy });
  let lastDisplayKey = '';
  let lastDisplayTime = 0;
  function drawDisplay({ temp = 93.4, pressure = 0, mode = 'ready' } = {}) {
    const key = `${temp.toFixed(1)}|${pressure.toFixed(1)}|${mode}`;
    if (key === lastDisplayKey) return;
    const now = performance.now();
    const prevMode = lastDisplayKey ? lastDisplayKey.split('|')[2] : '';
    // throttle redraws / texture uploads to ~10 Hz unless the mode changes
    if (lastDisplayKey && mode === prevMode && now - lastDisplayTime < 95) return;
    lastDisplayKey = key;
    lastDisplayTime = now;
    const ctx = displayCtx;
    const W = 512, H = 256;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1d1712');
    bg.addColorStop(1, '#100c09');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // subtle inner frame
    ctx.strokeStyle = 'rgba(201,154,102,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    // top label
    ctx.fillStyle = 'rgba(214,170,120,0.82)';
    ctx.font = '600 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText('T E M P E R A T U R A   C A L D A I A', 28, 40);
    // big digits
    ctx.save();
    ctx.shadowColor = 'rgba(255,150,70,0.85)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#ffd9a3';
    ctx.font = '700 88px Consolas, "Courier New", monospace';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(temp.toFixed(1), 26, 148);
    ctx.font = '600 34px Consolas, "Courier New", monospace';
    ctx.fillText('°C', 258, 146);
    ctx.restore();
    // bottom left status
    ctx.fillStyle = mode === 'brew' ? '#e6a15c' : '#8fbf8b';
    ctx.beginPath(); ctx.arc(36, 200, 6, 0, 6.28); ctx.fill();
    ctx.fillStyle = 'rgba(240,226,206,0.82)';
    ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
    const statusText = mode === 'brew' ? 'ESTRAZIONE IN CORSO' : mode === 'done' ? 'ESTRAZIONE COMPLETATA' : 'PRONTA · PID ATTIVO';
    ctx.fillText(statusText, 52, 207);
    // right column
    ctx.strokeStyle = 'rgba(201,154,102,0.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(352, 28); ctx.lineTo(352, 228); ctx.stroke();
    ctx.fillStyle = 'rgba(214,170,120,0.75)';
    ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText('P R E S S I O N E', 372, 50);
    ctx.fillStyle = '#ffd9a3';
    ctx.font = '700 50px Consolas, "Courier New", monospace';
    ctx.fillText(pressure.toFixed(1), 372, 108);
    ctx.fillStyle = 'rgba(214,170,120,0.85)';
    ctx.font = '600 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText('BAR', 372, 134);
    ctx.fillStyle = 'rgba(240,226,206,0.55)';
    ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText('TARGET  9.0 BAR', 372, 178);
    ctx.fillStyle = 'rgba(240,226,206,0.4)';
    ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText('BOILER  1.2 BAR', 372, 206);
    displayTexture.needsUpdate = true;
  }
  drawDisplay({});

  /* ---------------- shared materials ---------------- */
  const mats = {};

  // All PBR surfaces use MeshStandardMaterial: one compact shader family keeps the
  // scene fast and crisp even on software / integrated GPUs.
  mats.body = new THREE.MeshStandardMaterial({
    ...brushedSteel, color: 0xffffff, metalness: 0.86, roughness: 0.58,
    bumpScale: 0.018, envMapIntensity: 1.12,
  });
  mats.fascia = new THREE.MeshStandardMaterial({
    ...brushedSteel, color: 0xffffff, metalness: 0.86, roughness: 0.54,
    bumpScale: 0.015, envMapIntensity: 1.12,
  });
  mats.sideInset = new THREE.MeshStandardMaterial({
    ...sandCharcoal, color: 0xffffff, metalness: 0.32, roughness: 0.86,
    bumpScale: 0.02, envMapIntensity: 1.0,
  });
  mats.trim = new THREE.MeshStandardMaterial({
    color: 0xf4f2ee, metalness: 1.0, roughness: 0.075, envMapIntensity: 1.42,
  });
  mats.wood = new THREE.MeshStandardMaterial({
    ...woodWalnut, color: 0xffffff, metalness: 0.0, roughness: 0.7,
    bumpScale: 0.032, envMapIntensity: 0.95,
  });

  mats.chrome = new THREE.MeshStandardMaterial({ color: 0xf3f1ed, metalness: 1.0, roughness: 0.065, envMapIntensity: 1.45 });
  mats.chromeSoft = new THREE.MeshStandardMaterial({ color: 0xe7e4de, metalness: 1.0, roughness: 0.16, envMapIntensity: 1.3 });
  mats.steelDark = new THREE.MeshStandardMaterial({ ...brushedDark, color: 0xffffff, metalness: 0.82, roughness: 0.62, bumpScale: 0.015, envMapIntensity: 0.95 });
  mats.brass = new THREE.MeshStandardMaterial({ ...brushedBrass, color: 0xffffff, metalness: 0.94, roughness: 0.5, bumpScale: 0.015, envMapIntensity: 1.2 });
  mats.brassPolished = new THREE.MeshStandardMaterial({ color: 0xd9ab5f, metalness: 0.96, roughness: 0.18, envMapIntensity: 1.35 });
  mats.copper = new THREE.MeshStandardMaterial({ ...brushedCopper, color: 0xffffff, metalness: 0.94, roughness: 0.48, bumpScale: 0.015, envMapIntensity: 1.2 });
  mats.copperPolished = new THREE.MeshStandardMaterial({ color: 0xc8784a, metalness: 0.96, roughness: 0.2, envMapIntensity: 1.3 });
  mats.charcoal = new THREE.MeshStandardMaterial({ ...sandBlack, color: 0xffffff, metalness: 0.25, roughness: 0.9, bumpScale: 0.02, envMapIntensity: 0.9 });
  mats.rubber = new THREE.MeshStandardMaterial({ color: 0x161514, metalness: 0.0, roughness: 0.95, bumpMap: sandBlack.bumpMap, bumpScale: 0.012 });
  mats.gasket = new THREE.MeshStandardMaterial({ color: 0x1e1a17, metalness: 0.0, roughness: 0.88 });
  mats.porcelain = new THREE.MeshStandardMaterial({
    ...sandCream, color: 0xfbf4e7, metalness: 0.0, roughness: 0.34, bumpScale: 0.004, envMapIntensity: 1.05, side: THREE.DoubleSide,
  });
  mats.porcelainInner = new THREE.MeshStandardMaterial({ color: 0xe9dfcd, metalness: 0.0, roughness: 0.3, envMapIntensity: 0.85 });
  // high-gloss clear glass: transparent PBR with strong environment reflections
  mats.glass = new THREE.MeshStandardMaterial({
    color: 0xe6f2f3, metalness: 0.0, roughness: 0.035, transparent: true, opacity: 0.24,
    envMapIntensity: 3.8, depthWrite: false, side: THREE.DoubleSide,
  });
  mats.glassEdge = new THREE.MeshStandardMaterial({
    color: 0xd7ecee, metalness: 0.05, roughness: 0.04, transparent: true, opacity: 0.5,
    envMapIntensity: 4.2, depthWrite: false,
  });
  mats.gaugeGlass = new THREE.MeshStandardMaterial({
    color: 0xffffff, metalness: 0.0, roughness: 0.03, transparent: true, opacity: 0.07,
    envMapIntensity: 3.2, depthWrite: false, side: THREE.DoubleSide,
  });
  mats.water = new THREE.MeshStandardMaterial({
    color: 0x5f9ca6, metalness: 0.0, roughness: 0.07, transparent: true, opacity: 0.52,
    envMapIntensity: 1.35, depthWrite: false, side: THREE.DoubleSide,
  });
  mats.waterTop = new THREE.MeshStandardMaterial({
    color: 0xafd8dc, metalness: 0.0, roughness: 0.05, transparent: true, opacity: 0.72,
    envMapIntensity: 1.8, depthWrite: false, side: THREE.DoubleSide,
  });
  mats.coffee = new THREE.MeshStandardMaterial({ color: 0x2c1308, metalness: 0.0, roughness: 0.12, envMapIntensity: 1.5 });
  mats.crema = new THREE.MeshStandardMaterial({
    ...crema, color: 0xffffff, metalness: 0.0, roughness: 0.58, bumpScale: 0.018, envMapIntensity: 0.9,
  });
  mats.coffeeGrounds = new THREE.MeshStandardMaterial({ ...grounds, color: 0xffffff, metalness: 0.0, roughness: 0.95, bumpScale: 0.035, envMapIntensity: 0.35 });
  mats.stream = new THREE.MeshStandardMaterial({ map: streamTex, color: 0xffffff, metalness: 0.0, roughness: 0.16, emissive: 0x2a1208, emissiveIntensity: 0.55, envMapIntensity: 0.8 });
  mats.dialBrew = new THREE.MeshBasicMaterial({ map: dialBrewTex, color: 0xe6ddcd, toneMapped: true });
  mats.dialBoiler = new THREE.MeshBasicMaterial({ map: dialBoilerTex, color: 0xe6ddcd, toneMapped: true });
  mats.display = new THREE.MeshBasicMaterial({ map: displayTexture, toneMapped: false });
  mats.nameplate = new THREE.MeshStandardMaterial({ map: nameplateTex, roughness: 0.34, metalness: 0.55, envMapIntensity: 1.0, emissive: 0xffffff, emissiveMap: nameplateTex, emissiveIntensity: 0.12 });
  mats.waterLabel = new THREE.MeshBasicMaterial({ map: waterLabelTex, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: true });
  mats.grate = new THREE.MeshStandardMaterial({ ...grate, color: 0xffffff, metalness: 0.88, roughness: 0.62, bumpScale: 0.018, envMapIntensity: 1.1 });
  mats.needle = new THREE.MeshBasicMaterial({ color: 0x9e2b1a, toneMapped: true });
  mats.needleBlack = new THREE.MeshBasicMaterial({ color: 0x1d1814, toneMapped: true });
  mats.screenBezel = new THREE.MeshStandardMaterial({ color: 0x15110e, metalness: 0.4, roughness: 0.28, envMapIntensity: 1.0 });
  mats.pcb = new THREE.MeshStandardMaterial({ color: 0x1f4a3a, metalness: 0.15, roughness: 0.55 });
  mats.chip = new THREE.MeshStandardMaterial({ color: 0x111110, metalness: 0.2, roughness: 0.45 });
  mats.wireRed = new THREE.MeshStandardMaterial({ color: 0x8e2f22, metalness: 0.0, roughness: 0.58 });
  mats.wireBlue = new THREE.MeshStandardMaterial({ color: 0x31577a, metalness: 0.0, roughness: 0.58 });
  mats.wireYellow = new THREE.MeshStandardMaterial({ color: 0xc0963d, metalness: 0.0, roughness: 0.58 });
  mats.platform = new THREE.MeshStandardMaterial({ ...limestone, color: 0xebe3d6, metalness: 0.0, roughness: 0.96, bumpScale: 0.02, envMapIntensity: 0.36 });
  mats.floor = new THREE.MeshStandardMaterial({ ...limestoneFloor, color: 0xcabfaf, metalness: 0.0, roughness: 0.98, bumpScale: 0.01, envMapIntensity: 0.25 });
  mats.shadowBlob = new THREE.MeshBasicMaterial({ color: 0x3a2a1c, transparent: true, opacity: 0.26, depthWrite: false, toneMapped: true });
  mats.plume = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });

  /* ---------------- skin variants ---------------- */
  const trimChrome = { map: null, bumpMap: null, roughnessMap: null, color: 0xf4f2ee, metalness: 1.0, roughness: 0.075, envMapIntensity: 1.42 };
  const trimBrass = { ...brushedBrass, color: 0xffffff, metalness: 0.95, roughness: 0.44, bumpScale: 0.012, envMapIntensity: 1.24 };

  const variants = {
    body: {
      brushed: { ...brushedSteel, color: 0xffffff, metalness: 0.86, roughness: 0.58, bumpScale: 0.018, envMapIntensity: 1.12 },
      black: { ...sandBlack, color: 0xffffff, metalness: 0.3, roughness: 0.9, bumpScale: 0.022, envMapIntensity: 1.0 },
      cream: { ...sandCream, color: 0xffffff, metalness: 0.08, roughness: 0.72, bumpScale: 0.014, envMapIntensity: 0.95 },
    },
    fascia: {
      brushed: { ...brushedSteel, color: 0xffffff, metalness: 0.86, roughness: 0.54, bumpScale: 0.015, envMapIntensity: 1.12 },
      black: { ...sandBlack, color: 0xffffff, metalness: 0.3, roughness: 0.86, bumpScale: 0.02, envMapIntensity: 1.0 },
      cream: { ...sandCream, color: 0xffffff, metalness: 0.08, roughness: 0.68, bumpScale: 0.012, envMapIntensity: 0.98 },
    },
    sideInset: {
      charcoal: { ...sandCharcoal, color: 0xffffff, metalness: 0.32, roughness: 0.86, bumpScale: 0.02, envMapIntensity: 1.0 },
      black: { ...sandBlack, color: 0xffffff, metalness: 0.3, roughness: 0.9, bumpScale: 0.022, envMapIntensity: 1.0 },
      oak: { ...woodOak, color: 0xffffff, metalness: 0.0, roughness: 0.7, bumpScale: 0.028, envMapIntensity: 0.92 },
    },
    wood: {
      walnut: { ...woodWalnut, color: 0xffffff, metalness: 0.0, roughness: 0.7, bumpScale: 0.032, envMapIntensity: 0.95 },
      ebony: { ...woodEbony, color: 0xffffff, metalness: 0.0, roughness: 0.64, bumpScale: 0.03, envMapIntensity: 1.0 },
      oak: { ...woodOak, color: 0xffffff, metalness: 0.0, roughness: 0.72, bumpScale: 0.032, envMapIntensity: 0.92 },
    },
    trim: { chrome: trimChrome, brass: trimBrass },
  };

  const SKINS = {
    argento: { body: 'brushed', fascia: 'brushed', sideInset: 'charcoal', wood: 'walnut', trim: 'chrome' },
    notte: { body: 'black', fascia: 'black', sideInset: 'black', wood: 'ebony', trim: 'brass' },
    crema: { body: 'cream', fascia: 'cream', sideInset: 'oak', wood: 'oak', trim: 'brass' },
  };

  function applyVariant(mat, v) {
    mat.map = v.map || null;
    mat.bumpMap = v.bumpMap || null;
    mat.roughnessMap = v.roughnessMap || null;
    mat.color.set(v.color ?? 0xffffff);
    mat.metalness = v.metalness;
    mat.roughness = v.roughness;
    mat.bumpScale = v.bumpScale ?? 0.02;
    mat.envMapIntensity = v.envMapIntensity ?? 1;
    mat.needsUpdate = true;
  }

  let currentSkin = 'argento';
  function setSkin(id) {
    const skin = SKINS[id] || SKINS.argento;
    currentSkin = id in SKINS ? id : 'argento';
    applyVariant(mats.body, variants.body[skin.body]);
    applyVariant(mats.fascia, variants.fascia[skin.fascia]);
    applyVariant(mats.sideInset, variants.sideInset[skin.sideInset]);
    applyVariant(mats.wood, variants.wood[skin.wood]);
    applyVariant(mats.trim, variants.trim[skin.trim]);
    return currentSkin;
  }
  setSkin('argento');

  return {
    mats,
    textures: { particleTex, dialBrewTex, dialBoilerTex, nameplateTex, waterLabelTex, displayTexture, streamTex, brushedSteel },
    SKINS,
    setSkin,
    getSkin: () => currentSkin,
    drawDisplay,
  };
}
