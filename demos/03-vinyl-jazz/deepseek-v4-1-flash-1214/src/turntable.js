// 可交互黑胶唱机（精细 SVG + requestAnimationFrame 物理感）
// - 皮带驱动启动加速 / 停转惯性减速
// - 真实旋转的转盘频闪点、唱片中心标签、密纹沟槽
// - 可拖动唱臂（指针捕获 + 音轨圈吸附），也可点击唱片音轨圈 / 中心标签

import { labelSVG } from './covers.js';

const CENTER = { x: 286, y: 254 };
const PIVOT = { x: 552, y: 98 };
const ARM_LEN = 228;
const TRACK_RADII = [172, 136, 100];
const REST_ANGLE = 93.5;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rad = (deg) => (deg * Math.PI) / 180;
const cos = (deg) => Math.cos(rad(deg));
const sin = (deg) => Math.sin(rad(deg));

const D = Math.hypot(CENTER.x - PIVOT.x, CENTER.y - PIVOT.y);
const CENTER_DIR = (Math.atan2(CENTER.y - PIVOT.y, CENTER.x - PIVOT.x) * 180) / Math.PI;

function angleForRadius(r) {
  const c = clamp((D * D + ARM_LEN * ARM_LEN - r * r) / (2 * D * ARM_LEN), -1, 1);
  return CENTER_DIR - (Math.acos(c) * 180) / Math.PI;
}
const TRACK_ANGLES = TRACK_RADII.map(angleForRadius);

function radiusForAngle(deg) {
  const x = PIVOT.x + ARM_LEN * cos(deg);
  const y = PIVOT.y + ARM_LEN * sin(deg);
  return Math.hypot(x - CENTER.x, y - CENTER.y);
}

