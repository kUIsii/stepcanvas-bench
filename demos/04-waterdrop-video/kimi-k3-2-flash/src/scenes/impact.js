import { clamp, lerp, smoothstep, easeOutCubic, easeInOutCubic, remap, mulberry32 } from '../timeline.js';
import { drawWaterDrop, drawSubtitles } from '../visuals.js';

const splashSeeds = (() => {
  const r = mulberry32(3319);
  const list = [];
  for (let i = 0; i < 30; i++) {
    list.push({
      angle: (i / 30) * Math.PI * 2 + (r() - 0.5) * 0.22,
      speed: 88 + r() * 128,
      up: 185 + r() * 150,
      r: 1.8 + r() * 3.6,
      delay: r() * 0.05,
    });
  }
  return list;
})();

let causticPattern = null;
let causticPatternCtx = null;

// Seamless Worley F2-F1 boundary field: organic light filaments instead of random squiggles.
function getCausticPattern(ctx) {
  if (causticPattern && causticPatternCtx === ctx) return causticPattern;
  const size = 256;
  const N = 38;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const cctx = c.getContext('2d');
  const img = cctx.createImageData(size, size);
  const rng = mulberry32(64127);
  // Fully irregular Poisson-ish sites on a torus -> non-grid cells.
  const px = new Float32Array(N);
  const py = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    px[i] = rng() * size;
    py[i] = rng() * size;
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Smooth curl-like domain warp bends straight Voronoi edges into liquid filaments.
      const wx = x + 13 * Math.sin(y * 0.055) + 6 * Math.sin(y * 0.13 + x * 0.03);
      const wy = y + 13 * Math.cos(x * 0.05) + 6 * Math.cos(x * 0.11 - y * 0.04);
      let d1 = 1e9, d2 = 1e9;
      for (let i = 0; i < N; i++) {
        let dx = Math.abs(wx - px[i]) % size;
        let dy = Math.abs(wy - py[i]) % size;
        if (dx > size * 0.5) dx = size - dx;
        if (dy > size * 0.5) dy = size - dy;
        const d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
      }
      const diff = Math.sqrt(d2) - Math.sqrt(d1);
      const filament = Math.exp(-Math.pow(diff / 1.75, 1.8));
      const halo = Math.exp(-Math.pow(diff / 5.5, 2)) * 0.2;
      const v = clamp(filament + halo, 0, 1);
      const o = (y * size + x) * 4;
      img.data[o] = 178;
      img.data[o + 1] = 244;
      img.data[o + 2] = 232;
      img.data[o + 3] = Math.round(v * 112);
    }
  }
  cctx.putImageData(img, 0, 0);
  causticPattern = ctx.createPattern(c, 'repeat');
  causticPatternCtx = ctx;
  return causticPattern;
}

function getImpactCamera(t, layout) {
  const overhead = easeInOutCubic(remap(t, 9.05, 13.45));
  const cy = lerp(layout.h * (layout.portrait ? 0.53 : 0.62), layout.impact.y, overhead);
  return { overhead, ratio: lerp(layout.portrait ? 0.32 : 0.25, 0.82, overhead), cx: layout.impact.x, cy };
}

