/* ------------------------------------------------------------------
 * 露生 DEWBORN — 《一颗水滴的 18 秒旅程》
 * Deterministic 18s film renderer + playback controller.
 *
 * Public automation API:
 *   window.renderAtTime(seconds)         0 <= seconds <= 18, deterministic
 *   window.setAspectRatio('16:9'|'9:16') true re-composition
 *   window.setControlsVisible(boolean)   hide all chrome for frame export
 * ------------------------------------------------------------------ */
import { DURATION, ACTS, actAt, clamp, drawTopChrome, drawSubtitle } from './timeline.js';
import condense from './scenes/condense.js';
import fall from './scenes/fall.js';
import impact from './scenes/impact.js';
import endcard from './scenes/endcard.js';
import { FilmAudio } from './audio.js';
import { initUI } from './ui.js';

const app = document.getElementById('app');
const stage = document.getElementById('stage');
const canvas = document.getElementById('film');
const ctx = canvas.getContext('2d', { alpha: false });

const audio = new FilmAudio();

const state = {
  aspect: '16:9',
  time: 0,
  playing: true,
  ended: false,
  speed: 1,
  muted: false,
  controlsVisible: true,
};

let env = null;
let ui = null;
let rafId = 0;

const SCENES = { condense, fall, impact, endcard };

function logicalSize(aspect) {
  return aspect === '9:16' ? { W: 720, H: 1280 } : { W: 1280, H: 720 };
}

/* -------------------------- canvas & layers ----------------------- */
function rebuildEnv() {
  const { W, H } = logicalSize(state.aspect);
  const vw = Math.max(1, window.innerWidth || W);
  const vh = Math.max(1, window.innerHeight || H);
  const ratio = W / H;
  const viewRatio = vw / vh;
  let sw, sh;
  if (viewRatio > ratio) {
    sh = vh;
    sw = sh * ratio;
  } else {
    sw = vw;
    sh = sw / ratio;
  }
  stage.style.width = `${sw}px`;
  stage.style.height = `${sh}px`;
  stage.dataset.aspect = state.aspect;

  const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
  const pxW = Math.max(1, Math.round(sw * dpr));
  const pxH = Math.max(1, Math.round(sh * dpr));
  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }
  const pxScaleX = pxW / W;
  const pxScaleY = pxH / H;
  const layers = new Map();

  env = {
    W, H, aspect: state.aspect, pxW, pxH, pxScaleX, pxScaleY,
    canvas,
    makeLayer(key, width, height, drawFn) {
      if (layers.has(key)) return layers.get(key);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(width * pxScaleX));
      c.height = Math.max(1, Math.round(height * pxScaleY));
      const g = c.getContext('2d');
      g.scale(pxScaleX, pxScaleY);
      drawFn(g);
      layers.set(key, c);
      return c;
    },
    /** Cached transparent layer cropped to a logical rect; drawFn uses full-frame coords. */
    makeSubLayer(key, x, y, w, h, drawFn) {
      if (layers.has(key)) return layers.get(key);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * pxScaleX));
      c.height = Math.max(1, Math.round(h * pxScaleY));
      const g = c.getContext('2d');
      g.scale(pxScaleX, pxScaleY);
      g.translate(-x, -y);
      drawFn(g);
      const rec = { canvas: c, x, y, w, h };
      layers.set(key, rec);
      return rec;
    },
  };
}

function prepareEnv() {
  rebuildEnv();
  // Build every cached plate up front so scene entrances never hitch mid-film.
  for (const id of ['condense', 'fall', 'impact', 'endcard']) {
    const scene = SCENES[id];
    if (scene && typeof scene.warm === 'function') scene.warm(env);
  }
}

