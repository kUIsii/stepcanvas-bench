/* ------------------------------------------------------------------
 * Act II — 坠落 Fall (4.5s – 9.0s)
 * The drop lets go, trails tiny satellites, and falls through slanted
 * dawn light. Camera tracks downward; parallax layers rise past it.
 * Pure function of local time t (seconds since 4.5).
 * ------------------------------------------------------------------ */
import {
  TAU, clamp, clamp01, lerp, smoothstep, easeOutCubic, easeInCubic, easeOutQuad,
  hash, mulberry32, rgba, rgbStr, mixRgb, mixHex, mod, pulse,
  drawFilmFinish, drawVignette, FONTS,
} from '../timeline.js';

const layoutCache = new Map();

/* ----------------------------- layout ----------------------------- */
function buildLayout(env) {
  const portrait = env.aspect === '9:16';
  const { W, H } = env;
  const L = portrait
    ? {
        portrait, W, H,
        dropX: 338, startY: 468, settleY: 640, radius: 47,
        beam: { x0: 642, y0: -100, x1: 20, y1: 1380 },
        midP: H, nearP: H,
        dustCount: 46, glow: { x: 592, y: 122, r: 620 },
        viewLen: 520,
      }
    : {
        portrait, W, H,
        dropX: 625, startY: 340, settleY: 400, radius: 33,
        beam: { x0: 1025, y0: -60, x1: 310, y1: 780 },
        midP: H, nearP: H,
        dustCount: 58, glow: { x: 1046, y: 68, r: 520 },
        viewLen: 430,
      };
  const rng = mulberry32(portrait ? 5501 : 5500);
  L.dust = [];
  for (let i = 0; i < L.dustCount; i++) {
    const big = rng() > 0.86;
    const r = big ? 5 + rng() * 8 : 0.7 + rng() * rng() * 2.1;
    L.dust.push({
      x: rng() * W,
      y: rng() * (H + 140),
      r,
      phase: rng() * TAU,
      speed: 0.25 + rng() * 0.5,
      par: big ? 0.25 + rng() * 0.25 : 0.55 + rng() * 0.75,
      alpha: big ? 0.1 + rng() * 0.1 : 0.35 + rng() * 0.55,
      drift: 12 + rng() * 26,
    });
  }
  // satellite droplets released at the moment of detachment
  const s = portrait ? 1.36 : 1;
  L.sats = [
    { birth: 0.02, ox: -14 * s, oy: -L.radius * 2.25 * s, vx: -22 * s, rise: 28, r: 5.0 * s, phase: 0.4 },
    { birth: 0.075, ox: 13 * s, oy: -L.radius * 2.35 * s, vx: 17 * s, rise: 36, r: 3.9 * s, phase: 1.6 },
    { birth: 0.13, ox: 25 * s, oy: -L.radius * 1.85 * s, vx: 30 * s, rise: 48, r: 3.1 * s, phase: 2.7 },
    { birth: 0.18, ox: -25 * s, oy: -L.radius * 1.7 * s, vx: -34 * s, rise: 42, r: 2.5 * s, phase: 3.5 },
  ];
  return L;
}

function getLayout(env) {
  const key = `${env.aspect}:${env.W}x${env.H}`;
  if (!layoutCache.has(key)) layoutCache.set(key, buildLayout(env));
  return layoutCache.get(key);
}

function beamXAt(L, y) {
  const b = L.beam;
  return b.x0 + (b.x1 - b.x0) * ((y - b.y0) / (b.y1 - b.y0));
}
function beamHalfAt(L, y) {
  const b = L.beam;
  const u = clamp01((y - b.y0) / (b.y1 - b.y0));
  return lerp(L.portrait ? 112 : 90, L.portrait ? 260 : 215, u);
}
function scrollAt(local) {
  return 290 * local + 46 * local * local;
}
function projYAt(L, local) {
  const settleP = easeOutCubic(clamp01(local / 1.15));
  let y = lerp(L.startY, L.settleY, settleP);
  y += Math.sin(local * 1.45 - 0.4) * (L.portrait ? 5 : 6) * smoothstep(0.3, 1.2, local);
  y -= local * (L.portrait ? 2.2 : 1.6);
  return y;
}
function projXAt(L, local) {
  return L.dropX + Math.sin(local * 1.05 + 0.2) * (L.portrait ? 4 : 5) * smoothstep(0.0, 0.8, local);
}

