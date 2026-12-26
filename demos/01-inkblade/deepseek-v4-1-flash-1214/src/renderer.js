// 渲染器：视口适配、场景分层、角色/刀光/粒子/处决演出的合成
import { Scene } from './scene.js';
import { drawCharacter, drawGlint } from './character.js';
import { clamp, lerp, easeOutCubic, easeInCubic, TAU } from './utils.js';
import { STAGE } from './levels.js';

const CALLI = '"STKaiti","KaiTi","Kaiti SC","Noto Serif SC","Songti SC",serif';
const SERIF = '"Noto Serif SC","Songti SC","STSong","KaiTi",serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scene = new Scene();
    this.view = null;
    this.resize();
  }

  resize() {
    const cssW = Math.max(320, window.innerWidth);
    const cssH = Math.max(240, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    const scale = cssH / STAGE.baseH;
    const w = cssW / scale;
    this.view = {
      w, h: STAGE.baseH, cssW, cssH, dpr, dprCap: Math.min(dpr, 1.5), scale,
      groundY: STAGE.groundY,
      kx: this.canvas.width / w, ky: this.canvas.height / STAGE.baseH,
    };
    this.scene.resize(this.view);
  }

  render(game, dtReal) {
    const ctx = this.ctx;
    const view = this.view;
    const time = game.realTime;
    ctx.setTransform(view.kx, 0, 0, view.ky, 0, 0);

    this.scene.updateAmbient(dtReal, time);
    this.scene.drawBack(ctx, view, time);

    const fx = game.fx;
    ctx.save();
    ctx.translate(fx.shakeX || 0, fx.shakeY || 0);

    // 地面、近景竹、永久墨迹
    this.scene.drawGround(ctx, view, time);

    // 角色残影（最底层）
    const fighters = [game.enemy, game.player].filter(Boolean);
    for (const f of fighters) {
      for (const g of f.ghosts) {
        const k = clamp(1 - g.age / g.maxAge, 0, 1);
        const snap = g.snap;
        drawCharacter(ctx, {
          cfg: snap.cfg, pose: snap.pose, x: snap.x, facing: snap.facing, groundY: snap.groundY,
          chains: snap.chains, ghost: true, ghostRed: snap.ghostRed,
          alpha: (snap.alpha ?? 0.38) * k * k, phase: 0,
        }, { time });
      }
    }

    // 后层粒子
    game.particles.draw(ctx, 'back');

    // 角色按状态排序：攻击/处决者最后绘制，保证刀光主体在前
    const prio = (f) => {
      if (f.state === 'dead') return 0;
      if (f.state === 'attack' || f.state === 'execute') return 2;
      return 1;
    };
    const ordered = fighters.slice().sort((a, b) => prio(a) - prio(b));
    for (const f of ordered) {
      drawCharacter(ctx, f, { time });
    }
    for (const f of fighters) {
      this._drawTrails(ctx, f);
    }
    for (const f of ordered) {
      drawGlint(ctx, f, time);
    }

    // 处决蓄势聚气
    if (game.execution && game.execution.active && !game.execution.slashDone) {
      this._drawExecutionTension(ctx, game.execution, time);
    }

    // 破绽 / 处决提示
    if (game.enemy && game.enemy.state === 'broken' && !(game.execution && game.execution.active)) {
      this._drawBreakPrompt(ctx, game.enemy, time, game.player);
    }
    if (game.player && game.player.state === 'broken') {
      this._drawBrokenMark(ctx, game.player, time);
    }

    // 前层粒子
    game.particles.draw(ctx, 'front');
    ctx.restore();

    // 前景枝叶、飞叶、微尘与暗角
    this.scene.drawFront(ctx, view, time);

    // 全屏演出叠层
    this._drawOverlays(ctx, view, game, time);
  }

  _drawTrails(ctx, f) {
    if (!f.trailSegments || !f.trailSegments.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const seg of f.trailSegments) {
      const pts = seg.points;
      if (!pts || pts.length < 2) continue;
      const kind = seg.kind || 'light';
      const n = pts.length;
      for (let i = 1; i < n; i++) {
        const p0 = pts[i - 1], p1 = pts[i];
        const age = clamp((p1.age || 0) / (seg.maxAge || 0.25), 0, 1);
        const fade = Math.pow(1 - age, 1.45);
        if (fade <= 0.012) continue;
        // 飞白变化
        const dry = 0.82 + 0.18 * Math.sin(i * 2.3 + (seg.which || 0) * 1.7);
        let outer, core, tip, outerA, coreA, tipA, tipW;
        if (kind === 'execute') {
          outer = '#17171a'; core = '#b83227'; tip = '#fff7e8';
          outerA = 0.46; coreA = 0.58; tipA = 0.95; tipW = 5.2;
        } else if (kind === 'iaido') {
          outer = '#1b1b1e'; core = '#b83227'; tip = '#b83227';
          outerA = 0.34; coreA = 0.62; tipA = 0.92; tipW = 4.0;
        } else if (kind === 'heavy') {
          outer = '#1b1b1e'; core = '#b83227'; tip = '#26262a';
          outerA = 0.36; coreA = 0.42; tipA = 0.86; tipW = 4.2;
        } else {
          outer = '#1b1b1e'; core = '#323337'; tip = '#1b1b1e';
          outerA = 0.15; coreA = 0.22; tipA = 0.7; tipW = 2.3;
        }
        // 外层宽墨带
        ctx.globalAlpha = fade * outerA * dry;
        ctx.fillStyle = outer;
        ctx.beginPath();
        ctx.moveTo(p0.bx, p0.by); ctx.lineTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p1.bx, p1.by);
        ctx.closePath();
        ctx.fill();
        // 内层朱砂/亮带（靠刀尖 45%）
        ctx.globalAlpha = fade * coreA * dry;
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.moveTo(lerp(p0.bx, p0.x, 0.52), lerp(p0.by, p0.y, 0.52));
        ctx.lineTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(lerp(p1.bx, p1.x, 0.52), lerp(p1.by, p1.y, 0.52));
        ctx.closePath();
        ctx.fill();
        // 刀尖线
        ctx.globalAlpha = fade * tipA;
        ctx.strokeStyle = tip;
        ctx.lineWidth = tipW * (0.45 + 0.55 * fade) * (0.72 + 0.28 * dry);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        // 高光飞白
        if (kind === 'execute' || kind === 'iaido') {
          ctx.globalAlpha = fade * 0.5;
          ctx.strokeStyle = '#fff8ea';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(lerp(p0.bx, p0.x, 0.86), lerp(p0.by, p0.y, 0.86));
          ctx.lineTo(lerp(p1.bx, p1.x, 0.86), lerp(p1.by, p1.y, 0.86));
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  _drawExecutionTension(ctx, ex, time) {
    const victim = ex.victim;
    const attacker = ex.attacker;
    if (!victim || !attacker) return;
    const t = ex.t;
    const u = clamp(t / 0.30, 0, 1);
    const cx = victim.x, cy = victim.groundY - 86;
    ctx.save();
    // 聚拢的朱砂圆环
    const radius = lerp(150, 46, easeInCubic(u));
    ctx.translate(cx, cy);
    ctx.rotate(time * 2.4);
    ctx.strokeStyle = `rgba(184,50,39,${0.22 + u * 0.62})`;
    ctx.lineWidth = 2.6;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, k * TAU / 4 + 0.15, (k + 1) * TAU / 4 - 0.15);
      ctx.stroke();
    }
    ctx.rotate(-time * 4.2);
    ctx.strokeStyle = `rgba(27,27,30,${0.14 + u * 0.3})`;
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.74, k * TAU / 3 + 0.3, (k + 1) * TAU / 3 - 0.3);
      ctx.stroke();
    }
    ctx.restore();

    // 向心墨线
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + Math.sin(i * 7.1) * 0.4 + time * 0.5;
      const r0 = radius + 30 + (i % 4) * 16 + Math.sin(time * 16 + i) * 6;
      const r1 = r0 + 34 + (i % 3) * 26;
      const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0 * 0.8;
      const x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1 * 0.8;
      ctx.strokeStyle = i % 3 === 0 ? `rgba(184,50,39,${0.35 * u + 0.15})` : `rgba(27,27,30,${0.26 * u + 0.08})`;
      ctx.lineWidth = 1.2 + (i % 3) * 0.8;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawBreakPrompt(ctx, f, time, player) {
    const cx = f.x, cy = f.groundY - 92;
    const pulse = 0.5 + 0.5 * Math.sin(time * 6.4);
    const alpha = 0.76 + 0.24 * pulse;
    const inRange = player && Math.abs(player.x - f.x) < 290;
    ctx.save();
    // 地面圈
    ctx.strokeStyle = `rgba(184,50,39,${0.5 * alpha})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(f.x, f.groundY + 6, 56 + pulse * 5, 11 + pulse, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(27,27,30,${0.22 * alpha})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(f.x, f.groundY + 6, 70 + pulse * 7, 14 + pulse * 1.5, 0, 0, TAU);
    ctx.stroke();

    ctx.translate(cx, cy);
    // 旋转朱砂残环
    ctx.save();
    ctx.rotate(time * 0.9);
    ctx.strokeStyle = `rgba(184,50,39,${alpha})`;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    const R = 43 + pulse * 3;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(0, 0, R, k * TAU / 4 + 0.2, (k + 1) * TAU / 4 - 0.2);
      ctx.stroke();
    }
    ctx.restore();
    // 内细环
    ctx.strokeStyle = `rgba(184,50,39,${0.42 * alpha})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 33, 0, TAU);
    ctx.stroke();
    // 斩
    ctx.font = `700 46px ${CALLI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = `rgba(243,236,222,${0.86 * alpha})`;
    ctx.strokeText('斩', 0, 2);
    ctx.fillStyle = `rgba(184,50,39,${alpha})`;
    ctx.fillText('斩', 0, 2);
    // 键位提示
    const hint = inRange ? 'J / K · 处决' : '靠近 · 处决';
    ctx.font = `700 13px ${SERIF}`;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(243,236,222,0.92)';
    ctx.strokeText(hint, 0, 69);
    ctx.fillStyle = 'rgba(27,27,30,0.86)';
    ctx.fillText(hint, 0, 69);
    ctx.restore();
  }

  _drawBrokenMark(ctx, f, time) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 7);
    const cx = f.x, cy = f.groundY - 178;
    ctx.save();
    ctx.font = `700 28px ${CALLI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = `rgba(243,236,222,${0.8 + 0.15 * pulse})`;
    ctx.strokeText('破绽', cx, cy);
    ctx.fillStyle = `rgba(184,50,39,${0.78 + 0.22 * pulse})`;
    ctx.fillText('破绽', cx, cy);
    ctx.strokeStyle = `rgba(184,50,39,${0.5 + 0.3 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 21, 20 + pulse * 4, 3.2, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  _drawOverlays(ctx, view, game, time) {
    const W = view.w, H = 720;
    const fx = game.fx;

    // 处决电影黑边
    if (game.execution && game.execution.active) {
      const t = game.execution.t;
      const inA = clamp(t / 0.22, 0, 1) * 0.42;
      const outA = clamp((2.0 - t) / 0.3, 0, 1);
      const a = inA * outA;
      const topG = ctx.createLinearGradient(0, 0, 0, 86);
      topG.addColorStop(0, `rgba(16,15,14,${a + 0.12})`);
      topG.addColorStop(1, 'rgba(16,15,14,0)');
      ctx.fillStyle = topG;
      ctx.fillRect(0, 0, W, 86);
      const botG = ctx.createLinearGradient(0, H - 86, 0, H);
      botG.addColorStop(0, 'rgba(16,15,14,0)');
      botG.addColorStop(1, `rgba(16,15,14,${a + 0.12})`);
      ctx.fillStyle = botG;
      ctx.fillRect(0, H - 86, W, 86);
    }

    // 朱砂受击暗角
    if (fx.flashRed > 0.005) {
      const g = ctx.createRadialGradient(W / 2, H * 0.5, 140, W / 2, H * 0.5, Math.max(W, H) * 0.66);
      g.addColorStop(0, 'rgba(184,50,39,0)');
      g.addColorStop(0.62, `rgba(184,50,39,${fx.flashRed * 0.1})`);
      g.addColorStop(1, `rgba(150,32,24,${fx.flashRed * 0.5})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // 纸白闪帧
    if (fx.flashPaper > 0.004) {
      ctx.fillStyle = `rgba(247,241,230,${clamp(fx.flashPaper, 0, 1)})`;
      ctx.fillRect(0, 0, W, H);
    }
    // 墨闪帧
    if (fx.flashInk > 0.004) {
      ctx.fillStyle = `rgba(18,17,17,${clamp(fx.flashInk, 0, 1)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // 全屏飞白斩线：两头收锋的毛笔弧，白心、朱砂晕与断丝飞白
    if (fx.slashLife > 0 && fx.slash) {
      const s = fx.slash;
      const prog = 1 - clamp(fx.slashLife / fx.slashMax, 0, 1);
      const grow = easeOutCubic(clamp(prog / 0.3, 0, 1));
      const fade = clamp(fx.slashLife / fx.slashMax * 1.85, 0, 1);
      const x1 = W * s.x1, y1 = H * s.y1, x2 = W * s.x2, y2 = H * s.y2;
      const ex = lerp(x1, x2, grow), ey = lerp(y1, y2, grow);
      const dx = ex - x1, dy = ey - y1;
      const len = Math.hypot(dx, dy);
      if (len > 12) {
        const ux = dx / len, uy = dy / len;
        const nx = -uy, ny = ux;
        const width = s.width * (0.82 + 0.28 * fade);
        const curve = len * 0.018;
        const pt = (t, off) => {
          const along = t * len;
          const c = Math.sin(Math.PI * t) * curve + off;
          return [x1 + ux * along + nx * c, y1 + uy * along + ny * c];
        };
        const profile = (t) => Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.82)), 0.72) * (0.86 + 0.14 * Math.sin(t * 10 + 1));
        const band = (scaleW, offset, t0 = 0, t1 = 1, N = 16) => {
          ctx.beginPath();
          for (let i = 0; i <= N; i++) {
            const t = lerp(t0, t1, i / N);
            const w = width * 0.5 * profile(t) * scaleW;
            const p = pt(t, offset + w);
            if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
          }
          for (let i = N; i >= 0; i--) {
            const t = lerp(t0, t1, i / N);
            const w = width * 0.5 * profile(t) * scaleW;
            const p = pt(t, offset - w);
            ctx.lineTo(p[0], p[1]);
          }
          ctx.closePath();
        };
        ctx.save();
        // 外层浓墨
        ctx.globalAlpha = fade;
        ctx.fillStyle = 'rgba(24,24,27,0.82)';
        band(1.0, 0); ctx.fill();
        // 朱砂晕
        ctx.fillStyle = 'rgba(184,50,39,0.9)';
        band(0.62, -1); ctx.fill();
        // 纸白刀芯：断成数段，形成飞白
        ctx.fillStyle = 'rgba(255,249,238,0.96)';
        band(0.28, 2, 0.05, 0.31); ctx.fill();
        band(0.22, -3, 0.34, 0.63); ctx.fill();
        band(0.25, 1, 0.66, 0.92); ctx.fill();
        band(0.07, -5, 0.18, 0.84); ctx.fill();
        // 墨丝飞白
        ctx.fillStyle = 'rgba(24,24,27,0.72)';
        band(0.05, width * 0.34, 0.16, 0.58); ctx.fill();
        band(0.04, -width * 0.32, 0.42, 0.86); ctx.fill();
        band(0.035, width * 0.16, 0.62, 0.96); ctx.fill();
        ctx.restore();
      }
    }
  }
}
