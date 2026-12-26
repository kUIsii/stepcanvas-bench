// 三关首领 AI：不同的节奏、距离偏好、格挡/弹反/后跳策略与虚晃连段
import { rand, chance, clamp, choice } from './utils.js';

export class BossAI {
  constructor(game, fighter) {
    this.game = game;
    this.f = fighter;
    this.cfg = fighter.cfg;
    this.counterAttack = this.cfg.counterAttack || (this.cfg.index === 2 ? 'counter' : this.cfg.index === 1 ? 'dual2' : 'sweep');
    this.reset();
  }

  reset() {
    this.thinkTimer = rand(1.25, 1.65);
    this.cooldown = rand(0.7, 1.0);
    this.sequence = null;
    this.seqTime = 0;
    this.stepIndex = 0;
    this.lastSeqId = null;
    this.guardPlan = null;
    this.counterPlan = null;
    this.guardHoldTimer = 0;
    this.forceReleaseGuard = false;
    this.lastPlayerAttack = null;
    this.reactedAttack = null;
    this.cancelRolled = null;
    this.enraged = false;
    this.driftDir = 0;
    this.driftTimer = 0;
    this.hopCooldown = 0;
    this.f.speedMul = 1;
  }

  _dist() {
    const p = this.game.player, f = this.f;
    return Math.abs(p.x - f.x);
  }

  _reach(def) {
    return def.range + 28 + def.advance * 0.5 + (def.lunge || 0);
  }

  _eligibleSequences(dist) {
    const f = this.f;
    const hpFrac = f.hp / f.maxHp;
    const out = [];
    for (const seq of this.cfg.sequences) {
      if (seq.minHpFrac !== undefined && hpFrac > seq.minHpFrac) continue;
      if (seq.minDist !== undefined && dist < seq.minDist) continue;
      if (seq.maxDist !== undefined && dist > seq.maxDist) continue;
      const first = this.cfg.attacks[seq.steps[0].key];
      if (!first) continue;
      if (dist > this._reach(first) + 12) continue;
      let w = seq.weight ?? 1;
      if (seq.id === this.lastSeqId) w *= 0.28;
      if (this.enraged && seq.minHpFrac !== undefined) w *= 1.25;
      out.push({ seq, w });
    }
    return out;
  }

  _pickSequence(dist) {
    const list = this._eligibleSequences(dist);
    if (!list.length) return null;
    let total = 0;
    for (const it of list) total += it.w;
    let r = Math.random() * total;
    for (const it of list) {
      r -= it.w;
      if (r <= 0) return it.seq;
    }
    return list[list.length - 1].seq;
  }

  _beginSequence(seq) {
    this.sequence = seq;
    this.seqTime = 0;
    this.stepIndex = 0;
    this.lastSeqId = seq.id;
    this.thinkTimer = rand(this.cfg.thinkMin, this.cfg.thinkMax);
  }

  _startStep(step) {
    const def = this.cfg.attacks[step.key];
    if (!def) return false;
    const f = this.f;
    if (!(f.canAct() || f.state === 'attack')) return false;
    const p = this.game.player;
    if (p && Math.abs(p.x - f.x) > 2) f.facing = p.x > f.x ? 1 : -1;
    f.moveDir = 0;
    f.startAttack(def, { chainIndex: 0 });
    return true;
  }

  _cancelPlans() {
    this.sequence = null;
    this.guardPlan = null;
    this.counterPlan = null;
    this.guardHoldTimer = 0;
    this.forceReleaseGuard = false;
  }

  // 玩家被首领弹反时由 Game 调用
  onPlayerParried() {
    const cfg = this.cfg;
    if (!this.counterAttack || !cfg.counterChance) return;
    const pc = Math.min(0.9, cfg.counterChance * (cfg.index === 2 ? 1.35 : 1.2));
    if (chance(pc)) {
      this.counterPlan = { delay: cfg.counterDelay ?? 0.12, ready: false, fromBlock: false };
    }
  }

  // 首领普通格挡成功时由 Game 调用：立即反击，避免被连续抢攻锁死在格挡里
  onBlockSuccess() {
    const cfg = this.cfg;
    if (!this.counterAttack || !cfg.counterChance) return;
    const bc = cfg.index === 2 ? Math.min(0.92, cfg.counterChance * 1.5)
      : Math.min(0.6, cfg.counterChance * (cfg.index === 1 ? 0.9 : 0.8));
    if (chance(bc)) {
      this.counterPlan = { delay: 0.14, ready: false, fromBlock: true };
    }
  }

  onGuardBroken() {
    this._cancelPlans();
  }