function drawWaterSurface(ctx, t, layout, cam) {
  const { w, h, S } = layout;
  const { horizonY } = layout;
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 40 * S);
  sky.addColorStop(0, '#c9dce0');
  sky.addColorStop(0.55, '#e7f0ee');
  sky.addColorStop(1, '#a8c8cb');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 30 * S);

  const horizonGlow = ctx.createRadialGradient(w * 0.64, horizonY, 0, w * 0.64, horizonY, w * 0.52);
  horizonGlow.addColorStop(0, 'rgba(255, 254, 235, 0.82)');
  horizonGlow.addColorStop(0.45, 'rgba(222, 243, 239, 0.32)');
  horizonGlow.addColorStop(1, 'rgba(222, 243, 239, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 0, w, horizonY + 80 * S);

  ctx.save();
  ctx.filter = `blur(${Math.max(2, 4 * S).toFixed(1)}px)`;
  ctx.fillStyle = 'rgba(45, 82, 89, 0.24)';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= w; x += 22 * S) {
    const y = horizonY - (3 + 5 * Math.abs(Math.sin(x * 0.021)) + 3 * Math.cos(x * 0.057)) * S;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, horizonY + 4 * S);
  ctx.lineTo(0, horizonY + 4 * S);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const water = ctx.createLinearGradient(0, horizonY, 0, h);
  water.addColorStop(0, '#2f6670');
  water.addColorStop(0.12, '#1f4f5b');
  water.addColorStop(0.45, '#173a46');
  water.addColorStop(1, '#0c2631');
  ctx.fillStyle = water;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const sheen = ctx.createRadialGradient(w * 0.63, horizonY + 20 * S, 0, w * 0.63, horizonY + 80 * S, w * 0.34);
  sheen.addColorStop(0, 'rgba(205, 246, 236, 0.26)');
  sheen.addColorStop(1, 'rgba(205, 246, 236, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Fine wind-rippled specular hairlines, denser near horizon.
  for (let i = 0; i < 40; i++) {
    const depth = i / 40;
    const yy = horizonY + Math.pow(depth, 1.7) * (h - horizonY);
    const span = (0.025 + depth * 0.07) * w;
    const xx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * w;
    const drift = Math.sin(t * 1.4 + i * 1.7) * 14 * S;
    ctx.strokeStyle = `rgba(174, 228, 224, ${0.025 + (1 - depth) * 0.04})`;
    ctx.lineWidth = 1 * S;
    ctx.beginPath();
    ctx.moveTo(xx - span + drift, yy);
    ctx.lineTo(xx + span + drift, yy);
    ctx.stroke();
  }

  // Refracted caustic light net, perspective-foreshortened and clipped below horizon.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizonY + 1, w, h - horizonY);
  ctx.clip();
  const pattern = getCausticPattern(ctx);
  const spread = 2.15 + cam.overhead * 1.15;
  const sy = spread * cam.ratio;
  ctx.translate(cam.cx, cam.cy);
  ctx.rotate(0.31);
  ctx.scale(spread, sy);
  ctx.fillStyle = pattern;
  ctx.globalAlpha = 0.2 + 0.12 * Math.exp(-Math.max(0, t - 9) * 0.4);
  const driftX = (Math.sin(t * 0.37) * 12) / spread;
  const driftY = (t * 4.2) / sy;
  ctx.fillRect(-layout.w / spread - 120, -layout.h / sy - 160, (layout.w * 2.4) / spread + 240, (layout.h * 2.8) / sy + 320);
  ctx.restore();
  ctx.restore();
}

const RING_TABLE = [
  { born: 0.0, speed: 0.235 },
  { born: 0.12, speed: 0.195 },
  { born: 0.32, speed: 0.164 },
  { born: 0.62, speed: 0.138 },
  { born: 1.02, speed: 0.112 },
  { born: 1.56, speed: 0.086 },
  { born: 2.2, speed: 0.066 },
];

