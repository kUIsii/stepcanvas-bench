import { ARENA_LEFT, ARENA_RIGHT, GROUND_Y, clamp, damp, rand } from './utils.js';

const ATTACKS = {
  light: {
    windup: 0.1,
    duration: 0.24,
    activeStart: 0.0,
    activeEnd: 0.17,
    damage: 14,
    posture: 22,
    range: 112,
    knockback: 120,
  },
  heavy: {
    windup: 0.43,
    duration: 0.34,
    activeStart: 0.01,
    activeEnd: 0.23,
    damage: 46,
    posture: 38,
    range: 146,
    knockback: 230,
  },
  charged: {
    windup: 0.72,
    duration: 0.4,
    activeStart: 0.01,
    activeEnd: 0.27,
    damage: 68,
    posture: 52,
    range: 166,
    knockback: 310,
  },
  iai: {
    windup: 0.56,
    duration: 0.3,
    activeStart: 0.0,
    activeEnd: 0.2,
    damage: 56,
    posture: 42,
    range: 232,
    knockback: 270,
  },
};

export class Fighter {
  constructor({ id, name, x, facing, isPlayer = false, level = 0, weapon = 'katana' }) {
    this.id = id;
    this.name = name;
    this.isPlayer = isPlayer;
    this.level = level;
    this.weapon = weapon;
    this.spawnX = x;
    this.reset(x, facing);
  }

  reset(x = this.spawnX, facing = this.facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.spawnX = x;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = 100;
    this.maxHp = 100;
    this.posture = 0;
    this.stamina = 100;
    this.state = 'idle';
    this.stateTime = 0;
    this.attack = null;
    this.queuedAction = null;
    this.parryHeld = false;
    this.releaseRequested = false;
    this.invulnerable = 0;
    this.hitFlash = 0;
    this.broken = false;
    this.brokenTimer = 0;
    this.combo = 0;
    this.moveAmount = 0;
    this.stepClock = 0;
    this.clothPhase = Math.random() * Math.PI * 2;
    this.aiCooldown = 0;
    this.lastPosture = 0;
    this.executeTimer = 0;
  }

  get isAttacking() {
    return ['lightWindup', 'lightAttack', 'heavyWindup', 'heavyAttack', 'feint', 'execute'].includes(this.state);
  }

  get canAct() {
    return ['idle', 'move', 'guard'].includes(this.state) && !this.broken;
  }

  get parryWindowActive() {
    return this.state === 'parry' && this.stateTime <= 0.22;
  }

  get guarding() {
    return this.state === 'guard' || (this.state === 'parry' && this.stateTime > 0.22);
  }

  setState(state) {
    this.state = state;
    this.stateTime = 0;
  }

  beginLight(game) {
    if (!this.canAct) return false;
    this.attack = { ...ATTACKS.light, kind: 'light', hit: false };
    this.setState('lightWindup');
    this.vx *= 0.35;
    if (game) game.onSwing(this, false);
    return true;
  }

  beginHeavy(game, { charged = false, iai = false, ai = false } = {}) {
    if (!this.canAct) return false;
    const source = iai ? ATTACKS.iai : charged ? ATTACKS.charged : ATTACKS.heavy;
    this.attack = {
      ...source,
      kind: iai ? 'iai' : charged ? 'charged' : 'heavy',
      hit: false,
      charged,
      iai,
      ai,
    };
    this.releaseRequested = ai;
    this.setState('heavyWindup');
    this.vx *= 0.25;
    if (iai) this.vx = this.facing * 170;
    if (game) game.onSwing(this, true);
    return true;
  }

  releaseHeavy() {
    if (this.state === 'heavyWindup') this.releaseRequested = true;
  }

  beginParry() {
    if (!this.canAct && this.state !== 'parry') return false;
    this.parryHeld = true;
    this.setState('parry');
    return true;
  }

  releaseParry() {
    this.parryHeld = false;
  }

