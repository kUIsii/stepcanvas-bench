const KEY_ACTIONS = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyJ: 'light',
  KeyK: 'heavy',
  KeyL: 'parry',
  Space: 'parry',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyR: 'restart',
  KeyM: 'mute',
  Enter: 'start',
};

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.mouseHeavy = false;

    window.addEventListener('keydown', (event) => {
      const action = KEY_ACTIONS[event.code];
      if (!action) return;
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
        event.preventDefault();
      }
      if (event.repeat) return;
      this.held.add(action);
      this.pressed.add(action);
    });

    window.addEventListener('keyup', (event) => {
      const action = KEY_ACTIONS[event.code];
      if (!action) return;
      this.held.delete(action);
      this.released.add(action);
    });

    window.addEventListener('blur', () => {
      this.held.clear();
      this.mouseHeavy = false;
    });

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button === 0) {
        this.held.add('light');
        this.pressed.add('light');
      } else if (event.button === 2) {
        event.preventDefault();
        this.mouseHeavy = true;
        this.held.add('heavy');
        this.pressed.add('heavy');
      }
    });

    window.addEventListener('pointerup', (event) => {
      if (event.button === 0) this.held.delete('light');
      if (event.button === 2) {
        this.mouseHeavy = false;
        this.held.delete('heavy');
        this.released.add('heavy');
      }
    });

    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  isHeld(action) {
    return this.held.has(action);
  }

  wasPressed(action) {
    return this.pressed.has(action);
  }

  wasReleased(action) {
    return this.released.has(action);
  }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
  }
}
