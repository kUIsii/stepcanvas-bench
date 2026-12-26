import { smooth, hash, sceneLabel, vignette, grain, easeInOut } from '../timeline.js';
import { backgroundFor } from '../backgrounds.js';

function leaf(ctx, ax, ay, bx, by, width, color) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy);
  const nx = -dy / length;
  const ny = dx / length;
  const gradient = ctx.createLinearGradient(ax, ay, bx, by);
  gradient.addColorStop(0, '#2d4a40');
  gradient.addColorStop(.55, color);
  gradient.addColorStop(1, '#75907a');
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.bezierCurveTo(ax + dx * .38 + nx * width, ay + dy * .38 + ny * width,
    bx - dx * .14 + nx * width * .34, by - dy * .14 + ny * width * .34, bx, by);
  ctx.bezierCurveTo(bx - dx * .14 - nx * width * .34, by - dy * .14 - ny * width * .34,
    ax + dx * .32 - nx * width, ay + dy * .32 - ny * width, ax, ay);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(ax + dx * .52 + nx * width * .28, ay + dy * .52 + ny * width * .28, bx, by);
  ctx.strokeStyle = 'rgba(217,231,203,.42)';
  ctx.lineWidth = .55;
  ctx.stroke();
}

function branch(ctx, l) {
  const { w, h, tip } = l;
  const s = l.unit;
  const point = (x, y) => [tip.x + x * s, tip.y + y * s];
  const root = point(.69, -.57);
  const c1 = point(.56, -.43);
  const c2 = point(.16, -.23);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...root);
  ctx.bezierCurveTo(...c1, ...c2, tip.x, tip.y);
  ctx.strokeStyle = '#3a554b';
  ctx.lineWidth = s * .006;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(...root);
  ctx.bezierCurveTo(...c1, ...c2, tip.x, tip.y);
  ctx.strokeStyle = 'rgba(189,204,173,.65)';
  ctx.lineWidth = s * .0013;
  ctx.stroke();

  // The same physical needle length in both formats, with asymmetric phyllotaxis.
  for (let i = 0; i < 24; i++) {
    const p = .1 + i / 24 * .79;
    const q = 1 - p;
    const ax = q ** 3 * root[0] + 3 * q * q * p * c1[0] + 3 * q * p * p * c2[0] + p ** 3 * tip.x;
    const ay = q ** 3 * root[1] + 3 * q * q * p * c1[1] + 3 * q * p * p * c2[1] + p ** 3 * tip.y;
    const side = i % 2 ? 1 : -1;
    const length = s * (.06 + hash(i + 4) * .04) * (1 - p * .45);
    leaf(ctx, ax, ay, ax - length * (.18 + hash(i) * .38), ay + side * length * (.8 + hash(i + 19) * .2),
      s * (.0015 + hash(i + 15) * .0015), i % 3 ? '#42675a' : '#567a68');
  }

  // A hanging, lens-shaped leaf terminates in the wet point.
  const rootX = tip.x + s * .052;
  const rootY = tip.y - s * .18;
  leaf(ctx, rootX, rootY, tip.x, tip.y + 1, s * .006, '#4d7865');
  ctx.beginPath();
  ctx.moveTo(rootX, rootY);
  ctx.quadraticCurveTo(tip.x + s * .021, tip.y - s * .11, tip.x, tip.y + 1);
  ctx.strokeStyle = 'rgba(211,230,204,.48)';
  ctx.lineWidth = .7;
  ctx.stroke();
  ctx.restore();
}

export function drawDrop(ctx, x, y, rx, ry, phase = 0, opacity = 1, stretch = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= opacity;
  const sway = Math.sin(phase * 2.7) * .018;
  ctx.transform(1, 0, sway, 1, 0, 0);
  ctx.beginPath();
  ctx.moveTo(0, -ry * (1 + stretch));
  ctx.bezierCurveTo(rx * .2, -ry * .57, rx * 1.03, -ry * .31, rx, ry * .11);
  ctx.bezierCurveTo(rx * .96, ry * .69, rx * .53, ry, 0, ry);
  ctx.bezierCurveTo(-rx * .62, ry, -rx, ry * .64, -rx, ry * .08);
  ctx.bezierCurveTo(-rx * .98, -ry * .35, -rx * .19, -ry * .61, 0, -ry * (1 + stretch));
  ctx.closePath();
  const body = ctx.createLinearGradient(-rx * .4, -ry, rx * .35, ry);
  body.addColorStop(0, 'rgba(232,244,242,.93)');
  body.addColorStop(.28, 'rgba(200,223,224,.55)');
  body.addColorStop(.59, 'rgba(116,159,169,.54)');
  body.addColorStop(.82, 'rgba(38,87,99,.89)');
  body.addColorStop(.96, 'rgba(176,211,213,.95)');
  body.addColorStop(1, 'rgba(228,242,237,.97)');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  ctx.clip();

  // The inverted environment is a tiny, soft landscape inside the lens of water.
  const reflection = ctx.createRadialGradient(-rx * .16, ry * .47, 0, -rx * .1, ry * .4, rx * .9);
  reflection.addColorStop(0, 'rgba(20,66,64,.55)');
  reflection.addColorStop(.42, 'rgba(61,111,108,.15)');
  reflection.addColorStop(1, 'rgba(122,171,176,0)');
  ctx.fillStyle = reflection;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  ctx.save();
  ctx.translate(0, ry * .5);
  ctx.rotate(-.16);
  ctx.fillStyle = 'rgba(26,71,64,.36)';
  ctx.beginPath();
  ctx.ellipse(-rx * .12, 0, rx * .73, ry * .16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const windowLight = ctx.createRadialGradient(-rx * .3, -ry * .42, 0, -rx * .26, -ry * .35, rx * .82);
  windowLight.addColorStop(0, 'rgba(255,255,249,.93)');
  windowLight.addColorStop(.2, 'rgba(255,255,249,.55)');
  windowLight.addColorStop(.53, 'rgba(241,250,248,.12)');
  windowLight.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = windowLight;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  ctx.restore();

  ctx.strokeStyle = 'rgba(239,250,245,.69)';
  ctx.lineWidth = Math.max(.6, rx * .035);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-rx * .38, -ry * .54);
  ctx.bezierCurveTo(-rx * .93, -ry * .15, -rx * .85, ry * .53, -rx * .42, ry * .75);
  ctx.strokeStyle = 'rgba(255,255,250,.88)';
  ctx.lineWidth = Math.max(1, rx * .075);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-rx * .3, -ry * .42, rx * .115, ry * .22, -.55, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,252,.96)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(rx * .38, -ry * .27, rx * .06, ry * .115, -.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,252,.78)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(rx * .15, ry * .79, rx * .24, ry * .035, -.08, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(228,246,241,.72)';
  ctx.fill();
  ctx.restore();
}

