import * as THREE from 'three';

// 可复现伪随机数
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, ctx: c.getContext('2d') };
}

let maxAnisotropy = 8;
export function setMaxAnisotropy(v) { maxAnisotropy = v || 8; }

function toTexture(canvas, { srgb = false, repeat = [1, 1], wrap = true, aniso = 1 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = Math.min(aniso, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

// ---------------- 拉丝金属 ----------------
function createBrushedMaps(seed = 11) {
  const W = 512, H = 512;
  const col = makeCanvas(W, H), bmp = makeCanvas(W, H), rgh = makeCanvas(W, H);
  const rand = mulberry32(seed);

  col.ctx.fillStyle = '#e8e8e8'; col.ctx.fillRect(0, 0, W, H);
  bmp.ctx.fillStyle = '#808080'; bmp.ctx.fillRect(0, 0, W, H);
  rgh.ctx.fillStyle = '#6e6e6e'; rgh.ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 5200; i++) {
    const y = rand() * H;
    const x = rand() * W - 60;
    const len = 40 + rand() * 260;
    const tone = Math.floor(205 + rand() * 50);
    col.ctx.strokeStyle = `rgba(${tone},${tone},${tone},${0.25 + rand() * 0.35})`;
    col.ctx.lineWidth = 0.5 + rand() * 1.1;
    col.ctx.beginPath(); col.ctx.moveTo(x, y); col.ctx.lineTo(x + len, y); col.ctx.stroke();

    const b = Math.floor(96 + rand() * 64);
    bmp.ctx.strokeStyle = `rgba(${b},${b},${b},0.45)`;
    bmp.ctx.lineWidth = 0.6 + rand() * 0.9;
    bmp.ctx.beginPath(); bmp.ctx.moveTo(x, y); bmp.ctx.lineTo(x + len, y); bmp.ctx.stroke();

    const r = Math.floor(78 + rand() * 78);
    rgh.ctx.strokeStyle = `rgba(${r},${r},${r},0.42)`;
    rgh.ctx.lineWidth = 0.7 + rand() * 1.4;
    rgh.ctx.beginPath(); rgh.ctx.moveTo(x, y); rgh.ctx.lineTo(x + len, y); rgh.ctx.stroke();
  }

  return {
    map: toTexture(col.c, { srgb: true, repeat: [2, 2], aniso: 4 }),
    bumpMap: toTexture(bmp.c, { repeat: [2, 2] }),
    roughnessMap: toTexture(rgh.c, { repeat: [2, 2] }),
  };
}

// ---------------- 木纹（胡桃木 / 深橡木） ----------------
function createWoodMaps(kind = 'walnut') {
  const W = 512, H = 512;
  const col = makeCanvas(W, H), bmp = makeCanvas(W, H), rgh = makeCanvas(W, H);
  const rand = mulberry32(kind === 'walnut' ? 42 : 97);
  const palette = kind === 'walnut'
    ? { base: '#6b452b', dark: '#3f2514', mid: '#7e5537', light: '#946845', pore: '#2d190c', roughBase: 118 }
    : { base: '#4a2f1e', dark: '#27160c', mid: '#5d3c27', light: '#704b32', pore: '#1b0f08', roughBase: 132 };

  col.ctx.fillStyle = palette.base; col.ctx.fillRect(0, 0, W, H);
  bmp.ctx.fillStyle = '#888888'; bmp.ctx.fillRect(0, 0, W, H);
  rgh.ctx.fillStyle = `rgb(${palette.roughBase},${palette.roughBase},${palette.roughBase})`;
  rgh.ctx.fillRect(0, 0, W, H);

  // 纵向波浪木纹纤维（沿 Lathe UV 的 V 方向）
  for (let i = 0; i < 420; i++) {
    const baseX = rand() * W;
    const amp = 1.5 + rand() * 7;
    const freq = 0.004 + rand() * 0.012;
    const phase = rand() * Math.PI * 2;
    const width = 0.6 + rand() * 3.2;
    const useDark = rand() < 0.58;
    const stroke = useDark ? palette.dark : (rand() < 0.5 ? palette.mid : palette.light);
    const alpha = 0.08 + rand() * 0.22;

    for (const [ctx, style, a] of [
      [col.ctx, stroke, alpha],
      [bmp.ctx, useDark ? '#565656' : '#a8a8a8', alpha * 0.9],
      [rgh.ctx, useDark ? '#8c8c8c' : '#727272', alpha],
    ]) {
      ctx.strokeStyle = style;
      ctx.globalAlpha = a;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let y = 0; y <= H; y += 8) {
        const x = baseX + Math.sin(y * freq + phase) * amp + Math.sin(y * freq * 3.1 + phase * 2) * (amp * 0.3);
        if (y === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    col.ctx.globalAlpha = 1; bmp.ctx.globalAlpha = 1; rgh.ctx.globalAlpha = 1;
  }

  // 导管细孔（短深色小虚线）
  for (let i = 0; i < 1700; i++) {
    const x = rand() * W, y = rand() * H;
    const len = 3 + rand() * 14;
    col.ctx.fillStyle = palette.pore;
    col.ctx.globalAlpha = 0.16 + rand() * 0.25;
    col.ctx.fillRect(x, y, 0.8 + rand() * 0.8, len);
    bmp.ctx.fillStyle = '#444444';
    bmp.ctx.globalAlpha = 0.35;
    bmp.ctx.fillRect(x, y, 1, len);
  }
  col.ctx.globalAlpha = 1; bmp.ctx.globalAlpha = 1;

  return {
    map: toTexture(col.c, { srgb: true, repeat: [1.4, 1] }),
    bumpMap: toTexture(bmp.c, { repeat: [1.4, 1] }),
    roughnessMap: toTexture(rgh.c, { repeat: [1.4, 1] }),
  };
}

// ---------------- 喷砂粉末涂层 ----------------
function createPowderMaps() {
  const W = 512, H = 512;
  const col = makeCanvas(W, H), bmp = makeCanvas(W, H), rgh = makeCanvas(W, H);
  const rand = mulberry32(305);
  col.ctx.fillStyle = '#f2f2f2'; col.ctx.fillRect(0, 0, W, H);
  bmp.ctx.fillStyle = '#808080'; bmp.ctx.fillRect(0, 0, W, H);
  rgh.ctx.fillStyle = '#b4b4b4'; rgh.ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 48000; i++) {
    const x = rand() * W, y = rand() * H;
    const s = 0.6 + rand() * 1.4;
    const v = Math.floor(222 + rand() * 33);
    col.ctx.fillStyle = `rgb(${v},${v},${v})`;
    col.ctx.fillRect(x, y, s, s);
    const b = Math.floor(80 + rand() * 96);
    bmp.ctx.fillStyle = `rgb(${b},${b},${b})`;
    bmp.ctx.fillRect(x, y, s, s);
    const r = Math.floor(160 + rand() * 60);
    rgh.ctx.fillStyle = `rgb(${r},${r},${r})`;
    rgh.ctx.fillRect(x, y, s * 1.4, s * 1.4);
  }
  return {
    map: toTexture(col.c, { srgb: true, repeat: [3, 3] }),
    bumpMap: toTexture(bmp.c, { repeat: [3, 3] }),
    roughnessMap: toTexture(rgh.c, { repeat: [3, 3] }),
  };
}

// ---------------- 冲孔不锈钢格栅 ----------------
function createPerforatedMaps() {
  const W = 512, H = 512;
  const col = makeCanvas(W, H), bmp = makeCanvas(W, H), rgh = makeCanvas(W, H), alp = makeCanvas(W, H);
  const rand = mulberry32(88);

  col.ctx.fillStyle = '#dcdfe2'; col.ctx.fillRect(0, 0, W, H);
  bmp.ctx.fillStyle = '#c8c8c8'; bmp.ctx.fillRect(0, 0, W, H);
  rgh.ctx.fillStyle = '#5c5c5c'; rgh.ctx.fillRect(0, 0, W, H);
  alp.ctx.fillStyle = '#ffffff'; alp.ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 1600; i++) {
    const y = rand() * H;
    col.ctx.fillStyle = `rgba(255,255,255,${rand() * 0.18})`;
    col.ctx.fillRect(0, y, W, 1);
  }

  const step = 32, rHole = 9.5;
  for (let row = -1; row < H / step + 2; row++) {
    for (let c = -1; c < W / step + 2; c++) {
      const x = c * step + (row % 2 ? step * 0.5 : 0);
      const y = row * step;
      // 冲压孔边缘微亮倒角
      col.ctx.beginPath(); col.ctx.arc(x, y, rHole + 1.8, 0, Math.PI * 2);
      col.ctx.fillStyle = '#b8bcc0'; col.ctx.fill();
      col.ctx.beginPath(); col.ctx.arc(x, y - 0.8, rHole + 0.6, 0, Math.PI * 2);
      col.ctx.fillStyle = '#f2f3f4'; col.ctx.fill();

      bmp.ctx.beginPath(); bmp.ctx.arc(x, y, rHole + 2, 0, Math.PI * 2);
      bmp.ctx.fillStyle = '#ffffff'; bmp.ctx.fill();
      bmp.ctx.beginPath(); bmp.ctx.arc(x, y, rHole, 0, Math.PI * 2);
      bmp.ctx.fillStyle = '#101010'; bmp.ctx.fill();

      alp.ctx.beginPath(); alp.ctx.arc(x, y, rHole, 0, Math.PI * 2);
      alp.ctx.fillStyle = '#000000'; alp.ctx.fill();

      rgh.ctx.beginPath(); rgh.ctx.arc(x, y, rHole + 1, 0, Math.PI * 2);
      rgh.ctx.fillStyle = '#909090'; rgh.ctx.fill();
    }
  }
  return {
    map: toTexture(col.c, { srgb: true, repeat: [3.2, 2.6] }),
    bumpMap: toTexture(bmp.c, { repeat: [3.2, 2.6] }),
    roughnessMap: toTexture(rgh.c, { repeat: [3.2, 2.6] }),
    alphaMap: toTexture(alp.c, { repeat: [3.2, 2.6] }),
  };
}

// ---------------- 咖啡粉饼 ----------------
function createGroundsMaps() {
  const W = 256, H = 256;
  const col = makeCanvas(W, H), bmp = makeCanvas(W, H), rgh = makeCanvas(W, H);
  const rand = mulberry32(77);
  col.ctx.fillStyle = '#2b170b'; col.ctx.fillRect(0, 0, W, H);
  bmp.ctx.fillStyle = '#666666'; bmp.ctx.fillRect(0, 0, W, H);
  rgh.ctx.fillStyle = '#dcdcdc'; rgh.ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 12000; i++) {
    const x = rand() * W, y = rand() * H, r = 0.5 + rand() * 1.8;
    const t = rand();
    col.ctx.fillStyle = t < 0.4 ? '#1b0d05' : t < 0.8 ? '#3e2311' : '#59361d';
    col.ctx.beginPath(); col.ctx.arc(x, y, r, 0, Math.PI * 2); col.ctx.fill();
    const b = Math.floor(60 + rand() * 150);
    bmp.ctx.fillStyle = `rgb(${b},${b},${b})`;
    bmp.ctx.beginPath(); bmp.ctx.arc(x, y, r, 0, Math.PI * 2); bmp.ctx.fill();
  }
  return {
    map: toTexture(col.c, { srgb: true }),
    bumpMap: toTexture(bmp.c, {}),
    roughnessMap: toTexture(rgh.c, {}),
  };
}

// ---------------- Crema 油脂贴图 ----------------
function createCremaTexture() {
  const S = 512;
  const col = makeCanvas(S, S), rgh = makeCanvas(S, S), bmp = makeCanvas(S, S);
  const rand = mulberry32(509);
  const g = col.ctx.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S * 0.52);
  g.addColorStop(0, '#d9a468');
  g.addColorStop(0.65, '#c2874a');
  g.addColorStop(1, '#9c5e2c');
  col.ctx.fillStyle = g; col.ctx.fillRect(0, 0, S, S);

  rgh.ctx.fillStyle = '#686868'; rgh.ctx.fillRect(0, 0, S, S);
  bmp.ctx.fillStyle = '#808080'; bmp.ctx.fillRect(0, 0, S, S);

  // 虎斑纹与细腻泡沫
  for (let i = 0; i < 2600; i++) {
    const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * S * 0.48;
    const x = S / 2 + Math.cos(a) * rr, y = S / 2 + Math.sin(a) * rr;
    const r = 0.8 + rand() * 4.5;
    col.ctx.fillStyle = rand() < 0.55 ? '#8b4f22' : '#ebc287';
    col.ctx.globalAlpha = 0.08 + rand() * 0.24;
    col.ctx.beginPath(); col.ctx.arc(x, y, r, 0, Math.PI * 2); col.ctx.fill();
    bmp.ctx.fillStyle = rand() < 0.5 ? '#a0a0a0' : '#6a6a6a';
    bmp.ctx.globalAlpha = 0.25;
    bmp.ctx.beginPath(); bmp.ctx.arc(x, y, r * 0.7, 0, Math.PI * 2); bmp.ctx.fill();
  }
  col.ctx.globalAlpha = 1; bmp.ctx.globalAlpha = 1;
  return {
    map: toTexture(col.c, { srgb: true, wrap: false }),
    roughnessMap: toTexture(rgh.c, { wrap: false }),
    bumpMap: toTexture(bmp.c, { wrap: false }),
  };
}

