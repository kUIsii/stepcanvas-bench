/* ------------------------------------------------------------------
 * Act I — 凝结 Condense (0.0s – 4.5s)
 * Macro backlit pine needle in morning mist; a dew drop gathers at its tip.
 * Everything is a pure function of local time t (seconds).
 * ------------------------------------------------------------------ */
import {
  TAU, clamp, clamp01, lerp, smoothstep, smootherstep, easeOutCubic, easeInCubic,
  hash, hash2, mulberry32, rgba, rgbStr, noise1,
  drawFilmFinish, drawVignette, FONTS,
} from '../timeline.js';

const layoutCache = new Map();

/* ------------------------- needle geometry ------------------------ */
function quadPoint(base, ctrl, tip, s) {
  const u = 1 - s;
  return {
    x: u * u * base.x + 2 * u * s * ctrl.x + s * s * tip.x,
    y: u * u * base.y + 2 * u * s * ctrl.y + s * s * tip.y,
  };
}
function quadTangent(base, ctrl, tip, s) {
  const u = 1 - s;
  return {
    x: 2 * u * (ctrl.x - base.x) + 2 * s * (tip.x - ctrl.x),
    y: 2 * u * (ctrl.y - base.y) + 2 * s * (tip.y - ctrl.y),
  };
}
function needleHalfWidth(s, width) {
  const bump = 0.86 + 0.26 * Math.sin(Math.PI * Math.min(1, s * 1.18 + 0.02));
  return 0.5 * width * bump * Math.pow(1 - s, 0.42);
}
function needleFrame(n, s) {
  const p = quadPoint(n.base, n.ctrl, n.tip, s);
  const d = quadTangent(n.base, n.ctrl, n.tip, s);
  const len = Math.hypot(d.x, d.y) || 1;
  // n = (-dy, dx): points to the lower/right side for left-to-right needles.
  return { p, nx: -d.y / len, ny: d.x / len, tx: d.x / len, ty: d.y / len };
}

function buildNeedlePath(ctx, n, width, segments = 40) {
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const s = i / segments;
    const f = needleFrame(n, s);
    const h = needleHalfWidth(s, width);
    const x = f.p.x - f.nx * h;
    const y = f.p.y - f.ny * h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const s = i / segments;
    const f = needleFrame(n, s);
    const h = needleHalfWidth(s, width);
    ctx.lineTo(f.p.x + f.nx * h, f.p.y + f.ny * h);
  }
  ctx.closePath();
}

