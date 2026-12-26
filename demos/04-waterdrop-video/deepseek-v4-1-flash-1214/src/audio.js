/* ------------------------------------------------------------------
 * 露生 DEWBORN — procedural WebAudio sound design
 * Soft glass ticks, an airy fall, one clean lake plop with overtones,
 * and a warm D-major resolve on the end card. No audio assets.
 * Every transient runs through a disposable bus so seeking and
 * chapter jumps cancel sound with a fast, click-free fade.
 * ------------------------------------------------------------------ */
import { mulberry32 } from './timeline.js';

const EVENTS = [
  { t: 0.62, type: 'condense', gain: 0.55 },
  { t: 1.58, type: 'condense', gain: 0.78 },
  { t: 2.52, type: 'condense', gain: 0.9 },
  { t: 3.46, type: 'condense', gain: 1.0 },
  { t: 4.38, type: 'detach', gain: 0.8 },
  { t: 4.5, type: 'fall', gain: 1.0 },
  { t: 9.0, type: 'impact', gain: 1.0 },
  { t: 9.66, type: 'returnDrip', gain: 0.85 },
  { t: 10.18, type: 'ripple', note: 0, gain: 0.9 },
  { t: 11.52, type: 'ripple', note: 1, gain: 0.85 },
  { t: 13.5, type: 'endcard', gain: 1.0 },
  { t: 15.22, type: 'chime', gain: 1.0 },
];

const MASTER_LEVEL = 0.86;
const AMBIENT_LEVEL = 0.56;

function makeNoiseBuffer(ctx, seconds, seed, brown) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  const rng = mulberry32(seed);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = rng() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.4;
    } else {
      data[i] = white * 0.72;
    }
  }
  return buf;
}

