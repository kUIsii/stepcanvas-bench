export class Turntable {
  constructor({ onPlay, onTrack, onRPM }) {
    this.svg = document.getElementById('turntable-svg');
    this.arm = document.getElementById('tonearm');
    this.armMoving = document.getElementById('arm-moving');
    this.record = document.getElementById('record-rotator');
    this.playing = false;
    this.angle = 0;
    this.restAngle = -16;
    this.rotation = 0;
    this.rpm = 33;
    this.track = 0;
    this.dragging = false;
    this.lastTime = 0;
    this.speed = 0;
    this.onPlay = onPlay;
    this.onTrack = onTrack;
    this.onRPM = onRPM;
    this.angles = [8, 15, 21];
    this.makeGrooves();
    this.bind();
    this.setArm(this.restAngle, true);
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  makeGrooves() {
    const group = document.getElementById('grooves');
    let markup = '';
    for (let r = 68; r < 176; r += 2.3) {
      const opacity = r % 4 < 2 ? 0.34 : 0.16;
      markup += `<circle cx="262" cy="228" r="${r.toFixed(1)}" fill="none" stroke="${r % 7 < 2 ? '#9a9a85' : '#55574b'}" stroke-opacity="${opacity}" stroke-width="${r % 5 < 1 ? '.65' : '.38'}"/>`;
    }
    [163, 135, 106].forEach(r => { markup += `<circle cx="262" cy="228" r="${r}" fill="none" stroke="#050605" stroke-width="2.8"/>`; });
    group.innerHTML = markup;
  }

  bind() {
    document.getElementById('play-button').addEventListener('click', () => this.onPlay());
    document.querySelectorAll('[data-rpm]').forEach(button => button.addEventListener('click', () => this.onRPM(Number(button.dataset.rpm))));
    this.arm.addEventListener('pointerdown', event => {
      this.dragging = true;
      this.arm.setPointerCapture(event.pointerId);
      this.armMoving.classList.add('dragging');
      this.moveArm(event);
    });
    this.arm.addEventListener('pointermove', event => {
      if (this.dragging) this.moveArm(event);
    });
    const drop = event => {
      if (!this.dragging) return;
      this.dragging = false;
      this.armMoving.classList.remove('dragging');
      this.moveArm(event);
      let closest = 0;
      let distance = Infinity;
      this.angles.forEach((angle, index) => {
        const delta = Math.abs(angle - this.angle);
        if (delta < distance) { closest = index; distance = delta; }
      });
      this.track = closest;
      this.setArm(this.angles[closest]);
      this.onTrack(closest);
      if (!this.playing) this.onPlay();
    };
    this.arm.addEventListener('pointerup', drop);
    this.arm.addEventListener('pointercancel', () => {
      this.dragging = false;
      this.armMoving.classList.remove('dragging');
      this.setArm(this.playing ? this.angles[this.track] : this.restAngle);
    });
    this.arm.addEventListener('keydown', event => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        if (event.key === 'Home') this.track = 0;
        else if (event.key === 'End') this.track = 2;
        else this.track = Math.max(0, Math.min(2, this.track + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1)));
        this.setArm(this.angles[this.track]);
        this.onTrack(this.track);
      }
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.onPlay(); }
    });
    document.querySelectorAll('[data-track]').forEach(zone => {
      zone.addEventListener('pointerdown', event => {
        event.preventDefault();
        this.selectTrack(Number(zone.dataset.track));
      });
    });
    document.querySelector('#turntable-svg').addEventListener('click', event => {
      const rect = this.svg.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width * 600;
      const y = (event.clientY - rect.top) / rect.height * 470;
      if (x > 30 && x < 64 && y > 364 && y < 410) this.onPlay();
    });
  }

  moveArm(event) {
    const rect = this.svg.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 600;
    const y = (event.clientY - rect.top) / rect.height * 470;
    const pointerAngle = Math.atan2(y - 93, x - 492) * 180 / Math.PI;
    const stylusAngle = Math.atan2(266, -102) * 180 / Math.PI;
    this.setArm(Math.max(this.restAngle, Math.min(21, pointerAngle - stylusAngle)), true);
  }

  setArm(angle, immediate = false) {
    this.angle = angle;
    this.armMoving.style.transform = `rotate(${angle}deg)`;
    if (immediate) {
      this.armMoving.classList.add('dragging');
      requestAnimationFrame(() => { if (!this.dragging) this.armMoving.classList.remove('dragging'); });
    }
    const track = angle < 11.5 ? 1 : angle < 18 ? 2 : 3;
    this.arm.setAttribute('aria-valuenow', String(track));
  }

  selectTrack(track) {
    this.track = track;
    this.setArm(this.angles[track]);
    this.onTrack(track);
    if (!this.playing) this.onPlay();
  }

  setPlaying(playing) {
    this.playing = playing;
    if (!this.dragging) this.setArm(playing ? this.angles[this.track] : this.restAngle);
  }

  setRPM(rpm) { this.rpm = rpm; }

  setEra(era) {
    document.getElementById('label-color').setAttribute('fill', era.color);
    document.getElementById('label-era').textContent = era.label;
    document.getElementById('label-key').textContent = `${era.key} · ${era.bpm} BPM`;
    this.setTrackName(era);
  }

  setTrackName(era) {
    document.getElementById('label-track').textContent = era.tracks[this.track].toUpperCase();
    document.getElementById('label-side').textContent = `SIDE ${String.fromCharCode(65 + this.track)} · STEREO · ${this.rpm === 33 ? '33⅓' : '45'}`;
  }

  frame(time) {
    const delta = Math.min(50, this.lastTime ? time - this.lastTime : 16);
    this.lastTime = time;
    const target = this.playing ? this.rpm * 6 : 0;
    this.speed += (target - this.speed) * Math.min(1, delta * (this.playing ? 0.0028 : 0.0014));
    this.rotation = (this.rotation + this.speed * delta / 60000) % 360;
    this.record.style.transform = `rotate(${this.rotation}deg)`;
    requestAnimationFrame(this.frame);
  }
}