function nearestTrackByRadius(r) {
  let best = 0;
  let bestD = Infinity;
  TRACK_RADII.forEach((tr, i) => {
    const d = Math.abs(r - tr);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

function wedgePath(r, a0, a1) {
  const x0 = CENTER.x + r * cos(a0);
  const y0 = CENTER.y + r * sin(a0);
  const x1 = CENTER.x + r * cos(a1);
  const y1 = CENTER.y + r * sin(a1);
  return `M ${CENTER.x} ${CENTER.y} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
}

function buildMarkup() {
  // 同心密纹
  let grooves = '';
  for (let r = 82; r <= 194.2; r += 2.6) {
    const k = Math.round((r - 82) / 2.6);
    const op = (0.034 + ((k * 7) % 5) * 0.009 + (r > 172 ? 0.018 : 0)).toFixed(3);
    grooves += `<circle cx="${CENTER.x}" cy="${CENTER.y}" r="${r.toFixed(1)}" fill="none" stroke="#f7ead4" stroke-opacity="${op}" stroke-width="${k % 5 === 0 ? 0.9 : 0.55}"/>`;
  }
  const gaps = [190, 154, 118, 82].map((r) => `<circle cx="${CENTER.x}" cy="${CENTER.y}" r="${r}" fill="none" stroke="#050505" stroke-opacity="0.55" stroke-width="1.6"/><circle cx="${CENTER.x}" cy="${CENTER.y}" r="${r + 0.9}" fill="none" stroke="#f7ead4" stroke-opacity="0.1" stroke-width="0.7"/>`).join('');

  // 转盘频闪点
  const strobe = Array.from({ length: 54 }, (_, i) => {
    const a = i * (360 / 54);
    return `<circle cx="${(CENTER.x + 202.2 * cos(a)).toFixed(2)}" cy="${(CENTER.y + 202.2 * sin(a)).toFixed(2)}" r="1.25" fill="${i % 2 ? '#1a1511' : '#f4ead8'}" opacity="${i % 2 ? 0.55 : 0.32}"/>`;
  }).join('');

  // 唱片上的音轨圈标识（随唱片旋转）
  const trackMarks = TRACK_RADII.map((r, i) => {
    const x = CENTER.x + r * cos(158);
    const y = CENTER.y + r * sin(158) + 2.5;
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-family="'SFMono-Regular', Consolas, monospace" font-size="7.4" letter-spacing="0.8" fill="#efd8ae" opacity="0.6">A${i + 1}</text>`;
  }).join('');

  // 木纹
  const woodGrain = [
    'M 38 58 C 150 42, 250 68, 604 50',
    'M 34 84 C 120 74, 160 92, 214 86',
    'M 36 440 C 170 426, 360 456, 606 436',
    'M 38 460 C 180 448, 390 472, 602 456',
    'M 484 58 C 520 54, 574 62, 604 72',
    'M 592 150 C 588 230, 604 300, 596 392',
    'M 36 120 C 52 170, 40 240, 46 300',
    'M 510 470 C 545 462, 580 470, 606 464'
  ].map((d, i) => `<path d="${d}" fill="none" stroke="${i % 2 ? '#1a0e06' : '#d9a46c'}" stroke-opacity="${i % 2 ? 0.24 : 0.12}" stroke-width="${i % 3 === 0 ? 1.6 : 1}"/>`).join('');

  return `<svg id="turntable-svg" class="turntable-svg tt-root" viewBox="0 0 640 500" role="group" aria-label="可交互黑胶唱机：拖动唱臂到唱片音轨圈落针，或点击音轨圈与中心标签" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ttWood" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#754d2e"/><stop offset="0.32" stop-color="#583821"/><stop offset="0.7" stop-color="#412716"/><stop offset="1" stop-color="#2c1a0d"/>
      </linearGradient>
      <linearGradient id="ttWoodTop" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff3df" stop-opacity="0.2"/><stop offset="0.25" stop-color="#fff3df" stop-opacity="0.03"/><stop offset="1" stop-color="#000" stop-opacity="0.22"/>
      </linearGradient>
      <linearGradient id="ttMetal" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f4efe6"/><stop offset="0.25" stop-color="#b8b0a3"/><stop offset="0.55" stop-color="#7f776c"/><stop offset="0.78" stop-color="#d9d1c4"/><stop offset="1" stop-color="#6d655c"/>
      </linearGradient>
      <linearGradient id="ttBrass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f3d493"/><stop offset="0.4" stop-color="#ca9a52"/><stop offset="0.75" stop-color="#8d622c"/><stop offset="1" stop-color="#dfb771"/>
      </linearGradient>
      <linearGradient id="ttDark" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#5d554d"/><stop offset="0.4" stop-color="#2c2723"/><stop offset="0.8" stop-color="#151311"/><stop offset="1" stop-color="#3d3731"/>
      </linearGradient>
      <radialGradient id="ttVinyl" cx="0.4" cy="0.36" r="0.72">
        <stop offset="0" stop-color="#2c2823"/><stop offset="0.42" stop-color="#151311"/><stop offset="0.82" stop-color="#0a0908"/><stop offset="1" stop-color="#040404"/>
      </radialGradient>
      <radialGradient id="ttSheen" gradientUnits="userSpaceOnUse" cx="${CENTER.x}" cy="${CENTER.y}" r="200">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.42" stop-color="#ffffff" stop-opacity="0.015"/><stop offset="0.7" stop-color="#fff4e0" stop-opacity="0.14"/><stop offset="0.92" stop-color="#ffffff" stop-opacity="0.055"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
      <clipPath id="ttRecordClip"><circle cx="${CENTER.x}" cy="${CENTER.y}" r="197.2"/></clipPath>
    </defs>

    <!-- 胡桃木底座（内联叠层阴影，避免动态 SVG 滤镜开销） -->
    <rect x="36" y="38" width="592" height="456" rx="28" fill="#1a0d05" opacity="0.1"/>
    <rect x="30" y="30" width="592" height="458" rx="27" fill="#1a0d05" opacity="0.14"/>
    <rect x="24" y="20" width="592" height="456" rx="26" fill="url(#ttWood)" stroke="#190e06" stroke-width="2.5"/>
    ${woodGrain}
    <rect x="24" y="20" width="592" height="456" rx="26" fill="url(#ttWoodTop)" pointer-events="none"/>
    <rect x="30" y="26" width="580" height="444" rx="21" fill="none" stroke="#ffe2b5" stroke-opacity="0.17" stroke-width="1.2" pointer-events="none"/>
    <rect x="34" y="30" width="572" height="436" rx="18" fill="none" stroke="#000" stroke-opacity="0.32" stroke-width="1" pointer-events="none"/>

    <!-- 铭牌与螺丝 -->
    <g pointer-events="none">
      <rect x="44" y="40" width="136" height="30" rx="4" fill="url(#ttBrass)" stroke="#4a2f12" stroke-width="1"/>
      <rect x="47" y="43" width="130" height="24" rx="2.5" fill="none" stroke="#5b3a16" stroke-opacity="0.45" stroke-width="0.7"/>
      <text x="112" y="58.5" text-anchor="middle" font-family="'SFMono-Regular', Consolas, monospace" font-size="8.4" font-weight="700" letter-spacing="1.7" fill="#2a1a0b">GROOVE ARCHIVE</text>
      <text id="tt-hint" x="330" y="47" text-anchor="middle" font-family="'SFMono-Regular', Consolas, monospace" font-size="7.4" letter-spacing="1.7" fill="#f2e3ca" opacity="0.52">DRAG THE TONEARM · DROP ON A GROOVE</text>
      <g fill="url(#ttBrass)" stroke="#2a190b" stroke-width="0.8">
        <circle cx="44" cy="452" r="5"/><circle cx="596" cy="452" r="5"/><circle cx="596" cy="42" r="5"/>
      </g>
      <g fill="#3a2614" opacity="0.8">
        <line x1="40" y1="452" x2="48" y2="452" stroke="#3a2614" stroke-width="1"/><line x1="44" y1="448" x2="44" y2="456" stroke="#3a2614" stroke-width="1"/>
        <line x1="592" y1="452" x2="600" y2="452" stroke="#3a2614" stroke-width="1"/><line x1="596" y1="448" x2="596" y2="456" stroke="#3a2614" stroke-width="1"/>
        <line x1="592" y1="42" x2="600" y2="42" stroke="#3a2614" stroke-width="1"/><line x1="596" y1="38" x2="596" y2="46" stroke="#3a2614" stroke-width="1"/>
      </g>
      <g opacity="0.92">
        <rect x="506" y="394" width="88" height="56" rx="6" fill="#120b07" fill-opacity="0.45" stroke="#d6aa64" stroke-opacity="0.42" stroke-width="1"/>
        <text x="550" y="412" text-anchor="middle" font-family="'SFMono-Regular', Consolas, monospace" font-size="6.2" letter-spacing="1.4" fill="#d8b375">BELT DRIVE</text>
        <text x="550" y="432" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="15" font-style="italic" fill="#f0dfc4">33⅓ / 45</text>
        <circle cx="518" cy="439" r="2" fill="#d8b375"/><circle cx="582" cy="439" r="2" fill="#d8b375" opacity="0.5"/>
      </g>
    </g>

    <!-- 转盘与金属外圈 -->
    <circle cx="${CENTER.x}" cy="${CENTER.y}" r="211" fill="#000" opacity="0.3"/>
    <circle cx="${CENTER.x}" cy="${CENTER.y}" r="208" fill="url(#ttMetal)" stroke="#1a1512" stroke-width="2"/>
    <circle cx="${CENTER.x}" cy="${CENTER.y}" r="204.5" fill="none" stroke="#2a241f" stroke-opacity="0.5" stroke-width="1"/>
    <circle cx="${CENTER.x}" cy="${CENTER.y}" r="198.5" fill="#0a0908" stroke="#1c1713" stroke-width="1"/>

    <!-- 旋转组：频闪点、密纹、中心标签 -->
    <g id="tt-spinner" transform="rotate(0 ${CENTER.x} ${CENTER.y})">
      ${strobe}
      <circle cx="${CENTER.x}" cy="${CENTER.y}" r="197" fill="url(#ttVinyl)" stroke="#000" stroke-width="1.2"/>
      <circle cx="${CENTER.x}" cy="${CENTER.y}" r="195.6" fill="none" stroke="#f7ead4" stroke-opacity="0.13" stroke-width="1"/>
      ${grooves}
      ${gaps}
      <circle cx="${CENTER.x}" cy="${CENTER.y}" r="78" fill="none" stroke="#f7ead4" stroke-opacity="0.05" stroke-width="1"/>
      ${trackMarks}
      <g id="tt-label-art" transform="translate(${CENTER.x} ${CENTER.y})"></g>
      <circle cx="${CENTER.x}" cy="${CENTER.y}" r="68.4" fill="none" stroke="#000" stroke-opacity="0.55" stroke-width="2.2"/>
      <circle cx="${CENTER.x}" cy="${CENTER.y}" r="67.2" fill="none" stroke="#fff" stroke-opacity="0.13" stroke-width="0.8"/>
      <circle cx="${CENTER.x}" cy="${CENTER.y}" r="5" fill="#0b0907" stroke="#f3e5cf" stroke-opacity="0.32" stroke-width="1.2"/>
      <circle cx="${CENTER.x}" cy="${CENTER.y}" r="1.6" fill="#d9c7aa" opacity="0.6"/>
    </g>

    <!-- 固定高光扇面（灯光反射不随唱片旋转） -->
    <g clip-path="url(#ttRecordClip)" pointer-events="none">
      <path d="${wedgePath(200, 204, 247)}" fill="url(#ttSheen)" opacity="0.95"/>
      <path d="${wedgePath(200, 22, 58)}" fill="url(#ttSheen)" opacity="0.55"/>
      <path d="${wedgePath(200, 251, 257)}" fill="url(#ttSheen)" opacity="0.35"/>
      <circle cx="${CENTER.x}" cy="${CENTER.y}" r="197" fill="none" stroke="#fff" stroke-opacity="0.1" stroke-width="1"/>
    </g>

    <!-- 音轨圈高亮 -->
    <g id="tt-rings" pointer-events="none">
      ${TRACK_RADII.map((r, i) => `<circle class="tt-ring" data-ring="${i}" cx="${CENTER.x}" cy="${CENTER.y}" r="${r}"/>`).join('')}
    </g>

    <!-- 唱片点击热区 -->
    <circle id="tt-vinyl-hit" data-tt-part="vinyl" cx="${CENTER.x}" cy="${CENTER.y}" r="197.6" fill="#000" fill-opacity="0.001" pointer-events="all"/>
    <circle id="tt-label-hit" data-tt-part="label" cx="${CENTER.x}" cy="${CENTER.y}" r="66" fill="#000" fill-opacity="0.001" pointer-events="all"/>

    <!-- 唱臂支座 -->
    <g pointer-events="none">
      <ellipse cx="540" cy="350" rx="17" ry="7" fill="#000" opacity="0.32"/>
      <rect x="534" y="326" width="12" height="26" rx="4" fill="url(#ttDark)" stroke="#0d0b09" stroke-width="1"/>
      <path d="M 529 332 L 533 325 L 547 325 L 551 332" fill="none" stroke="#d3a65f" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="552" cy="98" r="35" fill="#000" opacity="0.32"/>
      <circle cx="552" cy="98" r="30" fill="url(#ttMetal)" stroke="#16120f" stroke-width="1.5"/>
      <circle cx="552" cy="98" r="23" fill="url(#ttDark)"/>
      <circle cx="552" cy="98" r="23" fill="none" stroke="#f3e5cf" stroke-opacity="0.2" stroke-width="0.8" stroke-dasharray="1.5 4"/>
    </g>

    <!-- 可拖动唱臂 -->
    <g id="tt-arm" transform="translate(${PIVOT.x} ${PIVOT.y}) rotate(${REST_ANGLE})">
      <g id="tt-arm-inner">
        <!-- 配重 -->
        <rect x="-86" y="-14" width="44" height="28" rx="7" fill="url(#ttDark)" stroke="#0b0908" stroke-width="1.3"/>
        <line x1="-78" y1="-13" x2="-78" y2="13" stroke="#f3e5cf" stroke-opacity="0.14" stroke-width="1"/>
        <line x1="-72" y1="-13" x2="-72" y2="13" stroke="#f3e5cf" stroke-opacity="0.1" stroke-width="1"/>
        <line x1="-66" y1="-13" x2="-66" y2="13" stroke="#f3e5cf" stroke-opacity="0.1" stroke-width="1"/>
        <circle cx="-88" cy="0" r="8" fill="url(#ttBrass)" stroke="#3b2712" stroke-width="1"/>
        <!-- 臂管 -->
        <rect x="-46" y="-3.4" width="${ARM_LEN - 36 + 46}" height="6.8" rx="3.4" fill="url(#ttMetal)" stroke="#1d1814" stroke-opacity="0.55" stroke-width="0.7"/>
        <line x1="-40" y1="-1.2" x2="${ARM_LEN - 42}" y2="-1.2" stroke="#fff" stroke-opacity="0.35" stroke-width="0.9"/>
        <!-- 唱头壳 -->
        <g transform="translate(${ARM_LEN - 48} 0)">
          <rect x="0" y="-6.5" width="18" height="13" rx="2.5" fill="#2a2521" stroke="#0d0b09" stroke-width="1"/>
          <rect x="14" y="-12.5" width="38" height="25" rx="5" fill="url(#ttDark)" stroke="#0d0b09" stroke-width="1.2"/>
          <rect x="22" y="-9.5" width="24" height="19" rx="3" fill="#d9d0c2" stroke="#3c332b" stroke-width="0.8"/>
          <rect x="22" y="-9.5" width="24" height="4.6" rx="2" fill="#c8402f"/>
          <circle cx="42" cy="3" r="2" fill="#3c332b" opacity="0.6"/>
          <rect x="31" y="-19" width="13" height="6" rx="2.2" fill="url(#ttBrass)" stroke="#3b2712" stroke-width="0.8" transform="rotate(-18 37 -16)"/>
          <line x1="42" y1="9.5" x2="47" y2="12.5" stroke="#f5e6c8" stroke-width="1.7" stroke-linecap="round"/>
          <circle cx="47" cy="12.5" r="1.8" fill="#f0d08a"/>
        </g>
        <!-- 宽热区 -->
        <circle data-tt-part="arm" cx="0" cy="0" r="27" fill="#000" fill-opacity="0.001" pointer-events="all"/>
        <line id="tt-arm-hit" data-tt-part="arm" x1="-14" y1="0" x2="${ARM_LEN - 8}" y2="0" stroke="#000" stroke-opacity="0.001" stroke-width="30" stroke-linecap="round" fill="none" pointer-events="stroke"/>
        <!-- 转轴盖 -->
        <circle cx="0" cy="0" r="22" fill="url(#ttMetal)" stroke="#14110f" stroke-width="1.5"/>
        <circle cx="0" cy="0" r="14.5" fill="url(#ttBrass)" stroke="#4a2f12" stroke-width="0.8"/>
        <circle cx="0" cy="0" r="5" fill="#1b1512"/>
        <path d="M -4 -18 L 4 -18 L 6 -14 L -6 -14 Z" fill="#1b1512" opacity="0.55"/>
      </g>
    </g>
  </svg>`;
}

export class Turntable {
  constructor(container, options = {}) {
    this.container = container;
    this.opts = options;
    this.era = null;
    this.track = null;
    this.trackIndex = 0;
    this.rpm = 100 / 3;

    this.angle = REST_ANGLE;
    this.targetAngle = REST_ANGLE;
    this.lift = 0;
    this.dragging = false;
    this.hovered = null;

    this.spinAngle = 0;
    this.motorOn = false;
    this.motorSpeed = 0;

    this._pointerId = null;
    this._dragOffset = 0;
    this._down = null;
    this._lastAngle = null;
    this._lastLift = null;
    this._last = performance.now();
    this.visible = true;
    this._spinnerDirty = false;

    container.innerHTML = buildMarkup();
    this.svg = container.querySelector('#turntable-svg');
    this.spinner = container.querySelector('#tt-spinner');
    this.labelArt = container.querySelector('#tt-label-art');
    this.arm = container.querySelector('#tt-arm');
    this.armInner = container.querySelector('#tt-arm-inner');
    this.hintEl = container.querySelector('#tt-hint');
    this.rings = Array.from(container.querySelectorAll('.tt-ring'));

    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);
    this._onCancel = this._onCancel.bind(this);
    this._onLeave = this._onLeave.bind(this);
    this._tick = this._tick.bind(this);

    this.svg.addEventListener('pointerdown', this._onDown);
    this.svg.addEventListener('pointermove', this._onMove);
    this.svg.addEventListener('pointerup', this._onUp);
    this.svg.addEventListener('pointercancel', this._onCancel);
    this.svg.addEventListener('pointerleave', this._onLeave);

    if (typeof IntersectionObserver !== 'undefined') {
      this._io = new IntersectionObserver((entries) => {
        const entry = entries[0];
        this.visible = Boolean(entry && entry.isIntersecting);
        if (this.visible) {
          this._spinnerDirty = true;
          this._applyArmTransform(true);
        }
      }, { threshold: 0.01 });
      this._io.observe(container);
    }

    this._applyArmTransform(true);
    requestAnimationFrame(this._tick);
  }

  rpmLabel() {
    return Math.abs(this.rpm - 45) < 0.1 ? '45' : '33⅓';
  }

  setRecord(era, track, trackIndex, rpm = this.rpm) {
    this.era = era;
    this.track = track;
    this.trackIndex = trackIndex;
    this.rpm = Number(rpm) || this.rpm;
    this._renderLabel();
    this.svg.dataset.active = String(trackIndex);
    this.rings.forEach((ring, i) => ring.classList.toggle('is-active', i === trackIndex));
    this._updateHint();
  }

  setSpeed(rpm) {
    this.rpm = Number(rpm) || this.rpm;
    if (this.era && this.track) this._renderLabel();
  }

  _renderLabel() {
    if (!this.era || !this.track) return;
    const raw = labelSVG(this.era, this.track, this.rpmLabel());
    this.labelArt.innerHTML = raw.replace('<svg ', '<svg x="-76" y="-76" width="152" height="152" ');
  }

  setMotor(on) {
    this.motorOn = Boolean(on);
  }

  cue(trackIndex) {
    if (this.dragging) return;
    this.targetAngle = TRACK_ANGLES[trackIndex] ?? TRACK_ANGLES[0];
    this._setHover(null);
  }

  park() {
    if (this.dragging) return;
    this.targetAngle = REST_ANGLE;
    this._setHover(null);
  }

  _applyArmTransform(force = false) {
    if (!this.visible) return;
    if (force || this._lastAngle === null || Math.abs(this.angle - this._lastAngle) > 0.004) {
      this.arm.setAttribute('transform', `translate(${PIVOT.x} ${PIVOT.y}) rotate(${this.angle.toFixed(2)})`);
      this._lastAngle = this.angle;
    }
    if (force || this._lastLift === null || Math.abs(this.lift - this._lastLift) > 0.002) {
      this.armInner.setAttribute('transform', `translate(0 ${(-this.lift * 3).toFixed(2)})`);
      this._lastLift = this.lift;
    }
  }

  _updateHint() {
    if (!this.hintEl) return;
    if (this.dragging) {
      if (this.hovered !== null && this.era) {
        const tr = this.era.tracks[this.hovered];
        this.hintEl.textContent = `RELEASE TO DROP · ${tr.id} ${tr.title}`;
      } else {
        this.hintEl.textContent = 'MOVE ONTO A GROOVE · 松开落槽';
      }
    } else {
      this.hintEl.textContent = 'DRAG THE TONEARM · DROP ON A GROOVE';
    }
  }

  _setHover(trackIndex) {
    const next = trackIndex === null || trackIndex === undefined ? null : trackIndex;
    if (next === this.hovered) return;
    this.hovered = next;
    if (next === null) this.svg.removeAttribute('data-hover');
    else this.svg.dataset.hover = String(next);
    this._updateHint();
  }

  _toSvg(evt) {
    const rect = this.svg.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / rect.width) * 640,
      y: ((evt.clientY - rect.top) / rect.height) * 500
    };
  }

  _onDown(evt) {
    if (evt.pointerType === 'mouse' && evt.button !== 0) return;
    const target = evt.target.closest ? evt.target.closest('[data-tt-part]') : null;
    if (!target) return;
    const part = target.getAttribute('data-tt-part');
    const pt = this._toSvg(evt);
    this._down = { part, x: pt.x, y: pt.y, pointerId: evt.pointerId, moved: false };

    if (part === 'arm') {
      evt.preventDefault();
      this._pointerId = evt.pointerId;
      this.dragging = true;
      const pointerAngle = (Math.atan2(pt.y - PIVOT.y, pt.x - PIVOT.x) * 180) / Math.PI;
      let offset = this.angle - pointerAngle;
      offset = ((((offset + 180) % 360) + 360) % 360) - 180;
      this._dragOffset = offset;
      this.svg.classList.add('is-dragging');
      try { this.svg.setPointerCapture(evt.pointerId); } catch (_) { /* 忽略 */ }
      this.opts.onArmDragStart?.();
      this._setAngleFromPoint(pt);
    }
  }

  _onMove(evt) {
    if (this.dragging && evt.pointerId === this._pointerId) {
      evt.preventDefault();
      this._setAngleFromPoint(this._toSvg(evt));
      return;
    }
    if (this.dragging) return;
    if (evt.pointerType === 'mouse' && this.era) {
      const target = evt.target.closest ? evt.target.closest('[data-tt-part="vinyl"]') : null;
      if (!target) {
        if (this.svg.hasAttribute('data-preview')) this.svg.removeAttribute('data-preview');
        return;
      }
      const pt = this._toSvg(evt);
      const r = Math.hypot(pt.x - CENTER.x, pt.y - CENTER.y);
      if (r >= 80 && r <= 197) this.svg.dataset.preview = String(nearestTrackByRadius(r));
      else this.svg.removeAttribute('data-preview');
    }
  }

  _setAngleFromPoint(pt) {
    const pointerAngle = (Math.atan2(pt.y - PIVOT.y, pt.x - PIVOT.x) * 180) / Math.PI;
    const raw = pointerAngle + this._dragOffset;
    const angle = clamp(raw, 86, 142);
    this.angle = angle;
    this.targetAngle = angle;
    const r = radiusForAngle(angle);
    if (r >= 82 && r <= 196) this._setHover(nearestTrackByRadius(r));
    else this._setHover(null);
    this._applyArmTransform();
  }

  _onUp(evt) {
    if (this.dragging && evt.pointerId === this._pointerId) {
      evt.preventDefault();
      const chosen = this.hovered;
      this.dragging = false;
      this._pointerId = null;
      this.svg.classList.remove('is-dragging');
      try { this.svg.releasePointerCapture(evt.pointerId); } catch (_) { /* 忽略 */ }
      this._setHover(null);
      if (chosen !== null) {
        this.targetAngle = TRACK_ANGLES[chosen];
        this.opts.onArmDrop?.(chosen);
      } else {
        this.targetAngle = REST_ANGLE;
        this.opts.onArmDrop?.(null);
      }
      this._updateHint();
      return;
    }

    if (!this._down) return;
    const down = this._down;
    this._down = null;
    if (down.part === 'arm') return;
    const pt = this._toSvg(evt);
    if (Math.hypot(pt.x - down.x, pt.y - down.y) > 14) return;
    if (down.part === 'label') {
      this.opts.onTogglePlay?.();
    } else if (down.part === 'vinyl') {
      const r = Math.hypot(pt.x - CENTER.x, pt.y - CENTER.y);
      if (r >= 80 && r <= 197) this.opts.onSelectTrack?.(nearestTrackByRadius(r));
      else if (r < 80) this.opts.onTogglePlay?.();
    }
  }

  _onCancel(evt) {
    if (this.dragging && evt.pointerId === this._pointerId) {
      this.dragging = false;
      this._pointerId = null;
      this.svg.classList.remove('is-dragging');
      this._setHover(null);
      this.targetAngle = REST_ANGLE;
      this._updateHint();
      this.opts.onArmDrop?.(null);
    }
    this._down = null;
  }

  _onLeave() {
    if (!this.dragging && this.svg.hasAttribute('data-preview')) this.svg.removeAttribute('data-preview');
  }

  _tick(now) {
    // 上限放宽到 0.35s：即使低帧率 / 标签页切换，马达与唱臂仍按真实时间推进
    const dt = Math.min(0.35, Math.max(0.001, (now - this._last) / 1000));
    this._last = now;

    // 马达：启动时先慢后快，断电后按惯性衰减
    if (this.motorOn) {
      const rate = this.motorSpeed < 0.55 ? 2.4 : 5.2;
      this.motorSpeed += (1 - this.motorSpeed) * (1 - Math.exp(-dt * rate));
      if (this.motorSpeed > 0.9985) this.motorSpeed = 1;
    } else if (this.motorSpeed > 0) {
      this.motorSpeed *= Math.exp(-dt * 1.85);
      if (this.motorSpeed < 0.0015) this.motorSpeed = 0;
    }

    if (this.motorSpeed > 0) {
      this.spinAngle = (this.spinAngle + this.rpm * 6 * this.motorSpeed * dt) % 360;
      this._spinnerDirty = true;
    }
    if (this.visible && this._spinnerDirty) {
      this.spinner.setAttribute('transform', `rotate(${this.spinAngle.toFixed(2)} ${CENTER.x} ${CENTER.y})`);
      this._spinnerDirty = false;
    }

    // 唱臂：抬臂移动，靠近目标后落针
    if (!this.dragging) {
      const diff = this.targetAngle - this.angle;
      if (Math.abs(diff) > 0.01) this.angle += diff * (1 - Math.exp(-dt * 9.5));
      else this.angle = this.targetAngle;
      const moving = Math.abs(this.targetAngle - this.angle) > 1.05;
      const wantLift = moving ? 1 : 0;
      this.lift += (wantLift - this.lift) * (1 - Math.exp(-dt * (wantLift ? 16 : 9)));
    } else {
      this.lift += (1 - this.lift) * (1 - Math.exp(-dt * 18));
    }
    this._applyArmTransform();

    requestAnimationFrame(this._tick);
  }
}
