import { Game } from './game.js';
import { formatTime } from './utils.js';

class Interface {
  constructor() {
    this.el = {
      title: document.getElementById('titleScreen'),
      start: document.getElementById('startBtn'),
      mute: document.getElementById('muteBtn'),
      muteText: document.getElementById('muteText'),
      hud: document.getElementById('hud'),
      playerPosture: document.getElementById('playerPosture'),
      bossPosture: document.getElementById('bossPosture'),
      playerHealth: document.getElementById('playerHealth'),
      bossHealth: document.getElementById('bossHealth'),
      bossName: document.getElementById('bossName'),
      stageNumeral: document.getElementById('stageNumeral'),
      stageName: document.getElementById('stageName'),
      combo: document.getElementById('combo'),
      prompt: document.getElementById('prompt'),
      intro: document.getElementById('intro'),
      introEpithet: document.getElementById('introEpithet'),
      introTitle: document.getElementById('introTitle'),
      introLine: document.getElementById('introLine'),
      defeat: document.getElementById('defeatScreen'),
      defeatCopy: document.getElementById('defeatCopy'),
      retry: document.getElementById('retryBtn'),
      victory: document.getElementById('victoryScreen'),
      statTime: document.getElementById('statTime'),
      statParry: document.getElementById('statParry'),
      statCombo: document.getElementById('statCombo'),
      statFlawless: document.getElementById('statFlawless'),
      victoryCopy: document.getElementById('victoryCopy'),
      again: document.getElementById('againBtn'),
      controls: document.getElementById('controls'),
    };
  }

  showTitle() {
    this.el.title.hidden = false;
    this.el.hud.hidden = true;
    this.el.controls.hidden = true;
    this.el.intro.hidden = true;
  }

  hideTitle() {
    this.el.title.hidden = true;
  }

  showHud(level, player, boss) {
    this.el.hud.hidden = false;
    this.el.controls.hidden = false;
    this.el.stageNumeral.textContent = level.numeral;
    this.el.stageName.textContent = level.shortName;
    this.el.bossName.textContent = level.shortName;
    this.updateHud(level, player, boss, 0);
  }

  hideHud() {
    this.el.hud.hidden = true;
    this.el.controls.hidden = true;
  }

  updateHud(level, player, boss, combo) {
    if (!player || !boss) return;
    this.el.playerPosture.style.transform = `scaleX(${Math.max(0, Math.min(1, player.posture / 100))})`;
    this.el.bossPosture.style.transform = `scaleX(${Math.max(0, Math.min(1, boss.posture / 100))})`;
    this.el.playerHealth.style.transform = `scaleX(${Math.max(0, player.hp / player.maxHp)})`;
    this.el.bossHealth.style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`;
    if (combo >= 2) {
      this.el.combo.hidden = false;
      this.el.combo.textContent = `${combo} 连`;
    } else {
      this.el.combo.hidden = true;
    }
  }

  showIntro(level) {
    this.el.introEpithet.textContent = level.epithet;
    this.el.introTitle.textContent = `${level.numeral} · ${level.shortName}`;
    this.el.introLine.textContent = level.intro;
    this.el.intro.hidden = false;
  }

  hideIntro() {
    this.el.intro.hidden = true;
  }

  setPrompt(text) {
    if (!text) {
      this.el.prompt.hidden = true;
      this.el.prompt.textContent = '';
    } else if (this.el.prompt.textContent !== text) {
      this.el.prompt.textContent = text;
      this.el.prompt.hidden = false;
    }
  }

  showDefeat(level, stats) {
    this.el.defeatCopy.textContent = level.ai === 'ronin' ? '收势，再问一次破绽。' : level.ai === 'twin' ? '雾未散，双刀仍在等你。' : '孤峰之上，心先乱了一瞬。';
    this.el.defeat.hidden = false;
    this.el.controls.hidden = true;
    this.setPrompt('');
  }

  hideResult() {
    this.el.defeat.hidden = true;
    this.el.victory.hidden = true;
  }

  showVictory(stats) {
    this.el.statTime.textContent = formatTime(stats.elapsed);
    this.el.statParry.textContent = String(stats.perfectParries);
    this.el.statCombo.textContent = String(stats.maxCombo);
    this.el.statFlawless.textContent = stats.damageTaken === 0 ? '無傷' : '未得';
    this.el.victoryCopy.textContent = stats.damageTaken === 0
      ? '片刃未沾，竹雾孤峰皆已留墨。'
      : '竹影、雾隐、孤峰，皆已留墨。';
    this.el.victory.hidden = false;
    this.el.controls.hidden = true;
    this.setPrompt('');
  }

  setMuteState(muted) {
    this.el.muteText.textContent = muted ? '静' : '开';
    this.el.mute.setAttribute('aria-pressed', String(muted));
  }
}

const canvas = document.getElementById('game');
const ui = new Interface();
const game = new Game(canvas, ui);
window.__inkblade = game;

ui.el.start.addEventListener('click', () => game.startRun());
ui.el.retry.addEventListener('click', () => game.restartLevel());
ui.el.again.addEventListener('click', () => game.startRun());
ui.el.mute.addEventListener('click', (event) => {
  event.stopPropagation();
  game.audio.unlock();
  ui.setMuteState(game.audio.toggleMuted());
});

const unlockAudio = () => game.audio.unlock();
document.addEventListener('pointerdown', unlockAudio, { once: true });
document.addEventListener('keydown', unlockAudio, { once: true });

ui.showTitle();
