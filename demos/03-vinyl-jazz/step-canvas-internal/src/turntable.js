const TRACK_ANGLES = [0, 9, 18];
const PIVOT = { x: 641, y: 101 };
const ARM_VECTOR = { x: -140, y: 238 };
const BASE_ARM_ANGLE = (Math.atan2(ARM_VECTOR.y, ARM_VECTOR.x) * 180) / Math.PI;

export class Turntable {
  constructor({ svg, onTrackChange, onToggle, onNeedleDrop }) {
    this.svg = svg;
    this.rotor = svg.querySelector('#record-rotor');
    this.arm = svg.querySelector('#tonearm');
    this.label = svg.querySelector('#record-label');
    this.labelTitle = svg.querySelector('#label-title');
    this.labelSubtitle = svg.querySelector('#label-subtitle');
    this.labelMeta = svg.querySelector('#label-meta');
    this.labelTrack = svg.querySelector('#label-track');
    this.onTrackChange = onTrackChange;
    this.onToggle = onToggle;
    this.onNeedleDrop = onNeedleDrop;

    this.angle = 0;
    this.rpm = 33.333333;
    this.currentRps = 0;
    this.playing = false;
    this.trackIndex = 0;
    this.tonearmAngle = -16;
    this.targetTonearmAngle = -16;
    this.dragging = false;
    this.dragMoved = false;
    this.pointerStart = null;
    this.lastFrame = performance.now();

    this.bindEvents();
    this.animate();
  }

  bindEvents() {
    this.arm.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    this.arm.addEventListener('pointermove', (event) => this.onPointerMove(event));
    this.arm.addEventListener('pointerup', (event) => this.onPointerUp(event));
    this.arm.addEventListener('pointercancel', (event) => this.onPointerUp(event));
    this.arm.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        this.setTrack((this.trackIndex + direction + 3) % 3);
      }
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        this.onToggle();
      }
    });

    this.svg.querySelector('#record-hitarea').addEventListener('click', () => {
      if (!this.dragging) this.setTrack((this.trackIndex + 1) % 3);
    });
  }

  svgPoint(event) {
    const matrix = this.svg.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  }

  onPointerDown(event) {
    if (event.button !== 0) return;
    event.preventDefault();
    this.dragging = true;
    this.dragMoved = false;
    this.pointerStart = { x: event.clientX, y: event.clientY };
    this.arm.setPointerCapture(event.pointerId);
    this.arm.classList.add('is-dragging');
  }

  onPointerMove(event) {
    if (!this.dragging) return;
    const distance = Math.hypot(event.clientX - this.pointerStart.x, event.clientY - this.pointerStart.y);
    if (distance > 3) this.dragMoved = true;
    const point = this.svgPoint(event);
    const pointerAngle = (Math.atan2(point.y - PIVOT.y, point.x - PIVOT.x) * 180) / Math.PI;
    let delta = pointerAngle - BASE_ARM_ANGLE;
    while (delta > 180) delta -= 360;
    while (delta < -180) delta += 360;
    this.targetTonearmAngle = Math.max(0, Math.min(21, delta));
  }

  onPointerUp(event) {
    if (!this.dragging) return;
    this.dragging = false;
    this.arm.classList.remove('is-dragging');
    if (this.arm.hasPointerCapture(event.pointerId)) this.arm.releasePointerCapture(event.pointerId);

    if (!this.dragMoved) {
      this.onToggle();
      return;
    }

    const nearestTrack = Math.max(0, Math.min(2, Math.round(this.targetTonearmAngle / 9)));
    this.setTrack(nearestTrack, { fromDrag: true });
    if (this.playing) this.onNeedleDrop();
  }

  setEra(era, trackIndex = this.trackIndex) {
    const track = era.tracks[trackIndex];
    this.label.setAttribute('data-era', era.id);
    this.label.style.setProperty('--label-fill', era.palette.cover);
    this.label.style.setProperty('--label-ink', era.palette.coverInk);
    this.labelTitle.textContent = era.english;
    this.labelSubtitle.textContent = track.title;
    this.labelMeta.textContent = `${track.year} · ${track.key} · ${track.feel}`.toUpperCase();
    this.labelTrack.textContent = `${era.number}.${String(trackIndex + 1).padStart(2, '0')}`;
    this.trackIndex = trackIndex;
    this.targetTonearmAngle = this.playing ? TRACK_ANGLES[trackIndex] : this.targetTonearmAngle;
  }

  setTrack(trackIndex, options = {}) {
    const next = Math.max(0, Math.min(2, trackIndex));
    const changed = next !== this.trackIndex;
    this.trackIndex = next;
    this.targetTonearmAngle = TRACK_ANGLES[next];
    if (changed || options.fromDrag) this.onTrackChange(next, options);
    return next;
  }

  setPlaying(playing) {
    this.playing = playing;
    this.targetTonearmAngle = playing ? TRACK_ANGLES[this.trackIndex] : -16;
  }

  setRpm(rpm) {
    this.rpm = rpm;
  }

  animate() {
    const now = performance.now();
    const delta = Math.min((now - this.lastFrame) / 1000, 0.05);
    this.lastFrame = now;

    const targetRps = this.playing ? this.rpm / 60 : 0;
    const inertia = this.playing ? 2.15 : 1.05;
    this.currentRps += (targetRps - this.currentRps) * (1 - Math.exp(-delta * inertia));
    const nextAngle = (this.angle + this.currentRps * 360 * delta) % 360;
    if (Math.abs(nextAngle - this.angle) > 0.004) {
      this.angle = nextAngle;
      this.rotor.setAttribute('transform', `rotate(${this.angle.toFixed(3)} 315 252)`);
    }

    const nextArmAngle = this.tonearmAngle + (this.targetTonearmAngle - this.tonearmAngle) * (1 - Math.exp(-delta * 7.5));
    if (Math.abs(nextArmAngle - this.tonearmAngle) > 0.008) {
      this.tonearmAngle = nextArmAngle;
      this.arm.setAttribute('transform', `rotate(${this.tonearmAngle.toFixed(3)} ${PIVOT.x} ${PIVOT.y})`);
    }

    requestAnimationFrame(() => this.animate());
  }
}
