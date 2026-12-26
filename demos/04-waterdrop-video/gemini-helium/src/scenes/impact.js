import {
  clamp,
  lerp,
  invLerp,
  smoothstep,
  smootherstep,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuart,
  createRng,
  lerpColor,
  rgb,
  buildFreeDropPath,
  shadeWaterDrop,
  strokeWaterDropRim,
  drawSceneCaption,
  getCaptionEnvelope,
} from '../timeline.js';

// Deterministically seeded organic crown splash ribs & glossy spray beads
const CROWN_PTS = (() => {
  const rng = createRng(70941);
  const count = 16;
  const pts = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    pts.push({
      angle,
      heightVar: 0.70 + rng() * 0.52,
      widthVar: 0.88 + rng() * 0.24,
      hasTipDrop: rng() > 0.26,
      dropScale: 0.70 + rng() * 0.65,
    });
  }
  return pts;
})();

const SPRAY_DROPS = (() => {
  const rng = createRng(314159);
  const list = [];
  for (let i = 0; i < 14; i++) {
    const theta = (i / 14) * Math.PI * 2 + (rng() - 0.5) * 0.26;
    const speedR = 0.58 + rng() * 0.88;
    const vUp = 0.62 + rng() * 0.90;
    const r = 2.6 + rng() * 4.0;
    const birth = rng() * 0.08;
    list.push({ theta, speedR, vUp, r, birth });
  }
  return list;
})();

