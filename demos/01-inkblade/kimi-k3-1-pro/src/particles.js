const random = (a, b) => a + Math.random() * (b - a);

export class InkParticles {
  constructor() { this.particles = []; this.stains = []; this.leaves = []; this.arcs = []; }
  reset() { this.particles.length = 0; this.stains.length = 0; this.arcs.length = 0; }
  makeLeaves(width, height) {
    this.leaves = Array.from({ length: 26 }, () => ({ x: random(0, width), y: random(0, height), size: random(2, 5), speed: random(10, 25), phase: random(0, 6.28), rot: random(0, 6.28), depth: Math.random() }));
  }
  burst(x, y, count = 18, color = '#252b22', force = 180, spark = false) {
    for (let i = 0; i < count; i++) {
      const angle = random(-Math.PI, Math.PI); const speed = random(force * 0.25, force);
      this.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - force * 0.2, life: random(0.22, 0.72), maxLife: 0.72, size: spark ? random(1, 3) : random(1.4, 7), color, gravity: spark ? 110 : 380, spark, rot: random(0, 6.28) });
    }
  }
  dust(x, y, direction = 1) {
    for (let i = 0; i < 7; i++) this.particles.push({ x: x + random(-12, 12), y: y - random(0, 5), vx: random(12, 55) * direction, vy: random(-38, -10), life: random(0.35, 0.7), maxLife: 0.7, size: random(7, 18), color: '#8c8c77', gravity: -5, dust: true, rot: 0 });
  }
  blood(x, y, floor = 548, fatal = false) {
    this.burst(x, y, fatal ? 58 : 20, '#b83227', fatal ? 350 : 180);
    const count = fatal ? 22 : 7;
    for (let i = 0; i < count; i++) this.stains.push({ x: x + random(-85, 85), y: floor + random(-5, 9), rx: random(3, fatal ? 19 : 10), ry: random(1, 4), rot: random(-0.2, 0.2), alpha: random(0.28, 0.65) });
    if (this.stains.length > 130) this.stains.splice(0, this.stains.length - 130);
  }
  arc(x, y, facing, heavy = false, parry = false) {
    this.arcs.push({ x, y, facing, life: heavy ? 0.34 : 0.22, maxLife: heavy ? 0.34 : 0.22, heavy, parry, seed: Math.random() * 4 });
  }
  update(dt, width, height, time) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]; p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.3, dt);
    }
    for (let i = this.arcs.length - 1; i >= 0; i--) { this.arcs[i].life -= dt; if (this.arcs[i].life <= 0) this.arcs.splice(i, 1); }
    for (const leaf of this.leaves) {
      leaf.y += leaf.speed * dt; leaf.x += (14 + Math.sin(time * 0.65 + leaf.phase) * 23) * dt; leaf.rot += dt * (0.5 + leaf.depth);
      if (leaf.y > height + 10) { leaf.y = -15; leaf.x = random(0, width); }
      if (leaf.x > width + 20) leaf.x = -20;
    }
  }
  drawGround(ctx) {
    ctx.save();
    for (const s of this.stains) { ctx.globalAlpha = s.alpha; ctx.fillStyle = '#a53629'; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, s.rot, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  draw(ctx, behind = false) {
    ctx.save();
    for (const leaf of this.leaves) {
      if ((leaf.depth < 0.5) !== behind) continue;
      ctx.globalAlpha = behind ? 0.27 : 0.48; ctx.fillStyle = leaf.depth > 0.6 ? '#46513b' : '#737c5b';
      ctx.save(); ctx.translate(leaf.x, leaf.y); ctx.rotate(leaf.rot); ctx.beginPath(); ctx.moveTo(-leaf.size * 1.7, 0); ctx.quadraticCurveTo(0, -leaf.size, leaf.size * 2.1, 0); ctx.quadraticCurveTo(0, leaf.size * 0.45, -leaf.size * 1.7, 0); ctx.fill(); ctx.restore();
    }
    if (behind) { ctx.restore(); return; }
    for (const p of this.particles) {
      const alpha = Math.min(1, p.life / p.maxLife * 1.7);
      ctx.globalAlpha = alpha * (p.dust ? 0.16 : 0.8); ctx.fillStyle = p.color;
      if (p.spark) { ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032); ctx.stroke(); }
      else { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * (p.dust ? 1.7 : 1), p.size * (p.dust ? 0.5 : 0.62), p.rot, 0, Math.PI * 2); ctx.fill(); }
    }
    for (const a of this.arcs) {
      const t = 1 - a.life / a.maxLife; const alpha = Math.sin(t * Math.PI);
      ctx.save(); ctx.translate(a.x, a.y); ctx.scale(a.facing, 1); ctx.rotate(-0.8 + t * 1.9);
      if (a.parry) { ctx.strokeStyle = `rgba(184,50,39,${alpha})`; ctx.lineWidth = 2; for (let i = 0; i < 9; i++) { const an = i / 9 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(an) * 7, Math.sin(an) * 7); ctx.lineTo(Math.cos(an) * (28 + i * 3), Math.sin(an) * (28 + i * 3)); ctx.stroke(); } }
      else {
        const radius = a.heavy ? 117 : 88;
        const grad = ctx.createLinearGradient(0, -radius, radius, radius); grad.addColorStop(0, `rgba(239,232,218,${alpha * 0.12})`); grad.addColorStop(0.6, `rgba(239,232,218,${alpha})`); grad.addColorStop(1, 'rgba(239,232,218,0)');
        ctx.strokeStyle = '#272d2599'; ctx.lineWidth = a.heavy ? 15 : 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, radius, -1.65, 0.62); ctx.stroke();
        ctx.strokeStyle = grad; ctx.lineWidth = a.heavy ? 7 : 4; ctx.beginPath(); ctx.arc(0, 0, radius, -1.65, 0.55); ctx.stroke();
        ctx.strokeStyle = '#252c2355'; ctx.lineWidth = 1.4; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, radius + 7 + i * 4, -1.5 + i * 0.08, 0.05 + i * 0.07); ctx.stroke(); }
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
