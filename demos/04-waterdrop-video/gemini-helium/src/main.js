// Master deterministic Code2Video film engine for 「露生 / DEWBORN」.
// Exposes required export/automation APIs:
//   - window.renderAtTime(tSeconds)
//   - window.setAspectRatio('16:9' | '9:16')
//   - window.setControlsVisible(bool)

import { DURATION, clamp, lerp, smoothstep, getLayout, getFilmGrainCanvas } from './timeline.js';
import { renderCondense } from './scenes/condense.js';
import { renderFall } from './scenes/fall.js';
import { renderImpact } from './scenes/impact.js';
import { renderEndCard } from './scenes/endcard.js';
import { FilmAudio } from './audio.js';
import { createFilmUI } from './ui.js';

const canvas = document.getElementById('film-canvas');
const ctx = canvas.getContext('2d');
const filmFrame = document.getElementById('film-frame');

const state = {
  aspect: '16:9',
  currentTime: 0.0,
  isPlaying: true,
  playbackRate: 1.0,
  muted: false,
  controlsVisible: true,
  width: 1280,
  height: 720,
  dpr: 1,
  wasPlayingBeforeScrub: false,
  lastFrameMs: 0,
  rafId: null,
};

const audio = new FilmAudio();
let grainPattern = null;

function sizeStageAndCanvas() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const targetRatio = state.aspect === '9:16' ? 9 / 16 : 16 / 9;

  // Fit frame tightly inside viewport while preserving exact target aspect ratio
  let cssW = vw;
  let cssH = vw / targetRatio;
  if (cssH > vh) {
    cssH = vh;
    cssW = vh * targetRatio;
  }

  cssW = Math.max(160, Math.round(cssW));
  cssH = Math.max(160, Math.round(cssH));

  filmFrame.style.width = `${cssW}px`;
  filmFrame.style.height = `${cssH}px`;

  const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
  state.width = cssW;
  state.height = cssH;
  state.dpr = dpr;

  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
}

