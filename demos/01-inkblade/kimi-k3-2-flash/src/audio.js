// 纯程序化 WebAudio：噪声风声、刀风、金铁、闷格挡、太鼓破防、水墨斩杀
export class InkAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.windGain = null;
    this.windFilter = null;
    this.muted = false;
    this.unlocked = false;
    this.lastPlayed = new Map();
    this.leafTimer = 1.5;
    this.windPhase = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -16;
        this.compressor.knee.value = 14;
        this.compressor.ratio.value = 14;
        this.compressor.attack.value = 0.002;
        this.compressor.release.value = 0.18;

        const limiter = this.ctx.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) {
          const x = (i / 1023) * 2 - 1;
          curve[i] = Math.tanh(x * 1.35) / Math.tanh(1.35) * 0.88;
        }
        limiter.curve = curve;
        limiter.oversample = '2x';

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.56;
        this.compressor.connect(limiter);
        limiter.connect(this.master);
        this.master.connect(this.ctx.destination);
        this.noiseBuffer = this.makeNoiseBuffer(2.5);
        this.startAmbience();
      } catch (e) {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  makeNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
    }
    return buf;
  }

  startAmbience() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 360;
    this.windFilter.Q.value = 0.65;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 900;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.12;
    src.connect(this.windFilter);
    this.windFilter.connect(lowpass);
    lowpass.connect(this.windGain);
    this.windGain.connect(this.compressor);
    src.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.56, now, 0.03);
    }
  }

  toggleMute() {
    this.unlock();
    this.setMuted(!this.muted);
    return this.muted;
  }

  canPlay(key, minGap = 0.04) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return false;
    const now = this.ctx.currentTime;
    const last = this.lastPlayed.get(key) || -99;
    if (now - last < minGap) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  update(dt, intensity = 0.5) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.windPhase += dt * 0.37;
    const now = this.ctx.currentTime;
    if (this.windGain) {
      const gust = 0.095 + 0.055 * Math.sin(this.windPhase) + intensity * 0.06;
      this.windGain.gain.setTargetAtTime(gust, now, 0.25);
      this.windFilter.frequency.setTargetAtTime(280 + 160 * Math.sin(this.windPhase * 0.7) + intensity * 120, now, 0.3);
    }
    this.leafTimer -= dt;
    if (this.leafTimer <= 0) {
      this.leafTimer = 1.8 + Math.random() * 3.2;
      this.rustle(0.35 + Math.random() * 0.3);
    }
  }

  noiseVoice({ type = 'bandpass', f0 = 1000, f1 = 400, q = 1.2, dur = 0.15, gain = 0.3, attack = 0.005, delay = 0 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.compressor);
    src.start(t, Math.random() * 1.2, dur + 0.05);
    src.onended = () => {
      try { src.disconnect(); filter.disconnect(); g.disconnect(); } catch (_) {}
    };
  }

  tone({ type = 'sine', f0 = 440, f1 = null, dur = 0.3, gain = 0.2, delay = 0, attack = 0.003 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(t);
    osc.stop(t + dur + 0.04);
    osc.onended = () => {
      try { osc.disconnect(); g.disconnect(); } catch (_) {}
    };
  }

  swing(heavy = false, charged = false, iai = false) {
    if (!this.canPlay('swing', 0.05)) return;
    const pitch = 0.88 + Math.random() * 0.24;
    if (iai || charged) {
      this.noiseVoice({ type: 'bandpass', f0: 3800 * pitch, f1: 260, q: 1.7, dur: 0.34, gain: 0.62, attack: 0.006 });
      this.tone({ type: 'sine', f0: 210, f1: 62, dur: 0.28, gain: 0.26 });
      this.metalRing(1650, 0.14, 0.35, 0.02);
    } else if (heavy) {
      this.noiseVoice({ type: 'bandpass', f0: 1900 * pitch, f1: 210, q: 1.4, dur: 0.27, gain: 0.52, attack: 0.008 });
      this.tone({ type: 'triangle', f0: 150, f1: 58, dur: 0.2, gain: 0.2 });
    } else {
      this.noiseVoice({ type: 'bandpass', f0: 3100 * pitch, f1: 620, q: 1.9, dur: 0.13, gain: 0.38, attack: 0.004 });
    }
  }

  metalRing(base = 1450, gain = 0.2, dur = 0.55, delay = 0) {
    const ratios = [1, 1.51, 2.39, 3.87, 5.12];
    ratios.forEach((r, i) => {
      this.tone({
        type: 'sine',
        f0: base * r * (0.995 + Math.random() * 0.01),
        f1: base * r * 0.985,
        dur: dur * (1 - i * 0.13),
        gain: gain / (1 + i * 1.1),
        delay: delay + i * 0.001,
        attack: 0.0015,
      });
    });
  }

  parry() {
    if (!this.canPlay('parry', 0.06)) return;
    const base = 1320 + Math.random() * 180;
    this.metalRing(base, 0.36, 0.85);
    this.metalRing(base * 1.503, 0.18, 0.62, 0.012);
    this.noiseVoice({ type: 'highpass', f0: 4200, f1: 2400, q: 0.8, dur: 0.055, gain: 0.55, attack: 0.001 });
    this.tone({ type: 'triangle', f0: 420, f1: 140, dur: 0.11, gain: 0.24 });
  }

  block() {
    if (!this.canPlay('block', 0.05)) return;
    this.tone({ type: 'sine', f0: 190, f1: 65, dur: 0.17, gain: 0.42 });
    this.metalRing(560 + Math.random() * 90, 0.12, 0.2);
    this.noiseVoice({ type: 'bandpass', f0: 900, f1: 260, q: 1.1, dur: 0.11, gain: 0.3 });
  }

  hit(heavy = false) {
    if (!this.canPlay('hit', 0.045)) return;
    this.tone({ type: 'sine', f0: heavy ? 175 : 230, f1: 42, dur: heavy ? 0.32 : 0.19, gain: heavy ? 0.58 : 0.4 });
    this.noiseVoice({ type: 'lowpass', f0: heavy ? 1900 : 2400, f1: 220, q: 0.9, dur: heavy ? 0.26 : 0.15, gain: heavy ? 0.62 : 0.44, attack: 0.002 });
    this.noiseVoice({ type: 'bandpass', f0: 1200, f1: 700, q: 2.2, dur: 0.18, gain: 0.22, delay: 0.015 });
  }

  breakPosture() {
    if (!this.canPlay('break', 0.12)) return;
    this.taiko(0, 0.95);
    this.taiko(0.11, 0.55);
    this.metalRing(310, 0.22, 0.6, 0.02);
  }

  taiko(delay = 0, strength = 1) {
    this.tone({ type: 'sine', f0: 112, f1: 38, dur: 0.62, gain: 0.72 * strength, delay, attack: 0.004 });
    this.tone({ type: 'triangle', f0: 196, f1: 68, dur: 0.24, gain: 0.26 * strength, delay, attack: 0.003 });
    this.noiseVoice({ type: 'lowpass', f0: 620, f1: 110, q: 0.8, dur: 0.16, gain: 0.42 * strength, delay, attack: 0.002 });
  }

  execute() {
    if (!this.canPlay('execute', 0.25)) return;
    this.taiko(0, 1.15);
    this.noiseVoice({ type: 'bandpass', f0: 4200, f1: 180, q: 1.3, dur: 0.55, gain: 0.72, attack: 0.002 });
    this.noiseVoice({ type: 'lowpass', f0: 1500, f1: 160, q: 1.4, dur: 0.7, gain: 0.52, delay: 0.03 });
    this.metalRing(1180, 0.2, 1.25, 0.05);
    this.metalRing(1765, 0.11, 1.3, 0.09);
  }

  dodge() {
    if (!this.canPlay('dodge', 0.1)) return;
    this.noiseVoice({ type: 'bandpass', f0: 950, f1: 280, q: 0.85, dur: 0.22, gain: 0.28, attack: 0.02 });
  }

  step() {
    if (!this.canPlay('step', 0.13)) return;
    this.noiseVoice({ type: 'bandpass', f0: 520 + Math.random() * 160, f1: 210, q: 1.1, dur: 0.055, gain: 0.085, attack: 0.003 });
  }

  charge() {
    if (!this.canPlay('charge', 0.3)) return;
    this.metalRing(920, 0.09, 0.65);
    this.tone({ type: 'sine', f0: 320, f1: 610, dur: 0.42, gain: 0.07 });
  }

  telegraph(iai = false) {
    if (!this.canPlay('telegraph', 0.35)) return;
    if (iai) {
      this.metalRing(1980, 0.11, 0.75);
      this.tone({ type: 'sine', f0: 660, f1: 990, dur: 0.48, gain: 0.045, attack: 0.05 });
    } else {
      this.metalRing(1480, 0.075, 0.35);
    }
  }

  rustle(strength = 0.4) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    this.noiseVoice({ type: 'bandpass', f0: 2600, f1: 1700, q: 0.7, dur: 0.42, gain: 0.055 * strength, attack: 0.09 });
  }

  uiSeal() {
    if (!this.canPlay('ui', 0.08)) return;
    this.tone({ type: 'sine', f0: 260, f1: 95, dur: 0.16, gain: 0.28 });
    this.noiseVoice({ type: 'bandpass', f0: 850, f1: 320, q: 1.4, dur: 0.08, gain: 0.2 });
    this.metalRing(1760, 0.06, 0.6, 0.02);
  }
}