function condenseBackground(ctx, l) {
  const { w, h, portrait } = l;
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#e7edeb');
  bg.addColorStop(.48, '#dce6e6');
  bg.addColorStop(1, '#9eb6b7');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * (portrait ? .12 : .26), h * .15, 0, w * .22, h * .13, w * .75);
  glow.addColorStop(0, 'rgba(255,253,233,.91)');
  glow.addColorStop(.28, 'rgba(249,250,236,.42)');
  glow.addColorStop(1, 'rgba(249,250,236,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Defocused foliage uses radial falloff, not an expensive full-screen blur.
  for (let i = 0; i < 19; i++) {
    const x = hash(i + 2) * w;
    const y = hash(i * 3.13 + 9) * h;
    const r = l.unit * (.025 + hash(i + 20) * .085);
    const bokeh = ctx.createRadialGradient(x, y, 0, x, y, r);
    bokeh.addColorStop(0, i % 3 ? 'rgba(104,142,133,.1)' : 'rgba(255,255,238,.24)');
    bokeh.addColorStop(.58, i % 3 ? 'rgba(104,142,133,.055)' : 'rgba(255,255,238,.12)');
    bokeh.addColorStop(1, 'rgba(255,255,238,0)');
    ctx.fillStyle = bokeh;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

export function renderCondense(ctx, t, l) {
  const { w, h, portrait, tip } = l;
  const p = t / 4.5;
  ctx.drawImage(backgroundFor('condense', l, condenseBackground), 0, 0);

  const zoom = 1 + easeInOut(p) * .034;
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.scale(zoom, zoom);
  ctx.translate(-tip.x, -tip.y);
  branch(ctx, l);
  const grow = .13 + .87 * smooth(.15, 3.8, t);
  const neck = smooth(3.45, 4.5, t) * .16;
  const r = l.unit * (portrait ? .063 : .057) * grow;
  const breathe = Math.sin(t * 5.1) * .012 * grow;
  const rx = r * (.77 - breathe - neck * .16);
  const ry = r * (1.05 + breathe + neck);
  const x = tip.x + Math.sin(t * 1.9) * l.unit * .0012 * grow;
  const y = tip.y + ry * (1 + neck) - 1;
  ctx.save();
  ctx.shadowColor = 'rgba(34,70,73,.15)';
  ctx.shadowBlur = l.unit * .018;
  ctx.shadowOffsetY = l.unit * .009;
  drawDrop(ctx, x, y, rx, ry, t, smooth(0, .5, t), neck);
  ctx.restore();
  // A microscopic companion dewdrop gives the needle a sense of scale.
  drawDrop(ctx, tip.x + l.unit * .034, tip.y - l.unit * .12, l.unit * .005, l.unit * .007, 2, .72);
  ctx.restore();

  const labelX = w * (portrait ? .1 : .075);
  const labelY = h * (portrait ? .68 : .65);
  sceneLabel(ctx, '01', '凝结', 'CONDENSE', labelX, labelY, smooth(.25, 1.1, t) * (1 - smooth(4.12, 4.5, t)), portrait);
  ctx.save();
  ctx.globalAlpha = smooth(.8, 1.8, t) * .57;
  ctx.fillStyle = '#36575d';
  ctx.font = `${portrait ? 9 : 10}px Arial, sans-serif`;
  ctx.fillText('THE FIRST BREATH OF MORNING', labelX, labelY + (portrait ? 81 : 90));
  ctx.restore();
  vignette(ctx, w, h, .12);
  grain(ctx, w, h, t, .025);
}
