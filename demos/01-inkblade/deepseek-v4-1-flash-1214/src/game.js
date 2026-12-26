// 游戏总控：流程、输入缓冲、战斗判定、顿帧/慢动作、处决演出、三关推进与结算
import { Fighter, CHARGE_MAX } from './fighter.js';
import { PLAYER_CFG, LEVELS, STAGE } from './levels.js';
import { ParticleSystem } from './particles.js';
import { BossAI } from './ai.js';
import { clamp, rand, TAU } from './utils.js';

export class Game {
  constructor({ renderer, audio, ui }) {
    this.renderer = renderer;
    this.audio = audio;
    this.ui = ui;
    this.scene = renderer.scene;
    this.particles = new ParticleSystem();
    this.view = renderer.view;
    this.input = null;
    this.player = null;
    this.enemy = null;
    this.ai = null;

    this.realTime = 0;
    this.fightTime = 0;
    this.hitstop = 0;
    this.slowmoRemaining = 0;
    this.slowmoScale = 1;
    this.dtGame = 1;

    this.fx = this._freshFx();
    this.buffer = { light: 0, heavyDown: 0, heavyUp: 0, guardDown: 0, dodge: 0, dodgeDir: 0 };

    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.state = 'title';
    this.execution = null;
    this.deathKind = null;
    this.deathTimer = 0;
    this.clearPending = false;
    this.defeatTriggered = false;

    this.introTimer = 0;
    this.introDur = 1.75;
    this.clearTimer = 0;
    this.clearDur = 2.2;
    this.defeatTimer = 0;
    this.defeatShown = false;

    this.combo = 0;
    this.comboTimer = 0;
    this.runStats = this._freshRunStats();
    this.levelStats = this._freshLevelStats();

    this.bounds = this._computeBounds(this.view);
    this.initTitle();
  }

  _freshFx() {
    return {
      shake: 0, shakeDir: 0, shakeX: 0, shakeY: 0,
      flashPaper: 0, flashInk: 0, flashRed: 0, pendingInk: 0,
      slashLife: 0, slashMax: 1, slash: null,
    };
  }
  _freshRunStats() {
    return { parries: 0, perfectDodges: 0, maxCombo: 0, damageTaken: 0, time: 0, levels: [] };
  }
  _freshLevelStats() {
    return { parries: 0, perfectDodges: 0, maxCombo: 0, damageTaken: 0, time: 0 };
  }
  _computeBounds(view) {
    const margin = Math.max(62, view.w * 0.085);
    return { left: margin, right: view.w - margin };
  }
  _resetFx() {
    Object.assign(this.fx, this._freshFx());
  }
  _resetBuffers() {
    this.buffer.light = 0; this.buffer.heavyDown = 0; this.buffer.heavyUp = 0;
    this.buffer.guardDown = 0; this.buffer.dodge = 0; this.buffer.dodgeDir = 0;
  }

  _titlePositions() {
    const W = this.view.w;
    if (W < 1050) return { px: W * 0.55, ex: W * 0.80 };
    return { px: W * 0.50, ex: W * 0.75 };
  }

  initTitle() {
    this.state = 'title';
    this.execution = null;
    this.ai = null;
    this.hitstop = 0; this.slowmoRemaining = 0; this.slowmoScale = 1;
    this.deathKind = null; this.deathTimer = 0; this.clearPending = false; this.defeatTriggered = false;
    this.introTimer = 0; this.clearTimer = 0; this.defeatTimer = 0; this.defeatShown = false;
    this.combo = 0; this.comboTimer = 0;
    this.particles.clear();
    this._resetFx();
    this._resetBuffers();
    this.view = this.renderer.view;
    this.bounds = this._computeBounds(this.view);
    const gy = STAGE.groundY;
    const { px, ex } = this._titlePositions();

    this.player = new Fighter(PLAYER_CFG, { isPlayer: true, x: px, facing: 1, groundY: gy, bounds: this.bounds });
    this.player.emit = (type, data) => this.onFighterEvent(type, data, this.player);
    this.player.reset(px, 1, this.bounds, gy);
    this.enemy = new Fighter(LEVELS[0], { isPlayer: false, x: ex, facing: -1, groundY: gy, bounds: this.bounds });
    this.enemy.emit = (type, data) => this.onFighterEvent(type, data, this.enemy);
    this.enemy.reset(ex, -1, this.bounds, gy);

    this.ui.hideIntro(); this.ui.hideClear(); this.ui.hideDefeat(); this.ui.hideEnding();
    this.ui.hideHud(); this.ui.setHint(false); this.ui.showTitle();
    this.ui.setMuted(this.audio.muted);
  }

  startRun() {
    this.audio.unlock(); this.audio.ui();
    this.runStats = this._freshRunStats();
    this.combo = 0; this.comboTimer = 0;
    this.beginLevel(0);
  }

