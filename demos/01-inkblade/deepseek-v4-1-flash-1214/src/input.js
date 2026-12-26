// 键鼠输入：事件驱动动作 + 按键持续状态
const ACTION_KEYS = {
  KeyJ: 'light',
  KeyK: 'heavyDown',
  KeyL: 'guard',
  Space: 'guard',
  ShiftLeft: 'dodge',
  ShiftRight: 'dodge',
  KeyR: 'restart',
  Enter: 'confirm',
  KeyM: 'mute',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

const PREVENT_CODES = new Set([
  'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'KeyJ', 'KeyK', 'KeyL', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyR', 'Enter',
]);

export class Input {
  constructor(canvas, onAction) {
    this.canvas = canvas;
    this.onAction = onAction;
    this.keys = new Set();
    this.mouse = { left: false, right: false };

    window.addEventListener('keydown', (e) => {
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      const act = ACTION_KEYS[e.code];
      if (act) this.onAction(act, e);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyK') this.onAction('heavyUp', e);
      if (e.code === 'KeyL' || e.code === 'Space') {
        if (!this.keys.has('KeyL') && !this.keys.has('Space')) this.onAction('guardUp', e);
      }
    });

    window.addEventListener('blur', () => {
      const hadHeavy = this.mouse.right || this.keys.has('KeyK');
      const hadGuard = this.keys.has('KeyL') || this.keys.has('Space');
      this.keys.clear();
      this.mouse.left = false;
      this.mouse.right = false;
      if (hadHeavy) this.onAction('heavyUp');
      if (hadGuard) this.onAction('guardUp');
    });

    canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (e.button === 0) {
        this.mouse.left = true;
        this.onAction('light', e);
      } else if (e.button === 2) {
        this.mouse.right = true;
        this.onAction('heavyDown', e);
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2 && this.mouse.right) {
        this.mouse.right = false;
        this.onAction('heavyUp', e);
      }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  isDown(action) {
    switch (action) {
      case 'left': return this.keys.has('KeyA') || this.keys.has('ArrowLeft');
      case 'right': return this.keys.has('KeyD') || this.keys.has('ArrowRight');
      case 'guard': return this.keys.has('KeyL') || this.keys.has('Space');
      case 'heavy': return this.keys.has('KeyK') || this.mouse.right;
      case 'light': return this.keys.has('KeyJ') || this.mouse.left;
      case 'dodge': return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      default: return false;
    }
  }

  dir() {
    return (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
  }
}
