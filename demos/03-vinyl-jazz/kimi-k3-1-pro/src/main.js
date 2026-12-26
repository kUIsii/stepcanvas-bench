import { eras, instruments } from './eras.js';
import { JazzAudioEngine } from './audio-engine.js';
import { Turntable } from './turntable.js';
import { Visualizer } from './visualizer.js';
import { initScroll } from './scroll.js';

const $ = id => document.getElementById(id);
const audio = new JazzAudioEngine();
audio.init(eras);
let currentEra = 0;
let toastTimer;

const turntable = new Turntable({
  onPlay: togglePlay,
  onTrack: selectTrack,
  onRPM: changeRPM
});
new Visualizer(audio);

function buildEras() {
  $('era-list').innerHTML = eras.map((era, index) => `
    <article class="era-card ${index === 0 ? 'current' : ''}" id="era-${index}" data-era="${index}" style="--accent:${era.accent};--cover-bg:${era.sleeve};--cover-ink:${era.ink};--cover-pattern:${era.pattern}">
      <span class="era-number">0${index + 1} / 04</span>
      <div class="era-art" role="button" tabindex="0" aria-label="播放${era.title}唱片" data-play-era="${index}">
        <div class="sleeve"><span class="cover-series">${era.series}</span><strong>${era.cover.join('<br>')}</strong><span class="cover-bottom">${era.years}<br>${era.key} · ${era.bpm} BPM</span></div>
        <span class="art-disc" aria-hidden="true"></span>
      </div>
      <div class="era-copy"><div class="era-kicker">${era.years} — ${era.english.toUpperCase()}</div><h3>${era.title}<em>${era.english}</em></h3><p>${era.description}</p><div class="era-tags">${era.tags.map(tag => `<span>${tag}</span>`).join('')}</div><button class="people-link" data-people="${index}" aria-label="阅读${era.title}代表人物档案">代表人物 ↗</button></div>
      <div class="era-actions"><button class="era-play ${index === 0 ? 'playing-source' : ''}" data-play-era="${index}" aria-label="播放${era.title}"><span class="play-triangle"></span></button><small>PUT THE NEEDLE DOWN</small></div>
    </article>`).join('');
  document.querySelectorAll('[data-play-era]').forEach(button => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.playEra);
      if (index === currentEra && audio.playing) togglePlay();
      else selectEra(index, true);
    });
    button.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); button.click(); }
    });
  });
  document.querySelectorAll('[data-people]').forEach(button => button.addEventListener('click', () => showPeople(Number(button.dataset.people))));
}

function selectEra(index, shouldPlay = false) {
  currentEra = (index + eras.length) % eras.length;
  const era = eras[currentEra];
  audio.setEra(eras, currentEra, 0);
  turntable.track = 0;
  turntable.setEra(era);
  turntable.setTrackName(era);
  if (audio.playing) turntable.selectTrack(0);
  updateEraUI();
  if (shouldPlay && !audio.playing) togglePlay();
}

function updateEraUI() {
  const era = eras[currentEra];
  const trackName = era.tracks[turntable.track];
  $('era-caption').textContent = `SIDE ${String.fromCharCode(65 + turntable.track)} · ${era.years}`;
  $('track-title').textContent = trackName;
  $('track-subtitle').textContent = `${era.englishTrack} · ${era.years}`;
  $('mini-title').textContent = trackName;
  $('mini-era').textContent = `${era.english.toUpperCase()} · ${era.years}`;
  $('mini-vinyl').style.setProperty('--red', era.color);
  document.documentElement.style.setProperty('--red', era.id === 'cool' ? '#496b7b' : era.id === 'fusion' ? '#8c6637' : era.id === 'bebop' ? '#315f87' : '#a94230');
  $('record-sleeve').style.background = era.sleeve;
  $('record-sleeve').style.color = era.ink;
  $('record-sleeve').innerHTML = `<span>${era.cover.slice(0, 2).join('<br>')}</span><small>${era.series}<br>${era.years}</small>`;
  document.querySelectorAll('.era-card').forEach((card, index) => card.classList.toggle('current', index === currentEra));
  document.querySelectorAll('.era-play').forEach((button, index) => button.classList.toggle('is-playing', index === currentEra && audio.playing));
  document.querySelectorAll('[data-era-link]').forEach((button, index) => button.classList.toggle('active', index === currentEra));
}

