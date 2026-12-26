export const DURATION = 18;

export const CHAPTERS = [
  { id: 'condense', index: '01', label: '凝结', start: 0, end: 4.5 },
  { id: 'fall', index: '02', label: '坠落', start: 4.5, end: 9 },
  { id: 'impact', index: '03', label: '归海', start: 9, end: 13.5 },
  { id: 'endcard', index: '04', label: '落版', start: 13.5, end: 18 },
];

export const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a));
export const smoothstep = (a, b, v) => {
  const p = invLerp(a, b, v);
  return p * p * (3 - 2 * p);
};
export const smootherstep = (a, b, v) => {
  const p = invLerp(a, b, v);
  return p * p * p * (p * (p * 6 - 15) + 10);
};
export const easeOutCubic = (p) => 1 - Math.pow(1 - clamp(p), 3);
export const easeInOutCubic = (p) => {
  p = clamp(p);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};

export function chapterAt(t) {
  const time = clamp(t, 0, DURATION);
  return CHAPTERS.find((chapter) => time >= chapter.start && time < chapter.end)
    || CHAPTERS[CHAPTERS.length - 1];
}

export function formatTime(t) {
  const safe = clamp(t, 0, DURATION);
  const minutes = Math.floor(safe / 60);
  const seconds = Math.floor(safe % 60);
  const hundredths = Math.floor((safe - Math.floor(safe)) * 100 + 1e-5);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededPoints(count, seed) {
  const random = mulberry32(seed);
  return Array.from({ length: count }, () => ({
    x: random(),
    y: random(),
    size: random(),
    phase: random() * Math.PI * 2,
    speed: 0.35 + random() * 0.9,
    drift: random() - 0.5,
  }));
}
