// Shared deterministic timeline, seeded PRNG, easing curves, color helpers,
// dual aspect-ratio recomposition layout, and photorealistic water-drop optics.

export const DURATION = 18.0;

export const ACTS = [
  { id: 'condense', index: '01', label: '凝结', en: 'CONDENSE', start: 0.0, end: 4.5 },
  { id: 'fall', index: '02', label: '坠落', en: 'FALL', start: 4.5, end: 9.0 },
  { id: 'impact', index: '03', label: '归海', en: 'IMPACT & RIPPLE', start: 9.0, end: 13.5 },
  { id: 'endcard', index: '04', label: '落版', en: 'DEWBORN', start: 13.5, end: 18.0 },
];

export const FONTS = {
  serif: '"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", "SimSun", Georgia, serif',
  sans: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  mono: 'ui-monospace, "SFMono-Regular", Consolas, "Cascadia Mono", monospace',
};

export const clamp = (v, min = 0, max = 1) => (v < min ? min : v > max ? max : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a));
export const mapRange = (v, inMin, inMax, outMin, outMax) =>
  lerp(outMin, outMax, invLerp(inMin, inMax, v));

export const smoothstep = (edge0, edge1, x) => {
  const t = invLerp(edge0, edge1, x);
  return t * t * (3 - 2 * t);
};

