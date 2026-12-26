// 程序化宣纸底纹、远中近山岚、庭院枯枝、云岚贴图与持久墨迹画布缓存

import { PALETTE, WORLD } from './levels.js';
import { createRng } from './utils.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export class SceneTextures {
  constructor() {
    this.paper = this._buildPaperTexture(WORLD.width, WORLD.height);
    this.mistSprite = this._buildMistSprite(520, 110);
    this.vignette = this._buildVignette(WORLD.width, WORLD.height);
    this.farMountain = null;
    this.midLayer = null;
    this.branchLeft = null;
    this.branchRight = null;
    this.groundBase = null;
    this.lanternLayer = null;
    this.inkGround = makeCanvas(WORLD.width, 160);
    this.inkCtx = this.inkGround.getContext('2d');
    this.currentLevelId = -1;
  }

  _buildPaperTexture(w, h) {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rng = createRng(90210);

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#f4eee2');
    grad.addColorStop(0.55, '#eee6d6');
    grad.addColorStop(1, '#e5dac4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 42; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const rx = 85 + rng() * 240;
      const ry = 55 + rng() * 150;
      const g = ctx.createRadialGradient(x, y, 4, x, y, Math.max(rx, ry));
      const warm = rng() < 0.65;
      g.addColorStop(0, warm ? 'rgba(182, 163, 130, 0.07)' : 'rgba(255, 250, 240, 0.1)');
      g.addColorStop(1, 'rgba(182, 163, 130, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.lineCap = 'round';
    for (let i = 0; i < 980; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const len = 8 + rng() * 28;
      const ang = rng() * Math.PI * 2;
      const cx = x + Math.cos(ang + (rng() - 0.5) * 0.7) * len * 0.5;
      const cy = y + Math.sin(ang + (rng() - 0.5) * 0.7) * len * 0.5;
      const ex = x + Math.cos(ang) * len;
      const ey = y + Math.sin(ang) * len;
      ctx.strokeStyle = rng() < 0.55
        ? `rgba(116, 98, 74, ${0.03 + rng() * 0.045})`
        : `rgba(255, 252, 244, ${0.08 + rng() * 0.09})`;
      ctx.lineWidth = 0.6 + rng() * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();
    }

    for (let i = 0; i < 1600; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const sz = rng() < 0.85 ? 1 : 1.7;
      ctx.fillStyle = rng() < 0.65
        ? `rgba(52, 44, 34, ${0.03 + rng() * 0.06})`
        : `rgba(255, 252, 245, ${0.08 + rng() * 0.08})`;
      ctx.fillRect(x, y, sz, sz);
    }

    return c;
  }

  _buildMistSprite(w, h) {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.scale(1, h / w);
    const r = w * 0.5;
    const g = ctx.createRadialGradient(r, r, r * 0.05, r, r, r);
    g.addColorStop(0, 'rgba(246, 241, 230, 0.52)');
    g.addColorStop(0.5, 'rgba(232, 225, 210, 0.25)');
    g.addColorStop(1, 'rgba(239, 232, 218, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return c;
  }

  _buildVignette(w, h) {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.29, w * 0.5, h * 0.5, w * 0.71);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.75, 'rgba(72, 56, 38, 0.05)');
    g.addColorStop(1, 'rgba(42, 34, 24, 0.24)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return c;
  }

  prepareLevel(level) {
    if (this.currentLevelId === level.id) return;
    this.currentLevelId = level.id;
    const atmo = level.atmosphere;
    const rng = createRng(level.seed);

    this.farMountain = this._buildMountainLayer(WORLD.width + 160, WORLD.height, rng, {
      baseY: 432,
      amp: atmo.hasCliff ? 245 : 185,
      color: atmo.mountainTint,
      alpha: 0.36,
      sharpness: atmo.hasCliff ? 1.85 : 1.25,
    });

    this.midLayer = this._buildMidLayer(WORLD.width + 200, WORLD.height, rng, atmo);
    this.branchLeft = this._buildDryBranch(rng, 'left', atmo.hasCliff);
    this.branchRight = this._buildDryBranch(rng, 'right', atmo.hasCliff);
    this.groundBase = this._buildGroundBase(WORLD.width + 440, WORLD.height - WORLD.groundY + 70, rng, atmo);
    this.lanternLayer = this._buildLanternLayer(WORLD.width, 200, atmo);
    this.clearGroundInk();
  }

  clearGroundInk() {
    this.inkCtx.clearRect(0, 0, this.inkGround.width, this.inkGround.height);
  }

  stampInk(worldX, radius = 8, isCinnabar = false, isStreak = false) {
    const ctx = this.inkCtx;
    const localX = worldX;
    const localY = 46 + (Math.random() - 0.5) * 26;
    ctx.save();
    ctx.translate(localX, localY);
    if (isStreak) {
      const len = radius * (2.6 + Math.random() * 2.8);
      ctx.fillStyle = isCinnabar ? 'rgba(180, 44, 34, 0.72)' : 'rgba(27, 27, 30, 0.62)';
      ctx.beginPath();
      ctx.ellipse(0, 0, len, Math.max(1.8, radius * 0.24), (Math.random() - 0.5) * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = isCinnabar ? 'rgba(176, 42, 32, 0.76)' : 'rgba(27, 27, 30, 0.68)';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.32, Math.max(2, radius * 0.34), 0, 0, Math.PI * 2);
      ctx.fill();
      const specks = Math.min(5, Math.floor(radius * 0.5));
      for (let i = 0; i < specks; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = radius * (0.9 + Math.random() * 1.5);
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(ang) * dist,
          Math.sin(ang) * dist * 0.35,
          1.2 + Math.random() * 2.2,
          0.9 + Math.random() * 1.1,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }

  stampScuff(worldX, dir = 1) {
    const ctx = this.inkCtx;
    ctx.save();
    ctx.strokeStyle = 'rgba(72, 62, 48, 0.15)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const y = 44 + (Math.random() - 0.5) * 8;
    ctx.beginPath();
    ctx.moveTo(worldX - dir * 6, y);
    ctx.lineTo(worldX + dir * (12 + Math.random() * 14), y + (Math.random() - 0.5) * 2);
    ctx.stroke();
    ctx.restore();
  }

  _buildMountainLayer(w, h, rng, opt) {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    const pts = [];
    const steps = 68;
    const p1 = rng() * 6.28;
    const p2 = rng() * 6.28;
    const p3 = rng() * 6.28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      let wave =
        Math.sin(t * Math.PI * 2.1 + p1) * 0.5 +
        Math.sin(t * Math.PI * 4.7 + p2) * 0.28 +
        Math.sin(t * Math.PI * 9.3 + p3) * 0.14;
      wave = Math.abs(wave) * opt.sharpness;
      const saddle = 0.72 + Math.pow((t - 0.5) * 2, 2) * 0.68;
      const y = opt.baseY - wave * opt.amp * saddle * 0.62 - rng() * 7;
      pts.push({ x: (i / steps) * w, y });
    }

    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const g = ctx.createLinearGradient(0, opt.baseY - opt.amp, 0, opt.baseY + 95);
    g.addColorStop(0, opt.color);
    g.addColorStop(0.68, opt.color);
    g.addColorStop(1, 'rgba(239, 232, 218, 0)');
    ctx.globalAlpha = opt.alpha;
    ctx.fillStyle = g;
    ctx.fill();

    // 淡墨山脊皴笔与披麻皴
    ctx.globalAlpha = opt.alpha * 0.78;
    ctx.strokeStyle = PALETTE.smoke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    ctx.globalAlpha = opt.alpha * 0.35;
    ctx.lineWidth = 1;
    for (let i = 4; i < pts.length - 4; i += 3) {
      const p = pts[i];
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 4);
      ctx.quadraticCurveTo(p.x + (rng() - 0.5) * 24, p.y + 38, p.x + (rng() - 0.5) * 44, p.y + 72);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    return c;
  }

  _buildMidLayer(w, h, rng, atmo) {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    // 中景山峦脊线
    const ridgePts = [];
    const steps = 56;
    const p1 = rng() * 6.28;
    const p2 = rng() * 6.28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const flank = atmo.hasCliff ? 0.48 + Math.pow((t - 0.5) * 2, 2) * 1.15 : 0.74 + Math.pow((t - 0.5) * 2, 2) * 0.52;
      const ridge = Math.sin(t * Math.PI * 3.1 + p1) * 0.45 + Math.cos(t * Math.PI * 6.2 + p2) * 0.25 + 0.85;
      const y = 492 - ridge * (atmo.hasCliff ? 124 : 84) * flank;
      ridgePts.push({ x: t * w, y });
    }

    ctx.beginPath();
    ctx.moveTo(0, WORLD.groundY);
    for (const p of ridgePts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(w, WORLD.groundY);
    ctx.closePath();

    const g = ctx.createLinearGradient(0, 340, 0, WORLD.groundY);
    g.addColorStop(0, atmo.midMountainTint);
    g.addColorStop(0.75, 'rgba(130, 128, 120, 0.24)');
    g.addColorStop(1, 'rgba(239, 232, 218, 0)');
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = g;
    ctx.fill();
    ctx.globalAlpha = 1;

    // 远山孤亭：精确锚定在真实山脊顶点上，绝不悬空！
    const startIdx = atmo.hasCliff ? 8 : 34;
    const endIdx = atmo.hasCliff ? 20 : 48;
    let peak = ridgePts[startIdx];
    for (let i = startIdx; i <= endIdx; i++) {
      if (ridgePts[i].y < peak.y) peak = ridgePts[i];
    }
    ctx.save();
    ctx.translate(peak.x, peak.y - 12);
    ctx.fillStyle = 'rgba(42, 42, 44, 0.52)';
    // 石台基座向下扎入山脊
    ctx.fillRect(-16, 12, 32, 16);
    ctx.fillRect(-12, -1, 2.5, 14);
    ctx.fillRect(9.5, -1, 2.5, 14);
    ctx.beginPath();
    ctx.moveTo(-27, 0);
    ctx.quadraticCurveTo(0, -14, 27, 0);
    ctx.quadraticCurveTo(0, -4, -27, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-15, -7);
    ctx.quadraticCurveTo(0, -19, 15, -7);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-1, -22, 2, 7);
    ctx.restore();

    // 错落宋式粉墙黛瓦矮墙（带月洞门与飞檐收口，彻底告别死板水平直线）
    if (atmo.hasCliff) {
      // 孤峰残石栏
      const wallTop = WORLD.groundY - 40;
      ctx.fillStyle = 'rgba(54, 53, 50, 0.34)';
      for (let x = 90; x < w - 90; x += 130) {
        if (x > w * 0.38 && x < w * 0.62) continue; // 中央留出悬崖云海视野
        ctx.fillRect(x, wallTop, 16, 44);
        ctx.fillRect(x - 3, wallTop - 3, 22, 5);
        ctx.fillStyle = 'rgba(54, 53, 50, 0.22)';
        ctx.fillRect(x + 16, wallTop + 14, 114, 5);
        ctx.fillRect(x + 16, wallTop + 28, 114, 12);
        ctx.fillStyle = 'rgba(54, 53, 50, 0.34)';
      }
    } else {
      // 左右两侧退隐的粉墙黛瓦，中央留出远山雾气留白
      const drawWallWing = (wx, ww, wh, roofRight = false) => {
        const top = WORLD.groundY - wh;
        const wg = ctx.createLinearGradient(wx, top, wx + ww, top);
        if (roofRight) {
          wg.addColorStop(0, 'rgba(232, 224, 208, 0.05)');
          wg.addColorStop(0.25, 'rgba(232, 224, 208, 0.62)');
          wg.addColorStop(1, 'rgba(232, 224, 208, 0.72)');
        } else {
          wg.addColorStop(0, 'rgba(232, 224, 208, 0.72)');
          wg.addColorStop(0.75, 'rgba(232, 224, 208, 0.62)');
          wg.addColorStop(1, 'rgba(232, 224, 208, 0.05)');
        }
        ctx.fillStyle = wg;
        ctx.fillRect(wx, top, ww, wh + 8);

        // 斑驳霉迹与墙缝
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = `rgba(116, 102, 82, ${0.04 + rng() * 0.06})`;
          ctx.fillRect(wx + rng() * (ww - 40), top + 14 + rng() * 18, 22 + rng() * 44, 16 + rng() * 28);
        }

        // 起翘黛瓦顶
        ctx.fillStyle = 'rgba(46, 46, 48, 0.48)';
        ctx.beginPath();
        const eaveX = roofRight ? wx - 10 : wx + ww + 10;
        if (roofRight) {
          ctx.moveTo(wx + ww + 12, top + 2);
          ctx.lineTo(wx + 24, top + 2);
          ctx.quadraticCurveTo(wx, top - 6, eaveX, top - 8);
          ctx.lineTo(eaveX + 6, top + 10);
          ctx.lineTo(wx + ww + 12, top + 12);
        } else {
          ctx.moveTo(wx - 12, top + 2);
          ctx.lineTo(wx + ww - 24, top + 2);
          ctx.quadraticCurveTo(wx + ww, top - 6, eaveX, top - 8);
          ctx.lineTo(eaveX - 6, top + 10);
          ctx.lineTo(wx - 12, top + 12);
        }
        ctx.closePath();
        ctx.fill();

        // 屋脊细线
        ctx.strokeStyle = 'rgba(32, 32, 34, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let tx = wx + 18; tx < wx + ww - 18; tx += 18) {
          ctx.moveTo(tx, top + 2);
          ctx.lineTo(tx, top + 10);
        }
        ctx.stroke();
      };

      drawWallWing(0, 410, atmo.wallHeight, false);
      drawWallWing(w - 430, 430, atmo.wallHeight - 6, true);

      // 中央极淡远景圆门轮廓（带细墙框与雾化过渡，一眼读出庭院月洞门）
      ctx.save();
      const gateX = w * 0.5;
      const gateY = WORLD.groundY - 40;
      ctx.strokeStyle = 'rgba(116, 108, 94, 0.16)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(gateX, gateY, 82, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(66, 62, 54, 0.18)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(gateX, gateY, 77, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gateX, gateY, 87, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.restore();
    }

    if (atmo.hasTempleCorner) {
      ctx.save();
      ctx.fillStyle = 'rgba(28, 28, 30, 0.86)';
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(295, 0);
      ctx.quadraticCurveTo(230, 38, 175, 58);
      ctx.quadraticCurveTo(212, 54, 240, 42);
      ctx.quadraticCurveTo(188, 72, 118, 86);
      ctx.lineTo(-10, 112);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(36, 86, 16, 120);
      ctx.restore();
    }

    return c;
  }

  _buildDryBranch(rng, side = 'left', dramatic = false) {
    const c = makeCanvas(420, 260);
    const ctx = c.getContext('2d');
    ctx.save();
    if (side === 'right') {
      ctx.translate(420, 0);
      ctx.scale(-1, 1);
    }

    const drawTwig = (x, y, ang, len, width, depth) => {
      if (depth <= 0 || width < 0.7) return;
      const bends = dramatic ? 0.38 : 0.28;
      const mx = x + Math.cos(ang + (rng() - 0.4) * bends) * len * 0.52;
      const my = y + Math.sin(ang + (rng() - 0.4) * bends) * len * 0.52;
      const ex = x + Math.cos(ang + (rng() - 0.5) * 0.22) * len;
      const ey = y + Math.sin(ang + (rng() - 0.5) * 0.22) * len;

      ctx.strokeStyle = depth > 2 ? 'rgba(38, 31, 26, 0.72)' : 'rgba(54, 44, 34, 0.48)';
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();

      if (depth <= 2 && rng() < 0.5) {
        ctx.fillStyle = dramatic && rng() < 0.38
          ? 'rgba(184, 50, 39, 0.52)'
          : 'rgba(42, 38, 34, 0.42)';
        ctx.beginPath();
        ctx.ellipse(ex + (rng() - 0.5) * 8, ey + (rng() - 0.5) * 6, 3.2 + rng() * 3.2, 1.8 + rng() * 1.8, rng() * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      const sub = depth > 2 ? 2 : rng() < 0.68 ? 2 : 1;
      for (let i = 0; i < sub; i++) {
        const branchAng = ang + (i === 0 ? -0.28 - rng() * 0.24 : 0.3 + rng() * 0.28);
        drawTwig(ex, ey, branchAng, len * (0.62 + rng() * 0.14), width * 0.62, depth - 1);
      }
    };

    // 起点略低，避开顶部 HUD 姓名与架势条区域
    const startY = side === 'left' ? 118 : 126;
    drawTwig(-12, startY, side === 'left' ? 0.18 : 0.12, dramatic ? 104 : 88, dramatic ? 11 : 8.5, 4);
    ctx.restore();
    return c;
  }

  _buildLanternLayer(w, h, atmo) {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const baseY = h - 18;

    const drawLantern = (bx) => {
      ctx.save();
      ctx.translate(bx, baseY);

      // 投影
      ctx.fillStyle = 'rgba(27, 27, 30, 0.18)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 34, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // 阶石底座
      ctx.fillStyle = '#332f2b';
      ctx.fillRect(-24, -10, 48, 12);
      ctx.fillStyle = '#47423c';
      ctx.fillRect(-18, -22, 36, 12);

      // 石柱身
      ctx.fillStyle = '#3d3934';
      ctx.beginPath();
      ctx.moveTo(-11, -22);
      ctx.lineTo(-9, -86);
      ctx.lineTo(9, -86);
      ctx.lineTo(11, -22);
      ctx.closePath();
      ctx.fill();
      // 柱面石苔亮缘
      ctx.fillStyle = 'rgba(232, 224, 210, 0.18)';
      ctx.fillRect(-8, -84, 4, 58);

      // 朱砂旧符签
      ctx.fillStyle = 'rgba(184, 50, 39, 0.68)';
      ctx.fillRect(-2.5, -68, 5, 16);

      // 灯座承盘
      ctx.fillStyle = '#2d2a26';
      ctx.fillRect(-18, -94, 36, 9);

      // 灯龛暖光
      const glow = ctx.createRadialGradient(0, -108, 2, 0, -108, 34);
      glow.addColorStop(0, 'rgba(244, 186, 108, 0.44)');
      glow.addColorStop(1, 'rgba(244, 186, 108, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -108, 34, 0, Math.PI * 2);
      ctx.fill();

      // 火袋边框
      ctx.fillStyle = '#38342f';
      ctx.fillRect(-14, -122, 28, 28);
      ctx.fillStyle = atmo.hasCliff ? 'rgba(234, 164, 96, 0.85)' : 'rgba(238, 184, 114, 0.72)';
      ctx.fillRect(-7, -116, 14, 16);
      ctx.fillStyle = '#38342f';
      ctx.fillRect(-1, -116, 2, 16);

      // 飞檐笠顶与宝珠
      ctx.fillStyle = '#282522';
      ctx.beginPath();
      ctx.moveTo(-30, -120);
      ctx.quadraticCurveTo(0, -142, 30, -120);
      ctx.quadraticCurveTo(0, -125, -30, -120);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -138, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    drawLantern(WORLD.leftBound - 50);
    drawLantern(WORLD.rightBound + 50);
    return c;
  }

  _buildGroundBase(w, h, rng, atmo) {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');

    // 地面青石庭院 + 边界外延防镜头平移露边
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#d2c8b6');
    g.addColorStop(0.18, '#c5b9a3');
    g.addColorStop(0.65, '#b6a88f');
    g.addColorStop(1, '#9d8f78');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(27, 27, 30, 0.76)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    for (let x = 20; x <= w; x += 28) {
      ctx.lineTo(x, 6 + (rng() - 0.5) * 2.2);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(66, 54, 42, 0.28)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.lineTo(w, 11);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(62, 54, 44, 0.24)';
    ctx.lineWidth = 1.4;
    const rows = [34, 72, 118, 172];
    for (const ry of rows) {
      ctx.beginPath();
      ctx.moveTo(0, ry);
      for (let x = 0; x <= w; x += 48) {
        ctx.lineTo(x, ry + (rng() - 0.5) * 2.2);
      }
      ctx.stroke();
    }

    let prevY = 6;
    rows.forEach((ry, ri) => {
      const span = 128 + ri * 26;
      const offset = ri % 2 === 0 ? 0 : span * 0.5;
      for (let x = -offset; x < w + span; x += span) {
        const lean = ((x - w * 0.5) / w) * 32;
        ctx.beginPath();
        ctx.moveTo(x, prevY);
        ctx.lineTo(x + lean, ry);
        ctx.stroke();
        if (rng() < 0.45) {
          ctx.fillStyle = rng() < 0.5 ? 'rgba(255, 250, 240, 0.08)' : 'rgba(54, 45, 36, 0.06)';
          ctx.fillRect(x + 2, prevY + 2, span - 4, ry - prevY - 4);
        }
      }
      prevY = ry;
    });

    for (let i = 0; i < 60; i++) {
      const x = rng() * w;
      const y = 10 + rng() * 96;
      ctx.fillStyle = atmo.hasCliff
        ? `rgba(82, 74, 64, ${0.06 + rng() * 0.08})`
        : `rgba(88, 98, 82, ${0.06 + rng() * 0.09})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 12 + rng() * 34, 3 + rng() * 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const fg = ctx.createLinearGradient(0, h - 65, 0, h);
    fg.addColorStop(0, 'rgba(27, 27, 30, 0)');
    fg.addColorStop(1, 'rgba(27, 27, 30, 0.34)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, h - 65, w, 65);

    return c;
  }
}
