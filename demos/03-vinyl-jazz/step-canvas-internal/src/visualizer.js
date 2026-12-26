const ERA_INK = {
  swing: '#9b6329',
  bebop: '#2455a4',
  cool: '#607e88',
  fusion: '#d2a45d',
};

export class Visualizer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.engine = engine;
    this.ctx = canvas.getContext('2d');
    this.data = null;
    this.idleData = new Uint8Array(256).fill(128);
    this.lastDraw = 0;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    this.draw();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw(timestamp = performance.now()) {
    const frameInterval = this.engine.playing ? 32 : 90;
    if (timestamp - this.lastDraw < frameInterval) {
      requestAnimationFrame((time) => this.draw(time));
      return;
    }
    this.lastDraw = timestamp;
    const { ctx, width, height } = this;
    const era = document.body.dataset.era || 'swing';
    const ink = ERA_INK[era] || ERA_INK.swing;
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = era === 'fusion' ? 'rgba(234,223,201,.12)' : 'rgba(41,36,29,.12)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 5]);
    for (let i = 1; i < 4; i += 1) {
      const x = (width / 4) * i;
      ctx.beginPath();
      ctx.moveTo(x, 4);
      ctx.lineTo(x, height - 4);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
    ctx.restore();

    const analyser = this.engine.analyser;
    if (analyser) {
      if (!this.data || this.data.length !== analyser.fftSize) this.data = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(this.data);
    }

    ctx.save();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.35;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();

    const samples = this.data || this.idleData;
    const visible = Math.min(samples.length, 512);
    for (let i = 0; i < visible; i += 1) {
      const x = (i / (visible - 1)) * width;
      const normalized = (samples[i] - 128) / 128;
      const y = height / 2 - normalized * height * 0.64;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    if (analyser && this.engine.playing) {
      const last = (samples[visible - 1] - 128) / 128;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(width - 2, height / 2 - last * height * 0.64, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    requestAnimationFrame((time) => this.draw(time));
  }
}
