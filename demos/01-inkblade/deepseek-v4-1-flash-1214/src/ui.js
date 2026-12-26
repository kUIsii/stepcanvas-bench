// DOM 界面层：标题、HUD、开场印章、破关、败北、通关卷轴、浮字反馈与静音开关
export class UI {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.el = {
      title: $('title-screen'), startBtn: $('start-btn'),
      muteBtn: $('mute-btn'),
      hud: $('hud'), hudLevel: $('hud-level'), hudDots: $('hud-dots'),
      playerPosture: $('player-posture'), playerHealth: $('player-health'), playerStamina: $('player-stamina'),
      enemyPosture: $('enemy-posture'), enemyHealth: $('enemy-health'),
      playerSide: $('player-side'), enemySide: $('enemy-side'),
      playerState: $('player-state'), enemyState: $('enemy-state'),
      playerName: $('player-name'), playerSeal: $('player-seal'),
      enemyName: $('enemy-name'), enemySeal: $('enemy-seal'),
      combo: $('combo'),
      feedback: $('feedback-layer'),
      intro: $('intro-card'), introSeal: $('intro-seal'), introKicker: $('intro-kicker'),
      introTitle: $('intro-title'), introQuote: $('intro-quote'), introGuide: $('intro-guide'),
      clear: $('clear-card'), clearSeal: $('clear-seal'), clearKicker: $('clear-kicker'),
      clearTitle: $('clear-title'), clearSub: $('clear-sub'),
      defeat: $('defeat-card'), defeatKicker: $('defeat-kicker'), defeatQuote: $('defeat-quote'),
      retryBtn: $('retry-btn'), defeatTitleBtn: $('defeat-title-btn'),
      ending: $('ending'), scrollSeals: $('scroll-seals'), scrollStats: $('scroll-stats'),
      replayBtn: $('replay-btn'), endingTitleBtn: $('ending-title-btn'),
      hint: $('key-hint'),
    };
    this._cache = {};
    this._lastCombo = 0;
    this._comboTimer = null;
  }

  bind(h) {
    this.el.startBtn.addEventListener('click', (e) => { e.stopPropagation(); h.start(); });
    this.el.retryBtn.addEventListener('click', (e) => { e.stopPropagation(); h.retry(); });
    this.el.defeatTitleBtn.addEventListener('click', (e) => { e.stopPropagation(); h.title(); });
    this.el.replayBtn.addEventListener('click', (e) => { e.stopPropagation(); h.replay(); });
    this.el.endingTitleBtn.addEventListener('click', (e) => { e.stopPropagation(); h.title(); });
    this.el.muteBtn.addEventListener('click', (e) => { e.stopPropagation(); h.mute(); });
  }

  setMuted(m) {
    const b = this.el.muteBtn;
    b.classList.toggle('muted', !!m);
    b.setAttribute('aria-pressed', m ? 'true' : 'false');
    b.title = m ? '开启声音 (M)' : '静音 (M)';
  }

  _replay(el) {
    el.classList.add('hidden');
    void el.offsetWidth;
    el.classList.remove('hidden');
  }

  showTitle() { this.el.title.classList.remove('hidden'); }
  hideTitle() { this.el.title.classList.add('hidden'); }
  showHud() { this.el.hud.classList.remove('hidden'); }
  hideHud() { this.el.hud.classList.add('hidden'); }
  setHint(v) { this.el.hint.classList.toggle('hidden', !v); }

  showIntro(level) {
    this.el.introSeal.textContent = level.numeral;
    this.el.introKicker.textContent = `${level.ordinal} · ${level.short}`;
    this.el.introTitle.textContent = level.title;
    this.el.introQuote.textContent = level.quote;
    this.el.introGuide.textContent = level.guide;
    this._replay(this.el.intro);
  }
  hideIntro() { this.el.intro.classList.add('hidden'); }

  showClear(level, isFinal) {
    this.el.clearSeal.textContent = isFinal ? '终' : '破';
    this.el.clearKicker.textContent = `${level.ordinal} · ${level.short}`;
    this.el.clearTitle.textContent = isFinal ? '三关尽破' : `${level.short}已定`;
    this.el.clearSub.textContent = isFinal ? '孤峰雪落，刃归其鞘。' : '墨落无声，且赴下一峰。';
    this._replay(this.el.clear);
  }
  hideClear() { this.el.clear.classList.add('hidden'); }

  showDefeat(level) {
    this.el.defeatKicker.textContent = `${level.ordinal} · ${level.title}`;
    this.el.defeatQuote.textContent = level.index === 2 ? '孤峰一刃，生死只在呼吸之间。' : '胜负乃兵家常事。整束衣冠，再战一回。';
    this._replay(this.el.defeat);
  }
  hideDefeat() { this.el.defeat.classList.add('hidden'); }

  showEnding(stats, levels) {
    // 三关朱砂印
    const seals = levels.map((lv, i) => {
      const rec = stats.levels[i];
      const time = rec ? this._fmtTime(rec.time) : '—';
      return `<div class="scroll-level">
        <span class="lv-seal">${lv.numeral}</span>
        <div class="lv-copy"><b>${lv.short}</b><span>${time}</span></div>
      </div>`;
    }).join('');
    this.el.scrollSeals.innerHTML = seals;
    const noDamage = stats.damageTaken === 0;
    const noDamageHtml = noDamage
      ? `<span class="no-damage-seal">无伤</span><span class="stat-note">三关未染尘</span>`
      : `<span class="no-damage-seal dim">染尘</span><span class="stat-note">受创 ${Math.round(stats.damageTaken)}</span>`;
    this.el.scrollStats.innerHTML = `
      <div class="stat-cell"><span class="stat-label">耗时</span><span class="stat-value">${this._fmtTime(stats.time)}</span></div>
      <div class="stat-cell"><span class="stat-label">精准弹反</span><span class="stat-value">${stats.parries}<small> 次</small></span></div>
      <div class="stat-cell"><span class="stat-label">最大连击</span><span class="stat-value">${stats.maxCombo}<small> 斩</small></span></div>
      <div class="stat-cell stat-cell-mark"><span class="stat-label">无伤印记</span><span class="stat-mark">${noDamageHtml}</span></div>
    `;
    this._replay(this.el.ending);
  }
  hideEnding() { this.el.ending.classList.add('hidden'); }

  _fmtTime(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  showFeedback(text, sub = '', type = 'ink') {
    const layer = this.el.feedback;
    if (!layer) return;
    while (layer.children.length >= 2) layer.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = `feedback fb-${type}`;
    const main = document.createElement('div');
    main.className = 'fb-main';
    main.textContent = text;
    const subEl = document.createElement('div');
    subEl.className = 'fb-sub';
    subEl.textContent = sub;
    el.appendChild(main);
    if (sub) el.appendChild(subEl);
    layer.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1000);
  }

  updateHud(game) {
    if (!game.player || !game.enemy || this.el.hud.classList.contains('hidden')) return;
    const p = game.player, e = game.enemy, lv = game.level;
    const c = this._cache;
    const set = (key, el, prop, val) => {
      if (c[key] !== val) { c[key] = val; if (prop === 'text') el.textContent = val; else if (prop === 'width') el.style.width = val; else el.style[prop] = val; }
    };
    // 关卡与姓名
    set('lv', this.el.hudLevel, 'text', `${lv.ordinal} · ${lv.short}`);
    set('pname', this.el.playerName, 'text', game.player.cfg.name);
    set('pseal', this.el.playerSeal, 'text', game.player.cfg.seal);
    set('ename', this.el.enemyName, 'text', lv.bossName);
    set('eseal', this.el.enemySeal, 'text', lv.seal);
    const dotsKey = `${game.levelIndex}`;
    if (c.dots !== dotsKey) {
      c.dots = dotsKey;
      const dots = this.el.hudDots.querySelectorAll('i');
      dots.forEach((d, i) => {
        d.classList.toggle('done', i < game.levelIndex);
        d.classList.toggle('current', i === game.levelIndex);
      });
    }
    // 架势 / 气血 / 气力
    const pp = Math.round((p.posture / p.maxPosture) * 100);
    const ep = Math.round((e.posture / e.maxPosture) * 100);
    set('pp', this.el.playerPosture, 'width', `${pp}%`);
    set('ep', this.el.enemyPosture, 'width', `${ep}%`);
    set('ph', this.el.playerHealth, 'width', `${Math.max(0, Math.round((p.hp / p.maxHp) * 100))}%`);
    set('eh', this.el.enemyHealth, 'width', `${Math.max(0, Math.round((e.hp / e.maxHp) * 100))}%`);
    set('ps', this.el.playerStamina, 'width', `${Math.max(0, Math.round((p.stamina / p.maxStamina) * 100))}%`);

    const pBroken = p.state === 'broken', eBroken = e.state === 'broken';
    const pDanger = pp >= 72 || pBroken, eDanger = ep >= 72 || eBroken;
    const toggle = (key, el, cls, on) => {
      const k = key + cls;
      if (c[k] !== on) { c[k] = on; el.classList.toggle(cls, on); }
    };
    toggle('p', this.el.playerSide, 'is-danger', pDanger);
    toggle('p', this.el.playerSide, 'is-broken', pBroken);
    toggle('e', this.el.enemySide, 'is-danger', eDanger);
    toggle('e', this.el.enemySide, 'is-broken', eBroken);
    set('pstate', this.el.playerState, 'text', pBroken ? '破绽' : pDanger ? '将倾' : '');
    set('estate', this.el.enemyState, 'text', eBroken ? '破绽' : eDanger ? '将倾' : '');

    // 心眼连击
    const combo = game.combo || 0;
    const showCombo = combo >= 2;
    if (c.comboShow !== showCombo) { c.comboShow = showCombo; this.el.combo.classList.toggle('hidden', !showCombo); }
    if (showCombo) {
      if (this._lastCombo !== combo) {
        this._lastCombo = combo;
        this.el.combo.innerHTML = `心眼 <b>× ${combo}</b>`;
        this.el.combo.classList.remove('bump');
        void this.el.combo.offsetWidth;
        this.el.combo.classList.add('bump');
      }
    } else {
      this._lastCombo = 0;
    }
  }
}
