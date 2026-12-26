import { VIEW_W, VIEW_H, COLORS, clamp, lerp } from './utils.js';
import { InkBackground } from './background.js';

const TAU = Math.PI * 2;

function brushLine(ctx, points, width, color = COLORS.ink, alpha = 1) {
  if (points.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
  ctx.restore();
}

function brushLimb(ctx, a, b, width, color = COLORS.ink) {
  brushLine(ctx, [a, b], width + 3, COLORS.paper, 0.34);
  brushLine(ctx, [a, b], width, color, 0.96);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  brushLine(
    ctx,
    [
      { x: a.x + dx * 0.18 - (dy / len) * width * 0.18, y: a.y + dy * 0.18 + (dx / len) * width * 0.18 },
      { x: a.x + dx * 0.76 - (dy / len) * width * 0.12, y: a.y + dy * 0.76 + (dx / len) * width * 0.12 },
    ],
    Math.max(0.7, width * 0.14),
    COLORS.paperLight,
    0.22,
  );
}

function poseFor(fighter, time) {
  const t = time * 2.25 + fighter.clothPhase;
  const breath = Math.sin(t) * 1.8;
  const stride = Math.sin(fighter.stepClock) * fighter.moveAmount;
  const pose = {
    hip: { x: 0, y: -77 + breath },
    chest: { x: 1, y: -124 + breath },
    head: { x: 5, y: -160 + breath },
    backKnee: { x: -15 - stride * 10, y: -39 },
    backFoot: { x: -24 - stride * 22, y: -2 },
    frontKnee: { x: 17 + stride * 10, y: -40 },
    frontFoot: { x: 25 + stride * 22, y: -2 },
    backShoulder: { x: -5, y: -129 + breath },
    frontShoulder: { x: 6, y: -130 + breath },
    backElbow: { x: -17, y: -105 + breath },
    backHand: { x: -9, y: -88 + breath },
    frontElbow: { x: 20, y: -105 + breath },
    frontHand: { x: 31, y: -93 + breath },
    weaponAngle: -1.03,
    offhandAngle: 0.62,
    lean: 0,
  };

  switch (fighter.state) {
    case 'move':
      pose.chest.x += 5;
      pose.head.x += 7;
      pose.frontFoot.x += stride * 8;
      pose.backFoot.x -= stride * 8;
      pose.frontHand.y += Math.sin(t * 1.4) * 2;
      pose.weaponAngle += stride * 0.08;
      break;
    case 'guard':
      pose.chest.x -= 3;
      pose.head.x -= 4;
      pose.frontElbow = { x: 18, y: -116 };
      pose.frontHand = { x: 17, y: -139 };
      pose.backElbow = { x: -2, y: -111 };
      pose.backHand = { x: 9, y: -124 };
      pose.weaponAngle = -1.48;
      pose.offhandAngle = -1.2;
      pose.frontFoot.x -= 5;
      break;
    case 'parry':
      pose.chest.x -= 5;
      pose.head.x -= 7;
      pose.frontElbow = { x: 19, y: -119 };
      pose.frontHand = { x: 31, y: -132 };
      pose.backElbow = { x: -1, y: -115 };
      pose.backHand = { x: 16, y: -124 };
      pose.weaponAngle = -1.72;
      pose.offhandAngle = -1.15;
      break;
    case 'lightWindup':
      pose.chest.x -= 7;
      pose.head.x -= 10;
      pose.frontElbow = { x: -1, y: -145 };
      pose.frontHand = { x: -18, y: -153 };
      pose.backHand = { x: -24, y: -132 };
      pose.weaponAngle = -2.25;
      pose.offhandAngle = -2.0;
      pose.frontFoot.x -= 6;
      break;
    case 'lightAttack': {
      const p = clamp(fighter.stateTime / 0.18, 0, 1);
      pose.chest.x += 12 * p;
      pose.head.x += 16 * p;
      pose.frontElbow = { x: 37, y: -115 };
      pose.frontHand = { x: 64, y: -108 + p * 4 };
      pose.backElbow = { x: -8, y: -118 };
      pose.backHand = { x: 8, y: -104 };
      pose.weaponAngle = -0.12 + p * 0.28;
      pose.offhandAngle = 0.45;
      pose.frontFoot.x += 16 * p;
      pose.backFoot.x -= 11 * p;
      break;
    }
    case 'heavyWindup': {
      const charge = fighter.attack?.charged ? 1 : 0;
      pose.hip.y += 7;
      pose.chest.x -= 10;
      pose.chest.y += 4;
      pose.head.x -= 14;
      pose.head.y += 4;
      pose.frontElbow = { x: -16, y: -157 };
      pose.frontHand = { x: -27, y: -174 };
      pose.backElbow = { x: -22, y: -140 };
      pose.backHand = { x: -31, y: -156 };
      pose.weaponAngle = -2.62 - charge * 0.08;
      pose.offhandAngle = -2.3;
      pose.frontKnee.x += 10;
      pose.frontFoot.x += 17;
      pose.backKnee.x -= 8;
      pose.backFoot.x -= 18;
      break;
    }
    case 'heavyAttack': {
      const p = clamp(fighter.stateTime / 0.24, 0, 1);
      pose.hip.y += 5 * (1 - p);
      pose.chest.x += 17 * p;
      pose.head.x += 22 * p;
      pose.frontElbow = { x: 40, y: -112 };
      pose.frontHand = { x: 74, y: -91 + p * 16 };
      pose.backElbow = { x: 2, y: -122 };
      pose.backHand = { x: 22, y: -106 };
      pose.weaponAngle = -0.28 + p * 0.88;
      pose.offhandAngle = 0.35;
      pose.frontFoot.x += 24 * p;
      pose.backFoot.x -= 15 * p;
      break;
    }
    case 'dash':
      pose.hip.y += 18;
      pose.chest.x += 22;
      pose.chest.y += 15;
      pose.head.x += 31;
      pose.head.y += 15;
      pose.frontElbow = { x: 46, y: -94 };
      pose.frontHand = { x: 72, y: -88 };
      pose.backElbow = { x: -10, y: -102 };
      pose.backHand = { x: 8, y: -83 };
      pose.weaponAngle = -0.16;
      pose.offhandAngle = 0.25;
      pose.frontKnee = { x: 35, y: -30 };
      pose.frontFoot = { x: 62, y: -7 };
      pose.backKnee = { x: -30, y: -28 };
      pose.backFoot = { x: -57, y: -4 };
      break;
    case 'hit':
      pose.chest.x -= 17;
      pose.chest.y += 8;
      pose.head.x -= 27;
      pose.head.y += 9;
      pose.frontElbow = { x: 4, y: -113 };
      pose.frontHand = { x: 28, y: -124 };
      pose.backElbow = { x: -29, y: -118 };
      pose.backHand = { x: -46, y: -104 };
      pose.weaponAngle = -0.5;
      pose.offhandAngle = 1.1;
      pose.frontFoot.x -= 9;
      pose.backFoot.x -= 18;
      break;
    case 'broken':
      pose.hip.y += 27;
      pose.chest.x -= 4;
      pose.chest.y += 25;
      pose.head.x -= 8;
      pose.head.y += 29;
      pose.frontKnee = { x: 26, y: -20 };
      pose.frontFoot = { x: 39, y: -1 };
      pose.backKnee = { x: -24, y: -18 };
      pose.backFoot = { x: -36, y: -1 };
      pose.frontElbow = { x: 14, y: -82 };
      pose.frontHand = { x: 34, y: -53 };
      pose.backElbow = { x: -18, y: -79 };
      pose.backHand = { x: -26, y: -50 };
      pose.weaponAngle = 0.88;
      pose.offhandAngle = 1.1;
      break;
    case 'feint':
      pose.chest.x -= 3;
      pose.head.x -= 4;
      pose.frontElbow = { x: 12, y: -120 };
      pose.frontHand = { x: 26, y: -132 };
      pose.backHand = { x: -9, y: -96 };
      pose.weaponAngle = -1.4;
      pose.offhandAngle = 1.25;
      break;
    case 'execute':
      pose.chest.x += 15;
      pose.head.x += 20;
      pose.frontElbow = { x: 42, y: -112 };
      pose.frontHand = { x: 83, y: -99 };
      pose.backHand = { x: 19, y: -105 };
      pose.weaponAngle = -0.06;
      pose.offhandAngle = 0.3;
      pose.frontFoot.x += 27;
      break;
    case 'executeVictim':
      pose.chest.x -= 19;
      pose.head.x -= 31;
      pose.head.y += 13;
      pose.frontHand = { x: 19, y: -126 };
      pose.backHand = { x: -42, y: -114 };
      pose.weaponAngle = -0.9;
      break;
    case 'victory':
      pose.chest.y += 2;
      pose.frontElbow = { x: 17, y: -98 };
      pose.frontHand = { x: 27, y: -72 };
      pose.backHand = { x: -12, y: -78 };
      pose.weaponAngle = 1.24;
      pose.offhandAngle = 1.1;
      break;
    case 'dead':
      pose.hip.y += 43;
      pose.chest.x -= 22;
      pose.chest.y += 45;
      pose.head.x -= 43;
      pose.head.y += 51;
      pose.frontKnee = { x: 29, y: -13 };
      pose.frontFoot = { x: 55, y: -2 };
      pose.backKnee = { x: -24, y: -12 };
      pose.backFoot = { x: -47, y: -2 };
      pose.frontHand = { x: 4, y: -26 };
      pose.backHand = { x: -38, y: -28 };
      pose.weaponAngle = 0.1;
      break;
    default:
      break;
  }
  return pose;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.background = new InkBackground();
    this.vignetteCanvas = this.makeVignette();
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = 1;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.dpr = Math.min(1.5, window.devicePixelRatio || 1) * 0.9;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.scale = Math.max(width / VIEW_W, height / VIEW_H);
    this.offsetX = (width - VIEW_W * this.scale) / 2;
    this.offsetY = (height - VIEW_H * this.scale) / 2;
  }

  render(game, time) {
    const ctx = this.ctx;
    const sx = this.canvas.width / window.innerWidth;
    const sy = this.canvas.height / window.innerHeight;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    const shake = game.cameraShake;
    const cameraX = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const cameraY = shake > 0 ? (Math.random() - 0.5) * shake * 0.55 : 0;
    ctx.save();
    ctx.translate(cameraX, cameraY);
    this.background.render(ctx, time, cameraX * 0.15, cameraY * 0.15);
    game.particles.drawStains(ctx);

    for (const ghost of game.particles.ghosts) {
      ctx.save();
      ctx.globalAlpha = (ghost.life / ghost.maxLife) * 0.2;
      this.drawFighter(ctx, ghost, time, true);
      ctx.restore();
    }

    const fighters = [game.player, game.boss].filter(Boolean).sort((a, b) => a.x - b.x);
    for (const fighter of fighters) {
      this.drawShadow(ctx, fighter);
      this.drawFighter(ctx, fighter, time);
    }

    game.particles.draw(ctx);
    this.background.drawForeground(ctx, time);
    ctx.restore();

    ctx.drawImage(this.vignetteCanvas, 0, 0);

    if (game.flash > 0) {
      ctx.fillStyle = `rgba(247,242,232,${clamp(game.flash * 2.8, 0, 0.92)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    ctx.restore();
  }

  drawShadow(ctx, fighter) {
    ctx.save();
    ctx.translate(fighter.x, fighter.y + 2);
    ctx.scale(fighter.facing, 1);
    ctx.fillStyle = 'rgba(27,27,30,.13)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 58, 9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(27,27,30,.08)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  makeVignette() {
    const canvas = document.createElement('canvas');
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const ctx = canvas.getContext('2d');
    const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H * 0.46, 220, VIEW_W / 2, VIEW_H * 0.46, 760);
    vignette.addColorStop(0, 'rgba(65,52,35,0)');
    vignette.addColorStop(0.78, 'rgba(65,52,35,.025)');
    vignette.addColorStop(1, 'rgba(65,52,35,.17)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    return canvas;
  }

  drawFighter(ctx, fighter, time, ghost = false) {
    const pose = poseFor(fighter, time);
    const isPlayer = fighter.isPlayer;
    const bossLevel = fighter.level || 0;
    const bodyColor = isPlayer ? '#252529' : bossLevel === 0 ? '#2b2a27' : bossLevel === 1 ? '#222628' : '#18191b';
    const robeColor = isPlayer ? 'rgba(244,238,225,.94)' : bossLevel === 0 ? 'rgba(91,79,63,.9)' : bossLevel === 1 ? 'rgba(55,65,62,.92)' : 'rgba(39,40,42,.95)';
    const robeEdge = isPlayer ? 'rgba(27,27,30,.86)' : 'rgba(12,13,14,.9)';
    const accent = isPlayer ? COLORS.vermilion : bossLevel === 2 ? COLORS.vermilion : '#6f4c39';

    ctx.save();
    ctx.translate(fighter.x, fighter.y);
    ctx.scale(fighter.facing * 1.08, 1.08);
    if (fighter.state === 'dead') ctx.rotate(-0.06);

    this.drawScarf(ctx, fighter, pose, time, bodyColor);
    brushLimb(ctx, pose.hip, pose.backKnee, 16, bodyColor);
    brushLimb(ctx, pose.backKnee, pose.backFoot, 12, bodyColor);
    brushLimb(ctx, pose.hip, pose.frontKnee, 18, bodyColor);
    brushLimb(ctx, pose.frontKnee, pose.frontFoot, 13, bodyColor);
    this.drawFoot(ctx, pose.backFoot, bodyColor);
    this.drawFoot(ctx, pose.frontFoot, bodyColor);

    this.drawSleeve(ctx, pose.backShoulder, pose.backElbow, pose.backHand, robeColor, robeEdge, true);
    brushLimb(ctx, pose.backShoulder, pose.backElbow, 10, bodyColor);
    brushLimb(ctx, pose.backElbow, pose.backHand, 8, bodyColor);

    this.drawRobe(ctx, fighter, pose, time, robeColor, robeEdge);
    this.drawSash(ctx, fighter, pose, accent);

    this.drawSleeve(ctx, pose.frontShoulder, pose.frontElbow, pose.frontHand, robeColor, robeEdge, false);
    brushLimb(ctx, pose.chest, pose.frontShoulder, 18, bodyColor);
    brushLimb(ctx, pose.frontShoulder, pose.frontElbow, 11, bodyColor);
    brushLimb(ctx, pose.frontElbow, pose.frontHand, 8, bodyColor);
    this.drawHead(ctx, fighter, pose, time, bodyColor);
    if (fighter.weapon === 'twin') this.drawWeapon(ctx, pose.backHand, pose.offhandAngle, fighter, true);
    this.drawWeapon(ctx, pose.frontHand, pose.weaponAngle, fighter, false);

    if (fighter.hitFlash > 0 && !ghost) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = fighter.hitFlash * 2.4;
      ctx.fillStyle = COLORS.vermilionLight;
      ctx.beginPath();
      ctx.ellipse(pose.chest.x, pose.chest.y, 35, 62, -0.1, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    if (!ghost) {
      this.drawTelegraph(ctx, fighter, pose, time);
      this.drawBrokenMark(ctx, fighter, time);
    }
  }

  drawFoot(ctx, foot, color) {
    ctx.save();
    ctx.translate(foot.x, foot.y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-8, -3);
    ctx.quadraticCurveTo(2, -8, 15, -3);
    ctx.lineTo(18, 1);
    ctx.lineTo(-9, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawSleeve(ctx, shoulder, elbow, hand, fill, edge, back) {
    const dx = hand.x - shoulder.x;
    const dy = hand.y - shoulder.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const width = back ? 13 : 16;
    ctx.save();
    ctx.globalAlpha *= back ? 0.9 : 1;
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(shoulder.x + nx * 8, shoulder.y + ny * 8);
    ctx.quadraticCurveTo(elbow.x + nx * width, elbow.y + ny * width, hand.x + nx * 4, hand.y + ny * 4);
    ctx.quadraticCurveTo(hand.x + dx * 0.08, hand.y + dy * 0.08, hand.x - nx * 4, hand.y - ny * 4);
    ctx.quadraticCurveTo(elbow.x - nx * width * 0.8, elbow.y - ny * width * 0.8, shoulder.x - nx * 8, shoulder.y - ny * 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha *= 0.22;
    ctx.strokeStyle = COLORS.paperLight;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(shoulder.x + nx * 3, shoulder.y + ny * 3);
    ctx.quadraticCurveTo(elbow.x + nx * 7, elbow.y + ny * 7, hand.x + nx * 1.5, hand.y + ny * 1.5);
    ctx.stroke();
    ctx.restore();
  }

  drawScarf(ctx, fighter, pose, time, color) {
    const length = fighter.weapon === 'odachi' ? 7 : 6;
    const wind = Math.sin(time * 2.1 + fighter.clothPhase) * 4;
    const motion = clamp(-fighter.vx * 0.035, -22, 22);
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha *= fighter.isPlayer ? 0.76 : 0.88;
    ctx.beginPath();
    ctx.moveTo(pose.chest.x - 7, pose.chest.y - 8);
    for (let i = 1; i <= length; i++) {
      const x = pose.chest.x - 8 - i * 15 + motion * (i / length);
      const y = pose.chest.y - 2 + Math.sin(time * 2.8 - i * 0.62 + fighter.clothPhase) * (4 + i * 0.8) + wind * 0.3;
      ctx.lineTo(x, y + 5);
    }
    for (let i = length; i >= 1; i--) {
      const x = pose.chest.x - 8 - i * 15 + motion * (i / length);
      const y = pose.chest.y - 2 + Math.sin(time * 2.8 - i * 0.62 + fighter.clothPhase) * (4 + i * 0.8) + wind * 0.3;
      ctx.lineTo(x, y - 3 - i * 0.4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawRobe(ctx, fighter, pose, time, fill, edge) {
    const sway = Math.sin(time * 2.6 + fighter.clothPhase) * 4;
    const motion = clamp(-fighter.vx * 0.025, -16, 16);
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pose.backShoulder.x - 5, pose.backShoulder.y - 3);
    ctx.quadraticCurveTo(pose.chest.x - 18, pose.chest.y + 9, pose.hip.x - 17, pose.hip.y + 4);
    ctx.bezierCurveTo(pose.hip.x - 25 + motion, pose.hip.y + 35, pose.hip.x - 37 + motion, pose.hip.y + 55 + sway, pose.hip.x - 31 + motion, pose.hip.y + 68 + sway);
    ctx.lineTo(pose.hip.x - 8, pose.hip.y + 61);
    ctx.lineTo(pose.hip.x + 3, pose.hip.y + 72 + sway * 0.4);
    ctx.lineTo(pose.hip.x + 16, pose.hip.y + 60);
    ctx.lineTo(pose.hip.x + 34 + motion, pose.hip.y + 69 - sway);
    ctx.bezierCurveTo(pose.hip.x + 28 + motion, pose.hip.y + 42, pose.hip.x + 20, pose.hip.y + 14, pose.frontShoulder.x + 9, pose.frontShoulder.y + 1);
    ctx.quadraticCurveTo(pose.chest.x + 15, pose.chest.y - 4, pose.frontShoulder.x + 4, pose.frontShoulder.y - 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha *= 0.32;
    ctx.strokeStyle = COLORS.paperLight;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pose.chest.x - 5, pose.chest.y + 4);
    ctx.quadraticCurveTo(pose.hip.x - 4, pose.hip.y + 18, pose.hip.x - 15 + motion, pose.hip.y + 57 + sway);
    ctx.moveTo(pose.chest.x + 7, pose.chest.y + 7);
    ctx.quadraticCurveTo(pose.hip.x + 8, pose.hip.y + 20, pose.hip.x + 19 + motion, pose.hip.y + 56 - sway);
    ctx.stroke();
    ctx.restore();
  }

  drawSash(ctx, fighter, pose, accent) {
    ctx.save();
    ctx.translate(pose.hip.x, pose.hip.y + 2);
    ctx.rotate(-0.05);
    ctx.fillStyle = accent;
    ctx.globalAlpha *= fighter.isPlayer ? 0.95 : 0.76;
    ctx.fillRect(-18, -4, 36, 8);
    ctx.fillStyle = COLORS.ink;
    ctx.globalAlpha *= 0.55;
    ctx.fillRect(-3, -4, 5, 8);
    const tail = Math.sin(performance.now() * 0.002 + fighter.clothPhase) * 4;
    ctx.fillStyle = accent;
    ctx.globalAlpha *= 0.8;
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.quadraticCurveTo(-25, 18, -34 - fighter.vx * 0.02, 31 + tail);
    ctx.lineTo(-25 - fighter.vx * 0.02, 28 + tail);
    ctx.quadraticCurveTo(-17, 14, -7, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawHead(ctx, fighter, pose, time, color) {
    const { x, y } = pose.head;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((pose.chest.x - pose.head.x) * 0.012);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 17, -0.08, 0, TAU);
    ctx.fill();
    ctx.fillStyle = fighter.isPlayer ? 'rgba(239,232,218,.74)' : 'rgba(190,177,153,.32)';
    ctx.beginPath();
    ctx.ellipse(4, 1, 7, 11, -0.12, -1.25, 1.1);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.lineTo(12, -1);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(-4, -16, 7, 6, -0.3, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-8, -22, 4.5, 5.5, -0.5, 0, TAU);
    ctx.fill();

    if (!fighter.isPlayer && fighter.level === 0) {
      ctx.fillStyle = '#75644d';
      ctx.globalAlpha *= 0.92;
      ctx.beginPath();
      ctx.moveTo(-37, -14);
      ctx.quadraticCurveTo(-5, -42, 35, -15);
      ctx.quadraticCurveTo(2, -9, -37, -14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(27,27,30,.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (!fighter.isPlayer && fighter.level === 1) {
      ctx.fillStyle = '#202628';
      ctx.beginPath();
      ctx.moveTo(-15, -8);
      ctx.quadraticCurveTo(-20, -34, 2, -31);
      ctx.quadraticCurveTo(20, -27, 15, -5);
      ctx.lineTo(8, -12);
      ctx.lineTo(-8, -12);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = fighter.isPlayer ? COLORS.vermilion : COLORS.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-11, -13);
      ctx.quadraticCurveTo(2, -18, 13, -12);
      ctx.stroke();
      const tail = Math.sin(time * 2.4 + fighter.clothPhase) * 5;
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.quadraticCurveTo(-26, -10 + tail, -39, -18 + tail);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawWeapon(ctx, hand, angle, fighter, offhand) {
    const length = fighter.weapon === 'odachi' ? 132 : fighter.weapon === 'twin' ? 78 : 104;
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(angle);
    ctx.lineCap = 'round';
    ctx.fillStyle = '#3a2c24';
    ctx.fillRect(-24, -3, 31, 6);
    ctx.strokeStyle = 'rgba(239,232,218,.45)';
    ctx.lineWidth = 1;
    for (let i = -20; i < 5; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, -3);
      ctx.lineTo(i + 3, 3);
      ctx.stroke();
    }
    ctx.fillStyle = fighter.isPlayer ? COLORS.vermilion : '#6f4c39';
    ctx.fillRect(-23, -3.5, 5, 7);
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.ellipse(8, 0, 4, 10, 0, 0, TAU);
    ctx.fill();

    const blade = ctx.createLinearGradient(8, -4, length, 4);
    blade.addColorStop(0, '#f8f3e8');
    blade.addColorStop(0.45, '#d8d4c9');
    blade.addColorStop(1, '#8d8c85');
    ctx.fillStyle = blade;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(10, -3.2);
    ctx.quadraticCurveTo(length * 0.58, -6.5, length, -1.5);
    ctx.lineTo(length + 8, 0);
    ctx.quadraticCurveTo(length * 0.55, 1.8, 10, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,252,242,.82)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(13, -2.2);
    ctx.quadraticCurveTo(length * 0.58, -4.6, length + 3, -0.8);
    ctx.stroke();
    ctx.restore();
  }

  drawTelegraph(ctx, fighter, pose, time) {
    const winding = fighter.state === 'heavyWindup' || fighter.state === 'feint';
    if (!winding) return;
    const charged = fighter.attack?.charged;
    const pulse = 0.55 + Math.sin(time * 10) * 0.2;
    ctx.save();
    ctx.translate(fighter.x, fighter.y);
    ctx.scale(fighter.facing, 1);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = COLORS.vermilion;
    ctx.fillStyle = COLORS.vermilion;
    ctx.lineWidth = charged ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.arc(pose.head.x, pose.head.y - 34, charged ? 20 : 14, 0, TAU);
    ctx.stroke();
    ctx.font = `${charged ? 20 : 15}px "KaiTi", "STKaiti", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(charged ? '殺' : '危', pose.head.x, pose.head.y - 34);
    if (charged) {
      ctx.globalAlpha = 0.18 + Math.sin(time * 8) * 0.08;
      ctx.beginPath();
      ctx.arc(pose.head.x, pose.head.y - 34, 29 + Math.sin(time * 6) * 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBrokenMark(ctx, fighter, time) {
    if (!fighter.broken || fighter.hp <= 0) return;
    const pulse = 0.65 + Math.sin(time * 8) * 0.25;
    ctx.save();
    ctx.translate(fighter.x, fighter.y - 76);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = COLORS.vermilion;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 46 + Math.sin(time * 5) * 3, 64, 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = COLORS.vermilion;
    ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = COLORS.vermilion;
    ctx.font = '34px "KaiTi", "STKaiti", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('斬', 0, -82);
    ctx.restore();
  }
}