export const smootherstep = (edge0, edge1, x) => {
  const t = invLerp(edge0, edge1, x);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export const easeInOutCubic = (t) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInCubic = (t) => Math.pow(clamp(t), 3);
export const easeOutQuart = (t) => 1 - Math.pow(1 - clamp(t), 4);
export const easeInOutQuart = (t) => {
  const x = clamp(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
};
export const easeOutQuint = (t) => 1 - Math.pow(1 - clamp(t), 5);
export const easeInQuad = (t) => {
  const x = clamp(t);
  return x * x;
};
export const easeOutQuad = (t) => 1 - Math.pow(1 - clamp(t), 2);
export const easeInOutSine = (t) => -(Math.cos(Math.PI * clamp(t)) - 1) / 2;

// Deterministic PRNG (Mulberry32)
export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Color interpolation utilities
export function lerpColor(c1, c2, t) {
  const k = clamp(t);
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return [r, g, b];
}

export function rgb(c, a = 1) {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

export function getActIndex(t) {
  if (t < 4.5) return 0;
  if (t < 9.0) return 1;
  if (t < 13.5) return 2;
  return 3;
}

export function formatTimecode(tSeconds) {
  const t = clamp(tSeconds, 0, DURATION);
  const mins = Math.floor(t / 60);
  const secs = Math.floor(t % 60);
  const hundredths = Math.min(99, Math.floor((t - Math.floor(t)) * 100));
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

/**
 * Dual aspect-ratio recomposition contract.
 * 16:9 and 9:16 receive genuinely distinct compositions, focal anchors,
 * pine branch paths, drop radii, fall travel lengths, ripple centers,
 * caption placements, and End Card lockups.
 */
export function getLayout(aspect, width, height) {
  const isPortrait = aspect === '9:16';
  const minDim = Math.min(width, height);

  if (isPortrait) {
    return {
      isPortrait: true,
      aspect: '9:16',
      w: width,
      h: height,
      unit: minDim,
      // Act 1: vertical macro composition — branch enters steeper from top-left,
      // hero drop centered near upper-third rule with tall luminous mist veil below.
      condense: {
        tipX: width * 0.50,
        tipY: height * 0.30,
        dropBaseR: minDim * 0.088,
        branchStartX: -width * 0.10,
        branchStartY: height * 0.135,
        branchCtrlX: width * 0.21,
        branchCtrlY: height * 0.235,
        zoomOriginX: width * 0.50,
        zoomOriginY: height * 0.34,
        sunX: width * 0.20,
        sunY: height * 0.07,
        captionX: width * 0.50,
        captionY: height * 0.84,
        captionAlign: 'center',
      },
      // Act 2: tall vertical chute right down center axis.
      fall: {
        startX: width * 0.50,
        endX: width * 0.50,
        startDropY: height * 0.30,
        midDropY: height * 0.50,
        impactY: height * 0.675,
        dropR: minDim * 0.064,
        shaftAngle: 0.42,
        captionX: width * 0.50,
        captionY: height * 0.865,
        captionAlign: 'center',
      },
      // Act 3: ample tall headroom for crown splash & Worthington jet.
      impact: {
        centerStartX: width * 0.50,
        centerStartY: height * 0.665,
        centerEndX: width * 0.50,
        centerEndY: height * 0.49,
        scale: minDim * 0.00148,
        maxRippleR: height * 0.66,
        captionX: width * 0.50,
        captionY: height * 0.865,
        captionAlign: 'center',
      },
      // Act 4: tall poetic poster lockup.
      endcard: {
        centerX: width * 0.50,
        emblemY: height * 0.37,
        emblemR: minDim * 0.128,
        wordmarkY: height * 0.528,
        enY: height * 0.580,
        dividerY: height * 0.616,
        sloganY: height * 0.656,
        zhSize: Math.max(30, minDim * 0.088),
        enSize: Math.max(12, minDim * 0.025),
        sloganSize: Math.max(13, minDim * 0.027),
        horizontalLockup: false,
      },
    };
  }

  // 16:9 widescreen cinematic macro composition
  return {
    isPortrait: false,
    aspect: '16:9',
    w: width,
    h: height,
    unit: minDim,
    condense: {
      tipX: width * 0.425,
      tipY: height * 0.355,
      dropBaseR: minDim * 0.098,
      branchStartX: -width * 0.06,
      branchStartY: height * 0.155,
      branchCtrlX: width * 0.175,
      branchCtrlY: height * 0.265,
      zoomOriginX: width * 0.425,
      zoomOriginY: height * 0.405,
      sunX: width * 0.18,
      sunY: height * 0.04,
      captionX: width * 0.905,
      captionY: height * 0.855,
      captionAlign: 'right',
    },
    fall: {
      startX: width * 0.425,
      endX: width * 0.50,
      startDropY: height * 0.35,
      midDropY: height * 0.49,
      impactY: height * 0.665,
      dropR: minDim * 0.060,
      shaftAngle: 0.58,
      captionX: width * 0.905,
      captionY: height * 0.855,
      captionAlign: 'right',
    },
    impact: {
      centerStartX: width * 0.50,
      centerStartY: height * 0.66,
      centerEndX: width * 0.50,
      centerEndY: height * 0.505,
      scale: minDim * 0.00145,
      maxRippleR: width * 0.64,
      captionX: width * 0.905,
      captionY: height * 0.855,
      captionAlign: 'right',
    },
    endcard: {
      centerX: width * 0.50,
      emblemY: height * 0.34,
      emblemR: minDim * 0.108,
      wordmarkY: height * 0.548,
      enY: height * 0.548,
      dividerY: height * 0.608,
      sloganY: height * 0.654,
      zhSize: Math.max(28, minDim * 0.072),
      enSize: Math.max(12, minDim * 0.022),
      sloganSize: Math.max(13, minDim * 0.024),
      horizontalLockup: true,
    },
  };
}

// Deterministic film grain pattern (256x256, allocated once)
let _grainCanvas = null;
export function getFilmGrainCanvas() {
  if (_grainCanvas) return _grainCanvas;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const img = gctx.createImageData(size, size);
  const d = img.data;
  const rng = createRng(910421);
  for (let i = 0; i < size * size; i++) {
    const v = 128 + (rng() - 0.5) * 76 + (rng() - 0.5) * 36;
    const clamped = clamp(Math.round(v), 0, 255);
    const idx = i * 4;
    d[idx] = clamped;
    d[idx + 1] = clamped;
    d[idx + 2] = clamped;
    d[idx + 3] = 255;
  }
  gctx.putImageData(img, 0, 0);
  _grainCanvas = c;
  return c;
}

// Minimalist editorial scene caption (01 / 凝结, 02 / 坠落, 03 / 归海)
// Fixed: shadow alpha strictly scales with text opacity so mid-fade text never darkens!
export function drawSceneCaption(ctx, opts) {
  const {
    index,
    label,
    en,
    x,
    y,
    align = 'right',
    opacity = 1,
    driftY = 0,
    lightText = true,
    scale = 1,
  } = opts;
  const alpha = clamp(opacity);
  if (alpha <= 0.004) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y + driftY);

  const mainColor = lightText ? 'rgba(245, 249, 251, 0.94)' : 'rgba(20, 44, 52, 0.86)';
  const subColor = lightText ? 'rgba(222, 238, 244, 0.68)' : 'rgba(23, 58, 70, 0.56)';
  const lineColor = lightText ? 'rgba(236, 246, 250, 0.42)' : 'rgba(23, 58, 70, 0.28)';

  const mainSize = Math.round(16.5 * scale);
  const subSize = Math.round(9.5 * scale);
  const lineW = Math.round(28 * scale);

  ctx.textBaseline = 'middle';
  ctx.font = `400 ${mainSize}px ${FONTS.sans}`;
  const captionText = `${index}  /  ${label}`;
  ctx.textAlign = align;

  // Soft single-pixel dark backing pass (fast, no heavy shadowBlur darkening)
  if (lightText) {
    ctx.fillStyle = `rgba(9, 26, 34, ${0.32 * alpha})`;
    ctx.fillText(captionText, 0, 1);
  }
  ctx.fillStyle = mainColor;
  ctx.fillText(captionText, 0, 0);

  // Subtle hairline rule above
  const ruleY = Math.round(-18 * scale);
  ctx.beginPath();
  if (align === 'right') {
    ctx.moveTo(-lineW, ruleY);
    ctx.lineTo(0, ruleY);
  } else if (align === 'center') {
    ctx.moveTo(-lineW * 0.65, ruleY);
    ctx.lineTo(lineW * 0.65, ruleY);
  } else {
    ctx.moveTo(0, ruleY);
    ctx.lineTo(lineW, ruleY);
  }
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = Math.max(0.85, 0.95 * scale);
  ctx.stroke();

  if (en) {
    ctx.font = `400 ${subSize}px ${FONTS.mono}`;
    ctx.fillStyle = subColor;
    const enY = Math.round(18 * scale);
    ctx.fillText(en.split('').join(' '), 0, enY);
  }

  ctx.restore();
}

// Compute gentle caption envelope inside an act (localT in [0, 4.5])
// Arrives smoothly earlier (0.12..0.85s) so frames like t=9.6s already read crisply!
export function getCaptionEnvelope(localT) {
  const fadeIn = smoothstep(0.10, 0.78, localT);
  const fadeOut = 1 - smoothstep(3.55, 4.28, localT);
  const opacity = fadeIn * fadeOut;
  const driftY =
    (1 - easeOutCubic(invLerp(0.10, 1.05, localT))) * 7 -
    smoothstep(3.55, 4.28, localT) * 4;
  return { opacity, driftY };
}

/**
 * Physically accurate clinging pendant waterdrop silhouette:
 * Continuous smooth concave-to-convex teardrop curve (no flat cut, no vertical bottle neck!).
 * Hugs snugly beneath the wet pine needle tip and only pulls a delicate slender curved pinch
 * as pinchStretch approaches 1 (around t = 3.8..4.5s).
 */
export function buildPendantDropPath(ctx, cx, tipY, dropLen, halfW, neckRatio = 0.22, skewX = 0) {
  const bottomY = tipY + dropLen;
  const bellyY = tipY + dropLen * lerp(0.58, 0.68, clamp(1 - neckRatio * 1.4));
  // Smooth continuous S-curve from tiny rounded needle contact directly into plump teardrop shoulder
  const contactW = Math.max(2.2, halfW * lerp(0.06, 0.20, clamp(neckRatio * 1.8)));
  const pinchPull = clamp(1 - neckRatio * 2.4); // 0 at t=2.5 (plump pear), -> ~0.73 at t=4.45 (stretching neck)

  ctx.beginPath();
  ctx.moveTo(cx - contactW, tipY);
  // Continuous silky concave-convex shoulder (left)
  ctx.bezierCurveTo(
    cx - contactW * lerp(1.25, 0.90, pinchPull),
    tipY + dropLen * lerp(0.14, 0.28, pinchPull),
    cx - halfW * lerp(1.02, 1.06, pinchPull) + skewX * 0.2,
    tipY + dropLen * lerp(0.32, 0.50, pinchPull),
    cx - halfW + skewX * 0.45,
    bellyY
  );
  // Heavy rounded bottom lobe (left -> apex)
  ctx.bezierCurveTo(
    cx - halfW * 0.96 + skewX * 0.72,
    tipY + dropLen * 0.89,
    cx - halfW * 0.48 + skewX,
    bottomY,
    cx + skewX,
    bottomY
  );
  // Heavy rounded bottom lobe (apex -> right)
  ctx.bezierCurveTo(
    cx + halfW * 0.48 + skewX,
    bottomY,
    cx + halfW * 0.96 + skewX * 0.72,
    tipY + dropLen * 0.89,
    cx + halfW + skewX * 0.45,
    bellyY
  );
  // Continuous silky convex-concave shoulder back to wet contact point (right)
  ctx.bezierCurveTo(
    cx + halfW * lerp(1.02, 1.06, pinchPull) + skewX * 0.2,
    tipY + dropLen * lerp(0.32, 0.50, pinchPull),
    cx + contactW * lerp(1.25, 0.90, pinchPull),
    tipY + dropLen * lerp(0.14, 0.28, pinchPull),
    cx + contactW,
    tipY
  );
  // Tiny rounded crown cap nestled seamlessly under the wet needle tip
  ctx.quadraticCurveTo(cx, tipY - Math.max(1.5, contactW * 0.5), cx - contactW, tipY);
  ctx.closePath();
}

// Smooth aerodynamic free-falling droplet path with Rayleigh-Lamb wobble & gentle flattened belly
export function buildFreeDropPath(ctx, cx, cy, rx, ry, topTaper = 0.24, bottomFlatten = 0.08, skewX = 0) {
  const steps = 64;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);

    let widthScale = 1.0;
    if (sinA < 0) {
      const k = -sinA;
      widthScale = 1 - topTaper * Math.pow(k, 1.48);
    } else {
      const k = sinA;
      widthScale = 1 + bottomFlatten * Math.sin(k * Math.PI * 0.85);
    }

    let y = cy + sinA * ry;
    if (sinA > 0) {
      y -= bottomFlatten * ry * 0.22 * Math.pow(sinA, 2.2);
    } else {
      y += topTaper * ry * 0.12 * (-sinA) * (1 + sinA);
    }

    const x = cx + cosA * rx * widthScale + skewX * (-sinA * 0.5 + 0.5);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Photorealistic luminous waterdrop optics (replaces dark opaque cap & flat oval pill!):
 * - Crystal-clear translucent bright center with gentle atmospheric blue-silver refraction
 * - Soft feathered inverted landscape horizon (no hard stripe cutting across belly!)
 * - Organic total-internal-reflection dark meniscus rim (concentrated tightly at perimeter)
 * - Focused luminous warm-ivory lens caustic at lower-right belly
 * - Delicate curved crescent window specular reflection wrapping the left shoulder
 */
export function shadeWaterDrop(ctx, bounds, opts = {}) {
  const {
    cx,
    cy,
    rx,
    ry,
    invertDark = 0.55,
    sunGlow = 1.0,
    horizonShift = 0,
    showNeedleInside = false,
    alpha = 1.0,
  } = opts;

  const maxR = Math.max(rx, ry);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.clip();

  // 1) Translucent crystal base — luminous misty silver-blue with smooth inverted canopy tone
  const bgGrad = ctx.createRadialGradient(
    cx + rx * 0.12,
    cy + ry * 0.34,
    rx * 0.08,
    cx - rx * 0.06,
    cy - ry * 0.15,
    maxR * 1.18
  );
  bgGrad.addColorStop(0.0, `rgba(255, 254, 249, ${0.92 * sunGlow})`);
  bgGrad.addColorStop(0.32, `rgba(228, 240, 244, 0.78)`);
  bgGrad.addColorStop(0.64, rgb(lerpColor([134, 166, 176], [92, 128, 140], invertDark), 0.72));
  bgGrad.addColorStop(0.88, rgb(lerpColor([48, 82, 92], [28, 58, 68], invertDark), 0.84));
  bgGrad.addColorStop(1.0, rgb(lerpColor([24, 52, 60], [15, 36, 44], invertDark), 0.92));
  ctx.fillStyle = bgGrad;
  ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);

  // 2) Soft feathered inverted sky/forest refraction inside upper half (NO hard straight cutoff!)
  const bandGrad = ctx.createLinearGradient(cx, cy - ry * 1.05, cx, cy + ry * 0.65);
  bandGrad.addColorStop(0.0, `rgba(24, 54, 58, ${0.52 * invertDark})`);
  bandGrad.addColorStop(clamp(0.34 + horizonShift * 0.1, 0.16, 0.54), `rgba(56, 94, 102, ${0.26 * invertDark})`);
  bandGrad.addColorStop(clamp(0.68 + horizonShift * 0.1, 0.45, 0.86), 'rgba(220, 236, 242, 0)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);

  // 3) Soft feathered inverted canopy refraction inside drop (organic lens bokeh, no hard stripes!)
  if (showNeedleInside && rx > 9) {
    ctx.save();
    ctx.globalAlpha = 0.24 * alpha;
    const f1 = ctx.createRadialGradient(cx - rx * 0.18, cy - ry * 0.12, rx * 0.05, cx - rx * 0.12, cy - ry * 0.1, rx * 0.78);
    f1.addColorStop(0.0, 'rgba(26, 58, 54, 0.78)');
    f1.addColorStop(0.55, 'rgba(42, 78, 76, 0.28)');
    f1.addColorStop(1.0, 'rgba(42, 78, 76, 0)');
    ctx.fillStyle = f1;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.10, cy - ry * 0.08, rx * 0.68, ry * 0.22, -0.18, 0, Math.PI * 2);
    ctx.fill();

    const f2 = ctx.createRadialGradient(cx + rx * 0.22, cy - ry * 0.36, 0, cx + rx * 0.18, cy - ry * 0.32, rx * 0.56);
    f2.addColorStop(0.0, 'rgba(22, 50, 52, 0.62)');
    f2.addColorStop(1.0, 'rgba(22, 50, 52, 0)');
    ctx.fillStyle = f2;
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.14, cy - ry * 0.32, rx * 0.50, ry * 0.18, 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4) Bright focused internal caustic glow pocket (lower belly opposite morning sun)
  const causticX = cx + rx * 0.16;
  const causticY = cy + ry * 0.52;
  const cGrad = ctx.createRadialGradient(causticX, causticY, rx * 0.02, causticX, causticY, maxR * 0.64);
  cGrad.addColorStop(0.0, `rgba(255, 254, 248, ${0.95 * sunGlow})`);
  cGrad.addColorStop(0.32, `rgba(232, 246, 248, ${0.62 * sunGlow})`);
  cGrad.addColorStop(0.68, 'rgba(176, 212, 222, 0.10)');
  cGrad.addColorStop(1.0, 'rgba(176, 212, 222, 0)');
  ctx.fillStyle = cGrad;
  ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);

  // 5) Delicate inner perimeter Fresnel ring (gives unmistakable glass thickness!)
  const rimShadow = ctx.createRadialGradient(cx + rx * 0.05, cy - ry * 0.06, maxR * 0.58, cx, cy, maxR * 1.04);
  rimShadow.addColorStop(0.0, 'rgba(16, 42, 50, 0)');
  rimShadow.addColorStop(0.76, 'rgba(20, 48, 56, 0.14)');
  rimShadow.addColorStop(0.95, 'rgba(14, 38, 46, 0.54)');
  rimShadow.addColorStop(1.0, 'rgba(12, 32, 40, 0.72)');
  ctx.fillStyle = rimShadow;
  ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);

  // 6) Slender delicate curved specular crescent highlight wrapping the upper-left shoulder
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2.0, rx * 0.19);
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.04, cy + ry * 0.03, rx * 0.70, ry * 0.70, -0.18, Math.PI * 1.04, Math.PI * 1.38);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.lineWidth = Math.max(1.0, rx * 0.072);
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.04, cy + ry * 0.03, rx * 0.70, ry * 0.70, -0.18, Math.PI * 1.06, Math.PI * 1.35);
  ctx.stroke();

  // Crisp tiny pinpoint morning-sun glint above-left
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.arc(cx - rx * 0.45, cy - ry * 0.35, Math.max(0.9, rx * 0.056), 0, Math.PI * 2);
  ctx.fill();

  // Delicate subtle secondary crescent bounce light along lower-right rim
  ctx.strokeStyle = `rgba(255, 254, 248, ${0.72 * sunGlow})`;
  ctx.lineWidth = Math.max(0.9, rx * 0.058);
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.04, rx * 0.82, ry * 0.82, 0, Math.PI * 0.16, Math.PI * 0.54);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// Fine crisp refractive edge stroke wrapping the liquid silhouette
export function strokeWaterDropRim(ctx, scale = 1, alpha = 0.72) {
  ctx.save();
  ctx.strokeStyle = `rgba(18, 46, 54, ${alpha * 0.58})`;
  ctx.lineWidth = Math.max(0.9, 1.35 * scale);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.45})`;
  ctx.lineWidth = Math.max(0.55, 0.75 * scale);
  ctx.stroke();
  ctx.restore();
}
