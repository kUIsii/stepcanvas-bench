// 黑胶唱机模块：SVG 精细机械结构 + 惯性转速 + 可拖拽唱臂与音轨圈落针
const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const rad = (deg) => (deg * Math.PI) / 180;

export class Turntable {
  constructor(svg, callbacks = {}) {
    this.svg = svg;
    this.cb = callbacks;
    this.cx = 264;
    this.cy = 256;
    this.vinylR = 198;
    this.labelR = 63;
    this.px = 520;
    this.py = 118;
    this.armL = 300;
    this.restAngle = -8.5;
    this.outerAngle = -26.4;
    this.innerAngle = -41.2;
    this.trackRadii = [174, 152, 130, 108];

    this.rpm = 33.3333;
    this.playing = false;
    this.track = 0;
    this.era = null;

    this.platterAngle = 12;
    this.omega = 0; // rad/s
    this.armAngle = this.restAngle;
    this.armTarget = this.restAngle;
    this.liftAmount = 1; // 1 = 抬起, 0 = 贴盘
    this.dragging = false;
    this.dragMoved = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.hoveredTrack = null;

    this.lastFrame = performance.now();
    this._build();
    this._bindEvents();
    this._tick = this._tick.bind(this);
    requestAnimationFrame(this._tick);
  }

