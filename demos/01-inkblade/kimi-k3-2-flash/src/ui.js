import { formatTime, clamp } from './config.js';

export class GameUI {
  constructor(handlers) {
    this.handlers = handlers;
    const $ = (id) => document.getElementById(id);
    this.el = {
      hud: $('hud'),
      title: $('titleScreen'),
      startBtn: $('startBtn'),
      muteBtn: $('muteBtn'),
      muteLabel: $('muteLabel'),
      pPosture: $('playerPosture'),
      pLag: $('playerPostureLag'),
      pStamina: $('playerStamina'),
      bPosture: $('bossPosture'),
      bLag: $('bossPostureLag'),
      pMarks: [...$('playerMarks').querySelectorAll('i')],
      bMarks: [...$('bossMarks').querySelectorAll('i')],
      bossName: $('bossHudName'),
      bossSeal: $('bossSeal'),
      stageSeal: $('stageSeal'),
      stageShort: $('stageShortName'),
      intro: $('introBanner'),
      introTitle: $('introTitle'),
      introSub: $('introSub'),
      phaseCall: $('phaseCall'),
      bottomHint: $('bottomHint'),
      defeat: $('defeatScreen'),
      defeatSub: $('defeatSub'),
      defeatStats: $('defeatStats'),
      retryBtn: $('retryBtn'),
      defeatHomeBtn: $('defeatHomeBtn'),
      victory: $('victoryScreen'),
      statTime: $('statTime'),
      statParries: $('statParries'),
      statCombo: $('statCombo'),
      statNoHit: $('statNoHit'),
      noHitSeals: $('noHitSeals'),
      againBtn: $('againBtn'),
      victoryHomeBtn: $('victoryHomeBtn'),
    };

    this.el.startBtn.addEventListener('click', () => {
      handlers.unlockAudio();
      this.el.startBtn.blur();
      handlers.onStart();
    });
    this.el.retryBtn.addEventListener('click', () => {
      handlers.unlockAudio();
      this.el.retryBtn.blur();
      handlers.onRetry();
    });
    this.el.defeatHomeBtn.addEventListener('click', () => {
      handlers.unlockAudio();
      this.el.defeatHomeBtn.blur();
      handlers.onHome();
    });
    this.el.againBtn.addEventListener('click', () => {
      handlers.unlockAudio();
      this.el.againBtn.blur();
      handlers.onStart();
    });
    this.el.victoryHomeBtn.addEventListener('click', () => {
      handlers.unlockAudio();
      this.el.victoryHomeBtn.blur();
      handlers.onHome();
    });
    this.el.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const muted = handlers.onToggleMute();
      this.setMuted(muted);
      this.el.muteBtn.blur();
    });
  }

  setMuted(muted) {
    this.el.muteBtn.classList.toggle('muted', muted);
    this.el.muteLabel.textContent = muted ? '风寂' : '风鸣';
  }

  showTitle() {
    this.el.title.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.el.bottomHint.classList.add('hidden');
    this.el.intro.classList.add('hidden');
    this.el.defeat.classList.add('hidden');
    this.el.victory.classList.add('hidden');
    this.el.phaseCall.classList.add('hidden');
  }

  showHUD() {
    this.el.title.classList.add('hidden');
    this.el.defeat.classList.add('hidden');
    this.el.victory.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.bottomHint.classList.remove('hidden');
  }

  showIntro(level) {
    this.el.introTitle.textContent = `${level.numeral} · ${level.hudName}`;
    this.el.introSub.textContent = level.bannerSub;
    this.el.intro.classList.remove('hidden');
    // 重启动画
    this.el.intro.style.animation = 'none';
    void this.el.intro.offsetWidth;
    this.el.intro.style.animation = '';
  }

  hideIntro() {
    this.el.intro.classList.add('hidden');
  }

  flashCall(text) {
    const c = this.el.phaseCall;
    c.textContent = text;
    c.classList.remove('hidden');
    c.style.animation = 'none';
    void c.offsetWidth;
    c.style.animation = '';
    clearTimeout(this._callTimer);
    this._callTimer = setTimeout(() => c.classList.add('hidden'), 620);
  }

  updateMarks(dots, ratio) {
    for (let i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('lost', ratio <= i / 3 + 0.015);
    }
  }

  updateHUD(game) {
    const p = game.player;
    const b = game.boss;
    if (!p || !b) return;
    const pp = clamp(p.posture / p.postureLimit, 0, 1) * 100;
    const bp = clamp(b.posture / b.postureLimit, 0, 1) * 100;
    this.el.pPosture.style.width = `${pp.toFixed(1)}%`;
    this.el.pLag.style.width = `${clamp(p.postureLag / p.postureLimit, 0, 1) * 100}%`;
    this.el.bPosture.style.width = `${bp.toFixed(1)}%`;
    this.el.bLag.style.width = `${clamp(b.postureLag / b.postureLimit, 0, 1) * 100}%`;
    this.el.pStamina.style.width = `${clamp(p.stamina / p.maxStamina, 0, 1) * 100}%`;

    this.el.pPosture.classList.toggle('high', p.posture > 64 && p.state !== 'broken');
    this.el.pPosture.classList.toggle('broken', p.state === 'broken');
    this.el.bPosture.classList.toggle('high', b.posture > 64 && b.state !== 'broken');
    this.el.bPosture.classList.toggle('broken', b.state === 'broken');

    this.updateMarks(this.el.pMarks, p.vitality / p.maxVitality);
    this.updateMarks(this.el.bMarks, b.vitality / b.maxVitality);

    if (this._bossLabel !== game.level.boss.name) {
      this._bossLabel = game.level.boss.name;
      this.el.bossName.textContent = game.level.boss.name.replace(' · ', '·');
      this.el.bossSeal.textContent = game.level.boss.seal;
      this.el.stageSeal.textContent = game.level.numeral;
      this.el.stageShort.textContent = game.level.boss.name.split(' · ')[0];
    }
  }

  showDefeat(game) {
    const level = game.level;
    this.el.defeatSub.textContent = `败于 ${level.title} · 一念之差，生死已分。`;
    this.el.defeatStats.innerHTML = `<span>本关弹反 ${game.levelParries || 0}</span><span>本轮精准弹反 ${game.stats.parries}</span><span>用时 ${formatTime(game.totalTime)}</span>`;
    this.el.defeat.classList.remove('hidden');
  }

  showVictory(game) {
    this.el.statTime.textContent = formatTime(game.totalTime);
    this.el.statParries.textContent = String(game.stats.parries);
    this.el.statCombo.textContent = String(game.stats.maxCombo);
    const noHit = game.noHitResults.filter(Boolean).length;
    this.el.statNoHit.textContent = `${noHit} / 3`;
    const numerals = ['壹', '贰', '叁'];
    const names = ['竹影', '雾隐', '孤峰'];
    this.el.noHitSeals.innerHTML = numerals.map((n, i) => {
      const ok = !!game.noHitResults[i];
      return `<span class="no-hit-stamp ${ok ? '' : 'dim'}">${n} · ${ok ? '無傷' : names[i]}</span>`;
    }).join('');
    this.el.victory.classList.remove('hidden');
  }
}
