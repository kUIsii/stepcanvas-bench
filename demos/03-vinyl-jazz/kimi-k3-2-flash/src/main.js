import { ERAS } from './eras.js';
import { JazzAudioEngine } from './audio-engine.js';
import { Turntable } from './turntable.js';
import { AudioVisualizer } from './visualizer.js';
import { ScrollDirector } from './scroll.js';

window.__GROOVE_ERAS__ = ERAS;

// ---------------- 程序化纸张颗粒 ----------------
function applyPaperGrain() {
  try {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.floor(Math.random() * 95);
    }
    ctx.putImageData(img, 0, 0);
    document.documentElement.style.setProperty('--grain-url', `url("${c.toDataURL('image/png')}")`);
  } catch (_) {}
}

// ---------------- Blue Note 风格封套图形（纯内联 SVG） ----------------
function coverSVG(era, compact = false) {
  const smallText = compact ? '' : `<text x="28" y="328" font-family="Arial, Helvetica, sans-serif" font-size="13" letter-spacing="2.4" fill="currentColor">HIGH FIDELITY RECORDING</text>`;
  if (era.id === 'swing') {
    return `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${era.titleZh}封套">
      <rect width="400" height="400" fill="#d89a3c"/>
      <circle cx="268" cy="158" r="136" fill="#20170e"/>
      <circle cx="268" cy="158" r="92" fill="none" stroke="#d89a3c" stroke-width="3"/>
      <circle cx="268" cy="158" r="46" fill="#b33226"/>
      <path d="M0 196 L400 92 L400 152 L0 256 Z" fill="#f2e7cf"/>
      <text x="22" y="214" font-family="Georgia, serif" font-style="italic" font-weight="bold" font-size="70" fill="#1c140c" transform="rotate(-14.5 22 214)">Swing!</text>
      <rect x="24" y="24" width="116" height="48" fill="#1c140c"/>
      <text x="34" y="46" font-family="Arial, sans-serif" font-weight="bold" font-size="15" fill="#d89a3c">GROOVE</text>
      <text x="34" y="64" font-family="Arial, sans-serif" font-weight="bold" font-size="15" fill="#f2e7cf">NOTE · 35</text>
      <rect x="0" y="286" width="400" height="114" fill="#1c140c"/>
      <text x="26" y="324" font-family="Georgia, serif" font-weight="bold" font-size="${compact ? 28 : 34}" fill="#f2e7cf">The Swing Era</text>
      <text x="26" y="350" font-family="Arial, sans-serif" font-size="12.5" letter-spacing="1.6" fill="#d89a3c">ELLINGTON · GOODMAN · BASIE</text>
      <text x="26" y="376" font-family="monospace" font-size="11" fill="#f2e7cf">BN—1529   ·   33⅓ RPM   ·   ${era.bpm} BPM</text>
    </svg>`;
  }
  if (era.id === 'bebop') {
    return `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${era.titleZh}封套">
      <rect width="400" height="400" fill="#1b468a"/>
      <circle cx="332" cy="96" r="126" fill="#c73a2b"/>
      <rect x="0" y="0" width="26" height="400" fill="#111a2a"/>
      <rect x="232" y="0" width="10" height="400" fill="#f4ecda" opacity="0.85"/>
      <text x="50" y="148" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="132" fill="#f4ecda" letter-spacing="-6">BOP</text>
      <rect x="50" y="166" width="164" height="44" fill="#111a2a"/>
      <text x="60" y="197" font-family="Georgia, serif" font-weight="bold" font-size="27" fill="#f4ecda">Bebop 1947</text>
      <line x1="50" y1="234" x2="370" y2="234" stroke="#f4ecda" stroke-width="2"/>
      <text x="50" y="264" font-family="Arial, sans-serif" font-weight="bold" font-size="15" fill="#f4ecda">CHARLIE PARKER</text>
      <text x="50" y="286" font-family="Arial, sans-serif" font-size="13" fill="#c9d8ef">DIZZY GILLESPIE · THELONIOUS MONK</text>
      ${smallText}
      <rect x="20" y="340" width="360" height="60" fill="#c73a2b"/>
      <text x="34" y="376" font-family="Arial, sans-serif" font-weight="900" font-size="22" fill="#f4ecda">BLP 8401 · BE-BOP</text>
      <circle cx="356" cy="370" r="10" fill="#f4ecda"/>
    </svg>`;
  }
  if (era.id === 'cool') {
    let circles = '';
    for (let r = 24; r <= 240; r += 24) {
      circles += `<circle cx="296" cy="112" r="${r}" fill="none" stroke="#3b6f93" stroke-width="1.4" opacity="${r % 48 === 0 ? 0.75 : 0.34}"/>`;
    }
    return `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${era.titleZh}封套">
      <rect width="400" height="400" fill="#e9eff2"/>
      ${circles}
      <circle cx="214" cy="126" r="58" fill="#3b6f93"/>
      <circle cx="214" cy="126" r="58" fill="none" stroke="#1d3548" stroke-width="1"/>
      <text x="32" y="248" font-family="Helvetica, Arial, sans-serif" font-size="40" font-weight="300" fill="#1d3548" letter-spacing="-1">kind of blue</text>
      <text x="34" y="276" font-family="Georgia, serif" font-style="italic" font-size="20" fill="#3b6f93">Cool &amp; Modal Jazz</text>
      <line x1="34" y1="296" x2="366" y2="296" stroke="#1d3548" stroke-width="1"/>
      <text x="34" y="324" font-family="Arial, sans-serif" font-size="12" letter-spacing="1.8" fill="#1d3548">MILES DAVIS · BILL EVANS · COLTRANE</text>
      <text x="34" y="352" font-family="monospace" font-size="11" fill="#3b6f93">CS 8163 / BLP 1572 · ${era.bpm} BPM</text>
      <rect x="34" y="368" width="46" height="14" fill="#c73a2b"/>
    </svg>`;
  }
  // Fusion
  let fans = '';
  const colors = ['#d19c49', '#a84626', '#e3bd70', '#5b2d1c'];
  for (let i = 0; i < 4; i++) {
    fans += `<path d="M 230 140 L ${230 + 170 * Math.cos(i * 1.2)} ${140 + 170 * Math.sin(i * 1.2)} A 170 170 0 0 1 ${230 + 170 * Math.cos(i * 1.2 + 1.1)} ${140 + 170 * Math.sin(i * 1.2 + 1.1)} Z" fill="${colors[i]}" opacity="0.88"/>`;
  }
  return `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${era.titleZh}封套">
    <rect width="400" height="400" fill="#21160f"/>
    ${fans}
    <circle cx="230" cy="140" r="52" fill="#21160f" stroke="#d19c49" stroke-width="3"/>
    <circle cx="230" cy="140" r="14" fill="#d19c49"/>
    <rect x="0" y="0" width="400" height="22" fill="#d19c49"/>
    <text x="26" y="278" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="44" fill="#f1dfc0" letter-spacing="1">FUSION</text>
    <text x="28" y="306" font-family="Arial, sans-serif" font-weight="bold" font-size="15" fill="#d19c49" letter-spacing="2.5">HEAD HUNTERS · CHAMELEON</text>
    <rect x="26" y="324" width="348" height="48" fill="#a84626"/>
    <text x="38" y="355" font-family="Georgia, serif" font-weight="bold" font-size="20" fill="#f7ead2">Herbie Hancock  ·  1973</text>
    <text x="28" y="390" font-family="monospace" font-size="10.5" fill="#d19c49">BN—8412  ELECTRIC JAZZ / 16TH POCKET</text>
  </svg>`;
}

