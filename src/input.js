export const KEYMAPS = [
  { name: 'P1', left: 'KeyA', right: 'KeyD', jump: 'KeyW', label: 'A / D / W' },
  { name: 'P2', left: 'KeyJ', right: 'KeyL', jump: 'KeyI', label: 'J / L / I' },
  { name: 'P3', left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', label: '← / → / ↑' },
];

const BLOCK = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.touch = { left: false, right: false, jump: false };
    this.touchPressed = new Set();
    window.addEventListener('keydown', (e) => {
      if (BLOCK.has(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  endFrame() {
    this.pressed.clear();
    this.touchPressed.clear();
  }

  isDown(code) {
    return this.down.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  setTouch(name, val) {
    if (val && !this.touch[name]) this.touchPressed.add(name);
    this.touch[name] = val;
  }

  // zdarzenie zmiany pasa w tej klatce: -1 (lewo, pas dalej od kamery), +1 (prawo), 0 brak; touchOn = P1 słucha też dotyku
  laneStep(slot, touchOn) {
    const k = KEYMAPS[slot];
    let s = 0;
    if (this.pressed.has(k.left)) s -= 1;
    if (this.pressed.has(k.right)) s += 1;
    if (slot === 0 && touchOn) {
      if (this.touchPressed.has('left')) s -= 1;
      if (this.touchPressed.has('right')) s += 1;
    }
    return Math.max(-1, Math.min(1, s));
  }

  jumpPressed(slot, touchOn) {
    const k = KEYMAPS[slot];
    if (this.pressed.has(k.jump)) return true;
    return slot === 0 && touchOn && this.touchPressed.has('jump');
  }

  jumpHeld(slot, touchOn) {
    const k = KEYMAPS[slot];
    return this.down.has(k.jump) || (slot === 0 && touchOn && this.touch.jump);
  }

  // klawisze menu: dowolny gracz
  menuDir() {
    const p = this.pressed;
    let dx = 0;
    let dy = 0;
    if (p.has('ArrowLeft') || p.has('KeyA') || p.has('KeyJ')) dx -= 1;
    if (p.has('ArrowRight') || p.has('KeyD') || p.has('KeyL')) dx += 1;
    if (p.has('ArrowUp') || p.has('KeyW') || p.has('KeyI')) dy -= 1;
    if (p.has('ArrowDown') || p.has('KeyS') || p.has('KeyK')) dy += 1;
    return { dx, dy };
  }

  confirm() {
    return this.pressed.has('Enter') || this.pressed.has('Space');
  }

  back() {
    return this.pressed.has('Escape') || this.pressed.has('Backspace');
  }
}
