// All sounds are synthesized locally. Audio never drives the visual timeline.
export class Soundscape {
  constructor() {
    this.context = null;
    this.output = null;
    this.enabled = false;
    this.pending = new Set();
    this.lastTime = 0;
    this.events = [
      { time: 1.7, type: 'dew' },
      { time: 4.5, type: 'air' },
      { time: 9, type: 'impact' },
      { time: 9.6, type: 'ripple' },
      { time: 13.65, type: 'chord' },
    ];
  }

  init() {
    if (this.context) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.output = this.context.createGain();
    this.output.gain.value = 0;
    this.output.connect(this.context.destination);
  }

  async setEnabled(enabled) {
    this.init();
    if (!this.context) return;
    this.enabled = enabled;
    if (enabled) {
      if (this.context.state === 'suspended') await this.context.resume();
      this.lastTime = this.currentTime;
    }
    this.output.gain.cancelScheduledValues(this.context.currentTime);
    this.output.gain.setTargetAtTime(enabled ? .65 : 0, this.context.currentTime, .035);
    if (!enabled) this.cancel();
  }

  cancel() {
    this.pending.forEach(source => {
      // Fade the master before disconnecting a voice to prevent discontinuities on seek.
      try {
        source.disconnect();
        source.stop();
      } catch { /* A finished voice is already silent. */ }
    });
    this.pending.clear();
  }

  track(source) {
    this.pending.add(source);
    source.onended = () => this.pending.delete(source);
    return source;
  }

  tone(freq, duration, volume, type = 'sine', delay = 0, endFreq = null) {
    const ctx = this.context;
    const now = ctx.currentTime + delay;
    const osc = this.track(ctx.createOscillator());
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration * .6);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(.025, duration * .15));
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(now);
    osc.stop(now + duration + .02);
  }

  air() {
    const ctx = this.context;
    const length = Math.floor(ctx.sampleRate * 1.8);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 1729;
    for (let i = 0; i < length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647 * 2 - 1) * .35;
    }
    const source = this.track(ctx.createBufferSource());
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = 760;
    filter.Q.value = .45;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.032, now + .25);
    gain.gain.exponentialRampToValueAtTime(.0001, now + 1.8);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    source.start(now);
  }

  trigger(type) {
    if (!this.context || !this.enabled) return;
    if (type === 'dew') {
      this.tone(1280, .23, .028, 'sine', 0, 880);
      this.tone(1920, .18, .008, 'sine', .025);
    } else if (type === 'air') this.air();
    else if (type === 'impact') {
      this.tone(235, .38, .14, 'sine', 0, 63);
      this.tone(920, .24, .036, 'sine', 0, 410);
      this.tone(1480, .19, .018, 'sine', .015, 620);
    } else if (type === 'ripple') {
      this.tone(523.25, 1.1, .022);
      this.tone(784.88, 1.4, .013, 'sine', .07);
    } else if (type === 'chord') {
      [261.63, 329.63, 392, 493.88].forEach((frequency, i) => this.tone(frequency, 3.2, .018, 'sine', i * .14));
    }
  }

  seek(t) {
    if (Math.abs(t - this.lastTime) > .18) this.cancel();
    if (this.context && this.enabled) this.output.gain.setTargetAtTime(.65, this.context.currentTime, .02);
    this.lastTime = t;
    this.currentTime = t;
  }

  update(t, playing) {
    if (!this.context) return;
    if (!playing || !this.enabled) {
      this.lastTime = t;
      return;
    }
    for (const event of this.events) {
      if (event.time > this.lastTime && event.time <= t) this.trigger(event.type);
    }
    this.lastTime = t;
    this.currentTime = t;
  }
}
