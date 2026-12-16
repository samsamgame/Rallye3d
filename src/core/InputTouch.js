export class InputTouch {
  constructor() {
    this.state = { left: false, right: false, brake: false, throttle: false };
    this.autoThrottle = false;
    this.pointers = new Map();
    this.keyboardKeys = new Set();
    this.buttonMap = new Map([
      ['btn-left', 'left'],
      ['btn-right', 'right'],
      ['btn-brake', 'brake'],
      ['btn-throttle', 'throttle'],
    ]);
    this._bindTouchControls();
    this._bindKeyboard();
  }

  setAutoThrottle(enabled) {
    this.autoThrottle = Boolean(enabled);
    this._syncState('throttle');
  }

  _actionAtPoint(clientX, clientY) {
    const target = document.elementFromPoint(clientX, clientY);
    const button = target?.closest?.('.touch-controls button');
    if (!button) return null;
    return this.buttonMap.get(button.id) || null;
  }

  _bindTouchControls() {
    const container = document.querySelector('.touch-controls');
    if (!container) return;

    const updatePointer = (event) => {
      const prevAction = this.pointers.get(event.pointerId) || null;
      const nextAction = this._actionAtPoint(event.clientX, event.clientY);
      if (prevAction === nextAction) return;
      if (nextAction) {
        this.pointers.set(event.pointerId, nextAction);
      } else {
        this.pointers.delete(event.pointerId);
      }
      if (prevAction) this._syncState(prevAction);
      if (nextAction) this._syncState(nextAction);
    };

    const releasePointer = (event) => {
      const prevAction = this.pointers.get(event.pointerId);
      if (!prevAction) return;
      this.pointers.delete(event.pointerId);
      this._syncState(prevAction);
    };

    container.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      updatePointer(event);
    });

    window.addEventListener('pointermove', (event) => {
      if (!this.pointers.has(event.pointerId)) return;
      updatePointer(event);
    });

    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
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
      for (const key of Object.keys(this.state)) {
        this.state[key] = false;
      }
      if (this.autoThrottle) {
        this.state.throttle = true;
      }
      for (const el of document.querySelectorAll('.touch-controls button')) {
        const mapped = this.buttonMap.get(el.id);
        const isActive = mapped === 'throttle' && this.autoThrottle;
        el.classList.toggle('active', isActive);
        el.setAttribute('aria-pressed', isActive ? 'true' : 'false');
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
    let active = aliasHeld || pointerHeld;
    if (action === 'throttle' && this.autoThrottle && !this.state.brake) {
      active = true;
    }
    this.state[action] = active;

    if (action === 'brake' && this.autoThrottle) {
      this.state.throttle = !active;
      const throttleEl = document.getElementById('btn-throttle');
      if (throttleEl) {
        throttleEl.classList.toggle('active', !active);
        throttleEl.setAttribute('aria-pressed', !active ? 'true' : 'false');
      }
    }

    for (const [id, mappedAction] of this.buttonMap.entries()) {
      if (mappedAction === action) {
        const el = document.getElementById(id);
        if (el) {
          el.classList.toggle('active', active);
          el.setAttribute('aria-pressed', active ? 'true' : 'false');
        }
      }
    }
  }
}
