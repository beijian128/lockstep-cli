export class InputCapture {
  private _keys: Record<string, boolean> = {};

  constructor() {
    document.addEventListener('keydown', (e) => { this._keys[e.code] = true; });
    document.addEventListener('keyup', (e) => { this._keys[e.code] = false; });
    window.addEventListener('blur', () => { this._keys = {}; });
  }

  getMoveX(): number {
    let x = 0;
    if (this._keys['KeyD'] || this._keys['ArrowRight']) x += 1;
    if (this._keys['KeyA'] || this._keys['ArrowLeft']) x -= 1;
    return x;
  }

  getMoveY(): number {
    let y = 0;
    if (this._keys['KeyW'] || this._keys['ArrowUp']) y += 1;
    if (this._keys['KeyS'] || this._keys['ArrowDown']) y -= 1;
    return y;
  }

  getJump(): boolean {
    return !!this._keys['Space'];
  }

  isActive(): boolean {
    return this.getMoveX() !== 0 || this.getMoveY() !== 0 || this.getJump();
  }
}
