export const DURATION = 18;
export const CHAPTERS = [
  { id: 'condense', start: 0, end: 4.5, index: '01', zh: '凝结', en: 'CONDENSE' },
  { id: 'fall', start: 4.5, end: 9.0, index: '02', zh: '坠落', en: 'FALL' },
  { id: 'impact', start: 9.0, end: 13.5, index: '03', zh: '归海', en: 'IMPACT & RIPPLE' },
  { id: 'endcard', start: 13.5, end: 18.0, index: '04', zh: '落版', en: 'DEWBORN' },
];

export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const remap = (v, a, b) => clamp((v - a) / (b - a));
export const smoothstep = (a, b, v) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeOutQuart = (x) => 1 - Math.pow(1 - clamp(x), 4);
export const easeInOutCubic = (x) => {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const easeInCubic = (x) => Math.pow(clamp(x), 3);
export const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(x)));

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash01(n, seed = 17) {
  let x = Math.imul((n | 0) ^ seed, 0x27d4eb2d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
}

export function noise1D(x, seed = 31) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash01(i, seed), hash01(i + 1, seed), u) * 2 - 1;
}

export function chapterAt(t) {
  if (t < 4.5) return CHAPTERS[0];
  if (t < 9) return CHAPTERS[1];
  if (t < 13.5) return CHAPTERS[2];
  return CHAPTERS[3];
}

export function makeLayout(w, h, aspect) {
  const portrait = aspect === '9:16' || h > w;
  const S = portrait ? w / 720 : h / 720;
  return {
    w, h, S, portrait,
    tip: portrait ? { x: w * 0.54, y: h * 0.215 } : { x: w * 0.575, y: h * 0.275 },
    fallCenter: portrait ? { x: w * 0.5, y: h * 0.44 } : { x: w * 0.49, y: h * 0.46 },
    impact: portrait ? { x: w * 0.5, y: h * 0.49 } : { x: w * 0.5, y: h * 0.58 },
    horizonY: portrait ? h * 0.255 : h * 0.19,
    subtitle: portrait ? { x: w * 0.085, y: h * 0.875 } : { x: w * 0.065, y: h * 0.875 },
  };
}

export function formatTime(t) {
  const safe = clamp(t, 0, DURATION);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe - Math.floor(safe)) * 100 + 1e-6);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}