function organicRingPath(ctx, cx, cy, rx, ry, seed, age) {
  const N = 88;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const mod = 1 + 0.012 * Math.sin(3 * a + seed * 1.7) + 0.008 * Math.cos(5 * a - age * 1.2 + seed) + 0.004 * Math.sin(9 * a + seed);
    const x = cx + Math.cos(a) * rx * mod;
    const y = cy + Math.sin(a) * ry * mod;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawRipples(ctx, t, layout, cam) {
  const { S, w, horizonY } = layout;
  const unit = Math.min(w, layout.h) * 0.92;
  ctx.save();
  // Water waves physically cannot rise above the far horizon line.
  ctx.beginPath();
  ctx.rect(0, horizonY + 2 * S, w, layout.h - horizonY);
  ctx.clip();
  ctx.lineCap = 'round';

  for (let k = RING_TABLE.length - 1; k >= 0; k--) {
    const item = RING_TABLE[k];
    const age = t - 9.0 - item.born;
    if (age <= 0 || age > 4.9) continue;
    const radius = 12 * S + unit * item.speed * age / (1 + 0.08 * age);
    const ry = Math.max(2, radius * cam.ratio);
    const life = (1 - smoothstep(2.2, 4.9, age)) * smoothstep(0, 0.14, age) * (1 - k * 0.06);
    const thick = Math.max(1.2, (6.8 - k * 0.6) * (1 - smoothstep(0.3, 3.5, age) * 0.5));

    // Broad dark refracted trough and inner glassy swell body (subtle natural harmonic warp).
    ctx.strokeStyle = `rgba(3, 22, 30, ${0.28 * life})`;
    ctx.lineWidth = thick * 2.6 * S;
    organicRingPath(ctx, cam.cx, cam.cy + 3 * S, radius * 1.015, ry * 1.02, k, age);
    ctx.stroke();

    ctx.strokeStyle = `rgba(104, 192, 194, ${0.2 * life})`;
    ctx.lineWidth = thick * 1.5 * S;
    organicRingPath(ctx, cam.cx, cam.cy, radius, ry, k, age);
    ctx.stroke();

    // Continuous whisper-thin meniscus line.
    ctx.strokeStyle = `rgba(198, 242, 237, ${0.2 * life})`;
    ctx.lineWidth = 0.9 * S;
    organicRingPath(ctx, cam.cx, cam.cy, radius, ry, k, age);
    ctx.stroke();

    // Sun-facing specular crests as tapered short facets along curved water.
    ctx.strokeStyle = `rgba(240, 255, 250, ${0.68 * life})`;
    ctx.lineWidth = Math.max(1, thick * 0.34) * S;
    ctx.beginPath();
    ctx.ellipse(cam.cx, cam.cy, radius, ry, 0, Math.PI * 1.16, Math.PI * 1.38);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cam.cx, cam.cy, radius, ry, 0, Math.PI * 1.62, Math.PI * 1.83);
    ctx.stroke();

    ctx.strokeStyle = `rgba(212, 250, 244, ${0.22 * life})`;
    ctx.beginPath();
    ctx.ellipse(cam.cx, cam.cy, radius, ry, 0, Math.PI * 0.2, Math.PI * 0.44);
    ctx.stroke();
  }
  ctx.restore();
}

function smoothClosedCurve(ctx, points) {
  const n = points.length;
  ctx.moveTo((points[n - 1].x + points[0].x) * 0.5, (points[n - 1].y + points[0].y) * 0.5);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const next = points[(i + 1) % n];
    ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) * 0.5, (p.y + next.y) * 0.5);
  }
}

