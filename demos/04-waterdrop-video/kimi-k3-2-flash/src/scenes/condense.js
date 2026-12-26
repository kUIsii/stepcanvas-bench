import { clamp, lerp, smoothstep, easeInOutCubic, remap, mulberry32 } from '../timeline.js';
import { drawBackdropBokeh, drawSunShafts, drawWaterDrop, drawSubtitles, drawLeafNeedle, seededList } from '../visuals.js';

let cache = null;
let cacheKey = '';

const bokehList = seededList(26, 1207, (r) => ({
  x: r(), y: r(), r: 0.025 + r() * 0.085, alpha: 0.035 + r() * 0.09, depth: 0.4 + r() * 0.8, phase: r() * 6.28,
}));

function buildBackdrop(w, h, layout) {
  const key = `${w}x${h}`;
  if (cache && cacheKey === key) return cache;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const { S, portrait, tip } = layout;

  // Morning mist sky with cool shadows and warm backlit top-left aperture.
  const sky = ctx.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, '#edf3f0');
  sky.addColorStop(0.28, '#cfdde1');
  sky.addColorStop(0.62, '#8fa8b0');
  sky.addColorStop(1, '#526f79');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sunX = portrait ? w * 0.2 : w * 0.24;
  const sunY = portrait ? h * 0.1 : h * 0.16;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, Math.max(w, h) * 0.58);
  sunGlow.addColorStop(0, 'rgba(255, 252, 230, 0.95)');
  sunGlow.addColorStop(0.16, 'rgba(255, 248, 218, 0.52)');
  sunGlow.addColorStop(0.48, 'rgba(225, 240, 236, 0.18)');
  sunGlow.addColorStop(1, 'rgba(225, 240, 236, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Distant forest silhouettes heavily out of focus.
  ctx.save();
  ctx.filter = `blur(${Math.round(18 * S)}px)`;
  const rng = mulberry32(441);
  ctx.fillStyle = 'rgba(45, 77, 83, 0.2)';
  for (let i = 0; i < 22; i++) {
    const x = (i / 21) * w + (rng() - 0.5) * 50 * S;
    const top = h * (0.26 + rng() * 0.3);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + 70 * S, h);
    ctx.lineTo(x - 70 * S, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  drawBackdropBokeh(ctx, w, h, bokehList, 0, { tint: '255, 250, 224', scale: portrait ? 1.25 : 1 });
  drawSunShafts(ctx, w, h, portrait ? -0.34 : -0.52, 1.2);

  // Far out-of-focus needles at frame edges for depth layering.
  ctx.save();
  ctx.filter = `blur(${Math.round(12 * S)}px)`;
  const edgeNeedles = [
    [w * 0.98, h * 0.12, w * 0.74, h * 0.38, 26],
    [w * 1.03, h * 0.3, w * 0.82, h * 0.52, 24],
    [-w * 0.03, h * 0.68, w * 0.24, h * 0.52, 30],
  ];
  for (const [x1, y1, x2, y2, width] of edgeNeedles) {
    drawLeafNeedle(ctx, x1, y1, x2, y2, 14 * S, width * S, 'rgba(26, 57, 59, 0.42)', 'rgba(204, 232, 219, 0.25)', 0.45);
  }
  ctx.restore();

  // Macro pine twig: natural S-curve tapering under dew weight, with organic needle fascicles (bundles).
  const start = portrait ? { x: -w * 0.07, y: h * 0.048 } : { x: -w * 0.05, y: h * 0.035 };
  const mid = portrait ? { x: w * 0.19, y: h * 0.155 } : { x: w * 0.28, y: h * 0.075 };
  const qPoint = (a, c, b, u) => ({
    x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * c.x + u * u * b.x,
    y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * c.y + u * u * b.y,
  });
  const qTangent = (a, c, b, u) => Math.atan2(
    2 * (1 - u) * (c.y - a.y) + 2 * u * (b.y - c.y),
    2 * (1 - u) * (c.x - a.x) + 2 * u * (b.x - c.x)
  );

  const drawWoodyCurve = (a, c, b, w0, w1, shadeAlpha = 1) => {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 28; i++) {
      const u0 = i / 28, u1 = (i + 1) / 28;
      const p0 = qPoint(a, c, b, u0), p1 = qPoint(a, c, b, u1);
      ctx.strokeStyle = `rgba(${Math.round(24 + u0 * 22)}, ${Math.round(46 + u0 * 28)}, ${Math.round(46 + u0 * 22)}, ${shadeAlpha})`;
      ctx.lineWidth = lerp(w0, w1, u0) * S;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      // Bark rim glint on upper edge.
      ctx.strokeStyle = `rgba(214, 238, 219, ${0.28 * shadeAlpha * (1 - u0 * 0.4)})`;
      ctx.lineWidth = Math.max(0.8, lerp(w0, w1, u0) * 0.14) * S;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y - lerp(w0, w1, u0) * 0.28 * S); ctx.lineTo(p1.x, p1.y - lerp(w0, w1, u0) * 0.28 * S); ctx.stroke();
    }
    ctx.restore();
  };

  drawWoodyCurve(start, mid, tip, 15, 3.2, 1);

  const branchRand = mulberry32(portrait ? 1782 : 1781);
  const needles = [];
  const addFascicles = (a, c, b, count, maxLen, uStart, uEnd, bundleSize) => {
    for (let k = 0; k < count; k++) {
      const u = lerp(uStart, uEnd, (k + branchRand() * 0.5) / count);
      const p = qPoint(a, c, b, u);
      const tang = qTangent(a, c, b, u);
      const sheathSide = k % 2 === 0 ? 1 : -1;
      const nCount = bundleSize + (branchRand() > 0.65 ? 1 : 0);
      for (let j = 0; j < nCount; j++) {
        const fan = (j - (nCount - 1) / 2) * 0.16 + (branchRand() - 0.5) * 0.14;
        const angle = tang + sheathSide * (0.64 + fan) + (branchRand() - 0.5) * 0.24;
        const len = maxLen * S * (0.68 + branchRand() * 0.5) * (1 - u * 0.2);
        const ex = p.x + Math.cos(angle) * len;
        // Subtle gravity arc without collapsing every needle into vertical threads.
        const ey = p.y + Math.sin(angle) * len + len * (0.04 + 0.07 * branchRand());
        needles.push({ bx: p.x, by: p.y, ex, ey, bend: (branchRand() - 0.35) * 12 * S, w: (2.6 + branchRand() * 2.2) * S, shade: branchRand() });
      }
    }
  };

  addFascicles(start, mid, tip, 34, 98, 0.03, 0.95, 4);

  // Two asymmetric secondary shoots (off-axis, irregular) for botanical depth.
  const s1a = qPoint(start, mid, tip, 0.34);
  const s1b = portrait ? { x: w * 0.36, y: h * 0.035 } : { x: w * 0.43, y: h * 0.038 };
  const s1c = { x: (s1a.x + s1b.x) * 0.5 - 8 * S, y: (s1a.y + s1b.y) * 0.5 - 22 * S };
  drawWoodyCurve(s1a, s1c, s1b, 6.2, 2.1, 0.95);
  addFascicles(s1a, s1c, s1b, 10, 62, 0.12, 0.95, 3);

  const s2a = qPoint(start, mid, tip, 0.56);
  const s2b = portrait ? { x: w * 0.26, y: h * 0.235 } : { x: w * 0.36, y: h * 0.29 };
  const s2c = { x: (s2a.x + s2b.x) * 0.5 - 18 * S, y: (s2a.y + s2b.y) * 0.5 + 8 * S };
  drawWoodyCurve(s2a, s2c, s2b, 4.8, 1.8, 0.85);
  addFascicles(s2a, s2c, s2b, 7, 52, 0.18, 0.9, 2);

  // Soft depth-of-field pass behind crisp foreground needles.
  needles.sort((a, b) => a.shade - b.shade);
  ctx.save();
  ctx.filter = `blur(${Math.max(1.2, 1.8 * S).toFixed(1)}px)`;
  for (let i = 0; i < needles.length; i += 2) {
    const n = needles[i];
    drawLeafNeedle(ctx, n.bx, n.by, n.ex, n.ey, n.bend, n.w * 1.25, 'rgba(31,66,66,0.42)', 'rgba(220,244,228,0.25)', 0.2);
  }
  ctx.restore();

  for (const n of needles) {
    const dark = Math.round(lerp(20, 42, n.shade));
    const green = Math.round(lerp(44, 76, n.shade));
    const blue = Math.round(lerp(46, 72, n.shade));
    drawLeafNeedle(ctx, n.bx, n.by, n.ex, n.ey, n.bend, n.w,
      `rgb(${dark},${green},${blue})`, 'rgba(232, 251, 231, 0.82)', 0.28 + n.shade * 0.45);
  }

  // Terminal needle droops gently into the liquid meniscus at exact tip anchor.
  ctx.save();
  ctx.strokeStyle = '#1c3a3a';
  ctx.lineWidth = 3.4 * S;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tip.x - 38 * S, tip.y - 12 * S);
  ctx.quadraticCurveTo(tip.x - 12 * S, tip.y - 5 * S, tip.x, tip.y + 1.5 * S);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 253, 233, 0.78)';
  ctx.lineWidth = 1 * S;
  ctx.beginPath();
  ctx.moveTo(tip.x - 34 * S, tip.y - 12.5 * S);
  ctx.quadraticCurveTo(tip.x - 10 * S, tip.y - 5.5 * S, tip.x, tip.y + 0.5 * S);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Tiny dew beads on neighboring needles (fixed positions).
  const microDrops = [
    { x: tip.x - 78 * S, y: tip.y + 18 * S, r: 5.2 * S },
    { x: tip.x - 142 * S, y: tip.y - 2 * S, r: 3.8 * S },
    { x: tip.x + 46 * S, y: tip.y - 26 * S, r: 4.5 * S },
    { x: tip.x - 205 * S, y: tip.y + 30 * S, r: 6.2 * S },
  ];
  for (const d of microDrops) drawWaterDrop(ctx, d.x, d.y, d.r, { squash: 0.1, phase: d.x });

  cache = c;
  cacheKey = key;
  return c;
}

