import {
  clamp,
  lerp,
  invLerp,
  smoothstep,
  easeInOutCubic,
  easeOutCubic,
  easeInQuad,
  easeOutQuad,
  createRng,
  buildFreeDropPath,
  shadeWaterDrop,
  strokeWaterDropRim,
  drawSceneCaption,
  getCaptionEnvelope,
} from '../timeline.js';
import { drawMorningAtmosphere, drawHeroPineBranch, getCondenseDropState } from './condense.js';

export function renderFall(ctx, L, globalT) {
  const localT = clamp(globalT - 4.5, 0, 4.5);
  const u = localT / 4.5;
  const w = L.w;
  const h = L.h;
  const cfg = L.fall;

  const handoff = getCondenseDropState(L, 4.5);

  const chase = easeInOutCubic(u);
  const darkenMix = smoothstep(0.18, 0.94, u);
  const parallaxScroll = chase * h * (L.isPortrait ? 1.85 : 1.45);

  // 1) Sky-to-lake evolving mist atmosphere
  drawMorningAtmosphere(ctx, L, globalT, {
    shiftY: -parallaxScroll * 0.45,
    darkenMix,
    shaftOpacity: lerp(0.95, 0.56, smoothstep(0.5, 1.0, u)),
  });

  // 2) Sweeping volumetric light shafts passing diagonally in parallax
  const beamCross = Math.exp(-Math.pow((localT - 1.72) / 0.68, 2));
  ctx.save();
  const extraShafts = [
    { base: 0.30, width: L.isPortrait ? 0.28 : 0.22, alpha: 0.19, speed: 0.65 },
    { base: 0.62, width: L.isPortrait ? 0.18 : 0.14, alpha: 0.11, speed: 0.92 },
  ];
  for (let i = 0; i < extraShafts.length; i++) {
    const sh = extraShafts[i];
    ctx.save();
    const sy = -h * 0.35 + (1 - u) * h * 0.38 * sh.speed;
    ctx.translate(w * sh.base, sy);
    ctx.rotate(cfg.shaftAngle);
    const bw = w * sh.width;
    const bh = Math.hypot(w, h) * 1.8;
    const sg = ctx.createLinearGradient(0, 0, bw, 0);
    sg.addColorStop(0.0, 'rgba(255, 254, 248, 0)');
    sg.addColorStop(0.45, `rgba(250, 252, 250, ${sh.alpha * lerp(1.0, 0.45, darkenMix) * (1 + beamCross * 0.45)})`);
    sg.addColorStop(1.0, 'rgba(255, 254, 248, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, bw, bh);
    ctx.restore();
  }
  ctx.restore();

  // 3) Soft atmospheric depth bokeh flares drifting vertically (replaces stiff bar-lines!)
  const bokehRng = createRng(L.isPortrait ? 13097 : 61209);
  const speedFactor = smoothstep(0.0, 0.30, u) * (1 - smoothstep(0.84, 1.0, u) * 0.4);
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const bx = bokehRng() * w;
    const depth = 0.38 + bokehRng() * 0.85;
    const rawY = (bokehRng() * h * 1.65 - parallaxScroll * depth) % (h * 1.5);
    const by = rawY < -h * 0.25 ? rawY + h * 1.5 : rawY;
    const rx = L.unit * (0.018 + bokehRng() * 0.044) * (0.7 + depth * 0.3);
    const ry = rx * lerp(1.15, 2.35, speedFactor * 0.65); // Gently motion-stretched soft bokeh orb
    const ba = (0.045 + bokehRng() * 0.085) * lerp(1.0, 0.50, darkenMix);

    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(1, ry / rx);
    const rg = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    rg.addColorStop(0.0, `rgba(250, 252, 252, ${ba * 0.78})`);
    rg.addColorStop(0.70, `rgba(232, 244, 246, ${ba * 0.32})`);
    rg.addColorStop(1.0, 'rgba(232, 244, 246, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 4) Recoiling pine branch exiting smoothly off top of frame (0..1.45s)
  if (localT < 1.55) {
    const exitFrac = easeInQuad(invLerp(0.0, 1.25, localT));
    const exitY = -exitFrac * h * (L.isPortrait ? 0.52 : 0.62);
    const recoil = -Math.exp(-localT * 5.2) * Math.sin(localT * 18.0) * L.unit * 0.026;
    const matchZoom = lerp(handoff.camZoom, 1.0, easeOutCubic(invLerp(0.0, 0.85, localT)));

    ctx.save();
    ctx.translate(L.condense.zoomOriginX, L.condense.zoomOriginY);
    ctx.scale(matchZoom, matchZoom);
    ctx.translate(-L.condense.zoomOriginX, -L.condense.zoomOriginY);
    ctx.translate(0, exitY);

    drawHeroPineBranch(ctx, L, {
      tipOffsetY: lerp(handoff.tipOffsetY, 0, easeOutCubic(invLerp(0.0, 0.45, localT))) + recoil,
      microSway: handoff.tipSway * (1 - exitFrac),
      detailAlpha: 1 - smoothstep(0.75, 1.45, localT),
      t: globalT,
      dropProgress: 1,
    });

    if (localT < 0.36) {
      const snap = invLerp(0.0, 0.36, localT);
      const tipPtY = handoff.tipY + recoil;
      const threadLen = lerp(handoff.dropLen * 0.38, L.unit * 0.014, snap);
      ctx.save();
      ctx.globalAlpha = (1 - snap) * 0.82;
      ctx.strokeStyle = 'rgba(232, 244, 248, 0.84)';
      ctx.lineWidth = Math.max(0.8, L.unit * 0.004 * (1 - snap * 0.65));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(handoff.tipX, tipPtY);
      ctx.lineTo(handoff.tipX, tipPtY + threadLen);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // 5) Approaching deep calm lake horizon rising softly into lower frame (u = 0.58..1.0)
  const lakeReveal = smoothstep(0.58, 1.0, u);
  const lakeSurfaceY = lerp(h * 1.18, cfg.impactY, easeOutCubic(invLerp(0.58, 1.0, u)));

  if (lakeReveal > 0.001) {
    const waterGrad = ctx.createLinearGradient(0, lakeSurfaceY, 0, h);
    waterGrad.addColorStop(0.0, '#1e4b59');
    waterGrad.addColorStop(0.32, '#173a46');
    waterGrad.addColorStop(1.0, '#0d2229');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, lakeSurfaceY, w, h - lakeSurfaceY + 2);

    // Wide feathered atmospheric horizon mist transition (zero sharp laser seam!)
    const horizGrad = ctx.createLinearGradient(0, lakeSurfaceY - h * 0.14, 0, lakeSurfaceY + h * 0.06);
    horizGrad.addColorStop(0.0, 'rgba(182, 210, 218, 0)');
    horizGrad.addColorStop(0.68, `rgba(146, 184, 194, ${0.18 * lakeReveal})`);
    horizGrad.addColorStop(1.0, 'rgba(23, 58, 70, 0)');
    ctx.fillStyle = horizGrad;
    ctx.fillRect(0, lakeSurfaceY - h * 0.14, w, h * 0.20);
  }

  // 6) Hero falling drop position & Rayleigh-Lamb fluid oscillation physics
  const dropX = lerp(cfg.startX, cfg.endX, easeInOutCubic(u));
  const matchStartY = handoff.bellyY;
  let dropY;
  if (u < 0.72) {
    const k = u / 0.72;
    dropY = lerp(matchStartY, cfg.midDropY, easeOutQuad(k) * 0.65 + k * 0.35);
  } else {
    const k = (u - 0.72) / 0.28;
    dropY = lerp(cfg.midDropY, cfg.impactY - cfg.dropR * 0.12, easeInQuad(k) * 0.78 + k * 0.22);
  }

  const matchRadius = lerp(handoff.halfW, cfg.dropR, easeOutCubic(invLerp(0.0, 0.22, u)));

  const wobbleDecay = Math.exp(-localT * 1.15);
  const mode2 = Math.cos(localT * 8.6) * 0.20 * wobbleDecay + Math.sin(localT * 5.2) * 0.045;
  const aeroDrag = smoothstep(0.32, 0.96, u);
  const rx = matchRadius * (1 - mode2 + aeroDrag * 0.08);
  const ry = matchRadius * (1 + mode2 * 1.06 + aeroDrag * 0.16);
  const topTaper = lerp(0.56, 0.36, smoothstep(0.0, 0.45, u)) + aeroDrag * 0.08;
  const bottomFlatten = aeroDrag * 0.24;
  const skewX = Math.sin(localT * 2.6) * rx * 0.02;

  // Faint mirrored drop reflection glinting on approaching lake surface
  if (lakeReveal > 0.15) {
    const distToWater = Math.max(0, lakeSurfaceY - dropY);
    const reflAlpha = clamp(1 - distToWater / (h * 0.42)) * 0.32 * lakeReveal;
    if (reflAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = reflAlpha;
      const ryRefl = lakeSurfaceY + distToWater * 0.38;
      const rg = ctx.createRadialGradient(dropX, ryRefl, rx * 0.1, dropX, ryRefl, rx * 1.6);
      rg.addColorStop(0.0, 'rgba(232, 246, 250, 0.85)');
      rg.addColorStop(0.5, 'rgba(130, 186, 196, 0.32)');
      rg.addColorStop(1.0, 'rgba(23, 58, 70, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(dropX, ryRefl, rx * 1.4, ry * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 7) Subtle motion-blur ghost wake trailing gracefully behind hero drop
  const trailStrength = smoothstep(0.06, 0.28, u);
  for (let g = 4; g >= 1; g--) {
    const stepOff = g * ry * lerp(0.28, 0.56, u);
    const ga = trailStrength * (0.14 - g * 0.026);
    if (ga <= 0.005) continue;
    ctx.save();
    ctx.globalAlpha = ga;
    buildFreeDropPath(ctx, dropX, dropY - stepOff, rx * (1 - g * 0.07), ry * (1 + g * 0.12), topTaper + 0.14, 0, 0);
    const tg = ctx.createLinearGradient(dropX, dropY - stepOff - ry, dropX, dropY - stepOff + ry);
    tg.addColorStop(0.0, 'rgba(232, 244, 248, 0)');
    tg.addColorStop(0.65, 'rgba(244, 250, 252, 0.58)');
    tg.addColorStop(1.0, 'rgba(255, 255, 255, 0.12)');
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.restore();
  }

  // 8) Trailing crystal satellite micro-droplets born at pinch-off
  const satellites = [
    { delay: 0.0, lagFactor: 1.65, size: 0.22, driftX: -0.36, phase: 0.4 },
    { delay: 0.08, lagFactor: 2.38, size: 0.135, driftX: 0.30, phase: 1.8 },
    { delay: 0.14, lagFactor: 3.02, size: 0.09, driftX: -0.15, phase: 3.1 },
  ];
  for (const sat of satellites) {
    const st = localT - sat.delay;
    if (st < 0 || u > 0.94) continue;
    const lagY = ry * (1.88 + st * sat.lagFactor * 1.38) + Math.pow(st, 1.35) * L.unit * 0.026;
    const sx = dropX + Math.sin(localT * 2.2 + sat.phase) * rx * 0.14 + sat.driftX * rx * clamp(st * 1.4, 0, 1.8);
    const sy = dropY - lagY;
    if (sy < -40 || sy > h + 40) continue;
    const sr = matchRadius * sat.size * (1 - smoothstep(0.75, 0.94, u) * 0.35);
    const satWob = Math.sin(localT * 11.0 + sat.phase) * 0.12;
    const srx = sr * (1 - satWob);
    const sry = sr * (1 + satWob);

    // Subtle soft tapered wake behind satellite bead
    const wsg = ctx.createLinearGradient(sx, sy - sry * 3.8, sx, sy);
    wsg.addColorStop(0.0, 'rgba(244, 250, 252, 0)');
    wsg.addColorStop(1.0, 'rgba(244, 250, 252, 0.26)');
    ctx.strokeStyle = wsg;
    ctx.lineWidth = Math.max(0.8, srx * 0.9);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy - sry * 3.8);
    ctx.lineTo(sx, sy);
    ctx.stroke();

    buildFreeDropPath(ctx, sx, sy, srx, sry, 0.28, 0.04, 0);
    shadeWaterDrop(ctx, { x: sx - srx * 1.5, y: sy - sry * 1.5, w: srx * 3, h: sry * 3 }, {
      cx: sx,
      cy: sy,
      rx: srx,
      ry: sry,
      invertDark: 0.48,
      sunGlow: 1.0 + beamCross * 0.15,
      showNeedleInside: false,
    });
    buildFreeDropPath(ctx, sx, sy, srx, sry, 0.28, 0.04, 0);
    strokeWaterDropRim(ctx, Math.max(0.6, sr / 10), 0.72);
  }

  // 9) Luminous sunbeam optical halo when crossing main morning shaft (~t=6.2s)
  if (beamCross > 0.02) {
    const haloR = Math.max(rx, ry) * 3.4;
    const hg = ctx.createRadialGradient(dropX - rx * 0.2, dropY - ry * 0.15, rx * 0.2, dropX, dropY, haloR);
    hg.addColorStop(0.0, `rgba(255, 254, 248, ${0.46 * beamCross})`);
    hg.addColorStop(0.45, `rgba(222, 240, 245, ${0.18 * beamCross})`);
    hg.addColorStop(1.0, 'rgba(222, 240, 245, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(dropX, dropY, haloR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 10) Hero falling crystal waterdrop
  buildFreeDropPath(ctx, dropX, dropY, rx, ry, topTaper, bottomFlatten, skewX);
  shadeWaterDrop(
    ctx,
    { x: dropX - rx * 1.4, y: dropY - ry * 1.4, w: rx * 2.8, h: ry * 2.8 },
    {
      cx: dropX,
      cy: dropY,
      rx,
      ry,
      invertDark: lerp(0.50, 0.78, darkenMix),
      sunGlow: 0.98 + beamCross * 0.18,
      horizonShift: lerp(-0.08, 0.30, u),
      showNeedleInside: u < 0.36,
    }
  );
  buildFreeDropPath(ctx, dropX, dropY, rx, ry, topTaper, bottomFlatten, skewX);
  strokeWaterDropRim(ctx, L.unit / 720, 0.80);

  // 11) Minimalist caption: 02 / 坠落
  const env = getCaptionEnvelope(localT);
  const useLightText = darkenMix > 0.34;
  drawSceneCaption(ctx, {
    index: '02',
    label: '坠落',
    en: 'FALL',
    x: cfg.captionX,
    y: cfg.captionY,
    align: cfg.captionAlign,
    opacity: env.opacity,
    driftY: env.driftY,
    lightText: useLightText,
    scale: L.isPortrait ? 0.96 : 1.0,
  });
}
