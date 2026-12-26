import { clamp, smooth, hash, easeOut, vignette, grain } from '../timeline.js';
import { drawDrop } from './condense.js';
import { backgroundFor } from '../backgrounds.js';

function waterBackground(ctx, l) {
  const { w, h, impact } = l;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#436d76');
  bg.addColorStop(.33, '#315d67');
  bg.addColorStop(.53, '#234e59');
  bg.addColorStop(1, '#102f3b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const halo = ctx.createRadialGradient(impact.x, impact.y, 0, impact.x, impact.y, w * .58);
  halo.addColorStop(0, 'rgba(146,186,188,.34)');
  halo.addColorStop(.27, 'rgba(83,135,144,.17)');
  halo.addColorStop(1, 'rgba(22,57,68,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // A soft pool of light dissolves into the lake instead of cutting a hard stripe.
  ctx.save();
  ctx.translate(w * .69, h * .05);
  ctx.rotate(.43);
  const beam = ctx.createLinearGradient(-w * .2, 0, w * .2, 0);
  beam.addColorStop(0, 'rgba(211,228,215,0)');
  beam.addColorStop(.5, 'rgba(211,228,215,.105)');
  beam.addColorStop(1, 'rgba(211,228,215,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(-w * .2, -h * .3, w * .4, h * 1.9);
  ctx.restore();

  // Soft horizontal refractions below the surface.
  for (let i = 0; i < 21; i++) {
    const y = impact.y + hash(i + 37) * (h - impact.y);
    const x = hash(i * 2.73 + 8) * w;
    const len = w * (.025 + hash(i + 18) * .12);
    ctx.beginPath();
    ctx.moveTo(x - len, y);
    ctx.bezierCurveTo(x - len * .4, y - 3, x + len * .4, y + 3, x + len, y);
    ctx.strokeStyle = `rgba(145,195,194,${.018 + hash(i + 5) * .055})`;
    ctx.lineWidth = .6 + hash(i) * 1.5;
    ctx.stroke();
  }
  // An elliptical sheen locates the surface without an artificial horizon rule.
  const sheen = ctx.createRadialGradient(impact.x, impact.y, 0, impact.x, impact.y, w * .36);
  sheen.addColorStop(0, 'rgba(171,204,203,.085)');
  sheen.addColorStop(1, 'rgba(171,204,203,0)');
  ctx.save();
  ctx.translate(impact.x, impact.y);
  ctx.scale(1, .3);
  ctx.translate(-impact.x, -impact.y);
  ctx.fillStyle = sheen;
  ctx.fillRect(0, impact.y - w * .12, w, w * .24);
  ctx.restore();
}

function crown(ctx, l, u) {
  const { impact, unit } = l;
  const age = clamp((u - .035) / .85);
  if (age <= 0 || age >= 1) return;
  const rise = Math.sin(age * Math.PI);
  const radius = unit * (.02 + easeOut(age) * .115);
  const height = unit * .105 * rise;
  ctx.save();
  ctx.translate(impact.x, impact.y);
  ctx.scale(1, .38);
  const basin = ctx.createRadialGradient(0, 0, radius * .08, 0, 0, radius);
  basin.addColorStop(0, 'rgba(5,33,43,.8)');
  basin.addColorStop(.57, 'rgba(46,98,109,.45)');
  basin.addColorStop(.83, 'rgba(175,217,214,.46)');
  basin.addColorStop(1, 'rgba(197,228,221,0)');
  ctx.fillStyle = basin;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  const upper = [];
  for (let i = 0; i <= 48; i++) {
    const p = i / 48;
    const x = impact.x + (p * 2 - 1) * radius;
    const profile = Math.sin(p * Math.PI) ** .7;
    const wave = .88 + Math.sin(p * Math.PI * 10 + .4) * .09 + Math.sin(p * Math.PI * 18) * .035;
    upper.push([x, impact.y - height * profile * wave]);
  }
  ctx.beginPath();
  ctx.moveTo(impact.x - radius, impact.y + 3);
  ctx.quadraticCurveTo(impact.x - radius, impact.y - height * .15, upper[0][0], upper[0][1]);
  for (let i = 0; i < upper.length - 1; i++) {
    const a = upper[i];
    const b = upper[i + 1];
    ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  ctx.quadraticCurveTo(impact.x + radius, impact.y - height * .08, impact.x + radius, impact.y + 3);
  ctx.quadraticCurveTo(impact.x, impact.y + unit * .022, impact.x - radius, impact.y + 3);
  ctx.closePath();
  const cg = ctx.createLinearGradient(0, impact.y - height, 0, impact.y + 10);
  cg.addColorStop(0, 'rgba(221,242,232,.63)');
  cg.addColorStop(.25, 'rgba(156,209,208,.3)');
  cg.addColorStop(1, 'rgba(53,119,131,.12)');
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = `rgba(222,241,230,${rise * .62})`;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // A second, dark inner lip makes the sheet of water transparent.
  ctx.beginPath();
  upper.forEach(([x, y], i) => i ? ctx.lineTo(x, y + unit * .006) : ctx.moveTo(x, y + unit * .006));
  ctx.strokeStyle = `rgba(15,62,76,${rise * .24})`;
  ctx.lineWidth = .7;
  ctx.stroke();
  ctx.restore();
}

function jet(ctx, l, u) {
  if (u < .16 || u > 1.45) return;
  const { impact, unit } = l;
  const p = clamp((u - .16) / 1.29);
  const height = unit * .155 * Math.sin(p * Math.PI) * (1 - p * .32);
  const width = unit * (.016 - p * .008);
  const y = impact.y - height;
  const wobble = Math.sin(p * 8) * unit * .003 * p;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(impact.x - width * 1.9, impact.y + 2);
  ctx.bezierCurveTo(impact.x - width * .5, impact.y - height * .28, impact.x - width * .45 + wobble, y + width, impact.x + wobble, y);
  ctx.bezierCurveTo(impact.x + width * .55 + wobble, y + width, impact.x + width * .6, impact.y - height * .3, impact.x + width * 1.9, impact.y + 2);
  ctx.closePath();
  const g = ctx.createLinearGradient(impact.x - width, 0, impact.x + width, 0);
  g.addColorStop(0, 'rgba(97,159,168,.25)');
  g.addColorStop(.38, 'rgba(217,239,228,.78)');
  g.addColorStop(.58, 'rgba(161,209,209,.54)');
  g.addColorStop(1, 'rgba(47,103,119,.18)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(203,233,223,.45)';
  ctx.lineWidth = .65;
  ctx.stroke();
  if (p > .6) drawDrop(ctx, impact.x, y - width * (p - .6) * 5, width * .52, width * .67, u, smooth(.6, .72, p));
  ctx.restore();
}

function splashBeads(ctx, l, u) {
  const { impact, unit } = l;
  if (u < .06 || u > 1.3) return;
  for (let i = 0; i < 14; i++) {
    const delay = .065 + hash(i + 40) * .12;
    const age = u - delay;
    if (age < 0) continue;
    const life = .56 + hash(i + 72) * .38;
    const p = clamp(age / life);
    if (p >= 1) continue;
    const direction = i % 2 ? 1 : -1;
    const distance = unit * (.055 + hash(i * 3.1) * .18);
    const x = impact.x + direction * distance * p;
    const height = unit * (.03 + hash(i + 16) * .105);
    const y = impact.y - Math.sin(p * Math.PI) * height - p * unit * .007;
    const r = unit * (.0016 + hash(i + 7) * .0034);
    drawDrop(ctx, x, y, r, r * 1.18, i, Math.sin(p * Math.PI) * .85);
  }
}

function ripples(ctx, l, u) {
  const { impact, w, unit } = l;
  for (let i = 0; i < 8; i++) {
    const age = u - .06 - i * (.12 + hash(i + 50) * .07);
    if (age <= 0) continue;
    const speed = l.portrait ? .103 : .073;
    const radius = unit * .025 + (age ** .86) * w * speed * (.87 + hash(i + 21) * .23);
    const flatten = (l.portrait ? .29 : .255) * (1 + smooth(.5, 4.5, u) * .14);
    const alpha = clamp(1 - age / 4.6) * (.33 - i * .017) * (.74 + hash(i + 6) * .3);
    ctx.save();
    ctx.translate(impact.x, impact.y + age * unit * .003);
    ctx.scale(1, flatten);
    ctx.beginPath();
    ctx.arc(0, 1.8 / flatten, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(3,29,39,${alpha * .6})`;
    ctx.lineWidth = (2.8 + i * .08) / flatten;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(172,213,211,${alpha * .52})`;
    ctx.lineWidth = 2.2 / flatten;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius, .08, Math.PI - .08);
    ctx.strokeStyle = `rgba(206,230,220,${alpha})`;
    ctx.lineWidth = 1.2 / flatten;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius, Math.PI + .15, Math.PI * 2 - .15);
    ctx.strokeStyle = `rgba(9,44,55,${alpha * .65})`;
    ctx.lineWidth = .9 / flatten;
    ctx.stroke();
    ctx.restore();
  }
  // The small impact lens remains after the crown has fallen.
  if (u < .8) {
    const a = 1 - u / .8;
    const g = ctx.createRadialGradient(impact.x, impact.y, 0, impact.x, impact.y, unit * .045);
    g.addColorStop(0, `rgba(241,249,230,${a * .86})`);
    g.addColorStop(.18, `rgba(198,229,219,${a * .3})`);
    g.addColorStop(1, 'rgba(185,220,216,0)');
    ctx.fillStyle = g;
    ctx.fillRect(impact.x - unit * .05, impact.y - unit * .05, unit * .1, unit * .1);
  }
}

export function renderImpact(ctx, t, l) {
  const u = t - 9;
  ctx.drawImage(backgroundFor('impact', l, waterBackground), 0, 0);
  ripples(ctx, l, u);
  crown(ctx, l, u);
  jet(ctx, l, u);
  splashBeads(ctx, l, u);
  if (u < .075) {
    const p = clamp(u / .075);
    drawDrop(ctx, l.impact.x, l.impact.y - l.unit * .045 * (1 - p), l.unit * .015, l.unit * .025, u, 1 - p);
  }
  ctx.save();
  ctx.fillStyle = '#dbe8e5';
  const x = l.w * (l.portrait ? .1 : .075);
  const y = l.h * (l.portrait ? .16 : .19);
  const alpha = smooth(9.25, 9.8, t);
  ctx.globalAlpha = alpha;
  ctx.font = `${l.portrait ? 9 : 10}px Arial, sans-serif`;
  ctx.fillText('03  /  RETURN', x, y);
  ctx.fillRect(x, y + 18, 27, 1);
  ctx.font = `${l.portrait ? 22 : 25}px "Songti SC", SimSun, serif`;
  ctx.fillText('归  海', x, y + (l.portrait ? 51 : 57));
  ctx.globalAlpha = alpha * .61;
  ctx.font = `${l.portrait ? 9 : 10}px Arial, sans-serif`;
  ctx.fillText('EVERY RETURN, A BEGINNING', x, y + (l.portrait ? 81 : 90));
  ctx.restore();
  vignette(ctx, l.w, l.h, .27);
  grain(ctx, l.w, l.h, t, .02);
}