  _build() {
    const s = this.svg;
    s.setAttribute('viewBox', '0 0 640 524');
    s.innerHTML = '';

    const defs = el('defs', {}, s);
    // 木质/烤漆底座渐变
    const plinthGrad = el('linearGradient', { id: 'plinthGrad', x1: '0', y1: '0', x2: '1', y2: '1' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#33261b' }, plinthGrad);
    el('stop', { offset: '50%', 'stop-color': '#241a12' }, plinthGrad);
    el('stop', { offset: '100%', 'stop-color': '#18110c' }, plinthGrad);

    const deckGrad = el('radialGradient', { id: 'deckGrad', cx: '45%', cy: '38%', r: '75%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#353432' }, deckGrad);
    el('stop', { offset: '100%', 'stop-color': '#1b1b1a' }, deckGrad);

    const metalGrad = el('linearGradient', { id: 'metalGrad', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#9e9a90' }, metalGrad);
    el('stop', { offset: '28%', 'stop-color': '#ece8df' }, metalGrad);
    el('stop', { offset: '52%', 'stop-color': '#b8b3a8' }, metalGrad);
    el('stop', { offset: '76%', 'stop-color': '#f3f0e8' }, metalGrad);
    el('stop', { offset: '100%', 'stop-color': '#8d887e' }, metalGrad);

    const chromeGrad = el('linearGradient', { id: 'chromeGrad', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#7c7972' }, chromeGrad);
    el('stop', { offset: '35%', 'stop-color': '#f4f1ea' }, chromeGrad);
    el('stop', { offset: '65%', 'stop-color': '#c5c1b7' }, chromeGrad);
    el('stop', { offset: '100%', 'stop-color': '#68655f' }, chromeGrad);

    const vinylGrad = el('radialGradient', { id: 'vinylGrad', cx: '50%', cy: '50%', r: '50%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#20201f' }, vinylGrad);
    el('stop', { offset: '32%', 'stop-color': '#141414' }, vinylGrad);
    el('stop', { offset: '75%', 'stop-color': '#0d0d0d' }, vinylGrad);
    el('stop', { offset: '96%', 'stop-color': '#181818' }, vinylGrad);
    el('stop', { offset: '100%', 'stop-color': '#090909' }, vinylGrad);

    // 黑胶同心扇面高光（线性渐变模拟漫反射扇区）
    const sheen1 = el('linearGradient', { id: 'sheen1', x1: '0', y1: '0', x2: '0.4', y2: '1' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.2' }, sheen1);
    el('stop', { offset: '55%', 'stop-color': '#d8d4cc', 'stop-opacity': '0.07' }, sheen1);
    el('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0' }, sheen1);
    const sheen2 = el('linearGradient', { id: 'sheen2', x1: '1', y1: '1', x2: '0.6', y2: '0' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.18' }, sheen2);
    el('stop', { offset: '60%', 'stop-color': '#d8d4cc', 'stop-opacity': '0.06' }, sheen2);
    el('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0' }, sheen2);

    // 唱盘与底座阴影
    el('rect', { x: 20, y: 20, width: 600, height: 504, rx: 22, fill: '#000', opacity: '0.26' }, s);
    this.plinthRect = el('rect', { x: 14, y: 12, width: 612, height: 502, rx: 22, fill: 'url(#plinthGrad)', stroke: '#4d3a28', 'stroke-width': '1.2' }, s);

    // 木质纹理细丝
    const grain = el('g', { opacity: '0.13' }, s);
    for (let i = 0; i < 34; i++) {
      const y = 20 + i * 14.5;
      el('path', { d: `M 22 ${y} C 180 ${y + (i % 3) * 2}, 420 ${y - 3}, 618 ${y + 1}`, fill: 'none', stroke: '#c49a6c', 'stroke-width': '0.7' }, grain);
    }

    // 金属面板内嵌
    el('rect', { x: 30, y: 28, width: 580, height: 470, rx: 14, fill: 'url(#deckGrad)', stroke: '#4a4843', 'stroke-width': '1' }, s);
    // 四角螺丝
    [[44, 42], [596, 42], [44, 484], [596, 484]].forEach(([x, y]) => {
      el('circle', { cx: x, cy: y, r: 4.2, fill: '#78756e', stroke: '#222', 'stroke-width': '0.8' }, s);
      el('line', { x1: x - 2.5, y1: y - 1, x2: x + 2.5, y2: y + 1, stroke: '#2a2a28', 'stroke-width': '1' }, s);
    });

    // 左上角开机旋钮与转速拨杆（可在 SVG 上直接点击切转速）
    this.powerBtn = el('g', { cursor: 'pointer', role: 'button', 'aria-label': '播放或暂停唱机' }, s);
    el('circle', { cx: 66, cy: 74, r: 19, fill: '#2c2b28', stroke: '#7c786f', 'stroke-width': '1.2' }, this.powerBtn);
    this.powerDot = el('circle', { cx: 66, cy: 63, r: 2.4, fill: '#c73a2b' }, this.powerBtn);
    el('text', { x: 66, y: 105, fill: '#bdb7aa', 'font-size': '8.5', 'font-family': 'Consolas, monospace', 'text-anchor': 'middle', 'letter-spacing': '1' }, this.powerBtn).textContent = 'START/STOP';

    this.rpmSwitch = el('g', { cursor: 'pointer', role: 'button', 'aria-label': '切换 33 或 45 转速' }, s);
    el('rect', { x: 112, y: 58, width: 70, height: 30, rx: 4, fill: '#191918', stroke: '#57544d', 'stroke-width': '1' }, this.rpmSwitch);
    el('rect', { x: 117, y: 63, width: 28, height: 20, rx: 3, fill: 'url(#metalGrad)' }, this.rpmSwitch);
    this.rpmLeverText = el('text', { x: 131, y: 77, fill: '#1b1a18', 'font-size': '9.5', 'font-family': 'Consolas, monospace', 'font-weight': 'bold', 'text-anchor': 'middle' }, this.rpmSwitch);
    this.rpmLeverText.textContent = '33';
    el('text', { x: 155, y: 74, fill: '#c9c2b4', 'font-size': '9', 'font-family': 'Consolas, monospace' }, this.rpmSwitch).textContent = 'RPM';

    // 频闪转速窗刻度
    const strobeGroup = el('g', {}, s);
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      const r1 = 211, r2 = 217;
      el('line', {
        x1: this.cx + Math.cos(a) * r1, y1: this.cy + Math.sin(a) * r1,
        x2: this.cx + Math.cos(a) * r2, y2: this.cy + Math.sin(a) * r2,
        stroke: '#7a766d', 'stroke-width': '1.2', opacity: '0.75'
      }, strobeGroup);
    }

    // 唱盘底盘（固定）+ 铝盘边缘（随转盘旋转高光点）
    el('circle', { cx: this.cx, cy: this.cy, r: 212, fill: '#121212', stroke: '#5c5952', 'stroke-width': '2' }, s);
    this.platterRim = el('g', {}, s);
    el('circle', { cx: this.cx, cy: this.cy, r: 207, fill: 'none', stroke: '#8b867c', 'stroke-width': '4', opacity: '0.35' }, this.platterRim);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      el('circle', { cx: this.cx + Math.cos(a) * 207, cy: this.cy + Math.sin(a) * 207, r: 1.1, fill: '#cfc9bc', opacity: '0.7' }, this.platterRim);
    }

    // 黑胶唱片基底
    el('circle', { cx: this.cx, cy: this.cy, r: this.vinylR, fill: 'url(#vinylGrad)', stroke: '#050505', 'stroke-width': '1.5' }, s);

    // 随盘旋转的密纹与跑槽线
    this.discSpin = el('g', {}, s);
    const grooveCount = 68;
    for (let i = 0; i < grooveCount; i++) {
      const r = this.labelR + 8 + (i / grooveCount) * (this.vinylR - this.labelR - 14);
      const bright = i % 11 === 0;
      el('circle', {
        cx: this.cx, cy: this.cy, r: r.toFixed(2),
        fill: 'none',
        stroke: bright ? '#ffffff' : '#9e9e9e',
        'stroke-width': bright ? '0.9' : '0.55',
        opacity: bright ? '0.11' : (i % 2 ? '0.075' : '0.14')
      }, this.discSpin);
    }
    // 分隔音轨的宽阔静音间隔圈
    [119, 141, 163].forEach((r) => {
      el('circle', { cx: this.cx, cy: this.cy, r, fill: 'none', stroke: '#050505', 'stroke-width': '3.4', opacity: '0.85' }, this.discSpin);
      el('circle', { cx: this.cx, cy: this.cy, r, fill: 'none', stroke: '#ffffff', 'stroke-width': '0.5', opacity: '0.12' }, this.discSpin);
    });
    // 盘面暗色蚀刻记号（让旋转在盘面上可感知）
    for (let k = 0; k < 3; k++) {
      const a = rad(k * 120 + 24);
      el('path', {
        d: `M ${this.cx + Math.cos(a) * 120} ${this.cy + Math.sin(a) * 120} A 120 120 0 0 1 ${this.cx + Math.cos(a + 0.28) * 120} ${this.cy + Math.sin(a + 0.28) * 120}`,
        fill: 'none', stroke: '#ffffff', 'stroke-width': '1.4', opacity: '0.09'
      }, this.discSpin);
    }

    // 固定于空间方向的扇面高光反射（真实黑胶的光学效应）
    this.sheenGroup = el('g', { 'pointer-events': 'none' }, s);
    const wedge = (startDeg, endDeg, fill) => {
      const rIn = this.labelR + 5, rOut = this.vinylR - 2;
      const p = (r, d) => `${(this.cx + Math.cos(rad(d)) * r).toFixed(2)} ${(this.cy + Math.sin(rad(d)) * r).toFixed(2)}`;
      el('path', {
        d: `M ${p(rIn, startDeg)} L ${p(rOut, startDeg)} A ${rOut} ${rOut} 0 0 1 ${p(rOut, endDeg)} L ${p(rIn, endDeg)} A ${rIn} ${rIn} 0 0 0 ${p(rIn, startDeg)} Z`,
        fill
      }, this.sheenGroup);
    };
    wedge(208, 264, 'url(#sheen1)');
    wedge(28, 84, 'url(#sheen2)');
    wedge(230, 244, 'url(#sheen2)');
    wedge(50, 64, 'url(#sheen1)');

    // 音轨圈可交互热区（透明环带 + 悬停高亮环）
    this.trackHitGroup = el('g', { cursor: 'pointer' }, s);
    this.trackHighlight = el('circle', { cx: this.cx, cy: this.cy, r: 174, fill: 'none', stroke: '#d99b45', 'stroke-width': '10', opacity: '0' }, s);
    this.trackRings = [];
    this.trackRadii.forEach((r, idx) => {
      const ring = el('circle', {
        cx: this.cx, cy: this.cy, r, fill: 'none',
        stroke: 'transparent', 'stroke-width': '21',
        'data-track': idx,
        style: 'pointer-events: stroke; cursor: pointer;'
      }, this.trackHitGroup);
      this.trackRings.push(ring);
    });

    // 中心旋转标签层
    this.labelGroup = el('g', {}, s);
    this.labelStaticRing = el('circle', { cx: this.cx, cy: this.cy, r: this.labelR, fill: '#e5a53c', stroke: '#000', 'stroke-opacity': '0.4', 'stroke-width': '1' }, this.labelGroup);
    this.labelArt = el('g', {}, this.labelGroup);
    this.labelTextGroup = el('g', {}, this.labelGroup);
    // 主轴金属杆（不随标签转，圆心在中心）
    el('circle', { cx: this.cx, cy: this.cy, r: 8.5, fill: '#c9c4b8', stroke: '#555', 'stroke-width': '1' }, s);
    el('circle', { cx: this.cx, cy: this.cy, r: 3.6, fill: '#f4f1ea' }, s);

    // 音轨外圈文字提示环（固定）
    this.trackHintText = el('text', { x: 66, y: 466, fill: '#a9a295', 'font-size': '9.5', 'font-family': 'Consolas, monospace', 'letter-spacing': '1.2' }, s);
    this.trackHintText.textContent = 'CLICK GROOVE OR DRAG ARM TO CUE';

    // 转速标签徽标（右下）
    el('rect', { x: 520, y: 456, width: 76, height: 28, rx: 3, fill: '#181816', stroke: '#58544c', 'stroke-width': '1' }, s);
    this.deckRpmText = el('text', { x: 558, y: 474, fill: '#e6dfd0', 'font-size': '11', 'font-family': 'Consolas, monospace', 'text-anchor': 'middle', 'letter-spacing': '1' }, s);
    this.deckRpmText.textContent = '33⅓ RPM';

    // 唱臂底座（固定不动）
    el('circle', { cx: this.px, cy: this.py, r: 31, fill: '#232220', stroke: '#6b675e', 'stroke-width': '1.2' }, s);
    el('circle', { cx: this.px, cy: this.py, r: 22, fill: 'url(#metalGrad)', stroke: '#3b3935', 'stroke-width': '1' }, s);
    // 唱臂停靠架位置（根据 restAngle 计算）
    const restX = this.px + Math.sin(rad(this.restAngle)) * this.armL;
    const restY = this.py + Math.cos(rad(this.restAngle)) * this.armL;
    el('line', { x1: restX, y1: restY + 16, x2: restX, y2: restY - 12, stroke: '#9b968b', 'stroke-width': '5', 'stroke-linecap': 'round' }, s);
    el('rect', { x: restX - 9, y: restY - 16, width: 18, height: 6, rx: 2, fill: '#d2cdc2' }, s);
    // 升降杆
    el('line', { x1: this.px + 34, y1: this.py + 36, x2: this.px + 58, y2: this.py + 20, stroke: '#b8b2a6', 'stroke-width': '3.5', 'stroke-linecap': 'round' }, s);
    el('circle', { cx: this.px + 58, cy: this.py + 20, r: 4.5, fill: '#1e1d1b' }, s);

    // 唱臂旋转组（局部坐标沿垂直向下绘制，绕支点旋转）
    this.armRot = el('g', { cursor: 'grab' }, s);
    // 配重锤
    el('rect', { x: this.px - 13, y: this.py - 40, width: 26, height: 34, rx: 5, fill: 'url(#metalGrad)', stroke: '#3b3935', 'stroke-width': '1' }, this.armRot);
    for (let k = 0; k < 4; k++) {
      el('line', { x1: this.px - 10, y1: this.py - 34 + k * 7, x2: this.px + 10, y2: this.py - 34 + k * 7, stroke: '#5d5a53', 'stroke-width': '1.2' }, this.armRot);
    }
    // 主臂杆
    el('path', { d: `M ${this.px} ${this.py - 6} L ${this.px} ${this.py + 238} Q ${this.px} ${this.py + 252} ${this.px + 5} ${this.py + 258}`, fill: 'none', stroke: 'url(#chromeGrad)', 'stroke-width': '8', 'stroke-linecap': 'round' }, this.armRot);
    // 旋转环
    el('circle', { cx: this.px, cy: this.py, r: 16, fill: '#252422', stroke: 'url(#metalGrad)', 'stroke-width': '3' }, this.armRot);

    // 唱头壳（带偏置角 Offset Angle）
    this.headshell = el('g', { transform: `translate(${this.px}, ${this.py + 248}) rotate(18)` }, this.armRot);
    el('path', { d: 'M -10 0 L 10 0 L 12 40 Q 0 46 -12 40 Z', fill: '#1f1e1c', stroke: '#7b776e', 'stroke-width': '1.2' }, this.headshell);
    el('rect', { x: -7, y: 8, width: 14, height: 18, rx: 2, fill: 'url(#chromeGrad)' }, this.headshell);
    el('path', { d: 'M 11 10 Q 24 14 22 30', fill: 'none', stroke: '#dcd7cc', 'stroke-width': '3', 'stroke-linecap': 'round' }, this.headshell);
    // 唱针与唱头
    this.stylusCartridge = el('g', {}, this.headshell);
    el('rect', { x: -6, y: 37, width: 12, height: 10, rx: 1, fill: this.era ? this.era.accent : '#c73a2b' }, this.stylusCartridge);
    el('line', { x1: 0, y1: 47, x2: -1, y2: 53, stroke: '#eee', 'stroke-width': '1.3' }, this.stylusCartridge);

    // 落针点阴影（随高度变化）
    this.needleShadow = el('circle', { cx: 0, cy: 0, r: 7, fill: '#000', opacity: '0.5' }, s);

    // 扩大触控/拖拽热区
    el('path', { d: `M ${this.px} ${this.py - 30} L ${this.px} ${this.py + 300}`, stroke: 'transparent', 'stroke-width': '44', fill: 'none', 'stroke-linecap': 'round' }, this.armRot);
    el('circle', { cx: this.px, cy: this.py + 286, r: 28, fill: 'transparent' }, this.armRot);
  }

  _angleFromPointer(clientX, clientY) {
    const rect = this.svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 640;
    const y = ((clientY - rect.top) / rect.height) * 540;
    return { x, y, angle: (Math.atan2(x - this.px, y - this.py) * 180) / Math.PI };
  }

  _trackFromAngle(angleDeg) {
    const sx = this.px + Math.sin(rad(angleDeg)) * this.armL;
    const sy = this.py + Math.cos(rad(angleDeg)) * this.armL;
    const dist = Math.hypot(sx - this.cx, sy - this.cy);
    let best = -1;
    let bestDiff = 999;
    this.trackRadii.forEach((r, idx) => {
      const diff = Math.abs(r - dist);
      if (diff < bestDiff) { bestDiff = diff; best = idx; }
    });
    return { track: bestDiff < 15 ? best : -1, dist };
  }

  _bindEvents() {
    this.armRot.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.dragging = true;
      this.dragMoved = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.armRot.style.cursor = 'grabbing';
      try { this.armRot.setPointerCapture(e.pointerId); } catch (_) {}
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const { angle } = this._angleFromPointer(e.clientX, e.clientY);
      if (Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 5) {
        this.dragMoved = true;
        // 唱臂抬起跟随（半悬空空隙感）
        this.liftAmount = 0.55;
        this.armTarget = clamp(angle, this.innerAngle - 3, this.restAngle + 1);
        const info = this._trackFromAngle(this.armTarget);
        this.hoveredTrack = info.track >= 0 ? info.track : null;
      }
    });

    window.addEventListener('pointerup', () => {
      if (!this.dragging) return;
      this.dragging = false;
      this.armRot.style.cursor = 'grab';
      if (!this.dragMoved) {
        // 单击唱臂：播放/落针 或 抬针回架
        if (this.playing) {
          this.liftToRest();
        } else {
          this.dropNeedle(this.track);
        }
        return;
      }
      const info = this._trackFromAngle(this.armTarget);
      if (info.track >= 0 && info.dist < this.vinylR - 8) {
        this.dropNeedle(info.track);
      } else {
        this.liftToRest();
      }
    });

    this.trackRings.forEach((ring, idx) => {
      ring.addEventListener('mouseenter', () => {
        this.hoveredTrack = idx;
      });
      ring.addEventListener('mouseleave', () => {
        if (!this.dragging) this.hoveredTrack = null;
      });
      ring.addEventListener('click', (e) => {
        e.stopPropagation();
        this.dropNeedle(idx);
      });
    });

    // 点击盘面其余位置也可根据半径映射音轨
    this.svg.addEventListener('click', (e) => {
      const { x, y } = this._angleFromPointer(e.clientX, e.clientY);
      const d = Math.hypot(x - this.cx, y - this.cy);
      if (d >= this.labelR + 4 && d <= this.vinylR) {
        let nearest = 0, diff = 999;
        this.trackRadii.forEach((r, i) => {
          if (Math.abs(r - d) < diff) { diff = Math.abs(r - d); nearest = i; }
        });
        this.dropNeedle(nearest);
      }
    });

    this.powerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.playing) this.liftToRest();
      else this.dropNeedle(this.track);
    });

    this.rpmSwitch.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.cb.onRpmToggle) this.cb.onRpmToggle();
    });
  }

  setEra(era, { moveNeedle = true } = {}) {
    const changed = !this.era || this.era.id !== era.id;
    this.era = era;
    this._renderLabel();
    this.plinthRect.setAttribute('stroke', era.accent);
    if (this.stylusCartridge.firstChild) {
      this.stylusCartridge.firstChild.setAttribute('fill', era.labelAlt || era.accent);
    }
    this.powerDot.setAttribute('fill', era.accentBright);
    if (changed && moveNeedle) {
      this.track = 0;
      this.armTarget = this.angleForTrack(0);
    }
  }

  setRpm(rpm) {
    this.rpm = rpm;
    this.rpmLeverText.textContent = rpm > 40 ? '45' : '33';
    this.deckRpmText.textContent = rpm > 40 ? '45 RPM' : '33⅓ RPM';
    // 45 转时切换拨杆滑块位置
    const knob = this.rpmSwitch.querySelector('rect:nth-child(2)');
    if (knob) knob.setAttribute('x', rpm > 40 ? '149' : '117');
    if (this.era) this._renderLabel();
  }

  angleForTrack(index) {
    const r = this.trackRadii[index] || this.trackRadii[0];
    const dx = this.cx - this.px, dy = this.cy - this.py;
    const D = Math.hypot(dx, dy);
    const baseAngle = (Math.atan2(dx, dy) * 180) / Math.PI;
    const cosT = clamp((D * D + this.armL * this.armL - r * r) / (2 * D * this.armL), -1, 1);
    return baseAngle + (Math.acos(cosT) * 180) / Math.PI;
  }

  dropNeedle(trackIndex) {
    this.track = clamp(trackIndex, 0, 3);
    this.armTarget = this.angleForTrack(this.track);
    this.playing = true;
    this.liftAmount = 0.6;
    if (this.cb.onNeedleDrop) this.cb.onNeedleDrop(this.track, this.era);
  }

  liftToRest() {
    this.playing = false;
    this.armTarget = this.restAngle;
    if (this.cb.onNeedleLift) this.cb.onNeedleLift();
  }

  syncPlayState(playing) {
    this.playing = Boolean(playing);
    if (!this.playing) this.armTarget = this.restAngle;
    else this.armTarget = this.angleForTrack(this.track);
  }

  setTrackExternal(index) {
    this.track = index;
    this.armTarget = this.angleForTrack(index);
  }

  _renderLabel() {
    if (!this.era) return;
    const era = this.era;
    this.labelStaticRing.setAttribute('fill', era.labelBg);
    this.labelArt.innerHTML = '';
    this.labelTextGroup.innerHTML = '';
    const cx = this.cx, cy = this.cy;
    const fg = era.labelFg;
    const alt = era.labelAlt;

    // 各年代专属封套/标签几何图形
    if (era.id === 'swing') {
      for (let i = 0; i < 12; i++) {
        const a0 = rad(i * 30), a1 = rad(i * 30 + 11);
        if (i % 2 === 0) continue;
        const r = this.labelR - 3;
        el('path', {
          d: `M ${cx} ${cy} L ${cx + Math.cos(a0) * r} ${cy + Math.sin(a0) * r} L ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r} Z`,
          fill: alt, opacity: '0.85'
        }, this.labelArt);
      }
      el('circle', { cx, cy, r: 33, fill: era.labelBg, stroke: fg, 'stroke-width': '1.2' }, this.labelArt);
    } else if (era.id === 'bebop') {
      el('rect', { x: cx - 62, y: cy - 62, width: 124, height: 30, fill: alt, opacity: '0.95' }, this.labelArt);
      el('rect', { x: cx + 12, y: cy - 32, width: 50, height: 62, fill: alt, opacity: '0.85' }, this.labelArt);
      el('rect', { x: cx - 62, y: cy + 20, width: 52, height: 24, fill: alt, opacity: '0.85' }, this.labelArt);
      el('circle', { cx: cx - 22, cy: cy - 6, r: 14, fill: '#f7efe0', opacity: '0.9' }, this.labelArt);
    } else if (era.id === 'cool') {
      el('circle', { cx: cx - 16, cy: cy - 14, r: 34, fill: alt, opacity: '0.8' }, this.labelArt);
      el('circle', { cx: cx + 20, cy: cy + 10, r: 26, fill: '#fff', opacity: '0.65' }, this.labelArt);
      el('line', { x1: cx - 56, y1: cy + 34, x2: cx + 56, y2: cy + 34, stroke: fg, 'stroke-width': '2' }, this.labelArt);
    } else {
      for (let i = 0; i < 5; i++) {
        const s = 96 - i * 17;
        el('rect', { x: cx - s / 2, y: cy - s / 2, width: s, height: s, fill: 'none', stroke: i % 2 ? alt : fg, 'stroke-width': '3', opacity: '0.65', transform: `rotate(${i * 9} ${cx} ${cy})` }, this.labelArt);
      }
    }

    // 环形文字路径
    const defs = this.svg.querySelector('defs');
    const pid = `labelArc_${era.id}`;
    let pathEl = document.getElementById(pid);
    if (!pathEl) {
      pathEl = el('path', {
        id: pid,
        d: `M ${cx - 53} ${cy} A 53 53 0 1 1 ${cx + 53} ${cy} A 53 53 0 1 1 ${cx - 53} ${cy}`,
        fill: 'none'
      }, defs);
    }

    // 背景半透明文字底片，保证文字清晰
    el('rect', { x: cx - 52, y: cy - 9, width: 104, height: 20, rx: 3, fill: era.labelBg, opacity: '0.94' }, this.labelTextGroup);

    const t1 = el('text', {
      x: cx, y: cy + 4, fill: fg, 'font-size': '9.5', 'font-weight': 'bold',
      'font-family': 'Georgia, serif', 'text-anchor': 'middle', 'letter-spacing': '0.6'
    }, this.labelTextGroup);
    t1.textContent = era.titleEn.toUpperCase();

    const t2 = el('text', {
      x: cx, y: cy - 17, fill: era.id === 'cool' ? '#fff' : fg, 'font-size': '8.5',
      'font-family': 'Consolas, monospace', 'text-anchor': 'middle', 'font-weight': 'bold'
    }, this.labelTextGroup);
    t2.textContent = era.code;

    const t3 = el('text', {
      x: cx, y: cy + 26, fill: fg, 'font-size': '8',
      'font-family': 'Consolas, monospace', 'text-anchor': 'middle'
    }, this.labelTextGroup);
    t3.textContent = `${era.bpm} BPM · ${era.yearShort}`;

    // 外圈弧字（随唱片旋转）
    const tp = el('text', {
      fill: fg, 'font-size': '7.2', 'font-family': 'Consolas, monospace', 'letter-spacing': '2.1', opacity: '0.92'
    }, this.labelTextGroup);
    const tpath = el('textPath', { href: `#${pid}`, startOffset: '4%' }, tp);
    tpath.textContent = `SIDE A · GROOVE ARCHIVE · ${this.rpm > 40 ? '45' : '33⅓'} RPM · STEREOPHONIC ·`;
  }

  _tick(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    // 黑胶惯性：启动加速与停转摩擦减速
    const targetOmega = this.playing ? (this.rpm * Math.PI * 2) / 60 : 0;
    const timeConst = this.playing ? 0.42 : 0.68;
    this.omega += (targetOmega - this.omega) * (1 - Math.exp(-dt / timeConst));
    if (!this.playing && this.omega < 0.005) this.omega = 0;
    this.platterAngle = (this.platterAngle + (this.omega * dt * 180) / Math.PI) % 360;

    this.discSpin.setAttribute('transform', `rotate(${this.platterAngle.toFixed(2)} ${this.cx} ${this.cy})`);
    this.platterRim.setAttribute('transform', `rotate(${(this.platterAngle * 2).toFixed(2)} ${this.cx} ${this.cy})`);
    this.labelGroup.setAttribute('transform', `rotate(${this.platterAngle.toFixed(2)} ${this.cx} ${this.cy})`);

    // 唱臂平滑追踪
    const prevAngle = this.armAngle;
    const armK = this.dragging ? 16 : 5.2;
    this.armAngle += (this.armTarget - this.armAngle) * (1 - Math.exp(-dt * armK));
    const moving = Math.abs(this.armTarget - this.armAngle) > 0.08;

    // 抬针高度：移动过程中微抬、落针时缓降
    let targetLift = 0;
    if (this.dragging && this.dragMoved) targetLift = 0.65;
    else if (this.armTarget === this.restAngle && Math.abs(this.armAngle - this.restAngle) < 0.6) targetLift = 1;
    else if (moving && !this.playing) targetLift = 0.6;
    else targetLift = 0;
    this.liftAmount += (targetLift - this.liftAmount) * (1 - Math.exp(-dt * 9));

    const wobble = this.playing && this.liftAmount < 0.05 ? Math.sin(now * 0.045) * 0.045 : 0;
    const shownAngle = this.armAngle + wobble;
    this.armRot.setAttribute('transform', `rotate(${shownAngle.toFixed(3)} ${this.px} ${this.py})`);

    // 唱头与唱针视觉随抬针高度上下浮动（SVG 内以偏移模拟）
    const liftPx = this.liftAmount * 13;
    this.headshell.setAttribute('transform', `translate(${this.px}, ${this.py + 248 - liftPx}) rotate(18)`);

    // 针尖阴影
    const radA = rad(shownAngle);
    const tipX = this.px + Math.sin(radA) * this.armL;
    const tipY = this.py + Math.cos(radA) * this.armL + liftPx * 0.6;
    this.needleShadow.setAttribute('cx', (tipX + 4).toFixed(1));
    this.needleShadow.setAttribute('cy', (tipY + 6).toFixed(1));
    this.needleShadow.setAttribute('opacity', (0.45 - this.liftAmount * 0.25).toFixed(2));

    // 音轨圈高亮反馈
    const hiTrack = this.hoveredTrack !== null ? this.hoveredTrack : (this.playing ? this.track : null);
    if (hiTrack !== null) {
      this.trackHighlight.setAttribute('r', this.trackRadii[hiTrack]);
      this.trackHighlight.setAttribute('stroke', this.era ? this.era.accentBright : '#d99b45');
      this.trackHighlight.setAttribute('opacity', this.hoveredTrack !== null ? '0.34' : '0.14');
    } else {
      this.trackHighlight.setAttribute('opacity', '0');
    }

    requestAnimationFrame(this._tick);
  }
}
