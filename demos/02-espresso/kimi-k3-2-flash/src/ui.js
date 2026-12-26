import * as THREE from 'three';
import { PARTS_INFO } from './partsData.js';

export function setupUI({ machine, animator, cameraRig, applySkin }) {
  const $ = (id) => document.getElementById(id);

  const btnExplode = $('btn-explode');
  const slider = $('explode-slider');
  const explodeValue = $('explode-value');
  const btnLabels = $('btn-labels');
  const btnBrew = $('btn-brew');
  const brewBtnText = $('brew-btn-text');
  const btnSteam = $('btn-steam');
  const btnCollapse = $('btn-collapse');
  const panel = $('control-panel');
  const skinCaption = $('skin-caption');

  const partCard = $('part-card');
  const partTag = $('part-tag');
  const partName = $('part-name');
  const partSub = $('part-sub');
  const partMaterial = $('part-material');
  const partFunction = $('part-function');
  const partCraft = $('part-craft');
  const partClose = $('part-close');

  const readoutBar = $('readout-bar');
  const readoutTime = $('readout-time');
  const statusDot = $('status-dot');
  const statusText = $('status-text');

  let labelsVisible = false;
  let selectedPartId = null;
  let currentSkin = 'silver';

  function updateSliderVisual(v01) {
    const pct = Math.round(v01 * 100);
    slider.value = String(pct);
    explodeValue.textContent = `${pct}%`;
    slider.style.background = `linear-gradient(to right, var(--accent) ${pct}%, rgba(80,62,42,0.15) ${pct}%)`;
    const isExploded = v01 > 0.02;
    btnExplode.textContent = isExploded ? '复原装配' : '一键拆解';
  }

  function setExplodeUI(v01, { syncSlider = true } = {}) {
    animator.setExplodeTarget(v01);
    if (syncSlider) updateSliderVisual(v01);
  }

  let isDraggingSlider = false;
  slider.addEventListener('pointerdown', () => { isDraggingSlider = true; });
  window.addEventListener('pointerup', () => { isDraggingSlider = false; });
  slider.addEventListener('blur', () => { isDraggingSlider = false; });
  slider.addEventListener('input', () => {
    const v = Number(slider.value) / 100;
    updateSliderVisual(v);
    animator.setExplodeTarget(v);
  });

  // ---------- 零件标注引脚 ----------
  const labelsLayer = $('labels-layer');
  const pinRecords = [];
  machine.labelAnchors.forEach(({ partId, anchor }) => {
    const info = PARTS_INFO[partId];
    if (!info || !info.pin) return;
    const btn = document.createElement('button');
    btn.className = 'part-pin';
    btn.type = 'button';
    btn.dataset.partId = partId;
    btn.innerHTML = `<span class="pin-dot">${info.code}</span><span class="pin-line"></span><span class="pin-label">${info.short || info.name}</span>`;
    btn.style.display = 'none';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showPart(partId);
    });
    labelsLayer.appendChild(btn);
    pinRecords.push({
      partId, anchor, el: btn,
      dot: btn.querySelector('.pin-dot'),
      line: btn.querySelector('.pin-line'),
      label: btn.querySelector('.pin-label'),
      width: (info.short || info.name).length * 12 + 22,
    });
  });

  function setLabelsVisible(vis) {
    labelsVisible = vis;
    btnLabels.setAttribute('aria-pressed', String(vis));
    if (!vis) {
      for (const r of pinRecords) r.el.style.display = 'none';
    }
  }

  btnLabels.addEventListener('click', () => setLabelsVisible(!labelsVisible));

  function showPart(partId) {
    const info = PARTS_INFO[partId];
    if (!info) return;
    selectedPartId = partId;
    partTag.textContent = `${info.category} · ${info.code}`;
    partName.textContent = info.name;
    partSub.textContent = info.sub;
    partMaterial.textContent = info.material;
    partFunction.textContent = info.function;
    partCraft.textContent = info.craft;
    partCard.classList.remove('hidden');
    for (const r of pinRecords) r.el.classList.toggle('selected', r.partId === partId);
  }

  function hidePart() {
    selectedPartId = null;
    partCard.classList.add('hidden');
    for (const r of pinRecords) r.el.classList.remove('selected');
  }

  partClose.addEventListener('click', hidePart);

  // ---------- 主按钮 ----------
  btnExplode.addEventListener('click', () => {
    const next = animator.explodeTarget > 0.02 ? 0 : 1;
    setExplodeUI(next);
    if (next === 1) {
      setLabelsVisible(true);
      showPart('grouphead');
      cameraRig.goTo('explode');
      setActiveCamBtn('explode');
    } else {
      setLabelsVisible(false);
      hidePart();
      cameraRig.goTo('main');
      setActiveCamBtn('main');
    }
  });

  btnBrew.addEventListener('click', () => {
    animator.toggleBrew();
  });

  btnSteam.addEventListener('click', () => {
    animator.toggleSteam();
  });

  btnCollapse.addEventListener('click', () => {
    panel.classList.toggle('collapsed');
  });

  // ---------- 皮肤切换 ----------
  function setSkin(key) {
    const s = applySkin(key, machine.root);
    currentSkin = key;
    if (s && s.caption) skinCaption.textContent = s.caption;
    document.querySelectorAll('.skin-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.skin === key);
    });
  }

  document.querySelectorAll('.skin-btn').forEach((btn) => {
    btn.addEventListener('click', () => setSkin(btn.dataset.skin));
  });

  // ---------- 相机预设 ----------
  const camButtons = Array.from(document.querySelectorAll('.cam-btn'));
  function setActiveCamBtn(key) {
    camButtons.forEach((b) => b.classList.toggle('active', b.dataset.cam === key));
  }
  function goPreset(key) {
    if (key === 'explode') {
      setExplodeUI(1);
      setLabelsVisible(true);
      showPart('grouphead');
    }
    cameraRig.goTo(key);
    setActiveCamBtn(key);
  }
  camButtons.forEach((btn) => {
    btn.addEventListener('click', () => goPreset(btn.dataset.cam));
  });
  cameraRig.controls.addEventListener('start', () => {
    camButtons.forEach((b) => b.classList.remove('active'));
  });

  // ---------- 状态回调（由动画器触发） ----------
  function onStateChange(type, active) {
    if (type === 'brew') {
      btnBrew.classList.toggle('active', active);
      brewBtnText.textContent = active ? '停止萃取' : '开始萃取';
      if (active) {
        setActiveCamBtn('');
        setLabelsVisible(false);
        hidePart();
      } else {
        cameraRig.goTo('main');
        setActiveCamBtn('main');
      }
    } else if (type === 'steam') {
      btnSteam.setAttribute('aria-pressed', String(active));
    }
  }

  // ---------- 键盘快捷键 ----------
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      btnExplode.click();
    } else if (e.key === 'b' || e.key === 'B') {
      animator.toggleBrew();
    } else if (e.key === 's' || e.key === 'S') {
      animator.toggleSteam();
    } else if (e.key >= '1' && e.key <= '5') {
      const keys = ['main', 'group', 'gauge', 'explode', 'top'];
      goPreset(keys[Number(e.key) - 1]);
    }
  });

  // ---------- 每帧更新：3D 引脚投影 & 实时数据 ----------
  const projV = new THREE.Vector3();
  let lastHudMs = 0;

  function update(camera) {
    const w = window.innerWidth, h = window.innerHeight;

    if (labelsVisible) {
      // 采集 UI 面板占用矩形，避免引脚标签盖住 UI 或互相重叠
      const avoidRects = [];
      const pushRect = (el, pad = 8) => {
        if (!el) return;
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) avoidRects.push({ x0: r.left - pad, y0: r.top - pad, x1: r.right + pad, y1: r.bottom + pad });
      };
      pushRect(panel);
      if (!partCard.classList.contains('hidden')) pushRect(partCard);
      pushRect(document.querySelector('.camera-bar'));
      pushRect(document.querySelector('.brand-header'));

      // 先计算所有圆点屏幕坐标并加入避让矩形，防止标签压到别的编号圆点
      const dotPositions = [];
      for (const r of pinRecords) {
        r.anchor.obj.updateWorldMatrix(true, false);
        projV.copy(r.anchor.local).applyMatrix4(r.anchor.obj.matrixWorld);
        projV.project(camera);
        if (projV.z <= 1 && projV.z >= -1) {
          const ax = (projV.x * 0.5 + 0.5) * w;
          const ay = (-projV.y * 0.5 + 0.5) * h;
          dotPositions.push({ x: ax, y: ay });
          avoidRects.push({ x0: ax - 17, y0: ay - 17, x1: ax + 17, y1: ay + 17 });
        } else {
          dotPositions.push(null);
        }
      }

      const placed = [];
      const overlaps = (a, b) => !(a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1);
      const internalOnly = new Set(['boilers', 'plumbing', 'electronics', 'tank']);
      for (let idx = 0; idx < pinRecords.length; idx++) {
        const r = pinRecords[idx];
        const dp = dotPositions[idx];
        if (!dp) { r.el.style.display = 'none'; continue; }
        // 机身闭合时内部/后置零件不显示悬浮引脚，避免指向外壳内部造成误导
        if (animator.explodeCurrent < 0.12 && internalOnly.has(r.partId)) { r.el.style.display = 'none'; continue; }
        const sx = dp.x, sy = dp.y;
        if (sx < 0 || sx > w || sy < 0 || sy > h) { r.el.style.display = 'none'; continue; }

        const lw = r.width;
        // 优先朝远离画面中心的一侧展开，按候选偏移避开 UI 与已放置标签
        const preferRight = sx < w * 0.52;
        const dirs = preferRight ? [1, -1] : [-1, 1];
        const dys = [0, -36, 36, -72, 72, -108, 108];
        let chosen = null;
        outer: for (const dir of dirs) {
          for (const dy of dys) {
            const lx = dir === 1 ? sx + 18 : sx - 18 - lw;
            const ly = sy + dy - 13;
            const box = { x0: lx - 4, y0: ly - 3, x1: lx + lw + 4, y1: ly + 29 };
            if (box.x0 < 6 || box.x1 > w - 6 || box.y0 < 6 || box.y1 > h - 6) continue;
            if (avoidRects.some((ar) => overlaps(box, ar))) continue;
            if (placed.some((pb) => overlaps(box, pb))) continue;
            chosen = { dir, dy, lx, ly };
            placed.push(box);
            break outer;
          }
        }
        if (!chosen) { r.el.style.display = 'none'; continue; }

        r.el.style.display = 'block';
        r.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
        // 标签位置
        r.label.style.left = `${chosen.dir === 1 ? 18 : chosen.dir * 18 - lw}px`;
        r.label.style.right = 'auto';
        r.label.style.top = `${chosen.dy - 13}px`;
        // 引线连接圆点(0,0)与标签中心
        const tx = chosen.dir === 1 ? 20 : -20;
        const ty = chosen.dy;
        const dist = Math.hypot(tx, ty);
        const ang = Math.atan2(ty, tx);
        r.line.style.width = `${Math.max(4, dist).toFixed(1)}px`;
        r.line.style.transform = `rotate(${ang}rad)`;
      }
    }

    // HUD 12Hz 节流刷新
    if (performance.now() - lastHudMs > 80) {
      lastHudMs = performance.now();
      readoutBar.innerHTML = `${animator.pressureBar.toFixed(1)} <small>BAR</small>`;
      readoutTime.innerHTML = `${(animator.brewActive ? animator.brewElapsed : 0).toFixed(1).padStart(4, '0')} <small>s</small>`;

      if (animator.brewActive) {
        statusDot.className = 'status-dot brewing';
        statusText.textContent = `萃取中 · ${animator.pressureBar.toFixed(1)} BAR`;
      } else if (animator.steamOn) {
        statusDot.className = 'status-dot steam';
        statusText.textContent = `蒸汽水雾开启 · 锅炉 ${animator.boilerBar.toFixed(2)} BAR`;
      } else if (animator.explodeCurrent > 0.03) {
        statusDot.className = 'status-dot';
        statusText.textContent = `结构拆解 · ${Math.round(animator.explodeCurrent * 100)}%`;
      } else {
        statusDot.className = 'status-dot';
        statusText.textContent = `恒温待机 · ${animator.tempC.toFixed(1)}°C`;
      }

      // 滑块与读数跟随拆解进度（用户正在拖拽时不回写滑块位置）
      const curPct = Math.round(animator.explodeCurrent * 100);
      const tgtPct = Math.round(animator.explodeTarget * 100);
      if (!isDraggingSlider) {
        const showPct = curPct === tgtPct ? tgtPct : curPct;
        if (Number(slider.value) !== showPct) slider.value = String(showPct);
        explodeValue.textContent = `${showPct}%`;
        slider.style.background = `linear-gradient(to right, var(--accent) ${showPct}%, rgba(80,62,42,0.15) ${showPct}%)`;
      } else {
        explodeValue.textContent = `${Math.round(Number(slider.value))}%`;
      }
    }
  }

  return {
    setExplodeUI, setLabelsVisible, setSkin, showPart, hidePart, goPreset, onStateChange, update,
    get selectedPartId() { return selectedPartId; },
    get currentSkin() { return currentSkin; },
  };
}
