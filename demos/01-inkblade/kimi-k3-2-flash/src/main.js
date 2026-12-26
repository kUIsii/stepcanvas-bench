import { GROUND_Y, VERMILION, INK, clamp, lerp } from './config.js';
import { LEVELS, PLAYER_MOVES } from './levels.js';
import { InkAudio } from './audio.js';
import { ParticleSystem } from './particles.js';
import { Fighter } from './fighter.js';
import { BossAI } from './ai.js';
import { InkRenderer } from './renderer.js';
import { GameUI } from './ui.js';

class InkBladeGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.renderer = new InkRenderer(this.canvas);
    this.audio = new InkAudio();
    this.particles = new ParticleSystem();

    this.mode = 'title';
    this.paused = false;
    this.phase = 'title';
    this.clearSealShown = false;
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.levelHint = '';
    this.player = null;
    this.boss = null;
    this.ai = null;

    this.worldTime = 0;
    this.realTime = 0;
    this.stageTime = 0;
    this.totalTime = 0;
    this.timeScale = 1;
    this.slowScale = 1;
    this.slowTimer = 0;
    this.hitstop = 0;
    this.cinematic = 0;
    this.hurtVignette = 0;
    this.screenFlash = { color: '#fbf5e8', alpha: 0 };
    this.flashQueue = [];
    this.delayed = [];

    this.introTimer = 0;
    this.introDuration = 2.05;
    this.phaseTimer = 0;
    this.stageTookDamage = false;
    this.levelParries = 0;
    this.noHitResults = [null, null, null];
    this.stats = { parries: 0, maxCombo: 0, combo: 0, executions: 0 };
    this.checkpoint = { totalTime: 0, parries: 0, maxCombo: 0 };
    this.focusTimer = 0;

    this.cam = { focusX: 650, zoom: 1, trauma: 0, shakeX: 0, shakeY: 0, dirBias: 0 };
    this.arenaBounds = { min: 84, max: 1196 };
    this.currentWind = 0.55;

    this.keys = new Set();
    this.buffers = [];
    this.mouseLeft = false;
    this.mouseRight = false;
    this.bossWindupUid = -1;
    this.bossGlintUid = -1;

    // 标题页活态对峙双武者
    this.titlePlayer = new Fighter({ id: 'tp', isPlayer: true, archetype: 'player', x: 792, facing: 1, bladeLength: 98, seed: 3 });
    this.titleBoss = new Fighter({ id: 'tb', isPlayer: false, archetype: 'ronin', x: 1062, facing: -1, bladeLength: 104, seed: 9 });
    this.titleBoss.maxVitality = 100;
    this.titleBoss.setupRibbons();
    this.titleBoss.resetCloth();
    this.titleContext = {
      worldTime: 0, boss: this.titleBoss, player: this.titlePlayer,
      currentWind: 0.55, arenaBounds: { min: 700, max: 1140 },
      particles: null,
    };

    this.ui = new GameUI({
      unlockAudio: () => this.audio.unlock(),
      onStart: () => this.startGame(),
      onRetry: () => this.restartLevel(),
      onHome: () => this.goHome(),
      onToggleMute: () => this.audio.toggleMute(),
    });
    this.ui.setMuted(this.audio.muted);
    this.ui.showTitle();

    this.bindInput();
    window.addEventListener('resize', () => this.renderer.resize());

    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      this.audio.unlock();
      const code = e.code || e.key;
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) e.preventDefault();
      this.keys.add(code);
      if (e.repeat) return;

      if (code === 'KeyM') {
        this.ui.setMuted(this.audio.toggleMute());
        return;
      }

      if (this.mode === 'title') {
        if (code === 'Enter' || code === 'Space' || code === 'KeyJ') this.startGame();
        return;
      }

      if (code === 'KeyR') {
        if (this.phase !== 'victory') this.restartLevel();
        else this.startGame();
        return;
      }

      if (this.phase === 'victory') {
        if (code === 'Enter') this.startGame();
        return;
      }
      if (this.phase === 'defeat') {
        if (code === 'Enter') this.restartLevel();
        return;
      }

      if (code === 'KeyJ') this.pushBuffer('light');
      else if (code === 'KeyK') this.pushBuffer('heavy');
      else if (code === 'KeyL' || code === 'Space') this.pushBuffer('parry');
      else if (code === 'ShiftLeft' || code === 'ShiftRight') this.pushBuffer('dodge');
      else if (code === 'KeyD' || code === 'ArrowRight' || code === 'KeyA' || code === 'ArrowLeft') {
        this.trySkipIntro();
        if (this.phase === 'bossDead' && this.phaseTimer > 1.3) this.advanceAfterBossDeath();
      }
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code || e.key;
      this.keys.delete(code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseLeft = false;
      this.mouseRight = false;
      if (this.player) {
        this.player.holdHeavy = false;
        this.player.parryHeld = false;
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      if (this.mode !== 'play') return;
      if (e.button === 2) {
        this.mouseRight = true;
        this.pushBuffer('heavy');
      } else if (e.button === 0) {
        this.mouseLeft = true;
        this.pushBuffer('light');
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (e.button === 2) this.mouseRight = false;
      if (e.button === 0) this.mouseLeft = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get heavyHeld() {
    return this.keys.has('KeyK') || this.mouseRight;
  }

  get parryHeld() {
    return this.keys.has('Space') || this.keys.has('KeyL');
  }

  pushBuffer(action) {
    if (this.mode !== 'play') return;
    if (this.phase === 'intro') {
      if (this.introTimer >= 0.32) this.beginFightPhase();
    }
    if (this.phase === 'bossDead' && this.phaseTimer > 1.35) {
      this.advanceAfterBossDeath();
      return;
    }
    // 弹反、瞬步与可立即出招的指令当帧响应，不等下一次 rAF，消除按键延迟
    const p = this.player;
    if (this.phase === 'fight' && p && p.isAlive()) {
      if (action === 'parry' && p.tryParry()) {
        p.parryHeld = true;
        return;
      }
      if (action === 'dodge' && this.tryPlayerDodgeNow()) return;
      if (action === 'light' || action === 'heavy') {
        if (this.tryPlayerAttackNow(action)) return;
      }
    }
    this.buffers.push({ action, ttl: 0.24 });
  }

  tryPlayerDodgeNow() {
    const p = this.player;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const dir = right && !left ? 1 : left && !right ? -1 : 0;
    const ok = p.tryDodge(dir);
    if (ok) {
      this.audio.dodge();
      this.particles.spawnDust(p.x, GROUND_Y, -p.dodgeDir, 9, 1);
      this.particles.spawnSmoke(p.x, GROUND_Y - 50, -p.dodgeDir, 5);
    }
    return ok;
  }

  tryPlayerAttackNow(action) {
    const p = this.player, b = this.boss;
    if (b && b.isAlive() && b.state === 'broken') {
      if (Math.abs(b.x - p.x) < 242 && this.canStartPlayerExecution(p)) {
        this.startExecution(p, b);
        return true;
      }
    }
    if (action === 'light') return p.tryLight();
    const ok = p.tryHeavy();
    if (ok) p.holdHeavy = this.heavyHeld;
    return ok;
  }

  trySkipIntro() {
    if (this.phase === 'intro' && this.introTimer >= 0.32) this.beginFightPhase();
  }

  processBuffers(dt) {
    if (this.phase !== 'fight' || !this.player || !this.player.isAlive()) {
      this.buffers.length = 0;
      return;
    }
    const p = this.player;
    const b = this.boss;
    p.holdHeavy = this.heavyHeld;
    p.parryHeld = this.parryHeld;

    // 快照遍历：处决等动作内部可能清空 this.buffers，不能直接边遍历边共享引用删除
    const snapshot = this.buffers.slice();
    this.buffers.length = 0;
    for (let i = 0; i < snapshot.length; i++) {
      if (p.state === 'execute' || this.phase !== 'fight') break;
      const item = snapshot[i];
      item.ttl -= dt;
      if (item.ttl <= 0) continue;
      let consumed = false;
      if (item.action === 'parry') {
        consumed = p.tryParry();
      } else if (item.action === 'dodge') {
        consumed = this.tryPlayerDodgeNow();
      } else if (item.action === 'light' || item.action === 'heavy') {
        consumed = this.tryPlayerAttackNow(item.action);
      }
      if (!consumed) this.buffers.push(item);
    }

    if (p.state !== 'windup' || !p.move?.holdable) p.holdHeavy = false;
    if (p.state !== 'parry' && p.state !== 'parrySuccess' && p.state !== 'guard') p.parryHeld = false;
    if (p.state === 'guard' && !this.parryHeld) p.guardHeld = false;
  }

  canStartPlayerExecution(p) {
    return !['hit', 'broken', 'dead', 'dodge', 'execute', 'parried', 'attack'].includes(p.state);
  }

  startGame() {
    this.audio.unlock();
    this.audio.uiSeal();
    this.mode = 'play';
    this.stats = { parries: 0, maxCombo: 0, combo: 0, executions: 0 };
    this.noHitResults = [null, null, null];
    this.totalTime = 0;
    this.particles.stainPaths.clear();
    this.startLevel(0, true);
  }

  startLevel(index, freshRun = false, isRetry = false) {
    this.mode = 'play';
    this.paused = false;
    this.levelIndex = index;
    this.level = LEVELS[index];
    this.levelHint = this.level.hint;
    this.particles.clearCombat();
    this.particles.clearStains(index);
    this.delayed.length = 0;
    this.flashQueue.length = 0;
    this.buffers.length = 0;

    if (!isRetry) {
      this.checkpoint = { totalTime: this.totalTime, parries: this.stats.parries, maxCombo: this.stats.maxCombo };
    } else {
      this.totalTime = this.checkpoint.totalTime;
      this.stats.parries = this.checkpoint.parries;
      this.stats.maxCombo = this.checkpoint.maxCombo;
      this.stats.combo = 0;
    }

    const playerX = 405;
    const bossX = index === 2 ? 890 : 880;
    if (!this.player) {
      this.player = new Fighter({ id: 'player', isPlayer: true, archetype: 'player', x: playerX, facing: 1, seed: 3 });
    }
    this.player.resetForLevel(null, playerX, 1);
    this.player.focus = 0;

    if (!this.boss) {
      this.boss = new Fighter({ id: 'boss', isPlayer: false, archetype: this.level.boss.archetype, x: bossX, facing: -1, seed: 8 });
    }
    this.boss.resetForLevel(this.level.boss, bossX, -1);
    this.boss.parriedPressure = this.level.boss.parryPressure;
    this.ai = new BossAI(index, this.level.boss);

    this.timeScale = 1;
    this.slowScale = 1;
    this.slowTimer = 0;
    this.hitstop = 0;
    this.cinematic = 0;
    this.hurtVignette = 0;
    this.screenFlash.alpha = 0;
    this.currentWind = this.level.wind;
    this.stageTime = 0;
    this.levelParries = 0;
    this.stageTookDamage = false;
    this.focusTimer = 0;
    this.cam.trauma = 0;
    this.cam.zoom = 1;
    this.cam.focusX = 640;
    this.bossWindupUid = -1;
    this.bossGlintUid = -1;

    this.phase = 'intro';
    this.clearSealShown = false;
    this.introTimer = 0;
    this.ui.showHUD();
    this.ui.showIntro(this.level);
    this.ui.updateHUD(this);
    this.audio.uiSeal();
  }

  restartLevel() {
    if (this.mode !== 'play') return;
    this.audio.uiSeal();
    this.startLevel(this.levelIndex, false, true);
  }

  goHome() {
    this.mode = 'title';
    this.phase = 'title';
    this.timeScale = 1;
    this.hitstop = 0;
    this.cinematic = 0;
    this.screenFlash.alpha = 0;
    this.hurtVignette = 0;
    this.particles.clearCombat();
    this.particles.stainPaths.clear();
    this.ui.showTitle();
    this.audio.uiSeal();
  }

  beginFightPhase() {
    if (this.phase !== 'intro') return;
    this.phase = 'fight';
    this.stageTime = 0;
    this.introTimer = this.introDuration;
    this.ui.hideIntro();
    this.ui.flashCall('始');
    this.audio.taiko(0, 0.52);
    this.ai.attackCooldown = Math.max(this.ai.attackCooldown, 0.72);
  }

  startExecution(attacker, target) {
    attacker.startExecute(target);
    this.cinematic = 0.65;
    // 起手不拖慢，干净踏步逼近；斩下瞬间才进顿帧与子弹时间
    this.timeScale = 1;
    this.slowScale = 1;
    this.slowTimer = 0;
    this.audio.taiko(0, 0.36);
    this.audio.charge();
    this.buffers.length = 0;
  }

  onExecutionCut(attacker, target) {
    const dir = attacker.facing;
    const mx = (attacker.x + target.x) * 0.5;
    const my = GROUND_Y - 92;

    // 纸白闪帧 -> 紧随墨闪帧
    this.screenFlash = { color: '#fcf7ec', alpha: 0.96 };
    this.flashQueue.push({ delay: 0.075, color: INK, alpha: 0.62 });
    this.flashQueue.push({ delay: 0.17, color: '#f5efe2', alpha: 0.18 });

    this.hitstop = 0.11;
    this.slowScale = 0.17;
    this.slowTimer = 1.15;
    this.cam.trauma = 1.0;
    this.cam.dirBias = dir;

    // 巨大毛笔斩杀弧与朱砂飞白
    this.particles.slashArc(mx, my + 6, { r: 232, width: 86, a0: -2.05, a1: 0.62, facing: dir, dur: 0.85, color: '#141417', accent: VERMILION, bristles: 26 });
    this.particles.slashArc(mx + dir * 20, my - 10, { r: 195, width: 22, a0: 0.3, a1: -1.25, facing: dir, dur: 0.7, color: VERMILION, accent: null, bristles: 12 });
    this.particles.speedLines(mx, my, dir, 26, 560);
    this.particles.spawnInkBurst(mx + dir * 16, my, dir, 155, 0.52, 1.55);
    this.particles.spawnSparks(mx, my, dir, 30, true);
    this.particles.ring(mx, my, { color: VERMILION, r0: 12, r1: 230, dur: 0.5, width: 4 });

    // 永久溅留于宣纸地面的墨血（大片定向泼墨）
    const levelIdx = this.levelIndex;
    for (let i = 0; i < 13; i++) {
      const sx = target.x + dir * (i * 24 - 40) + (Math.random() - 0.5) * 36;
      const sy = GROUND_Y + 12 + Math.random() * 48;
      const col = i % 3 === 0 ? INK : VERMILION;
      this.particles.stampSplat(levelIdx, sx, sy, 24 + Math.random() * 34, col, dir, 1.4);
    }

    target.die(true);
    target.vx = dir * 340;
    attacker.comboBoost = 2;

    if (attacker.isPlayer) {
      this.stats.executions++;
      this.addCombo(2);
      this.particles.text(mx, GROUND_Y - 242, '斬', { color: VERMILION, size: 76, dur: 1.05 });
    } else {
      this.particles.text(mx, GROUND_Y - 205, '絕', { color: VERMILION, size: 76, dur: 1.3 });
    }
    this.audio.execute();
  }

  addCombo(n = 1) {
    this.stats.combo += n;
    if (this.stats.combo > this.stats.maxCombo) this.stats.maxCombo = this.stats.combo;
  }

  triggerPostureBreak(target, attacker) {
    if (!target.breakPosture()) return;
    const cx = target.x, cy = GROUND_Y - 88;
    this.audio.breakPosture();
    this.hitstop = Math.max(this.hitstop, 0.095);
    this.slowScale = 0.32;
    this.slowTimer = Math.max(this.slowTimer, 0.36);
    this.cam.trauma = Math.max(this.cam.trauma, 0.85);
    this.particles.ring(cx, cy, { color: VERMILION, r0: 30, r1: 138, dur: 0.36, width: 4 });
    this.particles.spawnInkBurst(cx, cy, attacker ? attacker.facing : 1, 28, 0.25, 0.85);
    if (target === this.boss && this.ai) this.ai.pending.length = 0;
  }

  onChargeReady(fighter) {
    this.audio.charge();
    const bp = fighter.getBladePoints();
    drawChargeBurst(this.particles, bp.tip.x, bp.tip.y);
    this.particles.text(fighter.x, GROUND_Y - 172, '居合', { color: VERMILION, size: 24, dur: 0.7 });
  }

  onAttackFeint(boss, move) {
    if (this.ai) this.ai.onFeint(boss, move);
    this.particles.text(boss.x + boss.facing * 36, GROUND_Y - 166, '虛', { color: 'rgba(27,27,30,0.68)', size: 22, dur: 0.42 });
  }

  onAttackRelease(attacker, move) {
    const power = move.power ?? attacker.chargeRatio ?? 0;
    const isIai = move.pose === 'iai' || (move.id === 'heavy' && power >= 0.45);
    this.audio.swing(!!move.heavy, power >= 0.45, isIai);
    if (move.feint) return;

    const cx = attacker.x + attacker.facing * 24;
    const cy = GROUND_Y - 96 + attacker.airY;
    const f = attacker.facing;
    if (move.pose === 'reverse') {
      this.particles.slashArc(cx, cy, { r: 116, width: 25, a0: 0.82, a1: -1.35, facing: f, dur: 0.28, color: INK });
    } else if (move.pose === 'cross') {
      this.particles.crossSlash(cx + f * 46, cy, f);
    } else if (move.pose === 'thrust' || move.pose === 'iai' || isIai) {
      this.particles.slashArc(cx + attacker.facing * 10, cy, { r: 168, width: move.iai || isIai ? 48 : 26, a0: -0.95, a1: 0.42, facing: f, dur: move.iai || isIai ? 0.44 : 0.3, color: INK, accent: VERMILION });
      this.particles.speedLines(attacker.x, GROUND_Y - 90, f, move.iai || isIai ? 22 : 10, 380);
    } else if (move.heavy) {
      this.particles.slashArc(cx, cy - 8, { r: 158, width: 48, a0: -2.25, a1: 0.72, facing: f, dur: 0.42, color: INK, accent: VERMILION, bristles: 20 });
      this.particles.speedLines(attacker.x, GROUND_Y - 90, f, 10, 320);
    } else {
      this.particles.slashArc(cx, cy, { r: 118, width: 28, a0: -1.85, a1: 0.5, facing: f, dur: 0.29, color: INK, bristles: 14 });
    }

    if (move.iai || isIai) {
      attacker.vx = f * (move.iai ? 1850 : 980);
      this.cam.dirBias = f;
    }
  }

  resolveAttackHit(attacker, move) {
    const target = attacker.isPlayer ? this.boss : this.player;
    if (!target || !target.isAlive() || !attacker.isAlive()) return;

    const fd = (target.x - attacker.x) * attacker.facing;
    const reach = move.reach || 140;
    const dy = Math.abs((GROUND_Y + target.airY) - (GROUND_Y + attacker.airY));
    if (fd < -28 || fd > reach || dy > 115) return;

    const awayFromAttacker = target.x >= attacker.x ? 1 : -1;
    const dirTowardTarget = attacker.facing;
    const cx = attacker.x + dirTowardTarget * clamp(fd * 0.72, 22, reach - 8);
    const cy = GROUND_Y - 98 + (Math.random() - 0.5) * 24;

    // 1. 瞬步无敌帧 / 完美闪避
    if (target.state === 'dodge' && target.stateTime < (target.dodgeInvuln || 0.23)) {
      attacker.hitDone = true;
      if (!move.dodgedRewarded) {
        move.dodgedRewarded = true;
        this.onPerfectDodge(target, attacker, cx, cy);
      }
      return;
    }

    // 2. 格挡与弹反（需面向来袭方向）
    const facingAttacker = (attacker.x - target.x) * target.facing >= -18 || target.state === 'parry';
    const isGuarding = target.state === 'guard' || target.state === 'parry' || target.parryGrace > 0;
    if (facingAttacker && isGuarding) {
      const precise = (target.state === 'parry' && target.stateTime <= target.parryWindow) || target.parryGrace > 0;
      attacker.hitDone = true;
      if (precise) this.handleParry(target, attacker, move, cx, cy);
      else this.handleBlock(target, attacker, move, cx, cy, awayFromAttacker);
      return;
    }

    // 3. 干净命中（未格挡）
    attacker.hitDone = true;
    this.handleCleanHit(target, attacker, move, cx, cy, dirTowardTarget);
  }

  handleParry(defender, attacker, move, cx, cy) {
    const dirAway = defender.x >= attacker.x ? 1 : -1;
    defender.enterParrySuccess(dirAway);

    const pressure = attacker.parriedPressure || (defender.isPlayer ? this.level.boss.parryPressure : 32);
    attacker.posture = Math.min(attacker.postureLimit, attacker.posture + pressure);
    attacker.postureDelay = 1.85;
    attacker.enterParried(-dirAway);

    if (attacker === this.boss && this.ai) {
      this.ai.pending.length = 0;
      this.ai.guardTimer = 0;
      this.ai.reactionPlan = null;
      this.ai.attackCooldown = Math.max(this.ai.attackCooldown, 0.85);
    }

    this.audio.parry();
    this.hitstop = 0.095;
    this.slowScale = 0.3;
    this.slowTimer = 0.38;
    this.cam.trauma = Math.max(this.cam.trauma, 0.74);
    this.cam.dirBias = -dirAway;
    this.screenFlash = { color: '#fff9eb', alpha: 0.16 };

    this.particles.spawnSparks(cx, cy, -dirAway, 36, true);
    this.particles.sparkRays(cx, cy, 28, 118);
    this.particles.slashArc(cx, cy, { r: 78, width: 11, a0: -1.65, a1: 0.35, facing: -dirAway, dur: 0.24, color: INK, accent: VERMILION, bristles: 7 });
    this.particles.ring(cx, cy, { color: VERMILION, r0: 10, r1: 88, dur: 0.26, width: 2.2 });

    if (defender.isPlayer) {
      this.stats.parries++;
      this.levelParries++;
      this.addCombo(1);
      defender.focus = Math.min(5, (defender.focus || 0) + 1);
      this.focusTimer = 7.0;
      this.particles.text(cx, cy - 128, '彈反', { color: VERMILION, size: 36, dur: 0.92 });
      if (defender.focus >= 2) {
        this.particles.text(cx, cy - 160, `心眼 · ${defender.focus}`, { color: INK, size: 16, dur: 0.92 });
      }
    } else {
      // 敌方弹反玩家也会露硬直提示
      this.particles.text(cx, cy - 84, '反刃', { color: VERMILION, size: 30, dur: 0.8 });
      this.player.focus = 0;
      this.stats.combo = 0;
    }

    if (attacker.posture >= attacker.postureLimit - 0.01) {
      this.triggerPostureBreak(attacker, defender);
    }
  }

  handleBlock(defender, attacker, move, cx, cy, away) {
    const gain = (move.blockPosture || 20) * (defender.state === 'guard' ? 1 : 1.08);
    defender.posture = Math.min(defender.postureLimit, defender.posture + gain);
    defender.postureDelay = 1.6;
    defender.vx = away * (move.heavy ? 235 : 135);
    attacker.vx = -away * (move.heavy ? 110 : 40);

    this.audio.block();
    this.hitstop = Math.max(this.hitstop, move.heavy ? 0.062 : 0.042);
    this.cam.trauma = Math.max(this.cam.trauma, move.heavy ? 0.5 : 0.26);
    this.cam.dirBias = -away;
    this.particles.spawnSparks(cx, cy, -away, move.heavy ? 22 : 12, false);
    this.particles.spawnDust(defender.x, GROUND_Y, away, 5, 0.8);

    if (move.heavy) {
      defender.vitality = Math.max(1, defender.vitality - 5);
      if (defender.isPlayer) this.stageTookDamage = true;
    }

    if (defender.posture >= defender.postureLimit) {
      this.triggerPostureBreak(defender, attacker);
    }
  }

  handleCleanHit(target, attacker, move, cx, cy, dir) {
    const power = move.power || 0;
    const heavy = !!move.heavy;
    const wasBroken = target.state === 'broken';

    let damage = move.damage || 15;
    if (attacker.isPlayer) {
      if (heavy) {
        damage = Math.round(target.maxVitality * 0.68);
        if (power >= 0.6) damage = target.maxVitality + 50;
      }
    } else {
      if (heavy) {
        const floorDmg = target.isPlayer ? [68, 78, 88][this.levelIndex] : damage;
        damage = Math.max(damage, floorDmg);
      }
    }

    const lethal = wasBroken || (heavy && (damage >= target.vitality || target.posture >= 58 || (attacker.isPlayer && power >= 0.6)));
    const postureMult = 1 + (attacker.focus || 0) * 0.08;
    target.posture = Math.min(target.postureLimit, target.posture + (move.postureDamage || 20) * postureMult);
    target.postureDelay = 1.6;

    // 重斩末段霸体：轻斩无法打断蓄满的重劈，但伤害与架势照算
    const armored = !lethal && target.state === 'windup' && target.move?.heavy && target.stateTime > target.move.windup * 0.64;

    const inkCount = lethal ? 92 : heavy ? 58 : 30;
    this.particles.spawnInkBurst(cx, cy, dir, inkCount, lethal ? 0.56 : 0.42, lethal ? 1.35 : heavy ? 1.05 : 0.78);
    this.particles.stampSplat(this.levelIndex, target.x + dir * 14, GROUND_Y + 18 + Math.random() * 26, heavy ? 18 : 9, VERMILION, dir, 1.2);
    this.particles.stampSplat(this.levelIndex, target.x + dir * 28, GROUND_Y + 26, heavy ? 22 : 10, INK, dir, 1);

    this.audio.hit(heavy || lethal);

    if (lethal) {
      this.hitstop = 0.108;
      this.slowScale = 0.2;
      this.slowTimer = 1.0;
      this.cam.trauma = 1.0;
      this.cam.dirBias = dir;
      this.screenFlash = { color: '#faf3e5', alpha: 0.78 };
      this.flashQueue.push({ delay: 0.09, color: INK, alpha: 0.42 });
      this.particles.slashArc(cx, cy + 8, { r: 206, width: 72, a0: -2.0, a1: 0.62, facing: dir, dur: 0.66, color: '#121215', accent: VERMILION, bristles: 24 });
      this.particles.speedLines(cx, cy, dir, 24, 500);
      for (let i = 0; i < 10; i++) {
        this.particles.stampSplat(this.levelIndex, target.x + dir * (i * 20 - 20) + (Math.random() - 0.5) * 30, GROUND_Y + 16 + Math.random() * 44, 20 + Math.random() * 26, i % 3 ? VERMILION : INK, dir, 1.3);
      }
      target.die(false);
      target.vx = dir * 280;
      target.hitFlash = 0.2;
      if (attacker.isPlayer) {
        this.addCombo(1);
        this.particles.text(cx, GROUND_Y - 208, '一擊', { color: VERMILION, size: 48, dur: 0.85 });
      }
      return;
    }

    target.vitality = Math.max(0, target.vitality - damage);
    if (target.vitality <= 0) {
      // 重伤致死的轻刀同样触发决胜演出
      target.vitality = 1;
      this.handleCleanHitFinalBlow(target, attacker, cx, cy, dir);
      return;
    }

    if (!armored) {
      target.stagger(heavy ? 0.66 : 0.32, dir * (heavy ? 330 : 185));
    } else {
      target.vx += dir * 80;
    }

    this.hitstop = Math.max(this.hitstop, heavy ? 0.088 : 0.055);
    if (heavy) {
      this.slowScale = 0.38;
      this.slowTimer = Math.max(this.slowTimer, 0.24);
    }
    this.cam.trauma = Math.max(this.cam.trauma, heavy ? 0.76 : 0.38);
    this.cam.dirBias = dir;
    this.particles.slashArc(cx, cy, { r: heavy ? 98 : 74, width: heavy ? 22 : 13, a0: -1.4, a1: 0.8, facing: dir, dur: 0.24, color: VERMILION, bristles: 8 });

    if (target.isPlayer) {
      this.hurtVignette = 0.95;
      this.stageTookDamage = true;
      this.stats.combo = 0;
      target.focus = 0;
      if (this.ai) this.ai.guardTimer = 0;
    } else {
      this.addCombo(1);
      this.player.focus = Math.min(5, (this.player.focus || 0) + 0.25);
      this.focusTimer = 6.0;
      if (heavy) this.particles.text(cx, GROUND_Y - 292, power >= 0.45 ? '居合' : '重創', { color: VERMILION, size: 28, dur: 0.78 });
    }

    if (target.posture >= target.postureLimit) {
      this.triggerPostureBreak(target, attacker);
    }
  }

  handleCleanHitFinalBlow(target, attacker, cx, cy, dir) {
    this.hitstop = 0.1;
    this.slowScale = 0.22;
    this.slowTimer = 0.95;
    this.cam.trauma = 0.95;
    this.cam.dirBias = dir;
    this.screenFlash = { color: '#faf3e5', alpha: 0.7 };
    this.particles.spawnInkBurst(cx, cy, dir, 80, 0.52, 1.25);
    this.particles.slashArc(cx, cy, { r: 188, width: 62, a0: -1.95, a1: 0.6, facing: dir, dur: 0.6, color: INK, accent: VERMILION, bristles: 22 });
    for (let i = 0; i < 8; i++) {
      this.particles.stampSplat(this.levelIndex, target.x + dir * (i * 22), GROUND_Y + 18 + Math.random() * 38, 22 + Math.random() * 24, VERMILION, dir, 1.3);
    }
    target.die(false);
    target.vx = dir * 260;
    if (attacker.isPlayer) this.addCombo(1);
    this.audio.execute();
  }

  onPerfectDodge(defender, attacker, cx, cy) {
    this.audio.dodge();
    this.slowScale = 0.34;
    this.slowTimer = 0.32;
    this.cam.trauma = Math.max(this.cam.trauma, 0.25);
    this.particles.ring(defender.x, GROUND_Y - 62, { color: INK, r0: 12, r1: 88, dur: 0.34, width: 2.4 });
    this.particles.spawnSmoke(defender.x, GROUND_Y - 52, -defender.dodgeDir, 8);
    defender.posture = Math.max(0, defender.posture - 16);
    defender.stamina = Math.min(defender.maxStamina, defender.stamina + 22);
    if (defender.isPlayer) {
      defender.focus = Math.min(5, Math.floor(defender.focus || 0) + 1);
      this.focusTimer = 7.0;
      this.addCombo(1);
      this.particles.text(defender.x, GROUND_Y - 148, '閃', { color: INK, size: 34, dur: 0.8 });
      this.particles.text(defender.x, GROUND_Y - 114, '殘心', { color: VERMILION, size: 16, dur: 0.8 });
    }
  }

  onBodyLand(f) {
    this.particles.spawnDust(f.x, GROUND_Y + 4, 0, 16, 1.25);
    this.particles.stampSplat(this.levelIndex, f.x - f.facing * 28, GROUND_Y + 10, f.wasExecuted ? 56 : 40, INK, -f.facing, 2.4);
    this.particles.stampSplat(this.levelIndex, f.x - f.facing * 12, GROUND_Y + 16, f.wasExecuted ? 44 : 30, VERMILION, f.facing, 2.2);
    if (this.phase !== 'title') {
      this.cam.trauma = Math.max(this.cam.trauma, 0.32);
      this.audio.taiko(0, 0.38);
    }
  }

  beginBossDeadSequence() {
    this.phase = 'bossDead';
    this.phaseTimer = 0;
    this.noHitResults[this.levelIndex] = !this.stageTookDamage;
    this.buffers.length = 0;
    this.ui.hideIntro();
    this.audio.breakPosture();
  }

  beginPlayerDeadSequence() {
    this.phase = 'playerDead';
    this.phaseTimer = 0;
    this.buffers.length = 0;
    this.ui.hideIntro();
    this.slowScale = 0.28;
    this.slowTimer = 0.8;
    this.hurtVignette = 1.3;
  }

  advanceAfterBossDeath() {
    if (this.levelIndex < LEVELS.length - 1) {
      this.startLevel(this.levelIndex + 1, false, false);
    } else {
      this.phase = 'victory';
      this.cinematic = 0;
      this.ui.hideIntro();
      this.ui.showVictory(this);
      this.audio.uiSeal();
      this.audio.taiko(0.08, 0.5);
    }
  }

  resolveBodySeparation() {
    const p = this.player, b = this.boss;
    if (!p || !b || !p.isAlive() || !b.isAlive()) return;
    if (b.state === 'dodge' || p.state === 'dodge') return;
    const dx = b.x - p.x;
    const minSep = p.state === 'execute' || b.state === 'execute' ? 88 : 94;
    if (Math.abs(dx) < minSep) {
      const overlap = minSep - Math.abs(dx);
      const s = dx >= 0 ? 1 : -1;
      let pw = 0.5, bw = 0.5;
      if (p.state === 'attack' || p.state === 'execute') { pw = 0.85; bw = 0.15; }
      else if (b.state === 'attack') { pw = 0.15; bw = 0.85; }
      p.x -= s * overlap * pw;
      b.x += s * overlap * bw;
      // 贴脸时前冲的一方收住向前的冲量
      if (pw > 0.6 && p.vx * s > 0) p.vx *= 0.3;
      if (bw > 0.6 && b.vx * -s > 0) b.vx *= 0.3;
    }
  }

  loop(now) {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.realTime += rawDt;

    this.audio.update(rawDt, this.mode === 'play' && this.phase === 'fight' ? 0.9 : 0.35);

    // 真实时间驱动的闪帧队列与屏幕衰减
    for (let i = this.flashQueue.length - 1; i >= 0; i--) {
      const q = this.flashQueue[i];
      q.delay -= rawDt;
      if (q.delay <= 0) {
        this.screenFlash = { color: q.color, alpha: q.alpha };
        this.flashQueue.splice(i, 1);
      }
    }
    this.screenFlash.alpha = Math.max(0, this.screenFlash.alpha - rawDt * 5.2);
    this.hurtVignette = Math.max(0, this.hurtVignette - rawDt * 1.8);

    // 震屏在顿帧期间也生效，打击更脆
    this.cam.trauma = Math.max(0, this.cam.trauma - rawDt * 2.4);
    const shakeAmp = this.cam.trauma * this.cam.trauma * 17;
    const dirKick = this.cam.dirBias * shakeAmp * 0.55;
    this.cam.shakeX = dirKick + (Math.random() - 0.5) * 2 * shakeAmp;
    this.cam.shakeY = (Math.random() - 0.5) * 1.4 * shakeAmp;

    if (this.paused) {
      this.renderer.render(this, 0);
      if (this.mode === 'play') this.ui.updateHUD(this);
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop -= rawDt;
      this.renderer.render(this, rawDt * 0.12);
      this.ui.updateHUD(this);
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    if (this.slowTimer > 0) {
      this.slowTimer -= rawDt;
      this.timeScale = lerp(this.timeScale, this.slowScale, Math.min(1, rawDt * 22));
    } else {
      this.timeScale = lerp(this.timeScale, 1, Math.min(1, rawDt * 7));
    }
    const dt = rawDt * this.timeScale;
    this.worldTime += dt;

    // 延迟特效（十字刀光等）
    for (let i = this.delayed.length - 1; i >= 0; i--) {
      this.delayed[i].t -= dt;
      if (this.delayed[i].t <= 0) {
        const d = this.delayed.splice(i, 1)[0];
        d.fn();
      }
    }

    const execActive = (this.player && this.player.state === 'execute') || (this.boss && this.boss.state === 'execute');
    this.cinematic = lerp(this.cinematic, execActive ? 1 : 0, Math.min(1, rawDt * 6));

    if (this.mode === 'title') {
      this.titleContext.worldTime = this.realTime;
      this.titlePlayer.update(rawDt, this.titleContext);
      this.titleBoss.update(rawDt, this.titleContext);
      this.particles.update(rawDt, 0, 0.55);
      this.cam.focusX = 650 + Math.sin(this.realTime * 0.18) * 8;
      this.cam.zoom = lerp(this.cam.zoom, 1, Math.min(1, rawDt * 4));
    } else {
      this.updatePlay(dt, rawDt);
    }

    this.renderer.render(this, rawDt * (this.hitstop > 0 ? 0.1 : this.timeScale));
    if (this.mode === 'play') this.ui.updateHUD(this);
    requestAnimationFrame((t) => this.loop(t));
  }

  updatePlay(dt, rawDt) {
    const p = this.player, b = this.boss;
    if (!p || !b) return;

    // 视野边界自适应窄窗
    const halfView = this.renderer.viewW * 0.5 / Math.max(0.85, this.cam.zoom);
    this.arenaBounds.min = Math.max(56, this.cam.focusX - halfView + 64);
    this.arenaBounds.max = Math.min(1224, this.cam.focusX + halfView - 64);

    // 玩家移动意图
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    if (this.phase === 'intro') {
      this.trySkipIntroByMove(left, right);
      p.moveDir = 0;
    } else if (this.phase === 'fight') {
      p.moveDir = (right ? 1 : 0) - (left ? 1 : 0);
      if (left || right) {
        // 方向键按住在 intro 已跳过
        if (p.state === 'parry' && p.parryHeld) { /* 招架保持 */ }
      }
    } else {
      p.moveDir = 0;
    }

    if (this.phase === 'intro') {
      this.introTimer += rawDt;
      p.holdHeavy = false;
      p.parryHeld = false;
      if (this.introTimer >= this.introDuration) this.beginFightPhase();
    }

    this.processBuffers(dt);

    // 心眼持续时间衰减
    if (p.focus > 0) {
      this.focusTimer -= dt;
      if (this.focusTimer <= 0) p.focus = Math.max(0, p.focus - 1);
      if (this.focusTimer <= 0) this.focusTimer = 2.5;
    }

    p.update(dt, this);
    b.update(dt, this);

    // 剑圣与强敌前摇刀鸣提示（与朱砂闪光同步）
    if (b.state === 'windup' && b.move && !b.move.feint) {
      if (b.move.uid !== this.bossWindupUid) {
        this.bossWindupUid = b.move.uid;
      }
      const m = b.move;
      const gAt = (m.glintAt ?? (m.heavy ? 0.58 : 0.86)) * m.windup;
      if ((m.heavy || m.iai) && b.stateTime >= gAt && this.bossGlintUid !== m.uid) {
        this.bossGlintUid = m.uid;
        this.audio.telegraph(!!m.iai || m.pose === 'iai');
      }
    }

    if (this.phase === 'fight') {
      this.stageTime += dt;
      this.totalTime += dt;
      if (!execActiveThis(p, b)) this.ai?.update(dt, b, p, this);
      this.resolveBodySeparation();

      if (!b.isAlive() && p.isAlive()) this.beginBossDeadSequence();
      else if (!p.isAlive()) this.beginPlayerDeadSequence();
    } else if (this.phase === 'bossDead') {
      this.phaseTimer += rawDt;
      if (this.phaseTimer > 1.05 && p.state === 'idle') {
        p.state = 'win';
        p.stateTime = 0;
      }
      // 刀弧与墨点散落后，胜利朱砂印从容落在上空宣纸处
      if (!this.clearSealShown && this.phaseTimer > 1.55) {
        this.clearSealShown = true;
        const sealText = this.noHitResults[this.levelIndex] ? '無傷' : '勝';
        this.particles.text(this.cam.focusX, 196, sealText, { color: VERMILION, size: 48, dur: 1.7, seal: true, vertical: sealText.length > 1 });
        this.audio.uiSeal();
      }
      if (this.phaseTimer >= 2.85) this.advanceAfterBossDeath();
    } else if (this.phase === 'playerDead') {
      this.phaseTimer += rawDt;
      if (b.state === 'idle' && this.phaseTimer > 0.8) {
        b.state = 'win';
        b.stateTime = 0;
      }
      if (this.phaseTimer >= 1.85) {
        this.phase = 'defeat';
        this.ui.showDefeat(this);
      }
    }

    // 战场血迹中的竹叶持续飘落与粒子物理
    this.particles.update(dt, this.levelIndex, this.currentWind);

    // 镜头平滑跟随与轻微推进
    const mid = (p.x + b.x) * 0.5;
    const desiredFocus = clamp(lerp(640, mid, 0.55), 480, 800);
    this.cam.focusX = lerp(this.cam.focusX, desiredFocus, Math.min(1, rawDt * 4.5));
    const targetZoom = execActiveThis(p, b) ? 1.075 : (b.state === 'broken' || p.state === 'broken' ? 1.025 : 1.0);
    this.cam.zoom = lerp(this.cam.zoom, targetZoom, Math.min(1, rawDt * 4));
  }

  trySkipIntroByMove(left, right) {
    if ((left || right) && this.introTimer >= 0.32) this.beginFightPhase();
  }
}

function execActiveThis(p, b) {
  return p.state === 'execute' || b.state === 'execute';
}

function drawChargeBurst(particles, x, y) {
  particles.ring(x, y, { color: VERMILION, r0: 4, r1: 34, dur: 0.3, width: 2 });
  particles.spawnSparks(x, y, 1, 10, false);
}

const game = new InkBladeGame();
window.__INK_BLADE__ = game;