  beginGuard() {
    if (!this.canAct) return;
    this.setState('guard');
  }

  beginDash(direction, game) {
    if (!['idle', 'move', 'guard', 'parry'].includes(this.state) || this.stamina < 24 || this.broken) return false;
    this.setState('dash');
    this.facing = direction < 0 ? -1 : 1;
    this.vx = direction * 790;
    this.stamina -= 24;
    this.invulnerable = 0.25;
    if (game) {
      game.onDash(this);
      game.particles.addGhost(this);
    }
    return true;
  }

  beginFeint(game) {
    if (!this.canAct) return false;
    this.setState('feint');
    this.vx *= 0.2;
    if (game) game.onSwing(this, false);
    return true;
  }

  receiveHit(attacker, game) {
    this.hitFlash = 0.16;
    this.vx = attacker.facing * (attacker.attack?.knockback || 140);
    if (this.broken) return;
    this.broken = false;
    this.setState('hit');
    this.attack = null;
    this.queuedAction = null;
    if (game) game.onFighterHit(this);
  }

  breakPosture(game) {
    if (this.broken || this.hp <= 0) return;
    this.broken = true;
    this.brokenTimer = 2.8;
    this.posture = 100;
    this.vx = 0;
    this.attack = null;
    this.queuedAction = null;
    this.setState('broken');
    if (game) game.onBreak(this);
  }

  beginExecution(game) {
    this.setState('execute');
    this.vx = 0;
    this.executeTimer = 1.25;
    this.invulnerable = 2;
    if (game) game.onExecutionStart(this);
  }

  becomeExecutionVictim(game) {
    this.setState('executeVictim');
    this.vx = 0;
    this.executeTimer = 1.25;
    if (game) game.onExecutionVictim(this);
  }

  die(game) {
    this.hp = 0;
    this.vx = 0;
    this.setState('dead');
    if (game) game.onDeath(this);
  }

