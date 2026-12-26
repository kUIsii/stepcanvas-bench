import { clamp, lerp, seededPoints, smootherstep, smoothstep } from '../timeline.js';
import {
  drawCaption,
  drawDust,
  drawGrain,
  drawLightShaft,
  drawVignette,
  drawWaterDrop,
  radialGlow,
} from '../draw.js';

const bokeh = seededPoints(22, 0xc0de);
const dust = seededPoints(34, 0x1ea5);

export function condenseLayout(w, h, aspect) {
  const vertical = aspect === '9:16';
  return vertical
    ? {
        base: { x: -w * 0.12, y: h * 0.92 },
        c1: { x: w * 0.2, y: h * 0.8 },
        c2: { x: w * 0.46, y: h * 0.66 },
        end: { x: w * 0.6, y: h * 0.55 },
        leafTip: { x: w * 0.69, y: h * 0.465 },
        dropX: w * 0.69,
      }
    : {
        base: { x: -w * 0.08, y: h * 0.88 },
        c1: { x: w * 0.19, y: h * 0.79 },
        c2: { x: w * 0.4, y: h * 0.66 },
        end: { x: w * 0.59, y: h * 0.535 },
        leafTip: { x: w * 0.665, y: h * 0.455 },
        dropX: w * 0.665,
      };
}

function cubicPoint(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}

function branchPath(ctx, layout) {
  ctx.beginPath();
  ctx.moveTo(layout.base.x, layout.base.y);
  ctx.bezierCurveTo(layout.c1.x, layout.c1.y, layout.c2.x, layout.c2.y, layout.end.x, layout.end.y);
}

