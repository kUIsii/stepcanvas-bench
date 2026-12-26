const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

export class JazzAudioEngine {
  constructor() {
    this.context = null;
    this.playing = false;
    this.muted = false;
    this.noiseEnabled = true;
    this.volume = 0.58;
    this.rpm = 33;
    this.eraIndex = 0;
    this.track = 0;
    this.eras = [];
    this.step = 0;
    this.nextNoteTime = 0;
    this.timer = null;
    this.lookAhead = 0.12;
    this.analyser = null;
    this.onDrop = null;
  }

  init(eras) {
    if (this.context || !AudioContextClass) return;
    this.eras = eras;
    const ctx = this.context = new AudioContextClass();
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 14;
    this.compressor.ratio.value = 10;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.18;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -3;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.001;
    this.limiter.release.value = 0.08;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.78;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.66;
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeImpulse(1.65, 2.4);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.17;
    this.musicBus.connect(this.master);
    this.musicBus.connect(this.reverb);
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.master);
    this.master.connect(this.compressor);
    this.compressor.connect(this.limiter);
    this.limiter.connect(this.analyser);
    this.analyser.connect(ctx.destination);
    this.noiseBuffer = this.makeNoise(2.5);
    this.createVinylNoise();
  }

  async unlock() {
    this.init(this.eras.length ? this.eras : this.eras);
    if (!this.context) return false;
    if (this.context.state === 'suspended') await this.context.resume();
    return true;
  }

  makeNoise(seconds) {
    const buffer = this.context.createBuffer(1, this.context.sampleRate * seconds, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.018 * white) / 1.018;
      data[i] = last * 4.2;
    }
    return buffer;
  }

  makeImpulse(seconds, decay) {
    const length = this.context.sampleRate * seconds;
    const impulse = this.context.createBuffer(2, length, this.context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay) * 0.36;
    }
    return impulse;
  }

  createVinylNoise() {
    const ctx = this.context;
    this.vinyl = ctx.createBufferSource();
    this.vinyl.buffer = this.noiseBuffer;
    this.vinyl.loop = true;
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass'; highpass.frequency.value = 850;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass'; lowpass.frequency.value = 4800;
    this.vinylGain = ctx.createGain();
    this.vinylGain.gain.value = 0;
    this.vinyl.connect(highpass); highpass.connect(lowpass); lowpass.connect(this.vinylGain); this.vinylGain.connect(this.master);
    this.vinyl.start();
  }

  async togglePlay() {
    if (!this.context) this.init(this.eras);
    if (this.context?.state === 'suspended') await this.context.resume();
    if (this.playing) this.pause(); else this.play();
    return this.playing;
  }

  play() {
    if (!this.context) return;
    this.playing = true;
    this.nextNoteTime = this.context.currentTime + 0.08;
    this.vinylGain.gain.setTargetAtTime(this.noiseEnabled && !this.muted ? 0.045 : 0, this.context.currentTime, 0.2);
    this.scheduler();
    this.timer = window.setInterval(() => this.scheduler(), 25);
    this.crackle(0.06);
  }

  pause() {
    this.playing = false;
    clearInterval(this.timer);
    this.timer = null;
    if (this.context) this.vinylGain.gain.setTargetAtTime(0, this.context.currentTime, 0.12);
  }

  setEra(eras, index, track = this.track) {
    this.eras = eras;
    this.eraIndex = index;
    this.track = track;
    this.step = 0;
    if (this.context && this.playing) this.crackle(0.08);
  }

  setTrack(track) {
    this.track = clamp(track, 0, 2);
    this.step = this.track * 16;
    this.crackle(0.045);
  }

  setRPM(rpm) { this.rpm = rpm; }
  setVolume(value) {
    this.volume = clamp(value, 0, 1);
    if (this.context) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.context.currentTime, 0.05);
  }
  setMuted(muted) {
    this.muted = muted;
    if (this.context) {
      this.master.gain.setTargetAtTime(muted ? 0 : this.volume, this.context.currentTime, 0.035);
      this.vinylGain.gain.setTargetAtTime(this.playing && this.noiseEnabled && !muted ? 0.045 : 0, this.context.currentTime, 0.08);
    }
  }
  setNoise(enabled) {
    this.noiseEnabled = enabled;
    if (this.context) this.vinylGain.gain.setTargetAtTime(this.playing && enabled && !this.muted ? 0.045 : 0, this.context.currentTime, 0.1);
  }

  scheduler() {
    if (!this.playing) return;
    const era = this.eras[this.eraIndex];
    const rate = this.rpm / 33;
    const stepDuration = (60 / (era.bpm * rate)) / 2;
    while (this.nextNoteTime < this.context.currentTime + this.lookAhead) {
      this.scheduleStep(this.step, this.nextNoteTime, stepDuration, era);
      this.nextNoteTime += stepDuration;
      const stepsPerBar = era.meter * 2;
      this.step = (this.step + 1) % (era.chords.length * stepsPerBar);
    }
  }

  scheduleStep(step, time, unit, era) {
    const stepsPerBar = era.meter * 2;
    const bar = Math.floor(step / stepsPerBar) % era.chords.length;
    const beat = Math.floor((step % stepsPerBar) / 2);
    const eighth = step % 2;
    const chord = era.chords[bar];
    const root = era.roots[bar];
    const id = era.id;
    const swing = eighth ? unit * 0.08 : 0;

    if (id === 'fusion') {
      if (eighth === 0) {
        const bassPattern = [0, null, 0, 7, 0, 10, 7];
        const note = bassPattern[beat];
        if (note !== null && (step % 16 < 14 || beat % 2 === 0)) this.bass(root + note, time, unit * 0.85, true);
        if ([0, 2, 4, 6].includes(beat)) this.kick(time, beat === 0 ? 0.22 : 0.14);
        if ([2, 5].includes(beat)) this.snare(time, 0.11);
        this.ride(time, beat % 2 ? 0.027 : 0.042, false);
      } else if (beat % 3 === 0) this.ride(time, 0.018, false);
      if (eighth === 0 && [0, 3, 5].includes(beat)) this.electricPiano(chord, time, unit * 3.2);
    } else {
      if (eighth === 0) {
        this.bass(root + (beat === 3 ? (era.roots[(bar + 1) % era.roots.length] - root > 6 ? -1 : 1) : [0, 7, 3, 7][beat]), time, unit * 1.75);
        if (id === 'swing') {
          this.ride(time, beat % 2 ? 0.034 : 0.055, true);
          if (beat === 1 || beat === 3) this.brush(time, 0.04);
          if (beat === 0 || beat === 2) this.kick(time, 0.065);
          this.piano(chord, time, unit * 1.8, 0.037, 'triangle');
        } else if (id === 'bebop') {
          this.ride(time, beat % 2 ? 0.032 : 0.052, true);
          if (beat === 2) this.kick(time, 0.09);
          if (beat === 1 && bar % 2) this.snare(time, 0.045);
          if (step % 16 === 0 || step % 16 === 6) this.piano(chord, time, unit * 1.2, 0.045, 'triangle');
        } else {
          this.ride(time, beat % 2 ? 0.02 : 0.035, true);
          if (beat === 0 && bar % 2 === 0) this.brush(time, 0.025);
          if (step % 16 === 0 || step % 16 === 10) this.piano(chord, time, unit * 5.5, 0.043, 'sine');
        }
      } else if (id !== 'cool' || bar % 2 === 0) {
        this.ride(time + swing, id === 'bebop' ? 0.027 : 0.018, true);
      }
    }

    const melodyIndex = (step + this.track * 5) % era.melody.length;
    const note = era.melody[melodyIndex];
    const restForTrack = (this.track === 1 && step % 16 === 14) || (this.track === 2 && step % 8 === 5);
    if (note !== null && !restForTrack && (id === 'fusion' || eighth === 0 || id === 'bebop')) {
      const octave = this.track === 2 ? 12 : 0;
      const length = id === 'cool' ? unit * 3.4 : unit * (id === 'bebop' ? 0.85 : 1.6);
      const accent = eighth ? 0.7 : 1;
      if (id === 'swing') this.sax(note + octave, time + swing, length, 0.052 * accent, 'brass');
      else if (id === 'bebop') this.sax(note + octave, time, length, 0.05 * accent, 'sax');
      else if (id === 'cool') this.sax(note + octave, time, length, 0.037, 'cool');
      else this.lead(note + octave - 12, time, length, 0.043 * accent);
    }
  }

  envelope(gain, time, attack, duration, level, release = 0.12) {
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + release);
  }

  oscillator(type, freq, time, duration, level, destination = this.musicBus, detune = 0) {
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, time); osc.detune.value = detune;
    this.envelope(gain, time, 0.008, duration, level);
    osc.connect(gain); gain.connect(destination);
    osc.start(time); osc.stop(time + duration + 0.2);
    return { osc, gain };
  }

  bass(note, time, duration, electric = false) {
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = electric ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(midi(note), time);
    filter.type = 'lowpass'; filter.frequency.setValueAtTime(electric ? 370 : 520, time);
    filter.frequency.exponentialRampToValueAtTime(120, time + duration);
    this.envelope(gain, time, 0.008, duration, electric ? 0.16 : 0.20, 0.1);
    osc.connect(filter); filter.connect(gain); gain.connect(this.musicBus);
    osc.start(time); osc.stop(time + duration + 0.2);
    this.oscillator('sine', midi(note - 12), time, duration, electric ? 0.05 : 0.035);
  }

  piano(chord, time, duration, level = 0.045, type = 'triangle') {
    chord.forEach((note, i) => {
      const { osc, gain } = this.oscillator(type, midi(note), time + i * 0.004, duration, level / chord.length * 2.4, this.musicBus, i % 2 ? 2 : -2);
      gain.gain.setTargetAtTime(0.0001, time + 0.06, duration * 0.35);
    });
    this.oscillator('sine', midi(chord[0] + 12), time, duration * 0.65, level * 0.15);
  }

  electricPiano(chord, time, duration) {
    chord.forEach((note, i) => {
      this.oscillator('sine', midi(note), time + i * 0.008, duration, 0.041);
      this.oscillator('triangle', midi(note) * 2.002, time, duration * 0.7, 0.012);
    });
    this.oscillator('sine', midi(chord[0] - 12), time, duration, 0.032);
  }

  sax(note, time, duration, level, style) {
    const ctx = this.context;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(style === 'sax' ? 2400 : style === 'cool' ? 1000 : 1800, time);
    filter.Q.value = 1.2;
    const bus = ctx.createGain(); bus.gain.value = 0.75;
    bus.connect(filter); filter.connect(this.musicBus);
    const wave = style === 'cool' ? 'sine' : 'sawtooth';
    this.oscillator(wave, midi(note), time, duration, level * 0.5, bus, -3);
    this.oscillator(wave, midi(note), time, duration, level * 0.24, bus, 5);
    this.oscillator('sine', midi(note) * 2, time, duration, level * (style === 'cool' ? 0.06 : 0.16), bus);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = style === 'sax' ? 6 : 4.8;
    lfoGain.gain.value = level * 0.025;
    lfo.connect(lfoGain); lfoGain.connect(bus.gain);
    lfo.start(time + 0.06); lfo.stop(time + duration + 0.2);
  }

  lead(note, time, duration, level) {
    const ctx = this.context;
    const drive = ctx.createWaveShaper();
    const curve = new Float32Array(128);
    for (let i = 0; i < curve.length; i++) { const x = i * 2 / (curve.length - 1) - 1; curve[i] = Math.tanh(x * 2.2); }
    drive.curve = curve; drive.oversample = '2x';
    const gain = ctx.createGain(); gain.gain.value = 0.42;
    drive.connect(gain); gain.connect(this.musicBus);
    this.oscillator('sawtooth', midi(note), time, duration, level, drive);
    this.oscillator('square', midi(note), time, duration, level * 0.19, drive, 6);
  }

  ride(time, level, swung) {
    const ctx = this.context;
    const source = ctx.createBufferSource(); source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = swung ? 5400 : 4100;
    const gain = ctx.createGain();
    this.envelope(gain, time, 0.001, 0.045, level, swung ? 0.17 : 0.1);
    source.connect(filter); filter.connect(gain); gain.connect(this.musicBus);
    source.start(time, Math.random() * 1.7); source.stop(time + 0.28);
    this.oscillator('sine', 5700, time, 0.025, level * 0.15);
  }

  kick(time, level) {
    const ctx = this.context;
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(125, time); osc.frequency.exponentialRampToValueAtTime(43, time + 0.11);
    this.envelope(gain, time, 0.001, 0.13, level, 0.07);
    osc.connect(gain); gain.connect(this.musicBus); osc.start(time); osc.stop(time + 0.23);
  }

  snare(time, level) {
    const ctx = this.context;
    const source = ctx.createBufferSource(); source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 1750; filter.Q.value = 0.6;
    const gain = ctx.createGain(); this.envelope(gain, time, 0.001, 0.07, level, 0.09);
    source.connect(filter); filter.connect(gain); gain.connect(this.musicBus);
    source.start(time, Math.random()); source.stop(time + 0.2);
    this.oscillator('triangle', 175, time, 0.06, level * 0.3);
  }

  brush(time, level) {
    const ctx = this.context;
    const source = ctx.createBufferSource(); source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 2500; filter.Q.value = 0.4;
    const gain = ctx.createGain(); this.envelope(gain, time, 0.025, 0.11, level, 0.13);
    source.connect(filter); filter.connect(gain); gain.connect(this.musicBus);
    source.start(time, Math.random()); source.stop(time + 0.32);
  }

  crackle(level = 0.05) {
    if (!this.context || this.muted) return;
    const time = this.context.currentTime + 0.015;
    for (let i = 0; i < 5; i++) {
      const t = time + Math.random() * 0.17;
      const source = this.context.createBufferSource(); source.buffer = this.noiseBuffer;
      const highpass = this.context.createBiquadFilter(); highpass.type = 'highpass'; highpass.frequency.value = 1800;
      const gain = this.context.createGain(); this.envelope(gain, t, 0.001, 0.005, level * (0.5 + Math.random()), 0.012);
      source.connect(highpass); highpass.connect(gain); gain.connect(this.master);
      source.start(t, Math.random()); source.stop(t + 0.025);
    }
  }

  getWaveform(target) {
    if (!this.analyser) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }
}