export function renderImpact(ctx, L, globalT) {
  const localT = clamp(globalT - 9.0, 0, 4.5);
  const u = localT / 4.5;
  const w = L.w;
  const h = L.h;
  const cfg = L.impact;
  const sc = cfg.scale;

  // Smooth elevation camera pull: grazing low view -> poetic high oblique view
  const elevate = easeInOutCubic(invLerp(0.16, 0.96, u));
  const cx = lerp(cfg.centerStartX, cfg.centerEndX, elevate);
  const cy = lerp(cfg.centerStartY, cfg.centerEndY, elevate);
  const ellipseRatio = lerp(0.28, 0.86, easeInOutCubic(invLerp(0.0, 1.0, u)));

  // Serene luminance breath in the final 0.95s preparing for ivory End Card
  const breathOut = smootherstep(3.52, 4.50, localT);

  // 1) Deep rich lake radial field (#173a46 core aesthetic)
  const waterDeep = lerpColor([11, 30, 38], [220, 229, 234], breathOut * 0.55);
  const waterMid = lerpColor([23, 58, 70], [214, 225, 232], breathOut * 0.62);
  const waterCore = lerpColor([42, 92, 106], [236, 241, 244], breathOut * 0.72);

  const lakeGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, h) * 0.72);
  lakeGrad.addColorStop(0.0, rgb(waterCore));
  lakeGrad.addColorStop(0.38, rgb(waterMid));
  lakeGrad.addColorStop(1.0, rgb(waterDeep));
  ctx.fillStyle = lakeGrad;
  ctx.fillRect(0, 0, w, h);

  // Distant atmospheric mist sky sitting cleanly BEHIND the water basin (ZERO stripe slicing through splash!)
  const horizonBehindY = lerp(cy - Math.min(h * 0.16, 128 * sc), -h * 0.35, elevate * 1.15);
  if (horizonBehindY > -h * 0.08 && breathOut < 0.95) {
    const skyAlpha = clamp(1 - elevate * 1.25) * (1 - breathOut);
    const skyG = ctx.createLinearGradient(0, 0, 0, Math.max(4, horizonBehindY + h * 0.12));
    skyG.addColorStop(0.0, `rgba(74, 106, 118, ${skyAlpha * 0.92})`);
    skyG.addColorStop(0.58, `rgba(42, 78, 90, ${skyAlpha * 0.72})`);
    skyG.addColorStop(1.0, 'rgba(23, 58, 70, 0)');
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, w, Math.max(4, horizonBehindY + h * 0.12));
  }

  // Broad silk-soft morning sheen reflected across upper lake surface
  const sheenX = cx + Math.sin(localT * 0.35) * w * 0.04;
  const sheenGrad = ctx.createRadialGradient(sheenX, cy - h * 0.18, 0, sheenX, cy - h * 0.02, Math.max(w, h) * 0.58);
  sheenGrad.addColorStop(0.0, `rgba(218, 238, 244, ${lerp(0.16, 0.24, breathOut)})`);
  sheenGrad.addColorStop(0.45, `rgba(116, 172, 184, ${0.06 * (1 - breathOut * 0.5)})`);
  sheenGrad.addColorStop(1.0, 'rgba(23, 58, 70, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, 0, w, h);

  // 2) Optical liquid concentric ripple bands (broad sinusoidal light/shadow slope relief!)
  // Replaces stiff thin wireframe lines with genuinely volumetric silk liquid waves!
  const rippleSpecs = [
    { birth: 0.00, speed: 0.94, amp: 1.00, width: 22, decay: 0.52 },
    { birth: 0.24, speed: 0.82, amp: 0.86, width: 18, decay: 0.56 },
    { birth: 0.56, speed: 0.71, amp: 0.74, width: 15, decay: 0.62 },
    { birth: 0.95, speed: 0.60, amp: 0.60, width: 12, decay: 0.68 },
    // Secondary Worthington detached bead kiss waves (~10.42s)
    { birth: 1.42, speed: 0.68, amp: 0.76, width: 16, decay: 0.62 },
    { birth: 1.72, speed: 0.56, amp: 0.56, width: 12, decay: 0.68 },
    { birth: 2.15, speed: 0.45, amp: 0.40, width: 10, decay: 0.74 },
  ];

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ellipseRatio);

  for (let i = 0; i < rippleSpecs.length; i++) {
    const rp = rippleSpecs[i];
    const age = localT - rp.birth;
    if (age <= 0) continue;

    const radius = Math.pow(age, 0.79) * cfg.maxRippleR * 0.44 * rp.speed;
    const strength = rp.amp * Math.exp(-age * rp.decay) * smoothstep(0.0, 0.14, age);
    if (strength <= 0.012 || radius <= 4) continue;

    const bandW = Math.max(4, rp.width * sc * lerp(0.75, 1.45, clamp(age / 3.5)));

    // Volumetric soft wave slope (trough shadow -> silver-aqua crest -> fade)
    const innerR = Math.max(1, radius - bandW * 1.45);
    const outerR = radius + bandW * 0.95;
    const wg = ctx.createRadialGradient(0, 0, innerR, 0, 0, outerR);
    const darkAlpha = strength * 0.34 * (1 - breathOut * 0.78);
    const crestColor = lerpColor([222, 242, 246], [23, 58, 70], breathOut * 0.65);
    const lightAlpha = strength * lerp(0.42, 0.24, breathOut);

    wg.addColorStop(0.0, 'rgba(8, 24, 32, 0)');
    wg.addColorStop(0.32, `rgba(6, 22, 30, ${darkAlpha})`);
    wg.addColorStop(0.62, rgb(crestColor, lightAlpha));
    wg.addColorStop(0.84, `rgba(148, 206, 218, ${lightAlpha * 0.28})`);
    wg.addColorStop(1.0, 'rgba(148, 206, 218, 0)');

    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    // Crisp hairline specular meniscus crest along upper-left & subtle lower-right rim
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = rgb(crestColor, strength * lerp(0.56, 0.30, breathOut));
    ctx.lineWidth = Math.max(0.8, 1.65 * sc * lerp(1.2, 0.75, clamp(age / 3.8)));
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius, Math.PI * 0.96, Math.PI * 1.56);
    ctx.strokeStyle = `rgba(255, 255, 255, ${strength * 0.62 * (1 - breathOut * 0.7)})`;
    ctx.lineWidth = Math.max(0.8, 1.2 * sc);
    ctx.stroke();
  }

  // 3) Soft feathered sub-surface caustic blooms (no crisp dash segments!)
  const causticAlpha = smoothstep(0.18, 0.78, localT) * (1 - smoothstep(3.5, 4.5, localT) * 0.8);
  if (causticAlpha > 0.008) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const frontR = lerp(34, cfg.maxRippleR * 0.86, easeOutQuart(invLerp(0.0, 4.5, localT)));
    const orbCount = 14;
    for (let i = 0; i < orbCount; i++) {
      const ang = (i / orbCount) * Math.PI * 2 + Math.sin(localT * 0.35 + i * 1.3) * 0.12;
      const ringFrac = 0.25 + ((i * 23) % 8) / 11;
      const rr = frontR * ringFrac;
      const bx = Math.cos(ang) * rr;
      const by = Math.sin(ang) * rr;
      const br = (28 + (i % 4) * 14) * sc;
      const a = causticAlpha * (0.095 - ringFrac * 0.04) * (0.72 + 0.28 * Math.sin(localT * 1.8 + i * 1.7));
      if (a <= 0.004) continue;

      const cg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      cg.addColorStop(0.0, `rgba(196, 238, 244, ${a})`);
      cg.addColorStop(0.52, `rgba(128, 198, 212, ${a * 0.45})`);
      cg.addColorStop(1.0, 'rgba(128, 198, 212, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  // 4) Entry flash & recessed dark crater cavity (0.00..0.62s)
  if (localT < 0.68) {
    const k = invLerp(0.0, 0.68, localT);
    const flash = Math.exp(-localT * 12.0);
    if (flash > 0.01) {
      const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 108 * sc);
      fg.addColorStop(0.0, `rgba(255, 255, 255, ${flash * 0.72})`);
      fg.addColorStop(0.42, `rgba(218, 242, 248, ${flash * 0.30})`);
      fg.addColorStop(1.0, 'rgba(218, 242, 248, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 112 * sc, 112 * sc * ellipseRatio, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const cavityR = lerp(12, 60, easeOutCubic(k)) * sc;
    const cavityAlpha = (1 - smoothstep(0.20, 0.64, localT)) * 0.72;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ellipseRatio);
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, cavityR);
    cg.addColorStop(0.0, `rgba(6, 18, 24, ${cavityAlpha})`);
    cg.addColorStop(0.68, `rgba(10, 30, 38, ${cavityAlpha * 0.72})`);
    cg.addColorStop(0.92, `rgba(208, 236, 244, ${cavityAlpha * 0.42})`);
    cg.addColorStop(1.0, 'rgba(208, 236, 244, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, cavityR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5) Translucent volumetric liquid Crown Splash cup anchored cleanly on the crater rim!
  if (localT > 0.02 && localT < 0.88) {
    const ck = invLerp(0.02, 0.86, localT);
    const crownEnv = smoothstep(0.0, 0.14, ck) * (1 - smoothstep(0.46, 1.0, ck));
    const baseR = lerp(24, 72, easeOutQuart(ck)) * sc;
    const flareR = baseR * lerp(1.12, 1.32, ck);
    const peakH = Math.sin(clamp(ck, 0, 1) * Math.PI * 0.90) * 54 * sc;

    ctx.save();
    ctx.translate(cx, cy);

    // Draw translucent curved cup bowl body uniting splash wall with water surface
    const backWallG = ctx.createLinearGradient(0, -peakH * 1.15, 0, baseR * ellipseRatio);
    backWallG.addColorStop(0.0, `rgba(226, 244, 248, ${0.34 * crownEnv})`);
    backWallG.addColorStop(0.55, `rgba(74, 134, 148, ${0.26 * crownEnv})`);
    backWallG.addColorStop(1.0, `rgba(16, 48, 60, ${0.18 * crownEnv})`);

    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const px = Math.cos(a) * flareR;
      const py = Math.sin(a) * flareR * ellipseRatio * 0.68 - peakH * (0.64 + 0.16 * Math.sin(a * 8));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = backWallG;
    ctx.fill();

    // Sculpted translucent crown petals anchored smoothly into water rim
    for (let pass = 0; pass < 2; pass++) {
      const isFront = pass === 1;
      for (const p of CROWN_PTS) {
        const isOnFront = Math.sin(p.angle) >= -0.05;
        if (isFront !== isOnFront) continue;

        const baseAngX = Math.cos(p.angle);
        const baseAngY = Math.sin(p.angle);
        const bx = baseAngX * baseR * p.widthVar;
        const by = baseAngY * baseR * ellipseRatio * 0.72;
        const tx = baseAngX * flareR * p.widthVar * 1.04;
        const ty = baseAngY * flareR * ellipseRatio * 0.72 - peakH * p.heightVar;
        const spread = (Math.PI / CROWN_PTS.length) * 0.92;
        const lx = Math.cos(p.angle - spread) * baseR * 0.98;
        const ly = Math.sin(p.angle - spread) * baseR * ellipseRatio * 0.72;
        const rx = Math.cos(p.angle + spread) * baseR * 0.98;
        const ry = Math.sin(p.angle + spread) * baseR * ellipseRatio * 0.72;

        const petalG = ctx.createLinearGradient(bx, by, tx, ty);
        petalG.addColorStop(0.0, 'rgba(32, 80, 94, 0)');
        petalG.addColorStop(0.55, `rgba(176, 222, 232, ${(isFront ? 0.28 : 0.16) * crownEnv})`);
        petalG.addColorStop(1.0, `rgba(248, 253, 255, ${(isFront ? 0.56 : 0.28) * crownEnv})`);

        ctx.fillStyle = petalG;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(bx * 0.96, by - peakH * 0.22, tx, ty);
        ctx.quadraticCurveTo(bx * 1.02, by - peakH * 0.22, rx, ry);
        ctx.closePath();
        ctx.fill();

        if (isFront && p.hasTipDrop) {
          const dr = Math.max(1.4, 2.8 * sc * p.dropScale * (1 - ck * 0.25));
          const dx = tx;
          const dy = ty - dr * 0.9;
          buildFreeDropPath(ctx, dx, dy, dr * 0.90, dr * 1.10, 0.18, 0, 0);
          shadeWaterDrop(ctx, { x: dx - dr * 1.4, y: dy - dr * 1.4, w: dr * 2.8, h: dr * 2.8 }, {
            cx: dx,
            cy: dy,
            rx: dr * 0.90,
            ry: dr * 1.10,
            invertDark: 0.44,
            sunGlow: 1.0,
            alpha: crownEnv,
          });
          buildFreeDropPath(ctx, dx, dy, dr * 0.90, dr * 1.10, 0.18, 0, 0);
          strokeWaterDropRim(ctx, sc * 0.5, 0.65 * crownEnv);
        }
      }
    }
    ctx.restore();
  }

  // 6) Glossy optical spray droplets arcing outward (oriented along velocity vector!)
  for (let i = 0; i < SPRAY_DROPS.length; i++) {
    const d = SPRAY_DROPS[i];
    const age = localT - d.birth;
    if (age <= 0 || age > 0.96) continue;

    const vx = Math.cos(d.theta) * 140 * d.speedR * sc;
    const vz = Math.sin(d.theta) * 140 * d.speedR * sc * ellipseRatio;
    const vy0 = -238 * d.vUp * sc;
    const grav = 560 * sc;
    const px = cx + vx * age;
    const py = cy + vz * age + vy0 * age + 0.5 * grav * age * age;
    if (py > cy + vz * age + 4) continue;

    const curVy = vy0 + grav * age;
    const moveAng = Math.atan2(curVy, vx) + Math.PI * 0.5;
    const alpha = smoothstep(0.0, 0.05, age) * (1 - smoothstep(0.65, 0.94, age));
    const dr = Math.max(1.4, d.r * sc * (1 - age * 0.22));

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(moveAng);
    buildFreeDropPath(ctx, 0, 0, dr * 0.86, dr * 1.18, 0.22, 0.04, 0);
    shadeWaterDrop(ctx, { x: -dr * 1.5, y: -dr * 1.5, w: dr * 3, h: dr * 3 }, {
      cx: 0,
      cy: 0,
      rx: dr * 0.86,
      ry: dr * 1.18,
      invertDark: 0.52,
      sunGlow: 1.0,
      alpha,
    });
    buildFreeDropPath(ctx, 0, 0, dr * 0.86, dr * 1.18, 0.22, 0.04, 0);
    strokeWaterDropRim(ctx, sc * 0.55, 0.68 * alpha);
    ctx.restore();
  }

  // 7) Worthington Jet — fluid sculpted rebounding column + surface mirror reflection!
  if (localT > 0.26 && localT < 1.72) {
    const jt = localT - 0.26;
    const riseProgress = clamp(jt / 1.15);
    const jetH = Math.max(0, Math.sin(riseProgress * Math.PI) * 126 * sc * (1 - riseProgress * 0.12));
    const baseW = lerp(22, 9.5, riseProgress) * sc;
    const colTopY = cy - jetH;

    if (jetH > 4) {
      // Soft watery reflection directly underneath column on calm lake surface
      ctx.save();
      ctx.globalAlpha = 0.26 * (1 - riseProgress * 0.5);
      const rg = ctx.createLinearGradient(cx, cy, cx, cy + jetH * 0.55);
      rg.addColorStop(0.0, 'rgba(218, 240, 246, 0.72)');
      rg.addColorStop(1.0, 'rgba(23, 58, 70, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(cx, cy + jetH * 0.16, baseW * 1.1, jetH * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Main fluid column with organic concave waist, curved meniscus base, and rounded liquid pearl bulb tip
      const footY = cy + 2 * sc;
      const footCurveY = cy + baseW * 0.85 * ellipseRatio + 4 * sc;
      const drawColumn = () => {
        ctx.beginPath();
        ctx.moveTo(cx - baseW * 1.72, footY);
        ctx.bezierCurveTo(cx - baseW * 0.68, cy - jetH * 0.20, cx - baseW * 0.30, cy - jetH * 0.64, cx - baseW * 0.28, colTopY + baseW * 0.42);
        // Swollen rounded pearl bulb cap
        ctx.bezierCurveTo(cx - baseW * 0.48, colTopY - baseW * 0.15, cx - baseW * 0.34, colTopY - baseW * 0.68, cx, colTopY - baseW * 0.68);
        ctx.bezierCurveTo(cx + baseW * 0.34, colTopY - baseW * 0.68, cx + baseW * 0.48, colTopY - baseW * 0.15, cx + baseW * 0.28, colTopY + baseW * 0.42);
        ctx.bezierCurveTo(cx + baseW * 0.30, cy - jetH * 0.64, cx + baseW * 0.68, cy - jetH * 0.20, cx + baseW * 1.72, footY);
        // Curved elliptical meniscus foot seamlessly uniting jet into lake water!
        ctx.quadraticCurveTo(cx, footCurveY, cx - baseW * 1.72, footY);
        ctx.closePath();
      };

      // Subtle glowing meniscus collar ring embracing the base of the rebounding jet
      ctx.save();
      ctx.translate(cx, cy + 2 * sc);
      ctx.scale(1, ellipseRatio);
      const collarG = ctx.createRadialGradient(0, 0, baseW * 0.3, 0, 0, baseW * 2.5);
      collarG.addColorStop(0.0, `rgba(220, 242, 248, ${0.42 * (1 - riseProgress * 0.4)})`);
      collarG.addColorStop(0.55, `rgba(116, 178, 192, ${0.20 * (1 - riseProgress * 0.4)})`);
      collarG.addColorStop(1.0, 'rgba(23, 58, 70, 0)');
      ctx.fillStyle = collarG;
      ctx.beginPath();
      ctx.arc(0, 0, baseW * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawColumn();
      ctx.save();
      ctx.clip();
      const colGrad = ctx.createLinearGradient(cx - baseW * 0.85, cy - jetH * 0.5, cx + baseW * 0.85, cy - jetH * 0.5);
      colGrad.addColorStop(0.0, 'rgba(246, 252, 254, 0.86)');
      colGrad.addColorStop(0.28, 'rgba(138, 192, 206, 0.60)');
      colGrad.addColorStop(0.62, 'rgba(24, 64, 76, 0.56)');
      colGrad.addColorStop(0.88, 'rgba(156, 208, 220, 0.52)');
      colGrad.addColorStop(1.0, 'rgba(232, 248, 250, 0.72)');
      ctx.fillStyle = colGrad;
      ctx.fillRect(cx - baseW * 2, colTopY - baseW, baseW * 4, jetH + baseW * 2.5);

      // Vertical base melt gradient fading the meniscus foot smoothly into lake depth (zero sharp line!)
      const meltG = ctx.createLinearGradient(0, cy - jetH * 0.24, 0, footCurveY + 2);
      meltG.addColorStop(0.0, 'rgba(23, 58, 70, 0)');
      meltG.addColorStop(0.65, 'rgba(24, 62, 74, 0.52)');
      meltG.addColorStop(1.0, 'rgba(23, 58, 70, 0.88)');
      ctx.fillStyle = meltG;
      ctx.fillRect(cx - baseW * 2, cy - jetH * 0.26, baseW * 4, jetH * 0.35 + baseW * 1.5);
      ctx.restore();

      // Delicate sunlit specular edge hugging left flank of rising jet
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.80)';
      ctx.lineWidth = Math.max(0.8, 1.4 * sc);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - baseW * 0.20, colTopY + baseW * 0.18);
      ctx.bezierCurveTo(cx - baseW * 0.26, cy - jetH * 0.62, cx - baseW * 0.56, cy - jetH * 0.26, cx - baseW * 1.05, cy - 4 * sc);
      ctx.stroke();

      // Thin subtle side rim (open bottom — NO horizontal bottom seam stroke!)
      ctx.strokeStyle = 'rgba(14, 42, 52, 0.30)';
      ctx.lineWidth = Math.max(0.7, 0.85 * sc);
      ctx.beginPath();
      ctx.moveTo(cx - baseW * 1.35, cy - 4 * sc);
      ctx.bezierCurveTo(cx - baseW * 0.58, cy - jetH * 0.22, cx - baseW * 0.30, cy - jetH * 0.64, cx - baseW * 0.28, colTopY + baseW * 0.42);
      ctx.bezierCurveTo(cx - baseW * 0.48, colTopY - baseW * 0.15, cx - baseW * 0.34, colTopY - baseW * 0.68, cx, colTopY - baseW * 0.68);
      ctx.bezierCurveTo(cx + baseW * 0.34, colTopY - baseW * 0.68, cx + baseW * 0.48, colTopY - baseW * 0.15, cx + baseW * 0.28, colTopY + baseW * 0.42);
      ctx.bezierCurveTo(cx + baseW * 0.30, cy - jetH * 0.64, cx + baseW * 0.58, cy - jetH * 0.22, cx + baseW * 1.35, cy - 4 * sc);
      ctx.stroke();
    }

    // Detached crystal bead hovering softly off peak before kissing water (~10.42s)
    if (localT > 0.62 && localT < 1.46) {
      const bt = invLerp(0.62, 1.44, localT);
      const peakY = cy - 148 * sc;
      const by = peakY + Math.pow(bt - 0.42, 2) * (cy - peakY) * 2.95;
      if (by <= cy) {
        const br = 8.4 * sc * (1 - bt * 0.10);
        const bwob = Math.sin(localT * 10.5) * 0.10;
        const rx = br * (1 - bwob);
        const ry = br * (1 + bwob);
        buildFreeDropPath(ctx, cx, by, rx, ry, 0.14, 0.04, 0);
        shadeWaterDrop(ctx, { x: cx - rx * 1.4, y: by - ry * 1.4, w: rx * 2.8, h: ry * 2.8 }, {
          cx,
          cy: by,
          rx,
          ry,
          invertDark: 0.62,
          sunGlow: 1.0,
          showNeedleInside: false,
        });
        buildFreeDropPath(ctx, cx, by, rx, ry, 0.14, 0.04, 0);
        strokeWaterDropRim(ctx, sc * 0.9, 0.80);
      }
    }
  }

  // 8) Minimalist caption: 03 / 归海 (crisp luminous readability on deep #173a46 water!)
  const env = getCaptionEnvelope(localT);
  drawSceneCaption(ctx, {
    index: '03',
    label: '归海',
    en: 'IMPACT & RIPPLE',
    x: cfg.captionX,
    y: cfg.captionY,
    align: cfg.captionAlign,
    opacity: env.opacity,
    driftY: env.driftY,
    lightText: breathOut < 0.42,
    scale: L.isPortrait ? 0.96 : 1.0,
  });
}
