// 主控制：渲染唱片架与四个年代章节，连接唱机 / 音频引擎 / 示波器 / 滚动叙事

import { ERAS } from './eras.js';
import { coverSVG, labelSVG } from './covers.js';
import { JazzEngine } from './audio-engine.js';
import { Turntable } from './turntable.js';
import { ScopeVisualizer } from './visualizer.js';
import { initScroll } from './scroll.js';

const BASE_RPM = 100 / 3;
const CUE_DELAY = 0.58;
const KIND_EN = { 人物: 'PORTRAIT', 乐器: 'INSTRUMENT', 和声: 'HARMONY', 节奏: 'RHYTHM' };

const esc = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
const fmtRpm = (rpm) => (Math.abs(rpm - 45) < 0.1 ? '45' : '33⅓');

const app = {
  eraIndex: 0,
  trackIndex: 0,
  rpm: BASE_RPM,
  playing: false,
  hasPlayed: false,
  muted: false,
  noise: true,
  volume: 0.72,
  _uiKey: ''
};

let playToken = 0;
let toastTimer = null;
let turntable = null;

const engine = new JazzEngine();

// ---------------------------------------------------------------------------
// 渲染：唱片架 + 年代章节
// ---------------------------------------------------------------------------

function renderCrate() {
  const grid = document.getElementById('crate-grid');
  if (!grid) return;
  grid.innerHTML = ERAS.map((era, idx) => {
    const tilt = [-1.2, 0.85, -0.7, 1.05][idx] || 0;
    const t = era.tracks[0];
    return `<button class="crate-card reveal" type="button" data-era-card="${era.id}" style="--tilt:${tilt}deg; --i:${idx}" aria-label="换碟并试听：${esc(era.years)} ${esc(era.title)}《${esc(t.title)}》">
      <span class="crate-cover">
        ${coverSVG(era)}
        <span class="crate-badge"><i aria-hidden="true"></i><span data-badge-text>ON PLATTER</span></span>
      </span>
      <span class="crate-meta">
        <span class="crate-row"><span class="crate-num">${esc(era.num)} / ${esc(era.years)}</span><span class="crate-listen">落针试听 <i aria-hidden="true">↗</i></span></span>
        <span class="crate-title">${esc(era.title)} <em>${esc(era.en)}</em></span>
        <span class="crate-tag">${esc(era.kicker)}</span>
        <span class="crate-foot"><span>${esc(t.id)} · ${esc(t.title)}</span><span>${esc(t.bpm)} BPM</span></span>
      </span>
    </button>`;
  }).join('');

  grid.querySelectorAll('[data-era-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = ERAS.findIndex((e) => e.id === btn.dataset.eraCard);
      if (idx >= 0) selectEra(idx, { trackIndex: 0, autoplay: true });
    });
  });
}

