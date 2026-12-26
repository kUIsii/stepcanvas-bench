export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.ambience = null;
    this.ambientGain = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    this.ctx = new AudioContextClass();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.42;

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 12;
    compressor.ratio.value = 14;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.22;
    this.master.connect(compressor);
    compressor.connect(this.ctx.destination);

    const length = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.4;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.018;
    source.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.master);
    source.start();
    this.ambience = source;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.025);
    }
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  tone(freq, duration, type = 'sine', gain = 0.2, endFreq = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  noise(duration, frequency, gain = 0.2, q = 0.8, delay = 0, type = 'bandpass') {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * 0.42), now + duration);
    filter.Q.value = q;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    source.start(now);
    source.stop(now + duration + 0.03);
  }

  swing(heavy = false) {
    this.noise(heavy ? 0.34 : 0.18, heavy ? 950 : 1500, heavy ? 0.18 : 0.1, 0.6);
    if (heavy) this.tone(92, 0.22, 'sine', 0.08, 48);
  }

  parry() {
    this.tone(1480, 0.34, 'triangle', 0.2, 820);
    this.tone(2210, 0.22, 'sine', 0.12, 1560, 0.008);
    this.noise(0.16, 3600, 0.14, 1.8);
  }

  block() {
    this.tone(128, 0.18, 'sine', 0.2, 62);
    this.noise(0.13, 520, 0.16, 0.7);
  }

  hit() {
    this.tone(82, 0.24, 'sine', 0.25, 38);
    this.noise(0.2, 760, 0.18, 0.5);
  }

  break() {
    this.tone(68, 0.75, 'sine', 0.34, 30);
    this.tone(146, 0.42, 'triangle', 0.14, 58, 0.02);
    this.noise(0.55, 260, 0.28, 0.55);
  }

  execute() {
    this.noise(0.72, 1800, 0.26, 0.35);
    this.tone(54, 0.9, 'sine', 0.38, 24, 0.02);
    this.tone(430, 0.48, 'triangle', 0.12, 120, 0.05);
  }

  dash() {
    this.noise(0.24, 1200, 0.1, 0.5);
  }

  ui() {
    this.tone(540, 0.08, 'sine', 0.08, 720);
  }

  defeat() {
    this.tone(110, 0.8, 'sine', 0.2, 42);
    this.noise(0.6, 300, 0.14, 0.5);
  }
}
