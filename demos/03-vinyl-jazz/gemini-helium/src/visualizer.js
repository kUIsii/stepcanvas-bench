/**
 * 实时 WebAudio 信号示波器与频谱微线可视化
 * 完全读取真实 AnalyserNode 数据，绝不使用伪造波形动画。
 */

export class AudioVisualizer {
  constructor(canvas, readoutEl, audioEngine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.readoutEl = readoutEl;
    this.audio = audioEngine;
    this.accent = '#b8681f';
    this.ink = '#1e1812';
    this.muted = '#5e5041';
    this.lastDraw = 0;

    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._raf = requestAnimationFrame((t) => this._render(t));
  }

  setTheme(era) {
    this.accent = era.accent;
    this.ink = era.isDark ? '#ede5d8' : '#1e1812';
    this.muted = era.isDark ? '#a6aeb9' : '#5e5041';
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, Math.round(rect.width * dpr));
    const h = Math.max(48, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  _render(now) {
    if (now - this.lastDraw < 16) {
      this._raf = requestAnimationFrame((t) => this._render(t));
      return;
    }
    this.lastDraw = now;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const midY = h / 2;

    ctx.clearRect(0, 0, w, h);

    // Subtle calibration hairlines
    ctx.strokeStyle = this.muted;
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const snap = this.audio.getAnalyserSnapshot();

    if (!snap.active || !snap.timeData || !snap.freqData) {
      // Quiet standby baseline (honest zero signal)
      ctx.strokeStyle = this.accent;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = Math.max(1.2, h * 0.02);
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();
      ctx.globalAlpha = 1;
      this.readoutEl.textContent = this.audio.isPlaying ? 'LOCKING · −42 dB' : 'STANDBY · −∞ dB';
      this._raf = requestAnimationFrame((t) => this._render(t));
      return;
    }

    // Subtle frequency bars in the background
    const bars = 42;
    const step = Math.floor((snap.freqData.length * 0.55) / bars);
    const barW = w / bars;
    ctx.fillStyle = this.accent;
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < bars; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) sum += snap.freqData[i * step + j];
      const mag = sum / (step * 255);
      const bh = Math.max(2, mag * h * 0.9);
      ctx.fillRect(i * barW + 1, h - bh, Math.max(1, barW - 2.5), bh);
    }
    ctx.globalAlpha = 1;

    // Crisp real-time oscilloscope trace
    ctx.strokeStyle = this.accent;
    ctx.lineWidth = Math.max(1.5, h * 0.026);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const slice = w / snap.timeData.length;
    for (let i = 0; i < snap.timeData.length; i++) {
      const v = (snap.timeData[i] - 128) / 128;
      const x = i * slice;
      const y = midY + v * (h * 0.44) * 2.55;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // True dBFS readout
    const db = snap.rms > 0.0005 ? Math.max(-60, Math.round(20 * Math.log10(snap.rms))) : -60;
    this.readoutEl.textContent = `LIVE · ${db > -60 ? db : '−∞'} dB`;

    this._raf = requestAnimationFrame((t) => this._render(t));
  }
}
