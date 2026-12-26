import {
  clamp,
  lerp,
  invLerp,
  smoothstep,
  smootherstep,
  easeOutCubic,
  easeInOutCubic,
  easeOutQuart,
  lerpColor,
  rgb,
  FONTS,
} from '../timeline.js';

// Helper to draw tracked serif/sans text deterministically across browsers
function drawTrackedText(ctx, text, cx, cy, trackingPx, align = 'center') {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + trackingPx * Math.max(0, chars.length - 1);

  let x = cx;
  if (align === 'center') x = cx - totalW / 2;
  else if (align === 'right') x = cx - totalW;

  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x, cy);
    x += widths[i] + trackingPx;
  }
  return totalW;
}

// Draw the minimalist architectural concentric hairline emblem (ripple -> DEWBORN mark)
function drawRippleEmblem(ctx, cx, cy, baseR, localT, settle) {
  const rings = [
    { ratio: 0.34, lw: 1.05, alpha: 0.88, delay: 0.15 },
    { ratio: 0.64, lw: 0.85, alpha: 0.56, delay: 0.34 },
    { ratio: 0.96, lw: 0.72, alpha: 0.34, delay: 0.54 },
    { ratio: 1.28, lw: 0.55, alpha: 0.18, delay: 0.74 },
  ];

  // Subtle living ripple breath after settling
  const breath = Math.sin(Math.max(0, localT - 1.2) * 1.15) * 0.014;

  // Aspect ellipse smoothly completes flattening into pure circles (matching Act 3's 0.86 -> 1.0!)
  const ellipseY = lerp(0.86, 1.0, easeOutCubic(invLerp(0.0, 0.95, localT)));

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ellipseY);

  // Subtle translucent dew-core glow + faint specular highlight arc on inner ring
  const coreGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, baseR * 0.78);
  coreGlow.addColorStop(0.0, `rgba(218, 232, 238, ${0.46 * settle})`);
  coreGlow.addColorStop(1.0, 'rgba(246, 244, 239, 0)');
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(0, 0, baseR * 0.78, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < rings.length; i++) {
    const rDef = rings[i];
    const prog = easeOutQuart(invLerp(rDef.delay * 0.55, rDef.delay + 1.05, localT));
    if (prog <= 0.01) continue;

    // Gentle expansion from wide ripple easing cleanly into exact emblem radius
    const startR = baseR * (rDef.ratio * 1.65 + 0.18);
    const targetR = baseR * rDef.ratio * (1 + breath * (i * 0.35 + 0.5));
    const rr = lerp(startR, targetR, prog);

    const strokeAlpha = rDef.alpha * smoothstep(0.0, 0.35, prog);
    const strokeCol = lerpColor([142, 178, 188], [23, 58, 70], smoothstep(0.0, 0.9, localT));

    // Draw as full calm ring with delicate progressive arc closure
    const arcSpan = lerp(Math.PI * 1.35, Math.PI * 2, smoothstep(0.0, 0.85, prog));
    const startAng = -Math.PI / 2 - arcSpan * 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, rr, startAng, startAng + arcSpan);
    ctx.strokeStyle = rgb(strokeCol, strokeAlpha);
    ctx.lineWidth = rDef.lw;
    ctx.stroke();
  }

  // Ultra-delicate vertical meridian hairline slicing gently downward into the brand core
  const meridianProg = easeOutCubic(invLerp(0.85, 1.85, localT));
  if (meridianProg > 0.01) {
    const mLen = baseR * 0.42 * meridianProg;
    ctx.beginPath();
    ctx.moveTo(0, baseR * 0.96);
    ctx.lineTo(0, baseR * 0.96 + mLen);
    ctx.strokeStyle = `rgba(23, 58, 70, ${0.22 * meridianProg})`;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  // Signature off-center pinpoint waterdrop bead resting on inner circle (echoing pure origin)
  const dotProg = smoothstep(0.7, 1.45, localT);
  if (dotProg > 0.01) {
    const dotAng = -Math.PI * 0.25;
    const dotR = baseR * 0.34 * (1 + breath * 0.5);
    const dx = Math.cos(dotAng) * dotR;
    const dy = Math.sin(dotAng) * dotR;
    ctx.fillStyle = `rgba(23, 58, 70, ${0.88 * dotProg})`;
    ctx.beginPath();
    ctx.arc(dx, dy, Math.max(2.0, baseR * 0.036) * lerp(0.4, 1.0, dotProg), 0, Math.PI * 2);
    ctx.fill();

    // Central still origin point
    ctx.fillStyle = `rgba(23, 58, 70, ${0.72 * dotProg})`;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.8, baseR * 0.032), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function renderEndCard(ctx, L, globalT) {
  const localT = clamp(globalT - 13.5, 0, 4.5); // 0..4.5
  const w = L.w;
  const h = L.h;
  const cfg = L.endcard;

  // Seamless luminance dissolve from misty lake blue-grey (#dce5ea) -> ivory paper white (#f6f4ef)
  const paperIn = smootherstep(0.0, 1.15, localT);
  const bgCenter = lerpColor([196, 214, 222], [248, 246, 241], paperIn);
  const bgEdge = lerpColor([124, 152, 162], [233, 229, 220], paperIn);

  const bg = ctx.createRadialGradient(cfg.centerX, cfg.emblemY + h * 0.08, 0, cfg.centerX, h * 0.5, Math.hypot(w, h) * 0.72);
  bg.addColorStop(0.0, rgb(bgCenter));
  bg.addColorStop(0.68, rgb(lerpColor(bgCenter, bgEdge, 0.52)));
  bg.addColorStop(1.0, rgb(bgEdge));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient warm daylight wash across upper-left paper corner
  const paperGlow = ctx.createRadialGradient(w * 0.25, h * 0.14, 0, w * 0.25, h * 0.14, Math.max(w, h) * 0.78);
  paperGlow.addColorStop(0.0, `rgba(255, 254, 250, ${0.42 * paperIn})`);
  paperGlow.addColorStop(1.0, 'rgba(255, 254, 250, 0)');
  ctx.fillStyle = paperGlow;
  ctx.fillRect(0, 0, w, h);

  // 1) Faint oversized architectural ghost rings echoing dissolved water ripples
  const ghostFade = smoothstep(0.2, 1.1, localT) * (1 - smoothstep(2.4, 4.4, localT) * 0.35);
  ctx.save();
  ctx.translate(cfg.centerX, cfg.emblemY);
  for (let i = 0; i < 2; i++) {
    const gr = cfg.emblemR * (2.35 + i * 1.45 + localT * 0.18);
    ctx.beginPath();
    ctx.arc(0, 0, gr, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(23, 58, 70, ${0.032 * ghostFade * (1 - i * 0.35)})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();

  // 2) Signature concentric hairline ripple emblem
  const settle = easeInOutCubic(invLerp(0.15, 1.55, localT));
  drawRippleEmblem(ctx, cfg.centerX, cfg.emblemY, cfg.emblemR, localT, settle);

  // 3) Brand wordmark: 露生 / DEWBORN
  const wordIn = smootherstep(0.85, 1.95, localT);
  const wordDrift = (1 - easeOutCubic(invLerp(0.85, 2.05, localT))) * 10;

  if (wordIn > 0.002) {
    ctx.save();
    ctx.globalAlpha = wordIn;
    ctx.textBaseline = 'middle';

    const inkColor = 'rgba(20, 46, 56, 0.92)';
    const enColor = 'rgba(23, 58, 70, 0.72)';
    const ruleColor = 'rgba(23, 58, 70, 0.24)';

    if (cfg.horizontalLockup) {
      // 16:9 refined horizontal editorial lockup: 「露生」 | DEWBORN
      const zhFont = `400 ${Math.round(cfg.zhSize)}px ${FONTS.serif}`;
      const enFont = `400 ${Math.round(cfg.enSize)}px ${FONTS.sans}`;
      const zhTrack = Math.round(cfg.zhSize * 0.28);
      const enTrack = Math.round(cfg.enSize * 0.42);

      ctx.font = zhFont;
      const zhChars = Array.from('露生');
      const zhW = zhChars.reduce((acc, ch) => acc + ctx.measureText(ch).width, 0) + zhTrack;

      ctx.font = enFont;
      const enChars = Array.from('DEWBORN');
      const enW = enChars.reduce((acc, ch) => acc + ctx.measureText(ch).width, 0) + enTrack * (enChars.length - 1);

      const gap = Math.round(cfg.zhSize * 0.62);
      const totalW = zhW + gap * 2 + enW;
      const startX = cfg.centerX - totalW / 2;
      const y = cfg.wordmarkY + wordDrift;

      ctx.font = zhFont;
      ctx.fillStyle = inkColor;
      drawTrackedText(ctx, '露生', startX, y, zhTrack, 'left');

      // Hairline vertical divider between 露生 and DEWBORN
      const divX = startX + zhW + gap;
      ctx.beginPath();
      ctx.moveTo(divX, y - cfg.zhSize * 0.34);
      ctx.lineTo(divX, y + cfg.zhSize * 0.34);
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.font = enFont;
      ctx.fillStyle = enColor;
      drawTrackedText(ctx, 'DEWBORN', divX + gap, y + 1, enTrack, 'left');
    } else {
      // 9:16 poised vertical poster lockup: 「露生」 above wide-tracked DEWBORN
      ctx.font = `400 ${Math.round(cfg.zhSize)}px ${FONTS.serif}`;
      ctx.fillStyle = inkColor;
      drawTrackedText(ctx, '露生', cfg.centerX, cfg.wordmarkY + wordDrift, Math.round(cfg.zhSize * 0.30), 'center');

      ctx.font = `400 ${Math.round(cfg.enSize)}px ${FONTS.sans}`;
      ctx.fillStyle = enColor;
      drawTrackedText(ctx, 'DEWBORN', cfg.centerX, cfg.enY + wordDrift * 0.85, Math.round(cfg.enSize * 0.44), 'center');
    }

    ctx.restore();
  }

  // 4) Delicate hairline horizontal rule expanding gracefully beneath lockup
  const ruleProg = easeOutCubic(invLerp(1.25, 2.25, localT));
  if (ruleProg > 0.002) {
    const halfRuleW = (L.isPortrait ? 28 : 34) * ruleProg;
    ctx.save();
    ctx.strokeStyle = `rgba(23, 58, 70, ${0.22 * ruleProg})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cfg.centerX - halfRuleW, cfg.dividerY);
    ctx.lineTo(cfg.centerX + halfRuleW, cfg.dividerY);
    ctx.stroke();
    ctx.restore();
  }

  // 5) Restrained Slogan: 一滴之中，见山海。
  const sloganIn = smootherstep(1.45, 2.55, localT);
  const sloganDrift = (1 - easeOutCubic(invLerp(1.45, 2.55, localT))) * 7;
  if (sloganIn > 0.002) {
    ctx.save();
    ctx.globalAlpha = sloganIn;
    ctx.font = `400 ${Math.round(cfg.sloganSize)}px ${FONTS.serif}`;
    ctx.fillStyle = 'rgba(28, 56, 66, 0.78)';
    ctx.textBaseline = 'middle';
    drawTrackedText(
      ctx,
      '一滴之中，见山海。',
      cfg.centerX,
      cfg.sloganY + sloganDrift,
      Math.round(cfg.sloganSize * 0.24),
      'center'
    );
    ctx.restore();
  }

  // 6) Ultra-restrained corner stillness signature (balanced editorial bookend)
  const metaIn = smoothstep(2.0, 2.9, localT);
  if (metaIn > 0.002) {
    ctx.save();
    ctx.globalAlpha = metaIn * 0.50;
    ctx.fillStyle = '#173a46';
    ctx.font = `400 ${Math.max(9.5, Math.round(L.unit * 0.014))}px ${FONTS.mono}`;
    ctx.textBaseline = 'middle';
    drawTrackedText(ctx, '00:18  ·  STILLNESS', cfg.centerX, h * (L.isPortrait ? 0.905 : 0.895), 2.5, 'center');
    ctx.restore();
  }
}
