import { DURATION, clamp, smooth, sceneAt, layoutFor } from './timeline.js';
import { renderCondense } from './scenes/condense.js';
import { renderFall } from './scenes/fall.js';
import { renderImpact } from './scenes/impact.js';
import { renderEndcard } from './scenes/endcard.js';
import { Soundscape } from './audio.js';
import { createUI } from './ui.js';

const canvas = document.querySelector('#scene');
const ctx = canvas.getContext('2d', { alpha: false });
const sound = new Soundscape();
const state = { time: 0, playing: true, speed: 1, aspect: '16:9', muted: true, portrait: false };
let layout;
let previousNow = null;

const painters = { condense: renderCondense, fall: renderFall, impact: renderImpact, endcard: renderEndcard };
const transitions = [
  { at: 4.5, before: 'condense', after: 'fall', lead: .19, tail: .22 },
  { at: 9, before: 'fall', after: 'impact', lead: .2, tail: .18 },
  { at: 13.5, before: 'impact', after: 'endcard', lead: .27, tail: .4 },
];

function paint(time) {
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.clearRect(0, 0, layout.w, layout.h);
  const transition = transitions.find(item => time >= item.at - item.lead && time <= item.at + item.tail);
  if (transition) {
    painters[transition.before](ctx, time, layout);
    ctx.globalAlpha = smooth(transition.at - transition.lead, transition.at + transition.tail, time);
    painters[transition.after](ctx, time, layout);
  } else painters[sceneAt(time)](ctx, time, layout);
  ctx.globalAlpha = 1;
}

const ui = createUI({
  onSeek: seek,
  onPlay: togglePlay,
  onSpeed: () => {
    const speeds = [.5, 1, 1.5];
    state.speed = speeds[(speeds.indexOf(state.speed) + 1) % speeds.length];
    ui.update(state.time, state.playing, state.speed);
  },
  onAspect: setAspectRatio,
  onMute: async () => {
    state.muted = !state.muted;
    ui.muted(state.muted);
    await sound.setEnabled(!state.muted);
  },
});

function seek(value) {
  state.time = clamp(Number(value) || 0, 0, DURATION);
  previousNow = null;
  sound.seek(state.time);
  paint(state.time);
  ui.update(state.time, state.playing, state.speed);
  return state.time;
}

function setPlaying(playing) {
  state.playing = Boolean(playing);
  if (state.playing && state.time >= DURATION) state.time = 0;
  previousNow = null;
  sound.seek(state.time);
  ui.update(state.time, state.playing, state.speed);
}

function togglePlay() { setPlaying(!state.playing); }

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * state.dpr);
  canvas.height = Math.round(height * state.dpr);
  layout = layoutFor(width, height, state.portrait);
  paint(state.time);
}

function setAspectRatio(aspect) {
  if (!['16:9', '9:16'].includes(aspect)) throw new TypeError("Aspect ratio must be '16:9' or '9:16'");
  state.aspect = aspect;
  state.portrait = aspect === '9:16';
  ui.aspect(aspect);
  resize();
  return aspect;
}

function setControlsVisible(visible) {
  document.body.classList.toggle('capture-mode', !visible);
  if (visible) document.body.classList.remove('controls-collapsed');
}

function frame(now) {
  if (previousNow !== null && state.playing) {
    const delta = Math.min((now - previousNow) / 1000, .25) * state.speed;
    state.time = clamp(state.time + delta, 0, DURATION);
    if (state.time >= DURATION) setPlaying(false);
    paint(state.time);
    ui.update(state.time, state.playing, state.speed);
  }
  previousNow = now;
  sound.update(state.time, state.playing);
  requestAnimationFrame(frame);
}

window.renderAtTime = t => {
  setPlaying(false);
  return seek(t);
};
window.setAspectRatio = setAspectRatio;
window.setControlsVisible = setControlsVisible;
window.getFilmState = () => ({ ...state, layout: { ...layout } });
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { previousNow = null; });

resize();
ui.muted(state.muted);
ui.update(state.time, state.playing, state.speed);
requestAnimationFrame(frame);
window.filmReady = true;
