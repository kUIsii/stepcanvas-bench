// 粒子、竹叶、水墨飞溅、飞白刀弧、波纹与残影系统

import { PALETTE, WORLD } from './levels.js';
import { clamp, randRange } from './utils.js';

export class ParticleSystem {
  constructor() {
    this.leaves = [];
    this.motes = [];
    this.drops = [];
    this.sparks = [];
    this.puffs = [];
    this.rings = [];
    this.slashes = [];
    this.afterimages = [];
    this.rain = [];
    this.wind = 28;
    this.windTime = 0;
  }

  configureAtmosphere(atmo) {
    this.wind = atmo.windBase || 28;
    this.leaves.length = 0;
    this.motes.length = 0;
    this.rain.length = 0;

    for (let i = 0; i < atmo.leafCount; i++) {
      this.leaves.push(this._makeLeaf(atmo, true));
    }
    for (let i = 0; i < 30; i++) {
      this.motes.push({
        x: randRange(0, WORLD.width),
        y: randRange(60, WORLD.groundY),
        vx: randRange(6, 18),
        vy: randRange(-6, 6),
        r: randRange(1.0, 2.3),
        phase: randRange(0, Math.PI * 2),
        alpha: randRange(0.12, 0.34),
      });
    }
    if (atmo.hasMistRain) {
      for (let i = 0; i < 42; i++) {
        this.rain.push({
          x: randRange(0, WORLD.width + 200),
          y: randRange(-100, WORLD.groundY),
          len: randRange(18, 42),
          speed: randRange(440, 660),
          alpha: randRange(0.06, 0.14),
        });
      }
    }
  }

  clearCombat() {
    this.drops.length = 0;
    this.sparks.length = 0;
    this.puffs.length = 0;
    this.rings.length = 0;
    this.slashes.length = 0;
    this.afterimages.length = 0;
  }

  _makeLeaf(atmo, scatterX = false) {
    const isAlt = Math.random() < (atmo.leafAlt === PALETTE.cinnabar ? 0.34 : 0.28);
    return {
      x: scatterX ? randRange(-40, WORLD.width + 40) : randRange(-60, WORLD.width * 0.85),
      y: scatterX ? randRange(-30, WORLD.groundY - 20) : randRange(-60, -12),
      len: randRange(7, 15),
      w: randRange(2.2, 4.2),
      rot: randRange(0, Math.PI * 2),
      vrot: randRange(-2.6, 2.6),
      vx: randRange(18, 52),
      vy: randRange(28, 62),
      swayPhase: randRange(0, Math.PI * 2),
      swayAmp: randRange(18, 46),
      depth: randRange(0.55, 1.15),
      color: isAlt ? atmo.leafAlt : atmo.leafColor,
      alpha: randRange(0.38, 0.78),
      isPetal: atmo.leafAlt === PALETTE.cinnabar && isAlt,
    };
  }

  spawnDust(x, y, dir = 1, count = 4, scale = 1) {
    for (let i = 0; i < count; i++) {
      this.puffs.push({
        x: x + randRange(-8, 8),
        y: y - randRange(2, 10),
        vx: dir * randRange(18, 72) + randRange(-20, 20),
        vy: randRange(-32, -6),
        r: randRange(5, 12) * scale,
        grow: randRange(16, 30) * scale,
        life: randRange(0.28, 0.55),
        age: 0,
        alpha: randRange(0.16, 0.32),
        color: PALETTE.mist,
      });
    }
  }