export class FilmAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.comp = null;
    this.ambient = null;
    this.padFilter = null;
    this.transient = null;
    this.white = null;
    this.brown = null;
    this.muted = false;
    this.ambientOn = false;
    this.failed = false;
  }

  get ready() {
    return !!this.ctx;
  }

  /** Must be called from a user gesture. Returns true if audio is usable. */
  ensure() {
    if (this.ctx) return true;
    if (this.failed) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        this.failed = true;
        return false;
      }
      const ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.knee.value = 22;
      comp.ratio.value = 3;
      comp.attack.value = 0.004;
      comp.release.value = 0.25;
      comp.connect(ctx.destination);
      this.comp = comp;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0.0001 : MASTER_LEVEL;
      master.connect(comp);
      this.master = master;

      const transient = ctx.createGain();
      transient.gain.value = 1;
      transient.connect(master);
      this.transient = transient;

      // ---- continuous ambient bed (gentle lake air) ----
      const ambient = ctx.createGain();
      ambient.gain.value = 0.0001;
      ambient.connect(master);
      this.ambient = ambient;

      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 360;
      padFilter.Q.value = 0.4;
      padFilter.connect(ambient);
      this.padFilter = padFilter;

      const oscs = [
        [73.42, 'sine', 0.034],
        [110.0, 'sine', 0.019],
        [146.83, 'triangle', 0.0085],
        [220.0, 'sine', 0.0045],
      ];
      for (const [freq, type, gain] of oscs) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = gain;
        osc.connect(g);
        g.connect(padFilter);
        osc.start();
      }
      // very slow filter drift
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.065;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 85;
      lfo.connect(lfoGain);
      lfoGain.connect(padFilter.frequency);
      lfo.start();

      this.brown = makeNoiseBuffer(ctx, 3.0, 8801, true);
      this.white = makeNoiseBuffer(ctx, 2.4, 8802, false);

      const air1 = ctx.createBufferSource();
      air1.buffer = this.brown;
      air1.loop = true;
      const air1Filter = ctx.createBiquadFilter();
      air1Filter.type = 'bandpass';
      air1Filter.frequency.value = 520;
      air1Filter.Q.value = 0.35;
      const air1Gain = ctx.createGain();
      air1Gain.gain.value = 0.62;
      air1.connect(air1Filter);
      air1Filter.connect(air1Gain);
      air1Gain.connect(ambient);
      air1.start();

      const air2 = ctx.createBufferSource();
      air2.buffer = this.brown;
      air2.loop = true;
      const air2Filter = ctx.createBiquadFilter();
      air2Filter.type = 'lowpass';
      air2Filter.frequency.value = 170;
      const air2Gain = ctx.createGain();
      air2Gain.gain.value = 0.5;
      air2.connect(air2Filter);
      air2Filter.connect(air2Gain);
      air2Gain.connect(ambient);
      air2.start();

      return true;
    } catch (err) {
      this.ctx = null;
      this.failed = true;
      return false;
    }
  }

  resume() {
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') {
        const p = this.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (err) {
      /* stay silent */
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const g = this.master.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.exponentialRampToValueAtTime(this.muted ? 0.0001 : MASTER_LEVEL, now + 0.06);
    } catch (err) {
      /* ignore */
    }
  }

  /** Smooth start of the ambient bed when playback resumes. */
  startAmbient() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.resume();
    this.ambientOn = true;
    try {
      const now = this.ctx.currentTime;
      const g = this.ambient.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.exponentialRampToValueAtTime(AMBIENT_LEVEL, now + 0.9);
    } catch (err) {
      /* ignore */
    }
  }

  /** Fade out ambient and kill all one-shots with a click-free fade. */
  stop() {
    if (!this.ctx) return;
    this.ambientOn = false;
    try {
      const now = this.ctx.currentTime;
      const g = this.ambient.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.exponentialRampToValueAtTime(0.0001, now + 0.16);
    } catch (err) {
      /* ignore */
    }
    this.cancelTransients();
  }

  /** Swap the transient bus so scheduled one-shots vanish without clicks. */
  cancelTransients() {
    if (!this.ctx) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const old = this.transient;
      if (old) {
        const g = old.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.exponentialRampToValueAtTime(0.0001, now + 0.045);
        window.setTimeout(() => {
          try { old.disconnect(); } catch (err) { /* ignore */ }
        }, 220);
      }
      const bus = ctx.createGain();
      bus.gain.value = 1;
      bus.connect(this.master);
      this.transient = bus;
    } catch (err) {
      /* ignore */
    }
  }

  /** Fire all score events crossed between prev and next during normal playback. */
  handleRange(prev, next) {
    if (!this.ctx || !this.ambientOn) return;
    const dt = next - prev;
    if (dt <= 0 || dt > 0.45) return;
    for (let i = 0; i < EVENTS.length; i++) {
      const ev = EVENTS[i];
      if (ev.t > prev && ev.t <= next) this._trigger(ev);
    }
  }

  /* ------------------------- low-level voices ------------------------- */
  _stereoOut(t0) {
    const ctx = this.ctx;
    if (typeof ctx.createStereoPanner === 'function') {
      return this.transient;
    }
    return this.transient;
  }

  _tone(t0, o) {
    const ctx = this.ctx;
    const {
      type = 'sine', f0 = 440, f1 = f0, glide = null, attack = 0.006, hold = 0,
      decay = 0.3, peak = 0.05, filterType = null, filterF0 = 1200, filterF1 = null, q = 0.6,
    } = o;
    try {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(1, f0), t0);
      const total = attack + hold + decay;
      if (f1 !== f0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), glide !== null ? t0 + Math.min(total, glide) : t0 + total);
      }
      const gain = ctx.createGain();
      const g = gain.gain;
      g.setValueAtTime(0.0001, t0);
      g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
      if (hold > 0) g.setValueAtTime(Math.max(0.0002, peak), t0 + attack + hold);
      g.exponentialRampToValueAtTime(0.0001, t0 + total);

      let node = osc;
      if (filterType) {
        const filt = ctx.createBiquadFilter();
        filt.type = filterType;
        filt.Q.value = q;
        filt.frequency.setValueAtTime(Math.max(20, filterF0), t0);
        if (filterF1 && filterF1 !== filterF0) {
          filt.frequency.exponentialRampToValueAtTime(Math.max(20, filterF1), t0 + total);
        }
        node.connect(filt);
        node = filt;
      }
      node.connect(gain);
      gain.connect(this.transient);
      osc.start(t0);
      osc.stop(t0 + total + 0.06);
      osc.onended = () => {
        try { gain.disconnect(); } catch (err) { /* ignore */ }
      };
    } catch (err) {
      /* ignore a single failed voice */
    }
  }

  _noise(t0, o) {
    const ctx = this.ctx;
    const {
      brown = false, attack = 0.008, hold = 0, decay = 0.25, peak = 0.04,
      type = 'bandpass', f0 = 1200, f1 = 600, q = 0.8,
    } = o;
    try {
      const src = ctx.createBufferSource();
      src.buffer = brown ? this.brown : this.white;
      src.loop = false;
      const filt = ctx.createBiquadFilter();
      filt.type = type;
      filt.Q.value = q;
      filt.frequency.setValueAtTime(Math.max(30, f0), t0);
      const total = attack + hold + decay;
      if (f1 !== f0) filt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + total);
      const gain = ctx.createGain();
      const g = gain.gain;
      g.setValueAtTime(0.0001, t0);
      g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
      if (hold > 0) g.setValueAtTime(Math.max(0.0002, peak), t0 + attack + hold);
      g.exponentialRampToValueAtTime(0.0001, t0 + total);
      src.connect(filt);
      filt.connect(gain);
      gain.connect(this.transient);
      // start at a deterministic offset so every burst has a different grain
      const maxOffset = Math.max(0, (brown ? this.brown.duration : this.white.duration) - total - 0.1);
      const offset = maxOffset * ((Math.abs(Math.sin(t0 * 17.3)) * 0.7) % 1);
      src.start(t0, offset);
      src.stop(t0 + total + 0.08);
      src.onended = () => {
        try { gain.disconnect(); } catch (err) { /* ignore */ }
      };
    } catch (err) {
      /* ignore */
    }
  }

  /* ------------------------------ score ------------------------------ */
  _trigger(ev) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.012;
    const gain = ev.gain ?? 1;
    try {
      switch (ev.type) {
        case 'condense': {
          const detune = 0.94 + 0.13 * ((Math.sin(ev.t * 9.7) * 0.5 + 0.5) % 1);
          this._tone(t0, { f0: 1760 * detune, f1: 2380 * detune, attack: 0.004, decay: 0.16, peak: 0.02 * gain, glide: 0.07 });
          this._tone(t0 + 0.06, { f0: 2350 * detune, f1: 2820 * detune, attack: 0.004, decay: 0.24, peak: 0.011 * gain, glide: 0.08 });
          this._noise(t0, { type: 'bandpass', f0: 3200, f1: 4200, q: 1.2, attack: 0.003, decay: 0.09, peak: 0.008 * gain });
          break;
        }
        case 'detach': {
          this._tone(t0, { f0: 1240, f1: 1480, attack: 0.003, decay: 0.2, peak: 0.026 * gain, glide: 0.06 });
          this._tone(t0 + 0.03, { f0: 1860, f1: 1640, attack: 0.004, decay: 0.3, peak: 0.012 * gain });
          break;
        }
        case 'fall': {
          // soft downward air whoosh with a faint glassy halo
          this._noise(t0, { brown: false, type: 'bandpass', f0: 520, f1: 1180, q: 0.9, attack: 0.38, hold: 0.12, decay: 1.25, peak: 0.036 * gain });
          this._noise(t0 + 0.15, { brown: true, type: 'lowpass', f0: 280, f1: 180, q: 0.5, attack: 0.45, hold: 0.1, decay: 1.3, peak: 0.075 * gain });
          this._tone(t0 + 0.1, { type: 'sine', f0: 622, f1: 440, attack: 0.35, hold: 0.1, decay: 1.0, peak: 0.012 * gain });
          break;
        }
        case 'impact': {
          // clean, rounded "plop" with a bright liquid tick and low body
          this._tone(t0, { f0: 212, f1: 62, attack: 0.005, decay: 0.34, peak: 0.22 * gain, glide: 0.24 });
          this._tone(t0, { type: 'triangle', f0: 345, f1: 118, attack: 0.004, decay: 0.14, peak: 0.055 * gain });
          this._tone(t0 + 0.004, { f0: 1318, f1: 990, attack: 0.003, decay: 0.15, peak: 0.062 * gain, glide: 0.1 });
          this._tone(t0 + 0.004, { f0: 1976, f1: 1620, attack: 0.003, decay: 0.1, peak: 0.022 * gain });
          this._tone(t0 + 0.02, { f0: 68, f1: 52, attack: 0.02, decay: 0.52, peak: 0.085 * gain });
          this._noise(t0, { type: 'bandpass', f0: 1700, f1: 620, q: 0.7, attack: 0.006, decay: 0.2, peak: 0.05 * gain });
          // water shimmer tail
          this._noise(t0 + 0.05, { type: 'highpass', f0: 2300, f1: 1900, q: 0.5, attack: 0.08, decay: 0.85, peak: 0.012 * gain });
          break;
        }
        case 'returnDrip': {
          this._tone(t0, { f0: 318, f1: 158, attack: 0.005, decay: 0.2, peak: 0.046 * gain, glide: 0.1 });
          this._tone(t0 + 0.01, { f0: 988, f1: 864, attack: 0.004, decay: 0.2, peak: 0.02 * gain });
          this._noise(t0, { type: 'bandpass', f0: 1900, f1: 900, q: 0.9, attack: 0.004, decay: 0.11, peak: 0.016 * gain });
          break;
        }
        case 'ripple': {
          const chord = ev.note === 0 ? [293.66, 440.0, 587.33] : [329.63, 493.88, 739.99];
          for (let i = 0; i < chord.length; i++) {
            this._tone(t0 + i * 0.055, {
              type: 'sine', f0: chord[i], f1: chord[i] * 0.998, attack: 0.03, decay: 1.7 + i * 0.25,
              peak: (0.027 - i * 0.004) * gain, glide: 0.2,
            });
            this._tone(t0 + i * 0.055, {
              type: 'triangle', f0: chord[i] * 2, f1: chord[i] * 2, attack: 0.025, decay: 0.8,
              peak: (0.007 - i * 0.001) * gain, filterType: 'lowpass', filterF0: 1800, q: 0.5,
            });
          }
          break;
        }
        case 'endcard': {
          // warm D-major resolve
          const notes = [
            [73.42, 'sine', 0.03, 0.0, 2.8],
            [110.0, 'sine', 0.024, 0.02, 2.7],
            [146.83, 'triangle', 0.018, 0.04, 2.6],
            [185.0, 'triangle', 0.014, 0.08, 2.5],
            [220.0, 'sine', 0.015, 0.1, 2.4],
            [293.66, 'sine', 0.012, 0.14, 2.4],
            [369.99, 'sine', 0.009, 0.2, 2.3],
          ];
          for (const [f, type, peak, delay, decay] of notes) {
            this._tone(t0 + delay, {
              type, f0: f, f1: f, attack: 0.42, hold: 0.25, decay,
              peak: peak * gain, filterType: 'lowpass', filterF0: 1500, q: 0.4,
            });
          }
          this._noise(t0, { brown: true, type: 'lowpass', f0: 500, f1: 300, q: 0.4, attack: 0.8, hold: 0.2, decay: 1.6, peak: 0.03 * gain });
          break;
        }
        case 'chime': {
          const bells = [[880.0, 0.012, 0.0], [1174.66, 0.01, 0.12], [1479.98, 0.007, 0.26], [1760.0, 0.0045, 0.4]];
          for (const [f, peak, d] of bells) {
            this._tone(t0 + d, { type: 'sine', f0: f, f1: f * 0.999, attack: 0.06, decay: 2.2, peak: peak * gain });
            this._tone(t0 + d, { type: 'sine', f0: f * 2.005, attack: 0.04, decay: 0.7, peak: peak * 0.22 * gain });
          }
          break;
        }
        default:
          break;
      }
    } catch (err) {
      /* never let audio break playback */
    }
  }
}

export default { FilmAudio };