  update(dt, game) {
    this.stateTime += dt;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.aiCooldown = Math.max(0, this.aiCooldown - dt);
    this.clothPhase += dt * (2.1 + Math.abs(this.vx) * 0.012);

    const regenStamina = !['dash', 'lightAttack', 'heavyAttack', 'execute'].includes(this.state);
    if (regenStamina) this.stamina = Math.min(100, this.stamina + dt * 17);

    if (this.state === 'idle' || this.state === 'move') {
      if (!this.broken && this.stateTime > 1.8) {
        this.posture = Math.max(0, this.posture - dt * 3.2);
      }
    }

    switch (this.state) {
      case 'lightWindup':
        if (this.stateTime >= this.attack.windup) {
          this.attack.hit = false;
          this.setState('lightAttack');
        }
        break;
      case 'lightAttack':
        if (this.stateTime >= this.attack.duration) {
          this.attack = null;
          this.setState('recover');
        }
        break;
      case 'heavyWindup': {
        if (this.isPlayer && game?.input.isHeld('heavy') && this.stateTime > 0.56 && this.attack.kind !== 'iai') {
          this.attack.kind = 'charged';
          this.attack.charged = true;
          this.attack.damage = ATTACKS.charged.damage;
          this.attack.posture = ATTACKS.charged.posture;
          this.attack.range = ATTACKS.charged.range;
          this.attack.duration = ATTACKS.charged.duration;
          this.attack.windup = ATTACKS.charged.windup;
        }
        const duration = this.attack.ai ? this.attack.windup : Math.max(this.attack.windup, 0.4);
        if (this.stateTime >= duration && (this.attack.ai || this.releaseRequested || this.stateTime > 1.15)) {
          this.releaseRequested = false;
          this.attack.hit = false;
          this.setState('heavyAttack');
          if (this.attack.iai) {
            this.vx = this.facing * 470;
            this.invulnerable = Math.max(this.invulnerable, 0.08);
          }
        }
        break;
      }
      case 'heavyAttack':
        if (this.stateTime >= this.attack.duration) {
          this.attack = null;
          this.setState('recover');
        }
        break;
      case 'parry':
        if (this.parryHeld && this.stateTime > 0.27) {
          this.setState('guard');
        } else if ((!this.parryHeld && this.stateTime > 0.22) || this.stateTime > 0.48) {
          this.setState('idle');
        }
        break;
      case 'guard':
        if (this.isPlayer && !game?.input.isHeld('parry')) this.setState('idle');
        if (!this.isPlayer && this.aiGuardTime !== undefined) {
          this.aiGuardTime -= dt;
          if (this.aiGuardTime <= 0) this.setState('idle');
        }
        this.vx = damp(this.vx, 0, 14, dt);
        break;
      case 'dash':
        if (this.stateTime > 0.08 && this.stateTime < 0.24 && Math.random() < dt * 45) {
          game?.particles.addGhost(this);
        }
        if (this.stateTime >= 0.29) {
          this.vx *= 0.28;
          if (this.queuedAction === 'light') {
            this.queuedAction = null;
            this.beginLight(game);
          } else if (this.queuedAction === 'heavy') {
            this.queuedAction = null;
            this.beginHeavy(game, { charged: true, ai: !this.isPlayer });
          } else {
            this.setState('idle');
          }
        }
        break;
      case 'hit':
        if (this.stateTime > (this.attack?.kind === 'heavy' ? 0.42 : 0.3)) {
          this.attack = null;
          this.setState('idle');
        }
        break;
      case 'broken':
        this.brokenTimer -= dt;
        if (this.brokenTimer <= 0) {
          this.broken = false;
          this.posture = 52;
          this.setState('idle');
        }
        break;
      case 'feint':
        if (this.stateTime > 0.4) {
          this.beginHeavy(game, { ai: true });
        }
        break;
      case 'execute':
      case 'executeVictim':
        this.executeTimer -= dt;
        if (this.executeTimer <= 0) {
          if (this.state === 'executeVictim') this.die(game);
          else this.setState('victory');
        }
        break;
      case 'recover':
        if (this.stateTime > 0.16) {
          if (this.queuedAction === 'light') {
            this.queuedAction = null;
            this.beginLight(game);
          } else {
            this.setState('idle');
          }
        }
        break;
      default:
        break;
    }

    const controlled = ['idle', 'move', 'guard', 'parry'].includes(this.state);
    if (!controlled) this.vx = damp(this.vx, 0, this.state === 'dash' ? 1.2 : 4.5, dt);
    this.x += this.vx * dt;
    this.x = clamp(this.x, ARENA_LEFT, ARENA_RIGHT);

    if (this.state === 'move') this.moveAmount = damp(this.moveAmount, 1, 10, dt);
    else this.moveAmount = damp(this.moveAmount, 0, 9, dt);

    if (this.state === 'idle' && Math.abs(this.vx) < 8) this.vx = 0;
    this.stepClock += Math.abs(this.vx) * dt * 0.035;
  }

  faceTowards(target) {
    if (this.canAct || this.state === 'guard') {
      this.facing = target.x >= this.x ? 1 : -1;
    }
  }

  moveTowards(direction, dt, speed = 220) {
    if (!['idle', 'move', 'guard'].includes(this.state) || this.broken) return;
    this.vx = damp(this.vx, direction * speed, 11, dt);
    if (Math.abs(direction) > 0.05) {
      this.facing = direction < 0 ? -1 : 1;
      if (this.state !== 'guard') this.state = 'move';
    } else if (this.state === 'move') {
      this.state = 'idle';
    }
  }

  stopMoving(dt) {
    this.vx = damp(this.vx, 0, 13, dt);
    if (this.state === 'move') this.state = 'idle';
  }

  randomIdleTilt() {
    return rand(-0.025, 0.025);
  }
}
