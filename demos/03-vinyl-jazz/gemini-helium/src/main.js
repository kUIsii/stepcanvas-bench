/**
 * 《黑胶与爵士简史 · 可交互听觉博物馆》主控制器
 * 协调唱机、WebAudio 合成引擎、实时示波器、章节封套、小档案切换、和弦试听与键盘快捷键。
 */

import { ERAS, ERA_MAP } from './eras.js';
import { buildSleeveSVG, buildRhythmDiagramSVG } from './art.js';
import { JazzAudioEngine } from './audio-engine.js';
import { TurntableController } from './turntable.js';
import { AudioVisualizer } from './visualizer.js';
import { initScrollNarrative } from './scroll.js';

const state = {
  eraId: 'swing',
  trackIndex: 0,
  rpm: 33,
  isPlaying: false,
  muted: false,
  crackle: true,
  volume: 0.72,
};

// Render 4 Editorial Chapters from ERAS dataset
function renderChapters() {
  const root = document.getElementById('chapters-root');
  root.innerHTML = ERAS.map((era) => {
    const tabsHtml = era.dossiers
      .map(
        (d, i) => `
        <button class="dossier-tab ${i === 0 ? 'is-active' : ''}"
                type="button"
                role="tab"
                aria-selected="${i === 0 ? 'true' : 'false'}"
                data-dossier-tab="${era.id}:${d.id}">
          ${d.tab}
        </button>`
      )
      .join('');

    const panelsHtml = era.dossiers
      .map((d, i) => {
        if (d.chords) {
          const chordButtons = d.chords
            .map(
              (ch, ci) => `
              <button class="chord-btn" type="button" data-chord-era="${era.id}" data-chord-idx="${ci}">
                <strong>${ch.symbol}</strong>
                <small>${ch.label}</small>
                <span class="chord-formula">${ch.formula}</span>
              </button>`
            )
            .join('');
          return `
            <div class="dossier-panel ${i === 0 ? 'is-active' : ''}" role="tabpanel" data-dossier-panel="${era.id}:${d.id}">
              <h3>${d.heading}</h3>
              <p class="dossier-panel-note">${d.note}</p>
              <div class="chord-grid">${chordButtons}</div>
            </div>`;
        }
        const itemsHtml = d.items
          .map(
            (it) => `
            <li>
              <div class="dossier-list-head">
                <strong>${it.name}</strong>
                <span>${it.role}</span>
              </div>
              <p>${it.note}</p>
            </li>`
          )
          .join('');
        return `
          <div class="dossier-panel ${i === 0 ? 'is-active' : ''}" role="tabpanel" data-dossier-panel="${era.id}:${d.id}">
            <h3>${d.heading}</h3>
            <ul class="dossier-list">${itemsHtml}</ul>
          </div>`;
      })
      .join('');

    return `
      <section class="era-chapter"
               id="era-${era.id}"
               data-era="${era.id}"
               style="--ch-bg:${era.chapterBg};--ch-ink:${era.chapterInk};--ch-muted:${era.chapterMuted};--ch-rule:${era.chapterRule};--ch-accent:${era.accent};--ch-surface:${era.surfaceCard};">
        <div class="editorial-container">
          <div class="chapter-top-meta mono">
            <span>CHAPTER ${era.index} · ${era.eraEnglish.toUpperCase()}</span>
            <span>${era.venue.toUpperCase()} · ${era.city.toUpperCase()}</span>
            <span>CAT. ${era.catalog} · ${era.formatTag}</span>
          </div>

          <div class="chapter-layout">
            <div class="chapter-visual reveal">
              <div class="sleeve-stage">
                <div class="sleeve-vinyl" aria-hidden="true"></div>
                <div class="sleeve-cover">${buildSleeveSVG(era)}</div>
              </div>
              <div class="chapter-play-row">
                <button class="btn-chapter-play" type="button" data-load-era="${era.id}">
                  <span>▶</span> 放入唱机试听
                </button>
                <span class="chapter-catalog-note mono">${era.trackEnglish} · ${era.bpm} BPM · ${era.meter}</span>
              </div>
            </div>

            <div class="chapter-text reveal">
              <div class="chapter-numeral">${era.index}</div>
              <div class="chapter-heading">
                <div class="chapter-en">${era.years} · ${era.eraEnglish.toUpperCase()}</div>
                <h2>${era.eraName}</h2>
              </div>
              <p class="chapter-summary">${era.summary}</p>
              <blockquote class="chapter-quote">${era.quote}</blockquote>

              <div class="dossier-widget" data-dossier-group="${era.id}">
                <div class="dossier-tablist" role="tablist" aria-label="${era.eraName}小档案">${tabsHtml}</div>
                ${panelsHtml}
              </div>
            </div>
          </div>

          <div class="chapter-dna reveal">
            <div class="dna-specs">
              <div class="dna-item"><span>KEY / MODE</span><strong>${era.key} · ${era.modeLabel}</strong></div>
              <div class="dna-item"><span>TEMPO &amp; METER</span><strong>${era.bpm} BPM · ${era.meter}</strong></div>
              <div class="dna-item"><span>SWING RATIO</span><strong>${era.swingPercent}</strong></div>
              <div class="dna-item"><span>LINEUP</span><strong>${era.lineup}</strong></div>
            </div>
            <div class="rhythm-card">
              <div class="rhythm-card-head mono">
                <strong>${era.rhythmSpec.title}</strong>
                <span>${era.rhythmSpec.caption}</span>
              </div>
              ${buildRhythmDiagramSVG(era)}
            </div>
          </div>
        </div>
      </section>`;
  }).join('');
}

