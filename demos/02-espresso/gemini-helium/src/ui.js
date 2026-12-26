import * as THREE from 'three';
import { SKINS, CAMERA_PRESETS, PARTS_META } from './config.js';

export function createUI({
  camera,
  animator,
  onSelectSkin,
  onSelectCamera,
  onReset,
}) {
  const skinGroup = document.getElementById('skin-group');
  const camGroup = document.getElementById('camera-group');
  const btnExplode = document.getElementById('btn-explode');
  const explodeLabel = document.getElementById('explode-label');
  const explodeSlider = document.getElementById('explode-slider');
  const explodeVal = document.getElementById('explode-val');
  const btnBrew = document.getElementById('btn-brew');
  const brewLabel = document.getElementById('brew-label');
  const btnSteam = document.getElementById('btn-steam');
  const btnLabels = document.getElementById('btn-labels');
  const btnReset = document.getElementById('btn-reset');
  const statusPill = document.getElementById('status-pill');
  const statusText = document.getElementById('status-text');
  const statusMeta = document.getElementById('status-meta');
  const pinsLayer = document.getElementById('pins-layer');
  const partCard = document.getElementById('part-card');
  const partClose = document.getElementById('part-close');
  const partIndex = document.getElementById('part-index');
  const partName = document.getElementById('part-name');
  const partSubtitle = document.getElementById('part-subtitle');
  const partMaterial = document.getElementById('part-material');
  const partCraft = document.getElementById('part-craft');
  const partRole = document.getElementById('part-role');

  let activeSkinId = SKINS[0].id;
  let activeCamId = CAMERA_PRESETS[0].id;
  let showPins = false;
  let selectedPartId = null;

  // Skin swatches
  const skinBtns = new Map();
  for (const skin of SKINS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `skin-btn${skin.id === activeSkinId ? ' active' : ''}`;
    btn.title = skin.fullName;
    btn.innerHTML = `<span class="skin-swatch" style="background:${skin.swatchPrimary};--accent-color:${skin.swatchAccent}"></span><span class="skin-name">${skin.name}</span>`;
    btn.addEventListener('click', () => setSkin(skin.id));
    skinGroup.appendChild(btn);
    skinBtns.set(skin.id, btn);
  }

  function setSkin(skinId) {
    const skin = SKINS.find((s) => s.id === skinId);
    if (!skin) return;
    activeSkinId = skin.id;
    skinBtns.forEach((b, id) => b.classList.toggle('active', id === skin.id));
    onSelectSkin(skin);
  }

  // Camera preset pills
  const camBtns = new Map();
  for (const preset of CAMERA_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cam-btn${preset.id === activeCamId ? ' active' : ''}`;
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      activeCamId = preset.id;
      camBtns.forEach((b, id) => b.classList.toggle('active', id === preset.id));
      onSelectCamera(preset);
    });
    camGroup.appendChild(btn);
    camBtns.set(preset.id, btn);
  }

  function markCameraActive(id) {
    activeCamId = id;
    camBtns.forEach((b, k) => b.classList.toggle('active', k === id));
  }

  // Explode toggle & continuous slider
  function syncSliderVisual(pct) {
    explodeSlider.value = String(Math.round(pct));
    explodeSlider.style.setProperty('--pct', `${pct}%`);
    explodeVal.textContent = `${Math.round(pct)}%`;
    const isExp = pct >= 50;
    btnExplode.classList.toggle('active', isExp);
    btnExplode.setAttribute('aria-pressed', String(isExp));
    explodeLabel.textContent = isExp ? '一键复原' : '一键拆解';
  }

  btnExplode.addEventListener('click', () => {
    const next = animator.state.explodeTarget >= 0.5 ? 0 : 1;
    animator.setExplode(next);
    syncSliderVisual(next * 100);
    if (next === 1) {
      markCameraActive('exploded');
      onSelectCamera(CAMERA_PRESETS.find((c) => c.id === 'exploded'));
    } else if (activeCamId === 'exploded') {
      markCameraActive('hero');
      onSelectCamera(CAMERA_PRESETS[0]);
    }
  });

  explodeSlider.addEventListener('input', (e) => {
    const pct = Number(e.target.value);
    animator.setExplode(pct / 100);
    syncSliderVisual(pct);
  });

  // Brew & Steam actions
  btnBrew.addEventListener('click', () => {
    animator.toggleBrew();
  });

  btnSteam.addEventListener('click', () => {
    animator.toggleSteam();
  });

  // Annotation pins & part spec card
  const pinEls = new Map();
  for (const meta of PARTS_META) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'part-pin';
    el.innerHTML = `<span class="pin-num">${meta.index}</span><span>${meta.name}</span>`;
    el.hidden = true;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      showPart(meta.id);
    });
    pinsLayer.appendChild(el);
    pinEls.set(meta.id, { el, meta });
  }

  function showPart(partId) {
    const meta = PARTS_META.find((p) => p.id === partId);
    if (!meta) {
      hidePart();
      return;
    }
    selectedPartId = meta.id;
    partIndex.textContent = meta.index;
    partName.textContent = meta.name;
    partSubtitle.textContent = meta.subtitle;
    partMaterial.textContent = meta.material;
    partCraft.textContent = meta.craft;
    partRole.textContent = meta.role;
    partCard.hidden = false;
    pinEls.forEach(({ el }, id) => el.classList.toggle('active', id === meta.id));
  }

  function hidePart() {
    selectedPartId = null;
    partCard.hidden = true;
    pinEls.forEach(({ el }) => el.classList.remove('active'));
  }

  partClose.addEventListener('click', hidePart);

  function setLabelsVisible(val) {
    showPins = Boolean(val);
    btnLabels.classList.toggle('active', showPins);
    btnLabels.setAttribute('aria-pressed', String(showPins));
    if (!showPins) {
      pinEls.forEach(({ el }) => { el.hidden = true; });
    }
  }

  btnLabels.addEventListener('click', () => setLabelsVisible(!showPins));

  btnReset.addEventListener('click', () => {
    hidePart();
    setLabelsVisible(false);
    syncSliderVisual(0);
    markCameraActive('hero');
    onReset();
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      animator.toggleBrew();
    } else if (e.key === 'e' || e.key === 'E') {
      btnExplode.click();
    } else if (e.key === 's' || e.key === 'S') {
      btnSteam.click();
    } else if (e.key === 'r' || e.key === 'R') {
      btnReset.click();
    } else if (['1', '2', '3', '4', '5'].includes(e.key)) {
      const idx = Number(e.key) - 1;
      const preset = CAMERA_PRESETS[idx];
      if (preset) {
        markCameraActive(preset.id);
        onSelectCamera(preset);
      }
    }
  });

  const projVec = new THREE.Vector3();

  function updateStatus(info) {
    // Sync explode button/slider if driven externally
    const pct = info.explode * 100;
    if (Math.abs(pct - Number(explodeSlider.value)) >= 1) {
      syncSliderVisual(pct);
    }

    btnBrew.classList.toggle('active', info.brewing);
    btnBrew.setAttribute('aria-pressed', String(info.brewing));
    brewLabel.textContent = info.brewing ? '停止萃取' : '开始萃取';

    btnSteam.classList.toggle('active', info.steamOn);
    btnSteam.setAttribute('aria-pressed', String(info.steamOn));

    if (info.brewing) {
      statusPill.dataset.mode = 'brewing';
      statusText.textContent = `萃取中 · ${info.brewTime.toFixed(1)}s`;
      statusMeta.textContent = `${info.pressure.toFixed(1)} BAR`;
    } else if (info.steamOn) {
      statusPill.dataset.mode = 'steam';
      statusText.textContent = `蒸汽输出 · 123°C`;
      statusMeta.textContent = `${info.steamPressure.toFixed(2)} BAR`;
    } else if (info.explode > 0.05) {
      statusPill.dataset.mode = 'idle';
      statusText.textContent = `结构拆解 · ${Math.round(info.explode * 100)}%`;
      statusMeta.textContent = `点击零件查看`;
    } else {
      statusPill.dataset.mode = 'idle';
      statusText.textContent = `待机保温 · ${info.brewTemp.toFixed(1)}°C`;
      statusMeta.textContent = `${info.pressure.toFixed(1)} BAR`;
    }
  }

  function updatePins(partAnchors) {
    if (!showPins) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    pinEls.forEach(({ el, meta }) => {
      const anchor = partAnchors.get(meta.id);
      if (!anchor) { el.hidden = true; return; }
      projVec.copy(anchor);
      projVec.project(camera);
      if (projVec.z < -1 || projVec.z > 1) {
        el.hidden = true;
        return;
      }
      const x = (projVec.x * 0.5 + 0.5) * w;
      const y = (-projVec.y * 0.5 + 0.5) * h;
      if (x < 30 || x > w - 30 || y < 56 || y > h - 86) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    });
  }

  return {
    setSkin,
    markCameraActive,
    syncSliderVisual,
    setLabelsVisible,
    showPart,
    hidePart,
    updateStatus,
    updatePins,
  };
}
