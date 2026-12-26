import { VIEW_W, VIEW_H, COLORS, seededRandom, rand } from './utils.js';

const TAU = Math.PI * 2;

export class InkBackground {
  constructor() {
    this.paper = this.makePaper();
    this.mountains = [
      this.makeMountainLayer(11, 292, 92, 0.2),
      this.makeMountainLayer(23, 352, 118, 0.55),
      this.makeMountainLayer(37, 424, 82, 0.9),
    ];
    this.bamboo = [
      { x: 72, base: 650, height: 540, width: 13, lean: -0.09, alpha: 0.2, seed: 3 },
      { x: 116, base: 660, height: 620, width: 16, lean: 0.06, alpha: 0.28, seed: 7 },
      { x: 153, base: 640, height: 470, width: 10, lean: -0.12, alpha: 0.18, seed: 13 },
      { x: 1190, base: 655, height: 590, width: 15, lean: 0.08, alpha: 0.26, seed: 19 },
      { x: 1232, base: 670, height: 660, width: 18, lean: -0.05, alpha: 0.32, seed: 29 },
      { x: 1152, base: 645, height: 455, width: 10, lean: 0.11, alpha: 0.16, seed: 31 },
    ];
    this.branches = this.makeBranches();
    this.stones = this.makeStones();
    this.bambooSprites = this.bamboo.map((stalk) => this.makeBambooSprite(stalk));

    this.baseCanvas = document.createElement('canvas');
    this.baseCanvas.width = VIEW_W;
    this.baseCanvas.height = VIEW_H;
    this.buildBaseLayer(this.baseCanvas.getContext('2d'));

    const mountainColors = ['#9a9991', '#777a73', '#5b605a'];
    this.mountainCanvases = this.mountains.map((layer, index) => {
      const canvas = document.createElement('canvas');
      canvas.width = VIEW_W;
      canvas.height = VIEW_H;
      this.drawMountainLayer(canvas.getContext('2d'), layer, 0, mountainColors[index]);
      return canvas;
    });
    this.sceneryCache = document.createElement('canvas');
    this.sceneryCache.width = VIEW_W;
    this.sceneryCache.height = VIEW_H;
    this.lastSceneryUpdate = -1;

    this.groundCanvas = document.createElement('canvas');
    this.groundCanvas.width = VIEW_W;
    this.groundCanvas.height = VIEW_H;
    this.buildGroundLayer(this.groundCanvas.getContext('2d'));
  }

  buildBaseLayer(ctx) {
    ctx.drawImage(this.paper, 0, 0);
    const sky = ctx.createRadialGradient(1000, 175, 10, 1000, 175, 250);
    sky.addColorStop(0, 'rgba(184,50,39,.075)');
    sky.addColorStop(1, 'rgba(184,50,39,0)');
    ctx.fillStyle = sky;
    ctx.fillRect(700, 0, 580, 430);
  }

  buildGroundLayer(ctx) {
    const mist = ctx.createLinearGradient(0, 300, 0, 500);
    mist.addColorStop(0, 'rgba(239,232,218,0)');
    mist.addColorStop(0.55, 'rgba(239,232,218,.54)');
    mist.addColorStop(1, 'rgba(239,232,218,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 285, VIEW_W, 230);
    this.drawCourtyard(ctx);
    for (const branch of this.branches) this.drawBranch(ctx, branch, 0);
  }

  makeBambooSprite(stalk) {
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    ctx.translate(150 - stalk.x, 700 - stalk.base);
    this.drawBamboo(ctx, stalk, 0);
    return canvas;
  }

  makePaper() {
    const canvas = document.createElement('canvas');
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const ctx = canvas.getContext('2d');
    const rng = seededRandom(202611);
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    gradient.addColorStop(0, '#f4efe5');
    gradient.addColorStop(0.5, COLORS.paper);
    gradient.addColorStop(1, '#e5dccb');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    for (let i = 0; i < 24000; i++) {
      const x = rng() * VIEW_W;
      const y = rng() * VIEW_H;
      const dark = rng() > 0.52;
      ctx.fillStyle = dark ? `rgba(74,62,46,${0.018 + rng() * 0.045})` : `rgba(255,252,242,${0.03 + rng() * 0.08})`;
      const size = rng() < 0.94 ? 0.5 + rng() * 1.1 : 1.5 + rng() * 2.2;
      ctx.fillRect(x, y, size, size);
    }

    ctx.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      const x = rng() * VIEW_W;
      const y = rng() * VIEW_H;
      const length = 5 + rng() * 42;
      ctx.strokeStyle = `rgba(105,88,64,${0.018 + rng() * 0.045})`;
      ctx.lineWidth = 0.35 + rng() * 0.55;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + length * 0.45, y + rng() * 5 - 2.5, x + length, y + rng() * 8 - 4);
      ctx.stroke();
    }

