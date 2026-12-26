export class InputController {
  constructor(game) {
    this.game = game;
    this.keys = new Set();
    const controlled = new Set(['KeyA', 'KeyD', 'KeyJ', 'KeyK', 'KeyL', 'KeyR', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']);
    window.addEventListener('keydown', event => {
      if (controlled.has(event.code)) event.preventDefault();
      this.game.audio.unlock();
      if (event.repeat) return;
      this.keys.add(event.code);
      if (event.code === 'KeyR' && (this.game.phase === 'lost' || this.game.phase === 'won')) this.game.restart();
      if (this.game.phase !== 'fight') return;
      if (event.code === 'KeyJ') this.game.playerAction('light');
      if (event.code === 'KeyK') this.game.playerAction('charge');
      if (event.code === 'Space' || event.code === 'KeyL') this.game.playerAction('parry');
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.game.playerAction('dodge');
    }, { passive: false });
    window.addEventListener('keyup', event => {
      this.keys.delete(event.code);
      if (event.code === 'KeyK') this.game.playerAction('release');
      if (event.code === 'Space' || event.code === 'KeyL') this.game.player?.stopGuard();
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.game.player?.stopGuard(); this.game.playerAction('release'); });
    const canvas = document.querySelector('#scene');
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    canvas.addEventListener('pointerdown', event => {
      this.game.audio.unlock();
      if (this.game.phase !== 'fight') return;
      if (event.button === 0) this.game.playerAction('light');
      if (event.button === 2) this.game.playerAction('charge');
    });
    canvas.addEventListener('pointerup', event => { if (event.button === 2) this.game.playerAction('release'); });
  }
  get direction() { return (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0); }
}