function drawCrown(ctx, t, layout, cam) {
  const age = t - 9.0;
  if (age < 0 || age > 1.28) return;
  const { S } = layout;
  const life = 1 - smoothstep(0.46, 1.24, age);
  const rise = easeOutCubic(clamp(age / 0.2));
  const decay = 1 - smoothstep(0.3, 1.2, age) * 0.88;
  const spread = (24 + age * 142) * S;
  const wallH = 34 * S * rise * decay;
  const baseRy = spread * cam.ratio * 0.72;

  ctx.save();
  // Soft backlit spray mist around crown.
  const mist = ctx.createRadialGradient(cam.cx, cam.cy - wallH * 0.6, 0, cam.cx, cam.cy - wallH * 0.4, spread * 1.5);
  mist.addColorStop(0, `rgba(226, 252, 246, ${0.16 * life})`);
  mist.addColorStop(1, 'rgba(226, 252, 246, 0)');
  ctx.fillStyle = mist;
  ctx.beginPath();
  ctx.arc(cam.cx, cam.cy - wallH * 0.3, spread * 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Translucent scalloped liquid sheet with rounded sinusoidal lobes (not triangles).
  const pts = [];
  const N = 56;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const lobe = Math.pow(0.5 + 0.5 * Math.sin(a * 9 + 0.6), 2.2);
    const lobe2 = Math.pow(0.5 + 0.5 * Math.sin(a * 13 - 1.3), 3) * 0.35;
    const localH = wallH * (0.42 + lobe * 0.7 + lobe2);
    const flare = 0.94 + lobe * 0.14;
    pts.push({
      x: cam.cx + Math.cos(a) * spread * flare,
      y: cam.cy + Math.sin(a) * baseRy * flare - localH,
    });
  }
  const grad = ctx.createLinearGradient(0, cam.cy - wallH * 1.4, 0, cam.cy + baseRy);
  grad.addColorStop(0, `rgba(240, 255, 251, ${0.62 * life})`);
  grad.addColorStop(0.48, `rgba(144, 218, 218, ${0.44 * life})`);
  grad.addColorStop(1, `rgba(24, 86, 100, ${0.18 * life})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  smoothClosedCurve(ctx, pts);
  ctx.closePath();
  ctx.fill();

  // Crown rim highlight with liquid thickness.
  ctx.strokeStyle = `rgba(236, 255, 250, ${0.72 * life})`;
  ctx.lineWidth = 1.6 * S;
  ctx.beginPath();
  smoothClosedCurve(ctx, pts);
  ctx.stroke();

  // Liquid ligaments: curved tapering water tongues arcing out of crown shoulders.
  const tongues = 13;
  for (let i = 0; i < tongues; i++) {
    // Distribute evenly in full 3D crown with perspective.
    const angle = (i / tongues) * Math.PI * 2 + 0.23;
    const cosA = Math.cos(angle), sinA = Math.sin(angle);
    const lobe = Math.pow(0.5 + 0.5 * Math.sin(angle * 9 + 0.6), 2.2);
    const sx = cam.cx + cosA * spread * 0.95;
    const sy = cam.cy + sinA * baseRy * 0.95 - wallH * (0.45 + lobe * 0.55);
    const reach = (0.34 + 0.2 * Math.abs(Math.sin(i * 4.3))) * spread * (0.45 + rise * 0.55);
    const lift = (22 + 34 * Math.abs(Math.sin(i * 2.7))) * S * rise * decay;
    const ex = sx + cosA * reach;
    const ey = sy + sinA * reach * cam.ratio * 0.75 - lift * 0.62;
    // Outward-arching control point gives ballistic water-tongue parabola rather than straight sticks.
    const mx = lerp(sx, ex, 0.38) + cosA * reach * 0.32;
    const my = sy - lift * 1.05;

    const w0 = (5.2 - (i % 3) * 0.85) * S;
    const alpha = life * 0.86;
    ctx.strokeStyle = `rgba(132, 208, 212, ${alpha * 0.68})`;
    ctx.lineWidth = w0;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
    ctx.strokeStyle = `rgba(248, 255, 251, ${alpha})`;
    ctx.lineWidth = Math.max(1, w0 * 0.34);
    ctx.beginPath(); ctx.moveTo(sx, sy - 1); ctx.quadraticCurveTo(mx - 1, my - 1, ex, ey); ctx.stroke();

    // Detaching droplet ahead of only selected tongues, offset along flight tangent.
    if (i % 3 !== 1) {
      drawWaterDrop(ctx, ex + cosA * 7 * S, ey + 4 * S, (2.4 + (i % 3) * 0.7) * S, { stretch: 0.3, alpha });
    }
  }

  // Ballistic droplets bursting beyond the crown rim.
  for (const d of splashSeeds) {
    const da = age - d.delay;
    if (da <= 0) continue;
    const dist = spread * 0.9 + d.speed * S * da;
    const x = cam.cx + Math.cos(d.angle) * dist;
    const y = cam.cy + Math.sin(d.angle) * dist * cam.ratio * 0.65 - (d.up * da - 0.5 * 540 * da * da) * S;
    if (y > cam.cy + baseRy * 1.4) continue;
    drawWaterDrop(ctx, x, y, d.r * S, { stretch: 0.32, alpha: life });
  }

  // Base contact foam ring.
  ctx.strokeStyle = `rgba(226, 253, 247, ${0.52 * life})`;
  ctx.lineWidth = 2.2 * S;
  ctx.beginPath();
  ctx.ellipse(cam.cx, cam.cy + 2 * S, spread * 0.88, baseRy * 0.85, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawWorthingtonJet(ctx, t, layout, cam) {
  const age = t - 9.52;
  if (age < 0 || age > 2.1) return;
  const { S } = layout;
  const maxH = (layout.portrait ? 152 : 136) * S;
  const up = age < 0.42 ? easeOutCubic(age / 0.42) : Math.pow(clamp(1 - (age - 0.42) / 1.68), 1.35);
  const height = maxH * up;
  const baseW = lerp(31, 12, up) * S * (1 + Math.sin(age * 14) * 0.05);
  const tipW = lerp(10, 6, up) * S;
  const baseY = cam.cy + 2 * S;
  const topY = baseY - height;

  ctx.save();
  const g = ctx.createLinearGradient(cam.cx - baseW, topY, cam.cx + baseW, baseY);
  g.addColorStop(0, 'rgba(240, 255, 251, 0.95)');
  g.addColorStop(0.28, 'rgba(160, 222, 223, 0.8)');
  g.addColorStop(0.64, 'rgba(30, 88, 102, 0.84)');
  g.addColorStop(1, 'rgba(224, 254, 246, 0.92)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cam.cx - baseW * 1.4, baseY);
  ctx.bezierCurveTo(cam.cx - baseW * 0.68, baseY - height * 0.36, cam.cx - baseW * 0.52, topY + height * 0.18, cam.cx - tipW, topY + tipW);
  ctx.arc(cam.cx, topY + tipW, tipW, Math.PI, 0, false);
  ctx.bezierCurveTo(cam.cx + baseW * 0.52, topY + height * 0.18, cam.cx + baseW * 0.68, baseY - height * 0.36, cam.cx + baseW * 1.4, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 248, 0.92)';
  ctx.lineWidth = 1.8 * S;
  ctx.beginPath();
  ctx.moveTo(cam.cx - baseW * 0.58, baseY - height * 0.1);
  ctx.quadraticCurveTo(cam.cx - baseW * 0.4, topY + height * 0.35, cam.cx - tipW * 0.35, topY + tipW * 0.8);
  ctx.stroke();

  if (age > 0.34 && age < 1.45) {
    const ta = age - 0.34;
    const dy = (132 * ta - 0.5 * 255 * ta * ta) * S;
    const r = (7.4 - ta * 1.3) * S;
    drawWaterDrop(ctx, cam.cx + Math.sin(ta * 4) * 2 * S, topY - dy - r * 2.4, r, { stretch: 0.28, alpha: 1 - smoothstep(1.15, 1.45, age), phase: ta });
  }

  const flash = Math.exp(-Math.max(0, t - 9.0) * 3.4);
  if (flash > 0.01) {
    const fg = ctx.createRadialGradient(cam.cx, cam.cy, 0, cam.cx, cam.cy, 150 * S);
    fg.addColorStop(0, `rgba(245, 255, 246, ${0.8 * flash})`);
    fg.addColorStop(0.35, `rgba(154, 232, 226, ${0.34 * flash})`);
    fg.addColorStop(1, 'rgba(154, 232, 226, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(cam.cx, cam.cy, 150 * S, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderImpact(ctx, t, layout) {
  const time = clamp(t, 9.0, 13.5);
  const cam = getImpactCamera(time, layout);
  drawWaterSurface(ctx, time, layout, cam);
  drawRipples(ctx, time, layout, cam);

  if (time < 9.06) {
    const p = remap(time, 8.9, 9.06);
    drawWaterDrop(ctx, cam.cx, lerp(layout.h * 0.3, cam.cy, p), 32 * layout.S, { stretch: 0.55, alpha: 1 - p * 0.5, phase: time });
  }

  drawCrown(ctx, time, layout, cam);
  drawWorthingtonJet(ctx, time, layout, cam);

  ctx.save();
  const haze = ctx.createLinearGradient(0, layout.horizonY - 30 * layout.S, 0, layout.horizonY + 90 * layout.S);
  haze.addColorStop(0, 'rgba(230, 244, 241, 0.16)');
  haze.addColorStop(1, 'rgba(230, 244, 241, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, layout.horizonY - 30 * layout.S, layout.w, 120 * layout.S);
  ctx.restore();

  drawSubtitles(ctx, layout, '03', '归海', 'IMPACT & RIPPLE', time - 9, { end: 4.5, absoluteT: time - 9, noFadeOut: time < 13.15 });
}
