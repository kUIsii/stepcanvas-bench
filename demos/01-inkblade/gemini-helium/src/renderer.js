// 宋明淡彩水墨与宣纸版画 Canvas 2D 渲染器（精修版）

import { PALETTE, WORLD } from './levels.js';
import { clamp, createRng, easeOutCubic, lerp } from './utils.js';

export class InkRenderer {
  constructor(canvas, textures) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.textures = textures;
    this.bambooStalks = [];
    this.lastLevelSeed = -1;
    this.dpr = 1;
    this.viewW = WORLD.width;
    this.viewH = WORLD.height;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, rect.width || window.innerWidth);
    this.viewH = Math.max(240, rect.height || window.innerHeight);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
  }

  _ensureBamboo(level) {
    if (this.lastLevelSeed === level.seed) return;
    this.lastLevelSeed = level.seed;
    const rng = createRng(level.seed + 777);
    this.bambooStalks = [];
    const density = level.atmosphere.bambooDensity;
    const count = Math.round(16 * density);
    for (let i = 0; i < count; i++) {
      const onLeft = i % 2 === 0;
      let baseX = onLeft
        ? 30 + rng() * 270
        : WORLD.width - 280 + rng() * 250;
      // 略微避开远山孤亭正前方（第一/二关约 1000-1080）
      if (!level.atmosphere.hasCliff && baseX > 970 && baseX < 1090) {
        baseX = baseX < 1030 ? 945 : 1110;
      }
      const depth = 0.45 + rng() * 0.55;
      const segs = 6 + Math.floor(rng() * 3);
      const leaves = [];
      for (let s = 2; s < segs; s++) {
        if (rng() < 0.78) {
          const clusterCount = 3 + Math.floor(rng() * 3);
          const dir = rng() < 0.5 ? -1 : 1;
          for (let l = 0; l < clusterCount; l++) {
            leaves.push({
              seg: s,
              angle: dir * (0.28 + rng() * 0.85) + (rng() - 0.5) * 0.32,
              len: 24 + rng() * 26,
              w: 4 + rng() * 3,
            });
          }
        }
      }
      this.bambooStalks.push({
        x: baseX,
        depth,
        lean: (rng() - 0.5) * 0.16,
        segH: (58 + rng() * 26) * (0.85 + depth * 0.25),
        segs,
        thick: (4 + rng() * 6.5) * depth,
        phase: rng() * Math.PI * 2,
        alpha: 0.14 + depth * 0.28,
        leaves,
      });
    }
    this.bambooStalks.sort((a, b) => a.depth - b.depth);
  }

  render(state) {
    const { level, player, boss, particles, cam, time, flashMode, flashAlpha, execCutLine, isTitle } = state;
    this.textures.prepareLevel(level);
    this._ensureBamboo(level);

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const scaleX = this.canvas.width / WORLD.width;
    const scaleY = this.canvas.height / WORLD.height;
    const coverScale = Math.max(scaleX, scaleY);
    const baseOffsetX = (this.canvas.width - WORLD.width * coverScale) * 0.5;
    const baseOffsetY = (this.canvas.height - WORLD.height * coverScale) * 0.55;

    ctx.save();
    ctx.translate(baseOffsetX, baseOffsetY);
    ctx.scale(coverScale, coverScale);

    // 宣纸底纹
    ctx.drawImage(this.textures.paper, 0, 0, WORLD.width, WORLD.height);

    const atmo = level.atmosphere;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD.groundY);
    skyGrad.addColorStop(0, atmo.tintTop);
    skyGrad.addColorStop(1, atmo.tintBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.groundY);

    // 淡日/薄月晕染
    this._drawSunWash(ctx, atmo, cam.x, time);

    // 远山视差
    const farShift = clamp(-cam.x * 0.08, -60, 60);
    ctx.drawImage(this.textures.farMountain, -80 + farShift, 0);

    // 中景峰峦 + 孤亭 + 宋式粉墙黛瓦
    const midShift = clamp(-cam.x * 0.18, -80, 80);
    ctx.drawImage(this.textures.midLayer, -100 + midShift, 0);

    // 远端流动淡墨云岚（预渲染精灵贴图）
    this._drawMistRibbons(ctx, time, atmo.mistDensity, 0.55, 290, 420);

    // 摇曳竹林
    this._drawBambooGrove(ctx, time, atmo.windBase, cam.x * 0.34);

    // 战斗镜头层
    ctx.save();
    const cx = WORLD.width * 0.5;
    const cy = WORLD.groundY - 120;
    ctx.translate(cx + cam.shakeX, cy + cam.shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cx - cam.x * 0.25, -cy);

    // 地面青石庭院（左右外延防平移露边）+ 持久墨迹缓冲 + 边界石灯笼
    ctx.drawImage(this.textures.groundBase, -220, WORLD.groundY - 6);
    ctx.drawImage(this.textures.inkGround, 0, WORLD.groundY - 46);
    ctx.drawImage(this.textures.lanternLayer, 0, WORLD.groundY - 182);

    // 贴地薄雾
    this._drawMistRibbons(ctx, time * 1.15, atmo.mistDensity, 0.42, WORLD.groundY - 78, WORLD.groundY - 18);

    // 接地墨影
    this._drawShadow(ctx, boss);
    this._drawShadow(ctx, player);

    // 瞬步/居合残影
    for (const img of particles.afterimages) {
      const t = 1 - clamp(img.age / img.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = t * 0.36;
      this._drawFighterFromPose(ctx, img.archetype, img.pose, img.facing, {
        isSilhouetteOnly: true,
        color: img.isPlayer ? PALETTE.inkMid : PALETTE.smoke,
      });
      ctx.restore();
    }

    // 干笔尘雾
    this._drawPuffs(ctx, particles.puffs);

    // 双方武者
    if (boss.isAlive() || boss.state === 'death') {
      this._drawFighter(ctx, boss, time, false);
    }
    this._drawFighter(ctx, player, time, true);

    // 飞白刀弧（平滑填充月牙 + 连续飞白干笔丝）
    this._drawSlashArcs(ctx, particles.slashes);

    // 波纹、火花、墨滴
    this._drawRings(ctx, particles.rings);
    this._drawSparks(ctx, particles.sparks);
    this._drawDrops(ctx, particles.drops);

    // 破防「斩」字朱砂印环
    if (!isTitle && boss.isStaggered() && boss.isAlive()) {
      this._drawExecuteSeal(ctx, boss, time);
    }

    // 杀意闪光与居合蓄势环
    this._drawKillGlints(ctx, boss, player, time);

    ctx.restore();

    // 飘落竹叶、微尘、细雨
    this._drawMotes(ctx, particles.motes, time);
    this._drawLeaves(ctx, particles.leaves);
    if (particles.rain.length) this._drawRain(ctx, particles.rain);

    // 两侧低位枯枝（柔化边框、避开顶部 HUD 文字区）
    const brShift = clamp(-cam.x * 0.14, -40, 40);
    ctx.globalAlpha = 0.82;
    ctx.drawImage(this.textures.branchLeft, -28 + brShift, 10);
    ctx.drawImage(this.textures.branchRight, WORLD.width - 392 + brShift, 14);
    ctx.globalAlpha = 1;

    // 居合处决横贯切线
    if (execCutLine && execCutLine.alpha > 0.01) {
      this._drawExecCutLine(ctx, execCutLine);
    }

    // 冲击闪屏
    if (flashAlpha > 0.01) {
      if (flashMode === 'paper') {
        ctx.fillStyle = `rgba(251, 246, 236, ${clamp(flashAlpha, 0, 0.86)})`;
      } else if (flashMode === 'ink') {
        ctx.fillStyle = `rgba(27, 27, 30, ${clamp(flashAlpha, 0, 0.4)})`;
      } else {
        ctx.fillStyle = `rgba(184, 50, 39, ${clamp(flashAlpha, 0, 0.25)})`;
      }
      ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    }

    // 预渲染版画暗角
    ctx.drawImage(this.textures.vignette, 0, 0);

    ctx.restore();
  }

  _drawSunWash(ctx, atmo, camX, time) {
    const sx = atmo.sunX - camX * 0.04;
    const sy = atmo.sunY + Math.sin(time * 0.3) * 2;
    const r = atmo.sunR;

    const halo = ctx.createRadialGradient(sx, sy, r * 0.3, sx, sy, r * 2.2);
    halo.addColorStop(0, 'rgba(252, 247, 235, 0.72)');
    halo.addColorStop(0.5, 'rgba(244, 236, 220, 0.3)');
    halo.addColorStop(1, 'rgba(239, 232, 218, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.fillStyle = atmo.hasCliff ? 'rgba(251, 245, 232, 0.78)' : 'rgba(249, 242, 228, 0.65)';
    ctx.strokeStyle = 'rgba(176, 152, 118, 0.24)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawMistRibbons(ctx, time, density, alphaScale, yMin, yMax) {
    const spr = this.textures.mistSprite;
    const count = 4;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const y = lerp(yMin, yMax, i / Math.max(1, count - 1));
      const drift = ((time * (14 + i * 6.5) + i * 330) % (WORLD.width + 640)) - 520;
      const w = 480 + (i % 2) * 180;
      const h = 72 + (i % 3) * 28;
      ctx.globalAlpha = clamp(density * alphaScale * (0.55 + (i % 2) * 0.25), 0.08, 0.65);
      ctx.drawImage(spr, drift, y - h * 0.5, w, h);
    }
    ctx.restore();
  }

  _drawBambooGrove(ctx, time, windBase, shiftX) {
    ctx.save();
    for (const s of this.bambooStalks) {
      const x0 = s.x - shiftX * s.depth;
      const swayAmt = (0.04 + windBase * 0.0012) * s.depth;
      const windWave = Math.sin(time * 1.15 + s.phase) * swayAmt + Math.sin(time * 2.4 + s.phase * 1.7) * swayAmt * 0.35;

      let cx = x0;
      let cy = WORLD.groundY + 12;
      const segPts = [{ x: cx, y: cy }];

      ctx.strokeStyle = `rgba(38, 43, 40, ${s.alpha})`;
      ctx.lineCap = 'butt';
      for (let i = 0; i < s.segs; i++) {
        const ratio = (i + 1) / s.segs;
        const ang = -Math.PI * 0.5 + s.lean + windWave * ratio * ratio * 1.7;
        const nx = cx + Math.cos(ang) * s.segH;
        const ny = cy + Math.sin(ang) * s.segH;
        ctx.lineWidth = Math.max(1.2, s.thick * (1 - ratio * 0.42));
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        ctx.fillStyle = `rgba(27, 30, 28, ${s.alpha * 1.15})`;
        ctx.beginPath();
        ctx.ellipse(nx, ny, ctx.lineWidth * 0.72, 1.5, ang + Math.PI * 0.5, 0, Math.PI * 2);
        ctx.fill();

        cx = nx;
        cy = ny;
        segPts.push({ x: cx, y: cy });
      }

      ctx.fillStyle = `rgba(36, 44, 38, ${s.alpha * 0.92})`;
      for (const lf of s.leaves) {
        const p = segPts[lf.seg];
        if (!p) continue;
        const flutter = Math.sin(time * 2.3 + s.phase + lf.seg) * 0.08;
        const cos = Math.cos(lf.angle + flutter + windWave * 0.65);
        const sin = Math.sin(lf.angle + flutter + windWave * 0.65);
        const lx = p.x + cos * lf.len;
        const ly = p.y + sin * lf.len;
        const mx = p.x + cos * lf.len * 0.42;
        const my = p.y + sin * lf.len * 0.42;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(mx - sin * lf.w, my + cos * lf.w, lx, ly);
        ctx.quadraticCurveTo(mx + sin * lf.w * 0.75, my - cos * lf.w * 0.75, p.x, p.y);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawShadow(ctx, f) {
    const hopLift = Math.max(0, WORLD.groundY - (f.lastPose ? Math.max(f.lastPose.frontFoot.y, f.lastPose.backFoot.y) : WORLD.groundY));
    const scale = clamp(1 - hopLift / 110, 0.55, 1);
    const rx = (f.archetype === 'saint' ? 46 : 40) * scale;
    ctx.save();
    ctx.fillStyle = `rgba(27, 27, 30, ${0.22 * scale})`;
    ctx.beginPath();
    ctx.ellipse(f.x, WORLD.groundY + 3, rx, 7.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(27, 27, 30, ${0.18 * scale})`;
    ctx.beginPath();
    ctx.ellipse(f.x, WORLD.groundY + 3, rx * 0.58, 4.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawFighter(ctx, fighter, time, isPlayer) {
    const pose = fighter.lastPose || fighter.computePose();
    this._drawFighterFromPose(ctx, fighter.archetype, pose, fighter.facing, {
      fighter,
      time,
      isPlayer,
      flashWhite: fighter.flashWhite > 0,
      flashCinnabar: fighter.flashCinnabar > 0,
    });
  }

  _drawClothRibbon(ctx, chain, widthStart, color, alpha = 1) {
    const nodes = chain.nodes;
    if (!nodes || nodes.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    const left = [];
    const right = [];
    for (let i = 0; i < nodes.length; i++) {
      const p = nodes[Math.max(0, i - 1)];
      const n = nodes[Math.min(nodes.length - 1, i + 1)];
      const dx = n.x - p.x;
      const dy = n.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const w = widthStart * (1 - i / (nodes.length * 1.08));
      left.push({ x: nodes[i].x + nx * w, y: nodes[i].y + ny * w });
      right.push({ x: nodes[i].x - nx * w, y: nodes[i].y - ny * w });
    }
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawFighterFromPose(ctx, arch, pose, f, opt = {}) {
    const sil = opt.isSilhouetteOnly;
    // 受击不把整个人刷成纯橙红，而是保持墨黑剪影 + 朱砂/骨白描边锋芒！
    const baseInk = sil ? opt.color || PALETTE.ink : PALETTE.ink;
    const clothSub = sil ? baseInk : arch === 'saint' ? '#2c2927' : arch === 'dual' ? '#282c2c' : '#252423';
    const accent = sil
      ? baseInk
      : arch === 'player'
        ? PALETTE.cinnabar
        : arch === 'saint'
          ? '#75573d'
          : arch === 'dual'
            ? '#47534f'
            : '#634932';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 后层飘带/披风（物理链）
    if (opt.fighter) {
      if (arch === 'player') {
        // 双股飞扬朱砂发带
        this._drawClothRibbon(ctx, opt.fighter.ribbon, 4.0, sil ? baseInk : PALETTE.cinnabar, sil ? 0.5 : 0.94);
        this._drawClothRibbon(ctx, opt.fighter.scarf, 2.2, sil ? baseInk : '#9c281f', sil ? 0.35 : 0.78);
      } else if (arch === 'ronin') {
        this._drawClothRibbon(ctx, opt.fighter.cloak, 12, sil ? baseInk : '#332d27', sil ? 0.42 : 0.92);
      } else if (arch === 'dual') {
        this._drawClothRibbon(ctx, opt.fighter.scarf, 6.8, sil ? baseInk : '#3c4542', sil ? 0.45 : 0.94);
        this._drawClothRibbon(ctx, opt.fighter.ribbon, 3.8, sil ? baseInk : PALETTE.cinnabar, sil ? 0.4 : 0.8);
      } else if (arch === 'saint') {
        this._drawClothRibbon(ctx, opt.fighter.cloak, 14.5, sil ? baseInk : '#2c2927', sil ? 0.45 : 0.94);
      }
    }

    // 剑刃先绘副手（双刀）
    if (pose.dualActive && !sil) {
      this._drawBlade(ctx, pose.offHand, pose.offTip, 4.0, '#eae3d5', PALETTE.ink, false);
    }

    // 脚踝与布鞋（先画在袴下摆后方，干净尖挺）
    const drawFoot = (fx, fy, col) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(fx - 7 * f, fy - 7);
      ctx.lineTo(fx + 5 * f, fy - 6);
      ctx.lineTo(fx + 10 * f, fy);
      ctx.lineTo(fx - 6 * f, fy);
      ctx.closePath();
      ctx.fill();
    };
    drawFoot(pose.backFoot.x, pose.backFoot.y, clothSub);
    drawFoot(pose.frontFoot.x, pose.frontFoot.y, baseInk);

    // 飘逸分层宽袴裙摆（带折痕与干笔层次，告别三角形方块）
    const hemBackY = pose.backFoot.y - 9;
    const hemFrontY = pose.frontFoot.y - 10;
    const windSway = opt.time ? Math.sin(opt.time * 4.5 + (opt.isPlayer ? 0 : 1.7)) * 3.5 : 0;

    // 后摆
    ctx.fillStyle = clothSub;
    ctx.beginPath();
    ctx.moveTo(pose.hip.x - 15 * f, pose.hip.y - 1);
    ctx.lineTo(pose.hip.x + 8 * f, pose.hip.y - 1);
    ctx.quadraticCurveTo(pose.backKnee.x + 6 * f, pose.backKnee.y, pose.backFoot.x + 6 * f, hemBackY);
    ctx.lineTo(pose.backFoot.x - (14 + windSway) * f, hemBackY + 1);
    ctx.quadraticCurveTo(pose.backKnee.x - 14 * f, pose.backKnee.y - 2, pose.hip.x - 15 * f, pose.hip.y - 1);
    ctx.closePath();
    ctx.fill();

    // 前摆
    ctx.fillStyle = baseInk;
    ctx.beginPath();
    ctx.moveTo(pose.hip.x - 6 * f, pose.hip.y - 2);
    ctx.lineTo(pose.hip.x + 15 * f, pose.hip.y - 1);
    ctx.quadraticCurveTo(pose.frontKnee.x + 12 * f, pose.frontKnee.y, pose.frontFoot.x + 11 * f, hemFrontY);
    ctx.lineTo(pose.frontFoot.x - 12 * f, hemFrontY + 2);
    ctx.quadraticCurveTo((pose.frontKnee.x + pose.backKnee.x) * 0.5, pose.hip.y + 18, pose.hip.x - 6 * f, pose.hip.y - 2);
    ctx.closePath();
    ctx.fill();

    // 袴面宣纸淡灰折痕（增加水墨立体层次）
    if (!sil) {
      ctx.strokeStyle = 'rgba(232, 224, 210, 0.2)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pose.hip.x + 2 * f, pose.hip.y + 5);
      ctx.quadraticCurveTo(pose.frontKnee.x + 2 * f, pose.frontKnee.y, pose.frontFoot.x + 2 * f, hemFrontY - 1);
      ctx.moveTo(pose.hip.x - 8 * f, pose.hip.y + 5);
      ctx.quadraticCurveTo(pose.backKnee.x - 5 * f, pose.backKnee.y, pose.backFoot.x - 4 * f, hemBackY - 1);
      ctx.stroke();
    }

    // 上身斜襟武衣（收腰、自然溜肩）
    ctx.fillStyle = baseInk;
    const sw = arch === 'saint' ? 19 : arch === 'dual' ? 13 : 15;
    const ww = arch === 'saint' ? 13 : 10;
    ctx.beginPath();
    ctx.moveTo(pose.neck.x - 7 * f, pose.neck.y + 2);
    ctx.quadraticCurveTo(pose.shoulder.x - (sw + 3) * f, pose.shoulder.y + 3, pose.shoulder.x - sw * f, pose.shoulder.y + 12);
    ctx.lineTo(pose.hip.x - ww * f, pose.hip.y + 5);
    ctx.lineTo(pose.hip.x + (ww + 3) * f, pose.hip.y + 5);
    ctx.lineTo(pose.shoulder.x + sw * f, pose.shoulder.y + 10);
    ctx.quadraticCurveTo(pose.shoulder.x + (sw + 2) * f, pose.shoulder.y + 1, pose.neck.x + 7 * f, pose.neck.y + 2);
    ctx.closePath();
    ctx.fill();

    // 剑圣/浪人宽袖外套披层
    if (arch === 'saint' || arch === 'ronin') {
      ctx.fillStyle = sil ? baseInk : arch === 'saint' ? '#302c2a' : '#2a2622';
      ctx.beginPath();
      ctx.moveTo(pose.shoulder.x - (sw + 4) * f, pose.shoulder.y + 2);
      ctx.lineTo(pose.shoulder.x + (sw - 1) * f, pose.shoulder.y + 3);
      ctx.quadraticCurveTo(pose.hip.x - 16 * f, pose.hip.y + 12, pose.hip.x - (24 + windSway) * f, pose.hip.y + 26);
      ctx.lineTo(pose.hip.x - (8 + windSway * 0.5) * f, pose.hip.y + 18);
      ctx.closePath();
      ctx.fill();
    }

    // 交领浅色里衣弧线 + 腰封与侧结垂带
    if (!sil) {
      ctx.strokeStyle = 'rgba(235, 227, 212, 0.36)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pose.neck.x + 5 * f, pose.neck.y + 2);
      ctx.lineTo(pose.hip.x + 2 * f, pose.hip.y - 3);
      ctx.stroke();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(pose.hip.x - (ww + 1) * f, pose.hip.y + 1);
      ctx.lineTo(pose.hip.x + (ww + 2) * f, pose.hip.y + 1);
      ctx.stroke();

      // 腰带垂梢
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(pose.hip.x - 8 * f, pose.hip.y + 2);
      ctx.quadraticCurveTo(pose.hip.x - (14 + windSway) * f, pose.hip.y + 14, pose.hip.x - (18 + windSway * 1.4) * f, pose.hip.y + 24);
      ctx.stroke();
    }

    // 持刀手臂与垂坠宽袖（不再像僵硬折线）
    const elbowX = (pose.shoulder.x + pose.hand.x) * 0.5 - 3 * f;
    const elbowY = (pose.shoulder.y + pose.hand.y) * 0.5 + 8;
    ctx.fillStyle = baseInk;
    ctx.beginPath();
    ctx.moveTo(pose.shoulder.x + 3 * f, pose.shoulder.y + 4);
    ctx.lineTo(pose.hand.x, pose.hand.y - 3);
    ctx.lineTo(pose.hand.x - 3 * f, pose.hand.y + 4);
    ctx.quadraticCurveTo(elbowX, elbowY + (arch === 'dual' ? 3 : 16), pose.shoulder.x - 6 * f, pose.shoulder.y + 18);
    ctx.closePath();
    ctx.fill();

    // 颈部
    ctx.fillStyle = baseInk;
    ctx.fillRect(pose.neck.x - 4.5, pose.neck.y - 3, 9, 9);

    // 头部轮廓（带微尖下颌剪影，避免圆球棒棒糖感）
    ctx.fillStyle = baseInk;
    ctx.beginPath();
    ctx.ellipse(pose.head.x, pose.head.y, 10.5, 11.2, -0.1 * f, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pose.head.x + 6 * f, pose.head.y + 3);
    ctx.lineTo(pose.head.x + 11 * f, pose.head.y + 8);
    ctx.lineTo(pose.head.x + 2 * f, pose.head.y + 10);
    ctx.closePath();
    ctx.fill();

    // 角色专属头饰剪影
    if (arch === 'player') {
      // 束发发髻 + 锐利斜刘海发梢
      ctx.beginPath();
      ctx.moveTo(pose.head.x - 7 * f, pose.head.y - 6);
      ctx.lineTo(pose.head.x - 16 * f, pose.head.y - 11);
      ctx.lineTo(pose.head.x - 10 * f, pose.head.y - 1);
      ctx.closePath();
      ctx.fill();
      if (!sil) {
        ctx.fillStyle = PALETTE.cinnabar;
        ctx.fillRect(pose.head.x - 11 * f, pose.head.y - 9, 4.5, 4.5);
        // 窄锋锐目光
        ctx.strokeStyle = PALETTE.ivory;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pose.head.x + 3 * f, pose.head.y - 2);
        ctx.lineTo(pose.head.x + 8.5 * f, pose.head.y - 2.6);
        ctx.stroke();
      }
    } else if (arch === 'ronin') {
      ctx.save();
      ctx.translate(pose.head.x + 2 * f, pose.head.y - 4);
      ctx.rotate(pose.lean * 0.45);
      ctx.fillStyle = sil ? baseInk : '#2a221c';
      ctx.beginPath();
      ctx.moveTo(-40, 5);
      ctx.quadraticCurveTo(0, -25, 40, 5);
      ctx.quadraticCurveTo(0, 1, -40, 5);
      ctx.closePath();
      ctx.fill();
      if (!sil) {
        ctx.strokeStyle = 'rgba(196, 166, 122, 0.62)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-38, 4);
        ctx.quadraticCurveTo(0, -22, 38, 4);
        ctx.stroke();
      }
      ctx.restore();
    } else if (arch === 'dual') {
      if (!sil) {
        ctx.fillStyle = '#3c4542';
        ctx.beginPath();
        ctx.moveTo(pose.head.x - 10, pose.head.y - 2);
        ctx.lineTo(pose.head.x + 11, pose.head.y - 2);
        ctx.lineTo(pose.head.x + 9, pose.head.y + 10);
        ctx.lineTo(pose.head.x - 9, pose.head.y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = PALETTE.cinnabarBright;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(pose.head.x + 3 * f, pose.head.y - 4);
        ctx.lineTo(pose.head.x + 9 * f, pose.head.y - 4.8);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(pose.head.x - 11 * f, pose.head.y - 7);
      ctx.lineTo(pose.head.x + 13 * f, pose.head.y - 9);
      ctx.lineTo(pose.head.x + 9 * f, pose.head.y - 1);
      ctx.closePath();
      ctx.fill();
    } else if (arch === 'saint') {
      ctx.beginPath();
      ctx.ellipse(pose.head.x - 1 * f, pose.head.y - 14, 5.5, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!sil) {
        ctx.strokeStyle = '#9c7c57';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(pose.head.x - 14, pose.head.y - 13);
        ctx.lineTo(pose.head.x + 14, pose.head.y - 16);
        ctx.stroke();
        ctx.fillStyle = 'rgba(232, 224, 210, 0.78)';
        ctx.beginPath();
        ctx.moveTo(pose.head.x + 5 * f, pose.head.y + 5);
        ctx.lineTo(pose.head.x + 11 * f, pose.head.y + 24);
        ctx.lineTo(pose.head.x - 2 * f, pose.head.y + 16);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 主武器与刀鞘
    if (!sil) {
      ctx.strokeStyle = '#332920';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(pose.hip.x - 4 * f, pose.hip.y + 5);
      ctx.lineTo(pose.hip.x - 50 * f, pose.hip.y + 22);
      ctx.stroke();

      const fObj = opt.fighter;
      const bladeGlow = fObj && (fObj.state === 'heavy_charge' || fObj.attack?.iaido || fObj.state === 'parry_window');
      const hiltColor = arch === 'player' ? PALETTE.cinnabarDark : '#3d3024';
      this._drawBlade(
        ctx,
        pose.hand,
        pose.tip,
        arch === 'saint' ? 5.2 : 4.4,
        bladeGlow ? PALETTE.ivory : '#ece5d6',
        PALETTE.ink,
        true,
        hiltColor,
      );

      // 弹反/防御护身微弧光
      if (fObj && (fObj.state === 'parry_window' || fObj.state === 'parry_success')) {
        ctx.save();
        ctx.strokeStyle = fObj.state === 'parry_success' ? PALETTE.cinnabarBright : PALETTE.ivory;
        ctx.globalAlpha = fObj.state === 'parry_success' ? 0.9 : 0.65;
        ctx.lineWidth = fObj.state === 'parry_success' ? 4 : 2.6;
        ctx.beginPath();
        ctx.arc(pose.shoulder.x + 12 * f, pose.shoulder.y + 8, 46, f > 0 ? -1.05 : Math.PI - 0.9, f > 0 ? 0.9 : Math.PI + 1.05);
        ctx.stroke();
        ctx.restore();
      }

      // 玩家刀柄朱砂穗
      if (arch === 'player') {
        const dx = pose.tip.x - pose.hand.x;
        const dy = pose.tip.y - pose.hand.y;
        const len = Math.hypot(dx, dy) || 1;
        const ptx = pose.hand.x - (dx / len) * 18;
        const pty = pose.hand.y - (dy / len) * 18;
        ctx.strokeStyle = PALETTE.cinnabar;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ptx, pty);
        ctx.quadraticCurveTo(ptx - f * 8, pty + 6, ptx - f * 10, pty + 14 + Math.sin(opt.time * 8.5) * 3);
        ctx.stroke();
      }

      // 受击朱砂/骨白锋芒描边（绝不整块糊红！）
      if (opt.flashCinnabar || opt.flashWhite) {
        ctx.strokeStyle = opt.flashCinnabar ? PALETTE.cinnabarBright : PALETTE.ivory;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(pose.head.x - 10 * f, pose.head.y - 8);
        ctx.lineTo(pose.shoulder.x - 18 * f, pose.shoulder.y + 10);
        ctx.lineTo(pose.hip.x - 18 * f, pose.hip.y + 20);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pose.shoulder.x + 16 * f, pose.shoulder.y);
        ctx.lineTo(pose.hip.x + 18 * f, pose.hip.y + 14);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawBlade(ctx, hand, tip, width, edgeColor, spineColor, showGuard = true, hiltColor = '#3c2e22') {
    const dx = tip.x - hand.x;
    const dy = tip.y - hand.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    ctx.strokeStyle = hiltColor;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(hand.x - ux * 18, hand.y - uy * 18);
    ctx.lineTo(hand.x, hand.y);
    ctx.stroke();

    const midX = (hand.x + tip.x) * 0.5 + nx * 4.5;
    const midY = (hand.y + tip.y) * 0.5 + ny * 4.5;

    ctx.strokeStyle = spineColor;
    ctx.lineWidth = width + 1.8;
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y);
    ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
    ctx.stroke();

    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = Math.max(1.8, width - 1.5);
    ctx.beginPath();
    ctx.moveTo(hand.x + nx * 0.9, hand.y + ny * 0.9);
    ctx.quadraticCurveTo(midX + nx * 0.9, midY + ny * 0.9, tip.x, tip.y);
    ctx.stroke();

    if (showGuard) {
      ctx.strokeStyle = '#73573c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hand.x - nx * 7, hand.y - ny * 7);
      ctx.lineTo(hand.x + nx * 7, hand.y + ny * 7);
      ctx.stroke();
    }
  }

  _drawSlashArcs(ctx, slashes) {
    // 单一连续平滑月牙填充 + 连续飞白丝纹（彻底消除圆点串珠感）
    const buildCrescent = (r, aStart, aEnd, maxW, steps = 28, innerBias = 0) => {
      const outer = [];
      const inner = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const ang = lerp(aStart, aEnd, u);
        // 头部锐利、中段饱满、尾尖收笔
        const taper = Math.pow(Math.sin(u * Math.PI), 0.78);
        const w = maxW * taper;
        const ro = r + w * (0.55 + innerBias);
        const ri = r - w * (0.45 - innerBias);
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        outer.push({ x: ca * ro, y: sa * ro });
        inner.push({ x: ca * ri, y: sa * ri });
      }
      ctx.beginPath();
      ctx.moveTo(outer[0].x, outer[0].y);
      for (let i = 1; i < outer.length; i++) ctx.lineTo(outer[i].x, outer[i].y);
      for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i].x, inner[i].y);
      ctx.closePath();
    };

    for (const sl of slashes) {
      const t = clamp(sl.age / sl.duration, 0, 1);
      const alpha = Math.pow(1 - t, 1.3);
      const r = sl.radius + t * 18;
      const thick = sl.thickness * (1 - t * 0.42);

      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.scale(sl.facing, 1);

      const isCinnabar = sl.color === 'cinnabar' || sl.color === 'iaido';
      const isEdge = sl.color === 'cinnabarEdge';

      // 外沿墨晕影弧
      ctx.fillStyle = isCinnabar
        ? `rgba(128, 28, 22, ${alpha * 0.28})`
        : `rgba(27, 27, 30, ${alpha * 0.24})`;
      buildCrescent(r - 4, sl.startAngle, sl.endAngle, thick * 1.35, 24, -0.08);
      ctx.fill();

      // 主墨/朱砂毛笔月牙本体
      ctx.fillStyle = isCinnabar
        ? `rgba(184, 50, 39, ${alpha * 0.92})`
        : `rgba(27, 27, 30, ${alpha * 0.9})`;
      buildCrescent(r, sl.startAngle, sl.endAngle, thick, 28, 0);
      ctx.fill();

      // 连续飞白干笔内裂（宣纸米白长丝，首尾锐利）
      ctx.fillStyle = `rgba(251, 246, 236, ${alpha * 0.88})`;
      const s1a = lerp(sl.startAngle, sl.endAngle, 0.14);
      const s1b = lerp(sl.startAngle, sl.endAngle, 0.86);
      buildCrescent(r + thick * 0.14, s1a, s1b, Math.max(2.6, thick * 0.24), 22, 0);
      ctx.fill();

      if (isCinnabar || isEdge || sl.isExecution) {
        ctx.fillStyle = isEdge
          ? `rgba(212, 60, 47, ${alpha * 0.82})`
          : `rgba(251, 246, 236, ${alpha * 0.95})`;
        const s2a = lerp(sl.startAngle, sl.endAngle, 0.08);
        const s2b = lerp(sl.startAngle, sl.endAngle, 0.95);
        buildCrescent(r + thick * 0.3, s2a, s2b, Math.max(2.2, sl.color === 'iaido' ? 6.5 : 4.0), 22, 0.1);
        ctx.fill();

        // 内侧一条极细干墨丝增加宣纸飞白质感
        ctx.fillStyle = `rgba(27, 27, 30, ${alpha * 0.5})`;
        const s3a = lerp(sl.startAngle, sl.endAngle, 0.22);
        const s3b = lerp(sl.startAngle, sl.endAngle, 0.72);
        buildCrescent(r - thick * 0.24, s3a, s3b, Math.max(1.8, thick * 0.12), 18, 0);
        ctx.fill();
      } else {
        // 轻斩也带一条纤细外缘枯笔
        ctx.fillStyle = `rgba(27, 27, 30, ${alpha * 0.52})`;
        const s2a = lerp(sl.startAngle, sl.endAngle, 0.2);
        const s2b = lerp(sl.startAngle, sl.endAngle, 0.92);
        buildCrescent(r + thick * 0.34, s2a, s2b, Math.max(1.6, thick * 0.16), 18, 0);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  _drawPuffs(ctx, puffs) {
    for (const p of puffs) {
      const t = clamp(p.age / p.life, 0, 1);
      ctx.fillStyle = `rgba(116, 108, 94, ${p.alpha * (1 - t)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 1.4, p.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawRings(ctx, rings) {
    for (const r of rings) {
      const t = clamp(r.age / r.life, 0, 1);
      const a = 1 - t;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = Math.max(0.8, r.w * a);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      if (r.inkEdge) {
        ctx.strokeStyle = PALETTE.ink;
        ctx.globalAlpha = a * 0.45;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawSparks(ctx, sparks) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const s of sparks) {
      const t = clamp(s.age / s.life, 0, 1);
      const spd = Math.hypot(s.vx, s.vy) || 1;
      const ux = s.vx / spd;
      const uy = s.vy / spd;
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = s.w * (1 - t * 0.4);
      ctx.beginPath();
      ctx.moveTo(s.x - ux * s.len * (1 - t * 0.5), s.y - uy * s.len * (1 - t * 0.5));
      ctx.lineTo(s.x + ux * 4, s.y + uy * 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawDrops(ctx, drops) {
    for (const d of drops) {
      ctx.fillStyle = d.color;
      if (d.streak) {
        const ang = Math.atan2(d.vy, d.vx);
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, d.r * 2.2, d.r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawExecuteSeal(ctx, boss, time) {
    const pose = boss.lastPose || boss.computePose();
    const x = pose.shoulder.x;
    const y = pose.shoulder.y - 16;
    const pulse = 1 + Math.sin(time * 16) * 0.09;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);

    ctx.strokeStyle = PALETTE.cinnabar;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(27, 27, 30, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 40, time * 2, time * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(184, 50, 39, 0.92)';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.ivory;
    ctx.font = 'bold 28px "Noto Serif SC", "Songti SC", "KaiTi", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('斩', 0, 1.5);
    ctx.restore();
  }

  _drawKillGlints(ctx, boss, player, time) {
    const drawStar = (x, y, size, color, alpha) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.4);
      ctx.lineTo(size * 0.16, -size * 0.16);
      ctx.lineTo(size * 1.8, 0);
      ctx.lineTo(size * 0.16, size * 0.16);
      ctx.lineTo(0, size * 1.4);
      ctx.lineTo(-size * 0.16, size * 0.16);
      ctx.lineTo(-size * 1.8, 0);
      ctx.lineTo(-size * 0.16, -size * 0.16);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = PALETTE.ivory;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    if (boss.state === 'attack' && boss.attackPhase === 'windup' && boss.attack && boss.attack.glint) {
      const p = boss.lastPose || boss.computePose();
      const prog = clamp(boss.stateTime / boss.attack.windup, 0, 1);
      const flare = Math.sin(prog * Math.PI);
      const sz = (boss.attack.iaido ? 36 : 24) * (0.65 + flare * 0.55);
      drawStar(p.hand.x + boss.facing * 8, p.hand.y - 4, sz, PALETTE.cinnabarBright, 0.5 + flare * 0.5);
    }

    if (player.state === 'heavy_charge') {
      const p = player.lastPose || player.computePose();
      const t = clamp(player.chargeTime / 0.22, 0, 1);
      ctx.save();
      ctx.strokeStyle = player.chargeReady ? PALETTE.cinnabarBright : PALETTE.ink;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = player.chargeReady ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.arc(p.hand.x, p.hand.y, lerp(44, 14, easeOutCubic(t)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (player.chargeReady) {
        drawStar(p.hand.x, p.hand.y, 18 + Math.sin(time * 24) * 4, PALETTE.cinnabarBright, 0.92);
      }
    }
  }

  _drawExecCutLine(ctx, line) {
    ctx.save();
    ctx.translate(WORLD.width * 0.5, line.y);
    ctx.rotate(line.angle);
    const a = line.alpha;
    ctx.strokeStyle = `rgba(27, 27, 30, ${a * 0.92})`;
    ctx.lineWidth = 6 * a + 1.5;
    ctx.beginPath();
    ctx.moveTo(-WORLD.width, 0);
    ctx.lineTo(WORLD.width, 0);
    ctx.stroke();

    ctx.strokeStyle = `rgba(251, 246, 236, ${a})`;
    ctx.lineWidth = 2.6 * a;
    ctx.beginPath();
    ctx.moveTo(-WORLD.width, 0);
    ctx.lineTo(WORLD.width, 0);
    ctx.stroke();

    ctx.strokeStyle = `rgba(184, 50, 39, ${a * 0.72})`;
    ctx.lineWidth = 2.2 * a;
    ctx.beginPath();
    ctx.moveTo(-WORLD.width, 5);
    ctx.lineTo(WORLD.width, 5);
    ctx.stroke();
    ctx.restore();
  }

  _drawLeaves(ctx, leaves) {
    for (const l of leaves) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      ctx.globalAlpha = l.alpha;
      ctx.fillStyle = l.color;
      if (l.isPetal) {
        ctx.beginPath();
        ctx.ellipse(0, 0, l.len * 0.42, l.w * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-l.len * 0.5, 0);
        ctx.quadraticCurveTo(0, -l.w, l.len * 0.55, 0);
        ctx.quadraticCurveTo(0, l.w * 0.8, -l.len * 0.5, 0);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawMotes(ctx, motes, time) {
    ctx.save();
    for (const m of motes) {
      const a = m.alpha * (0.65 + 0.35 * Math.sin(time * 1.9 + m.phase));
      ctx.fillStyle = `rgba(252, 246, 232, ${a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawRain(ctx, rain) {
    ctx.save();
    ctx.strokeStyle = 'rgba(54, 56, 58, 0.14)';
    ctx.lineWidth = 1;
    for (const r of rain) {
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.35, r.y + r.len);
      ctx.stroke();
    }
    ctx.restore();
  }
}
