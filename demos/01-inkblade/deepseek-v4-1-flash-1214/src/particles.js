// 水墨粒子系统：墨滴、朱砂、金白火花、纸屑、尘烟、飞叶、笔触环与浮字
import { rand, randInt, choice, TAU, easeOutCubic, clamp } from './utils.js';

const INK = '#1b1b1e';
const INK_SOFT = '#33343a';
const RED = '#b83227';
const RED_DARK = '#8d221b';
const GOLD = '#f4e5bd';
const PAPER = '#f7f1e6';
const LEAF_COLORS = ['#59614f', '#6f7560', '#7d836b', '#4a5147', '#8b8a70', '#a8483a'];

export class ParticleSystem {
  constructor() {
    this.items = [];
    this.max = 620;
  }

  clear() {
    this.items.length = 0;
  }

  add(p) {
    if (this.items.length >= this.max) {
      // 优先移除最老的尘烟/火花
      const idx = this.items.findIndex((i) => i.kind === 'dust' || i.kind === 'spark');
      this.items.splice(idx >= 0 ? idx : 0, 1);
    }
    p.age = 0;
    p.rot = p.rot ?? 0;
    p.vr = p.vr ?? 0;
    p.g = p.g ?? 0;
    p.drag = p.drag ?? 0;
    p.alpha = p.alpha ?? 1;
    p.front = p.front ?? true;
    this.items.push(p);
  }

  blobShape(n = 6) {
    const arr = [];
    for (let i = 0; i < n; i++) arr.push(rand(0.62, 1.18));
    return arr;
  }

  // —— 尘烟 ——
  dust(x, dir = 0, count = 7, strength = 1) {
    for (let i = 0; i < count; i++) {
      this.add({
        kind: 'dust', x: x + rand(-14, 14), y: rand(-4, 4),
        vx: dir * rand(18, 80) * strength + rand(-26, 26),
        vy: -rand(12, 42) * strength,
        g: -6, drag: 2.2, life: rand(0.5, 0.95), maxLife: 1,
        size: rand(10, 24) * strength, alpha: rand(0.12, 0.26),
        color: choice(['#cdbda5', '#d9ccb7', '#b9aa93', '#e3d8c4']),
        front: false, grow: rand(22, 46),
      });
    }
  }

  // —— 墨滴与朱砂 ——
  inkBurst(x, y, dir = 1, opts = {}) {
    const count = opts.count ?? 18;
    const power = opts.power ?? 1;
    const redRatio = opts.redRatio ?? 0.4;
    const spread = opts.spread ?? 1;
    for (let i = 0; i < count; i++) {
      const isRed = Math.random() < redRatio;
      const a = rand(-Math.PI * 0.92, Math.PI * 0.15) + (dir > 0 ? 0 : Math.PI);
      const a2 = dir > 0 ? rand(-1.15, 0.85) : Math.PI + rand(-0.85, 1.15);
      const ang = i % 3 === 0 ? a2 : a;
      const sp = rand(90, 470) * power * spread;
      const size = rand(2.2, 8.2) * (opts.sizeMul ?? 1);
      this.add({
        kind: isRed ? 'red' : 'ink',
        x: x + rand(-9, 9), y: y + rand(-12, 12),
        vx: Math.cos(ang) * sp + dir * 70 * power,
        vy: Math.sin(ang) * sp - rand(40, 190) * power,
        g: 980, drag: 0.55, life: rand(0.42, 1.05), maxLife: 1.1,
        size, color: isRed ? choice([RED, RED, RED_DARK, '#c7463a']) : choice([INK, INK, INK_SOFT]),
        alpha: rand(0.72, 0.96), shape: this.blobShape(6), rot: rand(TAU), vr: rand(-8, 8),
        stretch: rand(0.8, 1.7), front: Math.random() < 0.72,
      });
    }
    // 细雾墨晕
    for (let i = 0; i < 3; i++) {
      this.add({
        kind: 'mist', x: x + rand(-12, 12), y: y + rand(-10, 10),
        vx: rand(-30, 30) + dir * 40, vy: rand(-50, -10),
        g: 0, drag: 2.8, life: rand(0.4, 0.7), maxLife: 0.7,
        size: rand(18, 34) * (opts.sizeMul ?? 1), alpha: 0.13,
        color: opts.redRatio > 0.7 ? RED_DARK : INK_SOFT, grow: 42, front: false,
      });
    }
  }

