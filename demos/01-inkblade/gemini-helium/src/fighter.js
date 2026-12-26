// 武者状态机、布料物理链、招式帧表与骨骼姿态求解器

import { PLAYER_CONFIG, WORLD } from './levels.js';
import { clamp, easeOutCubic, lerp } from './utils.js';

export const ATTACKS = {
  // 玩家招式
  light1: {
    id: 'light1', label: '轻斩', windup: 0.10, active: 0.09, recovery: 0.19,
    range: 146, vitalDmg: 14, postureDmg: 16, guardPosture: 12, lunge: 210,
    arc: { start: -1.45, end: 0.65, r: 96, thick: 20, color: 'ink' },
  },
  light2: {
    id: 'light2', label: '反斩', windup: 0.09, active: 0.09, recovery: 0.21,
    range: 152, vitalDmg: 16, postureDmg: 18, guardPosture: 14, lunge: 230,
    arc: { start: 0.72, end: -1.38, r: 98, thick: 22, color: 'ink' },
  },
  light3: {
    id: 'light3', label: '疾刺斩', windup: 0.12, active: 0.11, recovery: 0.27,
    range: 166, vitalDmg: 22, postureDmg: 25, guardPosture: 18, lunge: 310,
    arc: { start: -0.95, end: 0.42, r: 112, thick: 26, color: 'cinnabarEdge' },
  },
  heavy: {
    id: 'heavy', label: '重斩', windup: 0.26, active: 0.12, recovery: 0.36,
    range: 188, vitalDmg: 40, postureDmg: 44, guardPosture: 32, lunge: 420,
    heavy: true, glint: true,
    arc: { start: -2.05, end: 0.55, r: 124, thick: 34, color: 'cinnabar' },
  },
  iaido: {
    id: 'iaido', label: '居合', windup: 0.12, active: 0.13, recovery: 0.36,
    range: 258, vitalDmg: 64, postureDmg: 60, guardPosture: 48, lunge: 720,
    heavy: true, iaido: true, glint: true,
    arc: { start: -0.36, end: 0.24, r: 168, thick: 38, color: 'iaido' },
  },

  // 第一关：竹影浪人
  ronin_cut: {
    id: 'ronin_cut', windup: 0.48, active: 0.10, recovery: 0.44,
    range: 158, vitalDmg: 1, postureDmg: 22, guardPosture: 18, lunge: 215, parryPosture: 34,
    arc: { start: -1.5, end: 0.58, r: 108, thick: 24, color: 'ink' },
  },
  ronin_heavy: {
    id: 'ronin_heavy', windup: 0.68, active: 0.12, recovery: 0.62,
    range: 190, vitalDmg: 2, postureDmg: 42, guardPosture: 34, lunge: 350, parryPosture: 48,
    heavy: true, glint: true,
    arc: { start: -2.2, end: 0.62, r: 132, thick: 36, color: 'cinnabar' },
  },
  ronin_thrust: {
    id: 'ronin_thrust', windup: 0.52, active: 0.12, recovery: 0.50,
    range: 196, vitalDmg: 1, postureDmg: 28, guardPosture: 24, lunge: 400, parryPosture: 40,
    heavy: true, glint: true,
    arc: { start: -0.22, end: 0.18, r: 140, thick: 22, color: 'cinnabarEdge' },
  },

  // 第二关：雾隐双刀
  dual_slash1: {
    id: 'dual_slash1', windup: 0.30, active: 0.09, recovery: 0.16,
    range: 146, vitalDmg: 1, postureDmg: 17, guardPosture: 14, lunge: 250, parryPosture: 26,
    chainTo: 'dual_slash2',
    arc: { start: -1.2, end: 0.68, r: 88, thick: 20, color: 'ink' },
  },
  dual_slash2: {
    id: 'dual_slash2', windup: 0.21, active: 0.09, recovery: 0.40,
    range: 156, vitalDmg: 1, postureDmg: 22, guardPosture: 18, lunge: 280, parryPosture: 34,
    arc: { start: 0.85, end: -1.15, r: 92, thick: 22, color: 'cinnabarEdge' },
  },
  dual_delay1: {
    id: 'dual_delay1', windup: 0.28, active: 0.09, recovery: 0.18,
    range: 148, vitalDmg: 1, postureDmg: 15, guardPosture: 13, lunge: 230, parryPosture: 24,
    chainTo: 'dual_delay2',
    arc: { start: 0.6, end: -0.9, r: 86, thick: 18, color: 'ink' },
  },
  dual_delay2: {
    id: 'dual_delay2', windup: 0.48, active: 0.11, recovery: 0.50,
    range: 176, vitalDmg: 2, postureDmg: 35, guardPosture: 28, lunge: 390, parryPosture: 44,
    heavy: true, glint: true,
    arc: { start: -1.7, end: 0.72, r: 112, thick: 32, color: 'cinnabar' },
  },
  dual_dive: {
    id: 'dual_dive', windup: 0.42, active: 0.13, recovery: 0.52,
    range: 228, vitalDmg: 2, postureDmg: 32, guardPosture: 26, lunge: 620, parryPosture: 42,
    heavy: true, glint: true,
    arc: { start: -0.75, end: 0.48, r: 122, thick: 28, color: 'cinnabar' },
  },

  // 第三关：孤峰剑圣
  saint_combo1: {
    id: 'saint_combo1', windup: 0.36, active: 0.09, recovery: 0.15,
    range: 176, vitalDmg: 1, postureDmg: 20, guardPosture: 16, lunge: 255, parryPosture: 26,
    chainTo: 'saint_combo2',
    arc: { start: -1.55, end: 0.5, r: 118, thick: 24, color: 'ink' },
  },
  saint_combo2: {
    id: 'saint_combo2', windup: 0.27, active: 0.09, recovery: 0.16,
    range: 182, vitalDmg: 1, postureDmg: 22, guardPosture: 18, lunge: 270, parryPosture: 28,
    chainTo: 'saint_combo3',
    arc: { start: 0.65, end: -1.4, r: 122, thick: 26, color: 'ink' },
  },
  saint_combo3: {
    id: 'saint_combo3', windup: 0.44, active: 0.12, recovery: 0.56,
    range: 204, vitalDmg: 2, postureDmg: 38, guardPosture: 32, lunge: 400, parryPosture: 44,
    heavy: true, glint: true,
    arc: { start: -2.15, end: 0.6, r: 138, thick: 36, color: 'cinnabar' },
  },
  saint_feint: {
    id: 'saint_feint', windup: 0.34, active: 0.01, recovery: 0.06,
    range: 180, vitalDmg: 0, postureDmg: 0, guardPosture: 0, lunge: 110, parryPosture: 0,
    isFeint: true, glint: true, chainTo: 'saint_lowsweep',
  },
  saint_lowsweep: {
    id: 'saint_lowsweep', windup: 0.24, active: 0.11, recovery: 0.48,
    range: 194, vitalDmg: 1, postureDmg: 28, guardPosture: 22, lunge: 380, parryPosture: 38,
    arc: { start: 0.55, end: -0.75, r: 128, thick: 28, color: 'cinnabarEdge' },
  },
  saint_iaido: {
    id: 'saint_iaido', windup: 0.64, active: 0.13, recovery: 0.68,
    range: 340, vitalDmg: 2, postureDmg: 48, guardPosture: 40, lunge: 960, parryPosture: 56,
    heavy: true, iaido: true, glint: true,
    arc: { start: -0.25, end: 0.2, r: 192, thick: 42, color: 'iaido' },
  },
};

