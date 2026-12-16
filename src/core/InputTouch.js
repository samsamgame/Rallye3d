export class InputTouch {
  constructor() {
    this.state = { left: false, right: false, brake: false };
    this._bindButton('btn-left', 'left');
    this._bindButton('btn-right', 'right');
    this._bindButton('btn-brake', 'brake');
    this._bindKeyboard();
  }

  _bindButton(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    const set = (val) => (e) => {
      e.preventDefault();
      this.state[key] = val;
    };
    el.addEventListener('pointerdown', set(true));
    el.addEventListener('pointerup', set(false));
    el.addEventListener('pointerleave', set(false));
    el.addEventListener('pointercancel', set(false));
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') this.state.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') this.state.right = true;
      if (e.key === ' ' || e.key === 'ArrowDown') this.state.brake = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') this.state.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') this.state.right = false;
      if (e.key === ' ' || e.key === 'ArrowDown') this.state.brake = false;
    });
  }
}
