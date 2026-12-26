/* ------------------------------------------------------------------
 * Act III — 归海 Impact & Ripple (9.0s – 13.5s)
 * A drop meets still lake water: crown splash, Worthington jet,
 * expanding concentric ripples and drifting caustic light.
 * Pure function of local time u (seconds since 9.0).
 * ------------------------------------------------------------------ */
import {
  TAU, clamp, clamp01, lerp, smoothstep, easeOutCubic, easeOutQuad, easeOutQuint,
  hash, mulberry32, rgba, rgbStr, mixRgb, pulse, drawFilmFinish, FONTS,
} from '../timeline.js';

const layoutCache = new Map();
let causticTile = null;

const RINGS = [
  { birth: 0.0, speed: 212, width: 4.2, alpha: 0.95, life: 5.4, startR: 8 },
  { birth: 0.12, speed: 174, width: 3.0, alpha: 0.72, life: 5.2, startR: 12 },
  { birth: 0.3, speed: 144, width: 2.45, alpha: 0.6, life: 4.9, startR: 9 },
  { birth: 0.54, speed: 119, width: 2.05, alpha: 0.52, life: 4.6, startR: 6 },
  { birth: 0.86, speed: 98, width: 1.75, alpha: 0.43, life: 4.3, startR: 9 },
  { birth: 1.26, speed: 81, width: 1.5, alpha: 0.36, life: 4.0, startR: 5 },
  { birth: 1.74, speed: 67, width: 1.3, alpha: 0.3, life: 3.7, startR: 7 },
  { birth: 2.28, speed: 55, width: 1.12, alpha: 0.24, life: 3.4, startR: 5 },
];

/* ----------------------------- layout ----------------------------- */
function buildLayout(env) {
  const portrait = env.aspect === '9:16';
  const { W, H } = env;
  const L = portrait
    ? {
        portrait, W, H,
        cx: 360, cy: 690, k: 0.4, rippleScale: 1.04, crownScale: 1.56, jetScale: 1.56,
        jetH: 166, beads: 18, sparkCount: 20,
      }
    : {
        portrait, W, H,
        cx: 640, cy: 392, k: 0.35, rippleScale: 1.18, crownScale: 1.46, jetScale: 1.3,
        jetH: 114, beads: 18, sparkCount: 24,
      };
  const rng = mulberry32(portrait ? 1414 : 1413);
  // crown fingers — irregular, soft, liquid
  L.spikes = [];
  const spikeCount = portrait ? 18 : 16;
  for (let i = 0; i < spikeCount; i++) {
    L.spikes.push({
      theta: ((i + 0.5 * rng()) / spikeCount) * TAU + 0.12,
      out: 1.065 + rng() * 0.2,
      lift: 6 + rng() * 19,
      half: 2.4 + rng() * 2.0,
      curl: (rng() - 0.5) * 36,
      tip: rng(),
    });
  }
  // crown ballistic beads
  L.crownBeads = [];
  for (let i = 0; i < L.beads; i++) {
    L.crownBeads.push({
      theta: (i / L.beads) * TAU + (rng() - 0.5) * 0.3,
      speed: 55 + rng() * 95,
      vz: 128 + rng() * 124,
      size: 2.2 + rng() * 3.1,
      birth: 0.015 + rng() * 0.12,
      phase: rng() * TAU,
    });
  }
  // water glints
  L.sparkles = [];
  for (let i = 0; i < L.sparkCount; i++) {
    L.sparkles.push({
      x: rng() * W,
      y: H * 0.1 + rng() * H * 0.74,
      r: 0.7 + rng() * 1.6,
      phase: rng() * TAU,
      speed: 0.7 + rng() * 1.3,
      warm: rng() > 0.4,
      alpha: 0.25 + rng() * 0.5,
    });
  }
  // ring highlight arc fragments
  L.arcSeeds = [];
  for (let i = 0; i < 32; i++) L.arcSeeds.push({ a: rng() * TAU, len: 0.2 + rng() * 0.5, off: 4 + rng() * 22, k: rng() });
  return L;
}

function getLayout(env) {
  const key = `${env.aspect}:${env.W}x${env.H}`;
  if (!layoutCache.has(key)) layoutCache.set(key, buildLayout(env));
  return layoutCache.get(key);
}

/* -------------------------- caustic texture ----------------------- */
function getCausticTile() {
  if (causticTile) return causticTile;
  const size = 320;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const TAUl = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * TAUl;
      const v = (y / size) * TAUl;
      // Periodic warped wave field; caustics are thin bright ridges along its folds.
      const a = Math.sin(u + 1.05 * Math.sin(v + 0.9 * Math.sin(u + 0.6)) + 0.5 * Math.sin(2 * v + 0.3));
      const b = Math.sin(v + 1.05 * Math.sin(u + 0.5 + 0.8 * Math.sin(v - 0.4)) + 0.45 * Math.sin(2 * u + 1.2));
      const c1 = Math.sin(u + v + 0.8 * Math.sin(u - v + 0.7));
      const d = Math.sin(u - v + 0.95 * Math.sin(u + v * 0.9 - 0.3) + 0.4 * Math.sin(2 * u + 2 * v));
      const f = a + b * 0.92 + c1 * 0.22;
      // Thin luminous fold lines with a whisper of glow — a delicate web, not milk.
      const core1 = Math.exp(-f * f * 96);
      const glow1 = Math.exp(-f * f * 19) * 0.3;
      const core2 = Math.exp(-d * d * 82) * 0.52;
      const mod = 0.58 + 0.42 * Math.sin(u + 0.4 + 1.2 * Math.sin(v + 0.2)) * Math.sin(v * 2 + 0.8 + 0.6 * Math.sin(u));
      const val = clamp01((core1 + glow1 + core2) * (0.42 + 0.58 * mod));
      const o = (y * size + x) * 4;
      img.data[o] = Math.round(86 + 62 * val);
      img.data[o + 1] = Math.round(168 + 46 * val);
      img.data[o + 2] = Math.round(190 + 36 * val);
      img.data[o + 3] = Math.round(val * 255);
    }
  }
  g.putImageData(img, 0, 0);
  causticTile = c;
  return c;
}

