import { mulberry32, clamp, lerp, smoothstep } from './timeline.js';

let grainCanvas = null;
let grainOverlay = null;

export function seededList(count, seed, fn) {
  const r = mulberry32(seed);
  const list = [];
  for (let i = 0; i < count; i++) list.push(fn(r, i));
  return list;
}

export function drawTrackedText(ctx, text, x, y, tracking = 0, align = 'center') {
  const chars = Array.from(text);
  const gaps = chars.map((c, i) => {
    if (i === chars.length - 1) return 0;
    if ('，。、：；'.includes(c)) return tracking * 0.12;
    if ('，。、'.includes(chars[i + 1])) return tracking * 0.3;
    return tracking;
  });
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + gaps.reduce((a, b) => a + b, 0);
  let cursor = align === 'left' ? x : align === 'right' ? x - total : x - total / 2;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + gaps[i];
  }
  return total;
}

let bokehSprite = null;
export function drawBackdropBokeh(ctx, w, h, list, time, opts = {}) {
  const speed = opts.speed || 0;
  const stretch = opts.stretch || 1;
  if (!bokehSprite) {
    bokehSprite = document.createElement('canvas');
    bokehSprite.width = 160;
    bokehSprite.height = 160;
    const sctx = bokehSprite.getContext('2d');
    const g = sctx.createRadialGradient(80, 80, 42, 80, 80, 80);
    g.addColorStop(0, 'rgba(255,255,255,0.34)');
    g.addColorStop(0.76, 'rgba(255,255,255,0.86)');
    g.addColorStop(0.91, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = g;
    sctx.beginPath();
    sctx.arc(80, 80, 80, 0, Math.PI * 2);
    sctx.fill();
  }
  ctx.save();
  for (const b of list) {
    const yy = (((b.y - time * speed * b.depth) % 1.25) + 1.25) % 1.25 - 0.12;
    const xx = (b.x + Math.sin(time * 0.23 + b.phase) * 0.012) * w;
    const y = yy * h;
    const r = b.r * Math.min(w, h) * (opts.scale || 1);
    ctx.globalAlpha = Math.min(1, b.alpha * 1.35);
    ctx.drawImage(bokehSprite, xx - r, y - r * stretch, r * 2, r * 2 * stretch);
  }
  ctx.restore();
}

export function drawSunShafts(ctx, w, h, angle = -0.52, intensity = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const shafts = [
    { x: 0.12, width: 0.16, a: 0.13 },
    { x: 0.32, width: 0.09, a: 0.18 },
    { x: 0.46, width: 0.22, a: 0.1 },
    { x: 0.72, width: 0.08, a: 0.09 },
  ];
  for (const s of shafts) {
    const sx = w * s.x;
    const dx = Math.sin(angle) * h * 1.3;
    const grad = ctx.createLinearGradient(sx, 0, sx + dx, h);
    grad.addColorStop(0, `rgba(255, 252, 232, ${s.a * intensity})`);
    grad.addColorStop(0.55, `rgba(225, 244, 240, ${s.a * 0.55 * intensity})`);
    grad.addColorStop(1, 'rgba(225, 244, 240, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx - w * s.width * 0.25, -20);
    ctx.lineTo(sx + w * s.width * 0.35, -20);
    ctx.lineTo(sx + dx + w * s.width * 1.25, h + 20);
    ctx.lineTo(sx + dx - w * s.width * 0.65, h + 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function dropPath(ctx, rx, ry, stretch, neck) {
  const pear = clamp(stretch * 0.55 + neck * 0.52 + (neck > 0.02 ? 0.14 : 0), 0, 0.82);
  const topY = -ry * (1 + stretch * 0.3 + neck * 0.2);
  const bottomY = ry * (1.03 + stretch * 0.1);
  const shoulderX = rx * lerp(1.02, 0.7, pear);
  const wideY = lerp(ry * 0.02, ry * 0.22, pear);
  ctx.beginPath();
  ctx.moveTo(0, topY);
  ctx.bezierCurveTo(shoulderX * 0.46, topY * 0.98, shoulderX * 1.05, -ry * 0.62, shoulderX * 1.2, wideY - ry * 0.22);
  ctx.bezierCurveTo(shoulderX * 1.32, wideY + ry * 0.2, rx * 1.12, bottomY, 0, bottomY);
  ctx.bezierCurveTo(-rx * 1.12, bottomY, -shoulderX * 1.32, wideY + ry * 0.2, -shoulderX * 1.2, wideY - ry * 0.22);
  ctx.bezierCurveTo(-shoulderX * 1.05, -ry * 0.62, -shoulderX * 0.46, topY * 0.98, 0, topY);
  ctx.closePath();
  return { topY, bottomY };
}

function drawMiniBead(ctx, x, y, radius, stretch, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(1 / (1 + stretch * 0.28), 1 + stretch * 0.3);
  const g = ctx.createRadialGradient(-radius * 0.3, -radius * 0.32, radius * 0.05, 0, 0, radius);
  g.addColorStop(0, 'rgba(255,255,252,0.96)');
  g.addColorStop(0.28, 'rgba(198,236,233,0.68)');
  g.addColorStop(0.75, 'rgba(42,98,108,0.74)');
  g.addColorStop(1, 'rgba(232,255,248,0.9)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(-radius * 0.35, -radius * 0.38, Math.max(0.55, radius * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Optical water droplet: Fresnel rim, inverted refracted landscape, specular window and caustic core.
 * All coordinates local to (x, y), pure function of parameters.
 */
export function drawWaterDrop(ctx, x, y, radius, opts = {}) {
  const stretch = opts.stretch || 0;
  const squash = opts.squash || 0;
  const neck = opts.neck || 0;
  const rotation = opts.rotation || 0;
  const alpha = opts.alpha === undefined ? 1 : opts.alpha;
  const rx = radius * (1 - squash * 0.5);
  const ry = radius * (1 + squash * 0.55);
  if (rx < 0.3 || ry < 0.3 || alpha <= 0.001) return;
  if (radius < 9.5 && neck < 0.02) {
    drawMiniBead(ctx, x, y, radius, stretch, alpha);
    return;
  }

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // Soft refractive halo behind drop.
  const halo = ctx.createRadialGradient(0, ry * 0.25, ry * 0.3, 0, ry * 0.25, radius * 1.65);
  halo.addColorStop(0, 'rgba(232, 251, 248, 0.16)');
  halo.addColorStop(1, 'rgba(232, 251, 248, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, ry * 0.2, radius * 1.65, 0, Math.PI * 2);
  ctx.fill();

  dropPath(ctx, rx, ry, stretch, neck);
  ctx.save();
  ctx.clip();

  // Lens body base: translucent liquid glass (light passes through; never metallic grey).
  const body = ctx.createRadialGradient(-rx * 0.26, -ry * 0.34, radius * 0.03, 0, ry * 0.08, ry * 1.35);
  body.addColorStop(0, 'rgba(252, 255, 254, 0.86)');
  body.addColorStop(0.24, 'rgba(208, 238, 236, 0.44)');
  body.addColorStop(0.55, 'rgba(74, 122, 130, 0.32)');
  body.addColorStop(0.8, 'rgba(138, 196, 198, 0.48)');
  body.addColorStop(1, 'rgba(242, 255, 248, 0.94)');
  ctx.fillStyle = body;
  ctx.fillRect(-rx * 1.5, -ry * 2, rx * 3, ry * 4);

  // Inverted world inside lens: soft elliptical refraction shadow of distant pine forest (zero hard edges).
  const horizon = ry * (0.2 + 0.04 * Math.sin((opts.phase || 0) * 1.7));
  ctx.save();
  ctx.translate(0, horizon);
  ctx.rotate(Math.PI + (opts.refractionTilt || 0));
  ctx.scale(1, 0.62);
  const landOval = ctx.createRadialGradient(0, ry * 0.18, 0, 0, ry * 0.18, rx * 1.12);
  landOval.addColorStop(0, 'rgba(20, 52, 58, 0.42)');
  landOval.addColorStop(0.45, 'rgba(28, 66, 72, 0.32)');
  landOval.addColorStop(0.78, 'rgba(40, 84, 90, 0.1)');
  landOval.addColorStop(1, 'rgba(40, 84, 90, 0)');
  ctx.fillStyle = landOval;
  ctx.fillRect(-rx * 1.4, -ry * 2.2, rx * 2.8, ry * 4.4);
  ctx.restore();

  // Tiny warm inverted sun glint refracted inside the shadow.
  ctx.fillStyle = 'rgba(255, 251, 224, 0.85)';
  ctx.beginPath();
  ctx.arc(rx * 0.24, horizon + ry * 0.08, radius * 0.068, 0, Math.PI * 2);
  ctx.fill();

  // Bright inverted sky caustic pool in lower part of droplet.
  const skyPool = ctx.createRadialGradient(rx * 0.08, ry * 0.7, 0, rx * 0.08, ry * 0.7, rx * 0.95);
  skyPool.addColorStop(0, 'rgba(255, 255, 240, 0.88)');
  skyPool.addColorStop(0.45, 'rgba(198, 237, 230, 0.38)');
  skyPool.addColorStop(1, 'rgba(198, 237, 230, 0)');
  ctx.fillStyle = skyPool;
  ctx.fillRect(-rx * 1.4, -ry * 0.2, rx * 2.8, ry * 1.7);

  // Subtle inner Fresnel refraction falloff (never a dark cartoon outline).
  dropPath(ctx, rx * 0.95, ry * 0.95, stretch, neck);
  ctx.strokeStyle = 'rgba(16, 49, 56, 0.16)';
  ctx.lineWidth = Math.max(0.8, radius * 0.035);
  ctx.stroke();

  // Curved caustic rim glint along lower right inner wall.
  ctx.strokeStyle = 'rgba(248, 255, 244, 0.72)';
  ctx.lineWidth = Math.max(1, radius * 0.032);
  ctx.beginPath();
  ctx.arc(0, ry * 0.06, radius * 0.86, Math.PI * 0.16, Math.PI * 0.56);
  ctx.stroke();

  // Specular window reflection (soft rectangle arc upper left).
  ctx.save();
  ctx.translate(-rx * 0.38, -ry * 0.42);
  ctx.rotate(-0.48);
  const spec = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.42);
  spec.addColorStop(0, 'rgba(255,255,255,0.98)');
  spec.addColorStop(0.35, 'rgba(255,255,255,0.72)');
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spec;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.2, radius * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(-rx * 0.52, -ry * 0.56, Math.max(0.7, radius * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  dropPath(ctx, rx, ry, stretch, neck);
  const rim = ctx.createLinearGradient(-rx, -ry, rx, ry);
  rim.addColorStop(0, 'rgba(255,255,255,0.95)');
  rim.addColorStop(0.3, 'rgba(214,241,239,0.34)');
  rim.addColorStop(0.72, 'rgba(20,55,62,0.25)');
  rim.addColorStop(1, 'rgba(255,255,248,0.9)');
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(0.8, radius * 0.026);
  ctx.stroke();

  ctx.restore();
}

export function drawSubtitles(ctx, layout, index, zh, en, localT, opts = {}) {
  const { w, h, S, portrait } = layout;
  const fadeIn = smoothstep(0.12, 0.85, localT);
  const fadeOut = opts.noFadeOut ? 1 : 1 - smoothstep(opts.end - 0.55, opts.end, opts.absoluteT);
  const alpha = fadeIn * fadeOut * (opts.alpha || 1);
  if (alpha <= 0.002) return;
  const { x, y } = layout.subtitle;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Fine chapter index rule, quiet editorial placement.
  ctx.fillStyle = 'rgba(244, 251, 248, 0.88)';
  ctx.font = `500 ${Math.round(13 * S)}px "Helvetica Neue", Arial, sans-serif`;
  drawTrackedText(ctx, index, x, y - 27 * S, 2 * S, 'left');
  ctx.fillStyle = 'rgba(244, 251, 248, 0.4)';
  ctx.fillRect(x + 24 * S, y - 31 * S, 30 * S, 1);

  ctx.fillStyle = 'rgba(248, 252, 249, 0.94)';
  ctx.font = `400 ${Math.round((portrait ? 17 : 16) * S)}px "Songti SC", "SimSun", serif`;
  drawTrackedText(ctx, `${index} / ${zh}`, x, y, 3 * S, 'left');

  ctx.fillStyle = 'rgba(238, 248, 246, 0.62)';
  ctx.font = `400 ${Math.round(9.5 * S)}px "Helvetica Neue", Arial, sans-serif`;
  drawTrackedText(ctx, en, x, y + 21 * S, 2.6 * S, 'left');

  ctx.restore();
}

export function drawFilmFinish(ctx, w, h, t, darkVignette = 0.24) {
  // Gentle optical vignette.
  const v = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.26, w * 0.5, h * 0.5, Math.max(w, h) * 0.76);
  v.addColorStop(0, 'rgba(4, 18, 24, 0)');
  v.addColorStop(1, `rgba(4, 18, 24, ${darkVignette})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);

  if (!grainCanvas) {
    grainCanvas = document.createElement('canvas');
    grainCanvas.width = 192;
    grainCanvas.height = 192;
    const gctx = grainCanvas.getContext('2d');
    const img = gctx.createImageData(192, 192);
    const rng = mulberry32(90210);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = Math.floor(rng() * 255);
      img.data[i] = n;
      img.data[i + 1] = n;
      img.data[i + 2] = n;
      img.data[i + 3] = 20;
    }
    gctx.putImageData(img, 0, 0);
  }
  // Bake grain into a viewport-sized overlay once so each frame is a single unscaled copy.
  if (!grainOverlay || grainOverlay.width !== Math.round(w) || grainOverlay.height !== Math.round(h)) {
    grainOverlay = document.createElement('canvas');
    grainOverlay.width = Math.round(w);
    grainOverlay.height = Math.round(h);
    const octx = grainOverlay.getContext('2d');
    const pat = octx.createPattern(grainCanvas, 'repeat');
    octx.fillStyle = pat;
    octx.fillRect(0, 0, grainOverlay.width, grainOverlay.height);
  }
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.drawImage(grainOverlay, 0, 0);
  ctx.restore();
}

export function drawLeafNeedle(ctx, x1, y1, x2, y2, bend, width, baseColor, rimColor, rimAlpha = 0.5) {
  const mx = (x1 + x2) * 0.5;
  const my = (y1 + y2) * 0.5;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const cx = mx + nx * bend;
  const cy = my + ny * bend;
  // Organic tapered blade: quadratic outer curve, narrower return curve to a sharp tip.
  ctx.beginPath();
  ctx.moveTo(x1 - nx * width * 0.32, y1 - ny * width * 0.32);
  ctx.quadraticCurveTo(cx + nx * width * 0.95, cy + ny * width * 0.95, x2, y2);
  ctx.quadraticCurveTo(cx - nx * width * 0.45, cy - ny * width * 0.45, x1 + nx * width * 0.32, y1 + ny * width * 0.32);
  ctx.closePath();
  ctx.fillStyle = baseColor;
  ctx.fill();
  if (rimAlpha > 0) {
    ctx.save();
    ctx.globalAlpha *= rimAlpha;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx + nx * width * 0.55, cy + ny * width * 0.55, x2, y2);
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = Math.max(0.55, width * 0.2);
    ctx.stroke();
    ctx.restore();
  }
}
