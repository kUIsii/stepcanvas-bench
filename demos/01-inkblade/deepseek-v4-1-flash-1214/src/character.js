// 水墨角色绘制：多段骨骼、宽袖长袍、Verlet 布料链、斗笠/双刀/白发剑圣的独立造型
import { clamp, lerp, TAU, easeOutCubic } from './utils.js';
import { computeSkeleton } from './poses.js';
import { CHARGE_MAX } from './fighter.js';

const D2R = Math.PI / 180;

function drawChainWorld(ctx, chain, ghost, ghostColor) {
  const pts = chain.points;
  const n = pts.length;
  if (n < 2) return;
  const w0 = chain.w0, w1 = chain.w1;
  const baseA = (chain.alpha ?? 0.95) * (ghost ? 0.82 : 1);
  const edgeCol = ghost ? ghostColor : (chain.shade || '#151515');
  const fillCol = ghost ? ghostColor : chain.color;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 暗边
  ctx.strokeStyle = edgeCol;
  for (let i = 0; i < n - 1; i++) {
    const t = i / (n - 1);
    const w = lerp(w0, w1, Math.pow(t, 0.85));
    ctx.globalAlpha = baseA * (ghost ? 0.9 : 0.6);
    ctx.lineWidth = w + (ghost ? 0 : 1.7);
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
    ctx.stroke();
  }
  // 主色
  ctx.strokeStyle = fillCol;
  for (let i = 0; i < n - 1; i++) {
    const t = i / (n - 1);
    const w = lerp(w0, w1, Math.pow(t, 0.85));
    ctx.globalAlpha = baseA * (1 - t * 0.22);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
    ctx.stroke();
  }
  if (!ghost) {
    if (chain.kind === 'hair') {
      // 发丝
      for (const off of [-1.5, 1.1, 2.2]) {
        ctx.strokeStyle = chain.shade || '#bdb6aa';
        ctx.globalAlpha = baseA * 0.45;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let i = 1; i < n; i++) {
          const t = i / (n - 1);
          const x = pts[i].x + Math.sin(i * 1.3 + off) * 1.4 + off * 0.6;
          const y = pts[i].y + off * 0.7;
          if (i === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else {
      // 布面高光与飞白
      ctx.strokeStyle = 'rgba(255,249,238,0.16)';
      ctx.globalAlpha = baseA;
      ctx.lineWidth = Math.max(0.9, w0 * 0.13);
      ctx.beginPath();
      for (let i = 2; i < n - 1; i++) {
        const x = pts[i].x - 0.8;
        const y = pts[i].y - 1.0;
        if (i === 2) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = edgeCol;
      ctx.globalAlpha = baseA * 0.26;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < n - 1; i++) {
        const x = pts[i].x + 0.6;
        const y = pts[i].y + 0.6;
        if (i === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawCharacter(ctx, f, opts = {}) {
  const cfg = f.cfg;
  const pal = cfg.palette;
  const style = cfg.style || 'player';
  const ghost = !!f.ghost;
  const alpha = ghost ? (f.alpha ?? 0.38) : 1;
  const pose = ghost ? f.pose : f.displayPose;
  const sk = (!ghost && f.skeleton) ? f.skeleton : computeSkeleton(cfg, pose);
  const time = opts.time ?? f.animTime ?? 0;
  const phase = f.phase ?? 0;
  const ghostColor = f.ghostRed ? '#7c231c' : '#25272a';
  const C = (c) => (ghost ? ghostColor : c);
  const wideSleeves = cfg.wideSleeves !== false;
  const dual = !!cfg.dual;
  const edgeInk = 'rgba(24,24,27,.78)';
  const vxLocal = ghost ? 0 : clamp(-(f.vx || 0) * f.facing, -320, 320);

  // 地面淡墨影
  if (!ghost) {
    ctx.save();
    const dead = f.state === 'dead';
    ctx.globalAlpha = dead ? 0.2 : 0.15;
    ctx.fillStyle = '#1b1b1e';
    ctx.beginPath();
    ctx.ellipse(f.x, f.groundY + 5, dead ? 64 : 36, dead ? 9 : 7, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // 飘逸布料链（世界坐标）
  if (f.chains) {
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const chain of f.chains) drawChainWorld(ctx, chain, ghost, ghostColor);
    ctx.restore();
  }

  // 角色主体（局部坐标：面向 +x，脚底 y=0）
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x, f.groundY);
  ctx.scale(f.facing, 1);
  if (f.state === 'dead' && !ghost) {
    const fall = easeOutCubic(clamp((f.deadTime || 0) / 0.5, 0, 1));
    ctx.translate(0, 4 * fall);
    ctx.rotate((f.deadAngle || 0) * fall);
  }

  const P = (p) => [p[0], p[1]];

  function limb(a, b, w, fill, edge = edgeInk, edgeW = 1.2) {
    ctx.lineCap = 'round';
    if (!ghost && edgeW > 0) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = w + edgeW * 2;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    ctx.strokeStyle = C(fill);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }

  function drawLeg(hip, knee, foot, isBack) {
    const wT = style === 'twin' ? 12.5 : style === 'saint' ? 14 : 15.5;
    const wS = style === 'twin' ? 9.4 : style === 'saint' ? 10.4 : 11.4;
    const scale = isBack ? 0.94 : 1;
    const fill = isBack ? pal.pantsShade : pal.pants;
    limb(hip, knee, wT * scale, fill, 'rgba(16,16,18,.85)', 1.25);
    limb(knee, foot, wS * scale, fill, 'rgba(16,16,18,.85)', 1.2);
    if (!ghost) {
      // 绑腿
      const a = [lerp(knee[0], foot[0], 0.32), lerp(knee[1], foot[1], 0.32)];
      const b = [lerp(knee[0], foot[0], 0.8), lerp(knee[1], foot[1], 0.8)];
      const wrap = style === 'player' ? pal.outerDark : style === 'saint' ? '#3b3d42' : style === 'twin' ? pal.outerShade : pal.outerShade;
      limb(a, b, wS * 0.82 * scale, wrap, 'rgba(16,16,18,.55)', 0.7);
      ctx.strokeStyle = style === 'player' ? 'rgba(184,50,39,.8)' : 'rgba(24,24,27,.45)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(a[0] - 3, a[1] - 0.5);
      ctx.lineTo(a[0] + 3, a[1] + 1);
      ctx.stroke();
      // 裤褶
      ctx.strokeStyle = 'rgba(255,248,236,.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lerp(hip[0], knee[0], 0.25), lerp(hip[1], knee[1], 0.25));
      ctx.lineTo(lerp(hip[0], knee[0], 0.75), lerp(hip[1], knee[1], 0.75));
      ctx.stroke();
    }
    // 足
    const toe = [foot[0] + 15, foot[1] - 0.6];
    limb(foot, toe, 6.4, isBack ? '#18191b' : pal.boots, 'rgba(12,12,14,.9)', 1.1);
    if (!ghost) {
      ctx.strokeStyle = 'rgba(239,232,218,.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(foot[0] + 3, foot[1] + 2.9);
      ctx.lineTo(foot[0] + 13, foot[1] + 2.2);
      ctx.stroke();
    }
  }

  function drawSleeve(elbow, hand, isBack) {
    const dx = hand[0] - elbow[0], dy = hand[1] - elbow[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const wave = ghost ? 0 : Math.sin(time * 5.6 + phase + (isBack ? 1.7 : 0)) * 2.1 + clamp(-vxLocal / 190, -5, 5);
    const droopH = 15 + wave * 0.75;
    const droopE = 19 + wave;
    const p1 = [elbow[0] - nx * 4.5 - ux * 3, elbow[1] - ny * 4.5 - uy * 3];
    const p2 = [hand[0] - nx * 3.4 + ux * 2, hand[1] - ny * 3.4 + uy * 2];
    const p3 = [hand[0] + nx * 2 + ux * 1, hand[1] + ny * 2 + uy * 1 + droopH];
    const p4 = [elbow[0] + nx * 2.5 - ux * 2, elbow[1] + ny * 2.5 - uy * 2 + droopE];
    const midTop = [(p1[0] + p2[0]) / 2 - nx * 3, (p1[1] + p2[1]) / 2 - ny * 3];
    const midBot = [(p3[0] + p4[0]) / 2 - nx * 2, (p3[1] + p4[1]) / 2 - ny * 2 + 2];
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.quadraticCurveTo(midTop[0], midTop[1], p2[0], p2[1]);
    ctx.quadraticCurveTo(p2[0] + nx * 4, p2[1] + ny * 4 + droopH * 0.5, p3[0], p3[1]);
    ctx.quadraticCurveTo(midBot[0], midBot[1], p4[0], p4[1]);
    ctx.closePath();
    if (ghost) {
      ctx.fillStyle = ghostColor;
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(p1[0], p1[1], p4[0], p4[1]);
      if (isBack) {
        g.addColorStop(0, pal.outerShade);
        g.addColorStop(1, pal.outerDark);
      } else {
        g.addColorStop(0, pal.outer);
        g.addColorStop(1, pal.outerShade);
      }
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      // 袖褶
      ctx.strokeStyle = 'rgba(24,24,27,.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(elbow[0] + nx * 1.5, elbow[1] + ny * 1.5 + 3);
      ctx.quadraticCurveTo(elbow[0] + nx * 1.5 - ux * 3, elbow[1] + droopE * 0.6, p4[0] + ux * 3, p4[1] - 2);
      ctx.stroke();
      // 袖口暗边
      const c0 = [lerp(elbow[0], hand[0], 0.82), lerp(elbow[1], hand[1], 0.82) + droopH * 0.35];
      const c1 = [hand[0] + nx * 2, hand[1] + ny * 2 + droopH * 0.86];
      ctx.strokeStyle = style === 'player' || style === 'saint' ? 'rgba(36,37,41,.62)' : 'rgba(20,20,22,.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(c0[0], c0[1]);
      ctx.lineTo(c1[0], c1[1]);
      ctx.stroke();
    }
  }

  function drawArm(shoulder, elbow, hand, isBack, weaponAngle, which = 0) {
    const upperW = wideSleeves ? 13.2 : 11.2;
    const foreW = wideSleeves ? 10.2 : 9.2;
    const fill = isBack ? pal.outerShade : pal.outer;
    limb(shoulder, elbow, upperW, fill, edgeInk, 1.25);
    if (wideSleeves) drawSleeve(elbow, hand, isBack);
    limb(elbow, hand, foreW, fill, edgeInk, 1.15);
    if (!ghost) {
      // 护腕 / 袖口束带
      const a = [lerp(elbow[0], hand[0], 0.8), lerp(elbow[1], hand[1], 0.8)];
      const b = [lerp(elbow[0], hand[0], 0.94), lerp(elbow[1], hand[1], 0.94)];
      limb(a, b, foreW * 0.82, style === 'player' ? pal.trim : style === 'saint' ? '#2a2c30' : pal.outerDark, 'rgba(16,16,18,.65)', 0.7);
      if (style === 'twin') {
        ctx.strokeStyle = 'rgba(239,232,218,.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a[0] - 2, a[1] - 1.5);
        ctx.lineTo(b[0] - 2, b[1] - 1.5);
        ctx.stroke();
      }
    }
    if (weaponAngle !== null && weaponAngle !== undefined) {
      drawWeapon(hand, weaponAngle, which);
    }
    // 手
    ctx.fillStyle = C(pal.skin);
    ctx.beginPath();
    ctx.arc(hand[0], hand[1], 4.5, 0, TAU);
    ctx.fill();
    if (!ghost) {
      ctx.strokeStyle = 'rgba(24,24,27,.82)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(24,24,27,.48)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(hand[0] + 0.9, hand[1] + 0.4, 2.2, -1.2, 1.1);
      ctx.stroke();
    }
  }

  function drawWeapon(hand, angleDeg, which = 0) {
    const kind = cfg.weaponKind || 'dao';
    const len = which === 1 ? (cfg.weaponLen || 72) : (cfg.weaponLen || 98);
    ctx.save();
    ctx.translate(hand[0], hand[1]);
    ctx.rotate(angleDeg * D2R);
    // 柄
    limb([-17, 0], [2, 0], 4.6, pal.hilt, 'rgba(12,12,13,.9)', 0.9);
    // 柄头
    ctx.fillStyle = C(pal.guard);
    ctx.beginPath();
    ctx.arc(-17.5, 0, 3.1, 0, TAU);
    ctx.fill();
    if (!ghost) {
      // 柄卷纹
      ctx.strokeStyle = style === 'saint' ? 'rgba(234,226,212,.45)' : 'rgba(196,170,130,.4)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const x = -14 + i * 4.2;
        ctx.beginPath();
        ctx.moveTo(x - 1.2, -2.2);
        ctx.lineTo(x + 1.2, 2.2);
        ctx.stroke();
      }
    }
    // 护手
    ctx.save();
    ctx.translate(3.6, 0);
    if (kind === 'twin') {
      ctx.fillStyle = C(pal.guard);
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.4, 6.2, 0, 0, TAU);
      ctx.fill();
      if (!ghost) { ctx.strokeStyle = edgeInk; ctx.lineWidth = 1; ctx.stroke(); }
    } else {
      ctx.fillStyle = C(pal.guard);
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.8, 8.0, 0, 0, TAU);
      ctx.fill();
      if (!ghost) {
        ctx.strokeStyle = edgeInk;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = style === 'player' || style === 'saint' ? 'rgba(184,50,39,.85)' : 'rgba(190,170,130,.5)';
        ctx.beginPath();
        ctx.arc(0, 0, 1.3, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
    // 刀身
    const bladeW = kind === 'nodachi' ? 4.3 : kind === 'twin' ? 2.9 : kind === 'katana' ? 3.5 : 3.4;
    const curve = kind === 'nodachi' ? 8 : kind === 'twin' ? 5 : 6.5;
    const x0 = 5.5;
    ctx.beginPath();
    ctx.moveTo(x0, -bladeW);
    ctx.quadraticCurveTo(len * 0.52, -bladeW - 1.2, len - 9, -bladeW - curve * 0.42);
    ctx.quadraticCurveTo(len - 2, -bladeW - curve * 0.62, len, -curve * 0.78);
    ctx.quadraticCurveTo(len - 9, bladeW * 0.45, x0, bladeW);
    ctx.closePath();
    if (ghost) {
      ctx.fillStyle = ghostColor;
      ctx.fill();
    } else {
      const bg = ctx.createLinearGradient(x0, 0, len, -curve * 0.4);
      bg.addColorStop(0, pal.blade);
      bg.addColorStop(0.55, '#d3d0c7');
      bg.addColorStop(1, '#f1eee6');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.05;
      ctx.stroke();
      // 刃口高光
      ctx.strokeStyle = 'rgba(255,253,246,.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x0 + 4, -bladeW * 0.55);
      ctx.quadraticCurveTo(len * 0.55, -bladeW - 1.3, len - 8, -bladeW - curve * 0.45);
      ctx.stroke();
      // 墨色刀背与血槽
      ctx.strokeStyle = pal.bladeEdge;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x0 + 3, bladeW - 0.7);
      ctx.quadraticCurveTo(len * 0.5, bladeW * 0.4, len - 12, bladeW * 0.1);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x0 + 5, -0.4);
      ctx.lineTo(len * 0.42, -1.0);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // —— 腿与手臂的摆放（双刀客的后手持第二把刀）——
  const drawBackArm = () => {
    const angle = dual ? pose.weapon2 : null;
    drawArm(sk.shoulderB, sk.elbowB, sk.handB, true, angle, 1);
  };

  const twoHandedGrip = !dual && Math.hypot(pose.handB[0] - pose.handF[0], pose.handB[1] - pose.handF[1]) < 56;

  // 1. 后臂（若双手握刀则放到躯干之后画）
  if (!twoHandedGrip) drawBackArm();

  // 2. 双腿
  drawLeg(sk.hipB, sk.kneeB, sk.footB, true);
  drawLeg(sk.hipF, sk.kneeF, sk.footF, false);

  // 3. 衣摆（长袍 / 袴）
  const pel = sk.pelvis;
  const ux = Math.cos(pose.torso * D2R), uy = Math.sin(pose.torso * D2R);
  const nx = -uy, ny = ux;
  const wc = [pel[0] + ux * 2, pel[1] + uy * 2];
  const dragX = ghost ? 0 : clamp(-(f.vx || 0) * f.facing / 250, -1.3, 1.3);
  const boost = f.chainBoost || 0;
  const len = style === 'twin' ? 42 : style === 'saint' ? 60 : style === 'ronin' ? 55 : 53;
  const hemShift = dragX * 10 - boost * 3;
  const topBack = [wc[0] - nx * 10.5, wc[1] - ny * 10.5];
  const topFront = [wc[0] + nx * 10.5, wc[1] + ny * 10.5];
  const wave = ghost ? 0 : Math.sin(time * 5.2 + phase) * 1.3;
  const hemFront = [pel[0] + 21 + hemShift, Math.min(-3, pel[1] + len - 2 - Math.abs(dragX) * 3 + wave)];
  const hemBack = [pel[0] - 22 + hemShift, Math.min(-3, pel[1] + len - 4 - Math.abs(dragX) * 4 - wave)];
  const hemMid = [pel[0] + 1 + hemShift * 1.25, Math.min(-2, pel[1] + len + (style === 'twin' ? -10 : 3) + wave * 0.7)];

  ctx.save();
  if (style === 'saint' && !ghost) {
    // 剑圣：深色外袍下露出月白内衬
    ctx.beginPath();
    ctx.moveTo(topBack[0] + 2, topBack[1]);
    ctx.lineTo(topFront[0] - 2, topFront[1]);
    ctx.quadraticCurveTo(pel[0] + 16, pel[1] + len * 0.55, hemFront[0] - 5, hemFront[1] + 1);
    ctx.lineTo(hemBack[0] + 5, hemBack[1] + 1);
    ctx.quadraticCurveTo(pel[0] - 14, pel[1] + len * 0.5, topBack[0] + 2, topBack[1]);
    ctx.closePath();
    ctx.fillStyle = pal.inner;
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,24,27,.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(topBack[0], topBack[1]);
  ctx.lineTo(topFront[0], topFront[1]);
  ctx.quadraticCurveTo(pel[0] + 24 + hemShift * 0.4, pel[1] + len * 0.55, hemFront[0], hemFront[1]);
  ctx.quadraticCurveTo(pel[0] + 11 + hemShift, hemMid[1] + 2, hemMid[0], hemMid[1]);
  ctx.quadraticCurveTo(pel[0] - 10 + hemShift, hemMid[1] + 3, hemBack[0], hemBack[1]);
  ctx.quadraticCurveTo(pel[0] - 18 + hemShift * 0.3, pel[1] + len * 0.5, topBack[0], topBack[1]);
  ctx.closePath();
  if (ghost) {
    ctx.fillStyle = ghostColor;
    ctx.fill();
  } else {
    const sg = ctx.createLinearGradient(topBack[0] - 8, topBack[1], hemFront[0] + 6, hemFront[1]);
    sg.addColorStop(0, pal.outerShade);
    sg.addColorStop(0.55, pal.outer);
    sg.addColorStop(1, pal.outerShade);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = edgeInk;
    ctx.lineWidth = 1.35;
    ctx.stroke();
    // 衣褶
    ctx.strokeStyle = 'rgba(24,24,27,.26)';
    ctx.lineWidth = 1.1;
    for (const k of [-0.45, 0.15, 0.55]) {
      const sx = lerp(topBack[0], topFront[0], 0.5 + k * 0.4);
      const sy = lerp(topBack[1], topFront[1], 0.5 + k * 0.4) + 6;
      const ex = lerp(hemBack[0], hemFront[0], 0.5 + k * 0.5) + hemShift * 0.2;
      const ey = lerp(hemBack[1], hemFront[1], 0.5 + k * 0.5) - 4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + ex) / 2 - 3, (sy + ey) / 2, ex, ey);
      ctx.stroke();
    }
    if (style === 'saint') {
      // 内衬前襟
      ctx.beginPath();
      ctx.moveTo(wc[0] + nx * 3 - ux * 4, wc[1] + ny * 3 - uy * 4);
      ctx.quadraticCurveTo(pel[0] + 10, pel[1] + len * 0.55, hemFront[0] - 7, hemFront[1] - 1);
      ctx.lineTo(hemMid[0] + 1, hemMid[1]);
      ctx.quadraticCurveTo(pel[0] + 2, pel[1] + len * 0.5, wc[0] + nx * 1 - ux * 5, wc[1] + ny * 1 - uy * 5);
      ctx.closePath();
      ctx.fillStyle = pal.inner;
      ctx.fill();
      ctx.strokeStyle = 'rgba(24,24,27,.6)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    // 衣摆墨边飞白
    ctx.strokeStyle = 'rgba(24,24,27,.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hemFront[0] - 12, hemFront[1] - 1.5);
    ctx.quadraticCurveTo(pel[0] + 8 + hemShift, hemMid[1] + 2, hemMid[0] + 1, hemMid[1]);
    ctx.stroke();
  }
  ctx.restore();

  // 4. 躯干长袍
  const tc = [sk.chest[0] + ux * 3, sk.chest[1] + uy * 3];
  const backTop = [tc[0] - nx * 13.5, tc[1] - ny * 13.5];
  const frontTop = [tc[0] + nx * 12.5, tc[1] + ny * 12.5];
  const backWaist = [wc[0] - nx * 10.5, wc[1] - ny * 10.5];
  const frontWaist = [wc[0] + nx * 10.5, wc[1] + ny * 10.5];
  ctx.beginPath();
  ctx.moveTo(backTop[0], backTop[1]);
  ctx.quadraticCurveTo(tc[0], tc[1] - 2.5, frontTop[0], frontTop[1]);
  ctx.bezierCurveTo(frontTop[0] + nx * 4, frontTop[1] + ny * 4 + 13, frontWaist[0] + nx * 3, frontWaist[1] - 8, frontWaist[0], frontWaist[1]);
  ctx.lineTo(backWaist[0], backWaist[1]);
  ctx.bezierCurveTo(backWaist[0] - nx * 2.5, backWaist[1] - 8, backTop[0] - nx * 2, backTop[1] + 13, backTop[0], backTop[1]);
  ctx.closePath();
  if (ghost) {
    ctx.fillStyle = ghostColor;
    ctx.fill();
  } else {
    const tg = ctx.createLinearGradient(backTop[0] - 9, backTop[1], frontWaist[0] + 8, frontWaist[1]);
    tg.addColorStop(0, pal.outerShade);
    tg.addColorStop(0.45, pal.outer);
    tg.addColorStop(1, pal.outer);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = edgeInk;
    ctx.lineWidth = 1.45;
    ctx.stroke();
    // 肩部暗墨
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20,20,23,.16)';
    ctx.beginPath();
    ctx.ellipse(backTop[0] - 2, backTop[1] + 13, 11, 20, -0.2, 0, TAU);
    ctx.fill();
    ctx.restore();

    const neckBase = [sk.chest[0] + ux * 4.5, sk.chest[1] + uy * 4.5];
    const lapel = style === 'ronin' ? '#292521' : style === 'twin' ? '#28302d' : pal.trim;
    if (style === 'saint') {
      // 月白交领内衬
      ctx.beginPath();
      ctx.moveTo(neckBase[0] - nx * 6 + ux * 1, neckBase[1] - ny * 6 + uy * 1);
      ctx.lineTo(neckBase[0] + nx * 6.5 + ux * 1, neckBase[1] + ny * 6.5 + uy * 1);
      ctx.lineTo(wc[0] + nx * 4 - ux * 5, wc[1] + ny * 4 - uy * 5);
      ctx.lineTo(wc[0] - nx * 2 - ux * 3, wc[1] - ny * 2 - uy * 3);
      ctx.closePath();
      ctx.fillStyle = pal.inner;
      ctx.fill();
      ctx.strokeStyle = edgeInk;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    // 交领衣襟
    const l1a = [neckBase[0] + nx * 5.5, neckBase[1] + ny * 5.5];
    const l1b = [wc[0] + nx * 4.5 - ux * 3, wc[1] + ny * 4.5 - uy * 3];
    limb(l1a, l1b, 4.0, lapel, 'rgba(16,16,18,.55)', 0.7);
    const l2a = [neckBase[0] - nx * 3.5 + ux * 1, neckBase[1] - ny * 3.5 + uy * 1];
    const l2b = [wc[0] - nx * 1.5 - ux * 2, wc[1] - ny * 1.5 - uy * 2];
    limb(l2a, l2b, 2.8, style === 'saint' ? pal.outerShade : lapel, 'rgba(16,16,18,.35)', 0.5);
    if (style === 'player') {
      // 朱砂细缘
      limb([l1a[0] - nx * 1.2, l1a[1] - ny * 1.2], [l1b[0] - nx * 1.2, l1b[1] - ny * 1.2], 1.1, pal.sash, null, 0);
    } else if (style === 'ronin' || style === 'twin') {
      ctx.strokeStyle = 'rgba(220,204,178,.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(l1a[0] - nx * 3.2, l1a[1] - ny * 3.2);
      ctx.lineTo(l1b[0] - nx * 3.2, l1b[1] - ny * 3.2);
      ctx.stroke();
    }
    // 胸腹暗影与褶皱
    ctx.strokeStyle = 'rgba(24,24,27,.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(backWaist[0] + nx * 5, backWaist[1] - 10);
    ctx.quadraticCurveTo(tc[0] - nx * 2, tc[1] + 20, frontWaist[0] - nx * 4, frontWaist[1] - 4);
    ctx.stroke();
  }

  // 腰带
  const sashW = style === 'twin' ? 5.6 : 8.4;
  const sa = [wc[0] - nx * 11.2, wc[1] - ny * 11.2 + uy * 4.5];
  const sb = [wc[0] + nx * 11.0, wc[1] + ny * 11.0 + uy * 4.5];
  limb(sa, sb, sashW, pal.sash, 'rgba(20,18,16,.65)', 0.9);
  if (!ghost) {
    // 腰带结
    const knot = [wc[0] - nx * 8.5, wc[1] - ny * 8.5 + uy * 4.5];
    ctx.fillStyle = pal.sash;
    ctx.strokeStyle = 'rgba(20,18,16,.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(knot[0], knot[1], sashW * 0.46, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // 腰带高光
    ctx.strokeStyle = 'rgba(255,244,228,.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sa[0] + nx * 3, sa[1] + ny * 3 - 1);
    ctx.lineTo(sb[0] - nx * 3, sb[1] - ny * 3 - 1);
    ctx.stroke();
  }

  // 5. 头部
  const headC = sk.head;
  const neckA = [sk.chest[0] + ux * 3, sk.chest[1] + uy * 3];
  const neckB = [headC[0] - ux * 6, headC[1] - uy * 6];
  limb(neckA, neckB, 7.2, pal.skinShade, 'rgba(24,24,27,.6)', 0.9);

  ctx.save();
  ctx.translate(headC[0], headC[1]);
  ctx.rotate((pose.torso + 90 + pose.head) * D2R);
  const expression = f.state === 'broken' || f.state === 'dead' || f.state === 'executeVictim' ? 'closed' : f.state === 'hit' || f.state === 'parried' ? 'pain' : 'calm';

  // 脸
  ctx.beginPath();
  ctx.moveTo(-2, -11.5);
  ctx.bezierCurveTo(6, -12, 10.5, -7, 10.5, -1);
  ctx.bezierCurveTo(10.5, 4.5, 8.5, 9.5, 4, 11.5);
  ctx.bezierCurveTo(0, 12.8, -6, 9.5, -9.5, 4.5);
  ctx.bezierCurveTo(-11.5, 0, -10.5, -7.5, -2, -11.5);
  ctx.closePath();
  if (ghost) {
    ctx.fillStyle = ghostColor;
    ctx.fill();
  } else {
    const fg = ctx.createLinearGradient(-8, -10, 8, 10);
    fg.addColorStop(0, pal.skinShade);
    fg.addColorStop(0.55, pal.skin);
    fg.addColorStop(1, pal.skin);
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = edgeInk;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    // 耳
    ctx.fillStyle = pal.skinShade;
    ctx.beginPath();
    ctx.ellipse(-3.6, 1.2, 2.6, 3.8, 0.15, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,24,27,.55)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  if (!ghost) {
    const hairCol = pal.hair;
    // 各角色发型
    if (style === 'player' || style === 'twin' || style === 'saint') {
      // 后发与顶发
      ctx.beginPath();
      ctx.moveTo(8.5, -6.8);
      ctx.bezierCurveTo(2, -15.5, -9.5, -13.5, -12.2, -5.5);
      ctx.bezierCurveTo(-13.6, 0.5, -11.8, 6.5, -8.2, 9.2);
      ctx.bezierCurveTo(-8.8, 3.5, -6.6, -1, -3.8, -3.2);
      ctx.bezierCurveTo(-1.5, -5.6, 3, -6.8, 8.5, -6.8);
      ctx.closePath();
      ctx.fillStyle = hairCol;
      ctx.fill();
      ctx.strokeStyle = style === 'saint' ? 'rgba(80,78,74,.55)' : 'rgba(12,12,14,.85)';
      ctx.lineWidth = 1.05;
      ctx.stroke();
      // 发髻
      ctx.beginPath();
      ctx.ellipse(-5.6, -13.2, 5.2, 4.6, -0.35, 0, TAU);
      ctx.fillStyle = hairCol;
      ctx.fill();
      ctx.stroke();
      // 发带 / 发簪
      if (style === 'twin') {
        ctx.strokeStyle = pal.sash;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-9.8, -5.8);
        ctx.quadraticCurveTo(0, -8.2, 9.2, -5.6);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(20,18,16,.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-8, -8.4);
        ctx.lineTo(-4, -8.2);
        ctx.stroke();
      } else if (style === 'saint') {
        ctx.strokeStyle = '#2a2b2e';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(-12.5, -14.8);
        ctx.lineTo(2.5, -11.2);
        ctx.stroke();
        ctx.fillStyle = pal.sash;
        ctx.beginPath();
        ctx.arc(3, -11.1, 1.8, 0, TAU);
        ctx.fill();
        // 白眉长须
        ctx.strokeStyle = pal.hair;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(4.5, 8.2);
        ctx.quadraticCurveTo(4, 14, 1.5, 20);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(80,78,74,.5)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(5.2, 8.2);
        ctx.quadraticCurveTo(5, 14, 2.4, 19.5);
        ctx.stroke();
      } else {
        // 玩家：黑发高束，发簪与红绳
        ctx.strokeStyle = pal.sash;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(-5.6, -11.2, 4.6, 3.5, 5.6);
        ctx.stroke();
        ctx.strokeStyle = '#d8c7a5';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-13.5, -10.5);
        ctx.lineTo(1.5, -15.2);
        ctx.stroke();
      }
      // 刘海与鬓发
      ctx.strokeStyle = hairCol;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(7.2, -7.2);
      ctx.quadraticCurveTo(5.2, -4.2, 3.2, -2.2);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-2.4, -5.6);
      ctx.quadraticCurveTo(-0.8, -1, -1.2, 3.2);
      ctx.stroke();
      if (style === 'saint') {
        ctx.strokeStyle = 'rgba(255,252,244,.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-9, -7.5);
        ctx.quadraticCurveTo(-4, -12.5, 3, -11.2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255,248,236,.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-8, -7);
        ctx.quadraticCurveTo(-3, -11.5, 3, -10.6);
        ctx.stroke();
      }
    } else if (style === 'ronin') {
      // 浪人：斗笠下露出散乱发髻与下颌
      ctx.beginPath();
      ctx.ellipse(-7.8, -2.8, 5.2, 4.4, 0.2, 0, TAU);
      ctx.fillStyle = hairCol;
      ctx.fill();
    }

    // 面部表情
    const browCol = style === 'saint' ? '#4f4d4b' : '#1c1c1e';
    if (expression === 'closed') {
      ctx.strokeStyle = browCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(3.2, -2.6);
      ctx.quadraticCurveTo(5.8, -0.9, 8.6, -2.4);
      ctx.stroke();
    } else if (expression === 'pain') {
      ctx.strokeStyle = browCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(2.6, -4.2);
      ctx.lineTo(8.2, -1.8);
      ctx.moveTo(3.2, -0.4);
      ctx.lineTo(8.2, -2.4);
      ctx.stroke();
    } else {
      // 眉与眼
      ctx.strokeStyle = browCol;
      ctx.lineWidth = 1.55;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(2.8, -4.8);
      ctx.lineTo(8.6, -3.4);
      ctx.stroke();
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(3.4, -1.8);
      ctx.lineTo(8.2, -1.5);
      ctx.stroke();
      ctx.fillStyle = '#151517';
      ctx.beginPath();
      ctx.arc(6.2, -1.5, 1.15, 0, TAU);
      ctx.fill();
      if (style === 'saint') {
        // 剑圣白眉
        ctx.strokeStyle = pal.hair;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(2.4, -5.6);
        ctx.lineTo(9.2, -4.2);
        ctx.stroke();
      }
    }
    // 鼻与嘴
    ctx.strokeStyle = 'rgba(60,44,34,.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(9.2, -0.6);
    ctx.quadraticCurveTo(10.6, 1.8, 8.6, 2.6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,40,32,.7)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(4.6, 6.0);
    ctx.quadraticCurveTo(6.2, 6.6, 7.6, 5.8);
    ctx.stroke();
    if (style === 'ronin') {
      // 胡茬
      ctx.strokeStyle = 'rgba(27,27,30,.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(2.2, 8.2);
      ctx.quadraticCurveTo(4.6, 10.4, 7.6, 8.2);
      ctx.stroke();
    }
    // 双刀客面巾
    if (style === 'twin' && pal.mask) {
      ctx.beginPath();
      ctx.moveTo(0.4, -0.2);
      ctx.quadraticCurveTo(6.4, 1.8, 11.2, 0.4);
      ctx.quadraticCurveTo(10.2, 7.2, 5.4, 10.8);
      ctx.quadraticCurveTo(-1.4, 10.6, -5.8, 6.2);
      ctx.quadraticCurveTo(-2.8, 3.4, 0.4, -0.2);
      ctx.closePath();
      ctx.fillStyle = pal.mask;
      ctx.fill();
      ctx.strokeStyle = 'rgba(14,18,17,.85)';
      ctx.lineWidth = 1.15;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(230,220,200,.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0.5, 4.2);
      ctx.quadraticCurveTo(4.4, 6.6, 8.4, 4.6);
      ctx.stroke();
      // 面巾结带
      ctx.strokeStyle = 'rgba(20,24,22,.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5.4, 5.4);
      ctx.lineTo(-9.4, 7.6);
      ctx.stroke();
    }
    // 浪人斗笠
    if (style === 'ronin' && pal.hat) {
      // 笠下阴影
      ctx.fillStyle = 'rgba(18,15,12,.32)';
      ctx.beginPath();
      ctx.ellipse(3.4, -2.4, 8.4, 3.2, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, -23.5);
      ctx.quadraticCurveTo(9, -21.5, 34.5, -3.2);
      ctx.quadraticCurveTo(7, 8.2, -30.5, 1.2);
      ctx.quadraticCurveTo(-17, -10.5, -4, -23.5);
      ctx.closePath();
      const hg = ctx.createLinearGradient(-22, -20, 26, 3);
      hg.addColorStop(0, pal.hat);
      hg.addColorStop(0.55, '#63533f');
      hg.addColorStop(1, pal.hatShade);
      ctx.fillStyle = hg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(18,15,12,.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 竹篾纹
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(24,19,13,.3)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 7; i++) {
        const t = i / 7;
        const bx = lerp(-28, 32, t);
        const by = lerp(1.4, -2.4, t) + Math.sin(t * Math.PI) * 4.4;
        ctx.beginPath();
        ctx.moveTo(-4, -23);
        ctx.quadraticCurveTo(lerp(-4, bx, 0.5) + 2, lerp(-22, by, 0.5) + 2, bx, by);
        ctx.stroke();
      }
      // 笠沿高光
      ctx.strokeStyle = 'rgba(240,228,204,.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(31, -3.4);
      ctx.quadraticCurveTo(7, 6.2, -26, 0.8);
      ctx.stroke();
      ctx.restore();
      // 笠顶系绳
      ctx.strokeStyle = 'rgba(20,17,13,.75)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -23.5);
      ctx.lineTo(-2.4, -25.2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 6. 双手握刀时，后臂补画在躯干前
  if (twoHandedGrip) drawBackArm();

  // 7. 前臂与主刀
  drawArm(sk.shoulderF, sk.elbowF, sk.handF, false, pose.weapon, 0);

  // 肩部收束线（让肩与袖衔接更自然）
  if (!ghost) {
    ctx.strokeStyle = 'rgba(24,24,27,.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sk.shoulderF[0] - 5, sk.shoulderF[1] - 2);
    ctx.quadraticCurveTo(sk.shoulderF[0] + 1, sk.shoulderF[1] - 5, sk.shoulderF[0] + 6, sk.shoulderF[1] - 1);
    ctx.stroke();
  }

  ctx.restore();
}

// 杀意闪光信息（朱砂焦点，只在蓄势/重斩前摇时出现）
export function getGlintInfo(f) {
  if (!f || !f.skeleton || f.ghost) return null;
  const sk = f.skeleton;
  let alpha = 0, heavy = false, style = 'normal';
  if (f.state === 'charge') {
    const u = clamp(f.chargeTime / CHARGE_MAX, 0, 1);
    alpha = 0.3 + u * 0.7;
    heavy = true;
    style = 'charge';
  } else if (f.state === 'attack' && f.attack) {
    const def = f.attack.def;
    if (!def.glint || def.glint === 'none') return null;
    const w = def.windup, t = f.stateTime;
    if (t < w * 0.42 || t > w + 0.03) return null;
    const u = clamp((t - w * 0.42) / (w * 0.58), 0, 1);
    alpha = clamp(u * 1.28, 0, 1);
    if (t > w * 0.88) alpha *= clamp(1 - (t - w * 0.88) / (w * 0.12 + 0.025), 0, 1);
    heavy = def.glint === 'heavy' || def.glint === 'iaido' || def.glint === 'feintDelay' || def.glint === 'feint';
    style = def.glint;
    if (def.glint === 'feint' && def.feintAt && t > def.feintAt - 0.03) alpha *= 0.3;
    if (def.glint === 'feintDelay') alpha *= 0.58 + 0.42 * Math.abs(Math.sin(t * 17));
    if (def.glint === 'feint') alpha *= 0.75 + 0.25 * Math.sin(t * 28);
  } else {
    return null;
  }
  const tip = sk.tip;
  const tipX = f.x + tip[0] * f.facing;
  const tipY = f.groundY + tip[1];
  const handX = f.x + sk.handF[0] * f.facing;
  const handY = f.groundY + sk.handF[1];
  return {
    alpha, heavy, style,
    x: lerp(handX, tipX, 0.82), y: lerp(handY, tipY, 0.82),
    tipX, tipY, handX, handY,
    eyeX: f.x + (sk.head[0] + 5) * f.facing, eyeY: f.groundY + sk.head[1] - 1.5,
  };
}

export function drawGlint(ctx, f, time = 0) {
  const info = getGlintInfo(f);
  if (!info) return;
  const a = clamp(info.alpha, 0, 1);
  if (a <= 0.01) return;
  const R = info.heavy ? 26 : 16;
  const pulse = info.style === 'charge' ? 0.85 + 0.15 * Math.sin(time * 22) : 1;

  ctx.save();
  // 刀身杀意线
  const lg = ctx.createLinearGradient(info.handX, info.handY, info.tipX, info.tipY);
  lg.addColorStop(0, 'rgba(184,50,39,0)');
  lg.addColorStop(0.55, `rgba(184,50,39,${0.45 * a})`);
  lg.addColorStop(1, `rgba(184,50,39,${0.8 * a})`);
  ctx.strokeStyle = lg;
  ctx.lineWidth = info.heavy ? 2.2 : 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(info.handX, info.handY);
  ctx.lineTo(info.tipX, info.tipY);
  ctx.stroke();

  // 星芒
  ctx.translate(info.x, info.y);
  const grd = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.5);
  grd.addColorStop(0, `rgba(184,50,39,${0.24 * a})`);
  grd.addColorStop(0.5, `rgba(184,50,39,${0.08 * a})`);
  grd.addColorStop(1, 'rgba(184,50,39,0)');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.5, 0, TAU);
  ctx.fill();

  const spike = (ang, len, wid, col) => {
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -wid, len, 0);
    ctx.quadraticCurveTo(0, wid, -len, 0);
    ctx.fill();
    ctx.restore();
  };
  const len = R * pulse;
  const bladeAng = Math.atan2(info.tipY - info.handY, info.tipX - info.handX);
  // 沿刀锋方向拉长的杀意星芒，避免几何靶心感
  spike(bladeAng, len * 1.22, len * 0.07, `rgba(184,50,39,${0.86 * a})`);
  spike(bladeAng + Math.PI / 2, len * 0.56, len * 0.05, `rgba(184,50,39,${0.7 * a})`);
  spike(bladeAng + Math.PI / 4, len * 0.38, len * 0.032, `rgba(184,50,39,${0.5 * a})`);
  spike(bladeAng - Math.PI / 4, len * 0.38, len * 0.032, `rgba(184,50,39,${0.5 * a})`);
  spike(bladeAng, len * 0.72, len * 0.028, `rgba(255,247,235,${0.94 * a})`);

  // 白热心 + 朱砂晕
  ctx.save();
  ctx.rotate(bladeAng);
  ctx.fillStyle = `rgba(255,248,236,${0.95 * a})`;
  ctx.beginPath();
  ctx.moveTo(len * 0.17, 0);
  ctx.quadraticCurveTo(0, -len * 0.055, -len * 0.12, 0);
  ctx.quadraticCurveTo(0, len * 0.055, len * 0.17, 0);
  ctx.fill();
  ctx.restore();

  // 两道旋转的残弧，像未收尽的刀意
  ctx.save();
  ctx.rotate(time * 1.6 + bladeAng);
  ctx.strokeStyle = `rgba(184,50,39,${0.42 * a})`;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    ctx.arc(0, 0, R * (0.6 + 0.06 * Math.sin(time * 9 + k)), k * Math.PI + 0.35, k * Math.PI + 1.2);
    ctx.stroke();
  }
  ctx.restore();

  if (info.heavy) {
    // 几粒逆飞的朱砂火星
    for (let k = 0; k < 5; k++) {
      const ang = time * 2.2 + k * 1.9;
      const rr = R * (0.55 + 0.2 * ((k * 37) % 5) / 5);
      ctx.fillStyle = `rgba(184,50,39,${(0.5 + 0.3 * Math.sin(time * 14 + k)) * a})`;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * rr, Math.sin(ang) * rr * 0.8, 1.3, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  // 眼中杀意
  ctx.save();
  ctx.fillStyle = `rgba(184,50,39,${0.9 * a})`;
  ctx.beginPath();
  ctx.ellipse(info.eyeX, info.eyeY, info.heavy ? 3.2 : 2.2, 1.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}