async function togglePlay() {
  try {
    const playing = await audio.togglePlay();
    document.body.classList.toggle('is-playing', playing);
    turntable.setPlaying(playing);
    $('listen-label').textContent = playing ? '暂停聆听' : '继续聆听';
    $('play-button').setAttribute('aria-label', playing ? '暂停' : '播放');
    document.querySelectorAll('.era-play').forEach((button, index) => button.classList.toggle('is-playing', playing && index === currentEra));
    $('sound-top-label').textContent = playing ? '此刻正在发声' : '声音已就绪';
    $('mini-play').setAttribute('aria-label', playing ? '暂停' : '播放');
  } catch (error) {
    console.warn('音频设备暂不可用，请再次点击播放。');
    toast('音频设备暂不可用，请再次点击播放。');
  }
}

function selectTrack(track) {
  audio.setTrack(track);
  turntable.setTrackName(eras[currentEra]);
  updateEraUI();
  toast(`落针于第 ${track + 1} 轨 · ${eras[currentEra].tracks[track]}`);
}

function changeRPM(rpm) {
  audio.setRPM(rpm);
  turntable.setRPM(rpm);
  turntable.setTrackName(eras[currentEra]);
  document.querySelectorAll('[data-rpm]').forEach(button => button.classList.toggle('active', Number(button.dataset.rpm) === rpm));
  toast(rpm === 45 ? '45 RPM · 速度提高，音高更明亮' : '33⅓ RPM · 恢复唱片原始速度');
}

function setMuted() {
  audio.setMuted(!audio.muted);
  ['mute-button', 'mini-mute'].forEach(id => {
    $(id).classList.toggle('muted', audio.muted);
    $(id).textContent = audio.muted ? '∅' : '♪';
    $(id).setAttribute('aria-pressed', String(audio.muted));
  });
  $('sound-top-label').textContent = audio.muted ? '声音已静音' : audio.playing ? '此刻正在发声' : '声音已就绪';
  toast(audio.muted ? '已静音 · 唱片仍在转动' : '声音已恢复');
}

function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').classList.add('show');
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2400);
}

function showPeople(index) {
  const era = eras[index];
  $('dialog-content').innerHTML = `<span class="dialog-kicker">PEOPLE OF ${era.english.toUpperCase()} · ${era.years}</span><h2>改变声音的人</h2>${era.people.map(person => `<div class="person-entry"><h3>${person.name} <small>${person.year}</small></h3><span class="dialog-kicker">${person.tag}</span><p>${person.detail}</p></div>`).join('')}`;
  $('archive-dialog').showModal();
}

function bindControls() {
  $('listen-button').addEventListener('click', togglePlay);
  $('mini-play').addEventListener('click', togglePlay);
  $('mini-prev').addEventListener('click', () => selectEra(currentEra - 1, true));
  $('mini-next').addEventListener('click', () => selectEra(currentEra + 1, true));
  $('volume').addEventListener('input', event => audio.setVolume(Number(event.target.value) / 100));
  $('noise-toggle').addEventListener('click', () => {
    audio.setNoise(!audio.noiseEnabled);
    $('noise-toggle').classList.toggle('active', audio.noiseEnabled);
    $('noise-toggle').setAttribute('aria-pressed', String(audio.noiseEnabled));
  });
  ['mute-button', 'mini-mute', 'sound-top'].forEach(id => $(id).addEventListener('click', setMuted));
  document.querySelectorAll('[data-instrument]').forEach(button => button.addEventListener('click', () => {
    const item = instruments[button.dataset.instrument];
    $('dialog-content').innerHTML = `<span class="dialog-kicker">${item.kicker}</span><h2>${item.title}</h2><h3>${item.subtitle}</h3><p>${item.text}</p><div class="dialog-detail">${item.detail}</div>`;
    $('archive-dialog').showModal();
  }));
  $('dialog-close').addEventListener('click', () => $('archive-dialog').close());
  $('archive-dialog').addEventListener('click', event => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.currentTarget.close();
  });
}

buildEras();
bindControls();
updateEraUI();
initScroll(index => selectEra(index, false));
