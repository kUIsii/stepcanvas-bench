import { clamp, lerp, seededPoints, smoothstep } from '../timeline.js';
import { drawGrain, drawTrackedText, drawVignette, mixColor, radialGlow } from '../draw.js';

const fibers = seededPoints(150, 0x9a9e26);

function emblemCenter(w, h) {
  return { x: w * 0.5, y: h * 0.365 };
}

function drawPaper(ctx, w, h, time, transition) {
  const top = mixColor('#173a46', '#f7f4ec', transition);
  const bottom = mixColor('#0d2d38', '#ece7dc', transition);
  const base = ctx.createLinearGradient(0, 0, w * 0.25, h);
  base.addColorStop(0, top);
  base.addColorStop(1, bottom);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  radialGlow(ctx, w * 0.28, h * 0.16, Math.max(w, h) * 0.58, `rgba(255,252,238,${0.04 + transition * 0.46})`);
  radialGlow(ctx, w * 0.86, h * 0.74, Math.max(w, h) * 0.48, `rgba(160,143,109,${transition * 0.055})`);

  ctx.save();
  ctx.globalAlpha = transition * 0.12;
  ctx.lineWidth = 0.45;
  for (let i = 0; i < fibers.length; i++) {
    const p = fibers[i];
    const x = p.x * w;
    const y = p.y * h;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(111,98,73,0.22)' : 'rgba(255,255,250,0.42)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2 + p.size * 8, y + (p.drift) * 1.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTransitionRipples(ctx, w, h, time, aspect) {
  const age = time - 13.5;
  if (age > 2.25) return;
  const vertical = aspect === '9:16';
  const start = vertical ? { x: w * 0.5, y: h * 0.515 } : { x: w * 0.565, y: h * 0.555 };
  const end = emblemCenter(w, h);
  const move = smoothstep(0, 1.65, age);
  const cx = lerp(start.x, end.x, move);
  const cy = lerp(start.y, end.y, move);
  const flatten = lerp(vertical ? 0.68 : 0.56, 1, move);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, flatten);
  for (let i = 0; i < 5; i++) {
    const radius = 70 + i * 58 + age * (36 + i * 8);
    const alpha = (1 - smoothstep(0.2, 2.2, age)) * (0.22 - i * 0.027);
    ctx.strokeStyle = `rgba(222,246,238,${Math.max(0, alpha)})`;
    ctx.lineWidth = i === 0 ? 1.4 : 0.75;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEmblem(ctx, center, radius, progress, color) {
  const p = clamp(progress);
  if (p <= 0) return;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const outer = radius;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.arc(0, 0, outer, -Math.PI / 2 + 0.12, -Math.PI / 2 + 0.12 + Math.PI * 2 * p);
  ctx.stroke();

  ctx.globalAlpha = 0.56;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(0, 0, outer * 0.73, Math.PI * 0.12, Math.PI * 0.12 + Math.PI * 2 * smoothstep(0.18, 0.9, p));
  ctx.stroke();

  ctx.globalAlpha = 0.34;
  ctx.beginPath();
  ctx.arc(0, 0, outer * 0.47, -Math.PI * 0.88, -Math.PI * 0.88 + Math.PI * 2 * smoothstep(0.34, 1, p));
  ctx.stroke();

  ctx.globalAlpha = smoothstep(0.38, 0.92, p);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -outer * 0.42);
  ctx.bezierCurveTo(-outer * 0.12, -outer * 0.23, -outer * 0.29, -outer * 0.02, -outer * 0.27, outer * 0.13);
  ctx.bezierCurveTo(-outer * 0.25, outer * 0.36, outer * 0.25, outer * 0.36, outer * 0.27, outer * 0.13);
  ctx.bezierCurveTo(outer * 0.29, -outer * 0.02, outer * 0.12, -outer * 0.23, 0, -outer * 0.42);
  ctx.stroke();

  ctx.globalAlpha = 0.55 * smoothstep(0.62, 1, p);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-outer * 0.42, outer * 0.48);
  ctx.quadraticCurveTo(0, outer * 0.59, outer * 0.42, outer * 0.48);
  ctx.stroke();
  ctx.restore();
}

function revealText(ctx, text, x, y, font, tracking, color, progress, align = 'center') {
  const p = smoothstep(0, 1, progress);
  if (p <= 0) return;
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const chars = [...text];
  const textWidth = chars.reduce((sum, char) => sum + ctx.measureText(char).width, 0) + tracking * (chars.length - 1);
  const left = align === 'center' ? x - textWidth / 2 : x;
  ctx.beginPath();
  ctx.rect(left - 4, y - 60, (textWidth + 8) * p, 120);
  ctx.clip();
  drawTrackedText(ctx, text, x, y, tracking, align);
  ctx.restore();
}

export function drawEndcard(ctx, w, h, time, aspect) {
  const age = clamp(time - 13.5, 0, 4.5);
  const vertical = aspect === '9:16';
  const transition = smoothstep(0, 1.35, age);
  drawPaper(ctx, w, h, time, transition);
  drawTransitionRipples(ctx, w, h, time, aspect);

  const ink = mixColor('#d9eee8', '#173a46', smoothstep(0.55, 1.55, age));
  const softInk = mixColor('#b8d8d3', '#547078', smoothstep(0.8, 1.8, age));
  const center = emblemCenter(w, h);
  const radius = vertical ? Math.min(w * 0.058, 45) : Math.min(w * 0.036, 48);
  const breathing = 1 + Math.sin(Math.max(0, age - 2) * 0.9) * 0.0035 * smoothstep(2, 3, age);

  drawEmblem(ctx, center, radius * breathing, smoothstep(0.72, 2.15, age), ink);

  const chineseY = h * (vertical ? 0.535 : 0.565);
  const englishY = h * (vertical ? 0.598 : 0.633);
  const sloganY = h * (vertical ? 0.685 : 0.728);
  const chineseSize = vertical ? Math.max(34, w * 0.057) : Math.max(38, w * 0.033);
  const englishSize = vertical ? Math.max(12, w * 0.022) : Math.max(13, w * 0.0118);
  const sloganSize = vertical ? Math.max(12, w * 0.023) : Math.max(12, w * 0.0108);

  revealText(
    ctx,
    '露生',
    w * 0.5,
    chineseY,
    `400 ${chineseSize}px "Songti SC", "STSong", "SimSun", serif`,
    chineseSize * 0.2,
    ink,
    smoothstep(1.2, 2.35, age),
  );

  revealText(
    ctx,
    'DEWBORN',
    w * 0.5,
    englishY,
    `400 ${englishSize}px "Times New Roman", "Songti SC", serif`,
    englishSize * 0.42,
    softInk,
    smoothstep(1.52, 2.7, age),
  );

  const lineProgress = smoothstep(1.85, 2.75, age);
  if (lineProgress > 0) {
    ctx.save();
    ctx.strokeStyle = softInk;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 20 * lineProgress, englishY + (vertical ? 25 : 24));
    ctx.lineTo(w * 0.5 + 20 * lineProgress, englishY + (vertical ? 25 : 24));
    ctx.stroke();
    ctx.restore();
  }

  revealText(
    ctx,
    '一滴之中，见山海。',
    w * 0.5,
    sloganY,
    `400 ${sloganSize}px "Songti SC", "STSong", "SimSun", serif`,
    sloganSize * 0.18,
    softInk,
    smoothstep(2.05, 3.05, age),
  );

  drawVignette(ctx, w, h, 0.08, true);
  drawGrain(ctx, w, h, time, 0.2);
}
