import { eras, eraById } from './eras.js';
import { JazzEngine } from './audio-engine.js';
import { Turntable } from './turntable.js';
import { Visualizer } from './visualizer.js';
import { ScrollStory } from './scroll.js';

const eraStack = document.querySelector('#era-stack');
const miniPlayer = document.querySelector('#mini-player');
const dialog = document.querySelector('#archive-dialog');
const engine = new JazzEngine();

const instrumentNotes = {
  '小号': '铜管声部的前景与焰心。短促重音推动摇摆，弱音器则为冷爵士留出雾面。',
  '次中音萨克斯': '介于人声与铜管之间的叙述者，常用滑音、颤音和切分把旋律说得更口语。',
  'walking bass': '每一拍向前走一步，用根音、三音、五音与经过音把和声稳稳送向下一个小节。',
  'ride 镲片': '摇摆感的显微镜。叮、喀的交错把四拍切成更轻盈的律动。',
  'double bass': '拨弦与弓弦共同塑造爵士的低音轮廓，在比波普里承担高速和声导航。',
  'broken chord piano': '把和弦拆成左右手交错的短句，为独奏声部提供不断移动的和声地面。',
  'muted trumpet': '弱音器收窄音色，让旋律像从远处房间传来，强调冷爵士的空间感。',
  'brush kit': '鼓刷替代鼓棒，以沙沙声和柔和脉冲维持时间，却不盖过留白。',
  'upright bass': '温暖、带木质共鸣的低音，用行走线与延音描绘调式章节的深度。',
  '电钢琴': '电信号带来清脆的起音与金属泛音，放克切分让它同时成为和声与节奏乐器。',
  'synth bass': '合成器低音把音域推到更深，让融合爵士在俱乐部与摇滚音量之间取得重心。',
  '放克鼓组': '重音落在反拍与切分处，鼓组不再只是伴奏，而是复合节拍的主发动机。',
  '效果器小号': '延迟、混响与失真把小号拉出真实空间，形成融合爵士特有的电气轮廓。',
};

let currentEra = eras[0];
let currentTrack = 0;
let isPlaying = false;
let hasPlayed = false;
let muted = false;
let rpm = 33.333333;
let story;

renderEras();

const turntable = new Turntable({
  svg: document.querySelector('#turntable'),
  onTrackChange: (trackIndex) => {
    currentTrack = trackIndex;
    updateRecordUI();
    engine.setEra(currentEra, currentTrack);
    if (isPlaying) void startPlayback();
  },
  onToggle: () => void togglePlayback(),
  onNeedleDrop: () => engine.needleDrop(),
});

const visualizer = new Visualizer(document.querySelector('#visualizer'), engine);

story = new ScrollStory({
  onEraChange: (eraId) => applyTheme(eraById.get(eraId)),
});

bindControls();
updateRecordUI();
applyTheme(currentEra);

