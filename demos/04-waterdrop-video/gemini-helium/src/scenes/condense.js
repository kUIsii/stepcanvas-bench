import {
  clamp,
  lerp,
  invLerp,
  smoothstep,
  smootherstep,
  easeInOutCubic,
  easeOutCubic,
  easeInQuad,
  createRng,
  lerpColor,
  rgb,
  buildPendantDropPath,
  shadeWaterDrop,
  strokeWaterDropRim,
  drawSceneCaption,
  getCaptionEnvelope,
} from '../timeline.js';

// Cache blurred far-background pine foliage + static soft bokeh discs per (w, h, aspect)
// Greatly improves rendering speed AND gives velvety 100mm macro f/2.8 depth of field!
const _bgCache = new Map();

function buildDistantLayer(L) {
  const key = `${L.aspect}_${Math.round(L.w)}_${Math.round(L.h)}`;
  if (_bgCache.has(key)) return _bgCache.get(key);

  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(L.w));
  c.height = Math.max(2, Math.round(L.h));
  const bctx = c.getContext('2d');
  const rng = createRng(L.isPortrait ? 44019 : 71023);

  bctx.save();
  try {
    bctx.filter = `blur(${Math.max(7, Math.round(L.unit * 0.018))}px)`;
  } catch (_) {
    // Graceful fallback if filter unsupported
  }

  // Far out-of-focus pine boughs framing negative space organically
  const boughs = L.isPortrait
    ? [
        { x0: L.w * 1.14, y0: L.h * 0.09, x1: L.w * 0.50, y1: L.h * 0.25, count: 22, len: L.unit * 0.28, col: 'rgba(54, 84, 88, 0.24)' },
        { x0: -L.w * 0.12, y0: L.h * 0.54, x1: L.w * 0.36, y1: L.h * 0.63, count: 16, len: L.unit * 0.26, col: 'rgba(62, 92, 96, 0.16)' },
        { x0: L.w * 1.14, y0: L.h * 0.70, x1: L.w * 0.64, y1: L.h * 0.80, count: 14, len: L.unit * 0.24, col: 'rgba(46, 76, 84, 0.14)' },
      ]
    : [
        { x0: L.w * 1.08, y0: L.h * 0.06, x1: L.w * 0.60, y1: L.h * 0.29, count: 26, len: L.unit * 0.30, col: 'rgba(50, 82, 86, 0.24)' },
        { x0: L.w * 1.08, y0: L.h * 0.70, x1: L.w * 0.68, y1: L.h * 0.55, count: 18, len: L.unit * 0.24, col: 'rgba(58, 88, 94, 0.15)' },
        { x0: -L.w * 0.05, y0: L.h * 0.78, x1: L.w * 0.28, y1: L.h * 0.66, count: 14, len: L.unit * 0.22, col: 'rgba(46, 78, 82, 0.16)' },
      ];

  for (const b of boughs) {
    bctx.strokeStyle = b.col;
    bctx.lineCap = 'round';
    bctx.lineWidth = Math.max(3, L.unit * 0.011);
    bctx.beginPath();
    bctx.moveTo(b.x0, b.y0);
    bctx.quadraticCurveTo((b.x0 + b.x1) * 0.5, (b.y0 + b.y1) * 0.5 + L.unit * 0.04, b.x1, b.y1);
    bctx.stroke();

    for (let i = 0; i < b.count; i++) {
      const f = i / Math.max(1, b.count - 1);
      const bx = lerp(b.x0, b.x1, f);
      const by = lerp(b.y0, b.y1, f);
      const ang = Math.atan2(b.y1 - b.y0, b.x1 - b.x0) + (rng() - 0.5) * 2.2;
      const nLen = b.len * (0.52 + rng() * 0.68);
      bctx.lineWidth = Math.max(2, L.unit * 0.0068);
      bctx.beginPath();
      bctx.moveTo(bx, by);
      bctx.quadraticCurveTo(
        bx + Math.cos(ang) * nLen * 0.5,
        by + Math.sin(ang) * nLen * 0.5 + L.unit * 0.018,
        bx + Math.cos(ang) * nLen,
        by + Math.sin(ang) * nLen
      );
      bctx.stroke();
    }
  }
  bctx.restore();

  // Soft sunlit bokeh discs baked cleanly on the distant plane (zero per-frame gradient storm!)
  const bokehRng = createRng(L.isPortrait ? 55091 : 22813);
  const bokehCount = L.isPortrait ? 18 : 20;
  for (let i = 0; i < bokehCount; i++) {
    const bx = bokehRng() * L.w;
    const by = bokehRng() * L.h;
    const br = L.unit * (0.025 + bokehRng() * 0.095);
    const alpha = lerp(0.05, 0.17, bokehRng());
    const rg = bctx.createRadialGradient(bx, by, br * 0.15, bx, by, br);
    rg.addColorStop(0.0, `rgba(250, 252, 250, ${alpha * 0.68})`);
    rg.addColorStop(0.76, `rgba(232, 244, 246, ${alpha * 0.42})`);
    rg.addColorStop(0.92, `rgba(255, 255, 250, ${alpha * 0.28})`); // Subtle aperture ring rim
    rg.addColorStop(1.0, 'rgba(232, 244, 246, 0)');
    bctx.fillStyle = rg;
    bctx.beginPath();
    bctx.arc(bx, by, br, 0, Math.PI * 2);
    bctx.fill();
  }

  if (_bgCache.size > 8) {
    const oldest = _bgCache.keys().next().value;
    _bgCache.delete(oldest);
  }
  _bgCache.set(key, c);
  return c;
}

