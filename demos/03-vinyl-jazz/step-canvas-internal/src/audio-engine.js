const midiToFreq = (midi) => 440 * 2 ** ((midi - 69) / 12);

const harmony = {
  swing: [
    { bassLine: [46, 50, 53, 55], chord: [58, 62, 65, 69] },
    { bassLine: [48, 51, 55, 57], chord: [60, 63, 67, 70] },
    { bassLine: [41, 45, 48, 50], chord: [57, 60, 64, 67] },
    { bassLine: [46, 50, 53, 58], chord: [58, 62, 65, 69] },
  ],
  bebop: [
    { bassLine: [48, 51, 55, 58], chord: [60, 63, 65, 68] },
    { bassLine: [41, 45, 49, 52], chord: [57, 61, 64, 67] },
    { bassLine: [46, 50, 53, 57], chord: [58, 61, 64, 67] },
    { bassLine: [47, 51, 54, 57], chord: [59, 63, 66, 69] },
  ],
  cool: [
    { bassLine: [38, 45, 48, 50], chord: [57, 60, 64, 65] },
    { bassLine: [43, 47, 50, 52], chord: [59, 62, 65, 69] },
    { bassLine: [36, 43, 47, 50], chord: [59, 62, 64, 67] },
    { bassLine: [45, 52, 55, 57], chord: [59, 60, 64, 67] },
  ],
  fusion: [
    { bassLine: [40, 43, 47, 50, 52, 55, 59], chord: [55, 59, 62, 66] },
    { bassLine: [45, 50, 52, 55, 57, 62, 64], chord: [57, 62, 64, 67] },
    { bassLine: [47, 50, 54, 57, 59, 62, 66], chord: [57, 62, 65, 69] },
    { bassLine: [38, 45, 49, 52, 54, 57, 61], chord: [57, 61, 64, 67] },
  ],
};

const motifs = {
  swing: [
    [[0, 0], [1.5, 4], [3, 7], [4.5, 9], [6, 7]],
    [[0, 7], [1, 5], [2.5, 4], [4, 2], [5.5, 4], [7, 0]],
    [[0, 0], [2, 4], [3, 7], [4.5, 11], [6, 9], [7, 7]],
    [[0, 9], [1.5, 7], [3, 4], [4, 2], [6, 0]],
  ],
  bebop: [
    [[0, 0], [0.5, 3], [1, 6], [1.5, 9], [2.5, 8], [3, 7], [4, 5], [4.5, 3], [5.5, 1], [6.5, 0]],
    [[0, 7], [0.5, 10], [1, 12], [2, 11], [2.5, 9], [3, 7], [4, 6], [4.5, 5], [5, 3], [6, 2], [7, 0]],
    [[0, 0], [0.5, 2], [1, 3], [1.5, 6], [2.5, 8], [3, 9], [4, 11], [5, 9], [5.5, 8], [6, 6], [7, 3]],
    [[0, 12], [0.5, 11], [1, 9], [1.5, 7], [2.5, 6], [3, 5], [4, 3], [4.5, 2], [5, 0], [6.5, 1], [7, 0]],
  ],
  cool: [
    [[0, 0], [2, 7], [4, 10], [6, 5]],
    [[0, 9], [3, 7], [5, 4]],
    [[0, 0], [1.5, 3], [3, 7], [5, 10], [7, 7]],
    [[0, 5], [2, 9], [4, 7], [6, 4]],
  ],
  fusion: [
    [[0, 0], [1.5, 3], [3, 7], [4, 10], [5.5, 7], [7, 3], [8, 12], [10, 5], [12, 3]],
    [[0, 7], [1, 10], [2.5, 12], [4, 9], [5, 7], [6.5, 5], [8, 3], [9.5, 0], [11, 2], [12.5, 7]],
    [[0, 0], [2, 5], [3, 7], [4.5, 10], [6, 12], [7, 10], [8, 7], [10, 5], [11.5, 3], [13, 0]],
    [[0, 12], [1.5, 10], [3, 7], [4, 5], [5.5, 3], [7, 2], [8, 0], [10, 3], [11, 7], [12.5, 10]],
  ],
};