function renderComparisonTable() {
  const tbody = document.getElementById('comparison-tbody');
  tbody.innerHTML = ERAS.map(
    (era) => `
    <tr>
      <td>
        <span class="table-era-dot" style="background:${era.accent}"></span>
        <strong class="serif">${era.period} · ${era.eraName}</strong>
      </td>
      <td class="mono">${era.bpm} BPM / ${era.meter}</td>
      <td>${era.swingPercent}</td>
      <td>${era.modeLabel}</td>
      <td>${era.lineup}</td>
      <td><button class="table-play-btn" type="button" data-load-era="${era.id}">试听</button></td>
    </tr>`
  ).join('');
}

// Initialize DOM sections before binding controllers
renderChapters();
renderComparisonTable();

const audio = new JazzAudioEngine();
const visualizer = new AudioVisualizer(
  document.getElementById('visualizer-canvas'),
  document.getElementById('scope-readout'),
  audio
);

const turntable = new TurntableController({
  stageEl: document.getElementById('turntable-stage'),
  canvas: document.getElementById('vinyl-canvas'),
  tonearmSvg: document.getElementById('tonearm-svg'),
  pivotEl: document.getElementById('tonearm-pivot'),
  dragHandleEl: document.getElementById('tonearm-drag-handle'),
  strobeRingEl: document.getElementById('strobe-ring'),
  cueKnobEl: document.getElementById('cue-knob'),
  stylusGlowEl: document.getElementById('stylus-glow'),
  trackLabelEl: document.getElementById('groove-track-label'),
  rpmLabelEl: document.getElementById('groove-rpm-label'),
  hintEl: document.getElementById('turntable-hint'),
  initialEra: ERA_MAP[state.eraId],
  onTrackSelect: (idx, autoPlay) => {
    selectTrack(idx);
    if (autoPlay && !state.isPlaying) togglePlay(true);
  },
  onPlayToggle: (force) => togglePlay(force),
  onSpeedChange: (factor) => audio.setSpeedFactor(factor),
});