// Evaluate quadratic Bezier point & tangent
function quadPoint(p0, p1, p2, u) {
  const mu = 1 - u;
  return {
    x: mu * mu * p0.x + 2 * mu * u * p1.x + u * u * p2.x,
    y: mu * mu * p0.y + 2 * mu * u * p1.y + u * u * p2.y,
    tx: 2 * mu * (p1.x - p0.x) + 2 * u * (p2.x - p1.x),
    ty: 2 * mu * (p1.y - p0.y) + 2 * u * (p2.y - p1.y),
  };
}

// Helper to paint one tapered glossy curved pine needle
function drawPineNeedle(ctx, x0, y0, ang, len, thickness, curveAmt, rimAlpha, darkTone, tipTone) {
  const ex = x0 + Math.cos(ang) * len;
  const ey = y0 + Math.sin(ang) * len;
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  const mx = x0 + Math.cos(ang) * len * 0.50 + nx * curveAmt;
  const my = y0 + Math.sin(ang) * len * 0.50 + ny * curveAmt;

  ctx.beginPath();
  ctx.moveTo(x0 + nx * thickness * 0.52, y0 + ny * thickness * 0.52);
  ctx.quadraticCurveTo(mx + nx * thickness * 0.30, my + ny * thickness * 0.30, ex, ey);
  ctx.quadraticCurveTo(mx - nx * thickness * 0.30, my - ny * thickness * 0.30, x0 - nx * thickness * 0.52, y0 - ny * thickness * 0.52);
  ctx.closePath();

  const ng = ctx.createLinearGradient(x0, y0, ex, ey);
  ng.addColorStop(0.0, darkTone);
  ng.addColorStop(0.62, tipTone);
  ng.addColorStop(1.0, 'rgba(132, 168, 156, 0.85)');
  ctx.fillStyle = ng;
  ctx.fill();

  if (rimAlpha > 0.02) {
    ctx.strokeStyle = `rgba(228, 246, 238, ${rimAlpha})`;
    ctx.lineWidth = Math.max(0.55, thickness * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + nx * thickness * 0.38, y0 + ny * thickness * 0.38);
    ctx.quadraticCurveTo(mx + nx * thickness * 0.22, my + ny * thickness * 0.22, ex, ey);
    ctx.stroke();
  }
}