function drawLeaf(ctx, base, tip, width, alpha = 1, warm = false) {
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const length = Math.hypot(dx, dy);
  const nx = -dy / length;
  const ny = dx / length;
  const bendX = (base.x + tip.x) / 2 + nx * width * 0.16;
  const bendY = (base.y + tip.y) / 2 + ny * width * 0.16;

  ctx.save();
  ctx.globalAlpha *= alpha;
  const fill = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
  fill.addColorStop(0, warm ? 'rgba(83,105,91,0.82)' : 'rgba(53,83,79,0.86)');
  fill.addColorStop(0.48, warm ? 'rgba(151,163,126,0.74)' : 'rgba(92,124,111,0.78)');
  fill.addColorStop(1, warm ? 'rgba(221,215,166,0.72)' : 'rgba(171,193,174,0.76)');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.bezierCurveTo(
    base.x + dx * 0.26 + nx * width,
    base.y + dy * 0.26 + ny * width,
    bendX + nx * width * 0.72,
    bendY + ny * width * 0.72,
    tip.x,
    tip.y,
  );
  ctx.bezierCurveTo(
    bendX - nx * width * 0.66,
    bendY - ny * width * 0.66,
    base.x + dx * 0.24 - nx * width * 0.72,
    base.y + dy * 0.24 - ny * width * 0.72,
    base.x,
    base.y,
  );
  ctx.fill();
  ctx.strokeStyle = warm ? 'rgba(245,236,190,0.34)' : 'rgba(225,241,222,0.32)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(229,240,215,0.32)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.quadraticCurveTo(bendX, bendY, tip.x, tip.y);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(224,239,218,0.12)';
  ctx.lineWidth = 0.45;
  for (let i = 1; i <= 5; i++) {
    const p = i / 6;
    const cx = lerp(base.x, tip.x, p);
    const cy = lerp(base.y, tip.y, p);
    const spread = Math.sin(p * Math.PI) * width * 0.62;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx * 0.09 + nx * spread, cy + dy * 0.09 + ny * spread);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx * 0.09 - nx * spread, cy + dy * 0.09 - ny * spread);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCondenseBranch(ctx, w, h, aspect, time, offsetY = 0, opacity = 1) {
  const layout = condenseLayout(w, h, aspect);
  const vertical = aspect === '9:16';
  const sway = Math.sin(time * 0.65) * 0.006;
  const p0 = { x: layout.base.x, y: layout.base.y + offsetY };
  const p1 = { x: layout.c1.x, y: layout.c1.y + offsetY };
  const p2 = { x: layout.c2.x, y: layout.c2.y + offsetY };
  const p3 = { x: layout.end.x + sway * w, y: layout.end.y + offsetY + sway * h };

  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.lineCap = 'round';

  branchPath(ctx, { ...layout, base: p0, c1: p1, c2: p2, end: p3 });
  ctx.strokeStyle = 'rgba(20,40,37,0.2)';
  ctx.lineWidth = vertical ? 22 : 19;
  ctx.stroke();

  const bark = ctx.createLinearGradient(p0.x, p0.y, p3.x, p3.y);
  bark.addColorStop(0, '#334b43');
  bark.addColorStop(0.45, '#596958');
  bark.addColorStop(0.78, '#7c8167');
  bark.addColorStop(1, '#a09a72');
  branchPath(ctx, { ...layout, base: p0, c1: p1, c2: p2, end: p3 });
  ctx.strokeStyle = bark;
  ctx.lineWidth = vertical ? 14 : 12;
  ctx.stroke();

  ctx.save();
  ctx.translate(-1.5, -2.4);
  branchPath(ctx, { ...layout, base: p0, c1: p1, c2: p2, end: p3 });
  ctx.strokeStyle = 'rgba(231,220,174,0.36)';
  ctx.lineWidth = 2.1;
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 17; i++) {
    const t = 0.06 + i * 0.051;
    const point = cubicPoint(p0, p1, p2, p3, t);
    const next = cubicPoint(p0, p1, p2, p3, Math.min(1, t + 0.01));
    const angle = Math.atan2(next.y - point.y, next.x - point.x);
    const side = i % 2 === 0 ? 1 : -1;
    const leafLength = (vertical ? 58 : 67) * (0.72 + 0.28 * Math.sin(i * 2.17 + 0.4));
    const leafAngle = angle + side * (0.62 + 0.16 * Math.sin(i * 1.3)) + sway;
    const base = { x: point.x, y: point.y - 1 };
    const tip = {
      x: point.x + Math.cos(leafAngle) * leafLength,
      y: point.y + Math.sin(leafAngle) * leafLength,
    };
    const width = (vertical ? 8.5 : 9.5) * (0.76 + 0.24 * Math.sin(i * 1.71));
    drawLeaf(ctx, base, tip, width, i < 3 ? 0.56 : 0.88, i % 4 === 0);
  }

  const leafBase = { x: p3.x - (vertical ? 21 : 26), y: p3.y + 8 };
  const leafTip = { x: layout.leafTip.x + sway * w * 0.4, y: layout.leafTip.y + offsetY };
  drawLeaf(ctx, leafBase, leafTip, vertical ? 10.5 : 11.5, 1, true);

  ctx.restore();
  return { ...layout, leafTip: { x: leafTip.x, y: leafTip.y } };
}

