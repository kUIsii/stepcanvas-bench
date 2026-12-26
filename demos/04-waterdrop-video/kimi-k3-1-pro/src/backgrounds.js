// Cache only static scenery. Moving subjects, grain and type are always redrawn from time.
const caches = new Map();

export function backgroundFor(name, l, painter) {
  const key = `${name}:${l.w}:${l.h}:${l.portrait}`;
  if (!caches.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = l.w;
    canvas.height = l.h;
    painter(canvas.getContext('2d', { alpha: false }), l);
    caches.set(key, canvas);
  }
  return caches.get(key);
}
