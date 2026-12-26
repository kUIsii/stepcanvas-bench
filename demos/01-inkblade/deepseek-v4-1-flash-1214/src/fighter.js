// 武者实体：状态机、移动惯性、架势/气力、骨骼姿势、布料链、刀光轨迹与残影
import {
  clamp, lerp, smoothstep, easeOutCubic, easeOutQuint, rand, TAU,
} from './utils.js';
import {
  createPoseLibrary, computeSkeleton, lerpPose, clonePose,
} from './poses.js';

export const CHARGE_MAX = 1.05;

const CHAIN_SPECS = {
  player: (p) => [
    { name: 'ribbon', part: 'head', off: [-8, -7], seg: 15, count: 9, w0: 5.0, w1: 0.9, color: p.sash, shade: '#7c1e17', kind: 'ribbon', wind: 1.0, gravity: 170, drag: 0.88 },
    { name: 'sash', part: 'waist', off: [-10, 4], seg: 16, count: 8, w0: 6.2, w1: 1.8, color: p.sash, shade: '#7c1e17', kind: 'ribbon', wind: 0.86, gravity: 220, drag: 0.85 },
    { name: 'robe', part: 'waist', off: [-8, 17], seg: 17, count: 7, w0: 11, w1: 2.2, color: p.outerShade, shade: p.outerDark, kind: 'cloth', wind: 0.66, gravity: 330, drag: 0.83, alpha: 0.93 },
    { name: 'hair', part: 'head', off: [-6, -10], seg: 9, count: 5, w0: 3.2, w1: 0.8, color: p.hair, shade: p.hair, kind: 'hair', wind: 0.46, gravity: 185, drag: 0.89 },
  ],
  ronin: (p) => [
    { name: 'cape1', part: 'shoulder', off: [-11, 2], seg: 18, count: 9, w0: 13, w1: 1.8, color: p.outerDark, shade: '#121211', kind: 'cloth', wind: 0.68, gravity: 345, drag: 0.83, alpha: 0.95 },
    { name: 'cape2', part: 'shoulder', off: [-7, 10], seg: 16, count: 8, w0: 10, w1: 1.4, color: p.outerShade, shade: p.outerDark, kind: 'cloth', wind: 0.6, gravity: 325, drag: 0.83, alpha: 0.92 },
    { name: 'ribbon', part: 'head', off: [-6, 4], seg: 13, count: 6, w0: 3.2, w1: 0.8, color: p.accent, shade: '#5c2118', kind: 'ribbon', wind: 0.92, gravity: 195, drag: 0.89 },
  ],
  twin: (p) => [
    { name: 'ribbon1', part: 'head', off: [-8, -7], seg: 18, count: 9, w0: 4.2, w1: 0.9, color: p.sash, shade: '#7c1e17', kind: 'ribbon', wind: 1.06, gravity: 165, drag: 0.89 },
    { name: 'ribbon2', part: 'head', off: [-8, -3], seg: 16, count: 8, w0: 3.6, w1: 0.8, color: p.sash, shade: '#7c1e17', kind: 'ribbon', wind: 0.95, gravity: 175, drag: 0.89 },
    { name: 'tail1', part: 'waist', off: [-8, 15], seg: 16, count: 7, w0: 9.5, w1: 1.8, color: p.outerShade, shade: p.outerDark, kind: 'cloth', wind: 0.65, gravity: 325, drag: 0.83, alpha: 0.93 },
    { name: 'tail2', part: 'waist', off: [-4, 19], seg: 15, count: 6, w0: 8, w1: 1.4, color: p.outerDark, shade: '#161a18', kind: 'cloth', wind: 0.58, gravity: 315, drag: 0.83, alpha: 0.9 },
  ],
  saint: (p) => [
    { name: 'hair', part: 'head', off: [-7, -6], seg: 13, count: 11, w0: 6.2, w1: 1.2, color: p.hair, shade: '#c7bfb2', kind: 'hair', wind: 0.56, gravity: 175, drag: 0.89 },
    { name: 'cloak1', part: 'shoulder', off: [-10, 5], seg: 18, count: 9, w0: 13, w1: 2.2, color: p.outerDark, shade: '#0d0e10', kind: 'cloth', wind: 0.68, gravity: 345, drag: 0.83, alpha: 0.96 },
    { name: 'cloak2', part: 'waist', off: [-8, 19], seg: 17, count: 8, w0: 10, w1: 1.8, color: p.outerShade, shade: p.outerDark, kind: 'cloth', wind: 0.6, gravity: 325, drag: 0.83, alpha: 0.92 },
    { name: 'scarf', part: 'waist', off: [-10, 3], seg: 14, count: 7, w0: 4.2, w1: 0.9, color: p.sash, shade: '#7c1e17', kind: 'ribbon', wind: 0.96, gravity: 200, drag: 0.89 },
  ],
};

let FIGHTER_SEQ = 0;

export class Fighter {
  constructor(cfg, opts = {}) {
    this.cfg = cfg;
    this.id = cfg.id || `fighter-${FIGHTER_SEQ++}`;
    this.isPlayer = !!opts.isPlayer;
    this.lib = createPoseLibrary(cfg);
    this.groundY = opts.groundY ?? 590;
    this.bounds = opts.bounds || { left: 70, right: 1210 };
    this.x = opts.x ?? 400;
    this.facing = opts.facing ?? 1;
    this.maxHp = cfg.maxHp;
    this.maxPosture = cfg.maxPosture;
    this.maxStamina = cfg.maxStamina || 100;
    this.phase = (FIGHTER_SEQ++ % 7) * 0.9 + (this.isPlayer ? 0.3 : 1.7);
    this.emit = () => {};
    this.moveDir = 0;
    this.lockFacing = false;
    this.speedMul = 1;
    this.ghostColor = null;
    this.trailSegments = [];
    this.ghosts = [];
    this.chains = this._buildChains();
    this.reset(this.x, this.facing, this.bounds, this.groundY);
  }

