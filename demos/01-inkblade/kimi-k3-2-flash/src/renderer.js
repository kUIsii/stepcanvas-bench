import { INK, PAPER, VERMILION, GROUND_Y, BASE_H, mulberry32, fbm, valueNoise, clamp, lerp, FONT_BRUSH, FONT_SERIF } from './config.js';

const WORLD_X0 = -400;
const WORLD_W = 2800; // 覆盖世界 x ∈ [-400, 2400]

function brushPoly(ctx, pts, w0, w1, color, alpha = 1, wMid = null) {
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  if (pts.length === 2) {
    const ax = pts[0][0], ay = pts[0][1], bx = pts[1][0], by = pts[1][1];
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5;
    const wa = w0 * 0.5, wb = w1 * 0.5;
    const wm = (wMid !== null ? wMid : (w0 + w1) * 0.5) * 0.5;
    ctx.moveTo(ax - nx * wa, ay - ny * wa);
    ctx.lineTo(mx - nx * wm, my - ny * wm);
    ctx.lineTo(bx - nx * wb, by - ny * wb);
    ctx.lineTo(bx + nx * wb, by + ny * wb);
    ctx.lineTo(mx + nx * wm, my + ny * wm);
    ctx.lineTo(ax + nx * wa, ay + ny * wa);
  } else {
    // 中点二次插值平滑带
    const n = pts.length;
    const smooth = [pts[0]];
    for (let i = 1; i < n - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const m1 = [(p0[0] * 2 + p1[0]) / 3, (p0[1] * 2 + p1[1]) / 3];
      smooth.push(m1);
    }
    smooth.push(pts[n - 1]);
    const left = [], right = [];
    const m = smooth.length;
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1);
      const w = (wMid !== null && t < 0.5 ? lerp(w0, wMid, t * 2) : wMid !== null ? lerp(wMid, w1, (t - 0.5) * 2) : lerp(w0, w1, t)) * 0.5;
      const a = smooth[Math.max(0, i - 1)], b = smooth[Math.min(m - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l;
      left.push([smooth[i][0] - nx * w, smooth[i][1] - ny * w]);
      right.push([smooth[i][0] + nx * w, smooth[i][1] + ny * w]);
    }
    ctx.moveTo(left[0][0], left[0][1]);
    for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  }
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = prevAlpha;
}

function polyFill(ctx, pts, fill, stroke = null, lineWidth = 2) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.lineJoin = 'round'; ctx.stroke(); }
}

// 不触碰 transform / save 的细竹叶（宽高比约 0.14，修长如剑）
function leafFast(ctx, x, y, len, angle, color, alpha = 0.6) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const tx = x + c * len, ty = y + s * len;
  const mx = x + c * len * 0.46, my = y + s * len * 0.46;
  const nx = -s, ny = c;
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(mx + nx * len * 0.16, my + ny * len * 0.16, tx, ty);
  ctx.quadraticCurveTo(mx - nx * len * 0.12, my - ny * len * 0.12, x, y);
  ctx.fill();
  ctx.globalAlpha = prevA;
}

