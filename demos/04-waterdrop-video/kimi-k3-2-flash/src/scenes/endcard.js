import { clamp, lerp, smoothstep, easeOutQuart, easeOutExpo, easeInOutCubic, remap } from '../timeline.js';
import { drawTrackedText } from '../visuals.js';

function drawEmblem(ctx, cx, cy, R, t, layout) {
  const local = Math.max(0, t - 13.5);
  const morph = easeInOutCubic(remap(local, 0, 1.25));
  const ink = '#173a46';
  ctx.save();
  ctx.lineCap = 'round';

  // Clean concentric hairlines; a single disciplined open arc on the outer seal.
  const radii = [1.0, 0.76, 0.53];
  for (let i = 0; i < radii.length; i++) {
    const reveal = easeOutQuart(remap(local, i * 0.11, 0.95 + i * 0.11));
    const rr = R * radii[i] * reveal;
    if (rr < 0.5) continue;
    const ry = rr * lerp(0.66 + i * 0.06, 1, morph);
    const yOffset = (1 - morph) * (i - 1) * 6 * layout.S;
    ctx.strokeStyle = ink;
    ctx.globalAlpha = lerp(0.92, 0.56, i / 3) * smoothstep(0, 0.25, local);
    ctx.lineWidth = (i === 0 ? 1.4 : 1.0) * layout.S;

    if (i === 0) {
      const start = -Math.PI * 0.34 + (1 - morph) * 0.45;
      const span = Math.PI * 2 * lerp(0.32, 0.925, easeOutExpo(remap(local, 0.1, 1.35)));
      ctx.beginPath();
      ctx.ellipse(cx, cy + yOffset, rr, ry, 0, start, start + span);
      ctx.stroke();
      // Tiny signature dew-point dot poised in the outer opening.
      const dotAngle = start + span + 0.075 * morph;
      const dx = cx + Math.cos(dotAngle) * rr;
      const dy = cy + yOffset + Math.sin(dotAngle) * ry;
      ctx.globalAlpha = smoothstep(0.6, 1.4, local);
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(dx, dy, 2.1 * layout.S, 0, Math.PI * 2);
      ctx.fill();
    } else if (i === 1) {
      ctx.beginPath();
      ctx.ellipse(cx, cy + yOffset, rr, ry, 0, Math.PI * 0.06, Math.PI * 1.94);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, cy + yOffset, rr, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Central drop: minimal solid teardrop with an ivory specular cut.
  const dropReveal = easeOutQuart(remap(local, 0.3, 1.15));
  const dr = R * 0.13 * dropReveal;
  if (dr > 0.2) {
    ctx.globalAlpha = 1;
    const dy = cy + R * 0.015 * (1 - morph);
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(cx, dy - dr * 1.42);
    ctx.bezierCurveTo(cx + dr * 0.72, dy - dr * 0.58, cx + dr * 1.05, dy - dr * 0.05, cx + dr, dy + dr * 0.32);
    ctx.bezierCurveTo(cx + dr * 0.92, dy + dr * 1.05, cx - dr * 0.92, dy + dr * 1.05, cx - dr, dy + dr * 0.32);
    ctx.bezierCurveTo(cx - dr * 1.05, dy - dr * 0.05, cx - dr * 0.72, dy - dr * 0.58, cx, dy - dr * 1.42);
    ctx.fill();
    ctx.fillStyle = 'rgba(246, 243, 235, 0.92)';
    ctx.beginPath();
    ctx.arc(cx - dr * 0.32, dy + dr * 0.02, dr * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function revealText(ctx, text, x, baseline, fontPx, tracking, reveal, color, family, weight = 400) {
  const r = easeOutQuart(reveal);
  if (r <= 0.001) return;
  ctx.save();
  ctx.font = `${weight} ${fontPx.toFixed(1)}px ${family}`;
  ctx.fillStyle = color;
  ctx.globalAlpha = smoothstep(0, 0.55, r);
  const shift = (1 - r) * fontPx * 0.42;
  ctx.beginPath();
  ctx.rect(x - 900, baseline - fontPx * 1.15, 1800, fontPx * 1.45);
  ctx.clip();
  drawTrackedText(ctx, text, x, baseline + shift, tracking * lerp(1.75, 1, r), 'center');
  ctx.restore();
}

export function renderEndcard(ctx, t, layout, alpha = 1) {
  const { w, h, S, portrait } = layout;
  const local = Math.max(0, t - 13.5);
  ctx.save();
  ctx.globalAlpha *= alpha;

  // Ivory archival paper with soft breathing morning illumination.
  const paper = ctx.createLinearGradient(0, 0, w, h);
  paper.addColorStop(0, '#f7f5ef');
  paper.addColorStop(0.52, '#f2efe7');
  paper.addColorStop(1, '#e7e6df');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);

  const haloPulse = 0.95 + Math.sin(t * 1.3) * 0.025;
  const halo = ctx.createRadialGradient(w * 0.48, h * 0.36, 0, w * 0.5, h * 0.4, Math.max(w, h) * 0.52 * haloPulse);
  halo.addColorStop(0, 'rgba(255, 255, 252, 0.92)');
  halo.addColorStop(0.55, 'rgba(255, 253, 245, 0.38)');
  halo.addColorStop(1, 'rgba(215, 226, 225, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Hairline framing marks, barely visible.
  const frameAlpha = 0.16 * smoothstep(0.7, 1.8, local);
  ctx.strokeStyle = `rgba(23, 58, 70, ${frameAlpha})`;
  ctx.lineWidth = 1;
  const m = portrait ? w * 0.065 : w * 0.04;
  const my = portrait ? h * 0.04 : h * 0.055;
  ctx.beginPath();
  ctx.moveTo(m, my + 14); ctx.lineTo(m, my); ctx.lineTo(m + 14, my);
  ctx.moveTo(w - m - 14, my); ctx.lineTo(w - m, my); ctx.lineTo(w - m, my + 14);
  ctx.stroke();

  const logoY = portrait ? h * 0.322 : h * 0.34;
  const R = portrait ? Math.min(w * 0.132, 98) : Math.min(h * 0.106, 78);
  drawEmblem(ctx, w * 0.5, logoY, R, t, layout);

  const serif = '"Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif';
  const latin = '"Didot", "Bodoni MT", "Times New Roman", serif';
  const sans = '"PingFang SC", "Microsoft YaHei", sans-serif';

  revealText(ctx, '露生', w * 0.5, logoY + R + (portrait ? 118 : 106) * (S ** 0.35), (portrait ? 60 : 54) * (S ** 0.4), 16 * (S ** 0.5), remap(local, 0.45, 1.55), '#173a46', serif, 400);
  revealText(ctx, 'DEWBORN', w * 0.5, logoY + R + (portrait ? 166 : 149) * (S ** 0.35), (portrait ? 16 : 15) * (S ** 0.5), 7.5 * (S ** 0.5), remap(local, 0.65, 1.75), '#2c5963', latin, 400);

  // Restrained divider line drawing from center outward.
  const lineP = easeOutQuart(remap(local, 0.85, 1.85));
  const lineY = logoY + R + (portrait ? 198 : 180) * (S ** 0.35);
  ctx.strokeStyle = 'rgba(23, 58, 70, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 24 * S * lineP, lineY);
  ctx.lineTo(w * 0.5 + 24 * S * lineP, lineY);
  ctx.stroke();

  revealText(ctx, '一滴之中，见山海。', w * 0.5, logoY + R + (portrait ? 244 : 221) * (S ** 0.35), (portrait ? 18 : 17) * (S ** 0.45), 5.2 * (S ** 0.5), remap(local, 1.0, 2.1), '#315c66', serif, 400);

  // Small quiet edition note at foot, anchors vertical frame without competing.
  ctx.save();
  ctx.globalAlpha = 0.34 * smoothstep(1.4, 2.4, local);
  ctx.fillStyle = '#315c66';
  ctx.font = `400 ${Math.round(9 * S)}px "Helvetica Neue", Arial, sans-serif`;
  drawTrackedText(ctx, 'DEWBORN  ·  ORIGIN OF STILLNESS', w * 0.5, h * (portrait ? 0.92 : 0.925), 2.4 * S, 'center');
  ctx.restore();

  ctx.restore();
}
