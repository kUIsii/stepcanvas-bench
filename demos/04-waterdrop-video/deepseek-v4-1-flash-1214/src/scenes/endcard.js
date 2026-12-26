/* ------------------------------------------------------------------
 * Act IV — 落版 End Card (13.5s – 18.0s)
 * Ripples distill into a fine-line concentric emblem; morning paper,
 * the 露生 / DEWBORN wordmark and the slogan settle and hold.
 * Pure function of local time v (seconds since 13.5).
 * ------------------------------------------------------------------ */
import {
  TAU, clamp, clamp01, lerp, fract, smoothstep, easeOutCubic, easeInCubic, easeInOutCubic,
  easeOutQuint, easeOutBack, easeOutExpo, hash, hash2, mulberry32, rgba, rgbStr, pulse,
  drawFilmFinish, drawVignette, FONTS, trackedText, measureTracked,
} from '../timeline.js';

const layoutCache = new Map();
const WIPE_DURATION = 0.78;

function buildLayout(env) {
  const portrait = env.aspect === '9:16';
  const { W, H } = env;
  if (portrait) {
    const L = {
      portrait, W, H,
      wipe: { x: 360, y: 690 },
      ex: 360, ey: 470, R: 90,
      brandY: 738, brandSize: 98, brandTrack: 20,
      latinY: 792, latinSize: 20, latinTrack: 15.5,
      lineY: 827, lineW: 58,
      sloganY: 896, sloganSize: 27, sloganTrack: 5.4,
      footerY: 1128, footerSize: 10,
      topY: 88,
      arcs: [],
    };
    attachExtras(L, env);
    return L;
  }
  const L = {
    portrait, W, H,
    wipe: { x: 640, y: 392 },
    ex: 640, ey: 242, R: 82,
    brandY: 427, brandSize: 72, brandTrack: 14,
    latinY: 467, latinSize: 18.5, latinTrack: 12,
    lineY: 496, lineW: 48,
    sloganY: 545, sloganSize: 23, sloganTrack: 5,
    footerY: 588, footerSize: 10.2,
    topY: 54,
    arcs: [],
  };
  attachExtras(L, env);
  return L;
}

function attachExtras(L) {
  const rng = mulberry32(L.portrait ? 3102 : 3101);
  // dust motes on the page
  L.paperDust = [];
  for (let i = 0; i < (L.portrait ? 16 : 18); i++) {
    L.paperDust.push({
      x: rng() * L.W,
      y: rng() * L.H * 0.86,
      r: 0.7 + rng() * 1.8,
      phase: rng() * TAU,
      speed: 0.2 + rng() * 0.35,
      alpha: 0.1 + rng() * 0.18,
      warm: rng() > 0.32,
      drift: 8 + rng() * 18,
    });
  }
  // faint large ripple orbits in the paper background
  const R = L.R;
  L.arcs = [
    { r: 1.95, a0: 0, a1: TAU, col: [23, 58, 70], alpha: 0.05, w: 1.05 },
    { r: 2.78, a0: -2.68, a1: -0.64, col: [23, 58, 70], alpha: 0.06, w: 1.1 },
    { r: 2.78, a0: 0.28, a1: 1.36, col: [23, 58, 70], alpha: 0.048, w: 1.0 },
    { r: 3.78, a0: -0.26, a1: 0.98, col: [23, 58, 70], alpha: 0.052, w: 1.1 },
    { r: 3.78, a0: 2.62, a1: 4.05, col: [23, 58, 70], alpha: 0.042, w: 1.0 },
    { r: 4.98, a0: -2.25, a1: -1.24, col: [23, 58, 70], alpha: 0.042, w: 1.0 },
    { r: 4.98, a0: 0.5, a1: 1.42, col: [23, 58, 70], alpha: 0.04, w: 1.0 },
    { r: 2.32, a0: -1.18, a1: -0.64, col: [176, 138, 85], alpha: 0.14, w: 1.35 },
    { r: 6.4, a0: -1.0, a1: 0.35, col: [23, 58, 70], alpha: 0.035, w: 1.0 },
    { r: 6.4, a0: 1.82, a1: 2.75, col: [23, 58, 70], alpha: 0.035, w: 1.0 },
  ];
  L.fiber = [];
  for (let i = 0; i < 300; i++) {
    L.fiber.push({
      x: rng() * L.W,
      y: rng() * L.H,
      len: 1.5 + rng() * rng() * 9,
      ang: (rng() - 0.5) * 0.9,
      alpha: 0.018 + rng() * 0.045,
      light: rng() > 0.56,
      w: 0.5 + rng() * 0.6,
    });
  }
}