  // —— 金白 / 朱砂弹反火花 ——
  sparks(x, y, dir = 1, count = 28, power = 1) {
    for (let i = 0; i < count; i++) {
      const base = dir > 0 ? rand(-1.15, 1.15) : Math.PI + rand(-1.15, 1.15);
      const ang = base + rand(-0.5, 0.5);
      const sp = rand(260, 900) * power;
      const gold = Math.random() < 0.62;
      this.add({
        kind: 'spark', x, y,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - rand(20, 170) * power,
        g: 560, drag: 1.4, life: rand(0.16, 0.42), maxLife: 0.42,
        size: rand(1.2, 2.8) * power, len: rand(8, 24) * power,
        color: gold ? choice([GOLD, '#fff8e8', '#e8c78d']) : choice([RED, '#d94f3f', '#f0b48f']),
        alpha: 1, front: true,
      });
    }
    // 碰撞处短促的墨屑
    this.inkBurst(x, y, dir, { count: 6, power: 0.55, redRatio: 0.25, sizeMul: 0.7 });
  }

  ring(x, y, opts = {}) {
    this.add({
      kind: 'ring', x, y, vx: 0, vy: 0, g: 0, drag: 0,
      life: opts.life ?? 0.42, maxLife: opts.life ?? 0.42,
      size: opts.size ?? 12, grow: opts.grow ?? 260,
      color: opts.color ?? PAPER, alpha: opts.alpha ?? 0.8,
      lineWidth: opts.lineWidth ?? 3, ratio: opts.ratio ?? 1,
      rot: opts.rot ?? 0, front: opts.front ?? true, dashed: opts.dashed ?? false,
    });
  }

  // —— 浮字 ——
  text(text, x, y, opts = {}) {
    this.add({
      kind: 'text', text, x, y, vx: opts.vx ?? 0, vy: opts.vy ?? -42,
      g: 0, drag: 1.4, life: opts.life ?? 0.85, maxLife: opts.life ?? 0.85,
      size: opts.size ?? 34, color: opts.color ?? INK, alpha: 1,
      weight: opts.weight ?? 700, front: true, rot: opts.rot ?? 0, rise: true,
    });
  }

  // —— 飞叶 / 纸屑 ——
  leaves(x, y, count = 10, opts = {}) {
    for (let i = 0; i < count; i++) {
      const ang = opts.dir !== undefined ? rand(-1.3, 1.3) + (opts.dir > 0 ? 0 : Math.PI) : rand(TAU);
      const sp = rand(60, 260) * (opts.power ?? 1);
      this.add({
        kind: 'leaf', x: x + rand(-16, 16), y: y + rand(-24, 8),
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - rand(30, 160),
        g: 110, drag: 1.15, life: rand(1.3, 2.5), maxLife: 2.5,
        size: rand(7, 13), color: choice(LEAF_COLORS), alpha: rand(0.55, 0.9),
        rot: rand(TAU), vr: rand(-4.5, 4.5), phase: rand(TAU), front: Math.random() < 0.6,
      });
    }
  }

  paper(x, y, dir = 1, count = 20) {
    for (let i = 0; i < count; i++) {
      const ang = dir > 0 ? rand(-1.4, 1.2) : Math.PI + rand(-1.2, 1.4);
      const sp = rand(120, 520);
      this.add({
        kind: 'paper', x: x + rand(-20, 20), y: y + rand(-30, 30),
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - rand(20, 160),
        g: 160, drag: 1.6, life: rand(0.6, 1.3), maxLife: 1.3,
        size: rand(4, 11), color: choice([PAPER, '#efe8da', '#e2d7c3']),
        alpha: rand(0.55, 0.95), rot: rand(TAU), vr: rand(-9, 9), front: true,
      });
    }
  }

  streaks(x, y, dir = 1, count = 14, opts = {}) {
    for (let i = 0; i < count; i++) {
      const ang = dir > 0 ? rand(-0.65, 0.65) : Math.PI + rand(-0.65, 0.65);
      const sp = rand(500, 1200) * (opts.power ?? 1);
      this.add({
        kind: 'streak', x: x + rand(-12, 12), y: y + rand(-28, 28),
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp * 0.6,
        g: 0, drag: 2.4, life: rand(0.2, 0.42), maxLife: 0.42,
        size: rand(2, 5.5), len: rand(60, 170), color: choice(opts.colors ?? [INK, INK, RED]),
        alpha: rand(0.55, 0.9), front: true,
      });
    }
  }

  // —— 组合效果 ——
  hit(x, y, dir, heavy = false) {
    this.inkBurst(x, y, dir, { count: heavy ? 34 : 16, power: heavy ? 1.35 : 0.85, redRatio: heavy ? 0.55 : 0.36, sizeMul: heavy ? 1.25 : 0.9 });
    this.sparks(x, y, dir, heavy ? 16 : 7, heavy ? 1.0 : 0.62);
    if (heavy) {
      this.ring(x, y, { size: 16, grow: 320, life: 0.36, color: INK, alpha: 0.5, lineWidth: 4 });
      this.ring(x, y, { size: 6, grow: 190, life: 0.28, color: RED, alpha: 0.7, lineWidth: 2 });
    }
  }