// ---------------- PCB 电路板 ----------------
function createPCBMaps() {
  const W = 512, H = 384;
  const col = makeCanvas(W, H), rgh = makeCanvas(W, H), bmp = makeCanvas(W, H);
  const rand = mulberry32(1234);
  col.ctx.fillStyle = '#1b5c38'; col.ctx.fillRect(0, 0, W, H);
  rgh.ctx.fillStyle = '#9a9a9a'; rgh.ctx.fillRect(0, 0, W, H);
  bmp.ctx.fillStyle = '#808080'; bmp.ctx.fillRect(0, 0, W, H);

  // 金色走线
  for (let i = 0; i < 95; i++) {
    let x = 20 + rand() * (W - 40), y = 20 + rand() * (H - 40);
    col.ctx.strokeStyle = '#c5a545'; col.ctx.lineWidth = 2.2;
    col.ctx.beginPath(); col.ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (rand() - 0.5) * 90;
      col.ctx.lineTo(x, y);
      y += (rand() - 0.5) * 70;
      col.ctx.lineTo(x, y);
    }
    col.ctx.stroke();
    bmp.ctx.strokeStyle = '#a8a8a8'; bmp.ctx.lineWidth = 2.4;
    bmp.ctx.beginPath(); bmp.ctx.moveTo(x, y); bmp.ctx.lineTo(x + 30, y + 20); bmp.ctx.stroke();
  }
  // 焊盘
  for (let i = 0; i < 320; i++) {
    const x = 12 + rand() * (W - 24), y = 12 + rand() * (H - 24);
    col.ctx.fillStyle = '#e2c76b';
    col.ctx.beginPath(); col.ctx.arc(x, y, 2.6, 0, Math.PI * 2); col.ctx.fill();
    rgh.ctx.fillStyle = '#3a3a3a';
    rgh.ctx.beginPath(); rgh.ctx.arc(x, y, 3, 0, Math.PI * 2); rgh.ctx.fill();
  }
  // 丝印白框
  col.ctx.strokeStyle = 'rgba(240,246,235,0.7)'; col.ctx.lineWidth = 1.4;
  for (let i = 0; i < 24; i++) {
    col.ctx.strokeRect(20 + rand() * (W - 70), 20 + rand() * (H - 60), 18 + rand() * 30, 12 + rand() * 22);
  }
  return {
    map: toTexture(col.c, { srgb: true, wrap: false }),
    roughnessMap: toTexture(rgh.c, { wrap: false }),
    bumpMap: toTexture(bmp.c, { wrap: false }),
  };
}