  spawnInkBurst(x, y, dir = 1, count = 16, cinnabarRatio = 0.25, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const spread = randRange(-1.05, 0.78);
      const speed = randRange(110, 480) * speedScale;
      const isCinnabar = Math.random() < cinnabarRatio;
      this.drops.push({
        x: x + randRange(-6, 6),
        y: y + randRange(-12, 10),
        vx: Math.cos(spread) * speed * dir + randRange(-40, 40),
        vy: Math.sin(spread) * speed - randRange(40, 140) * speedScale,
        r: isCinnabar ? randRange(2.2, 6.2) : randRange(2.0, 7.2),
        life: randRange(0.55, 1.35),
        age: 0,
        color: isCinnabar
          ? Math.random() < 0.4 ? PALETTE.cinnabarBright : PALETTE.cinnabar
          : PALETTE.ink,
        cinnabar: isCinnabar,
        stampOnGround: true,
        streak: Math.random() < 0.55,
      });
    }
  }

  spawnParrySparks(x, y, dir = 1, big = false) {
    const count = big ? 22 : 14;
    for (let i = 0; i < count; i++) {
      const ang = randRange(-Math.PI, Math.PI);
      const speed = randRange(190, big ? 760 : 540);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * speed + dir * randRange(-40, 70),
        vy: Math.sin(ang) * speed,
        len: randRange(12, big ? 34 : 24),
        w: randRange(1.5, big ? 3.2 : 2.3),
        life: randRange(0.14, big ? 0.34 : 0.24),
        age: 0,
        color: i % 3 === 0 ? PALETTE.ivory : i % 3 === 1 ? PALETTE.cinnabarBright : '#f2c894',
      });
    }
    this.rings.push({
      x,
      y,
      r: 8,
      maxR: big ? 132 : 84,
      w: big ? 4.5 : 3,
      color: big ? PALETTE.cinnabarBright : PALETTE.ivory,
      inkEdge: true,
      life: big ? 0.38 : 0.26,
      age: 0,
    });
    if (big) {
      this.rings.push({
        x,
        y,
        r: 14,
        maxR: 185,
        w: 2,
        color: PALETTE.ink,
        inkEdge: false,
        life: 0.44,
        age: 0,
      });
    }
  }

  spawnGuardRipple(x, y) {
    this.rings.push({
      x,
      y,
      r: 6,
      maxR: 54,
      w: 2.2,
      color: PALETTE.inkMid,
      inkEdge: false,
      life: 0.22,
      age: 0,
    });
    for (let i = 0; i < 6; i++) {
      const ang = randRange(-Math.PI, Math.PI);
      const sp = randRange(90, 220);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        len: randRange(7, 13),
        w: 1.5,
        life: randRange(0.1, 0.17),
        age: 0,
        color: PALETTE.ivory,
      });
    }
  }

  spawnPostureRing(x, y) {
    this.rings.push({
      x,
      y,
      r: 18,
      maxR: 170,
      w: 5.2,
      color: PALETTE.cinnabar,
      inkEdge: true,
      life: 0.48,
      age: 0,
    });
  }

  spawnSlashArc({ x, y, radius, startAngle, endAngle, facing, thickness = 26, color = 'ink', duration = 0.22, isExecution = false }) {
    this.slashes.push({
      x,
      y,
      radius,
      startAngle,
      endAngle,
      facing,
      thickness,
      color,
      duration,
      age: 0,
      isExecution,
      seed: Math.random() * 100,
    });
  }

  spawnAfterimage(snapshot) {
    this.afterimages.push({
      ...snapshot,
      age: 0,
      life: 0.28,
    });
  }

  update(dt, atmo, stampGroundFn) {
    this.windTime += dt;
    const gust = this.wind + Math.sin(this.windTime * 0.65) * 16 + Math.sin(this.windTime * 1.9) * 8;

    for (let i = 0; i < this.leaves.length; i++) {
      const l = this.leaves[i];
      l.x += (l.vx + gust * 0.9 * l.depth + Math.sin(this.windTime * 1.6 + l.swayPhase) * l.swayAmp) * dt;
      l.y += (l.vy * l.depth + Math.cos(this.windTime * 2.1 + l.swayPhase) * 9) * dt;
      l.rot += l.vrot * dt;
      if (l.y > WORLD.groundY + 12 || l.x > WORLD.width + 90 || l.x < -90) {
        this.leaves[i] = this._makeLeaf(atmo, false);
        if (Math.random() < 0.45 && gust > 20) {
          this.leaves[i].x = -24;
          this.leaves[i].y = randRange(40, WORLD.groundY - 90);
        }
      }
    }

    for (const m of this.motes) {
      m.x += (m.vx + gust * 0.16) * dt;
      m.y += (m.vy + Math.sin(this.windTime + m.phase) * 7) * dt;
      if (m.x > WORLD.width + 10) m.x = -10;
      if (m.y < 30) m.y = WORLD.groundY - 20;
      if (m.y > WORLD.groundY) m.y = 50;
    }

    for (const r of this.rain) {
      r.x -= gust * 1.3 * dt;
      r.y += r.speed * dt;
      if (r.y > WORLD.groundY + 20) {
        r.y = randRange(-120, -20);
        r.x = randRange(-40, WORLD.width + 260);
      }
    }

    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.puffs.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.18, dt);
      p.r += p.grow * dt;
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      if (d.age >= d.life) {
        this.drops.splice(i, 1);
        continue;
      }
      d.vy += 920 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y >= WORLD.groundY && d.stampOnGround) {
        if (stampGroundFn) {
          stampGroundFn(d.x, d.r * randRange(1.2, 2.3), d.cinnabar, Math.abs(d.vx) > 150);
        }
        this.drops.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      if (s.age >= s.life) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.06, dt);
      s.vy *= Math.pow(0.06, dt);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.life) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = clamp(r.age / r.life, 0, 1);
      r.r = r.maxR * (1 - Math.pow(1 - t, 3));
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const sl = this.slashes[i];
      sl.age += dt;
      if (sl.age >= sl.duration) {
        this.slashes.splice(i, 1);
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.age += dt;
      if (a.age >= a.life) {
        this.afterimages.splice(i, 1);
      }
    }
  }
}
