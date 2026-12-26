export class InkAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.wind = null;
    this.muted = false;
    this.started = false;
  }
  unlock() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.32;
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 16;
      compressor.ratio.value = 9;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.18;
      this.master.connect(compressor);
      compressor.connect(this.context.destination);
      this.makeAmbience();
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
  }
  toggle() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.32, this.context.currentTime, 0.035);
    return this.muted;
  }
  noiseBuffer(duration = 1) {
    const buffer = this.context.createBuffer(1, Math.ceil(this.context.sampleRate * duration), this.context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { last = (last + Math.random() * 2 - 1) * 0.53; data[i] = last; }
    return buffer;
  }
  makeAmbience() {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer(4); source.loop = true;
    const filter = this.context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 430;
    const gain = this.context.createGain(); gain.gain.value = 0.042;
    source.connect(filter); filter.connect(gain); gain.connect(this.master); source.start(); this.wind = gain;
  }
  noise(duration, volume, frequency, type = 'bandpass', delay = 0) {
    if (!this.context || this.muted) return;
    const t = this.context.currentTime + delay;
    const source = this.context.createBufferSource(); source.buffer = this.noiseBuffer(duration + 0.03);
    const filter = this.context.createBiquadFilter(); filter.type = type; filter.frequency.value = frequency; filter.Q.value = 0.8;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.001, t); gain.gain.exponentialRampToValueAtTime(Math.max(0.002, volume), t + 0.008); gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter); filter.connect(gain); gain.connect(this.master); source.start(t); source.stop(t + duration + 0.04);
  }
  tone(frequency, duration, volume, type = 'sine', delay = 0, endFrequency = null) {
    if (!this.context || this.muted) return;
    const t = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator(); oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, t);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, t + duration);
    const gain = this.context.createGain(); gain.gain.setValueAtTime(0.001, t); gain.gain.exponentialRampToValueAtTime(volume, t + 0.008); gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    oscillator.connect(gain); gain.connect(this.master); oscillator.start(t); oscillator.stop(t + duration + 0.03);
  }
  play(name) {
    if (!this.context) return;
    if (name === 'slash') { this.noise(0.22, 0.22, 1150, 'bandpass'); this.noise(0.11, 0.11, 2600, 'highpass', 0.045); }
    if (name === 'heavy') { this.noise(0.35, 0.28, 740, 'bandpass'); this.tone(180, 0.28, 0.06, 'sine', 0, 48); }
    if (name === 'parry') { [1770, 2630, 3480].forEach((f, i) => this.tone(f, 0.38 - i * 0.05, 0.08, 'sine', i * 0.004)); this.noise(0.07, 0.16, 3900, 'highpass'); }
    if (name === 'block') { this.noise(0.16, 0.22, 360, 'lowpass'); this.tone(110, 0.18, 0.12, 'triangle', 0, 52); }
    if (name === 'break') { this.tone(75, 0.6, 0.35, 'sine', 0, 36); this.noise(0.26, 0.25, 180, 'lowpass'); }
    if (name === 'step') { this.noise(0.14, 0.075, 600, 'bandpass'); }
    if (name === 'kill') { this.noise(0.8, 0.27, 430, 'lowpass'); this.tone(68, 0.75, 0.27, 'sine', 0, 29); this.noise(0.25, 0.11, 2800, 'bandpass', 0.06); }
    if (name === 'hurt') { this.noise(0.2, 0.22, 500, 'lowpass'); this.tone(90, 0.25, 0.13, 'sawtooth', 0, 40); }
    if (name === 'intent') { this.tone(740, 0.16, 0.04, 'sine'); this.noise(0.12, 0.05, 1900, 'bandpass'); }
  }
}