/* -------------------------- cached water bg ----------------------- */
function buildWaterBg(ctx, env, L) {
  const { W, H } = env;
  const portrait = L.portrait;
  const g = ctx.createLinearGradient(0, 0, W * 0.18, H);
  g.addColorStop(0, '#1d4c5c');
  g.addColorStop(0.28, '#163f4e');
  g.addColorStop(0.6, '#0f3040');
  g.addColorStop(1, '#04161f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // dawn pool at the far edge of the lake
  const px = portrait ? W * 0.72 : W * 0.8, py = portrait ? H * 0.06 : H * 0.015;
  const dawn = ctx.createRadialGradient(px, py, 0, px, py, portrait ? 590 : 680);
  dawn.addColorStop(0, 'rgba(255,238,200,0.62)');
  dawn.addColorStop(0.16, 'rgba(250,228,188,0.4)');
  dawn.addColorStop(0.44, 'rgba(134,198,198,0.2)');
  dawn.addColorStop(1, 'rgba(70,146,164,0)');
  ctx.fillStyle = dawn;
  ctx.fillRect(0, 0, W, H);

  // cool lift in the working area
  const cool = ctx.createRadialGradient(L.cx, L.cy, 20, L.cx, L.cy, portrait ? 560 : 540);
  cool.addColorStop(0, 'rgba(58,132,146,0.3)');
  cool.addColorStop(0.55, 'rgba(40,104,120,0.14)');
  cool.addColorStop(1, 'rgba(30,88,106,0)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, W, H);

  // out-of-focus dawn reflection bands along the top water
  const rng = mulberry32(portrait ? 2122 : 2121);
  const bands = portrait ? 16 : 18;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < bands; i++) {
    const y = H * (0.02 + rng() * (portrait ? 0.27 : 0.26));
    const x = px + (rng() - 0.5) * W * 0.95;
    const rx = 70 + rng() * 230;
    const ry = 2 + rng() * 8;
    const warm = rng() > 0.36;
    const col = warm ? [255, 234, 194] : [168, 216, 216];
    const alpha = 0.035 + rng() * 0.075;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    bg.addColorStop(0, rgbStr(col, alpha));
    bg.addColorStop(0.55, rgbStr(col, alpha * 0.5));
    bg.addColorStop(1, rgbStr(col, 0));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // soft underwater light shafts falling from the dawn pool
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const bx0 = portrait ? W * 0.62 : W * 0.8, by0 = portrait ? H * 0.05 : -40;
  const bx1 = portrait ? W * 0.08 : W * 0.26, by1 = portrait ? H * 0.8 : H * 0.98;
  const blen = Math.hypot(bx1 - bx0, by1 - by0);
  const bux = (bx1 - bx0) / blen, buy = (by1 - by0) / blen;
  const bpx = -buy, bpy = bux;
  const waterShaft = (off, w0, w1, alpha, blurPx) => {
    const sx = bx0 + bpx * off * 0.7, sy = by0 + bpy * off * 0.7;
    const ex = bx1 + bpx * off * 1.5, ey = by1 + bpy * off * 1.5;
    const g = ctx.createLinearGradient(sx, sy, ex, ey);
    g.addColorStop(0, `rgba(255,240,204,${alpha})`);
    g.addColorStop(0.28, `rgba(246,233,202,${alpha * 0.72})`);
    g.addColorStop(0.68, `rgba(158,214,216,${alpha * 0.32})`);
    g.addColorStop(1, 'rgba(130,200,210,0)');
    ctx.save();
    ctx.filter = `blur(${blurPx}px)`;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sx + bpx * w0, sy + bpy * w0);
    ctx.lineTo(ex + bpx * w1, ey + bpy * w1);
    ctx.lineTo(ex - bpx * w1, ey - bpy * w1);
    ctx.lineTo(sx - bpx * w0, sy - bpy * w0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  waterShaft(0, portrait ? 56 : 46, portrait ? 210 : 190, 0.15, 34);
  waterShaft(-150, portrait ? 26 : 22, portrait ? 118 : 100, 0.085, 30);
  waterShaft(158, portrait ? 24 : 20, portrait ? 105 : 92, 0.07, 30);
  waterShaft(-285, portrait ? 14 : 12, portrait ? 64 : 54, 0.05, 28);
  ctx.restore();

  // subtle large dark depth on the left, framing the light
  const shade = ctx.createLinearGradient(0, 0, W * 0.45, 0);
  shade.addColorStop(0, 'rgba(3,16,24,0.32)');
  shade.addColorStop(1, 'rgba(3,16,24,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W * 0.45, H);

  // colour grade (veils + vignette) baked into the cached water plate
  buildGrade(ctx, env, L);
}

/* ----------------------------- caustics --------------------------- */
/**
 * Bake one masked caustic plate. Colour + soft radial falloff + screen blend
 * are all stored in the plate, so each frame only needs integer-aligned blits.
 */
function buildCausticLayer(c, env, L, which) {
  const { W, H } = env;
  const tile = getCausticTile();
  const pat = c.createPattern(tile, 'repeat');
  const isA = which === 0;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = isA ? 0.78 : 0.42;
  c.translate(W * (isA ? 0.52 : 0.36), H * (isA ? 0.42 : 0.6));
  c.rotate(isA ? -0.2 : 0.46);
  const sc = isA ? (L.portrait ? 1.02 : 1.1) : (L.portrait ? 1.36 : 1.46);
  c.scale(sc, sc * (isA ? (L.portrait ? 1.06 : 0.86) : 1));
  c.fillStyle = pat;
  c.fillRect(-W * 2.6, -H * 2.6, W * 5.2, H * 5.2);
  c.restore();

  // Soft radial falloff: the light web lives around the impact pool and
  // dissolves into the dark corners instead of blanketing the frame.
  c.save();
  c.globalCompositeOperation = 'destination-in';
  const mx = L.cx, my = L.cy - (L.portrait ? 50 : 18);
  const mr = L.portrait ? 640 : 610;
  const mask = c.createRadialGradient(mx, my, 12, mx, my, mr);
  mask.addColorStop(0, 'rgba(0,0,0,0.94)');
  mask.addColorStop(0.3, 'rgba(0,0,0,0.66)');
  mask.addColorStop(0.55, 'rgba(0,0,0,0.27)');
  mask.addColorStop(0.76, 'rgba(0,0,0,0.06)');
  mask.addColorStop(0.9, 'rgba(0,0,0,0)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = mask;
  c.fillRect(-W * 0.2, -H * 0.2, W * 1.4, H * 1.4);

  // Guarantee transparent borders so small integer drift never exposes an edge
  const edgeX = L.portrait ? 110 : 120;
  const edgeY = L.portrait ? 120 : 86;
  const gf = c.createLinearGradient(0, 0, 0, H);
  gf.addColorStop(0, 'rgba(0,0,0,0)');
  gf.addColorStop(edgeY / H, 'rgba(0,0,0,1)');
  gf.addColorStop(1 - edgeY / H, 'rgba(0,0,0,1)');
  gf.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gf;
  c.fillRect(0, 0, W, H);
  const gh = c.createLinearGradient(0, 0, W, 0);
  gh.addColorStop(0, 'rgba(0,0,0,0)');
  gh.addColorStop(edgeX / W, 'rgba(0,0,0,1)');
  gh.addColorStop(1 - edgeX / W, 'rgba(0,0,0,1)');
  gh.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gh;
  c.fillRect(0, 0, W, H);
  c.restore();
}

function drawCaustics(ctx, env, L, u, camP) {
  const { W, H } = env;
  const layerA = env.makeLayer('impact-caustic-a', W, H, (c) => buildCausticLayer(c, env, L, 0));
  const layerB = env.makeLayer('impact-caustic-b', W, H, (c) => buildCausticLayer(c, env, L, 1));
  // integer logical offsets keep blits pixel-exact and 100% reproducible
  const ax = Math.round(u * 9.0), ay = Math.round(-u * 5.0);
  const bx = Math.round(-u * 6.0), by = Math.round(u * 4.0);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.42 * lerp(1.0, 0.94, camP);
  ctx.drawImage(layerA, ax, ay, W, H);
  ctx.globalAlpha = 0.36 * lerp(0.95, 0.86, camP);
  ctx.drawImage(layerB, bx, by, W, H);
  ctx.restore();
}

/** Cached colour grade: cool bottom/top veils plus lens vignette, applied after caustics. */
function buildGrade(ctx, env, L) {
  const { W, H } = env;
  const veil = ctx.createLinearGradient(0, H * 0.44, 0, H);
  veil.addColorStop(0, 'rgba(4,21,30,0)');
  veil.addColorStop(0.6, 'rgba(3,18,27,0.44)');
  veil.addColorStop(1, 'rgba(2,13,20,0.76)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, H * 0.4, W, H * 0.6);

  const topVeil = ctx.createLinearGradient(0, 0, 0, H * 22 / 72);
  topVeil.addColorStop(0, 'rgba(5,22,31,0.32)');
  topVeil.addColorStop(1, 'rgba(5,22,31,0)');
  ctx.fillStyle = topVeil;
  ctx.fillRect(0, 0, W, H * 0.34);

  const side = ctx.createLinearGradient(0, 0, W * 0.26, 0);
  side.addColorStop(0, 'rgba(2,15,23,0.36)');
  side.addColorStop(1, 'rgba(2,15,23,0)');
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, W * 0.26, H);

  const vg = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.36, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, 'rgba(1,10,15,0)');
  vg.addColorStop(0.62, 'rgba(1,10,15,0.16)');
  vg.addColorStop(1, 'rgba(1,10,15,0.48)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

/* ----------------------------- ripples ---------------------------- */
function ringRadius(ring, age, L, cam) {
  const grow = age * (1 - 0.083 * age);
  return (ring.startR + ring.speed * L.rippleScale * grow) * cam;
}

function drawRipple(ctx, env, L, ring, idx, u, cam, k) {
  const age = u - ring.birth;
  if (age <= 0 || age > ring.life) return;
  const r = ringRadius(ring, age, L, cam);
  if (r < 2) return;
  const fadeIn = smoothstep(0.0, 0.15, age);
  const fadeOut = 1 - smoothstep(ring.life * 0.54, ring.life, age);
  const a = ring.alpha * fadeIn * fadeOut;
  if (a <= 0.004) return;
  const ry = r * k;
  const cx = L.cx, cy = L.cy;
  const w = ring.width * (L.portrait ? 1.15 : 1.0) * (0.84 + 0.16 * cam);

  ctx.save();

  // dark trough hugging the inner slope
  const rIn = Math.max(2, r - w * 2.6);
  ctx.strokeStyle = `rgba(2,17,25,${0.3 * a})`;
  ctx.lineWidth = w * 3.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + w * 0.7, rIn, Math.max(0.6, rIn * k), 0, 0, TAU);
  ctx.stroke();

  ctx.globalCompositeOperation = 'screen';

  // broad soft halo
  ctx.strokeStyle = `rgba(134,216,222,${0.15 * a})`;
  ctx.lineWidth = w * 6.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, ry, 0, 0, TAU);
  ctx.stroke();

  // primary crest
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, `rgba(250,241,217,${0.88 * a})`);
  grad.addColorStop(0.3, `rgba(232,247,241,${0.96 * a})`);
  grad.addColorStop(0.64, `rgba(188,235,236,${0.82 * a})`);
  grad.addColorStop(1, `rgba(240,240,218,${0.76 * a})`);
  ctx.strokeStyle = grad;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, ry, 0, 0, TAU);
  ctx.stroke();

  // inner companion line (gives the wave packet thickness)
  if (rIn * k > 2) {
    ctx.strokeStyle = `rgba(212,242,240,${0.3 * a})`;
    ctx.lineWidth = w * 0.55;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rIn, Math.max(0.5, rIn * k), 0, 0, TAU);
    ctx.stroke();
  }

  // bright specular arcs facing the dawn
  ctx.lineCap = 'round';
  ctx.lineWidth = w * 1.45;
  ctx.strokeStyle = `rgba(255,251,238,${0.82 * a})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, ry, 0, -1.2, -0.34);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,248,226,${0.62 * a})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, ry, 0, 2.24, 2.94);
  ctx.stroke();

  // refracted caustic fragments pushed outward ahead of the crest
  ctx.lineWidth = Math.max(0.8, w * 0.5);
  for (let j = 0; j < 3; j++) {
    const seed = L.arcSeeds[(idx * 4 + j) % L.arcSeeds.length];
    const rr = r + seed.off * (L.portrait ? 1.15 : 1.0) * (0.75 + 0.25 * fadeIn);
    const a0 = seed.a + age * 0.12 * (j % 2 ? 1 : -1) + ring.birth * 1.3;
    ctx.strokeStyle = `rgba(196,240,238,${(0.16 + seed.k * 0.14) * a})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rr, Math.max(1, rr * k), 0, a0, a0 + seed.len);
    ctx.stroke();
  }

  // outer temperature companion ring for the freshest ripples
  if (idx < 3 && age < 1.6) {
    const r2 = r + w * 4.2;
    ctx.strokeStyle = `rgba(255,243,216,${0.16 * a * (1 - age / 1.6)})`;
    ctx.lineWidth = w * 0.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r2, Math.max(1, r2 * k), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------- crown & splash ------------------------- */
function drawCrown(ctx, env, L, u) {
  const life = 0.92;
  if (u <= 0 || u > life + 0.04) return;
  const cx = L.cx, cy = L.cy;
  const s = L.crownScale;
  const fadeIn = smoothstep(0, 0.045, u);
  const fadeOut = 1 - smoothstep(0.5, life, u);
  const vis = fadeIn * fadeOut;
  if (vis <= 0.006) return;

  const pp = clamp01(u / life);
  const breath = Math.pow(Math.sin(Math.PI * pp), 0.78) * (1 + 0.045 * Math.sin(u * 27));
  const h = 66 * s * breath;
  const rimR = (14 + 94 * easeOutCubic(clamp01(u / 0.5))) * s;
  const baseR = (24 + 54 * easeOutCubic(clamp01(u / 0.46))) * s;
  const rimCy = cy - h;
  const rimRy = rimR * 0.44;
  const k = L.k;

  ctx.save();

  // luminous cup volume
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(cx, rimCy + h * 0.44);
  ctx.scale(1, (h * 0.72 + rimRy * 0.6) / (rimR * 1.05));
  const cup = ctx.createRadialGradient(0, -rimR * 0.18, rimR * 0.08, 0, 0, rimR * 1.05);
  cup.addColorStop(0, `rgba(190,238,238,${0.13 * vis})`);
  cup.addColorStop(0.58, `rgba(108,198,210,${0.2 * vis})`);
  cup.addColorStop(0.88, `rgba(212,246,242,${0.28 * vis})`);
  cup.addColorStop(1, 'rgba(212,246,242,0)');
  ctx.fillStyle = cup;
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 1.05, 0, TAU);
  ctx.fill();
  ctx.restore();

  // surface base ring
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.strokeStyle = `rgba(150,226,232,${0.2 * vis})`;
  ctx.lineWidth = 9 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, baseR, baseR * k, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = `rgba(190,238,238,${0.55 * vis})`;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, baseR, baseR * k, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = `rgba(246,252,242,${0.6 * vis})`;
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, baseR + 4.5 * s, (baseR + 4.5 * s) * k, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // translucent sheet of the rising crown
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const wallG = ctx.createLinearGradient(cx, rimCy - rimRy, cx, cy + baseR * k);
  wallG.addColorStop(0, `rgba(232,250,246,${0.32 * vis})`);
  wallG.addColorStop(0.42, `rgba(150,222,228,${0.17 * vis})`);
  wallG.addColorStop(0.82, `rgba(96,180,198,${0.07 * vis})`);
  wallG.addColorStop(1, 'rgba(96,180,196,0)');
  ctx.fillStyle = wallG;
  ctx.beginPath();
  ctx.moveTo(cx - rimR, rimCy);
  ctx.bezierCurveTo(cx - rimR * 0.98, rimCy + h * 0.42, cx - baseR * 1.03, cy - h * 0.2, cx - baseR, cy);
  ctx.lineTo(cx + baseR, cy);
  ctx.bezierCurveTo(cx + baseR * 1.03, cy - h * 0.2, cx + rimR * 0.98, rimCy + h * 0.42, cx + rimR, rimCy);
  ctx.bezierCurveTo(cx + rimR * 0.55, rimCy + rimRy, cx - rimR * 0.55, rimCy + rimRy, cx - rimR, rimCy);
  ctx.closePath();
  ctx.fill();

  // silky vertical glints running down the rising sheet
  ctx.lineCap = 'round';
  for (const off of [-0.52, -0.08, 0.46]) {
    const topX = cx + off * rimR * 0.92, topY = rimCy + rimRy * 0.5 * (1 - off * off * 0.25);
    const botX = cx + off * baseR * 0.9, botY = cy + baseR * k * 0.2;
    const sg = ctx.createLinearGradient(topX, topY, botX, botY);
    sg.addColorStop(0, `rgba(255,252,240,${0.32 * vis})`);
    sg.addColorStop(0.5, `rgba(198,238,238,${0.14 * vis})`);
    sg.addColorStop(1, 'rgba(150,220,228,0)');
    ctx.strokeStyle = sg;
    ctx.lineWidth = (2.1 + Math.abs(off) * 1.1) * s;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(cx + off * (rimR + baseR) * 0.5, (topY + botY) / 2 + 6 * s, botX, botY);
    ctx.stroke();
  }
  ctx.restore();

  // curved liquid fingers rising from the rim
  for (let i = 0; i < L.spikes.length; i++) {
    const sp = L.spikes[i];
    const ct = Math.cos(sp.theta), st = Math.sin(sp.theta);
    const bx = cx + ct * rimR * 0.97;
    const by = rimCy + st * rimRy;
    const tipX = cx + ct * rimR * 0.97 * sp.out + -st * sp.curl * s * 0.65;
    const tipY = rimCy + st * rimRy * sp.out - sp.lift * s * breath * 1.15 + ct * sp.curl * s * 0.22;
    // perpendicular to the rim in screen space
    let px = -st * rimR * 0.97, py = ct * rimRy;
    const pl = Math.hypot(px, py) || 1;
    px /= pl; py /= pl;
    const hw = sp.half * s * (0.82 + 0.3 * vis);
    const mx = (bx + tipX) / 2, my = (by + tipY) / 2;
    const bend = sp.curl * s * 0.3;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const sg = ctx.createLinearGradient(bx, by, tipX, tipY);
    sg.addColorStop(0, `rgba(132,214,228,${0.42 * vis})`);
    sg.addColorStop(0.38, `rgba(214,244,242,${0.78 * vis})`);
    sg.addColorStop(0.78, `rgba(255,250,236,${0.56 * vis})`);
    sg.addColorStop(1, `rgba(255,250,236,${0.16 * vis})`);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(bx - px * hw, by - py * hw);
    ctx.quadraticCurveTo(mx - px * hw * 0.62 - st * bend, my - py * hw * 0.55, tipX, tipY);
    ctx.quadraticCurveTo(mx + px * hw * 0.92 - st * bend * 0.25, my + py * hw * 0.86, bx + px * hw, by + py * hw);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // every fingertip gathers into a bead
    const br = (1.35 + sp.tip * 1.7) * s * (0.68 + 0.32 * vis);
    drawBead(ctx, tipX, tipY - br * 0.3, br, 0.86 * vis);
  }

  // crown rim — broken, breathing highlights rather than a closed wire ellipse
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.strokeStyle = `rgba(136,218,226,${0.1 * vis})`;
  ctx.lineWidth = 10 * s;
  ctx.beginPath();
  ctx.ellipse(cx, rimCy, rimR, rimRy, 0, 0, TAU);
  ctx.stroke();

  ctx.lineCap = 'round';
  // whisper-thin continuous lip so the broken highlights still read as one rim
  ctx.strokeStyle = `rgba(220,246,244,${0.2 * vis})`;
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.ellipse(cx, rimCy, rimR, rimRy, 0, 0, TAU);
  ctx.stroke();
  // far lip: three bright wet arcs with small breaks
  const backArcs = [
    [Math.PI * 1.03, Math.PI * 1.35, 3.0, 0.86],
    [Math.PI * 1.42, Math.PI * 1.7, 2.4, 0.66],
    [Math.PI * 1.77, Math.PI * 1.97, 3.1, 0.82],
  ];
  for (const [a0, a1, lw, al] of backArcs) {
    ctx.strokeStyle = `rgba(255,252,238,${al * vis})`;
    ctx.lineWidth = lw * s;
    ctx.beginPath();
    ctx.ellipse(cx, rimCy, rimR, rimRy, 0, a0, a1);
    ctx.stroke();
  }

  // front lip: warmer, thinner arc fragments
  const frontG = ctx.createLinearGradient(cx - rimR, 0, cx + rimR, 0);
  frontG.addColorStop(0, `rgba(240,250,240,${0.2 * vis})`);
  frontG.addColorStop(0.45, `rgba(255,251,236,${0.64 * vis})`);
  frontG.addColorStop(1, `rgba(198,236,238,${0.24 * vis})`);
  ctx.strokeStyle = frontG;
  const frontArcs = [
    [0.07, 0.62, 2.4, 0.88],
    [0.72, 1.3, 1.8, 0.66],
    [1.44, 1.98, 2.6, 0.9],
    [2.14, Math.PI - 0.07, 1.9, 0.7],
  ];
  for (const [a0, a1, lw, al] of frontArcs) {
    ctx.globalAlpha = al;
    ctx.lineWidth = lw * s;
    ctx.beginPath();
    ctx.ellipse(cx, rimCy, rimR, rimRy, 0, a0, a1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = `rgba(255,253,242,${0.48 * vis})`;
  ctx.lineWidth = 1.15 * s;
  ctx.beginPath();
  ctx.ellipse(cx, rimCy + 1.8 * s, rimR * 0.9, rimRy * 0.86, 0, Math.PI * 0.22, Math.PI * 0.78);
  ctx.stroke();
  ctx.restore();

  // satellite beads flung by the crown
  for (let i = 0; i < L.crownBeads.length; i++) {
    const b = L.crownBeads[i];
    const age = u - b.birth;
    if (age <= 0 || age > 1.0) continue;
    const aB = smoothstep(0, 0.045, age) * (1 - smoothstep(0.58, 0.98, age));
    if (aB <= 0.004) continue;
    const rad = baseR * 0.86 + b.speed * s * age * (1 - 0.28 * age);
    const lift = b.vz * s * age - 0.5 * 335 * s * age * age;
    const bx = cx + Math.cos(b.theta) * rad + Math.sin(age * 9 + b.phase) * 1.2;
    const by = cy + Math.sin(b.theta) * rad * k * 0.92 - lift;
    const br = b.size * s * (1 - 0.22 * age);
    drawBead(ctx, bx, by, br, aB);
  }
  ctx.restore();
}

function drawBead(ctx, x, y, r, alpha) {
  if (alpha <= 0.01 || r < 0.4) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  // halo
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
  halo.addColorStop(0, 'rgba(255,246,222,0.34)');
  halo.addColorStop(0.45, 'rgba(255,236,198,0.12)');
  halo.addColorStop(1, 'rgba(255,236,198,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.4, 0, TAU);
  ctx.fill();
  ctx.restore();
  // glass sphere
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.36, r * 0.05, x, y, r * 1.08);
  g.addColorStop(0, 'rgba(252,254,248,0.98)');
  g.addColorStop(0.3, 'rgba(164,224,224,0.82)');
  g.addColorStop(0.68, 'rgba(42,112,126,0.82)');
  g.addColorStop(1, 'rgba(8,42,56,0.9)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,251,0.96)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.32, y - r * 0.36, r * 0.32, r * 0.19, -0.55, 0, TAU);
  ctx.fill();
  // lower transmitted crescent
  ctx.strokeStyle = 'rgba(255,248,224,0.55)';
  ctx.lineWidth = Math.max(0.6, r * 0.11);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.7, 0.35, 1.6);
  ctx.stroke();
  ctx.restore();
}

function drawJet(ctx, env, L, u) {
  if (u < 0.075 || u > 1.3) return;
  const cx = L.cx, cy = L.cy;
  const s = L.jetScale;
  const rise = easeOutCubic(clamp01((u - 0.075) / 0.5));
  const fall = smoothstep(0.6, 1.24, u);
  let height;
  if (u <= 0.6) height = L.jetH * easeOutCubic(clamp01((u - 0.075) / 0.525));
  else height = L.jetH * (1 - 0.9 * fall);
  if (height < 2.5) return;
  const alpha = smoothstep(0.075, 0.15, u) * (1 - smoothstep(1.14, 1.3, u));
  const sway = Math.sin(u * 9.5) * 3.0 * s * (height / L.jetH);
  const colBase = 11.8 * s * (0.6 + 0.4 * rise) * (1 - 0.5 * fall);
  const colNeck = Math.max(3.0 * s, 8.0 * s * (1 - 0.34 * fall));
  const topY = cy - height;
  const bulbR = 12.8 * s * (0.6 + 0.4 * smoothstep(0.1, 0.48, u)) * (1 - 0.3 * fall);
  const bulbCy = topY - bulbR * 0.24 + sway * 0.4;
  const tx = cx + sway;
  const midX = cx + sway * 0.36;

  ctx.save();
  ctx.globalAlpha = alpha;

  // luminous column halo
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(cx, cy - height * 0.52);
  ctx.scale(1, (height * 0.64 + 30 * s) / (62 * s));
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 62 * s);
  halo.addColorStop(0, 'rgba(174,232,232,0.26)');
  halo.addColorStop(0.5, 'rgba(126,206,216,0.1)');
  halo.addColorStop(1, 'rgba(110,190,204,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 62 * s, 0, TAU);
  ctx.fill();
  ctx.restore();

  // water collar at the base
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.strokeStyle = 'rgba(150,226,232,0.2)';
  ctx.lineWidth = 8 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1.4 * s, colBase * 2.15, colBase * 2.15 * L.k * 1.05, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(196,238,238,0.5)';
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1.4 * s, colBase * 2.15, colBase * 2.15 * L.k * 1.05, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,250,234,0.4)';
  ctx.lineWidth = 1.1 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1.4 * s, colBase * 2.75, colBase * 2.75 * L.k * 1.05, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();

  // liquid column — a slender, almost cylindrical glass rod of water
  if (height > 4) {
    const joinY = topY + bulbR * 0.62 + sway * 0.2;
    const li = cx - colBase, lm = midX - colNeck, lt = tx - colNeck;
    const ri = cx + colBase, rm = midX + colNeck, rt = tx + colNeck;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(li, cy + 1.5);
    ctx.bezierCurveTo(li - colBase * 0.12, cy - height * 0.14, lm - colNeck * 0.12, cy - height * 0.42, lt, joinY);
    ctx.lineTo(rt, joinY);
    ctx.bezierCurveTo(rm + colNeck * 0.12, cy - height * 0.42, ri + colBase * 0.12, cy - height * 0.14, ri, cy + 1.5);
    ctx.closePath();
    const cg = ctx.createLinearGradient(cx - colBase, 0, cx + colBase, 0);
    // Fresnel-style glass cylinder: bright rims, translucent teal core.
    cg.addColorStop(0, 'rgba(226,248,244,0.92)');
    cg.addColorStop(0.13, 'rgba(106,192,206,0.9)');
    cg.addColorStop(0.36, 'rgba(34,114,136,0.82)');
    cg.addColorStop(0.58, 'rgba(118,202,212,0.86)');
    cg.addColorStop(0.82, 'rgba(38,114,134,0.88)');
    cg.addColorStop(0.94, 'rgba(214,245,242,0.93)');
    cg.addColorStop(1, 'rgba(255,251,240,0.84)');
    ctx.fillStyle = cg;
    ctx.fill();

    // warm dawn catching the left edge of the column
    const eg = ctx.createLinearGradient(li, 0, li + colBase * 0.7, 0);
    eg.addColorStop(0, 'rgba(255,236,194,0)');
    eg.addColorStop(0.45, 'rgba(255,240,208,0.32)');
    eg.addColorStop(1, 'rgba(255,240,208,0)');
    ctx.fillStyle = eg;
    ctx.fill();

    // inner bright specular line, kept slim so the column reads as glass
    ctx.strokeStyle = 'rgba(255,254,247,0.56)';
    ctx.lineWidth = Math.max(1.0, colNeck * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - colBase * 0.32, cy - height * 0.12);
    ctx.bezierCurveTo(cx - colBase * 0.32, cy - height * 0.34, midX - colNeck * 0.38, cy - height * 0.56, tx - colNeck * 0.3, joinY - 6 * s);
    ctx.stroke();

    // subtle edge contours
    ctx.strokeStyle = 'rgba(4,32,48,0.38)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(li, cy + 1.5);
    ctx.bezierCurveTo(li - colBase * 0.12, cy - height * 0.14, lm - colNeck * 0.12, cy - height * 0.42, lt, joinY);
    ctx.moveTo(ri, cy + 1.5);
    ctx.bezierCurveTo(ri + colBase * 0.12, cy - height * 0.14, rm + colNeck * 0.12, cy - height * 0.42, rt, joinY);
    ctx.stroke();
    ctx.restore();
  }

  // bulb halo
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const bh = ctx.createRadialGradient(tx + bulbR * 0.2, bulbCy, bulbR * 0.1, tx, bulbCy, bulbR * 3.2);
  bh.addColorStop(0, 'rgba(255,244,214,0.32)');
  bh.addColorStop(0.4, 'rgba(255,232,190,0.12)');
  bh.addColorStop(1, 'rgba(255,232,190,0)');
  ctx.fillStyle = bh;
  ctx.beginPath();
  ctx.arc(tx + bulbR * 0.2, bulbCy, bulbR * 3.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // bulb / pinching tip
  ctx.save();
  ctx.translate(tx, bulbCy);
  ctx.scale(1, 1 + 0.2 * smoothstep(0.45, 0.85, u) * (1 - 0.4 * fall));
  const bg = ctx.createRadialGradient(bulbR * 0.3, -bulbR * 0.38, bulbR * 0.05, 0, 0, bulbR * 1.14);
  bg.addColorStop(0, 'rgba(255,253,246,0.98)');
  bg.addColorStop(0.22, 'rgba(202,242,240,0.94)');
  bg.addColorStop(0.5, 'rgba(112,194,204,0.9)');
  bg.addColorStop(0.78, 'rgba(34,104,124,0.93)');
  bg.addColorStop(1, 'rgba(6,42,60,0.96)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, -bulbR * 1.08);
  ctx.bezierCurveTo(bulbR * 0.6, -bulbR * 1.04, bulbR * 1.03, -bulbR * 0.52, bulbR, bulbR * 0.04);
  ctx.bezierCurveTo(bulbR * 0.98, bulbR * 0.64, bulbR * 0.5, bulbR * 1.06, 0, bulbR * 1.08);
  ctx.bezierCurveTo(-bulbR * 0.5, bulbR * 1.06, -bulbR * 0.98, bulbR * 0.64, -bulbR, bulbR * 0.04);
  ctx.bezierCurveTo(-bulbR * 1.03, -bulbR * 0.52, -bulbR * 0.6, -bulbR * 1.04, 0, -bulbR * 1.08);
  ctx.closePath();
  ctx.fill();

  // warm refracted dawn glowing in the lower glass
  const wg = ctx.createRadialGradient(-bulbR * 0.12, bulbR * 0.34, bulbR * 0.02, -bulbR * 0.08, bulbR * 0.32, bulbR * 0.66);
  wg.addColorStop(0, 'rgba(255,250,230,0.88)');
  wg.addColorStop(0.42, 'rgba(248,234,200,0.46)');
  wg.addColorStop(1, 'rgba(216,238,226,0)');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.ellipse(-bulbR * 0.08, bulbR * 0.3, bulbR * 0.6, bulbR * 0.42, -0.12, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = 'rgba(5,36,50,0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -bulbR * 1.08);
  ctx.bezierCurveTo(bulbR * 0.6, -bulbR * 1.04, bulbR * 1.03, -bulbR * 0.52, bulbR, bulbR * 0.04);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -bulbR * 1.08);
  ctx.bezierCurveTo(-bulbR * 0.6, -bulbR * 1.04, -bulbR * 1.03, -bulbR * 0.52, -bulbR, bulbR * 0.04);
  ctx.stroke();

  // specular window
  ctx.fillStyle = 'rgba(255,255,252,0.95)';
  ctx.beginPath();
  ctx.ellipse(bulbR * 0.36, -bulbR * 0.4, bulbR * 0.28, bulbR * 0.15, -0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,252,0.5)';
  ctx.beginPath();
  ctx.ellipse(-bulbR * 0.42, -bulbR * 0.24, bulbR * 0.12, bulbR * 0.065, -0.5, 0, TAU);
  ctx.fill();

  ctx.globalCompositeOperation = 'screen';
  const rim = ctx.createLinearGradient(0, -bulbR, bulbR, bulbR * 0.5);
  rim.addColorStop(0, 'rgba(255,250,232,0.18)');
  rim.addColorStop(0.5, 'rgba(255,250,232,0.8)');
  rim.addColorStop(1, 'rgba(255,250,232,0.12)');
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(1.1, bulbR * 0.085);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, bulbR * 0.97, bulbR * 0.98, 0, -1.15, 0.34);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,247,220,0.58)';
  ctx.lineWidth = Math.max(1, bulbR * 0.075);
  ctx.beginPath();
  ctx.ellipse(0, 0, bulbR * 0.74, bulbR * 0.76, 0, 0.28 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // pinch-off bead hovering just above the bulb after the peak
  const pd = (u - 0.55) / 0.56;
  if (pd > 0 && pd < 1) {
    const e = easeOutCubic(clamp01(pd));
    const dropY = bulbCy - bulbR * 1.2 - 22 * s * e + 8 * s * pd * pd;
    const aD = smoothstep(0, 0.12, pd) * (1 - smoothstep(0.72, 1, pd));
    drawBead(ctx, tx + sway * 0.35, dropY, (3.0 + 0.9 * pd) * s, 0.92 * aD);
  }

  ctx.restore();
}

function drawImpactGlow(ctx, env, L, u) {
  const cx = L.cx, cy = L.cy;
  const s = L.crownScale;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  // persistent pool of light beneath the action
  const pool = 0.3 * Math.exp(-u * 0.38) + 0.08;
  ctx.save();
  ctx.translate(cx, cy + 10 * s);
  ctx.scale(1, L.k * 0.86);
  const pg = ctx.createRadialGradient(0, 0, 0, 0, 0, 240 * s);
  pg.addColorStop(0, `rgba(146,224,228,${pool})`);
  pg.addColorStop(0.42, `rgba(96,188,202,${pool * 0.45})`);
  pg.addColorStop(1, 'rgba(70,160,180,0)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, 240 * s, 0, TAU);
  ctx.fill();
  ctx.restore();

  // instantaneous impact flash
  if (u >= 0 && u < 0.42) {
    const p = clamp01(u / 0.42);
    const a = Math.pow(1 - p, 2.4);
    const r = (36 + 220 * easeOutCubic(p)) * s;
    const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    fg.addColorStop(0, `rgba(255,252,240,${0.98 * a})`);
    fg.addColorStop(0.22, `rgba(255,241,206,${0.62 * a})`);
    fg.addColorStop(0.55, `rgba(128,212,220,${0.3 * a})`);
    fg.addColorStop(1, 'rgba(90,180,200,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.7, 0, 0, TAU);
    ctx.fill();
    // thin horizontal flash glint
    const lw = (380 * easeOutCubic(p) + 40) * s;
    const lg = ctx.createLinearGradient(cx - lw, 0, cx + lw, 0);
    lg.addColorStop(0, 'rgba(255,246,222,0)');
    lg.addColorStop(0.5, `rgba(255,252,242,${0.85 * a})`);
    lg.addColorStop(1, 'rgba(255,246,222,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(cx - lw, cy - 1.1, lw * 2, 2.2);
  }
  ctx.restore();
}

function drawRippleSparkles(ctx, env, L, u) {
  const { W, H } = env;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const sp of L.sparkles) {
    const tw = Math.pow(0.5 + 0.5 * Math.sin(u * sp.speed * 1.6 + sp.phase), 4);
    if (tw < 0.03) continue;
    const a = sp.alpha * tw;
    const c = sp.warm ? [255, 242, 212] : [190, 232, 234];
    const x = sp.x + Math.sin(u * 0.35 + sp.phase) * 8;
    const y = sp.y + Math.cos(u * 0.28 + sp.phase * 1.4) * 5;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, sp.r * 6.5);
    gr.addColorStop(0, rgbStr(c, a * 0.8));
    gr.addColorStop(0.35, rgbStr(c, a * 0.26));
    gr.addColorStop(1, rgbStr(c, 0));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, sp.r * 6.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgbStr(c, Math.min(1, a * 1.2));
    ctx.beginPath();
    ctx.arc(x, y, sp.r, 0, TAU);
    ctx.fill();
    if (sp.r > 1.6) {
      ctx.strokeStyle = rgbStr(c, a * 0.6);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - sp.r * 3.4, y); ctx.lineTo(x + sp.r * 3.4, y);
      ctx.moveTo(x, y - sp.r * 2.6); ctx.lineTo(x, y + sp.r * 2.6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ------------------------------ render ---------------------------- */
export function render(ctx, env, t) {
  const L = getLayout(env);
  const { W, H } = env;
  const u = t - 9.0;

  const bgLayer = env.makeLayer('impact-bg', W, H, (c) => buildWaterBg(c, env, L));

  const camP = easeOutCubic(clamp01(u / 4.2));
  const cam = lerp(1.085, 0.985, camP);
  const k = L.k * lerp(0.93, 1.02, camP);

  ctx.drawImage(bgLayer, 0, 0, W, H);
  drawCaustics(ctx, env, L, u, camP);

  // ripples
  for (let i = 0; i < RINGS.length; i++) {
    drawRipple(ctx, env, L, RINGS[i], i, u, cam, k);
  }

  // surface glints
  drawRippleSparkles(ctx, env, L, u);

  // core action
  drawImpactGlow(ctx, env, L, u);
  drawCrown(ctx, env, L, u);
  drawJet(ctx, env, L, u);

  drawFilmFinish(ctx, env, 9.0 + u, { vignette: 0, grain: 0.085 });
}

export function warm(env) {
  const L = getLayout(env);
  env.makeLayer('impact-bg', env.W, env.H, (c) => buildWaterBg(c, env, L));
  getCausticTile();
  env.makeLayer('impact-caustic-a', env.W, env.H, (c) => buildCausticLayer(c, env, L, 0));
  env.makeLayer('impact-caustic-b', env.W, env.H, (c) => buildCausticLayer(c, env, L, 1));
}

export default { render, warm };
