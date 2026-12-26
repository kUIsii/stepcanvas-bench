export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 590;
export const ARENA_LEFT = 155;
export const ARENA_RIGHT = 1125;

export const COLORS = {
  ink: '#1b1b1e',
  inkSoft: '#343236',
  smoke: '#6f6b65',
  paper: '#efe8da',
  paperLight: '#f7f2e8',
  tea: '#8a6f52',
  vermilion: '#b83227',
  vermilionLight: '#d95b43',
};

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function damp(a, b, lambda, dt) {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

export function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}
