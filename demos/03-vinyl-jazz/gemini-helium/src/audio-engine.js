/**
 * 《黑胶与爵士简史》程序化 WebAudio 爵士合成引擎
 * - 零外部音频文件，全部实时合成
 * - 安全母线：暖低频搁架 → 轻度模拟饱和 → 柔压缩 → 主音量 → 硬限幅器 → AnalyserNode
 * - 四个年代各自拥有独立的和弦进行、Walking/Funk Bass、鼓组律动与主奏音色动机
 * - 真实模拟 33⅓ / 45 RPM 播放速率与音高偏移（含启动加速/停转降速弯音）
 */

function mtof(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function makeSoftClipCurve(amount = 0.25) {
  const n = 512;
  const curve = new Float32Array(n);
  const k = 1 + amount * 12;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return curve;
}

export class JazzAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.musicBus = null;
    this.reverbSend = null;
    this.reverbGain = null;
    this.delaySend = null;
    this.delayFeedback = null;
    this.crackleGain = null;
    this.noiseBuffer = null;
    this.crackleSource = null;

    this.eraId = 'swing';
    this.trackIndex = 0;
    this.targetRpm = 33.3333;
    this.speedFactor = 1.0; // relative to 33.3333 RPM
    this.volume = 0.72;
    this.muted = false;
    this.crackleEnabled = true;
    this.isPlaying = false;

    this.schedulerTimer = null;
    this.nextBeatTime = 0;
    this.stepCounter = 0;
    this.barCounter = 0;

    // Reusable analyser buffers
    this.timeData = null;
    this.freqData = null;
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    const ctx = new AC();
    this.ctx = ctx;

    // Mastering chain: gentle warmth + mild saturation + soft comp + master gain + limiter + analyser
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.85;

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowshelf';
    warmth.frequency.value = 120;
    warmth.gain.value = 1.6;

    const tapeSat = ctx.createWaveShaper();
    tapeSat.curve = makeSoftClipCurve(0.18);
    tapeSat.oversample = '2x';

    const glueComp = ctx.createDynamicsCompressor();
    glueComp.threshold.value = -16;
    glueComp.knee.value = 18;
    glueComp.ratio.value = 3.5;
    glueComp.attack.value = 0.008;
    glueComp.release.value = 0.22;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2.0;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.08;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.78;
    this.timeData = new Uint8Array(this.analyser.frequencyBinCount);
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    // Procedural Room Reverb (stereo decaying warm noise)
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.26;
    const convolver = ctx.createConvolver();
    convolver.buffer = this._createImpulseResponse(ctx, 1.35, 2.6);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.42;
    this.reverbSend.connect(convolver);
    convolver.connect(this.reverbGain);
    this.reverbGain.connect(warmth);

    // Subtle analog tape delay (mainly used by Fusion)
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.0;
    const delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = 0.28;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2400;
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.34;
    this.delaySend.connect(delayNode);
    delayNode.connect(delayFilter);
    delayFilter.connect(this.delayFeedback);
    this.delayFeedback.connect(delayNode);
    delayFilter.connect(warmth);

    // Shared white noise buffer for drums/brushed cymbals/breathy horns
    this.noiseBuffer = this._createNoiseBuffer(ctx, 2.0);

    // Vinyl surface noise & hiss bus (bypasses heavy reverb)
    this.crackleGain = ctx.createGain();
    this.crackleGain.gain.value = 0.0;

    // Routing
    this.musicBus.connect(warmth);
    warmth.connect(tapeSat);
    tapeSat.connect(glueComp);
    this.crackleGain.connect(glueComp);
    glueComp.connect(this.masterGain);
    this.masterGain.connect(limiter);
    limiter.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    this._startCrackleLoop(ctx);
    return ctx;
  }

  _createNoiseBuffer(ctx, seconds) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _createImpulseResponse(ctx, seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        const raw = (Math.random() * 2 - 1) * env;
        // One-pole lowpass so the room sounds velvety warm, not metallic
        lp = lp * 0.65 + raw * 0.35;
        data[i] = lp * 0.9;
      }
    }
    return buf;
  }

  _startCrackleLoop(ctx) {
    const length = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Warm surface hiss (pink-ish filtered random walk) + rare micro dust pops
    let b0 = 0, b1 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.992 * b0 + white * 0.04;
      b1 = 0.955 * b1 + white * 0.08;
      let sample = (b0 + b1) * 0.16;
      const r = Math.random();
      if (r > 0.99965) {
        sample += (Math.random() > 0.5 ? 1 : -1) * (0.28 + Math.random() * 0.55);
      } else if (r > 0.9988) {
        sample += (Math.random() * 2 - 1) * 0.09;
      }
      data[i] = sample;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 180;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5200;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(this.crackleGain);
    src.start();
    this.crackleSource = src;
  }

  async unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    return true;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
    }
  }

  setCrackle(enabled) {
    this.crackleEnabled = Boolean(enabled);
    this._syncCrackleGain();
  }

  _syncCrackleGain() {
    if (!this.crackleGain || !this.ctx) return;
    const active = this.isPlaying && this.crackleEnabled;
    this.crackleGain.gain.setTargetAtTime(active ? 0.16 : 0.0, this.ctx.currentTime, 0.08);
  }

  setRpm(rpm) {
    this.targetRpm = rpm === 45 ? 45 : 33.3333;
  }

  setSpeedFactor(factor) {
    // Smoothly updated from turntable platter inertia physics (0 .. 1.35)
    this.speedFactor = Math.max(0, factor);
  }

  setEra(eraId) {
    const changed = this.eraId !== eraId;
    this.eraId = eraId;
    if (changed) {
      this.stepCounter = 0;
      this.barCounter = 0;
    }
    this._applyEraEffects();
  }

  setTrackIndex(idx) {
    this.trackIndex = Math.max(0, Math.min(2, idx));
    if (this.isPlaying) {
      this.playNeedleSkip();
    }
  }

  _applyEraEffects() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.eraId === 'modal') {
      this.reverbSend.gain.setTargetAtTime(0.46, t, 0.12);
      this.delaySend.gain.setTargetAtTime(0.0, t, 0.1);
    } else if (this.eraId === 'fusion') {
      this.reverbSend.gain.setTargetAtTime(0.22, t, 0.12);
      this.delaySend.gain.setTargetAtTime(0.24, t, 0.1);
    } else if (this.eraId === 'bebop') {
      this.reverbSend.gain.setTargetAtTime(0.20, t, 0.12);
      this.delaySend.gain.setTargetAtTime(0.0, t, 0.1);
    } else {
      this.reverbSend.gain.setTargetAtTime(0.28, t, 0.12);
      this.delaySend.gain.setTargetAtTime(0.0, t, 0.1);
    }
  }

  /** Needle drop foley: warm low thump + brief crisp vinyl contact tick */
  playNeedleDrop() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Low cartridge thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);

    // Subtle dust crackle burst
    this._burstNoise(t, 0.065, 1600, 0.18, 'bandpass', this.masterGain);
    this._burstNoise(t + 0.045, 0.018, 3400, 0.11, 'highpass', this.masterGain);
  }

  playNeedleLift() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._burstNoise(t, 0.04, 2100, 0.08, 'bandpass', this.masterGain);
  }

  playNeedleSkip() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._burstNoise(t, 0.025, 2900, 0.14, 'highpass', this.masterGain);
    this._burstNoise(t + 0.032, 0.035, 1400, 0.10, 'bandpass', this.masterGain);
  }

  async start() {
    await this.unlock();
    if (!this.ctx) return;
    if (this.isPlaying) return;
    this.isPlaying = true;
    this._applyEraEffects();
    this._syncCrackleGain();
    this.playNeedleDrop();

    this.nextBeatTime = this.ctx.currentTime + 0.12;
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    this.schedulerTimer = setInterval(() => this._scheduler(), 32);
  }

  stop() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this._syncCrackleGain();
    this.playNeedleLift();
  }

  /** Direct chord audition for chapter harmony dossier cards */
  async playChordPreview(eraId, midiNotes) {
    await this.unlock();
    if (!this.ctx) return;
    const prev = this.eraId;
    const t = this.ctx.currentTime + 0.01;
    const tmpGain = this.reverbSend;
    void prev;
    if (eraId === 'fusion') {
      midiNotes.forEach((n, i) => this._playRhodesNote(t + i * 0.045, mtof(n), 1.45, 0.12));
    } else if (eraId === 'modal') {
      midiNotes.forEach((n, i) => this._playWarmPianoNote(t + i * 0.055, mtof(n), 1.9, 0.10, true));
    } else if (eraId === 'bebop') {
      midiNotes.forEach((n, i) => this._playWarmPianoNote(t + i * 0.02, mtof(n), 0.72, 0.11, false));
    } else {
      midiNotes.forEach((n, i) => this._playBrassChordNote(t + i * 0.03, mtof(n), 1.05, 0.085));
    }
    // Gentle ping on reverb
    void tmpGain;
  }

  getAnalyserSnapshot() {
    if (!this.analyser || !this.timeData || !this.freqData) {
      return { active: false, timeData: null, freqData: null, rms: 0 };
    }
    this.analyser.getByteTimeDomainData(this.timeData);
    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const v = (this.timeData[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.timeData.length);
    return { active: this.isPlaying || rms > 0.004, timeData: this.timeData, freqData: this.freqData, rms };
  }

  /* ================= SCHEDULER ================= */
  _scheduler() {
    if (!this.isPlaying || !this.ctx) return;
    const lookahead = 0.12;
    while (this.nextBeatTime < this.ctx.currentTime + lookahead) {
      const effSpeed = Math.max(0.45, Math.min(1.45, this.speedFactor || (this.targetRpm / 33.3333)));
      const stepDur = this._scheduleStep(this.nextBeatTime, effSpeed);
      this.nextBeatTime += stepDur;
    }
  }

  _pitchMult(effSpeed) {
    // Authentic vinyl pitch bend with speed; gently clamped so startup sounds musical
    return Math.max(0.62, Math.min(1.38, effSpeed));
  }

  _scheduleStep(time, effSpeed) {
    const pitch = this._pitchMult(effSpeed);
    const era = this.eraId;
    if (era === 'swing') return this._stepSwing(time, effSpeed, pitch);
    if (era === 'bebop') return this._stepBebop(time, effSpeed, pitch);
    if (era === 'modal') return this._stepModal(time, effSpeed, pitch);
    return this._stepFusion(time, effSpeed, pitch);
  }

  /* ================= ERA 1: 1930s SWING (B♭ Major, 124 BPM, Triplet Swing) ================= */
  _stepSwing(t, speed, pitch) {
    const beatDur = (60 / 124) / speed;
    const eighth = (this.stepCounter % 2 === 0) ? beatDur * 0.64 : beatDur * 0.36;
    const posInBar = this.stepCounter % 8; // 8 swung eighths per bar
    const bar = this.barCounter % 8;

    const prog = [
      { bass: [46, 50], chord: [58, 62, 65, 67] }, // B♭6
      { bass: [43, 47], chord: [55, 59, 62, 65] }, // G7
      { bass: [48, 51], chord: [60, 63, 67, 70] }, // Cm7
      { bass: [41, 45], chord: [53, 57, 63, 67] }, // F9
      { bass: [46, 44], chord: [58, 62, 65, 68] }, // B♭7
      { bass: [39, 43], chord: [55, 58, 60, 63] }, // E♭6
      { bass: [46, 43], chord: [58, 62, 65, 67] }, // B♭6/F
      { bass: [41, 45], chord: [53, 57, 60, 63] }, // F7
    ][bar];

    const trk = this.trackIndex;

    // Drums: feathered kick on 1,2,3,4; crisp ride/hi-hat swing pattern
    if (posInBar % 2 === 0) {
      const beat = posInBar / 2;
      this._playKick(t, 0.14 * pitch * 0.9, 62 * pitch, 0.12);
      this._playRide(t, beat === 1 || beat === 3 ? 0.11 : 0.085, 5800 * Math.min(1.2, pitch), 0.14);
      if (beat === 1 || beat === 3) {
        this._playBrushSnare(t, 0.09, 1750);
      }
      // Four-to-the-bar Freddie Green warm comping
      const chGain = trk === 2 ? 0.04 : 0.055;
      prog.chord.forEach((n) => this._playBrassChordNote(t, mtof(n) * pitch, beatDur * 0.45, chGain));
    } else if (posInBar === 3 || posInBar === 7) {
      this._playRide(t, 0.068, 6400, 0.09);
    }

    // Woody Upright Bass (two-beat swing or four-beat on A2 solo)
    if (posInBar === 0) {
      this._playUprightBass(t, mtof(prog.bass[0]) * pitch, beatDur * 1.65, 0.25);
    } else if (posInBar === 4) {
      this._playUprightBass(t, mtof(prog.bass[1]) * pitch, beatDur * 1.65, 0.24);
    } else if (trk === 1 && (posInBar === 2 || posInBar === 6)) {
      const mid = prog.bass[0] + (posInBar === 2 ? 3 : -1);
      this._playUprightBass(t, mtof(mid) * pitch, beatDur * 0.85, 0.18);
    }

    // Cheerful muted trumpet swing motif
    const heads = [
      // A1 theme
      [70, 0, 72, 74, 0, 70, 67, 0,  69, 0, 67, 0, 65, 0, 0, 70,  72, 0, 75, 0, 74, 72, 70, 0,  69, 0, 72, 69, 65, 0, 0, 0],
      // A2 brass solo (brighter, busier)
      [74, 77, 75, 74, 70, 72, 74, 77,  79, 0, 77, 74, 72, 0, 70, 67,  70, 72, 75, 74, 72, 70, 67, 70,  74, 72, 70, 67, 65, 0, 67, 69],
      // A3 coda (gentler)
      [70, 0, 0, 67, 0, 0, 65, 0,  62, 0, 0, 65, 0, 0, 67, 0,  70, 0, 0, 74, 0, 0, 72, 0,  70, 0, 0, 0, 0, 0, 0, 0],
    ];
    const seq = heads[trk];
    const note = seq[(bar * 8 + posInBar) % seq.length];
    if (note > 0) {
      this._playMutedTrumpet(t, mtof(note) * pitch, eighth * (trk === 2 ? 1.85 : 1.05), trk === 1 ? 0.15 : 0.13);
    }

    this._advance(8);
    return eighth;
  }

  /* ================= ERA 2: 1940s BEBOP (F Major, 198 BPM, Fast Tight Swing) ================= */
  _stepBebop(t, speed, pitch) {
    const beatDur = (60 / 198) / speed;
    const eighth = (this.stepCounter % 2 === 0) ? beatDur * 0.58 : beatDur * 0.42;
    const posInBar = this.stepCounter % 8;
    const bar = this.barCounter % 8;

    const prog = [
      { walk: [41, 45, 48, 49], chord: [57, 60, 64, 67] }, // Fmaj7
      { walk: [50, 48, 45, 44], chord: [57, 60, 62, 65] }, // Dm7
      { walk: [43, 46, 50, 49], chord: [58, 62, 65, 69] }, // Gm7
      { walk: [48, 46, 45, 43], chord: [52, 58, 62, 66] }, // C7alt
      { walk: [45, 48, 52, 51], chord: [55, 59, 62, 64] }, // Am7
      { walk: [50, 47, 45, 44], chord: [54, 60, 63, 66] }, // D7♭9
      { walk: [43, 46, 50, 52], chord: [58, 62, 65, 69] }, // Gm7
      { walk: [48, 44, 42, 40], chord: [52, 58, 63, 68] }, // C7alt -> F
    ][bar];

    const trk = this.trackIndex;

    // Relentless fast Ride cymbal + crisp hi-hat chick on 2 & 4
    if (posInBar % 2 === 0) {
      const beat = posInBar / 2;
      this._playRide(t, 0.092, 6900, 0.11);
      if (beat === 1 || beat === 3) {
        this._playHiHat(t, 0.078, 8600, 0.055);
      }
      // Fast walking bass EVERY quarter note!
      this._playUprightBass(t, mtof(prog.walk[beat]) * pitch, beatDur * 0.92, 0.24);
    } else if (posInBar === 3 || posInBar === 7) {
      this._playRide(t, 0.068, 7600, 0.075);
    }

    // Unpredictable snare "bombs" (defining Bebop feel!)
    const bombPattern = (bar % 2 === 0 && posInBar === 5) || (bar === 3 && posInBar === 7) || (bar === 7 && (posInBar === 3 || posInBar === 6));
    if (bombPattern) {
      this._playSnareBomb(t, trk === 2 ? 0.14 : 0.10, pitch);
    }

    // Jagged syncopated Bud Powell piano comping
    if ((bar % 2 === 0 && posInBar === 3) || (bar % 2 === 1 && posInBar === 0) || (trk === 1 && posInBar === 6 && bar % 3 === 0)) {
      if (trk !== 2) {
        prog.chord.forEach((n) => this._playWarmPianoNote(t, mtof(n) * pitch, beatDur * 0.72, 0.062, false));
      }
    }

    // Agile alto saxophone lines with chromatic enclosures
    const saxLines = [
      // A1 fast unison head
      [65, 69, 72, 74, 73, 72, 69, 67,  65, 64, 62, 65, 69, 72, 70, 0,  67, 70, 74, 77, 76, 75, 72, 70,  68, 67, 64, 60, 62, 64, 65, 0],
      // A2 burning bebop chorus
      [72, 73, 74, 77, 76, 74, 72, 69,  71, 70, 69, 66, 65, 69, 72, 74,  75, 74, 72, 70, 68, 67, 65, 64,  67, 69, 70, 73, 75, 72, 70, 69],
      // A3 sparser trading-fours style
      [65, 0, 72, 70, 69, 0, 0, 0,  0, 0, 0, 69, 72, 74, 0, 0,  67, 0, 74, 72, 70, 0, 0, 0,  0, 0, 68, 64, 65, 0, 0, 0],
    ];
    const note = saxLines[trk][(bar * 8 + posInBar) % 32];
    if (note > 0) {
      this._playAltoSax(t, mtof(note) * pitch, eighth * 0.92, trk === 1 ? 0.13 : 0.115);
    }

    this._advance(8);
    return eighth;
  }

  /* ================= ERA 3: 1950s–60s COOL & MODAL (D Dorian, 96 BPM, Spacious) ================= */
  _stepModal(t, speed, pitch) {
    const beatDur = (60 / 96) / speed;
    const eighth = (this.stepCounter % 2 === 0) ? beatDur * 0.60 : beatDur * 0.40;
    const posInBar = this.stepCounter % 8;
    const bar = this.barCounter % 8;

    // Classic 4 bars Dm11 -> 2 bars E♭m11 -> 2 bars Dm11
    const isEb = bar === 4 || bar === 5;
    const root = isEb ? 39 : 38;
    const soWhat = isEb ? [51, 56, 61, 66, 70] : [50, 55, 60, 65, 69];
    const trk = this.trackIndex;

    // Soft whisper brush swirl & airy cymbal
    if (posInBar % 2 === 0) {
      const beat = posInBar / 2;
      this._playRide(t, 0.055, 5100, 0.34);
      if (beat === 1 || beat === 3) {
        this._playBrushSnare(t, 0.062, 1300);
      }
      if (beat === 0) {
        this._playKick(t, 0.07, 54 * pitch, 0.18);
      }
    } else if (posInBar === 5) {
      this._playRide(t, 0.042, 5600, 0.22);
    }

    // Deep resonant woody upright bass (plenty of space)
    if (posInBar === 0) {
      this._playUprightBass(t, mtof(root) * pitch, beatDur * 2.1, 0.26);
    } else if (posInBar === 4) {
      const fifth = root + (bar % 2 === 0 ? 7 : 5);
      this._playUprightBass(t, mtof(fifth) * pitch, beatDur * 1.8, 0.21);
    } else if (trk === 1 && posInBar === 6) {
      this._playUprightBass(t, mtof(root + 10) * pitch, beatDur * 0.9, 0.16);
    }

    // Spacious Bill Evans quartal "So What" voicings on piano
    if (posInBar === 0 && bar % 2 === 0) {
      soWhat.forEach((n, i) => this._playWarmPianoNote(t + i * 0.032, mtof(n) * pitch, beatDur * 3.4, 0.064, true));
    } else if (posInBar === 5 && bar % 2 === 0 && trk !== 2) {
      soWhat.slice(1).forEach((n, i) => this._playWarmPianoNote(t + i * 0.025, mtof(n + 2) * pitch, beatDur * 1.4, 0.048, true));
    }

    // Smoky Miles-inspired harmon mute trumpet (sparse long notes)
    const motifs = {
      0: [
        { b: 0, p: 2, n: 69, d: 2.8 }, { b: 1, p: 0, n: 67, d: 2.2 }, { b: 1, p: 5, n: 65, d: 1.4 },
        { b: 2, p: 2, n: 62, d: 3.2 }, { b: 4, p: 1, n: 70, d: 3.0 }, { b: 5, p: 2, n: 66, d: 2.0 },
        { b: 6, p: 2, n: 65, d: 2.4 }, { b: 7, p: 0, n: 64, d: 2.8 },
      ],
      1: [
        { b: 0, p: 4, n: 72, d: 1.8 }, { b: 1, p: 2, n: 69, d: 1.6 }, { b: 2, p: 0, n: 67, d: 2.4 },
        { b: 3, p: 3, n: 65, d: 1.4 }, { b: 4, p: 0, n: 68, d: 2.6 }, { b: 5, p: 4, n: 70, d: 1.9 },
        { b: 6, p: 1, n: 69, d: 3.0 },
      ],
      2: [
        { b: 0, p: 2, n: 69, d: 3.6 }, { b: 3, p: 2, n: 62, d: 3.6 },
        { b: 5, p: 0, n: 66, d: 3.2 }, { b: 7, p: 0, n: 62, d: 3.8 },
      ],
    };
    const hit = motifs[trk].find((m) => m.b === bar && m.p === posInBar);
    if (hit) {
      this._playCoolTrumpet(t, mtof(hit.n) * pitch, beatDur * hit.d, 0.115);
    }

    this._advance(8);
    return eighth;
  }

  /* ================= ERA 4: 1970s FUSION (E Minor, 118 BPM, 7/4 Straight 16th Groove) ================= */
  _stepFusion(t, speed, pitch) {
    const beatDur = (60 / 118) / speed;
    const sixteenth = beatDur / 4;
    const stepsPerBar = 28; // 7/4 meter = 7 beats * 4 sixteenth notes!
    const pos = this.stepCounter % stepsPerBar;
    const bar = this.barCounter % 4;

    const prog = [
      { bass: 40, chord: [52, 59, 62, 67, 69] }, // Em11
      { bass: 45, chord: [50, 55, 59, 64, 66] }, // A13sus4
      { bass: 48, chord: [52, 59, 62, 66, 71] }, // Cmaj9♯11
      { bass: 47, chord: [51, 57, 62, 67] },     // B7♯9
    ][bar];
    const trk = this.trackIndex;

    // Punchy dry studio 7/4 drum groove (grouped 2 + 2 + 3)
    const kickHits = [0, 3, 8, 11, 16, 19, 24];
    const snareHits = [4, 12, 20, 26];
    if (kickHits.includes(pos)) {
      this._playKick(t, 0.22, 68 * pitch, 0.14);
    }
    if (snareHits.includes(pos)) {
      this._playStudioSnare(t, pos === 26 ? 0.08 : 0.15, pitch);
    }
    // Crisp 16th-note closed hi-hat with funky ghost accents
    if (pos % 2 === 0 || pos === 7 || pos === 15 || pos === 23) {
      const accent = pos % 4 === 0 ? 0.068 : 0.036;
      this._playHiHat(t, accent, 9400, pos === 14 ? 0.11 : 0.04);
    }

    // Growling syncopated electric bass
    const bassMap = {
      0: prog.bass,
      3: prog.bass + 12,
      6: prog.bass + 7,
      8: prog.bass,
      11: prog.bass + 10,
      14: prog.bass + 7,
      16: prog.bass,
      19: prog.bass + 12,
      22: prog.bass + 5,
      24: prog.bass + 3,
      26: prog.bass + 7,
    };
    if (bassMap[pos] !== undefined) {
      this._playElectricBass(t, mtof(bassMap[pos]) * pitch, sixteenth * 2.2, 0.16);
    }

    // Iconic Fender Rhodes electric piano chord stabs
    if (pos === 0 || pos === 10 || pos === 18) {
      const dur = pos === 0 ? sixteenth * 8.5 : sixteenth * 5.0;
      const g = trk === 2 ? 0.065 : 0.075;
      prog.chord.forEach((n, i) => this._playRhodesNote(t + i * 0.012, mtof(n) * pitch, dur, g));
    }

    // Analog Minimoog-style synth lead
    const leads = {
      0: [
        { p: 0, n: 64, d: 3 }, { p: 4, n: 67, d: 2 }, { p: 8, n: 71, d: 3 }, { p: 12, n: 69, d: 2 },
        { p: 16, n: 74, d: 4 }, { p: 22, n: 71, d: 2 }, { p: 25, n: 67, d: 2 },
      ],
      1: [
        { p: 0, n: 76, d: 2 }, { p: 2, n: 74, d: 2 }, { p: 5, n: 71, d: 2 }, { p: 8, n: 74, d: 3 },
        { p: 12, n: 78, d: 2 }, { p: 14, n: 76, d: 2 }, { p: 17, n: 79, d: 3 }, { p: 21, n: 76, d: 2 },
        { p: 24, n: 74, d: 2 }, { p: 26, n: 71, d: 2 },
      ],
      2: [
        { p: 0, n: 71, d: 7 }, { p: 12, n: 69, d: 6 }, { p: 20, n: 67, d: 6 },
      ],
    };
    const leadHit = leads[trk].find((x) => x.p === pos);
    if (leadHit) {
      const transpose = bar === 2 ? 2 : bar === 3 ? -1 : 0;
      this._playMoogLead(t, mtof(leadHit.n + transpose) * pitch, sixteenth * leadHit.d, trk === 1 ? 0.11 : 0.088);
    }

    this._advance(stepsPerBar);
    return sixteenth;
  }

  _advance(stepsPerBar) {
    this.stepCounter++;
    if (this.stepCounter % stepsPerBar === 0) {
      this.barCounter++;
    }
  }

  /* ================= INSTRUMENT VOICES ================= */
  _burstNoise(time, dur, freq, gainAmt, filterType, dest) {
    if (!this.noiseBuffer || !this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = filterType === 'bandpass' ? 1.8 : 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(time, Math.random() * 1.2, dur + 0.02);
  }

  _playKick(time, gainAmt, freq, dur) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.85, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, time + dur * 0.75);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playRide(time, gainAmt, freq, dur) {
    this._burstNoise(time, dur, freq, gainAmt, 'highpass', this.musicBus);
    this._burstNoise(time, dur * 0.65, freq * 0.58, gainAmt * 0.45, 'bandpass', this.reverbSend);
  }

  _playHiHat(time, gainAmt, freq, dur) {
    this._burstNoise(time, dur, freq, gainAmt, 'highpass', this.musicBus);
  }

  _playBrushSnare(time, gainAmt, freq) {
    this._burstNoise(time, 0.16, freq, gainAmt, 'bandpass', this.musicBus);
    this._burstNoise(time, 0.11, freq * 0.9, gainAmt * 0.4, 'bandpass', this.reverbSend);
  }

  _playSnareBomb(time, gainAmt, pitch) {
    this._burstNoise(time, 0.13, 2100, gainAmt * 0.9, 'bandpass', this.musicBus);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 * pitch, time);
    osc.frequency.exponentialRampToValueAtTime(105 * pitch, time + 0.07);
    g.gain.setValueAtTime(gainAmt * 0.65, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.1);
  }

  _playStudioSnare(time, gainAmt, pitch) {
    this._burstNoise(time, 0.11, 2700, gainAmt, 'highpass', this.musicBus);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(185 * pitch, time);
    osc.frequency.exponentialRampToValueAtTime(98 * pitch, time + 0.06);
    g.gain.setValueAtTime(gainAmt * 0.72, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.09);
  }

  _playUprightBass(time, freq, dur, gainAmt) {
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.006, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.035);
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 0.5, time);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, time);
    lp.frequency.exponentialRampToValueAtTime(210, time + dur * 0.8);

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    sub.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.04);
    sub.stop(time + dur + 0.04);
  }

  _playElectricBass(time, freq, dur, gainAmt) {
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    lp.type = 'lowpass';
    lp.Q.value = 3.2;
    lp.frequency.setValueAtTime(1250, time);
    lp.frequency.exponentialRampToValueAtTime(260, time + dur * 0.85);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.007);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  _playBrassChordNote(time, freq, dur, gainAmt) {
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.min(1800, freq * 2.4), time);
    bp.Q.value = 1.1;
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  _playMutedTrumpet(time, freq, dur, gainAmt) {
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    // Classic slight jazz scoop attack
    osc.frequency.setValueAtTime(freq * 0.975, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.042);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, time);
    bp.Q.value = 2.6;

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  _playCoolTrumpet(time, freq, dur, gainAmt) {
    const osc = this.ctx.createOscillator();
    const tri = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    tri.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.992, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.07);
    tri.frequency.setValueAtTime(freq, time);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1180, time);
    bp.Q.value = 2.1;

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.065);
    g.gain.setValueAtTime(gainAmt * 0.78, time + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(bp);
    tri.connect(bp);
    bp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    // Subtle breathy harmon air onset
    this._burstNoise(time, 0.08, 2200, gainAmt * 0.14, 'bandpass', this.reverbSend);
    osc.start(time);
    tri.start(time);
    osc.stop(time + dur + 0.08);
    tri.stop(time + dur + 0.08);
  }

  _playAltoSax(time, freq, dur, gainAmt) {
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.003, time);
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(Math.min(2600, freq * 2.5), time);
    lp.Q.value = 1.4;
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(lp);
    osc2.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.03);
    osc2.stop(time + dur + 0.03);
  }

  _playWarmPianoNote(time, freq, dur, gainAmt, spacious) {
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    overtone.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    overtone.frequency.setValueAtTime(freq * 2, time);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(spacious ? 1400 : 1900, time);
    lp.frequency.exponentialRampToValueAtTime(520, time + dur);

    const oGain = this.ctx.createGain();
    oGain.gain.value = 0.22;

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(lp);
    overtone.connect(oGain);
    oGain.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    osc.start(time);
    overtone.start(time);
    osc.stop(time + dur + 0.05);
    overtone.stop(time + dur + 0.05);
  }

  _playRhodesNote(time, freq, dur, gainAmt) {
    // Classic FM-inspired electric piano: warm fundamental + bell tine harmonic
    const fund = this.ctx.createOscillator();
    const tine = this.ctx.createOscillator();
    const tineGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    fund.type = 'sine';
    tine.type = 'triangle';
    fund.frequency.setValueAtTime(freq, time);
    tine.frequency.setValueAtTime(freq * 3, time);

    tineGain.gain.setValueAtTime(gainAmt * 0.36, time);
    tineGain.gain.exponentialRampToValueAtTime(0.0008, time + Math.min(0.28, dur * 0.45));

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    fund.connect(g);
    tine.connect(tineGain);
    tineGain.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    g.connect(this.delaySend);

    fund.start(time);
    tine.start(time);
    fund.stop(time + dur + 0.05);
    tine.stop(time + dur + 0.05);
  }

  _playMoogLead(time, freq, dur, gainAmt) {
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o1.type = 'sawtooth';
    o2.type = 'sawtooth';
    o1.frequency.setValueAtTime(freq, time);
    o2.frequency.setValueAtTime(freq * 1.0055, time); // slight analog chorus detune

    lp.type = 'lowpass';
    lp.Q.value = 3.8;
    lp.frequency.setValueAtTime(680, time);
    lp.frequency.exponentialRampToValueAtTime(2500, time + 0.045);
    lp.frequency.exponentialRampToValueAtTime(760, time + dur);

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainAmt, time + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    o1.connect(lp);
    o2.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
    g.connect(this.delaySend);

    o1.start(time);
    o2.start(time);
    o1.stop(time + dur + 0.06);
    o2.stop(time + dur + 0.06);
  }
}
