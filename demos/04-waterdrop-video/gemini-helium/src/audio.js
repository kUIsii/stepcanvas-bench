// Lightweight procedural WebAudio soundscape synchronized with the 18s film.
// Scrub-safe: uses smooth gain ramping and clean transient cancellation so
// jumping timecodes, pausing, or muting never produces clicks or pops.

import { clamp, DURATION } from './timeline.js';

export class FilmAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bedGain = null;
    this.bedFilter = null;
    this.bedSource = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.initialized = false;
    this.isPlaying = false;
    this.lastTime = -1;
    this.firedCues = new Set();
    this.activeVoices = new Set();
    this.cues = [
      { id: 'dew-1', t: 0.85, fn: (t) => this._playDewPing(1480, 0.024, 0.65, t) },
      { id: 'dew-2', t: 2.15, fn: (t) => this._playDewPing(1760, 0.028, 0.72, t) },
      { id: 'dew-3', t: 3.35, fn: (t) => this._playDewPing(1318.5, 0.026, 0.85, t) },
      { id: 'tension', t: 4.18, fn: (t) => this._playPinchRelease(t) },
      { id: 'fall-wind', t: 4.50, fn: (t) => this._playFallSweep(t) },
      { id: 'sunbeam', t: 6.18, fn: (t) => this._playDewPing(2093, 0.022, 0.95, t) },
      { id: 'plop', t: 9.00, fn: (t) => this._playWaterPlop(t) },
      { id: 'ripple-1', t: 9.20, fn: (t) => this._playRippleHarmonic(440, 0.042, 2.8, t) },
      { id: 'ripple-2', t: 9.65, fn: (t) => this._playRippleHarmonic(659.25, 0.032, 3.1, t) },
      { id: 'jet-ping', t: 10.42, fn: (t) => this._playSecondaryDrop(t) },
      { id: 'ripple-3', t: 10.85, fn: (t) => this._playRippleHarmonic(554.37, 0.024, 3.2, t) },
      { id: 'end-chord', t: 13.55, fn: (t) => this._playEndChord(t) },
    ];
  }

  _ensureContext() {
    if (this.initialized) return Boolean(this.ctx);
    this.initialized = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      // Build deterministic-ish soft pink noise buffer once
      const sr = this.ctx.sampleRate;
      const len = sr * 4;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      let seed = 202618;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return (seed / 4294967296) * 2 - 1;
      };
      for (let i = 0; i < len; i++) {
        const white = rand();
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
      this.noiseBuffer = buf;

      // Ambient mist bed (looping soft filtered noise)
      this.bedFilter = this.ctx.createBiquadFilter();
      this.bedFilter.type = 'lowpass';
      this.bedFilter.frequency.value = 520;
      this.bedFilter.Q.value = 0.7;

      this.bedGain = this.ctx.createGain();
      this.bedGain.gain.value = 0.0001;

      this.bedSource = this.ctx.createBufferSource();
      this.bedSource.buffer = this.noiseBuffer;
      this.bedSource.loop = true;
      this.bedSource.connect(this.bedFilter);
      this.bedFilter.connect(this.bedGain);
      this.bedGain.connect(this.masterGain);
      this.bedSource.start();

      return true;
    } catch (_) {
      this.ctx = null;
      return false;
    }
  }

  unlock() {
    if (!this._ensureContext() || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    const target = this.muted || !this.isPlaying ? 0.0001 : 0.72;
    this.masterGain.gain.setTargetAtTime(target, now, 0.045);
  }

  _trackVoice(node, gainNode, stopAt) {
    const entry = { node, gainNode };
    this.activeVoices.add(entry);
    node.onended = () => {
      this.activeVoices.delete(entry);
    };
    try {
      node.stop(stopAt);
    } catch (_) {
      this.activeVoices.delete(entry);
    }
  }

  _fadeOutActiveVoices() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const v of this.activeVoices) {
      try {
        v.gainNode.gain.cancelScheduledValues(now);
        v.gainNode.gain.setTargetAtTime(0.0001, now, 0.025);
        v.node.stop(now + 0.14);
      } catch (_) {
        // Ignore already-stopped nodes
      }
    }
    this.activeVoices.clear();
  }

  triggerSeek(tSeconds) {
    this.firedCues.clear();
    // Mark cues earlier than the seek destination as already passed
    for (const cue of this.cues) {
      if (cue.t < tSeconds - 0.04) this.firedCues.add(cue.id);
    }
    this.lastTime = tSeconds;
    this._fadeOutActiveVoices();
  }

  sync(tSeconds, isPlaying, playbackRate = 1) {
    const t = clamp(tSeconds, 0, DURATION);
    const wasPlaying = this.isPlaying;
    this.isPlaying = Boolean(isPlaying);

    if (!this.ctx || !this.masterGain) {
      this.lastTime = t;
      return;
    }

    const now = this.ctx.currentTime;
    const targetMaster = !this.isPlaying || this.muted ? 0.0001 : 0.72;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, this.isPlaying ? 0.05 : 0.035);

    if (!this.isPlaying) {
      if (wasPlaying) this._fadeOutActiveVoices();
      this.lastTime = t;
      return;
    }

    if (this.ctx.state === 'suspended') {
      this.lastTime = t;
      return;
    }

    // Smooth ambient mist filter & level contour across the 18s film
    let bedLvl = 0.08;
    let bedFreq = 460;
    if (t < 4.5) {
      bedLvl = 0.06 + (t / 4.5) * 0.04;
      bedFreq = 540 + (t / 4.5) * 160;
    } else if (t < 9.0) {
      const u = (t - 4.5) / 4.5;
      bedLvl = 0.10 + Math.sin(u * Math.PI) * 0.09;
      bedFreq = 720 - u * 260;
    } else if (t < 13.5) {
      const u = (t - 9.0) / 4.5;
      bedLvl = 0.11 * (1 - u * 0.45);
      bedFreq = 420 + (1 - u) * 180;
    } else {
      const u = (t - 13.5) / 4.5;
      bedLvl = Math.max(0.0001, 0.055 * (1 - u * 0.96));
      bedFreq = 340;
    }
    this.bedGain.gain.setTargetAtTime(bedLvl, now, 0.12);
    this.bedFilter.frequency.setTargetAtTime(bedFreq, now, 0.15);

    // Detect jump/loop backward cleanly
    if (this.lastTime >= 0 && Math.abs(t - this.lastTime) > 0.45 * Math.max(1, playbackRate)) {
      this.triggerSeek(t);
      return;
    }

    // Trigger discrete cues crossed during forward playback
    if (t >= this.lastTime) {
      for (const cue of this.cues) {
        if (!this.firedCues.has(cue.id) && t >= cue.t && cue.t >= Math.max(0, this.lastTime - 0.15)) {
          this.firedCues.add(cue.id);
          cue.fn(now);
        }
      }
    }

    this.lastTime = t;
  }

  _playDewPing(freq, peak, dur, now) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + dur);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this._trackVoice(osc, g, now + dur + 0.05);
  }

  _playPinchRelease(now) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.34);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.028, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this._trackVoice(osc, g, now + 0.42);
  }

  _playFallSweep(now) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(1150, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 4.3);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 1.2);
    g.gain.linearRampToValueAtTime(0.04, now + 4.25);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 4.48);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    this._trackVoice(src, g, now + 4.55);
  }

  _playWaterPlop(now) {
    // Classic crisp bubble-resonance chirp: upward pitch slide!
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.085);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.24);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this._trackVoice(osc, g, now + 0.42);

    // Subtle filtered splash transient
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(680, now + 0.28);
      bp.Q.value = 1.1;

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.11, now + 0.014);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);

      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      n.start(now);
      this._trackVoice(n, ng, now + 0.35);
    }
  }

  _playSecondaryDrop(now) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.065);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    this._trackVoice(osc, g, now + 0.26);
  }

  _playRippleHarmonic(freq, peak, dur, now) {
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const og = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.002, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    og.gain.setValueAtTime(peak * 0.22, now);

    osc.connect(g);
    overtone.connect(og);
    og.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    this._trackVoice(osc, g, now + dur + 0.08);
    this._trackVoice(overtone, og, now + dur + 0.08);
  }

  _playEndChord(now) {
    // Serene A major 9th glass harmonic pad resolving gently to ivory stillness
    const notes = [220.0, 329.63, 415.30, 493.88, 554.37];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);

      const peak = i === 0 ? 0.036 : 0.022;
      g.gain.setValueAtTime(0.0001, now + i * 0.08);
      g.gain.linearRampToValueAtTime(peak, now + 0.95 + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 4.15);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1200;

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.08);
      this._trackVoice(osc, g, now + 4.25);
    });
  }

  dispose() {
    this._fadeOutActiveVoices();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