  update(dt) {
    const g = this.game, f = this.f, p = g.player, cfg = this.cfg;
    if (g.state !== 'fight' || g.execution || !p) return;
    if (f.isDead() || p.isDead()) { f.moveDir = 0; return; }

    // 低血狂暴：速度与思考节奏小幅提升
    const hpFrac = f.hp / f.maxHp;
    const wasEnraged = this.enraged;
    this.enraged = hpFrac <= 0.48;
    if (this.enraged && !wasEnraged) {
      f.speedMul = cfg.index === 0 ? 1.1 : 1.14;
      g.onBossEnrage && g.onBossEnrage(f);
    }
    if (!this.enraged) f.speedMul = 1;

    if (f.state === 'hit' || f.state === 'parried' || f.state === 'broken' || f.state === 'dead' || f.state === 'executeVictim' || f.state === 'execute') {
      if (f.state === 'broken' || f.state === 'hit' || f.state === 'parried') this._cancelPlans();
      f.moveDir = 0;
      // 不把当前攻击标记为“已应对”：若受击后先恢复而对方重斩仍在蓄势，仍有机会举刀
      return;
    }

    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hopCooldown = Math.max(0, this.hopCooldown - dt);
    const dist = this._dist();
    const toward = p.x >= f.x ? 1 : -1;

    // —— 玩家破绽：逼近并尝试处决 ——
    if (p.state === 'broken') {
      this.sequence = null;
      this.guardPlan = null;
      if (this.counterPlan) this.counterPlan = null;
      if (f.state === 'guard') { f.guardHeld = false; }
      if (f.canAct()) {
        if (dist > 118) f.moveDir = toward;
        else f.moveDir = 0;
        if (dist <= 168 && p.stateTime > 0.22) {
          g.startExecution(f, p);
          return;
        }
      } else {
        f.moveDir = 0;
      }
      return;
    }

    // —— 应对玩家来袭：格挡 / 弹反 / 后撤；受击恢复后若重斩仍在蓄势也可应对 ——
    const pa = p.attack;
    if (p.state !== 'attack' || !pa) {
      this.reactedAttack = null;
      this.cancelRolled = null;
    } else {
      if (pa !== this.lastPlayerAttack) {
        this.lastPlayerAttack = pa;
        this.reactedAttack = null;
        this.cancelRolled = null;
      }
      const def = pa.def;
      const reach = def.range + 64 + (def.lunge || 0);
      const remaining = def.windup - p.stateTime;
      const danger = remaining > -0.035 && p.stateTime < def.windup + def.active * 0.6 && dist <= reach;
      if (danger && !this.guardPlan && !this.counterPlan && pa !== this.reactedAttack) {
        const pc0 = cfg.parryChance || 0, bc0 = cfg.blockChance || 0, dc0 = cfg.dodgeChance || 0;
        const heavyIn = def.type === 'heavy' || def.sfx === 'heavy';
        const pc = heavyIn ? pc0 * 1.7 : pc0;
        const bc = bc0;
        const dc = heavyIn ? dc0 * 1.25 : dc0;
        if (f.canAct() && !this.sequence) {
          this.reactedAttack = pa;
          const r = Math.random();
          if (r < pc) {
            const delay = Math.max(0.008, remaining + 0.035 - (cfg.parryWindow ?? 0.22) * 0.55);
            this.guardPlan = { delay, mode: 'parry', hold: 0.34 };
            f.moveDir = 0;
          } else if (r < pc + bc) {
            const delay = Math.max(0.012, remaining - 0.045);
            this.guardPlan = { delay, mode: 'block', hold: 0.36 };
            f.moveDir = 0;
          } else if (r < pc + bc + dc) {
            let dir = -toward;
            const b = f.bounds;
            if (f.x + dir * 130 < b.left + 10 || f.x + dir * 130 > b.right - 10) dir = -dir;
            f.startEvade(dir, 132, 0.22);
            this.cooldown = Math.max(this.cooldown, 0.25);
          }
        } else if (f.state === 'attack' && f.attack && this.sequence && pa !== this.cancelRolled
          && f.stateTime < f.attack.def.windup - 0.04 && dist < 220) {
          // 自身前摇被抢攻：先尝试后撤，否则有概率收招回防
          this.cancelRolled = pa;
          if (chance(dc * 0.95)) {
            let dir = -toward;
            const b = f.bounds;
            if (f.x + dir * 135 < b.left + 10 || f.x + dir * 135 > b.right - 10) dir = -dir;
            if (f.startEvade(dir, 140, 0.22, true)) {
              this.sequence = null;
              this.cooldown = Math.max(this.cooldown, 0.35);
              this.thinkTimer = rand(0.35, 0.6);
              return;
            }
          } else if (chance(Math.min(0.82, dc * 0.7 + bc * 0.45))) {
            f.enterIdle();
            this.sequence = null;
            this.cooldown = Math.max(this.cooldown, 0.3);
            this.guardPlan = { delay: 0.01, mode: chance(pc0 * 1.3) ? 'parry' : 'block', hold: 0.4 };
          }
        }
      }
    }

    // —— 格挡计划 ——
    if (this.guardPlan) {
      this.guardPlan.delay -= dt;
      f.moveDir = 0;
      if (this.guardPlan.delay <= 0) {
        if (f.canAct()) {
          const gp = this.guardPlan;
          if (Math.abs(p.x - f.x) > 2) f.facing = p.x > f.x ? 1 : -1;
          f.startGuard(gp.mode === 'parry', true);
          this.guardHoldTimer = gp.hold;
          this.guardPlan = null;
        } else if (!(f.state === 'guard' || f.state === 'parrySuccess')) {
          this.guardPlan = null;
        }
      }
      if (f.state !== 'guard' && f.state !== 'parrySuccess' && f.state !== 'idle' && f.state !== 'move') {
        this.guardPlan = null;
      }
      if (this.guardPlan) return;
    }

    // 维持举刀
    if (f.state === 'guard') {
      if (this.counterPlan) {
        this.guardHoldTimer = Math.min(this.guardHoldTimer, 0.02);
      }
      this.guardHoldTimer -= dt;
      f.guardHeld = this.guardHoldTimer > 0;
      f.moveDir = 0;
      if (this.guardHoldTimer <= 0 && !this.counterPlan) return;
      if (f.state === 'guard') return;
    }

    // —— 反击计划 ——
    if (this.counterPlan) {
      this.counterPlan.delay -= dt;
      if (this.counterPlan.delay <= 0) this.counterPlan.ready = true;
      if (this.counterPlan.fromBlock && f.state === 'guard' && this.counterPlan.delay <= 0.02) {
        f.guardHeld = false;
      }
      f.moveDir = 0;
      if (this.counterPlan.ready) {
        if (f.canAct()) {
          const cp = this.counterPlan;
          this.counterPlan = null;
          const def = cfg.attacks[this.counterAttack];
          if (def) {
            this._beginSequence({ id: 'counter', steps: [{ key: this.counterAttack, at: 0 }], cooldown: 1.25 });
            if (Math.abs(p.x - f.x) > 2) f.facing = p.x > f.x ? 1 : -1;
            f.startAttack(def, { chainIndex: 0 });
            return;
          }
        } else if (!(f.state === 'guard' || f.state === 'parrySuccess')) {
          this.counterPlan = null;
        }
      }
      if (this.counterPlan) return;
    }

    // —— 连段推进 ——
    if (this.sequence) {
      const seq = this.sequence;
      this.seqTime += dt;
      f.moveDir = 0;
      while (this.stepIndex < seq.steps.length && this.seqTime >= seq.steps[this.stepIndex].at) {
        const step = seq.steps[this.stepIndex];
        if (!this._startStep(step)) {
          this.sequence = null;
          break;
        }
        this.stepIndex++;
      }
      if (this.sequence) {
        const allStarted = this.stepIndex >= seq.steps.length;
        if (allStarted && f.state !== 'attack') {
          const baseCd = seq.cooldown ?? 1.4;
          this.cooldown = baseCd * (this.enraged ? 0.76 : 1) + rand(0, 0.22);
          this.sequence = null;
          this.thinkTimer = rand(cfg.thinkMin, cfg.thinkMax) * (this.enraged ? 0.82 : 1);
        } else if (!allStarted) {
          // 连段中若被格挡/弹反打断，状态已在上方处理
        }
      }
      return;
    }

    // —— 决策：后跳拉扯或起手连段 ——
    this.thinkTimer -= dt;
    const canMove = f.canAct();
    if (this.thinkTimer <= 0 && canMove) {
      if (dist < 104 && this.hopCooldown <= 0 && chance(cfg.hopBackChance || 0)) {
        let dir = -toward;
        const b = f.bounds;
        if (f.x + dir * (cfg.hopBackDist || 140) < b.left + 8 || f.x + dir * (cfg.hopBackDist || 140) > b.right - 8) dir = -dir;
        f.startEvade(dir, cfg.hopBackDist || 140, cfg.hopBackTime || 0.22);
        this.hopCooldown = 1.7;
        this.cooldown = Math.max(0, this.cooldown - 0.15);
        this.thinkTimer = rand(0.42, 0.7);
        return;
      }
      if (this.cooldown <= 0) {
        const seq = this._pickSequence(dist);
        if (seq) {
          this._beginSequence(seq);
          return;
        }
        this.thinkTimer = rand(0.12, 0.24);
      } else {
        this.thinkTimer = rand(0.2, 0.38);
      }
    }

    // —— 走位：保持距离，冷却完毕主动贴近 ——
    if (!canMove) {
      f.moveDir = 0;
      return;
    }
    let dir = 0;
    if (this.cooldown <= 0) {
      dir = dist > 44 ? toward : 0;
    } else if (dist > cfg.preferMax + 14) {
      dir = toward;
    } else if (dist < cfg.preferMin - 14) {
      dir = -toward;
    } else {
      this.driftTimer -= dt;
      if (this.driftTimer <= 0) {
        this.driftTimer = rand(0.35, 0.8);
        const opts = [0, 0, toward, -toward];
        this.driftDir = choice(opts);
      }
      dir = this.driftDir;
      if (dir === toward && dist > cfg.preferMax - 24) dir = 0;
      if (dir === -toward && dist < cfg.preferMin + 24) dir = 0;
    }
    f.moveDir = dir;
  }
}
