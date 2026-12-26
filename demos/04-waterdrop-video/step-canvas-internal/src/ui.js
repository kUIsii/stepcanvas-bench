import { CHAPTERS, DURATION, chapterAt, clamp, formatTime } from './timeline.js';

export class FilmUI {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.controls = document.querySelector('#controls');
    this.showControls = document.querySelector('#showControls');
    this.play = document.querySelector('#play');
    this.seek = document.querySelector('#seek');
    this.currentTime = document.querySelector('#currentTime');
    this.speed = document.querySelector('#speed');
    this.aspect = document.querySelector('#aspect');
    this.mute = document.querySelector('#mute');
    this.collapse = document.querySelector('#collapse');
    this.chapterButtons = [...document.querySelectorAll('.chapters button')];
    this.scrubbing = false;
    this.bind();
  }

  bind() {
    this.play.addEventListener('click', () => this.callbacks.onTogglePlay());
    this.seek.addEventListener('pointerdown', () => {
      this.scrubbing = true;
      this.callbacks.onScrubStart();
    });
    this.seek.addEventListener('input', () => {
      this.callbacks.onSeek(Number(this.seek.value));
    });
    const finishScrub = () => {
      if (!this.scrubbing) return;
      this.scrubbing = false;
      this.callbacks.onScrubEnd();
    };
    window.addEventListener('pointerup', finishScrub);
    window.addEventListener('pointercancel', finishScrub);

    for (const button of this.chapterButtons) {
      button.addEventListener('click', () => this.callbacks.onSeek(Number(button.dataset.time)));
    }
    this.speed.addEventListener('change', () => this.callbacks.onSpeed(Number(this.speed.value)));
    this.aspect.addEventListener('click', () => this.callbacks.onToggleAspect());
    this.mute.addEventListener('click', () => this.callbacks.onToggleMute());
    this.collapse.addEventListener('click', () => this.collapseControls());
    this.showControls.addEventListener('click', () => this.expandControls());

    window.addEventListener('keydown', (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (event.code === 'Space') {
        event.preventDefault();
        this.callbacks.onTogglePlay();
      } else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
        event.preventDefault();
        const direction = event.code === 'ArrowLeft' ? -1 : 1;
        this.callbacks.onNudge(direction * (event.shiftKey ? 1 : 0.25));
      }
    });
  }

  setPlaying(playing) {
    this.play.classList.toggle('is-playing', playing);
    this.play.setAttribute('aria-label', playing ? '暂停' : '播放');
  }

  setTime(time) {
    const safe = clamp(time, 0, DURATION);
    this.seek.value = String(safe);
    this.seek.style.setProperty('--fill', `${(safe / DURATION) * 100}%`);
    this.currentTime.textContent = formatTime(safe);
    const active = chapterAt(safe).id;
    for (const button of this.chapterButtons) {
      button.classList.toggle('is-active', button.dataset.time === String(CHAPTERS.find((chapter) => chapter.id === active).start));
    }
  }

  setAspect(aspect) {
    this.aspect.textContent = aspect;
    this.aspect.setAttribute('aria-label', `当前画幅 ${aspect}，点击切换`);
  }

  setMuted(muted) {
    this.mute.classList.toggle('is-muted', muted);
    this.mute.setAttribute('aria-label', muted ? '取消静音' : '静音');
  }

  setControlsVisible(visible) {
    this.controls.classList.toggle('is-hidden', !visible);
    this.controls.setAttribute('aria-hidden', String(!visible));
    this.showControls.classList.toggle('is-visible', !visible);
    document.body.classList.toggle('controls-off', !visible);
    if (!visible) this.showControls.classList.remove('is-visible');
  }

  collapseControls() {
    this.controls.classList.add('is-hidden');
    this.controls.setAttribute('aria-hidden', 'true');
    this.showControls.classList.add('is-visible');
    document.body.classList.add('controls-off');
  }

  expandControls() {
    this.controls.classList.remove('is-hidden');
    this.controls.setAttribute('aria-hidden', 'false');
    this.showControls.classList.remove('is-visible');
    document.body.classList.remove('controls-off');
  }
}