    for (let i = 0; i < 18; i++) {
      const x = rng() * VIEW_W;
      const y = rng() * VIEW_H;
      const radius = 40 + rng() * 180;
      const stain = ctx.createRadialGradient(x, y, 0, x, y, radius);
      stain.addColorStop(0, `rgba(126,102,67,${0.012 + rng() * 0.022})`);
      stain.addColorStop(1, 'rgba(126,102,67,0)');
      ctx.fillStyle = stain;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    return canvas;
  }

  makeMountainLayer(seed, baseY, amplitude, opacity) {
    const rng = seededRandom(seed);
    const points = [];
    for (let x = -120; x <= VIEW_W + 120; x += 48) {
      const wave = Math.sin(x * 0.006 + seed) * amplitude * 0.42;
      const detail = Math.sin(x * 0.017 + seed * 0.7) * amplitude * 0.15;
      const peak = rng() * amplitude * 0.58;
      points.push({ x, y: baseY - wave - detail - peak });
    }
    return { points, baseY, opacity };
  }

  makeBranches() {
    const rng = seededRandom(881);
    const branches = [];
    for (let side = 0; side < 2; side++) {
      const mirror = side === 0 ? 1 : -1;
      const originX = side === 0 ? -20 : VIEW_W + 20;
      const originY = side === 0 ? 210 : 160;
      const length = 210 + rng() * 120;
      const joints = [];
      let x = originX;
      let y = originY;
      for (let i = 0; i < 6; i++) {
        x += mirror * (length / 6) * (0.75 + rng() * 0.35);
        y += (rng() - 0.42) * 38;
        joints.push({ x, y });
      }
      branches.push({ joints, seed: 100 + side });
    }
    return branches;
  }

  makeStones() {
    const rng = seededRandom(712);
    const stones = [];
    for (let i = 0; i < 42; i++) {
      stones.push({
        x: rng() * VIEW_W,
        y: 485 + rng() * 220,
        w: 12 + rng() * 48,
        h: 2 + rng() * 7,
        alpha: 0.04 + rng() * 0.08,
      });
    }
    return stones;
  }

