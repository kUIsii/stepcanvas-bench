import { clamp, lerp, mulberry32, smoothstep } from './timeline.js';

let grainPattern = null;

function makeGrainPattern(ctx) {
  if (grainPattern) return grainPattern;
  const size = 128;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  const image = tctx.createImageData(size, size);
  const random = mulberry32(0x0de6b0);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = Math.floor(90 + random() * 120);
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
    image.data[i + 3] = Math.floor(12 + random() * 28);
  }
  tctx.putImageData(image, 0, 0);
  grainPattern = ctx.createPattern(tile, 'repeat');
  return grainPattern;
}

export function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function radialGlow(ctx, x, y, radius, inner, outer = 'rgba(255,255,255,0)') {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function drawGrain(ctx, w, h, t, strength = 0.12) {
  const pattern = makeGrainPattern(ctx);
  if (!pattern) return;
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = strength;
  const frame = Math.floor(t * 24);
  ctx.translate(-(frame * 17 % 128), -(frame * 29 % 128));
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w + 128, h + 128);
  ctx.restore();
}

export function drawVignette(ctx, w, h, strength = 0.28, warmth = false) {
  ctx.save();
  const gradient = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.16, w * 0.5, h * 0.48, Math.max(w, h) * 0.7);
  gradient.addColorStop(0, 'rgba(5,18,23,0)');
  gradient.addColorStop(0.62, 'rgba(5,18,23,0)');
  gradient.addColorStop(1, warmth ? 'rgba(74,62,43,0.16)' : `rgba(4,17,23,${strength})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function drawDust(ctx, w, h, points, time, opacity = 0.3, rise = 0) {
  ctx.save();
  for (const p of points) {
    const span = h + 120;
    const y = ((p.y * span - time * (16 + p.speed * 30) - rise) % span + span) % span - 60;
    const x = p.x * w + Math.sin(time * 0.34 + p.phase) * (8 + p.drift * 16);
    const radius = 0.7 + p.size * 2.2;
    const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.1 + p.phase));
    radialGlow(ctx, x, y, radius * 5, `rgba(255,248,224,${opacity * twinkle})`);
    ctx.fillStyle = `rgba(255,252,237,${opacity * twinkle * 0.8})`;
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawLightShaft(ctx, x, y, width, length, angle, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const gradient = ctx.createLinearGradient(-width / 2, 0, width / 2, 0);
  gradient.addColorStop(0, 'rgba(255,249,228,0)');
  gradient.addColorStop(0.46, `rgba(255,249,228,${alpha * 0.42})`);
  gradient.addColorStop(0.56, `rgba(255,252,238,${alpha})`);
  gradient.addColorStop(1, 'rgba(255,249,228,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(-width * 0.18, 0);
  ctx.lineTo(width * 0.18, 0);
  ctx.lineTo(width, length);
  ctx.lineTo(-width, length);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function dropPath(ctx, w, h, shape) {
  ctx.beginPath();
  if (shape === 'pendant') {
    ctx.moveTo(0, -h * 1.12);
    ctx.bezierCurveTo(-w * 0.16, -h * 0.92, -w * 0.9, -h * 0.28, -w * 0.94, h * 0.25);
    ctx.bezierCurveTo(-w * 0.98, h * 0.78, -w * 0.55, h * 1.02, 0, h * 1.02);
    ctx.bezierCurveTo(w * 0.55, h * 1.02, w * 0.98, h * 0.78, w * 0.94, h * 0.25);
    ctx.bezierCurveTo(w * 0.9, -h * 0.28, w * 0.16, -h * 0.92, 0, -h * 1.12);
  } else {
    ctx.moveTo(0, -h * 1.14);
    ctx.bezierCurveTo(-w * 0.12, -h * 0.9, -w * 0.88, -h * 0.34, -w * 0.94, h * 0.16);
    ctx.bezierCurveTo(-w * 1.02, h * 0.76, -w * 0.56, h * 1.04, 0, h * 1.04);
    ctx.bezierCurveTo(w * 0.56, h * 1.04, w * 1.02, h * 0.76, w * 0.94, h * 0.16);
    ctx.bezierCurveTo(w * 0.88, -h * 0.34, w * 0.12, -h * 0.9, 0, -h * 1.14);
  }
  ctx.closePath();
}

export function drawWaterDrop(ctx, x, y, radius, options = {}) {
  const {
    shape = 'falling',
    stretch = 1,
    squeeze = 1,
    rotation = 0,
    opacity = 1,
    warmth = 0,
    glow = 0.25,
    detail = 1,
    refraction = 0.35,
  } = options;
  const w = radius * squeeze;
  const h = radius * stretch;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha *= opacity;

  if (glow > 0) radialGlow(ctx, 0, h * 0.12, radius * 3.4, `rgba(225,247,246,${glow})`);

  ctx.save();
  dropPath(ctx, w, h, shape);
  ctx.clip();

  const water = ctx.createLinearGradient(-w * 0.75, -h, w * 0.72, h);
  water.addColorStop(0, 'rgba(250,255,252,0.94)');
  water.addColorStop(0.16, 'rgba(199,229,231,0.7)');
  water.addColorStop(0.42, 'rgba(91,145,156,0.48)');
  water.addColorStop(0.7, 'rgba(29,78,91,0.72)');
  water.addColorStop(1, 'rgba(8,42,53,0.92)');
  ctx.fillStyle = water;
  ctx.fillRect(-w * 1.2, -h * 1.3, w * 2.4, h * 2.6);

  if (refraction > 0) {
    ctx.save();
    ctx.globalAlpha *= refraction;
    ctx.translate(0, h * 0.08);
    ctx.scale(1, -1);
    const environment = ctx.createLinearGradient(0, -h * 0.9, 0, h * 0.8);
    environment.addColorStop(0, 'rgba(246,251,247,0.72)');
    environment.addColorStop(0.42, 'rgba(191,220,221,0.36)');
    environment.addColorStop(0.52, 'rgba(71,109,105,0.58)');
    environment.addColorStop(1, 'rgba(16,59,68,0.76)');
    ctx.fillStyle = environment;
    ctx.fillRect(-w * 1.2, -h * 1.1, w * 2.4, h * 2.2);

    ctx.strokeStyle = 'rgba(28,63,55,0.62)';
    ctx.lineWidth = Math.max(1.2, radius * 0.2);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 1.15, h * 0.02);
    ctx.bezierCurveTo(-w * 0.55, -h * 0.14, w * 0.34, h * 0.2, w * 1.12, -h * 0.02);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,250,226,0.68)';
    ctx.lineWidth = Math.max(0.6, radius * 0.045);
    ctx.beginPath();
    ctx.moveTo(-w * 1.05, -h * 0.02);
    ctx.bezierCurveTo(-w * 0.42, -h * 0.2, w * 0.4, h * 0.12, w * 1.06, -h * 0.1);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(-0.48);
  const refractedLight = ctx.createLinearGradient(-w, 0, w, 0);
  refractedLight.addColorStop(0, 'rgba(255,255,255,0)');
  refractedLight.addColorStop(0.36, 'rgba(255,255,255,0)');
  refractedLight.addColorStop(0.48, `rgba(255,250,229,${0.24 + warmth * 0.2})`);
  refractedLight.addColorStop(0.58, 'rgba(255,255,255,0.04)');
  refractedLight.addColorStop(0.72, 'rgba(18,66,77,0.28)');
  refractedLight.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = refractedLight;
  ctx.fillRect(-w * 1.8, -h * 1.8, w * 3.6, h * 3.6);
  ctx.restore();

  const innerShadow = ctx.createRadialGradient(w * 0.28, h * 0.38, radius * 0.08, 0, h * 0.08, radius * 1.18);
  innerShadow.addColorStop(0, 'rgba(3,32,42,0)');
  innerShadow.addColorStop(0.62, 'rgba(3,32,42,0.04)');
  innerShadow.addColorStop(0.88, 'rgba(3,32,42,0.32)');
  innerShadow.addColorStop(1, 'rgba(2,26,35,0.66)');
  ctx.fillStyle = innerShadow;
  ctx.fillRect(-w * 1.2, -h * 1.3, w * 2.4, h * 2.6);

  const caustic = ctx.createRadialGradient(-w * 0.08, h * 0.84, 0, -w * 0.08, h * 0.84, w * 0.72);
  caustic.addColorStop(0, 'rgba(246,255,247,0.68)');
  caustic.addColorStop(0.3, 'rgba(220,250,243,0.25)');
  caustic.addColorStop(1, 'rgba(220,250,243,0)');
  ctx.fillStyle = caustic;
  ctx.beginPath();
  ctx.ellipse(-w * 0.08, h * 0.84, w * 0.74, h * 0.19, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  dropPath(ctx, w, h, shape);
  const edge = ctx.createLinearGradient(-w, -h, w, h);
  edge.addColorStop(0, 'rgba(255,255,250,0.92)');
  edge.addColorStop(0.34, 'rgba(225,246,245,0.32)');
  edge.addColorStop(0.72, 'rgba(16,63,76,0.5)');
  edge.addColorStop(1, 'rgba(239,255,251,0.74)');
  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(0.7, radius * 0.045);
  ctx.stroke();

  if (detail > 0) {
    ctx.save();
    dropPath(ctx, w, h, shape);
    ctx.clip();
    ctx.lineCap = 'round';

    ctx.strokeStyle = 'rgba(255,255,250,0.82)';
    ctx.lineWidth = Math.max(1.2, radius * 0.12);
    ctx.beginPath();
    ctx.ellipse(-w * 0.32, -h * 0.3, w * 0.28, h * 0.18, -0.55, Math.PI * 0.82, Math.PI * 1.72);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,250,0.34)';
    ctx.lineWidth = Math.max(0.65, radius * 0.045);
    ctx.beginPath();
    ctx.ellipse(-w * 0.4, -h * 0.18, w * 0.38, h * 0.27, -0.5, Math.PI * 0.84, Math.PI * 1.55);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(229,255,251,0.6)';
    ctx.lineWidth = Math.max(0.7, radius * 0.04);
    ctx.beginPath();
    ctx.moveTo(w * 0.62, -h * 0.05);
    ctx.bezierCurveTo(w * 0.86, h * 0.24, w * 0.73, h * 0.64, w * 0.34, h * 0.84);
    ctx.stroke();

    radialGlow(ctx, -w * 0.36, -h * 0.34, radius * 0.18, 'rgba(255,255,249,0.96)');
    radialGlow(ctx, w * 0.42, h * 0.72, radius * 0.1, 'rgba(244,255,250,0.75)');
    ctx.restore();
  }

  ctx.restore();
}

export function drawCaption(ctx, w, h, index, label, aspect, opacity = 1) {
  const vertical = aspect === '9:16';
  const x = vertical ? w * 0.085 : w * 0.065;
  const y = vertical ? h * 0.815 : h * 0.855;
  const fontSize = vertical ? Math.max(13, w * 0.031) : Math.max(12, w * 0.0115);
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.fillStyle = 'rgba(246,250,247,0.9)';
  ctx.strokeStyle = 'rgba(246,250,247,0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x + (vertical ? 25 : 34), y + 2);
  ctx.stroke();
  ctx.font = `500 ${fontSize}px "Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = '0.14em';
  ctx.fillText(`${index} / ${label}`, x, y + fontSize * 1.65);
  ctx.restore();
}

export function drawTrackedText(ctx, text, x, y, tracking, align = 'center') {
  const chars = [...text];
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total = widths.reduce((sum, value) => sum + value, 0) + tracking * Math.max(0, chars.length - 1);
  let cursor = align === 'center' ? x - total / 2 : x;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + tracking;
  }
  return total;
}

export function mixColor(a, b, p) {
  const parse = (hex) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
  const ca = parse(a);
  const cb = parse(b);
  const t = clamp(p);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
}

export function sceneOpacity(t, start, end, fade = 0.25) {
  return smoothstep(start, start + fade, t) * (1 - smoothstep(end - fade, end, t));
}