export function renderCondense(ctx, t, layout) {
  const { w, h, S, portrait, tip } = layout;
  const bg = buildBackdrop(w, h, layout);
  const zoom = 1 + 0.055 * easeInOutCubic(t / 4.5);
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.scale(zoom, zoom);
  ctx.translate(-tip.x, -tip.y);
  ctx.drawImage(bg, 0, 0);
  ctx.restore();

  // Delicate drifting mist veil across lower frame.
  const mistX = w * (0.35 + 0.1 * Math.sin(t * 0.4));
  const mist = ctx.createRadialGradient(mistX, h * 0.7, 0, mistX, h * 0.7, w * 0.55);
  mist.addColorStop(0, 'rgba(232, 243, 240, 0.16)');
  mist.addColorStop(1, 'rgba(232, 243, 240, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, w, h);

  // Growth curve: condensation swells steadily, hangs on a visible neck, then necks down under gravity.
  const growth = Math.pow(remap(t, 0.0, 3.85), 0.72);
  const baseRadius = portrait ? 60 : 53;
  const breath = 1 + Math.sin(t * 6.4) * 0.024 + Math.sin(t * 11.7 + 1.2) * 0.01;
  const radius = lerp(3.5, baseRadius, growth) * S * breath;
  const neckPhase = smoothstep(3.25, 4.46, t);
  const neckLength = lerp(12, 38, neckPhase) * S + radius * 0.16;
  const preSlide = smoothstep(3.7, 4.5, t) * 8 * S;
  const dropTop = tip.y + neckLength + preSlide;
  const dropY = dropTop + radius * 0.76;

  // Tapered liquid meniscus funnel from needle tip into the pendant droplet shoulder.
  ctx.save();
  const topHalf = lerp(5.2, 3.0, neckPhase) * S;
  const neckBottomHalf = radius * lerp(0.42, 0.2, neckPhase);
  const menGrad = ctx.createLinearGradient(tip.x - topHalf, tip.y, tip.x + neckBottomHalf, dropTop + radius * 0.3);
  menGrad.addColorStop(0, 'rgba(238, 252, 247, 0.92)');
  menGrad.addColorStop(0.45, 'rgba(116, 165, 170, 0.78)');
  menGrad.addColorStop(1, 'rgba(224, 248, 242, 0.88)');
  ctx.fillStyle = menGrad;
  ctx.beginPath();
  ctx.moveTo(tip.x - topHalf, tip.y - 1 * S);
  ctx.bezierCurveTo(tip.x - topHalf * 0.8, lerp(tip.y, dropTop, 0.45), tip.x - neckBottomHalf * 0.82, dropTop - radius * 0.12, tip.x - neckBottomHalf, dropTop + radius * 0.14);
  ctx.lineTo(tip.x + neckBottomHalf, dropTop + radius * 0.14);
  ctx.bezierCurveTo(tip.x + neckBottomHalf * 0.82, dropTop - radius * 0.12, tip.x + topHalf * 0.8, lerp(tip.y, dropTop, 0.45), tip.x + topHalf, tip.y - 1 * S);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.15 * S;
  ctx.beginPath();
  ctx.moveTo(tip.x - topHalf * 0.7, tip.y + 1 * S);
  ctx.quadraticCurveTo(tip.x - neckBottomHalf * 0.72, lerp(tip.y, dropTop, 0.6), tip.x - neckBottomHalf * 0.85, dropTop + radius * 0.12);
  ctx.stroke();
  ctx.restore();

  drawWaterDrop(ctx, tip.x, dropY, radius, {
    stretch: lerp(0.08, 0.34, neckPhase),
    squash: Math.sin(t * 5.8) * 0.05 * (1 - neckPhase),
    neck: 0.46 + neckPhase * 0.54,
    phase: t,
    refractionTilt: Math.sin(t * 1.3) * 0.08,
  });

  // Pinch-off satellite bead left behind on needle in last moments.
  if (t > 4.12) {
    const sr = lerp(1, 4.8, smoothstep(4.12, 4.4, t)) * S;
    drawWaterDrop(ctx, tip.x + 0.6 * S, tip.y + 9 * S + smoothstep(4.3, 4.5, t) * 6 * S, sr, { stretch: 0.1, phase: 4 });
  }

  // Small caption, no boxes.
  drawSubtitles(ctx, layout, '01', '凝结', 'CONDENSE', t, { end: 4.5, absoluteT: t });
}
