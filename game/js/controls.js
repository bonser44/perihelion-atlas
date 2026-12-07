// Unified keyboard and mouse input controller for orbital flight, rover driving, and dilemma choices.

export class InputController {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.dragging = false;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;
    // Smoothed drag deltas (exponential moving average); reset on each press.
    this._smoothDx = 0;
    this._smoothDy = 0;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      this.keys.add(code);
      this.callbacks.onUserGesture?.();

      if (e.repeat) return;
      if (code === 'Digit1') this.callbacks.onDilemmaChoice?.(0);
      if (code === 'Digit2') this.callbacks.onDilemmaChoice?.(1);
      if (code === 'Digit3') this.callbacks.onDilemmaChoice?.(2);
      if (code === 'Space') this.callbacks.onScan?.();
      if (code === 'KeyL' || code === 'Tab') {
        e.preventDefault();
        this.callbacks.onToggleRover?.();
      }
      if (code === 'KeyE') this.callbacks.onInteract?.();
      if (code === 'KeyC') this.callbacks.onToggleCodex?.();
      if (code === 'KeyT') this.callbacks.onCycleTarget?.();
      if (code === 'KeyM') this.callbacks.onToggleAudio?.();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.callbacks.onUserGesture?.();
      this.dragging = true;
      this.dragMoved = false;
      this._smoothDx = 0;
      this._smoothDy = 0;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      // Drop sub-pixel jitter, then smooth the raw deltas (EMA) so a shaky
      // hand or a high-DPI mouse does not shake the camera frame to frame.
      if (Math.hypot(dx, dy) < 1) return;
      this._smoothDx = this._smoothDx * 0.6 + dx * 0.4;
      this._smoothDy = this._smoothDy * 0.6 + dy * 0.4;
      this.callbacks.onCameraDrag?.(this._smoothDx, this._smoothDy);
    });

    window.addEventListener('pointerup', (e) => {
      if (this.dragging && !this.dragMoved) {
        const rect = this.canvas.getBoundingClientRect();
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.callbacks.onCanvasClick?.(ndcX, ndcY);
      }
      this.dragging = false;
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.callbacks.onCameraZoom?.(e.deltaY);
      },
      { passive: false },
    );
  }

  getFlightAxes() {
    const forward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const turn =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    return { forward, turn, boost };
  }
}