  _buildChains() {
    const style = this.cfg.style || 'player';
    const maker = CHAIN_SPECS[style] || CHAIN_SPECS.player;
    const specs = maker(this.cfg.palette);
    return specs.map((s, i) => ({
      ...s, phase: i * 1.37 + (this.isPlayer ? 0.2 : 1.1), points: [], specIndex: i,
    }));
  }

  reset(x, facing, bounds, groundY) {
    this.x = x ?? this.x;
    this.facing = facing ?? this.facing;
    if (bounds) this.bounds = bounds;
    if (groundY !== undefined) this.groundY = groundY;
    this.hp = this.maxHp;
    this.posture = 0;
    this.stamina = this.maxStamina;
    this.state = 'idle';
    this.stateTime = 0;
    this.stateDur = 0;
    this.animTime = 0;
    this.vx = 0;
    this.moveDir = 0;
    this.speedMul = 1;
    this.attack = null;
    this.queuedLight = false;
    this.guardMode = null;
    this.guardHeld = false;
    this.guardTime = 0;
    this.guardHit = 0;
    this.chargeTime = 0;
    this.dodgeDir = -1;
    this.evadeSpeed = 0;
    this.deadTime = 0;
    this.deadAngle = 0;
    this.deadSide = 1;
    this.ghostTimer = 0;
    this.stepTimer = 0.08;
    this.postureRegenTimer = 0;
    this.staminaDelayTimer = 0;
    this.chainBoost = 0;
    this.currentTrails = null;
    this.trailSegments = [];
    this.ghosts = [];
    this.execTrailStarted = false;
    this.displayPose = clonePose(this.lib.idle);
    this.skeleton = computeSkeleton(this.cfg, this.displayPose);
    this._initChains();
  }

  _initChains() {
    for (const chain of this.chains) {
      const a = this._anchorWorld(chain);
      chain.points = [];
      const sag = chain.kind === 'cloth' ? 0.46 : chain.kind === 'hair' ? 0.36 : 0.34;
      for (let i = 0; i < chain.count; i++) {
        const x = clamp(a.x - this.facing * chain.seg * i * 0.72, this.bounds.left - 20, this.bounds.right + 20);
        const y = Math.min(this.groundY - 3, a.y + chain.seg * i * sag + i * 0.6);
        chain.points.push({ x, y, px: x, py: y });
      }
    }
  }

  _anchorWorld(chain) {
    const s = this.skeleton;
    let lx = 0, ly = -100;
    if (chain.part === 'head') { lx = s.head[0] + chain.off[0]; ly = s.head[1] + chain.off[1]; }
    else if (chain.part === 'waist') { lx = s.pelvis[0] + chain.off[0]; ly = s.pelvis[1] + chain.off[1]; }
    else if (chain.part === 'shoulder') { lx = s.chest[0] + chain.off[0]; ly = s.chest[1] + chain.off[1]; }
    return { x: this.x + lx * this.facing, y: this.groundY + ly };
  }

  // ————————————————— 状态入口 —————————————————
  enterIdle() {
    this.state = 'idle';
    this.stateTime = 0;
    this.stateDur = 0;
    this.attack = null;
    this.queuedLight = false;
    this.guardMode = null;
    this.guardHeld = false;
    this.guardTime = 0;
    this.chargeTime = 0;
    if (this.currentTrails) {
      for (const seg of this.currentTrails) seg.active = false;
      this.currentTrails = null;
    }
  }

  canAct() {
    return this.state === 'idle' || this.state === 'move';
  }

  canStartGuard() {
    return this.canAct();
  }

  isDead() {
    return this.state === 'dead';
  }

  isBroken() {
    return this.state === 'broken';
  }

  isInvulnerable() {
    return this.state === 'dodge' && this.stateTime <= this.cfg.iframe;
  }

  isParryActive() {
    return this.state === 'guard' && this.guardMode === 'parry';
  }

  isBlocking() {
    return this.state === 'guard';
  }

  isAttackActive() {
    if (this.state !== 'attack' || !this.attack) return false;
    const d = this.attack.def;
    return this.stateTime >= d.windup && this.stateTime < d.windup + d.active;
  }

  startAttack(def, opts = {}) {
    this.state = 'attack';
    this.stateTime = 0;
    this.stateDur = def.windup + def.active + def.recovery;
    this.guardMode = null;
    this.guardHeld = false;
    this.chargeTime = 0;
    this.queuedLight = false;
    this.attack = {
      def, chainIndex: opts.chainIndex ?? 0, charge: opts.charge ?? 0,
      hasHit: false, activeStarted: false, glintPlayed: false, feintPlayed: false,
      trailU: 0, trailInit: false,
    };
    this.currentTrails = this._newTrailSegments();
    this.chainBoost = Math.max(this.chainBoost, 0.5);
    this.emit('attackStart', { fighter: this, def });
  }

  _newTrailSegments() {
    const segs = [{ which: 0, kind: null, maxAge: 0.26, points: [], active: true }];
    if (this.cfg.dual) segs.push({ which: 1, kind: null, maxAge: 0.26, points: [], active: true });
    for (const s of segs) this.trailSegments.push(s);
    if (this.trailSegments.length > 8) {
      while (this.trailSegments.length > 8) {
        const idx = this.trailSegments.findIndex((s) => !s.active);
        if (idx >= 0) this.trailSegments.splice(idx, 1); else break;
      }
    }
    return segs;
  }

