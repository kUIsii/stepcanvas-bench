import { clamp, smooth, lerp, hash, sceneLabel, vignette, grain } from '../timeline.js';
import { drawDrop } from './condense.js';
import { backgroundFor } from '../backgrounds.js';

function fallBackground(ctx, l) {
  const { w, h } = l;
  const bg = ctx.createLinearGradient(0, 0, w * .7, h);
  bg.addColorStop(0, '#e4ecec');
  bg.addColorStop(.48, '#d7e4e6');
  bg.addColorStop(1, '#a1bbc1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const far = ctx.createLinearGradient(0, 0, w, 0);
  far.addColorStop(0, 'rgba(78,118,121,.11)');
  far.addColorStop(.38, 'rgba(218,234,233,0)');
  far.addColorStop(1, 'rgba(246,250,239,.6)');
  ctx.fillStyle = far;
  ctx.fillRect(0, 0, w, h);

  // Wide, soft-edged shafts of morning light, not a particle effect.
  for (let i = 0; i < 3; i++) {
    const shift = i * w * .2;
    const shaft = ctx.createLinearGradient(w * .59 + shift, 0, w * .7 + shift, 0);
    shaft.addColorStop(0, 'rgba(255,253,231,0)');
    shaft.addColorStop(.38, `rgba(255,253,231,${.14 + i * .035})`);
    shaft.addColorStop(.68, `rgba(255,253,231,${.14 + i * .035})`);
    shaft.addColorStop(1, 'rgba(255,253,231,0)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(w * .59 + shift, -h * .2);
    ctx.lineTo(w * .7 + shift, -h * .2);
    ctx.lineTo(w * .19 + shift, h * 1.2);
    ctx.lineTo(w * .01 + shift, h * 1.2);
    ctx.closePath();
    ctx.fill();
  }
}

export function renderFall(ctx, t, l) {
  const { w, h, portrait, fall } = l;
  const u = t - 4.5;
  const p = clamp(u / 4.5);
  const travel = p ** 1.48;
  ctx.drawImage(backgroundFor('fall', l, fallBackground), 0, 0);

  for (let i = 0; i < 37; i++) {
    const x = hash(i * 5.1 + 7) * w;
    const baseY = hash(i * 2.4 + 4) * h;
    const y = (baseY + travel * h * (.2 + hash(i) * .5)) % (h * 1.16) - h * .08;
    const r = .5 + hash(i + 11) * l.unit * .0021;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,241,${.12 + hash(i * 2.7) * .4})`;
    ctx.fill();
  }

  const x = fall.x + Math.sin(p * Math.PI * 1.25) * w * (portrait ? .055 : .032);
  const y = lerp(fall.top, fall.bottom, travel);
  const r = l.unit * (portrait ? .045 : .039);
  const oscillation = Math.sin(u * 10.5) * Math.exp(-u * .5);
  const ry = r * (1.15 + smooth(0, 1.2, u) * .25 + oscillation * .13);
  const rx = r * (.68 - oscillation * .095);

  // Restrained lens trails: separated exposures, never a neon motion streak.
  for (let i = 4; i >= 1; i--) {
    const oldP = clamp(p - i * .0075);
    const oldY = lerp(fall.top, fall.bottom, oldP ** 1.48);
    if (y - oldY < 3) continue;
    drawDrop(ctx, x, oldY, rx * (1 - i * .04), ry * 1.025, u, .018 * (5 - i));
  }

  // A few satellite droplets at the instant of surface-tension release.
  if (u < 1.2) {
    for (let i = 0; i < 3; i++) {
      const su = clamp((u - i * .045) / 1.2);
      const sx = fall.x + (hash(i + 91) - .5) * r * 2.2;
      const sy = fall.top - r * (1.1 + i * .9) + su ** 1.5 * h * .13;
      drawDrop(ctx, sx, sy, r * (.065 + i * .017), r * (.09 + i * .02), i, (1 - su) * .62);
    }
  }
  ctx.save();
  ctx.shadowColor = 'rgba(31,74,83,.13)';
  ctx.shadowBlur = r * .8;
  ctx.shadowOffsetY = r * .2;
  drawDrop(ctx, x, y, rx, ry, u, smooth(4.5, 4.58, t));
  ctx.restore();

  // A disappearing filament at the point of detachment.
  if (u < .23) {
    ctx.beginPath();
    ctx.moveTo(fall.x, fall.top - r * 2.8);
    ctx.quadraticCurveTo(fall.x + 1, fall.top - r * 1.5, x, y - ry);
    ctx.strokeStyle = `rgba(237,249,246,${(1 - u / .23) * .7})`;
    ctx.lineWidth = .8;
    ctx.stroke();
  }

  sceneLabel(ctx, '02', '坠落', 'FALL', w * (portrait ? .1 : .075), h * (portrait ? .68 : .65), smooth(4.68, 5.18, t) * (1 - smooth(8.65, 9, t)), portrait);
  ctx.save();
  ctx.fillStyle = 'rgba(41,75,83,.57)';
  ctx.font = `${portrait ? 9 : 10}px Arial, sans-serif`;
  ctx.fillText('A MOMENT BETWEEN TWO WORLDS', w * (portrait ? .1 : .075), h * (portrait ? .68 : .65) + (portrait ? 81 : 90));
  ctx.restore();
  vignette(ctx, w, h, .1);
  grain(ctx, w, h, t, .024);
}
