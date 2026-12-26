/**
 * 高精度可交互黑胶唱机控制器
 * - High-DPI Canvas 绘制同心微沟槽、三段音轨分离环、各向异性反光扇面、随转速旋转的年代专色标签
 * - SVG 唱臂支持点击音轨落针、直接拖拽唱臂扫过唱片、弹性阻尼过渡与真实 33⅓/45 RPM 惯性启停
 * - 铝制频闪盘外圈点阵实时随角速度转动
 */

const PIVOT_X = 505;
const PIVOT_Y = 118;
const STYLUS_LOCAL_X = -29.1;
const STYLUS_LOCAL_Y = 307.3;
const BASE_ANGLE_DEG = (Math.atan2(-STYLUS_LOCAL_X, STYLUS_LOCAL_Y) * 180) / Math.PI; // ~5.41°

const DISC_CX = 236;
const DISC_CY = 250;
const DISC_OUTER_R = 200.5; // matches 0.92 * 218 platter strobe radius in grooveBuffer

const ARM_PARK_DEG = 8;
const TRACK_ANGLES = [25.5, 31.5, 38]; // dead-center of A1 (0.80–0.94), A2 (0.63–0.80), A3 (0.46–0.63)
const ARM_MIN_DEG = 8;
const ARM_MAX_DEG = 43;

export class TurntableController {
  constructor(opts) {
    this.stageEl = opts.stageEl;
    this.canvas = opts.canvas;
    this.ctx = this.canvas.getContext('2d');
    this.tonearmSvg = opts.tonearmSvg;
    this.pivotEl = opts.pivotEl;
    this.dragHandleEl = opts.dragHandleEl;
    this.strobeRingEl = opts.strobeRingEl;
    this.cueKnobEl = opts.cueKnobEl;
    this.stylusGlowEl = opts.stylusGlowEl;
    this.trackLabelEl = opts.trackLabelEl;
    this.rpmLabelEl = opts.rpmLabelEl;
    this.hintEl = opts.hintEl;

    this.onTrackSelect = opts.onTrackSelect || (() => {});
    this.onPlayToggle = opts.onPlayToggle || (() => {});
    this.onSpeedChange = opts.onSpeedChange || (() => {});

    this.era = opts.initialEra;
    this.trackIndex = 0;
    this.isPlaying = false;
    this.targetRpm = 33.3333;
    this.currentRpm = 0;
    this.angleRad = 0;
    this.armDeg = ARM_PARK_DEG;
    this.armTargetDeg = ARM_PARK_DEG;
    this.isDragging = false;
    this.lastFrameTime = performance.now();

    this.grooveBuffer = document.createElement('canvas');
    this.grooveBufferSize = 860;
    this._buildStrobeRing();
    this._buildStaticGrooveTexture();
    this._bindEvents();
    this._resizeCanvas();

    window.addEventListener('resize', () => this._resizeCanvas());
    this._raf = requestAnimationFrame((t) => this._tick(t));
  }

