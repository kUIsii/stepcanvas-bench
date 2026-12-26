import { INK, VERMILION, PAPER, GOLD, GROUND_Y, mulberry32, clamp } from './config.js';
import { FONT_BRUSH } from './config.js';

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.arcs = [];
    this.rings = [];
    this.texts = [];
    this.rays = [];
    this.streaks = [];
    this.stainPaths = new Map();
    this.rng = mulberry32(872341);
    this.flashLines = [];
  }

  rand(a, b) {
    return a + (b - a) * this.rng();
  }

  clearCombat() {
    this.particles.length = 0;
    this.arcs.length = 0;
    this.rings.length = 0;
    this.texts.length = 0;
    this.rays.length = 0;
    this.streaks.length = 0;
    this.flashLines.length = 0;
  }

  getStainPaths(levelIndex) {
    if (!this.stainPaths.has(levelIndex)) {
      this.stainPaths.set(levelIndex, new Map());
    }
    return this.stainPaths.get(levelIndex);
  }

  clearStains(levelIndex) {
    this.stainPaths.delete(levelIndex);
  }

  stampSplat(levelIndex, x, y, radius, color = INK, dir = 1, density = 1) {
    if (y < 470 || y > 740 || x < -200 || x > 1500) return;
    const map = this.getStainPaths(levelIndex);
    let path = map.get(color);
    if (!path) {
      path = new Path2D();
      map.set(color, path);
    }
    const blobs = Math.max(1, Math.round(density));
    for (let b = 0; b < blobs; b++) {
      const bx = x + (b === 0 ? 0 : this.rand(-radius * 0.9, radius * 0.9) + dir * radius * 0.35 * b);
      const by = y + (b === 0 ? 0 : this.rand(-radius * 0.22, radius * 0.22));
      const r = radius * (b === 0 ? 1 : this.rand(0.25, 0.65));
      const n = 11;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rr = r * this.rand(0.68, 1.24);
        const px = bx + Math.cos(a) * rr;
        const py = by + Math.sin(a) * rr * 0.24;
        if (i === 0) path.moveTo(px, py);
        else path.lineTo(px, py);
      }
      path.closePath();
      for (let s = 0; s < 4; s++) {
        const sx = bx + dir * this.rand(r * 0.7, r * 2.4) + this.rand(-10, 10);
        const sy = by + this.rand(-7, 7);
        const sr = this.rand(1.0, 2.8);
        path.moveTo(sx + sr * 1.5, sy);
        path.ellipse(sx, sy, sr * 1.6, sr * 0.52, 0, 0, Math.PI * 2);
      }
    }
  }

  spawnDust(x, y, dir = 0, count = 8, power = 1) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        type: 'dust',
        x: x + this.rand(-12, 12),
        y: y - this.rand(0, 6),
        vx: dir * this.rand(20, 95) * power + this.rand(-28, 28),
        vy: -this.rand(10, 52) * power,
        size: this.rand(6, 18) * power,
        life: 0,
        maxLife: this.rand(0.45, 0.95),
        alpha: this.rand(0.12, 0.24),
        gravity: -18,
        drag: 2.4,
      });
    }
  }

  spawnSmoke(x, y, dir = 0, count = 6) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        type: 'smoke',
        x: x + this.rand(-10, 10),
        y: y + this.rand(-20, 20),
        vx: dir * this.rand(40, 130) + this.rand(-25, 25),
        vy: this.rand(-35, 15),
        size: this.rand(14, 32),
        life: 0,
        maxLife: this.rand(0.4, 0.75),
        alpha: this.rand(0.16, 0.3),
        gravity: -20,
        drag: 3,
      });
    }
  }

  spawnSparks(x, y, dir = 1, count = 34, heavy = false) {
    for (let i = 0; i < count; i++) {
      const a = this.rand(-Math.PI * 0.88, Math.PI * 0.88) + (dir > 0 ? 0 : Math.PI);
      const speed = this.rand(260, heavy ? 1050 : 820);
      const roll = this.rng();
      this.particles.push({
        type: 'spark',
        x: x + this.rand(-5, 5),
        y: y + this.rand(-5, 5),
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - this.rand(20, 140),
        size: this.rand(1.2, heavy ? 3 : 2.4),
        life: 0,
        maxLife: this.rand(0.18, 0.52),
        alpha: 1,
        color: roll < 0.56 ? GOLD : roll < 0.86 ? VERMILION : '#fffdf5',
        gravity: 720,
        drag: 3.2,
      });
    }
    this.ring(x, y, { color: PAPER, r0: 8, r1: heavy ? 130 : 92, dur: 0.32, width: 3.5 });
    this.ring(x, y, { color: VERMILION, r0: 4, r1: heavy ? 88 : 62, dur: 0.24, width: 2 });
  }

  spawnInkBurst(x, y, dir = 1, count = 44, bloodRatio = 0.42, spread = 1) {
    for (let i = 0; i < count; i++) {
      const a = this.rand(-1.25, 1.25) + (dir > 0 ? -0.2 : Math.PI + 0.2);
      const speed = this.rand(110, 740) * spread;
      const isBlood = this.rng() < bloodRatio;
      this.particles.push({
        type: isBlood ? 'blood' : 'ink',
        x: x + this.rand(-10, 10),
        y: y + this.rand(-12, 12),
        vx: Math.cos(a) * speed + dir * this.rand(20, 120),
        vy: Math.sin(a) * speed - this.rand(40, 220),
        size: this.rand(2, 8.5) * (isBlood ? 0.92 : 1),
        life: 0,
        maxLife: 3,
        alpha: this.rand(0.72, 0.95),
        color: isBlood ? VERMILION : (this.rng() < 0.75 ? INK : '#383734'),
        gravity: 1180,
        drag: 1.25,
        levelIndex: this.activeLevel || 0,
      });
    }
    // 水墨雾化晕染
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        type: 'smoke',
        x: x + this.rand(-24, 24),
        y: y + this.rand(-24, 24),
        vx: dir * this.rand(20, 130) + this.rand(-60, 60),
        vy: this.rand(-80, 40),
        size: this.rand(22, 54),
        life: 0,
        maxLife: this.rand(0.5, 1.0),
        alpha: this.rand(0.12, 0.24),
        gravity: -10,
        drag: 3.4,
        ink: true,
      });
    }
  }

  slashArc(x, y, opts = {}) {
    const rng = mulberry32(Math.floor(this.rand(1, 999999)));
    const bristles = [];
    const count = opts.bristles || 16;
    for (let i = 0; i < count; i++) {
      bristles.push({
        offset: (rng() - 0.5) * 2,
        u0: rng() * 0.34,
        u1: 0.58 + rng() * 0.42,
        w: 0.6 + rng() * 2.2,
        alpha: 0.2 + rng() * 0.5,
      });
    }
    this.arcs.push({
      x, y,
      r: opts.r || 130,
      a0: opts.a0 ?? -1.85,
      a1: opts.a1 ?? 0.55,
      width: opts.width || 30,
      rot: opts.rot || 0,
      facing: opts.facing || 1,
      life: 0,
      maxLife: opts.dur || 0.34,
      color: opts.color || INK,
      accent: opts.accent || null,
      bristles,
      follow: opts.follow || 0,
      target: opts.target || null,
    });
  }

  crossSlash(cx, cy, facing = 1) {
    // 两道贯穿同一交点的笔直斜斩，构成清晰「X」
    const defs = [
      { dx0: -108, dy0: -108, dx1: 112, dy1: 96 },
      { dx0: -110, dy0: 102, dx1: 108, dy1: -104 },
    ];
    for (const d of defs) {
      this.streaks.push({
        x0: cx + d.dx0 * facing, y0: cy + d.dy0,
        x1: cx + d.dx1 * facing, y1: cy + d.dy1,
        life: 0, maxLife: 0.36, width: 24,
      });
    }
  }

  sparkRays(x, y, count = 26, radius = 105) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.rand(-0.08, 0.08);
      const r0 = this.rand(4, 14);
      const r1 = radius * this.rand(0.45, 1.18);
      this.rays.push({
        x, y, a, r0, r1,
        life: 0,
        maxLife: this.rand(0.16, 0.34),
        color: i % 3 === 0 ? VERMILION : (i % 2 === 0 ? '#fffaf0' : '#f3d98b'),
        w: this.rand(1.2, 3.2),
      });
    }
  }

  ring(x, y, opts = {}) {
    this.rings.push({
      x, y,
      r0: opts.r0 || 10,
      r1: opts.r1 || 120,
      life: 0,
      maxLife: opts.dur || 0.4,
      width: opts.width || 3,
      color: opts.color || INK,
      broken: opts.broken || false,
      vertical: opts.vertical || false,
    });
  }

  enso(x, y, opts = {}) {
    this.rings.push({
      x, y,
      r0: opts.r || 54,
      r1: opts.r || 54,
      life: 0,
      maxLife: opts.dur || 2.5,
      width: opts.width || 4.5,
      color: opts.color || VERMILION,
      enso: true,
      pulse: opts.pulse !== false,
    });
  }

  text(x, y, str, opts = {}) {
    this.texts.push({
      x, y,
      text: str,
      sub: opts.sub || '',
      color: opts.color || INK,
      size: opts.size || 34,
      life: 0,
      maxLife: opts.dur || 0.95,
      vertical: !!opts.vertical,
      drift: opts.drift || 0,
      seal: opts.seal || false,
    });
  }

  speedLines(x, y, facing = 1, count = 18, width = 380) {
    for (let i = 0; i < count; i++) {
      this.flashLines.push({
        x: x + this.rand(-width * 0.5, width * 0.5),
        y: y + this.rand(-70, 40),
        len: this.rand(50, 220),
        dir: facing,
        life: 0,
        maxLife: this.rand(0.16, 0.34),
        w: this.rand(0.8, 2.2),
      });
    }
  }

  update(dt, levelIndex = 0, wind = 0.6) {
    this.activeLevel = levelIndex;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-(p.drag || 0) * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'ink' || p.type === 'blood') {
        const floorY = GROUND_Y + ((p.size * 7.3) % 46);
        if (p.y >= floorY) {
          this.stampSplat(levelIndex, p.x, floorY, p.size * this.rand(1.1, 2.1), p.color, Math.sign(p.vx) || 1, 1);
          this.particles.splice(i, 1);
        }
      }
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i];
      a.life += dt;
      if (a.follow && a.target && a.life < a.maxLife * 0.45) {
        a.x += (a.target.x + a.target.facing * 34 - a.x) * Math.min(1, dt * 20);
        a.y += (a.target.y - 98 - a.y) * Math.min(1, dt * 20);
      }
      if (a.life >= a.maxLife) this.arcs.splice(i, 1);
    }

    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.life += dt;
      if (s.life >= s.maxLife) this.streaks.splice(i, 1);
    }

    for (let i = this.rays.length - 1; i >= 0; i--) {
      const r = this.rays[i];
      r.life += dt;
      if (r.life >= r.maxLife) this.rays.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) this.rings.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life += dt;
      t.y -= dt * 20;
      t.x += t.drift * dt;
      if (t.life >= t.maxLife) this.texts.splice(i, 1);
    }

    for (let i = this.flashLines.length - 1; i >= 0; i--) {
      const l = this.flashLines[i];
      l.life += dt;
      l.x += l.dir * 620 * dt;
      if (l.life >= l.maxLife) this.flashLines.splice(i, 1);
    }
  }

  drawStainsFor(ctx, levelIndex) {
    const map = this.stainPaths.get(levelIndex);
    if (!map || map.size === 0) return;
    ctx.save();
    for (const [color, path] of map) {
      ctx.globalAlpha = color === INK || color === '#1b1b1e' ? 0.8 : 0.82;
      ctx.fillStyle = color;
      ctx.fill(path);
    }
    ctx.restore();
  }

  drawBehind(ctx) {
    for (const p of this.particles) {
      if (p.type !== 'dust' && p.type !== 'smoke') continue;
      const u = p.life / p.maxLife;
      const alpha = p.alpha * (1 - u) * (p.type === 'smoke' ? 1 : 1.1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.ink ? INK : '#7d766a';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * (1 + u * 1.5), p.size * (0.65 + u * 0.9), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawArcs(ctx) {
    for (const a of this.arcs) {
      const u = a.life / a.maxLife;
      const fade = u < 0.66 ? 1 : Math.pow(1 - (u - 0.66) / 0.34, 1.5);
      const reveal = clamp(u / 0.08, 0.22, 1);
      const sweepEnd = a.a0 + (a.a1 - a.a0) * reveal;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.scale(a.facing, 1);
      ctx.rotate(a.rot || 0);

      const steps = 36;
      const outer = [];
      const inner = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ang = a.a0 + (sweepEnd - a.a0) * t;
        // 两端收锋，中段饱满；前段已干、后段墨浓
        const env = Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.02)), 0.72);
        const tailWeight = 0.35 + 0.65 * t;
        const w = a.width * env * (0.45 + 0.55 * tailWeight);
        const rOuter = a.r + w * 0.32;
        const rInner = a.r - w * 0.95;
        outer.push([Math.cos(ang) * rOuter, Math.sin(ang) * rOuter]);
        inner.push([Math.cos(ang) * rInner, Math.sin(ang) * rInner]);
      }

      // 外圈淡墨晕染
      ctx.globalAlpha = fade * 0.18;
      ctx.fillStyle = a.color;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const ang = a.a0 + (sweepEnd - a.a0) * (i / steps);
        const px = Math.cos(ang) * (a.r + a.width * 0.68);
        const py = Math.sin(ang) * (a.r + a.width * 0.68);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      for (let i = steps; i >= 0; i--) {
        const ang = a.a0 + (sweepEnd - a.a0) * (i / steps);
        const px = Math.cos(ang) * (a.r - a.width * 1.25);
        const py = Math.sin(ang) * (a.r - a.width * 1.25);
        if (i === steps) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // 主体墨弧
      ctx.globalAlpha = fade * 0.9;
      ctx.fillStyle = a.color;
      ctx.beginPath();
      outer.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
      for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
      ctx.closePath();
      ctx.fill();

      // 朱砂锋线
      if (a.accent) {
        ctx.globalAlpha = fade * 0.85;
        ctx.strokeStyle = a.accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 2; i <= steps; i++) {
          const p = outer[i];
          if (i === 2) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
        }
        ctx.stroke();
      }

      // 飞白：宣纸色丝缕从墨弧中擦出
      ctx.strokeStyle = PAPER;
      ctx.lineCap = 'round';
      for (const b of a.bristles) {
        const t0 = Math.max(b.u0, 0.02);
        const t1 = Math.min(b.u1, reveal);
        if (t1 <= t0) continue;
        ctx.globalAlpha = fade * b.alpha * 0.75;
        ctx.lineWidth = b.w;
        ctx.beginPath();
        const segs = 10;
        for (let s = 0; s <= segs; s++) {
          const t = t0 + (t1 - t0) * (s / segs);
          const ang = a.a0 + (a.a1 - a.a0) * t;
          const rr = a.r - a.width * b.offset * 0.48;
          const px = Math.cos(ang) * rr;
          const py = Math.sin(ang) * rr;
          if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // 干笔散锋
      ctx.strokeStyle = a.color;
      for (const b of a.bristles) {
        const t0 = Math.max(b.u1 * 0.72, 0.1);
        const t1 = Math.min(b.u1 + 0.12, 1);
        if (t1 <= t0 || t0 > reveal) continue;
        const te = Math.min(t1, reveal);
        ctx.globalAlpha = fade * b.alpha * 0.55;
        ctx.lineWidth = Math.max(0.6, b.w * 0.45);
        ctx.beginPath();
        for (let s = 0; s <= 5; s++) {
          const t = t0 + (te - t0) * (s / 5);
          const ang = a.a0 + (a.a1 - a.a0) * t;
          const rr = a.r + a.width * (0.28 + b.offset * 0.18);
          const px = Math.cos(ang) * rr;
          const py = Math.sin(ang) * rr;
          if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  drawFront(ctx) {
    // 刀光速度线
    for (const l of this.flashLines) {
      const u = l.life / l.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - u) * 0.55;
      ctx.strokeStyle = INK;
      ctx.lineWidth = l.w;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(l.x - l.dir * l.len * (1 - u * 0.5), l.y);
      ctx.stroke();
      ctx.restore();
    }

    this.drawArcs(ctx);

    // 双刀十字剪（直线收锋刀痕，两端尖细中段饱满）
    for (const s of this.streaks) {
      const u = s.life / s.maxLife;
      const fade = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
      const reveal = clamp(u / 0.1, 0.2, 1);
      const ex = s.x0 + (s.x1 - s.x0) * reveal;
      const ey = s.y0 + (s.y1 - s.y0) * reveal;
      const dx = ex - s.x0, dy = ey - s.y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const hw = s.width * 0.5;
      ctx.save();
      ctx.globalAlpha = fade * 0.94;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(s.x0, s.y0);
      ctx.quadraticCurveTo(s.x0 + dx * 0.45 + nx * hw, s.y0 + dy * 0.45 + ny * hw, ex, ey);
      ctx.quadraticCurveTo(s.x0 + dx * 0.45 - nx * hw, s.y0 + dy * 0.45 - ny * hw, s.x0, s.y0);
      ctx.closePath();
      ctx.fill();
      // 飞白中线与朱砂细锋
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(s.x0 + dx * 0.14, s.y0 + dy * 0.14);
      ctx.lineTo(s.x0 + dx * 0.86, s.y0 + dy * 0.86);
      ctx.stroke();
      ctx.strokeStyle = VERMILION;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s.x0 + nx * hw * 0.5, s.y0 + ny * hw * 0.5);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();
    }

    for (const r of this.rings) {
      const u = r.life / r.maxLife;
      if (r.enso) {
        const pulse = r.pulse ? 1 + Math.sin(r.life * 7) * 0.045 : 1;
        const alpha = clamp((1 - u) * 2.2, 0, 0.88);
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.scale(1, 0.98);
        ctx.strokeStyle = r.color;
        ctx.lineCap = 'round';
        for (let pass = 0; pass < 3; pass++) {
          ctx.globalAlpha = alpha * (pass === 0 ? 0.9 : 0.45);
          ctx.lineWidth = r.width * (pass === 0 ? 1 : 0.45) * pulse;
          ctx.beginPath();
          const start = -Math.PI * 0.62 + pass * 0.03;
          const span = Math.PI * 1.84 * pulse;
          for (let i = 0; i <= 48; i++) {
            const a = start + span * (i / 48);
            const rr = r.r0 * (pass === 2 ? 1.07 : 1 + Math.sin(i * 1.7) * 0.012);
            const px = Math.cos(a) * rr;
            const py = Math.sin(a) * rr;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }
      const rad = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - u, 2.5));
      ctx.save();
      ctx.globalAlpha = (1 - u) * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * (1 - u * 0.7);
      ctx.beginPath();
      if (r.vertical) ctx.ellipse(r.x, r.y, rad * 0.42, rad, 0, 0, Math.PI * 2);
      else ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 弹反放射针芒（金白与朱砂亮线）
    for (const r of this.rays) {
      const u = r.life / r.maxLife;
      const inner = r.r0 + (r.r1 - r.r0) * u * 0.85;
      const outer = r.r0 + (r.r1 - r.r0) * (0.35 + u * 0.65);
      ctx.globalAlpha = Math.pow(1 - u, 1.4);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.w * (1 - u * 0.6);
      ctx.beginPath();
      ctx.moveTo(r.x + Math.cos(r.a) * inner, r.y + Math.sin(r.a) * inner);
      ctx.lineTo(r.x + Math.cos(r.a) * outer, r.y + Math.sin(r.a) * outer);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const p of this.particles) {
      if (p.type === 'dust' || p.type === 'smoke') continue;
      const u = p.life / p.maxLife;
      ctx.save();
      if (p.type === 'spark') {
        ctx.globalAlpha = clamp((1 - u) * 1.4, 0, 1);
        ctx.strokeStyle = p.color;
        ctx.lineCap = 'round';
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028);
        ctx.stroke();
        ctx.globalAlpha *= 0.45;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = p.size * 0.45;
        ctx.stroke();
      } else {
        ctx.globalAlpha = p.alpha * clamp((1 - u) * 1.8, 0, 1);
        ctx.fillStyle = p.color;
        const ang = Math.atan2(p.vy, p.vx);
        const stretch = clamp(Math.hypot(p.vx, p.vy) / 260, 1, 2.8);
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * stretch, p.size * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 书法字与印章提示
    for (const t of this.texts) {
      const u = t.life / t.maxLife;
      const alpha = u < 0.68 ? 1 : Math.pow(1 - (u - 0.68) / 0.32, 1.3);
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${t.size}px ${FONT_BRUSH}`;
      if (t.seal) {
        const w = t.vertical ? t.size * 1.45 : t.size * (t.text.length + 0.65);
        const h = t.vertical ? t.size * (t.text.length + 0.7) : t.size * 1.45;
        ctx.fillStyle = t.color;
        ctx.globalAlpha = clamp(alpha, 0, 1) * 0.92;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
      }
      const drawOne = (str, px, py) => {
        if (!t.seal) {
          ctx.fillStyle = 'rgba(239,232,218,0.94)';
          const o = Math.max(2.2, t.size * 0.085);
          ctx.fillText(str, px - o, py); ctx.fillText(str, px + o, py);
          ctx.fillText(str, px, py - o); ctx.fillText(str, px, py + o);
          ctx.fillText(str, px - o * 0.72, py - o * 0.72); ctx.fillText(str, px + o * 0.72, py + o * 0.72);
          ctx.fillText(str, px - o * 0.72, py + o * 0.72); ctx.fillText(str, px + o * 0.72, py - o * 0.72);
        }
        ctx.fillStyle = t.seal ? '#f4ecdc' : t.color;
        ctx.fillText(str, px, py);
      };
      if (t.vertical) {
        const chars = [...t.text];
        chars.forEach((ch, i) => {
          drawOne(ch, 0, (i - (chars.length - 1) / 2) * t.size * 1.08);
        });
      } else {
        drawOne(t.text, 0, 0);
      }
      if (t.sub) {
        ctx.font = `12px ${FONT_BRUSH}`;
        ctx.fillStyle = 'rgba(27,27,30,0.7)';
        ctx.fillText(t.sub, 0, t.size * 0.85);
      }
      ctx.restore();
    }
  }
}
