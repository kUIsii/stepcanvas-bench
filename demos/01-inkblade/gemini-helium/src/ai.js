// 三位首领独立 AI：竹影浪人、雾隐双刀、孤峰剑圣

export class BossAI {
  constructor() {
    this.thinkTimer = 0.65;
    this.counterCooldown = 0;
    this.lastPattern = '';
  }

  reset(levelId) {
    this.thinkTimer = levelId === 0 ? 0.85 : levelId === 1 ? 0.6 : 0.55;
    this.counterCooldown = 0;
    this.lastPattern = '';
  }

  update(dt, boss, player, levelCfg, ctx) {
    if (!boss.isAlive() || !player.isAlive()) {
      boss.walkDir = 0;
      return;
    }

    if (this.counterCooldown > 0) this.counterCooldown -= dt;

    const dx = player.x - boss.x;
    const dist = Math.abs(dx);
    const dir = dx >= 0 ? 1 : -1;

    // 非待机/移动状态不打断
    if (boss.state === 'stagger' || boss.state === 'hitstun' || boss.state === 'attack' || boss.state === 'hop' || boss.state === 'victory_sheathe') {
      boss.walkDir = 0;
      return;
    }

    // 始终面向玩家
    boss.facing = dir;
    this.thinkTimer -= dt;

    const arch = levelCfg.archetype;

    // 第三关剑圣：玩家贴脸无脑轻斩时偶发精妙弹反
    if (
      arch === 'saint' &&
      this.counterCooldown <= 0 &&
      player.state === 'attack' &&
      player.attackPhase === 'windup' &&
      player.attack &&
      !player.attack.heavy &&
      dist < 175 &&
      Math.random() < 0.28
    ) {
      boss.triggerParry(ctx.elapsed);
      this.counterCooldown = 3.2;
      this.thinkTimer = 0.45;
      return;
    }

    // 根据首领个性控制走位
    const idealDist = arch === 'ronin' ? 148 : arch === 'dual' ? 128 : 168;
    if (dist > idealDist + 36) {
      boss.walkDir = dir;
    } else if (dist < idealDist - 52) {
      boss.walkDir = -dir;
    } else {
      // 微妙对峙游走
      boss.walkDir = Math.sin(ctx.elapsed * (arch === 'dual' ? 2.4 : 1.4)) > 0.35 ? -dir * 0.55 : 0;
    }

    // 主动格挡玩家攻击（浪人偶尔防御，剑圣更稳）
    if (
      player.state === 'attack' &&
      player.attackPhase === 'windup' &&
      dist < 190 &&
      boss.state !== 'guard' &&
      boss.posture < boss.maxPosture * 0.72
    ) {
      const guardChance = arch === 'ronin' ? 0.26 : arch === 'dual' ? 0.22 : 0.38;
      if (player.attack && !player.attack.iaido && Math.random() < guardChance * dt * 8) {
        boss.holdingGuard = true;
        boss.state = 'guard';
        boss.stateTime = 0;
        boss.walkDir = 0;
        this.thinkTimer = 0.34;
        return;
      }
    } else if (boss.state === 'guard' && this.thinkTimer <= 0) {
      boss.holdingGuard = false;
      boss.state = 'idle';
    }

    if (this.thinkTimer > 0) return;

    // 准备出手
    boss.holdingGuard = false;
    boss.walkDir = 0;

    if (arch === 'ronin') {
      this._actRonin(boss, dist, dir);
    } else if (arch === 'dual') {
      this._actDual(boss, dist, dir, ctx);
    } else {
      this._actSaint(boss, dist, dir, ctx);
    }
  }

  _actRonin(boss, dist, dir) {
    if (dist > 205) {
      // 靠近后再出手，偶尔前突刺
      if (Math.random() < 0.38) {
        boss.startAttack('ronin_thrust');
        this.thinkTimer = 1.05;
      } else {
        boss.walkDir = dir;
        this.thinkTimer = 0.35;
      }
      return;
    }
    const r = Math.random();
    if (r < 0.56) {
      boss.startAttack('ronin_cut');
      this.thinkTimer = 0.92 + Math.random() * 0.35;
    } else if (r < 0.84) {
      boss.startAttack('ronin_heavy');
      this.thinkTimer = 1.15 + Math.random() * 0.35;
    } else {
      boss.startAttack('ronin_thrust');
      this.thinkTimer = 1.05 + Math.random() * 0.3;
    }
  }

  _actDual(boss, dist, dir, ctx) {
    if (dist > 225) {
      boss.startAttack('dual_dive');
      this.thinkTimer = 0.88 + Math.random() * 0.25;
      return;
    }
    const r = Math.random();
    if (r < 0.26 && this.lastPattern !== 'hop') {
      // 后跳拉扯
      boss.triggerBackHop(-dir, 0.28, 460);
      ctx.onHop?.(boss, -dir);
      this.lastPattern = 'hop';
      this.thinkTimer = 0.38;
    } else if (r < 0.58) {
      boss.startAttack('dual_slash1');
      this.lastPattern = 'flurry';
      this.thinkTimer = 0.82 + Math.random() * 0.25;
    } else if (r < 0.86) {
      boss.startAttack('dual_delay1');
      this.lastPattern = 'delay';
      this.thinkTimer = 0.94 + Math.random() * 0.26;
    } else {
      boss.startAttack('dual_dive');
      this.lastPattern = 'dive';
      this.thinkTimer = 0.92;
    }
  }

  _actSaint(boss, dist, dir, ctx) {
    if (dist > 260) {
      boss.startAttack('saint_iaido');
      this.lastPattern = 'iaido';
      this.thinkTimer = 1.05;
      return;
    }
    const r = Math.random();
    if (r < 0.28 && this.lastPattern !== 'iaido') {
      if (dist < 175) {
        boss.triggerBackHop(-dir, 0.25, 420);
        ctx.onHop?.(boss, -dir);
        this.lastPattern = 'iaido';
        this.thinkTimer = 0.32;
      } else {
        boss.startAttack('saint_iaido');
        this.lastPattern = 'iaido';
        this.thinkTimer = 1.08;
      }
    } else if (r < 0.58) {
      boss.startAttack('saint_combo1');
      this.lastPattern = 'combo';
      this.thinkTimer = 0.88 + Math.random() * 0.25;
    } else if (r < 0.84) {
      boss.startAttack('saint_feint');
      this.lastPattern = 'feint';
      this.thinkTimer = 0.94 + Math.random() * 0.24;
    } else {
      boss.startAttack('saint_iaido');
      this.lastPattern = 'iaido';
      this.thinkTimer = 1.12;
    }
  }
}