/* ------------------------ generic needle sprite ------------------- */
function needlePts(base, ctrl, tip, s) {
  const u = 1 - s;
  return {
    x: u * u * base.x + 2 * u * s * ctrl.x + s * s * tip.x,
    y: u * u * base.y + 2 * u * s * ctrl.y + s * s * tip.y,
    dx: 2 * u * (ctrl.x - base.x) + 2 * s * (tip.x - ctrl.x),
    dy: 2 * u * (ctrl.y - base.y) + 2 * s * (tip.y - ctrl.y),
  };
}
function stampNeedle(ctx, n, width, colors, blur = 0, alpha = 1, detail = false) {
  const { base, ctrl, tip } = n;
  const segs = 22;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (blur > 0) ctx.filter = `blur(${blur}px)`;
  const g = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
  g.addColorStop(0, colors[0]);
  g.addColorStop(1, colors[1]);
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const s = i / segs;
    const p = needlePts(base, ctrl, tip, s);
    const len = Math.hypot(p.dx, p.dy) || 1;
    const nx = -p.dy / len, ny = p.dx / len;
    const h = 0.5 * width * Math.pow(1 - s, 0.42) * (0.86 + 0.26 * Math.sin(Math.PI * Math.min(1, s * 1.18 + 0.02)));
    if (i === 0) ctx.moveTo(p.x - nx * h, p.y - ny * h);
    else ctx.lineTo(p.x - nx * h, p.y - ny * h);
  }
  for (let i = segs; i >= 0; i--) {
    const s = i / segs;
    const p = needlePts(base, ctrl, tip, s);
    const len = Math.hypot(p.dx, p.dy) || 1;
    const nx = -p.dy / len, ny = p.dx / len;
    const h = 0.5 * width * Math.pow(1 - s, 0.42) * (0.86 + 0.26 * Math.sin(Math.PI * Math.min(1, s * 1.18 + 0.02)));
    ctx.lineTo(p.x + nx * h, p.y + ny * h);
  }
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  if (detail) {
    const eg = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
    eg.addColorStop(0, 'rgba(255,238,196,0)');
    eg.addColorStop(0.6, 'rgba(255,238,196,0.16)');
    eg.addColorStop(1, 'rgba(255,242,206,0.46)');
    ctx.strokeStyle = eg;
    ctx.lineWidth = Math.max(1, width * 0.045);
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const s = 0.08 + (i / 20) * 0.88;
      const p = needlePts(base, ctrl, tip, s);
      const len = Math.hypot(p.dx, p.dy) || 1;
      const nx = -p.dy / len, ny = p.dx / len;
      const h = 0.5 * width * Math.pow(1 - s, 0.42);
      if (i === 0) ctx.moveTo(p.x - nx * h * 0.82, p.y - ny * h * 0.82);
      else ctx.lineTo(p.x - nx * h * 0.82, p.y - ny * h * 0.82);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/* -------------------------- cache layers -------------------------- */
function drawSoftEllipse(ctx, x, y, rx, ry, col, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgbStr(col, alpha));
  g.addColorStop(0.55, rgbStr(col, alpha * 0.55));
  g.addColorStop(1, rgbStr(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function buildShafts(ctx, env, L, strength = 1) {
  const { W, H } = env;
  const b = L.beam;
  const len = Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
  const ux = (b.x1 - b.x0) / len, uy = (b.y1 - b.y0) / len;
  const px = -uy, py = ux;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  function shaft(offset, w0, w1, alphaWarm, alphaCool, blurPx, core = false) {
    const sx = b.x0 + px * offset * 0.7, sy = b.y0 + py * offset * 0.7;
    const ex = b.x1 + px * offset * 1.45, ey = b.y1 + py * offset * 1.45;
    const ax = sx + px * w0, ay = sy + py * w0;
    const bx2 = sx - px * w0, by2 = sy - py * w0;
    const cx2 = ex - px * w1, cy2 = ey - py * w1;
    const dx2 = ex + px * w1, dy2 = ey + py * w1;
    const aw = alphaWarm * strength;
    const ac = alphaCool * strength;
    const g = ctx.createLinearGradient(sx, sy, ex, ey);
    g.addColorStop(0, 'rgba(255,238,200,0)');
    g.addColorStop(0.07, `rgba(255,236,194,${aw})`);
    g.addColorStop(0.33, `rgba(247,233,201,${aw * 0.82})`);
    if (core) {
      g.addColorStop(0.55, `rgba(255,246,220,${ac})`);
      g.addColorStop(0.82, `rgba(190,228,224,${ac * 0.34})`);
    } else {
      g.addColorStop(0.62, `rgba(200,230,224,${aw * 0.34})`);
      g.addColorStop(0.86, `rgba(168,214,214,${aw * 0.1})`);
    }
    g.addColorStop(1, 'rgba(170,214,214,0)');
    ctx.save();
    ctx.filter = `blur(${blurPx}px)`;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(dx2, dy2);
    ctx.lineTo(cx2, cy2);
    ctx.lineTo(bx2, by2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Broad atmospheric fan — every edge is softened by a cached blur so the
  // light reads as volumetric haze, never as hard-cut stripes.
  shaft(0, L.portrait ? 66 : 58, L.portrait ? 250 : 230, 0.112, 0, 30, false);
  shaft(-160, L.portrait ? 34 : 26, L.portrait ? 150 : 126, 0.06, 0, 28, false);
  shaft(172, L.portrait ? 34 : 26, L.portrait ? 146 : 122, 0.056, 0, 28, false);
  shaft(-282, L.portrait ? 20 : 16, L.portrait ? 100 : 82, 0.042, 0, 30, false);
  shaft(288, L.portrait ? 18 : 14, L.portrait ? 86 : 74, 0.036, 0, 26, false);
  // Warm central shaft + gentle pale core crossing the drop
  shaft(0, L.portrait ? 30 : 26, L.portrait ? 122 : 104, 0.115, 0, 18, false);
  shaft(0, L.portrait ? 10 : 8, L.portrait ? 44 : 38, 0.085, 0.14, 10, true);

  // Warm atmospheric glow at the source
  const gx = L.glow.x, gy = L.glow.y, gr = L.glow.r;
  const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
  rg.addColorStop(0, `rgba(255,241,208,${0.52 * strength})`);
  rg.addColorStop(0.24, `rgba(255,232,188,${0.28 * strength})`);
  rg.addColorStop(0.55, `rgba(255,225,176,${0.1 * strength})`);
  rg.addColorStop(1, 'rgba(255,224,172,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function buildMidStrip(ctx, env, L) {
  const { W } = env;
  const P = L.midP;
  const rng = mulberry32(L.portrait ? 7333 : 7330);
  // subtle light pools first
  for (let i = 0; i < 5; i++) {
    const x = rng() * W, y = rng() * P, rx = 120 + rng() * 160, ry = 42 + rng() * 70;
    for (const dy of [-P, 0, P]) drawSoftEllipse(ctx, x, y + dy, rx, ry, [102, 160, 174], 0.055 + rng() * 0.015);
  }
  const clusters = [];
  const count = 6;
  for (let c = 0; c < count; c++) {
    const cx = (rng() * 1.16 - 0.08) * W;
    const cy = (c + rng() * 0.6) * (P / count);
    const angle = -Math.PI / 2 + (rng() - 0.5) * 2.25 + (rng() > 0.5 ? Math.PI : 0);
    const needles = 2 + Math.floor(rng() * 1.8);
    for (let j = 0; j < needles; j++) {
      const len = (L.portrait ? 300 : 290) + rng() * 250;
      const a = angle + (j - (needles - 1) / 2) * 0.26 + (rng() - 0.5) * 0.16;
      const base = { x: cx, y: cy };
      const tip = { x: cx + Math.cos(a) * len, y: cy + Math.sin(a) * len * (L.portrait ? 1.04 : 0.82) };
      const mx = (cx + tip.x) / 2, my = (cy + tip.y) / 2;
      const nx = -(tip.y - cy) / len, ny = (tip.x - cx) / len;
      const bend = (rng() - 0.5) * len * 0.34;
      const ctrl = { x: mx + nx * bend, y: my + ny * bend };
      clusters.push({ n: { base, ctrl, tip }, width: 22 + rng() * 22, blur: 5 + rng() * 2.4, alpha: 0.64 + rng() * 0.22 });
    }
  }
  // A few warm rim-lit stems, kept very soft
  const lit = [];
  for (let i = 0; i < 3; i++) {
    const cx = rng() * W, cy = rng() * P, len = 200 + rng() * 200;
    const a = -Math.PI / 2 + (rng() - 0.5) * 2.2 + (rng() > 0.5 ? Math.PI : 0);
    lit.push({
      n: {
        base: { x: cx, y: cy },
        ctrl: { x: cx + Math.cos(a) * len * 0.5 + (rng() - 0.5) * 80, y: cy + Math.sin(a) * len * 0.5 + (rng() - 0.5) * 80 },
        tip: { x: cx + Math.cos(a) * len, y: cy + Math.sin(a) * len },
      },
      width: 2.2 + rng() * 1.8,
    });
  }
  ctx.save();
  for (const c of clusters) {
    for (const dy of [-P, 0, P]) {
      stampNeedle(ctx, { base: { x: c.n.base.x, y: c.n.base.y + dy }, ctrl: { x: c.n.ctrl.x, y: c.n.ctrl.y + dy }, tip: { x: c.n.tip.x, y: c.n.tip.y + dy } }, c.width, ['rgba(6,31,40,0.94)', 'rgba(10,42,51,0.42)'], c.blur, c.alpha);
    }
  }
  // warm rim filaments
  ctx.lineCap = 'round';
  for (const it of lit) {
    for (const dy of [-P, 0, P]) {
      const g = ctx.createLinearGradient(it.n.base.x, it.n.base.y + dy, it.n.tip.x, it.n.tip.y + dy);
      g.addColorStop(0, 'rgba(255,236,196,0)');
      g.addColorStop(0.55, 'rgba(255,236,196,0.1)');
      g.addColorStop(1, 'rgba(255,242,214,0.2)');
      ctx.save();
      ctx.filter = 'blur(7px)';
      ctx.strokeStyle = g;
      ctx.lineWidth = it.width;
      ctx.beginPath();
      ctx.moveTo(it.n.base.x + 26, it.n.base.y + dy - 6);
      ctx.quadraticCurveTo(it.n.ctrl.x + 22, it.n.ctrl.y + dy - 4, it.n.tip.x, it.n.tip.y + dy);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function buildNearStrip(ctx, env, L) {
  const { W } = env;
  const P = L.nearP;
  const rng = mulberry32(L.portrait ? 8222 : 8220);
  const shapes = [];
  for (let i = 0; i < 3; i++) {
    const cx = (rng() * 1.15 - 0.075) * W;
    const cy = (i + rng() * 0.55) * (P / 3);
    const angle = -Math.PI / 2 + (rng() - 0.5) * 2.0 + (rng() > 0.45 ? Math.PI : 0);
    const len = (L.portrait ? 520 : 540) + rng() * 240;
    const tip = { x: cx + Math.cos(angle) * len, y: cy + Math.sin(angle) * len * 0.92 };
    const mx = (cx + tip.x) / 2, my = (cy + tip.y) / 2;
    const nx = -(tip.y - cy) / len, ny = (tip.x - cx) / len;
    const bend = (rng() - 0.5) * len * 0.32;
    shapes.push({ base: { x: cx, y: cy }, ctrl: { x: mx + nx * bend, y: my + ny * bend }, tip, width: 40 + rng() * 20, blur: 9 + rng() * 4, alpha: 0.6 + rng() * 0.18 });
  }
  for (const s of shapes) {
    for (const dy of [-P, 0, P]) {
      stampNeedle(ctx, { base: { x: s.base.x, y: s.base.y + dy }, ctrl: { x: s.ctrl.x, y: s.ctrl.y + dy }, tip: { x: s.tip.x, y: s.tip.y + dy } }, s.width, ['rgba(3,20,28,0.95)', 'rgba(6,30,38,0.3)'], s.blur, s.alpha);
    }
  }
  // big foreground bokeh discs
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const cols = [[255, 236, 194], [168, 214, 220], [255, 230, 184]];
  for (let i = 0; i < 4; i++) {
    const x = rng() * W, y = rng() * P, r = 30 + rng() * 56;
    const col = cols[i % cols.length];
    for (const dy of [-P, 0, P]) {
      const g = ctx.createRadialGradient(x, y + dy, r * 0.1, x, y + dy, r);
      g.addColorStop(0, rgbStr(col, 0.11));
      g.addColorStop(0.7, rgbStr(col, 0.075));
      g.addColorStop(0.92, rgbStr(col, 0.045));
      g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y + dy, r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Blit a wrapping strip, cropping source vertically so only visible pixels are painted. */
function drawStrip(ctx, env, layer, P, offset, alpha = 1) {
  const { W, H, pxScaleX, pxScaleY } = env;
  const o = mod(offset, P);
  ctx.save();
  ctx.globalAlpha *= alpha;
  const blit = (top) => {
    const y0 = Math.max(0, top);
    const y1 = Math.min(H, top + P);
    if (y1 - y0 < 0.5) return;
    const srcY = (y0 - top) * pxScaleY;
    const srcH = (y1 - y0) * pxScaleY;
    ctx.drawImage(layer, 0, srcY, layer.width, srcH, 0, y0, W, y1 - y0);
  };
  blit(-o);
  blit(P - o);
  ctx.restore();
}

/* ---------------------------- background -------------------------- */
function buildBackdrop(ctx, env, L, deep) {
  const { W, H } = env;
  const top = mixHex('#d6e4e8', '#274f5e', deep);
  const mid = mixHex('#a6c2ca', '#123745', deep);
  const bot = mixHex('#6d929d', '#051820', deep);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // cool light column left of centre
  const cool = ctx.createRadialGradient(W * 0.28, H * 0.44, 8, W * 0.28, H * 0.44, W * 0.62);
  cool.addColorStop(0, `rgba(64,139,150,${0.16 * deep})`);
  cool.addColorStop(0.6, `rgba(34,94,108,${0.08 * deep})`);
  cool.addColorStop(1, 'rgba(20,70,84,0)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, W, H);

  // dawn glow from the upper-right source
  const glowWeight = 0.35 + 0.65 * deep;
  const gl = ctx.createRadialGradient(L.glow.x, L.glow.y, 0, L.glow.x, L.glow.y, L.glow.r);
  gl.addColorStop(0, `rgba(255,241,207,${0.5 * glowWeight})`);
  gl.addColorStop(0.28, `rgba(255,231,186,${0.23 * glowWeight})`);
  gl.addColorStop(0.62, `rgba(255,224,174,${0.07 * deep})`);
  gl.addColorStop(1, 'rgba(255,224,174,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(0, 0, W, H);

  // deeper floor shadow so type breathes
  const floor = ctx.createLinearGradient(0, H * 0.68, 0, H);
  floor.addColorStop(0, 'rgba(3,17,24,0)');
  floor.addColorStop(1, `rgba(3,17,24,${0.5 * deep})`);
  ctx.fillStyle = floor;
  ctx.fillRect(0, H * 0.66, W, H * 0.34);

  // Distant pine boughs framing the top corners (landscape), out of focus
  if (deep > 0.5 && !L.portrait) {
    stampNeedle(ctx, { base: { x: -90, y: -76 }, ctrl: { x: 148, y: 34 }, tip: { x: 426, y: 214 } }, 72,
      ['rgba(4,26,36,0.9)', 'rgba(8,36,46,0.26)'], 19, 0.36);
    stampNeedle(ctx, { base: { x: -50, y: -46 }, ctrl: { x: 170, y: 86 }, tip: { x: 390, y: 286 } }, 44,
      ['rgba(5,29,38,0.85)', 'rgba(10,40,50,0.22)'], 15, 0.28);
    stampNeedle(ctx, { base: { x: 1370, y: -48 }, ctrl: { x: 1124, y: 66 }, tip: { x: 942, y: 244 } }, 64,
      ['rgba(3,22,32,0.9)', 'rgba(7,33,43,0.24)'], 18, 0.3);
  }

  // Volumetric shafts are part of the cached backdrop
  buildShafts(ctx, env, L, deep > 0.5 ? 1.08 : 0.55);
  drawVignette(ctx, env, { vignette: 0.5, vignetteColor: [1, 9, 14], vignetteInner: 0.4 });
}

/* --------------------------- dust / motes ------------------------- */
function drawDust(ctx, env, L, local, t, front) {
  const { W, H } = env;
  const scroll = scrollAt(local);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < L.dust.length; i++) {
    if ((i % 4 === 0) !== front) continue;
    const p = L.dust[i];
    const y = mod(p.y - scroll * p.par + Math.sin(t * 0.42 + p.phase) * 26, H + 140) - 70;
    const x = p.x + Math.sin(t * 0.37 + p.phase) * p.drift + Math.sin(t * 0.9 + p.phase * 1.7) * p.drift * 0.4;
    const bx = beamXAt(L, y);
    const half = beamHalfAt(L, y);
    const inBeam = Math.exp(-Math.pow(Math.abs(x - bx) / (half * 0.92), 2));
    const energy = 0.16 + 0.84 * inBeam;
    const tw = 0.5 + 0.5 * Math.sin(t * (0.75 + p.speed) + p.phase * 1.3);
    const a = p.alpha * energy * (0.38 + 0.62 * tw);
    const col = mixRgb([146, 198, 214], [255, 237, 198], inBeam);
    if (p.r > 3.2) {
      const r = p.r;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgbStr(col, a * 0.6));
      g.addColorStop(0.64, rgbStr(col, a * 0.5));
      g.addColorStop(0.9, rgbStr(col, a * 0.34));
      g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    } else {
      const gr = ctx.createRadialGradient(x, y, 0, x, y, p.r * 3.4);
      gr.addColorStop(0, rgbStr(col, a * 0.55));
      gr.addColorStop(0.4, rgbStr(col, a * 0.2));
      gr.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(x, y, p.r * 3.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgbStr(col, Math.min(1, a * 1.35));
      ctx.beginPath();
      ctx.arc(x, y, p.r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ------------------------------ water ----------------------------- */
function traceFreeDrop(ctx, cx, cy, rx, ry, tail) {
  const top = cy - ry * (1 + tail);
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.bezierCurveTo(cx + rx * 0.34, cy - ry * (1 + tail * 0.16), cx + rx * 0.95, cy - ry * 0.56, cx + rx, cy + ry * 0.1);
  ctx.bezierCurveTo(cx + rx * 1.03, cy + ry * 0.7, cx + rx * 0.59, cy + ry * 1.01, cx, cy + ry * 1.01);
  ctx.bezierCurveTo(cx - rx * 0.59, cy + ry * 1.01, cx - rx * 1.03, cy + ry * 0.7, cx - rx, cy + ry * 0.1);
  ctx.bezierCurveTo(cx - rx * 0.95, cy - ry * 0.56, cx - rx * 0.34, cy - ry * (1 + tail * 0.16), cx, top);
  ctx.closePath();
}

function drawGhost(ctx, cx, cy, rx, ry, tail, rot, alpha) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = 'screen';
  traceFreeDrop(ctx, 0, 0, rx, ry, tail);
  const g = ctx.createLinearGradient(0, -ry * (1.3 + tail), 0, ry * 1.02);
  g.addColorStop(0, `rgba(198,238,236,${alpha * 0.25})`);
  g.addColorStop(0.42, `rgba(178,230,232,${alpha})`);
  g.addColorStop(0.83, `rgba(112,196,206,${alpha * 0.6})`);
  g.addColorStop(1, `rgba(90,172,188,${alpha * 0.08})`);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = `rgba(214,244,240,${alpha * 0.6})`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawGlint(ctx, x, y, len, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, len * 2.2);
  glow.addColorStop(0, `rgba(255,252,240,${0.55 * alpha})`);
  glow.addColorStop(0.32, `rgba(255,244,214,${0.2 * alpha})`);
  glow.addColorStop(1, 'rgba(255,244,214,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, len * 2.2, 0, TAU);
  ctx.fill();
  const ray = (ang, l, w) => {
    const g = ctx.createLinearGradient(0, 0, Math.cos(ang) * l, Math.sin(ang) * l);
    g.addColorStop(0, `rgba(255,255,250,${0.95 * alpha})`);
    g.addColorStop(0.3, `rgba(255,248,228,${0.5 * alpha})`);
    g.addColorStop(1, 'rgba(255,244,216,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-Math.cos(ang) * l * 0.32, -Math.sin(ang) * l * 0.32);
    ctx.lineTo(Math.cos(ang) * l, Math.sin(ang) * l);
    ctx.stroke();
  };
  ray(0.3, len, Math.max(0.9, len * 0.075));
  ray(0.3 - Math.PI / 2, len * 0.86, Math.max(0.9, len * 0.075));
  ray(0.3 + Math.PI / 4, len * 0.3, Math.max(0.7, len * 0.045));
  ray(0.3 - 3 * Math.PI / 4, len * 0.3, Math.max(0.7, len * 0.045));
  ctx.fillStyle = `rgba(255,255,250,${0.95 * alpha})`;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, len * 0.1), 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawFreeDrop(ctx, env, L, local, cx, cy, rx, ry, tail, rot) {
  const r = L.radius;
  ctx.save();
  ctx.translate(cx, cy);

  // warm backlight halo
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const haloR = r * 3.7;
  const halo = ctx.createRadialGradient(r * 0.15, r * 0.1, r * 0.12, r * 0.15, r * 0.1, haloR);
  halo.addColorStop(0, 'rgba(255,246,218,0.3)');
  halo.addColorStop(0.3, 'rgba(255,236,194,0.17)');
  halo.addColorStop(0.65, 'rgba(176,226,228,0.06)');
  halo.addColorStop(1, 'rgba(160,220,226,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(r * 0.15, r * 0.1, haloR, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.rotate(rot);
  const topY = -ry * (1 + tail);
  const bottomY = ry * 1.01;

  // clipped glass interior
  ctx.save();
  traceFreeDrop(ctx, 0, 0, rx, ry, tail);
  ctx.clip();

  const bg = ctx.createLinearGradient(0, topY, 0, bottomY);
  bg.addColorStop(0, 'rgba(186,231,233,0.32)');
  bg.addColorStop(0.2, 'rgba(79,150,164,0.44)');
  bg.addColorStop(0.58, 'rgba(22,77,94,0.66)');
  bg.addColorStop(1, 'rgba(5,32,46,0.9)');
  ctx.fillStyle = bg;
  ctx.fillRect(-rx * 1.4, topY - 4, rx * 2.8, bottomY - topY + 10);

  // diagonal refracted beam streak
  const beamG = ctx.createLinearGradient(rx * 0.82, -ry * 0.96, -rx * 0.7, ry * 0.88);
  beamG.addColorStop(0, 'rgba(255,241,204,0)');
  beamG.addColorStop(0.3, 'rgba(255,239,199,0.2)');
  beamG.addColorStop(0.52, 'rgba(255,245,220,0.4)');
  beamG.addColorStop(0.72, 'rgba(160,227,223,0.16)');
  beamG.addColorStop(1, 'rgba(120,205,210,0)');
  ctx.fillStyle = beamG;
  ctx.fillRect(-rx * 1.4, topY, rx * 2.8, bottomY - topY);

  // dark upper refracted interior
  const dark = ctx.createRadialGradient(rx * 0.05, -ry * 0.62, rx * 0.06, rx * 0.02, -ry * 0.45, rx * 1.05);
  dark.addColorStop(0, 'rgba(3,25,38,0.5)');
  dark.addColorStop(0.5, 'rgba(7,38,52,0.26)');
  dark.addColorStop(1, 'rgba(12,52,66,0)');
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(0, -ry * 0.5, rx * 0.9, ry * 0.56, 0, 0, TAU);
  ctx.fill();

  // Caustic window low-left (light transmitted through the drop)
  const caustic = ctx.createRadialGradient(-rx * 0.2, ry * 0.46, rx * 0.03, -rx * 0.16, ry * 0.45, rx * 0.8);
  caustic.addColorStop(0, 'rgba(255,250,230,0.94)');
  caustic.addColorStop(0.24, 'rgba(240,240,210,0.7)');
  caustic.addColorStop(0.5, 'rgba(134,214,210,0.4)');
  caustic.addColorStop(0.82, 'rgba(70,164,182,0.1)');
  caustic.addColorStop(1, 'rgba(60,150,172,0)');
  ctx.fillStyle = caustic;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.18, ry * 0.44, rx * 0.68, ry * 0.43, -0.16, 0, TAU);
  ctx.fill();

  // bright curved lens line in lower third
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const arcG = ctx.createLinearGradient(-rx, ry * 0.3, rx, ry * 0.98);
  arcG.addColorStop(0, 'rgba(255,247,220,0.16)');
  arcG.addColorStop(0.42, 'rgba(255,250,232,0.72)');
  arcG.addColorStop(1, 'rgba(164,230,224,0.2)');
  ctx.strokeStyle = arcG;
  ctx.lineWidth = Math.max(1.3, rx * 0.08);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, ry * 0.08, rx * 0.85, ry * 0.88, 0, 0.24 * Math.PI, 0.74 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // dark inner edge
  traceFreeDrop(ctx, 0, 0, rx, ry, tail);
  ctx.strokeStyle = 'rgba(3,24,36,0.42)';
  ctx.lineWidth = Math.max(3.4, rx * 0.3);
  ctx.stroke();
  traceFreeDrop(ctx, 0, 0, rx, ry, tail);
  ctx.strokeStyle = 'rgba(2,20,30,0.64)';
  ctx.lineWidth = Math.max(1.8, rx * 0.13);
  ctx.stroke();

  // inner rim light along lower-right
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const rimIn = ctx.createLinearGradient(rx * 0.1, ry * 0.9, rx, 0);
  rimIn.addColorStop(0, 'rgba(255,244,214,0.12)');
  rimIn.addColorStop(0.55, 'rgba(255,247,222,0.64)');
  rimIn.addColorStop(1, 'rgba(255,247,222,0.05)');
  ctx.strokeStyle = rimIn;
  ctx.lineWidth = Math.max(1.2, rx * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.89, ry * 0.89, 0, 0.08, 0.86);
  ctx.stroke();
  ctx.restore();
  ctx.restore(); // clip

  // outer contour
  traceFreeDrop(ctx, 0, 0, rx, ry, tail);
  ctx.strokeStyle = 'rgba(4,28,40,0.44)';
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Specular window (upper right, facing the light)
  const hx = rx * 0.36, hy = -ry * 0.42;
  ctx.save();
  const sg = ctx.createRadialGradient(hx, hy, 0, hx, hy, rx * 0.64);
  sg.addColorStop(0, 'rgba(255,255,250,0.9)');
  sg.addColorStop(0.34, 'rgba(255,250,236,0.38)');
  sg.addColorStop(1, 'rgba(255,248,228,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(hx, hy, rx * 0.62, ry * 0.45, -0.6, 0, TAU);
  ctx.fill();

  ctx.translate(hx + rx * 0.03, hy - ry * 0.01);
  ctx.rotate(-0.6);
  const wg = ctx.createLinearGradient(-rx * 0.34, 0, rx * 0.34, 0);
  wg.addColorStop(0, 'rgba(255,255,252,0.22)');
  wg.addColorStop(0.32, 'rgba(255,255,252,0.96)');
  wg.addColorStop(0.8, 'rgba(255,252,242,0.72)');
  wg.addColorStop(1, 'rgba(255,250,236,0.12)');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.33, ry * 0.135, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // rim light on outer sun-facing edge
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const rimG = ctx.createLinearGradient(0, -ry, rx, ry * 0.2);
  rimG.addColorStop(0, 'rgba(255,246,218,0.1)');
  rimG.addColorStop(0.55, 'rgba(255,246,218,0.72)');
  rimG.addColorStop(1, 'rgba(255,246,218,0.14)');
  ctx.strokeStyle = rimG;
  ctx.lineWidth = Math.max(1.1, rx * 0.042);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.975, ry * 0.955, 0, -1.18, 0.32);
  ctx.stroke();
  ctx.restore();

  // Glint star — blooms as the drop crosses the shaft
  const crossing = pulse(local, 1.7, 0.5);
  const gl = clamp01(0.62 + 0.22 * Math.sin(local * 4.2) + 0.34 * crossing);
  drawGlint(ctx, hx + rx * 0.2, hy - ry * 0.05, rx * (0.58 + 0.12 * crossing), gl);

  ctx.restore();
}

function drawSatellite(ctx, x, y, r, alpha, stretch = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  // tiny stretched droplet
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, stretch);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.34, r * 0.05, 0, 0, r * 1.08);
  g.addColorStop(0, 'rgba(250,254,248,0.95)');
  g.addColorStop(0.3, 'rgba(156,216,220,0.7)');
  g.addColorStop(0.7, 'rgba(34,100,116,0.72)');
  g.addColorStop(1, 'rgba(8,42,56,0.9)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,250,0.95)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.36, r * 0.3, r * 0.18, -0.55, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  glow.addColorStop(0, 'rgba(255,246,218,0.34)');
  glow.addColorStop(0.45, 'rgba(255,238,198,0.12)');
  glow.addColorStop(1, 'rgba(255,238,198,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------ render ---------------------------- */
export function render(ctx, env, t, absoluteT = 4.5 + t) {
  const L = getLayout(env);
  const { W, H } = env;
  const local = t;
  const scroll = scrollAt(local);
  // Plunge into the shadowed air almost immediately; the pale dawn layer only
  // lingers as a 0.35s afterglow so white chrome never sits on a bright plate.
  const deep = smoothstep(-0.5, 0.35, local);

  const midLayer = env.makeLayer('fall-mid', W, L.midP, (c) => buildMidStrip(c, env, L));
  const nearLayer = env.makeLayer('fall-near', W, L.nearP, (c) => buildNearStrip(c, env, L));
  const dawnLayer = env.makeLayer('fall-bg-dawn', W, H, (c) => buildBackdrop(c, env, L, 0));
  const deepLayer = env.makeLayer('fall-bg-deep', W, H, (c) => buildBackdrop(c, env, L, 1));

  ctx.drawImage(deepLayer, 0, 0, W, H);
  if (deep < 0.998) {
    ctx.save();
    ctx.globalAlpha = 1 - deep;
    ctx.drawImage(dawnLayer, 0, 0, W, H);
    ctx.restore();
  }

  // Mid & near forest leaving upward (softly blurred pine silhouettes)
  const stripIn = smoothstep(0.02, 0.62, local);
  drawStrip(ctx, env, midLayer, L.midP, scroll * 0.82, stripIn * (0.5 + 0.5 * deep));
  drawStrip(ctx, env, nearLayer, L.nearP, scroll * 1.32, stripIn * 0.84);

  // Back dust
  drawDust(ctx, env, L, local, absoluteT, false);

  // A last breath of bright morning at the very top edge as we drop away
  if (local < 0.5) {
    const m = 1 - smoothstep(0.0, 0.5, local);
    const mg = ctx.createLinearGradient(0, 0, 0, H * 0.34);
    mg.addColorStop(0, `rgba(226,239,242,${0.18 * m})`);
    mg.addColorStop(1, 'rgba(190,220,226,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, W, H * 0.34);
  }

  // --- drop trajectory and shape oscillation ---
  const r = L.radius;
  const cx = projXAt(L, local);
  const cy = projYAt(L, local);
  const osc = Math.cos(local * 7.2 + 0.3) * Math.exp(-0.05 * local);
  const tail = 0.26 + 0.22 * Math.exp(-3.8 * local) + 0.072 * osc * Math.exp(-0.1 * local);
  const rx = r * (1 - 0.052 * osc + 0.012 * Math.sin(local * 3.1 + 0.2));
  const ry = r * (1 + 0.072 * osc + 0.012 * Math.cos(local * 2.6) + 0.11 * Math.exp(-4.5 * local));
  const rot = 0.05 * Math.sin(local * 3.2 + 0.4) * Math.exp(-0.045 * local);

  // Horizontal anamorphic breath through the drop
  const streakA = (0.72 + 0.28 * Math.sin(local * 2.1 + 0.5)) * smoothstep(0.05, 0.7, local);
  const streakLen = L.portrait ? 270 : 360;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(cx, cy + ry * 0.05);
  ctx.scale(1, 0.026);
  const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, streakLen);
  sg.addColorStop(0, `rgba(255,246,222,${0.22 * streakA})`);
  sg.addColorStop(0.32, `rgba(255,238,200,${0.1 * streakA})`);
  sg.addColorStop(1, 'rgba(255,238,200,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, streakLen, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const lineG = ctx.createLinearGradient(cx - streakLen * 0.82, 0, cx + streakLen * 0.82, 0);
  lineG.addColorStop(0, 'rgba(255,244,216,0)');
  lineG.addColorStop(0.42, `rgba(255,244,216,${0.1 * streakA})`);
  lineG.addColorStop(0.5, `rgba(255,250,236,${0.32 * streakA})`);
  lineG.addColorStop(0.58, `rgba(255,244,216,${0.1 * streakA})`);
  lineG.addColorStop(1, 'rgba(255,244,216,0)');
  ctx.fillStyle = lineG;
  ctx.fillRect(cx - streakLen * 0.82, cy + ry * 0.05 - 0.6, streakLen * 1.64, 1.2);
  ctx.restore();

  // Ghost trails (restrained motion blur layers above the falling drop)
  const ghostDist = L.portrait ? 40 : 33;
  for (let k = 3; k >= 1; k--) {
    const gy = cy - k * ghostDist * (0.84 + 0.1 * local);
    const gx = cx - k * 0.6 + Math.sin(local * 1.05 + 0.2 - k * 0.2) * 0.9;
    const ga = [0, 0.03, 0.048, 0.07][k] * smoothstep(0.08, 0.55, local) * (1 - 0.05 * k);
    drawGhost(ctx, gx, gy, rx * (1 - 0.045 * k), ry * (0.92 + 0.035 * k), tail + 0.04 * k, rot * (1 - 0.1 * k), ga);
  }

  // Satellite droplets just after release
  if (local < 1.25) {
    for (let i = 0; i < L.sats.length; i++) {
      const s = L.sats[i];
      const age = local - s.birth;
      if (age <= 0 || age > 1.0) continue;
      const a = smoothstep(0.0, 0.05, age) * (1 - smoothstep(0.42, 0.95, age));
      const sx = L.dropX + s.ox + s.vx * age + Math.sin(age * 8 + s.phase) * 2.2;
      const camDrop = projYAt(L, local) - L.startY;
      const sy = L.startY + s.oy - s.rise * age - 36 * age * age - camDrop * 0.52 + Math.sin(age * 6.5 + s.phase) * 1.6;
      const stretch = 1 + 0.5 * Math.exp(-5 * age);
      drawSatellite(ctx, sx, sy, s.r * (1 - 0.25 * age), a, stretch);
      // tiny tail filament during the first instants
      if (age < 0.28) {
        const tailA = (1 - age / 0.28) * a;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const tg = ctx.createLinearGradient(sx, sy - s.r, sx, sy - s.r - 26 * (0.4 + age * 2.2));
        tg.addColorStop(0, `rgba(214,244,242,${0.55 * tailA})`);
        tg.addColorStop(1, 'rgba(214,244,242,0)');
        ctx.strokeStyle = tg;
        ctx.lineWidth = Math.max(0.8, s.r * 0.34);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy - s.r * 0.6);
        ctx.lineTo(sx + 1.2, sy - s.r - 26 * (0.4 + age * 2.2));
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Main drop
  drawFreeDrop(ctx, env, L, local, cx, cy, rx, ry, tail, rot);

  // Front sparkle dust
  drawDust(ctx, env, L, local, absoluteT, true);

  drawFilmFinish(ctx, env, absoluteT, { vignette: 0, grain: 0.085 });
}

export function warm(env) {
  const L = getLayout(env);
  const { W, H } = env;
  env.makeLayer('fall-mid', W, L.midP, (c) => buildMidStrip(c, env, L));
  env.makeLayer('fall-near', W, L.nearP, (c) => buildNearStrip(c, env, L));
  env.makeLayer('fall-bg-dawn', W, H, (c) => buildBackdrop(c, env, L, 0));
  env.makeLayer('fall-bg-deep', W, H, (c) => buildBackdrop(c, env, L, 1));
}

export default { render, warm };