// Rich organic macro pine branch with fascicle tufts, bark scales & glistening micro-beads
export function drawHeroPineBranch(ctx, L, opts = {}) {
  const {
    tipOffsetY = 0,
    tipOffsetX = 0,
    microSway = 0,
    detailAlpha = 1,
    t = 0,
    dropProgress = 1,
  } = opts;

  const cfg = L.condense;
  const p0 = { x: cfg.branchStartX, y: cfg.branchStartY };
  const p1 = { x: cfg.branchCtrlX, y: cfg.branchCtrlY + tipOffsetY * 0.45 };
  const p2 = { x: cfg.tipX + tipOffsetX, y: cfg.tipY + tipOffsetY + microSway };

  const rng = createRng(L.isPortrait ? 88211 : 33409);
  ctx.save();
  ctx.globalAlpha = detailAlpha;

  // 1) Soft mid-depth out-of-focus needle clusters behind main branch (creates real lush depth!)
  const backClusters = L.isPortrait ? 10 : 12;
  for (let c = 0; c < backClusters; c++) {
    const u = 0.02 + (c / backClusters) * 0.78;
    const pt = quadPoint(p0, p1, p2, u);
    const tanAng = Math.atan2(pt.ty, pt.tx);
    const bundleSize = 2 + Math.floor(rng() * 2);
    for (let k = 0; k < bundleSize; k++) {
      const side = (c + k) % 2 === 0 ? -1 : 1;
      const ang = tanAng + side * (0.28 + rng() * 0.56) - 0.14;
      const len = L.unit * (0.14 + rng() * 0.13) * (1.05 - u * 0.30);
      const curve = side * (rng() * 0.022 + 0.008) * L.unit;
      drawPineNeedle(
        ctx,
        pt.x,
        pt.y,
        ang,
        len,
        Math.max(2.0, L.unit * 0.0068),
        curve,
        0.08,
        'rgba(38, 66, 62, 0.32)',
        'rgba(78, 114, 108, 0.24)'
      );
    }
  }

  // 2) Sharp foreground pine needle fascicles sweeping forward along the wet stem
  const nodeCount = L.isPortrait ? 10 : 13;
  const nodes = [];
  for (let i = 0; i < nodeCount; i++) {
    const u = 0.04 + (i / (nodeCount - 1)) * 0.80;
    const pt = quadPoint(p0, p1, p2, u);
    const tanAng = Math.atan2(pt.ty, pt.tx);
    nodes.push({ u, pt, tanAng, seed: rng() });

    const needlesInTuft = u < 0.55 ? 3 : 2;
    for (let j = 0; j < needlesInTuft; j++) {
      const side = (i + j) % 2 === 0 ? -1 : 1;
      // Forward-swept graceful angle (like real Japanese black pine / red pine macro!)
      const spread = (0.34 + rng() * 0.44 + (j === 2 ? 0.18 : 0)) * side;
      const ang = tanAng + spread - 0.06;
      const len = L.unit * (0.15 + rng() * 0.12) * (1.06 - u * 0.32);
      const thickness = Math.max(1.8, L.unit * (0.0066 - u * 0.0020));
      const curve = (side * 0.016 + (rng() - 0.45) * 0.018) * L.unit;
      const rimA = side < 0 ? 0.44 + rng() * 0.22 : 0.16 + rng() * 0.16;

      drawPineNeedle(
        ctx,
        pt.x,
        pt.y,
        ang,
        len,
        thickness,
        curve,
        rimA,
        '#162b27',
        side < 0 ? '#2e5248' : '#1f3b35'
      );
    }
  }

  // 3) Main woody wet stem with gentle organic bark taper & scaly buds
  const segments = 32;
  const upperPts = [];
  const lowerPts = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const pt = quadPoint(p0, p1, p2, u);
    const len = Math.hypot(pt.tx, pt.ty) || 1;
    const nx = -pt.ty / len;
    const ny = pt.tx / len;
    // Slight subtle organic bumps where fascicle sheaths emerge
    const bump = 1 + Math.sin(u * 26) * 0.08 * (1 - u * 0.5);
    const r = L.unit * lerp(0.0165, 0.0040, Math.pow(u, 0.82)) * bump;
    upperPts.push({ x: pt.x - nx * r, y: pt.y - ny * r });
    lowerPts.push({ x: pt.x + nx * r, y: pt.y + ny * r });
  }

  ctx.beginPath();
  ctx.moveTo(upperPts[0].x, upperPts[0].y);
  for (let i = 1; i <= segments; i++) ctx.lineTo(upperPts[i].x, upperPts[i].y);
  ctx.quadraticCurveTo(p2.x + L.unit * 0.008, p2.y + L.unit * 0.004, lowerPts[segments].x, lowerPts[segments].y);
  for (let i = segments - 1; i >= 0; i--) ctx.lineTo(lowerPts[i].x, lowerPts[i].y);
  ctx.closePath();

  const stemGrad = ctx.createLinearGradient(p0.x, p0.y - L.unit * 0.04, p2.x, p2.y + L.unit * 0.04);
  stemGrad.addColorStop(0.0, '#162724');
  stemGrad.addColorStop(0.55, '#243c35');
  stemGrad.addColorStop(1.0, '#2e4e44');
  ctx.fillStyle = stemGrad;
  ctx.fill();

  // Dark textured bark scale notches along stem
  ctx.strokeStyle = 'rgba(10, 22, 20, 0.45)';
  ctx.lineWidth = Math.max(0.8, L.unit * 0.0022);
  for (const nd of nodes) {
    const scLen = L.unit * lerp(0.016, 0.006, nd.u);
    ctx.beginPath();
    ctx.moveTo(nd.pt.x - Math.cos(nd.tanAng) * scLen * 0.5, nd.pt.y - Math.sin(nd.tanAng) * scLen * 0.5);
    ctx.lineTo(nd.pt.x + Math.cos(nd.tanAng) * scLen * 0.3, nd.pt.y + Math.sin(nd.tanAng) * scLen * 0.3 + scLen * 0.35);
    ctx.stroke();
  }

  // Luminous backlit wet cuticle rim along upper ridge of the twig
  ctx.beginPath();
  ctx.moveTo(upperPts[0].x, upperPts[0].y);
  for (let i = 1; i <= segments; i++) ctx.lineTo(upperPts[i].x, upperPts[i].y);
  ctx.strokeStyle = 'rgba(226, 244, 238, 0.68)';
  ctx.lineWidth = Math.max(1.0, L.unit * 0.0024);
  ctx.lineCap = 'round';
  ctx.stroke();

  // Fine terminal pine tip cradling the pendant waterdrop seamlessly
  const tipAng = Math.atan2(p2.y - p1.y, p2.x - p1.x);
  ctx.beginPath();
  ctx.moveTo(p2.x - Math.cos(tipAng) * L.unit * 0.06, p2.y - Math.sin(tipAng) * L.unit * 0.06);
  ctx.quadraticCurveTo(p2.x - L.unit * 0.008, p2.y + L.unit * 0.006, p2.x + L.unit * 0.006, p2.y + L.unit * 0.002);
  ctx.strokeStyle = '#1b3630';
  ctx.lineWidth = Math.max(2.2, L.unit * 0.0052);
  ctx.lineCap = 'round';
  ctx.stroke();

  // Tiny upper-edge glistening sheen right at the tip bud where drop clings
  ctx.fillStyle = 'rgba(240, 250, 248, 0.72)';
  ctx.beginPath();
  ctx.ellipse(p2.x, p2.y + L.unit * 0.001, L.unit * 0.011, L.unit * 0.0038, tipAng, 0, Math.PI * 2);
  ctx.fill();

  // 4 glistening crystal micro-dew beads clinging softly along underside of the twig
  const microBeads = [
    { u: 0.34, r: L.unit * 0.0088 },
    { u: 0.52, r: L.unit * 0.0124 },
    { u: 0.68, r: L.unit * 0.0076 },
    { u: 0.84, r: L.unit * 0.0062 },
  ];
  for (const mb of microBeads) {
    const pt = quadPoint(p0, p1, p2, mb.u);
    const beadR = mb.r * lerp(0.55, 1.0, clamp(dropProgress * 1.15));
    const sway = Math.sin(t * 2.1 + mb.u * 8) * beadR * 0.05;
    const bx = pt.x + sway;
    const by = pt.y + L.unit * lerp(0.015, 0.006, mb.u) + beadR * 0.68;

    ctx.beginPath();
    ctx.ellipse(bx, by, beadR * 0.94, beadR * 1.04, 0, 0, Math.PI * 2);
    shadeWaterDrop(
      ctx,
      { x: bx - beadR * 1.2, y: by - beadR * 1.2, w: beadR * 2.4, h: beadR * 2.4 },
      {
        cx: bx,
        cy: by,
        rx: beadR * 0.94,
        ry: beadR * 1.04,
        invertDark: 0.52,
        sunGlow: 0.95,
        showNeedleInside: false,
      }
    );
    ctx.beginPath();
    ctx.ellipse(bx, by, beadR * 0.94, beadR * 1.04, 0, 0, Math.PI * 2);
    strokeWaterDropRim(ctx, Math.max(0.55, beadR / 11), 0.62);
  }

  ctx.restore();
  return p2;
}