function drawStarGlint(ctx, x, y, size, color, alpha = 1, rot = 0.2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? size : size * 0.14;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export class InkRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1;
    this.cssW = 1280;
    this.cssH = 720;
    this.scale = 1;
    this.viewW = 1280;
    this.time = 0;
    this.levelCaches = new Map();
    this.paperCanvas = this.makePaperCanvas();
    this.bambooSprites = [0, 1, 2, 3].map((i) => this.makeBambooSprite(i));
    this.pineSprite = this.makePineSprite();
    this.mistSprite = this.makeMistSprite();
    this.vignetteCanvas = null;
    this.leaves = [];
    this.motes = [];
    this.birds = [];
    this.initAmbient();
    this.resize();
  }

  makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  makePaperCanvas() {
    const c = this.makeCanvas(640, 640);
    const g = c.getContext('2d');
    const rng = mulberry32(202604);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, 640, 640);
    const img = g.getImageData(0, 0, 640, 640);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rng() - 0.5) * 11;
      const warm = rng() < 0.025 ? -7 : 0;
      d[i] = clamp(d[i] + n + warm, 0, 255);
      d[i + 1] = clamp(d[i + 1] + n * 0.95 + warm, 0, 255);
      d[i + 2] = clamp(d[i + 2] + n * 0.85 + warm * 0.8, 0, 255);
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 1400; i++) {
      const x = rng() * 640, y = rng() * 640;
      const len = 5 + rng() * 26, a = rng() * Math.PI * 2;
      g.strokeStyle = rng() < 0.5 ? `rgba(105,90,68,${0.018 + rng() * 0.03})` : `rgba(255,251,240,${0.05 + rng() * 0.08})`;
      g.lineWidth = 0.5 + rng() * 0.5;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + 0.4) * len * 0.5, y + Math.sin(a + 0.4) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
    for (let i = 0; i < 28; i++) {
      const x = rng() * 640, y = rng() * 640, r = 40 + rng() * 120;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(145,125,92,${0.012 + rng() * 0.018})`);
      grad.addColorStop(1, 'rgba(145,125,92,0)');
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    return c;
  }

  makeMistSprite() {
    const c = this.makeCanvas(360, 150);
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(180, 75, 6, 180, 75, 178);
    grad.addColorStop(0, 'rgba(240,233,220,0.92)');
    grad.addColorStop(0.45, 'rgba(240,233,220,0.62)');
    grad.addColorStop(0.78, 'rgba(240,233,220,0.22)');
    grad.addColorStop(1, 'rgba(240,233,220,0)');
    g.save();
    g.translate(180, 75);
    g.scale(1, 75 / 178);
    g.translate(-180, -75);
    g.fillStyle = grad;
    g.fillRect(0, 0, 360, 360);
    g.restore();
    return c;
  }

  makeVignette() {
    const w = Math.max(2, Math.round(this.viewW));
    const c = this.makeCanvas(w, BASE_H);
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(w * 0.5, 340, Math.min(w, 1280) * 0.32, w * 0.5, 360, Math.max(w, 1280) * 0.72);
    grad.addColorStop(0, 'rgba(80,68,50,0)');
    grad.addColorStop(0.75, 'rgba(80,68,50,0.06)');
    grad.addColorStop(1, 'rgba(72,60,44,0.21)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, BASE_H);
    // 上沿淡墨染
    const top = g.createLinearGradient(0, 0, 0, 90);
    top.addColorStop(0, 'rgba(110,98,80,0.08)');
    top.addColorStop(1, 'rgba(110,98,80,0)');
    g.fillStyle = top;
    g.fillRect(0, 0, w, 90);
    this.vignetteCanvas = c;
  }

  resize() {
    // 0.8 内部像素倍率：柔化墨缘更接近宣纸洇染，并大幅降低软光栅填充开销
    this.dpr = Math.min(window.devicePixelRatio || 1, 2) * 0.8;
    this.cssW = window.innerWidth || 1280;
    this.cssH = window.innerHeight || 720;
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.scale = this.cssH / BASE_H;
    this.viewW = this.cssW / this.scale;
    this.makeVignette();
  }

  initAmbient() {
    const rng = mulberry32(66321);
    for (let i = 0; i < 24; i++) {
      this.leaves.push({
        x: rng() * 1650 - 200, y: rng() * 760 - 40,
        z: 0.4 + rng() * 0.8, phase: rng() * Math.PI * 2, spin: rng() * Math.PI * 2,
        speed: 22 + rng() * 30, size: 15 + rng() * 13, tone: rng(),
      });
    }
    for (let i = 0; i < 36; i++) {
      this.motes.push({ x: rng() * 1600 - 150, y: 80 + rng() * 480, r: 0.8 + rng() * 1.3, phase: rng() * 6.28, speed: 7 + rng() * 12 });
    }
    this.birds = [
      { x: 480, y: 126, s: 0.85, v: 12, phase: 0 },
      { x: 512, y: 113, s: 0.66, v: 12, phase: 1.4 },
      { x: 456, y: 145, s: 0.6, v: 12, phase: 2.6 },
    ];
  }

  // 竹簇贴图：4 种株型，预绘竹节、细枝与「介」字簇叶
  makeBambooSprite(variant) {
    const c = this.makeCanvas(320, 640);
    const ctx = c.getContext('2d');
    const rng = mulberry32(9100 + variant * 131);
    const baseX = 160, baseY = 628;
    const stalkCount = 4 + (variant % 2);
    const stalks = [];
    for (let s = 0; s < stalkCount; s++) {
      stalks.push({
        ox: (s - (stalkCount - 1) * 0.5) * (24 + rng() * 10) + (rng() - 0.5) * 10,
        h: 390 + rng() * 185,
        lean: (rng() - 0.5) * 58 + (s - 2) * 5,
        w: 7 + rng() * 4,
        segs: 8 + Math.floor(rng() * 4),
        tone: rng(),
      });
    }
    stalks.sort((a, b) => b.tone - a.tone);

    const drawLeafCluster = (bx, by, dir, scale) => {
      // 小枝
      const tipX = bx + dir * (28 + rng() * 16) * scale;
      const tipY = by - (15 + rng() * 14) * scale;
      ctx.strokeStyle = 'rgba(43,44,40,0.78)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + dir * 18 * scale, by - 14 * scale, tipX, tipY);
      ctx.stroke();
      // 「个」「介」字簇生叶片，从枝尖扇形散出
      const count = 5 + Math.floor(rng() * 2);
      for (let k = 0; k < count; k++) {
        const spread = (k - (count - 1) * 0.5) * 0.34;
        const baseAng = dir > 0 ? (0.35 + spread * 1.15) : (Math.PI - 0.35 - spread * 1.15);
        const len = (26 + rng() * 15) * scale * (k === 2 ? 1.15 : 1);
        leafFast(ctx, tipX + (rng() - 0.5) * 4, tipY + (rng() - 0.5) * 4, len, baseAng, rng() < 0.7 ? '#2d2e2a' : '#44453f', 0.92);
      }
      // 二次侧枝小叶
      const midX = (bx + tipX) * 0.5, midY = (by + tipY) * 0.5;
      for (let k = 0; k < 2; k++) {
        leafFast(ctx, midX, midY, (22 + rng() * 9) * scale, (dir > 0 ? 0.65 : Math.PI - 0.65) + (k ? 0.45 : -0.35), '#353632', 0.86);
      }
    };

    for (const st of stalks) {
      const pts = [];
      for (let i = 0; i <= st.segs; i++) {
        const t = i / st.segs;
        pts.push([baseX + st.ox + st.lean * t * t + Math.sin(t * 3 + st.tone * 5) * 5, baseY - t * st.h, t]);
      }
      const dark = st.tone > 0.5 ? '#31322e' : '#3d3e39';
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const w0 = st.w * (1 - a[2] * 0.68), w1 = st.w * (1 - b[2] * 0.68);
        brushPoly(ctx, [[a[0], a[1]], [b[0], b[1]]], w0, w1, dark, 1);
        // 竹节墨线与白粉霜线
        ctx.strokeStyle = 'rgba(24,24,23,0.9)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(b[0] - w1 * 0.7, b[1] - 1);
        ctx.quadraticCurveTo(b[0], b[1] + 1.8, b[0] + w1 * 0.7, b[1] - 1);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(239,232,218,0.5)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(b[0] - w1 * 0.48, b[1] + 2.2);
        ctx.lineTo(b[0] + w1 * 0.48, b[1] + 2.2);
        ctx.stroke();
        // 干笔竹身高光
        ctx.strokeStyle = 'rgba(239,232,218,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a[0] - w0 * 0.22, a[1] - 3);
        ctx.lineTo(b[0] - w1 * 0.22, b[1] + 4);
        ctx.stroke();

        if (i >= 2 && (i + variant) % 2 === 0) {
          const side = i % 4 === 0 ? 1 : -1;
          drawLeafCluster(b[0], b[1], side, 0.85 + (1 - b[2]) * 0.35);
          if (i >= st.segs - 3) drawLeafCluster(b[0], b[1] + 4, -side, 0.72);
        }
      }
      // 竹梢细叶
      const top = pts[pts.length - 1];
      drawLeafCluster(top[0], top[1] + 12, 1, 0.8);
      drawLeafCluster(top[0], top[1] + 22, -1, 0.75);
    }
    return c;
  }

  makePineSprite() {
    const c = this.makeCanvas(420, 320);
    const ctx = c.getContext('2d');
    const rng = mulberry32(7781);
    // 悬崖古松：苍劲扭曲枝干 + 扇形松针团
    brushPoly(ctx, [[12, 280], [80, 232], [118, 162], [205, 132], [300, 96]], 24, 7, '#2d2c29', 1, 19);
    brushPoly(ctx, [[104, 182], [156, 190], [224, 178]], 12, 4, '#2d2c29', 1);
    brushPoly(ctx, [[188, 138], [230, 74], [290, 52]], 10, 3, '#2d2c29', 1);
    ctx.strokeStyle = 'rgba(239,232,218,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(28, 272); ctx.quadraticCurveTo(95, 214, 124, 164); ctx.quadraticCurveTo(190, 140, 280, 104);
    ctx.stroke();

    const needlePad = (cx, cy, r) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(38,39,36,0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < 34; i++) {
        const a = -Math.PI * 0.95 + (i / 33) * Math.PI * 0.9 + (rng() - 0.5) * 0.12;
        const rr = r * (0.72 + rng() * 0.34);
        ctx.moveTo(cx, cy + 4);
        ctx.lineTo(cx + Math.cos(a) * rr * 1.25, cy + Math.sin(a) * rr * 0.62);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(45,46,42,0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 2, r * 1.1, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    needlePad(212, 174, 44);
    needlePad(294, 92, 52);
    needlePad(156, 130, 40);
    needlePad(252, 74, 38);
    needlePad(336, 106, 36);
    return c;
  }

  getLevelCache(index) {
    if (this.levelCaches.has(index)) return this.levelCaches.get(index);
    const seed = 101 + index * 977;
    const far = this.makeMountainLayer(seed + 1, index === 2 ? 445 : 428, index === 2 ? 330 : 230, '#5c5b56', index === 2 ? 0.2 : 0.15, 9, 2.0);
    const mid = this.makeMountainLayer(seed + 29, index === 2 ? 488 : 484, index === 2 ? 265 : 170, '#4e4d49', 0.2, 11, 1.7);
    const near = this.makeMountainLayer(seed + 61, 548, index === 2 ? 160 : 100, '#3f3e3a', 0.16, 13, 1.45);

    // 第一层预合成：宣纸 + 天光 + 三层远山 + 烘干的云雾（每帧只贴 1 次不透明底图）
    const bgSky = this.makeCanvas(WORLD_W, BASE_H);
    const s = bgSky.getContext('2d');
    for (let x = 0; x < WORLD_W; x += 640) {
      for (let y = 0; y < BASE_H; y += 640) s.drawImage(this.paperCanvas, x, y);
    }
    const skyGrad = s.createLinearGradient(0, 0, 0, 560);
    skyGrad.addColorStop(0, 'rgba(172,163,146,0.2)');
    skyGrad.addColorStop(0.55, 'rgba(239,232,218,0.04)');
    skyGrad.addColorStop(1, 'rgba(155,146,130,0.12)');
    s.fillStyle = skyGrad;
    s.fillRect(0, 0, WORLD_W, 560);
    // 淡朱砂日轮
    const sunX = index === 2 ? 820 : 940;
    s.fillStyle = index === 2 ? 'rgba(184,50,39,0.11)' : 'rgba(184,50,39,0.13)';
    s.beginPath();
    s.arc(sunX, index === 2 ? 150 : 168, index === 2 ? 44 : 58, 0, Math.PI * 2);
    s.fill();

    s.drawImage(far, 0, 0);
    this.bakedMist(s, 380, 115, 0.78);
    // 远景淡竹影烘在院墙之后的山雾里
    if (index !== 2) {
      s.save();
      s.translate(400, 0);
      const rng = mulberry32(seed + 77);
      for (let i = 0; i < 32; i++) {
        const bx = -100 + rng() * 1520;
        const bh = 180 + rng() * 200;
        s.strokeStyle = `rgba(52,53,48,${0.08 + rng() * 0.07})`;
        s.lineWidth = 2 + rng() * 2.5;
        s.beginPath();
        s.moveTo(bx, 512);
        s.lineTo(bx + (rng() - 0.5) * 40, 512 - bh);
        s.stroke();
      }
      s.restore();
    }
    s.drawImage(mid, 0, 0);
    this.bakedMist(s, 448, 96, 0.68);
    s.drawImage(near, 0, 0);
    this.bakedMist(s, 518, 90, 0.72);

    const bgArch = this.makeArchitecture(index, seed + 120);
    const bgGround = this.makeGround(index, seed + 240);

    // 合成唯一一张不透明手卷底图（远山 + 院墙月门 + 石阶地面），贴图批仅一张大图
    s.drawImage(bgArch, 0, 0);
    s.drawImage(bgGround, 0, 0);
    // 烘入纸边淡墨晕染（屏幕感由宽画幅覆盖，无需每帧全屏 vignette 混合）
    const edgeL = s.createLinearGradient(0, 0, 320, 0);
    edgeL.addColorStop(0, 'rgba(96,82,62,0.16)');
    edgeL.addColorStop(1, 'rgba(96,82,62,0)');
    s.fillStyle = edgeL;
    s.fillRect(0, 0, 320, BASE_H);
    const edgeR = s.createLinearGradient(WORLD_W, 0, WORLD_W - 320, 0);
    edgeR.addColorStop(0, 'rgba(96,82,62,0.16)');
    edgeR.addColorStop(1, 'rgba(96,82,62,0)');
    s.fillStyle = edgeR;
    s.fillRect(WORLD_W - 320, 0, 320, BASE_H);
    const bottomShade = s.createLinearGradient(0, 610, 0, BASE_H);
    bottomShade.addColorStop(0, 'rgba(62,54,44,0)');
    bottomShade.addColorStop(1, index === 2 ? 'rgba(27,27,30,0.25)' : 'rgba(62,54,44,0.12)');
    s.fillStyle = bottomShade;
    s.fillRect(0, 610, WORLD_W, BASE_H - 610);

    // 竹簇摆位（给标题与战斗中心留出干净留白，两侧成簇框景）
    const bamboos = [];
    if (index === 0) {
      bamboos.push({ x: -42, y: 560, scale: 0.94, variant: 2, alpha: 0.76, phase: 0.4, depth: 1.04 });
      bamboos.push({ x: 1188, y: 558, scale: 1.0, variant: 0, alpha: 0.88, phase: 0.7, depth: 1.0 });
      bamboos.push({ x: 1256, y: 564, scale: 1.08, variant: 3, alpha: 0.9, phase: 2.5, depth: 1.03 });
    } else if (index === 1) {
      bamboos.push({ x: 6, y: 556, scale: 0.94, variant: 3, alpha: 0.46, phase: 0.8, depth: 0.98 });
      bamboos.push({ x: 1224, y: 558, scale: 1.05, variant: 1, alpha: 0.56, phase: 2.1, depth: 1.02 });
    }

    const cache = { bgFull: bgSky, bamboos };
    this.levelCaches.set(index, cache);
    return cache;
  }

  bakedMist(ctx, y, h, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(0, y - h * 0.5, 0, y + h * 0.5);
    g.addColorStop(0, 'rgba(239,232,218,0)');
    g.addColorStop(0.5, 'rgba(239,232,218,0.9)');
    g.addColorStop(1, 'rgba(239,232,218,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - h * 0.5, WORLD_W, h);
    ctx.restore();
  }

  makeMountainLayer(seed, baseY, peakH, color, topAlpha, peaks, sharpness) {
    const c = this.makeCanvas(WORLD_W, BASE_H);
    const ctx = c.getContext('2d');
    ctx.translate(-WORLD_X0, 0); // 之后均用世界 x
    const rng = mulberry32(seed);
    const r = parseInt(color.slice(1, 3), 16), g = parseInt(color.slice(3, 5), 16), b = parseInt(color.slice(5, 7), 16);
    const peakList = [];
    for (let i = 0; i < peaks; i++) {
      peakList.push({
        x: WORLD_X0 + (i + 0.25 + rng() * 0.5) * (WORLD_W / peaks),
        h: peakH * (0.36 + rng() * 0.8),
        w: 90 + rng() * (peakH * 0.72),
        shoulder: 0.6 + rng() * 0.9,
      });
    }
    const ridge = [];
    for (let x = WORLD_X0; x <= WORLD_X0 + WORLD_W; x += 12) {
      let h = 0;
      for (const p of peakList) {
        const dx = Math.abs((x - p.x) / p.w);
        if (dx < 2.4) {
          // 圆浑峰顶 + 凹坡 + 山肩转折（非直线三角）
          const v = p.h * Math.exp(-Math.pow(dx * 1.15, p.shoulder * 1.55));
          h = Math.max(h, v);
        }
      }
      const detail = (fbm(x * 0.011, seed, 4) - 0.45) * 52 + (valueNoise(x * 0.075, seed + 5) - 0.5) * 11;
      ridge.push([x, baseY - Math.max(4, h + detail)]);
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(WORLD_X0, BASE_H);
    for (const p of ridge) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(WORLD_X0 + WORLD_W, BASE_H);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, baseY - peakH, 0, baseY + 40);
    grad.addColorStop(0, `rgba(${r},${g},${b},${topAlpha})`);
    grad.addColorStop(0.55, `rgba(${r},${g},${b},${topAlpha * 0.82})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0.03)`);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();

    // 披麻皴短笔触：沿山体自然下垂，不横跨山谷避免网格感
    for (let i = 2; i < ridge.length - 2; i++) {
      const [x, y] = ridge[i];
      const slope = (ridge[i + 1][1] - ridge[i - 1][1]) / 24;
      const strokes = 2;
      for (let k = 0; k < strokes; k++) {
        const ox = (rng() - 0.5) * 10;
        const len = 16 + rng() * 48;
        ctx.strokeStyle = `rgba(${r},${g},${b},${0.06 + rng() * 0.09})`;
        ctx.lineWidth = 0.8 + rng() * 1.3;
        ctx.beginPath();
        ctx.moveTo(x + ox, y + 3);
        ctx.quadraticCurveTo(x + ox - slope * 8, y + len * 0.45, x + ox - slope * 14, y + len);
        ctx.stroke();
      }
      // 米点苔痕
      if (rng() < 0.3) {
        ctx.fillStyle = `rgba(${r},${g},${b},${0.12 + rng() * 0.14})`;
        for (let d = 0; d < 5; d++) {
          ctx.beginPath();
          ctx.ellipse(x + (rng() - 0.5) * 22, y + 2 + rng() * 16, 1.1 + rng() * 1.6, 0.9 + rng(), 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // 断续山脊干笔线
    ctx.strokeStyle = `rgba(${r},${g},${b},${topAlpha * 1.1})`;
    ctx.lineCap = 'round';
    for (let i = 0; i < ridge.length - 4; i += 2) {
      if (rng() < 0.32) continue;
      ctx.lineWidth = 0.7 + rng() * 0.9;
      ctx.beginPath();
      ctx.moveTo(ridge[i][0], ridge[i][1]);
      ctx.quadraticCurveTo(ridge[i + 2][0], ridge[i + 2][1] - 1, ridge[i + 3][0], ridge[i + 3][1]);
      ctx.stroke();
    }
    ctx.restore();
    return c;
  }

  makeArchitecture(index, seed) {
    const c = this.makeCanvas(WORLD_W, BASE_H);
    const ctx = c.getContext('2d');
    ctx.translate(-WORLD_X0, 0); // 纯世界坐标绘制！
    const rng = mulberry32(seed);

    const drawPavilionCorner = (cx, flip) => {
      ctx.save();
      ctx.translate(cx, 0);
      ctx.scale(flip, 1);
      ctx.fillStyle = 'rgba(34,33,30,0.82)';
      ctx.beginPath();
      ctx.moveTo(-210, 368);
      ctx.quadraticCurveTo(-80, 374, 36, 344);
      ctx.quadraticCurveTo(98, 326, 136, 296);
      ctx.quadraticCurveTo(126, 332, 114, 356);
      ctx.lineTo(116, 378);
      ctx.quadraticCurveTo(-46, 396, -210, 388);
      ctx.closePath();
      ctx.fill();
      // 瓦垄线
      ctx.strokeStyle = 'rgba(239,232,218,0.12)';
      ctx.lineWidth = 1.2;
      for (let i = -4; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 24, 352 - i * 2);
        ctx.lineTo(i * 24 + 12, 382);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(44,41,37,0.5)';
      ctx.fillRect(-142, 386, 11, 162);
      ctx.fillRect(72, 376, 12, 172);
      ctx.fillStyle = 'rgba(35,33,31,0.56)';
      ctx.fillRect(-152, 384, 252, 9);
      ctx.restore();
    };

    const drawRoofBand = (x0, x1, y) => {
      ctx.save();
      ctx.fillStyle = 'rgba(36,35,32,0.84)';
      ctx.beginPath();
      ctx.moveTo(x0 - 28, y - 12);
      ctx.quadraticCurveTo(x0 + 12, y + 2, x0 + 34, y + 4);
      ctx.lineTo(x1 - 34, y + 4);
      ctx.quadraticCurveTo(x1 - 12, y + 2, x1 + 28, y - 12);
      ctx.lineTo(x1 + 8, y + 14);
      ctx.lineTo(x0 - 8, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(18,18,18,0.5)';
      ctx.lineWidth = 1;
      for (let x = x0; x < x1; x += 12) {
        ctx.beginPath();
        ctx.arc(x, y + 5, 6, 0, Math.PI);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(239,232,218,0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y + 1);
      ctx.lineTo(x1, y + 1);
      ctx.stroke();
      ctx.restore();
    };

    if (index === 1) {
      // 第二关：雾隐山道鸟居与石灯笼，不用白墙庭院，拉开场景层次
      ctx.save();
      ctx.fillStyle = 'rgba(58,56,52,0.36)';
      ctx.strokeStyle = 'rgba(35,34,31,0.28)';
      ctx.lineWidth = 2;
      // 立柱
      polyFill(ctx, [[336, 548], [362, 548], [367, 324], [341, 324]], '#4a4843');
      polyFill(ctx, [[938, 548], [964, 548], [959, 324], [933, 324]], '#4a4843');
      // 柱础
      ctx.fillStyle = 'rgba(48,46,42,0.42)';
      ctx.fillRect(328, 536, 42, 14);
      ctx.fillRect(930, 536, 42, 14);
      // 上笠木（两端微翘的弧形横梁）
      ctx.fillStyle = 'rgba(45,43,40,0.42)';
      ctx.beginPath();
      ctx.moveTo(282, 320);
      ctx.quadraticCurveTo(650, 302, 1018, 320);
      ctx.lineTo(1008, 338);
      ctx.quadraticCurveTo(650, 322, 292, 338);
      ctx.closePath();
      ctx.fill();
      // 贯木与额束
      ctx.fillStyle = 'rgba(52,50,46,0.32)';
      ctx.fillRect(310, 366, 680, 11);
      ctx.fillRect(636, 330, 28, 38);
      // 褪色的纸垂（随风微垂的白色剪影）
      for (const px of [430, 545, 755, 870]) {
        polyFill(ctx, [[px - 5, 377], [px + 5, 377], [px + 9, 402], [px + 2, 398], [px + 6, 418], [px - 5, 410]], 'rgba(236,229,214,0.42)');
      }
      ctx.restore();
      this.drawStoneLantern(ctx, 256, 548, 1.05, 0.66);
      this.drawStoneLantern(ctx, 1072, 548, 1.08, 0.66);
      this.drawStoneLantern(ctx, 516, 548, 0.84, 0.3);
      this.drawStoneLantern(ctx, 826, 548, 0.86, 0.28);
    } else if (index === 0) {
      const wx0 = 110, wx1 = 1170, wy0 = 422, wh = 128;
      ctx.fillStyle = index === 0 ? 'rgba(242,235,222,0.9)' : 'rgba(228,221,207,0.74)';
      ctx.fillRect(wx0, wy0, wx1 - wx0, wh);
      for (let i = 0; i < 120; i++) {
        const x = wx0 + rng() * (wx1 - wx0), y = wy0 + rng() * wh, rr = 10 + rng() * 40;
        const gr = ctx.createRadialGradient(x, y, 0, x, y, rr);
        gr.addColorStop(0, `rgba(90,84,72,${0.02 + rng() * 0.04})`);
        gr.addColorStop(1, 'rgba(90,84,72,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      ctx.fillStyle = 'rgba(70,66,58,0.12)';
      ctx.fillRect(wx0, wy0 + wh - 22, wx1 - wx0, 22);
      ctx.strokeStyle = 'rgba(60,56,49,0.24)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wx0, wy0 + wh); ctx.lineTo(wx1, wy0 + wh);
      ctx.stroke();

      drawRoofBand(wx0, wx1, 416);

      if (index === 0) {
        // 月门完整圆洞：下沿贴合院墙基线 536，上沿藏于屋檐之下
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath(); ctx.arc(930, 476, 60, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(56,53,48,0.64)';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(930, 476, 63, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(27,27,30,0.34)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(930, 476, 67.5, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(239,232,218,0.5)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(930, 476, 59, 0, Math.PI * 2); ctx.stroke();
        // 墙上朱砂小印「竹」（替代压在斗笠上的横匾）
        ctx.fillStyle = 'rgba(184,50,39,0.86)';
        ctx.fillRect(1044, 454, 22, 22);
        ctx.fillStyle = '#f2e8d6';
        ctx.font = `15px ${FONT_BRUSH}`;
        ctx.textAlign = 'center';
        ctx.fillText('竹', 1055, 471);
      }
      ctx.strokeStyle = 'rgba(40,39,36,0.38)';
      for (let i = 0; i < 70; i++) {
        const x = wx0 + rng() * (wx1 - wx0);
        ctx.lineWidth = 0.8 + rng();
        ctx.beginPath();
        ctx.moveTo(x, 415);
        ctx.lineTo(x + (rng() - 0.5) * 6, 408 - rng() * 9);
        ctx.stroke();
      }

      drawPavilionCorner(-95, 1);
      drawPavilionCorner(1375, -1);
      this.drawStoneLantern(ctx, 322, 548, 1.0, index === 0 ? 0.84 : 0.64);
      this.drawStoneLantern(ctx, 1156, 548, 1.02, index === 0 ? 0.8 : 0.62);
      if (index === 1) this.drawStoneLantern(ctx, 578, 548, 0.88, 0.45);
    } else {
      // 孤峰石碑 + 古松 + 石柱（两侧压景，中间留给剑圣对决）
      ctx.save();
      ctx.translate(1106, 0);
      ctx.fillStyle = 'rgba(58,55,51,0.66)';
      ctx.beginPath();
      ctx.moveTo(-28, 550); ctx.lineTo(-24, 352); ctx.lineTo(-14, 338); ctx.lineTo(20, 342); ctx.lineTo(27, 550);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(35,33,31,0.72)';
      ctx.fillRect(-38, 542, 76, 12);
      ctx.font = `26px ${FONT_BRUSH}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(239,232,218,0.56)';
      ctx.fillText('孤', 1, 398);
      ctx.fillText('峰', 1, 434);
      ctx.fillText('剑', 1, 470);
      ctx.restore();

      // 左侧崖畔古松（整体画进静态层，底部云遮）
      ctx.drawImage(this.pineSprite, 36, 272);
      ctx.fillStyle = 'rgba(44,42,39,0.62)';
      ctx.fillRect(142, 368, 10, 184);
      ctx.fillRect(1152, 364, 11, 188);
      this.drawStoneLantern(ctx, 236, 548, 0.88, 0.55);
    }
    return c;
  }

  drawStoneLantern(ctx, x, y, s, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.globalAlpha = alpha;
    polyFill(ctx, [[-25, 0], [25, 0], [20, -10], [-20, -10]], '#4b4945', '#2a2926', 1.2);
    polyFill(ctx, [[-10, -10], [10, -10], [8, -52], [-8, -52]], '#57544e');
    polyFill(ctx, [[-23, -52], [23, -52], [17, -60], [-17, -60]], '#3b3935');
    ctx.fillStyle = '#3b3935';
    ctx.fillRect(-15, -82, 30, 22);
    ctx.fillStyle = 'rgba(239,232,218,0.9)';
    ctx.fillRect(-8, -78, 16, 14);
    ctx.fillStyle = '#2e2d2a';
    ctx.beginPath();
    ctx.moveTo(-33, -82);
    ctx.quadraticCurveTo(-16, -89, 0, -103);
    ctx.quadraticCurveTo(16, -89, 33, -82);
    ctx.quadraticCurveTo(0, -76, -33, -82);
    ctx.fill();
    ctx.beginPath(); ctx.arc(0, -107, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(239,232,218,0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-5, -50); ctx.lineTo(-5, -14); ctx.stroke();
    ctx.restore();
  }

  makeGround(index, seed) {
    const c = this.makeCanvas(WORLD_W, BASE_H);
    const ctx = c.getContext('2d');
    ctx.translate(-WORLD_X0, 0);
    const rng = mulberry32(seed);

    if (index === 2) {
      // 孤峰石台岩体实心延伸至画底，底部没入云海（不留纸白锯齿空洞）
      const grad = ctx.createLinearGradient(0, 538, 0, 735);
      grad.addColorStop(0, '#9a9285');
      grad.addColorStop(0.1, '#6a655d');
      grad.addColorStop(0.45, '#3d3b39');
      grad.addColorStop(1, '#232226');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(WORLD_X0, 542);
      for (let x = WORLD_X0; x <= WORLD_X0 + WORLD_W; x += 40) {
        ctx.lineTo(x, 541 + (valueNoise(x * 0.03, seed) - 0.5) * 3);
      }
      ctx.lineTo(WORLD_X0 + WORLD_W, 760);
      ctx.lineTo(WORLD_X0, 760);
      ctx.closePath();
      ctx.fill();

      // 石板接缝与崖面斧劈皴、纵向裂隙
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(27,26,28,0.34)';
      for (let i = 0; i < 260; i++) {
        const x = WORLD_X0 + rng() * WORLD_W, y = 548 + rng() * 170;
        ctx.lineWidth = 0.9 + rng() * 1.8;
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x - 8 - rng() * 20, y + 20 + rng() * 42);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(239,232,218,0.13)';
      ctx.lineWidth = 1.2;
      for (let r = 0; r < 3; r++) {
        const yy = 560 + r * 24;
        ctx.beginPath();
        for (let x = WORLD_X0; x <= WORLD_X0 + WORLD_W; x += 90) {
          const off = (r % 2) * 40;
          ctx.moveTo(x + off, yy); ctx.lineTo(x + off + 72, yy + (rng() - 0.5) * 3);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(0, 538, 0, 720);
      grad.addColorStop(0, index === 0 ? '#cbc2b1' : '#bdb5a6');
      grad.addColorStop(0.32, index === 0 ? '#bdb4a3' : '#ada597');
      grad.addColorStop(1, '#8c8579');
      ctx.fillStyle = grad;
      ctx.fillRect(WORLD_X0, 538, WORLD_W, 190);

      const rows = [538, 562, 592, 632, 684, 728];
      for (let r = 0; r < rows.length - 1; r++) {
        const y0 = rows[r], y1 = rows[r + 1];
        const step = 96 + r * 22;
        const offset = (r % 2) * step * 0.47;
        for (let x = WORLD_X0 + offset; x < WORLD_X0 + WORLD_W; x += step) {
          const w = step - 3 + (rng() - 0.5) * 8;
          const skew = (x - 640) * 0.012;
          const fill = `rgba(${rng() < 0.5 ? '239,232,218' : '70,65,57'},${0.03 + rng() * 0.045})`;
          polyFill(ctx, [[x, y0], [x + w, y0], [x + w + skew, y1], [x + skew, y1]], fill, 'rgba(52,49,44,0.2)', 1);
          if (rng() < 0.2) {
            ctx.strokeStyle = 'rgba(48,46,42,0.26)';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(x + w * 0.4, y0 + 4);
            ctx.lineTo(x + w * 0.4 + 5, (y0 + y1) * 0.5);
            ctx.lineTo(x + w * 0.4 - 2, y1 - 4);
            ctx.stroke();
          }
        }
      }
      ctx.fillStyle = 'rgba(38,37,35,0.2)';
      ctx.fillRect(WORLD_X0, 592, WORLD_W, 3);
      ctx.fillStyle = 'rgba(239,232,218,0.3)';
      ctx.fillRect(WORLD_X0, 589, WORLD_W, 1.5);
      ctx.fillStyle = 'rgba(38,37,35,0.18)';
      ctx.fillRect(WORLD_X0, 632, WORLD_W, 2);
    }

    ctx.strokeStyle = 'rgba(38,36,33,0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(WORLD_X0, 542);
    ctx.lineTo(WORLD_X0 + WORLD_W, 542);
    ctx.stroke();

    for (let i = 0; i < 800; i++) {
      const x = WORLD_X0 + rng() * WORLD_W, y = 540 + rng() * 95;
      ctx.fillStyle = rng() < 0.5 ? `rgba(35,34,31,${0.07 + rng() * 0.14})` : `rgba(239,232,218,${0.08 + rng() * 0.16})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.6 + rng() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 56; i++) {
      const x = WORLD_X0 + rng() * WORLD_W, y = 546 + rng() * 85;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.35);
      leafFast(ctx, 0, 0, 15 + rng() * 12, rng() * Math.PI * 2, '#3c3832', 0.42);
      ctx.restore();
    }
    return c;
  }

  // 将宽条带按相机参数裁剪 1:1 贴到屏幕（避免大矩阵变换缩放整张 2800px 图）
  blitWorldStrip(ctx, canvas, factor, cam) {
    const effFocus = 640 + (cam.focusX - 640) * factor;
    const z = cam.zoom;
    // 屏幕左边界对应的世界 x
    const leftWorld = effFocus - (this.viewW * 0.5 + cam.shakeX * factor) / z;
    const srcXFull = leftWorld - WORLD_X0;
    const srcWFull = this.viewW / z;
    const sx = Math.round(clamp(srcXFull, 0, Math.max(0, WORLD_W - srcWFull)));
    const sw = Math.round(clamp(srcWFull, 1, WORLD_W - sx));
    const dx = Math.round((srcXFull - sx) * z);
    const dw = Math.round(sw * z);
    const dy = Math.round(360 + cam.shakeY * factor - 360 * z);
    const dh = Math.round(BASE_H * z);
    ctx.drawImage(canvas, sx, 0, sw, BASE_H, dx, dy, dw, dh);
  }

  beginScreen(ctx) {
    ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  applyWorldCamera(ctx, game, factor = 1) {
    const cam = game.cam;
    const focus = 640 + (cam.focusX - 640) * factor;
    ctx.translate(this.viewW / 2 + cam.shakeX * factor, 360 + cam.shakeY * factor);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-focus, -360);
  }

  updateAmbient(dt, wind = 0.6, levelIndex = 0) {
    this.time += dt;
    const dir = levelIndex === 2 ? -1 : 1;
    for (const l of this.leaves) {
      l.x += (wind * 36 * l.z * dir + Math.sin(this.time * 1.3 + l.phase) * 22) * dt;
      l.y += l.speed * (0.6 + wind * 0.42) * dt;
      l.spin += dt * (1.4 + l.tone * 1.5);
      if (l.y > 740 || l.x > 1620 || l.x < -280) {
        l.x = levelIndex === 2 ? 1180 + Math.random() * 280 : -180 + Math.random() * 380;
        l.y = -30 - Math.random() * 150;
      }
    }
    for (const m of this.motes) {
      m.x += m.speed * wind * dt;
      if (m.x > 1520) m.x = -200;
    }
    for (const b of this.birds) {
      b.x += b.v * dt;
      if (b.x > 1900) b.x = -360;
    }
  }

  render(game, ambientDt) {
    const mode = game.mode;
    const levelIndex = mode === 'title' ? 0 : game.levelIndex;
    const cache = this.getLevelCache(levelIndex);
    const ctx = this.ctx;
    const wind = levelIndex === 2 ? 1.45 : levelIndex === 1 ? 0.85 : 0.56;
    this.updateAmbient(ambientDt, wind, levelIndex);

    // ── 贴图批：整帧所有 drawImage 集中于此连续完成，随后再无贴图切换 ──
    this.beginScreen(ctx);
    this.blitWorldStrip(ctx, cache.bgFull, 1.0, game.cam);

    // 孤峰云海（位于人物与石台后方/下方，仅漫过岩脚）
    if (levelIndex === 2) {
      for (let i = 0; i < 10; i++) {
        const fx = i * 142 - 90 + Math.sin(this.time * 0.24 + i) * 26;
        ctx.globalAlpha = 0.78;
        ctx.drawImage(this.mistSprite, fx, 632 + (i % 2) * 22, 270, 88);
      }
    }
    // 贴地流雾（位于人物身后；第二关在鸟居下方另有一层腰雾烘托纵深）
    if (levelIndex === 1) {
      for (let i = 0; i < 4; i++) {
        const fx = ((this.time * (18 + i * 4) + i * 390) % (this.viewW + 560)) - 280;
        ctx.globalAlpha = 0.34;
        ctx.drawImage(this.mistSprite, fx - 230, 492 + (i % 2) * 24 - 38, 460, 78);
      }
    }
    const lowMistAlpha = levelIndex === 1 ? 0.34 : levelIndex === 0 ? 0.15 : 0.14;
    for (let i = 0; i < 3; i++) {
      const fx = ((this.time * (14 + i * 5) + i * 460) % (this.viewW + 560)) - 280;
      ctx.globalAlpha = lowMistAlpha;
      ctx.drawImage(this.mistSprite, fx - 210, 560 + (i % 2) * 14 - 34, 420, 68);
    }
    ctx.globalAlpha = 1;

    // 竹簇贴图（根部微摆）
    for (const b of cache.bamboos) {
      const effFocus = 640 + (game.cam.focusX - 640) * b.depth;
      const sx = this.viewW / 2 + (b.x - effFocus) * game.cam.zoom + game.cam.shakeX * b.depth;
      const sy = 360 + (b.y - 360) * game.cam.zoom + game.cam.shakeY * b.depth;
      const w = 320 * b.scale, h = 640 * b.scale;
      const sway = Math.sin(this.time * 0.85 + b.phase) * 0.016 * wind;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sway);
      ctx.globalAlpha = b.alpha;
      ctx.drawImage(this.bambooSprites[b.variant], -w * 0.5, -h * (628 / 640), w, h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // ── 矢量批 A：地面永久墨血（Path2D 一次填充） ──
    ctx.save();
    this.applyWorldCamera(ctx, game, 1);
    game.particles.drawStainsFor(ctx, levelIndex);
    ctx.restore();

    // ── 批次 D：全部角色、刀光、粒子、飞叶纯矢量绘制 ──
    ctx.save();
    this.applyWorldCamera(ctx, game, 1);

    if (levelIndex === 1 || levelIndex === 2) this.drawWindBanners(ctx, levelIndex);

    // 微尘
    ctx.fillStyle = '#6d6352';
    for (const m of this.motes) {
      ctx.globalAlpha = 0.16 + 0.12 * Math.sin(this.time * 1.7 + m.phase);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    game.particles.drawBehind(ctx);

    if (mode === 'title') {
      this.drawTitleStandoff(ctx, game);
    } else {
      this.drawBladeTrail(ctx, game.player);
      this.drawBladeTrail(ctx, game.boss);
      this.drawGhosts(ctx, game.player);
      this.drawGhosts(ctx, game.boss);
      this.drawFighterShadow(ctx, game.player);
      this.drawFighterShadow(ctx, game.boss);

      const order = [game.boss, game.player];
      if (game.player.state === 'execute') order.reverse();
      for (const f of order) if (f) this.drawFighter(ctx, f);

      this.drawTelegraphs(ctx, game, game.player, game.boss);
      this.drawTelegraphs(ctx, game, game.boss, game.player);
    }

    game.particles.drawFront(ctx);

    // 飘落竹叶（纯路径，无变换栈开销）
    for (const l of this.leaves) {
      const col = l.tone < 0.55 ? '#3b3934' : '#5d5344';
      const sx = l.x + Math.sin(l.spin) * 8;
      const sy = l.y;
      leafFast(ctx, sx, sy, l.size * l.z, Math.sin(l.spin * 0.7) * 0.9 + 0.4, col, 0.2 + l.z * 0.28);
    }

    // 远山飞鸟（世界屏幕映射）
    ctx.strokeStyle = 'rgba(45,44,41,0.36)';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    for (const b of this.birds) {
      const bx = b.x - game.cam.focusX * 0.12 + 70;
      const by = b.y + Math.sin(this.time * 1.5 + b.phase) * 3;
      const flap = Math.sin(this.time * 3.2 + b.phase) * 2.6 * b.s;
      ctx.beginPath();
      ctx.moveTo(bx - 9 * b.s, by - 3 * b.s + flap);
      ctx.quadraticCurveTo(bx - 4 * b.s, by - 4 * b.s, bx, by);
      ctx.quadraticCurveTo(bx + 4 * b.s, by - 4 * b.s, bx + 9 * b.s, by - 3 * b.s + flap);
      ctx.stroke();
    }
    ctx.restore();

    // ── 屏幕矢量收尾：受击墨晕、电影边与闪帧（无任何 drawImage） ──
    this.beginScreen(ctx);

    // 受击朱砂墨晕（仅受击瞬间出现）
    if (game.hurtVignette > 0.01) {
      const hg = ctx.createRadialGradient(this.viewW * 0.5, 360, this.viewW * 0.24, this.viewW * 0.5, 360, this.viewW * 0.68);
      hg.addColorStop(0, 'rgba(184,50,39,0)');
      hg.addColorStop(1, `rgba(184,50,39,${clamp(game.hurtVignette * 0.34, 0, 0.36)})`);
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, this.viewW, BASE_H);
    }

    if (game.cinematic > 0.01) {
      ctx.globalAlpha = clamp(game.cinematic, 0, 1) * 0.86;
      ctx.fillStyle = INK;
      ctx.fillRect(0, 0, this.viewW, 28);
      ctx.fillRect(0, BASE_H - 28, this.viewW, 28);
      ctx.globalAlpha = 1;
    }

    if (game.screenFlash && game.screenFlash.alpha > 0.01) {
      ctx.globalAlpha = clamp(game.screenFlash.alpha, 0, 1);
      ctx.fillStyle = game.screenFlash.color || '#f8f2e6';
      ctx.fillRect(0, 0, this.viewW, BASE_H);
      ctx.globalAlpha = 1;
    }

    if (mode === 'fight' && game.phase === 'fight' && game.stageTime > 0.3 && game.stageTime < 7.5 && game.levelHint) {
      const a = (game.stageTime < 1 ? game.stageTime : clamp((7.5 - game.stageTime) / 2, 0, 1)) * 0.8;
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = `13px ${FONT_SERIF}`;
      ctx.strokeStyle = 'rgba(239,232,218,0.9)';
      ctx.lineWidth = 4;
      ctx.strokeText(game.levelHint, this.viewW * 0.5, 96);
      ctx.fillStyle = INK;
      ctx.fillText(game.levelHint, this.viewW * 0.5, 96);
      ctx.globalAlpha = 1;
    }
  }

  drawWindBanners(ctx, levelIndex) {
    ctx.save();
    ctx.strokeStyle = 'rgba(43,41,38,0.42)';
    ctx.lineWidth = 1.3;
    const y0 = levelIndex === 2 ? 372 : 346;
    const x0 = levelIndex === 2 ? 142 : 240;
    const x1 = levelIndex === 2 ? 1155 : 1080;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 + 24, x1, y0 - 6);
    ctx.stroke();
    const count = levelIndex === 2 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const t = (i + 1) / (count + 1);
      const bx = lerp(x0, x1, t);
      const by = y0 + Math.sin(t * Math.PI) * 19;
      const len = 46 + (i % 3) * 16;
      const w = 11 + (i % 2) * 5;
      const wave = Math.sin(this.time * (3.2 + i * 0.3) + i) * 14;
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.5, by);
      ctx.quadraticCurveTo(bx + wave * 0.4, by + len * 0.45, bx + wave - 8, by + len);
      ctx.lineTo(bx + wave + w - 8, by + len - 5);
      ctx.quadraticCurveTo(bx + wave * 0.4 + w, by + len * 0.45, bx + w * 0.5, by);
      ctx.closePath();
      ctx.fillStyle = 'rgba(221,212,194,0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(45,42,38,0.3)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawTitleStandoff(ctx, game) {
    const p = game.titlePlayer;
    const b = game.titleBoss;
    this.drawFighterShadow(ctx, p);
    this.drawFighterShadow(ctx, b);
    this.drawBladeTrail(ctx, p);
    this.drawBladeTrail(ctx, b);
    this.drawFighter(ctx, p);
    this.drawFighter(ctx, b);
    for (const f of [p, b]) {
      const cycle = (this.time + (f.isPlayer ? 0 : 2.7)) % 6.2;
      if (cycle < 0.32) {
        const bp = f.getBladePoints();
        const u = cycle / 0.32;
        drawStarGlint(ctx, bp.tip.x, bp.tip.y, Math.sin(u * Math.PI) * 13, '#fffdf5', Math.sin(u * Math.PI), 0.4);
      }
    }
  }

  drawFighterShadow(ctx, f) {
    if (!f) return;
    ctx.save();
    const w = f.state === 'dead' ? 88 : 42 * (1 + f.airY / 260);
    ctx.fillStyle = 'rgba(27,27,30,0.2)';
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 2, w, f.state === 'dead' ? 7 : 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(90,83,71,0.12)';
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 3, w * 1.6, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawGhosts(ctx, f) {
    if (!f || !f.ghosts.length) return;
    for (const g of f.ghosts) {
      ctx.save();
      ctx.globalAlpha = (1 - g.life / g.maxLife) * 0.2;
      ctx.translate(g.x, GROUND_Y + g.airY);
      ctx.scale(g.facing, 1);
      ctx.strokeStyle = INK;
      ctx.fillStyle = INK;
      ctx.lineCap = 'round';
      const p = g.pose;
      ctx.lineWidth = 20;
      ctx.beginPath(); ctx.moveTo(p.hip[0], p.hip[1]); ctx.lineTo(p.shoulder[0], p.shoulder[1]); ctx.stroke();
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(p.hip[0], p.hip[1]); ctx.lineTo(p.kneeF[0], p.kneeF[1]); ctx.lineTo(p.footF[0], p.footF[1]); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.hip[0], p.hip[1]); ctx.lineTo(p.kneeB[0], p.kneeB[1]); ctx.lineTo(p.footB[0], p.footB[1]); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.head[0], p.head[1], 11, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.handR[0], p.handR[1]);
      ctx.lineTo(p.handR[0] + Math.cos(p.ang) * f.bladeLength, p.handR[1] + Math.sin(p.ang) * f.bladeLength);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawBladeTrail(ctx, f) {
    if (!f || f.trail.length < 2) return;
    const tr = f.trail;
    ctx.save();
    for (let i = 0; i < tr.length - 1; i++) {
      const a = tr[i], b = tr[i + 1];
      const lifeA = clamp(1 - a.age / 0.17, 0, 1);
      ctx.globalAlpha = lifeA * (0.16 + 0.28 * (i / tr.length));
      ctx.fillStyle = f.move?.heavy || f.move?.pose === 'iai' ? '#17171a' : '#333234';
      ctx.beginPath();
      ctx.moveTo(a.bx, a.by); ctx.lineTo(b.bx, b.by); ctx.lineTo(b.tx, b.ty); ctx.lineTo(a.tx, a.ty);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = lifeA * 0.8;
      ctx.strokeStyle = '#f8f1df';
      ctx.lineWidth = f.move?.heavy ? 2.6 : 1.8;
      ctx.beginPath(); ctx.moveTo(a.tx, a.ty); ctx.lineTo(b.tx, b.ty); ctx.stroke();

      if (f.move?.heavy || f.move?.pose === 'iai' || f.chargeRatio > 0.45) {
        ctx.globalAlpha = lifeA * 0.55;
        ctx.strokeStyle = VERMILION;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(a.tx, a.ty); ctx.lineTo(b.tx, b.ty); ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawRibbon(ctx, r) {
    const pts = r.pts.map((p) => [p.x, p.y]);
    if (r.type === 'cloth') {
      brushPoly(ctx, pts, r.width, r.endWidth, r.color, 0.94, r.width * 1.05);
      ctx.strokeStyle = 'rgba(239,232,218,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1] - 2) : ctx.lineTo(p[0], p[1] - 2)));
      ctx.stroke();
    } else {
      const pale = parseInt(r.color.slice(1, 3), 16) > 150;
      if (pale) brushPoly(ctx, pts, r.width + 1.6, r.endWidth + 1, INK, 0.36);
      brushPoly(ctx, pts, r.width, r.endWidth, r.color, 0.97);
    }
  }

  drawFighter(ctx, f) {
    if (!f) return;
    for (const r of f.ribbons) this.drawRibbon(ctx, r);

    ctx.save();
    ctx.translate(f.x, GROUND_Y + f.airY);
    ctx.scale(f.facing, 1);

    const p = f.pose;
    const arch = f.isPlayer ? 'player' : f.archetype;
    const deadFlat = f.state === 'dead' && f.stateTime > 0.45;
    const mainInk = f.isPlayer ? '#1c1c1f' : arch === 'ronin' ? '#292824' : arch === 'twin' ? '#1f2024' : '#28272a';
    const backInk = f.isPlayer ? '#2d2c2f' : '#3b3936';

    // 刀鞘（斜向后上方，绝不插地）
    if (arch !== 'twin' && !deadFlat) {
      const hx = p.hip[0] - 4, hy = p.hip[1] + 9;
      ctx.save();
      ctx.strokeStyle = '#1a1a1d';
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx + 10, hy + 6);
      ctx.quadraticCurveTo(hx - 18, hy - 4, hx - 50, hy - 24);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(239,232,218,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx + 4, hy + 4);
      ctx.quadraticCurveTo(hx - 18, hy - 6, hx - 46, hy - 23);
      ctx.stroke();
      ctx.strokeStyle = '#65523e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy + 2);
      ctx.quadraticCurveTo(hx - 12, hy + 11, hx - 1, hy + 13);
      ctx.stroke();
      ctx.restore();
    }

    this.drawLeg(ctx, p.hip, p.kneeB, p.footB, backInk, false);
    polyFill(ctx, [
      [p.hip[0] - 15, p.hip[1] - 2], [p.hip[0] + 3, p.hip[1] - 2],
      [p.kneeB[0] + 10, p.kneeB[1] + 2], [p.kneeB[0] - 24, p.kneeB[1] + 6],
    ], backInk, 'rgba(20,20,22,0.7)', 2);

    const s = p.shoulder, h = p.hip;
    polyFill(ctx, [
      [s[0] - 7, s[1] - 5], [s[0] - 18, s[1] + 4], [s[0] - 13, s[1] + 24],
      [h[0] - 15, h[1] + 4], [h[0] + 14, h[1] + 5], [s[0] + 18, s[1] + 18],
      [s[0] + 15, s[1] + 3], [s[0] + 4, s[1] - 6],
    ], mainInk, '#161619', 2.2);

    ctx.strokeStyle = arch === 'saint' ? 'rgba(224,215,197,0.8)' : 'rgba(198,189,171,0.46)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s[0] - 4, s[1] - 3); ctx.lineTo(s[0] + 10, s[1] + 21);
    ctx.moveTo(s[0] + 6, s[1] - 4); ctx.lineTo(s[0] - 2, s[1] + 20);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(239,232,218,0.12)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(s[0] - 9 + i * 6, s[1] + 18 + i * 3);
      ctx.quadraticCurveTo(h[0] - 5 + i * 4, (s[1] + h[1]) * 0.5, h[0] - 9 + i * 6, h[1] - 4);
    }
    ctx.stroke();

    brushPoly(ctx, [[h[0] - 15, h[1] - 2], [h[0] + 15, h[1] - 1]], 9, 9, arch === 'saint' ? '#b9af9d' : arch === 'player' ? '#5b4735' : '#4b453c', 1);

    // 剑圣衣袍下的宣纸色内衬下摆，拉开与主角的黑色轮廓差异
    if (arch === 'saint') {
      polyFill(ctx, [
        [h[0] + 1, h[1] + 10], [h[0] + 12, h[1] + 11],
        [h[0] + 20, h[1] + 38], [h[0] + 4, h[1] + 34],
      ], '#cbc1ae', 'rgba(27,27,30,0.4)', 1);
      ctx.strokeStyle = 'rgba(27,27,30,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(h[0] + 8, h[1] + 13); ctx.lineTo(h[0] + 12, h[1] + 33);
      ctx.stroke();
    }

    if (f.vitality < f.maxVitality && !deadFlat) {
      const wound = 1 - f.vitality / f.maxVitality;
      ctx.fillStyle = wound > 0.45 ? 'rgba(110,38,32,0.5)' : 'rgba(20,20,22,0.45)';
      ctx.beginPath();
      ctx.ellipse(s[0] - 2, s[1] + 24, 6 + wound * 8, 5 + wound * 6, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawLeg(ctx, p.hip, p.kneeF, p.footF, mainInk, true);
    polyFill(ctx, [
      [p.hip[0] - 4, p.hip[1] + 2], [p.hip[0] + 15, p.hip[1]],
      [p.kneeF[0] + 20, p.kneeF[1] - 3], [p.kneeF[0] - 8, p.kneeF[1] + 1],
    ], mainInk, 'rgba(20,20,22,0.75)', 1.8);

    if (arch === 'twin') {
      for (let i = 0; i < 3; i++) {
        const px = s[0] - 16 - i * 2, py = s[1] + 2 + i * 7;
        polyFill(ctx, [[px - 5, py], [px + 14, py - 2], [px + 12, py + 7], [px - 7, py + 8]], '#343438', 'rgba(15,15,18,0.8)', 1);
      }
    }

    this.drawHead(ctx, f, arch, mainInk);
    this.drawArm(ctx, p.shoulder, p.elbowL, p.handL, backInk, arch === 'saint' ? 23 : arch === 'ronin' ? 19 : 15, arch, true);

    const bl = (f.limbScaleY || 1);
    if (!(deadFlat && f.stateTime > 0.5)) {
      this.drawSword(ctx, p.handR[0], p.handR[1], p.ang, f.bladeLength * bl, f, arch === 'saint');
    }
    if (arch === 'twin' && !deadFlat) {
      this.drawSword(ctx, p.handL[0], p.handL[1], p.offAng, f.bladeLength * 0.94 * bl, f, false, true);
    }

    this.drawArm(ctx, p.shoulder, p.elbowR, p.handR, mainInk, arch === 'saint' ? 24 : arch === 'ronin' ? 20 : 16, arch, false);
    ctx.fillStyle = mainInk;
    ctx.beginPath(); ctx.arc(p.handR[0], p.handR[1], 5, 0, Math.PI * 2); ctx.fill();
    if (arch === 'twin') {
      ctx.beginPath(); ctx.arc(p.handL[0], p.handL[1], 4.8, 0, Math.PI * 2); ctx.fill();
    }

    if (deadFlat) {
      ctx.save();
      ctx.globalAlpha = clamp((f.stateTime - 0.45) * 3, 0, 1);
      ctx.strokeStyle = '#1b1b1e';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(22, -3); ctx.lineTo(112, -2); ctx.stroke();
      ctx.strokeStyle = '#c7c0b2';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(36, -3.5); ctx.lineTo(112, -2.5); ctx.stroke();
      if (arch === 'ronin') {
        ctx.fillStyle = '#625849';
        ctx.beginPath(); ctx.ellipse(58, -5, 25, 7, 0.12, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#262523'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.restore();
    }

    if (f.hitFlash > 0.01) {
      ctx.globalAlpha = f.hitFlash * 3.2;
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(p.head[0], p.head[1]); ctx.lineTo(s[0], s[1]); ctx.lineTo(h[0], h[1]);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawLeg(ctx, hip, knee, foot, color, front) {
    brushPoly(ctx, [hip, knee], front ? 22 : 20, 17, color, 1, 23);
    brushPoly(ctx, [knee, [foot[0] - 2, foot[1] - 4]], 15, 10, color, 1);
    ctx.strokeStyle = 'rgba(239,232,218,0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const t = 0.42 + i * 0.18;
      const x = lerp(knee[0], foot[0], t), y = lerp(knee[1], foot[1], t);
      ctx.moveTo(x - 5, y - 1); ctx.lineTo(x + 5, y + 1);
    }
    ctx.stroke();
    polyFill(ctx, [
      [foot[0] - 7, foot[1] - 6], [foot[0] + 6, foot[1] - 5],
      [foot[0] + 17, foot[1] - 1], [foot[0] + 16, foot[1] + 1.5], [foot[0] - 9, foot[1] + 1.5],
    ], '#161619');
    ctx.strokeStyle = 'rgba(239,232,218,0.48)';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(foot[0] - 8, foot[1] + 1); ctx.lineTo(foot[0] + 15, foot[1] + 1); ctx.stroke();
  }

  drawArm(ctx, shoulder, elbow, hand, color, width, arch, back) {
    brushPoly(ctx, [shoulder, elbow], width * 1.05, width, color, 1, width * 1.2);
    brushPoly(ctx, [elbow, hand], width * 0.92, 10, color, 1);
    if (arch === 'saint') {
      const dx = hand[0] - elbow[0], dy = hand[1] - elbow[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const tip = [hand[0] + nx * 17 - dx / len * 8, hand[1] + ny * 17 + 12];
      polyFill(ctx, [
        [elbow[0] + nx * 9, elbow[1] + ny * 9], [hand[0] + nx * 9, hand[1] + ny * 9],
        tip, [hand[0] - nx * 4, hand[1] - ny * 4],
      ], back ? '#2c2b2e' : color, 'rgba(20,20,22,0.7)', 1);
      ctx.strokeStyle = 'rgba(239,232,218,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(hand[0] + nx * 8, hand[1] + ny * 8); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(hand[0], hand[1], 4.7, 0, Math.PI * 2); ctx.fill();
  }

  drawHead(ctx, f, arch, ink) {
    const p = f.pose;
    const hx = p.head[0], hy = p.head[1];
    brushPoly(ctx, [[p.shoulder[0] + 2, p.shoulder[1] + 2], [hx - 2, hy + 7]], 12, 10, ink, 1);

    if (arch === 'twin') {
      polyFill(ctx, [
        [hx - 20, hy + 8], [hx - 22, hy - 8], [hx - 12, hy - 17], [hx + 2, hy - 15],
        [hx + 11, hy - 8], [hx + 10, hy + 7], [hx - 2, hy + 13],
      ], '#232428', '#17171a', 1.6);
      polyFill(ctx, [[hx - 2, hy - 4], [hx + 11, hy - 3], [hx + 10, hy + 7], [hx - 2, hy + 9]], '#353438');
      ctx.strokeStyle = f.state === 'windup' && f.move?.heavy ? VERMILION : 'rgba(239,232,218,0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(hx + 2, hy - 3); ctx.lineTo(hx + 8, hy - 3); ctx.stroke();
      return;
    }

    polyFill(ctx, [
      [hx - 9, hy - 11], [hx + 4, hy - 11], [hx + 10, hy - 5], [hx + 12, hy - 1],
      [hx + 9, hy + 2], [hx + 8, hy + 8], [hx - 2, hy + 10], [hx - 10, hy + 4],
    ], ink);

    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.ellipse(hx - 5, hy - 14, 6, 5.5, -0.2, 0, Math.PI * 2); ctx.fill();

    if (arch === 'player') {
      polyFill(ctx, [[hx - 11, hy - 9], [hx + 7, hy - 9], [hx + 7, hy - 5], [hx - 11, hy - 5]], '#d4c9b2', '#1b1b1e', 0.8);
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(hx - 10, hy - 7, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(239,232,218,0.75)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(hx + 4, hy - 1); ctx.lineTo(hx + 8, hy - 1); ctx.stroke();
    } else if (arch === 'ronin') {
      ctx.beginPath();
      ctx.moveTo(hx - 38, hy - 5);
      ctx.quadraticCurveTo(hx - 18, hy - 21, hx - 3, hy - 29);
      ctx.quadraticCurveTo(hx + 14, hy - 22, hx + 37, hy - 3);
      ctx.quadraticCurveTo(hx, hy + 1, hx - 38, hy - 5);
      ctx.fillStyle = '#6c614f'; ctx.fill();
      ctx.strokeStyle = '#23221f'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = 'rgba(27,27,30,0.34)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = -3; i <= 3; i++) {
        ctx.moveTo(hx - 3, hy - 28);
        ctx.lineTo(hx + i * 11, hy - 4 + Math.abs(i) * 0.25);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(20,20,22,0.65)';
      ctx.beginPath();
      ctx.moveTo(hx - 12, hy - 4); ctx.lineTo(hx + 12, hy - 3); ctx.lineTo(hx + 8, hy + 2); ctx.lineTo(hx - 10, hy + 1);
      ctx.closePath(); ctx.fill();
    } else if (arch === 'saint') {
      ctx.strokeStyle = '#d8cfbd';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(hx - 10, hy - 10);
      ctx.quadraticCurveTo(hx - 3, hy - 17, hx + 6, hy - 11);
      ctx.stroke();
      ctx.fillStyle = '#cfc5b2';
      ctx.fillRect(hx - 8, hy - 17, 5, 4);
      ctx.strokeStyle = 'rgba(239,232,218,0.75)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(hx + 4, hy - 1); ctx.lineTo(hx + 8, hy - 1); ctx.stroke();
    }
  }

  drawSword(ctx, hx, hy, ang, len, f, longBlade = false, secondary = false) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const nx = -dy, ny = dx;
    const gx = hx + dx * 7, gy = hy + dy * 7;
    const tipX = gx + dx * len, tipY = gy + dy * len;
    const midX = (gx + tipX) * 0.5 - nx * 5, midY = (gy + tipY) * 0.5 - ny * 5;

    ctx.save();
    ctx.lineCap = 'round';
    if (f && f.archetype === 'saint' && !secondary) {
      // 剑圣刀柄末端一点朱砂绪（极克制的焦点红）
      const px = hx - dx * 22, py = hy - dy * 22;
      const sw = Math.sin(performance.now() * 0.006) * 4;
      ctx.strokeStyle = VERMILION;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px - f.facing * 12, py + 10, px - f.facing * 16 + sw, py + 23);
      ctx.stroke();
    }
    ctx.strokeStyle = '#1b1b1e';
    ctx.lineWidth = 6.2;
    ctx.beginPath(); ctx.moveTo(hx - dx * 23, hy - dy * 23); ctx.lineTo(gx, gy); ctx.stroke();
    ctx.strokeStyle = 'rgba(239,232,218,0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const px = lerp(hx - dx * 23, gx, t), py = lerp(hy - dy * 23, gy, t);
      ctx.moveTo(px - nx * 2.4, py - ny * 2.4); ctx.lineTo(px + nx * 2.4, py + ny * 2.4);
    }
    ctx.stroke();

    // 刀身（厚约 8px，钢灰渐变 + 墨脊 + 宣纸刃口，在米白纸面上清晰立体）
    ctx.beginPath();
    ctx.moveTo(gx + nx * 4.2, gy + ny * 4.2);
    ctx.quadraticCurveTo(midX + nx * 4.5, midY + ny * 4.5, tipX, tipY);
    ctx.quadraticCurveTo(midX - nx * 3.2, midY - ny * 3.2, gx - nx * 3.4, gy - ny * 3.4);
    ctx.closePath();
    ctx.fillStyle = '#d6cfc0';
    ctx.fill();
    ctx.strokeStyle = 'rgba(27,27,30,0.88)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // 刃口宣纸亮线（平涂版画感，无逐帧渐变分配）
    ctx.strokeStyle = '#fbf6ea';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx + nx * 3.2, gy + ny * 3.2);
    ctx.quadraticCurveTo(midX + nx * 3.5, midY + ny * 3.5, tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(27,27,30,0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(gx - nx * 3, gy - ny * 3);
    ctx.quadraticCurveTo(midX - nx * 3, midY - ny * 3, tipX, tipY);
    ctx.stroke();

    // 镡在刃后画，盖在刀根上
    ctx.fillStyle = secondary ? '#3c3833' : '#2b2927';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 2.6, longBlade ? 8 : 7, ang, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#151517';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (f && (f.chargeRatio > 0.35 || (f.state === 'windup' && f.move?.iai && f.stateTime > f.move.windup * 0.45))) {
      const a = f.chargeRatio > 0.35 ? f.chargeRatio : clamp(f.stateTime / f.move.windup, 0, 1);
      ctx.globalAlpha = clamp(a, 0, 0.92);
      ctx.strokeStyle = VERMILION;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(tipX, tipY); ctx.stroke();
    }
    ctx.restore();
  }

  drawTelegraphs(ctx, game, f, foe) {
    if (!f || !foe || !f.isAlive()) return;

    if (f.state === 'parry' && f.stateTime < f.parryWindow) {
      const u = f.stateTime / f.parryWindow;
      const wx = f.x + f.facing * 52, wy = GROUND_Y - 106 + f.airY;
      ctx.save();
      ctx.globalAlpha = (1 - u) * 0.8;
      ctx.strokeStyle = '#fbf5e6';
      ctx.lineWidth = 5 * (1 - u) + 1;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(wx, wy, 36, -Math.PI * 0.72, Math.PI * 0.42); ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(wx, wy, 40, -Math.PI * 0.65, Math.PI * 0.35); ctx.stroke();
      ctx.restore();
      if (u < 0.5) drawStarGlint(ctx, wx + f.facing * 16, wy - 18, 9 * (1 - u), '#fffdf4', 1 - u, 0.3);
    }

    if (f.state === 'broken') {
      const cx = f.x, cy = GROUND_Y - 84;
      let contract = 1;
      if (f.brokenHold && f.executedBy) {
        contract = 1 - clamp(f.executedBy.stateTime / 0.34, 0, 1) * 0.55;
      }
      const pulse = Math.sin(game.worldTime * 8) * 1.6;
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = VERMILION;
      ctx.lineCap = 'round';
      // 一笔円相（主笔浓、枯笔细）
      for (let pass = 0; pass < 2; pass++) {
        ctx.lineWidth = pass === 0 ? 5 : 1.5;
        ctx.globalAlpha = pass === 0 ? 0.94 : 0.55;
        ctx.beginPath();
        const r = (60 + pass * 4 + pulse) * contract;
        for (let i = 0; i <= 42; i++) {
          const t = i / 42;
          const a = -Math.PI * 0.52 + game.worldTime * 0.75 + Math.PI * 1.86 * t;
          const rr = r * (1 - t * 0.05) + Math.sin(i * 1.7) * 0.9;
          const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 1.05;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.font = `58px ${FONT_BRUSH}`;
      ctx.strokeStyle = 'rgba(239,232,218,0.96)';
      ctx.lineWidth = 7;
      const glyph = f.isPlayer ? '危' : '斬';
      const gy = GROUND_Y - 204 + Math.sin(game.worldTime * 5) * 2;
      ctx.strokeText(glyph, cx, gy);
      ctx.fillStyle = VERMILION;
      ctx.fillText(glyph, cx, gy);

      ctx.font = `14px ${FONT_SERIF}`;
      ctx.strokeStyle = 'rgba(239,232,218,0.95)';
      ctx.lineWidth = 5;
      const tipText = f.isPlayer ? '架势崩解 · 速退' : (foe.isPlayer && Math.abs(foe.x - f.x) < 250 ? '近身出刀' : '破绽');
      ctx.strokeText(tipText, cx, gy + 35);
      ctx.fillStyle = f.isPlayer ? VERMILION : INK;
      ctx.fillText(tipText, cx, gy + 35);
      ctx.restore();
      return;
    }

    if (f.state === 'windup' && f.move) {
      const m = f.move;
      const p = clamp(f.stateTime / m.windup, 0, 1);
      const bp = f.getBladePoints();
      const tipX = bp.tip.x, tipY = bp.tip.y;
      const wy = GROUND_Y + f.airY;

      if (m.pose === 'iai' || m.iai) {
        const lineAlpha = clamp((p - 0.12) / 0.5, 0, 1);
        const hot = p >= (m.glintAt || 0.62);
        const ly = wy - 74;
        ctx.save();
        ctx.strokeStyle = VERMILION;
        ctx.globalAlpha = 0.22 + lineAlpha * (hot ? 0.56 : 0.32);
        ctx.lineWidth = hot ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.moveTo(f.x + f.facing * 28, ly);
        ctx.lineTo(f.x + f.facing * 420, ly);
        ctx.stroke();
        ctx.strokeStyle = PAPER;
        ctx.globalAlpha = hot ? 0.85 : 0.45;
        ctx.lineWidth = 1;
        ctx.setLineDash([14, 12]);
        ctx.beginPath();
        ctx.moveTo(f.x + f.facing * 40, ly);
        ctx.lineTo(f.x + f.facing * 410, ly);
        ctx.stroke();
        ctx.restore();
      }

      if (m.heavy || m.iai) {
        const gAt = m.glintAt ?? 0.58;
        if (p >= gAt) {
          const u = clamp((p - gAt) / (1 - gAt), 0, 1);
          const a = 0.55 + 0.45 * Math.sin(game.worldTime * 26);
          drawStarGlint(ctx, tipX, tipY, 11 + u * 13, VERMILION, a, game.worldTime * 2);
          drawStarGlint(ctx, tipX, tipY, 5 + u * 4, '#fff6e2', a, -0.3);
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `32px ${FONT_BRUSH}`;
          ctx.globalAlpha = 1;
          const wx = f.x, wyText = wy - 206;
          ctx.fillStyle = 'rgba(239,232,218,0.94)';
          for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1.5, -1.5], [1.5, 1.5], [-1.5, 1.5], [1.5, -1.5]]) ctx.fillText('危', wx + ox, wyText + oy);
          ctx.fillStyle = VERMILION;
          ctx.fillText('危', wx, wyText);
          ctx.restore();
        }
      } else if (m.feint && p > 0.7) {
        drawStarGlint(ctx, tipX, tipY, 9, '#fffdf4', 0.85, 0.1);
      } else if (!m.feint && p > 0.84) {
        drawStarGlint(ctx, tipX, tipY, 8 + (p - 0.84) * 40, '#fffdf4', (p - 0.84) / 0.16, 0.25);
      }
    }
  }
}
