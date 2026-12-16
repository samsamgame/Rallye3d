export class InputTouch {
  constructor() {
    this.state = { left: false, right: false, brake: false, throttle: false };
    this.pointers = new Map();
    this.keyboardKeys = new Set();
    this._bindButton('btn-left', 'left');
    this._bindButton('btn-right', 'right');
    this._bindButton('btn-brake', 'brake');
    this._bindButton('btn-throttle', 'throttle');
    this._bindKeyboard();
  }

  _bindButton(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.pointers.set(event.pointerId, key);
      this._syncState(key);
      el.classList.add('active');
      el.setAttribute('aria-pressed', 'true');
      el.setPointerCapture(event.pointerId);
    });
    const release = (event) => {
      const activeKey = this.pointers.get(event.pointerId);
      if (!activeKey) return;
      this.pointers.delete(event.pointerId);
      this._syncState(activeKey);
      if (!this.state[activeKey]) {
        el.classList.remove('active');
        el.setAttribute('aria-pressed', 'false');
      }
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const key = e.key.toLowerCase();
      const action = this._keyboardAction(key);
      if (action) {
        this.keyboardKeys.add(key);
        this._syncState(action);
      }
    });
    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      const action = this._keyboardAction(key);
      if (action) {
        this.keyboardKeys.delete(key);
        this._syncState(action);
      }
    });
    window.addEventListener('blur', () => {
      this.keyboardKeys.clear();
      this.pointers.clear();
      for (const key of Object.keys(this.state)) this.state[key] = false;
      for (const el of document.querySelectorAll('.touch-controls button')) {
        el.classList.remove('active');
        el.setAttribute('aria-pressed', 'false');
      }
    });
  }

  _keyboardAction(key) {
    if (key === 'arrowleft' || key === 'a') return 'left';
    if (key === 'arrowright' || key === 'd') return 'right';
    if (key === 'arrowup' || key === 'w') return 'throttle';
    if (key === ' ' || key === 'arrowdown' || key === 's') return 'brake';
    return null;
  }

  _syncState(action) {
    const aliasHeld = [...this.keyboardKeys].some((key) => this._keyboardAction(key) === action);
    const pointerHeld = [...this.pointers.values()].includes(action);
    this.state[action] = aliasHeld || pointerHeld;
  }
}