  startLight(chainIndex = 0) {
    const def = this.cfg.lightChain[Math.min(chainIndex, this.cfg.lightChain.length - 1)];
    this.startAttack(def, { chainIndex });
  }

  startHeavy(chargeRatio = 0) {
    const base = this.cfg.heavyBase;
    const c = clamp(chargeRatio, 0, 1);
    const def = {
      ...base,
      windup: base.windup - 0.06 * c,
      active: base.active + 0.02 * c,
      range: base.range + 20 * c,
      advance: base.advance + 14 * c,
      damage: base.damage + 24 * c,
      postureDmg: base.postureDmg + 16 * c,
      blockPosture: base.blockPosture + 16 * c,
      hitstop: base.hitstop + 18 * c,
      knockback: base.knockback + 60 * c,
      chargeRatio: c,
      key: c > 0.35 ? 'heavyCharged' : 'heavy',
      name: c > 0.35 ? '蓄势 · 重斩' : '重斩',
    };
    this.startAttack(def, { charge: c });
    this.emit('heavyStart', { fighter: this, def, charge: c });
  }

  startCharge() {
    if (!this.canAct()) return false;
    this.state = 'charge';
    this.stateTime = 0;
    this.stateDur = 0;
    this.chargeTime = 0;
    this.attack = null;
    this.guardMode = null;
    this.guardHeld = false;
    this.guardTime = 0;
    this.queuedLight = false;
    this.vx *= 0.25;
    this.emit('chargeStart', { fighter: this });
    return true;
  }

  releaseCharge() {
    if (this.state !== 'charge') return false;
    const ratio = clamp(this.chargeTime / CHARGE_MAX, 0, 1);
    this.startHeavy(ratio);
    return true;
  }

  startGuard(parry = true, held = true) {
    if (!this.canStartGuard()) return false;
    this.state = 'guard';
    this.stateTime = 0;
    this.guardMode = parry ? 'parry' : 'block';
    this.guardHeld = held;
    this.guardTime = 0;
    this.guardHit = 0;
    this.attack = null;
    this.queuedLight = false;
    this.chargeTime = 0;
    this.vx *= 0.25;
    this.emit('guardStart', { fighter: this, parry });
    return true;
  }

  startDodge(dir, cost) {
    if (!this.canAct()) return false;
    const staminaCost = cost ?? 30;
    if (this.stamina < staminaCost) {
      this.emit('noStamina', { fighter: this });
      return false;
    }
    this.stamina -= staminaCost;
    this.staminaDelayTimer = this.cfg.staminaDelay ?? 0.42;
    this.state = 'dodge';
    this.stateTime = 0;
    this.stateDur = this.cfg.dodgeDur;
    this.dodgeDir = dir || -this.facing;
    this.attack = null;
    this.guardMode = null;
    this.guardHeld = false;
    this.chargeTime = 0;
    this.queuedLight = false;
    this.ghostTimer = 0;
    this.chainBoost = 1.25;
    this.emit('dodgeStart', { fighter: this, dir: this.dodgeDir });
    return true;
  }

  startEvade(dir, dist, dur, force = false) {
    if (!force && !this.canAct()) return false;
    this.state = 'evade';
    this.stateTime = 0;
    this.stateDur = dur;
    this.dodgeDir = dir;
    this.evadeSpeed = dist / dur;
    this.attack = null;
    this.guardMode = null;
    this.guardHeld = false;
    this.ghostTimer = 0;
    this.chainBoost = 1.0;
    this.emit('evadeStart', { fighter: this, dir });
    return true;
  }

  startParrySuccess() {
    this.state = 'parrySuccess';
    this.stateTime = 0;
    this.stateDur = 0.22;
    this.guardMode = null;
    this.guardHeld = false;
    this.attack = null;
    this.queuedLight = false;
    this.chargeTime = 0;
    this.vx = -this.facing * 60;
  }

  onParried(def) {
    const mul = this.isPlayer ? 1 : (this.cfg.parryRecoverMul ?? 1);
    this.state = 'parried';
    this.stateTime = 0;
    this.stateDur = Math.max(0.34, (def.parryStagger || 0.85) * mul);
    this.attack = null;
    this.guardMode = null;
    this.guardHeld = false;
    this.chargeTime = 0;
    this.queuedLight = false;
    this.vx = -this.facing * 130;
    this.chainBoost = 0.6;
    if (this.currentTrails) {
      for (const s of this.currentTrails) s.active = false;
      this.currentTrails = null;
    }
  }

  enterBroken(duration) {
    this.state = 'broken';
    this.stateTime = 0;
    this.stateDur = duration ?? this.cfg.breakDuration ?? 2.2;
    this.posture = this.maxPosture;
    this.attack = null;
    this.guardMode = null;
    this.guardHeld = false;
    this.chargeTime = 0;
    this.queuedLight = false;
    this.vx = -this.facing * 70;
    this.chainBoost = 0.4;
    if (this.currentTrails) {
      for (const s of this.currentTrails) s.active = false;
      this.currentTrails = null;
    }
  }

  enterHit(duration, knockVx) {
    this.state = 'hit';
    this.stateTime = 0;
    this.stateDur = duration;
    this.attack = null;
    this.guardMode = null;
    this.guardHeld = false;
    this.chargeTime = 0;
    this.queuedLight = false;
    this.vx = knockVx;
    this.chainBoost = 0.5;
    if (this.currentTrails) {
      for (const s of this.currentTrails) s.active = false;
      this.currentTrails = null;
    }
  }

