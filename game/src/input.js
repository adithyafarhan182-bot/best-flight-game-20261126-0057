// Skyline Courier — keyboard, mouse and touch input. One job: turn raw events
// into a clean per-frame control state the flight model can read.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, consumed by main.js each frame
    this.steerX = 0; // -1..1 from mouse / touch position
    this.steerY = 0;
    this.mouseActive = false;
    this.mouseBoost = false;
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseBoost = false;
    });

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseActive = true;
      this.steerX = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.steerY = ((e.clientY - r.top) / r.height) * 2 - 1;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.mouseBoost = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouseBoost = false;
    });
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.mouseActive = true;
      this.touchMove(e);
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      this.touchMove(e);
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      this.steerX = 0;
      this.steerY = 0;
    }, { passive: false });
  }

  touchMove(e) {
    const t = e.touches[0];
    if (!t) return;
    const r = this.canvas.getBoundingClientRect();
    this.steerX = ((t.clientX - r.left) / r.width) * 2 - 1;
    this.steerY = ((t.clientY - r.top) / r.height) * 2 - 1;
  }

  down(key) {
    return this.keys.has(key);
  }

  // True once, the frame the key went down; main.js clears it after reading.
  hit(key) {
    return this.pressed.has(key);
  }

  endFrame() {
    this.pressed.clear();
  }

  // Roll input: -1 (left) .. 1 (right). Keyboard wins; mouse steers when moved.
  roll() {
    let v = 0;
    if (this.down('arrowleft') || this.down('a')) v -= 1;
    if (this.down('arrowright') || this.down('d')) v += 1;
    if (v === 0 && this.mouseActive) v = this.steerX;
    return v;
  }

  // Pitch input: -1 (nose down) .. 1 (nose up).
  pitch() {
    let v = 0;
    if (this.down('arrowup') || this.down('w')) v += 1;
    if (this.down('arrowdown') || this.down('s')) v -= 1;
    if (v === 0 && this.mouseActive) v = -this.steerY;
    return v;
  }

  throttleUp() {
    return this.down('shift') || this.down('e') || this.mouseBoost;
  }

  throttleDown() {
    return this.down('control') || this.down('q');
  }
}
