import { HOTSPOTS, PARTS } from './partsInfo.js';

export function createUI({ explode, cameraRig, brew, mats, camera, onBrewClick, onInteract }) {
  const notifyInteract = () => { if (onInteract) onInteract(); };
  const $ = (id) => document.getElementById(id);
  const slider = $('explodeSlider');
  const valueEl = $('explodeValue');
  const explodeBtn = $('explodeBtn');
  const explodeBtnText = $('explodeBtnText');
  const skinList = $('skinList');
  const infoCard = $('infoCard');
  const brewBtn = $('brewBtn');
  const brewBtnText = $('brewBtnText');
  const steamBtn = $('steamBtn');
  const loading = $('loading');
  const camButtons = Array.from(document.querySelectorAll('.cam-btn'));

  let dragging = false;
  let activePart = null;
  let infoSource = 'part';
  let activeCamera = 'hero';
  let lastBrewText = '';

  /* ---------------- hotspots ---------------- */
  const hotspotContainer = $('hotspots');
  const hotspots = HOTSPOTS.map((h) => {
    const info = PARTS[h.partId];
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'hotspot is-hidden';
    el.textContent = info ? info.index : '·';
    el.title = info ? `${info.title} · 点击查看说明` : '查看零件说明';
    el.setAttribute('aria-label', info ? `查看 ${info.title} 说明` : '查看零件说明');
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      showInfo(h.partId, 'hotspot');
    });
    hotspotContainer.appendChild(el);
    return { partId: h.partId, anchor: h.anchor, el };
  });

  /* ---------------- info card ---------------- */
  function showInfo(partId, source = 'part') {
    const info = PARTS[partId];
    if (!info) return;
    activePart = partId;
    infoSource = source;
    $('infoIndex').textContent = info.index;
    $('infoIt').textContent = info.it;
    $('infoTitle').textContent = info.title;
    $('infoMaterial').textContent = info.material;
    $('infoFunction').textContent = info.function;
    $('infoProcess').textContent = info.process;
    infoCard.classList.remove('is-hidden');
    for (const h of hotspots) h.el.classList.toggle('is-active', h.partId === partId);
  }
  function hideInfo() {
    activePart = null;
    infoCard.classList.add('is-hidden');
    for (const h of hotspots) h.el.classList.remove('is-active');
  }
  $('infoClose').addEventListener('click', hideInfo);
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') hideInfo(); });

  /* ---------------- explode controls ---------------- */
  function syncExplodeLabels() {
    const pct = Math.round(explode.target * 100);
    if (!dragging) slider.value = String(pct);
    slider.style.setProperty('--fill', `${pct}%`);
    valueEl.textContent = `${pct}%`;
    const open = explode.target > 0.5;
    explodeBtnText.textContent = open ? '一键复原' : '一键拆解';
    explodeBtn.classList.toggle('is-open', open);
  }
  slider.addEventListener('pointerdown', () => { dragging = true; });
  const endDrag = () => { dragging = false; };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  slider.addEventListener('input', () => {
    const pct = Number(slider.value);
    explode.setTarget(pct / 100, { immediate: true });
    slider.style.setProperty('--fill', `${pct}%`);
    valueEl.textContent = `${pct}%`;
  });
  slider.addEventListener('change', () => { dragging = false; syncExplodeLabels(); });

  explodeBtn.addEventListener('click', () => {
    const open = explode.target <= 0.5;
    explode.setTarget(open ? 1 : 0);
    setActiveCamera(open ? 'exploded' : 'hero');
    cameraRig.goTo(open ? 'exploded' : 'hero');
    syncExplodeLabels();
    notifyInteract();
  });

  /* ---------------- camera presets ---------------- */
  function setActiveCamera(name) {
    activeCamera = name;
    for (const b of camButtons) b.classList.toggle('is-active', b.dataset.view === name);
  }
  for (const b of camButtons) {
    b.addEventListener('click', () => {
      const view = b.dataset.view;
      setActiveCamera(view);
      cameraRig.goTo(view);
      if (view === 'exploded') explode.setTarget(1);
      else explode.setTarget(0);
      syncExplodeLabels();
      notifyInteract();
    });
  }

  /* ---------------- skins ---------------- */
  const skinButtons = Array.from(skinList.querySelectorAll('.skin-option'));
  for (const b of skinButtons) {
    b.addEventListener('click', () => {
      const id = b.dataset.skin;
      mats.setSkin(id);
      for (const other of skinButtons) {
        const on = other === b;
        other.classList.toggle('is-active', on);
        other.setAttribute('aria-checked', String(on));
      }
      notifyInteract();
    });
  }

  /* ---------------- brew + steam ---------------- */
  brewBtn.addEventListener('click', () => {
    if (onBrewClick) onBrewClick();
    notifyInteract();
  });
  steamBtn.addEventListener('click', () => {
    brew.toggleSteam();
    notifyInteract();
  });

  /* ---------------- per-frame update ---------------- */
  function update() {
    syncExplodeLabels();

    // brew button state
    const s = brew.state;
    const text = s.mode === 'brewing' ? `萃取中 · ${s.pressure.toFixed(1)} BAR` : s.mode === 'done' ? '再萃一杯' : '开始萃取';
    if (text !== lastBrewText) {
      lastBrewText = text;
      brewBtnText.textContent = text;
    }
    brewBtn.classList.toggle('is-brewing', s.mode === 'brewing');
    steamBtn.classList.toggle('is-on', s.steamOn);
    steamBtn.setAttribute('aria-pressed', String(s.steamOn));

    // hotspots projection
    const t = explode.current;
    const w = window.innerWidth, h = window.innerHeight;
    for (const hs of hotspots) {
      let visible = t > 0.34;
      if (visible) {
        const p = explode.getAnchor(hs.partId, hs.anchor);
        p.project(camera);
        const x = (p.x * 0.5 + 0.5) * w;
        const y = (-p.y * 0.5 + 0.5) * h;
        if (p.z > 1 || x < 24 || x > w - 24 || y < 24 || y > h - 24) visible = false;
        hs.el.style.left = `${x.toFixed(1)}px`;
        hs.el.style.top = `${y.toFixed(1)}px`;
      }
      hs.el.classList.toggle('is-hidden', !visible);
    }
    if (activePart && infoSource === 'hotspot' && t < 0.12) hideInfo();
  }

  function hideLoading() {
    loading.classList.add('is-done');
  }

  syncExplodeLabels();
  return {
    update,
    showInfo,
    hideInfo,
    hideLoading,
    setActiveCamera,
    getActiveCamera: () => activeCamera,
    getActivePart: () => activePart,
    endDrag,
  };
}