function renderEras() {
  eraStack.innerHTML = eras.map((era) => `
    <section class="era" id="era-${era.id}" data-era-section="${era.id}" aria-labelledby="title-${era.id}">
      <div class="era-heading" data-reveal>
        <span class="era-number">CHAPTER ${era.number}</span>
        <span class="era-years">${era.years}</span>
      </div>
      <div class="era-layout">
        <div class="era-art" data-parallax="0.035" data-art-reveal>
          <button class="sleeve-stack" type="button" data-play-era="${era.id}" aria-label="播放${era.title}章节">
            <span class="sleeve-disc" aria-hidden="true"></span>
            <span class="sleeve">
              <span class="cover-top"><span>THE LISTENING ROOM</span><span>${era.number}</span></span>
              <span class="cover-shape one" aria-hidden="true"></span>
              <span class="cover-shape two" aria-hidden="true"></span>
              <span class="cover-title"><small>${era.english}</small><strong>${era.coverLine}</strong></span>
              <span class="cover-bottom"><span>${era.years}</span><span>33⅓ RPM · STEREO</span></span>
            </span>
          </button>
          <p class="art-caption">CLICK THE SLEEVE TO DROP THE NEEDLE</p>
        </div>
        <div class="era-copy">
          <h2 id="title-${era.id}" data-reveal>${era.title}<em>${era.english}</em></h2>
          <p class="era-subtitle" data-reveal>${era.subtitle}</p>
          <p class="era-description" data-reveal>${era.description}</p>
          <div class="instrument-line" data-reveal>
            ${era.instruments.map((instrument) => `<button class="instrument-chip" type="button" data-archive-instrument="${instrument.trim()}">${instrument.trim()}</button>`).join('')}
          </div>
          <div class="spec-grid" data-reveal>
            <div><span>TEMPO</span><strong>${era.bpm} BPM</strong></div>
            <div><span>METER</span><strong>${era.meter}</strong></div>
            <div><span>TONAL CENTER</span><strong>${era.key}</strong></div>
          </div>
          <div class="archive-block" data-reveal>
            <div class="block-title"><h3>人物小档案</h3><span>OPEN NOTE ↗</span></div>
            <div class="archive-grid">
              ${era.people.map((person, index) => `
                <button class="archive-card" type="button" data-archive-person="${era.id}:${index}">
                  <strong>${person.name}</strong>
                  <span>${person.role}</span>
                  <b>↗</b>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="chord-block" data-reveal>
            <div class="block-title"><h3>和声颜色</h3><span>HARMONIC PALETTE</span></div>
            <div class="chord-grid">
              ${era.chords.map((chord, index) => `
                <button class="chord-card" type="button" style="--chord-color:${chord.color}" data-archive-chord="${era.id}:${index}">
                  <strong>${chord.name}</strong>
                  <span>${chord.detail}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    </section>
  `).join('');
}

function bindControls() {
  document.querySelector('#hero-play').addEventListener('click', () => void togglePlayback());
  document.querySelector('#play-toggle').addEventListener('click', () => void togglePlayback());
  document.querySelector('#mini-play').addEventListener('click', () => void togglePlayback());
  document.querySelector('#sound-status').addEventListener('click', () => void togglePlayback());

  document.querySelector('#mini-prev').addEventListener('click', () => stepTrack(-1));
  document.querySelector('#mini-next').addEventListener('click', () => stepTrack(1));

  document.querySelectorAll('[data-rpm]').forEach((button) => {
    button.addEventListener('click', () => {
      rpm = Number(button.dataset.rpm);
      engine.setSpeed(rpm);
      turntable.setRpm(rpm);
      document.querySelectorAll('[data-rpm]').forEach((item) => {
        const active = Number(item.dataset.rpm) === rpm;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      updateSignalStatus();
    });
  });

  const volume = document.querySelector('#volume');
  volume.addEventListener('input', () => {
    const value = Number(volume.value);
    engine.setVolume(value / 100);
    document.querySelector('#volume-value').value = String(value);
  });

  document.querySelector('#vinyl-toggle').addEventListener('click', (event) => {
    const button = event.currentTarget;
    const enabled = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(enabled));
    button.classList.toggle('is-on', enabled);
    engine.setVinylEnabled(enabled);
  });

  document.querySelector('#mute-toggle').addEventListener('click', () => setMuted(!muted));
  document.querySelector('#mini-mute').addEventListener('click', () => setMuted(!muted));

  document.querySelectorAll('[data-play-era]').forEach((button) => {
    button.addEventListener('click', () => {
      const era = eraById.get(button.dataset.playEra);
      if (era) void selectEra(era.id, { autoplay: true });
    });
  });

  document.addEventListener('click', (event) => {
    const personButton = event.target.closest('[data-archive-person]');
    const chordButton = event.target.closest('[data-archive-chord]');
    const instrumentButton = event.target.closest('[data-archive-instrument]');
    if (personButton) {
      const [eraId, index] = personButton.dataset.archivePerson.split(':');
      const person = eraById.get(eraId).people[Number(index)];
      openArchive('PEOPLE / ARCHIVE NOTE', person.name, person.note, person.role);
    }
    if (chordButton) {
      const [eraId, index] = chordButton.dataset.archiveChord.split(':');
      const chord = eraById.get(eraId).chords[Number(index)];
      openArchive('HARMONY / COLOR STUDY', chord.name, chord.detail, eraById.get(eraId).english);
    }
    if (instrumentButton) {
      const name = instrumentButton.dataset.archiveInstrument;
      openArchive('INSTRUMENT / FIELD NOTE', name, instrumentNotes[name] || '乐队里的声音角色与音色档案。', currentEra.english);
    }
  });

  document.querySelector('#archive-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

async function togglePlayback() {
  if (isPlaying) {
    engine.pause();
    isPlaying = false;
    updatePlaybackUI();
    return;
  }
  await startPlayback();
}

async function startPlayback() {
  try {
    await engine.play(currentEra, currentTrack);
    isPlaying = true;
    hasPlayed = true;
    updatePlaybackUI();
  } catch (error) {
    document.querySelector('#sound-status-text').textContent = '声音不可用';
    document.querySelector('#signal-status').textContent = 'AUDIO UNAVAILABLE';
  }
}

async function selectEra(eraId, { track = 0, autoplay = false } = {}) {
  const era = eraById.get(eraId);
  if (!era) return;
  currentEra = era;
  currentTrack = track;
  story.activate(eraId, true);
  updateRecordUI();
  engine.setEra(currentEra, currentTrack);
  if (autoplay || isPlaying) await startPlayback();
}

function stepTrack(direction) {
  const next = currentTrack + direction;
  if (next >= 0 && next < currentEra.tracks.length) {
    currentTrack = next;
    updateRecordUI();
    engine.setEra(currentEra, currentTrack);
    if (isPlaying) void startPlayback();
    return;
  }

  const eraIndex = eras.findIndex((era) => era.id === currentEra.id);
  const nextEra = eras[(eraIndex + direction + eras.length) % eras.length];
  void selectEra(nextEra.id, { track: 0, autoplay: isPlaying });
}

function updateRecordUI() {
  const track = currentEra.tracks[currentTrack];
  document.querySelector('#current-era-number').textContent = currentEra.number;
  document.querySelector('#current-era-en').textContent = currentEra.english;
  document.querySelector('#track-counter').textContent = `TRACK ${String(currentTrack + 1).padStart(2, '0')} / 03`;
  document.querySelector('#track-title').textContent = track.title;
  document.querySelector('#mini-era').textContent = `${currentEra.number} · ${currentEra.english}`;
  document.querySelector('#mini-title').textContent = track.title;
  miniPlayer.style.setProperty('--mini-accent', currentEra.palette.cover);
  turntable.setEra(currentEra, currentTrack);
  updateSignalStatus();
}

function updatePlaybackUI() {
  document.body.dataset.playing = String(isPlaying);
  document.querySelector('#hero-play .button-label').textContent = isPlaying ? '暂停播放' : hasPlayed ? '继续播放' : '放下唱针';
  document.querySelector('#play-toggle').setAttribute('aria-label', isPlaying ? '暂停' : '播放');
  document.querySelector('#mini-play').setAttribute('aria-label', isPlaying ? '暂停' : '播放');
  document.querySelector('#player-state-text').textContent = isPlaying ? 'PLAYING' : hasPlayed ? 'PAUSED' : 'READY';
  document.querySelector('#sound-status-text').textContent = isPlaying ? '声音已解锁' : hasPlayed ? '声音已暂停' : '声音未解锁';
  document.querySelector('#sound-status').classList.toggle('is-live', hasPlayed);
  turntable.setPlaying(isPlaying);
  updateSignalStatus();
}

function updateSignalStatus() {
  document.querySelector('#signal-status').textContent = isPlaying
    ? `${rpm > 40 ? '45' : '33⅓'} RPM · SIGNAL LIVE`
    : hasPlayed
      ? 'SIGNAL IDLE'
      : 'WAITING FOR NEEDLE';
}

function setMuted(next) {
  muted = next;
  engine.setMuted(muted);
  const muteButton = document.querySelector('#mute-toggle');
  muteButton.setAttribute('aria-pressed', String(muted));
  muteButton.classList.toggle('is-on', muted);
  const miniMute = document.querySelector('#mini-mute');
  miniMute.textContent = muted ? 'UNMUTE' : 'MUTE';
  miniMute.classList.toggle('is-muted', muted);
  miniMute.setAttribute('aria-label', muted ? '取消静音' : '静音');
}

function applyTheme(era) {
  if (!era) return;
  document.body.dataset.era = era.id;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', era.palette.paper);
  document.querySelectorAll('[data-era-nav]').forEach((button) => {
    const active = button.dataset.eraNav === era.id;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-current', String(active));
  });
}

function openArchive(kicker, title, body, tag) {
  document.querySelector('#archive-kicker').textContent = kicker;
  document.querySelector('#archive-title').textContent = title;
  document.querySelector('#archive-body').textContent = body;
  document.querySelector('#archive-tag').textContent = tag;
  if (!dialog.open) dialog.showModal();
}
