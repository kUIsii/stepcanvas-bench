// 程序化 WebAudio：全部音效实时合成，无任何外部音频资源
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.master = null;
    this.bus = null;
    this.noiseBuffer = null;
    this.ambient = null;
    this.leafTimer = null;
  }

  async unlock() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') {
        try { await this.ctx.resume(); } catch (_) { /* 忽略自动播放限制 */ }
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      const ctx = this.ctx;

      // 严格限幅：各声部 -> 压缩器 -> 限幅器 -> 主音量 -> 输出
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.62;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -2;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.08;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 10;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      this.bus = ctx.createGain();
      this.bus.gain.value = 0.5;
      this.bus.connect(comp);
      comp.connect(limiter);
      limiter.connect(this.master);
      this.master.connect(ctx.destination);

      this.noiseBuffer = this._makeNoise(2.2);
      this.ready = true;
      if (ctx.state === 'suspended') {
        try { await ctx.resume(); } catch (_) { /* noop */ }
      }
      this._startAmbient();
    } catch (_) {
      this.ready = false;
    }
  }

  _makeNoise(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = last * 0.18 + w * 0.82;
      d[i] = last;
    }
    return buf;
  }

  _startAmbient() {
    if (!this.ready) return;
    const ctx = this.ctx;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 360;
      lp.Q.value = 0.6;
      const g = ctx.createGain();
      g.gain.value = 0.055;
      src.connect(lp); lp.connect(g); g.connect(this.bus);

      // 风息缓慢起伏
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.085;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 150;
      lfo.connect(lfoGain); lfoGain.connect(lp.frequency);

      const lfo2 = ctx.createOscillator();
      lfo2.frequency.value = 0.13;
      const lfo2Gain = ctx.createGain();
      lfo2Gain.gain.value = 0.018;
      lfo2.connect(lfo2Gain); lfo2Gain.connect(g.gain);

      // 竹叶细碎底噪
      const rustle = ctx.createBufferSource();
      rustle.buffer = this.noiseBuffer;
      rustle.loop = true;
      rustle.playbackRate.value = 1.37;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400;
      bp.Q.value = 0.8;
      const rg = ctx.createGain();
      rg.gain.value = 0.011;
      rustle.connect(bp); bp.connect(rg); rg.connect(this.bus);
      const lfo3 = ctx.createOscillator();
      lfo3.frequency.value = 0.21;
      const lfo3Gain = ctx.createGain();
      lfo3Gain.gain.value = 0.007;
      lfo3.connect(lfo3Gain); lfo3Gain.connect(rg.gain);

      src.start(0); rustle.start(0); lfo.start(0); lfo2.start(0); lfo3.start(0);
      this.ambient = { src, rustle, lfo, lfo2, lfo3 };
    } catch (_) { /* noop */ }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.ready && this.master) {
      try {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.62, this.ctx.currentTime, 0.025);
      } catch (_) { /* noop */ }
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _can() {
    return this.ready && this.ctx && !this.muted;
  }

  _env(gainNode, t0, gain, attack, dur) {
    const g = gainNode.gain;
    g.cancelScheduledValues(t0);
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.max(0.003, attack));
    g.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.01, dur));
  }

  _tone({ freq = 440, endFreq, type = 'sine', dur = 0.2, gain = 0.12, attack = 0.006, delay = 0, pan = 0 }) {
    if (!this._can()) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
      const g = ctx.createGain();
      this._env(g, t0, gain, attack, dur);
      let out = g;
      if (pan && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        g.connect(p); out = p;
      }
      osc.connect(g);
      out.connect(this.bus);
      osc.start(t0);
      osc.stop(t0 + dur + 0.06);
    } catch (_) { /* noop */ }
  }

  _noise({ dur = 0.15, gain = 0.14, type = 'bandpass', freq = 1000, endFreq, Q = 1, attack = 0.004, delay = 0, pan = 0, rate = 1 }) {
    if (!this._can() || !this.noiseBuffer) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = rate;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(Math.max(30, freq), t0);
      if (endFreq) f.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
      f.Q.value = Q;
      const g = ctx.createGain();
      this._env(g, t0, gain, attack, dur);
      let out = g;
      if (pan && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        g.connect(p); out = p;
      }
      src.connect(f); f.connect(g); out.connect(this.bus);
      src.start(t0, Math.random() * 1.2);
      src.stop(t0 + dur + 0.08);
    } catch (_) { /* noop */ }
  }

  // —— 刀风破空 ——
  swing(heavy = false) {
    if (!this._can()) return;
    if (heavy) {
      this._noise({ dur: 0.34, gain: 0.22, type: 'bandpass', freq: 220, endFreq: 980, Q: 1.1, attack: 0.03 });
      this._noise({ dur: 0.22, gain: 0.1, type: 'highpass', freq: 1600, endFreq: 800, Q: 0.7, attack: 0.04, delay: 0.03 });
      this._tone({ freq: 118, endFreq: 62, type: 'sine', dur: 0.3, gain: 0.1, attack: 0.03 });
    } else {
      this._noise({ dur: 0.16, gain: 0.13, type: 'bandpass', freq: 520, endFreq: 2100, Q: 1.4, attack: 0.018 });
      this._tone({ freq: 190, endFreq: 95, type: 'sine', dur: 0.12, gain: 0.035, attack: 0.015 });
    }
  }

  // —— 金铁弹反清响 ——
  parry() {
    if (!this._can()) return;
    const partials = [
      [1460, 0.34, 0.13], [2180, 0.26, 0.085], [3090, 0.2, 0.055],
      [4310, 0.15, 0.032], [5660, 0.1, 0.018],
    ];
    for (const [f, d, g] of partials) {
      this._tone({ freq: f, type: 'sine', dur: d, gain: g, attack: 0.002 });
      this._tone({ freq: f * 1.006, type: 'triangle', dur: d * 0.7, gain: g * 0.32, attack: 0.002 });
    }
    this._tone({ freq: 620, endFreq: 500, type: 'triangle', dur: 0.08, gain: 0.06, attack: 0.002 });
    this._noise({ dur: 0.055, gain: 0.13, type: 'highpass', freq: 2800, Q: 0.8, attack: 0.002 });
    this._tone({ freq: 92, endFreq: 55, type: 'sine', dur: 0.16, gain: 0.12, attack: 0.004 });
  }

  // —— 普通格挡闷响 ——
  block() {
    if (!this._can()) return;
    this._noise({ dur: 0.1, gain: 0.14, type: 'lowpass', freq: 780, endFreq: 320, Q: 0.9, attack: 0.003 });
    this._tone({ freq: 118, endFreq: 68, type: 'sine', dur: 0.14, gain: 0.16, attack: 0.004 });
    this._tone({ freq: 356, endFreq: 286, type: 'triangle', dur: 0.07, gain: 0.055, attack: 0.003 });
  }

  // —— 破防太鼓重击 ——
  drum() {
    if (!this._can()) return;
    this._tone({ freq: 104, endFreq: 41, type: 'sine', dur: 0.52, gain: 0.32, attack: 0.006 });
    this._tone({ freq: 190, endFreq: 74, type: 'triangle', dur: 0.22, gain: 0.09, attack: 0.005 });
    this._noise({ dur: 0.2, gain: 0.18, type: 'lowpass', freq: 320, endFreq: 110, Q: 0.8, attack: 0.004 });
  }

  // —— 命中 ——
  hit(heavy = false) {
    if (!this._can()) return;
    this._noise({ dur: heavy ? 0.2 : 0.11, gain: heavy ? 0.2 : 0.13, type: 'bandpass', freq: heavy ? 260 : 420, endFreq: heavy ? 900 : 1300, Q: 0.9, attack: 0.004 });
    this._tone({ freq: heavy ? 110 : 150, endFreq: heavy ? 46 : 78, type: 'sine', dur: heavy ? 0.28 : 0.14, gain: heavy ? 0.24 : 0.13, attack: 0.004 });
  }

  // —— 斩杀水墨爆开 ——
  execute() {
    if (!this._can()) return;
    this._noise({ dur: 0.62, gain: 0.28, type: 'lowpass', freq: 1900, endFreq: 110, Q: 0.8, attack: 0.004 });
    this._noise({ dur: 0.16, gain: 0.15, type: 'bandpass', freq: 1200, endFreq: 3600, Q: 1.1, attack: 0.003 });
    this._tone({ freq: 78, endFreq: 29, type: 'sine', dur: 0.62, gain: 0.34, attack: 0.004 });
    this._tone({ freq: 1240, endFreq: 420, type: 'triangle', dur: 0.3, gain: 0.08, attack: 0.003 });
    this._tone({ freq: 1980, endFreq: 860, type: 'sine', dur: 0.24, gain: 0.045, attack: 0.002 });
  }

  // —— 瞬步 / 破空 ——
  dodge() {
    if (!this._can()) return;
    this._noise({ dur: 0.24, gain: 0.1, type: 'highpass', freq: 700, endFreq: 2600, Q: 0.7, attack: 0.04 });
    this._tone({ freq: 170, endFreq: 420, type: 'sine', dur: 0.16, gain: 0.035, attack: 0.03 });
  }

  step() {
    if (!this._can()) return;
    this._noise({ dur: 0.045, gain: 0.026, type: 'lowpass', freq: 520, Q: 0.7, attack: 0.004 });
  }

  // —— 杀意提示 / 虚晃 / 入鞘 ——
  glint(heavy = false) {
    if (!this._can()) return;
    this._tone({ freq: heavy ? 1560 : 1840, type: 'sine', dur: 0.12, gain: heavy ? 0.05 : 0.032, attack: 0.004 });
    if (heavy) this._tone({ freq: 2340, type: 'sine', dur: 0.1, gain: 0.03, attack: 0.004, delay: 0.015 });
  }

  feint() {
    if (!this._can()) return;
    this._noise({ dur: 0.12, gain: 0.09, type: 'bandpass', freq: 1800, endFreq: 700, Q: 1.5, attack: 0.01 });
    this._tone({ freq: 260, endFreq: 190, type: 'triangle', dur: 0.08, gain: 0.035, attack: 0.005 });
  }

  sheathe() {
    if (!this._can()) return;
    this._noise({ dur: 0.22, gain: 0.055, type: 'bandpass', freq: 2400, endFreq: 900, Q: 2.2, attack: 0.04 });
    this._tone({ freq: 880, endFreq: 1320, type: 'sine', dur: 0.16, gain: 0.025, attack: 0.03 });
  }

  ui() {
    if (!this._can()) return;
    this._tone({ freq: 520, endFreq: 390, type: 'triangle', dur: 0.06, gain: 0.055, attack: 0.003 });
    this._noise({ dur: 0.04, gain: 0.035, type: 'bandpass', freq: 1800, Q: 1.2, attack: 0.002 });
  }

  victory() {
    if (!this._can()) return;
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      this._tone({ freq: f, type: 'sine', dur: 1.4, gain: 0.07 - i * 0.01, attack: 0.02, delay: i * 0.13 });
      this._tone({ freq: f * 2, type: 'triangle', dur: 0.7, gain: 0.018, attack: 0.015, delay: i * 0.13 });
    });
    this._tone({ freq: 196, type: 'sine', dur: 1.6, gain: 0.06, attack: 0.03 });
  }

  defeat() {
    if (!this._can()) return;
    this._tone({ freq: 130, endFreq: 54, type: 'sine', dur: 1.2, gain: 0.2, attack: 0.01 });
    this._tone({ freq: 246, endFreq: 196, type: 'triangle', dur: 0.9, gain: 0.05, attack: 0.02, delay: 0.1 });
    this._noise({ dur: 0.6, gain: 0.09, type: 'lowpass', freq: 380, endFreq: 140, Q: 0.7, attack: 0.02 });
  }
}