function makeClothChain(x, y, count, segLen) {
  const nodes = [];
  for (let i = 0; i < count; i++) {
    nodes.push({ x: x - i * segLen, y, ox: x - i * segLen, oy: y });
  }
  return { nodes, segLen };
}

export class Fighter {
  constructor(opts) {
    this.isPlayer = Boolean(opts.isPlayer);
    this.archetype = opts.archetype || (this.isPlayer ? 'player' : 'ronin');
    this.x = opts.x;
    this.y = WORLD.groundY;
    this.vx = 0;
    this.facing = opts.facing || 1;
    this.walkDir = 0;
    this.walkCycle = 0;
    this.animTime = Math.random() * 6;

    this.maxLifePips = opts.maxLifePips ?? (this.isPlayer ? PLAYER_CONFIG.maxLifePips : 1);
    this.lifePips = this.maxLifePips;
    this.maxVital = opts.maxVital ?? 100;
    this.vital = this.maxVital;

    this.maxPosture = opts.maxPosture ?? PLAYER_CONFIG.maxPosture;
    this.posture = 0;
    this.postureDecay = opts.postureDecay ?? PLAYER_CONFIG.postureDecay;
    this.postureHitCooldown = 0;

    this.maxStamina = PLAYER_CONFIG.maxStamina;
    this.stamina = this.maxStamina;
    this.moveSpeed = opts.moveSpeed ?? PLAYER_CONFIG.moveSpeed;

    // 核心状态
    this.state = 'idle';
    this.stateTime = 0;
    this.stateDur = 0;
    this.attack = null;
    this.attackPhase = 'none'; // windup / active / recovery
    this.attackHitApplied = false;
    this.attackArcSpawned = false;
    this.glintFired = false;

    // 弹反与防御窗口
    this.holdingGuard = false;
    this.parryTimer = 0;
    this.parryTapTimes = [];
    this.comboStep = 0;
    this.comboResetTimer = 0;

    // 蓄势居合
    this.chargeTime = 0;
    this.chargeReady = false;

    // 闪避无敌
    this.iframeTimer = 0;
    this.dashDir = 1;
    this.dashPerfectTriggered = false;

    // 反馈
    this.flashWhite = 0;
    this.flashCinnabar = 0;
    this.stepAccum = 0;

    // 飘带 / 披风物理链
    this.ribbon = makeClothChain(this.x, this.y - 104, 6, 11);
    this.cloak = makeClothChain(this.x, this.y - 84, 5, 13);
    this.scarf = makeClothChain(this.x, this.y - 100, 6, 12);
    this.lastPose = null;
  }