function miniVinylSVG(era) {
  let grooves = '';
  for (let r = 72; r <= 196; r += 5) {
    grooves += `<circle cx="200" cy="200" r="${r}" fill="none" stroke="#ffffff" stroke-opacity="${r % 15 === 2 ? 0.09 : 0.04}" stroke-width="1"/>`;
  }
  return `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="200" cy="200" r="198" fill="#151515" stroke="#6e685e" stroke-width="3"/>
    ${grooves}
    <path d="M200 200 L200 4 A196 196 0 0 1 336 61 Z" fill="#ffffff" opacity="0.14"/>
    <path d="M200 200 L200 396 A196 196 0 0 1 64 339 Z" fill="#ffffff" opacity="0.14"/>
    <circle cx="200" cy="200" r="64" fill="${era.labelBg}"/>
    <circle cx="200" cy="200" r="45" fill="none" stroke="${era.labelAlt}" stroke-width="2" opacity="0.55"/>
    <text x="200" y="193" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="13" fill="${era.labelFg}">${era.titleEn.split(' ')[0].toUpperCase()}</text>
    <text x="200" y="216" text-anchor="middle" font-family="monospace" font-size="10" fill="${era.labelFg}">${era.code} · A</text>
    <circle cx="200" cy="200" r="5" fill="#e5e0d4"/>
  </svg>`;
}

