export class InputTouch {
  constructor() {
    this.state = { left: false, right: false, brake: false, throttle: false };
    this.pointers = new Map();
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
      this.state[key] = true;
      el.setPointerCapture(event.pointerId);
    });
    const release = (event) => {
      const activeKey = this.pointers.get(event.pointerId);
      if (!activeKey) return;
      this.pointers.delete(event.pointerId);
      this.state[activeKey] = [...this.pointers.values()].includes(activeKey);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (key === 'arrowleft' || key === 'a') this.state.left = true;
      if (key === 'arrowright' || key === 'd') this.state.right = true;
      if (key === 'arrowup' || key === 'w') this.state.throttle = true;
      if (key === ' ' || key === 'arrowdown' || key === 's') this.state.brake = true;
    });
    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      if (key === 'arrowleft' || key === 'a') this.state.left = false;
      if (key === 'arrowright' || key === 'd') this.state.right = false;
      if (key === 'arrowup' || key === 'w') this.state.throttle = false;
      if (key === ' ' || key === 'arrowdown' || key === 's') this.state.brake = false;
    });
    window.addEventListener('blur', () => {
      for (const key of Object.keys(this.state)) this.state[key] = false;
      this.pointers.clear();
    });
  }
}