  reset(x, facing, levelCfg = null) {
    this.x = x;
    this.y = WORLD.groundY;
    this.vx = 0;
    this.facing = facing;
    this.walkDir = 0;
    this.state = 'idle';
    this.stateTime = 0;
    this.stateDur = 0;
    this.attack = null;
    this.attackPhase = 'none';
    this.attackHitApplied = false;
    this.attackArcSpawned = false;
    this.glintFired = false;
    this.holdingGuard = false;
    this.parryTimer = 0;
    this.parryTapTimes = [];
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.chargeTime = 0;
    this.chargeReady = false;
    this.iframeTimer = 0;
    this.flashWhite = 0;
    this.flashCinnabar = 0;
    this.posture = 0;
    this.postureHitCooldown = 0;
    this.stamina = this.maxStamina;
    this.lifePips = this.maxLifePips;
    if (levelCfg) {
      this.archetype = levelCfg.archetype;
      this.maxVital = levelCfg.maxVital;
      this.vital = levelCfg.maxVital;
      this.maxPosture = levelCfg.maxPosture;
      this.postureDecay = levelCfg.postureDecay;
      this.moveSpeed = levelCfg.moveSpeed;
    } else {
      this.vital = this.maxVital;
    }
    this.ribbon = makeClothChain(this.x, this.y - 104, 6, 11);
    this.cloak = makeClothChain(this.x, this.y - 84, 5, 13);
    this.scarf = makeClothChain(this.x, this.y - 100, 6, 12);
  }

  canAct() {
    return this.state === 'idle' || this.state === 'walk' || this.state === 'guard';
  }

  isParryActive() {
    return this.state === 'parry_window' && this.parryTimer > 0;
  }

  isGuarding() {
    return this.state === 'guard' || this.state === 'parry_window' || this.state === 'parry_success';
  }

  isStaggered() {
    return this.state === 'stagger';
  }

  isAlive() {
    return this.state !== 'death';
  }

  startAttack(attackId) {
    const spec = ATTACKS[attackId];
    if (!spec) return false;
    this.attack = spec;
    this.attackPhase = 'windup';
    this.attackHitApplied = false;
    this.attackArcSpawned = false;
    this.glintFired = false;
    this.state = 'attack';
    this.stateTime = 0;
    this.chargeTime = 0;
    this.chargeReady = false;
    return true;
  }

  startHeavyCharge() {
    this.state = 'heavy_charge';
    this.stateTime = 0;
    this.chargeTime = 0;
    this.chargeReady = false;
    this.attack = null;
    this.attackPhase = 'none';
  }

  releaseHeavyCharge() {
    const isIaido = this.chargeTime >= 0.22;
    this.startAttack(isIaido ? 'iaido' : 'heavy');
    return isIaido;
  }

  triggerParry(nowSec) {
    // 防连点缩窗（公平但鼓励看招）
    this.parryTapTimes = this.parryTapTimes.filter((t) => nowSec - t < 0.72);
    this.parryTapTimes.push(nowSec);
    const spamPenalty = Math.max(0, this.parryTapTimes.length - 1) * 0.04;
    const win = Math.max(PLAYER_CONFIG.parrySpamFloor, PLAYER_CONFIG.parryWindow - spamPenalty);

    this.state = 'parry_window';
    this.stateTime = 0;
    this.parryTimer = win;
    this.holdingGuard = true;
    this.attack = null;
    this.attackPhase = 'none';
  }

