export class InputTouch {
  constructor() {
    this.state = {
      left: false,
      right: false,
      brake: false,
      throttle: false,
      nitro: false,
      steerAxis: 0,
    };
    this.autoThrottle = false;
    this.pointers = new Map();
    this.keyboardKeys = new Set();
    this.canvasTouchId = null;
    this.canvasStartX = 0;
    this.canvasStartY = 0;
    this.canvasSteerAxis = 0;
    this.lastTapTime = 0;
    this.lastHapticTime = 0;

    this.buttonMap = new Map([
      ['btn-left', 'left'],
      ['btn-right', 'right'],
      ['btn-brake', 'brake'],
      ['btn-throttle', 'throttle'],
    ]);

    this._bindTouchControls();
    this._bindCanvasGestures();
    this._bindKeyboard();
  }

  setAutoThrottle(enabled) {
    this.autoThrottle = Boolean(enabled);
    this._syncState('throttle');
  }

  triggerNitroPulse() {
    this.state.nitro = true;
    this._vibrate(14);
  }

  consumeNitroPulse() {
    const triggered = this.state.nitro;
    this.state.nitro = false;
    return triggered;
  }

  _vibrate(ms = 8) {
    const now = performance.now();
    if (now - this.lastHapticTime < 45) return;
    this.lastHapticTime = now;
    try {
      navigator.vibrate?.(ms);
    } catch {}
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
        this._vibrate(8);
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
    }, { passive: false });

    window.addEventListener('pointermove', (event) => {
      if (!this.pointers.has(event.pointerId)) return;
      updatePointer(event);
    }, { passive: true });

    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
  }

  _bindCanvasGestures() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();

      const now = performance.now();
      if (now - this.lastTapTime < 280) {
        this.triggerNitroPulse();
      }
      this.lastTapTime = now;

      if (this.canvasTouchId === null) {
        this.canvasTouchId = event.pointerId;
        this.canvasStartX = event.clientX;
        this.canvasStartY = event.clientY;
        this.canvasSteerAxis = 0;
        if (this.autoThrottle) {
          this._syncState('throttle');
        }
      } else {
        // Second finger down on canvas triggers brake/drift while steering
        this.state.brake = true;
        this._vibrate(10);
        this._syncState('brake');
      }
    }, { passive: false });

    window.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.canvasTouchId) return;
      const dx = event.clientX - this.canvasStartX;
      const dy = event.clientY - this.canvasStartY;

      // Flick upward triggers Nitro Overdrive
      if (dy < -58 && Math.abs(dy) > Math.abs(dx) * 1.25) {
        this.triggerNitroPulse();
        this.canvasStartY = event.clientY;
      }

      const maxRange = Math.max(48, Math.min(95, window.innerWidth * 0.18));
      const deadzone = 6;
      if (Math.abs(dx) <= deadzone) {
        this.canvasSteerAxis = 0;
      } else {
        const adjusted = dx - Math.sign(dx) * deadzone;
        this.canvasSteerAxis = Math.max(-1, Math.min(1, adjusted / maxRange));
      }
      this._updateSteerAxis();
    }, { passive: true });

    const releaseCanvasPointer = (event) => {
      if (event.pointerId === this.canvasTouchId) {
        this.canvasTouchId = null;
        this.canvasSteerAxis = 0;
        this._updateSteerAxis();
      } else if (this.canvasTouchId !== null) {
        this._syncState('brake');
      }
    };

    window.addEventListener('pointerup', releaseCanvasPointer);
    window.addEventListener('pointercancel', releaseCanvasPointer);
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const key = e.key.toLowerCase();
      if (key === 'n' || key === 'e' || key === 'shift') {
        this.triggerNitroPulse();
        return;
      }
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
      this.canvasTouchId = null;
      this.canvasSteerAxis = 0;
      for (const key of Object.keys(this.state)) {
        if (typeof this.state[key] === 'boolean') this.state[key] = false;
      }
      this.state.steerAxis = 0;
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
    if (key === 'arrowleft' || key === 'a' || key === 'q') return 'left';
    if (key === 'arrowright' || key === 'd') return 'right';
    if (key === 'arrowup' || key === 'w' || key === 'z') return 'throttle';
    if (key === ' ' || key === 'arrowdown' || key === 's') return 'brake';
    return null;
  }

  _updateSteerAxis() {
    const digital = (this.state.right ? 1 : 0) - (this.state.left ? 1 : 0);
    if (digital !== 0) {
      this.state.steerAxis = digital;
    } else {
      this.state.steerAxis = this.canvasSteerAxis;
    }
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

    this._updateSteerAxis();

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
