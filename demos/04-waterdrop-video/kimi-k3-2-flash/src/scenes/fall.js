import { clamp, lerp, smoothstep, easeOutCubic, remap, noise1D } from '../timeline.js';
import { drawBackdropBokeh, drawSunShafts, drawWaterDrop, drawSubtitles, drawLeafNeedle, seededList } from '../visuals.js';

const fallBokeh = seededList(38, 2901, (r) => ({
  x: r(), y: r(), r: 0.018 + r() * 0.07, alpha: 0.035 + r() * 0.11, depth: 0.5 + r() * 1.3, phase: r() * 6.28,
}));
const motes = seededList(52, 5519, (r) => ({
  x: r(), y: r(), r: 0.7 + r() * 2.4, speed: 0.16 + r() * 0.32, alpha: 0.12 + r() * 0.3,
}));
const streaks = seededList(32, 8821, (r) => ({
  x: r(), y: r(), len: 0.04 + r() * 0.15, speed: 0.65 + r() * 0.85, alpha: 0.025 + r() * 0.055,
}));

export function getFallDropState(t, layout) {
  const { w, h, portrait } = layout;
  const local = t - 4.5;
  const u = clamp(local / 4.5);
  // Camera accelerates downward with droplet, keeping it in a cinematic center band while world rushes upward.
  const trackY = lerp(h * (portrait ? 0.31 : 0.28), h * (portrait ? 0.58 : 0.63), Math.pow(u, 0.82));
  const driftX = (w * (portrait ? 0.035 : 0.055)) * Math.sin(local * 1.55) * (0.4 + u * 0.6) + noise1D(local * 1.8, 77) * w * 0.012;
  const oscillation = Math.sin(local * 10.8) * Math.exp(-local * 0.34);
  const secondary = Math.sin(local * 18.5) * Math.exp(-local * 0.8);
  return {
    x: w * (portrait ? 0.5 : 0.485) + driftX,
    y: trackY,
    local, u,
    stretch: 0.18 + oscillation * 0.3,
    squash: -oscillation * 0.26 + secondary * 0.08,
    rotation: Math.sin(local * 2.1) * 0.045,
    speed: 0.45 + 0.55 * easeOutCubic(local / 1.6),
  };
}

let foliageStrip = null;
let foliageKey = '';
function getFoliageStrip(layout) {
  const { w, h, S } = layout;
  const key = `${w}x${h}`;
  if (foliageStrip && foliageKey === key) return foliageStrip;
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h * 1.4);
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.filter = `blur(${Math.max(6, 10 * S).toFixed(1)}px)`;
  // Defocused pine fronds framing both sides with generous central negative space for the hero drop.
  const fronds = [
    [-0.05, 0.12, 0.24, 0.26], [-0.04, 0.52, 0.2, 0.66], [0.03, 0.94, 0.22, 1.04],
    [1.06, 0.28, 0.82, 0.42], [1.05, 0.72, 0.86, 0.86], [1.08, 1.12, 0.84, 1.24],
  ];
  for (const [x0, y0, x1, y1] of fronds) {
    const ax = x0 * w, ay = y0 * c.height * 0.9, bx = x1 * w, by = y1 * c.height * 0.9;
    drawLeafNeedle(ctx, ax, ay, bx, by, 14 * S, 13 * S, 'rgba(22, 58, 62, 0.55)', 'rgba(210,240,228,0.2)', 0.25);
    for (let j = 0; j < 16; j++) {
      const u = j / 15;
      const px = lerp(ax, bx, u), py = lerp(ay, by, u);
      const side = j % 2 ? 1 : -1;
      drawLeafNeedle(ctx, px, py, px + side * (28 + (j % 3) * 14) * S, py + (j % 2 ? 38 : -32) * S, 6 * S, 7 * S, 'rgba(24, 64, 66, 0.42)', 'rgba(210,240,228,0)', 0);
    }
  }
  ctx.restore();
  foliageStrip = c;
  foliageKey = key;
  return c;
}

