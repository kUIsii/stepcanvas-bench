// 程序化 WebAudio 音效与环境底噪（带限幅防爆音）

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.ambientGain = null;
    this.ambientStarted = false;
    this.muted = false;
    this.lastStepAt = 0;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(8, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

        this.master = this.ctx.createGain();
        this.master.gain.setValueAtTime(this.muted ? 0 : 0.68, this.ctx.currentTime);
        this.master.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer(2.5);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.ambientStarted && this.ctx.state !== 'closed') {
        this._startAmbient();
      }
    } catch {
      // 无音频环境静默降级
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.68, now, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _ready() {
    return this.ctx && this.master && this.ctx.state === 'running' && !this.muted;
  }

  _createNoiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = this.ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // 柔和粉噪/褐噪混合，避免刺耳白噪
      last = (last + 0.04 * white) / 1.04;
      data[i] = Math.max(-1, Math.min(1, white * 0.48 + last * 1.45));
    }
    return buffer;
  }

  _startAmbient() {
    if (!this.ctx || !this.noiseBuffer || this.ambientStarted) return;
    this.ambientStarted = true;
    const now = this.ctx.currentTime;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.085, now);
    gain.connect(this.master);
    this.ambientGain = gain;

    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.Q.setValueAtTime(1.1, now);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(0.11, now);
    lfoGain.gain.setValueAtTime(160, now);
    lfo.connect(lfoGain);
    lfoGain.connect(bp.frequency);

    const breeze = this.ctx.createBufferSource();
    breeze.buffer = this.noiseBuffer;
    breeze.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1950, now);
    hp.Q.setValueAtTime(2.6, now);
    const breezeGain = this.ctx.createGain();
    breezeGain.gain.setValueAtTime(0.18, now);

    const lfo2 = this.ctx.createOscillator();
    const lfo2Gain = this.ctx.createGain();
    lfo2.frequency.setValueAtTime(0.19, now);
    lfo2Gain.gain.setValueAtTime(0.12, now);
    lfo2.connect(lfo2Gain);
    lfo2Gain.connect(breezeGain.gain);

    wind.connect(bp);
    bp.connect(gain);
    breeze.connect(hp);
    hp.connect(breezeGain);
    breezeGain.connect(gain);

    wind.start(now);
    breeze.start(now);
    lfo.start(now);
    lfo2.start(now);
  }

  setWindIntensity(level = 0.5) {
    if (!this.ambientGain || !this.ctx) return;
    const target = 0.055 + Math.max(0, Math.min(1, level)) * 0.06;
    this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  }

  playWhoosh(weight = 'light') {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const gain = this.ctx.createGain();

    if (weight === 'heavy' || weight === 'iaido') {
      const dur = weight === 'iaido' ? 0.28 : 0.23;
      filter.frequency.setValueAtTime(weight === 'iaido' ? 1400 : 980, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + dur);
      filter.Q.setValueAtTime(1.6, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(weight === 'iaido' ? 0.42 : 0.32, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + dur + 0.02);
    } else {
      const dur = 0.14;
      filter.frequency.setValueAtTime(1320 + Math.random() * 240, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + dur);
      filter.Q.setValueAtTime(2.1, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + dur + 0.02);
    }
  }

  playParry(intensity = 1) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(1, 0.7 + intensity * 0.25);

    // 清脆金铁泛音群
    const freqs = [1180, 2510, 3920, 5640];
    const decays = [0.46, 0.36, 0.24, 0.16];
    const amps = [0.22, 0.18, 0.11, 0.07];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      const jitter = 1 + (Math.random() - 0.5) * 0.03;
      osc.frequency.setValueAtTime(freqs[i] * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.96, now + decays[i]);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(amps[i] * vol, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, now + decays[i]);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + decays[i] + 0.02);
    }

    // 金属撞击瞬态
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.master);
      src.start(now);
      src.stop(now + 0.08);
    }
  }

  playGuard() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.14);

    const ring = this.ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(840, now);
    ring.frequency.exponentialRampToValueAtTime(760, now + 0.09);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.08, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    ring.connect(rg);
    rg.connect(this.master);
    ring.start(now);
    ring.stop(now + 0.12);
  }

  playHit(heavy = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(heavy ? 185 : 220, now);
    thump.frequency.exponentialRampToValueAtTime(heavy ? 48 : 65, now + (heavy ? 0.2 : 0.12));
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(heavy ? 0.42 : 0.28, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.13));
    thump.connect(tg);
    tg.connect(this.master);
    thump.start(now);
    thump.stop(now + 0.24);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(heavy ? 900 : 1200, now);
      bp.Q.setValueAtTime(0.9, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.28 : 0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      src.start(now);
      src.stop(now + 0.13);
    }
  }

  playPostureBreak() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // 破防太鼓重击
    const taiko = this.ctx.createOscillator();
    taiko.type = 'sine';
    taiko.frequency.setValueAtTime(148, now);
    taiko.frequency.exponentialRampToValueAtTime(42, now + 0.48);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.58, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    taiko.connect(tg);
    tg.connect(this.master);
    taiko.start(now);
    taiko.stop(now + 0.6);

    // 鼓皮击打感
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.35, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.master);
      src.start(now);
      src.stop(now + 0.16);
    }

    // 警示磬音
    const bowl = this.ctx.createOscillator();
    bowl.type = 'sine';
    bowl.frequency.setValueAtTime(660, now);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.14, now);
    bg.gain.exponentialRampToValueAtTime(0.0008, now + 0.72);
    bowl.connect(bg);
    bg.connect(this.master);
    bowl.start(now);
    bowl.stop(now + 0.74);
  }

  playExecution() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // 瞬切破空与墨爆
    if (this.noiseBuffer) {
      const slash = this.ctx.createBufferSource();
      slash.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800, now);
      bp.frequency.exponentialRampToValueAtTime(260, now + 0.34);
      bp.Q.setValueAtTime(1.2, now);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.48, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      slash.connect(bp);
      bp.connect(sg);
      sg.connect(this.master);
      slash.start(now);
      slash.stop(now + 0.42);
    }

    // 深沉太鼓爆破
    const boom = this.ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(132, now + 0.04);
    boom.frequency.exponentialRampToValueAtTime(34, now + 0.95);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.linearRampToValueAtTime(0.62, now + 0.06);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    boom.connect(bg);
    bg.connect(this.master);
    boom.start(now);
    boom.stop(now + 1.08);

    // 悠长铜钟余韵
    const partials = [392, 588, 932];
    for (let i = 0; i < partials.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(partials[i], now + 0.06);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11 / (i + 1), now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.6 - i * 0.25);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + 0.05);
      osc.stop(now + 1.7);
    }
  }

  playGlint() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1920, now);
    osc.frequency.exponentialRampToValueAtTime(2840, now + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playDash() {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(1400, now + 0.08);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.18);
    bp.Q.setValueAtTime(1.5, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.21);
  }

  playStep() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStepAt < 0.22) return;
    this.lastStepAt = now;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135 + Math.random() * 20, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playGong() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const freqs = [246, 369, 615];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.13 / (idx + 1), now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 1.35 - idx * 0.25);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.4);
    });
  }
}