// ---------------- 渲染年代展厅 ----------------
function renderEraChapters() {
  const container = document.getElementById('era-chapters');
  container.innerHTML = ERAS.map((era) => {
    const quoteLine = {
      swing: '“长—短”的三连音呼吸，是摇摆的心跳。',
      bebop: '在半音的缝隙里转弯，每一拍都是一次即兴决断。',
      cool: '音符与音符之间的寂静，也是音乐本身。',
      fusion: '当金属音叉接上电流，爵士开始在舞池里发光。'
    }[era.id];

    return `
    <section class="era-chapter theme-${era.id}" id="era-${era.id}" data-theme-section="${era.id}" aria-label="${era.years} ${era.titleZh}">
      <div class="era-wrap">
        <header class="chapter-masthead reveal">
          <div class="masthead-top mono">
            <span>CHAPTER ${era.index} — ${era.years}</span>
            <span>CATALOGUE ${era.code} · ${era.durationLabel}</span>
          </div>
          <div class="masthead-title-row">
            <div>
              <h2 class="chapter-title">${era.titleZh}<em>${era.titleEn}</em></h2>
              <p class="chapter-subtitle">${era.subtitle}</p>
            </div>
            <div class="masthead-number" data-parallax="-0.06" aria-hidden="true">${era.index}</div>
          </div>
          <div class="spec-band">
            <div class="spec-cell"><span class="spec-label">TEMPO · 速度</span><strong class="spec-value mono">${era.bpmRange}</strong></div>
            <div class="spec-cell"><span class="spec-label">TONALITY · 调式</span><strong class="spec-value">${era.mode}</strong></div>
            <div class="spec-cell"><span class="spec-label">KEY CENTER · 调性</span><strong class="spec-value">${era.key}</strong></div>
            <div class="spec-cell"><span class="spec-label">SWING RATIO · 摇摆度</span><strong class="spec-value mono">${Math.round(era.swing * 100)}% SWING</strong></div>
          </div>
        </header>

        <div class="chapter-spread">
          <div class="chapter-stage reveal">
            <div class="sleeve-assembly" aria-label="${era.titleZh}唱片封套与滑出黑胶">
              <div class="sleeve-vinyl-slide">${miniVinylSVG(era)}</div>
              <div class="sleeve-cover-card">${coverSVG(era, false)}</div>
              <span class="sleeve-corner-hint mono">SCROLL TO PULL THE VINYL OUT · 滚动滑碟</span>
            </div>
            <div class="stage-buttons">
              <button type="button" class="btn-era-play" data-play-era="${era.id}">
                ♪ 将这张 ${era.yearShort} 放上唱机播放
              </button>
              <button type="button" class="btn-sleeve-open" data-sleeve-toggle aria-expanded="false">
                <span class="sleeve-btn-label">抽出黑胶唱片</span> ⇄
              </button>
            </div>
            <div class="chapter-tracklist" role="group" aria-label="${era.titleZh}音轨选择">
              ${era.tracks.map((t, i) => `
                <button type="button" class="track-row-btn" data-chapter-track="${i}" data-era-id="${era.id}">
                  <span class="t-code">${t.code}</span>
                  <span class="t-name">${t.name.trim()}</span>
                  <span class="t-desc">${t.short} ↗</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="chapter-body">
            <div class="narrative reveal">
              <p class="lead-para">${era.history[0]}</p>
              <p>${era.history[1]}</p>
            </div>

            <div class="editorial-rule mono reveal"><span>EDITORIAL NOTE — ${quoteLine}</span></div>

            <div class="harmony-card reveal" data-era-card="${era.id}">
              <div class="harmony-head">
                <h3>本年代和声骨架 · 8 小节循环</h3>
                <span class="mono">HARMONIC MAP · 点击试听</span>
              </div>
              <div class="chord-grid">
                ${era.chords.map((c, i) => `
                  <button type="button" class="chord-cell" data-chord-era="${era.id}" data-chord-idx="${i}">
                    <span class="bar-num">BAR ${String(i + 1).padStart(2, '0')}</span>
                    <strong>${c.sym}</strong>
                    <span class="chord-mode">${c.mode}</span>
                  </button>
                `).join('')}
              </div>
              <p class="harmony-foot">唱机播放此年代时，对应小节会随真实 WebAudio 调度实时点亮；单击任意和弦可单独试听其色彩。</p>
            </div>

            <div class="timeline-section reveal">
              <div class="subsection-heading">
                <h3>年代大事记 · 年表轴线</h3>
                <span>TIMELINE · 点开年份读档案</span>
              </div>
              <div class="timeline-list">
                <div class="tl-track-line"><div class="tl-track-fill"></div></div>
                ${era.timeline.map((t, i) => `
                  <div class="timeline-item" data-era-id="${era.id}">
                    <button type="button" class="tl-open-btn" data-timeline-open="${i}" aria-label="查看 ${t.year} ${t.title} 档案">
                      <span class="tl-year">${t.year}</span>
                      <span class="tl-text"><strong>${t.title}</strong><span>${t.tag}</span></span>
                      <span class="tl-arrow">＋</span>
                    </button>
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="reveal">
              <div class="subsection-heading">
                <h3>声音小档案</h3>
                <span>人物 / 乐器 / 和弦色彩 · 点击展开</span>
              </div>
              <div class="dossier-grid">
                ${era.dossiers.map((d, i) => `
                  <button type="button" class="dossier-card" data-dossier-open="${i}" data-era-id="${era.id}" aria-label="打开${d.type}：${d.title}">
                    <span class="dossier-type">${d.code} · ${d.type}</span>
                    <h4>${d.title}</h4>
                    <p class="d-sub">${d.sub}</p>
                    <p class="d-excerpt">${d.body}</p>
                    <span class="dossier-card-btn dossier-card-btn"><span>翻阅档案卡</span><span>↗</span></span>
                  </button>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>`;
  }).join('');
}

function renderSleeveWall() {
  const wall = document.getElementById('sleeve-wall');
  wall.innerHTML = ERAS.map((era, i) => `
    <button type="button" class="sleeve-btn ${i === 0 ? 'is-active' : ''}" data-sleeve-era="${era.id}" role="listitem" aria-pressed="${i === 0}" style="--sleeve-accent:${era.accentBright}" aria-label="切换到 ${era.years} ${era.titleZh} 唱片">
      <div class="sleeve-cover">
        ${coverSVG(era, true)}
        <span class="sleeve-active-flag">ON PLATTER</span>
      </div>
      <div class="sleeve-meta">
        <span class="mono">${era.years}</span>
        <strong>${era.titleZh}</strong>
      </div>
    </button>
  `).join('');
}

// ---------------- 主程序 ----------------
applyPaperGrain();
renderSleeveWall();
renderEraChapters();

const engine = new JazzAudioEngine();
let selectedEra = ERAS[0];
engine.setEra(selectedEra);

const visualizer = new AudioVisualizer(document.getElementById('audio-visualizer'), engine);
let rpm = 33.3333;

function $(sel) { return document.querySelector(sel); }
function $$(sel) { return Array.from(document.querySelectorAll(sel)); }

const els = {
  deckCode: $('#deck-code'),
  deckEraTitle: $('#deck-era-title'),
  deckTrackName: $('#deck-track-name'),
  badge: $('#deck-live-badge'),
  badgeText: $('#deck-badge-text'),
  heroPlayBtn: $('#hero-play-btn'),
  heroPlayLabel: $('#hero-play-label'),
  deckPlayText: $('#deck-play-text'),
  deckPlayIcon: $('#deck-play-icon'),
  lamp: $('#header-lamp'),
  headerStatusText: $('#header-status-text'),
  stripEraLabel: $('#strip-era-label'),
  stripChords: $('#strip-chords'),
  stripMeta: $('#strip-meta'),
  miniDisc: $('#mini-disc'),
  miniDiscLabel: $('#mini-disc-label'),
  miniCode: $('#mini-code'),
  miniTitle: $('#mini-title'),
  miniTrack: $('#mini-track'),
  miniPlayIcon: $('#mini-play-icon'),
  miniMute: $('#mini-mute'),
  miniMuteText: $('#mini-mute-text'),
  muteToggle: $('#mute-toggle'),
  crackleToggle: $('#crackle-toggle'),
  volumeSlider: $('#volume-slider'),
  volumeValue: $('#volume-value'),
  vizModeBtn: $('#viz-mode-btn')
};

function renderStripChords() {
  els.stripEraLabel.textContent = `${selectedEra.titleZh} · ${selectedEra.key}`;
  els.stripMeta.textContent = `${selectedEra.bpm} BPM · SWING ${Math.round(selectedEra.swing * 100)}%`;
  els.stripChords.innerHTML = selectedEra.chords.map((c, i) => {
    const shortSym = c.sym.replace(/\s*\(.*?\)/g, '').replace(/\s*–\s*/g, '–');
    return `<button type="button" class="strip-chord" data-strip-idx="${i}" title="试听 ${c.sym}">${shortSym}<small>BAR ${i + 1}</small></button>`;
  }).join('');
  els.stripChords.querySelectorAll('.strip-chord').forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      if (engine.era.id !== selectedEra.id) {
        selectEra(selectedEra.id, { autoplay: false });
      }
      engine.previewChord(selectedEra.chords[idx]);
    });
  });
}

function highlightChord(index) {
  $$('.strip-chord').forEach((n, i) => n.classList.toggle('is-current', i === index && engine.isPlaying));
  $$('.chord-cell').forEach((n) => {
    const matchEra = n.getAttribute('data-chord-era') === selectedEra.id;
    const matchIdx = Number(n.getAttribute('data-chord-idx')) === index;
    n.classList.toggle('is-playing', Boolean(matchEra && matchIdx && engine.isPlaying));
  });
}

engine.onChordChange = (ev) => {
  if (ev.eraId === selectedEra.id) highlightChord(ev.index);
};

const turntable = new Turntable($('#turntable-svg'), {
  onNeedleDrop(track) {
    const wasPlaying = engine.isPlaying;
    engine.setTrack(track);
    engine.play();
    if (wasPlaying) engine.playNeedleDrop(true);
    turntable.syncPlayState(engine.isPlaying);
    syncUI();
  },
  onNeedleLift() {
    engine.pause();
    highlightChord(-1);
    syncUI();
  },
  onRpmToggle() {
    setRpm(rpm > 40 ? 33.3333 : 45);
  }
});

turntable.setEra(selectedEra, { moveNeedle: false });
turntable.syncPlayState(false);
renderStripChords();
visualizer.setAccent(selectedEra.accentBright);

function syncUI() {
  const playing = engine.isPlaying;
  const trackInfo = selectedEra.tracks[turntable.track] || selectedEra.tracks[0];
  const rpmText = rpm > 40 ? '45' : '33⅓';

  els.deckCode.textContent = selectedEra.code;
  els.deckEraTitle.textContent = `${selectedEra.yearShort} · ${selectedEra.titleZh}`;
  els.deckTrackName.textContent = trackInfo.name.trim();
  els.badgeText.textContent = playing ? `SPINNING ${rpmText} RPM` : `PAUSED ${rpmText} RPM`;
  els.badge.classList.toggle('is-live', playing);

  els.heroPlayLabel.textContent = playing ? '唱针运转中 · 暂停聆听' : (engine.unlocked ? '落针继续播放' : '落针试听 · 开启声音');
  els.heroPlayBtn.classList.toggle('is-playing', playing);
  els.deckPlayText.textContent = playing ? '暂停唱机' : '落针播放';
  els.deckPlayIcon.className = playing ? 'icon-pause' : 'icon-play';

  els.lamp.classList.toggle('is-live', playing);
  els.headerStatusText.textContent = playing ? `LIVE · ${selectedEra.bpm} BPM` : 'READY · 已备针';

  els.miniDisc.classList.toggle('is-spinning', playing);
  els.miniDiscLabel.style.background = selectedEra.labelBg;
  els.miniCode.textContent = `${selectedEra.code} · ${rpmText} RPM · ${selectedEra.bpm} BPM`;
  els.miniTitle.textContent = `${selectedEra.titleZh} · ${selectedEra.titleEn}`;
  els.miniTrack.textContent = `${trackInfo.code} · ${trackInfo.name.trim()}`;
  els.miniPlayIcon.className = playing ? 'icon-pause' : 'icon-play';

  els.muteToggle.classList.toggle('is-on', !engine.muted && engine.crackle);
  // 静音按钮独立语义：未静音时显示 OFF
  els.muteToggle.classList.toggle('is-on', engine.muted);
  els.muteToggle.setAttribute('aria-pressed', String(engine.muted));
  els.muteToggle.querySelector('.pill-state').textContent = engine.muted ? 'ON' : 'OFF';
  els.miniMute.classList.toggle('is-muted', engine.muted);
  els.miniMuteText.textContent = engine.muted ? '静' : '声';

  $$('.sleeve-btn').forEach((b) => {
    const active = b.getAttribute('data-sleeve-era') === selectedEra.id;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  $$('.track-btn').forEach((b) => b.classList.toggle('is-active', Number(b.getAttribute('data-track')) === turntable.track));
  $$('.rpm-btn').forEach((b) => b.classList.toggle('is-active', Math.abs(Number(b.getAttribute('data-rpm')) - rpm) < 0.1));
  $$('.track-row-btn').forEach((b) => {
    const match = b.getAttribute('data-era-id') === selectedEra.id && Number(b.getAttribute('data-chapter-track')) === turntable.track;
    b.classList.toggle('is-current', match && playing);
  });
  $$('[data-play-era]').forEach((b) => {
    const targetEra = ERAS.find((e) => e.id === b.getAttribute('data-play-era'));
    if (!targetEra) return;
    const active = targetEra.id === selectedEra.id && playing;
    b.textContent = active ? '♪ 正在唱机上播放此碟' : `♪ 将这张 ${targetEra.yearShort} 放上唱机播放`;
  });
}

function selectEra(id, { autoplay = true, track = 0 } = {}) {
  const era = ERAS.find((e) => e.id === id);
  if (!era) return;
  const sameEra = selectedEra.id === era.id;
  selectedEra = era;
  engine.setEra(era);
  turntable.setEra(era, { moveNeedle: autoplay });
  visualizer.setAccent(era.accentBright);
  renderStripChords();

  if (track >= 0) {
    turntable.setTrackExternal(track);
    engine.setTrack(track);
  }
  if (autoplay) {
    turntable.playing = true;
    turntable.armTarget = turntable.angleForTrack(turntable.track);
    turntable.omega *= 0.3; // 换碟时的惯性回落
    engine.play();
    engine.playNeedleDrop(true);
  } else {
    engine.pause();
    highlightChord(-1);
  }
  syncUI();
}

function setRpm(value) {
  rpm = value > 40 ? 45 : 33.3333;
  engine.setRpm(rpm);
  turntable.setRpm(rpm);
  syncUI();
}

function togglePlayMain() {
  if (engine.isPlaying) turntable.liftToRest();
  else turntable.dropNeedle(turntable.track);
}

function toggleMute() {
  engine.setMuted(!engine.muted);
  syncUI();
}

// 事件绑定
els.heroPlayBtn.addEventListener('click', togglePlayMain);
$('#deck-play-btn').addEventListener('click', togglePlayMain);
els.miniPlayBtn = $('#mini-play');
els.miniPlayBtn.addEventListener('click', togglePlayMain);

$$('.track-btn').forEach((btn) => {
  btn.addEventListener('click', () => turntable.dropNeedle(Number(btn.getAttribute('data-track'))));
});

$$('.rpm-btn').forEach((btn) => {
  btn.addEventListener('click', () => setRpm(Number(btn.getAttribute('data-rpm'))));
});

els.volumeSlider.addEventListener('input', () => {
  const v = Number(els.volumeSlider.value);
  engine.setVolume(v / 100);
  els.volumeValue.textContent = String(v);
  if (engine.muted && v > 0) engine.setMuted(false);
  syncUI();
});

els.crackleToggle.addEventListener('click', () => {
  const next = !engine.crackle;
  engine.setCrackle(next);
  els.crackleToggle.classList.toggle('is-on', next);
  els.crackleToggle.setAttribute('aria-pressed', String(next));
  els.crackleToggle.querySelector('.pill-state').textContent = next ? 'ON' : 'OFF';
});

els.muteToggle.addEventListener('click', toggleMute);
els.miniMute.addEventListener('click', toggleMute);

els.vizModeBtn.addEventListener('click', () => {
  const next = visualizer.mode === 'wave' ? 'spectrum' : 'wave';
  visualizer.setMode(next);
  els.vizModeBtn.textContent = next === 'wave' ? 'OSC / 示波' : 'FFT / 频谱';
});

// 封套墙点击切碟并播放
$$('.sleeve-btn').forEach((btn) => {
  btn.addEventListener('click', () => selectEra(btn.getAttribute('data-sleeve-era'), { autoplay: true, track: 0 }));
});

// 年代展厅按钮播放指定年代与音轨
$$('.track-row-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectEra(btn.getAttribute('data-era-id'), {
      autoplay: true,
      track: Number(btn.getAttribute('data-chapter-track'))
    });
  });
});

// 和声小格点击单独试听（会先切换到对应年代音乐参数）
$$('.chord-cell').forEach((cell) => {
  cell.addEventListener('click', () => {
    const era = ERAS.find((e) => e.id === cell.getAttribute('data-chord-era'));
    const idx = Number(cell.getAttribute('data-chord-idx'));
    if (!era || !era.chords[idx]) return;
    if (engine.era.id !== era.id) {
      selectedEra = era;
      engine.setEra(era);
      turntable.setEra(era, { moveNeedle: false });
      visualizer.setAccent(era.accentBright);
      renderStripChords();
      if (!engine.isPlaying) engine.pause();
      syncUI();
    }
    engine.previewChord(era.chords[idx]);
  });
});

// 迷你播放条切年代（保持播放/暂停状态）
function stepEra(dir) {
  const idx = ERAS.findIndex((e) => e.id === selectedEra.id);
  const next = ERAS[(idx + dir + ERAS.length) % ERAS.length];
  selectEra(next.id, { autoplay: engine.isPlaying, track: 0 });
}
$('#mini-prev').addEventListener('click', () => stepEra(-1));
$('#mini-next').addEventListener('click', () => stepEra(1));

// 键盘快捷键
window.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const modalOpen = $('#archive-modal').classList.contains('is-open');
  if (modalOpen) return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlayMain();
  } else if (['1', '2', '3', '4'].includes(e.key)) {
    const era = ERAS[Number(e.key) - 1];
    selectEra(era.id, { autoplay: true, track: 0 });
  } else if (e.key === 'r' || e.key === 'R') {
    setRpm(rpm > 40 ? 33.3333 : 45);
  }
});

// 滚动导演与档案弹窗
const director = new ScrollDirector({
  onNavigateEra(id) {
    selectEra(id, { autoplay: true, track: 0 });
  },
  onAudition(kind, eraId) {
    const era = ERAS.find((e) => e.id === eraId) || selectedEra;
    engine.audition(kind, era);
  }
});

syncUI();

// 供评测脚本/调试只读检查使用
window.__MUSEUM__ = { engine, turntable, selectEra, setRpm, ERAS, director };
