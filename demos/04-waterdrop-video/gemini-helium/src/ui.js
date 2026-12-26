// Translucent cinema playback bar, scrubber, act jump chips, aspect toggle,
// speed control, mute button, keyboard shortcuts (Space), and collapse toggle.

import { DURATION, clamp, formatTimecode, getActIndex } from './timeline.js';

export function createFilmUI(callbacks) {
  const {
    onTogglePlay,
    onSeek,
    onScrubStart,
    onScrubEnd,
    onSpeedChange,
    onAspectChange,
    onToggleMute,
    onCanvasClick,
  } = callbacks;

  const stageRoot = document.getElementById('stage-root');
  const filmFrame = document.getElementById('film-frame');
  const canvas = document.getElementById('film-canvas');
  const btnPlay = document.getElementById('btn-play');
  const btnMute = document.getElementById('btn-mute');
  const btnHide = document.getElementById('btn-hide-controls');
  const btnReveal = document.getElementById('btn-reveal-controls');
  const timecodeEl = document.getElementById('timecode');
  const scrubWrap = document.getElementById('scrubber-wrap');
  const scrubTrack = document.getElementById('scrub-track');
  const scrubFill = document.getElementById('scrub-fill');
  const scrubThumb = document.getElementById('scrub-thumb');
  const scrubTooltip = document.getElementById('scrub-tooltip');
  const actButtons = Array.from(document.querySelectorAll('.act-btn'));
  const speedButtons = Array.from(document.querySelectorAll('#speed-group .seg-btn'));
  const aspectButtons = Array.from(document.querySelectorAll('#aspect-group .seg-btn'));

  let isDragging = false;

  function ratioFromClientX(clientX) {
    const rect = scrubTrack.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return clamp((clientX - rect.left) / rect.width, 0, 1);
  }

  function updateHoverTip(ratio) {
    scrubTooltip.style.left = `${(ratio * 100).toFixed(2)}%`;
    scrubTooltip.textContent = formatTimecode(ratio * DURATION);
  }

  // Scrubber pointer interaction
  scrubTrack.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    isDragging = true;
    scrubWrap.classList.add('is-dragging');
    scrubTrack.setPointerCapture(e.pointerId);
    const ratio = ratioFromClientX(e.clientX);
    updateHoverTip(ratio);
    onScrubStart?.();
    onSeek?.(ratio * DURATION);
  });

  scrubTrack.addEventListener('pointermove', (e) => {
    const ratio = ratioFromClientX(e.clientX);
    scrubWrap.classList.add('is-hovering');
    updateHoverTip(ratio);
    if (isDragging) onSeek?.(ratio * DURATION);
  });

  scrubTrack.addEventListener('pointerleave', () => {
    if (!isDragging) scrubWrap.classList.remove('is-hovering');
  });

  const endDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    scrubWrap.classList.remove('is-dragging');
    if (e && scrubTrack.hasPointerCapture(e.pointerId)) {
      scrubTrack.releasePointerCapture(e.pointerId);
    }
    onScrubEnd?.();
  };
  scrubTrack.addEventListener('pointerup', endDrag);
  scrubTrack.addEventListener('pointercancel', endDrag);

  // Controls buttons
  btnPlay.addEventListener('click', () => onTogglePlay?.());
  btnMute.addEventListener('click', () => onToggleMute?.());
  btnHide.addEventListener('click', () => filmFrame.classList.add('controls-collapsed'));
  btnReveal.addEventListener('click', () => filmFrame.classList.remove('controls-collapsed'));
  canvas.addEventListener('click', () => onCanvasClick?.());

  actButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Number(btn.dataset.time);
      onSeek?.(target, true);
    });
  });

  speedButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const spd = Number(btn.dataset.speed);
      onSpeedChange?.(spd);
    });
  });

  aspectButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const ar = btn.dataset.aspect;
      onAspectChange?.(ar);
    });
  });

  // Keyboard shortcuts (Space to play/pause, Left/Right to nudge timecode, M to mute)
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') {
      e.preventDefault();
      onTogglePlay?.();
    } else if (e.code === 'KeyM') {
      onToggleMute?.();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      onSeek?.(clamp(Number(scrubTrack.getAttribute('aria-valuenow')) + 0.25, 0, DURATION));
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      onSeek?.(clamp(Number(scrubTrack.getAttribute('aria-valuenow')) - 0.25, 0, DURATION));
    }
  });

  return {
    stageRoot,
    filmFrame,
    canvas,
    setPlaying(playing) {
      btnPlay.classList.toggle('is-playing', Boolean(playing));
    },
    setMuted(muted) {
      btnMute.classList.toggle('is-muted', Boolean(muted));
    },
    setSpeed(spd) {
      speedButtons.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.speed) === spd));
    },
    setAspect(ar) {
      stageRoot.dataset.aspect = ar;
      aspectButtons.forEach((b) => b.classList.toggle('is-active', b.dataset.aspect === ar));
    },
    setControlsVisible(visible) {
      const show = Boolean(visible);
      filmFrame.classList.toggle('controls-hidden', !show);
      if (show) filmFrame.classList.remove('controls-collapsed');
    },
    updateProgress(tSeconds) {
      const t = clamp(tSeconds, 0, DURATION);
      const pct = (t / DURATION) * 100;
      scrubFill.style.width = `${pct.toFixed(3)}%`;
      scrubThumb.style.left = `${pct.toFixed(3)}%`;
      scrubTrack.setAttribute('aria-valuenow', t.toFixed(2));
      timecodeEl.innerHTML = `${formatTimecode(t)} <span class="time-sep">/</span> ${formatTimecode(DURATION)}`;

      const actIdx = getActIndex(t);
      actButtons.forEach((b, i) => b.classList.toggle('is-active', i === actIdx));

      // Adapt translucent dock palette subtly for bright morning mist (early Act 1) & ivory End Card (Act 4)
      const isLight = t < 3.6 || t >= 14.0;
      filmFrame.classList.toggle('is-light-scene', isLight);
    },
  };
}