  triggerParrySuccess() {
    this.state = 'parry_success';
    this.stateTime = 0;
    this.stateDur = 0.20;
    this.parryTapTimes.length = 0;
    this.posture = Math.max(0, this.posture - 18);
    this.stamina = Math.min(this.maxStamina, this.stamina + 26);
    this.flashWhite = 0.14;
  }

  triggerDash(dir) {
    if (this.stamina < PLAYER_CONFIG.dashCost) return false;
    this.stamina -= PLAYER_CONFIG.dashCost;
    this.dashDir = dir || this.facing;
    this.facing = this.dashDir === 0 ? this.facing : this.dashDir;
    this.state = 'dash';
    this.stateTime = 0;
    this.stateDur = PLAYER_CONFIG.dashDuration;
    this.iframeTimer = PLAYER_CONFIG.dashIframes;
    this.dashPerfectTriggered = false;
    this.attack = null;
    this.attackPhase = 'none';
    this.vx = this.dashDir * PLAYER_CONFIG.dashSpeed;
    return true;
  }

  triggerBackHop(awayDir, dur = 0.30, speed = 420) {
    this.state = 'hop';
    this.stateTime = 0;
    this.stateDur = dur;
    this.vx = awayDir * speed;
    this.attack = null;
    this.attackPhase = 'none';
  }

  triggerHitstun(dur = 0.28, pushVx = 0) {
    this.state = 'hitstun';
    this.stateTime = 0;
    this.stateDur = dur;
    this.vx = pushVx;
    this.attack = null;
    this.attackPhase = 'none';
    this.flashCinnabar = 0.18;
  }

  triggerStagger(dur = 2.6, pushVx = 0) {
    this.state = 'stagger';
    this.stateTime = 0;
    this.stateDur = dur;
    this.vx = pushVx;
    this.attack = null;
    this.attackPhase = 'none';
    this.posture = this.maxPosture;
    this.flashCinnabar = 0.24;
  }

  triggerExecutionDash(dir, dur = 0.26) {
    this.state = 'execute_dash';
    this.stateTime = 0;
    this.stateDur = dur;
    this.facing = dir;
    this.vx = dir * 940;
    this.iframeTimer = 0.7;
    this.attack = null;
  }

  triggerVictorySheathe() {
    this.state = 'victory_sheathe';
    this.stateTime = 0;
    this.stateDur = 99;
    this.vx = 0;
    this.attack = null;
  }

  triggerDeath() {
    this.state = 'death';
    this.stateTime = 0;
    this.stateDur = 99;
    this.attack = null;
    this.flashCinnabar = 0.35;
  }

  addPosture(amount) {
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    this.postureHitCooldown = 1.15;
    return this.posture >= this.maxPosture;
  }

