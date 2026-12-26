// 宣纸庭院场景：程序化纸纤维、多层远山、楼阁、摇曳竹林、石阶庭院、落叶微尘与永久墨迹
import {
  mulberry32, fbm1D, clamp, lerp, rand, TAU, smoothstep,
} from './utils.js';

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function makeLayer(view) {
  const pw = Math.max(2, Math.round(view.cssW * view.dprCap));
  const ph = Math.max(2, Math.round(view.cssH * view.dprCap));
  const canvas = document.createElement('canvas');
  canvas.width = pw;
  canvas.height = ph;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(pw / view.w, 0, 0, ph / 720, 0, 0);
  return { canvas, ctx, w: view.w, h: 720 };
}

export class Scene {
  constructor() {
    this.groundY = 590;
    this.view = null;
    this.bg = null;
    this.ground = null;
    this.mistBlob = null;
    this.bamboo = [];
    this.foreground = [];
    this.ambientLeaves = [];
    this.motes = [];
    this.birds = [];
    this.stains = [];
    this.windGust = 0;
  }

  resize(view) {
    this.view = view;
    this.groundY = 590;
    this._buildPaper(view);
    this._buildGround(view);
    this._buildMistBlob();
    this._generateBamboo(view);
    this._generateForeground(view);
    this._generateAmbient(view);
  }

  windAt(time) {
    const gust = Math.pow(Math.max(0, Math.sin(time * 0.27 + 0.5)), 6);
    return 78 + 28 * Math.sin(time * 0.41) + 12 * Math.sin(time * 1.07 + 0.8) + 38 * gust;
  }