function renderChapters() {
  const root = document.getElementById('chapters');
  if (!root) return;
  root.innerHTML = ERAS.map((era) => {
    const t = era.tracks[0];
    return `<section class="era era--${era.id}" id="${era.id}" data-era="${era.id}" data-zone="${era.zone}">
      <div class="era-bg" aria-hidden="true">
        <span class="era-ghost">${esc(era.en)}</span>
      </div>
      <div class="era-inner">
        <div class="era-visual">
          <div class="visual-frame">
            <div class="era-visual-meta">
              <span>CHAPTER ${esc(era.num)} / ${esc(era.en.toUpperCase())}</span>
              <span>${esc(era.yearsLong)}</span>
            </div>
            <div class="sleeve-wrap">
              <div class="sleeve-vinyl" aria-hidden="true">
                <div class="vinyl-disc">
                  <div class="disc-label">${labelSVG(era, t, '33⅓')}</div>
                  <span class="disc-hole"></span>
                </div>
              </div>
              <button class="sleeve-front" type="button" data-play-era="${era.id}" aria-label="换碟并落针试听：${esc(era.years)} ${esc(era.title)}，${esc(t.title)}">
                ${coverSVG(era)}
                <span class="sleeve-corner" aria-hidden="true">CLICK TO SPIN</span>
              </button>
            </div>
            <div class="era-visual-foot">
              <button class="listen-link" type="button" data-play-era="${era.id}">
                <span class="mini-disc-icon" aria-hidden="true"></span>
                <span>落针试听 · A1 ${esc(t.title)}</span>
              </button>
              <span class="visual-hint">点击封套换碟<br>CLICK SLEEVE TO SWITCH</span>
            </div>
          </div>
          <div class="era-progress" aria-hidden="true">
            <span class="era-progress-label">ARCHIVE ${esc(era.num)}</span>
            <span class="era-progress-track"><i></i></span>
            <span class="era-progress-pct">00</span>
          </div>
        </div>

        <div class="era-content">
          <header class="era-head reveal">
            <p class="era-kicker"><span>CHAPTER ${esc(era.num)}</span><span>${esc(era.yearsLong)}</span></p>
            <h2 class="era-title">${esc(era.title)}<em class="era-title-en">${esc(era.en)}</em></h2>
            <p class="era-tagline">${esc(era.tagline)}</p>
          </header>

          <p class="era-lead reveal">${esc(era.lead)}</p>

          <div class="era-essay reveal">
            ${era.essay.map((p) => `<p>${esc(p)}</p>`).join('')}
          </div>

          <dl class="era-specs reveal">
            ${era.specs.map((s) => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('')}
          </dl>

          <div class="era-notes reveal">
            <p class="section-label">LISTENING NOTES · 听点</p>
            ${era.notes.map((n, i) => `<div class="note-row">
              <span class="note-num">0${i + 1}</span>
              <div class="note-body"><h3>${esc(n.title)}</h3><p>${esc(n.text)}</p></div>
            </div>`).join('')}
          </div>

          <blockquote class="era-quote reveal">
            <p>${esc(era.quote.text)}</p>
            <cite>— ${esc(era.quote.cite)}</cite>
          </blockquote>

          <div class="era-cards reveal" role="group" aria-label="${esc(era.title)} 档案卡">
            ${era.cards.map((c, i) => `<button class="dossier-card" type="button" data-dossier="${era.id}:${i}" aria-label="打开档案：${esc(c.kind)} ${esc(c.name)}">
              <span class="card-top"><span class="card-kind">${esc(c.kind)}</span><span class="card-plus" aria-hidden="true">+</span></span>
              <strong class="card-name">${esc(c.name)}</strong>
              <span class="card-role">${esc(c.role)}</span>
              <span class="card-open">OPEN DOSSIER</span>
            </button>`).join('')}
          </div>

          <div class="era-albums reveal">
            <p class="section-label">ON THE SHELF · 代表唱片</p>
            ${era.albums.map((a) => `<div class="album-row">
              <span class="album-year">${esc(a.year)}</span>
              <div class="album-main"><strong>${esc(a.title)}</strong><span>${esc(a.artist)}</span><em>${esc(a.note)}</em></div>
            </div>`).join('')}
          </div>

          <div class="era-end reveal">
            <button class="era-play-btn" type="button" data-play-era="${era.id}">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
              把这一章放上唱机 <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
    </section>`;
  }).join('');

  root.querySelectorAll('[data-play-era]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = ERAS.findIndex((e) => e.id === btn.dataset.playEra);
      if (idx >= 0) selectEra(idx, { trackIndex: 0, autoplay: true });
    });
  });

  root.querySelectorAll('[data-dossier]').forEach((btn) => {
    btn.addEventListener('click', () => openDossier(btn.dataset.dossier));
  });
}

// ---------------------------------------------------------------------------
// DOM 引用
// ---------------------------------------------------------------------------