const roots = { swing: 70, bebop: 72, cool: 74, fusion: 76 };
const stepsPerBar = { swing: 8, bebop: 8, cool: 8, fusion: 14 };

export class JazzEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.analyser = null;
    this.noiseBuffer = null;
    this.noiseSource = null;
    this.noiseGain = null;
    this.crackleTimer = null;
    this.scheduleTimer = null;
    this.playing = false;
    this.era = null;
    this.trackIndex = 0;
    this.speed = 1;
    this.volume = 0.72;
    this.muted = false;
    this.vinylEnabled = true;
    this.nextNoteTime = 0;
    this.step = 0;
  }

  async ensure() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('Web Audio is not supported in this browser.');

      this.ctx = new AudioContextClass();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 5;
      compressor.ratio.value = 12;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.22;

      const limiter = this.ctx.createWaveShaper();
      const curve = new Float32Array(2048);
      for (let i = 0; i < curve.length; i += 1) {
        const x = (i / (curve.length - 1)) * 2 - 1;
        curve[i] = 0.94 * Math.tanh(x * 1.5) / Math.tanh(1.5);
      }
      limiter.curve = curve;
      limiter.oversample = '4x';

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.78;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.72;
      this.musicBus.connect(this.master);
      this.master.connect(compressor);
      compressor.connect(limiter);
      limiter.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(2.4);
      this.startVinylBed();
      this.startCrackle();
    }

    if (this.ctx.state === 'suspended') await this.ctx.resume();
    return this.ctx;
  }

  createNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.72 + white * 0.28;
      data[i] = white * 0.42 + previous * 0.58;
    }
    return buffer;
  }

  startVinylBed() {
    this.noiseSource = this.ctx.createBufferSource();
    this.noiseSource.buffer = this.noiseBuffer;
    this.noiseSource.loop = true;

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 900;
    highpass.Q.value = 0.4;

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = this.vinylEnabled ? 0.008 : 0;
    this.noiseSource.connect(highpass);
    highpass.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    this.noiseSource.start();
  }

  startCrackle() {
    this.crackleTimer = window.setInterval(() => {
      if (this.playing && this.vinylEnabled && Math.random() < 0.22) this.crackle();
    }, 180);
  }

  updateNoise() {
    if (!this.noiseGain || !this.ctx) return;
    const target = this.vinylEnabled ? (this.playing ? 0.032 : 0.007) : 0;
    this.noiseGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.035);
    }
  }

  setVinylEnabled(enabled) {
    this.vinylEnabled = enabled;
    this.updateNoise();
  }

  setSpeed(rpm) {
    const nextSpeed = rpm / 33.333333;
    if (Math.abs(nextSpeed - this.speed) < 0.001) return;
    this.speed = nextSpeed;
    if (this.playing) {
      this.step = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.06;
    }
  }

  setEra(era, trackIndex = 0) {
    this.era = era;
    this.trackIndex = trackIndex;
    if (this.playing) {
      this.step = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.06;
    }
  }

  async play(era, trackIndex = this.trackIndex) {
    await this.ensure();
    this.setEra(era, trackIndex);
    this.playing = true;
    this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(0.76, this.ctx.currentTime, 0.08);
    this.updateNoise();
    this.needleDrop();
    this.startScheduler();
  }

  pause() {
    if (!this.ctx) return;
    this.playing = false;
    this.updateNoise();
    this.stopScheduler();
    this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
  }

  startScheduler() {
    this.stopScheduler();
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.scheduleTimer = window.setInterval(() => this.scheduler(), 25);
    this.scheduler();
  }

  stopScheduler() {
    if (this.scheduleTimer) window.clearInterval(this.scheduleTimer);
    this.scheduleTimer = null;
  }

  scheduler() {
    if (!this.ctx || !this.playing || !this.era) return;
    const beatDuration = 60 / (this.era.bpm * this.speed);
    const stepDuration = beatDuration / 2;

    while (this.nextNoteTime < this.ctx.currentTime + 0.16) {
      this.scheduleStep(this.step, this.nextNoteTime, beatDuration, stepDuration);
      this.nextNoteTime += stepDuration;
      this.step += 1;
    }
  }

  scheduleStep(step, time, beatDuration, stepDuration) {
    const era = this.era;
    const harmonySet = harmony[era.id];
    const spb = stepsPerBar[era.id];
    const inBar = step % spb;
    const bar = Math.floor(step / spb);
    const barStart = time - inBar * stepDuration;
    const progression = harmonySet[bar % harmonySet.length];
    const pitchCents = 1200 * Math.log2(this.speed);
    const beatIndex = Math.floor(inBar / 2);

    if (inBar % 2 === 0) {
      const note = progression.bassLine[beatIndex % progression.bassLine.length];
      this.bass(note, time, beatDuration * 0.78, era.id === 'fusion' ? 0.14 : 0.12, pitchCents);
    }

    if (era.id === 'swing') {
      const offbeat = inBar % 2 === 1;
      this.ride(time + (offbeat ? stepDuration * 0.22 : 0), offbeat ? 0.032 : 0.052, pitchCents);
      if (inBar === 0 || inBar === 4) this.kick(time, 0.25, pitchCents);
      if (inBar === 2 || inBar === 6) this.snare(time, 0.085, pitchCents);
      if (inBar === 1 || inBar === 5) this.pianoChord(progression.chord, time + stepDuration * 0.18, 0.22, 0.047, pitchCents);
    } else if (era.id === 'bebop') {
      this.ride(time, inBar % 2 === 0 ? 0.036 : 0.026, pitchCents);
      if ([0, 3, 4, 7].includes(inBar)) this.kick(time, 0.23, pitchCents);
      if (inBar === 2 || inBar === 6) this.snare(time, 0.1, pitchCents);
      if ([1, 3, 6].includes(inBar)) this.pianoChord(progression.chord, time, 0.15, 0.042, pitchCents);
      if (inBar === 7) this.ride(time + stepDuration * 0.52, 0.03, pitchCents);
    } else if (era.id === 'cool') {
      if (inBar % 2 === 0) this.ride(time, inBar === 0 ? 0.027 : 0.02, pitchCents);
      if (inBar === 2 || inBar === 6) this.brush(time, beatDuration * 0.7, 0.04, pitchCents);
      if (inBar === 0) {
        this.pad(progression.chord, time, beatDuration * 3.4, 0.026, pitchCents);
        this.piano(progression.chord[progressionIndex(bar)], time + stepDuration * 0.08, 0.65, 0.032, pitchCents);
      }
      if (inBar === 5) this.piano(progression.chord[2], time, 0.5, 0.026, pitchCents);
    } else {
      this.ride(time, inBar % 2 === 0 ? 0.03 : 0.02, pitchCents);
      if ([0, 3, 6, 8, 10, 12].includes(inBar)) this.kick(time, 0.28, pitchCents);
      if (inBar === 4 || inBar === 12) this.snare(time, 0.115, pitchCents);
      if (inBar === 7) this.hat(time + stepDuration * 0.5, 0.022, pitchCents);
      if ([0, 3, 7, 10].includes(inBar)) {
        this.electricPianoChord(progression.chord, time, beatDuration * 0.62, 0.035, pitchCents);
      }
    }

    if (inBar === 0) {
      const motif = motifs[era.id][bar % motifs[era.id].length];
      const root = roots[era.id] + (this.trackIndex % 3) * (era.id === 'bebop' ? -2 : -1);
      for (const [eventStep, interval] of motif) {
        const noteTime = barStart + eventStep * stepDuration;
        const note = root + interval;
        if (era.id === 'swing') this.sax(note, noteTime, beatDuration * 0.42, 0.034, pitchCents);
        if (era.id === 'bebop') this.sax(note, noteTime, beatDuration * 0.24, 0.031, pitchCents);
        if (era.id === 'cool') this.mutedTrumpet(note, noteTime, beatDuration * 1.05, 0.038, pitchCents);
        if (era.id === 'fusion') this.sax(note, noteTime, beatDuration * 0.36, 0.028, pitchCents);
      }
    }
  }

  tone(frequency, time, duration, options = {}) {
    if (!this.ctx) return;
    const {
      type = 'sine',
      gain = 0.08,
      attack = 0.005,
      release = 0.12,
      detune = 0,
      filterFrequency = 4000,
      filterQ = 0.5,
      pan = 0,
      bus = this.musicBus,
    } = options;

    const oscillator = this.ctx.createOscillator();
    const envelope = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const panner = this.ctx.createStereoPanner();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.detune.setValueAtTime(detune, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFrequency, time);
    filter.Q.setValueAtTime(filterQ, time);
    panner.pan.setValueAtTime(pan, time);

    const end = time + Math.max(duration, attack + release + 0.02);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), time + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(filter);
    filter.connect(envelope);
    envelope.connect(panner);
    panner.connect(bus);
    oscillator.start(time);
    oscillator.stop(end + 0.04);
  }

  noise(time, duration, gain, filterType, frequency, q = 0.5, pan = 0) {
    if (!this.ctx) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, time);
    filter.Q.setValueAtTime(q, time);
    const envelope = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, time);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), time + 0.003);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(panner);
    panner.connect(this.musicBus);
    source.start(time, Math.random() * 1.2, duration + 0.02);
  }

  piano(midi, time, duration, gain, pitchCents = 0) {
    const frequency = midiToFreq(midi);
    this.tone(frequency, time, duration, { type: 'triangle', gain, detune: pitchCents, filterFrequency: 2800, pan: -0.12 });
    this.tone(frequency * 2, time, duration * 0.62, { type: 'sine', gain: gain * 0.24, detune: pitchCents, filterFrequency: 4200, pan: 0.16 });
  }

  pianoChord(notes, time, duration, gain, pitchCents = 0) {
    notes.forEach((note, index) => this.piano(note, time + index * 0.009, duration, gain, pitchCents));
  }

  bass(midi, time, duration, gain, pitchCents = 0) {
    const frequency = midiToFreq(midi);
    this.tone(frequency, time, duration, { type: 'triangle', gain, detune: pitchCents, filterFrequency: 850, filterQ: 0.9, attack: 0.008, release: 0.09 });
    this.tone(frequency * 0.5, time, duration * 0.8, { type: 'sine', gain: gain * 0.48, detune: pitchCents, filterFrequency: 420, attack: 0.008, release: 0.08 });
  }

  sax(midi, time, duration, gain, pitchCents = 0) {
    const frequency = midiToFreq(midi);
    const oscillator = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const envelope = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    const vibrato = this.ctx.createOscillator();
    const vibratoGain = this.ctx.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.detune.setValueAtTime(pitchCents, time);
    vibrato.frequency.value = 5.2;
    vibratoGain.gain.value = 6;
    vibrato.connect(vibratoGain);
    vibratoGain.connect(oscillator.detune);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(1200, time + duration);
    filter.Q.value = 2.2;
    panner.pan.value = 0.18;
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(gain, time + 0.018);
    envelope.gain.setValueAtTime(gain * 0.78, time + duration * 0.62);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.09);
    oscillator.connect(filter);
    filter.connect(envelope);
    envelope.connect(panner);
    panner.connect(this.musicBus);
    oscillator.start(time);
    vibrato.start(time);
    oscillator.stop(time + duration + 0.12);
    vibrato.stop(time + duration + 0.12);
  }

  mutedTrumpet(midi, time, duration, gain, pitchCents = 0) {
    const frequency = midiToFreq(midi);
    this.tone(frequency, time, duration, { type: 'triangle', gain, detune: pitchCents, filterFrequency: 1500, filterQ: 1.2, attack: 0.04, release: 0.24, pan: 0.08 });
    this.tone(frequency * 2, time, duration * 0.7, { type: 'sine', gain: gain * 0.18, detune: pitchCents, filterFrequency: 2600, attack: 0.05, release: 0.2 });
  }

  pad(notes, time, duration, gain, pitchCents = 0) {
    notes.forEach((note, index) => {
      const frequency = midiToFreq(note);
      const pan = (index - 1.5) * 0.2;
      this.tone(frequency, time, duration, { type: 'sine', gain, detune: pitchCents - 5, attack: 0.28, release: 0.55, filterFrequency: 3200, pan });
      this.tone(frequency * 1.002, time, duration, { type: 'triangle', gain: gain * 0.34, detune: pitchCents + 5, attack: 0.35, release: 0.6, filterFrequency: 2400, pan });
    });
  }

  electricPianoChord(notes, time, duration, gain, pitchCents = 0) {
    notes.forEach((note, index) => {
      const frequency = midiToFreq(note);
      const oscillator = this.ctx.createOscillator();
      const modulator = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const envelope = this.ctx.createGain();
      const panner = this.ctx.createStereoPanner();
      oscillator.type = 'sine';
      modulator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, time);
      oscillator.detune.setValueAtTime(pitchCents, time);
      modulator.frequency.setValueAtTime(frequency * 2, time);
      modGain.gain.setValueAtTime(frequency * 1.6, time);
      modGain.gain.exponentialRampToValueAtTime(frequency * 0.18, time + duration);
      panner.pan.value = (index - 1.5) * 0.18;
      envelope.gain.setValueAtTime(0.0001, time);
      envelope.gain.exponentialRampToValueAtTime(gain, time + 0.008);
      envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.12);
      modulator.connect(modGain);
      modGain.connect(oscillator.frequency);
      oscillator.connect(envelope);
      envelope.connect(panner);
      panner.connect(this.musicBus);
      oscillator.start(time);
      modulator.start(time);
      oscillator.stop(time + duration + 0.16);
      modulator.stop(time + duration + 0.16);
    });
  }

  ride(time, gain, pitchCents = 0) {
    this.noise(time, 0.16, gain, 'highpass', 7200, 0.7, 0.28);
    this.tone(5100, time, 0.11, { type: 'sine', gain: gain * 0.34, detune: pitchCents, attack: 0.001, release: 0.08, pan: 0.3 });
  }

  hat(time, gain, pitchCents = 0) {
    this.noise(time, 0.055, gain, 'highpass', 9000, 0.8, -0.2);
    this.tone(7400, time, 0.04, { type: 'square', gain: gain * 0.12, detune: pitchCents, attack: 0.001, release: 0.03, pan: -0.2 });
  }

  brush(time, duration, gain, pitchCents = 0) {
    this.noise(time, duration, gain, 'bandpass', 2600, 0.65, -0.12);
    this.tone(430, time, 0.08, { type: 'sine', gain: gain * 0.18, detune: pitchCents, attack: 0.004, release: 0.05 });
  }

  snare(time, gain, pitchCents = 0) {
    this.noise(time, 0.14, gain, 'bandpass', 1900, 0.8, -0.04);
    this.tone(185, time, 0.09, { type: 'triangle', gain: gain * 0.34, detune: pitchCents, filterFrequency: 1100, attack: 0.002, release: 0.07 });
  }

  kick(time, gain, pitchCents = 0) {
    const oscillator = this.ctx.createOscillator();
    const envelope = this.ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(125, time);
    oscillator.frequency.exponentialRampToValueAtTime(44, time + 0.16);
    oscillator.detune.setValueAtTime(pitchCents, time);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(gain, time + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    oscillator.connect(envelope);
    envelope.connect(this.musicBus);
    oscillator.start(time);
    oscillator.stop(time + 0.25);
  }

  needleDrop() {
    if (!this.ctx) return;
    const time = this.ctx.currentTime + 0.01;
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const envelope = this.ctx.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 0.7;
    envelope.gain.setValueAtTime(0.06, time);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.master);
    source.start(time, Math.random(), 0.07);
    this.tone(92, time, 0.055, { type: 'sine', gain: 0.055, attack: 0.001, release: 0.045, filterFrequency: 400, bus: this.master });
  }

  crackle() {
    if (!this.ctx) return;
    const time = this.ctx.currentTime + Math.random() * 0.04;
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const envelope = this.ctx.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'highpass';
    filter.frequency.value = 1600;
    envelope.gain.setValueAtTime(0.012 + Math.random() * 0.015, time);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.004 + Math.random() * 0.006);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.master);
    source.start(time, Math.random() * 1.8, 0.014);
  }
}

function progressionIndex(bar) {
  return [1, 2, 3, 0][bar % 4];
}