  // ————————————————— 宣纸底纹 —————————————————
  _buildPaper(view) {
    const L = makeLayer(view);
    const ctx = L.ctx, W = view.w;
    const rng = mulberry32(20261225);
    ctx.fillStyle = '#efe8da';
    ctx.fillRect(0, 0, W, 720);

    // 大块温润晕染
    const washes = [
      'rgba(236,224,204,0.32)', 'rgba(248,243,234,0.34)', 'rgba(215,200,176,0.2)',
      'rgba(224,212,192,0.25)', 'rgba(202,190,170,0.12)',
    ];
    for (let i = 0; i < 26; i++) {
      const x = rng() * W, y = rng() * 720, r = 90 + rng() * 260;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const col = washes[Math.floor(rng() * washes.length)];
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(239,232,218,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // 纸帘横纹
    ctx.strokeStyle = 'rgba(118,98,72,0.03)';
    ctx.lineWidth = 0.7;
    for (let y = 0; y < 720; y += 4) {
      ctx.beginPath(); ctx.moveTo(0, y + rng() * 0.6); ctx.lineTo(W, y + rng() * 0.6); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(118,98,72,0.035)';
    for (let x = 38; x < W; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 2, 720); ctx.stroke();
    }

    // 纸纤维
    for (let i = 0; i < 1250; i++) {
      const x = rng() * W, y = rng() * 720;
      const len = 5 + rng() * 24;
      const ang = -0.25 + (rng() - 0.5) * 1.1 + (rng() < 0.25 ? Math.PI / 2 : 0);
      const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
      const cx = x + dx * 0.5 + (rng() - 0.5) * 7, cy = y + dy * 0.5 + (rng() - 0.5) * 7;
      const dark = rng() < 0.62;
      const a = 0.035 + rng() * 0.075;
      ctx.strokeStyle = dark ? `rgba(126,106,80,${a})` : `rgba(255,252,244,${a + 0.04})`;
      ctx.lineWidth = 0.5 + rng() * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(cx, cy, x + dx, y + dy);
      ctx.stroke();
    }

    // 细颗粒
    for (let i = 0; i < 3400; i++) {
      const x = rng() * W, y = rng() * 720;
      const s = 0.5 + rng() * 1.4;
      ctx.fillStyle = rng() < 0.55 ? `rgba(92,78,58,${0.025 + rng() * 0.05})` : `rgba(255,252,244,${0.05 + rng() * 0.06})`;
      ctx.beginPath();
      ctx.ellipse(x, y, s, s * (0.6 + rng() * 0.7), rng() * 3, 0, TAU);
      ctx.fill();
    }

    // 四角茶色旧渍
    const corners = [[0, 0, 260], [W, 0, 280], [0, 720, 300], [W, 720, 320]];
    for (const [cx, cy, r] of corners) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(112,86,56,0.13)');
      g.addColorStop(1, 'rgba(112,86,56,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    // 柔和边缘压暗
    const vg = ctx.createRadialGradient(W * 0.5, 350, 180, W * 0.5, 360, Math.max(W, 720) * 0.72);
    vg.addColorStop(0, 'rgba(70,52,34,0)');
    vg.addColorStop(0.72, 'rgba(70,52,34,0.05)');
    vg.addColorStop(1, 'rgba(70,52,34,0.2)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, 720);

    // 远山、日轮与楼阁直接叠画进同一张静态底图（减少整屏合成次数）
    this._paintBackdrop(ctx, view);
    this.bg = L.canvas;
  }

  // ————————————————— 远山与楼阁 —————————————————
  _paintBackdrop(ctx, view) {
    const W = view.w;

    // 淡赭日轮
    const sx = W * 0.72, sy = 148;
    const halo = ctx.createRadialGradient(sx, sy, 30, sx, sy, 170);
    halo.addColorStop(0, 'rgba(190,128,86,0.16)');
    halo.addColorStop(0.5, 'rgba(190,128,86,0.07)');
    halo.addColorStop(1, 'rgba(190,128,86,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(sx, sy, 170, 0, TAU); ctx.fill();
    const sun = ctx.createRadialGradient(sx - 12, sy - 14, 4, sx, sy, 66);
    sun.addColorStop(0, 'rgba(210,156,112,0.25)');
    sun.addColorStop(0.72, 'rgba(188,118,80,0.17)');
    sun.addColorStop(1, 'rgba(170,92,62,0.12)');
    ctx.fillStyle = sun;
    ctx.beginPath(); ctx.arc(sx, sy, 64, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(142,82,56,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(sx, sy, 64, 0, TAU); ctx.stroke();

    const ridgeY = (x, c) => {
      const n = (fbm1D(x * c.freq + c.off, c.seed, 5, 0.52, 2.05) + 1) / 2;
      let h = Math.pow(clamp(n * 1.16, 0, 1.25), c.sharp || 1.35);
      if (c.edgeLift) {
        const e = Math.abs(x / W - 0.5) * 2;
        h *= c.edgeLift[0] + c.edgeLift[1] * Math.pow(e, 1.5);
      }
      return c.baseY - h * c.amp;
    };

    const drawRidge = (c) => {
      const pts = [];
      for (let x = -20; x <= W + 20; x += 5) pts.push([x, ridgeY(x, c)]);
      const top = c.baseY - c.amp * 1.25;
      const g = ctx.createLinearGradient(0, top, 0, c.baseY + 85);
      g.addColorStop(0, rgba(c.color, c.alpha));
      g.addColorStop(0.55, rgba(c.color, c.alpha * 0.62));
      g.addColorStop(1, rgba(c.color, 0));
      ctx.beginPath();
      ctx.moveTo(-20, 720);
      ctx.lineTo(pts[0][0], pts[0][1]);
      for (const p of pts) ctx.lineTo(p[0], p[1]);
      ctx.lineTo(W + 20, 720);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();

      // 山脊墨线
      ctx.strokeStyle = rgba(c.lineColor || c.color, c.alpha * 1.15);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts) ctx.lineTo(p[0], p[1]);
      ctx.stroke();

      // 皴擦
      ctx.save();
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < pts.length; i += 3) {
        const [px, py] = pts[i];
        if (py > c.baseY - 2) continue;
        const len = 8 + ((i * 37) % 17);
        ctx.strokeStyle = rgba(c.lineColor || c.color, 0.09 + (i % 5) * 0.014);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(px, py + 2);
        ctx.quadraticCurveTo(px + 4 + (i % 3), py + len * 0.5, px - 2 + (i % 5), py + len);
        ctx.stroke();
      }
      ctx.restore();
    };

    const farCfg = { baseY: 398, amp: 76, freq: 0.0029, seed: 11, off: 4.2, sharp: 1.42, color: '#8f9992', lineColor: '#6c7770', alpha: 0.3 };
    const midCfg = { baseY: 438, amp: 92, freq: 0.0038, seed: 27, off: 8.1, sharp: 1.3, color: '#6d7771', lineColor: '#4e5953', alpha: 0.28, edgeLift: [0.58, 0.56] };
    const nearCfg = { baseY: 500, amp: 82, freq: 0.0050, seed: 43, off: 2.3, sharp: 1.25, color: '#4f5954', lineColor: '#343d39', alpha: 0.33, edgeLift: [0.38, 0.86] };
    drawRidge(farCfg);
    drawRidge(midCfg);

    // 山腰雾带
    const mistG = ctx.createLinearGradient(0, 360, 0, 500);
    mistG.addColorStop(0, 'rgba(239,232,218,0)');
    mistG.addColorStop(0.45, 'rgba(239,232,218,0.42)');
    mistG.addColorStop(1, 'rgba(239,232,218,0)');
    ctx.fillStyle = mistG;
    ctx.fillRect(0, 360, W, 140);

    // 远处楼阁剪影
    const pagX = W * 0.215;
    const pagY = ridgeY(pagX, midCfg) + 5;
    this._drawPagoda(ctx, pagX, pagY, 0.95, 'rgba(42,49,46,0.5)');

    drawRidge(nearCfg);

    // 近山脚雾霭
    const lowMist = ctx.createLinearGradient(0, 440, 0, 565);
    lowMist.addColorStop(0, 'rgba(239,232,218,0)');
    lowMist.addColorStop(0.55, 'rgba(239,232,218,0.5)');
    lowMist.addColorStop(1, 'rgba(239,232,218,0.05)');
    ctx.fillStyle = lowMist;
    ctx.fillRect(0, 440, W, 125);
  }

  _drawPagoda(ctx, x, baseY, s, color) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    // 台基
    ctx.fillRect(-28, -4, 56, 4);
    ctx.fillRect(-22, -7, 44, 3);
    let y = -7;
    const tiers = [[19, 9], [16, 8], [13, 7], [10, 6], [7, 6]];
    for (let i = 0; i < tiers.length; i++) {
      const [bw, bh] = tiers[i];
      // 塔身
      ctx.fillRect(-bw * 0.62, y - bh, bw * 1.24, bh);
      // 飞檐
      const rw = bw + 11;
      ctx.beginPath();
      ctx.moveTo(-rw, y - bh - 1);
      ctx.quadraticCurveTo(-rw * 0.45, y - bh - 4, 0, y - bh - 9);
      ctx.quadraticCurveTo(rw * 0.45, y - bh - 4, rw, y - bh - 1);
      ctx.quadraticCurveTo(rw * 0.55, y - bh + 1.5, 0, y - bh + 2);
      ctx.quadraticCurveTo(-rw * 0.55, y - bh + 1.5, -rw, y - bh - 1);
      ctx.fill();
      y -= bh + 7;
    }
    // 塔刹
    ctx.beginPath();
    ctx.moveTo(-1.6, y + 3);
    ctx.lineTo(0, y - 15);
    ctx.lineTo(1.6, y + 3);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, y - 6, 2.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ————————————————— 庭院地面 —————————————————
  _buildGround(view) {
    const L = makeLayer(view);
    const ctx = L.ctx, W = view.w, gy = 590;
    const rng = mulberry32(7701);
    const cx = W * 0.5;

    // 远处地气与土色
    const haze = ctx.createLinearGradient(0, 500, 0, 610);
    haze.addColorStop(0, 'rgba(104,96,82,0)');
    haze.addColorStop(0.55, 'rgba(104,96,82,0.1)');
    haze.addColorStop(1, 'rgba(104,96,82,0.15)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 500, W, 110);

    // 庭院石阶（三级，由远及近变宽）
    const topW = Math.min(W * 0.58, 700);
    const steps = [
      { w: topW, y0: 540, y1: 553, fill: 'rgba(228,219,204,0.72)', alpha: 0.32 },
      { w: topW * 1.14, y0: 553, y1: 566, fill: 'rgba(220,210,193,0.78)', alpha: 0.36 },
      { w: topW * 1.3, y0: 566, y1: 580, fill: 'rgba(212,200,181,0.82)', alpha: 0.4 },
    ];
    for (const st of steps) {
      const x0 = cx - st.w / 2, x1 = cx + st.w / 2;
      // 顶面淡光
      const tg = ctx.createLinearGradient(0, st.y0, 0, st.y1);
      tg.addColorStop(0, 'rgba(248,242,231,0.55)');
      tg.addColorStop(0.4, st.fill);
      tg.addColorStop(1, 'rgba(188,174,153,0.55)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(x0 + 5, st.y0 + 1);
      ctx.lineTo(x1 - 4, st.y0);
      ctx.lineTo(x1, st.y1);
      ctx.lineTo(x0, st.y1 + 1);
      ctx.closePath();
      ctx.fill();
      // 上沿亮线
      ctx.strokeStyle = 'rgba(255,251,241,0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x0 + 8, st.y0 + 1.4);
      ctx.lineTo(x1 - 8, st.y0 + 0.6);
      ctx.stroke();
      // 前缘墨线（断续）
      ctx.strokeStyle = 'rgba(42,38,32,0.34)';
      ctx.lineWidth = 1.5;
      for (let x = x0 + 4; x < x1 - 14; x += 34 + rng() * 26) {
        const len = 20 + rng() * 22;
        ctx.beginPath();
        ctx.moveTo(x, st.y1 + rng() * 0.8);
        ctx.lineTo(Math.min(x1 - 3, x + len), st.y1 - 0.4 + rng() * 0.8);
        ctx.stroke();
      }
      // 石阶裂缝
      for (let i = 0; i < 3; i++) {
        const x = x0 + st.w * (0.2 + rng() * 0.6);
        ctx.strokeStyle = 'rgba(50,44,36,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, st.y0 + 2);
        ctx.lineTo(x + 3 + rng() * 4, st.y1 - 1);
        ctx.stroke();
      }
      // 苔痕
      for (let i = 0; i < 5; i++) {
        const x = x0 + 20 + rng() * (st.w - 40);
        ctx.fillStyle = `rgba(78,92,72,${0.08 + rng() * 0.1})`;
        ctx.beginPath();
        ctx.ellipse(x, st.y1 - 2 - rng() * 3, 10 + rng() * 18, 2 + rng() * 2.5, 0, 0, TAU);
        ctx.fill();
      }
    }

    // 庭院地面底色
    const gg = ctx.createLinearGradient(0, 578, 0, 720);
    gg.addColorStop(0, 'rgba(206,192,170,0.42)');
    gg.addColorStop(0.4, 'rgba(212,199,180,0.3)');
    gg.addColorStop(0.82, 'rgba(190,174,151,0.25)');
    gg.addColorStop(1, 'rgba(142,126,104,0.34)');
    ctx.fillStyle = gg;
    ctx.fillRect(0, 578, W, 142);

    // 地面水渍云斑
    for (let i = 0; i < 12; i++) {
      const x = rng() * W, y = 592 + rng() * 100, rx = 60 + rng() * 150;
      ctx.fillStyle = rng() < 0.5 ? `rgba(248,242,232,${0.05 + rng() * 0.07})` : `rgba(126,112,92,${0.04 + rng() * 0.06})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, 8 + rng() * 14, 0, 0, TAU);
      ctx.fill();
    }

    // 透视石板缝
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 582, W, 138);
    ctx.clip();
    const vpX = cx, vpY = 430;
    for (let k = -8; k <= 8; k++) {
      if (rng() < 0.12) continue;
      const xTop = vpX + k * 26 + (rng() - 0.5) * 8;
      const xBot = vpX + k * 80 + (rng() - 0.5) * 16;
      ctx.strokeStyle = `rgba(48,43,36,${0.07 + rng() * 0.08})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(xTop, 586);
      ctx.quadraticCurveTo((xTop + xBot) / 2 + (rng() - 0.5) * 10, 650, xBot, 722);
      ctx.stroke();
    }
    for (const y of [602, 628, 660, 700]) {
      ctx.strokeStyle = 'rgba(48,43,36,0.12)';
      ctx.lineWidth = 1.2;
      let x = -20;
      while (x < W + 20) {
        const len = 60 + rng() * 150;
        ctx.beginPath();
        ctx.moveTo(x, y + (rng() - 0.5) * 3);
        ctx.quadraticCurveTo(x + len * 0.5, y + (rng() - 0.5) * 6, x + len, y + (rng() - 0.5) * 3);
        ctx.stroke();
        x += len + 8 + rng() * 22;
      }
    }
    // 石板破损小裂纹
    for (let i = 0; i < 7; i++) {
      let x = 80 + rng() * (W - 160), y = 606 + rng() * 96;
      ctx.strokeStyle = 'rgba(44,38,31,0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 3; j++) {
        x += (rng() - 0.5) * 26; y += 4 + rng() * 8;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 两侧山石
    this._drawRock(ctx, W * 0.075, 592, 132, 64, 31, 'rgba(66,71,65,0.62)');
    this._drawRock(ctx, W * 0.135, 596, 64, 34, 57, 'rgba(80,84,74,0.5)');
    this._drawRock(ctx, W * 0.925, 594, 140, 70, 73, 'rgba(62,67,61,0.64)');
    this._drawRock(ctx, W * 0.862, 596, 58, 30, 91, 'rgba(82,86,76,0.48)');

    // 石灯笼
    this._drawStoneLantern(ctx, W * 0.885, 588, 0.92);

    // 草叶簇
    for (const [bx, by, n] of [[W * 0.04, 606, 9], [W * 0.115, 603, 6], [W * 0.955, 610, 10], [W * 0.885, 604, 6], [W * 0.2, 600, 4], [W * 0.8, 601, 4]]) {
      for (let i = 0; i < n; i++) {
        const a = -1.9 + rng() * 0.9 + (bx < cx ? 0.35 : -0.35);
        const len = 12 + rng() * 22;
        ctx.strokeStyle = `rgba(${58 + Math.floor(rng() * 26)},${68 + Math.floor(rng() * 22)},${54 + Math.floor(rng() * 18)},${0.28 + rng() * 0.3})`;
        ctx.lineWidth = 1.1 + rng() * 1.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx + (rng() - 0.5) * 14, by);
        ctx.quadraticCurveTo(bx + Math.cos(a) * len * 0.5 + 4, by + Math.sin(a) * len * 0.6, bx + Math.cos(a) * len, by + Math.sin(a) * len);
        ctx.stroke();
      }
    }

    // 前景压暗与枯笔飞白
    const fg = ctx.createLinearGradient(0, 660, 0, 720);
    fg.addColorStop(0, 'rgba(44,40,34,0)');
    fg.addColorStop(1, 'rgba(44,40,34,0.28)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 660, W, 60);
    ctx.save();
    ctx.globalAlpha = 0.16;
    for (let i = 0; i < 22; i++) {
      const y = 686 + rng() * 28, x = rng() * W, len = 40 + rng() * 150;
      ctx.strokeStyle = '#2d2a25';
      ctx.lineWidth = 1 + rng() * 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (rng() - 0.5) * 3);
      ctx.stroke();
    }
    ctx.restore();

    this.ground = L.canvas;
  }

  _drawRock(ctx, cx, baseY, w, h, seed, color) {
    const rng = mulberry32(seed);
    const pts = [];
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      const rx = w * 0.5 * (0.82 + rng() * 0.22);
      const ry = h * (0.75 + rng() * 0.35);
      pts.push([cx + Math.cos(a) * rx, baseY + Math.sin(a) * ry]);
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.52, baseY);
    for (const p of pts) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(cx + w * 0.52, baseY);
    ctx.closePath();
    const g = ctx.createLinearGradient(cx, baseY - h, cx, baseY + 4);
    g.addColorStop(0, rgba('#737b70', 0.65));
    g.addColorStop(0.55, color);
    g.addColorStop(1, 'rgba(44,48,43,0.72)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(28,31,28,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 皴笔
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 10; i++) {
      const x = cx - w * 0.4 + rng() * w * 0.8;
      const y = baseY - h * (0.2 + rng() * 0.65);
      ctx.strokeStyle = `rgba(28,30,27,${0.12 + rng() * 0.16})`;
      ctx.lineWidth = 1 + rng() * 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 4, y + 8, x + (rng() - 0.5) * 8, y + 14 + rng() * 10);
      ctx.stroke();
    }
    // 苔点
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = `rgba(86,102,78,${0.25 + rng() * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.35 + rng() * w * 0.7, baseY - h * (0.5 + rng() * 0.45), 3 + rng() * 5, 2 + rng() * 2.5, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  _drawStoneLantern(ctx, x, baseY, s) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    const dark = 'rgba(30,32,29,0.6)';
    const stone = 'rgba(96,99,90,0.72)';
    const stoneHi = 'rgba(150,148,134,0.55)';
    // 底座
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.lineTo(14, -8); ctx.lineTo(-14, -8); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.3; ctx.stroke();
    // 柱
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.moveTo(-6, -8); ctx.lineTo(6, -8); ctx.lineTo(5, -42); ctx.lineTo(-5, -42); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = stoneHi; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-2, -11); ctx.lineTo(-2, -39); ctx.stroke();
    // 台
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.moveTo(-14, -42); ctx.lineTo(14, -42); ctx.lineTo(11, -48); ctx.lineTo(-11, -48); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 灯室
    ctx.fillStyle = 'rgba(88,92,84,0.82)';
    ctx.fillRect(-9, -64, 18, 16);
    ctx.strokeStyle = dark; ctx.strokeRect(-9, -64, 18, 16);
    ctx.fillStyle = 'rgba(30,30,28,0.62)';
    ctx.fillRect(-4.5, -60, 9, 8);
    ctx.strokeStyle = stoneHi; ctx.lineWidth = 1.2;
    ctx.strokeRect(-4.5, -60, 9, 8);
    // 笠
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.moveTo(-23, -64);
    ctx.quadraticCurveTo(-15, -68, -4, -76);
    ctx.lineTo(4, -76);
    ctx.quadraticCurveTo(15, -68, 23, -64);
    ctx.quadraticCurveTo(0, -60, -23, -64);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 宝顶
    ctx.beginPath();
    ctx.arc(0, -79, 3.6, 0, TAU);
    ctx.fillStyle = stone; ctx.fill(); ctx.stroke();
    // 苔
    ctx.fillStyle = 'rgba(86,102,78,0.42)';
    ctx.beginPath(); ctx.ellipse(-13, -65, 8, 2.6, 0.15, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, -3, 11, 3, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  _buildMistBlob() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 64, 4, 128, 64, 120);
    g.addColorStop(0, 'rgba(240,233,220,0.62)');
    g.addColorStop(0.45, 'rgba(240,233,220,0.3)');
    g.addColorStop(1, 'rgba(240,233,220,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(128, 64);
    ctx.scale(1, 0.46);
    ctx.translate(-128, -64);
    ctx.fillRect(0, 0, 256, 128);
    ctx.restore();
    this.mistBlob = c;
  }

  // ————————————————— 竹林 —————————————————
  _generateBamboo(view) {
    const W = view.w;
    const rng = mulberry32(99117);
    const arr = [];

    const addStalk = (layer, x, baseY, height, width, color, alpha, leavesCount, lean, leafScale) => {
      const segs = 8 + Math.floor(rng() * 4);
      const phase = rng() * TAU;
      const leaves = [];
      const midPalette = ['#2f3832', '#3b453c', '#4b5345', '#5a5b49', '#343d36'];
      for (let i = 0; i < leavesCount; i++) {
        const f = 0.4 + Math.pow(rng(), 0.72) * 0.6;
        const side = rng() < 0.5 ? 1 : -1;
        const branchLen = (10 + rng() * 26) * leafScale;
        const branchAngle = side > 0 ? (-0.62 + rng() * 0.95) : (Math.PI - (-0.55 + rng() * 0.95));
        const leafColor = layer === 'far' ? (rng() < 0.5 ? '#667268' : '#768073')
          : layer === 'near' ? (rng() < 0.6 ? '#1c231f' : '#2a322b')
          : layer === 'shadow' ? '#333a34'
          : midPalette[Math.floor(rng() * midPalette.length)];
        leaves.push({
          f, branchLen, branchAngle, along: 0.35 + rng() * 0.65,
          angleOff: (rng() - 0.5) * 1.15,
          len: (20 + rng() * 24) * leafScale,
          width: (2.6 + rng() * 3.4) * leafScale,
          bend: (rng() - 0.5) * 0.42,
          color: leafColor,
          alpha: alpha * (0.72 + rng() * 0.34),
          phase: rng() * TAU,
        });
      }
      arr.push({
        layer, x, baseY, height, width, color, alpha, lean, segs, phase,
        amp: layer === 'near' ? 26 : layer === 'mid' ? 20 : layer === 'far' ? 11 : 16,
        leaves, shadow: layer === 'shadow',
      });
    };

    // 纸墙上的摇曳竹影
    addStalk('shadow', W * 0.27, 566, 420, 12, '#3a403a', 0.08, 8, 0.08, 1.05);
    addStalk('shadow', W * 0.63, 566, 440, 13, '#3a403a', 0.07, 8, -0.07, 1.08);

    // 远竹
    for (let i = 0; i < 8; i++) {
      const x = W * (0.02 + rng() * 0.96);
      addStalk('far', x, 552 + rng() * 12, 250 + rng() * 110, 3.6 + rng() * 2.2,
        rng() < 0.5 ? '#5f6a61' : '#6c756a', 0.2 + rng() * 0.1, 7 + Math.floor(rng() * 3), (rng() - 0.5) * 0.14, 0.76);
    }

    // 中景左丛
    const leftColors = ['#2b332e', '#374037', '#454c3f', '#535444', '#303832'];
    for (let i = 0; i < 5; i++) {
      const x = W * (0.008 + rng() * 0.145);
      addStalk('mid', x, 568, 370 + rng() * 145, 6.6 + rng() * 4.8,
        leftColors[Math.floor(rng() * leftColors.length)], 0.58 + rng() * 0.24,
        13 + Math.floor(rng() * 4), 0.02 + rng() * 0.16, 1.06 + rng() * 0.22);
    }
    // 中景右丛
    for (let i = 0; i < 5; i++) {
      const x = W * (0.80 + rng() * 0.185);
      addStalk('mid', x, 568, 370 + rng() * 150, 6.6 + rng() * 4.8,
        leftColors[Math.floor(rng() * leftColors.length)], 0.58 + rng() * 0.24,
        13 + Math.floor(rng() * 4), -0.02 + rng() * 0.14, 1.06 + rng() * 0.22);
    }
    // 中景偏后细竹（拉开层次）
    addStalk('mid', W * 0.23, 566, 400, 5.2, '#495246', 0.42, 10, 0.1, 0.9);
    addStalk('mid', W * 0.775, 566, 420, 5.6, '#495246', 0.44, 10, -0.06, 0.92);

    // 近景框景竹
    addStalk('near', W * 0.028, 602, 610, 15, '#1f2622', 0.92, 18, 0.06, 1.38);
    addStalk('near', W * 0.972, 602, 640, 16, '#1c231f', 0.94, 19, -0.06, 1.4);
    addStalk('near', W * 0.932, 600, 560, 12, '#262d28', 0.84, 13, -0.11, 1.24);

    this.bamboo = arr;
  }

  _swayAt(stalk, f, time) {
    const gust = Math.pow(Math.max(0, Math.sin(time * 0.27 + 0.5)), 4) * 1.4;
    const s = Math.sin(time * 0.62 + stalk.phase) * 0.72 + Math.sin(time * 1.31 + stalk.phase * 1.7) * 0.26 + gust;
    return stalk.amp * (f * f) * s + stalk.lean * stalk.height * 0.45 * f;
  }

  _drawBamboo(ctx, time, layers) {
    for (const st of this.bamboo) {
      if (!layers.includes(st.layer)) continue;
      const n = st.segs;
      const ptAt = (f) => [st.x + this._swayAt(st, f, time), st.baseY - st.height * f];
      const isShadow = st.layer === 'shadow';

      ctx.save();
      if (isShadow) {
        ctx.translate(16, 0);
        ctx.globalAlpha = 1;
      }
      // 竹竿：整根多边形一次填充，竹节与高光各合并为一条路径（显著减少软件光栅化开销）
      const M = 10;
      ctx.beginPath();
      for (let i = 0; i <= M; i++) {
        const f = i / M, p = ptAt(f), w = st.width * (1 - f * 0.64) * 0.5;
        if (i === 0) ctx.moveTo(p[0] - w, p[1]); else ctx.lineTo(p[0] - w, p[1]);
      }
      for (let i = M; i >= 0; i--) {
        const f = i / M, p = ptAt(f), w = st.width * (1 - f * 0.64) * 0.5;
        ctx.lineTo(p[0] + w, p[1]);
      }
      ctx.closePath();
      ctx.fillStyle = rgba(st.color, st.alpha);
      ctx.fill();
      if (!isShadow && st.layer !== 'far') {
        ctx.strokeStyle = rgba('#121412', 0.2 * st.alpha + 0.08);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        // 竹节
        ctx.beginPath();
        for (let j = 1; j < n; j++) {
          const f = j / n, p = ptAt(f), p0 = ptAt(Math.max(0, f - 0.03)), p2 = ptAt(Math.min(1, f + 0.03));
          const tx = p2[0] - p0[0], ty = p2[1] - p0[1], l = Math.hypot(tx, ty) || 1;
          const nx = -ty / l, ny = tx / l, w = st.width * (1 - f * 0.64) * 0.6;
          ctx.moveTo(p[0] - nx * w, p[1] - ny * w);
          ctx.lineTo(p[0] + nx * w, p[1] + ny * w);
        }
        ctx.strokeStyle = rgba(st.color, Math.min(1, st.alpha + 0.12));
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // 竹竿高光
        ctx.beginPath();
        for (let i = 1; i < M; i++) {
          const f = i / M, p = ptAt(f), w = st.width * (1 - f * 0.64) * 0.5;
          const x = p[0] - w * 0.45, y = p[1];
          if (i === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(239,232,218,${0.14 * st.alpha})`;
        ctx.lineWidth = Math.max(0.9, st.width * 0.13);
        ctx.stroke();
      }
      // 枝叶
      for (const lf of st.leaves) {
        const f = lf.f;
        const p = ptAt(f);
        const f2 = Math.min(1, f + 0.06);
        const p2 = ptAt(f2);
        const slope = (p2[0] - p[0]) / Math.max(1, st.height * (f2 - f));
        const swayRot = Math.atan(slope) * 1.25 + Math.sin(time * 1.9 + lf.phase) * 0.08;
        const bAng = lf.branchAngle + swayRot;
        const be = [p[0] + Math.cos(bAng) * lf.branchLen, p[1] + Math.sin(bAng) * lf.branchLen];
        if (!isShadow && st.layer !== 'far') {
          ctx.strokeStyle = rgba(st.color, st.alpha * 0.82);
          ctx.lineWidth = Math.max(1, st.width * 0.09);
          ctx.beginPath();
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(be[0], be[1]);
          ctx.stroke();
        }
        const lx = lerp(p[0], be[0], lf.along);
        const ly = lerp(p[1], be[1], lf.along);
        const ang = bAng + lf.angleOff + Math.sin(time * 2.2 + lf.phase) * 0.09;
        const col = isShadow ? '#343b35' : lf.color;
        const alpha = lf.alpha;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = col;
        const L = lf.len, wd = lf.width, bend = lf.bend;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(L * 0.46, -wd + bend * L, L, bend * L * 1.45);
        ctx.quadraticCurveTo(L * 0.5, wd * 0.55 + bend * L * 0.65, 0, 0);
        ctx.fill();
        if (st.layer === 'near') {
          ctx.strokeStyle = 'rgba(239,232,218,0.17)';
          ctx.lineWidth = Math.max(0.6, L * 0.028);
          ctx.beginPath();
          ctx.moveTo(L * 0.1, 0);
          ctx.quadraticCurveTo(L * 0.5, bend * L * 0.55, L * 0.9, bend * L * 1.3);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // ————————————————— 前景框景枝叶 —————————————————
  _generateForeground(view) {
    const W = view.w;
    const rng = mulberry32(5511);
    const leaves = [];
    const clusters = [
      { x: -14, y: 8, dir: 0.5, n: 5, spread: 0.85 },
      { x: W + 14, y: 6, dir: Math.PI - 0.5, n: 5, spread: 0.85 },
      { x: -8, y: 86, dir: 0.2, n: 3, spread: 0.6 },
      { x: W + 8, y: 92, dir: Math.PI - 0.2, n: 3, spread: 0.6 },
    ];
    for (const c of clusters) {
      for (let i = 0; i < c.n; i++) {
        const ang = c.dir + (rng() - 0.5) * c.spread;
        leaves.push({
          x: c.x + (rng() - 0.5) * 26, y: c.y + rng() * 34,
          angle: ang, len: 42 + rng() * 32, width: 7 + rng() * 4.5,
          bend: (rng() - 0.5) * 0.32, alpha: 0.55 + rng() * 0.28,
          color: rng() < 0.5 ? '#1c221f' : '#283029', phase: rng() * TAU,
        });
      }
    }
    this.foreground = leaves;
  }

  _drawForegroundLeaves(ctx, time) {
    for (const lf of this.foreground) {
      const ang = lf.angle + Math.sin(time * 1.15 + lf.phase) * 0.07 + Math.sin(time * 2.3 + lf.phase * 1.6) * 0.025;
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(ang);
      ctx.globalAlpha = lf.alpha;
      ctx.fillStyle = lf.color;
      const L = lf.len, wd = lf.width, bend = lf.bend;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(L * 0.45, -wd + bend * L, L, bend * L * 1.4);
      ctx.quadraticCurveTo(L * 0.5, wd * 0.6 + bend * L * 0.6, 0, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(239,232,218,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L * 0.08, 0);
      ctx.quadraticCurveTo(L * 0.5, bend * L * 0.5, L * 0.9, bend * L * 1.25);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ————————————————— 飘叶、微尘、飞鸟 —————————————————
  _generateAmbient(view) {
    const W = view.w;
    const rng = mulberry32(31415);
    const colors = ['#59614f', '#6f7560', '#7d836b', '#4a5147', '#8b8a70', '#a8483a', '#6b5e48'];
    this.ambientLeaves = [];
    for (let i = 0; i < 18; i++) {
      const front = i < 6;
      this.ambientLeaves.push({
        x: rng() * (W + 80) - 40, y: rng() * 640,
        vx: 12 + rng() * 26, vy: 16 + rng() * 26,
        size: front ? 10 + rng() * 7 : 7 + rng() * 6,
        color: colors[Math.floor(rng() * colors.length)],
        alpha: front ? 0.58 + rng() * 0.25 : 0.42 + rng() * 0.28,
        rot: rng() * TAU, vr: (rng() - 0.5) * 1.2,
        phase: rng() * TAU, front, layer: front ? 'front' : 'back',
      });
    }
    this.motes = [];
    for (let i = 0; i < 22; i++) {
      this.motes.push({
        x: rng() * W, y: 70 + rng() * 520, vx: 3 + rng() * 10, vy: -5 + rng() * 10,
        size: 0.7 + rng() * 1.7, alpha: 0.12 + rng() * 0.22, phase: rng() * TAU,
        color: rng() < 0.6 ? '#fff7e8' : '#4a443c',
      });
    }
    this.birds = [];
    for (let i = 0; i < 3; i++) {
      this.birds.push({
        x: W * (0.18 + rng() * 0.55), y: 118 + rng() * 100,
        speed: 9 + rng() * 9, phase: rng() * TAU, size: 5 + rng() * 3, alpha: 0.28 + rng() * 0.14,
      });
    }
  }

  updateAmbient(dt, time) {
    if (!this.view || dt <= 0) return;
    const W = this.view.w;
    const gust = Math.pow(Math.max(0, Math.sin(time * 0.27 + 0.5)), 4);
    for (const lf of this.ambientLeaves) {
      lf.x += (lf.vx + gust * 38 + Math.sin(time * 1.3 + lf.phase) * 16) * dt;
      lf.y += (lf.vy + Math.sin(time * 2.1 + lf.phase) * 9) * dt;
      lf.rot += lf.vr * dt * (0.6 + gust);
      if (lf.y > this.groundY + 42 || lf.x > W + 50) {
        lf.x = rand(-70, W * 0.72);
        lf.y = rand(-70, -8);
        lf.vx = 12 + Math.random() * 26;
        lf.vy = 16 + Math.random() * 26;
      }
    }
    for (const m of this.motes) {
      m.x += (m.vx + Math.sin(time * 0.6 + m.phase) * 8) * dt;
      m.y += (m.vy + Math.cos(time * 0.5 + m.phase) * 6) * dt;
      if (m.x > W + 10) m.x = -10;
      if (m.x < -10) m.x = W + 10;
      if (m.y > 660) m.y = 70;
      if (m.y < 60) m.y = 650;
    }
    for (const b of this.birds) {
      b.x += b.speed * dt;
      b.y += Math.sin(time * 0.5 + b.phase) * 4 * dt;
      if (b.x > W + 40) { b.x = -40; b.y = 110 + Math.random() * 110; }
    }
  }

  // ————————————————— 墨迹 —————————————————
  addStain(x, y, opts = {}) {
    const seed = opts.seed ?? Math.floor(Math.random() * 1e9);
    const rng = mulberry32(seed);
    const scale = opts.scale ?? 1;
    const redRatio = opts.redRatio ?? 0.5;
    const gy = y ?? (this.groundY + 16 + rng() * 16);
    const blobs = [];
    const streaks = [];
    const inkCols = ['27,27,30', '36,36,40', '20,20,22'];
    const redCols = ['168,40,31', '184,50,39', '140,32,25'];

    // 外圈淡墨晕
    blobs.push({
      dx: (rng() - 0.5) * 10 * scale, dy: (rng() - 0.5) * 6 * scale,
      rx: (28 + rng() * 14) * scale, ry: (20 + rng() * 8) * scale,
      rot: rng() * TAU, color: rng() < redRatio ? redCols[0] : inkCols[0], alpha: 0.14,
    });
    const nMain = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < nMain; i++) {
      const red = rng() < redRatio;
      blobs.push({
        dx: (rng() * 2 - 1) * 26 * scale, dy: (rng() * 2 - 1) * 10 * scale,
        rx: (8 + rng() * 15) * scale, ry: (6 + rng() * 10) * scale,
        rot: rng() * TAU, color: red ? redCols[Math.floor(rng() * redCols.length)] : inkCols[Math.floor(rng() * inkCols.length)],
        alpha: 0.34 + rng() * 0.34,
      });
    }
    const nSat = 12 + Math.floor(rng() * 10);
    for (let i = 0; i < nSat; i++) {
      const ang = rng() * TAU;
      const d = (20 + Math.pow(rng(), 1.45) * 95) * scale;
      const red = rng() < redRatio;
      const r = (1.3 + rng() * 4.4) * scale * (1 - Math.min(0.6, d / (180 * scale)));
      blobs.push({
        dx: Math.cos(ang) * d, dy: Math.sin(ang) * d * 0.42,
        rx: r, ry: r * (0.65 + rng() * 0.4), rot: rng() * TAU,
        color: red ? redCols[Math.floor(rng() * redCols.length)] : inkCols[Math.floor(rng() * inkCols.length)],
        alpha: 0.42 + rng() * 0.4,
      });
    }
    const nStreak = 4 + Math.floor(rng() * 4);
    for (let i = 0; i < nStreak; i++) {
      const baseAng = (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.8;
      const red = rng() < redRatio;
      streaks.push({
        x: (rng() * 2 - 1) * 14 * scale, y: (rng() * 2 - 1) * 6 * scale,
        len: (22 + rng() * 54) * scale, width: (1.4 + rng() * 3.2) * scale,
        angle: baseAng, color: red ? redCols[0] : inkCols[0], alpha: 0.4 + rng() * 0.3,
      });
    }
    this.stains.push({ x, y: gy, blobs, streaks });
    if (this.stains.length > 36) this.stains.shift();
  }

  _drawStains(ctx) {
    for (const st of this.stains) {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.scale(1, 0.42);
      ctx.lineCap = 'round';
      for (const s of st.streaks) {
        ctx.strokeStyle = `rgba(${s.color},${s.alpha})`;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + Math.cos(s.angle) * s.len, s.y + Math.sin(s.angle) * s.len);
        ctx.stroke();
      }
      for (const b of st.blobs) {
        ctx.fillStyle = `rgba(${b.color},${b.alpha})`;
        ctx.beginPath();
        ctx.ellipse(b.dx, b.dy, b.rx, b.ry, b.rot, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ————————————————— 分层绘制 —————————————————
  drawBack(ctx, view, time) {
    const W = view.w;
    if (this.bg) ctx.drawImage(this.bg, 0, 0, W, 720);

    // 飞鸟
    ctx.save();
    ctx.strokeStyle = 'rgba(38,42,40,0.55)';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    for (const b of this.birds) {
      ctx.globalAlpha = b.alpha;
      const flap = Math.sin(time * 2.2 + b.phase) * b.size * 0.38;
      ctx.beginPath();
      ctx.moveTo(b.x - b.size, b.y - flap);
      ctx.quadraticCurveTo(b.x - b.size * 0.35, b.y - b.size * 0.2, b.x, b.y);
      ctx.quadraticCurveTo(b.x + b.size * 0.35, b.y - b.size * 0.2, b.x + b.size, b.y - flap);
      ctx.stroke();
    }
    ctx.restore();

    // 流动山岚
    if (this.mistBlob) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const span = W + 700;
        const x = ((time * (5 + i * 1.6) + i * span * 0.3) % span) - 320;
        const y = 296 + i * 38 + Math.sin(time * 0.22 + i * 1.4) * 9;
        const w = 500 + i * 50;
        ctx.globalAlpha = 0.5 - i * 0.07;
        ctx.drawImage(this.mistBlob, x - w / 2, y - 70, w, 140);
      }
      ctx.restore();
    }

    // 竹影、远竹、中景竹
    this._drawBamboo(ctx, time, ['shadow']);
    this._drawBamboo(ctx, time, ['far']);
    this._drawBamboo(ctx, time, ['mid']);
  }

  drawGround(ctx, view, time) {
    const W = view.w;
    if (this.ground) ctx.drawImage(this.ground, 0, 0, W, 720);
    this._drawBamboo(ctx, time, ['near']);
    this._drawStains(ctx);
  }

  drawFront(ctx, view, time) {
    // 后层微尘
    ctx.save();
    for (const m of this.motes) {
      if (m.y > 420 && m.size > 1.5) continue;
      ctx.globalAlpha = m.alpha * (0.7 + 0.3 * Math.sin(time * 1.2 + m.phase));
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // 后层飘叶
    this._drawAmbientLeaves(ctx, time, 'back');
    // 前景框景枝叶
    this._drawForegroundLeaves(ctx, time);
    // 前层飘叶与微尘
    this._drawAmbientLeaves(ctx, time, 'front');
    ctx.save();
    for (const m of this.motes) {
      if (!(m.y > 420 && m.size > 1.5)) continue;
      ctx.globalAlpha = m.alpha * (0.7 + 0.3 * Math.sin(time * 1.2 + m.phase));
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawAmbientLeaves(ctx, time, layer) {
    for (const lf of this.ambientLeaves) {
      if (lf.layer !== layer) continue;
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot + Math.sin(time * 1.8 + lf.phase) * 0.6);
      ctx.globalAlpha = lf.alpha;
      ctx.fillStyle = lf.color;
      const s = lf.size;
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(-s * 0.15, -s * 0.52, s, 0);
      ctx.quadraticCurveTo(-s * 0.15, s * 0.42, -s, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(239,232,218,0.2)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, 0);
      ctx.lineTo(s * 0.8, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
}