const els = {
  heroPlay: document.getElementById('hero-play'),
  heroPlayLabel: document.getElementById('hero-play-label'),
  consolePlay: document.getElementById('console-play'),
  consoleStatus: document.getElementById('console-status'),
  consoleTitle: document.getElementById('console-title'),
  consoleTrackId: document.getElementById('console-trackid'),
  consoleMeta: document.getElementById('console-meta'),
  trackPills: document.getElementById('track-pills'),
  rpmButtons: Array.from(document.querySelectorAll('.segmented [data-rpm]')),
  noiseToggle: document.getElementById('noise-toggle'),
  muteToggle: document.getElementById('mute-toggle'),
  volume: document.getElementById('volume'),
  mini: document.getElementById('mini-player'),
  miniDisc: document.getElementById('mini-disc'),
  miniKicker: document.getElementById('mini-kicker'),
  miniTitle: document.getElementById('mini-title'),
  miniRpm: document.getElementById('mini-rpm'),
  miniPrev: document.getElementById('mini-prev'),
  miniPlay: document.getElementById('mini-play'),
  miniNext: document.getElementById('mini-next'),
  miniEra: document.getElementById('mini-era'),
  miniMute: document.getElementById('mini-mute'),
  finalePlayLabel: document.getElementById('finale-play-label'),
  scope: document.getElementById('scope'),
  toast: document.getElementById('toast'),
  dialog: document.getElementById('dossier-dialog'),
  dKind: document.getElementById('dossier-kind'),
  dEra: document.getElementById('dossier-era'),
  dName: document.getElementById('dossier-name'),
  dRole: document.getElementById('dossier-role'),
  dBody: document.getElementById('dossier-body'),
  dCue: document.getElementById('dossier-cue'),
  dClose: document.getElementById('dossier-close'),
  dDone: document.getElementById('dossier-done')
};

// ---------------------------------------------------------------------------
// 基础 UI
// ---------------------------------------------------------------------------

function showToast(message) {
  if (!els.toast) return;
  els.toast.innerHTML = `<span class="toast-dot" aria-hidden="true"></span><span>${esc(message)}</span>`;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 2600);
}

function renderTrackPills() {
  const era = ERAS[app.eraIndex];
  els.trackPills.innerHTML = era.tracks.map((t, i) => `<button type="button" data-track="${i}" aria-label="音轨 ${esc(t.id)} ${esc(t.title)}" title="${esc(t.id)} · ${esc(t.title)}">${esc(t.id)}</button>`).join('');
  els.trackPills.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => selectTrack(Number(btn.dataset.track), { autoplay: true }));
  });
}

