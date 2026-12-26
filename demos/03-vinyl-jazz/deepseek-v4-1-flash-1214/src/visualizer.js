// 实时音频可视化：示波器波形 + 低频段频谱细线
// 数据全部来自 JazzEngine 主输出后的 AnalyserNode（post masterGain），静音 / 暂停时自然归零。

export class ScopeVisualizer {
  constructor(canvas, engine, options = {}) {
    this.canvas = canvas;
    this.engine = engine;
    this.ctx2d = canvas.getContext('2d');
    this.waveColor = options.waveColor || '#e9b970';
    this.softColor = options.softColor || 'rgba(244, 234, 216, 0.3)';
    this.gridColor = options.gridColor || 'rgba(244, 234, 216, 0.1)';

    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this._timeData = null;
    this._freqData = null;
    this._raf = null;
    this._visible = true;

    this._resize = this._resize.bind(this);
    this._draw = this._draw.bind(this);

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(this._resize);
      this._ro.observe(canvas);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      this._io = new IntersectionObserver((entries) => {
        const entry = entries[0];
        this._visible = Boolean(entry && entry.isIntersecting);
        if (this._visible) this._resize();
      }, { threshold: 0.01 });
      this._io.observe(canvas);
    }
    window.addEventListener('resize', this._resize, { passive: true });
    this._resize();
    this._raf = requestAnimationFrame(this._draw);
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  _draw(now) {
    // 示波器滚出首屏后暂停绘制，节省 CPU；回到首屏继续读取真实 AnalyserNode 数据
    if (!this._visible) {
      this._raf = requestAnimationFrame(this._draw);
      return;
    }
    const g = this.ctx2d;
    if (!g) return;
    const w = this.w;
    const h = this.h;
    if (w < 2 || h < 2) {
      this._raf = requestAnimationFrame(this._draw);
      return;
    }
    const dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const mid = h * 0.5;

    // 细网格：中心线 + 两条竖线 + 底部基座
    g.lineWidth = 1;
    g.strokeStyle = this.gridColor;
    g.beginPath();
    g.moveTo(0, Math.round(mid) + 0.5);
    g.lineTo(w, Math.round(mid) + 0.5);
    g.moveTo(0, h - 0.5);
    g.lineTo(w, h - 0.5);
    g.stroke();

    const analyser = this.engine ? this.engine.analyser : null;
    if (!analyser) {
      // 尚未解锁 AudioContext：只画一条平线，不做假动画
      g.strokeStyle = this.softColor;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0, mid);
      g.lineTo(w, mid);
      g.stroke();
      this._raf = requestAnimationFrame(this._draw);
      return;
    }

    if (!this._timeData || this._timeData.length !== analyser.fftSize) {
      this._timeData = new Uint8Array(analyser.fftSize);
      this._freqData = new Uint8Array(analyser.frequencyBinCount);
    }
    analyser.getByteTimeDomainData(this._timeData);
    analyser.getByteFrequencyData(this._freqData);

    // 频谱：取前 72 个 bin 映射成 34 根细柱，高度较低，安静地站在底部
    const bars = 34;
    const usableBins = 72;
    const gap = 2;
    const barW = Math.max(1.2, (w - gap * (bars - 1)) / bars);
    for (let b = 0; b < bars; b++) {
      const start = Math.floor(Math.pow(b / bars, 1.45) * usableBins);
      const end = Math.max(start + 1, Math.floor(Math.pow((b + 1) / bars, 1.45) * usableBins));
      let sum = 0;
      let count = 0;
      for (let k = start; k < end && k < this._freqData.length; k++) {
        sum += this._freqData[k];
        count++;
      }
      const value = count ? sum / count / 255 : 0;
      const bh = Math.min(h * 0.44, Math.pow(value, 1.25) * h * 0.5);
      if (bh > 0.6) {
        g.fillStyle = b % 5 === 0 ? 'rgba(233, 185, 112, 0.5)' : 'rgba(244, 234, 216, 0.22)';
        g.fillRect(b * (barW + gap), h - bh - 1, barW, bh);
      }
    }

    // 示波器波形
    const data = this._timeData;
    const step = Math.max(1, Math.floor(data.length / 220));
    const points = [];
    let peak = 0;
    for (let i = 0; i < data.length; i += step) {
      const v = (data[i] - 128) / 128;
      peak = Math.max(peak, Math.abs(v));
      points.push([(i / (data.length - 1)) * w, mid + v * (h * 0.43)]);
    }
    const last = data.length - 1;
    points.push([w, mid + ((data[last] - 128) / 128) * (h * 0.43)]);

    // 极低透明度面积，强调振幅
    const grad = g.createLinearGradient(0, mid - h * 0.45, 0, mid + h * 0.45);
    grad.addColorStop(0, 'rgba(233, 185, 112, 0.13)');
    grad.addColorStop(0.5, 'rgba(233, 185, 112, 0.035)');
    grad.addColorStop(1, 'rgba(233, 185, 112, 0.11)');
    g.beginPath();
    g.moveTo(0, mid);
    for (const [x, y] of points) g.lineTo(x, y);
    g.lineTo(w, mid);
    g.closePath();
    g.fillStyle = grad;
    g.fill();

    // 波形主线：用实际振幅略微自适应线宽，保持优雅克制
    const active = Math.min(1, peak * 2.6);
    g.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.strokeStyle = this.waveColor;
    g.globalAlpha = 0.72 + 0.28 * Math.min(1, peak * 1.8);
    g.lineWidth = 1.15 + active * 0.75;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.stroke();
    g.globalAlpha = 1;

    this._raf = requestAnimationFrame(this._draw);
  }
}