  beginLevel(index) {
    this.levelIndex = clamp(index, 0, LEVELS.length - 1);
    this.level = LEVELS[this.levelIndex];
    this.view = this.renderer.view;
    this.bounds = this._computeBounds(this.view);
    const W = this.view.w, gy = STAGE.groundY;

    if (!this.player) {
      this.player = new Fighter(PLAYER_CFG, { isPlayer: true, x: W * 0.34, facing: 1, groundY: gy, bounds: this.bounds });
    }
    this.player.emit = (type, data) => this.onFighterEvent(type, data, this.player);
    this.player.reset(W * 0.34, 1, this.bounds, gy);

    this.enemy = new Fighter(this.level, { isPlayer: false, x: W * 0.66, facing: -1, groundY: gy, bounds: this.bounds });
    this.enemy.emit = (type, data) => this.onFighterEvent(type, data, this.enemy);
    this.enemy.reset(W * 0.66, -1, this.bounds, gy);

    this.ai = new BossAI(this, this.enemy);
    this.ai.reset();

    this.levelStats = this._freshLevelStats();
    this.combo = 0; this.comboTimer = 0;
    this.execution = null;
    this.hitstop = 0; this.slowmoRemaining = 0; this.slowmoScale = 1;
    this.deathKind = null; this.deathTimer = 0; this.clearPending = false; this.defeatTriggered = false;
    this.introTimer = 0; this.introDur = 1.75;
    this.clearTimer = 0; this.clearDur = this.levelIndex >= LEVELS.length - 1 ? 1.9 : 2.25;
    this.defeatTimer = 0; this.defeatShown = false;
    this.fightTime = 0;
    this.particles.clear();
    this._resetFx();
    this._resetBuffers();

    this.ui.hideTitle(); this.ui.hideClear(); this.ui.hideDefeat(); this.ui.hideEnding();
    this.ui.hideHud(); this.ui.setHint(false);
    this.ui.showIntro(this.level);
    this.state = 'intro';
    this.audio.glint(true);
  }

  endIntro() {
    if (this.state !== 'intro') return;
    this.ui.hideIntro();
    this.state = 'fight';
    this.ui.showHud();
    this.ui.setHint(true);
    this._resetBuffers();
    this.player.enterIdle();
    this.enemy.enterIdle();
    if (this.ai) {
      // 开场给玩家片刻观察与起手空间，首领随后再出招
      this.ai.thinkTimer = rand(1.35, 1.75);
      this.ai.cooldown = rand(0.7, 1.0);
    }
  }

  restartLevel() {
    if (this.state !== 'defeat') return;
    this.audio.unlock(); this.audio.ui();
    this.beginLevel(this.levelIndex);
  }

  returnToTitle() {
    this.audio.unlock(); this.audio.ui();
    this.initTitle();
  }

  onResize() {
    this.view = this.renderer.view;
    this.bounds = this._computeBounds(this.view);
    if (this.state === 'title') {
      const { px, ex } = this._titlePositions();
      const gy = STAGE.groundY;
      if (this.player) { this.player.bounds = this.bounds; this.player.teleport(px, 1); this.player.groundY = gy; }
      if (this.enemy) { this.enemy.bounds = this.bounds; this.enemy.teleport(ex, -1); this.enemy.groundY = gy; }
    } else {
      for (const f of [this.player, this.enemy]) {
        if (!f) continue;
        f.bounds = this.bounds;
        f.x = clamp(f.x, this.bounds.left, this.bounds.right);
      }
    }
  }

  // ————————————————— 输入 —————————————————
  onAction(action, event) {
    if (action === 'mute') {
      this.audio.unlock();
      const m = this.audio.toggleMute();
      this.ui.setMuted(m);
      return;
    }
    this.audio.unlock();
    switch (this.state) {
      case 'title':
        if (action === 'confirm') this.startRun();
        break;
      case 'intro':
        if (this.introTimer > 0.28 && ['confirm', 'light', 'guard', 'dodge', 'heavyDown'].includes(action)) {
          this.endIntro();
        }
        break;
      case 'fight':
        if (this.execution) break;
        if (action === 'light') this.buffer.light = 0.28;
        else if (action === 'heavyDown') this.buffer.heavyDown = 0.28;
        else if (action === 'heavyUp') this.buffer.heavyUp = 0.3;
        else if (action === 'guard') this.buffer.guardDown = 0.26;
        else if (action === 'dodge') {
          this.buffer.dodge = 0.22;
          this.buffer.dodgeDir = this.input ? this.input.dir() : 0;
        }
        break;
      case 'defeat':
        if (action === 'restart' || action === 'confirm') this.restartLevel();
        break;
      default:
        break;
    }
  }

  updateBuffers(dtReal) {
    for (const k of ['light', 'heavyDown', 'heavyUp', 'guardDown', 'dodge']) {
      if (this.buffer[k] > 0) this.buffer[k] = Math.max(0, this.buffer[k] - dtReal);
    }
  }

