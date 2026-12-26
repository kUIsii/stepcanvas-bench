import { DURATION, clamp, smoothstep } from './timeline.js';
import { drawCondense } from './scenes/condense.js';
import { drawFall } from './scenes/fall.js';
import { drawImpact } from './scenes/impact.js';
import { drawEndcard } from './scenes/endcard.js';
import { FilmAudio } from './audio.js';
import { FilmUI } from './ui.js';

const canvas = document.querySelector('#film');
const stage = document.querySelector('#stage');
const context = canvas.getContext('2d', { alpha: false, desynchronized: true });
const audio = new FilmAudio();

const state = {
  time: 0,
  aspect: window.innerWidth < window.innerHeight ? '9:16' : '16:9',
  playing: false,
  speed: 1,
  muted: false,
  cssWidth: 1280,
  cssHeight: 720,
  dpr: 1,
};

let resumeAfterScrub = false;
let lastFrame = performance.now();

function drawScene(name, time) {
  if (name === 'condense') drawCondense(context, state.cssWidth, state.cssHeight, time, state.aspect);
  else if (name === 'fall') drawFall(context, state.cssWidth, state.cssHeight, time, state.aspect);
  else if (name === 'impact') drawImpact(context, state.cssWidth, state.cssHeight, time, state.aspect);
  else drawEndcard(context, state.cssWidth, state.cssHeight, time, state.aspect);
}

function render(time) {
  const t = clamp(time, 0, DURATION);
  context.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
  context.clearRect(0, 0, state.cssWidth, state.cssHeight);

  if (t < 4.5) {
    drawScene('condense', t);
  } else if (t < 9) {
    drawScene('fall', t);
  } else if (t < 13.5) {
    drawScene('impact', t);
  } else if (t < 13.92) {
    drawScene('impact', 13.499);
    context.save();
    context.globalAlpha = smoothstep(13.5, 13.92, t);
    drawScene('endcard', t);
    context.restore();
  } else {
    drawScene('endcard', t);
  }
}

function resize() {
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  const ratio = state.aspect === '9:16' ? 9 / 16 : 16 / 9;
  let width = viewportW;
  let height = width / ratio;
  if (height > viewportH) {
    height = viewportH;
    width = height * ratio;
  }
  stage.style.width = `${width}px`;
  stage.style.height = `${height}px`;
  stage.dataset.aspect = state.aspect;
  state.cssWidth = width;
  state.cssHeight = height;
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(width * state.dpr));
  canvas.height = Math.max(1, Math.round(height * state.dpr));
  render(state.time);
}

function setTime(time) {
  state.time = clamp(time, 0, DURATION);
  render(state.time);
  ui.setTime(state.time);
  audio.seek(state.time);
}

function play() {
  if (state.time >= DURATION - 0.001) state.time = 0;
  state.playing = true;
  ui.setPlaying(true);
  audio.start(state.time);
}

function pause() {
  state.playing = false;
  ui.setPlaying(false);
  audio.pause();
}

function togglePlay() {
  if (state.playing) pause();
  else play();
}

function setAspectRatio(aspect) {
  if (aspect !== '16:9' && aspect !== '9:16') return;
  state.aspect = aspect;
  ui.setAspect(aspect);
  resize();
}

function setControlsVisible(visible) {
  ui.setControlsVisible(Boolean(visible));
}

const ui = new FilmUI({
  onTogglePlay: togglePlay,
  onSeek: (time) => setTime(time),
  onScrubStart: () => {
    resumeAfterScrub = state.playing;
    if (state.playing) pause();
  },
  onScrubEnd: () => {
    if (resumeAfterScrub) play();
    resumeAfterScrub = false;
  },
  onSpeed: (speed) => {
    state.speed = [0.5, 1, 1.5].includes(speed) ? speed : 1;
    ui.speed.value = String(state.speed);
  },
  onToggleAspect: () => setAspectRatio(state.aspect === '16:9' ? '9:16' : '16:9'),
  onToggleMute: () => {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    ui.setMuted(state.muted);
  },
  onNudge: (delta) => setTime(state.time + delta),
});

function renderAtTime(tSeconds) {
  pause();
  setTime(Number(tSeconds) || 0);
  return state.time;
}

function tick(now) {
  const delta = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (state.playing) {
    state.time = clamp(state.time + delta * state.speed, 0, DURATION);
    render(state.time);
    ui.setTime(state.time);
    audio.update(state.time);
    if (state.time >= DURATION) pause();
  }
  requestAnimationFrame(tick);
}

window.addEventListener('resize', resize);
window.renderAtTime = renderAtTime;
window.setAspectRatio = setAspectRatio;
window.setControlsVisible = setControlsVisible;
window.__dewb = {
  duration: DURATION,
  renderAtTime,
  setAspectRatio,
  setControlsVisible,
  getState: () => ({ ...state }),
};

ui.setAspect(state.aspect);
ui.setMuted(state.muted);
ui.setPlaying(false);
ui.setTime(0);
resize();
renderAtTime(0);
window.__dewbReady = true;
requestAnimationFrame(tick);
