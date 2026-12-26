/* ------------------------------------------------------------------
 * 露生 DEWBORN — timeline.js
 * Deterministic timeline, math / seeded random helpers, typography and
 * film-finish utilities shared by every scene. No external dependencies.
 * ------------------------------------------------------------------ */

export const TAU = Math.PI * 2;
export const DURATION = 18;

export const ACTS = [
  { index: 1, id: 'condense', zh: '凝结', en: 'CONDENSE', start: 0, end: 4.5 },
  { index: 2, id: 'fall', zh: '坠落', en: 'FALL', start: 4.5, end: 9.0 },
  { index: 3, id: 'impact', zh: '归海', en: 'RETURN', start: 9.0, end: 13.5 },
  { index: 4, id: 'endcard', zh: '落版', en: 'DEWBORN', start: 13.5, end: 18.0 },
];

export const PALETTE = {
  mist: '#dce5ea',
  silver: '#f6fafb',
  ivory: '#f2eee4',
  paper: '#ede7da',
  lake: '#173a46',
  abyss: '#081f29',
  ink: '#143744',
  pine: '#245247',
  gold: '#b6905a',
  dawn: '#ffe7b6',
  foam: '#dff3f1',
};

/* ----------------------------- math ------------------------------ */
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp01((v - a) / (b - a));
export const remap = (v, a, b, c, d) => lerp(c, d, invLerp(a, b, v));
export const fract = (v) => v - Math.floor(v);
export const mod = (v, n) => ((v % n) + n) % n;

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
export function smootherstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}
export const easeInQuad = (t) => t * t;
export const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
export const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeInCubic = (t) => t * t * t;
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);
export const easeInOutQuint = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2);
export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeOutBack = (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
export function pulse(t, center, width) {
  const x = (t - center) / width;
  return Math.exp(-x * x);
}

/* --------------------- deterministic randomness ------------------- */
export function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}
export function hash2(x, y) {
  const v = Math.sin(x * 127.1 + y * 311.7 + 74.7) * 43758.5453123;
  return v - Math.floor(v);
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seededArray(seed, count, fn) {
  const rng = mulberry32(seed);
  const out = [];
  for (let i = 0; i < count; i++) out.push(fn(rng, i));
  return out;
}
/* smooth one-dimensional value noise (deterministic) */
export function noise1(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 17.13), hash(i + 1 + seed * 17.13), u);
}

/* ----------------------------- color ----------------------------- */
export function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(hex, a = 1) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function rgbStr(c, a = 1) {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
}
export function mixRgb(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
export function mixHex(a, b, t, alpha = 1) {
  return rgbStr(mixRgb(hexToRgb(a), hexToRgb(b), clamp01(t)), alpha);
}

/* ---------------------------- timeline ---------------------------- */
export function actAt(t) {
  const time = clamp(t, 0, DURATION);
  for (const act of ACTS) {
    if (time < act.end || act.index === 4) {
      const duration = act.end - act.start;
      const local = clamp(time - act.start, 0, duration);
      const u = duration === 0 ? 0 : local / duration;
      return { ...act, duration, local, u, time };
    }
  }
  const last = ACTS[3];
  return { ...last, duration: last.end - last.start, local: 4.5, u: 1, time: DURATION };
}

/* --------------------------- typography --------------------------- */
export function measureTracked(ctx, text, tracking = 0) {
  const chars = Array.from(text);
  let w = 0;
  for (let i = 0; i < chars.length; i++) {
    w += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) w += tracking;
  }
  return w;
}

/**
 * Draw letter-spaced text manually (stable across browsers).
 * opts: font, fillStyle, align ('left'|'center'|'right'), baseline, alpha
 */
