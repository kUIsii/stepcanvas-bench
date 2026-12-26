const TAU = Math.PI * 2;
const ink = '#252d24';

function seeded(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function line(ctx, points, color, width = 1) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]); for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]); ctx.stroke(); }

export class InkRenderer {
  constructor(canvas, particles) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.particles = particles;
    this.width = 1280; this.height = 720; this.scale = 1; this.time = 0;
    this.paper = this.makePaper(); this.grain = this.makeGrain();
    this.background = document.createElement('canvas');
    this.backgroundContext = this.background.getContext('2d', { alpha: false });
    this.bambooBack = document.createElement('canvas');
    this.bambooFront = document.createElement('canvas');
    this.texture = document.createElement('canvas');
    this.resize(); window.addEventListener('resize', () => this.resize());
  }
  makePaper() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 320;
    const ctx = canvas.getContext('2d'); const rand = seeded(32);
    ctx.fillStyle = '#ede5d6'; ctx.fillRect(0, 0, 320, 320);
    for (let i = 0; i < 3900; i++) { const a = rand() * 0.075; ctx.fillStyle = rand() > 0.4 ? `rgba(82,74,54,${a})` : `rgba(255,255,246,${a + 0.035})`; ctx.fillRect(rand() * 320, rand() * 320, rand() * 1.4 + 0.3, rand() * 1.2 + 0.3); }
    for (let i = 0; i < 220; i++) { const x = rand() * 320, y = rand() * 320; ctx.strokeStyle = `rgba(110,96,71,${rand() * 0.042})`; ctx.lineWidth = 0.45; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 6, y - 2, x + rand() * 25, y + rand() * 4); ctx.stroke(); }
    return canvas;
  }
  makeGrain() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 180;
    const ctx = canvas.getContext('2d'); const image = ctx.createImageData(180, 180); const rand = seeded(17);
    for (let i = 0; i < image.data.length; i += 4) { const n = rand(); image.data[i] = 70; image.data[i + 1] = 66; image.data[i + 2] = 47; image.data[i + 3] = n * 22; }
    ctx.putImageData(image, 0, 0); return canvas;
  }
  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); const w = window.innerWidth, h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); this.dpr = dpr;
    this.scale = h / 720; this.width = w / this.scale; this.height = 720;
    this.background.width = Math.ceil(this.width); this.background.height = 720;
    const bg = this.backgroundContext;
    bg.fillStyle = bg.createPattern(this.paper, 'repeat'); bg.fillRect(0, 0, this.width, 720);
    this.drawSky(bg, this.width); this.drawMountains(bg, this.width); this.drawCourtyard(bg, this.width, 0);
    this.texture.width = this.background.width; this.texture.height = 720;
    const texture = this.texture.getContext('2d');
    texture.fillStyle = texture.createPattern(this.grain, 'repeat'); texture.fillRect(0, 0, this.width, 720);
    this.drawVignette(texture, this.width);
    this.paintBamboo(this.bambooBack, false);
    this.paintBamboo(this.bambooFront, true);
    this.particles.makeLeaves(this.width, this.height);
  }
  render(game, dt) {
    this.time += dt;
    const ctx = this.ctx; ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, 0, 0);
    const w = this.width, floor = 541;
    ctx.drawImage(this.background, 0, 0);
    // The lower terrace belongs to the duel: a pale breathing space behind silhouettes.
    const duelWash = ctx.createLinearGradient(0, 330, 0, 570);
    duelWash.addColorStop(0, 'rgba(239,232,218,0)'); duelWash.addColorStop(0.55, 'rgba(239,232,218,.27)'); duelWash.addColorStop(1, 'rgba(239,232,218,0)');
    ctx.fillStyle = duelWash; ctx.fillRect(0, 320, w, 265);
    this.particles.drawGround(ctx);
    this.particles.draw(ctx, true);
    this.drawBamboo(ctx, this.bambooBack, 0);
    ctx.save();
    if (game.shake > 0) ctx.translate((Math.random() - 0.5) * game.shake * 2, (Math.random() - 0.5) * game.shake);
    if (game.phase === 'title') {
      this.drawFighter(ctx, game.player, { x: w * 0.605, scale: 1.06, facing: 1 });
      this.drawFighter(ctx, game.enemy, { x: w * 0.827, scale: 1.09, facing: -1 });
      this.drawIntentLine(ctx, w * 0.62, floor + 3, w * 0.82);
    } else {
      for (const fighter of [game.enemy, game.player]) {
        if (!fighter) continue;
        if (fighter.state === 'dodge') this.drawAfterimages(ctx, fighter);
        this.drawShadow(ctx, fighter);
        this.drawFighter(ctx, fighter);
      }
    }
    this.particles.draw(ctx, false);
    ctx.restore();
    this.drawBamboo(ctx, this.bambooFront, 2.7);
    this.drawForeground(ctx, w);
    ctx.drawImage(this.texture, 0, 0);
    if (game.flash > 0) { ctx.fillStyle = `rgba(250,246,232,${Math.min(0.86, game.flash * 5)})`; ctx.fillRect(0, 0, w, 720); }
    if (game.phase === 'execute') { ctx.fillStyle = `rgba(236,229,211,${Math.sin(game.phaseTime * 4) * 0.12})`; ctx.fillRect(0, 0, w, 720); }
  }
  drawSky(ctx, w) {
    const wash = ctx.createRadialGradient(w * 0.68, 235, 15, w * 0.65, 290, w * 0.65);
    wash.addColorStop(0, 'rgba(250,245,230,.55)'); wash.addColorStop(0.6, 'rgba(228,226,205,.13)'); wash.addColorStop(1, 'rgba(137,149,120,.11)');
    ctx.fillStyle = wash; ctx.fillRect(0, 0, w, 570);
    ctx.save(); ctx.globalAlpha = 0.17; ctx.fillStyle = '#b86c50'; ctx.beginPath(); ctx.arc(w * 0.712, 168, 49, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.07; ctx.beginPath(); ctx.arc(w * 0.712, 168, 52, 0, TAU); ctx.fill(); ctx.restore();
    const rand = seeded(9); ctx.fillStyle = '#48523d';
    for (let i = 0; i < 6; i++) { const x = w * 0.49 + i * 26, y = 151 + Math.sin(i * 1.7) * 15; ctx.save(); ctx.globalAlpha = 0.24; ctx.translate(x, y); ctx.rotate(rand() - 0.5); ctx.beginPath(); ctx.moveTo(-6, 1); ctx.quadraticCurveTo(-2, -3, 0, 0); ctx.quadraticCurveTo(4, -4, 8, 0); ctx.lineTo(1, 1); ctx.lineTo(-6, 1); ctx.fill(); ctx.restore(); }
  }
  drawMountains(ctx, w) {
    const drift = Math.sin(this.time * 0.035) * 7;
    const layers = [
      { base: 359, amp: 128, color: '#a7ae99', alpha: 0.18, seed: 4, offset: 0.02 },
      { base: 402, amp: 102, color: '#899782', alpha: 0.18, seed: 11, offset: 0.055 },
      { base: 448, amp: 59, color: '#727e67', alpha: 0.19, seed: 23, offset: -0.04 }
    ];
    for (let l = 0; l < layers.length; l++) {
      const layer = layers[l], rand = seeded(layer.seed); ctx.save(); ctx.globalAlpha = layer.alpha; ctx.fillStyle = layer.color;
      const shift = drift * (l + 1) + w * layer.offset;
      ctx.beginPath(); ctx.moveTo(-80, 480);
      for (let x = -80; x <= w + 80; x += 11) {
        const nx = (x - shift) / w;
        const y = layer.base - Math.abs(Math.sin(nx * 7.1 + l)) * layer.amp - Math.sin(nx * 19 + l * 2) * 20 - rand() * 3;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w + 80, 495); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = layer.alpha * 0.35; ctx.strokeStyle = '#68735f'; ctx.lineWidth = 0.7; ctx.stroke(); ctx.restore();
    }
    ctx.save();
    const mist = ctx.createLinearGradient(0, 294, 0, 480); mist.addColorStop(0, 'rgba(239,232,218,0)'); mist.addColorStop(0.45, 'rgba(239,232,218,.72)'); mist.addColorStop(0.65, 'rgba(239,232,218,.85)'); mist.addColorStop(1, 'rgba(239,232,218,0)');
    ctx.fillStyle = mist; ctx.fillRect(0, 270, w, 230); ctx.restore();
  }
  drawCourtyard(ctx, w, level) {
    const horizon = 455;
    ctx.save(); ctx.globalAlpha = 0.37;
    ctx.fillStyle = '#78836c'; ctx.beginPath(); ctx.moveTo(0, 419); ctx.bezierCurveTo(w * 0.2, 401, w * 0.28, 431, w * 0.47, 414); ctx.bezierCurveTo(w * 0.7, 397, w * 0.85, 423, w, 405); ctx.lineTo(w, 476); ctx.lineTo(0, 476); ctx.fill();
    // An old courtyard wall and tiled gate, drawn as dilute woodblock lines.
    ctx.fillStyle = '#b5b6a0'; ctx.fillRect(0, 389, w * 0.43, 65);
    ctx.strokeStyle = '#717a64'; ctx.lineWidth = 1;
    for (let y = 400; y < 451; y += 13) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w * 0.43, y); ctx.stroke(); }
    for (let row = 0; row < 4; row++) for (let x = (row % 2) * 22; x < w * 0.43; x += 43) { ctx.beginPath(); ctx.moveTo(x, 389 + row * 13); ctx.lineTo(x, 401 + row * 13); ctx.stroke(); }
    const tx = w * 0.355, ty = 325;
    ctx.fillStyle = '#77836d'; ctx.fillRect(tx - 54, ty + 38, 109, 100);
    ctx.fillStyle = '#bfc0aa'; ctx.fillRect(tx - 43, ty + 46, 87, 89);
    ctx.fillStyle = '#5d6856'; ctx.fillRect(tx - 27, ty + 70, 55, 65);
    ctx.fillStyle = '#afb29b'; ctx.fillRect(tx - 20, ty + 75, 40, 60);
    ctx.fillStyle = '#4c5849';
    ctx.beginPath(); ctx.moveTo(tx - 89, ty + 40); ctx.quadraticCurveTo(tx - 35, ty + 29, tx, ty + 8); ctx.quadraticCurveTo(tx + 42, ty + 30, tx + 91, ty + 38); ctx.lineTo(tx + 76, ty + 47); ctx.quadraticCurveTo(tx + 30, ty + 40, tx, ty + 24); ctx.quadraticCurveTo(tx - 35, ty + 42, tx - 78, ty + 49); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#a6ac94'; ctx.lineWidth = 1;
    for (let i = -70; i <= 70; i += 10) { ctx.beginPath(); ctx.moveTo(tx + i, ty + 40 - (70 - Math.abs(i)) * 0.25); ctx.lineTo(tx + i * 1.12, ty + 42); ctx.stroke(); }
    // Ground wash and irregular flagstones.
    const ground = ctx.createLinearGradient(0, horizon, 0, 720); ground.addColorStop(0, 'rgba(145,151,123,.18)'); ground.addColorStop(0.35, 'rgba(150,148,119,.06)'); ground.addColorStop(1, 'rgba(125,128,99,.13)');
    ctx.globalAlpha = 1; ctx.fillStyle = ground; ctx.fillRect(0, horizon, w, 720 - horizon);
    ctx.strokeStyle = 'rgba(100,108,85,.18)'; ctx.lineWidth = 0.8;
    for (let row = 0; row < 8; row++) {
      const y = 465 + row * row * 4.3;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.3, y - 1, w * 0.6, y + 3, w, y + 1); ctx.stroke();
      const spacing = 58 + row * 20;
      for (let x = -spacing + (row % 2) * spacing * 0.5; x < w; x += spacing) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (x - w / 2) * 0.033, y + 12 + row * 5); ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(67,78,57,.19)'; ctx.beginPath(); ctx.moveTo(0, 546); ctx.bezierCurveTo(w * 0.3, 543, w * 0.7, 547, w, 543); ctx.stroke();
    this.drawStoneLantern(ctx, w * 0.90, 444, 0.8);
    this.drawStoneLantern(ctx, w * 0.48, 465, 0.44);
    // Sparse grasses in the seams.
    const rand = seeded(41); ctx.strokeStyle = 'rgba(73,86,58,.32)';
    for (let i = 0; i < 44; i++) { const x = rand() * w, y = 477 + rand() * 135; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 3, y - 9, x - 7, y - 11); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 1, y - 12, x + 5, y - 16); ctx.stroke(); }
    ctx.restore();
  }
  drawStoneLantern(ctx, x, y, scale) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.fillStyle = '#737b65'; ctx.strokeStyle = '#616c57'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-22, 1); ctx.lineTo(23, 1); ctx.lineTo(17, 8); ctx.lineTo(-17, 8); ctx.closePath(); ctx.fill();
    ctx.fillRect(-6, -56, 12, 57); ctx.beginPath(); ctx.moveTo(-17, -57); ctx.lineTo(17, -57); ctx.lineTo(14, -80); ctx.lineTo(-14, -80); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9d8bf'; ctx.fillRect(-7, -75, 14, 14);
    ctx.fillStyle = '#626e58'; ctx.beginPath(); ctx.moveTo(-28, -81); ctx.lineTo(28, -81); ctx.lineTo(15, -92); ctx.lineTo(-13, -92); ctx.closePath(); ctx.fill(); ctx.fillRect(-3, -99, 6, 7); ctx.restore();
  }
  drawBamboo(ctx, layer, phase) {
    const sway = Math.sin(this.time * 0.72 + phase) * 3.2;
    ctx.save(); ctx.translate(sway, 0); ctx.transform(1, 0, -sway * 0.00065, 1, 0, 0);
    ctx.drawImage(layer, 0, 0); ctx.restore();
  }
  paintBamboo(canvas, foreground) {
    canvas.width = this.background.width; canvas.height = 720;
    const ctx = canvas.getContext('2d'); const w = this.width;
    this.paintBambooTime = 0;
    const clusters = foreground ? [{ x: w + 7, y: 570, s: 1.25, dir: -1, a: 0.45 }, { x: 10, y: 502, s: 0.75, dir: 1, a: 0.19 }] : [{ x: w * 0.94, y: 495, s: 0.91, dir: -1, a: 0.35 }, { x: w * 0.075, y: 455, s: 0.70, dir: 1, a: 0.21 }, { x: w * 0.45, y: 442, s: 0.42, dir: 1, a: 0.14 }];
    const rand = seeded(foreground ? 82 : 64);
    for (const cluster of clusters) {
      ctx.save(); ctx.translate(cluster.x, cluster.y); ctx.scale(cluster.s * cluster.dir, cluster.s); ctx.globalAlpha = cluster.a;
      const sway = Math.sin(this.paintBambooTime * 0.68 + cluster.x) * 3;
      for (let stem = 0; stem < 4; stem++) {
        const bx = stem * 24 - 28, height = 280 + rand() * 145, bend = 25 + stem * 7 + sway;
        ctx.strokeStyle = stem % 2 ? '#45563d' : '#647352'; ctx.lineWidth = 3.4 - stem * 0.4; ctx.beginPath(); ctx.moveTo(bx, 0); ctx.bezierCurveTo(bx - 8, -height * 0.4, bx + bend * 0.3, -height * 0.8, bx + bend, -height); ctx.stroke();
        for (let n = 1; n < 7; n++) {
          const t = n / 7, nx = bx + bend * t * t, ny = -height * t;
          ctx.strokeStyle = '#334b33'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(nx - 3, ny); ctx.lineTo(nx + 3, ny + 1); ctx.stroke();
          if (n < 3) continue;
          const side = (n + stem) % 2 ? 1 : -1, length = 30 + rand() * 32;
          ctx.beginPath(); ctx.moveTo(nx, ny); ctx.quadraticCurveTo(nx + side * length * 0.6, ny - 16, nx + side * length, ny - 9); ctx.stroke();
          for (let leaf = 0; leaf < 5; leaf++) {
            const lt = leaf / 5, lx = nx + side * length * lt, ly = ny - Math.sin(lt * Math.PI) * 11;
            this.drawLeaf(ctx, lx, ly, side * (0.2 + rand() * 0.9), 7 + rand() * 6, stem % 2 ? '#334c34' : '#596b48');
          }
        }
      }
      ctx.restore();
    }
  }
  drawLeaf(ctx, x, y, angle, size, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(size * 0.7, -size * 0.30, size * 1.8, 0); ctx.quadraticCurveTo(size * 0.75, size * 0.37, 0, 0); ctx.fill(); ctx.restore();
  }
  drawForeground(ctx, w) {
    ctx.save(); ctx.globalAlpha = 0.37; ctx.strokeStyle = '#414b39'; ctx.lineCap = 'round';
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w + 15, 68); ctx.bezierCurveTo(w - 40, 82, w - 82, 129, w - 157, 150); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(w - 72, 109); ctx.quadraticCurveTo(w - 115, 73, w - 156, 62); ctx.moveTo(w - 116, 135); ctx.quadraticCurveTo(w - 171, 126, w - 215, 84); ctx.stroke();
    const leaves = [[w - 149, 65, 2.8], [w - 137, 72, 2.1], [w - 177, 116, 2.8], [w - 201, 95, 2.3], [w - 118, 130, 0.9], [w - 167, 149, 0.6]];
    for (const leaf of leaves) this.drawLeaf(ctx, ...leaf, 15, '#3b4935'); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.14; ctx.fillStyle = '#73765b'; ctx.beginPath(); ctx.moveTo(0, 679); for (let x = 0; x <= w; x += 20) ctx.lineTo(x, 672 + Math.sin(x * 0.039) * 7 + Math.sin(x * 0.07) * 3); ctx.lineTo(w, 720); ctx.lineTo(0, 720); ctx.fill(); ctx.restore();
  }
  drawIntentLine(ctx, x1, y, x2) { ctx.save(); ctx.strokeStyle = 'rgba(66,74,57,.19)'; ctx.lineWidth = 1; ctx.setLineDash([2, 7]); ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); ctx.restore(); }
  drawShadow(ctx, f) { ctx.save(); ctx.globalAlpha = f.state === 'dead' ? 0.08 : 0.16; ctx.fillStyle = '#45513c'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 2, f.state === 'dead' ? 70 : 34, 5, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  drawAfterimages(ctx, f) {
    for (let i = 4; i < f.trail.length; i += 3) { const trail = f.trail[i]; const ghost = Object.create(f); ghost.x = trail.x; ghost.state = 'dodge'; ghost.stateTime = trail.stateTime; this.drawFighter(this.ctx, ghost, { alpha: 0.10 * (1 - i / f.trail.length) }); }
  }
  getPose(f) {
    const t = f.stateTime, p = Math.min(1, f.progress);
    let lean = 0, crouch = 0, bodyRot = 0, sword = -0.43, handX = 28, handY = -85, frontFoot = 23, backFoot = -23, headTilt = 0, offX = 0;
    if (f.state === 'run') { const s = Math.sin(f.time * 12); lean = 0.14; crouch = 3 + Math.abs(s) * 3; frontFoot = s * 29; backFoot = -s * 28; sword = -0.7; handX = 20; }
    if (f.state === 'block' || f.state === 'parry') { crouch = 9; lean = 0.08; sword = -1.64; handX = 31; handY = -113; frontFoot = 27; }
    if (f.state === 'charge') { crouch = 14; lean = -0.18; sword = -2.35; handX = -5; handY = -87; frontFoot = 28; backFoot = -30; }
    if (f.state === 'windup') {
      const ease = Math.min(1, p * 1.5);
      if (f.attack?.kind === 'heavy') { crouch = 9 + ease * 10; lean = -0.30 * ease; sword = -2.65 + ease * 0.16; handX = -14; handY = -99; backFoot = -35; }
      else { crouch = 6; lean = -0.15; sword = -1.65 - ease * 0.52; handX = 3; handY = -115; }
    }
    if (f.state === 'attack') {
      const ease = 1 - Math.pow(1 - p, 3); lean = 0.35; crouch = f.attack?.kind === 'heavy' ? 15 : 8;
      sword = -1.85 + ease * 2.7; handX = 35 + ease * 28; handY = -116 + ease * 39; frontFoot = 42; backFoot = -28;
      if (f.attack?.kind === 'heavy') { sword = -2.20 + ease * 3.35; handX = 22 + ease * 42; handY = -135 + ease * 66; }
    }
    if (f.state === 'recover') { lean = 0.16 * (1 - p); sword = 0.52 - p * 0.94; handX = 40 - p * 14; handY = -78 - p * 8; crouch = 6; }
    if (f.state === 'hurt' || f.state === 'recoil') { lean = -0.35; crouch = 10; sword = 0.3; handX = 19; handY = -70; headTilt = -0.2; frontFoot = 8; backFoot = -36; }
    if (f.state === 'broken') { lean = -0.18; crouch = 25 + Math.sin(t * 4) * 2; sword = 1.13; handX = 30; handY = -45; headTilt = 0.4; frontFoot = 16; }
    if (f.state === 'dodge') { lean = 0.65; crouch = 27; sword = -0.7; handX = 13; handY = -58; frontFoot = 37; backFoot = -33; }
    if (f.state === 'retreat') { lean = -0.35; crouch = 15; sword = -1.0; }
    if (f.state === 'execute') { lean = 0.46; crouch = 15; sword = 0.70; handX = 70; handY = -91; frontFoot = 48; }
    if (f.state === 'dead') { bodyRot = -1.42 * Math.min(1, t * 2); crouch = 37; lean = -0.3; sword = 1.2; handX = 32; handY = -48; }
    return { lean, crouch, bodyRot, sword, handX, handY, frontFoot, backFoot, headTilt, offX };
  }
  drawFighter(ctx, f, options = {}) {
    const pose = this.getPose(f), facing = options.facing || f.facing;
    const x = options.x ?? f.x, y = f.y, scale = options.scale || 1.06;
    ctx.save(); ctx.globalAlpha = options.alpha ?? 1; ctx.translate(x, y); ctx.scale(facing * scale, scale); ctx.rotate(pose.bodyRot);
    const breathe = Math.sin(this.time * 2.15 + f.idlePhase) * 1.2;
    const hip = { x: -pose.lean * 14, y: -62 + pose.crouch };
    const shoulder = { x: pose.lean * 40, y: -119 + pose.crouch + breathe };
    const head = { x: shoulder.x + pose.lean * 11, y: shoulder.y - 25 };
    const frontKnee = { x: pose.frontFoot * 0.5 + 8, y: -31 + pose.crouch * 0.3 };
    const backKnee = { x: pose.backFoot * 0.48 - 4, y: -30 + pose.crouch * 0.35 };
    // Legs, socks and straw sandals.
    line(ctx, [[hip.x - 7, hip.y], [backKnee.x, backKnee.y], [pose.backFoot, -4]], f.palette.dark, 13);
    line(ctx, [[hip.x + 7, hip.y], [frontKnee.x, frontKnee.y], [pose.frontFoot, -4]], f.palette.dark, 14);
    line(ctx, [[pose.backFoot - 8, -3], [pose.backFoot + 8, -2]], '#242c22', 5);
    line(ctx, [[pose.frontFoot - 7, -3], [pose.frontFoot + 11, -2]], '#242c22', 5);
    line(ctx, [[frontKnee.x - 3, frontKnee.y + 10], [frontKnee.x + 2, frontKnee.y + 11]], '#969782', 1);
    // Wind-driven rear coat and hair ribbon: articulated cloth chains.
    const wind = Math.sin(this.time * 3.1 + f.idlePhase) * 5;
    const flow = Math.max(-45, Math.min(35, -f.vx * facing * 0.07));
    const clothLength = f.player ? 45 : f.level?.name.includes('剑圣') ? 64 : 40;
    const ribbon = [[head.x - 9, head.y - 9], [head.x - 24, head.y - 4 + wind * 0.3], [head.x - 43 + flow * 0.3, head.y + wind], [head.x - clothLength + flow, head.y + 8 + wind * 1.5]];
    ctx.strokeStyle = f.player ? '#8c4a37' : '#242d23'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(...ribbon[0]); ctx.bezierCurveTo(...ribbon[1], ...ribbon[2], ...ribbon[3]); ctx.stroke();
    ctx.fillStyle = f.palette.robe;
    ctx.beginPath(); ctx.moveTo(hip.x - 14, hip.y - 30); ctx.quadraticCurveTo(hip.x - 30 + flow * 0.4, hip.y + 2, hip.x - 42 + flow, hip.y + 32); ctx.lineTo(hip.x - 17 + flow * 0.8, hip.y + 24); ctx.lineTo(hip.x - 6, hip.y + 40); ctx.lineTo(hip.x + 15, hip.y + 23); ctx.lineTo(hip.x + 23, hip.y - 20); ctx.closePath(); ctx.fill();
    // Kimono torso: overlapping, asymmetrical ink silhouettes rather than geometric body blocks.
    ctx.fillStyle = f.hitFlash > 0 ? '#786e55' : f.palette.robe;
    ctx.beginPath(); ctx.moveTo(shoulder.x - 18, shoulder.y - 7); ctx.quadraticCurveTo(shoulder.x - 3, shoulder.y - 18, shoulder.x + 17, shoulder.y - 4); ctx.quadraticCurveTo(shoulder.x + 22, shoulder.y + 21, hip.x + 22, hip.y + 8); ctx.lineTo(hip.x + 8, hip.y + 21); ctx.lineTo(hip.x - 20, hip.y + 7); ctx.quadraticCurveTo(shoulder.x - 27, shoulder.y + 15, shoulder.x - 18, shoulder.y - 7); ctx.fill();
    // Wide lower robe with a ragged brush hem.
    ctx.beginPath(); ctx.moveTo(hip.x - 15, hip.y - 4); ctx.lineTo(hip.x + 19, hip.y - 5); ctx.quadraticCurveTo(hip.x + 25, hip.y + 26, hip.x + 29, hip.y + 43); ctx.lineTo(hip.x + 15, hip.y + 36); ctx.lineTo(hip.x + 4, hip.y + 48); ctx.lineTo(hip.x - 8, hip.y + 36); ctx.lineTo(hip.x - 24, hip.y + 43); ctx.quadraticCurveTo(hip.x - 21, hip.y + 12, hip.x - 15, hip.y - 4); ctx.fill();
    ctx.strokeStyle = 'rgba(199,196,168,.25)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(shoulder.x + 8, shoulder.y - 4); ctx.lineTo(shoulder.x - 6, shoulder.y + 24); ctx.lineTo(hip.x + 8, hip.y + 1); ctx.moveTo(hip.x + 3, hip.y + 7); ctx.lineTo(hip.x + 8, hip.y + 36); ctx.moveTo(hip.x - 9, hip.y + 8); ctx.lineTo(hip.x - 14, hip.y + 31); ctx.stroke();
    // Obi belt and scabbard.
    ctx.strokeStyle = f.palette.dark; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(hip.x - 18, hip.y - 1); ctx.lineTo(hip.x + 20, hip.y + 2); ctx.stroke();
    line(ctx, [[hip.x - 17, hip.y + 1], [hip.x - 64, hip.y + 23]], '#20281f', 5); line(ctx, [[hip.x - 64, hip.y + 23], [hip.x - 72, hip.y + 26]], '#7d7d64', 2);
    // Sword arm and rear arm with cloth sleeves.
    const hand = { x: shoulder.x + pose.handX, y: shoulder.y + pose.handY + 119 - pose.crouch };
    const elbow = { x: shoulder.x + pose.handX * 0.46 + 3, y: shoulder.y + 28 + (pose.handY + 85) * 0.22 };
    line(ctx, [[shoulder.x - 8, shoulder.y + 2], [shoulder.x - 19, shoulder.y + 32], [hip.x + 6, hip.y - 2]], f.palette.robe, 15);
    line(ctx, [[shoulder.x + 6, shoulder.y + 2], [elbow.x, elbow.y], [hand.x, hand.y]], f.palette.robe, 16);
    line(ctx, [[shoulder.x + 9, shoulder.y + 5], [elbow.x + 1, elbow.y]], 'rgba(177,180,150,.2)', 1.3);
    ctx.fillStyle = '#a8a48a'; ctx.beginPath(); ctx.ellipse(hand.x, hand.y, 4.5, 3.7, pose.sword, 0, TAU); ctx.fill();
    // Neck and ink-washed face.
    ctx.fillStyle = '#9b9b80'; ctx.fillRect(head.x - 5, head.y + 9, 10, 13);
    ctx.fillStyle = '#a4a38a'; ctx.beginPath(); ctx.moveTo(head.x - 10, head.y - 10); ctx.quadraticCurveTo(head.x + 6, head.y - 17, head.x + 12, head.y - 4); ctx.lineTo(head.x + 9, head.y + 11); ctx.quadraticCurveTo(head.x - 1, head.y + 18, head.x - 10, head.y + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = f.palette.dark; ctx.beginPath(); ctx.moveTo(head.x - 13, head.y + 4); ctx.quadraticCurveTo(head.x - 18, head.y - 15, head.x - 2, head.y - 18); ctx.quadraticCurveTo(head.x + 10, head.y - 19, head.x + 9, head.y - 9); ctx.lineTo(head.x + 1, head.y - 3); ctx.lineTo(head.x - 2, head.y + 4); ctx.closePath(); ctx.fill();
    line(ctx, [[head.x + 5, head.y + 1], [head.x + 9, head.y + 1]], '#454b3b', 1.3);
    if (f.palette.hat === 'topknot') { ctx.fillStyle = f.palette.dark; ctx.beginPath(); ctx.ellipse(head.x - 6, head.y - 20, 8, 6, -0.4, 0, TAU); ctx.fill(); line(ctx, [[head.x - 8, head.y - 22], [head.x - 16, head.y - 33]], '#232c22', 3); }
    if (f.palette.hat === 'kasa') {
      ctx.fillStyle = '#6e725a'; ctx.beginPath(); ctx.moveTo(head.x - 41, head.y - 7); ctx.quadraticCurveTo(head.x, head.y - 49, head.x + 38, head.y - 7); ctx.quadraticCurveTo(head.x + 1, head.y + 1, head.x - 41, head.y - 7); ctx.fill();
      ctx.strokeStyle = '#303b2c'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(head.x - 42, head.y - 6); ctx.quadraticCurveTo(head.x, head.y - 1, head.x + 40, head.y - 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(41,52,36,.5)'; ctx.lineWidth = 0.7; for (let i = -28; i < 30; i += 9) { ctx.beginPath(); ctx.moveTo(head.x, head.y - 32); ctx.lineTo(head.x + i, head.y - 6); ctx.stroke(); }
    }
    if (f.palette.hat === 'hood') { ctx.fillStyle = f.palette.robe; ctx.beginPath(); ctx.moveTo(head.x - 17, head.y + 11); ctx.quadraticCurveTo(head.x - 25, head.y - 22, head.x - 3, head.y - 25); ctx.quadraticCurveTo(head.x + 21, head.y - 18, head.x + 14, head.y + 4); ctx.lineTo(head.x + 7, head.y - 3); ctx.lineTo(head.x - 5, head.y + 13); ctx.closePath(); ctx.fill(); }
    // Katana and second blade. Sword direction follows the articulated wrist.
    ctx.save(); ctx.translate(hand.x, hand.y); ctx.rotate(pose.sword);
    line(ctx, [[-14, 0], [9, 0]], '#262d23', 5); line(ctx, [[8, -6], [8, 6]], '#9d9676', 2.2);
    const blade = ctx.createLinearGradient(8, 0, 94, 0); blade.addColorStop(0, '#6b7566'); blade.addColorStop(0.35, '#e3e2cb'); blade.addColorStop(1, '#afb5a0');
    ctx.fillStyle = blade; ctx.beginPath(); ctx.moveTo(10, -2.6); ctx.lineTo(81, -2); ctx.quadraticCurveTo(96, -1, 103, -9); ctx.quadraticCurveTo(97, 3, 80, 3.2); ctx.lineTo(10, 2.3); ctx.closePath(); ctx.fill();
    line(ctx, [[15, 1.2], [91, 1]], '#f0ecd7', 0.8); ctx.restore();
    if (f.level?.name.includes('双刀')) {
      ctx.save(); ctx.translate(shoulder.x - 21, shoulder.y + 35); ctx.rotate(f.state === 'attack' ? 0.7 : -2.1); line(ctx, [[-8, 0], [69, 0]], '#b9bea7', 3); line(ctx, [[-15, 0], [-6, 0]], '#263023', 4); ctx.restore();
    }
    // Dry-brush flyaways at the robe hem.
    ctx.strokeStyle = 'rgba(38,49,34,.43)'; ctx.lineWidth = 0.8;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(hip.x - 15 + i * 8, hip.y + 29); ctx.lineTo(hip.x - 18 + i * 9 + flow * 0.12, hip.y + 44 + Math.sin(i * 7) * 4); ctx.stroke(); }
    ctx.restore();
    if (f.intent && ['windup', 'charge'].includes(f.state)) {
      ctx.save(); ctx.globalAlpha = 0.35 + Math.sin(this.time * 20) * 0.15; ctx.strokeStyle = '#b83227'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + facing * 11, y - 144 * scale, 18 + Math.sin(this.time * 9) * 3, -1.2, 1.3); ctx.stroke(); ctx.restore();
    }
    if (f.state === 'broken') {
      ctx.save(); ctx.strokeStyle = '#b83227'; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.55 + Math.sin(this.time * 8) * 0.25; ctx.beginPath(); ctx.arc(x, y - 98, 54, 0.1, Math.PI * 1.8); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y - 98, 60, Math.PI, Math.PI * 1.6); ctx.stroke(); ctx.restore();
    }
  }
  drawVignette(ctx, w) {
    const edge = ctx.createLinearGradient(0, 0, w, 0); edge.addColorStop(0, 'rgba(75,76,52,.08)'); edge.addColorStop(0.09, 'rgba(75,76,52,0)'); edge.addColorStop(0.9, 'rgba(75,76,52,0)'); edge.addColorStop(1, 'rgba(75,76,52,.09)'); ctx.fillStyle = edge; ctx.fillRect(0, 0, w, 720);
    const bottom = ctx.createLinearGradient(0, 580, 0, 720); bottom.addColorStop(0, 'rgba(235,227,207,0)'); bottom.addColorStop(1, 'rgba(224,216,194,.2)'); ctx.fillStyle = bottom; ctx.fillRect(0, 580, w, 140);
  }
}