export function renderFall(ctx, t, layout) {
  const { w, h, S, portrait } = layout;
  const local = t - 4.5;
  const state = getFallDropState(t, layout);

  // Cool morning air gradually deepens toward the distant lake below.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#dcebed');
  bg.addColorStop(0.34, '#b4cfd5');
  bg.addColorStop(0.7, '#5f8a96');
  bg.addColorStop(1, '#1d4b58');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const sun = ctx.createRadialGradient(w * 0.22, h * 0.08, 0, w * 0.22, h * 0.08, h * 0.9);
  sun.addColorStop(0, 'rgba(255, 252, 231, 0.86)');
  sun.addColorStop(0.28, 'rgba(250, 250, 231, 0.3)');
  sun.addColorStop(1, 'rgba(250, 250, 231, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  drawSunShafts(ctx, w, h, portrait ? -0.26 : -0.42, 1.35);
  drawBackdropBokeh(ctx, w, h, fallBokeh, local * 0.95, { speed: 0.48, stretch: 1.06 + state.speed * 0.24, tint: '243, 252, 238', scale: portrait ? 1.22 : 0.92 });

  // Fast upward parallax of defocused pine fronds past frame edges conveys camera descent.
  const strip = getFoliageStrip(layout);
  const period = strip.height;
  const offset = ((local * h * 0.72) % period);
  ctx.save();
  ctx.globalAlpha = 0.58;
  for (let k = -2; k <= 1; k++) {
    const yy = -offset + k * period + period * 0.35;
    ctx.drawImage(strip, 0, yy);
  }
  ctx.restore();

  // Receding pine tip from Act I shoots upward out of frame in the first second.
  const branchY = -local * h * 0.92 - h * 0.02;
  if (branchY > -h * 0.4) {
    ctx.save();
    ctx.globalAlpha = 1 - smoothstep(0, 1.25, local);
    ctx.filter = `blur(${Math.max(1, 3 * S).toFixed(1)}px)`;
    drawLeafNeedle(ctx, -w * 0.04, branchY - 40 * S, w * (portrait ? 0.54 : 0.57), branchY + 36 * S, -14 * S, 13 * S, '#1b3739', 'rgba(228,248,232,0.7)', 0.7);
    for (let i = 0; i < 18; i++) {
      const px = lerp(w * 0.06, w * 0.54, i / 18);
      const py = branchY + lerp(-22 * S, 32 * S, i / 18);
      drawLeafNeedle(ctx, px, py, px + (i % 2 ? 28 : -24) * S, py - (34 + (i % 3) * 14) * S, 3 * S, 3.4 * S, '#244547', 'rgba(230,250,235,0.5)', 0.4);
    }
    ctx.restore();
  }

  // Soft vertical air-flow streaks (optical motion blur, never neon).
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of streaks) {
    const yy = (((s.y - local * s.speed * 1.35) % 1.3) + 1.3) % 1.3 - 0.15;
    const len = s.len * h * (0.65 + state.speed * 0.8);
    const grad = ctx.createLinearGradient(s.x * w, yy * h - len, s.x * w, yy * h);
    grad.addColorStop(0, 'rgba(245, 253, 250, 0)');
    grad.addColorStop(0.7, `rgba(245, 253, 250, ${s.alpha})`);
    grad.addColorStop(1, 'rgba(245, 253, 250, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = (1 + (s.len * 18)) * S;
    ctx.beginPath();
    ctx.moveTo(s.x * w, yy * h - len);
    ctx.lineTo(s.x * w, yy * h);
    ctx.stroke();
  }
  ctx.restore();

  // Backlit dust motes drifting slowly relative to fast camera.
  for (const m of motes) {
    const yy = (((m.y - local * m.speed) % 1.2) + 1.2) % 1.2 - 0.1;
    const xx = (m.x + Math.sin(local * 0.7 + m.y * 9) * 0.012) * w;
    ctx.fillStyle = `rgba(255, 250, 228, ${m.alpha})`;
    ctx.beginPath();
    ctx.arc(xx, yy * h, m.r * S, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pinch-off satellite micro droplets left trailing above the main drop.
  const satellites = [
    { born: 4.52, offset: -24, r: 6.4, lag: 1.15 },
    { born: 4.59, offset: 16, r: 4.6, lag: 1.32 },
    { born: 4.68, offset: -10, r: 3.3, lag: 1.5 },
  ];
  for (let i = 0; i < satellites.length; i++) {
    const s = satellites[i];
    const age = t - s.born;
    if (age <= 0 || age > 2.7) continue;
    const fade = 1 - smoothstep(1.4, 2.7, age);
    const sy = state.y - (age * 92 * s.lag + 34) * S + s.offset * S * Math.exp(-age * 2);
    const sx = state.x + (i % 2 ? 1 : -1) * (18 + age * 22) * S;
    drawWaterDrop(ctx, sx, sy, s.r * S * (1 - age * 0.12), { stretch: 0.3, alpha: fade * 0.9, phase: age * 3 });
  }

  // Subtle optical motion-blur trail above falling body (lightweight soft lenses).
  const baseR = (portrait ? 50 : 45) * S;
  for (let k = 3; k >= 1; k--) {
    const gy = state.y - k * 24 * S * state.speed;
    const gg = ctx.createRadialGradient(state.x, gy, baseR * 0.3, state.x, gy, baseR * 1.05);
    gg.addColorStop(0, `rgba(226, 248, 244, ${0.07 / k})`);
    gg.addColorStop(1, 'rgba(226, 248, 244, 0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.ellipse(state.x, gy, baseR * 0.82, baseR * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWaterDrop(ctx, state.x, state.y, baseR, {
    stretch: state.stretch,
    squash: state.squash,
    rotation: state.rotation,
    phase: local * 2,
    refractionTilt: Math.sin(local * 5.5) * 0.16,
  });

  // Air-stream wrap lines hugging drop silhouette.
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 253, 249, 0.24)';
  ctx.lineWidth = 1 * S;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(state.x + side * baseR * 1.75, state.y - baseR * 2.5);
    ctx.bezierCurveTo(
      state.x + side * baseR * 1.45, state.y - baseR * 0.8,
      state.x + side * baseR * 1.55, state.y + baseR * 0.9,
      state.x + side * baseR * 0.7, state.y + baseR * 2.7
    );
    ctx.stroke();
  }
  ctx.restore();

  // Last 1.1s: hint of lake surface rising from bottom of frame before Act III cut.
  const surfaceHint = smoothstep(7.9, 9.0, t);
  if (surfaceHint > 0) {
    const waterY = lerp(h * 1.14, h * 0.9, surfaceHint);
    const wg = ctx.createLinearGradient(0, waterY, 0, h);
    wg.addColorStop(0, 'rgba(23, 58, 70, 0.0)');
    wg.addColorStop(0.25, `rgba(23, 58, 70, ${0.55 * surfaceHint})`);
    wg.addColorStop(1, `rgba(15, 43, 53, ${0.88 * surfaceHint})`);
    ctx.fillStyle = wg;
    ctx.fillRect(0, waterY - 20 * S, w, h - waterY + 40 * S);
  }

  drawSubtitles(ctx, layout, '02', '坠落', 'FALL', local, { end: 4.5, absoluteT: local });
}