export function trackedText(ctx, text, x, y, tracking = 0, opts = {}) {
  const chars = Array.from(String(text));
  ctx.save();
  if (opts.font) ctx.font = opts.font;
  if (opts.fillStyle) ctx.fillStyle = opts.fillStyle;
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  ctx.textBaseline = opts.baseline || 'alphabetic';
  ctx.textAlign = 'left';
  const total = measureTracked(ctx, text, tracking);
  let cursor = x;
  if (opts.align === 'center') cursor = x - total / 2;
  else if (opts.align === 'right') cursor = x - total;
  for (const ch of chars) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + tracking;
  }
  ctx.restore();
  return total;
}

export const FONTS = {
  serifZh: '"STZhongsong", "STSong", "Songti SC", "SimSun", serif',
  serifEn: 'Georgia, "Times New Roman", serif',
  sans: '"Bahnschrift", "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif',
};

/* --------------------- film finish (grain / vignette) ------------- */
let _grainTiles = null;
function getGrainTiles() {
  if (_grainTiles) return _grainTiles;
  _grainTiles = [];
  const size = 164;
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const img = g.createImageData(size, size);
    const rng = mulberry32(9103 + k * 131);
    for (let i = 0; i < size * size; i++) {
      // Box-Muller-ish soft grain centred on neutral gray.
      const n = (rng() + rng() + rng() + rng() - 2) * 0.5;
      const v = clamp(Math.round(128 + n * 150), 0, 255);
      const o = i * 4;
      img.data[o] = v;
      img.data[o + 1] = v;
      img.data[o + 2] = v;
      img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    _grainTiles.push(c);
  }
  return _grainTiles;
}

/**
 * Draw a soft lens vignette. When called on a cached background layer during
 * layer construction it gets baked in for free; when called on the live canvas
 * (vignette > 0 in drawFilmFinish) it blits a cached matte.
 */
