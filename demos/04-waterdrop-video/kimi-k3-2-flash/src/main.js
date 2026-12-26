import { DURATION, clamp, smoothstep, makeLayout } from './timeline.js';
import { drawFilmFinish } from './visuals.js';
import { renderCondense } from './scenes/condense.js';
import { renderFall } from './scenes/fall.js';
import { renderImpact } from './scenes/impact.js';
import { renderEndcard } from './scenes/endcard.js';
import { SoundEngine } from './audio.js';
import { createUI } from './ui.js';

const canvas = document.getElementById('film');
const ctx = canvas.getContext('2d', { alpha: false });

const sound = new SoundEngine();
let aspect = window.innerWidth < window.innerHeight ? '9:16' : '16:9';
let currentTime = 0;
let playing = true;
let speed = 1;
let dirty = true;
let cssW = window.innerWidth;
let cssH = window.innerHeight;
let dpr = 1;
let lastFrameStamp = performance.now();

function resizeCanvas() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const targetRatio = aspect === '9:16' ? 9 / 16 : 16 / 9;
  const viewRatio = vw / vh;
  if (Math.abs(viewRatio - targetRatio) / targetRatio < 0.025) {
    cssW = vw;
    cssH = vh;
  } else if (viewRatio > targetRatio) {
    cssH = vh;
    cssW = Math.round(vh * targetRatio);
  } else {
    cssW = vw;
    cssH = Math.round(vw / targetRatio);
  }
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.style.left = `${Math.round((vw - cssW) / 2)}px`;
  canvas.style.top = `${Math.round((vh - cssH) / 2)}px`;
  canvas.style.right = 'auto';
  canvas.style.bottom = 'auto';
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  dirty = true;
}

function renderFrame(t) {
  const layout = makeLayout(cssW, cssH, aspect);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, cssW, cssH);

  if (t < 4.5) {
    renderCondense(ctx, t, layout);
  } else if (t < 9) {
    renderFall(ctx, t, layout);
  } else if (t < 13.5) {
    renderImpact(ctx, t, layout);
  } else {
    // Cross-dissolve from lake into ivory paper while ripple rings geometricize.
    if (t < 14.2) {
      renderImpact(ctx, 13.499, layout);
      renderEndcard(ctx, t, layout, smoothstep(13.5, 14.2, t));
    } else {
      renderEndcard(ctx, t, layout, 1);
    }
  }

  const endFactor = smoothstep(13.5, 14.3, t);
  drawFilmFinish(ctx, cssW, cssH, t, 0.26 * (1 - endFactor) + 0.035 * endFactor);
}

const ui = createUI({
  getTime: () => currentTime,
  togglePlay() {
    sound.ensure();
    if (currentTime >= DURATION - 0.001) {
      currentTime = 0;
      sound.seek(0);
    }
    playing = !playing;
    lastFrameStamp = performance.now();
    dirty = true;
  },
  seek(t) {
    currentTime = clamp(t, 0, DURATION);
    sound.ensure();
    sound.seek(currentTime);
    lastFrameStamp = performance.now();
    dirty = true;
    renderFrame(currentTime);
    ui.update({ time: currentTime, playing, speed, aspect, muted: sound.muted });
  },
  setSpeed(value) {
    speed = value;
    dirty = true;
  },
  setAspect(value) {
    setAspectRatio(value);
  },
  toggleMute() {
    sound.ensure();
    sound.setMuted(!sound.muted);
    dirty = true;
  },
});

function setAspectRatio(value) {
  if (value !== '16:9' && value !== '9:16') return;
  aspect = value;
  resizeCanvas();
  ui.setAspectUI(aspect);
  renderFrame(currentTime);
}

window.addEventListener('resize', () => {
  resizeCanvas();
  renderFrame(currentTime);
});

window.renderAtTime = function renderAtTime(tSeconds) {
  const value = Number(tSeconds);
  currentTime = Number.isFinite(value) ? clamp(value, 0, DURATION) : 0;
  playing = false;
  sound.seek(currentTime);
  sound.update(currentTime, false, speed);
  renderFrame(currentTime);
  ui.update({ time: currentTime, playing, speed, aspect, muted: sound.muted });
};

window.setAspectRatio = setAspectRatio;
window.setControlsVisible = function setControlsVisible(visible) {
  ui.setControlsVisible(visible);
};

function tick(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastFrameStamp) / 1000));
  lastFrameStamp = now;
  if (playing) {
    currentTime = Math.min(DURATION, currentTime + dt * speed);
    if (currentTime >= DURATION) playing = false;
    sound.update(currentTime, playing, speed);
    renderFrame(currentTime);
    dirty = false;
  } else if (dirty) {
    renderFrame(currentTime);
    dirty = false;
  }
  ui.update({ time: currentTime, playing, speed, aspect, muted: sound.muted });
  requestAnimationFrame(tick);
}

// Unlock audio on first deliberate pointer gesture anywhere on stage.
document.getElementById('stage').addEventListener('pointerdown', () => sound.ensure(), { once: true });

resizeCanvas();
renderFrame(currentTime);
requestAnimationFrame(tick);