function syncUI(force = false) {
  const era = ERAS[app.eraIndex];
  const track = era.tracks[app.trackIndex];
  const rpmText = fmtRpm(app.rpm);

  document.body.dataset.playing = String(app.playing);
  document.body.dataset.muted = String(app.muted);
  document.body.dataset.audioEra = era.id;
  document.documentElement.style.setProperty('--spin-dur', app.rpm === 45 ? '1.333s' : '1.8s');

  // 播放状态与按钮
  els.consoleStatus.textContent = app.playing ? 'SPINNING · 正在播放' : app.hasPlayed ? 'CUED · 已暂停' : 'STANDBY · 等待落针';
  els.consolePlay.setAttribute('aria-label', app.playing ? '暂停' : '播放');
  els.heroPlay.setAttribute('aria-label', app.playing ? '暂停唱片' : app.hasPlayed ? '继续播放' : '落针聆听');
  els.heroPlayLabel.textContent = app.playing ? '暂停唱片' : app.hasPlayed ? '继续播放' : '落针聆听';
  els.finalePlayLabel.textContent = app.playing ? '暂停唱片' : app.hasPlayed ? '再放一次这张唱片' : '落针聆听';
  els.miniPlay.setAttribute('aria-label', app.playing ? '暂停' : '播放');

  // 当前唱片信息
  els.consoleTitle.textContent = track.title;
  els.consoleTrackId.textContent = `${track.id} · ${rpmText}`;
  els.consoleMeta.textContent = `${track.year} · ${track.mode} · ${track.rhythm}`;
  els.miniKicker.textContent = `${era.num} ${era.title} · ${track.id} · ${track.leadLabel}`;
  els.miniTitle.textContent = track.title;
  els.miniRpm.textContent = `${rpmText} RPM`;
  els.mini.classList.toggle('is-playing', app.playing);

  // 转速
  els.rpmButtons.forEach((btn) => {
    const on = Math.abs(Number(btn.dataset.rpm) - app.rpm) < 0.1;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });

  // 音轨
  els.trackPills.querySelectorAll('button').forEach((btn, i) => {
    const on = i === app.trackIndex;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });

  // 底噪 / 静音 / 音量
  els.noiseToggle.classList.toggle('is-on', app.noise);
  els.noiseToggle.setAttribute('aria-pressed', String(app.noise));
  els.noiseToggle.title = `黑胶底噪：${app.noise ? '开' : '关'}`;
  els.muteToggle.classList.toggle('is-on', app.muted);
  els.muteToggle.setAttribute('aria-pressed', String(app.muted));
  els.muteToggle.setAttribute('aria-label', app.muted ? '取消静音' : '静音');
  els.muteToggle.title = app.muted ? '取消静音' : '静音';
  els.miniMute.classList.toggle('is-on', app.muted);
  els.miniMute.setAttribute('aria-label', app.muted ? '取消静音' : '静音');
  els.miniMute.title = app.muted ? '取消静音' : '静音';
  els.volume.value = String(Math.round(app.volume * 100));
  els.volume.setAttribute('aria-valuetext', `${Math.round(app.volume * 100)}%`);

  // 唱片架
  document.querySelectorAll('[data-era-card]').forEach((card) => {
    const on = card.dataset.eraCard === era.id;
    card.classList.toggle('is-active', on);
    card.classList.toggle('is-playing', on && app.playing);
    const badge = card.querySelector('[data-badge-text]');
    if (badge) badge.textContent = on && app.playing ? 'NOW SPINNING' : 'ON PLATTER';
  });

  // 章节
  document.querySelectorAll('.era').forEach((sec) => {
    const on = sec.dataset.era === era.id;
    sec.classList.toggle('is-loaded', on);
    sec.classList.toggle('is-spinning', on && app.playing);
  });
  document.querySelectorAll('.rail-node').forEach((n) => n.classList.toggle('is-loaded', n.dataset.goto === era.id));

  // 迷你唱片标签（仅在年代 / 音轨 / 转速改变时重绘）
  const key = `${era.id}:${track.id}:${rpmText}`;
  if (force || key !== app._uiKey) {
    app._uiKey = key;
    els.miniDisc.innerHTML = labelSVG(era, track, rpmText);
  }

  els.scope.setAttribute('aria-label', app.playing ? `实时音频输出波形：${era.title} ${track.title}` : '实时音频输出波形与频谱，等待落针');
}

// ---------------------------------------------------------------------------
// 播放控制
// ---------------------------------------------------------------------------

async function startPlayback({ delay = CUE_DELAY, fromStart = false } = {}) {
  const token = ++playToken;
  try {
    await engine.ensure();
    if (token !== playToken) return;
    const era = ERAS[app.eraIndex];
    const track = era.tracks[app.trackIndex];
    engine.setSpeed(app.rpm);
    engine.setVolume(app.volume);
    engine.setMuted(app.muted);
    engine.setNoise(app.noise);
    if (app.playing) engine.restart({ delay });
    else await engine.play({ delay, fromStart });
    app.playing = true;
    app.hasPlayed = true;
    turntable.setSpeed(app.rpm);
    turntable.setMotor(true);
    turntable.cue(app.trackIndex);
    syncUI();
  } catch (err) {
    app.playing = false;
    syncUI();
    showToast(`无法启动音频：${err && err.message ? err.message : '未知错误'}`);
  }
}

function pausePlayback({ parkArm = true } = {}) {
  if (!app.playing) return;
  playToken++;
  engine.pause();
  app.playing = false;
  turntable.setMotor(false);
  if (parkArm) turntable.park();
  syncUI();
}

async function togglePlay() {
  if (app.playing) {
    pausePlayback({ parkArm: true });
    return;
  }
  await startPlayback({ delay: CUE_DELAY, fromStart: false });
}

