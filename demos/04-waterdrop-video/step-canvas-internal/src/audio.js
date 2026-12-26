import { clamp, mulberry32 } from './timeline.js';

const EVENTS = [
  { time: 0.72, type: 'tick', frequency: 1320, gain: 0.022 },
  { time: 1.64, type: 'tick', frequency: 1180, gain: 0.02 },
  { time: 2.62, type: 'tick', frequency: 1040, gain: 0.018 },
  { time: 4.5, type: 'whoosh', gain: 0.055 },
  { time: 9.0, type: 'impact', gain: 0.16 },
  { time: 9.28, type: 'ripple', frequency: 523.25, gain: 0.028 },
  { time: 9.58, type: 'ripple', frequency: 659.25, gain: 0.022 },
  { time: 10.05, type: 'ripple', frequency: 783.99, gain: 0.017 },
  { time: 13.5, type: 'chord', gain: 0.034 },
];

export class FilmAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.ambient = [];
    this.muted = false;
    this.playing = false;
    this.cursor = 0;
    this.lastTime = 0;
  }

  ensure() {
    if (this.context) return this.context;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = 0;
    const compressor = this.context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    this.master.connect(compressor);
    compressor.connect(this.context.destination);
    return this.context;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.context && this.master) {
      const now = this.context.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted || !this.playing ? 0 : 0.62, now, 0.035);
    }
  }

  start(time) {
    const context = this.ensure();
    if (!context) return;
    context.resume().catch(() => {});
    this.stopAmbient();
    this.playing = true;
    this.lastTime = time;
    this.cursor = EVENTS.findIndex((event) => event.time >= time - 0.001);
    if (this.cursor < 0) this.cursor = EVENTS.length;

    const now = context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.62, now, 0.06);
    this.createAmbient();
  }

  createAmbient() {
    const context = this.context;
    if (!context) return;
    const now = context.currentTime;

    const noiseLength = Math.floor(context.sampleRate * 2);
    const buffer = context.createBuffer(1, noiseLength, context.sampleRate);
    const data = buffer.getChannelData(0);
    const random = mulberry32(0x5ea);
    let smoothed = 0;
    for (let i = 0; i < noiseLength; i++) {
      smoothed = smoothed * 0.985 + (random() * 2 - 1) * 0.015;
      data[i] = smoothed * 3.2;
    }
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;
    filter.Q.value = 0.4;
    const noiseGain = context.createGain();
    noiseGain.gain.value = 0.032;
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.master);
    noise.start(now);
    this.ambient.push(noise, filter, noiseGain);

    for (const [frequency, gainValue] of [[130.81, 0.007], [196.0, 0.004]]) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      const gain = context.createGain();
      gain.gain.value = gainValue;
      oscillator.connect(gain);
      gain.connect(this.master);
      oscillator.start(now);
      this.ambient.push(oscillator, gain);
    }
  }

  stopAmbient() {
    for (const node of this.ambient) {
      try {
        if (typeof node.stop === 'function') node.stop();
        node.disconnect();
      } catch (_) {
        // A node may already have ended during a rapid play/pause.
      }
    }
    this.ambient = [];
  }

  pause() {
    this.playing = false;
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0, now, 0.025);
    this.stopAmbient();
  }

  seek(time) {
    this.lastTime = time;
    this.cursor = EVENTS.findIndex((event) => event.time >= time - 0.001);
    if (this.cursor < 0) this.cursor = EVENTS.length;
  }

  update(time) {
    if (!this.playing || !this.context) return;
    if (time < this.lastTime - 0.02) this.seek(time);
    while (this.cursor < EVENTS.length && EVENTS[this.cursor].time <= time + 0.015) {
      this.playEvent(EVENTS[this.cursor]);
      this.cursor++;
    }
    this.lastTime = time;
  }

  playEvent(event) {
    const context = this.context;
    const now = context.currentTime;
    if (event.type === 'tick') {
      this.tone(event.frequency, event.frequency * 0.72, 0.11, event.gain, 'sine', now);
    } else if (event.type === 'whoosh') {
      this.noiseBurst(0.42, event.gain, 520, now);
    } else if (event.type === 'impact') {
      this.tone(105, 43, 0.9, event.gain, 'sine', now);
      this.tone(760, 620, 0.7, event.gain * 0.34, 'sine', now);
      this.tone(1180, 1120, 0.5, event.gain * 0.16, 'sine', now + 0.015);
      this.noiseBurst(0.18, event.gain * 0.34, 1800, now);
    } else if (event.type === 'ripple') {
      this.tone(event.frequency, event.frequency * 0.995, 1.15, event.gain, 'sine', now);
      this.tone(event.frequency * 2.01, event.frequency * 2.005, 0.72, event.gain * 0.22, 'sine', now);
    } else if (event.type === 'chord') {
      for (const [index, frequency] of [174.61, 220, 261.63, 349.23].entries()) {
        this.tone(frequency, frequency, 3.8, event.gain / (index + 1.8), 'sine', now + index * 0.045, 0.7);
      }
    }
  }

  tone(startFrequency, endFrequency, duration, peak, type = 'sine', startAt, attack = 0.008) {
    const context = this.context;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(startFrequency, startAt);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), startAt + duration);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), startAt + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.03);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  }

  noiseBurst(duration, peak, cutoff, startAt) {
    const context = this.context;
    const length = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    const random = mulberry32(Math.floor(startAt * 100000) + 77);
    for (let i = 0; i < length; i++) data[i] = random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.7;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), startAt + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(startAt);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }
}
