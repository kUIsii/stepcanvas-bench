/* ------------------------------------------------------------------
 * 露生 DEWBORN — playback chrome controller
 * ------------------------------------------------------------------ */
import { DURATION, ACTS, clamp } from './timeline.js';

export function formatTime(sec) {
  let cs = Math.round(clamp(Number(sec) || 0, 0, DURATION) * 100);
  if (cs > 1800) cs = 1800;
  const m = Math.floor(cs / 6000);
  const s = Math.floor(cs / 100) % 60;
  const c = cs % 100;
  const p = (n) => String(n).padStart(2, '0');
  return `${p(m)}:${p(s)}.${p(c)}`;
}

function actIndexAt(t) {
  for (let i = 0; i < ACTS.length; i++) {
    if (t < ACTS[i].end || i === ACTS.length - 1) return i;
  }
  return ACTS.length - 1;
}

export function initUI({ app, state, actions }) {
  const $ = (sel) => document.querySelector(sel);
  const controls = $('#controls');
  const controlsToggle = $('#controls-toggle');
  const playBtn = $('#play-btn');
  const scrubber = $('#scrubber');
  const scrubWrap = $('#scrub-wrap');
  const scrubTip = $('#scrub-tip');
  const timeCurrent = $('#time-current');
  const chapterBtns = Array.from(document.querySelectorAll('.chapter-btn'));
  const speedBtns = Array.from(document.querySelectorAll('.speed-btn, .speed-group .seg-btn'));
  const aspectBtns = Array.from(document.querySelectorAll('.aspect-group .seg-btn'));
  const muteBtn = $('#mute-btn');

  let lastText = '';
  let lastProgress = '';
  let lastAct = -1;
  let lastPlaying = null;
  let dragging = false;
  let wasPlaying = false;

  /* ------------------------- state -> DOM ------------------------- */
  function syncTime(t) {
    const text = formatTime(t);
    if (text !== lastText) {
      lastText = text;
      timeCurrent.textContent = text;
      scrubber.setAttribute('aria-valuetext', text);
    }
    if (!dragging) {
      const val = String(Math.round(clamp(t, 0, DURATION) * 100) / 100);
      if (scrubber.value !== val) scrubber.value = val;
    }
    const pct = `${(clamp(t / DURATION, 0, 1) * 100).toFixed(3)}%`;
    if (pct !== lastProgress) {
      lastProgress = pct;
      controls.style.setProperty('--progress', pct);
    }
    const act = actIndexAt(clamp(t, 0, DURATION));
    if (act !== lastAct) {
      lastAct = act;
      chapterBtns.forEach((btn, i) => {
        const on = i === act;
        btn.classList.toggle('is-active', on);
        if (on) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
      });
    }
  }

  function syncPlayback() {
    const playing = !!state.playing;
    if (playing === lastPlaying) return;
    lastPlaying = playing;
    playBtn.classList.toggle('is-playing', playing);
    const atEnd = state.time >= DURATION - 0.02;
    const label = playing ? '暂停' : atEnd ? '重播' : '播放';
    playBtn.setAttribute('aria-label', label);
    playBtn.title = playing ? '暂停（Space）' : `${label}（Space）`;
  }

  function syncSpeed() {
    speedBtns.forEach((btn) => {
      const on = Math.abs(parseFloat(btn.dataset.speed) - state.speed) < 0.001;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
  }

  function syncAspect() {
    aspectBtns.forEach((btn) => {
      const on = btn.dataset.aspect === state.aspect;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    const stage = $('#stage');
    if (stage) stage.dataset.aspect = state.aspect;
  }

  function syncMute() {
    const muted = !!state.muted;
    muteBtn.classList.toggle('is-muted', muted);
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.setAttribute('aria-label', muted ? '取消静音' : '静音');
    muteBtn.title = muted ? '取消静音（M）' : '静音（M）';
  }

  function syncControlsVisibility() {
    const visible = !!state.controlsVisible;
    app.classList.toggle('controls-hidden', !visible);
    controls.setAttribute('aria-hidden', String(!visible));
    controls.inert = !visible;
    controlsToggle.tabIndex = visible ? 0 : -1;
    controlsToggle.setAttribute('aria-hidden', String(!visible));
  }

  function syncAll() {
    syncTime(state.time);
    syncPlayback();
    syncSpeed();
    syncAspect();
    syncMute();
    syncControlsVisibility();
  }

  /* ---------------------------- events ---------------------------- */
  playBtn.addEventListener('click', () => actions.togglePlay());

  chapterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.act, 10);
      if (Number.isFinite(idx)) actions.jumpToAct(idx);
    });
  });

  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => actions.setSpeed(parseFloat(btn.dataset.speed)));
  });

  aspectBtns.forEach((btn) => {
    btn.addEventListener('click', () => actions.setAspectRatio(btn.dataset.aspect));
  });

  muteBtn.addEventListener('click', () => actions.toggleMuted());
  controlsToggle.addEventListener('click', () => actions.setControlsVisible(false));

  // When chrome is collapsed, a click on the film brings it back (H also works).
  const film = $('#film');
  if (film) {
    film.addEventListener('click', () => {
      if (!state.controlsVisible) actions.setControlsVisible(true);
    });
  }

  /* scrubber + tooltip */
  function updateTip(clientX) {
    const rect = scrubWrap.getBoundingClientRect();
    const pad = 6;
    const usable = Math.max(1, rect.width - pad * 2);
    const ratio = clamp((clientX - rect.left - pad) / usable, 0, 1);
    const t = ratio * DURATION;
    const act = ACTS[actIndexAt(t)];
    scrubTip.textContent = `${formatTime(t)} · ${act.zh}`;
    const x = pad + ratio * usable;
    scrubTip.style.left = `${clamp(x, 42, rect.width - 42)}px`;
  }

  scrubWrap.addEventListener('pointermove', (e) => updateTip(e.clientX));
  scrubWrap.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    updateTip(e.clientX);
  });

  scrubber.addEventListener('pointerdown', () => {
    dragging = true;
    wasPlaying = !!state.playing;
    scrubWrap.classList.add('is-scrubbing');
    actions.pauseForScrub();
  });

  scrubber.addEventListener('input', () => {
    const t = parseFloat(scrubber.value);
    actions.seek(Number.isFinite(t) ? t : 0);
    if (dragging) updateTipFromValue(t);
  });

  function updateTipFromValue(t) {
    const rect = scrubWrap.getBoundingClientRect();
    const pad = 6;
    const usable = Math.max(1, rect.width - pad * 2);
    const ratio = clamp(t / DURATION, 0, 1);
    const act = ACTS[actIndexAt(t)];
    scrubTip.textContent = `${formatTime(t)} · ${act.zh}`;
    scrubTip.style.left = `${clamp(pad + ratio * usable, 42, rect.width - 42)}px`;
  }

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    scrubWrap.classList.remove('is-scrubbing');
    if (wasPlaying && state.time < DURATION - 0.02) actions.resumeAfterScrub();
    wasPlaying = false;
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', endDrag);

  /* keyboard */
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    actions.unlockAudio();
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) actions.togglePlay();
      return;
    }
    if (e.code === 'KeyM') {
      if (!e.repeat) actions.toggleMuted();
      return;
    }
    if (e.code === 'KeyH') {
      if (!e.repeat) actions.setControlsVisible(!state.controlsVisible);
      return;
    }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      const step = e.shiftKey ? 0.1 : 0.5;
      actions.seek(state.time + (e.code === 'ArrowRight' ? step : -step));
      return;
    }
    if (e.code === 'Home') {
      e.preventDefault();
      actions.seek(0);
      return;
    }
    if (e.code === 'End') {
      e.preventDefault();
      actions.seek(DURATION);
      return;
    }
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4') {
      const idx = parseInt(e.code.slice(-1), 10) - 1;
      actions.jumpToAct(idx);
    }
  });

  window.addEventListener('pointerdown', () => actions.unlockAudio(), { passive: true });
  window.addEventListener('touchstart', () => actions.unlockAudio(), { passive: true });

  syncAll();

  return { syncAll, syncTime, syncPlayback, syncSpeed, syncAspect, syncMute, syncControlsVisibility };
}

export default { initUI, formatTime };
