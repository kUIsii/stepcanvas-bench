import { clamp, easeInOutCubic, lerp, seededPoints, smoothstep } from '../timeline.js';
import {
  drawCaption,
  drawGrain,
  drawVignette,
  drawWaterDrop,
  radialGlow,
} from '../draw.js';

const spray = seededPoints(26, 0x1aac7);
const waterLines = seededPoints(30, 0xc0c71c);

function impactCenter(w, h, aspect) {
  return aspect === '9:16'
    ? { x: w * 0.5, y: h * 0.515 }
    : { x: w * 0.565, y: h * 0.555 };
}

function drawWaterField(ctx, w, h, time, center) {
  const water = ctx.createLinearGradient(0, 0, w, h);
  water.addColorStop(0, '#2b5663');
  water.addColorStop(0.34, '#1c4654');
  water.addColorStop(0.7, '#123541');
  water.addColorStop(1, '#092732');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, w, h);

  radialGlow(ctx, w * 0.79, h * 0.04, Math.max(w, h) * 0.6, 'rgba(246,241,211,0.2)');
  radialGlow(ctx, center.x, center.y, Math.min(w, h) * 0.48, 'rgba(96,151,157,0.2)');

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < waterLines.length; i++) {
    const p = waterLines[i];
    const yBase = p.y * h;
    const amplitude = 3 + p.size * 11;
    const gradient = ctx.createLinearGradient(0, yBase - 10, 0, yBase + 10);
    gradient.addColorStop(0, 'rgba(197,235,229,0)');
    gradient.addColorStop(0.5, `rgba(197,235,229,${0.025 + p.size * 0.05})`);
    gradient.addColorStop(1, 'rgba(197,235,229,0)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 0.6 + p.size * 1.4;
    ctx.beginPath();
    for (let x = -20; x <= w + 20; x += 18) {
      const y = yBase
        + Math.sin(x * (0.006 + p.speed * 0.002) + p.phase + time * 0.42) * amplitude
        + Math.sin(x * 0.017 - time * 0.28 + p.phase * 2) * amplitude * 0.28;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  const shaft = ctx.createLinearGradient(w * 0.62, 0, w * 0.92, h);
  shaft.addColorStop(0, 'rgba(255,248,221,0.12)');
  shaft.addColorStop(0.5, 'rgba(255,248,221,0.035)');
  shaft.addColorStop(1, 'rgba(255,248,221,0)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(w * 0.64, 0);
  ctx.lineTo(w * 0.82, 0);
  ctx.lineTo(w * 0.98, h);
  ctx.lineTo(w * 0.68, h);
  ctx.closePath();
  ctx.fill();
}

function drawRippleRings(ctx, center, time, aspect) {
  const vertical = aspect === '9:16';
  const flatten = vertical ? 0.68 : 0.56;
  const pullback = lerp(1.06, 0.93, easeInOutCubic(clamp(time / 4.5)));
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.scale(pullback, pullback * flatten);

  for (let i = 0; i < 8; i++) {
    const age = time - i * 0.145;
    if (age <= 0) continue;
    const radius = 17 + age * (vertical ? 132 : 150);
    const alpha = Math.pow(Math.max(0, 1 - age / 4.4), 1.25) * (i === 0 ? 0.9 : 0.56);
    if (alpha <= 0.002) continue;

    ctx.strokeStyle = `rgba(226,252,245,${alpha * 0.82})`;
    ctx.lineWidth = (i === 0 ? 2.6 : 1.45) / pullback;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(2,28,37,${alpha * 0.92})`;
    ctx.lineWidth = (i === 0 ? 5.4 : 3.2) / pullback;
    ctx.beginPath();
    ctx.arc(0, 1.5, radius + 2.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(247,255,250,${alpha * 0.9})`;
    ctx.lineWidth = 0.85 / pullback;
    ctx.beginPath();
    ctx.arc(0, -1.2, radius - 4, Math.PI * 1.04, Math.PI * 1.86);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCausticWeb(ctx, center, time, aspect) {
  const flatten = aspect === '9:16' ? 0.68 : 0.56;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.scale(1, flatten);
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + 0.12 * Math.sin(i * 2.3);
    const inner = 28 + (i % 4) * 13;
    const outer = 125 + (i % 5) * 38 + Math.sin(time * 0.65 + i) * 12;
    const alpha = 0.085 + 0.045 * (0.5 + 0.5 * Math.sin(time * 0.9 + i * 1.7));
    ctx.strokeStyle = `rgba(210,246,235,${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.bezierCurveTo(
      Math.cos(angle + 0.18) * inner * 1.7,
      Math.sin(angle + 0.18) * inner * 1.7,
      Math.cos(angle - 0.14) * outer * 0.72,
      Math.sin(angle - 0.14) * outer * 0.72,
      Math.cos(angle) * outer,
      Math.sin(angle) * outer,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawCrown(ctx, center, age, aspect) {
  if (age < 0 || age > 0.82) return;
  const vertical = aspect === '9:16';
  const flatten = vertical ? 0.68 : 0.56;
  const rise = smoothstep(0, 0.09, age) * (1 - smoothstep(0.46, 0.96, age));
  const baseRadius = 10 + age * 70;
  const height = (vertical ? 88 : 78) * rise;
  const petals = vertical ? 13 : 12;

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.scale(1, flatten);

  for (let i = 0; i < petals; i++) {
    const angle = (i / petals) * Math.PI * 2 + 0.08 * Math.sin(i * 2.1);
    const spread = (Math.PI / petals) * 0.78;
    const tipRadius = baseRadius + height * (0.58 + 0.42 * Math.sin(i * 2.37 + 0.6));
    const ax = Math.cos(angle - spread) * baseRadius;
    const ay = Math.sin(angle - spread) * baseRadius;
    const bx = Math.cos(angle + spread) * baseRadius;
    const by = Math.sin(angle + spread) * baseRadius;
    const tx = Math.cos(angle) * tipRadius;
    const ty = Math.sin(angle) * tipRadius;

    const fill = ctx.createLinearGradient(ax, ay, tx, ty);
    fill.addColorStop(0, 'rgba(103,171,179,0.12)');
    fill.addColorStop(0.5, 'rgba(219,248,241,0.66)');
    fill.addColorStop(1, 'rgba(252,255,249,0.92)');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.bezierCurveTo(
      lerp(ax, tx, 0.38) - Math.sin(angle) * 5,
      lerp(ay, ty, 0.38) + Math.cos(angle) * 5,
      lerp(tx, bx, 0.18),
      lerp(ty, by, 0.18),
      bx,
      by,
    );
    ctx.quadraticCurveTo(0, 0, ax, ay);
    ctx.fill();

    ctx.strokeStyle = 'rgba(246,255,249,0.66)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(lerp(ax, tx, 0.62), lerp(ay, ty, 0.62), tx, ty);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWorthingtonJet(ctx, center, age, aspect) {
  if (age < 0.045 || age > 1.15) return;
  const p = clamp((age - 0.045) / 1.105);
  const height = Math.sin(Math.pow(p, 0.58) * Math.PI) * (aspect === '9:16' ? 64 : 57);
  if (height < 1) return;
  const width = 4.8 * (1 - p * 0.38);
  const topY = center.y - height;
  const gradient = ctx.createLinearGradient(center.x, center.y, center.x, topY);
  gradient.addColorStop(0, 'rgba(117,187,191,0.34)');
  gradient.addColorStop(0.5, 'rgba(224,252,245,0.72)');
  gradient.addColorStop(1, 'rgba(253,255,250,0.94)');

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(center.x - width * 1.5, center.y + 3);
  ctx.bezierCurveTo(center.x - width, center.y - height * 0.36, center.x - width * 0.7, topY + 8, center.x - width * 0.45, topY);
  ctx.quadraticCurveTo(center.x, topY - 5, center.x + width * 0.45, topY);
  ctx.bezierCurveTo(center.x + width * 0.7, topY + 8, center.x + width, center.y - height * 0.36, center.x + width * 1.5, center.y + 3);
  ctx.closePath();
  ctx.fill();

  drawWaterDrop(ctx, center.x, topY + 3, 5.8 + height * 0.016, {
    shape: 'falling',
    stretch: 1.24,
    squeeze: 0.9,
    opacity: 0.9,
    glow: 0.16,
  });
}

function drawSpray(ctx, center, age, aspect) {
  const vertical = aspect === '9:16';
  for (let i = 0; i < spray.length; i++) {
    const p = spray[i];
    const delay = 0.02 + p.size * 0.12;
    const t = age - delay;
    if (t <= 0 || t > 1.7) continue;
    const angle = p.phase;
    const speed = 48 + p.speed * 120;
    const x = center.x + Math.cos(angle) * speed * t;
    const y = center.y + Math.sin(angle) * speed * t * (vertical ? 0.62 : 0.48) + 74 * t * t;
    const alpha = smoothstep(0, 0.08, t) * (1 - smoothstep(0.75, 1.7, t));
    const radius = 1.3 + p.size * 4.2;
    radialGlow(ctx, x, y, radius * 3.4, `rgba(225,251,244,${alpha * 0.22})`);
    ctx.fillStyle = `rgba(244,255,249,${alpha * 0.9})`;
    ctx.beginPath();
    ctx.ellipse(x, y, radius * 0.78, radius * 1.18, angle, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawImpact(ctx, w, h, time, aspect) {
  const age = clamp(time - 9, 0, 4.5);
  const center = impactCenter(w, h, aspect);
  drawWaterField(ctx, w, h, time, center);

  ctx.save();
  ctx.globalAlpha = 0.5;
  drawCausticWeb(ctx, center, time, aspect);
  ctx.restore();
  drawRippleRings(ctx, center, age, aspect);

  if (age < 2.6) {
    const lensAlpha = smoothstep(0, 0.16, age) * (1 - smoothstep(1.25, 2.6, age));
    const flatten = aspect === '9:16' ? 0.68 : 0.56;
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(1, flatten);
    const lensRadius = 46 + age * 24;
    const lens = ctx.createRadialGradient(0, 0, 2, 0, 0, lensRadius);
    lens.addColorStop(0, `rgba(203,244,234,${lensAlpha * 0.26})`);
    lens.addColorStop(0.58, `rgba(151,220,211,${lensAlpha * 0.12})`);
    lens.addColorStop(1, 'rgba(151,220,211,0)');
    ctx.fillStyle = lens;
    ctx.beginPath();
    ctx.arc(0, 0, lensRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(229,252,243,${lensAlpha * 0.32})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, lensRadius * 0.74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (age < 0.32) {
    const flash = Math.pow(1 - age / 0.32, 2);
    radialGlow(ctx, center.x, center.y, 120 + age * 180, `rgba(248,255,248,${flash * 0.78})`);
    radialGlow(ctx, center.x, center.y, 28 + age * 60, `rgba(255,255,252,${flash})`);
  }

  drawCrown(ctx, center, age, aspect);
  drawSpray(ctx, center, age, aspect);
  drawWorthingtonJet(ctx, center, age, aspect);

  const halo = ctx.createRadialGradient(center.x, center.y, 4, center.x, center.y, 190);
  halo.addColorStop(0, 'rgba(210,246,237,0.08)');
  halo.addColorStop(0.45, 'rgba(210,246,237,0.025)');
  halo.addColorStop(1, 'rgba(210,246,237,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(center.x - 190, center.y - 190, 380, 380);

  drawVignette(ctx, w, h, aspect === '9:16' ? 0.34 : 0.38);
  drawGrain(ctx, w, h, time, 0.12);
  drawCaption(ctx, w, h, '03', '归海', aspect, smoothstep(9.15, 9.65, time) * (1 - smoothstep(13.1, 13.5, time)));
}