  // ————————————————— 主更新 —————————————————
  update(dtReal) {
    this.realTime += dtReal;
    this.updateFx(dtReal);
    this.updateBuffers(Math.min(dtReal, 0.12));

    // 模拟步长限幅保证物理稳定；过场、败北、清关等计时使用真实帧时长，低帧率下不被拖慢
    const simReal = Math.min(dtReal, 0.1);
    let dtGame = 0;
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dtReal);
      dtGame = 0;
    } else {
      let scale = 1;
      if (this.slowmoRemaining > 0) {
        scale = this.slowmoScale;
        this.slowmoRemaining = Math.max(0, this.slowmoRemaining - dtReal);
        if (this.slowmoRemaining <= 0) this.slowmoScale = 1;
      }
      dtGame = simReal * scale;
    }
    this.dtGame = dtGame;
    this.particles.update(dtGame, this.scene.groundY);

    switch (this.state) {
      case 'title': this.updateTitle(simReal); break;
      case 'intro': this.updateIntro(simReal, dtReal); break;
      case 'fight': this.updateFight(dtGame, dtReal); break;
      case 'clear': this.updateClear(dtGame, dtReal); break;
      case 'defeat': this.updateDefeat(simReal, dtReal); break;
      case 'ending': this.updateEnding(simReal); break;
      default: break;
    }
    this.ui.updateHud(this);
  }

  updateFx(dtReal) {
    const fx = this.fx;
    fx.shake *= Math.exp(-9.5 * dtReal);
    if (fx.shake < 0.12) fx.shake = 0;
    const t = this.realTime * 95;
    fx.shakeX = Math.sin(t * 1.63) * fx.shake * 0.62 + fx.shakeDir * fx.shake * 0.32;
    fx.shakeY = Math.cos(t * 2.17 + 1.1) * fx.shake * 0.52;
    fx.flashPaper = Math.max(0, fx.flashPaper - dtReal * 7.4);
    fx.flashInk = Math.max(0, fx.flashInk - dtReal * 5.6);
    fx.flashRed = Math.max(0, fx.flashRed - dtReal * 2.7);
    if (fx.pendingInk > 0) {
      fx.pendingInk -= dtReal;
      if (fx.pendingInk <= 0) {
        fx.flashInk = Math.max(fx.flashInk, 0.82);
        fx.pendingInk = 0;
      }
    }
    if (fx.slashLife > 0) fx.slashLife = Math.max(0, fx.slashLife - dtReal);
  }

  _ctx(opponent) {
    return { opponent, wind: this.scene.windAt(this.realTime), time: this.realTime };
  }

  updateTitle(dt) {
    if (this.player) this.player.update(dt, this._ctx(this.enemy));
    if (this.enemy) this.enemy.update(dt, this._ctx(this.player));
  }

  updateIntro(dtSim, dtReal) {
    this.introTimer += dtReal;
    if (this.player) this.player.update(dtSim, this._ctx(this.enemy));
    if (this.enemy) this.enemy.update(dtSim, this._ctx(this.player));
    if (this.introTimer >= this.introDur) this.endIntro();
  }

  updateFight(dtGame, dtReal) {
    if (dtGame <= 0) return;
    if (this.execution) { this.updateExecution(dtReal, dtGame); return; }
    if (this.enemy.isDead() || this.player.isDead()) { this.updateDeathSequence(dtGame, dtReal); return; }

    this.fightTime += dtGame;
    this.levelStats.time += dtGame;
    if (this.combo > 0) {
      this.comboTimer -= dtGame;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    this.updatePlayerControl(dtGame, dtReal);
    this.player.update(dtGame, this._ctx(this.enemy));
    if (this.ai) this.ai.update(dtGame);
    this.enemy.update(dtGame, this._ctx(this.player));

    this.resolveCombat();
    if (!this.execution && !this.enemy.isDead() && !this.player.isDead()) this.resolvePushbox();
  }

  updatePlayerControl() {
    const inp = this.input, p = this.player, e = this.enemy, b = this.buffer;
    if (!inp || !p || !e) return;
    const dist = Math.abs(e.x - p.x);
    const faceEnemy = () => {
      if (e.x > p.x + 2) p.facing = 1;
      else if (e.x < p.x - 2) p.facing = -1;
    };

    if (p.state === 'guard') {
      p.guardHeld = inp.isDown('guard');
      if (b.guardDown > 0) b.guardDown = 0;
    }

    // 破绽处决：J 或 K 触发心眼处决
    if (e.state === 'broken' && e.stateTime > 0.1) {
      if ((b.light > 0 || b.heavyDown > 0) && p.canAct()) {
        faceEnemy();
        if (dist <= 310) {
          b.light = 0; b.heavyDown = 0; b.heavyUp = 0;
          this.startExecution(p, e);
          return;
        }
      }
    }

    // 轻斩与三连缓冲
    if (b.light > 0) {
      if (p.canAct()) {
        faceEnemy();
        p.startLight(0);
        b.light = 0;
      } else if (p.state === 'attack' && p.attack && p.attack.def.type === 'light' && p.attack.chainIndex < p.cfg.lightChain.length - 1) {
        p.queueLight();
        b.light = 0;
      } else if (p.state === 'guard' && p.guardMode === 'block') {
        p.enterIdle();
        faceEnemy();
        p.startLight(0);
        b.light = 0;
      }
    }

    // 重斩：点按即出，按住蓄势；轻斩后摇可取消接重斩
    if (b.heavyDown > 0 && p.canAct()) {
      faceEnemy();
      p.startCharge();
      b.heavyDown = 0;
    } else if (b.heavyDown > 0 && p.state === 'attack' && p.attack && p.attack.def.type === 'light'
      && p.stateTime >= p.attack.def.windup + p.attack.def.active + 0.04) {
      p.enterIdle();
      faceEnemy();
      p.startCharge();
      b.heavyDown = 0;
    }
    if (p.state === 'charge') {
      const held = inp.isDown('heavy');
      if (b.heavyUp > 0 || (!held && p.chargeTime > 0.035)) {
        p.releaseCharge();
        b.heavyUp = 0;
        b.heavyDown = 0;
      }
    }

    // 弹反 / 招架
    if (b.guardDown > 0 && p.canStartGuard()) {
      faceEnemy();
      p.startGuard(true, inp.isDown('guard'));
      b.guardDown = 0;
      b.light = 0;
      b.dodge = 0;
    }

    // 瞬步闪避
    if (b.dodge > 0) {
      const dir = b.dodgeDir || -p.facing;
      if (p.canAct()) {
        p.startDodge(dir, 30);
        b.dodge = 0;
      } else if (p.state === 'guard' && p.guardMode === 'block') {
        p.enterIdle();
        p.startDodge(dir, 30);
        b.dodge = 0;
      } else if (p.state === 'attack' && p.attack && p.stateTime > p.attack.def.windup + p.attack.def.active + 0.07) {
        p.enterIdle();
        p.startDodge(dir, 30);
        b.dodge = 0;
      }
    }

    p.moveDir = p.canAct() ? inp.dir() : 0;
  }

  // ————————————————— 命中判定 —————————————————
  resolveCombat() {
    this._resolveOneAttack(this.player, this.enemy);
    if (this.execution || this.enemy.isDead() || this.player.isDead()) return;
    this._resolveOneAttack(this.enemy, this.player);
  }

  resolvePushbox() {
    const p = this.player, e = this.enemy;
    if (!p || !e) return;
    const skip = (f) => f.state === 'dodge' || f.state === 'evade' || f.state === 'dead' || f.state === 'execute' || f.state === 'executeVictim';
    if (skip(p) || skip(e)) return;
    const dx = e.x - p.x;
    const gap = Math.abs(dx);
    const minGap = 94;
    if (gap >= minGap) return;
    const sign = dx >= 0 ? 1 : -1;
    const push = (minGap - gap) / 2;
    p.x -= sign * push;
    e.x += sign * push;
    p.clampX(); e.clampX();
    const gap2 = Math.abs(e.x - p.x);
    if (gap2 < minGap - 0.5) {
      const rem = minGap - gap2;
      if (e.x >= p.x) {
        if (e.x + rem <= this.bounds.right) e.x += rem;
        else if (p.x - rem >= this.bounds.left) p.x -= rem;
      } else {
        if (e.x - rem >= this.bounds.left) e.x -= rem;
        else if (p.x + rem <= this.bounds.right) p.x += rem;
      }
      p.clampX(); e.clampX();
    }
  }

  _resolveOneAttack(attacker, defender) {
    if (attacker.state !== 'attack' || !attacker.attack || attacker.attack.hasHit) return;
    if (!attacker.isAttackActive()) return;
    if (defender.isDead() || defender.state === 'executeVictim') return;
    const def = attacker.attack.def;
    const gap = Math.abs(defender.x - attacker.x);
    const dx = (defender.x - attacker.x) * attacker.facing;
    if (gap <= def.range + 30 && dx > -48) {
      attacker.attack.hasHit = true;
      this.resolveHit(attacker, defender, def);
    }
  }

  resolveHit(attacker, defender, def) {
    const dir = attacker.facing;
    const hx = defender.x - dir * 12;
    const hy = this.scene.groundY - 96 + rand(-8, 8);
    if (defender.isDead() || defender.state === 'executeVictim') return;
    if (defender.state === 'broken') { this.startExecution(attacker, defender); return; }
    if (defender.isInvulnerable()) { this.triggerPerfectDodge(attacker, defender, def); return; }
    if (defender.isParryActive()) { this.triggerParry(defender, attacker, def, hx, hy); return; }
    if (defender.isBlocking()) { this.triggerBlock(defender, attacker, def, hx, hy); return; }
    this.triggerCleanHit(attacker, defender, def, hx, hy);
  }

  triggerParry(defender, attacker, atkDef, hx, hy) {
    defender.startParrySuccess();
    defender.posture = Math.max(0, defender.posture - 12);
    defender.postureRegenTimer = 0;
    if (defender.isPlayer) defender.stamina = Math.min(defender.maxStamina, defender.stamina + 10);

    const pp = Math.round(atkDef.type === 'heavy' ? 30 + (atkDef.postureDmg || 0) * 0.38 : 18 + (atkDef.postureDmg || 0) * 0.42);
    const broke = attacker.takePosture(pp);
    attacker.onParried(atkDef);

    this.hitstop = Math.max(this.hitstop, atkDef.type === 'heavy' ? 0.10 : 0.085);
    this.triggerSlowmo(0.26, 0.34);
    this.addShake(atkDef.type === 'heavy' ? 10 : 7, attacker.facing);
    this.particles.parry(hx, hy, attacker.facing);
    this.fx.flashPaper = Math.max(this.fx.flashPaper, 0.12);
    this.audio.parry();

    if (defender.isPlayer) {
      this.levelStats.parries += 1;
      this.addCombo(1, 3.6);
      this.ui.showFeedback('弹反', '残心 · 架势回复', 'parry');
    } else {
      this.combo = 0;
      this.ui.showFeedback('被弹反', '稳住架势', 'bad');
      if (this.ai) this.ai.onPlayerParried();
    }
    if (broke) this.triggerBroken(attacker, hx, hy);
  }

  triggerBlock(defender, attacker, atkDef, hx, hy) {
    const broke = defender.takePosture(atkDef.blockPosture || 14);
    defender.guardHit = 0.18;
    defender.vx = attacker.facing * (atkDef.type === 'heavy' ? 260 : 150);

    this.hitstop = Math.max(this.hitstop, atkDef.type === 'heavy' ? 0.06 : 0.045);
    this.addShake(atkDef.type === 'heavy' ? 5 : 3, attacker.facing);
    this.particles.block(hx, hy, attacker.facing);
    this.audio.block();

    const chip = atkDef.chip || 0;
    if (chip > 0 && defender.hp > 0) {
      defender.hp = Math.max(0, defender.hp - chip);
      if (defender.isPlayer) {
        this.levelStats.damageTaken += chip;
        this.fx.flashRed = Math.max(this.fx.flashRed, 0.35);
        this.combo = 0;
      }
      if (defender.hp <= 0) { this.killFighter(attacker, defender, atkDef, hx, hy); return; }
    }
    if (broke) { this.triggerBroken(defender, hx, hy); return; }
    if (defender === this.enemy && this.ai) this.ai.onBlockSuccess();
  }

  triggerBroken(fighter, x, y) {
    const isEnemy = fighter === this.enemy;
    fighter.enterBroken();
    this.audio.drum();
    this.particles.broken(x, y, -fighter.facing);
    this.addShake(8, fighter.facing);
    this.triggerSlowmo(0.36, 0.3);
    this.hitstop = Math.max(this.hitstop, 0.05);
    if (isEnemy) {
      this.ui.showFeedback('破绽', 'J / K · 心眼处决', 'break');
      if (this.ai) this.ai.onGuardBroken();
    } else {
      this.ui.showFeedback('破绽', '架势崩散', 'bad');
      this.combo = 0;
    }
  }

  triggerPerfectDodge(attacker, defender, atkDef) {
    if (defender === this.player) {
      defender.posture = Math.max(0, defender.posture - 8);
      defender.stamina = Math.min(defender.maxStamina, defender.stamina + 12);
      defender.postureRegenTimer = 0;
      this.levelStats.perfectDodges += 1;
      this.addCombo(1, 3.6);
      this.triggerSlowmo(0.3, 0.28);
      this.hitstop = Math.max(this.hitstop, 0.03);
      this.addShake(2.5, -attacker.facing);
      const gy = this.scene.groundY;
      this.particles.ring(defender.x, gy - 72, { size: 14, grow: 190, life: 0.36, color: '#1b1b1e', alpha: 0.35, lineWidth: 3, ratio: 0.55 });
      this.particles.inkBurst(defender.x, gy - 70, -defender.facing, { count: 8, power: 0.4, redRatio: 0.2, sizeMul: 0.6 });
      this.particles.text('残心', defender.x, gy - 145, { color: '#1b1b1e', size: 30, life: 0.8, vy: -30 });
      this.audio.dodge();
      this.ui.showFeedback('残心', '完美闪避 · 气力回流', 'dodge');
    }
  }

  triggerCleanHit(attacker, defender, atkDef, hx, hy) {
    const heavy = atkDef.type === 'heavy' || atkDef.sfx === 'heavy';
    const isPlayerDef = defender === this.player;
    const gy = this.scene.groundY;
    const armor = defender.state === 'attack' && defender.attack && defender.attack.def.armor
      && defender.stateTime <= defender.attack.def.windup + defender.attack.def.active + 0.04
      && atkDef.type !== 'heavy';

    defender.hp = Math.max(0, defender.hp - atkDef.damage);
    if (isPlayerDef) {
      this.levelStats.damageTaken += atkDef.damage;
      this.combo = 0;
      this.fx.flashRed = Math.max(this.fx.flashRed, heavy ? 0.9 : 0.5);
    } else {
      this.addCombo(1, 3.6);
    }
    const broke = defender.takePosture(atkDef.postureDmg || 0);

    this.hitstop = Math.max(this.hitstop, (atkDef.hitstop || 55) / 1000);
    this.addShake(heavy ? 9.5 : 4.5, attacker.facing);
    this.particles.hit(hx, hy, attacker.facing, heavy);
    this.audio.hit(heavy);
    if (heavy) {
      this.triggerSlowmo(0.36, 0.22);
      this.fx.flashRed = Math.max(this.fx.flashRed, isPlayerDef ? 0.8 : 0.22);
      this.scene.addStain(defender.x, null, { scale: 0.55, redRatio: 0.5 });
      this.particles.text('重创', defender.x, gy - 178, { color: isPlayerDef ? '#b83227' : '#1b1b1e', size: 36, life: 0.85, vy: -28 });
    }

    if (defender.hp <= 0) {
      this.killFighter(attacker, defender, atkDef, hx, hy);
      return;
    }
    if (broke) {
      this.triggerBroken(defender, hx, hy);
      return;
    }
    if (!armor) {
      const hitDur = heavy ? 0.52 : 0.3;
      defender.enterHit(hitDur, attacker.facing * (atkDef.knockback || 160) * (heavy ? 1.15 : 1));
    } else {
      defender.vx += attacker.facing * 30;
      this.particles.text('霸体', defender.x, gy - 178, { color: '#6b5843', size: 22, life: 0.55, vy: -20 });
    }
  }

  addCombo(n, timer) {
    this.combo += n;
    this.comboTimer = timer;
    if (this.combo > this.levelStats.maxCombo) this.levelStats.maxCombo = this.combo;
  }

  killFighter(attacker, defender, atkDef, hx, hy) {
    if (defender === this.enemy) this.killEnemy(attacker, defender, atkDef, hx, hy);
    else this.killPlayer(attacker, defender, atkDef, hx, hy);
  }

  killEnemy(attacker, defender, atkDef, hx, hy) {
    const dir = attacker.facing;
    const gy = this.scene.groundY;
    const fallSide = (attacker.facing * defender.facing) || -1;
    defender.die(dir, fallSide);
    this.particles.execute(defender.x, gy - 96, dir);
    this.particles.text('斩', defender.x, gy - 172, { color: '#b83227', size: 64, life: 1.0, vy: -14 });
    this.scene.addStain(defender.x, null, { scale: 1.25, redRatio: 0.58 });
    this.scene.addStain(defender.x - dir * 45, null, { scale: 0.75, redRatio: 0.4 });
    this.addShake(12, dir);
    this.fx.flashPaper = Math.max(this.fx.flashPaper, 0.7);
    this.fx.flashInk = 0;
    this.fx.pendingInk = 0.055;
    this.fx.flashRed = Math.max(this.fx.flashRed, 0.4);
    this.fx.slash = { x1: 0.12, y1: 0.58, x2: 0.9, y2: 0.44, width: 26 };
    this.fx.slashMax = 0.42; this.fx.slashLife = 0.42;
    this.hitstop = Math.max(this.hitstop, 0.095);
    this.triggerSlowmo(0.28, 0.62);
    this.audio.execute();
    this.deathKind = 'enemy'; this.deathTimer = 0; this.clearPending = false;
    this.ui.showFeedback('斩', '一刀两断', 'execute');
    if (this.ai) this.ai._cancelPlans();
  }

  killPlayer(attacker, defender, atkDef, hx, hy) {
    const dir = attacker.facing;
    const gy = this.scene.groundY;
    const fallSide = (attacker.facing * defender.facing) || -1;
    defender.die(dir, fallSide);
    this.particles.execute(defender.x, gy - 96, dir);
    this.particles.text('败', defender.x, gy - 178, { color: '#b83227', size: 60, life: 1.0, vy: -12 });
    this.scene.addStain(defender.x, null, { scale: 1.05, redRatio: 0.6 });
    this.addShake(12, dir);
    this.fx.flashRed = Math.max(this.fx.flashRed, 0.95);
    this.fx.flashPaper = Math.max(this.fx.flashPaper, 0.35);
    this.fx.flashInk = 0;
    this.fx.pendingInk = 0.05;
    this.fx.slash = { x1: 0.08, y1: 0.55, x2: 0.92, y2: 0.48, width: 24 };
    this.fx.slashMax = 0.4; this.fx.slashLife = 0.4;
    this.hitstop = Math.max(this.hitstop, 0.09);
    this.triggerSlowmo(0.26, 0.78);
    this.audio.execute();
    if (attacker === this.enemy) attacker.enterIdle();
    this.deathKind = 'player'; this.deathTimer = 0; this.defeatTriggered = false;
    this.combo = 0;
  }

  updateDeathSequence(dtGame, dtReal) {
    if (this.deathKind === 'enemy') {
      this.deathTimer += dtReal;
      this.player.moveDir = 0;
      this.player.update(dtGame, this._ctx(this.enemy));
      if (dtGame > 0) this.enemy.update(dtGame, this._ctx(this.player));
      if (this.deathTimer >= 1.2 && !this.clearPending) {
        this.clearPending = true;
        this.onLevelCleared();
      }
    } else if (this.deathKind === 'player') {
      this.deathTimer += dtReal;
      this.enemy.moveDir = 0;
      if (dtGame > 0) {
        this.player.update(dtGame, this._ctx(this.enemy));
        this.enemy.update(dtGame, this._ctx(this.player));
      }
      if (this.deathTimer >= 0.95 && !this.defeatTriggered) {
        this.defeatTriggered = true;
        this.onPlayerDefeated();
      }
    }
  }

  // ————————————————— 处决演出 —————————————————
  startExecution(attacker, victim) {
    if (this.state !== 'fight' || this.execution) return;
    if (!attacker || !victim || victim.isDead()) return;
    this.execution = {
      active: true, attacker, victim, victimIsEnemy: victim === this.enemy,
      t: 0, slashDone: false, sheathed: false, endT: 2.06,
    };
    this.hitstop = 0; this.slowmoRemaining = 0; this.slowmoScale = 1;
    this._resetBuffers();
    attacker.enterExecute();
    victim.enterExecuteVictim();

    // 将处决者拉到受击者身侧，镜头构图居中
    const b = this.bounds;
    const side = attacker.x <= victim.x ? -1 : 1;
    let ax = victim.x + side * 118;
    if (ax < b.left + 8) {
      const shift = b.left + 8 - ax;
      ax = b.left + 8;
      victim.x = Math.min(b.right - 8, victim.x + shift);
    }
    if (ax > b.right - 8) {
      const shift = ax - (b.right - 8);
      ax = b.right - 8;
      victim.x = Math.max(b.left + 8, victim.x - shift);
    }
    const facing = victim.x >= ax ? 1 : -1;
    attacker.teleport(ax, facing);
    victim.facing = victim.x >= ax ? -1 : 1;
    victim.vx = 0;
    if (this.ai) this.ai._cancelPlans();
    this.ui.hideHud();
    this.ui.setHint(false);
    this.audio.glint(true);
  }

  updateExecution(dtReal, dtGame) {
    if (dtGame <= 0) return;
    const ex = this.execution;
    if (!ex) return;
    const step = Math.min(dtReal, 0.1);
    ex.t += dtReal;
    ex.attacker.update(step, this._ctx(ex.victim));
    if (!ex.slashDone) {
      ex.victim.update(step, this._ctx(ex.attacker));
      if (ex.t >= 0.30) this.executionSlash(ex);
    } else {
      ex.victim.update(dtGame, this._ctx(ex.attacker));
    }
    if (ex.t >= 1.28 && !ex.sheathed) {
      ex.sheathed = true;
      this.audio.sheathe();
    }
    if (ex.t >= ex.endT) this.finishExecution(ex);
  }

  executionSlash(ex) {
    const att = ex.attacker, vic = ex.victim, dir = att.facing;
    const gy = this.scene.groundY;
    const victimIsEnemy = vic === this.enemy;
    const hx = vic.x, hy = gy - 96;
    const fallSide = (att.facing * vic.facing) || -1;
    vic.hp = 0;
    vic.die(att.facing, fallSide);

    this.particles.execute(hx, hy, dir);
    this.particles.text('斩', hx, hy - 58, { color: '#b83227', size: 72, life: 1.15, vy: -16 });
    this.scene.addStain(vic.x, null, { scale: 1.45, redRatio: 0.62 });
    this.scene.addStain(vic.x - dir * 56, null, { scale: 0.92, redRatio: 0.48 });
    this.scene.addStain(vic.x + dir * 62, null, { scale: 0.82, redRatio: 0.72 });

    this.addShake(13, dir);
    this.fx.flashPaper = 0.96;
    this.fx.flashInk = 0;
    this.fx.pendingInk = 0.07;
    this.fx.flashRed = 0.55;
    this.fx.slash = { x1: 0.07, y1: 0.535, x2: 0.93, y2: 0.455, width: 34 };
    this.fx.slashMax = 0.5; this.fx.slashLife = 0.5;
    this.hitstop = Math.max(this.hitstop, 0.11);
    this.triggerSlowmo(0.24, 0.85);
    this.audio.execute();

    if (victimIsEnemy) {
      this.addCombo(1, 4.5);
      this.ui.showFeedback('心眼 · 处决', '一刀两断', 'execute');
    } else {
      this.combo = 0;
      this.ui.showFeedback('败', '刀折于此', 'bad');
    }
    ex.slashDone = true;
  }

  finishExecution(ex) {
    const victimIsEnemy = ex.victim === this.enemy;
    this.execution = null;
    this.hitstop = 0; this.slowmoRemaining = 0; this.slowmoScale = 1; this.fx.pendingInk = 0;
    if (victimIsEnemy) this.onLevelCleared();
    else this.onPlayerDefeated();
  }

  // ————————————————— 关卡收束 —————————————————
  onLevelCleared() {
    if (this.state === 'clear' || this.state === 'ending') return;
    this.state = 'clear';
    this.clearTimer = 0;
    const isFinal = this.levelIndex >= LEVELS.length - 1;
    this.clearDur = isFinal ? 1.9 : 2.25;
    this.execution = null;
    this.hitstop = 0; this.slowmoRemaining = 0; this.slowmoScale = 1; this.fx.pendingInk = 0;
    this.player.moveDir = 0;
    this.player.enterIdle();
    this.enemy.moveDir = 0;
    if (this.ai) this.ai._cancelPlans();

    const ls = this.levelStats;
    this.runStats.parries += ls.parries;
    this.runStats.perfectDodges += ls.perfectDodges;
    this.runStats.maxCombo = Math.max(this.runStats.maxCombo, ls.maxCombo);
    this.runStats.damageTaken += ls.damageTaken;
    this.runStats.time += ls.time;
    this.runStats.levels.push({
      index: this.levelIndex, time: ls.time, parries: ls.parries,
      perfectDodges: ls.perfectDodges, maxCombo: ls.maxCombo, damageTaken: ls.damageTaken,
    });

    this.ui.hideHud();
    this.ui.setHint(false);
    this.ui.showClear(this.level, isFinal);
    this.audio.victory();
    this.particles.leaves(this.enemy.x, this.scene.groundY - 120, 12, { dir: 1, power: 0.8 });
  }

  updateClear(dtGame, dtReal) {
    this.clearTimer += dtReal;
    const ctx = this._ctx(null);
    const dt = Math.min(0.1, dtGame > 0 ? dtGame : dtReal);
    this.player.update(dt, { ...ctx, opponent: this.enemy });
    if (this.enemy.isDead()) this.enemy.update(dt, { ...ctx, opponent: this.player });
    if (this.clearTimer >= this.clearDur) {
      if (this.levelIndex < LEVELS.length - 1) this.beginLevel(this.levelIndex + 1);
      else this.showEnding();
    }
  }

  showEnding() {
    this.state = 'ending';
    this.execution = null;
    this.ui.hideClear(); this.ui.hideHud(); this.ui.setHint(false);
    this.ui.showEnding(this.runStats, LEVELS);
    this.player.moveDir = 0;
    this.player.enterIdle();
    this.audio.ui();
  }

  updateEnding(dt) {
    if (this.player) this.player.update(dt, this._ctx(this.enemy));
    if (this.enemy && this.enemy.isDead()) this.enemy.update(dt, this._ctx(this.player));
  }

  onPlayerDefeated() {
    if (this.state === 'defeat') return;
    this.state = 'defeat';
    this.execution = null;
    this.hitstop = 0; this.slowmoRemaining = 0; this.slowmoScale = 1; this.fx.pendingInk = 0;
    this.defeatTimer = 0; this.defeatShown = false;
    this.combo = 0;
    this.player.moveDir = 0;
    if (this.enemy) { this.enemy.moveDir = 0; this.enemy.enterIdle(); }
    if (this.ai) this.ai._cancelPlans();
    this.ui.hideIntro(); this.ui.hideClear(); this.ui.hideEnding();
    this.ui.hideHud();
    this.ui.setHint(false);
    this.audio.defeat();
  }

  updateDefeat(dtSim, dtReal) {
    this.defeatTimer += dtReal;
    const ctx = this._ctx(null);
    if (this.player) this.player.update(dtSim, { ...ctx, opponent: this.enemy });
    if (this.enemy) this.enemy.update(dtSim, { ...ctx, opponent: this.player });
    if (!this.defeatShown && this.defeatTimer >= 0.65) {
      this.defeatShown = true;
      this.ui.hideHud();
      this.ui.showDefeat(this.level);
    }
  }

  // ————————————————— 事件、震屏、慢动作 —————————————————
  addShake(amount, dir = 0) {
    this.fx.shake = Math.min(18, Math.max(this.fx.shake, amount));
    this.fx.shakeDir = dir;
  }

  triggerSlowmo(scale, duration) {
    if (this.slowmoRemaining > 0) {
      this.slowmoScale = Math.min(this.slowmoScale, scale);
      this.slowmoRemaining = Math.max(this.slowmoRemaining, duration);
    } else {
      this.slowmoScale = scale;
      this.slowmoRemaining = duration;
    }
  }

  onFighterEvent(type, data, f) {
    if (this.state === 'title' || this.state === 'intro' || this.state === 'ending') return;
    if (type === 'step') {
      if (this.state === 'fight') {
        this.audio.step();
        if (Math.abs(f.vx) > 80) this.particles.dust(data.x, data.dir * 0.5, 2, 0.42);
      }
    } else if (type === 'swing') {
      this.audio.swing(!!data.heavy);
      if (data.heavy) this.particles.dust(f.x, f.facing * 0.6, 4, 0.7);
    } else if (type === 'glint') {
      this.audio.glint(!!data.heavy);
      const sk = f.skeleton;
      if (sk) {
        const gx = f.x + sk.tip[0] * f.facing, gy2 = f.groundY + sk.tip[1];
        const hx = f.x + sk.handF[0] * f.facing, hy = f.groundY + sk.handF[1];
        this.particles.glint(hx + (gx - hx) * 0.82, hy + (gy2 - hy) * 0.82, !!data.heavy);
      }
    } else if (type === 'feint') {
      this.audio.feint();
      this.particles.dust(f.x, -f.facing * 0.4, 4, 0.6);
      this.particles.text('虚', f.x, f.groundY - 184, { color: '#1b1b1e', size: 26, life: 0.55, vy: -20 });
    } else if (type === 'dodgeStart') {
      this.audio.dodge();
      this.particles.dodge(f.x, f.groundY - 54, data.dir);
    } else if (type === 'evadeStart') {
      this.audio.dodge();
      this.particles.dust(f.x, -data.dir * 0.6, 7, 0.9);
    } else if (type === 'chargeStart') {
      this.audio.glint(false);
    } else if (type === 'heavyStart') {
      this.particles.dust(f.x, f.facing * 0.5, 3, 0.6);
    }
  }

  // ————————————————— 调试 / 自检接口 —————————————————
  debugSkipIntro() { if (this.state === 'intro') this.endIntro(); }

  debugStartLevel(n, skipIntro = true) {
    this.runStats = this._freshRunStats();
    this.combo = 0;
    this.beginLevel(n);
    if (skipIntro) this.endIntro();
  }

  debugBreakEnemy() {
    if (this.enemy && !this.enemy.isDead() && this.state === 'fight') {
      this.enemy.posture = this.enemy.maxPosture;
      this.enemy.enterBroken(4.0);
      this.enemy.stateTime = 0.16;
      if (this.ai) this.ai.onGuardBroken();
    }
  }

  debugForceEnemyAttack(key, dist = 150) {
    if (!this.enemy || !this.ai || this.state !== 'fight' || this.execution) return;
    const def = this.level.attacks[key];
    if (!def) return;
    this.enemy.enterIdle();
    this.enemy.x = clamp(this.player.x + dist, this.bounds.left + 12, this.bounds.right - 12);
    this.enemy.facing = this.player.x >= this.enemy.x ? 1 : -1;
    this.enemy.startAttack(def);
  }

  debugKillPlayer() {
    if (this.state === 'fight' && !this.execution) {
      this.killPlayer(this.enemy, this.player, { type: 'heavy', damage: 99 }, this.player.x, this.scene.groundY - 96);
    }
  }

  debugCompleteLevel() {
    if (this.state === 'fight' && !this.enemy.isDead() && !this.execution) {
      this.killEnemy(this.player, this.enemy, { type: 'heavy', damage: 99 }, this.enemy.x, this.scene.groundY - 96);
      this.deathTimer = 1.19;
    }
  }

  debugState() {
    const p = this.player, e = this.enemy;
    return {
      state: this.state, level: this.levelIndex, execution: this.execution ? { t: +this.execution.t.toFixed(2), slashDone: this.execution.slashDone } : null,
      player: p ? { x: +p.x.toFixed(1), state: p.state, hp: +p.hp.toFixed(1), posture: +p.posture.toFixed(1), stamina: +p.stamina.toFixed(1), facing: p.facing } : null,
      enemy: e ? { x: +e.x.toFixed(1), state: e.state, hp: +e.hp.toFixed(1), posture: +e.posture.toFixed(1), facing: e.facing } : null,
      combo: this.combo, runStats: this.runStats, levelStats: this.levelStats,
      buffers: { ...this.buffer }, hitstop: +this.hitstop.toFixed(3), slowmo: +this.slowmoRemaining.toFixed(3),
      trails: p ? p.trailSegments.map((s) => ({ n: s.points.length, kind: s.kind, active: !!s.active, age0: s.points[0] ? +s.points[0].age.toFixed(2) : null })) : [],
      attackT: p && p.attack ? +p.stateTime.toFixed(2) : null,
    };
  }
}
