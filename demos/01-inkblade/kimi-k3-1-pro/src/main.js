import { InkAudio } from './audio.js';
import { LEVELS } from './levels.js';
import { Fighter } from './fighter.js';
import { DuelAI } from './ai.js';
import { InkParticles } from './particles.js';
import { InkRenderer } from './renderer.js';
import { InputController } from './input.js';

const $ = selector => document.querySelector(selector);

class InkBladeGame {
  constructor() {
    this.audio = new InkAudio();
    this.particles = new InkParticles();
    this.renderer = new InkRenderer($('#scene'), this.particles);
    this.phase = 'title';
    this.levelIndex = 0;
    this.phaseTime = 0;
    this.elapsed = 0;
    this.hitstop = 0;
    this.slowTime = 0;
    this.shake = 0;
    this.flash = 0;
    this.killTriggered = false;
    this.calloutTimer = 0;
    this.lastTime = performance.now();
    this.stats = { parries: 0, combo: 0, maxCombo: 0, flawless: 0, damagedThisLevel: false };
    this.player = new Fighter({ player: true, x: 500 });
    this.enemy = new Fighter({ level: LEVELS[0], x: 800 });
    this.input = new InputController(this);
    this.bindUI();
    this.exposeDiagnostics();
    requestAnimationFrame(time => this.frame(time));
  }
  bindUI() {
    $('#start-button').addEventListener('click', () => { this.audio.unlock(); this.startRun(); });
    $('#restart-button').addEventListener('click', () => { this.audio.unlock(); this.restart(); });
    $('#mute-button').addEventListener('click', () => {
      this.audio.unlock(); const muted = this.audio.toggle();
      $('#mute-button').classList.toggle('muted', muted);
      $('#mute-button').setAttribute('aria-pressed', String(muted));
      $('#mute-button').setAttribute('aria-label', muted ? '开启声音' : '静音');
    });
    document.addEventListener('visibilitychange', () => { this.lastTime = performance.now(); });
  }
  exposeDiagnostics() {
    // Read-only snapshot for the local capture harness and smoke tests.
    window.inkblade = { get state() { return game.stateSnapshot; } };
  }
  get stateSnapshot() {
    return { phase: this.phase, phaseTime: this.phaseTime, aiThink: this.ai?.think ?? -1, level: this.levelIndex + 1, player: this.player ? { health: this.player.health, posture: this.player.posture, state: this.player.state, x: Math.round(this.player.x) } : null, enemy: this.enemy ? { health: this.enemy.health, posture: this.enemy.posture, state: this.enemy.state, stateTime: this.enemy.stateTime, attack: this.enemy.attack?.kind || null, windup: this.enemy.attack?.windup || 0, x: Math.round(this.enemy.x) } : null, stats: { ...this.stats }, audio: this.audio.context?.state || 'locked' };
  }
  startRun() {
    this.levelIndex = 0; this.elapsed = 0;
    this.stats = { parries: 0, combo: 0, maxCombo: 0, flawless: 0, damagedThisLevel: false };
    $('#title-screen').classList.add('hidden'); $('#result-screen').classList.add('hidden'); $('#hud').classList.remove('hidden');
    this.startLevel();
  }
  startLevel() {
    const level = LEVELS[this.levelIndex]; const w = this.renderer.width;
    this.player = new Fighter({ player: true, x: Math.max(250, w * 0.32) });
    this.enemy = new Fighter({ level, x: Math.min(w - 230, w * 0.68) });
    this.ai = new DuelAI(this.levelIndex);
    this.particles.reset();
    this.phase = 'intro'; this.phaseTime = 0; this.hitstop = 0; this.slowTime = 0; this.killTriggered = false;
    this.stats.damagedThisLevel = false;
    this.updateLevelUI();
    $('#encounter-banner').classList.add('visible');
    $('#banner-index').textContent = level.number; $('#banner-name').textContent = level.name; $('#banner-motto').textContent = level.motto;
    $('#execution-prompt').classList.remove('visible'); $('#combat-callout').classList.remove('visible');
  }
  updateLevelUI() {
    const level = LEVELS[this.levelIndex];
    $('#chapter-number').textContent = level.number; $('#chapter-subtitle').textContent = level.subtitle;
    $('#enemy-name').textContent = level.name; $('#enemy-english').textContent = level.english; $('#enemy-seal').textContent = level.number;
  }
  restart() {
    if (this.phase === 'won') { this.startRun(); return; }
    if (this.phase === 'lost') {
      const previousFlawless = this.stats.flawless;
      this.stats.damagedThisLevel = false;
      $('#result-screen').classList.add('hidden'); this.startLevel(); this.stats.flawless = previousFlawless;
    }
  }
  playerAction(action) {
    const p = this.player;
    if (!p || this.phase !== 'fight') return;
    if (action === 'release') { if (p.state === 'charge') p.releaseCharge(this); return; }
    if (this.enemy.state === 'broken' && (action === 'light' || action === 'charge')) {
      if (Math.abs(p.x - this.enemy.x) < 206 && p.canExecute) { this.startExecution(); return; }
    }
    if (action === 'light' && p.startAttack('light')) this.audio.play('slash');
    if (action === 'charge' && p.beginCharge()) this.audio.play('intent');
    if (action === 'parry' && p.parryCooldown <= 0) p.startGuard();
    if (action === 'dodge') {
      const direction = this.input.direction || (p.x <= this.enemy.x ? -1 : 1);
      p.dodge(direction, this);
    }
  }
  onParry(defender, attacker, attack) {
    this.hitstop = attack.kind === 'heavy' ? 0.105 : 0.075; this.slowTime = 0.42; this.shake = 5; this.flash = 0.075;
    const x = (defender.x + attacker.x) / 2, y = defender.y - 99;
    this.particles.burst(x, y, 24, '#b83227', 280, true);
    this.particles.burst(x, y, 14, '#f3e6bd', 240, true);
    this.particles.arc(x, y, 1, false, true); this.audio.play('parry');
    if (defender.player) {
      this.stats.parries++; this.stats.combo++; this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);
      this.showCallout('弹反', 'PERFECT PARRY', 0.65);
      if (attacker.posture >= attacker.maxPosture) attacker.breakPosture(this);
    }
  }
  onPerfectDodge(defender) {
    if (!defender.player) return;
    defender.posture = Math.max(0, defender.posture - 11); defender.stamina = Math.min(100, defender.stamina + 8);
    this.stats.combo++; this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);
    this.slowTime = 0.30; this.showCallout('看破', 'PERFECT DODGE', 0.52);
  }
  onBlock(defender, attacker, attack) {
    this.hitstop = attack.kind === 'heavy' ? 0.075 : 0.038; this.shake = attack.kind === 'heavy' ? 4 : 2;
    this.particles.burst(defender.x + defender.facing * 25, defender.y - 97, 11, '#8e8464', 145, true);
    this.audio.play('block');
  }
  onHit(defender, attacker, attack) {
    this.hitstop = attack.kind === 'heavy' ? 0.11 : 0.055; this.shake = attack.kind === 'heavy' ? 8 : 4;
    const x = defender.x - attacker.facing * 12, y = defender.y - 99;
    this.particles.burst(x, y, attack.kind === 'heavy' ? 29 : 17, '#283025', 210);
    this.particles.blood(x, y, defender.y + 3, attack.kind === 'heavy');
    this.audio.play('hurt');
    if (defender.player) { this.stats.damagedThisLevel = true; this.stats.combo = 0; }
    else { this.stats.combo++; this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo); }
    if (!defender.player && defender.state === 'broken') this.startExecution();
    else if (defender.health <= 0) {
      if (defender.player) this.beginDefeat();
      else this.startExecution(true);
    }
  }
  onBreak(fighter) {
    this.audio.play('break'); this.hitstop = 0.09; this.shake = 9; this.flash = 0.08;
    this.particles.burst(fighter.x, fighter.y - 97, 36, '#b83227', 260);
    if (!fighter.player) { $('#execution-prompt').classList.add('visible'); this.showCallout('破防', '一刀，了结此刻', 1.05); }
    else this.showCallout('失衡', '暂退，守住呼吸', 0.8);
  }
  startExecution(alreadyLethal = false) {
    if (this.phase === 'execute' || this.phase === 'won') return;
    this.phase = 'execute'; this.phaseTime = 0; this.killTriggered = alreadyLethal;
    this.player.setState('execute'); this.enemy.setState('execute');
    this.player.facing = this.enemy.x > this.player.x ? 1 : -1;
    this.player.moveInput = 0; this.enemy.moveInput = 0;
    $('#execution-prompt').classList.remove('visible');
    this.slowTime = 1.4; this.flash = 0.12; this.shake = 6;
    this.audio.play('heavy');
    this.particles.arc((this.player.x + this.enemy.x) / 2, this.enemy.y - 104, this.player.facing, true);
  }
  performKill() {
    this.killTriggered = true;
    this.enemy.health = 0; this.enemy.die(this.player.facing);
    this.hitstop = 0.105; this.slowTime = 0; this.flash = 0.24; this.shake = 13;
    this.particles.blood(this.enemy.x, this.enemy.y - 99, this.enemy.y + 3, true);
    this.particles.burst(this.enemy.x, this.enemy.y - 98, 38, '#20291f', 290);
    this.audio.play('kill');
    this.showCallout('斩', '一念既出，万籁俱寂', 1.1);
  }
  beginDefeat() {
    if (this.phase === 'lost') return;
    this.phase = 'defeat'; this.phaseTime = 0; this.slowTime = 1;
    this.showCallout('败', '刀未至，心先乱', 1.0);
  }
  showResult(won) {
    this.phase = won ? 'won' : 'lost';
    $('#result-screen').classList.remove('hidden');
    $('#result-seal').textContent = won ? '刃' : '败';
    $('#result-title').textContent = won ? '三境 · 皆破' : '一念之差';
    $('#result-description').textContent = won ? '刀归鞘，山无声。此心已见明月。' : '刀未至，心先乱。再静一息。';
    $('#result-eyebrow').innerHTML = won ? '<span></span> 墨刃试锋 · 圆满 <span></span>' : '<span></span> 此战已毕 <span></span>';
    $('#result-stats').classList.toggle('hidden', !won);
    $('#restart-label').textContent = won ? '再入江湖' : '再试此境';
    $('#result-hint').textContent = won ? '三境之后，仍有刀可磨' : '按 R 重整刀势';
    if (won) {
      const minutes = Math.floor(this.elapsed / 60).toString().padStart(2, '0'); const seconds = Math.floor(this.elapsed % 60).toString().padStart(2, '0');
      $('#stat-time').textContent = `${minutes}:${seconds}`; $('#stat-parries').textContent = this.stats.parries;
      $('#stat-combo').textContent = this.stats.maxCombo; $('#stat-flawless').textContent = this.stats.flawless ? `${this.stats.flawless} 境` : '未得';
    }
  }
  showCallout(text, subtitle = '', duration = 0.6) {
    const element = $('#combat-callout'); element.innerHTML = `${text}${subtitle ? `<small>${subtitle}</small>` : ''}`;
    element.classList.add('visible'); this.calloutTimer = duration;
  }
  updateUI() {
    const p = this.player, e = this.enemy; if (!p || !e) return;
    $('#player-health').style.transform = `scaleX(${p.health / p.maxHealth})`;
    $('#enemy-health').style.transform = `scaleX(${e.health / e.maxHealth})`;
    $('#player-posture').style.transform = `scaleX(${p.posture / p.maxPosture})`;
    $('#enemy-posture').style.transform = `scaleX(${e.posture / e.maxPosture})`;
    const stateLabels = { idle: '静', run: '行', block: '守', parry: '弹', charge: '蓄', windup: '势', attack: '斩', recover: '收', hurt: '伤', recoil: '挫', broken: '破', dodge: '瞬', retreat: '退', execute: '决', dead: '寂' };
    $('#player-state-label').textContent = stateLabels[p.state] || '静'; $('#enemy-state-label').textContent = stateLabels[e.state] || '观';
    const pips = $('#combo-pips').children;
    for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('active', i < Math.min(5, this.stats.combo));
    $('#combo-count').textContent = this.stats.combo ? `${this.stats.combo} 连` : '无';
    $('#execution-prompt').classList.toggle('visible', this.phase === 'fight' && e.state === 'broken');
  }
  update(dt) {
    this.simStep(dt);
  }
  simStep(dt) {
    this.phaseTime += dt;
    this.flash = Math.max(0, this.flash - dt); this.shake *= Math.pow(0.008, dt);
    if (this.calloutTimer > 0) { this.calloutTimer -= dt; if (this.calloutTimer <= 0) $('#combat-callout').classList.remove('visible'); }
    this.particles.update(dt, this.renderer.width, 720, this.renderer.time);
    if (this.phase === 'title' || this.phase === 'lost' || this.phase === 'won') return;
    if (this.hitstop > 0) return;
    if (this.phase === 'intro') {
      this.player.time += dt; this.enemy.time += dt;
      if (this.phaseTime > 1.85) { this.phase = 'fight'; this.phaseTime = 0; $('#encounter-banner').classList.remove('visible'); }
      return;
    }
    if (this.phase === 'defeat') { if (this.phaseTime > 1.35) this.showResult(false); return; }
    if (this.phase === 'execute') {
      this.enemy.update(dt, this.player, this);
      if (!this.killTriggered && this.phaseTime > 0.47) this.performKill();
      if (this.phaseTime > 1.7) {
        if (this.levelIndex >= LEVELS.length - 1) { if (!this.stats.damagedThisLevel) this.stats.flawless++; this.showResult(true); }
        else { this.levelIndex++; this.startLevel(); }
      }
      return;
    }
    if (this.phase !== 'fight') return;
    this.elapsed += dt;
    if (!this.player.alive) { this.beginDefeat(); return; }
    this.player.moveInput = this.input.direction;
    this.ai.update(dt, this.enemy, this.player, this);
    this.player.update(dt, this.enemy, this);
    if (this.phase !== 'fight') return;
    this.enemy.update(dt, this.player, this);
    if (this.phase !== 'fight') return;
    this.ai.afterAction(this.enemy);
    const min = 72, max = this.renderer.width - 72;
    this.player.x = Math.max(min, Math.min(max, this.player.x)); this.enemy.x = Math.max(min, Math.min(max, this.enemy.x));
    const separation = this.enemy.x - this.player.x;
    if (Math.abs(separation) < 66 && !['dodge', 'retreat'].includes(this.player.state) && !['dodge', 'retreat'].includes(this.enemy.state)) {
      const push = (66 - Math.abs(separation)) * 0.5, sign = Math.sign(separation) || 1;
      this.player.x -= push * sign; this.enemy.x += push * sign;
    }
  }
  frame(now) {
    const rawDt = Math.min(0.1, Math.max(0, (now - this.lastTime) / 1000)); this.lastTime = now;
    let dt = rawDt;
    if (this.hitstop > 0) { this.hitstop -= rawDt; dt = 0; }
    // Fixed combat substeps keep parry windows and active frames deterministic,
    // even when the software-rendered capture browser only reaches 10–15 fps.
    let remaining = dt;
    while (remaining > 0.00001) {
      const step = Math.min(remaining, 1 / 60);
      this.update(this.slowTime > 0 ? step * 0.34 : step);
      if (this.slowTime > 0) this.slowTime = Math.max(0, this.slowTime - step);
      remaining -= step;
    }
    this.renderer.render(this, rawDt);
    this.updateUI();
    requestAnimationFrame(time => this.frame(time));
  }
}

const game = new InkBladeGame();