  parry(x, y, dir) {
    this.sparks(x, y, dir, 38, 1.15);
    this.ring(x, y, { size: 10, grow: 420, life: 0.34, color: '#fff8e8', alpha: 0.9, lineWidth: 3.5 });
    this.ring(x, y, { size: 4, grow: 240, life: 0.5, color: RED, alpha: 0.75, lineWidth: 2.5 });
    this.ring(x, y, { size: 2, grow: 130, life: 0.22, color: GOLD, alpha: 0.9, lineWidth: 5 });
    this.inkBurst(x, y, dir, { count: 10, power: 0.6, redRatio: 0.5, sizeMul: 0.7 });
  }

  block(x, y, dir) {
    this.sparks(x, y, dir, 10, 0.55);
    this.dust(x, -dir, 5, 0.8);
    this.ring(x, y, { size: 8, grow: 120, life: 0.22, color: '#8d877c', alpha: 0.45, lineWidth: 2 });
  }

  broken(x, y, dir) {
    this.ring(x, y - 40, { size: 20, grow: 380, life: 0.55, color: RED, alpha: 0.8, lineWidth: 4 });
    this.ring(x, y - 40, { size: 8, grow: 220, life: 0.7, color: INK, alpha: 0.55, lineWidth: 6 });
    this.inkBurst(x, y - 30, dir, { count: 22, power: 1.1, redRatio: 0.65 });
    this.sparks(x, y - 30, dir, 20, 0.9);
    this.leaves(x, y - 60, 8, { dir });
  }

  execute(x, y, dir) {
    this.inkBurst(x, y, dir, { count: 66, power: 1.6, redRatio: 0.62, sizeMul: 1.55, spread: 1.25 });
    this.inkBurst(x - dir * 40, y + 60, dir, { count: 26, power: 1.1, redRatio: 0.45, sizeMul: 1.4 });
    this.sparks(x, y, dir, 42, 1.25);
    this.paper(x, y, dir, 24);
    this.leaves(x, y - 20, 16, { dir, power: 1.3 });
    this.streaks(x, y, dir, 18, { power: 1.3, colors: [INK, INK, RED, RED_DARK] });
    this.ring(x, y, { size: 24, grow: 560, life: 0.5, color: '#fffaf0', alpha: 0.8, lineWidth: 6 });
    this.ring(x, y, { size: 12, grow: 390, life: 0.7, color: RED, alpha: 0.74, lineWidth: 4.5 });
    this.ring(x, y, { size: 6, grow: 300, life: 0.85, color: INK, alpha: 0.46, lineWidth: 8 });
    this.dust(x, dir, 12, 1.6);
  }

  dodge(x, y, dir) {
    this.dust(x, -dir, 6, 0.85);
    this.leaves(x, y - 50, 5, { dir: -dir, power: 0.7 });
    this.ring(x, y - 60, { size: 10, grow: 150, life: 0.28, color: INK_SOFT, alpha: 0.25, lineWidth: 3, ratio: 0.45 });
  }

