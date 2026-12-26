// 三名首领的差异化决策与招式串联
export class BossAI {
  constructor(levelIndex, bossConfig) {
    this.levelIndex = levelIndex;
    this.cfg = bossConfig;
    this.moves = bossConfig.moves;
    this.reset();
  }

  reset() {
    this.attackCooldown = 0.85;
    this.retreatCooldown = 2.2;
    this.defenseCooldown = 1.6;
    this.counterCooldown = 3.8;
    this.guardTimer = 0;
    this.pending = [];
    this.handledRecoverUid = -1;
    this.lastPlayerAttackUid = -1;
    this.reactionPlan = null;
    this.reactionTimer = 0;
    this.strafeDir = 1;
    this.strafeTimer = 0;
    this.lastMoveKey = '';
    this.iaiRepeatGuard = 0;
    this.moveAge = 0;
  }

  rand(a, b) {
    return a + Math.random() * (b - a);
  }

  startMove(boss, key, extra = {}, freeCooldown = false) {
    const base = this.moves[key];
    if (!base || !boss.isAlive()) return false;
    const m = { ...base, ...extra, key };
    const ok = boss.startAttack(m);
    if (ok) {
      this.lastMoveKey = key;
      this.handledRecoverUid = -1;
      if (!freeCooldown) {
        const think = this.rand(this.cfg.ai.thinkMin, this.cfg.ai.thinkMax);
        this.attackCooldown = m.windup + m.active + m.recover * 0.65 + think;
      }
    }
    return ok;
  }

  schedule(moveKey, delay, extra = {}) {
    const base = this.moves[moveKey];
    if (!base) return;
    this.pending.push({ move: { ...base, ...extra, key: moveKey }, timer: delay });
  }

  onFeint(boss, move) {
    if (this.levelIndex !== 2) return;
    // 虚晃收刀后短暂停顿接真斩；玩家若被骗出弹反，正好撞上变招
    this.pending.push({
      move: { ...this.moves.saint_feint_real, key: 'saint_feint_real' },
      timer: 0.06,
      afterRecover: 0.17,
    });
  }

  onPlayerAttackObserved(dt, boss, player) {
    const m = player.move;
    if (!m || player.state !== 'windup' || m.uid === this.lastPlayerAttackUid) return;
    this.lastPlayerAttackUid = m.uid;
    const dist = Math.abs(player.x - boss.x);
    if (dist > 235 || this.defenseCooldown > 0 || this.guardTimer > 0) return;
    if (['hit', 'parried', 'broken', 'dodge'].includes(boss.state)) return;

    const chance = this.cfg.ai.guardChance;
    if (Math.random() > chance) return;

    const delay = this.cfg.ai.reactionDelay + Math.random() * 0.06;
    const roll = Math.random();
    let type = 'guard';
    if (this.levelIndex === 1 && roll < 0.46) type = 'backstep';
    else if (this.levelIndex === 2 && roll < 0.34 && this.counterCooldown <= 0) type = 'counter';
    else if (this.levelIndex === 2 && roll < 0.56) type = 'backstep';

    this.reactionPlan = { type, dir: player.x > boss.x ? -1 : 1, attackTime: m.windup };
    this.reactionTimer = delay;
  }

  updateReaction(dt, boss, player, game) {
    if (!this.reactionPlan) return;
    this.reactionTimer -= dt;
    if (this.reactionTimer > 0) return;
    const plan = this.reactionPlan;
    this.reactionPlan = null;
    if (!boss.isAlive() || !['idle', 'move', 'recover'].includes(boss.state)) return;
    if (game.phase !== 'fight') return;
    this.defenseCooldown = this.levelIndex === 2 ? 2.4 : 3.2;

    if (plan.type === 'backstep') {
      boss.dodgeCooldown = 0;
      if (boss.tryDodge(plan.dir, { force: true, short: true, free: true })) {
        game.audio?.dodge();
        game.particles.spawnSmoke(boss.x, 520, -plan.dir, 5);
        if (this.levelIndex === 1) {
          // 后跳诱敌后立刻回身疾刺
          this.pending.push({ move: { ...this.moves.twin_ambush, key: 'twin_ambush' }, timer: 0.27 });
          this.attackCooldown = 1.4;
        }
      }
    } else if (plan.type === 'counter') {
      this.counterCooldown = 5.2;
      this.guardTimer = 0.26;
      if (boss.state === 'recover') boss.startAttack({ ...this.moves.saint_riposte, key: 'saint_riposte', windup: 0.22 });
      else {
        boss.state = 'guard';
        boss.stateTime = 0;
        boss.guardHeld = true;
        this.pending.push({ move: { ...this.moves.saint_riposte, key: 'saint_riposte' }, timer: 0.34 });
      }
      game.particles.ring(boss.x, 474, { color: '#b83227', r0: 30, r1: 64, dur: 0.32, width: 1.8 });
    } else {
      this.guardTimer = 0.38 + Math.random() * 0.2;
      if (['idle', 'move', 'recover'].includes(boss.state)) {
        boss.state = 'guard';
        boss.stateTime = 0;
        boss.guardHeld = true;
      }
    }
  }

