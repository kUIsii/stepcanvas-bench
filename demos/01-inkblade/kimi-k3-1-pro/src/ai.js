export class DuelAI {
  constructor(levelIndex) { this.levelIndex = levelIndex; this.think = 1.15; this.attackCount = 0; this.forced = null; }
  update(dt, enemy, player, game) {
    if (game.phase !== 'fight' || !enemy.alive || !player.alive || enemy.busy) { enemy.moveInput = 0; return; }
    if (enemy.state === 'recover' && enemy.stateTime < enemy.attack.recover * 0.72) return;
    this.think -= dt;
    const distance = Math.abs(player.x - enemy.x);
    const direction = Math.sign(player.x - enemy.x) || -1;
    const range = Math.max(...enemy.level.attacks.map(attack => attack.reach)) - 30;
    enemy.moveInput = 0;
    if (this.think > 0) {
      if (distance > range + 12) enemy.moveInput = direction;
      else if (this.levelIndex === 1 && distance < 92) enemy.moveInput = -direction * 0.65;
      return;
    }
    if (distance > range + 78) {
      enemy.moveInput = direction;
      this.think = this.levelIndex === 2 ? 0.15 : 0.25;
      if (this.levelIndex === 2 && distance > 300 && Math.random() < 0.32) {
        const attack = enemy.level.attacks[1]; enemy.startAttack('heavy', attack); this.think = 1.1;
      }
      return;
    }
    const attackData = this.choose(enemy, player);
    if (!enemy.startAttack(attackData.kind, attackData)) { this.think = 0.12; return; }
    this.attackCount++;
    const reaction = enemy.level.reaction;
    this.think = reaction + Math.random() * 0.38;
    if (this.levelIndex === 0 && Math.random() < 0.18) this.think += 0.42;
    if (this.levelIndex === 1 && this.attackCount % 2 === 0) this.forced = 'retreat';
  }
  choose(enemy, player) {
    const attacks = enemy.level.attacks;
    if (this.levelIndex === 0) {
      if (player.defending && Math.random() < 0.58) return attacks[1];
      const roll = Math.random(); return roll < 0.56 ? attacks[0] : roll < 0.82 ? attacks[2] : attacks[1];
    }
    if (this.levelIndex === 1) {
      if (player.state === 'charge' && Math.random() < 0.72) return attacks[0];
      const roll = Math.random(); return roll < 0.32 ? attacks[0] : roll < 0.80 ? attacks[1] : attacks[2];
    }
    if (player.parryWindow > 0 && Math.random() < 0.66) return attacks[2];
    if (player.state === 'recover' || player.state === 'charge') return attacks[1];
    const roll = Math.random(); return roll < 0.25 ? attacks[0] : roll < 0.48 ? attacks[1] : roll < 0.76 ? attacks[2] : attacks[3];
  }
  afterAction(enemy) {
    if (this.forced === 'retreat' && enemy.canAct()) { enemy.retreat(); this.forced = null; }
  }
}