// ---------------- 压力表表盘（0-16 BAR + 绿/红区间） ----------------
export function createGaugeDialTexture({ title = 'ESPRESSO', sub = 'OFFICINA', green = [8, 10], red = [13, 16], majorEvery = 2 } = {}) {
  const S = 1024;
  const { c, ctx } = makeCanvas(S, S);
  const cx = S / 2, cy = S / 2;

  // 珐琅质感表盘底
  const bg = ctx.createRadialGradient(cx, cy - 40, 30, cx, cy, S * 0.5);
  bg.addColorStop(0, '#fcf9f2');
  bg.addColorStop(0.8, '#f4efe4');
  bg.addColorStop(1, '#e3dccb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  const rOuter = S * 0.465;
  ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, rOuter, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#b8ac96'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, rOuter - 12, 0, Math.PI * 2); ctx.stroke();

  const rBand = S * 0.405;
  const startAngle = 0.75 * Math.PI;
  const sweep = 1.5 * Math.PI;
  const angleFor = (v) => startAngle + (v / 16) * sweep;

  // 彩色区间弧（绿萃取 / 红高压）
  const drawArcBand = (from, to, color, width) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rBand, angleFor(from), angleFor(to));
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'butt';
    ctx.stroke();
  };
  drawArcBand(green[0], green[1], '#1f9d55', 36);
  drawArcBand(red[0], red[1], '#d52b1e', 36);

  // 刻度线
  for (let v = 0; v <= 16.0001; v += 0.2) {
    const val = Math.round(v * 10) / 10;
    const isMajor = Math.abs(val - Math.round(val)) < 0.001;
    const isLabeled = isMajor && Math.round(val) % majorEvery === 0;
    const a = angleFor(val);
    const r1 = isLabeled ? S * 0.342 : isMajor ? S * 0.360 : S * 0.375;
    const r2 = S * 0.430;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.strokeStyle = '#14110e';
    ctx.lineWidth = isLabeled ? 8 : isMajor ? 5.5 : 3;
    ctx.stroke();
  }

  // 数字
  ctx.fillStyle = '#14110e';
  ctx.font = '700 52px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let v = 0; v <= 16; v += majorEvery) {
    const a = angleFor(v);
    const r = S * 0.285;
    ctx.fillText(String(v), cx + Math.cos(a) * r, cy + Math.sin(a) * r + 2);
  }

  // 品牌与单位铭文
  ctx.fillStyle = '#2d261e';
  ctx.font = '700 30px Georgia, "Times New Roman", serif';
  ctx.fillText('OFFICINA', cx, cy - S * 0.135);
  ctx.font = '600 21px Georgia, serif';
  ctx.fillStyle = '#6e6152';
  ctx.fillText('MILANO', cx, cy - S * 0.095);

  ctx.font = '700 34px Georgia, serif';
  ctx.fillStyle = '#2d261e';
  ctx.fillText('BAR', cx, cy + S * 0.155);

  ctx.font = '700 23px "Helvetica Neue", sans-serif';
  ctx.fillStyle = title === 'ESPRESSO' ? '#b05c34' : '#2f6d8c';
  ctx.fillText(title, cx, cy + S * 0.205);

  ctx.font = '500 16px sans-serif';
  ctx.fillStyle = '#7d7061';
  ctx.fillText(sub, cx, cy + S * 0.245);

  // 中心装饰细环
  ctx.strokeStyle = 'rgba(90,75,58,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, S * 0.085, 0, Math.PI * 2); ctx.stroke();

  const map = toTexture(c, { srgb: true, wrap: false });
  // 表盘刻度线/数字关闭 mipmap 预缩小，避免细线被平均成浅灰导致表盘发白
  map.minFilter = THREE.LinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  map.anisotropy = Math.min(4, maxAnisotropy);
  map.needsUpdate = true;
  return map;
}