// UI Refs
const btnPlay = document.getElementById('btn-play');
const btnPlayLabel = document.getElementById('btn-play-label');
const miniPlayBtn = document.getElementById('mini-play-btn');
const miniDisc = document.getElementById('mini-disc');
const btnCrackle = document.getElementById('btn-crackle');
const btnMute = document.getElementById('btn-mute');
const headerMuteBtn = document.getElementById('header-mute-btn');
const miniMuteBtn = document.getElementById('mini-mute-btn');
const volumeSlider = document.getElementById('volume-slider');
const volumeReadout = document.getElementById('volume-readout');
const headerStatus = document.getElementById('header-status');

function syncUI() {
  const era = ERA_MAP[state.eraId];
  const track = era.tracks[state.trackIndex];
  const rpmStr = state.rpm === 45 ? '45' : '33⅓';

  document.body.dataset.activeEra = era.id;
  document.getElementById('hero-catalog').textContent = `CATALOG NO. ${era.catalog} · ${era.formatTag}`;
  document.getElementById('meta-title').textContent = era.trackTitle;
  document.getElementById('meta-english').textContent = `${era.trackEnglish} · ${track.code} ${track.name}`;
  document.getElementById('meta-year').textContent = `${era.year} · ${era.city.split(',')[0]}`;
  document.getElementById('meta-key').textContent = era.key;
  document.getElementById('meta-bpm').textContent = `${Math.round(era.bpm * (state.rpm === 45 ? 1.35 : 1))} BPM · ${era.meter}`;

  // Play / Pause states
  btnPlay.setAttribute('aria-pressed', state.isPlaying ? 'true' : 'false');
  btnPlayLabel.textContent = state.isPlaying ? '抬臂暂停' : '落针播放';
  miniPlayBtn.setAttribute('aria-pressed', state.isPlaying ? 'true' : 'false');
  miniDisc.classList.toggle('is-spinning', state.isPlaying);
  headerStatus.textContent = `${state.isPlaying ? 'SPINNING' : 'STANDBY'} · ${rpmStr}`;

  // Mini player readout
  document.getElementById('mini-title').textContent = `${era.trackTitle} · ${track.name}`;
  document.getElementById('mini-sub').textContent = `${era.year} · ${era.key} · ${rpmStr} RPM`;

  // Mute & Crackle chips
  [btnMute, headerMuteBtn, miniMuteBtn].forEach((el) => {
    el.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
  });
  btnCrackle.setAttribute('aria-pressed', state.crackle ? 'true' : 'false');

  // RPM buttons
  document.querySelectorAll('.rpm-btn').forEach((btn) => {
    const active = Number(btn.dataset.rpm) === state.rpm;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  // Track selector chips
  document.querySelectorAll('.track-chip').forEach((chip) => {
    const idx = Number(chip.dataset.track);
    chip.classList.toggle('is-active', idx === state.trackIndex);
    chip.textContent = `${era.tracks[idx].code} ${era.tracks[idx].name}`;
  });

  // Era picker tabs
  document.querySelectorAll('.record-tab').forEach((tab) => {
    const active = tab.dataset.eraPick === era.id;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  visualizer.setTheme(era);
}

async function togglePlay(forceState) {
  const next = typeof forceState === 'boolean' ? forceState : !state.isPlaying;
  state.isPlaying = next;
  turntable.setPlaying(next);
  syncUI();
  if (next) {
    await audio.start();
  } else {
    audio.stop();
  }
}

function selectEra(eraId, startPlaying = false, scrollToHero = false) {
  if (!ERA_MAP[eraId]) return;
  const changed = state.eraId !== eraId;
  state.eraId = eraId;
  state.trackIndex = 0;

  audio.setEra(eraId);
  audio.setTrackIndex(0);
  turntable.setEra(ERA_MAP[eraId]);
  turntable.setTrackIndex(0);

  if (changed && state.isPlaying) {
    audio.playNeedleDrop();
  }
  if (startPlaying) {
    togglePlay(true);
  } else {
    syncUI();
  }
  if (scrollToHero) {
    document.getElementById('hero').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function selectTrack(idx) {
  state.trackIndex = Math.max(0, Math.min(2, idx));
  audio.setTrackIndex(state.trackIndex);
  turntable.setTrackIndex(state.trackIndex);
  syncUI();
}

function setRpm(rpm) {
  state.rpm = rpm === 45 ? 45 : 33;
  audio.setRpm(state.rpm);
  turntable.setRpm(state.rpm);
  syncUI();
}

function toggleMute() {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  syncUI();
}

function toggleCrackle() {
  state.crackle = !state.crackle;
  audio.setCrackle(state.crackle);
  syncUI();
}

function stepEra(delta) {
  const idx = ERAS.findIndex((e) => e.id === state.eraId);
  const nextIdx = (idx + delta + ERAS.length) % ERAS.length;
  selectEra(ERAS[nextIdx].id, state.isPlaying, false);
}

// Event Bindings
btnPlay.addEventListener('click', () => togglePlay());
miniPlayBtn.addEventListener('click', () => togglePlay());
btnMute.addEventListener('click', toggleMute);
headerMuteBtn.addEventListener('click', toggleMute);
miniMuteBtn.addEventListener('click', toggleMute);
btnCrackle.addEventListener('click', toggleCrackle);

document.getElementById('mini-prev-btn').addEventListener('click', () => stepEra(-1));
document.getElementById('mini-next-btn').addEventListener('click', () => stepEra(1));
document.getElementById('mini-top-btn').addEventListener('click', () => {
  document.getElementById('hero').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

volumeSlider.addEventListener('input', (e) => {
  const val = Number(e.target.value);
  state.volume = val / 100;
  volumeReadout.textContent = `${val}%`;
  audio.setVolume(state.volume);
});

document.querySelectorAll('.rpm-btn').forEach((btn) => {
  btn.addEventListener('click', () => setRpm(Number(btn.dataset.rpm)));
});

document.querySelectorAll('.track-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    selectTrack(Number(chip.dataset.track));
    if (!state.isPlaying) togglePlay(true);
  });
});

document.querySelectorAll('[data-era-pick]').forEach((tab) => {
  tab.addEventListener('click', () => selectEra(tab.dataset.eraPick, state.isPlaying, false));
});

// Delegated handlers for chapters & comparison table
document.addEventListener('click', (e) => {
  const loadBtn = e.target.closest('[data-load-era]');
  if (loadBtn) {
    selectEra(loadBtn.dataset.loadEra, true, true);
    return;
  }

  const dossierTab = e.target.closest('[data-dossier-tab]');
  if (dossierTab) {
    const key = dossierTab.dataset.dossierTab;
    const [eraId] = key.split(':');
    const group = dossierTab.closest(`[data-dossier-group="${eraId}"]`);
    if (group) {
      group.querySelectorAll('[data-dossier-tab]').forEach((t) => {
        const active = t.dataset.dossierTab === key;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      group.querySelectorAll('[data-dossier-panel]').forEach((p) => {
        p.classList.toggle('is-active', p.dataset.dossierPanel === key);
      });
    }
    return;
  }

  const chordBtn = e.target.closest('[data-chord-era]');
  if (chordBtn) {
    const eraId = chordBtn.dataset.chordEra;
    const idx = Number(chordBtn.dataset.chordIdx);
    const era = ERA_MAP[eraId];
    const harmony = era?.dossiers.find((d) => d.chords);
    const chord = harmony?.chords[idx];
    if (chord) {
      audio.playChordPreview(eraId, chord.notes);
      chordBtn.classList.add('is-ringing');
      setTimeout(() => chordBtn.classList.remove('is-ringing'), 820);
    }
  }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.key === 'm' || e.key === 'M') {
    toggleMute();
  } else if (e.key === 'r' || e.key === 'R') {
    setRpm(state.rpm === 33 ? 45 : 33);
  } else if (['1', '2', '3', '4'].includes(e.key)) {
    const era = ERAS[Number(e.key) - 1];
    if (era) selectEra(era.id, state.isPlaying, false);
  }
});

// Initialize UI & Scroll Narrative
syncUI();
initScrollNarrative({});