  update(dt, windSpeed = 28) {
    this.animTime += dt;
    this.stateTime += dt;
    if (this.iframeTimer > 0) this.iframeTimer = Math.max(0, this.iframeTimer - dt);
    if (this.flashWhite > 0) this.flashWhite = Math.max(0, this.flashWhite - dt);
    if (this.flashCinnabar > 0) this.flashCinnabar = Math.max(0, this.flashCinnabar - dt);
    if (this.postureHitCooldown > 0) this.postureHitCooldown = Math.max(0, this.postureHitCooldown - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    // 体力自然回复
    if (this.state === 'idle' || this.state === 'walk') {
      this.stamina = Math.min(this.maxStamina, this.stamina + PLAYER_CONFIG.staminaRegen * dt);
    } else if (this.state === 'guard') {
      this.stamina = Math.min(this.maxStamina, this.stamina + PLAYER_CONFIG.staminaRegen * 0.25 * dt);
    }

    // 架势缓慢回复（气血越低回复越慢）
    if (this.posture > 0 && this.postureHitCooldown <= 0 && !this.isStaggered() && this.isAlive()) {
      const vitalRatio = this.isPlayer ? 0.65 + 0.35 * (this.lifePips / this.maxLifePips) : 0.35 + 0.65 * (this.vital / this.maxVital);
      const guardMul = this.state === 'guard' ? PLAYER_CONFIG.postureDecayGuardFactor : 1.0;
      this.posture = Math.max(0, this.posture - this.postureDecay * vitalRatio * guardMul * dt);
    }

    // 状态推进
    if (this.state === 'parry_window') {
      this.parryTimer -= dt;
      if (this.parryTimer <= 0) {
        this.state = this.holdingGuard ? 'guard' : 'idle';
        this.stateTime = 0;
      }
      this.vx *= Math.pow(0.008, dt);
    } else if (this.state === 'guard') {
      if (!this.holdingGuard) {
        this.state = 'idle';
        this.stateTime = 0;
      }
      this.vx *= Math.pow(0.01, dt);
    } else if (this.state === 'heavy_charge') {
      this.chargeTime += dt;
      if (this.chargeTime >= 0.22 && !this.chargeReady) {
        this.chargeReady = true;
      }
      this.vx *= Math.pow(0.01, dt);
    } else if (this.state === 'dash') {
      if (this.stateTime >= this.stateDur) {
        this.state = 'idle';
        this.stateTime = 0;
        this.vx *= 0.25;
      } else {
        this.vx *= Math.pow(0.28, dt);
      }
    } else if (this.state === 'hop') {
      if (this.stateTime >= this.stateDur) {
        this.state = 'idle';
        this.stateTime = 0;
        this.vx *= 0.2;
      } else {
        this.vx *= Math.pow(0.18, dt);
      }
    } else if (this.state === 'execute_dash') {
      if (this.stateTime >= this.stateDur) {
        this.state = 'victory_sheathe';
        this.stateTime = 0;
        this.vx = 0;
      } else {
        this.vx *= Math.pow(0.08, dt);
      }
    } else if (this.state === 'parry_success' || this.state === 'hitstun') {
      this.vx *= Math.pow(0.015, dt);
      if (this.stateTime >= this.stateDur) {
        this.state = this.holdingGuard && this.isPlayer ? 'guard' : 'idle';
        this.stateTime = 0;
      }
    } else if (this.state === 'stagger') {
      this.vx *= Math.pow(0.02, dt);
      if (this.stateTime >= this.stateDur) {
        this.state = 'idle';
        this.stateTime = 0;
        this.posture = this.maxPosture * 0.42;
      }
    } else if (this.state === 'attack' && this.attack) {
      const a = this.attack;
      if (this.stateTime < a.windup) {
        this.attackPhase = 'windup';
        this.vx *= Math.pow(0.015, dt);
      } else if (this.stateTime < a.windup + a.active) {
        if (this.attackPhase === 'windup') {
          this.vx = this.facing * a.lunge;
        }
        this.attackPhase = 'active';
        this.vx *= Math.pow(0.06, dt);
      } else if (this.stateTime < a.windup + a.active + a.recovery) {
        this.attackPhase = 'recovery';
        this.vx *= Math.pow(0.015, dt);
      } else {
        const nextChain = a.chainTo;
        if (nextChain && !this.isPlayer) {
          this.startAttack(nextChain);
        } else {
          this.attack = null;
          this.attackPhase = 'none';
          this.state = 'idle';
          this.stateTime = 0;
        }
      }
    } else if (this.state === 'idle' || this.state === 'walk') {
      if (this.walkDir !== 0) {
        const targetVx = this.walkDir * this.moveSpeed;
        this.vx = lerp(this.vx, targetVx, 1 - Math.exp(-16 * dt));
        this.state = 'walk';
        this.walkCycle += dt * (Math.abs(this.vx) / 210) * 7.8;
        this.stepAccum += Math.abs(this.vx) * dt;
      } else {
        this.vx *= Math.pow(0.0012, dt);
        if (Math.abs(this.vx) < 8) this.vx = 0;
        this.state = 'idle';
      }
    } else if (this.state === 'death' || this.state === 'victory_sheathe') {
      this.vx *= Math.pow(0.01, dt);
    }

    // 位移与边界
    this.x = clamp(this.x + this.vx * dt, WORLD.leftBound, WORLD.rightBound);

    // 求解当前骨骼姿态并驱动飘带布料
    const pose = this.computePose();
    this.lastPose = pose;
    this._updateCloth(this.ribbon, pose.head.x - this.facing * 8, pose.head.y - 4, dt, windSpeed, 1.0);
    this._updateCloth(this.cloak, pose.shoulder.x - this.facing * 6, pose.shoulder.y + 4, dt, windSpeed * 0.9, 1.25);
    this._updateCloth(this.scarf, pose.neck.x - this.facing * 4, pose.neck.y + 3, dt, windSpeed * 1.15, 1.15);
  }

  _updateCloth(chain, ax, ay, dt, windSpeed, droopScale) {
    const nodes = chain.nodes;
    const segLen = chain.segLen;
    nodes[0].x = ax;
    nodes[0].y = ay;
    nodes[0].ox = ax;
    nodes[0].oy = ay;

    const drag = 0.88;
    const wind = windSpeed * 2.1 + Math.sin(this.animTime * 4.2 + ax * 0.02) * 34;
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      const vx = (n.x - n.ox) * drag;
      const vy = (n.y - n.oy) * drag;
      n.ox = n.x;
      n.oy = n.y;
      const wave = Math.sin(this.animTime * 7.5 + i * 1.15) * 140;
      n.x += vx + (-this.facing * 120 - this.vx * 0.35 + wind + wave * 0.35) * dt * dt * 20;
      n.y += vy + (240 * droopScale + wave * 0.45) * dt * dt * 20;
    }

    // 距离约束迭代
    for (let iter = 0; iter < 4; iter++) {
      nodes[0].x = ax;
      nodes[0].y = ay;
      for (let i = 1; i < nodes.length; i++) {
        const p = nodes[i - 1];
        const c = nodes[i];
        const dx = c.x - p.x;
        const dy = c.y - p.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const diff = (dist - segLen) / dist;
        if (i === 1) {
          c.x -= dx * diff;
          c.y -= dy * diff;
        } else {
          p.x += dx * diff * 0.25;
          p.y += dy * diff * 0.25;
          c.x -= dx * diff * 0.75;
          c.y -= dy * diff * 0.75;
        }
      }
    }
  }