// Unified post-pass: whisper-light organic vignette & deterministic film grain
function drawCinemaFinish(L, t) {
  const w = L.w;
  const h = L.h;

  // Subtle photographic vignette — lighter on ivory End Card to preserve purity
  const endFade = smoothstep(13.5, 15.0, t);
  const vigAlpha = lerp(0.24, 0.055, endFade);
  const vg = ctx.createRadialGradient(w * 0.5, h * 0.48, L.unit * 0.36, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.62);
  vg.addColorStop(0.0, 'rgba(10, 22, 28, 0)');
  vg.addColorStop(0.68, `rgba(10, 24, 32, ${vigAlpha * 0.25})`);
  vg.addColorStop(1.0, `rgba(8, 20, 26, ${vigAlpha})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // Subtle deterministic film grain pattern shifted deterministically by frame step
  if (!grainPattern) {
    grainPattern = ctx.createPattern(getFilmGrainCanvas(), 'repeat');
  }
  if (grainPattern) {
    ctx.save();
    ctx.globalAlpha = lerp(0.032, 0.016, endFade);
    const frameStep = Math.floor(t * 24);
    const ox = (frameStep * 37) % 192;
    const oy = (frameStep * 61) % 192;
    ctx.translate(-ox, -oy);
    ctx.fillStyle = grainPattern;
    ctx.fillRect(ox, oy, w + 192, h + 192);
    ctx.restore();
  }
}

// Pure deterministic frame renderer: zero Math.random(), zero leftover state.
function renderFrame(tSeconds) {
  const t = clamp(Number.isFinite(tSeconds) ? tSeconds : 0, 0, DURATION);
  state.currentTime = t;

  const L = getLayout(state.aspect, state.width, state.height);

  // Hard reset transform, composite mode, shadow, and alpha every frame
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.clearRect(0, 0, L.w, L.h);

  // Exact 4-act timeline dispatch with seamless boundary continuity
  if (t < 4.5) {
    renderCondense(ctx, L, t);
  } else if (t < 9.0) {
    renderFall(ctx, L, t);
  } else if (t < 13.5) {
    renderImpact(ctx, L, t);
  } else {
    renderEndCard(ctx, L, t);
  }

  // Unified cinema finish (soft vignette + deterministic grain)
  drawCinemaFinish(L, t);

  ui.updateProgress(t);
}

const ui = createFilmUI({
  onTogglePlay() {
    audio.unlock();
    if (!state.isPlaying && state.currentTime >= DURATION - 0.01) {
      state.currentTime = 0;
      audio.triggerSeek(0);
    }
    state.isPlaying = !state.isPlaying;
    state.lastFrameMs = performance.now();
    ui.setPlaying(state.isPlaying);
    audio.sync(state.currentTime, state.isPlaying, state.playbackRate);
  },
  onCanvasClick() {
    audio.unlock();
    if (!state.isPlaying && state.currentTime >= DURATION - 0.01) {
      state.currentTime = 0;
      audio.triggerSeek(0);
    }
    state.isPlaying = !state.isPlaying;
    state.lastFrameMs = performance.now();
    ui.setPlaying(state.isPlaying);
    audio.sync(state.currentTime, state.isPlaying, state.playbackRate);
  },
  onScrubStart() {
    audio.unlock();
    state.wasPlayingBeforeScrub = state.isPlaying;
    state.isPlaying = false;
    ui.setPlaying(false);
    audio.sync(state.currentTime, false, state.playbackRate);
  },
  onScrubEnd() {
    if (state.wasPlayingBeforeScrub) {
      state.isPlaying = true;
      state.lastFrameMs = performance.now();
      ui.setPlaying(true);
      audio.sync(state.currentTime, true, state.playbackRate);
    }
  },
  onSeek(targetTime, keepPlaying) {
    audio.unlock();
    const clamped = clamp(Number(targetTime) || 0, 0, DURATION);
    audio.triggerSeek(clamped);
    renderFrame(clamped);
    if (keepPlaying) {
      state.isPlaying = true;
      state.lastFrameMs = performance.now();
      ui.setPlaying(true);
    }
    audio.sync(clamped, state.isPlaying, state.playbackRate);
  },
  onSpeedChange(spd) {
    state.playbackRate = spd;
    ui.setSpeed(spd);
  },
  onAspectChange(ar) {
    setAspectRatio(ar);
  },
  onToggleMute() {
    audio.unlock();
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    ui.setMuted(state.muted);
  },
});

function setAspectRatio(ar) {
  const next = ar === '9:16' ? '9:16' : '16:9';
  state.aspect = next;
  ui.setAspect(next);
  sizeStageAndCanvas();
  renderFrame(state.currentTime);
}

function setControlsVisible(visible) {
  state.controlsVisible = Boolean(visible);
  ui.setControlsVisible(state.controlsVisible);
}

function tick(nowMs) {
  if (state.isPlaying) {
    const dt = clamp((nowMs - state.lastFrameMs) / 1000, 0, 0.1);
    state.lastFrameMs = nowMs;
    const nextT = state.currentTime + dt * state.playbackRate;
    if (nextT >= DURATION) {
      renderFrame(DURATION);
      state.isPlaying = false;
      ui.setPlaying(false);
      audio.sync(DURATION, false, state.playbackRate);
    } else {
      renderFrame(nextT);
      audio.sync(nextT, true, state.playbackRate);
    }
  } else {
    state.lastFrameMs = nowMs;
  }
  state.rafId = requestAnimationFrame(tick);
}

// Public automation & Code2Video MP4 frame-export APIs
window.renderAtTime = (tSeconds) => {
  state.isPlaying = false;
  ui.setPlaying(false);
  audio.sync(clamp(Number(tSeconds) || 0, 0, DURATION), false, state.playbackRate);
  renderFrame(tSeconds);
};

window.setAspectRatio = (ar) => {
  setAspectRatio(ar);
};

window.setControlsVisible = (bool) => {
  setControlsVisible(bool);
};

window.getState = () => ({
  aspect: state.aspect,
  currentTime: state.currentTime,
  duration: DURATION,
  isPlaying: state.isPlaying,
  playbackRate: state.playbackRate,
  muted: state.muted,
  controlsVisible: state.controlsVisible,
  width: state.width,
  height: state.height,
});

window.addEventListener('resize', () => {
  sizeStageAndCanvas();
  renderFrame(state.currentTime);
});

// Boot cleanly
ui.setAspect(state.aspect);
ui.setSpeed(state.playbackRate);
ui.setMuted(state.muted);
ui.setPlaying(state.isPlaying);
ui.setControlsVisible(state.controlsVisible);
sizeStageAndCanvas();
renderFrame(0.0);
state.lastFrameMs = performance.now();
state.rafId = requestAnimationFrame(tick);
