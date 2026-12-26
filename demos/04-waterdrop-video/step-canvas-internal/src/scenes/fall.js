import { clamp, easeInOutCubic, easeOutCubic, invLerp, lerp, seededPoints, smootherstep, smoothstep } from '../timeline.js';
import {
  drawCaption,
  drawDust,
  drawGrain,
  drawLightShaft,
  drawVignette,
  drawWaterDrop,
  radialGlow,
} from '../draw.js';
import { condenseLayout, drawCondenseBranch } from './condense.js';

const dust = seededPoints(58, 0xfa11);
const streaks = seededPoints(26, 0x5eed);

function initialDrop(w, h, aspect) {
  const layout = condenseLayout(w, h, aspect);
  const vertical = aspect === '9:16';
  const radius = vertical ? w * 0.052 : Math.min(w, h) * 0.052;
  const breath = Math.sin(4.5 * Math.PI * 2 * 1.18) * 0.025;
  const stretch = 1 + breath + 0.2;
  const squeeze = 1 - breath * 0.55 - 0.09;
  return {
    x: layout.dropX + Math.sin(4.5 * 0.8) * 1.4,
    y: layout.leafTip.y + radius * stretch * 1.12 + (vertical ? 8 : 6),
    radius,
    stretch,
    squeeze,
  };
}

