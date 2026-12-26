import { clamp } from './timeline.js';

const CUE_TIMES = [0.9, 2.15, 3.45, 4.5, 9.02, 9.86, 10.32, 14.05];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.muted = false;
    this.lastTime = 0;
    this.fired = new Set();
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 3;
      comp.connect(ctx.destination);

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.48;
      this.master.connect(comp);

      // Soft filtered noise buffer for wind and water air.
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let seed = 1234567;
      let brown = 0;
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = (seed / 4294967296) * 2 - 1;
        brown = (brown + 0.02 * white) / 1.02;
        data[i] = brown * 3.2 + white * 0.08;
      }
      this.noiseBuffer = buf;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 620;
      filter.Q.value = 0.7;
      this.ambientFilter = filter;
      this.ambientGain = ctx.createGain();
      this.ambientGain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(this.ambientGain);
      this.ambientGain.connect(this.master);
      src.start();
      return true;
    } catch (_) {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.ctx && !muted) this.ensure();
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0.00001 : 0.48, now, 0.035);
    }
  }

  seek(t) {
    this.lastTime = t;
    this.fired.clear();
    for (const cue of CUE_TIMES) if (cue <= t) this.fired.add(cue);
    if (this.ctx && this.ambientGain) {
      const now = this.ctx.currentTime;
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(0.0001, now, 0.025);
    }
  }

  update(t, playing, speed = 1) {
    if (!this.ctx) {
      this.lastTime = t;
      return;
    }
    const dt = t - this.lastTime;
    if (!playing || dt < -0.02 || dt > 0.35) {
      if (dt < -0.02 || dt > 0.35) this.seek(t);
    } else {
      for (const cue of CUE_TIMES) {
        if (!this.fired.has(cue) && cue >= this.lastTime && cue <= t) {
          this.fired.add(cue);
          this.triggerCue(cue);
        }
      }
      const now = this.ctx.currentTime;
      let ambient = 0.0001;
      if (t < 4.5) ambient = 0.018 + 0.008 * Math.sin(t * 1.4);
      else if (t < 9) ambient = 0.045 + 0.07 * clamp((t - 4.5) / 4.5);
      else if (t < 13.5) ambient = 0.022;
      else ambient = 0.004;
      this.ambientGain.gain.setTargetAtTime(playing ? ambient : 0.0001, now, 0.08);
      this.ambientFilter.frequency.setTargetAtTime(t >= 4.5 && t < 9 ? 950 + (t - 4.5) * 120 : 520, now, 0.12);
    }
    this.lastTime = t;
  }

  tone(freqStart, freqEnd, duration, gain, type = 'sine', delay = 0) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    if (freqEnd && freqEnd !== freqStart) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.018, duration * 0.12));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  noiseBurst(duration, freq, q, gain) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0, (t0 * 0.37) % 1.5);
    src.stop(t0 + duration + 0.03);
  }

  triggerCue(cue) {
    if (cue < 4.4) {
      this.tone(1450 + cue * 110, 920, 0.22, 0.06, 'sine');
      this.tone(2320, 1980, 0.12, 0.022, 'sine', 0.025);
    } else if (cue === 4.5) {
      this.noiseBurst(0.9, 1100, 0.8, 0.11);
      this.tone(260, 140, 0.6, 0.035, 'sine');
    } else if (cue === 9.02) {
      this.tone(740, 105, 0.28, 0.32, 'sine');
      this.tone(1480, 980, 0.42, 0.07, 'sine');
      this.noiseBurst(0.42, 2400, 0.9, 0.2);
    } else if (cue < 13) {
      this.tone(980 + (cue - 9) * 80, 640, 0.32, 0.07, 'sine');
    } else {
      // Warm open fifth / add9 chord bloom on end card.
      const notes = [196.0, 293.66, 392.0, 493.88, 587.33];
      notes.forEach((f, i) => {
        this.tone(f, f * 0.998, 4.6, 0.055 / (1 + i * 0.22), 'sine', i * 0.085);
      });
    }
  }
}
