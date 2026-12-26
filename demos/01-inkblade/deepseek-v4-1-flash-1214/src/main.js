// 启动入口：装配渲染、音频、界面、输入与游戏循环
import { Renderer } from './renderer.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Game } from './game.js';

const canvas = document.getElementById('stage');
const renderer = new Renderer(canvas);
const audio = new AudioEngine();
const ui = new UI();
const game = new Game({ renderer, audio, ui });
const input = new Input(canvas, (action, e) => game.onAction(action, e));
game.input = input;

ui.bind({
  start: () => game.startRun(),
  retry: () => game.restartLevel(),
  title: () => game.returnToTitle(),
  replay: () => game.startRun(),
  mute: () => game.onAction('mute'),
});

// 首次交互解锁 AudioContext
window.addEventListener('pointerdown', () => { audio.unlock(); }, { passive: true });
window.addEventListener('keydown', () => { audio.unlock(); }, { passive: true });

window.addEventListener('resize', () => {
  renderer.resize();
  game.onResize();
});

// 测试 / 自检钩子（不影响正常游玩）
window.__INKBLADE__ = { game, renderer, audio, ui, input };

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (!Number.isFinite(dt) || dt < 0) dt = 0;
  const rawDt = Math.min(dt, 0.25);
  game.update(rawDt);
  renderer.render(game, Math.min(rawDt, 0.1));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