  drawMountainLayer(ctx, layer, offset, color) {
    const pts = layer.points;
    ctx.save();
    ctx.globalAlpha = layer.opacity;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pts[0].x + offset, VIEW_H);
    ctx.lineTo(pts[0].x + offset, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2 + offset;
      const midY = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x + offset, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x + offset, last.y);
    ctx.lineTo(last.x + offset, VIEW_H);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = layer.opacity * 0.26;
    ctx.translate(5, 8);
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.restore();
  }

  drawBamboo(ctx, stalk, time) {
    const sway = Math.sin(time * 0.72 + stalk.seed) * 0.018 + Math.sin(time * 1.31 + stalk.seed * 0.7) * 0.006;
    const topX = stalk.x + stalk.lean * stalk.height + sway * stalk.height;
    const topY = stalk.base - stalk.height;
    ctx.save();
    ctx.globalAlpha = stalk.alpha;
    ctx.lineCap = 'round';

    const gradient = ctx.createLinearGradient(stalk.x, 0, topX, 0);
    gradient.addColorStop(0, 'rgba(27,27,30,.28)');
    gradient.addColorStop(0.45, 'rgba(27,27,30,.92)');
    gradient.addColorStop(1, 'rgba(27,27,30,.34)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = stalk.width;
    ctx.beginPath();
    ctx.moveTo(stalk.x, stalk.base);
    ctx.quadraticCurveTo(stalk.x + stalk.lean * stalk.height * 0.42, stalk.base - stalk.height * 0.55, topX, topY);
    ctx.stroke();

    const segments = Math.floor(stalk.height / 74);
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const x = stalk.x + (topX - stalk.x) * t;
      const y = stalk.base - stalk.height * t;
      ctx.strokeStyle = 'rgba(239,232,218,.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - stalk.width * 0.7, y);
      ctx.lineTo(x + stalk.width * 0.7, y - 1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(27,27,30,.8)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - stalk.width * 0.72, y + 2);
      ctx.lineTo(x + stalk.width * 0.72, y + 1);
      ctx.stroke();

      if (i > segments * 0.46 && i % 2 === 0) {
        this.drawLeafFan(ctx, x, y, (i % 4 === 0 ? 1 : -1), time + stalk.seed + i, stalk.width);
      }
    }
    this.drawLeafFan(ctx, topX, topY, 1, time + stalk.seed, stalk.width);
    this.drawLeafFan(ctx, topX, topY + 22, -1, time + stalk.seed + 1.7, stalk.width);
    ctx.restore();
  }

  drawLeafFan(ctx, x, y, side, time, stalkWidth) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side, 1);
    ctx.rotate(Math.sin(time * 0.9) * 0.08);
    ctx.strokeStyle = 'rgba(27,27,30,.82)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const angle = -0.82 + i * 0.34 + Math.sin(time + i) * 0.035;
      const length = 34 + i * 7 + stalkWidth;
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = `rgba(35,43,35,${0.42 + i * 0.08})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * 0.45, -7, length, 0);
      ctx.quadraticCurveTo(length * 0.5, 5, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  drawBranch(ctx, branch, time) {
    ctx.save();
    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(branch.joints[0].x, branch.joints[0].y);
    for (let i = 1; i < branch.joints.length; i++) {
      const p = branch.joints[i];
      const sway = Math.sin(time * 0.55 + i) * 1.8;
      ctx.quadraticCurveTo(p.x - 14, p.y + sway, p.x, p.y + sway);
    }
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 2; i < branch.joints.length; i++) {
      const p = branch.joints[i];
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + (i % 2 ? 24 : -18), p.y - 26, p.x + (i % 2 ? 42 : -34), p.y - 48);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCourtyard(ctx) {
    const ground = ctx.createLinearGradient(0, 448, 0, VIEW_H);
    ground.addColorStop(0, 'rgba(216,205,185,.28)');
    ground.addColorStop(0.45, 'rgba(231,221,203,.62)');
    ground.addColorStop(1, 'rgba(203,190,168,.38)');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 448, VIEW_W, VIEW_H - 448);

    ctx.save();
    ctx.strokeStyle = 'rgba(71,65,56,.13)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const y = 466 + i * i * 5.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y + Math.sin(i) * 2);
      ctx.stroke();
    }
    const vanishingX = 665;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(vanishingX + i * 32, 458);
      ctx.lineTo(vanishingX + i * 152, VIEW_H);
      ctx.stroke();
    }
    for (const stone of this.stones) {
      ctx.globalAlpha = stone.alpha;
      ctx.fillStyle = COLORS.inkSoft;
      ctx.beginPath();
      ctx.ellipse(stone.x, stone.y, stone.w, stone.h, -0.08, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.moveTo(865, 430);
    ctx.lineTo(865, 348);
    ctx.lineTo(902, 348);
    ctx.lineTo(902, 430);
    ctx.lineTo(1110, 430);
    ctx.lineTo(1110, 348);
    ctx.lineTo(1147, 348);
    ctx.lineTo(1147, 430);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(830, 350);
    ctx.quadraticCurveTo(1000, 310, 1180, 350);
    ctx.lineTo(1160, 365);
    ctx.quadraticCurveTo(1000, 335, 850, 365);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  render(ctx, time, cameraX = 0, cameraY = 0) {
    ctx.save();
    ctx.translate(cameraX, cameraY);
    ctx.drawImage(this.baseCanvas, 0, 0);
    if (time - this.lastSceneryUpdate > 0.12 || this.lastSceneryUpdate < 0) {
      const cacheCtx = this.sceneryCache.getContext('2d');
      cacheCtx.clearRect(0, 0, VIEW_W, VIEW_H);
      cacheCtx.drawImage(this.mountainCanvases[0], Math.sin(time * 0.025) * 5, 0);
      cacheCtx.drawImage(this.mountainCanvases[1], Math.sin(time * 0.035 + 1) * 8, 0);
      cacheCtx.drawImage(this.mountainCanvases[2], Math.sin(time * 0.045 + 2) * 11, 0);
      cacheCtx.drawImage(this.groundCanvas, 0, 0);
      const mistDrift = Math.sin(time * 0.16) * 16;
      cacheCtx.fillStyle = 'rgba(239,232,218,.045)';
      cacheCtx.fillRect(-30 + mistDrift, 315, VIEW_W + 60, 170);
      this.lastSceneryUpdate = time;
    }
    ctx.drawImage(this.sceneryCache, 0, 0);

    for (let i = 0; i < this.bamboo.length; i++) {
      const stalk = this.bamboo[i];
      const sway = Math.sin(time * 0.72 + stalk.seed) * 0.014 + Math.sin(time * 1.31 + stalk.seed * 0.7) * 0.004;
      ctx.save();
      ctx.translate(stalk.x, stalk.base);
      ctx.rotate(sway);
      ctx.drawImage(this.bambooSprites[i], -150, -700);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.fillStyle = COLORS.ink;
    for (let i = 0; i < 7; i++) {
      const x = (i * 211 + time * (4 + i)) % (VIEW_W + 200) - 100;
      const y = 345 + i * 29;
      ctx.beginPath();
      ctx.ellipse(x, y, 120, 1.1, -0.03, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  drawForeground(ctx, time) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.moveTo(0, 650);
    ctx.quadraticCurveTo(70, 620, 140, 690);
    ctx.lineTo(140, VIEW_H);
    ctx.lineTo(0, VIEW_H);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(VIEW_W, 620);
    ctx.quadraticCurveTo(1200, 610, 1160, 720);
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