  _resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.max(240, Math.round(rect.width * dpr));
    if (this.canvas.width !== size || this.canvas.height !== size) {
      this.canvas.width = size;
      this.canvas.height = size;
    }
  }

  _buildStrobeRing() {
    // 60 precision machined aluminum strobe dots around outer rim of platter
    const count = 60;
    const r = 240;
    const cx = 250;
    const cy = 250;
    let markup = '';
    markup += `<circle cx="${cx}" cy="${cy}" r="248" fill="none" stroke="#857b6e" stroke-width="2" opacity="0.55"/>`;
    markup += `<circle cx="${cx}" cy="${cy}" r="231" fill="none" stroke="#2c2620" stroke-width="1.5"/>`;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      markup += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i % 5 === 0 ? 2.8 : 1.7}" fill="${i % 5 === 0 ? '#e6d8be' : '#9c907e'}" opacity="${i % 5 === 0 ? 0.92 : 0.6}"/>`;
    }
    this.strobeRingEl.innerHTML = markup;
  }

  _buildStaticGrooveTexture() {
    // Offscreen pre-rendered high-resolution vinyl micro-grooves + 3 track band dividers
    const size = this.grooveBufferSize;
    this.grooveBuffer.width = size;
    this.grooveBuffer.height = size;
    const g = this.grooveBuffer.getContext('2d');
    const c = size / 2;
    const rOuter = size * 0.46;

    // Deep glossy shellac/PVC base
    const baseGrad = g.createRadialGradient(c, c, rOuter * 0.25, c, c, rOuter);
    baseGrad.addColorStop(0, '#171412');
    baseGrad.addColorStop(0.45, '#12100e');
    baseGrad.addColorStop(0.95, '#1b1714');
    baseGrad.addColorStop(1, '#090807');
    g.fillStyle = baseGrad;
    g.beginPath();
    g.arc(c, c, rOuter, 0, Math.PI * 2);
    g.fill();

    // Rim bevel highlight
    g.strokeStyle = 'rgba(255, 240, 210, 0.14)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(c, c, rOuter - 2, 0, Math.PI * 2);
    g.stroke();

    // Concentric micro-grooves from outer lead-in down to dead wax
    const rMin = rOuter * 0.365;
    const rMax = rOuter * 0.968;
    const bandA = rOuter * 0.80;
    const bandB = rOuter * 0.63;
    const bandC = rOuter * 0.46;

    for (let r = rMin; r < rMax; r += 2.2) {
      // Smooth wider glossy lead-out / between-track dividers
      const isDivider =
        Math.abs(r - bandA) < 4.5 ||
        Math.abs(r - bandB) < 4.5 ||
        Math.abs(r - bandC) < 4.5 ||
        r > rOuter * 0.94;
      const seed = Math.sin(r * 1.93) * 0.5 + Math.cos(r * 0.41) * 0.5;
      const alpha = isDivider ? 0.035 : 0.07 + (seed + 1) * 0.036;
      g.strokeStyle = `rgba(255, 246, 228, ${alpha.toFixed(3)})`;
      g.lineWidth = isDivider ? 1.1 : 0.9;
      g.beginPath();
      g.arc(c, c, r, 0, Math.PI * 2);
      g.stroke();
    }

    // Subtle track separator gloss rings
    [bandA, bandB, bandC].forEach((rb) => {
      g.strokeStyle = 'rgba(8, 6, 5, 0.9)';
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(c, c, rb, 0, Math.PI * 2);
      g.stroke();
    });
  }

  setEra(era) {
    this.era = era;
  }

  setRpm(rpm) {
    this.targetRpm = rpm === 45 ? 45 : 33.3333;
  }

  setPlaying(playing) {
    this.isPlaying = Boolean(playing);
    if (this.isPlaying) {
      this.armTargetDeg = TRACK_ANGLES[this.trackIndex];
      this.stageEl.dataset.needle = 'dropped';
      this.cueKnobEl.setAttribute('cy', '12');
    } else {
      this.armTargetDeg = ARM_PARK_DEG;
      this.stageEl.dataset.needle = 'parked';
      this.cueKnobEl.setAttribute('cy', '-12');
    }
  }

  setTrackIndex(idx) {
    this.trackIndex = Math.max(0, Math.min(2, idx));
    if (this.isPlaying && !this.isDragging) {
      this.armTargetDeg = TRACK_ANGLES[this.trackIndex];
    }
    this.trackLabelEl.textContent = `TRACK A${this.trackIndex + 1}`;
  }

  _bindEvents() {
    // Hover cue on disc grooves
    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const normR = Math.hypot(e.clientX - (rect.left + rect.width / 2), e.clientY - (rect.top + rect.height / 2)) / (rect.width * 0.46);
      if (this.isDragging) return;
      if (normR < 0.36) {
        this.hintEl.textContent = this.isPlaying ? '点击中心标签抬臂暂停' : '点击中心标签落针播放';
      } else if (normR <= 0.99) {
        const hoverIdx = normR < 0.63 ? 2 : normR < 0.80 ? 1 : 0;
        this.hintEl.textContent = `点击落针至 A${hoverIdx + 1} · ${this.era.tracks[hoverIdx].name}`;
      } else {
        this.hintEl.textContent = '点击音轨或拖拽唱臂落针';
      }
    });
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.isDragging) this.hintEl.textContent = '点击音轨或拖拽唱臂落针';
    });

    // Clicking directly on vinyl disc drops needle onto that track band
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const normR = Math.hypot(dx, dy) / (rect.width * 0.46);

      if (normR < 0.36) {
        // Clicking the center paper label toggles play/pause!
        this.onPlayToggle();
        return;
      }
      if (normR <= 1.02) {
        let picked = 0;
        if (normR < 0.63) picked = 2;
        else if (normR < 0.80) picked = 1;
        else picked = 0;
        this.onTrackSelect(picked, true);
      }
    });

    // Dragging the S-tonearm handle directly across the record
    const toSvgPoint = (clientX, clientY) => {
      const rect = this.tonearmSvg.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * 600,
        y: ((clientY - rect.top) / rect.height) * 500,
      };
    };

    const onPointerMove = (e) => {
      if (!this.isDragging) return;
      const pt = toSvgPoint(e.clientX, e.clientY);
      const dx = pt.x - PIVOT_X;
      const dy = pt.y - PIVOT_Y;
      const vecDeg = (Math.atan2(-dx, dy) * 180) / Math.PI;
      const armDeg = Math.max(ARM_MIN_DEG, Math.min(ARM_MAX_DEG, vecDeg - BASE_ANGLE_DEG));
      this.armDeg = armDeg;
      this.armTargetDeg = armDeg;

      // Live groove preview hint
      const tip = this._computeStylusTip(armDeg);
      const dist = Math.hypot(tip.x - DISC_CX, tip.y - DISC_CY) / DISC_OUTER_R;
      if (dist >= 0.40 && dist <= 0.99) {
        const previewIdx = dist < 0.63 ? 2 : dist < 0.80 ? 1 : 0;
        this.hintEl.textContent = `松手落针至 A${previewIdx + 1} 音轨`;
      } else {
        this.hintEl.textContent = '放回支架抬臂暂停';
      }
    };

    const onPointerUp = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      const tip = this._computeStylusTip(this.armDeg);
      const dist = Math.hypot(tip.x - DISC_CX, tip.y - DISC_CY) / DISC_OUTER_R;
      if (dist >= 0.40 && dist <= 0.99) {
        const picked = dist < 0.63 ? 2 : dist < 0.80 ? 1 : 0;
        this.onTrackSelect(picked, true);
      } else if (this.isPlaying) {
        this.onPlayToggle(false);
      } else {
        this.armTargetDeg = ARM_PARK_DEG;
      }
      this.hintEl.textContent = '点击音轨或拖拽唱臂落针';
    };

    this.dragHandleEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.isDragging = true;
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    });
  }

  _computeStylusTip(deg) {
    const rad = (deg * Math.PI) / 180;
    const x = PIVOT_X + (STYLUS_LOCAL_X * Math.cos(rad) - STYLUS_LOCAL_Y * Math.sin(rad));
    const y = PIVOT_Y + (STYLUS_LOCAL_X * Math.sin(rad) + STYLUS_LOCAL_Y * Math.cos(rad));
    return { x, y };
  }

  _tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    // Physical platter motor spin-up / coast-down inertia
    const desiredRpm = this.isPlaying ? this.targetRpm : 0;
    const rate = this.isPlaying ? 3.2 : 1.35; // spin-up faster than heavy inertia coast-down
    this.currentRpm += (desiredRpm - this.currentRpm) * (1 - Math.exp(-dt * rate));
    if (!this.isPlaying && this.currentRpm < 0.12) this.currentRpm = 0;

    // Angular velocity: rad/s = RPM * 2π / 60 (slightly tempered visually so labels look smooth & authentic)
    const omega = (this.currentRpm * Math.PI * 2) / 60;
    this.angleRad = (this.angleRad + omega * dt) % (Math.PI * 2);

    // Communicate real playback speed factor (relative to 33.3333 RPM) to WebAudio engine
    const speedFactor = this.currentRpm > 1 ? this.currentRpm / 33.3333 : 0;
    this.onSpeedChange(speedFactor);

    // Smooth spring-damped tonearm movement
    if (!this.isDragging) {
      this.armDeg += (this.armTargetDeg - this.armDeg) * (1 - Math.exp(-dt * 9.5));
      // Subtle slow inward groove drift while playing!
      if (this.isPlaying) {
        this.armTargetDeg = Math.min(ARM_MAX_DEG - 1.5, this.armTargetDeg + dt * 0.04);
      }
    }

    // Apply SVG transforms
    this.pivotEl.setAttribute('transform', `translate(${PIVOT_X}, ${PIVOT_Y}) rotate(${this.armDeg.toFixed(2)})`);
    const tip = this._computeStylusTip(this.armDeg);
    this.dragHandleEl.setAttribute('cx', tip.x.toFixed(1));
    this.dragHandleEl.setAttribute('cy', tip.y.toFixed(1));

    // Rotate aluminum strobe ring dots cleanly
    const strobeDeg = (this.angleRad * 180) / Math.PI;
    this.strobeRingEl.setAttribute('transform', `rotate(${strobeDeg.toFixed(2)} 250 250)`);

    // Update UI status dataset & telemetry
    if (this.isPlaying) {
      this.stageEl.dataset.state = 'playing';
      this.stylusGlowEl.setAttribute('opacity', '0.95');
    } else if (this.currentRpm > 0.5) {
      this.stageEl.dataset.state = 'spinning';
      this.stylusGlowEl.setAttribute('opacity', '0.4');
    } else {
      this.stageEl.dataset.state = 'stopped';
      this.stylusGlowEl.setAttribute('opacity', '0.28');
    }
    this.rpmLabelEl.textContent = `${this.currentRpm.toFixed(1)} RPM`;

    this._renderDisc();
    this._raf = requestAnimationFrame((t) => this._tick(t));
  }

  _renderDisc() {
    const ctx = this.ctx;
    const size = this.canvas.width;
    const c = size / 2;
    const rOuter = size * 0.46;

    ctx.clearRect(0, 0, size, size);

    // Subtle soft platter rim shadow
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, rOuter + size * 0.008, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    ctx.restore();

    // Draw rotating pre-baked vinyl grooves + subtle era highlight ring for selected track
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(this.angleRad);
    ctx.drawImage(this.grooveBuffer, -size / 2, -size / 2, size, size);

    // Active track groove subtle warm sheen ring
    const ranges = [
      [0.80, 0.94],
      [0.63, 0.80],
      [0.46, 0.63],
    ];
    const [r0, r1] = ranges[this.trackIndex];
    if (this.isPlaying) {
      ctx.beginPath();
      ctx.arc(0, 0, rOuter * ((r0 + r1) / 2), 0, Math.PI * 2);
      ctx.strokeStyle = this.era.accent;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = rOuter * (r1 - r0) * 0.88;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Center rotating vinyl label (bespoke per era!)
    this._drawCenterLabel(ctx, rOuter * 0.355);
    ctx.restore();

    // Stationary anisotropic light reflection wedges (gives authentic glossy spinning sheen!)
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, rOuter, 0, Math.PI * 2);
    ctx.arc(c, c, rOuter * 0.355, 0, Math.PI * 2, true);
    ctx.clip();

    const sheenAngle = -Math.PI * 0.28 + Math.sin(this.angleRad * 2) * 0.025;
    const drawWedge = (baseAngle, spread, alpha) => {
      const grad = ctx.createLinearGradient(
        c + Math.cos(baseAngle) * rOuter,
        c + Math.sin(baseAngle) * rOuter,
        c - Math.cos(baseAngle) * rOuter,
        c - Math.sin(baseAngle) * rOuter
      );
      grad.addColorStop(0, `rgba(255, 248, 232, ${alpha})`);
      grad.addColorStop(0.5, 'rgba(255, 248, 232, 0)');
      grad.addColorStop(1, `rgba(255, 248, 232, ${alpha * 0.72})`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.arc(c, c, rOuter, baseAngle - spread, baseAngle + spread);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.arc(c, c, rOuter, baseAngle + Math.PI - spread, baseAngle + Math.PI + spread);
      ctx.closePath();
      ctx.fill();
    };

    drawWedge(sheenAngle, 0.36, 0.16);
    drawWedge(sheenAngle + 0.26, 0.12, 0.09);
    ctx.restore();

    // Center spindle metal pin (stationary)
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, rOuter * 0.036, 0, Math.PI * 2);
    const sp = ctx.createRadialGradient(c - 2, c - 2, 1, c, c, rOuter * 0.036);
    sp.addColorStop(0, '#fff7e6');
    sp.addColorStop(0.55, '#a89a84');
    sp.addColorStop(1, '#3b332b');
    ctx.fillStyle = sp;
    ctx.fill();
    ctx.restore();
  }

  _drawCenterLabel(ctx, r) {
    const era = this.era;
    // Outer label ring
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = era.isDark ? '#1a1e26' : '#f1e7d5';
    ctx.fill();

    // Top half geometric color block (Blue Note / Verve tribute)
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = era.accent;
    ctx.fillRect(-r, -r, r * 2, r * 0.88);
    ctx.fillStyle = era.accentSecondary;
    ctx.fillRect(-r, -r * 0.16, r * 2, r * 0.10);

    // Subtle concentric press groove ring inside label
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = r * 0.015;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.stroke();

    // Inner text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#fffaf0';
    ctx.font = `700 ${Math.round(r * 0.145)}px "SFMono-Regular", Consolas, monospace`;
    ctx.fillText(era.labelBrand, 0, -r * 0.48);

    ctx.font = `400 ${Math.round(r * 0.09)}px "SFMono-Regular", Consolas, monospace`;
    ctx.fillText(`${era.catalog} · ${era.formatTag}`, 0, -r * 0.28);

    const textInk = era.isDark ? '#ede5d8' : '#1e1812';
    ctx.fillStyle = textInk;
    ctx.font = `700 ${Math.round(r * 0.165)}px "Georgia", "Noto Serif SC", serif`;
    ctx.fillText(era.trackTitle, 0, r * 0.26);

    ctx.fillStyle = era.isDark ? '#b4bcc6' : '#5e5041';
    ctx.font = `400 ${Math.round(r * 0.092)}px "SFMono-Regular", Consolas, monospace`;
    ctx.fillText(`${era.year} · ${era.key}`, 0, r * 0.47);
    ctx.fillText(`SIDE A · ${this.targetRpm === 45 ? '45' : '33⅓'} RPM`, 0, r * 0.64);
    ctx.restore();

    // Crisp rim line
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}
