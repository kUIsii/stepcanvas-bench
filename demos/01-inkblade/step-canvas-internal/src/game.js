import { Fighter } from './fighter.js';
import { BossAI } from './ai.js';
import { getLevel } from './levels.js';
import { ParticleSystem } from './particles.js';
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';
import { AudioEngine } from './audio.js';
import { ARENA_LEFT, ARENA_RIGHT, GROUND_Y, clamp, damp, rand } from './utils.js';

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.renderer = new Renderer(canvas);
    this.particles = new ParticleSystem();
    this.input = new InputManager(canvas);
    this.audio = new AudioEngine();
    this.state = 'title';
    this.time = 0;
    this.levelIndex = 0;
    this.level = getLevel(0);
    this.elapsed = 0;
    this.cameraShake = 0;
    this.flash = 0;
    this.hitstop = 0;
    this.slowMo = 0;
    this.timeScale = 1;
    this.introTimer = 0;
    this.cinematicTimer = 0;
    this.pendingResult = null;
    this.promptTimer = 0;
    this.comboTimer = 0;
    this.lastTimestamp = 0;
    this.stepDustClock = 0;
    this.stats = this.freshStats();

    this.player = new Fighter({ id: 'player', name: '无名', x: 420, facing: 1, isPlayer: true, level: 0, weapon: 'katana' });
    this.boss = new Fighter({ id: 'boss', name: this.level.shortName, x: 860, facing: -1, level: 0, weapon: this.level.weapon });
    this.ai = new BossAI(this.boss, this.level);
    this.ui.setMuteState(this.audio.muted);
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  freshStats() {
    return {
      elapsed: 0,
      perfectParries: 0,
      perfectDodges: 0,
      maxCombo: 0,
      damageTaken: 0,
      executions: 0,
      hits: 0,
    };
  }

  startRun() {
    this.audio.unlock();
    this.audio.ui();
    this.stats = this.freshStats();
    this.levelIndex = 0;
    this.loadLevel(0);
  }

  restartLevel() {
    this.audio.unlock();
    this.audio.ui();
    this.loadLevel(this.levelIndex);
  }

  loadLevel(index) {
    this.levelIndex = index;
    this.level = getLevel(index);
    this.particles.clear();
    this.player.reset(360, 1);
    this.player.hp = 100;
    this.player.maxHp = 100;
    this.boss = new Fighter({
      id: 'boss',
      name: this.level.shortName,
      x: 920,
      facing: -1,
      level: index,
      weapon: this.level.weapon,
    });
    this.boss.hp = this.level.health;
    this.boss.maxHp = this.level.health;
    this.ai = new BossAI(this.boss, this.level);
    this.state = 'intro';
    this.introTimer = 2.15;
    this.hitstop = 0;
    this.slowMo = 0;
    this.timeScale = 1;
    this.flash = 0;
    this.cameraShake = 0;
    this.pendingResult = null;
    this.comboTimer = 0;
    this.player.combo = 0;
    this.ui.showHud(this.level, this.player, this.boss);
    this.ui.showIntro(this.level);
    this.ui.hideResult();
    this.ui.hideTitle();
    this.ui.setPrompt('');
  }

  returnToTitle() {
    this.state = 'title';
    this.particles.clear();
    this.levelIndex = 0;
    this.level = getLevel(0);
    this.player = new Fighter({ id: 'player', name: '无名', x: 420, facing: 1, isPlayer: true, level: 0, weapon: 'katana' });
    this.boss = new Fighter({ id: 'boss', name: this.level.shortName, x: 860, facing: -1, level: 0, weapon: this.level.weapon });
    this.ai = new BossAI(this.boss, this.level);
    this.ui.showTitle();
    this.ui.hideHud();
    this.ui.hideResult();
    this.ui.setPrompt('');
  }

  loop(timestamp) {
    const dt = this.lastTimestamp ? Math.min(0.15, (timestamp - this.lastTimestamp) / 1000) : 0.016;
    this.lastTimestamp = timestamp;
    this.update(dt);
    this.renderer.render(this, this.time);
    this.input.endFrame();
    requestAnimationFrame(this.loop);
  }

  update(dt) {
    this.time += dt;
    this.particles.spawnAmbient(dt, this.state === 'title' ? 0.9 : 0.72);
    this.cameraShake = damp(this.cameraShake, 0, 11, dt);
    this.flash = Math.max(0, this.flash - dt * 2.7);
    this.promptTimer = Math.max(0, this.promptTimer - dt);
    if (this.promptTimer <= 0) this.ui.setPrompt('');

    this.handleGlobalInput();

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.particles.update(dt * 0.12);
      return;
    }

    if (this.slowMo > 0) this.slowMo -= dt;
    const targetScale = this.slowMo > 0 ? 0.28 : this.state === 'cinematic' ? 0.55 : 1;
    this.timeScale = damp(this.timeScale, targetScale, 13, dt);
    const worldDt = dt * this.timeScale;

    if (this.state === 'title') {
      this.player.update(worldDt, this);
      this.boss.update(worldDt, this);
      this.player.faceTowards(this.boss);
      this.boss.faceTowards(this.player);
      this.particles.update(worldDt);
      return;
    }

    if (this.state === 'intro') {
      this.introTimer -= dt;
      this.player.update(worldDt, this);
      this.boss.update(worldDt, this);
      this.player.faceTowards(this.boss);
      this.boss.faceTowards(this.player);
      this.particles.update(worldDt);
      if (this.introTimer <= 0) {
        this.state = 'playing';
        this.ui.hideIntro();
      }
      this.updateHud();
      return;
    }

    if (this.state === 'playing') {
      this.elapsed += dt;
      this.stats.elapsed = this.elapsed;
      this.handleCombatInput(worldDt);
      this.ai.update(worldDt, this);
      this.player.update(worldDt, this);
      this.boss.update(worldDt, this);
      this.separateFighters();
      this.resolveAttacks();
      this.updateCombo(dt);
      this.updateDust(worldDt);
      this.particles.update(worldDt);
      this.updateHud();
      this.checkFightEnd();
      return;
    }

    if (this.state === 'cinematic') {
      this.cinematicTimer -= dt;
      this.player.update(worldDt, this);
      this.boss.update(worldDt, this);
      this.particles.update(worldDt);
      this.updateHud();
      if (this.cinematicTimer <= 0) this.finishCinematic();
      return;
    }

    this.player.update(worldDt, this);
    this.boss.update(worldDt, this);
    this.particles.update(worldDt);
    this.updateHud();
  }

  handleGlobalInput() {
    if (this.input.wasPressed('mute')) {
      const muted = this.audio.toggleMuted();
      this.ui.setMuteState(muted);
    }
    if (this.input.wasPressed('start')) {
      if (this.state === 'title') this.startRun();
      else if (this.state === 'victory') this.startRun();
    }
    if (this.input.wasPressed('restart')) {
      if (this.state === 'defeat') this.restartLevel();
      else if (this.state === 'victory') this.startRun();
    }
  }

  handleCombatInput(dt) {
    const player = this.player;
    if (!player || player.hp <= 0) return;
    const left = this.input.isHeld('left');
    const right = this.input.isHeld('right');
    const direction = (right ? 1 : 0) - (left ? 1 : 0);

    if (this.input.wasPressed('light')) player.beginLight(this);
    if (this.input.wasPressed('heavy')) player.beginHeavy(this);
    if (this.input.wasReleased('heavy')) player.releaseHeavy();
    if (this.input.wasPressed('parry')) player.beginParry();
    if (this.input.wasReleased('parry')) player.releaseParry();
    if (this.input.wasPressed('dash')) {
      const dashDirection = direction || (this.boss.x >= player.x ? 1 : -1);
      player.beginDash(dashDirection, this);
    }

    if (['idle', 'move', 'guard'].includes(player.state) && !player.broken) {
      if (direction) player.moveTowards(direction, dt, 245);
      else player.stopMoving(dt);
      if (!player.isAttacking) player.faceTowards(this.boss);
    }
  }

  separateFighters() {
    const minDistance = 70;
    const dx = this.boss.x - this.player.x;
    if (Math.abs(dx) < minDistance) {
      const push = (minDistance - Math.abs(dx)) / 2;
      const sign = dx >= 0 ? 1 : -1;
      this.player.x = clamp(this.player.x - push * sign, ARENA_LEFT, ARENA_RIGHT);
      this.boss.x = clamp(this.boss.x + push * sign, ARENA_LEFT, ARENA_RIGHT);
    }
  }

  resolveAttacks() {
    const attackers = [this.player, this.boss];
    for (const attacker of attackers) {
      if (!attacker.attack || attacker.hp <= 0) continue;
      const attacking = attacker.state === 'lightAttack' || attacker.state === 'heavyAttack';
      if (!attacking) continue;
      const attack = attacker.attack;

      if (!attack.swingEffect) {
        attack.swingEffect = true;
        const heavy = attack.kind !== 'light';
        this.particles.slash(attacker.x + attacker.facing * 42, attacker.y - 106, attacker.facing, heavy, attack.charged);
      }

      if (attack.hit || attacker.stateTime < attack.activeStart || attacker.stateTime > attack.activeEnd) continue;
      const target = attacker === this.player ? this.boss : this.player;
      const dx = target.x - attacker.x;
      const distance = Math.abs(dx);
      if (distance > attack.range + 16) continue;
      if (distance > 45 && Math.sign(dx) !== attacker.facing) continue;

      attack.hit = true;
      if (target.invulnerable > 0) {
        if (target.state === 'dash') this.onPerfectDodge(target);
        continue;
      }
      this.resolveHit(attacker, target, attack);
    }
  }

  resolveHit(attacker, target, attack) {
    if (target.broken) {
      this.execute(target, attacker);
      return;
    }

    const facingAttacker = Math.sign(attacker.x - target.x) === target.facing || Math.abs(attacker.x - target.x) < 50;
    if (target.parryWindowActive && facingAttacker) {
      this.onPerfectParry(attacker, target);
      return;
    }
    if (target.guarding && facingAttacker) {
      target.posture = clamp(target.posture + 15, 0, 100);
      attacker.posture = clamp(attacker.posture + 5, 0, 100);
      target.vx = attacker.facing * 55;
      this.hitstop = Math.max(this.hitstop, 0.038);
      this.cameraShake = Math.max(this.cameraShake, 4);
      this.particles.sparks((attacker.x + target.x) / 2, GROUND_Y - 118, attacker.facing, 7);
      this.audio.block();
      if (target.posture >= 100) target.breakPosture(this);
      if (attacker.posture >= 100) attacker.breakPosture(this);
      return;
    }

    const damage = attack.damage;
    target.hp = Math.max(0, target.hp - damage);
    target.posture = clamp(target.posture + attack.posture, 0, 100);
    target.receiveHit(attacker, this);
    this.hitstop = Math.max(this.hitstop, attack.kind === 'light' ? 0.048 : 0.082);
    this.cameraShake = Math.max(this.cameraShake, attack.kind === 'light' ? 5 : 11);
    this.particles.inkBurst(target.x - attacker.facing * 8, GROUND_Y - 112, attack.kind === 'light' ? 12 : 22, attack.kind === 'light' ? 0.8 : 1.2);
    this.particles.vermilionBurst(target.x, GROUND_Y - 105, attack.kind === 'light' ? 5 : 11, 0.8);
    this.audio.hit();

    if (attacker.isPlayer) {
      this.stats.hits++;
      this.addCombo();
    }
    if (target.isPlayer) {
      this.stats.damageTaken += damage;
      this.player.combo = 0;
      this.comboTimer = 0;
    }

    if (target.posture >= 100) target.breakPosture(this);
    if (target.hp <= 0) this.killFighter(target, attacker);
  }

  onPerfectParry(attacker, target) {
    attacker.attack = null;
    attacker.setState('hit');
    attacker.stateTime = 0;
    attacker.vx = -attacker.facing * 130;
    attacker.posture = clamp(attacker.posture + 28, 0, 100);
    target.posture = Math.max(0, target.posture - 10);
    target.stamina = Math.min(100, target.stamina + 10);
    target.invulnerable = Math.max(target.invulnerable, 0.12);
    this.hitstop = Math.max(this.hitstop, 0.1);
    this.slowMo = Math.max(this.slowMo, 0.38);
    this.cameraShake = Math.max(this.cameraShake, 10);
    this.particles.sparks((attacker.x + target.x) / 2, GROUND_Y - 126, target.facing, 30);
    this.particles.inkBurst((attacker.x + target.x) / 2, GROUND_Y - 126, 8, 0.55);
    this.audio.parry();
    this.addCombo();
    if (target.isPlayer) {
      this.stats.perfectParries++;
      this.showPrompt('弾 · 心眼', 0.9);
    } else {
      this.showPrompt('被识破了', 0.7);
    }
    if (attacker.posture >= 100) attacker.breakPosture(this);
  }

  onPerfectDodge(target) {
    target.posture = Math.max(0, target.posture - 7);
    target.stamina = Math.min(100, target.stamina + 8);
    this.hitstop = Math.max(this.hitstop, 0.035);
    this.slowMo = Math.max(this.slowMo, 0.2);
    this.particles.dust(target.x, GROUND_Y, -target.facing, 12);
    this.addCombo();
    if (target.isPlayer) {
      this.stats.perfectDodges++;
      this.showPrompt('瞬 · 残心', 0.8);
    }
  }

  execute(target, attacker) {
    if (this.state !== 'playing') return;
    attacker.facing = target.x >= attacker.x ? 1 : -1;
    attacker.beginExecution(this);
    target.becomeExecutionVictim(this);
    target.hp = 0;
    this.stats.executions++;
    this.state = 'cinematic';
    this.cinematicTimer = 1.8;
    this.pendingResult = attacker.isPlayer ? (this.levelIndex === 2 ? 'victory' : 'next') : 'defeat';
    this.hitstop = Math.max(this.hitstop, 0.11);
    this.slowMo = Math.max(this.slowMo, 0.72);
    this.cameraShake = Math.max(this.cameraShake, 17);
    this.flash = 0.32;
    this.particles.slash(target.x - attacker.facing * 20, GROUND_Y - 108, attacker.facing, true, true);
    this.particles.inkBurst(target.x, GROUND_Y - 105, 42, 1.55);
    this.particles.vermilionBurst(target.x, GROUND_Y - 104, 34, 1.35);
    this.particles.addStain(target.x + attacker.facing * 22, GROUND_Y + 4, 1.35);
    this.audio.execute();
    this.showPrompt(attacker.isPlayer ? '一撃 · 終' : '一撃 · 敗', 1.4);
  }

  killFighter(target, attacker) {
    if (this.state !== 'playing') return;
    target.die(this);
    this.state = 'cinematic';
    this.cinematicTimer = 1.55;
    this.pendingResult = target.isPlayer ? 'defeat' : this.levelIndex === 2 ? 'victory' : 'next';
    this.slowMo = Math.max(this.slowMo, 0.5);
    this.flash = 0.18;
    this.particles.inkBurst(target.x, GROUND_Y - 100, 26, 1.2);
    this.particles.addStain(target.x, GROUND_Y + 3, 1);
  }

  finishCinematic() {
    if (this.pendingResult === 'next') {
      this.loadLevel(this.levelIndex + 1);
    } else if (this.pendingResult === 'victory') {
      this.state = 'victory';
      this.ui.showVictory(this.stats);
      this.ui.hideHud();
      this.audio.ui();
    } else {
      this.state = 'defeat';
      this.ui.showDefeat(this.level, this.stats);
      this.audio.defeat();
    }
  }

  checkFightEnd() {
    if (this.player.hp <= 0 && this.state === 'playing') this.killFighter(this.player, this.boss);
    else if (this.boss.hp <= 0 && this.state === 'playing') this.killFighter(this.boss, this.player);
  }

  addCombo() {
    this.player.combo++;
    this.comboTimer = 3.2;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.player.combo);
  }

  updateCombo(dt) {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.player.combo = 0;
    }
  }

  updateDust(dt) {
    this.stepDustClock -= dt;
    if (Math.abs(this.player.vx) > 120 && this.stepDustClock <= 0) {
      this.stepDustClock = 0.16;
      this.particles.dust(this.player.x - this.player.facing * 15, GROUND_Y, -this.player.facing, 4);
    }
    if (Math.abs(this.boss.vx) > 120 && Math.random() < dt * 5) {
      this.particles.dust(this.boss.x - this.boss.facing * 15, GROUND_Y, -this.boss.facing, 3);
    }
  }

  showPrompt(text, duration = 0.8) {
    this.ui.setPrompt(text);
    this.promptTimer = duration;
  }

  updateHud() {
    this.ui.updateHud(this.level, this.player, this.boss, this.player.combo);
  }

  onSwing(fighter, heavy) {
    this.audio.swing(heavy);
    if (heavy) {
      this.particles.dust(fighter.x - fighter.facing * 18, GROUND_Y, -fighter.facing, 5);
    }
  }

  onDash(fighter) {
    this.audio.dash();
    this.particles.dust(fighter.x, GROUND_Y, -fighter.facing, 13);
    this.particles.inkBurst(fighter.x, GROUND_Y - 70, 5, 0.35);
  }

  onFighterHit(fighter) {
    if (fighter.isPlayer) this.cameraShake = Math.max(this.cameraShake, 6);
  }

  onBreak(fighter) {
    this.audio.break();
    this.hitstop = Math.max(this.hitstop, 0.085);
    this.slowMo = Math.max(this.slowMo, 0.3);
    this.cameraShake = Math.max(this.cameraShake, 13);
    this.particles.vermilionBurst(fighter.x, GROUND_Y - 92, 20, 1);
    this.particles.inkBurst(fighter.x, GROUND_Y - 92, 18, 1.1);
    this.showPrompt(fighter.isPlayer ? '架势崩溃 · 小心' : '破绽 · 出刀', 1.35);
  }

  onExecutionStart(fighter) {
    // Facing is fixed by execute() before the cinematic begins.
  }

  onExecutionVictim(fighter) {
    this.particles.addStain(fighter.x, GROUND_Y + 5, 1.1);
  }

  onDeath(fighter) {
    this.particles.inkBurst(fighter.x, GROUND_Y - 60, 20, 1.2);
  }
}