  glint(x, y, heavy = false) {
    const n = heavy ? 8 : 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(0.3);
      this.add({
        kind: 'spark', x, y, vx: Math.cos(a) * rand(40, 130), vy: Math.sin(a) * rand(40, 130),
        g: 0, drag: 2.4, life: rand(0.18, 0.34), maxLife: 0.34,
        size: 1.6, len: rand(6, 14), color: choice([RED, '#d85040', '#f0c08d']), alpha: 0.9, front: true,
      });
    }
    this.ring(x, y, { size: 4, grow: heavy ? 140 : 70, life: 0.24, color: RED, alpha: 0.55, lineWidth: 2 });
  }

  update(dt, groundY = 590) {
    if (dt <= 0) return;
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const p = items[i];
      p.age += dt;
      p.life -= dt;
      if (p.life <= 0) {
        items.splice(i, 1);
        continue;
      }
      if (p.kind === 'text') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy *= Math.exp(-1.8 * dt);
        continue;
      }
      if (p.kind === 'ring') {
        p.size += p.grow * dt;
        continue;
      }
      if (p.kind === 'mist' || p.kind === 'dust') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-p.drag * dt);
        p.vy += p.g * dt;
        if (p.grow) p.size += p.grow * dt;
        continue;
      }
      p.vy += p.g * dt;
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy *= p.kind === 'leaf' || p.kind === 'paper' ? damp : 1;
      if (p.kind === 'leaf') {
        p.x += (p.vx + Math.sin(p.age * 4.2 + p.phase) * 26) * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'paper') {
        p.x += (p.vx + Math.sin(p.age * 7 + p.rot) * 30) * dt;
        p.y += p.vy * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      p.rot += p.vr * dt;
      if ((p.kind === 'ink' || p.kind === 'red') && p.y > groundY + 26) {
        p.y = groundY + 26;
        p.vy = 0;
        p.vx *= 0.2;
        p.life = Math.min(p.life, 0.22);
      }
      if ((p.kind === 'leaf' || p.kind === 'paper') && p.y > groundY + 20) {
        p.y = groundY + 20;
        p.vy = 0;
        p.vx *= 0.5;
        p.vr *= 0.5;
        p.life = Math.min(p.life, 0.8);
      }
      if (p.kind === 'spark' && p.y > groundY + 12) {
        p.vy *= -0.3;
        p.y = groundY + 12;
      }
    }
  }

  draw(ctx, layer = 'all') {
    for (const p of this.items) {
      if (layer !== 'all' && (p.front ? 'front' : 'back') !== layer) continue;
      const t = 1 - clamp(p.life / p.maxLife, 0, 1);
      const fade = clamp(p.life / Math.min(0.28, p.maxLife * 0.45), 0, 1);
      ctx.save();
      switch (p.kind) {
        case 'dust':
        case 'mist': {
          ctx.globalAlpha = p.alpha * fade * (p.kind === 'mist' ? 1 : 1 - t * 0.55);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.size, p.size * 0.55, 0, 0, TAU);
          ctx.fill();
          break;
        }
        case 'ink':
        case 'red': {
          ctx.globalAlpha = p.alpha * fade;
          ctx.fillStyle = p.color;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          const s = p.size * (1 - t * 0.25);
          const sh = p.shape || [1, 1, 1, 1, 1, 1];
          ctx.beginPath();
          const n = sh.length;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU;
            const r = s * sh[i];
            const px = Math.cos(a) * r * (p.stretch || 1);
            const py = Math.sin(a) * r * 0.82;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          // 小墨点拖尾
          if (p.size > 4.5) {
            ctx.globalAlpha *= 0.6;
            ctx.beginPath();
            ctx.arc(-p.vx * 0.012, -p.vy * 0.012, s * 0.45, 0, TAU);
            ctx.fill();
          }
          break;
        }
        case 'spark': {
          ctx.globalAlpha = p.alpha * fade;
          const sp = Math.hypot(p.vx, p.vy) || 1;
          const dx = p.vx / sp;
          const dy = p.vy / sp;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - dx * p.len, p.y - dy * p.len);
          ctx.stroke();
          ctx.fillStyle = '#fffdf6';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.65, 0, TAU);
          ctx.fill();
          break;
        }
        case 'streak': {
          ctx.globalAlpha = p.alpha * fade;
          ctx.strokeStyle = p.color;
          ctx.lineCap = 'round';
          const sp = Math.hypot(p.vx, p.vy) || 1;
          const dx = p.vx / sp;
          const dy = p.vy / sp;
          ctx.lineWidth = p.size * (1 - t * 0.5);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - dx * p.len, p.y - dy * p.len * 0.55);
          ctx.stroke();
          break;
        }
        case 'leaf': {
          ctx.globalAlpha = p.alpha * Math.min(1, p.life * 2.5);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(-s, 0);
          ctx.quadraticCurveTo(-s * 0.2, -s * 0.55, s, 0);
          ctx.quadraticCurveTo(-s * 0.2, s * 0.4, -s, 0);
          ctx.fill();
          ctx.strokeStyle = 'rgba(27,27,30,.35)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-s, 0);
          ctx.lineTo(s * 0.85, 0);
          ctx.stroke();
          break;
        }
        case 'paper': {
          ctx.globalAlpha = p.alpha * fade;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(-s, -s * 0.4);
          ctx.lineTo(s * 0.7, -s * 0.65);
          ctx.lineTo(s, s * 0.3);
          ctx.lineTo(-s * 0.5, s * 0.55);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'ring': {
          const a = p.alpha * Math.pow(clamp(p.life / p.maxLife, 0, 1), 0.7);
          ctx.globalAlpha = a;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(0.6, p.lineWidth * (1 - t * 0.65));
          if (p.dashed) ctx.setLineDash([10, 12]);
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.size, p.size * p.ratio, p.rot, 0, TAU);
          ctx.stroke();
          break;
        }
        case 'text': {
          const a = Math.min(1, p.life * 3.2) * clamp((p.age + 0.05) / 0.1, 0, 1);
          ctx.globalAlpha = a;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.font = `${p.weight} ${p.size}px "STKaiti","KaiTi","Kaiti SC","Noto Serif SC","Songti SC",serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, 0, 0);
          break;
        }
      }
      ctx.restore();
    }
  }
}
