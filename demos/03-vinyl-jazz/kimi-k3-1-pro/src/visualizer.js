export class Visualizer {
  constructor(audio) {
    this.audio = audio;
    this.canvas = document.getElementById('visualizer');
    this.ctx = this.canvas.getContext('2d');
    this.data = new Uint8Array(2048);
    this.width = 700;
    this.height = 76;
    this.draw = this.draw.bind(this);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas.parentElement);
    this.resize();
    requestAnimationFrame(this.draw);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(rect.width * ratio));
    this.canvas.height = Math.max(1, Math.round(rect.height * ratio));
    this.width = rect.width;
    this.height = rect.height;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  draw() {
    const ctx = this.ctx;
    const width = this.width;
    const height = this.height;
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(88,93,70,.14)';
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(0, height / 2); ctx.lineTo(width, height / 2); ctx.stroke();
    const hasAudio = this.audio.getWaveform(this.data);
    const playing = this.audio.playing && !this.audio.muted;
    ctx.lineWidth = 1.15;
    const colors = ['#777b59', '#a08655'];
    for (let line = 0; line < 2; line++) {
      ctx.strokeStyle = colors[line];
      ctx.beginPath();
      const samples = 360;
      for (let i = 0; i <= samples; i++) {
        const x = i / samples * width;
        let value = 0;
        if (hasAudio && playing) value = (this.data[Math.floor(i / samples * (this.data.length - 1))] - 128) / 128;
        const envelope = 0.4 + Math.sin(i / samples * Math.PI) * 0.6;
        const y = height / 2 + line * 4 + value * height * 0.64 * envelope + (hasAudio && playing ? Math.sin(i * 0.3 + line) * 0.4 : 0);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    requestAnimationFrame(this.draw);
  }
}