  processFollowups(boss, player) {
    if (!boss.move || boss.state !== 'recover') return;
    const uid = boss.move.uid;
    if (this.handledRecoverUid === uid) return;
    const m = boss.move;
    const t = boss.stateTime;
    const dist = Math.abs(player.x - boss.x);

    if (m.id === 'twin_quick') {
      if (m.style === 'fastSlow') {
        if (t >= 0.03) {
          this.handledRecoverUid = uid;
          this.schedule('twin_slow_second', 0.01, { windup: m.slowWindup || 0.58 });
        }
      } else if (t >= (m.linkWindow || 0.09)) {
        this.handledRecoverUid = uid;
        if (Math.random() < 0.82 && dist < 235) {
          this.schedule('twin_second', 0.02);
        }
      }
    } else if (m.id === 'twin_second' && t >= 0.05 && this.handledRecoverUid !== uid) {
      this.handledRecoverUid = uid;
      if (Math.random() < 0.42 && this.retreatCooldown <= 0 && boss.isAlive()) {
        this.retreatCooldown = 3.0;
        const away = player.x > boss.x ? -1 : 1;
        boss.dodgeCooldown = 0;
        boss.tryDodge(away, { force: true, short: true, free: true });
      }
    }
  }

  processPending(dt, boss, player, game) {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      p.timer -= dt;
      if (p.timer > 0) continue;
      const s = boss.state;
      let canLaunch = s === 'idle' || s === 'move' || s === 'guard' || s === 'parry';
      if (s === 'recover') {
        const need = p.afterRecover ?? 0.12;
        canLaunch = boss.stateTime >= need;
      }
      if (s === 'dodge') {
        canLaunch = boss.stateTime >= boss.stateDur * 0.78;
      }
      if (!canLaunch) {
        // 被打出硬直则取消追击，绝不强行霸体出刀
        if (['hit', 'parried', 'broken', 'dead'].includes(s)) this.pending.splice(i, 1);
        continue;
      }
      this.pending.splice(i, 1);
      boss.guardHeld = false;
      boss.startAttack(p.move);
      game.aiNotifiedRelease?.(boss, p.move);
    }
  }

  update(dt, boss, player, game) {
    if (!boss || !player || game.phase !== 'fight') {
      boss.moveDir = 0;
      return;
    }
    if (!boss.isAlive() || !player.isAlive()) {
      boss.moveDir = 0;
      boss.guardHeld = false;
      this.pending.length = 0;
      return;
    }

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.retreatCooldown = Math.max(0, this.retreatCooldown - dt);
    this.defenseCooldown = Math.max(0, this.defenseCooldown - dt);
    this.counterCooldown = Math.max(0, this.counterCooldown - dt);
    this.iaiRepeatGuard = Math.max(0, this.iaiRepeatGuard - dt);
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeTimer = this.rand(0.7, 1.5);
      this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    }

    const dist = Math.abs(player.x - boss.x);
    const toward = player.x >= boss.x ? 1 : -1;

    this.onPlayerAttackObserved(dt, boss, player);
    this.updateReaction(dt, boss, player, game);
    this.processFollowups(boss, player);
    this.processPending(dt, boss, player, game);

    if (this.guardTimer > 0) {
      this.guardTimer -= dt;
      if (['idle', 'move', 'guard'].includes(boss.state)) {
        boss.guardHeld = true;
        boss.state = 'guard';
        boss.moveDir = 0;
      }
      if (this.guardTimer <= 0) {
        boss.guardHeld = false;
        if (boss.state === 'guard') {
          boss.state = 'idle';
          boss.stateTime = 0;
        }
      }
      return;
    }
    boss.guardHeld = false;

    // 玩家破防：主动逼近并给予致命压制
    if (player.state === 'broken') {
      if (!['idle', 'move', 'recover'].includes(boss.state)) return;
      if (dist > 135) {
        boss.moveDir = toward;
      } else {
        boss.moveDir = 0;
        if (boss.state !== 'recover') {
          const key = this.levelIndex === 0 ? 'ronin_heavy' : this.levelIndex === 1 ? 'twin_cross' : 'saint_slash';
          const m = this.moves[key];
          boss.startAttack({ ...m, windup: Math.max(0.28, m.windup * 0.62), key });
          this.attackCooldown = 1.8;
          game.audio?.telegraph(true);
        }
      }
      return;
    }

    if (boss.state !== 'idle' && boss.state !== 'move') {
      boss.moveDir = 0;
      return;
    }

    // 距离拉扯与节奏走位
    if (this.levelIndex === 0) {
      if (dist > 205) boss.moveDir = toward;
      else if (dist < 88) boss.moveDir = -toward;
      else boss.moveDir = 0;
    } else if (this.levelIndex === 1) {
      if (dist > 185) boss.moveDir = toward;
      else if (dist < 105) boss.moveDir = -toward;
      else boss.moveDir = this.strafeTimer < 0.35 ? -toward : 0;
    } else {
      if (dist > 255) boss.moveDir = toward;
      else if (dist < 138) boss.moveDir = -toward;
      else boss.moveDir = 0;
    }

    if (this.attackCooldown > 0) return;

    // 出招选择
    if (this.levelIndex === 0) {
      if (dist > 255) return;
      boss.moveDir = 0;
      const r = Math.random();
      const playerGuarding = player.state === 'guard' || player.posture > 52;
      if (dist > 150 && r < 0.26) {
        this.startMove(boss, 'ronin_step');
      } else if ((playerGuarding && r < 0.62) || r < 0.27) {
        this.startMove(boss, 'ronin_heavy');
      } else {
        this.startMove(boss, 'ronin_slash');
      }
    } else if (this.levelIndex === 1) {
      // 玩家蓄势重斩时概率后跳拉扯
      if (player.state === 'windup' && player.move?.heavy && dist < 150 && this.retreatCooldown <= 0 && Math.random() < 0.45) {
        this.retreatCooldown = 2.6;
        boss.dodgeCooldown = 0;
        boss.tryDodge(-toward, { force: true, short: true, free: true });
        this.attackCooldown = 0.9;
        return;
      }
      if (dist > 305) return;
      boss.moveDir = 0;
      const r = Math.random();
      if (dist > 190) {
        if (r < 0.55) this.startMove(boss, 'twin_ambush');
        else this.startMove(boss, 'twin_cross');
      } else if (r < 0.36) {
        this.startMove(boss, 'twin_quick', { style: 'normal' });
      } else if (r < 0.7) {
        this.startMove(boss, 'twin_quick', { style: 'fastSlow', slowWindup: 0.6 });
      } else {
        this.startMove(boss, 'twin_cross');
      }
    } else {
      if (dist > 460) return;
      boss.moveDir = 0;
      let r = Math.random();
      let key;
      if (dist > 245) {
        key = r < 0.76 ? 'saint_iai' : 'saint_ambush_slash';
        if (key === 'saint_ambush_slash') key = 'saint_slash';
      } else if (dist < 150) {
        key = r < 0.42 ? 'saint_slash' : r < 0.76 ? 'saint_feint' : 'saint_iai';
      } else {
        key = r < 0.46 ? 'saint_iai' : r < 0.78 ? 'saint_feint' : 'saint_slash';
      }
      if (key === 'saint_iai' && this.iaiRepeatGuard > 0 && dist < 230) key = 'saint_slash';
      if (key === 'saint_iai' && dist > 400 && Math.abs(player.x - boss.x) > 390) {
        // 先垫一步确保红线威慑覆盖
        boss.x += toward * 24;
      }
      if (key === 'saint_iai') this.iaiRepeatGuard = 2.4;
      this.startMove(boss, key);
    }
  }
}
