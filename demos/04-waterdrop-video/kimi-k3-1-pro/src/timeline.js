export const DURATION = 18;
export const CHAPTERS = [0, 4.5, 9, 13.5];

export const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeOut = t => 1 - (1 - clamp(t)) ** 3;
export const easeInOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
export const hash = n => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};
export const rgba = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
export const mixColor = (a, b, t, alpha = 1) => rgba(...a.map((v, i) => lerp(v, b[i], t)), alpha);

export function sceneAt(t) {
  if (t < 4.5) return 'condense';
  if (t < 9) return 'fall';
  if (t < 13.5) return 'impact';
  return 'endcard';
}

export function layoutFor(width, height, portrait) {
  return {
    w: width,
    h: height,
    portrait,
    unit: Math.min(width, height),
    tip: portrait ? { x: width * .53, y: height * .355 } : { x: width * .665, y: height * .39 },
    fall: portrait ? { x: width * .5, top: height * .22, bottom: height * .76 } : { x: width * .53, top: height * .23, bottom: height * .77 },
    impact: portrait ? { x: width * .5, y: height * .565 } : { x: width * .56, y: height * .535 },
    logo: portrait ? { x: width * .5, y: height * .355 } : { x: width * .5, y: height * .325 },
  };
}

export function trackedText(ctx, text, x, y, spacing, align = 'left') {
  const widths = [...text].map(char => ctx.measureText(char).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + spacing * (text.length - 1);
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  [...text].forEach((char, i) => {
    ctx.fillText(char, cursor, y);
    cursor += widths[i] + spacing;
  });
}

export function sceneLabel(ctx, number, title, english, x, y, alpha, portrait = false) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#294b53';
  ctx.font = `${portrait ? 9 : 10}px "Helvetica Neue", Arial, sans-serif`;
  trackedText(ctx, `${number}  /  ${english}`, x, y, portrait ? 1.5 : 2);
  ctx.fillRect(x, y + (portrait ? 15 : 18), portrait ? 22 : 27, 1);
  ctx.font = `${portrait ? 22 : 25}px "Songti SC", SimSun, serif`;
  trackedText(ctx, title, x, y + (portrait ? 51 : 57), portrait ? 8 : 10);
  ctx.restore();
}

export function vignette(ctx, w, h, strength = .15) {
  const gradient = ctx.createRadialGradient(w * .5, h * .45, Math.min(w, h) * .18, w * .5, h * .45, Math.max(w, h) * .72);
  gradient.addColorStop(0, 'rgba(13,35,40,0)');
  gradient.addColorStop(1, `rgba(13,35,40,${strength})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

export function grain(ctx, w, h, t, amount = .023) {
  const frame = Math.floor(t * 24);
  ctx.save();
  ctx.fillStyle = `rgba(240,247,243,${amount})`;
  const count = Math.floor(w * h / 2500);
  for (let i = 0; i < count; i++) {
    const x = hash(i * 2.17 + frame * 17) * w;
    const y = hash(i * 5.71 + frame * 31) * h;
    ctx.fillRect(x, y, .7, .7);
  }
  ctx.restore();
}