  computePose() {
    const f = this.facing;
    const bx = this.x;
    const by = this.y;
    const breathe = Math.sin(this.animTime * 2.6) * 2.4;

    // 默认待机参数（所有坐标均为相对世界坐标）
    let hipX = bx;
    let hipY = by - 58 + breathe * 0.5;
    let lean = 0.09 * f; // 身体前倾角度（弧度，正向朝右）
    let torsoLen = 42;
    let frontFootX = bx + 20 * f;
    let backFootX = bx - 20 * f;
    let frontFootY = by;
    let backFootY = by;
    let swordAngle = -0.35; // 相对 facing 的局部弧度，0=向前水平，负=向上
    let handOffX = 20;
    let handOffY = 12;
    let weaponHold = 'ready';
    let offSwordAngle = 2.45;
    let dualActive = this.archetype === 'dual';
    let crouch = 0;

    if (this.archetype === 'saint') {
      hipY = by - 64 + breathe * 0.4;
      torsoLen = 46;
      swordAngle = 0.28;
      handOffX = 16;
      handOffY = 20;
    } else if (this.archetype === 'dual') {
      hipY = by - 54 + breathe * 0.5;
      lean = 0.22 * f;
      swordAngle = -0.16;
      offSwordAngle = 2.65;
      handOffX = 20;
      handOffY = 11;
    } else if (this.archetype === 'ronin') {
      hipY = by - 58 + breathe * 0.5;
      frontFootX = bx + 26 * f;
      backFootX = bx - 24 * f;
      swordAngle = -1.04;
      handOffX = 15;
      handOffY = 4;
    } else if (this.isPlayer) {
      hipY = by - 55 + breathe * 0.5;
      lean = 0.14 * f;
      frontFootX = bx + 26 * f;
      backFootX = bx - 22 * f;
      handOffX = 22;
      handOffY = 13;
      swordAngle = -0.22;
    }

    if (this.state === 'walk') {
      const s = Math.sin(this.walkCycle);
      const lift = Math.max(0, Math.cos(this.walkCycle)) * 6;
      const lift2 = Math.max(0, -Math.cos(this.walkCycle)) * 6;
      const movingFwd = Math.sign(this.vx) === f;
      lean = (movingFwd ? 0.16 : -0.06) * f;
      hipY = by - 55 + Math.abs(s) * 3.5;
      frontFootX = bx + (14 + s * 20) * f;
      backFootX = bx + (-14 - s * 20) * f;
      frontFootY = by - lift;
      backFootY = by - lift2;
      swordAngle = movingFwd ? -0.45 : -0.22;
    } else if (this.state === 'guard' || this.state === 'parry_window') {
      const tight = this.state === 'parry_window' ? 1 : 0;
      crouch = 5;
      hipY = by - 52;
      lean = (tight ? 0.18 : 0.08) * f;
      frontFootX = bx + 26 * f;
      backFootX = bx - 24 * f;
      handOffX = tight ? 24 : 20;
      handOffY = tight ? -10 : -8;
      swordAngle = tight ? -1.48 : -1.25;
      weaponHold = 'guard';
    } else if (this.state === 'parry_success') {
      hipY = by - 55;
      lean = -0.10 * f;
      frontFootX = bx + 28 * f;
      backFootX = bx - 26 * f;
      handOffX = 28;
      handOffY = -12;
      swordAngle = -1.78;
    } else if (this.state === 'heavy_charge') {
      const t = clamp(this.chargeTime / 0.28, 0, 1);
      hipY = by - 46;
      hipX = bx - 8 * f;
      lean = lerp(0.1, 0.36, t) * f;
      frontFootX = bx + 32 * f;
      backFootX = bx - 28 * f;
      handOffX = lerp(8, -14, t);
      handOffY = lerp(8, 16, t);
      swordAngle = lerp(2.85, 3.05, t);
      weaponHold = 'iaido_sheathe';
    } else if (this.state === 'dash') {
      hipY = by - 42;
      lean = 0.62 * f;
      frontFootX = bx + 32 * f;
      backFootX = bx - 38 * f;
      backFootY = by - 8;
      handOffX = -10;
      handOffY = 12;
      swordAngle = 2.65;
    } else if (this.state === 'hop') {
      const arc = Math.sin(clamp(this.stateTime / this.stateDur, 0, 1) * Math.PI);
      hipY = by - 58 - arc * 34;
      frontFootY = by - arc * 26;
      backFootY = by - arc * 32;
      frontFootX = bx + 18 * f;
      backFootX = bx - 20 * f;
      lean = -0.26 * f;
      swordAngle = 0.35;
    } else if (this.state === 'hitstun') {
      const rec = 1 - clamp(this.stateTime / this.stateDur, 0, 1);
      hipY = by - 54;
      lean = -0.34 * rec * f;
      frontFootX = bx + 18 * f;
      backFootX = bx - 28 * f;
      handOffX = 8;
      handOffY = 2;
      swordAngle = -2.05;
    } else if (this.state === 'stagger') {
      const tremble = Math.sin(this.animTime * 22) * 2.5;
      hipY = by - 36 + tremble * 0.25;
      lean = 0.38 * f;
      frontFootX = bx + 26 * f;
      backFootX = bx - 24 * f;
      handOffX = 12 + tremble;
      handOffY = 24;
      swordAngle = 1.05;
    } else if (this.state === 'execute_dash') {
      hipY = by - 40;
      lean = 0.72 * f;
      frontFootX = bx + 38 * f;
      backFootX = bx - 44 * f;
      handOffX = 28;
      handOffY = 2;
      swordAngle = 0.04;
    } else if (this.state === 'victory_sheathe') {
      const t = easeOutCubic(clamp(this.stateTime / 0.8, 0, 1));
      hipY = by - 60 + breathe * 0.4;
      lean = lerp(0.45, 0.04, t) * f;
      frontFootX = bx + 18 * f;
      backFootX = bx - 16 * f;
      handOffX = lerp(24, 6, t);
      handOffY = lerp(2, 16, t);
      swordAngle = lerp(0.2, 2.95, t);
    } else if (this.state === 'death') {
      const t = easeOutCubic(clamp(this.stateTime / 0.72, 0, 1));
      hipY = lerp(by - 50, by - 12, t);
      lean = lerp(-0.1, -1.25, t) * f;
      frontFootX = bx + 20 * f;
      backFootX = bx - 22 * f;
      handOffX = lerp(14, 24, t);
      handOffY = lerp(10, 26, t);
      swordAngle = lerp(0.5, 2.8, t);
    } else if (this.state === 'attack' && this.attack) {
      const a = this.attack;
      if (this.attackPhase === 'windup') {
        const t = easeOutCubic(clamp(this.stateTime / a.windup, 0, 1));
        if (a.iaido) {
          hipY = by - 44;
          lean = 0.36 * f;
          frontFootX = bx + 34 * f;
          backFootX = bx - 30 * f;
          handOffX = -14;
          handOffY = 18;
          swordAngle = 3.04;
        } else if (a.heavy || a.isFeint) {
          hipY = by - 50;
          lean = lerp(0.08, -0.22, t) * f;
          frontFootX = bx + 26 * f;
          backFootX = bx - 24 * f;
          handOffX = lerp(12, -4, t);
          handOffY = lerp(-4, -28, t);
          swordAngle = lerp(-1.1, -2.45, t);
        } else if (a.id === 'light2' || a.id === 'dual_slash2' || a.id === 'saint_combo2' || a.id === 'saint_lowsweep') {
          hipY = by - 50;
          lean = 0.14 * f;
          handOffX = -2;
          handOffY = 16;
          swordAngle = lerp(0.2, 1.35, t);
        } else {
          hipY = by - 52;
          lean = lerp(0.08, -0.14, t) * f;
          handOffX = lerp(12, -8, t);
          handOffY = lerp(-2, -20, t);
          swordAngle = lerp(-1.0, -2.25, t);
        }
      } else if (this.attackPhase === 'active') {
        const t = easeOutCubic(clamp((this.stateTime - a.windup) / a.active, 0, 1));
        hipY = by - (a.iaido ? 42 : 48);
        lean = (a.iaido ? 0.64 : a.heavy ? 0.44 : 0.32) * f;
        frontFootX = bx + (a.iaido ? 42 : 34) * f;
        backFootX = bx - (a.iaido ? 36 : 28) * f;
        handOffX = lerp(18, a.iaido ? 44 : 36, t);
        handOffY = lerp(-12, 6, t);
        if (a.id === 'light2' || a.id === 'dual_slash2' || a.id === 'saint_combo2' || a.id === 'saint_lowsweep') {
          swordAngle = lerp(1.0, -1.35, t);
        } else if (a.id === 'ronin_thrust' || a.iaido) {
          swordAngle = lerp(-0.08, 0.06, t);
        } else {
          swordAngle = lerp(-1.95, 0.45, t);
        }
      } else {
        const t = clamp((this.stateTime - a.windup - a.active) / Math.max(0.01, a.recovery), 0, 1);
        hipY = by - lerp(48, 56, t);
        lean = lerp(0.36, 0.09, t) * f;
        frontFootX = bx + lerp(34, 20, t) * f;
        backFootX = bx - lerp(28, 20, t) * f;
        handOffX = lerp(34, 16, t);
        handOffY = lerp(8, 6, t);
        swordAngle = lerp(0.45, -0.35, t);
      }
    }

    const shoulderX = hipX + Math.sin(lean) * torsoLen;
    const shoulderY = hipY - Math.cos(lean) * torsoLen;
    const neckX = shoulderX + Math.sin(lean) * 7;
    const neckY = shoulderY - Math.cos(lean) * 7;
    const headX = neckX + Math.sin(lean * 0.65) * 10;
    const headY = neckY - Math.cos(lean * 0.65) * 10 - crouch * 0.2;

    const frontKneeX = (hipX + frontFootX) * 0.5 + 10 * f;
    const frontKneeY = (hipY + frontFootY) * 0.5 - 5;
    const backKneeX = (hipX + backFootX) * 0.5 + 3 * f;
    const backKneeY = (hipY + backFootY) * 0.5 - 2;

    const handX = shoulderX + handOffX * f;
    const handY = shoulderY + handOffY;
    const bladeLen = this.archetype === 'saint' ? 104 : this.archetype === 'dual' ? 66 : this.archetype === 'ronin' ? 90 : 84;
    const tipX = handX + Math.cos(swordAngle) * bladeLen * f;
    const tipY = handY + Math.sin(swordAngle) * bladeLen;

    const offHandX = shoulderX - 10 * f;
    const offHandY = shoulderY + 12;
    const offTipX = offHandX + Math.cos(offSwordAngle) * 60 * f;
    const offTipY = offHandY + Math.sin(offSwordAngle) * 60;

    return {
      hip: { x: hipX, y: hipY },
      shoulder: { x: shoulderX, y: shoulderY },
      neck: { x: neckX, y: neckY },
      head: { x: headX, y: headY },
      frontKnee: { x: frontKneeX, y: frontKneeY },
      backKnee: { x: backKneeX, y: backKneeY },
      frontFoot: { x: frontFootX, y: frontFootY },
      backFoot: { x: backFootX, y: backFootY },
      hand: { x: handX, y: handY },
      tip: { x: tipX, y: tipY },
      offHand: { x: offHandX, y: offHandY },
      offTip: { x: offTipX, y: offTipY },
      swordAngle,
      bladeLen,
      lean,
      weaponHold,
      dualActive,
    };
  }
}
