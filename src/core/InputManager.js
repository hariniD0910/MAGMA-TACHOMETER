/**
 * Keyboard and pointer input manager mapped to logical 1280x720 coordinates.
 */
export class InputManager {
  constructor(canvas, logicalWidth, logicalHeight) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;

    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();

    this.pointer = {
      x: logicalWidth / 2,
      y: logicalHeight / 2,
      dx: 0,
      dy: 0,
      down: false,
      pressed: false,
      released: false,
      inside: false,
      wheelDelta: 0,
    };

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onWheel = this._handleWheel.bind(this);
    this._onPointerLeave = () => {
      this.pointer.inside = false;
    };
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
  }

  isKeyDown(code) {
    return this.keysDown.has(code);
  }

  wasKeyPressed(code) {
    return this.keysPressed.has(code);
  }

  wasKeyReleased(code) {
    return this.keysReleased.has(code);
  }

  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.pointer.pressed = false;
    this.pointer.released = false;
    this.pointer.dx = 0;
    this.pointer.dy = 0;
    this.pointer.wheelDelta = 0;
  }

  _handleKeyDown(event) {
    if (!this.keysDown.has(event.code)) {
      this.keysPressed.add(event.code);
    }
    this.keysDown.add(event.code);
  }

  _handleKeyUp(event) {
    this.keysDown.delete(event.code);
    this.keysReleased.add(event.code);
  }

  _updatePointerCoords(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const scaleX = this.logicalWidth / rect.width;
    const scaleY = this.logicalHeight / rect.height;
    const nextX = Math.max(0, Math.min(this.logicalWidth, (event.clientX - rect.left) * scaleX));
    const nextY = Math.max(0, Math.min(this.logicalHeight, (event.clientY - rect.top) * scaleY));
    this.pointer.dx += nextX - this.pointer.x;
    this.pointer.dy += nextY - this.pointer.y;
    this.pointer.x = nextX;
    this.pointer.y = nextY;
    this.pointer.inside = true;
  }

  _handleWheel(event) {
    event.preventDefault();
    this.pointer.wheelDelta += Math.sign(event.deltaY);
  }

  _handlePointerMove(event) {
    this._updatePointerCoords(event);
  }

  _handlePointerDown(event) {
    this._updatePointerCoords(event);
    if (!this.pointer.down) {
      this.pointer.pressed = true;
    }
    this.pointer.down = true;
  }

  _handlePointerUp(event) {
    this._updatePointerCoords(event);
    if (this.pointer.down) {
      this.pointer.released = true;
    }
    this.pointer.down = false;
  }
}