  enterExecute() {
    this.state = 'execute';
    this.stateTime = 0;
    this.stateDur = 2.0;
    this.attack = null;
    this.guardMode = null;
    this.guardHeld = false;
    this.chargeTime = 0;
    this.queuedLight = false;
    this.vx = 0;
    this.chainBoost = 1.2;
    this.execTrailStarted = false;
    this.execTrailU = 0;
    this.execTrailInit = false;
    if (this.currentTrails) {
      for (const s of this.currentTrails) s.active = false;
      this.currentTrails = null;
    }
  }

  enterExecuteVictim() {
    this.state = 'executeVictim';
    this.stateTime = 0;
    this.stateDur = 2.0;
    this.attack = null;
    this.guardMode = null;
    this.guardHeld = false;
    this.chargeTime = 0;
    this.vx = 0;
  }

  die(pushDirX, fallSide = 1) {
    if (this.state === 'dead') return;
    this.state = 'dead';
    this.stateTime = 0;
    this.stateDur = 0;
    this.deadTime = 0;
    this.deadAngle = 1.28 * (fallSide || 1);
    this.hp = 0;
    this.attack = null;
    this.guardMode = null;
    this.guardHeld = false;
    this.chargeTime = 0;
    this.queuedLight = false;
    this.vx = (pushDirX || 0) * 110;
    this.chainBoost = 0.8;
    if (this.currentTrails) {
      for (const s of this.currentTrails) s.active = false;
      this.currentTrails = null;
    }
  }

  teleport(x, facing) {
    this.x = x;
    if (facing !== undefined) this.facing = facing;
    this.vx = 0;
    this._initChains();
  }

  takePosture(amount) {
    this.posture = clamp(this.posture + amount, 0, this.maxPosture);
    this.postureRegenTimer = this.cfg.postureRegenDelay ?? 2.8;
    return this.posture >= this.maxPosture;
  }

  queueLight() {
    if (this.state === 'attack' && this.attack && this.attack.def.type === 'light' && this.attack.chainIndex < (this.cfg.lightChain?.length ?? 1) - 1) {
      this.queuedLight = true;
      return true;
    }
    return false;
  }

  clampX() {
    const b = this.bounds;
    if (this.x < b.left) { this.x = b.left; if (this.vx < 0) this.vx = 0; }
    if (this.x > b.right) { this.x = b.right; if (this.vx > 0) this.vx = 0; }
  }

  // ————————————————— 每帧更新 —————————————————
  update(dt, ctx = {}) {
    if (dt <= 0) return;
    this.animTime += dt;
    this.stateTime += dt;
    if (this.guardHit > 0) this.guardHit = Math.max(0, this.guardHit - dt);
    if (this.chainBoost > 0) this.chainBoost = Math.max(0, this.chainBoost - dt * 2.1);
    this._updateTrailsAge(dt);
    this._updateGhostsAge(dt);

    const opp = ctx.opponent;
    switch (this.state) {
      case 'idle':
      case 'move': this._updateLoco(dt, opp); break;
      case 'attack': this._updateAttack(dt, opp); break;
      case 'charge': this._updateCharge(dt, opp); break;
      case 'guard': this._updateGuard(dt, opp); break;
      case 'dodge': this._updateDodge(dt); break;
      case 'evade': this._updateEvade(dt); break;
      case 'hit': case 'parried': case 'parrySuccess': this._updateTimed(dt); break;
      case 'broken': this._updateBroken(dt); break;
      case 'dead': this._updateDead(dt); break;
      case 'execute': case 'executeVictim': this._updateExecuteMotion(dt); break;
      default: break;
    }

    this._regen(dt);

    const target = this._targetPose();
    const rate = this._poseRate();
    const k = 1 - Math.exp(-rate * dt);
    this.displayPose = lerpPose(this.displayPose, target, k);
    this.skeleton = computeSkeleton(this.cfg, this.displayPose);

    this._updateChains(dt, ctx.wind ?? 95, ctx.time ?? this.animTime);
    this._recordTrails();
  }

