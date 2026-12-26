export const PLAYER_ATTACKS = {
  light: { kind: 'light', windup: 0.22, active: 0.24, recover: 0.32, damage: 22, posture: 25, reach: 139 },
  heavy: { kind: 'heavy', windup: 0.46, active: 0.25, recover: 0.62, damage: 100, posture: 65, reach: 172 }
};

export class Fighter {
  constructor({ player = false, level = null, x = 400, name = '无名客' }) {
    this.player = player;
    this.level = level;
    this.name = name;
    this.palette = player ? { robe: '#30392f', dark: '#171f19', cloth: '#69705c', hat: 'topknot' } : level.palette;
    this.maxHealth = player ? 100 : level.health;
    this.maxPosture = player ? 100 : level.posture;
    this.health = this.maxHealth;
    this.posture = 0;
    this.x = x;
    this.y = 541;
    this.vx = 0;
    this.facing = player ? 1 : -1;
    this.state = 'idle';
    this.time = 0;
    this.stateTime = 0;
    this.attack = null;
    this.attackHit = false;
    this.followQueued = false;
    this.feinted = false;
    this.moveInput = 0;
    this.charge = 0;
    this.chargeRequested = false;
    this.parryWindow = 0;
    this.parryCooldown = 0;
    this.stamina = 100;
    this.combo = 0;
    this.hitFlash = 0;
    this.intent = false;
    this.lastStep = 0;
    this.trail = [];
    this.idlePhase = Math.random() * 6;
  }
  get alive() { return this.health > 0; }
  get busy() { return !['idle', 'run', 'block', 'parry', 'recover'].includes(this.state); }
  get defending() { return this.state === 'block' || this.state === 'parry'; }
  get attacking() { return ['windup', 'attack', 'charge'].includes(this.state); }
  get canExecute() { return this.alive && ['idle', 'run'].includes(this.state); }
  get progress() { return this.attack ? this.stateTime / (this.state === 'windup' ? this.attack.windup : this.state === 'attack' ? this.attack.active : this.attack.recover) : 0; }
  setState(state) { this.state = state; this.stateTime = 0; }
  canAct() { return this.alive && !this.busy; }
  canStartAction() { return this.alive && !this.busy && (this.state !== 'recover' || this.stateTime >= this.attack.recover); }
  startAttack(kind, overrides = null) {
    if (!this.canStartAction()) return false;
    if (!this.canAct()) return false;
    this.stopGuard();
    this.attack = { ...(overrides || (this.player ? PLAYER_ATTACKS[kind] : this.level.attacks.find(a => a.kind === kind))) };
    this.attackHit = false; this.followQueued = false; this.feinted = false; this.intent = kind === 'heavy';
    this.setState('windup');
    return true;
  }
  beginCharge() {
    if (!this.canStartAction()) return false;
    this.stopGuard(); this.charge = 0; this.chargeRequested = true; this.intent = true; this.setState('charge'); return true;
  }
  releaseCharge(game) {
    if (this.state !== 'charge') return;
    this.chargeRequested = false;
    this.attack = { ...PLAYER_ATTACKS.heavy, damage: this.charge > 0.42 ? 100 : 76, posture: 65 + Math.min(1, this.charge) * 30, reach: 172 + Math.min(1, this.charge) * 24, charged: this.charge > 0.42 };
    this.attack.windup = 0.20;
    this.attackHit = false; this.intent = true; this.setState('windup');
    game.audio.play('heavy');
  }
  startGuard() {
    if (!this.canAct()) return false;
    this.attack = null; this.vx *= 0.2; this.parryWindow = 0.185; this.parryCooldown = 0.29; this.setState('parry'); return true;
  }
  stopGuard() { if (this.defending) { this.setState('idle'); this.parryWindow = 0; } }
  dodge(direction, game) {
    if (!this.canAct() || this.stamina < 34) return false;
    this.stopGuard(); this.stamina -= 34; this.setState('dodge'); this.vx = direction * 540;
    game.audio.play('step'); game.particles.dust(this.x, this.y, -direction); return true;
  }
  retreat(direction = -1) {
    if (this.busy) return;
    this.setState('retreat'); this.vx = this.facing * direction * 330;
  }
  receiveAttack(attacker, attack, game) {
    if (!this.alive || this.state === 'dead' || this.state === 'execute') return 'ignored';
    if (Math.abs(attacker.x - this.x) > attack.reach + 24) return 'miss';
    if (this.state === 'dodge' && this.stateTime < 0.29) {
      game.onPerfectDodge(this, attacker); return 'evade';
    }
    if (this.state === 'parry' && this.parryWindow > 0) {
      this.posture = Math.max(0, this.posture - 19);
      attacker.posture = Math.min(attacker.maxPosture, attacker.posture + (attack.kind === 'heavy' ? 42 : 31));
      attacker.setState('recoil'); attacker.vx = -attacker.facing * 85;
      game.onParry(this, attacker, attack); return 'parry';
    }
    if (this.state === 'block' || (this.state === 'parry' && this.parryWindow <= 0)) {
      const chip = attack.kind === 'heavy' ? 10 : 0;
      this.health = Math.max(1, this.health - chip);
      this.posture = Math.min(this.maxPosture, this.posture + attack.posture * (attack.kind === 'heavy' ? 1.18 : 0.65));
      this.vx = attacker.facing * 90;
      game.onBlock(this, attacker, attack);
      if (this.posture >= this.maxPosture) this.breakPosture(game);
      return 'block';
    }
    if (attack.kind === 'light' && this.state === 'windup' && this.attack?.kind === 'light') {
      this.setState('hurt'); this.vx = attacker.facing * 65;
    }
    const damage = attack.damage;
    this.chargeRequested = false;
    this.health = Math.max(0, this.health - damage);
    this.posture = Math.min(this.maxPosture, this.posture + attack.posture * 0.55);
    this.hitFlash = 0.19;
    game.onHit(this, attacker, attack);
    if (this.health <= 0) this.die(attacker.facing);
    else if (this.posture >= this.maxPosture) this.breakPosture(game);
    else { this.setState('hurt'); this.vx = attacker.facing * (attack.kind === 'heavy' ? 200 : 125); }
    return 'hit';
  }
  breakPosture(game) {
    this.setState('broken'); this.vx = 0; this.attack = null; this.intent = false;
    game.onBreak(this);
  }
  die(direction) { this.setState('dead'); this.vx = direction * 125; this.intent = false; this.attack = null; }
  update(dt, opponent, game) {
    this.time += dt; this.stateTime += dt; this.parryCooldown = Math.max(0, this.parryCooldown - dt); this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.stamina = Math.min(100, this.stamina + dt * 18);
    if (this.alive && !['block', 'parry', 'broken'].includes(this.state)) this.posture = Math.max(0, this.posture - dt * (this.state === 'idle' ? 6.5 : 3));
    if (this.player && this.state === 'recover' && this.stateTime > 0.12) this.posture = Math.max(0, this.posture - dt * 6);
    if (this.alive && !['dodge', 'retreat', 'dead'].includes(this.state)) this.facing = opponent.x >= this.x ? 1 : -1;
    this.trail.unshift({ x: this.x, state: this.state, stateTime: this.stateTime, facing: this.facing });
    if (this.trail.length > 12) this.trail.pop();
    if (this.state === 'dead') {
      this.vx *= Math.pow(0.05, dt); this.x += this.vx * dt; return;
    }
    if (this.state === 'broken') {
      this.vx *= Math.pow(0.01, dt); this.x += this.vx * dt;
      if (this.stateTime > 2.65) { this.posture = 32; this.setState('idle'); }
      return;
    }
    if (this.state === 'execute') return;
    if (this.state === 'hurt' || this.state === 'recoil') {
      this.x += this.vx * dt; this.vx *= Math.pow(0.035, dt);
      if (this.stateTime > (this.state === 'recoil' ? 0.43 : 0.38)) this.setState('idle');
      return;
    }
    if (this.state === 'dodge') {
      this.x += this.vx * dt; this.vx *= Math.pow(0.025, dt);
      if (this.stateTime > 0.42) { this.setState('idle'); game.particles.dust(this.x, this.y, -Math.sign(this.vx)); }
      return;
    }
    if (this.state === 'retreat') {
      this.x += this.vx * dt; this.vx *= Math.pow(0.055, dt);
      if (this.stateTime > 0.49) this.setState('idle');
      return;
    }
    if (this.state === 'charge') {
      this.charge = Math.min(0.95, this.charge + dt);
      if (!this.chargeRequested || this.charge >= 0.95) this.releaseCharge(game);
      return;
    }
    if (this.state === 'windup') {
      if (this.attack.feintAt && !this.feinted && this.stateTime > this.attack.feintAt) {
        this.feinted = true; this.stateTime = Math.max(0, this.attack.windup - 0.12); this.intent = true; game.audio.play('intent');
      }
      if (this.stateTime >= this.attack.windup) {
        this.setState('attack'); this.attackHit = false; this.intent = false;
        if (this.attack.dash) this.vx = this.facing * 460;
        game.audio.play(this.attack.kind === 'heavy' ? 'heavy' : 'slash');
        game.particles.arc(this.x + this.facing * 45, this.y - 91, this.facing, this.attack.kind === 'heavy');
      }
      return;
    }
    if (this.state === 'attack') {
      if (this.attack.dash) { this.x += this.vx * dt; this.vx *= Math.pow(0.005, dt); }
      if (!this.attackHit && this.stateTime >= this.attack.active * 0.26) {
        this.attackHit = true; opponent.receiveAttack(this, this.attack, game);
      }
      if (this.stateTime >= this.attack.active) {
        if (this.attack.follow && !this.followQueued) {
          this.followQueued = true;
          this.attack = { ...this.attack, kind: 'light', windup: this.attack.follow, damage: this.attack.damage * 0.8, follow: 0 };
          this.setState('windup'); this.attackHit = false;
        } else this.setState('recover');
      }
      return;
    }
    if (this.state === 'recover') {
      if (this.stateTime >= this.attack.recover) { this.attack = null; this.setState('idle'); }
      else if (this.stateTime >= this.attack.recover * 0.72) {
        const speed = this.player ? 184 : this.level.speed;
        this.vx += (this.moveInput * speed - this.vx) * Math.min(1, dt * 12);
        this.x += this.vx * dt;
      }
      return;
    }
    if (this.state === 'parry') {
      this.parryWindow -= dt;
      if (this.parryWindow <= 0) this.setState('block');
      return;
    }
    if (this.state === 'block') {
      this.posture = Math.min(this.maxPosture, this.posture + dt * 3.2);
      if (this.posture >= this.maxPosture) this.breakPosture(game);
      return;
    }
    const speed = this.player ? 184 : this.level.speed;
    const desired = this.moveInput * speed;
    this.vx += (desired - this.vx) * Math.min(1, dt * (this.moveInput ? 12 : 16));
    this.x += this.vx * dt;
    if (this.moveInput && this.time - this.lastStep > 0.31) { this.lastStep = this.time; game.particles.dust(this.x - this.facing * 9, this.y, -this.moveInput); }
    this.setState(Math.abs(this.vx) > 12 ? 'run' : 'idle');
  }
}