// ---------------- 机身铭牌 ----------------
function createNameplateTexture() {
  const W = 1024, H = 256;
  const { c, ctx } = makeCanvas(W, H);
  const rand = mulberry32(1961);

  // 拉丝黄铜底
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#e3c07a'); g.addColorStop(0.5, '#cfa65c'); g.addColorStop(1, '#b88d43');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2200; i++) {
    const y = rand() * H;
    ctx.fillStyle = `rgba(255,248,225,${rand() * 0.12})`;
    ctx.fillRect(rand() * W, y, 120 + rand() * 300, 1);
  }

  // 边框
  ctx.strokeStyle = '#4d3517'; ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = 'rgba(255,245,215,0.7)'; ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  // 左侧徽章圆标
  ctx.beginPath(); ctx.arc(105, H / 2, 68, 0, Math.PI * 2);
  ctx.strokeStyle = '#3d2912'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#3d2912';
  ctx.font = '700 62px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('E', 105, H / 2 + 4);

  // 主文字
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2e1f0e';
  ctx.font = '700 74px Georgia, "Times New Roman", serif';
  ctx.fillText('OFFICINA E61', 200, 106);
  ctx.font = '600 29px "Helvetica Neue", sans-serif';
  ctx.fillText('DOPPIA CALDAIA  ·  MILANO  ·  SERIE 1961', 204, 166);

  // 意大利三色小条 + 序列号
  const fx = 204, fy = 190;
  ctx.fillStyle = '#2c7a4c'; ctx.fillRect(fx, fy, 30, 14);
  ctx.fillStyle = '#f7f2e6'; ctx.fillRect(fx + 30, fy, 30, 14);
  ctx.fillStyle = '#bc382b'; ctx.fillRect(fx + 60, fy, 30, 14);
  ctx.fillStyle = '#4d3517';
  ctx.font = '600 21px monospace';
  ctx.fillText('S/N 61-02061-IT', fx + 82, fy + 8);

  // 四角铆钉
  for (const [x, y] of [[38, 38], [W - 38, 38], [38, H - 38], [W - 38, H - 38]]) {
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#8b672e'; ctx.fill();
    ctx.beginPath(); ctx.arc(x - 2, y - 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#f3d999'; ctx.fill();
  }

  return toTexture(c, { srgb: true, wrap: false });
}