async function selectEra(index, { trackIndex = 0, autoplay = true } = {}) {
  const era = ERAS[index];
  if (!era) return;
  app.eraIndex = index;
  app.trackIndex = clampInt(trackIndex, 0, era.tracks.length - 1);
  const track = era.tracks[app.trackIndex];
  engine.setProgram(era, track);
  turntable.setRecord(era, track, app.trackIndex, app.rpm);
  renderTrackPills();
  syncUI();
  if (autoplay) {
    await startPlayback({ delay: CUE_DELAY, fromStart: true });
    showToast(`落针 · ${era.years} ${era.title} — ${track.id}《${track.title}》`);
  } else {
    showToast(`已换碟 · ${era.years} ${era.title} — ${track.id}《${track.title}》`);
  }
}

async function selectTrack(index, { autoplay = true } = {}) {
  const era = ERAS[app.eraIndex];
  app.trackIndex = clampInt(index, 0, era.tracks.length - 1);
  const track = era.tracks[app.trackIndex];
  engine.setProgram(era, track);
  turntable.setRecord(era, track, app.trackIndex, app.rpm);
  syncUI();
  if (autoplay) {
    await startPlayback({ delay: CUE_DELAY, fromStart: true });
    showToast(`落针 · ${era.title} ${track.id}《${track.title}》`);
  } else {
    showToast(`已选音轨 · ${track.id}《${track.title}》`);
  }
}

function stepTrack(dir) {
  const era = ERAS[app.eraIndex];
  const next = (app.trackIndex + dir + era.tracks.length) % era.tracks.length;
  selectTrack(next, { autoplay: app.playing });
}

function stepEra(dir = 1) {
  const next = (app.eraIndex + dir + ERAS.length) % ERAS.length;
  selectEra(next, { trackIndex: 0, autoplay: app.playing });
}

function setRpm(rpm) {
  const val = Number(rpm);
  const normalized = Math.abs(val - 45) < 0.1 ? 45 : Math.abs(val - BASE_RPM) < 0.1 ? BASE_RPM : null;
  if (normalized === null) return;
  if (Math.abs(app.rpm - normalized) < 0.05) return;
  app.rpm = normalized;
  engine.setSpeed(app.rpm);
  turntable.setSpeed(app.rpm);
  syncUI();
  showToast(app.rpm === 45 ? '转速 · 45 RPM（速度与音高 +35%）' : '转速 · 33⅓ RPM（标准转速）');
}

function toggleMute() {
  app.muted = !app.muted;
  engine.setMuted(app.muted);
  syncUI();
  showToast(app.muted ? '已静音 · 唱针仍在沟槽里' : '取消静音');
}

function toggleNoise() {
  app.noise = !app.noise;
  engine.setNoise(app.noise);
  syncUI();
  showToast(app.noise ? '黑胶底噪 · 开' : '黑胶底噪 · 关');
}

function onVolumeInput() {
  app.volume = Math.max(0, Math.min(1, Number(els.volume.value) / 100));
  engine.setVolume(app.volume);
  els.volume.setAttribute('aria-valuetext', `${Math.round(app.volume * 100)}%`);
}

// ---------------------------------------------------------------------------
// 档案弹窗
// ---------------------------------------------------------------------------

function openDossier(key) {
  const [eraId, idxStr] = String(key).split(':');
  const era = ERAS.find((e) => e.id === eraId);
  const card = era && era.cards[Number(idxStr)];
  if (!card || !els.dialog) return;
  els.dKind.textContent = `${card.kind}档案 · ${KIND_EN[card.kind] || 'DOSSIER'}`;
  els.dEra.textContent = `${era.years} · ${era.title} / ${era.en}`;
  els.dName.textContent = card.name;
  els.dRole.textContent = card.role;
  els.dBody.textContent = card.body;
  els.dCue.textContent = card.cue;
  els.dialog.dataset.era = era.id;
  if (typeof els.dialog.showModal === 'function') {
    if (!els.dialog.open) els.dialog.showModal();
  } else {
    els.dialog.setAttribute('open', '');
  }
  document.documentElement.classList.add('modal-open');
  requestAnimationFrame(() => {
    try { els.dClose.focus({ preventScroll: true }); } catch (_) { /* 忽略 */ }
  });
}