function getLayout(env) {
  const key = `${env.aspect}:${env.W}x${env.H}`;
  if (!layoutCache.has(key)) layoutCache.set(key, buildLayout(env));
  return layoutCache.get(key);
}

/* --------------------------- paper layer -------------------------- */
function drawPaperBg(ctx, env, L) {
  const { W, H } = env;
  const base = ctx.createLinearGradient(W * 0.08, 0, W * 0.92, H);
  base.addColorStop(0, '#faf7f0');
  base.addColorStop(0.38, '#f4f0e6');
  base.addColorStop(0.74, '#ede7da');
  base.addColorStop(1, '#e7dfd0');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // morning light pool upper right
  const warm = ctx.createRadialGradient(W * 0.82, H * 0.05, 8, W * 0.82, H * 0.05, Math.max(W, H) * 0.68);
  warm.addColorStop(0, 'rgba(255,246,222,0.8)');
  warm.addColorStop(0.35, 'rgba(255,244,218,0.36)');
  warm.addColorStop(0.7, 'rgba(255,242,214,0.08)');
  warm.addColorStop(1, 'rgba(255,242,214,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);

  // cool wash lower left
  const cool = ctx.createRadialGradient(W * 0.06, H * 0.95, 10, W * 0.06, H * 0.95, Math.max(W, H) * 0.56);
  cool.addColorStop(0, 'rgba(194,215,217,0.36)');
  cool.addColorStop(0.55, 'rgba(204,220,220,0.14)');
  cool.addColorStop(1, 'rgba(210,224,224,0)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, W, H);

  // gentle darker foot so the page has weight
  const foot = ctx.createLinearGradient(0, H * 0.72, 0, H);
  foot.addColorStop(0, 'rgba(127,112,88,0)');
  foot.addColorStop(1, 'rgba(127,112,88,0.12)');
  ctx.fillStyle = foot;
  ctx.fillRect(0, H * 0.7, W, H * 0.3);

  // soft sun discs
  ctx.save();
  const discs = L.portrait
    ? [
        { x: W * 0.82, y: H * 0.14, r: 132, a: 0.16 },
        { x: W * 0.16, y: H * 0.3, r: 84, a: 0.08 },
        { x: W * 0.9, y: H * 0.7, r: 110, a: 0.07 },
      ]
    : [
        { x: W * 0.84, y: H * 0.18, r: 150, a: 0.16 },
        { x: W * 0.12, y: H * 0.26, r: 92, a: 0.075 },
        { x: W * 0.93, y: H * 0.78, r: 118, a: 0.065 },
      ];
  for (const d of discs) {
    const g = ctx.createRadialGradient(d.x, d.y, d.r * 0.1, d.x, d.y, d.r);
    g.addColorStop(0, `rgba(255,249,232,${d.a})`);
    g.addColorStop(0.72, `rgba(255,245,222,${d.a * 0.55})`);
    g.addColorStop(0.93, `rgba(255,244,218,${d.a * 0.24})`);
    g.addColorStop(1, 'rgba(255,244,218,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,250,238,${d.a * 0.55})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * 0.9, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // large faint ripple orbits
  ctx.save();
  ctx.translate(L.ex, L.ey);
  for (const a of L.arcs) {
    ctx.strokeStyle = rgbStr(a.col, a.alpha);
    ctx.lineWidth = a.w;
    ctx.beginPath();
    ctx.arc(0, 0, a.r * L.R, a.a0, a.a1);
    ctx.stroke();
  }
  ctx.restore();

  // paper fibres / flecks
  ctx.save();
  for (const f of L.fiber) {
    const c = f.light ? [255, 253, 246] : [82, 96, 92];
    ctx.strokeStyle = rgbStr(c, f.alpha);
    ctx.lineWidth = f.w;
    ctx.beginPath();
    const dx = Math.cos(f.ang) * f.len;
    const dy = Math.sin(f.ang) * f.len;
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x + dx, f.y + dy);
    ctx.stroke();
  }
  ctx.restore();

  // subtle top/bottom page shade
  const edge = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
  edge.addColorStop(0, 'rgba(106,92,72,0)');
  edge.addColorStop(0.7, 'rgba(106,92,72,0.035)');
  edge.addColorStop(1, 'rgba(106,92,72,0.12)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);

  // warm lens vignette baked into the paper plate
  drawVignette(ctx, env, { vignette: 0.24, vignetteColor: [112, 96, 74], vignetteInner: 0.56 });
}

/* ----------------------------- helpers ---------------------------- */
function drawTrackedReveal(ctx, text, x, y, tracking, progress, opts) {
  if (progress <= 0) return;
  const fontPx = opts.fontPx || 24;
  ctx.save();
  if (opts.font) ctx.font = opts.font;
  const total = measureTracked(ctx, text, tracking);
  const reveal = easeOutCubic(clamp01(progress));
  const half = total / 2 + 10;
  ctx.beginPath();
  ctx.rect(x - half * reveal, y - fontPx * 1.55, half * 2 * reveal, fontPx * 2.35);
  ctx.clip();
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  trackedText(ctx, text, x, y, tracking, {
    font: opts.font,
    fillStyle: opts.fillStyle,
    align: 'center',
  });
  ctx.restore();
}

function traceLogoDrop(ctx, R, scale = 1) {
  const tipY = -R * 0.305;
  const cy = R * 0.064;
  const rad = R * 0.268;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, tipY);
  ctx.bezierCurveTo(R * 0.085, tipY + R * 0.14, rad, cy - rad * 0.82, rad, cy);
  ctx.bezierCurveTo(rad, cy + rad * 0.57, rad * 0.56, cy + rad, 0, cy + rad);
  ctx.bezierCurveTo(-rad * 0.56, cy + rad, -rad, cy + rad * 0.57, -rad, cy);
  ctx.bezierCurveTo(-rad, cy - rad * 0.82, -R * 0.085, tipY + R * 0.14, 0, tipY);
  ctx.closePath();
  ctx.restore();
}

/* ----------------------------- emblem ----------------------------- */
function drawEmblem(ctx, env, L, v) {
  const { ex, ey, R } = L;
  const p1 = easeInOutCubic(clamp01((v - 0.18) / 0.62));
  const p2 = easeInOutCubic(clamp01((v - 0.27) / 0.62));
  const p3 = easeInOutCubic(clamp01((v - 0.36) / 0.58));
  const pA = easeInOutCubic(clamp01((v - 0.5) / 0.5));
  const pTick = easeInOutCubic(clamp01((v - 0.58) / 0.42));
  const pDrop = clamp01((v - 0.42) / 0.58);

  const settle = smoothstep(1.75, 2.35, v);
  const inhale = 1 + 0.006 * Math.sin((v - 0.2) * 1.28) * settle;
  // The mark condenses inward from a wider ripple orbit as the page blooms in
  const form = easeOutCubic(clamp01((v - 0.08) / 0.86));
  const formScale = 1 + 0.24 * (1 - form);
  const ink = [21, 56, 68];
  const gold = [176, 138, 85];

  ctx.save();
  ctx.translate(ex, ey);
  ctx.scale(inhale * formScale, inhale * formScale);

  // soft page glow behind the mark
  const halo = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 2.2);
  halo.addColorStop(0, 'rgba(255,251,240,0.62)');
  halo.addColorStop(0.45, 'rgba(255,248,232,0.24)');
  halo.addColorStop(1, 'rgba(255,248,232,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, R * 2.2, 0, TAU);
  ctx.fill();

  // One gentle pulse ring escaping after the mark completes
  const pr = clamp01((v - 1.18) / 1.35);
  if (pr > 0 && pr < 1) {
    const rr = R * (1.42 + 0.55 * easeOutCubic(pr));
    ctx.strokeStyle = rgbStr(ink, 0.16 * (1 - pr) * smoothstep(0, 0.12, pr));
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, TAU);
    ctx.stroke();
  }

  // Outer ring with a deliberate gap at the bottom (water returns to sea)
  const gap = 0.19;
  const a0 = Math.PI / 2 + gap;
  const sweep1 = (TAU - gap * 2) * p1;
  if (p1 > 0) {
    ctx.strokeStyle = rgbStr(ink, 0.84);
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(0, 0, R, a0, a0 + sweep1);
    ctx.stroke();
    if (p1 > 0.985) {
      // tiny terminal beads at the gap
      ctx.fillStyle = rgbStr(ink, 0.74);
      for (const ang of [Math.PI / 2 - gap, Math.PI / 2 + gap]) {
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * R, Math.sin(ang) * R, 1.7, 0, TAU);
        ctx.fill();
      }
    }
  }

  // Middle ring — a delicate broken orbit
  if (p2 > 0) {
    const r2 = R * 0.735;
    const o2 = 0.42;
    ctx.strokeStyle = rgbStr(ink, 0.46);
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.arc(0, 0, r2, o2, o2 + (TAU - 0.62) * p2);
    ctx.stroke();
  }

  // Inner ring
  if (p3 > 0) {
    const r3 = R * 0.5;
    ctx.strokeStyle = rgbStr(ink, 0.82);
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.arc(0, 0, r3, -Math.PI / 2, -Math.PI / 2 + TAU * p3);
    ctx.stroke();
  }

  // Gold arc resting on the outer ring, upper right (the lit edge)
  if (pA > 0) {
    const aS = -1.2, aE = -0.34;
    const shimmer = 0.88 + 0.12 * Math.sin((v - 0.6) * 1.55) * settle;
    ctx.strokeStyle = rgbStr(gold, 0.95 * shimmer);
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, R, aS, aS + (aE - aS) * pA);
    ctx.stroke();
    // highlight with no blur — a crisp foil glint
    ctx.strokeStyle = `rgba(255,247,226,${0.6 * smoothstep(0.7, 1.0, pA)})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, R + 0.2, aS + 0.08, lerp(aS + 0.08, aE - 0.06, pA));
    ctx.stroke();
  }

  // Falling dew tick above the emblem
  if (pTick > 0) {
    const yStart = -R - 20, yEnd = -R - 8;
    ctx.strokeStyle = rgbStr(gold, 0.82 * smoothstep(0, 0.3, pTick));
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, yStart);
    ctx.lineTo(0, lerp(yStart, yEnd, pTick));
    ctx.stroke();
    const dotP = clamp01((pTick - 0.55) / 0.45);
    if (dotP > 0) {
      ctx.fillStyle = rgbStr(gold, 0.9 * dotP);
      ctx.beginPath();
      ctx.arc(0, -R - 4.2 + (1 - easeOutCubic(dotP)) * 2, 1.75 * easeOutBack(dotP, 1.6), 0, TAU);
      ctx.fill();
    }
  }

  // Central teardrop
  if (pDrop > 0) {
    const scale = lerp(0.72, 1, easeOutBack(pDrop, 1.35));
    const alpha = smoothstep(0, 0.22, pDrop);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(0, lerp(-R * 0.08, 0, easeOutCubic(pDrop)));
    traceLogoDrop(ctx, R, scale);
    const dg = ctx.createLinearGradient(0, -R * 0.3, R * 0.1, R * 0.34);
    dg.addColorStop(0, '#245466');
    dg.addColorStop(0.48, '#173f4e');
    dg.addColorStop(1, '#0d2b37');
    ctx.fillStyle = dg;
    ctx.fill();
    // crisp specular inside the drop
    ctx.fillStyle = 'rgba(241,246,238,0.66)';
    ctx.beginPath();
    ctx.ellipse(R * 0.085, R * 0.03, R * 0.052, R * 0.026, -0.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(241,246,238,0.28)';
    ctx.beginPath();
    ctx.ellipse(-R * 0.06, R * 0.17, R * 0.09, R * 0.03, 0.45, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // A small foil glint travelling the gold arc once the mark is settled
  if (v > 1.05 && pA > 0.95) {
    const gp = fract((v - 1.05) * 0.21);
    const ang = lerp(-1.2, -0.34, gp);
    const gx = Math.cos(ang) * R, gy = Math.sin(ang) * R;
    const ga = Math.sin(Math.PI * gp) * 0.85;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const gl = ctx.createRadialGradient(gx, gy, 0, gx, gy, 13);
    gl.addColorStop(0, `rgba(255,252,240,${0.85 * ga})`);
    gl.addColorStop(0.35, `rgba(255,240,204,${0.3 * ga})`);
    gl.addColorStop(1, 'rgba(255,240,204,0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.arc(gx, gy, 13, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,252,240,${0.8 * ga})`;
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx - 6, gy); ctx.lineTo(gx + 6, gy);
    ctx.moveTo(gx, gy - 6); ctx.lineTo(gx, gy + 6);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/* --------------------------- typography --------------------------- */
function drawPageDust(ctx, L, v) {
  const fade = smoothstep(0.95, 1.9, v);
  if (fade <= 0) return;
  ctx.save();
  for (const d of L.paperDust) {
    const x = d.x + Math.sin(v * d.speed + d.phase) * d.drift;
    const y = d.y + Math.cos(v * d.speed * 0.8 + d.phase * 1.4) * d.drift * 0.6 - (v - 0.5) * 3.2;
    const tw = 0.55 + 0.45 * Math.sin(v * 0.9 + d.phase * 1.7);
    const c = d.warm ? [176, 138, 85] : [40, 78, 88];
    const a = d.alpha * fade * (0.45 + 0.55 * tw);
    const g = ctx.createRadialGradient(x, y, 0, x, y, d.r * 4.2);
    g.addColorStop(0, rgbStr(c, a));
    g.addColorStop(0.42, rgbStr(c, a * 0.32));
    g.addColorStop(1, rgbStr(c, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, d.r * 4.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgbStr(c, Math.min(1, a * 1.35));
    ctx.beginPath();
    ctx.arc(x, y, d.r * 0.55, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawTypography(ctx, env, L, v) {
  const { W, H } = L;
  const ink = [21, 56, 68];
  const gold = [164, 128, 76];

  // ---- Brand 露生 ----
  const pB = clamp01((v - 0.52) / 0.86);
  if (pB > 0) {
    const settled = easeOutQuint(pB);
    const y = L.brandY + (1 - settled) * 17;
    const track = L.brandTrack * (1 + 0.62 * (1 - settled));
    const alpha = smoothstep(0, 0.32, pB);
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,250,0.5)';
    ctx.shadowBlur = 1;
    ctx.shadowOffsetY = 1;
    const grad = ctx.createLinearGradient(0, y - L.brandSize * 0.85, 0, y + L.brandSize * 0.12);
    grad.addColorStop(0, '#245160');
    grad.addColorStop(0.55, '#163d4b');
    grad.addColorStop(1, '#0d2c38');
    drawTrackedReveal(ctx, '露生', L.ex, y, track, pB, {
      font: `400 ${L.brandSize}px ${FONTS.serifZh}`,
      fontPx: L.brandSize,
      fillStyle: grad,
      alpha: alpha * 0.97,
    });
    ctx.restore();
  }

  // ---- DEWBORN ----
  const pL = clamp01((v - 0.76) / 0.72);
  if (pL > 0) {
    const e = easeOutCubic(pL);
    const y = L.latinY + (1 - e) * 7;
    const track = L.latinTrack * (1 + 0.48 * (1 - e));
    trackedText(ctx, 'DEWBORN', L.ex, y, track, {
      font: `400 ${L.latinSize}px ${FONTS.serifEn}`,
      fillStyle: rgbStr(gold, 0.96 * smoothstep(0, 0.5, pL)),
      align: 'center',
    });
  }

  // ---- divider ----
  const pLine = clamp01((v - 0.92) / 0.52);
  if (pLine > 0) {
    const e = easeOutCubic(pLine);
    const half = (L.lineW * e) / 2;
    ctx.save();
    const lg = ctx.createLinearGradient(L.ex - half, 0, L.ex + half, 0);
    lg.addColorStop(0, rgbStr(ink, 0));
    lg.addColorStop(0.25, rgbStr(ink, 0.3));
    lg.addColorStop(0.75, rgbStr(ink, 0.3));
    lg.addColorStop(1, rgbStr(ink, 0));
    ctx.strokeStyle = lg;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L.ex - half, L.lineY);
    ctx.lineTo(L.ex + half, L.lineY);
    ctx.stroke();
    ctx.fillStyle = rgbStr(gold, 0.88 * smoothstep(0.35, 1, pLine));
    ctx.beginPath();
    ctx.arc(L.ex, L.lineY, 2.1 * easeOutBack(clamp01((pLine - 0.3) / 0.7), 1.6), 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---- Slogan ----
  const pS = clamp01((v - 1.0) / 0.88);
  if (pS > 0) {
    const e = easeOutCubic(pS);
    const y = L.sloganY + (1 - e) * 10;
    const track = L.sloganTrack * (1 + 0.34 * (1 - e));
    drawTrackedReveal(ctx, '一滴之中，见山海。', L.ex, y, track, pS, {
      font: `400 ${L.sloganSize}px ${FONTS.serifZh}`,
      fontPx: L.sloganSize,
      fillStyle: rgbStr(ink, 0.9 * smoothstep(0, 0.42, pS)),
    });
  }

  // ---- micro editorial chrome ----
  const pF = smoothstep(1.1, 1.9, v);
  if (pF > 0) {
    ctx.save();
    const a = 0.44 * pF;
    if (L.portrait) {
      trackedText(ctx, '露生 · 影像习作 01', W / 2, L.topY, 3.6, {
        font: `400 11.5px ${FONTS.serifZh}`,
        fillStyle: rgbStr(ink, a),
        align: 'center',
      });
      // hairline under the top label
      const tw = 30 * pF;
      ctx.strokeStyle = rgbStr(gold, 0.5 * pF);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(W / 2 - tw, L.topY + 17);
      ctx.lineTo(W / 2 + tw, L.topY + 17);
      ctx.stroke();
      trackedText(ctx, 'A FILM IN FOUR BREATHS  ·  DEWBORN  ·  18″', W / 2, L.footerY, 2.8, {
        font: `400 10px ${FONTS.sans}`,
        fillStyle: rgbStr(ink, a),
        align: 'center',
      });
    } else {
      trackedText(ctx, '露生 · 影像习作 01', 68, L.topY, 3.2, {
        font: `400 11px ${FONTS.serifZh}`,
        fillStyle: rgbStr(ink, a),
      });
      trackedText(ctx, 'MMXXVI', W - 68, L.topY, 3.4, {
        font: `400 10.5px ${FONTS.serifEn}`,
        fillStyle: rgbStr(ink, a),
        align: 'right',
      });
      trackedText(ctx, 'A FILM IN FOUR BREATHS', 68, L.footerY, 3.0, {
        font: `400 10.2px ${FONTS.sans}`,
        fillStyle: rgbStr(ink, a),
      });
      trackedText(ctx, '18″  ·  DEWBORN', W - 68, L.footerY, 3.0, {
        font: `400 10.2px ${FONTS.sans}`,
        fillStyle: rgbStr(ink, a),
        align: 'right',
      });
    }
    ctx.restore();
  }
}

/* ------------------------------ frame ----------------------------- */
function drawEndFrame(ctx, env, L, v, bgLayer) {
  const { W, H } = env;
  ctx.drawImage(bgLayer, 0, 0, W, H);
  drawPageDust(ctx, L, v);
  drawEmblem(ctx, env, L, v);
  drawTypography(ctx, env, L, v);
  drawFilmFinish(ctx, env, 13.5 + v, { vignette: 0, grain: 0.07 });
}

function getEndScratch(env) {
  if (!env._endScratch) {
    const c = document.createElement('canvas');
    c.width = env.pxW;
    c.height = env.pxH;
    env._endScratch = { canvas: c, ctx: c.getContext('2d') };
  }
  return env._endScratch;
}

/* ------------------------------ render ---------------------------- */
export function render(ctx, env, t) {
  const L = getLayout(env);
  const { W, H, pxW, pxH } = env;
  const v = clamp(t - 13.5, 0, 4.5);
  const bgLayer = env.makeLayer('end-paper', W, H, (c) => drawPaperBg(c, env, L));

  const far = Math.hypot(Math.max(L.wipe.x, W - L.wipe.x), Math.max(L.wipe.y, H - L.wipe.y)) + 44;
  const wipeP = easeInOutCubic(clamp01(v / WIPE_DURATION));
  const rad = far * wipeP;

  // Final hold (and nearly all of the reveal): draw straight to the film canvas.
  if (wipeP >= 0.999) {
    drawEndFrame(ctx, env, L, v, bgLayer);
    return;
  }
  if (rad < 0.6) return;

  const sprite = env.makeLayer('end-wipe-halo', 512, 512, drawHaloSprite);

  // Reveal: render the paper frame into a scratch plate, feather it with a
  // soft radial destination-in mask, then lay it over the lake under a warm
  // dawn halo. No hard circular cut-out.
  const sc = getEndScratch(env);
  const g = sc.ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, sc.canvas.width, sc.canvas.height);
  g.setTransform(pxW / W, 0, 0, pxH / H, 0, 0);
  drawEndFrame(g, env, L, v, bgLayer);

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.save();
  g.scale(pxW / W, pxH / H);
  const inner = Math.max(0.001, rad * 0.56);
  const outer = Math.max(inner + 0.01, rad * 1.08);
  const mask = g.createRadialGradient(L.wipe.x, L.wipe.y, inner, L.wipe.x, L.wipe.y, outer);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.45, 'rgba(0,0,0,1)');
  mask.addColorStop(0.74, 'rgba(0,0,0,0.72)');
  mask.addColorStop(0.9, 'rgba(0,0,0,0.22)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = mask;
  g.fillRect(0, 0, W, H);
  g.restore();
  g.globalCompositeOperation = 'source-over';

  // 1:1 pixel blit of the feathered paper plate onto the lake.
  ctx.drawImage(sc.canvas, 0, 0, W, H);

  // Warm dawn halo hugging the soft edge.
  const R = Math.max(2, rad * 1.18);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.82 * (1 - 0.3 * wipeP);
  ctx.drawImage(sprite, L.wipe.x - R, L.wipe.y - R, R * 2, R * 2);
  ctx.restore();
}

function drawHaloSprite(c) {
  const g = c.createRadialGradient(256, 256, 256 * 0.66, 256, 256, 256);
  g.addColorStop(0, 'rgba(255,244,216,0)');
  g.addColorStop(0.56, 'rgba(255,244,216,0)');
  g.addColorStop(0.72, 'rgba(255,246,222,0.1)');
  g.addColorStop(0.815, 'rgba(255,249,232,0.46)');
  g.addColorStop(0.835, 'rgba(255,253,244,0.92)');
  g.addColorStop(0.875, 'rgba(255,240,204,0.34)');
  g.addColorStop(0.945, 'rgba(255,236,196,0.05)');
  g.addColorStop(1, 'rgba(255,236,196,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(256, 256, 256, 0, TAU);
  c.fill();
}

export function warm(env) {
  const L = getLayout(env);
  const { W, H } = env;
  env.makeLayer('end-paper', W, H, (c) => drawPaperBg(c, env, L));
  env.makeLayer('end-wipe-halo', 512, 512, drawHaloSprite);
  getEndScratch(env);
}

export default { render, warm };
