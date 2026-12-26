import { DURATION, CHAPTERS, sceneAt } from './timeline.js';

const timecode = time => {
  const safe = Math.max(0, Math.min(DURATION, time));
  const seconds = Math.floor(safe);
  const fraction = Math.floor((safe - seconds) * 100 + .00001);
  return `00:${String(seconds).padStart(2, '0')}.${String(fraction).padStart(2, '0')}`;
};

export function createUI({ onSeek, onPlay, onSpeed, onAspect, onMute }) {
  const $ = selector => document.querySelector(selector);
  const seek = $('#seek');
  const elapsed = $('#elapsed');
  const play = $('#play');
  const playIcon = $('#play-icon');
  const chapters = [...document.querySelectorAll('.chapter')];
  const aspects = [...document.querySelectorAll('.aspect')];

  seek.addEventListener('input', () => onSeek(Number(seek.value)));
  play.addEventListener('click', onPlay);
  $('#mute').addEventListener('click', onMute);
  $('#speed').addEventListener('click', onSpeed);
  chapters.forEach(button => button.addEventListener('click', () => onSeek(Number(button.dataset.time))));
  aspects.forEach(button => button.addEventListener('click', () => onAspect(button.dataset.aspect)));
  $('.identity').addEventListener('click', event => { event.preventDefault(); onSeek(0); });
  $('#collapse-controls').addEventListener('click', () => document.body.classList.add('controls-collapsed'));
  $('#show-controls').addEventListener('click', () => document.body.classList.remove('controls-collapsed'));
  document.addEventListener('keydown', event => {
    if (event.code === 'Space' && !['INPUT', 'BUTTON'].includes(document.activeElement.tagName)) {
      event.preventDefault();
      onPlay();
    }
  });

  return {
    update(t, playing, speed) {
      if (document.activeElement !== seek) seek.value = t;
      seek.style.setProperty('--progress', `${t / DURATION * 100}%`);
      elapsed.textContent = timecode(t);
      play.setAttribute('aria-label', playing ? '暂停' : '播放');
      playIcon.innerHTML = playing
        ? '<path d="M6 4h3v12H6zm5 0h3v12h-3z" fill="currentColor"/>'
        : '<path d="m7 4 9 6-9 6V4Z" fill="currentColor"/>';
      $('#speed').textContent = `${speed}×`;
      const scene = sceneAt(t);
      document.body.dataset.scene = scene;
      const chapterIndex = CHAPTERS.filter(chapter => t >= chapter).length - 1;
      chapters.forEach((button, index) => {
        button.classList.toggle('active', index === chapterIndex);
        button.setAttribute('aria-current', index === chapterIndex ? 'true' : 'false');
      });
    },
    aspect(aspect) {
      document.body.classList.toggle('portrait', aspect === '9:16');
      aspects.forEach(button => {
        const active = button.dataset.aspect === aspect;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
    },
    muted(muted) {
      const button = $('#mute');
      button.setAttribute('aria-pressed', String(muted));
      button.setAttribute('aria-label', muted ? '开启声音' : '静音');
      $('.sound-off').style.display = muted ? '' : 'none';
      $('.sound-on').style.display = muted ? 'none' : '';
    },
  };
}
