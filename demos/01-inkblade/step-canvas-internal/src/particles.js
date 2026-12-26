import { VIEW_W, VIEW_H, COLORS, clamp, rand, seededRandom } from './utils.js';

const TAU = Math.PI * 2;

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.arcs = [];
    this.ghosts = [];
    this.ambientClock = 0;
    this.leafClock = 0;
    this.stainCanvas = document.createElement('canvas');
    this.stainCanvas.width = VIEW_W;
    this.stainCanvas.height = VIEW_H;
    this.stainCtx = this.stainCanvas.getContext('2d');
    this.random = seededRandom(9417);
  }

  clear({ keepStains = false } = {}) {
    this.particles.length = 0;
    this.arcs.length = 0;
    this.ghosts.length = 0;
    if (!keepStains) {
      this.stainCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  spawnAmbient(dt, intensity = 1) {
    this.ambientClock += dt;
    this.leafClock += dt;
    if (this.ambientClock > 0.11) {
      this.ambientClock = 0;
      this.particles.push({
        type: 'dust',
        x: rand(80, VIEW_W - 80),
        y: rand(120, 560),
        vx: rand(4, 16),
        vy: rand(-3, 3),
        life: rand(2.8, 5.5),
        maxLife: 5.5,
        size: rand(0.7, 2.1),
        alpha: rand(0.08, 0.22),
        rot: 0,
        vr: 0,
        gravity: 0,
        drag: 0.2,
      });
    }
    if (this.leafClock > rand(0.55, 1.15) * intensity) {
      this.leafClock = 0;
      this.particles.push({
        type: 'leaf',
        x: rand(40, VIEW_W - 40),
        y: rand(-30, 80),
        vx: rand(12, 34),
        vy: rand(18, 38),
        life: rand(7, 11),
        maxLife: 11,
        size: rand(4, 8),
        alpha: rand(0.35, 0.72),
        rot: rand(0, TAU),
        vr: rand(-1.8, 1.8),
        gravity: 2,
        drag: 0.03,
        phase: rand(0, TAU),
      });
    }
  }

  dust(x, y, direction = 0, count = 8) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        type: 'dust',
        x: x + rand(-16, 16),
        y: y + rand(-4, 2),
        vx: direction * rand(18, 75) + rand(-22, 22),
        vy: rand(-28, -6),
        life: rand(0.35, 0.75),
        maxLife: 0.75,
        size: rand(2, 6),
        alpha: rand(0.12, 0.3),
        rot: 0,
        vr: 0,
        gravity: 22,
        drag: 2.2,
      });
    }
  }

  inkBurst(x, y, count = 18, power = 1) {
    for (let i = 0; i < count; i++) {
      const angle = rand(0, TAU);
      const speed = rand(45, 260) * power;
      this.particles.push({
        type: 'ink',
        x: x + rand(-7, 7),
        y: y + rand(-10, 10),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(10, 80),
        life: rand(0.45, 1.15),
        maxLife: 1.15,
        size: rand(1.5, 7.5) * power,
        alpha: rand(0.45, 0.95),
        rot: rand(0, TAU),
        vr: rand(-6, 6),
        gravity: 250,
        drag: 1.1,
      });
    }
  }

  vermilionBurst(x, y, count = 16, power = 1) {
    for (let i = 0; i < count; i++) {
      const angle = rand(0, TAU);
      const speed = rand(60, 300) * power;
      this.particles.push({
        type: 'blood',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(20, 100),
        life: rand(0.6, 1.4),
        maxLife: 1.4,
        size: rand(1.2, 5.5) * power,
        alpha: rand(0.55, 0.95),
        rot: rand(0, TAU),
        vr: rand(-8, 8),
        gravity: 320,
        drag: 0.9,
      });
    }
  }

  sparks(x, y, direction = 1, count = 22) {
    for (let i = 0; i < count; i++) {
      const angle = rand(-1.15, 1.15);
      const speed = rand(130, 520);
      this.particles.push({
        type: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed * direction + rand(-50, 50),
        vy: Math.sin(angle) * speed,
        life: rand(0.16, 0.42),
        maxLife: 0.42,
        size: rand(1, 2.8),
        alpha: 1,
        rot: angle,
        vr: 0,
        gravity: 160,
        drag: 2.6,
      });
    }
    this.arcs.push({
      x,
      y,
      facing: direction,
      life: 0.24,
      maxLife: 0.24,
      radius: rand(54, 78),
      color: '#f6e7bd',
      width: 5,
    });
  }

  slash(x, y, direction, heavy = false, charged = false) {
    this.arcs.push({
      x,
      y,
      facing: direction,
      life: heavy ? 0.34 : 0.23,
      maxLife: heavy ? 0.34 : 0.23,
      radius: heavy ? 128 : 88,
      color: charged ? COLORS.vermilionLight : COLORS.paperLight,
      width: heavy ? 11 : 6,
      heavy,
      charged,
    });
    if (heavy) {
      this.inkBurst(x + direction * 50, y - 70, charged ? 12 : 7, 0.65);
    }
  }

  addGhost(fighter) {
    this.ghosts.push({
      x: fighter.x,
      y: fighter.y,
      facing: fighter.facing,
      state: fighter.state,
      stateTime: fighter.stateTime,
      weapon: fighter.weapon,
      isPlayer: fighter.isPlayer,
      life: 0.32,
      maxLife: 0.32,
    });
    if (this.ghosts.length > 12) this.ghosts.shift();
  }

  addStain(x, y, scale = 1) {
    const ctx = this.stainCtx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale * 0.42);
    const rng = seededRandom(Math.floor(x * 31 + y * 17));
    for (let i = 0; i < 34; i++) {
      const angle = rng() * TAU;
      const dist = rng() * 88;
      const radius = 1 + rng() * 9;
      ctx.globalAlpha = 0.12 + rng() * 0.34;
      ctx.fillStyle = i % 7 === 0 ? COLORS.vermilion : COLORS.ink;
      ctx.beginPath();
      ctx.ellipse(Math.cos(angle) * dist, Math.sin(angle) * dist * 0.55, radius, radius * (0.45 + rng()), angle, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.type === 'leaf') {
        p.phase += dt * 2.2;
        p.vx += Math.sin(p.phase) * 8 * dt;
        p.x += (p.vx + Math.sin(p.phase) * 16) * dt;
        p.y += p.vy * dt;
      } else {
        p.vx *= Math.exp(-p.drag * dt);
        p.vy *= Math.exp(-p.drag * dt * 0.35);
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      p.rot += p.vr * dt;
      if (p.y > VIEW_H + 30) this.particles.splice(i, 1);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    }
  }

  drawStains(ctx) {
    ctx.drawImage(this.stainCanvas, 0, 0);
  }

  draw(ctx) {
    ctx.save();
    for (const p of this.particles) {
      const life = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha * Math.min(1, life * 2.5);
      if (p.type === 'dust') {
        ctx.fillStyle = COLORS.tea;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1.5 - life * 0.5), 0, TAU);
        ctx.fill();
      } else if (p.type === 'leaf') {
        ctx.fillStyle = '#3f4a3c';
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.quadraticCurveTo(0, -p.size * 0.55, p.size, 0);
        ctx.quadraticCurveTo(0, p.size * 0.45, -p.size, 0);
        ctx.fill();
        ctx.strokeStyle = 'rgba(239,232,218,.35)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(p.size, 0);
        ctx.stroke();
      } else if (p.type === 'spark') {
        ctx.strokeStyle = p.life > p.maxLife * 0.55 ? '#fff8dc' : COLORS.vermilionLight;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(-p.vx * 0.022, -p.vy * 0.022);
        ctx.lineTo(0, 0);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.type === 'blood' ? COLORS.vermilion : COLORS.ink;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * (0.55 + life * 0.5), p.rot, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const arc of this.arcs) {
      const t = 1 - arc.life / arc.maxLife;
      const alpha = Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.9;
      ctx.save();
      ctx.translate(arc.x, arc.y);
      ctx.scale(arc.facing, 1);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      const radius = arc.radius * (0.75 + t * 0.35);
      ctx.strokeStyle = arc.heavy ? 'rgba(27,27,30,.42)' : 'rgba(27,27,30,.24)';
      ctx.lineWidth = arc.width + 7;
      ctx.beginPath();
      ctx.arc(0, 0, radius, -1.25 + t * 0.2, 0.72 + t * 0.2);
      ctx.stroke();
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.width;
      ctx.beginPath();
      ctx.arc(0, 0, radius, -1.25 + t * 0.2, 0.72 + t * 0.2);
      ctx.stroke();
      if (arc.charged) {
        ctx.strokeStyle = 'rgba(184,50,39,.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 8, -1.2, 0.68);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