// Compute pendant hero drop geometry at any time t in [0, 4.5] (shared for match-cut!)
export function getCondenseDropState(L, t) {
  const localT = clamp(t, 0, 4.5);
  const cfg = L.condense;

  const grow = easeOutCubic(invLerp(0.0, 3.65, localT));
  const swellLate = smoothstep(2.6, 4.48, localT);
  const neckStretch = easeInQuad(invLerp(3.30, 4.50, localT));

  const breath =
    Math.sin(localT * 3.1) * 0.020 * grow +
    Math.sin(localT * 6.4 + 0.7) * 0.009 * swellLate;

  const tipOffsetY = L.unit * (0.008 * grow + 0.028 * neckStretch);
  const tipSway = Math.sin(localT * 1.45) * L.unit * 0.0020;

  const baseR = cfg.dropBaseR;
  const r = baseR * lerp(0.16, 1.0, grow) * (1 + swellLate * 0.06);
  const halfW = r * (1 - neckStretch * 0.12 + breath);
  const dropLen = r * lerp(1.88, 2.52, grow * 0.35 + neckStretch * 0.92) * (1 - breath * 0.65);
  // Smooth plump teardrop throughout condense; narrows subtly only at late neck-pinch (3.4..4.5s)
  const neckRatio = lerp(0.46, 0.12, Math.pow(smoothstep(0.6, 4.48, localT), 1.35));

  const tipX = cfg.tipX;
  const tipY = cfg.tipY + tipOffsetY + tipSway;
  const bellyY = tipY + dropLen * lerp(0.58, 0.67, neckStretch);

  const camZoom = lerp(1.0, L.isPortrait ? 1.08 : 1.11, easeInOutCubic(invLerp(0.0, 4.5, localT)));

  return {
    localT,
    grow,
    neckStretch,
    tipX,
    tipY,
    tipOffsetY,
    tipSway,
    halfW,
    dropLen,
    neckRatio,
    bellyY,
    camZoom,
  };
}

