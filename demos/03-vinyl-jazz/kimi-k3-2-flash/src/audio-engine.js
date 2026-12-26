// 纯前端 WebAudio 爵士引擎：无任何外部音频采样
// 首次用户交互时解锁 AudioContext；前瞻式调度器保证节拍精准。

const midiToFreq = (midi, pitchRatio = 1) => 440 * Math.pow(2, (midi - 69) / 12) * pitchRatio;

function makeDistortionCurve(amount = 20) {
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class JazzAudioEngine {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.era = null;
    this.rpm = 33.3333;
    this.pitchRatio = 1;
    this.track = 0;
    this.volume = 0.78;
    this.muted = false;
    this.crackle = true;
    this.onChordChange = null;
    this.onBeat = null;
    this.visualQueue = [];
    this.stepInBar = 0;
    this.barNumber = 0;
    this.barStartTime = 0;
    this.timerId = null;
    this.visualTimerId = null;
    this.activePreviewTimers = [];
  }

  get unlocked() {
    return Boolean(this.ctx);
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this._buildGraph();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _buildGraph() {
    const ctx = this.ctx;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 1;

    // 音色预热与轻饱和
    this.preGain = ctx.createGain();
    this.preGain.gain.value = 0.9;
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = makeDistortionCurve(6);
    this.shaper.oversample = '2x';

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -18;
    this.compressor.knee.value = 14;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.006;
    this.compressor.release.value = 0.16;

    // 严格限幅器（防爆音）
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -2.5;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.001;
    this.limiter.release.value = 0.08;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.85;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;

    // 轻量空间感延迟（立体声交叉反馈）
    this.fxSend = ctx.createGain();
    this.fxSend.gain.value = 0.24;
    this.delayL = ctx.createDelay(1);
    this.delayL.delayTime.value = 0.23;
    this.delayR = ctx.createDelay(1);
    this.delayR.delayTime.value = 0.31;
    const fbL = ctx.createGain();
    fbL.gain.value = 0.24;
    const fbR = ctx.createGain();
    fbR.gain.value = 0.22;
    const fxFilter = ctx.createBiquadFilter();
    fxFilter.type = 'lowpass';
    fxFilter.frequency.value = 2600;
    const fxReturn = ctx.createGain();
    fxReturn.gain.value = 0.38;
    const panL = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const panR = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    this.fxSend.connect(this.delayL);
    this.delayL.connect(fbL);
    fbL.connect(this.delayR);
    this.delayR.connect(fbR);
    fbR.connect(this.delayL);
    if (panL && panR) {
      panL.pan.value = -0.45;
      panR.pan.value = 0.45;
      this.delayL.connect(panL);
      this.delayR.connect(panR);
      panL.connect(fxFilter);
      panR.connect(fxFilter);
    } else {
      this.delayL.connect(fxFilter);
      this.delayR.connect(fxFilter);
    }
    fxFilter.connect(fxReturn);
    fxReturn.connect(this.compressor);

    this.musicBus.connect(this.preGain);
    this.preGain.connect(this.shaper);
    this.shaper.connect(this.compressor);
    this.compressor.connect(this.limiter);
    this.limiter.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    // 预生成白噪声缓冲（鼓组/气声用）
    const noiseLen = ctx.sampleRate * 2;
    this.noiseBuffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;

    // 预生成黑胶底噪循环缓冲（沙沙声 + 随机爆豆颗粒）
    const vLen = ctx.sampleRate * 6;
    const vBuf = ctx.createBuffer(1, vLen, ctx.sampleRate);
    const vData = vBuf.getChannelData(0);
    let pink = 0;
    for (let i = 0; i < vLen; i++) {
      const white = Math.random() * 2 - 1;
      pink = pink * 0.96 + white * 0.04;
      vData[i] = pink * 0.55 + white * 0.05;
      if (Math.random() < 0.00045) {
        const amp = (Math.random() * 0.8 + 0.2) * (Math.random() > 0.5 ? 1 : -1);
        const decayLen = Math.floor(ctx.sampleRate * (0.0015 + Math.random() * 0.004));
        for (let j = 0; j < decayLen && i + j < vLen; j++) {
          vData[i + j] += amp * Math.exp(-j / (decayLen * 0.25)) * 0.6;
        }
      }
    }
    this.vinylBuffer = vBuf;
    this.vinylSource = ctx.createBufferSource();
    this.vinylSource.buffer = vBuf;
    this.vinylSource.loop = true;
    const vFilter = ctx.createBiquadFilter();
    vFilter.type = 'bandpass';
    vFilter.frequency.value = 1900;
    vFilter.Q.value = 0.55;
    this.vinylGain = ctx.createGain();
    this.vinylGain.gain.value = this.crackle ? 0.16 : 0;
    this.vinylSource.connect(vFilter);
    vFilter.connect(this.vinylGain);
    this.vinylGain.connect(this.limiter);
    this.vinylSource.start();
    this.vinylSource.playbackRate.value = this.pitchRatio;
  }

  setEra(era) {
    if (!era || (this.era && this.era.id === era.id)) return;
    this.era = era;
    if (this.isPlaying) {
      this.stepInBar = 0;
      this.barNumber = 0;
      if (this.ctx) this.barStartTime = this.ctx.currentTime + 0.12;
      this.visualQueue = [];
      if (this.onChordChange) this.onChordChange({ index: 0, sym: era.chords[0].sym, eraId: era.id });
    }
  }

  setTrack(index) {
    this.track = Math.max(0, Math.min(3, index | 0));
  }

  setRpm(rpm) {
    this.rpm = rpm;
    this.pitchRatio = rpm / (100 / 3);
    if (this.ctx && this.vinylSource) {
      this.vinylSource.playbackRate.setTargetAtTime(this.pitchRatio, this.ctx.currentTime, 0.12);
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.masterGain) {
      const target = this.muted ? 0 : this.volume * 0.85;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
  }

  setMuted(m) {
    this.muted = Boolean(m);
    this.setVolume(this.volume);
  }

  setCrackle(on) {
    this.crackle = Boolean(on);
    if (this.ctx && this.vinylGain) {
      this.vinylGain.gain.setTargetAtTime(this.crackle ? 0.16 : 0, this.ctx.currentTime, 0.15);
    }
  }

  play() {
    if (!this.unlock() || !this.era) return false;
    if (this.isPlaying) return true;
    this.isPlaying = true;
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(1, now, 0.05);
    this.stepInBar = 0;
    this.barNumber = 0;
    this.barStartTime = now + 0.09;
    this.visualQueue = [];
    this.playNeedleDrop(false);
    this._scheduleLoop();
    this.timerId = setInterval(() => this._scheduleLoop(), 25);
    this.visualTimerId = setInterval(() => this._flushVisuals(), 25);
    if (this.onChordChange) {
      this.onChordChange({ index: 0, sym: this.era.chords[0].sym, eraId: this.era.id });
    }
    return true;
  }

  pause() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    clearInterval(this.timerId);
    clearInterval(this.visualTimerId);
    this.timerId = null;
    this.visualTimerId = null;
    this.visualQueue = [];
    if (this.ctx && this.musicBus) {
      const now = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  togglePlay() {
    if (this.isPlaying) this.pause();
    else this.play();
    return this.isPlaying;
  }

  // 落针“咔嗒 + 底噪爆豆”
  playNeedleDrop(withThump = true) {
    if (!this.unlock()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.01;
    if (withThump) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.limiter);
      osc.start(t);
      osc.stop(t + 0.16);
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2600;
    f.Q.value = 1.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.45, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(f);
    f.connect(ng);
    ng.connect(this.limiter);
    src.start(t, 0.2, 0.06);

    // 三颗细小微爆豆
    [0.06, 0.13, 0.24].forEach((offset, idx) => {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = 900 + idx * 420;
      og.gain.setValueAtTime(0.14 - idx * 0.03, t + offset);
      og.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.012);
      o.connect(og);
      og.connect(this.limiter);
      o.start(t + offset);
      o.stop(t + offset + 0.02);
    });
  }

  // 试听档案（和弦/乐句/律动），不依赖主播放状态
  audition(kind, eraOverride = null) {
    if (!this.unlock()) return;
    const era = eraOverride || this.era;
    if (!era) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.05;
    // 试听结束后恢复主总线状态（若主播放正在运行，直接并行播放）
    const targetBus = this.isPlaying ? this.musicBus : this._ensurePreviewBus();
    const pr = 1; // 档案试听保持标准调性，便于听清色彩
    const beat = 60 / Math.min(era.bpm, 140);

    if (kind === 'motif') {
      const motif = era.motifs[0];
      const root = era.chords[0].bass + 24;
      let pos = 0;
      for (let i = 0; i < motif.length; i += 2) {
        const semi = motif[i];
        const durBeats = motif[i + 1];
        const dur = durBeats * beat;
        if (era.id === 'swing') this._brassOrSax(now + pos, midiToFreq(root + semi, pr), dur * 0.9, 0.55, era.id, targetBus);
        else this._sax(now + pos, midiToFreq(root + semi, pr), dur * 0.92, 0.55, era.id === 'cool' ? 'muted' : era.id, targetBus);
        pos += dur;
      }
    } else if (kind === 'progression') {
      const picks = [era.chords[0], era.chords[1], era.chords[4], era.chords[7]];
      picks.forEach((c, i) => {
        const t = now + i * beat * 1.6;
        this._pianoChord(t, c.notes, beat * 1.45, 0.5, era.id === 'fusion' ? 'rhodes' : era.id, targetBus, 1);
        this._bass(t, midiToFreq(c.bass, pr), beat * 1.2, 0.45, era.id, targetBus);
      });
    } else if (kind === 'groove') {
      for (let s = 0; s < 16; s++) {
        const swingPos = this._swingBeatPos(s, era.swing);
        const t = now + swingPos * beat * 1.2;
        if (era.id === 'bebop' || era.id === 'swing') {
          if ([0, 4, 6, 8, 12, 14].includes(s)) this._ride(t, s % 4 === 0 ? 0.5 : 0.35, targetBus);
          if (s === 4 || s === 12) this._hat(t, 0.3, false, targetBus);
          if (s % 4 === 0) this._kick(t, 0.4, targetBus);
          if (era.id === 'bebop' && (s === 7 || s === 11)) this._snare(t, 0.45, false, targetBus);
        } else if (era.id === 'cool') {
          if ([0, 4, 8, 12].includes(s)) this._brushSnare(t, 0.3, targetBus);
          if ([0, 6, 8, 14].includes(s)) this._ride(t, 0.28, targetBus);
        } else {
          this._hat(t, s % 2 === 0 ? 0.35 : 0.18, s === 10, targetBus);
          if ([0, 3, 6, 10].includes(s)) this._kick(t, 0.65, targetBus);
          if (s === 4 || s === 12) this._snare(t, 0.55, false, targetBus);
        }
      }
    } else if (kind === 'bass') {
      const c = era.chords[0];
      [0, 7, 10, 12].forEach((off, i) => {
        this._bass(now + i * beat, midiToFreq(c.bass + off, pr), beat * 0.85, 0.6, era.id, targetBus);
      });
    } else {
      const c = era.chords[0];
      this._pianoChord(now, c.notes, beat * 3.2, 0.6, era.id === 'fusion' ? 'rhodes' : era.id, targetBus);
      this._bass(now, midiToFreq(c.bass, pr), beat * 2.8, 0.55, era.id, targetBus);
    }
  }

  previewChord(chord) {
    if (!this.unlock() || !chord || !this.era) return;
    const bus = this.isPlaying ? this.musicBus : this._ensurePreviewBus();
    const now = this.ctx.currentTime + 0.04;
    const beat = 60 / Math.min(this.era.bpm, 132);
    const style = this.era.id === 'fusion' ? 'rhodes' : this.era.id;
    this._pianoChord(now, chord.notes, beat * 2.8, 0.58, style, bus);
    this._bass(now, midiToFreq(chord.bass, 1), beat * 2.4, 0.52, this.era.id, bus);
  }

  _ensurePreviewBus() {
    if (!this.previewBus) {
      this.previewBus = this.ctx.createGain();
      this.previewBus.gain.value = 0.95;
      this.previewBus.connect(this.compressor);
      const send = this.ctx.createGain();
      send.gain.value = 0.25;
      this.previewBus.connect(send);
      send.connect(this.fxSend);
    }
    return this.previewBus;
  }

  _swingBeatPos(s, swing) {
    const beat = Math.floor(s / 4);
    const rem = s % 4;
    if (rem === 0) return beat;
    if (rem === 1) return beat + swing * 0.5;
    if (rem === 2) return beat + swing;
    return beat + swing + (1 - swing) * 0.5;
  }

  _scheduleLoop() {
    if (!this.isPlaying || !this.era) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const lookahead = 0.14;
    const beatDur = 60 / (this.era.bpm * this.pitchRatio);

    while (this.barStartTime + this._swingBeatPos(this.stepInBar, this.era.swing) * beatDur < now + lookahead) {
      this._scheduleStep(this.stepInBar, this.barNumber, this.barStartTime, beatDur);
      this.stepInBar++;
      if (this.stepInBar >= 16) {
        this.stepInBar = 0;
        this.barNumber++;
        this.barStartTime += 4 * beatDur;
      }
    }
  }

  _scheduleStep(s, barNum, barStart, beatDur) {
    const era = this.era;
    const swing = era.swing;
    const barInCycle = barNum % era.chords.length;
    const chord = era.chords[barInCycle];
    const nextChord = era.chords[(barInCycle + 1) % era.chords.length];
    const tSwing = (step) => barStart + this._swingBeatPos(step, swing) * beatDur;
    const tStraight = (step) => barStart + (step / 4) * beatDur;
    const pr = this.pitchRatio;
    const bus = this.musicBus;

    // 乐器分轨音量配比（对应唱针所在的音轨圈）
    const mixTable = [
      { piano: 1.0, lead: 1.0, bass: 1.0, drums: 1.0 },
      { piano: 0.42, lead: 1.3, bass: 1.05, drums: 0.85 },
      { piano: 1.45, lead: 0.22, bass: 0.95, drums: 0.62 },
      { piano: 0.25, lead: 0.18, bass: 1.4, drums: 1.3 }
    ];
    const mix = mixTable[this.track] || mixTable[0];

    // 每小节第一个拍点：通知 UI 当前和弦
    if (s === 0) {
      this.visualQueue.push({ time: barStart, index: barInCycle, sym: chord.sym, eraId: era.id });
    }

    // ========== 鼓组与镲片 ==========
    if (era.id === 'swing') {
      if ([0, 4, 6, 8, 12, 14].includes(s) && mix.drums > 0) {
        this._ride(tSwing(s), (s % 4 === 0 ? 0.42 : 0.3) * mix.drums, bus);
      }
      if ((s === 4 || s === 12) && mix.drums > 0) this._hat(tSwing(s), 0.2 * mix.drums, false, bus);
      if (s % 4 === 0 && mix.drums > 0) this._kick(tStraight(s), 0.26 * mix.drums, bus);
      if ((s === 10 && barNum % 2 === 1 || s === 15 && barNum % 4 === 3) && mix.drums > 0) {
        this._snare(tSwing(s), 0.18 * mix.drums, true, bus);
      }
    } else if (era.id === 'bebop') {
      if ([0, 4, 6, 8, 12, 14].includes(s) && mix.drums > 0) {
        this._ride(tSwing(s), (s % 4 === 0 ? 0.48 : 0.36) * mix.drums, bus);
      }
      if ((s === 4 || s === 12) && mix.drums > 0) this._hat(tSwing(s), 0.25 * mix.drums, false, bus);
      if (s % 4 === 0 && mix.drums > 0) this._kick(tStraight(s), 0.2 * mix.drums, bus);
      // Bebop 底鼓“炸弹”与军鼓重击
      const bombs = [[5, 13], [7, 14], [11], [3, 13]][barNum % 4];
      if (bombs.includes(s) && mix.drums > 0) this._kick(tSwing(s), 0.52 * mix.drums, bus);
      const snareHits = [[6, 13], [11], [5, 14], [7, 12]][barNum % 4];
      if (snareHits.includes(s) && mix.drums > 0) this._snare(tSwing(s), 0.3 * mix.drums, false, bus);
    } else if (era.id === 'cool') {
      if ([0, 6, 8, 14].includes(s) && mix.drums > 0) {
        this._ride(tSwing(s), (s === 0 || s === 8 ? 0.26 : 0.18) * mix.drums, bus);
      }
      if ((s === 4 || s === 12) && mix.drums > 0) this._brushSnare(tSwing(s), 0.26 * mix.drums, bus);
      if ((s === 0 || s === 10) && mix.drums > 0) this._kick(tStraight(s), 0.14 * mix.drums, bus);
    } else {
      // Fusion：16 分音符放克律动
      if (mix.drums > 0) {
        const hatVel = [0.36, 0.15, 0.26, 0.15][s % 4];
        this._hat(tStraight(s), hatVel * mix.drums, s === 10, bus);
        if ([0, 3, 7, 10].includes(s) || (s === 14 && barNum % 2 === 1)) {
          this._kick(tStraight(s), 0.72 * mix.drums, bus);
        }
        if (s === 4 || s === 12) this._snare(tStraight(s), 0.62 * mix.drums, false, bus);
        if ((s === 7 || s === 13 || s === 15) && barNum % 2 === 1) {
          this._snare(tStraight(s), 0.2 * mix.drums, false, bus);
        }
      }
    }

    // ========== 行走贝斯 ==========
    if (era.id === 'swing' && s % 4 === 0 && mix.bass > 0) {
      const beatIdx = s / 4;
      const nextBass = nextChord.bass;
      const notes = [
        chord.bass,
        chord.bass + [7, 4, 9, 10][(barNum + 1) % 4],
        chord.bass + [4, 7, 9, 11][barNum % 4],
        nextBass + (nextBass > chord.bass ? -1 : 1)
      ];
      this._bass(tStraight(s), midiToFreq(notes[beatIdx], pr), beatDur * 0.86, 0.58 * mix.bass, era.id, bus);
    } else if (era.id === 'bebop' && s % 4 === 0 && mix.bass > 0) {
      const beatIdx = s / 4;
      const nextBass = nextChord.bass;
      const walk = [chord.bass, chord.bass + [4, 5, 7, 11][(barNum + beatIdx) % 4], chord.bass + 7, nextBass - 1];
      this._bass(tStraight(s), midiToFreq(walk[beatIdx], pr), beatDur * 0.9, 0.58 * mix.bass, era.id, bus);
    } else if (era.id === 'cool' && mix.bass > 0) {
      const bassMap = { 0: [chord.bass, 2.4], 7: [chord.bass + 7, 1.3], 12: [chord.bass + (barNum % 2 ? 5 : 10), 1.7] };
      if (bassMap[s]) {
        this._bass(tStraight(s), midiToFreq(bassMap[s][0], pr), bassMap[s][1] * beatDur, 0.56 * mix.bass, era.id, bus);
      }
    } else if (era.id === 'fusion' && mix.bass > 0) {
      const funkSteps = [0, 3, 6, 8, 11, 14];
      const idx = funkSteps.indexOf(s);
      if (idx !== -1) {
        const octaveJumps = [0, 12, 7, 0, 10, 12];
        const freq = midiToFreq(chord.bass + octaveJumps[idx], pr);
        this._bass(tStraight(s), freq, beatDur * (idx % 2 ? 0.32 : 0.5), (idx === 0 ? 0.68 : 0.5) * mix.bass, 'fusion', bus);
      }
    }

    // ========== 钢琴 / 电钢琴和声 ==========
    if (era.id === 'swing' && mix.piano > 0) {
      const compSteps = barNum % 2 === 0 ? [0, 6] : [3, 10, 14];
      if (compSteps.includes(s)) {
        this._pianoChord(tSwing(s), chord.notes, beatDur * (s === 0 ? 1.1 : 0.65), 0.32 * mix.piano, era.id, bus);
      }
    } else if (era.id === 'bebop' && mix.piano > 0) {
      const compSteps = [[3, 10], [6, 11], [2, 14], [9, 13]][barNum % 4];
      if (compSteps.includes(s)) {
        this._pianoChord(tSwing(s), chord.notes.slice(0, 3), beatDur * 0.5, 0.34 * mix.piano, era.id, bus);
      }
    } else if (era.id === 'cool' && mix.piano > 0) {
      // So What 问答式四度和弦
      if (s === 0 && barInCycle % 2 === 0) {
        this._pianoChord(tStraight(0), chord.notes, beatDur * 4.4, 0.3 * mix.piano, era.id, bus);
      }
      if (s === 8 && (barInCycle === 3 || barInCycle === 7 || barInCycle === 1)) {
        this._pianoChord(tStraight(8), chord.notes, beatDur * 2.6, 0.26 * mix.piano, era.id, bus);
      }
    } else if (era.id === 'fusion' && mix.piano > 0) {
      if (s === 0) this._pianoChord(tStraight(0), chord.notes, beatDur * 2.4, 0.24 * mix.piano, 'rhodes', bus);
      const stabs = [[3, 7, 14], [6, 11], [3, 10, 13], [7, 12]][barNum % 4];
      if (stabs.includes(s)) {
        this._pianoChord(tStraight(s), chord.notes.slice(1), beatDur * 0.42, 0.36 * mix.piano, 'rhodes', bus);
      }
    }

    // ========== 主奏动机（萨克斯 / 小号 / 铜管 / 合成电声） ==========
    if (mix.lead > 0 && s % 4 === 0) {
      const phraseTrigger =
        (era.id === 'swing' && (barInCycle % 2 === 1 && (s === 0 || s === 8))) ||
        (era.id === 'bebop' && (barInCycle % 2 === 0 && s === 0 || barInCycle % 4 === 3 && s === 12)) ||
        (era.id === 'cool' && (barInCycle === 0 || barInCycle === 4) && s === 0) ||
        (era.id === 'fusion' && (barInCycle % 2 === 0 && (s === 0 || s === 8)));

      if (phraseTrigger) {
        const phraseIdx = Math.floor(barInCycle / 2 + (s === 8 ? 1 : 0)) % era.motifs.length;
        const motif = era.motifs[phraseIdx];
        const root = era.chords[barInCycle].bass + (era.id === 'cool' ? 36 : era.id === 'bebop' ? 36 : 24);
        let beatPos = (s / 4) + (era.id === 'bebop' ? 0 : 0.5);
        for (let i = 0; i < motif.length; i += 2) {
          if (beatPos >= 3.9) break;
          const semi = motif[i];
          const durBeats = Math.min(motif[i + 1] * (era.id === 'bebop' ? 0.75 : 0.8), 4.05 - beatPos);
          const t = barStart + beatPos * beatDur;
          const freq = midiToFreq(root + semi, pr);
          const dur = durBeats * beatDur * 0.92;
          if (era.id === 'swing') {
            // 大乐队铜管切分齐奏 + 萨克斯主奏交替
            if (barInCycle % 4 === 3) {
              this._sax(t, freq, dur, 0.42 * mix.lead, 'swing', bus);
            } else {
              this._brassOrSax(t, freq, dur, 0.32 * mix.lead, 'swing', bus);
            }
          } else if (era.id === 'bebop') {
            this._sax(t, freq, dur, 0.4 * mix.lead, 'bebop', bus);
          } else if (era.id === 'cool') {
            this._sax(t, freq, dur, 0.46 * mix.lead, 'muted', bus);
          } else {
            this._sax(t, freq, dur, 0.4 * mix.lead, 'fusion', bus);
          }
          beatPos += durBeats;
        }
      }
      // Swing 铜管背景长音回应
      if (era.id === 'swing' && barInCycle % 2 === 0 && s === 8 && mix.lead > 0.5) {
        chord.notes.slice(1, 3).forEach((n) => {
          this._brassOrSax(tSwing(8), midiToFreq(n + 12, pr), beatDur * 0.7, 0.12 * mix.lead, 'stabs', bus);
        });
      }
    }
  }

  _flushVisuals() {
    if (!this.ctx || !this.visualQueue.length) return;
    const now = this.ctx.currentTime;
    while (this.visualQueue.length && this.visualQueue[0].time <= now + 0.02) {
      const ev = this.visualQueue.shift();
      if (this.onChordChange) this.onChordChange(ev);
    }
  }

  // ---------------- 合成乐器音色 ----------------

  _bass(t, freq, dur, vel, style, bus) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = style === 'fusion' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq * 1.035, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, t);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = style === 'fusion' ? 3.2 : 1.1;
    const peakF = style === 'fusion' ? 1150 : 680;
    filter.frequency.setValueAtTime(peakF, t);
    filter.frequency.exponentialRampToValueAtTime(style === 'fusion' ? 180 : 210, t + Math.min(0.18, dur * 0.6));

    const g = ctx.createGain();
    const subG = ctx.createGain();
    subG.gain.value = 0.55;
    const amp = Math.min(0.85, vel * 0.55);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.008);
    g.gain.exponentialRampToValueAtTime(amp * 0.58, t + Math.min(0.12, dur));
    g.gain.setTargetAtTime(0.0001, t + dur, 0.025);

    osc.connect(filter);
    sub.connect(subG);
    subG.connect(filter);
    filter.connect(g);
    g.connect(bus);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.2);
    sub.stop(t + dur + 0.2);
  }

  _pianoChord(t, midis, dur, vel, style, bus, pitchOverride = null) {
    const pr = pitchOverride || this.pitchRatio;
    midis.forEach((m, idx) => {
      const offset = idx * 0.009; // 模拟人手轻微滚奏
      this._pianoNote(t + offset, midiToFreq(m, pr), dur, vel / Math.sqrt(midis.length), style, bus);
    });
  }

  _pianoNote(t, freq, dur, vel, style, bus) {
    const ctx = this.ctx;
    if (style === 'rhodes') {
      // Fender Rhodes FM 电钢琴：载波 + 衰减的泛音调制器
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      carrier.type = 'sine';
      carrier.frequency.value = freq;
      mod.type = 'sine';
      mod.frequency.value = freq * 2; // 八度泛音
      modGain.gain.setValueAtTime(freq * 1.6, t);
      modGain.gain.exponentialRampToValueAtTime(freq * 0.04, t + 0.55);
      mod.connect(modGain);
      modGain.connect(carrier.frequency);

      // 叮叮铃声瞬态
      const bell = ctx.createOscillator();
      const bellG = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.value = freq * 7;
      bellG.gain.setValueAtTime(vel * 0.12, t);
      bellG.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel * 0.85, t + 0.006);
      g.gain.exponentialRampToValueAtTime(vel * 0.38, t + 0.3);
      g.gain.setTargetAtTime(0.0001, t + dur, 0.18);

      carrier.connect(g);
      bell.connect(bellG);
      bellG.connect(g);
      g.connect(bus);
      g.connect(this.fxSend);
      carrier.start(t);
      mod.start(t);
      bell.start(t);
      carrier.stop(t + dur + 0.8);
      mod.stop(t + dur + 0.8);
      bell.stop(t + 0.15);
      return;
    }

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.value = freq;
    osc2.frequency.value = freq * 2.002;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(style === 'bebop' ? 3200 : 2500, t);
    filter.frequency.exponentialRampToValueAtTime(900, t + Math.min(dur, 0.6));

    const g = ctx.createGain();
    const o2g = ctx.createGain();
    o2g.gain.value = 0.28;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel * 0.75, t + 0.007);
    g.gain.exponentialRampToValueAtTime(vel * 0.3, t + 0.2);
    g.gain.setTargetAtTime(0.0001, t + dur, 0.09);

    osc1.connect(filter);
    osc2.connect(o2g);
    o2g.connect(filter);
    filter.connect(g);
    g.connect(bus);
    g.connect(this.fxSend);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.5);
    osc2.stop(t + dur + 0.5);
  }

  _brassOrSax(t, freq, dur, vel, variant, bus) {
    const ctx = this.ctx;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.value = freq;
    osc2.frequency.value = freq;
    osc1.detune.value = -7;
    osc2.detune.value = 7;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = variant === 'fusion' ? 4 : 2.2;
    const peak = variant === 'stabs' ? 2200 : 3400;
    filter.frequency.setValueAtTime(380, t);
    filter.frequency.linearRampToValueAtTime(peak, t + 0.045);
    filter.frequency.exponentialRampToValueAtTime(1100, t + Math.max(0.08, dur));

    const g = ctx.createGain();
    const a = vel * 0.28;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(a, t + 0.035);
    g.gain.exponentialRampToValueAtTime(a * 0.72, t + 0.12);
    g.gain.setTargetAtTime(0.0001, t + dur, 0.03);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(bus);
    g.connect(this.fxSend);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.25);
    osc2.stop(t + dur + 0.25);
  }

  _sax(t, freq, dur, vel, style, bus) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;

    // 揉音（ Vibrato ）
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.frequency.value = style === 'cool' || style === 'muted' ? 4.6 : 5.4;
    lfoG.gain.setValueAtTime(0, t);
    lfoG.gain.linearRampToValueAtTime(style === 'bebop' ? 5 : 9, t + Math.min(0.35, dur * 0.5));
    lfo.connect(lfoG);
    lfoG.connect(osc.detune);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = style === 'fusion' ? 3.5 : 1.8;
    let cutoff = 2400;
    if (style === 'muted') cutoff = 1150;
    if (style === 'bebop') cutoff = 3100;
    if (style === 'fusion') cutoff = 2900;
    filter.frequency.setValueAtTime(cutoff * 0.55, t);
    filter.frequency.linearRampToValueAtTime(cutoff, t + 0.05);
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.65, t + Math.max(0.12, dur));

    let lastNode = filter;
    let shaper = null;
    if (style === 'fusion') {
      shaper = ctx.createWaveShaper();
      shaper.curve = makeDistortionCurve(32);
      filter.connect(shaper);
      lastNode = shaper;
      // Fusion Wah 包络扫频
      filter.frequency.setValueAtTime(700, t);
      filter.frequency.exponentialRampToValueAtTime(3800, t + Math.min(0.14, dur * 0.5));
      filter.frequency.exponentialRampToValueAtTime(1100, t + Math.max(0.2, dur));
    }

    // 气声成分
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = 2300;
    nFilter.Q.value = 1.2;
    const nG = ctx.createGain();
    nG.gain.value = style === 'muted' ? 0.025 : 0.018;
    noise.connect(nFilter);
    nFilter.connect(nG);

    const g = ctx.createGain();
    const amp = vel * (style === 'muted' ? 0.3 : 0.25);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + (style === 'muted' ? 0.06 : 0.022));
    g.gain.setValueAtTime(amp * 0.85, t + Math.max(0.06, dur * 0.75));
    g.gain.setTargetAtTime(0.0001, t + dur, style === 'muted' ? 0.12 : 0.04);

    lastNode.connect(g);
    nG.connect(g);
    g.connect(bus);
    g.connect(this.fxSend);
    osc.start(t);
    lfo.start(t);
    noise.start(t, Math.random());
    osc.stop(t + dur + 0.5);
    lfo.stop(t + dur + 0.5);
    noise.stop(t + dur + 0.5);
  }

  _kick(t, vel, bus) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(128, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.09);
    g.gain.setValueAtTime(vel * 0.85, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g);
    g.connect(bus);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  _snare(t, vel, brush, bus) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = brush ? 1800 : 2200;
    f.Q.value = brush ? 0.8 : 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel * (brush ? 0.4 : 0.55), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (brush ? 0.14 : 0.13));
    src.connect(f);
    f.connect(g);
    g.connect(bus);
    src.start(t, Math.random() * 0.5, 0.2);

    if (!brush) {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.06);
      og.gain.setValueAtTime(vel * 0.35, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(og);
      og.connect(bus);
      osc.start(t);
      osc.stop(t + 0.08);
    }
  }

  _brushSnare(t, vel, bus) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(3200, t);
    f.frequency.linearRampToValueAtTime(2100, t + 0.45);
    f.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel * 0.38, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(f);
    f.connect(g);
    g.connect(bus);
    src.start(t, Math.random() * 0.5, 0.55);
  }

  _hat(t, vel, open, bus) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7800;
    const g = ctx.createGain();
    const decay = open ? 0.22 : 0.038;
    g.gain.setValueAtTime(vel * 0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);
    src.connect(hp);
    hp.connect(g);
    g.connect(bus);
    src.start(t, Math.random() * 0.5, decay + 0.02);
  }

  _ride(t, vel, bus) {
    const ctx = this.ctx;
    // 金属泛音簇 + 敲击噪声
    const ratios = [1, 1.47, 2.09, 2.72, 3.38];
    const base = 540;
    const g = ctx.createGain();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    g.gain.setValueAtTime(vel * 0.13, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.85);
    ratios.forEach((r, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = base * r + i * 17;
      o.connect(g);
      o.start(t);
      o.stop(t + 0.9);
    });
    g.connect(hp);
    hp.connect(bus);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 8600;
    bp.Q.value = 1.5;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vel * 0.25, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(bus);
    src.start(t, Math.random() * 0.5, 0.08);
  }
}