function closeDossier() {
  if (!els.dialog) return;
  if (typeof els.dialog.close === 'function' && els.dialog.open) els.dialog.close();
  else els.dialog.removeAttribute('open');
  document.documentElement.classList.remove('modal-open');
}

// ---------------------------------------------------------------------------
// 初始化
// ---------------------------------------------------------------------------

function bindEvents() {
  document.querySelectorAll('.js-play').forEach((btn) => btn.addEventListener('click', togglePlay));
  document.querySelectorAll('.js-mute').forEach((btn) => btn.addEventListener('click', toggleMute));
  els.noiseToggle.addEventListener('click', toggleNoise);
  els.rpmButtons.forEach((btn) => btn.addEventListener('click', () => setRpm(btn.dataset.rpm)));
  els.volume.addEventListener('input', onVolumeInput);
  els.miniPrev.addEventListener('click', () => stepTrack(-1));
  els.miniNext.addEventListener('click', () => stepTrack(1));
  els.miniEra.addEventListener('click', () => stepEra(1));

  els.dClose.addEventListener('click', closeDossier);
  els.dDone.addEventListener('click', closeDossier);
  els.dialog.addEventListener('close', () => document.documentElement.classList.remove('modal-open'));
  els.dialog.addEventListener('click', (evt) => {
    if (evt.target === els.dialog) closeDossier();
  });

  window.addEventListener('keydown', (evt) => {
    if (els.dialog && els.dialog.open) return;
    const target = evt.target;
    const tag = target && target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) return;
    if (evt.code === 'Space') {
      if (tag === 'BUTTON' || tag === 'A') return;
      evt.preventDefault();
      togglePlay();
    } else if (evt.key === 'm' || evt.key === 'M') {
      toggleMute();
    } else if (['1', '2', '3', '4'].includes(evt.key)) {
      const idx = Number(evt.key) - 1;
      if (ERAS[idx]) selectEra(idx, { trackIndex: 0, autoplay: true });
    }
  });
}

function init() {
  renderCrate();
  renderChapters();
  renderTrackPills();

  // 引擎初始参数（尚未创建 AudioContext，仅记录，首次交互时应用）
  engine.setSpeed(app.rpm);
  engine.setVolume(app.volume);
  engine.setMuted(app.muted);
  engine.setNoise(app.noise);
  engine.setProgram(ERAS[0], ERAS[0].tracks[0]);

  turntable = new Turntable(document.getElementById('turntable-wrap'), {
    onSelectTrack: (i) => selectTrack(i, { autoplay: true }),
    onTogglePlay: () => togglePlay(),
    onArmDragStart: () => {
      if (app.playing) pausePlayback({ parkArm: false });
    },
    onArmDrop: (trackIndex) => {
      if (trackIndex === null) {
        if (app.playing) pausePlayback({ parkArm: true });
        return;
      }
      selectTrack(trackIndex, { autoplay: true });
    }
  });
  turntable.setRecord(ERAS[0], ERAS[0].tracks[0], 0, app.rpm);

  const visualizer = new ScopeVisualizer(els.scope, engine);
  bindEvents();
  syncUI(true);
  initScroll();

  // 供调试 / 自动检查读取（不参与界面逻辑）
  window.__groove = {
    app,
    engine,
    turntable,
    visualizer,
    selectEra,
    selectTrack,
    setRpm,
    togglePlay,
    pausePlayback,
    stepEra,
    getState: () => ({
      era: ERAS[app.eraIndex].id,
      track: ERAS[app.eraIndex].tracks[app.trackIndex].id,
      rpm: app.rpm,
      playing: app.playing,
      hasPlayed: app.hasPlayed,
      muted: app.muted,
      noise: app.noise,
      volume: app.volume,
      ctxState: engine.ctx ? engine.ctx.state : 'none',
      enginePlaying: engine.playing,
      step: engine._nextStep,
      armAngle: turntable.angle,
      motorSpeed: turntable.motorSpeed
    })
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