/* ----------------------------- renderer --------------------------- */
function draw(t) {
  if (!env) return;
  const { W, H, pxW, pxH } = env;
  ctx.setTransform(pxW / W, 0, 0, pxH / H, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#06151c';
  ctx.fillRect(0, 0, W, H);

  const time = clamp(t, 0, DURATION);
  if (time < ACTS[2].end) {
    const info = actAt(time);
    const scene = SCENES[info.id];
    if (info.id === 'fall') scene.render(ctx, env, info.local, time);
    else scene.render(ctx, env, time);
    drawTopChrome(ctx, env, info);
    drawSubtitle(ctx, env, info);
  } else {
    const local = time - ACTS[3].start;
    // Underneath the expanding paper wipe, the late ripples keep breathing.
    if (local < 0.84) SCENES.impact.render(ctx, env, time);
    SCENES.endcard.render(ctx, env, time);
  }
}

/* --------------------------- audio bridge ------------------------- */
function unlockAudio() {
  if (!audio.ready) {
    if (!audio.ensure()) return;
  }
  audio.resume();
  if (state.playing && !state.muted) audio.startAmbient();
}

/* ------------------------- playback actions ----------------------- */
function togglePlay() {
  if (state.playing) {
    state.playing = false;
    if (audio.ready) audio.stop();
  } else {
    if (state.time >= DURATION - 0.02) {
      state.time = 0;
      state.ended = false;
      if (audio.ready) audio.cancelTransients();
      draw(0);
      ui && ui.syncAll();
    }
    state.playing = true;
    unlockAudio();
    if (audio.ready) audio.startAmbient();
  }
  ui && ui.syncPlayback();
}

function pauseForScrub() {
  if (!state.playing) return;
  state.playing = false;
  if (audio.ready) audio.stop();
  ui && ui.syncPlayback();
}

function resumeAfterScrub() {
  if (state.playing || state.time >= DURATION - 0.02) return;
  state.playing = true;
  unlockAudio();
  if (audio.ready) audio.startAmbient();
  ui && ui.syncPlayback();
}

function seek(t) {
  const next = clamp(Number.isFinite(t) ? t : 0, 0, DURATION);
  state.time = next;
  state.ended = next >= DURATION - 1e-6;
  if (state.ended) {
    state.playing = false;
    if (audio.ready) audio.stop();
  } else if (audio.ready) {
    audio.cancelTransients();
  }
  draw(next);
  ui && ui.syncAll();
  return next;
}

function jumpToAct(index) {
  const act = ACTS[index];
  if (!act) return state.time;
  return seek(act.start);
}

function setSpeed(speed) {
  const allowed = [0.5, 1, 1.5];
  if (!allowed.some((v) => Math.abs(v - speed) < 1e-6)) return state.speed;
  state.speed = speed;
  ui && ui.syncSpeed();
  return state.speed;
}

function setMuted(muted) {
  state.muted = !!muted;
  audio.setMuted(state.muted);
  if (!state.muted && state.playing && audio.ready) audio.startAmbient();
  ui && ui.syncMute();
  return state.muted;
}

function toggleMuted() {
  return setMuted(!state.muted);
}

function setAspectRatio(aspect) {
  if (aspect !== '16:9' && aspect !== '9:16') return state.aspect;
  if (aspect === state.aspect && env) {
    draw(state.time);
    return state.aspect;
  }
  state.aspect = aspect;
  prepareEnv();
  draw(state.time);
  ui && ui.syncAspect();
  return state.aspect;
}

function setControlsVisible(visible) {
  state.controlsVisible = !!visible;
  app.classList.toggle('controls-hidden', !state.controlsVisible);
  const controls = document.getElementById('controls');
  const toggle = document.getElementById('controls-toggle');
  if (controls) {
    controls.setAttribute('aria-hidden', String(!state.controlsVisible));
    controls.inert = !state.controlsVisible;
  }
  if (toggle) {
    toggle.setAttribute('aria-hidden', String(!state.controlsVisible));
    toggle.tabIndex = state.controlsVisible ? 0 : -1;
  }
  return state.controlsVisible;
}

/** Deterministic frame renderer. Pauses playback and freezes this exact frame. */
function renderAtTime(seconds) {
  const n = Number(seconds);
  const t = clamp(Number.isFinite(n) ? n : 0, 0, DURATION);
  if (state.playing) {
    state.playing = false;
    if (audio.ready) audio.stop();
  } else if (audio.ready) {
    audio.cancelTransients();
  }
  state.time = t;
  state.ended = t >= DURATION - 1e-6;
  draw(t);
  ui && ui.syncAll();
  return t;
}

/* ------------------------------- UI ------------------------------- */
ui = initUI({
  app,
  state,
  actions: {
    togglePlay,
    pauseForScrub,
    resumeAfterScrub,
    seek,
    jumpToAct,
    setSpeed,
    setAspectRatio,
    toggleMuted,
    setControlsVisible,
    unlockAudio,
  },
});

/* --------------------------- public API --------------------------- */
window.renderAtTime = renderAtTime;
window.setAspectRatio = setAspectRatio;
window.setControlsVisible = setControlsVisible;
window.dewbornFilm = { state, DURATION, ACTS, renderAtTime, setAspectRatio, setControlsVisible, getEnv: () => env, getAudio: () => audio, ctx };

/* ---------------------------- main loop --------------------------- */
prepareEnv();
draw(0);
ui.syncAll();

let lastNow = 0;
let lastUiSync = 0;
function tick(now) {
  rafId = requestAnimationFrame(tick);
  if (!lastNow) {
    lastNow = now;
    lastUiSync = now;
    return;
  }
  const dt = Math.min(0.2, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  if (!state.playing) return;

  const prev = state.time;
  let next = prev + dt * state.speed;
  let ended = false;
  if (next >= DURATION) {
    next = DURATION;
    ended = true;
  }
  state.time = next;
  audio.handleRange(prev, next);
  if (ended) {
    state.playing = false;
    state.ended = true;
    if (audio.ready) audio.stop();
    ui.syncPlayback();
  }
  draw(next);
  // Throttle chrome repaints (timecode / slider) to ~12 Hz; the film itself
  // still renders at display refresh rate.
  if (ended || now - lastUiSync >= 60) {
    lastUiSync = now;
    ui.syncTime(next);
  }
}
rafId = requestAnimationFrame(tick);

function handleResize() {
  prepareEnv();
  draw(state.time);
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', handleResize);

// Pause wall-clock integration when the tab is hidden (no time jump on return).
document.addEventListener('visibilitychange', () => {
  if (document.hidden) lastNow = 0;
});