export function drawVignette(ctx, env, opts = {}) {
  const { W, H } = env;
  const vignette = opts.vignette ?? 0.36;
  if (vignette <= 0) return;
  const vigColor = opts.vignetteColor || [2, 14, 20];
  const inner = opts.vignetteInner ?? 0.46;
  const g = ctx.createRadialGradient(W * 0.5, H * 0.47, Math.min(W, H) * inner, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
  g.addColorStop(0, rgbStr(vigColor, 0));
  g.addColorStop(0.62, rgbStr(vigColor, vignette * 0.32));
  g.addColorStop(1, rgbStr(vigColor, vignette));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export function drawFilmFinish(ctx, env, t, opts = {}) {
  const { W, H } = env;
  const vignette = opts.vignette ?? 0.36;
  const grain = opts.grain ?? 0.085;
  const vigColor = opts.vignetteColor || [2, 14, 20];
  if (vignette > 0) {
    const inner = opts.vignetteInner ?? 0.46;
    // Full-frame gradients are expensive on software rasterizers, so the
    // vignette is baked once per layout and blitted like a lens matte.
    const key = `finish-vignette-${vignette}-${inner}-${vigColor.join('-')}`;
    const layer = env.makeLayer(key, W, H, (c) => {
      drawVignette(c, env, { vignette, vignetteInner: inner, vignetteColor: vigColor });
    });
    ctx.drawImage(layer, 0, 0, W, H);
  }
  if (grain > 0) {
    const tiles = getGrainTiles();
    const frame = Math.floor(t * 24 + 0.0001);
    const tile = tiles[mod(frame, tiles.length)];
    const pat = ctx.createPattern(tile, 'repeat');
    const dx = Math.floor(hash(frame * 1.37 + 2.1) * 164);
    const dy = Math.floor(hash(frame * 2.11 + 9.2) * 164);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = grain;
    ctx.translate(dx, dy);
    ctx.fillStyle = pat;
    ctx.fillRect(-dx, -dy, W, H);
    ctx.restore();
  }
}

/* -------------------------- global overlays ----------------------- */
export function drawTopChrome(ctx, env, info) {
  if (info.index >= 4) return;
  const portrait = env.aspect === '9:16';
  const x = portrait ? 46 : 68;
  const y = portrait ? 70 : 56;
  const light = info.index !== 1;
  const base = light ? [244, 246, 239] : [21, 55, 66];
  const fade = info.index === 3 ? 1 - smoothstep(3.92, 4.46, info.local) * 0.55 : 1;
  ctx.save();
  // small drop mark
  ctx.strokeStyle = rgbStr(base, (light ? 0.72 : 0.62) * fade);
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(x, y - 12.5);
  ctx.bezierCurveTo(x + 1.4, y - 8.4, x + 4.6, y - 5.4, x + 4.6, y - 2.4);
  ctx.bezierCurveTo(x + 4.6, y + 0.6, x + 2.4, y + 2.2, x, y + 2.2);
  ctx.bezierCurveTo(x - 2.4, y + 2.2, x - 4.6, y + 0.6, x - 4.6, y - 2.4);
  ctx.bezierCurveTo(x - 4.6, y - 5.4, x - 1.4, y - 8.4, x, y - 12.5);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = rgbStr(base, (light ? 0.42 : 0.3) * fade);
  ctx.beginPath();
  ctx.arc(x + 0.4, y - 2.2, 1.05, 0, TAU);
  ctx.fill();

  const zhW = trackedText(ctx, '露生', x + 16, y, 3, {
    font: `400 16px ${FONTS.serifZh}`,
    fillStyle: rgbStr(base, 0.82 * fade),
  });
  // thin vertical rule
  ctx.strokeStyle = rgbStr(base, 0.34 * fade);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 16 + zhW + 11, y - 11);
  ctx.lineTo(x + 16 + zhW + 11, y + 1);
  ctx.stroke();
  trackedText(ctx, 'DEWBORN', x + 16 + zhW + 22, y - 1.5, 3.4, {
    font: `400 10.5px ${FONTS.serifEn}`,
    fillStyle: rgbStr(base, 0.72 * fade),
  });
  ctx.restore();
}

export function drawSubtitle(ctx, env, info) {
  if (info.index >= 4) return;
  const portrait = env.aspect === '9:16';
  const fadeIn = smoothstep(0.1, 0.46, info.local);
  const fadeOut = 1 - smoothstep(info.duration - 0.4, info.duration - 0.08, info.local);
  const a = fadeIn * fadeOut;
  if (a <= 0.002) return;
  const light = info.index !== 1;
  const base = light ? [244, 246, 239] : [20, 55, 66];
  const x = portrait ? 50 : 78;
  const y = portrait ? 1082 : 556;
  const lineW = portrait ? 34 : 42;
  const gap = 14;
  const size = portrait ? 28 : 24;
  const track = portrait ? 4.4 : 3.8;
  const textX = x + lineW + gap;

  ctx.save();
  // hairline + tiny dot
  ctx.strokeStyle = rgbStr(base, 0.58 * a);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.32);
  ctx.lineTo(x + lineW, y - size * 0.32);
  ctx.stroke();
  ctx.fillStyle = light ? rgbStr([240, 211, 162], 0.9 * a) : rgbStr([176, 138, 85], 0.9 * a);
  ctx.beginPath();
  ctx.arc(x + lineW, y - size * 0.32, 1.7, 0, TAU);
  ctx.fill();

  const label = `${String(info.index).padStart(2, '0')} / ${info.zh}`;
  ctx.shadowColor = light ? 'rgba(2,14,20,0.55)' : 'rgba(255,255,255,0.25)';
  ctx.shadowBlur = light ? 14 : 6;
  ctx.shadowOffsetY = 1;
  trackedText(ctx, label, textX, y, track, {
    font: `400 ${size}px ${FONTS.serifZh}`,
    fillStyle: rgbStr(base, 0.95 * a),
  });
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  trackedText(ctx, info.en, textX + 2, y + (portrait ? 27 : 24), portrait ? 4.8 : 4.2, {
    font: `400 ${portrait ? 10.5 : 10}px ${FONTS.sans}`,
    fillStyle: rgbStr(base, 0.58 * a),
  });
  ctx.restore();
}