function drawNeedle(ctx, n, width, o = {}) {
  const { base, ctrl, tip } = n;
  const segments = o.segments || 40;
  const g = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
  const cols = o.colors || ['#153d38', '#2a5a4b', '#507c60', '#9aa477'];
  const stops = o.stops || [0, 0.42, 0.78, 1];
  for (let i = 0; i < cols.length; i++) g.addColorStop(stops[i], cols[i]);

  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (o.blur) ctx.filter = `blur(${o.blur}px)`;

  buildNeedlePath(ctx, n, width, segments);
  ctx.fillStyle = g;
  ctx.fill();

  if (o.shading !== false) {
    // Cylindrical shading across the needle: dark lower side, warm upper side.
    ctx.save();
    buildNeedlePath(ctx, n, width, segments);
    ctx.clip();
    const f = needleFrame(n, 0.48);
    const h = needleHalfWidth(0.48, width);
    const cg = ctx.createLinearGradient(
      f.p.x + f.nx * h, f.p.y + f.ny * h,
      f.p.x - f.nx * h, f.p.y - f.ny * h
    );
    cg.addColorStop(0, 'rgba(3,28,32,0.36)');
    cg.addColorStop(0.46, 'rgba(0,0,0,0)');
    cg.addColorStop(0.8, 'rgba(255,244,208,0.14)');
    cg.addColorStop(1, 'rgba(255,246,214,0.34)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, 1700, 1500);
    ctx.restore();
  }
  if (o.detail !== false) {
    // Center vein
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const s = 0.06 + (i / 30) * 0.88;
      const f = needleFrame(n, s);
      if (i === 0) ctx.moveTo(f.p.x, f.p.y);
      else ctx.lineTo(f.p.x, f.p.y);
    }
    ctx.strokeStyle = 'rgba(206,232,205,0.15)';
    ctx.lineWidth = Math.max(0.7, width * 0.032);
    ctx.stroke();

    // Lit upper edge
    const eg = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
    eg.addColorStop(0, 'rgba(255,247,218,0)');
    eg.addColorStop(0.35, 'rgba(255,246,214,0.16)');
    eg.addColorStop(0.82, 'rgba(255,245,212,0.52)');
    eg.addColorStop(1, 'rgba(255,246,220,0.72)');
    ctx.beginPath();
    for (let i = 0; i <= 34; i++) {
      const s = 0.08 + (i / 34) * 0.905;
      const f = needleFrame(n, s);
      const h = needleHalfWidth(s, width);
      const inset = Math.max(0.6, h * 0.1);
      const x = f.p.x - f.nx * (h - inset);
      const y = f.p.y - f.ny * (h - inset);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = eg;
    ctx.lineWidth = Math.max(0.9, width * 0.055);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Fine longitudinal fibres
    for (const off of [-0.46, -0.24, 0.08, 0.34]) {
      ctx.beginPath();
      for (let i = 0; i <= 26; i++) {
        const s = 0.08 + (i / 26) * 0.84;
        const f = needleFrame(n, s);
        const h = needleHalfWidth(s, width);
        const x = f.p.x + f.nx * h * off;
        const y = f.p.y + f.ny * h * off;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = off < 0 ? 'rgba(236,245,214,0.085)' : 'rgba(4,32,32,0.12)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Soft dark lower contour
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const s = 0.05 + (i / 30) * 0.93;
      const f = needleFrame(n, s);
      const h = needleHalfWidth(s, width);
      const x = f.p.x + f.nx * (h - 0.5);
      const y = f.p.y + f.ny * (h - 0.5);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(4,27,31,0.32)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

/* ----------------------------- layout ----------------------------- */
function buildLayout(env) {
  const portrait = env.aspect === '9:16';
  const { W, H } = env;
  if (portrait) {
    const hero = { base: { x: -110, y: 296 }, ctrl: { x: 150, y: 356 }, tip: { x: 388, y: 430 }, width: 36 };
    const L = {
      portrait: true,
      sun: { x: 556, y: 214 },
      hero,
      attach: { x: hero.tip.x - 6, y: hero.tip.y + 5 },
      maxR: 50,
      secondary: [
        { base: { x: -100, y: 332 }, ctrl: { x: 110, y: 226 }, tip: { x: 356, y: 142 }, width: 26, blur: 1.3,
          colors: ['#173f3c', '#2a5b4c', '#5a8264', '#a7ae7c'] },
        { base: { x: -90, y: 348 }, ctrl: { x: 84, y: 552 }, tip: { x: 246, y: 692 }, width: 28, blur: 1.1,
          colors: ['#123936', '#204c43', '#416e58', '#849a71'] },
        { base: { x: -120, y: 270 }, ctrl: { x: 100, y: 190 }, tip: { x: 296, y: 76 }, width: 27, blur: 2.3,
          colors: ['#275754', '#39695f', '#6a9080', '#adb68c'] },
      ],
      far: [
        { base: { x: -200, y: 40 }, ctrl: { x: 40, y: 74 }, tip: { x: 310, y: 124 }, width: 54, blur: 24, alpha: 0.34, colors: ['rgba(55,102,101,0.9)', 'rgba(64,112,108,0.45)'] },
        { base: { x: -180, y: 166 }, ctrl: { x: 60, y: 158 }, tip: { x: 374, y: 62 }, width: 46, blur: 20, alpha: 0.25, colors: ['rgba(64,108,108,0.85)', 'rgba(86,128,122,0.35)'] },
        { base: { x: -190, y: 938 }, ctrl: { x: 16, y: 998 }, tip: { x: 310, y: 1082 }, width: 56, blur: 22, alpha: 0.36, colors: ['rgba(38,78,82,0.9)', 'rgba(58,98,100,0.4)'] },
        { base: { x: -160, y: 1118 }, ctrl: { x: 84, y: 1082 }, tip: { x: 390, y: 1184 }, width: 50, blur: 18, alpha: 0.3, colors: ['rgba(31,68,74,0.9)', 'rgba(54,92,95,0.4)'] },
        { base: { x: 840, y: 144 }, ctrl: { x: 656, y: 186 }, tip: { x: 564, y: 304 }, width: 44, blur: 18, alpha: 0.22, colors: ['rgba(72,113,112,0.85)', 'rgba(92,132,126,0.38)'] },
        { base: { x: 820, y: 974 }, ctrl: { x: 652, y: 1052 }, tip: { x: 558, y: 1188 }, width: 54, blur: 20, alpha: 0.26, colors: ['rgba(34,73,78,0.9)', 'rgba(56,95,97,0.4)'] },
      ],
      fg: [
        { base: { x: 850, y: 1324 }, ctrl: { x: 676, y: 1180 }, tip: { x: 574, y: 1072 }, width: 62, blur: 15, alpha: 0.54, colors: ['rgba(10,42,40,0.96)', 'rgba(20,58,50,0.5)'] },
        { base: { x: -80, y: 1370 }, ctrl: { x: 34, y: 1264 }, tip: { x: 136, y: 1206 }, width: 46, blur: 19, alpha: 0.34, colors: ['rgba(11,40,40,0.95)', 'rgba(21,58,52,0.45)'] },
      ],
      fgBounds: { x: 0, y: 1004, w: 720, h: 276 },
      dewS: [0.36, 0.48, 0.6, 0.72, 0.83],
      dewR: [2.5, 4.2, 2.8, 4.8, 2.3],
      dewRScale: 1.38,
      rayAngles: [2.02, 2.24, 2.42, 2.62, 2.8],
      bokehCount: 18,
      dustCount: 26,
      raysLen: 980,
    };
    attachExtras(L, env);
    return L;
  }

  const hero = { base: { x: -80, y: 224 }, ctrl: { x: 318, y: 296 }, tip: { x: 760, y: 336 }, width: 35 };
  const L = {
    portrait: false,
    sun: { x: 1016, y: 130 },
    hero,
    attach: { x: hero.tip.x - 6, y: hero.tip.y + 5 },
    maxR: 34,
    secondary: [
      { base: { x: -72, y: 284 }, ctrl: { x: 206, y: 202 }, tip: { x: 504, y: 154 }, width: 20, blur: 1.2,
        colors: ['#1b453f', '#2c5d4e', '#5e8365', '#a2aa78'] },
      { base: { x: -64, y: 296 }, ctrl: { x: 140, y: 428 }, tip: { x: 402, y: 506 }, width: 22, blur: 1.1,
        colors: ['#133b38', '#214d43', '#426e58', '#7d986e'] },
      { base: { x: -104, y: 196 }, ctrl: { x: 118, y: 148 }, tip: { x: 330, y: 86 }, width: 24, blur: 2.2,
        colors: ['#275654', '#3a6a60', '#6a9080', '#adb68c'] },
    ],
    far: [
      { base: { x: -190, y: -24 }, ctrl: { x: 54, y: 18 }, tip: { x: 342, y: 82 }, width: 46, blur: 20, alpha: 0.32, colors: ['rgba(52,98,98,0.9)', 'rgba(74,118,114,0.4)'] },
      { base: { x: -166, y: 86 }, ctrl: { x: 48, y: 132 }, tip: { x: 322, y: 240 }, width: 38, blur: 16, alpha: 0.36, colors: ['rgba(42,84,86,0.9)', 'rgba(66,108,106,0.4)'] },
      { base: { x: -176, y: 190 }, ctrl: { x: 40, y: 242 }, tip: { x: 262, y: 350 }, width: 42, blur: 14, alpha: 0.31, colors: ['rgba(38,78,81,0.9)', 'rgba(62,102,102,0.4)'] },
      { base: { x: -146, y: 646 }, ctrl: { x: 58, y: 604 }, tip: { x: 334, y: 540 }, width: 48, blur: 18, alpha: 0.3, colors: ['rgba(38,78,82,0.9)', 'rgba(62,100,102,0.4)'] },
    ],
    fg: [
      { base: { x: 1376, y: 772 }, ctrl: { x: 1170, y: 678 }, tip: { x: 1064, y: 568 }, width: 60, blur: 13, alpha: 0.56, colors: ['rgba(11,43,40,0.96)', 'rgba(21,60,52,0.5)'] },
      { base: { x: 1362, y: 816 }, ctrl: { x: 1218, y: 788 }, tip: { x: 1132, y: 684 }, width: 42, blur: 16, alpha: 0.38, colors: ['rgba(12,42,40,0.95)', 'rgba(24,62,55,0.4)'] },
    ],
    fgBounds: { x: 950, y: 446, w: 330, h: 274 },
    dewS: [0.34, 0.475, 0.595, 0.71, 0.82],
    dewR: [2.1, 3.5, 2.5, 3.9, 1.9],
    dewRScale: 1.0,
    rayAngles: [2.14, 2.34, 2.52, 2.7],
    bokehCount: 17,
    dustCount: 30,
    raysLen: 920,
  };
  attachExtras(L, env);
  return L;
}

function attachPointOnUnderside(n, s) {
  const f = needleFrame(n, s);
  const h = needleHalfWidth(s, n.width);
  return { x: f.p.x - 2, y: f.p.y + Math.max(0.3, f.ny) * h + 0.7 };
}

function attachExtras(L, env) {
  const { W, H } = env;
  L.attach = attachPointOnUnderside(L.hero, L.portrait ? 0.962 : 0.972);
  const rng = mulberry32(L.portrait ? 7719 : 4419);
  // Soft bokeh discs, mostly in the sun quadrant.
  L.bokeh = [];
  for (let i = 0; i < L.bokehCount; i++) {
    const x = L.sun.x + (rng() * 2.0 - 1.02) * (L.portrait ? 380 : 560);
    const y = L.sun.y + (rng() * 1.55 - 0.45) * (L.portrait ? 500 : 470);
    const r = 12 + rng() * rng() * (L.portrait ? 82 : 92);
    const warm = rng() > 0.38;
    const col = warm ? [255, 240, 206] : [196, 228, 232];
    const alpha = 0.06 + rng() * 0.11;
    if (x > -r && x < W + r && y > -r && y < H + r) L.bokeh.push({ x, y, r, col, alpha });
  }
  // Drifting dust / pollen motes.
  L.dust = [];
  for (let i = 0; i < L.dustCount; i++) {
    L.dust.push({
      x: rng() * W,
      y: (L.portrait ? 0.12 : 0.04) * H + rng() * (L.portrait ? 0.66 : 0.86) * H,
      r: 0.7 + rng() * rng() * (L.portrait ? 4.4 : 3.8),
      phase: rng() * TAU,
      speed: 0.2 + rng() * 0.45,
      warm: rng() > 0.32,
      alpha: 0.25 + rng() * 0.5,
      amp: 7 + rng() * 16,
    });
  }
  // Dew micro-droplets sitting on the lit edge of the hero needle.
  const n = L.hero;
  L.dew = L.dewS.map((s, i) => {
    const r = L.dewR[i] * L.dewRScale;
    const f = needleFrame(n, s);
    const h = needleHalfWidth(s, n.width);
    return {
      x: f.p.x - f.nx * (h + r * 0.46),
      y: f.p.y - f.ny * (h + r * 0.46),
      r,
      phase: i * 1.9 + 0.4,
      speed: 0.5 + (i % 3) * 0.23,
    };
  });
}

function getLayout(env) {
  const key = `${env.aspect}:${env.W}x${env.H}`;
  if (!layoutCache.has(key)) layoutCache.set(key, buildLayout(env));
  return layoutCache.get(key);
}

/* -------------------------- static layers ------------------------- */
function drawBackground(ctx, env, L) {
  const { W, H } = env;
  const portrait = L.portrait;

  // Morning mist base
  const base = ctx.createLinearGradient(0, 0, W * 0.85, H);
  base.addColorStop(0, '#f1f5f5');
  base.addColorStop(0.38, '#e2eaed');
  base.addColorStop(0.72, '#d1dfe4');
  base.addColorStop(1, '#bfd2d9');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Cool depth lower-left
  const cool = ctx.createRadialGradient(W * 0.06, H * 0.98, 10, W * 0.06, H * 0.98, W * (portrait ? 0.85 : 0.55));
  cool.addColorStop(0, 'rgba(71,116,124,0.34)');
  cool.addColorStop(0.55, 'rgba(96,140,146,0.14)');
  cool.addColorStop(1, 'rgba(120,160,165,0)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, W, H);

  // Warm dawn sun wash
  const sw = ctx.createRadialGradient(L.sun.x, L.sun.y, 6, L.sun.x, L.sun.y, (portrait ? 560 : 640));
  sw.addColorStop(0, 'rgba(255,247,224,0.96)');
  sw.addColorStop(0.16, 'rgba(255,242,212,0.78)');
  sw.addColorStop(0.45, 'rgba(255,235,198,0.34)');
  sw.addColorStop(1, 'rgba(255,232,196,0)');
  ctx.fillStyle = sw;
  ctx.fillRect(0, 0, W, H);

  // Bright core of the sun, softly clipped by the tree line
  const core = ctx.createRadialGradient(L.sun.x, L.sun.y, 0, L.sun.x, L.sun.y, portrait ? 130 : 165);
  core.addColorStop(0, 'rgba(255,253,244,0.95)');
  core.addColorStop(0.3, 'rgba(255,248,226,0.62)');
  core.addColorStop(1, 'rgba(255,244,212,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, W, H);

  // Far out-of-focus pine silhouettes
  for (const n of L.far) {
    drawNeedle(ctx, n, n.width, { colors: n.colors, alpha: n.alpha, blur: n.blur, detail: false, shading: false, segments: 22 });
  }

  // Bokeh
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const b of L.bokeh) {
    const g = ctx.createRadialGradient(b.x, b.y, b.r * 0.08, b.x, b.y, b.r);
    g.addColorStop(0, rgbStr(b.col, b.alpha * 1.15));
    g.addColorStop(0.62, rgbStr(b.col, b.alpha * 0.68));
    g.addColorStop(0.9, rgbStr(b.col, b.alpha * 0.42));
    g.addColorStop(1, rgbStr(b.col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgbStr(b.col, b.alpha * 0.62);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 0.9, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // Secondary needles (behind the hero)
  const ordered = [...L.secondary].sort((a, b) => (b.blur || 0) - (a.blur || 0));
  for (const n of ordered) {
    drawNeedle(ctx, n, n.width, { colors: n.colors, blur: n.blur || 0, segments: 32 });
  }

  // Hero needle
  drawNeedle(ctx, L.hero, L.hero.width, {
    colors: ['#103833', '#245446', '#4b795d', '#8a9d6c', '#c7c38c'],
    stops: [0, 0.34, 0.68, 0.9, 1],
    segments: 46,
  });

  // A second, thinner hero highlight for extra crispness
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const n = L.hero;
  const hg = ctx.createLinearGradient(n.base.x, n.base.y, n.tip.x, n.tip.y);
  hg.addColorStop(0, 'rgba(255,247,219,0)');
  hg.addColorStop(0.6, 'rgba(255,246,218,0.1)');
  hg.addColorStop(0.92, 'rgba(255,246,214,0.42)');
  hg.addColorStop(1, 'rgba(255,250,230,0.2)');
  ctx.beginPath();
  for (let i = 0; i <= 34; i++) {
    const s = 0.48 + (i / 34) * 0.5;
    const f = needleFrame(n, s);
    const h = needleHalfWidth(s, n.width);
    const x = f.p.x - f.nx * (h * 0.56);
    const y = f.p.y - f.ny * (h * 0.56);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = hg;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Lens vignette baked into the cached backdrop
  drawVignette(ctx, env, { vignette: 0.25, vignetteColor: [22, 52, 64], vignetteInner: 0.48 });
}

function drawForeground(ctx, env, L) {
  const { W, H } = env;
  ctx.save();
  for (const n of L.fg) {
    drawNeedle(ctx, n, n.width, { colors: n.colors, alpha: n.alpha, blur: n.blur, detail: false, shading: false, segments: 22 });
  }
  // Soft foreground bokeh at the edges
  ctx.globalCompositeOperation = 'screen';
  const spots = L.portrait
    ? [
        { x: 610, y: 1118, r: 88, a: 0.13, c: [255, 242, 214] },
        { x: 574, y: 1206, r: 48, a: 0.11, c: [208, 235, 236] },
      ]
    : [
        { x: 1180, y: 566, r: 96, a: 0.14, c: [255, 242, 214] },
        { x: 1112, y: 660, r: 54, a: 0.11, c: [214, 238, 238] },
      ];
  for (const s of spots) {
    const g = ctx.createRadialGradient(s.x, s.y, s.r * 0.1, s.x, s.y, s.r);
    g.addColorStop(0, rgbStr(s.c, s.a));
    g.addColorStop(0.72, rgbStr(s.c, s.a * 0.7));
    g.addColorStop(1, rgbStr(s.c, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // (Bottom mist is already part of the cached backdrop; keeping the
  // foreground layer free of full-width gradients avoids a visible crop seam.)
}

/* -------------------------- dynamic elements ---------------------- */
function drawRays(ctx, env, L, t) {
  const { W, H } = env;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < L.rayAngles.length; i++) {
    const a = L.rayAngles[i];
    const len = L.raysLen * (0.82 + 0.18 * hash(i + 2.2));
    const wid = (L.portrait ? 46 : 40) + 26 * hash(i * 1.7 + 0.3);
    const ex = L.sun.x + Math.cos(a) * len;
    const ey = L.sun.y + Math.sin(a) * len;
    const dx = Math.cos(a) * len;
    const dy = Math.sin(a) * len;
    const px = -dy / len;
    const py = dx / len;
    const g = ctx.createLinearGradient(L.sun.x, L.sun.y, ex, ey);
    const flick = 0.62 + 0.38 * Math.sin(t * 0.42 + i * 1.7);
    g.addColorStop(0, 'rgba(255,247,224,0)');
    g.addColorStop(0.16, `rgba(255,244,214,${0.11 * flick})`);
    g.addColorStop(0.5, `rgba(255,240,208,${0.062 * flick})`);
    g.addColorStop(1, 'rgba(255,236,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(L.sun.x, L.sun.y);
    ctx.lineTo(L.sun.x + dx + px * wid, L.sun.y + dy + py * wid);
    ctx.lineTo(L.sun.x + dx - px * wid, L.sun.y + dy - py * wid);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawDust(ctx, env, L, t, front = false) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < L.dust.length; i++) {
    const d = L.dust[i];
    if ((i % 3 === 0) !== front) continue;
    const x = d.x + Math.sin(t * d.speed + d.phase) * d.amp + Math.sin(t * 0.21 + d.phase * 2.2) * 10;
    const y = d.y + Math.cos(t * d.speed * 0.8 + d.phase * 1.4) * d.amp * 0.7 - t * (1.2 + (i % 5) * 0.4);
    const tw = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * (0.9 + d.speed) + d.phase * 1.7));
    const c = d.warm ? [255, 244, 214] : [226, 244, 244];
    const a = d.alpha * tw;
    if (d.r > 2.4) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, d.r * 2.6);
      g.addColorStop(0, rgbStr(c, a * 0.95));
      g.addColorStop(0.45, rgbStr(c, a * 0.32));
      g.addColorStop(1, rgbStr(c, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, d.r * 2.6, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = rgbStr(c, a);
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMicroDew(ctx, x, y, r, alpha, t, phase) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  // contact shadow on needle
  ctx.fillStyle = 'rgba(8,40,40,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.86, r * 0.95, r * 0.35, 0, 0, TAU);
  ctx.fill();

  const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.34, r * 0.1, x, y, r * 1.08);
  g.addColorStop(0, 'rgba(247,252,247,0.92)');
  g.addColorStop(0.28, 'rgba(148,200,203,0.68)');
  g.addColorStop(0.68, 'rgba(35,92,101,0.72)');
  g.addColorStop(1, 'rgba(9,42,52,0.86)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();

  // bottom transmitted light
  const cg = ctx.createRadialGradient(x + r * 0.08, y + r * 0.42, 0, x + r * 0.08, y + r * 0.42, r * 0.62);
  cg.addColorStop(0, 'rgba(255,247,220,0.9)');
  cg.addColorStop(0.5, 'rgba(226,240,222,0.36)');
  cg.addColorStop(1, 'rgba(226,240,222,0)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(x + r * 0.08, y + r * 0.42, r * 0.62, 0, TAU);
  ctx.fill();

  // specular
  ctx.fillStyle = 'rgba(255,255,250,0.96)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y - r * 0.38, r * 0.3, r * 0.19, -0.55, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,45,54,0.34)';
  ctx.lineWidth = Math.max(0.6, r * 0.08);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.97, 0.1, 1.45);
  ctx.stroke();

  const tw = Math.pow(0.5 + 0.5 * Math.sin(t * 2.1 + phase), 5);
  if (tw > 0.03) {
    ctx.globalCompositeOperation = 'screen';
    const gl = ctx.createRadialGradient(x - r * 0.3, y - r * 0.38, 0, x - r * 0.3, y - r * 0.38, r * 2.6);
    gl.addColorStop(0, `rgba(255,252,238,${0.8 * tw})`);
    gl.addColorStop(0.4, `rgba(255,244,212,${0.26 * tw})`);
    gl.addColorStop(1, 'rgba(255,244,212,0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.38, r * 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function traceHangingDrop(ctx, attachX, attachY, cx, cy, rx, ry, neckLen, neckHalf) {
  const k = ry / rx;
  const bottom = cy + ry * 0.99;
  ctx.beginPath();
  ctx.moveTo(attachX - neckHalf, attachY);
  ctx.bezierCurveTo(
    attachX - neckHalf - rx * 0.08, attachY + neckLen * 0.45,
    cx - rx * 0.9, cy - k * rx * 0.76,
    cx - rx, cy - ry * 0.06
  );
  ctx.bezierCurveTo(
    cx - rx * 1.01, cy + ry * 0.56,
    cx - rx * 0.56, bottom,
    cx, bottom
  );
  ctx.bezierCurveTo(
    cx + rx * 0.56, bottom,
    cx + rx * 1.01, cy + ry * 0.56,
    cx + rx, cy - ry * 0.06
  );
  ctx.bezierCurveTo(
    cx + rx * 0.9, cy - k * rx * 0.76,
    attachX + neckHalf + rx * 0.08, attachY + neckLen * 0.45,
    attachX + neckHalf, attachY
  );
  ctx.closePath();
}

function drawDrop(ctx, L, t, attachX, attachY, cx, cy, rx, ry, neckLen, neckHalf, neckP) {
  const R = Math.max(rx, 0.8);
  // Backlit lens halo behind the drop
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const haloR = R * (3.6 + 0.2 * Math.sin(t * 1.7));
  const halo = ctx.createRadialGradient(cx + R * 0.2, cy - R * 0.05, R * 0.15, cx + R * 0.2, cy - R * 0.05, haloR);
  halo.addColorStop(0, 'rgba(255,248,226,0.34)');
  halo.addColorStop(0.32, 'rgba(255,242,212,0.17)');
  halo.addColorStop(0.68, 'rgba(255,238,204,0.06)');
  halo.addColorStop(1, 'rgba(255,238,204,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx + R * 0.2, cy - R * 0.05, haloR, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Clip interior
  ctx.save();
  traceHangingDrop(ctx, attachX, attachY, cx, cy, rx, ry, neckLen, neckHalf);
  ctx.clip();

  // Body gradient — morning mist seen through glass
  const bg = ctx.createLinearGradient(cx, attachY, cx, cy + ry);
  bg.addColorStop(0, 'rgba(240,248,246,0.5)');
  bg.addColorStop(0.26, 'rgba(146,192,197,0.46)');
  bg.addColorStop(0.58, 'rgba(48,110,122,0.6)');
  bg.addColorStop(1, 'rgba(8,42,55,0.84)');
  ctx.fillStyle = bg;
  ctx.fillRect(cx - rx * 1.6, attachY - 3, rx * 3.2, neckLen + ry * 2.5 + 8);

  // Inverted dark tree/sky band in the upper interior
  const dark = ctx.createRadialGradient(cx - rx * 0.12, cy - ry * 0.52, rx * 0.04, cx - rx * 0.05, cy - ry * 0.36, rx * 1.0);
  dark.addColorStop(0, 'rgba(8,42,48,0.5)');
  dark.addColorStop(0.42, 'rgba(14,54,60,0.34)');
  dark.addColorStop(0.76, 'rgba(22,68,74,0.1)');
  dark.addColorStop(1, 'rgba(20,64,70,0)');
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.05, cy - ry * 0.45, rx * 0.9, ry * 0.5, -0.1, 0, TAU);
  ctx.fill();

  // Refracted sunrise in the lower interior
  const gl = ctx.createRadialGradient(cx - rx * 0.06, cy + ry * 0.42, rx * 0.02, cx - rx * 0.02, cy + ry * 0.4, rx * 0.9);
  gl.addColorStop(0, 'rgba(255,251,236,0.98)');
  gl.addColorStop(0.28, 'rgba(253,238,198,0.84)');
  gl.addColorStop(0.58, 'rgba(204,235,220,0.44)');
  gl.addColorStop(0.86, 'rgba(128,194,196,0.12)');
  gl.addColorStop(1, 'rgba(100,170,178,0)');
  ctx.fillStyle = gl;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.01, cy + ry * 0.4, rx * 0.9, ry * 0.48, -0.06, 0, TAU);
  ctx.fill();

  // Inverted horizon glint
  ctx.strokeStyle = 'rgba(255,252,240,0.66)';
  ctx.lineWidth = Math.max(1, rx * 0.06);
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.16, rx * 0.7, ry * 0.56, 0, 0.16 * Math.PI, 0.86 * Math.PI);
  ctx.stroke();

  // Bright caustic rim inside the bottom of the drop
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const arc = ctx.createLinearGradient(cx - rx, cy + ry * 0.5, cx + rx, cy + ry);
  arc.addColorStop(0, 'rgba(255,247,220,0.24)');
  arc.addColorStop(0.55, 'rgba(255,249,228,0.8)');
  arc.addColorStop(1, 'rgba(196,236,226,0.34)');
  ctx.strokeStyle = arc;
  ctx.lineWidth = Math.max(1.4, rx * 0.095);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.04, rx * 0.86, ry * 0.86, 0, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // Dark inner refracted edge
  traceHangingDrop(ctx, attachX, attachY, cx, cy, rx, ry, neckLen, neckHalf);
  ctx.strokeStyle = 'rgba(6,33,43,0.36)';
  ctx.lineWidth = Math.max(3.0, rx * 0.27);
  ctx.stroke();
  traceHangingDrop(ctx, attachX, attachY, cx, cy, rx, ry, neckLen, neckHalf);
  ctx.strokeStyle = 'rgba(5,28,37,0.54)';
  ctx.lineWidth = Math.max(1.6, rx * 0.12);
  ctx.stroke();
  ctx.restore();

  // Delicate outer contour
  if (R > 2) {
    traceHangingDrop(ctx, attachX, attachY, cx, cy, rx, ry, neckLen, neckHalf);
    ctx.strokeStyle = 'rgba(12,46,56,0.34)';
    ctx.lineWidth = 1.05;
    ctx.stroke();
  }

  // Specular window, upper right (sun side)
  const hx = cx + rx * 0.34;
  const hy = cy - ry * 0.42;
  ctx.save();
  const sg = ctx.createRadialGradient(hx, hy, 0, hx, hy, rx * 0.62);
  sg.addColorStop(0, 'rgba(255,255,250,0.92)');
  sg.addColorStop(0.38, 'rgba(255,251,238,0.36)');
  sg.addColorStop(1, 'rgba(255,248,228,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(hx, hy, rx * 0.62, ry * 0.46, -0.6, 0, TAU);
  ctx.fill();

  // Crisp window reflection
  ctx.translate(hx + rx * 0.03, hy - ry * 0.01);
  ctx.rotate(-0.58);
  const wg = ctx.createLinearGradient(-rx * 0.32, 0, rx * 0.32, 0);
  wg.addColorStop(0, 'rgba(255,255,252,0.25)');
  wg.addColorStop(0.35, 'rgba(255,255,252,0.96)');
  wg.addColorStop(0.8, 'rgba(255,252,242,0.7)');
  wg.addColorStop(1, 'rgba(255,250,236,0.1)');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.31, ry * 0.135, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Small secondary bounce on the lower-left edge
  ctx.save();
  ctx.strokeStyle = 'rgba(233,246,234,0.5)';
  ctx.lineWidth = Math.max(0.9, rx * 0.036);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.88, ry * 0.88, 0, 0.58 * Math.PI, 1.02 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // Warm outer rim on the sun-facing edge
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const rimG = ctx.createLinearGradient(cx, cy - ry, cx + rx, cy);
  rimG.addColorStop(0, 'rgba(255,248,224,0.08)');
  rimG.addColorStop(1, 'rgba(255,247,220,0.7)');
  ctx.strokeStyle = rimG;
  ctx.lineWidth = Math.max(1, rx * 0.04);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.98, ry * 0.975, 0, -1.28, -0.12);
  ctx.stroke();
  ctx.restore();

  // Meniscus where the drop touches the needle
  if (neckHalf > 1.7) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,251,236,0.6)';
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(attachX - neckHalf * 1.25, attachY + 0.4);
    ctx.quadraticCurveTo(attachX, attachY - 1.4, attachX + neckHalf * 1.25, attachY + 0.4);
    ctx.stroke();
    ctx.restore();
  }

  // Pulsing glint star
  const pulseA = 0.62 + 0.24 * Math.sin(t * 3.4 + 0.4) + 0.3 * Math.exp(-Math.pow((t - 2.65) / 0.2, 2));
  const intensity = clamp(pulseA, 0, 1.25) * clamp(R / 18, 0.25, 1.1);
  drawGlintStar(ctx, hx + rx * 0.15, hy - ry * 0.02, Math.max(2.2, rx * 0.42), intensity, 0.35);
}

function drawGlintStar(ctx, x, y, len, alpha, rot = 0) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(x, y);
  ctx.rotate(rot);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, len * 2.1);
  glow.addColorStop(0, `rgba(255,252,240,${0.6 * alpha})`);
  glow.addColorStop(0.3, `rgba(255,246,220,${0.22 * alpha})`);
  glow.addColorStop(1, 'rgba(255,246,220,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, len * 2.1, 0, TAU);
  ctx.fill();

  const drawRay = (ang, l, w) => {
    const g = ctx.createLinearGradient(0, 0, Math.cos(ang) * l, Math.sin(ang) * l);
    g.addColorStop(0, `rgba(255,255,252,${0.95 * alpha})`);
    g.addColorStop(0.28, `rgba(255,250,236,${0.52 * alpha})`);
    g.addColorStop(1, 'rgba(255,248,226,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-Math.cos(ang) * l * 0.36, -Math.sin(ang) * l * 0.36);
    ctx.lineTo(Math.cos(ang) * l, Math.sin(ang) * l);
    ctx.stroke();
  };
  drawRay(0, len, Math.max(0.9, len * 0.075));
  drawRay(-Math.PI / 2, len * 0.92, Math.max(0.9, len * 0.075));
  drawRay(Math.PI / 4, len * 0.32, Math.max(0.7, len * 0.045));
  drawRay(-3 * Math.PI / 4, len * 0.32, Math.max(0.7, len * 0.045));
  ctx.fillStyle = `rgba(255,255,252,${0.96 * alpha})`;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, len * 0.11), 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------ render ---------------------------- */
export function render(ctx, env, t) {
  const L = getLayout(env);
  const { W, H } = env;
  const bgLayer = env.makeLayer('condense-bg', W, H, (c) => drawBackground(c, env, L));
  const fb = L.fgBounds;
  const fgLayer = env.makeSubLayer('condense-fg', fb.x, fb.y, fb.w, fb.h, (c) => drawForeground(c, env, L));

  // Slow macro push-in towards the drop, in sync with its swelling
  const zp = 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t / 4.5));
  const zs = 1 + 0.055 * zp;
  const camFx = L.portrait ? 368 : 690, camFy = L.portrait ? 458 : 330;
  ctx.save();
  ctx.translate(camFx, camFy);
  ctx.scale(zs, zs);
  ctx.translate(-camFx + (L.portrait ? -5 : -14) * zp, -camFy + (L.portrait ? 5 : -2) * zp);

  ctx.drawImage(bgLayer, 0, 0, W, H);
  drawRays(ctx, env, L, t);
  drawDust(ctx, env, L, t, false);

  // Micro dew on the hero needle
  for (const d of L.dew) {
    const breathe = 1 + 0.025 * Math.sin(t * 1.3 + d.phase);
    drawMicroDew(ctx, d.x, d.y, d.r * breathe, 1, t, d.phase);
  }

  // --- drop growth & stretch ---
  const grow = 0.055 + 0.945 * smootherstep(0.05, 3.72, t);
  const appear = smoothstep(0.0, 0.3, t);
  const rBase = L.maxR * grow;
  const neckP = smootherstep(3.5, 4.4, t);
  const breathe = (0.02 * Math.sin(t * 2.95 + 0.6) + 0.008 * Math.sin(t * 5.7 + 0.2)) * Math.pow(grow, 1.3);
  const rx = rBase * (1 + breathe - 0.055 * neckP);
  const ry = rBase * (1 + breathe * 0.65 + 0.05 * neckP);
  const neckLen = (5.0 + 11.6 * neckP + 2.4 * Math.pow(neckP, 3)) * (L.portrait ? 1.42 : 1);
  const neckHalf = Math.max(0.95, rx * 0.3 * (1 - 0.86 * Math.pow(neckP, 1.45)));
  const wobble = (Math.sin(t * 2.35 + 0.3) * 0.85 + 0.4 * Math.sin(t * 4.6)) * Math.pow(grow, 1.4);
  const attachX = L.attach.x;
  const attachY = L.attach.y;
  const cx = attachX + wobble + neckP * 1.6 * Math.sin(t * 5.2);
  const cy = attachY + neckLen + ry * 0.82;

  ctx.save();
  ctx.globalAlpha = appear;
  drawDrop(ctx, L, t, attachX, attachY, cx, cy, rx, ry, neckLen, neckHalf, neckP);
  ctx.restore();

  drawDust(ctx, env, L, t, true);

  // Foreground out-of-focus framing (cropped cache)
  ctx.drawImage(fgLayer.canvas, fgLayer.x, fgLayer.y, fgLayer.w, fgLayer.h);

  // Subtle horizontal lens breath across the drop at peak bloom
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const flareA = clamp01(smoothstep(0.6, 1.6, t)) * clamp01(1 - smoothstep(4.0, 4.45, t)) * (0.1 + 0.04 * Math.sin(t * 1.8));
  const fy = cy + ry * 0.02;
  const fl = ctx.createLinearGradient(cx - rx * 7, fy, cx + rx * 7, fy);
  fl.addColorStop(0, 'rgba(255,246,222,0)');
  fl.addColorStop(0.44, `rgba(255,244,216,${flareA * 0.45})`);
  fl.addColorStop(0.5, `rgba(255,250,236,${flareA})`);
  fl.addColorStop(0.56, `rgba(255,244,216,${flareA * 0.45})`);
  fl.addColorStop(1, 'rgba(255,246,222,0)');
  ctx.fillStyle = fl;
  ctx.fillRect(cx - rx * 7, fy - 0.75, rx * 14, 1.5);
  ctx.restore();

  ctx.restore(); // camera push-in

  drawFilmFinish(ctx, env, t, { vignette: 0, grain: 0.075 });
}

export function warm(env) {
  const L = getLayout(env);
  const { W, H } = env;
  env.makeLayer('condense-bg', W, H, (c) => drawBackground(c, env, L));
  const fb = L.fgBounds;
  env.makeSubLayer('condense-fg', fb.x, fb.y, fb.w, fb.h, (c) => drawForeground(c, env, L));
}

export default { render, warm };