  _updateLoco(dt, opp) {
    if (opp && Math.abs(opp.x - this.x) > 4) this.facing = opp.x > this.x ? 1 : -1;
    const dir = this.moveDir || 0;
    if (dir !== 0) {
      const target = dir * this.cfg.speed * (this.speedMul || 1);
      const dv = target - this.vx;
      const maxDv = this.cfg.accel * dt;
      this.vx += clamp(dv, -maxDv, maxDv);
      if (Math.abs(this.vx) > 18) this.state = 'move'; else this.state = 'idle';
    } else {
      const f = this.cfg.friction * dt;
      if (Math.abs(this.vx) <= f) this.vx = 0;
      else this.vx -= Math.sign(this.vx) * f;
      if (Math.abs(this.vx) < 10) { this.vx = 0; this.state = 'idle'; }
      else this.state = 'move';
    }
    this.x += this.vx * dt;
    this.clampX();
    if (Math.abs(this.vx) > 55) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.19;
        this.emit('step', { fighter: this, x: this.x - this.facing * 10, dir: Math.sign(this.vx), speed: Math.abs(this.vx) });
      }
    } else {
      this.stepTimer = Math.min(this.stepTimer, 0.06);
    }
  }

  _updateAttack(dt, opp) {
    const a = this.attack;
    if (!a) { this.enterIdle(); return; }
    const def = a.def;
    const w = def.windup, act = def.active, total = w + act + def.recovery;
    const t = this.stateTime;

    if (t < w) {
      this.vx = w > 0.001 ? this.facing * (def.advance * 0.45 / w) : 0;
    } else if (t < w + act) {
      if (!a.activeStarted) {
        a.activeStarted = true;
        this.emit('swing', {
          fighter: this, def,
          heavy: def.type === 'heavy' || def.sfx === 'heavy' || def.poseKey === 'iaido',
        });
      }
      this.vx = this.facing * ((def.advance * 0.55 + (def.lunge || 0)) / Math.max(0.03, act));
    } else {
      this.vx *= Math.exp(-9 * dt);
    }
    this.x += this.vx * dt;
    this.clampX();

    // 杀意闪光提示
    if (!a.glintPlayed && def.glint && def.glint !== 'none' && t >= w * 0.52) {
      a.glintPlayed = true;
      this.emit('glint', {
        fighter: this, def, style: def.glint,
        heavy: def.glint === 'heavy' || def.glint === 'iaido' || def.glint === 'feintDelay' || def.glint === 'feint',
      });
    }
    // 虚晃假动作
    if (def.feintAt && !a.feintPlayed && t >= def.feintAt) {
      a.feintPlayed = true;
      this.emit('feint', { fighter: this, def });
      this.spawnGhost({ alpha: 0.34, maxAge: 0.34 });
    }
    // 居合 / 突进残影
    if ((def.poseKey === 'iaido' || (def.lunge || 0) > 70) && a.activeStarted) {
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0) {
        this.spawnGhost({ alpha: 0.3, maxAge: 0.26 });
        this.ghostTimer = 0.045;
      }
    }
    // 轻斩连段
    if (this.queuedLight && a.chainIndex < (this.cfg.lightChain?.length ?? 1) - 1 && t >= w + act + 0.035) {
      const next = a.chainIndex + 1;
      this.startLight(next);
      return;
    }
    if (t >= total) {
      this.enterIdle();
    }
  }

  _updateCharge(dt, opp) {
    if (opp && Math.abs(opp.x - this.x) > 4) this.facing = opp.x > this.x ? 1 : -1;
    this.chargeTime += dt;
    this.vx *= Math.exp(-14 * dt);
    this.x += this.vx * dt;
    this.clampX();
    if (this.chargeTime >= CHARGE_MAX) {
      this.releaseCharge();
    }
  }

  _updateGuard(dt, opp) {
    if (opp && Math.abs(opp.x - this.x) > 4) this.facing = opp.x > this.x ? 1 : -1;
    this.guardTime += dt;
    this.vx *= Math.exp(-12 * dt);
    this.x += this.vx * dt;
    this.clampX();
    const pw = this.cfg.parryWindow ?? 0.22;
    if (this.guardMode === 'parry' && this.guardTime > pw) {
      this.guardMode = 'block';
      this.emit('guardToBlock', { fighter: this });
    }
    if (this.guardTime > pw && !this.guardHeld) {
      this.enterIdle();
    }
  }

  _updateDodge(dt) {
    const u = clamp(this.stateTime / this.cfg.dodgeDur, 0, 1);
    this.vx = this.dodgeDir * this.cfg.dodgeSpeed * (1 - 0.48 * u);
    this.x += this.vx * dt;
    this.clampX();
    this.ghostTimer -= dt;
    if (this.ghostTimer <= 0) {
      this.spawnGhost({ alpha: 0.4, maxAge: 0.28 });
      this.ghostTimer = 0.045;
    }
    if (this.stateTime >= this.cfg.dodgeDur) {
      this.vx *= 0.35;
      this.enterIdle();
    }
  }

  _updateEvade(dt) {
    const u = clamp(this.stateTime / this.stateDur, 0, 1);
    this.vx = this.dodgeDir * this.evadeSpeed * (1 - 0.35 * u);
    this.x += this.vx * dt;
    this.clampX();
    this.ghostTimer -= dt;
    if (this.ghostTimer <= 0) {
      this.spawnGhost({ alpha: 0.32, maxAge: 0.26 });
      this.ghostTimer = 0.05;
    }
    if (this.stateTime >= this.stateDur) {
      this.vx = 0;
      this.enterIdle();
    }
  }

  _updateTimed(dt) {
    this.vx *= Math.exp(-7 * dt);
    this.x += this.vx * dt;
    this.clampX();
    if (this.stateTime >= this.stateDur) {
      this.vx *= 0.2;
      this.enterIdle();
    }
  }

  _updateBroken(dt) {
    this.vx *= Math.exp(-8 * dt);
    this.x += this.vx * dt;
    this.clampX();
    if (this.stateTime >= this.stateDur) {
      this.posture = this.maxPosture * 0.5;
      this.postureRegenTimer = 1.6;
      this.emit('recovered', { fighter: this });
      this.enterIdle();
    }
  }

  _updateDead(dt) {
    this.deadTime += dt;
    this.vx *= Math.exp(-6 * dt);
    this.x += this.vx * dt;
    this.clampX();
  }

  _updateExecuteMotion(dt) {
    this.vx *= Math.exp(-9 * dt);
    this.x += this.vx * dt;
    this.clampX();
    if (this.state === 'execute') {
      // 处决斩击瞬间的残影与刀光段
      if (!this.execTrailStarted && this.stateTime >= 0.275) {
        this.execTrailStarted = true;
        this.execTrailU = 0;
        this.execTrailInit = false;
        this.currentTrails = this._newTrailSegments();
        for (const seg of this.currentTrails) {
          seg.kind = 'execute';
          seg.maxAge = 0.7;
          seg.base = 0.5;
        }
        this.spawnGhost({ alpha: 0.34, maxAge: 0.4 });
      }
      if (this.execTrailStarted && this.stateTime > 0.47 && this.currentTrails) {
        for (const seg of this.currentTrails) seg.active = false;
        this.currentTrails = null;
      }
    }
  }

  _regen(dt) {
    if (this.state === 'dead' || this.state === 'broken' || this.state === 'executeVictim') return;
    if (this.state !== 'guard' && this.state !== 'parrySuccess' && this.state !== 'execute') {
      if (this.postureRegenTimer > 0) this.postureRegenTimer -= dt;
      else if (this.posture > 0) this.posture = Math.max(0, this.posture - (this.cfg.postureRegen || 4) * dt);
    }
    if (this.state !== 'dodge' && this.stamina < this.maxStamina) {
      if (this.staminaDelayTimer > 0) this.staminaDelayTimer -= dt;
      else this.stamina = Math.min(this.maxStamina, this.stamina + (this.cfg.staminaRegen || 28) * dt);
    }
  }

  // ————————————————— 姿势 —————————————————
  _poseRate() {
    switch (this.state) {
      case 'attack': return this.attack && this.attack.def.poseKey === 'iaido' ? 33 : 38;
      case 'execute': return 40;
      case 'executeVictim': return 12;
      case 'guard': return 30;
      case 'parrySuccess': return 32;
      case 'hit': case 'parried': return 26;
      case 'dodge': case 'evade': return 27;
      case 'charge': return 15;
      case 'broken': return 11;
      case 'dead': return 11;
      default: return 11;
    }
  }

  _idlePose(time) {
    const p = clonePose(this.lib.idle);
    const b = Math.sin(time * 2.05 + this.phase);
    const b2 = Math.sin(time * 1.35 + this.phase * 1.7);
    p.pelvis[1] += b * 1.15;
    p.torso += b * 1.0;
    p.head += b2 * 1.4;
    p.handF[1] += b * 1.6;
    p.handB[1] += b * 1.0;
    p.weapon += Math.sin(time * 1.5 + this.phase) * 2.3 + b * 1.2;
    if (this.cfg.dual) p.weapon2 -= Math.sin(time * 1.7 + this.phase) * 2.7;
    return p;
  }

  _targetPose() {
    const time = this.animTime;
    const st = this.state;
    if (st === 'idle') return this._idlePose(time);
    if (st === 'move') {
      const base = this._idlePose(time);
      const speed = Math.abs(this.vx);
      const k = clamp(speed / Math.max(70, this.cfg.speed * 0.55), 0, 1);
      if (k < 0.02) return base;
      const localV = this.vx * this.facing;
      const cycle = this.animTime * (9.0 + 3.0 * k) * (localV >= -8 ? 1 : -1);
      const s = Math.sin(cycle), c = Math.cos(cycle);
      const p = clonePose(base);
      p.pelvis[0] += -2 + s * 1.1;
      p.pelvis[1] = base.pelvis[1] + 3.2 - Math.abs(s) * 2.0;
      p.torso = base.torso - (localV >= -8 ? 8 : 2) * k;
      p.footF = [base.footF[0] + s * 21 * k, -Math.max(0, c) * 10 * k];
      p.footB = [base.footB[0] - s * 21 * k, -Math.max(0, -c) * 10 * k];
      p.handF[1] += -Math.abs(s) * 2.2;
      p.handF[0] += s * 2.2;
      p.handB[1] += -Math.abs(s) * 1.4;
      p.weapon += s * 3.2;
      if (this.cfg.dual) p.weapon2 -= s * 3.8;
      return lerpPose(base, p, k);
    }
    if (st === 'attack') {
      const a = this.attack;
      if (!a) return this._idlePose(time);
      const def = a.def;
      const lib = this.lib.attacks[def.poseKey] || this.lib.attacks.slash1;
      const w = Math.max(0.001, def.windup), act = Math.max(0.001, def.active), rec = Math.max(0.001, def.recovery);
      const t = this.stateTime;
      if (t < w) {
        const u = clamp(t / w, 0, 1);
        const e = easeOutCubic(Math.min(1, u * 1.16));
        const p = lerpPose(this._idlePose(time), lib.wind, e);
        if (def.type === 'heavy' || def.poseKey === 'iaido' || def.glint === 'feint' || def.glint === 'feintDelay') {
          const tr = clamp((u - 0.55) / 0.45, 0, 1);
          const sh = Math.sin(time * 54 + this.phase) * tr;
          p.handF[0] += sh * 0.9;
          p.handF[1] += sh * 0.5;
          p.weapon += sh * 1.3;
          p.torso += Math.sin(time * 45) * 0.45 * tr;
          p.pelvis[1] += sh * 0.4;
        }
        return p;
      }
      if (t < w + act) {
        const u = clamp((t - w) / act, 0, 1);
        return lerpPose(lib.wind, lib.hit, easeOutQuint(u));
      }
      const r = clamp((t - w - act) / rec, 0, 1);
      if (r < 0.32) return lerpPose(lib.hit, lib.follow, easeOutCubic(r / 0.32));
      return lerpPose(lib.follow, this._idlePose(time), smoothstep(0, 1, (r - 0.32) / 0.68));
    }
    if (st === 'charge') {
      const u = clamp(this.chargeTime / CHARGE_MAX, 0, 1);
      const deep = lerpPose(this.lib.charge, this.lib.chargeMax, easeOutCubic(clamp(u * 1.25, 0, 1)));
      const snap = easeOutCubic(clamp(this.stateTime / 0.14, 0, 1));
      const p = lerpPose(this._idlePose(time), deep, snap);
      const sh = Math.sin(time * 52 + this.phase) * u;
      p.handF[0] += sh * 0.8;
      p.weapon += sh * 1.4;
      p.pelvis[1] += Math.sin(time * 43) * 0.35 * u;
      return p;
    }
    if (st === 'guard') {
      let p;
      if (this.guardMode === 'parry') {
        p = clonePose(this.lib.parry);
        p.handF[0] += Math.sin(time * 72) * 0.5;
        p.torso -= 2;
      } else {
        p = clonePose(this.lib.guard);
        p.pelvis[1] += Math.sin(time * 5.2 + this.phase) * 0.8;
        p.weapon += Math.sin(time * 3.0 + this.phase) * 0.8;
      }
      if (this.guardHit > 0) {
        const u = clamp(this.guardHit / 0.18, 0, 1);
        p = lerpPose(p, this.lib.guardHit, u * 0.86);
      }
      return p;
    }
    if (st === 'parrySuccess') {
      const p = clonePose(this.lib.parry);
      p.handF[0] += 4;
      p.torso -= 4;
      const u = smoothstep(0.45, 1, clamp(this.stateTime / this.stateDur, 0, 1));
      return lerpPose(p, this._idlePose(time), u * 0.65);
    }
    if (st === 'dodge' || st === 'evade') {
      const local = this.dodgeDir * this.facing;
      const p = clonePose(this.lib.dodge);
      if (local >= 0) {
        p.torso -= 6;
        p.pelvis[0] += 4;
        p.handF[0] += 6;
      } else {
        p.torso = -104;
        p.head = -8;
        p.pelvis = [4, -68];
        p.footF = [38, 0];
        p.footB = [-18, 0];
        p.handF = [18, -96];
        p.handB = [-8, -86];
        p.weapon = -136;
        if (this.cfg.dual) p.weapon2 = 138;
      }
      p.pelvis[1] += Math.sin(this.stateTime * 28) * 0.7;
      return p;
    }
    if (st === 'hit' || st === 'parried') {
      const libPose = st === 'hit' ? this.lib.hit : this.lib.parried;
      const inU = easeOutCubic(clamp(this.stateTime / 0.055, 0, 1));
      const outU = smoothstep(0.56, 1, clamp(this.stateTime / this.stateDur, 0, 1));
      const p = lerpPose(this._idlePose(time), libPose, inU * (1 - outU * 0.9));
      p.pelvis[0] += Math.sin(time * 62) * 0.7 * (1 - clamp(this.stateTime / this.stateDur, 0, 1));
      return p;
    }
    if (st === 'broken' || st === 'executeVictim') {
      const p = clonePose(this.lib.broken);
      const b = Math.sin(time * 3.2 + this.phase);
      p.pelvis[1] += b * 1.0;
      p.torso += b * 1.6;
      p.head += b * 2.4 + (st === 'executeVictim' ? 4 : 0);
      p.handF[1] += b * 0.8;
      p.weapon += Math.sin(time * 6.5) * 0.8;
      if (this.cfg.dual) p.weapon2 += Math.sin(time * 5.8 + 1) * 0.8;
      if (st === 'executeVictim') {
        p.pelvis[1] += Math.sin(time * 9) * 0.4;
        p.torso -= 2;
      }
      return p;
    }
    if (st === 'dead') {
      const p = clonePose(this.lib.dead);
      p.pelvis[1] += Math.sin(time * 1.2 + this.phase) * 0.3;
      return p;
    }
    if (st === 'execute') {
      const lib = this.lib;
      const t = this.stateTime;
      if (t < 0.30) {
        const u = smoothstep(0, 0.30, t);
        const p = lerpPose(this._idlePose(time), lib.executeWind, easeOutCubic(u));
        const tr = clamp(t / 0.25, 0, 1);
        const sh = Math.sin(time * 48 + this.phase) * 0.9 * tr;
        p.handF[0] += sh * 0.6;
        p.weapon += sh * 0.9;
        return p;
      }
      if (t < 0.44) {
        const u = clamp((t - 0.30) / 0.14, 0, 1);
        return lerpPose(lib.executeWind, lib.executeCut, easeOutQuint(u));
      }
      const hold = lerpPose(lib.executeCut, lib.executeSheath, 0.22);
      if (t < 1.08) {
        const u = smoothstep(0.62, 1.08, t);
        return lerpPose(lib.executeCut, hold, u);
      }
      if (t < 1.78) {
        const u = smoothstep(1.08, 1.78, t);
        return lerpPose(hold, lib.executeSheath, u);
      }
      const u = smoothstep(1.78, 2.0, t);
      return lerpPose(lib.executeSheath, this._idlePose(time), u);
    }
    return this._idlePose(time);
  }

  // ————————————————— 刀光轨迹 —————————————————
  _updateTrailsAge(dt) {
    for (let i = this.trailSegments.length - 1; i >= 0; i--) {
      const seg = this.trailSegments[i];
      for (let j = seg.points.length - 1; j >= 0; j--) {
        seg.points[j].age += dt;
        if (seg.points[j].age > seg.maxAge) seg.points.splice(j, 1);
      }
      if (seg.points.length === 0 && !seg.active) this.trailSegments.splice(i, 1);
      if (seg.points.length > 46) seg.points.splice(0, seg.points.length - 46);
    }
  }

  // 按招式关键帧解析采样刀光弧线：与帧率无关，低帧率下也不会连成楔形色块
  _pushArcPose(pose, ageOff, fallbackBase) {
    if (!this.currentTrails) return;
    const sk = computeSkeleton(this.cfg, pose);
    for (const seg of this.currentTrails) {
      const tip = seg.which === 0 ? sk.tip : sk.tip2;
      const hand = seg.which === 0 ? sk.handF : sk.handB;
      if (!tip) continue;
      const bf = seg.base ?? fallbackBase;
      const bx = lerp(hand[0], tip[0], bf);
      const by = lerp(hand[1], tip[1], bf);
      const nx = this.x + tip[0] * this.facing, ny = this.groundY + tip[1];
      const last = seg.points[seg.points.length - 1];
      if (last && Math.hypot(nx - last.x, ny - last.y) < 0.8) continue;
      seg.points.push({
        x: nx, y: ny,
        bx: this.x + bx * this.facing, by: this.groundY + by,
        age: Math.max(0, ageOff),
      });
    }
  }

  _recordTrails() {
    if (!this.currentTrails || !this.skeleton) return;
    if (this.state === 'attack' && this.attack) {
      const def = this.attack.def, a = this.attack;
      const w = def.windup, act = Math.max(0.02, def.active);
      if (this.stateTime < w - 0.02 || this.stateTime > w + act + 0.04) return;
      const kind = def.poseKey === 'iaido' ? 'iaido' : (def.type === 'heavy' || def.sfx === 'heavy') ? 'heavy' : 'light';
      const maxAge = kind === 'iaido' ? 0.44 : kind === 'heavy' ? 0.36 : 0.24;
      const baseF = kind === 'light' ? 0.72 : kind === 'iaido' ? 0.58 : 0.62;
      for (const seg of this.currentTrails) {
        if (!seg.kind) { seg.kind = kind; seg.maxAge = maxAge; seg.base = baseF; }
      }
      const lib = this.lib.attacks[def.poseKey] || this.lib.attacks.slash1;
      const u = clamp((this.stateTime - w) / act, 0, 1);
      if (!a.trailInit) {
        a.trailInit = true;
        a.trailU = 0;
        a.trailAny = false;
      }
      if (u > a.trailU + 0.0005) {
        const u0 = a.trailU;
        const steps = Math.max(1, Math.ceil((u - u0) * 9));
        const first = !a.trailAny;
        for (let s = first ? 0 : 1; s <= steps; s++) {
          const us = u0 + (u - u0) * (s / steps);
          const pose = lerpPose(lib.wind, lib.hit, easeOutQuint(us));
          // 起刀端更“旧”，让弧线起笔自然淡出
          this._pushArcPose(pose, (u - us) * act * 0.55 + (first ? 0.028 : 0), 0.64);
        }
        a.trailU = u;
        a.trailAny = true;
      }
    } else if (this.state === 'execute' && this.execTrailStarted && this.stateTime >= 0.30) {
      if (this.execTrailInit) return;
      this.execTrailInit = true;
      for (const seg of this.currentTrails) {
        if (!seg.kind) { seg.kind = 'execute'; seg.maxAge = 0.7; seg.base = 0.5; }
      }
      const lib = this.lib;
      // 处决：在斩击瞬间一次性铺开整道飞白大弧，随后顿帧定格
      const steps = 14;
      for (let s = 0; s <= steps; s++) {
        const us = s / steps;
        const pose = lerpPose(lib.executeWind, lib.executeCut, easeOutQuint(us));
        this._pushArcPose(pose, (1 - us) * 0.14 * 0.5, 0.5);
      }
    }
  }

  // ————————————————— 残影 —————————————————
  _updateGhostsAge(dt) {
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].age += dt;
      if (this.ghosts[i].age >= this.ghosts[i].maxAge) this.ghosts.splice(i, 1);
    }
  }

  spawnGhost(opts = {}) {
    const snap = {
      cfg: this.cfg, pose: clonePose(this.displayPose), x: this.x, facing: this.facing,
      groundY: this.groundY,
      chains: this.chains.map((c) => ({
        ...c, points: c.points.map((p) => ({ x: p.x, y: p.y })),
      })),
      ghost: true, ghostRed: !!opts.red, alpha: opts.alpha ?? 0.4,
    };
    this.ghosts.push({ snap, age: 0, maxAge: opts.maxAge ?? 0.28 });
    if (this.ghosts.length > 9) this.ghosts.shift();
  }

  // ————————————————— 布料链 —————————————————
  _updateChains(dt, windBase, time) {
    const dead = this.state === 'dead';
    for (const chain of this.chains) {
      const pts = chain.points;
      const n = pts.length;
      if (!n) continue;
      let anchor;
      if (dead) {
        anchor = { x: this.x + this.facing * chain.off[0] * 1.1, y: this.groundY - 7 };
      } else {
        anchor = this._anchorWorld(chain);
      }
      const damp = Math.pow(chain.drag ?? 0.88, dt * 60);
      const gust = Math.sin(time * 1.85 + chain.phase) * 0.42 + Math.sin(time * 3.4 + chain.phase * 2.1) * 0.18;
      const wind = windBase * chain.wind * (1 + gust) * (1 + this.chainBoost * 1.7);
      const g = chain.gravity;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        if (i === 0) {
          p.px = p.x; p.py = p.y; p.x = anchor.x; p.y = anchor.y;
          continue;
        }
        const vx = (p.x - p.px) * damp;
        const vy = (p.y - p.py) * damp;
        p.px = p.x; p.py = p.y;
        const turb = Math.sin(time * 2.4 + i * 0.78 + chain.phase) * 40 * chain.wind;
        p.x += vx + (wind + turb) * dt * dt;
        p.y += vy + (g + Math.cos(time * 2.2 + i * 0.6 + chain.phase) * 22 * chain.wind) * dt * dt;
        if (p.y > this.groundY - 1) { p.y = this.groundY - 1; p.py = p.y; }
      }
      for (let iter = 0; iter < 3; iter++) {
        pts[0].x = anchor.x; pts[0].y = anchor.y;
        for (let i = 1; i < n; i++) {
          const a = pts[i - 1], b = pts[i];
          let dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.0001;
          const diff = (d - chain.seg) / d;
          b.x -= dx * diff;
          b.y -= dy * diff;
          if (b.y > this.groundY - 1) { b.y = this.groundY - 1; b.py = b.y; }
        }
      }
    }
  }
}