// Morning mist sky, diagonal sunbeams, and sparse soft pollen motes
export function drawMorningAtmosphere(ctx, L, t, opts = {}) {
  const { shiftY = 0, darkenMix = 0, shaftOpacity = 1 } = opts;
  const w = L.w;
  const h = L.h;

  const cTop = lerpColor([224, 232, 236], [88, 118, 130], darkenMix);
  const cMid = lerpColor([196, 212, 220], [50, 84, 96], darkenMix);
  const cBot = lerpColor([138, 166, 178], [23, 58, 70], darkenMix);

  const bg = ctx.createLinearGradient(0, 0, w * 0.25, h);
  bg.addColorStop(0.0, rgb(cTop));
  bg.addColorStop(0.48, rgb(cMid));
  bg.addColorStop(1.0, rgb(cBot));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft warm sunlit mist corner halo
  const sunX = L.condense.sunX;
  const sunY = L.condense.sunY + shiftY * 0.22;
  const sunR = Math.max(w, h) * 0.74;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
  const sunStrength = lerp(0.82, 0.24, darkenMix);
  sunGlow.addColorStop(0.0, `rgba(253, 251, 244, ${sunStrength})`);
  sunGlow.addColorStop(0.28, `rgba(234, 242, 245, ${sunStrength * 0.48})`);
  sunGlow.addColorStop(0.65, `rgba(186, 208, 218, ${sunStrength * 0.12})`);
  sunGlow.addColorStop(1.0, 'rgba(186, 208, 218, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Diagonal volumetric morning sunbeams
  ctx.save();
  ctx.globalAlpha = shaftOpacity;
  const beamDefs = L.isPortrait
    ? [
        { ox: -0.04, width: 0.24, alpha: 0.14, ang: 0.46 },
        { ox: 0.18, width: 0.30, alpha: 0.18, ang: 0.44 },
        { ox: 0.46, width: 0.18, alpha: 0.09, ang: 0.42 },
      ]
    : [
        { ox: 0.02, width: 0.20, alpha: 0.14, ang: 0.60 },
        { ox: 0.22, width: 0.25, alpha: 0.18, ang: 0.58 },
        { ox: 0.48, width: 0.15, alpha: 0.09, ang: 0.56 },
      ];

  for (let i = 0; i < beamDefs.length; i++) {
    const b = beamDefs[i];
    const pulse = 0.86 + 0.14 * Math.sin(t * 0.7 + i * 1.9);
    ctx.save();
    ctx.translate(w * b.ox + Math.sin(t * 0.25 + i) * w * 0.015, -h * 0.15 + (shiftY * 0.16) % (h * 0.32));
    ctx.rotate(b.ang);
    const bw = w * b.width;
    const bh = Math.hypot(w, h) * 1.5;
    const sg = ctx.createLinearGradient(0, 0, bw, 0);
    sg.addColorStop(0.0, 'rgba(255, 253, 246, 0)');
    sg.addColorStop(0.44, `rgba(249, 252, 250, ${b.alpha * pulse})`);
    sg.addColorStop(0.68, `rgba(232, 243, 246, ${b.alpha * 0.5 * pulse})`);
    sg.addColorStop(1.0, 'rgba(255, 253, 246, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, bw, bh);
    ctx.restore();
  }
  ctx.restore();

  // Ultra-sparse delicate dust/pollen motes drifting gently (drawn lightweight with alpha arcs)
  const moteRng = createRng(L.isPortrait ? 90210 : 77102);
  for (let i = 0; i < 12; i++) {
    const mx = (moteRng() * w + Math.sin(t * 0.45 + i * 2.3) * L.unit * 0.015 + w) % w;
    const my = ((moteRng() * h - t * L.unit * (0.004 + moteRng() * 0.004) + shiftY * 0.6) % h + h) % h;
    const mr = L.unit * (0.0022 + moteRng() * 0.0038);
    const ma = (0.16 + moteRng() * 0.24) * lerp(1.0, 0.5, darkenMix);
    ctx.fillStyle = `rgba(255, 254, 248, ${ma * 0.36})`;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 254, 248, ${ma})`;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function renderCondense(ctx, L, globalT) {
  const s = getCondenseDropState(L, globalT);
  const cfg = L.condense;

  // 1) Morning mist backdrop & diagonal sunbeams
  drawMorningAtmosphere(ctx, L, globalT, { shiftY: 0, darkenMix: 0, shaftOpacity: 1 });

  // 2) Cached blurred distant pine boughs + soft bokeh orbs
  const farLayer = buildDistantLayer(L);
  ctx.save();
  const parallaxX = Math.sin(globalT * 0.28) * L.unit * 0.006;
  ctx.globalAlpha = 0.88;
  ctx.drawImage(farLayer, parallaxX, 0, L.w, L.h);
  ctx.restore();

  // 3) Slow macro push-in transform centered on the hero drop
  ctx.save();
  ctx.translate(cfg.zoomOriginX, cfg.zoomOriginY);
  ctx.scale(s.camZoom, s.camZoom);
  ctx.translate(-cfg.zoomOriginX, -cfg.zoomOriginY);

  // Subtle ambient caustic light bloom underneath crystal drop
  const glowR = s.halfW * 2.8;
  const underGlow = ctx.createRadialGradient(
    s.tipX + s.halfW * 0.14,
    s.bellyY + s.dropLen * 0.32,
    0,
    s.tipX,
    s.bellyY + s.dropLen * 0.28,
    glowR
  );
  underGlow.addColorStop(0.0, `rgba(255, 254, 246, ${0.32 * s.grow})`);
  underGlow.addColorStop(0.5, `rgba(224, 240, 244, ${0.11 * s.grow})`);
  underGlow.addColorStop(1.0, 'rgba(224, 240, 244, 0)');
  ctx.fillStyle = underGlow;
  ctx.beginPath();
  ctx.arc(s.tipX, s.bellyY + s.dropLen * 0.25, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Lush organic hero pine branch
  drawHeroPineBranch(ctx, L, {
    tipOffsetY: s.tipOffsetY,
    microSway: s.tipSway,
    detailAlpha: 1,
    t: globalT,
    dropProgress: s.grow,
  });

  // 4) Crystal pendant waterdrop hugging the underside of the wet needle tip!
  const skewX = Math.sin(globalT * 2.35) * s.halfW * 0.022;
  const attachY = s.tipY - L.unit * 0.002;

  // Soft ambient shadow offset cleanly behind drop (no slow shadowBlur!)
  ctx.save();
  ctx.translate(s.halfW * 0.06, s.halfW * 0.10);
  buildPendantDropPath(ctx, s.tipX, attachY, s.dropLen, s.halfW * 1.03, s.neckRatio, skewX);
  ctx.fillStyle = 'rgba(24, 52, 62, 0.08)';
  ctx.fill();
  ctx.restore();

  // Luminous glass refraction inside clinging pendant contour
  buildPendantDropPath(ctx, s.tipX, attachY, s.dropLen, s.halfW, s.neckRatio, skewX);
  shadeWaterDrop(
    ctx,
    { x: s.tipX - s.halfW * 1.4, y: attachY - 6, w: s.halfW * 2.8, h: s.dropLen + 14 },
    {
      cx: s.tipX + skewX * 0.35,
      cy: s.bellyY,
      rx: s.halfW,
      ry: s.dropLen * 0.42,
      invertDark: 0.56,
      sunGlow: 0.98,
      horizonShift: -0.04 + s.grow * 0.08,
      showNeedleInside: s.grow > 0.25,
    }
  );
  buildPendantDropPath(ctx, s.tipX, attachY, s.dropLen, s.halfW, s.neckRatio, skewX);
  strokeWaterDropRim(ctx, L.unit / 720, 0.78);

  // Draw the terminal glistening needle meniscus tip dipping *slightly into* the waterdrop crown
  ctx.save();
  ctx.fillStyle = 'rgba(232, 244, 244, 0.78)';
  ctx.beginPath();
  ctx.ellipse(s.tipX, attachY + L.unit * 0.003, L.unit * 0.011, L.unit * 0.0042, 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Silky specular highlight running along the thinning capillary pinch-neck (3.4s..4.5s)
  if (s.neckStretch > 0.04) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 * s.neckStretch})`;
    ctx.lineWidth = Math.max(0.8, L.unit * 0.0022);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.tipX - s.halfW * s.neckRatio * 0.38, attachY + s.dropLen * 0.08);
    ctx.quadraticCurveTo(
      s.tipX - s.halfW * s.neckRatio * 0.52,
      attachY + s.dropLen * 0.20,
      s.tipX - s.halfW * s.neckRatio * 0.68,
      attachY + s.dropLen * 0.30
    );
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // 5) Opening serene mist breath fade-in
  const openVeil = 1 - smootherstep(0.0, 0.62, globalT);
  if (openVeil > 0.002) {
    ctx.fillStyle = `rgba(224, 232, 236, ${openVeil * 0.80})`;
    ctx.fillRect(0, 0, L.w, L.h);
  }

  // 6) Minimalist caption: 01 / 凝结
  const env = getCaptionEnvelope(s.localT);
  drawSceneCaption(ctx, {
    index: '01',
    label: '凝结',
    en: 'CONDENSE',
    x: cfg.captionX,
    y: cfg.captionY,
    align: cfg.captionAlign,
    opacity: env.opacity,
    driftY: env.driftY,
    lightText: false,
    scale: L.isPortrait ? 0.96 : 1.0,
  });
}
