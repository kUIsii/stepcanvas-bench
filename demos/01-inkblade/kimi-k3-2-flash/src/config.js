export const INK = '#1b1b1e';
export const PAPER = '#efe8da';
export const VERMILION = '#b83227';
export const TEA = '#5b4838';
export const ASH = '#6d6a64';
export const GOLD = '#f7efd8';

export const FONT_SERIF = '"Noto Serif SC", "Songti SC", "STSong", "KaiTi", "STKaiti", serif';
export const FONT_BRUSH = '"STKaiti", "KaiTi", "Kaiti SC", "Songti SC", "STSong", serif';

export const BASE_W = 1280;
export const BASE_H = 720;
export const GROUND_Y = 566;
export const PARRY_WINDOW = 0.2;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInCubic = (t) => Math.pow(clamp(t, 0, 1), 3);
export const easeInOut = (t) => {
  t = clamp(t, 0, 1);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
};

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

export function hashNoise(x, seed = 1) {
  const s = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function valueNoise(x, seed = 1) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hashNoise(i, seed), hashNoise(i + 1, seed), u);
}

export function fbm(x, seed = 1, octaves = 4) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise(x * freq, seed + i * 17);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

export function formatTime(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${String(m).padStart(2, '0')}:${r.toFixed(1).padStart(4, '0')}`;
}
