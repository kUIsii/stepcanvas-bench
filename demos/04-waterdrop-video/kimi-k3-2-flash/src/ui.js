import { DURATION, formatTime, clamp } from './timeline.js';

export function createUI(handlers) {
  const controls = document.getElementById('controls');
  const playBtn = document.getElementById('playBtn');
  const timecode = document.getElementById('timecode');
  const scrubber = document.getElementById('scrubber');
  const muteBtn = document.getElementById('muteBtn');
  const collapseBtn = document.getElementById('collapseBtn');
  const expandBtn = document.getElementById('expandBtn');
  let externallyVisible = true;
  let collapsed = false;

  const syncButtons = (state) => {
    playBtn.textContent = state.playing ? '暂停' : '播放';
    timecode.textContent = `${formatTime(state.time)} / ${formatTime(DURATION)}`;
    if (document.activeElement !== scrubber) scrubber.value = String(state.time);
    document.querySelectorAll('[data-speed]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.speed) === state.speed);
    });
    document.querySelectorAll('[data-aspect]').forEach((b) => {
      b.classList.toggle('active', b.dataset.aspect === state.aspect);
    });
    document.querySelectorAll('[data-jump]').forEach((b) => {
      const jt = Number(b.dataset.jump);
      const next = jt === 0 ? 4.5 : jt === 4.5 ? 9 : jt === 9 ? 13.5 : 18;
      b.classList.toggle('active', state.time >= jt && state.time < next);
    });
    muteBtn.textContent = state.muted ? '已静音' : '声音开';
  };

  playBtn.addEventListener('click', () => handlers.togglePlay());
  muteBtn.addEventListener('click', () => handlers.toggleMute());

  document.querySelectorAll('[data-jump]').forEach((b) => {
    b.addEventListener('click', () => handlers.seek(Number(b.dataset.jump)));
  });
  document.querySelectorAll('[data-speed]').forEach((b) => {
    b.addEventListener('click', () => handlers.setSpeed(Number(b.dataset.speed)));
  });
  document.querySelectorAll('[data-aspect]').forEach((b) => {
    b.addEventListener('click', () => handlers.setAspect(b.dataset.aspect));
  });

  scrubber.addEventListener('input', () => {
    handlers.seek(Number(scrubber.value));
  });
  scrubber.addEventListener('change', () => handlers.endScrub?.());

  collapseBtn.addEventListener('click', () => {
    collapsed = !collapsed;
    controls.classList.toggle('collapsed', collapsed);
    collapseBtn.textContent = collapsed ? '展开' : '收起';
    applyVisibility();
  });
  expandBtn.addEventListener('click', () => {
    collapsed = false;
    controls.classList.remove('collapsed');
    collapseBtn.textContent = '收起';
    applyVisibility();
  });

  // Double-clicking collapsed strip expands it as a convenience.
  controls.addEventListener('dblclick', (e) => {
    if (!collapsed || e.target === collapseBtn) return;
    collapsed = false;
    controls.classList.remove('collapsed');
    applyVisibility();
  });

  function applyVisibility() {
    // Automated capture must never catch a half-faded control bar.
    controls.style.transition = 'none';
    controls.classList.toggle('hidden', !externallyVisible);
    controls.style.opacity = externallyVisible ? '' : '0';
    controls.style.visibility = externallyVisible ? '' : 'hidden';
    expandBtn.hidden = true;
    if (!externallyVisible) {
      controls.classList.remove('collapsed');
    } else {
      controls.classList.toggle('collapsed', collapsed);
      collapseBtn.textContent = collapsed ? '展开' : '收起';
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' && e.target.type !== 'range')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      handlers.togglePlay();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      handlers.seek(clamp(handlers.getTime() + 0.5, 0, DURATION));
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      handlers.seek(clamp(handlers.getTime() - 0.5, 0, DURATION));
    } else if (e.key === 'm' || e.key === 'M') {
      handlers.toggleMute();
    } else if (['1', '2', '3', '4'].includes(e.key)) {
      handlers.seek([0, 4.5, 9, 13.5][Number(e.key) - 1]);
    }
  });

  return {
    update: syncButtons,
    setControlsVisible(visible) {
      externallyVisible = Boolean(visible);
      if (!externallyVisible) expandBtn.hidden = true;
      applyVisibility();
    },
    setAspectUI(aspect) {
      document.querySelectorAll('[data-aspect]').forEach((b) => {
        b.classList.toggle('active', b.dataset.aspect === aspect);
      });
    },
  };
}