function drawBackground(ctx, w, h, time) {
  const base = ctx.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, '#eef3f2');
  base.addColorStop(0.32, '#dce5ea');
  base.addColorStop(0.7, '#b6c8cf');
  base.addColorStop(1, '#829da8');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  radialGlow(ctx, w * 0.84, h * 0.08, Math.max(w, h) * 0.56, 'rgba(255,247,220,0.76)');
  radialGlow(ctx, w * 0.14, h * 0.34, Math.max(w, h) * 0.4, 'rgba(246,251,249,0.44)');
  radialGlow(ctx, w * 0.92, h * 0.8, Math.max(w, h) * 0.42, 'rgba(42,77,89,0.25)');

  ctx.save();
  ctx.filter = 'blur(18px)';
  for (let i = 0; i < bokeh.length; i++) {
    const p = bokeh[i];
    const x = p.x * w + Math.sin(time * 0.12 + p.phase) * 7;
    const y = p.y * h * 0.82;
    const radius = 8 + p.size * 42;
    radialGlow(ctx, x, y, radius, `rgba(255,252,232,${0.05 + p.size * 0.13})`);
  }
  ctx.restore();

  drawLightShaft(ctx, w * 0.78, -h * 0.16, w * 0.17, h * 1.35, 0.48, 0.13);
  drawLightShaft(ctx, w * 0.94, -h * 0.2, w * 0.09, h * 1.4, 0.4, 0.09);

  const haze = ctx.createLinearGradient(0, h * 0.38, 0, h * 0.8);
  haze.addColorStop(0, 'rgba(239,246,244,0)');
  haze.addColorStop(0.52, 'rgba(239,246,244,0.16)');
  haze.addColorStop(1, 'rgba(239,246,244,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.35, w, h * 0.48);
}

export function drawCondense(ctx, w, h, time, aspect) {
  const vertical = aspect === '9:16';
  const layout = condenseLayout(w, h, aspect);
  drawBackground(ctx, w, h, time);

  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.globalAlpha = 0.32;
  drawLeaf(
    ctx,
    { x: -w * 0.04, y: h * 0.22 },
    { x: w * (vertical ? 0.25 : 0.2), y: h * 0.08 },
    vertical ? 28 : 34,
    1,
    false,
  );
  ctx.restore();

  const anchor = drawCondenseBranch(ctx, w, h, aspect, time);
  const growth = smootherstep(0.18, 3.9, time);
  const sag = smoothstep(3.35, 4.5, time);
  const baseRadius = vertical ? w * 0.052 : Math.min(w, h) * 0.052;
  const radius = 1.6 + baseRadius * growth;
  const breath = Math.sin(time * Math.PI * 2 * 1.18) * 0.025 * smoothstep(0.8, 2.2, time);
  const stretch = 1 + breath + sag * 0.2;
  const squeeze = 1 - breath * 0.55 - sag * 0.09;
  const dropHeight = radius * stretch;
  const x = anchor.dropX + Math.sin(time * 0.8) * sag * 1.4;
  const y = anchor.leafTip.y + dropHeight * 1.12 + sag * (vertical ? 8 : 6);

  if (radius > 2.2) {
    const dropTopY = y - dropHeight * 1.12;
    const neck = ctx.createLinearGradient(anchor.leafTip.x, anchor.leafTip.y, x, dropTopY);
    neck.addColorStop(0, 'rgba(222,242,235,0.72)');
    neck.addColorStop(0.55, 'rgba(98,151,156,0.82)');
    neck.addColorStop(1, 'rgba(236,252,246,0.92)');
    ctx.strokeStyle = neck;
    ctx.lineWidth = Math.max(1, radius * 0.17 * (1 - sag * 0.32));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(anchor.leafTip.x, anchor.leafTip.y);
    ctx.bezierCurveTo(
      anchor.leafTip.x - radius * 0.04,
      lerp(anchor.leafTip.y, dropTopY, 0.45),
      x + radius * 0.03,
      lerp(anchor.leafTip.y, dropTopY, 0.72),
      x,
      dropTopY,
    );
    ctx.stroke();

    drawWaterDrop(ctx, x, y, radius, {
      shape: 'pendant',
      stretch,
      squeeze,
      rotation: -0.06 + sag * 0.04,
      glow: 0.12 + growth * 0.12,
      warmth: 0.55,
      refraction: 0.92,
    });
  }

  drawDust(ctx, w, h, dust, time, 0.22);
  drawVignette(ctx, w, h, vertical ? 0.24 : 0.3);
  drawGrain(ctx, w, h, time, 0.13);
  drawCaption(ctx, w, h, '01', '凝结', aspect, smoothstep(0.45, 1.2, time) * (1 - smoothstep(4.15, 4.5, time)));
}
