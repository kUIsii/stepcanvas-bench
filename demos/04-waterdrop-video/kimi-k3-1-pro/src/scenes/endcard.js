import { clamp, smooth, lerp, easeOut, trackedText, grain } from '../timeline.js';
import { backgroundFor } from '../backgrounds.js';

function emblem(ctx, x, y, radius, u) {
  const settle = easeOut(clamp(u / 2.25));
  const start = radius * 2.9;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#42636a';
  for (let i = 0; i < 3; i++) {
    const r = lerp(start + i * radius * .26, radius * (.48 + i * .25), settle);
    const alpha = smooth(.03 + i * .09, .7 + i * .09, u) * (.68 - i * .1);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = i === 0 ? 1.1 : .72;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // A vertical axis turns the ripples into a quiet, geometric seal.
  ctx.globalAlpha = smooth(.75, 1.7, u) * .62;
  ctx.lineWidth = .7;
  ctx.beginPath();
  ctx.moveTo(0, -radius * .33);
  ctx.bezierCurveTo(-radius * .04, -radius * .19, -radius * .19, -.02 * radius, -radius * .18, radius * .1);
  ctx.bezierCurveTo(-radius * .17, radius * .29, radius * .17, radius * .29, radius * .18, radius * .1);
  ctx.bezierCurveTo(radius * .19, -.02 * radius, radius * .04, -radius * .19, 0, -radius * .33);
  ctx.stroke();
  ctx.restore();
}

function endcardBackground(ctx, l) {
  const { w, h } = l;
  const paper = ctx.createLinearGradient(0, 0, w, h);
  paper.addColorStop(0, '#f5f4ed');
  paper.addColorStop(.58, '#f0f1e9');
  paper.addColorStop(1, '#e7ece6');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);

  const light = ctx.createRadialGradient(w * .43, h * .3, 0, w * .43, h * .3, Math.max(w, h) * .65);
  light.addColorStop(0, 'rgba(255,255,248,.58)');
  light.addColorStop(1, 'rgba(255,255,248,0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
}

export function renderEndcard(ctx, t, l) {
  const u = t - 13.5;
  const { w, h, portrait, logo } = l;
  ctx.drawImage(backgroundFor('endcard', l, endcardBackground), 0, 0);

  const markY = portrait ? h * .32 : h * .31;
  const radius = l.unit * (portrait ? .13 : .09);
  emblem(ctx, logo.x, markY, radius, u);

  const reveal = smooth(.48, 1.45, u);
  const rise = (1 - easeOut(clamp(u / 1.7))) * 8;
  const ink = '#21454d';
  ctx.save();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  const brandY = portrait ? h * .535 : h * .59;
  ctx.globalAlpha = reveal;
  ctx.font = `${portrait ? 43 : 47}px "Songti SC", SimSun, serif`;
  trackedText(ctx, '露生', w / 2, brandY + rise, portrait ? 15 : 17, 'center');
  ctx.font = `${portrait ? 11 : 12}px "Helvetica Neue", Arial, sans-serif`;
  trackedText(ctx, 'DEWBORN', w / 2, brandY + (portrait ? 43 : 44) + rise, portrait ? 6 : 7, 'center');

  ctx.globalAlpha = smooth(1.05, 2, u) * .9;
  ctx.font = `${portrait ? 14 : 13}px "Songti SC", SimSun, serif`;
  trackedText(ctx, '一滴之中，见山海。', w / 2, brandY + (portrait ? 105 : 102) + rise, portrait ? 3.5 : 4, 'center');

  ctx.globalAlpha = smooth(1.35, 2.4, u) * .38;
  ctx.fillRect(w / 2 - 12, brandY + (portrait ? 137 : 134), 24, .6);
  ctx.font = `${portrait ? 7 : 8}px Arial, sans-serif`;
  trackedText(ctx, 'A DROP. AN OCEAN.', w / 2, h * (portrait ? .77 : .86), portrait ? 2.1 : 2.4, 'center');
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#466269';
  ctx.globalAlpha = smooth(.8, 1.8, u) * .55;
  ctx.font = `${portrait ? 8 : 9}px Arial, sans-serif`;
  trackedText(ctx, 'THE JOURNEY OF A DROP', w / 2, h * (portrait ? .11 : .13), portrait ? 2 : 2.4, 'center');
  ctx.restore();
  grain(ctx, w, h, t, .018);
}
