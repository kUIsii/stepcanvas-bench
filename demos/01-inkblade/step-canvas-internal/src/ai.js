import { clamp } from './utils.js';

export class BossAI {
  constructor(fighter, level) {
    this.fighter = fighter;
    this.level = level;
    this.thinkTimer = 0.35;
    this.pattern = 0;
    this.retreating = 0;
    this.attackChain = 0;
    this.counterWindow = 0;
    this.lastPlayerState = 'idle';
  }

  reset() {
    this.thinkTimer = 0.5;
    this.pattern = 0;
    this.retreating = 0;
    this.attackChain = 0;
    this.counterWindow = 0;
  }

  update(dt, game) {
    const boss = this.fighter;
    const player = game.player;
    if (!boss || !player || game.state !== 'playing') return;

    if (player.isAttacking) this.counterWindow = 0.22;
    else this.counterWindow = Math.max(0, this.counterWindow - dt);

    this.thinkTimer -= dt;
    this.retreating = Math.max(0, this.retreating - dt);
    const distance = Math.abs(player.x - boss.x);
    const toward = player.x > boss.x ? 1 : -1;

    if (boss.state === 'feint') {
      if (this.level.ai === 'master' && boss.stateTime > 0.18 && player.parryWindowActive && distance < 210) {
        boss.queuedAction = 'light';
        boss.beginDash(toward, game);
      }
      return;
    }

    if (boss.state === 'dash' && boss.queuedAction && boss.stateTime > 0.27) return;

    if (!['idle', 'move', 'guard'].includes(boss.state) || boss.broken) {
      if (boss.state === 'idle' || boss.state === 'move') boss.vx *= Math.exp(-8 * dt);
      return;
    }

    if (this.retreating > 0) {
      boss.moveTowards(-toward, dt, this.level.speed * 0.9);
      return;
    }

    if (this.thinkTimer > 0) {
      if (distance > this.preferredRange()) boss.moveTowards(toward, dt, this.level.speed);
      else if (distance < this.closeRange()) boss.moveTowards(-toward, dt, this.level.speed * 0.55);
      else boss.stopMoving(dt);
      return;
    }

    this.thinkTimer = this.level.cooldown * (0.82 + Math.random() * 0.38);
    boss.faceTowards(player);
    this.pattern++;

    if (this.level.ai === 'ronin') {
      if (distance > 166) {
        boss.moveTowards(toward, dt, this.level.speed);
        return;
      }
      const roll = Math.random();
      if (roll < 0.52) boss.beginLight(game);
      else if (roll < 0.84) boss.beginHeavy(game, { ai: true });
      else {
        boss.beginGuard();
        boss.aiGuardTime = 0.55;
      }
      return;
    }

    if (this.level.ai === 'twin') {
      if (distance > 205) {
        if (Math.random() < 0.34) {
          boss.queuedAction = 'light';
          boss.beginDash(toward, game);
        } else {
          boss.moveTowards(toward, dt, this.level.speed * 1.15);
        }
        return;
      }
      if (distance < 92 && Math.random() < 0.62) {
        this.retreating = 0.38;
        boss.vx = -toward * 260;
        return;
      }
      const roll = Math.random();
      if (roll < 0.52) {
        boss.beginLight(game);
        boss.queuedAction = 'light';
        this.attackChain++;
      } else if (roll < 0.79) {
        boss.beginHeavy(game, { ai: true });
        this.attackChain = 0;
      } else if (roll < 0.91) {
        boss.beginGuard();
        boss.aiGuardTime = 0.34;
      } else {
        this.retreating = 0.46;
      }
      return;
    }

    if (this.level.ai === 'master') {
      if (this.counterWindow > 0 && distance < 190 && Math.random() < 0.64) {
        boss.beginLight(game);
        this.thinkTimer = 0.42;
        return;
      }
      if (distance > 225) {
        if (Math.random() < 0.56) {
          boss.queuedAction = 'heavy';
          boss.beginDash(toward, game);
        } else {
          boss.beginHeavy(game, { iai: true, ai: true });
        }
        return;
      }
      const roll = Math.random();
      if (roll < 0.3) {
        boss.beginFeint(game);
      } else if (roll < 0.57) {
        boss.beginHeavy(game, { iai: true, ai: true });
      } else if (roll < 0.82) {
        boss.beginLight(game);
        if (Math.random() < 0.5) boss.queuedAction = 'light';
      } else if (roll < 0.93) {
        boss.beginDash(toward, game);
        boss.queuedAction = Math.random() < 0.5 ? 'light' : 'heavy';
      } else {
        boss.beginGuard();
        boss.aiGuardTime = 0.22;
      }
    }
  }

  preferredRange() {
    if (this.level.ai === 'twin') return 128;
    if (this.level.ai === 'master') return 158;
    return 132;
  }

  closeRange() {
    return clamp(this.preferredRange() - 50, 58, 120);
  }
}
