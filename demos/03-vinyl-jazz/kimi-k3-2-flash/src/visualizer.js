// 实时音频可视化：完全基于 AnalyserNode 真实输出数据（无模拟假波形）
export class AudioVisualizer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx2d = canvas.getContext('2d');
    this.engine = engine;
    this.mode = 'wave'; // 'wave' | 'spectrum'
    this.accent = '#d99b45';
    this.ink = '#f0e6d2';
    this.mutedColor = '#6d675d';
    this.freqData = null;
    this.waveData = null;
    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._draw = this._draw.bind(this);
    requestAnimationFrame(this._draw);
  }

  setMode(mode) {
    this.mode = mode === 'spectrum' ? 'spectrum' : 'wave';
  }

  setAccent(color) {
    this.accent = color;
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(10, rect.width);
    this.h = Math.max(10, rect.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _draw(now) {
    const ctx = this.ctx2d;
    const w = this.w, h = this.h;
    if (!w || !h) {
      requestAnimationFrame(this._draw);
      return;
    }
    ctx.clearRect(0, 0, w, h);

    // 精密刻度网格（示波器仪器底纹）
    ctx.strokeStyle = 'rgba(230, 220, 200, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 8) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const analyser = this.engine.ctx ? this.engine.analyser : null;
    const hasSignal = analyser && (this.engine.isPlaying || this.engine.ctx.currentTime - (this._lastActiveTime || 0) < 0.8);

    if (analyser) {
      const byteLen = this.mode === 'spectrum' ? analyser.frequencyBinCount : analyser.fftSize;
      if (!this.freqData || this.freqData.length !== byteLen) {
        this.freqData = new Uint8Array(byteLen);
        this.waveData = new Uint8Array(byteLen);
      }
    }

    if (analyser && this.engine.isPlaying) {
      this._lastActiveTime = this.engine.ctx.currentTime;
    }

    if (analyser && (this.engine.isPlaying || hasSignal)) {
      if (this.mode === 'spectrum') {
        analyser.getByteFrequencyData(this.freqData);
        const bins = 56;
        const gap = 2.5;
        const bw = (w - gap * (bins + 1)) / bins;
        const nyquist = this.engine.ctx.sampleRate / 2;
        for (let i = 0; i < bins; i++) {
          // 对数频率分布（40Hz – 14kHz），贴合音乐听觉
          const fMin = 40 * Math.pow(14000 / 40, i / bins);
          const fMax = 40 * Math.pow(14000 / 40, (i + 1) / bins);
          const b0 = Math.floor((fMin / nyquist) * this.freqData.length);
          const b1 = Math.max(b0 + 1, Math.floor((fMax / nyquist) * this.freqData.length));
          let sum = 0;
          for (let b = b0; b < b1 && b < this.freqData.length; b++) sum += this.freqData[b];
          const val = sum / (b1 - b0) / 255;
          const bh = Math.max(2, val * (h - 10));
          ctx.fillStyle = this.accent;
          ctx.globalAlpha = 0.45 + val * 0.55;
          ctx.fillRect(gap + i * (bw + gap), h - bh - 4, Math.max(1, bw), bh);
        }
        ctx.globalAlpha = 1;
      } else {
        analyser.getByteTimeDomainData(this.waveData);
        ctx.strokeStyle = this.accent;
        ctx.lineWidth = 1.8;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const len = this.waveData.length;
        const step = Math.max(1, Math.floor(len / (w * 1.5)));
        let first = true;
        for (let i = 0; i < len; i += step) {
          const v = (this.waveData[i] - 128) / 128;
          const x = (i / (len - 1)) * w;
          const y = h / 2 + v * (h * 0.46);
          if (first) { ctx.moveTo(x, y); first = false; }
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else {
      // 未播放：平直的基准线，绝不伪造跳动
      ctx.strokeStyle = this.mutedColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    }

    // 左上角微缩状态字
    ctx.fillStyle = 'rgba(232, 224, 206, 0.62)';
    ctx.font = '9px Consolas, monospace';
    const label = this.engine.isPlaying
      ? (this.mode === 'wave' ? 'OSCILLOSCOPE · LIVE' : 'FFT 2048 · LIVE')
      : 'STANDBY · DROP THE NEEDLE';
    ctx.fillText(label, 8, 13);

    requestAnimationFrame(this._draw);
  }
}