function drawAir(ctx, w, h, time, progress, aspect) {
  const vertical = aspect === '9:16';
  const base = ctx.createLinearGradient(0, 0, w * 0.8, h);
  base.addColorStop(0, '#e8efef');
  base.addColorStop(0.27, '#c8d8de');
  base.addColorStop(0.62, '#88a8b4');
  base.addColorStop(1, '#315966');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  radialGlow(ctx, w * 0.82, h * 0.04, Math.max(w, h) * 0.55, 'rgba(255,246,217,0.66)');
  radialGlow(ctx, w * 0.18, h * 0.42, Math.max(w, h) * 0.35, 'rgba(238,249,247,0.34)');

  const cameraFall = easeInOutCubic(progress) * h * 0.82;
  ctx.save();
  ctx.globalAlpha = 0.18 * (1 - smoothstep(0.48, 0.86, progress));
  for (let i = 0; i < streaks.length; i++) {
    const p = streaks[i];
    const y = ((p.y * (h + 240) + cameraFall) % (h + 240)) - 120;
    const x = p.x * w + p.drift * 40;
    const length = 18 + p.size * 100 * (0.4 + progress);
    const gradient = ctx.createLinearGradient(x, y, x, y + length);
    gradient.addColorStop(0, 'rgba(245,252,249,0)');
    gradient.addColorStop(0.5, 'rgba(245,252,249,0.42)');
    gradient.addColorStop(1, 'rgba(245,252,249,0)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 0.6 + p.size * 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + p.drift * 8, y + length);
    ctx.stroke();
  }
  ctx.restore();

  drawLightShaft(ctx, w * (vertical ? 0.86 : 0.77), -h * 0.25 + cameraFall * 0.22, w * 0.2, h * 1.65, vertical ? 0.32 : 0.46, 0.18);
  drawLightShaft(ctx, w * 0.98, -h * 0.32 + cameraFall * 0.18, w * 0.1, h * 1.8, 0.38, 0.12);
  drawLightShaft(ctx, w * 0.57, -h * 0.4 + cameraFall * 0.16, w * 0.065, h * 1.7, 0.43, 0.08);
}

function drawWater(ctx, w, h, surfaceY, time, progress) {
  if (surfaceY >= h + 2) return;
  const water = ctx.createLinearGradient(0, surfaceY, 0, h);
  water.addColorStop(0, '#4f7d88');
  water.addColorStop(0.08, '#315d6b');
  water.addColorStop(0.42, '#173a46');
  water.addColorStop(1, '#0b2732');
  ctx.fillStyle = water;
  ctx.fillRect(0, surfaceY, w, h - surfaceY);

  const reflection = ctx.createLinearGradient(w * 0.3, surfaceY, w * 0.9, h);
  reflection.addColorStop(0, 'rgba(255,246,218,0)');
  reflection.addColorStop(0.42, 'rgba(255,246,218,0.12)');
  reflection.addColorStop(1, 'rgba(255,246,218,0)');
  ctx.fillStyle = reflection;
  ctx.fillRect(0, surfaceY, w, h - surfaceY);

  ctx.save();
  ctx.globalAlpha = 0.2;
  for (let i = 0; i < 14; i++) {
    const y = surfaceY + 5 + i * i * 0.72;
    if (y > h) break;
    const x = w * (0.18 + 0.55 * (0.5 + 0.5 * Math.sin(i * 1.9 + time * 0.5)));
    ctx.strokeStyle = 'rgba(220,242,238,0.34)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x - w * (0.05 + i * 0.004), y);
    ctx.lineTo(x + w * (0.08 + i * 0.005), y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(231,246,238,0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, surfaceY + 0.5);
  ctx.lineTo(w, surfaceY + 0.5);
  ctx.stroke();
}

export function drawFall(ctx, w, h, time, aspect) {
  const local = time - 4.5;
  const e = clamp(local, 0, 4.5);
  const progress = clamp(e / 4.5);
  const vertical = aspect === '9:16';
  const start = initialDrop(w, h, aspect);

  drawAir(ctx, w, h, time, progress, aspect);

  const cameraFall = easeInOutCubic(progress) * h * 1.32;
  if (cameraFall < h * 1.15) {
    drawCondenseBranch(ctx, w, h, aspect, 4.5, -cameraFall, 1 - smoothstep(0.52, 0.95, progress));
  }

  drawDust(ctx, w, h, dust, time, 0.34, cameraFall * 0.72);

  const detach = smootherstep(0.06, 0.42, e);
  const follow = smootherstep(0.22, 1.55, e);
  const oscillation = Math.sin(e * 10.8) * Math.exp(-e * 1.35) * 0.105 * detach;
  const targetX = w * (vertical ? 0.51 : 0.565);
  const targetY = h * (vertical ? 0.535 : 0.545);
  const dropX = lerp(start.x, targetX, follow) + Math.sin(e * 1.7) * 2.2 * detach;
  const dropY = lerp(start.y + easeOutCubic(clamp(e / 0.7)) * 20, targetY, follow);
  const fallStretch = 1.22 + oscillation;
  const fallSqueeze = 1 / Math.sqrt(fallStretch) - oscillation * 0.22;
  const stretch = lerp(start.stretch, fallStretch, detach);
  const squeeze = lerp(start.squeeze, fallSqueeze, detach);
  const rotation = lerp(-0.02, Math.sin(e * 2.1) * 0.045, detach);

  if (e > 0.48) {
    const trailAlpha = smoothstep(0.48, 1.1, e) * (1 - smoothstep(3.6, 4.4, e));
    for (let i = 3; i >= 1; i--) {
      drawWaterDrop(ctx, dropX - i * 1.1, dropY - i * 15, start.radius * (1 - i * 0.018), {
        shape: 'falling',
        stretch: stretch * (1 + i * 0.025),
        squeeze,
        rotation,
        opacity: trailAlpha * (0.022 + (3 - i) * 0.009),
        glow: 0,
        detail: 0,
      });
    }
  }

  drawWaterDrop(ctx, dropX, dropY, start.radius, {
    shape: detach > 0.55 ? 'falling' : 'pendant',
    stretch,
    squeeze,
    rotation,
    glow: 0.24,
    warmth: 0.35,
    refraction: 0.72,
  });

  if (e > 0.12 && e < 1.75) {
    const age = e - 0.12;
    const satelliteAlpha = smoothstep(0.12, 0.25, e) * (1 - smoothstep(1.05, 1.75, e));
    const satelliteX = start.x - 10 - age * (vertical ? 24 : 35);
    const satelliteY = start.y - 14 - age * 34 + age * age * 42;
    drawWaterDrop(ctx, satelliteX, satelliteY, 3.2 + 1.2 * (1 - age / 1.75), {
      shape: 'falling',
      stretch: 1.35,
      squeeze: 0.86,
      opacity: satelliteAlpha * 0.82,
      glow: 0.14,
      detail: 1,
    });
  }

  const surfaceY = lerp(h * 1.08, h * 0.61, smoothstep(0.72, 1, progress));
  drawWater(ctx, w, h, surfaceY, time, progress);

  if (progress > 0.91) {
    const contact = smoothstep(0.91, 1, progress);
    radialGlow(ctx, dropX, surfaceY, 70 * contact, `rgba(232,255,249,${0.2 * contact})`);
  }

  drawVignette(ctx, w, h, vertical ? 0.3 : 0.34);
  drawGrain(ctx, w, h, time, 0.12);
  drawCaption(ctx, w, h, '02', '坠落', aspect, smoothstep(4.65, 5.2, time) * (1 - smoothstep(8.62, 9, time)));
}