// ---------------- 烟雾粒子柔云贴图 ----------------
function createSmokeTexture() {
  const S = 128;
  const { c, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return toTexture(c, { wrap: false });
}

// ---------------- 接触柔影 AO 贴图 ----------------
export function createContactShadowTexture() {
  const S = 256;
  const { c, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.12, S / 2, S / 2, S * 0.5);
  g.addColorStop(0, 'rgba(48,34,20,0.46)');
  g.addColorStop(0.45, 'rgba(48,34,20,0.24)');
  g.addColorStop(1, 'rgba(48,34,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return toTexture(c, { srgb: true, wrap: false });
}

// ---------------- 数字温显屏 ----------------
export function createPIDScreen() {
  const W = 512, H = 224;
  const { c, ctx } = makeCanvas(W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  function update(tempC, active, steamOn) {
    ctx.fillStyle = '#0d1216';
    ctx.fillRect(0, 0, W, H);

    // 内框微光
    ctx.strokeStyle = 'rgba(255,170,80,0.16)';
    ctx.lineWidth = 4; ctx.strokeRect(10, 10, W - 20, H - 20);

    // 主温度大字（琥珀色 LED）
    ctx.fillStyle = active ? '#ffbe5c' : '#ffa63d';
    ctx.shadowColor = 'rgba(255, 150, 40, 0.65)';
    ctx.shadowBlur = 18;
    ctx.font = '700 104px "Consolas", "Courier New", monospace';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(tempC.toFixed(1), 372, 112);
    ctx.font = '700 44px sans-serif';
    ctx.fillText('°C', 456, 96);
    ctx.shadowBlur = 0;

    // 左侧小字
    ctx.textAlign = 'left';
    ctx.fillStyle = active ? '#7be3a1' : '#d89244';
    ctx.font = '700 26px "Consolas", monospace';
    ctx.fillText(active ? 'BREW' : 'READY', 30, 66);
    ctx.fillStyle = '#9aabb8';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(steamOn ? 'VAPORE' : '2nd 125°', 30, 118);
    ctx.fillStyle = '#657784';
    ctx.font = '600 20px "Consolas", monospace';
    ctx.fillText('PID', 30, 166);

    tex.needsUpdate = true;
  }
  update(93.5, false, false);
  return { texture: tex, update };
}

// ---------------- 材质与皮肤总装 ----------------
export function createMaterialLibrary() {
  const brushed = createBrushedMaps(11);
  const brassBrush = createBrushedMaps(23);
  const walnutMaps = createWoodMaps('walnut');
  const oakMaps = createWoodMaps('oak');
  const powder = createPowderMaps();
  const perf = createPerforatedMaps();
  const grounds = createGroundsMaps();
  const crema = createCremaTexture();
  const pcb = createPCBMaps();

  const mats = {
    // 镀铬亮面（细微程序化粗糙度贴图）
    chrome: new THREE.MeshStandardMaterial({
      color: 0xf1f3f5, metalness: 1.0, roughness: 0.13,
      roughnessMap: brushed.roughnessMap, bumpMap: brushed.bumpMap, bumpScale: 0.0012,
      envMapIntensity: 1.5,
    }),
    chromeSoft: new THREE.MeshStandardMaterial({
      color: 0xdfe3e7, metalness: 0.95, roughness: 0.25,
      roughnessMap: brushed.roughnessMap, bumpMap: brushed.bumpMap, bumpScale: 0.0015,
      envMapIntensity: 1.2,
    }),
    // 拉丝不锈钢机身
    steelBrushed: new THREE.MeshStandardMaterial({
      color: 0xd7d9dd, metalness: 0.92, roughness: 0.33,
      map: brushed.map, bumpMap: brushed.bumpMap, bumpScale: 0.003, roughnessMap: brushed.roughnessMap,
      envMapIntensity: 1.3,
    }),
    steelFine: new THREE.MeshStandardMaterial({
      color: 0xcdd1d5, metalness: 0.9, roughness: 0.36,
      map: brushed.map, bumpMap: brushed.bumpMap, bumpScale: 0.002, roughnessMap: brushed.roughnessMap,
      envMapIntensity: 1.1,
    }),
    // 冲孔格栅
    grille: new THREE.MeshStandardMaterial({
      color: 0xe3e5e8, metalness: 0.9, roughness: 0.32,
      map: perf.map, bumpMap: perf.bumpMap, bumpScale: 0.008,
      roughnessMap: perf.roughnessMap, alphaMap: perf.alphaMap, alphaTest: 0.5,
      side: THREE.DoubleSide, envMapIntensity: 1.15,
    }),
    // 黄铜 & 紫铜
    brass: new THREE.MeshStandardMaterial({
      color: 0xd9ac57, metalness: 0.94, roughness: 0.27,
      map: brassBrush.map, bumpMap: brassBrush.bumpMap, bumpScale: 0.0025, roughnessMap: brassBrush.roughnessMap,
      envMapIntensity: 1.35,
    }),
    brassPolished: new THREE.MeshStandardMaterial({
      color: 0xe3b863, metalness: 0.96, roughness: 0.2,
      roughnessMap: brushed.roughnessMap, envMapIntensity: 1.35,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xc9794f, metalness: 0.94, roughness: 0.28,
      map: brassBrush.map, roughnessMap: brushed.roughnessMap, envMapIntensity: 1.25,
    }),
    // 磨砂外壳（颜色由皮肤控制，贴图提供细颗粒 color/bump/roughness）
    shellPaint: new THREE.MeshStandardMaterial({
      color: 0x2d2d2f, metalness: 0.3, roughness: 0.6,
      map: powder.map, bumpMap: powder.bumpMap, bumpScale: 0.0035, roughnessMap: powder.roughnessMap,
      envMapIntensity: 1.05,
    }),
    // 木材
    walnut: new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.56,
      map: walnutMaps.map, bumpMap: walnutMaps.bumpMap, bumpScale: 0.012, roughnessMap: walnutMaps.roughnessMap,
      clearcoat: 0.38, clearcoatRoughness: 0.38, envMapIntensity: 0.85,
    }),
    oak: new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.58,
      map: oakMaps.map, bumpMap: oakMaps.bumpMap, bumpScale: 0.014, roughnessMap: oakMaps.roughnessMap,
      clearcoat: 0.32, clearcoatRoughness: 0.42, envMapIntensity: 0.85,
    }),
    // 黑色防烫橡胶 / 密封圈
    rubber: new THREE.MeshLambertMaterial({
      color: 0x222224, bumpMap: powder.bumpMap, bumpScale: 0.002,
    }),
    bakelite: new THREE.MeshStandardMaterial({
      color: 0x232326, metalness: 0.1, roughness: 0.38,
      bumpMap: powder.bumpMap, bumpScale: 0.0008,
    }),
    // 玻璃：高透高光物理材质（看清内部水位与刻度）
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xeaf6ff, metalness: 0.06, roughness: 0.04,
      transparent: true, opacity: 0.24, depthWrite: false,
      clearcoat: 0.6, clearcoatRoughness: 0.04, ior: 1.5,
      specularIntensity: 1.0, specularColor: 0xffffff, envMapIntensity: 1.75,
      side: THREE.DoubleSide,
    }),
    glassEdge: new THREE.MeshPhysicalMaterial({
      color: 0xdff0f8, metalness: 0.05, roughness: 0.05,
      transparent: true, opacity: 0.48, depthWrite: false,
      clearcoat: 0.5, ior: 1.5, envMapIntensity: 1.5,
    }),
    gaugeGlass: new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.04,
      transparent: true, opacity: 0.04, depthWrite: false,
      clearcoat: 0.4, clearcoatRoughness: 0.04, envMapIntensity: 0.85,
    }),
    // 水箱水体
    tankWater: new THREE.MeshPhysicalMaterial({
      color: 0x1f92dc, metalness: 0.0, roughness: 0.08,
      transparent: true, opacity: 0.76, depthWrite: false,
      clearcoat: 0.6, envMapIntensity: 0.8,
    }),
    waterSurface: new THREE.MeshPhysicalMaterial({
      color: 0x7fd4ff, metalness: 0.0, roughness: 0.06,
      transparent: true, opacity: 0.88, depthWrite: false,
      clearcoat: 0.6, envMapIntensity: 0.9,
    }),
    // 内部结构
    darkMetal: new THREE.MeshStandardMaterial({
      color: 0x35383c, metalness: 0.72, roughness: 0.46,
      map: powder.map, roughnessMap: powder.roughnessMap,
    }),
    castAluminum: new THREE.MeshStandardMaterial({
      color: 0xb4b8bd, metalness: 0.82, roughness: 0.52,
      bumpMap: powder.bumpMap, bumpScale: 0.006, roughnessMap: powder.roughnessMap,
    }),
    ceramic: new THREE.MeshPhysicalMaterial({
      color: 0xf7f4ee, metalness: 0.0, roughness: 0.14,
      roughnessMap: powder.roughnessMap, clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.0,
    }),
    porcelainCream: new THREE.MeshPhysicalMaterial({
      color: 0xefe5d2, metalness: 0.0, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.08,
    }),
    grounds: new THREE.MeshLambertMaterial({
      color: 0xffffff, map: grounds.map, bumpMap: grounds.bumpMap, bumpScale: 0.025,
    }),
    espressoLiquid: new THREE.MeshStandardMaterial({
      color: 0x3d1c0a, metalness: 0.0, roughness: 0.16, envMapIntensity: 1.2,
    }),
    cremaTop: new THREE.MeshStandardMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.42,
      map: crema.map, roughnessMap: crema.roughnessMap, bumpMap: crema.bumpMap, bumpScale: 0.004,
    }),
    pcb: new THREE.MeshStandardMaterial({
      color: 0xffffff, metalness: 0.25, roughness: 0.5,
      map: pcb.map, roughnessMap: pcb.roughnessMap, bumpMap: pcb.bumpMap, bumpScale: 0.004,
    }),
    absBox: new THREE.MeshStandardMaterial({
      color: 0x3d4045, metalness: 0.1, roughness: 0.62,
      map: powder.map, bumpMap: powder.bumpMap, bumpScale: 0.002, roughnessMap: powder.roughnessMap,
    }),
    orangePilot: new THREE.MeshStandardMaterial({
      color: 0xff8c2a, emissive: 0xff6a10, emissiveIntensity: 1.6, roughness: 0.25,
    }),
    greenPilot: new THREE.MeshStandardMaterial({
      color: 0x5ce08c, emissive: 0x2ec866, emissiveIntensity: 1.3, roughness: 0.25,
    }),
    nameplate: new THREE.MeshStandardMaterial({
      color: 0xffffff, metalness: 0.78, roughness: 0.34,
      map: createNameplateTexture(), roughnessMap: brushed.roughnessMap, envMapIntensity: 1.1,
    }),
    smokeSprite: createSmokeTexture(),
  };

  // 表盘（哑光珐琅纸质，避免环境高光洗掉黑色刻度字）
  mats.dialBrew = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.2,
    map: createGaugeDialTexture({ title: 'ESPRESSO', sub: 'PRESSIONE ESTRAZIONE', green: [8, 10], red: [13, 16], majorEvery: 2 }),
  });
  mats.dialBoiler = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.2,
    map: createGaugeDialTexture({ title: 'CALDAIA', sub: 'PRESSIONE VAPORE', green: [1, 2.6], red: [12, 16], majorEvery: 2 }),
  });

  const skins = {
    silver: {
      caption: '拉丝不锈钢 × 北美黑胡桃木',
      shellMat: 'steelBrushed',
      shellColor: '#d7d9dd', shellMetal: 0.92, shellRough: 0.34, shellCoat: 0,
      woodMat: mats.walnut,
      accentBrass: false,
    },
    black: {
      caption: '磨砂炭黑喷砂 × 黄铜饰件',
      shellMat: 'shellPaint',
      shellColor: '#262729', shellMetal: 0.34, shellRough: 0.6, shellCoat: 0.12,
      woodMat: mats.walnut,
      accentBrass: true,
    },
    cream: {
      caption: '奶油白烤漆 × 深橡木',
      shellMat: 'shellPaint',
      shellColor: '#f1eadb', shellMetal: 0.08, shellRough: 0.4, shellCoat: 0.45,
      woodMat: mats.oak,
      accentBrass: false,
    },
    green: {
      caption: '意式复古绿 × 胡桃木',
      shellMat: 'shellPaint',
      shellColor: '#27493d', shellMetal: 0.18, shellRough: 0.42, shellCoat: 0.5,
      woodMat: mats.walnut,
      accentBrass: false,
    },
  };

  function applySkin(key, root) {
    const s = skins[key] || skins.silver;
    mats.shellPaint.color.set(s.shellColor);
    mats.shellPaint.metalness = s.shellMetal;
    mats.shellPaint.roughness = s.shellRough;

    root.traverse((obj) => {
      if (!obj.isMesh || !obj.userData.role) return;
      const role = obj.userData.role;
      if (role === 'shell') {
        obj.material = s.shellMat === 'steelBrushed' ? mats.steelBrushed : mats.shellPaint;
      } else if (role === 'wood') {
        obj.material = s.woodMat;
      } else if (role === 'accent') {
        obj.material = s.accentBrass ? mats.brassPolished : mats.chrome;
      }
    });
    return s;
  }

  return { mats, skins, applySkin };
}
