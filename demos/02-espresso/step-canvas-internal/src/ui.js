import * as THREE from 'three';

export function createUI(callbacks) {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const explodeRange = $('#explode-range');
  const explodeValue = $('#explode-value');
  const explodeToggle = $('#explode-toggle');
  const explodeText = $('#explode-action-text');
  const brewToggle = $('#brew-toggle');
  const brewText = $('#brew-action-text');
  const steamToggle = $('#steam-toggle');
  const labelsToggle = $('#labels-toggle');
  const status = $('#machine-status');
  const labelsRoot = $('#part-labels');
  const card = $('#part-card');
  const viewButtons = $$('.view-dock button');
  const skinButtons = $$('.skin-button');

  const labelItems = callbacks.labelDefs.map((def) => {
    const element = document.createElement('div');
    element.className = 'part-label';
    const text = document.createElement('span');
    text.textContent = def.label;
    element.append(text);
    labelsRoot.append(element);
    return { ...def, element };
  });

  function setExplode(value, updateSlider = true) {
    const percent = Math.round(value * 100);
    if (updateSlider) explodeRange.value = String(percent);
    explodeRange.style.setProperty('--range', `${percent}%`);
    explodeValue.textContent = `${percent}%`;
    explodeText.textContent = percent > 50 ? '复原整机' : '一键拆解';
    explodeToggle.classList.toggle('is-exploded', percent > 50);
  }

  function setSkin(key) {
    skinButtons.forEach((button) => button.classList.toggle('active', button.dataset.skin === key));
  }

  function setView(key) {
    viewButtons.forEach((button) => button.classList.toggle('active', button.dataset.view === key));
  }

  function setBrewing(active, completed = false) {
    brewText.textContent = active ? '停止萃取' : completed ? '再次萃取' : '开始萃取';
    brewToggle.classList.toggle('active', active);
    status.textContent = active ? '正在萃取' : completed ? '萃取完成' : '待机就绪';
    status.classList.toggle('brewing', active);
  }

  function setSteam(active) {
    steamToggle.setAttribute('aria-pressed', String(active));
    steamToggle.title = active ? '关闭蒸汽棒' : '开启蒸汽棒';
  }

  function setReadout(pressure, seconds, temperature = 93) {
    $('#pressure-value').textContent = `${pressure.toFixed(1)} BAR`;
    $('#pressure-bar').style.width = `${Math.min(pressure / 16 * 100, 100)}%`;
    const s = Math.max(0, Math.floor(seconds));
    $('#brew-time').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    $('#temp-value').textContent = `${temperature.toFixed(1)} °C`;
  }

  function showPart(info) {
    if (!info) { card.classList.remove('visible'); return; }
    $('#card-title').textContent = info.title || '机械部件';
    $('#card-copy').textContent = info.copy || '';
    $('#card-material').textContent = info.material || '';
    $('#card-process').textContent = info.process || '';
    card.classList.add('visible');
  }

  function updateLabels(camera, enabled) {
    labelsRoot.classList.toggle('visible', enabled);
    if (!enabled) return;
    const width = $('#viewport').clientWidth;
    const height = $('#viewport').clientHeight;
    const world = new THREE.Vector3();
    for (const item of labelItems) {
      item.anchor.getWorldPosition(world);
      world.project(camera);
      const visible = world.z > -1 && world.z < 1 && Math.abs(world.x) < 1.08 && Math.abs(world.y) < 1.08;
      item.element.style.display = visible ? 'flex' : 'none';
      if (visible) {
        item.element.style.left = `${(world.x * .5 + .5) * width}px`;
        item.element.style.top = `${(-world.y * .5 + .5) * height}px`;
      }
    }
  }

  explodeRange.addEventListener('input', () => {
    setExplode(Number(explodeRange.value) / 100, false);
    callbacks.onExplode(Number(explodeRange.value) / 100, 'slider');
  });
  explodeToggle.addEventListener('click', () => callbacks.onExplodeToggle());
  brewToggle.addEventListener('click', () => callbacks.onBrewToggle());
  steamToggle.addEventListener('click', () => callbacks.onSteamToggle());
  labelsToggle.addEventListener('change', () => callbacks.onLabels(labelsToggle.checked));
  $('#close-card').addEventListener('click', () => showPart(null));

  skinButtons.forEach((button) => button.addEventListener('click', () => callbacks.onSkin(button.dataset.skin)));
  viewButtons.forEach((button) => button.addEventListener('click', () => callbacks.onView(button.dataset.view)));

  window.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement) return;
    const key = event.key.toLowerCase();
    if (key === 'e') callbacks.onExplodeToggle();
    if (key === 'b') callbacks.onBrewToggle();
    const viewKeys = { '1': 'overview', '2': 'group', '3': 'gauge', '4': 'explode', '5': 'top' };
    if (viewKeys[key]) callbacks.onView(viewKeys[key]);
  });

  return { setExplode, setSkin, setView, setBrewing, setSteam, setReadout, showPart, updateLabels, setStatus: (text) => { status.textContent = text; } };
}
