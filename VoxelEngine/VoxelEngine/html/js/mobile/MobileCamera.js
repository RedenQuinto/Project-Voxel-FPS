/**
 * MobileCamera – Handles camera rotation via touch drag on the right side.
 * Uses Pointer Events for reliable multi‑touch support.
 */

export class MobileCamera {
  /**
   * @param {Object} params
   * @param {THREE.WebGLRenderer} params.renderer - The renderer DOM element
   * @param {Object} params.player - Player state with yaw/pitch
   * @param {HTMLElement} params.joystickZone - The joystick container (to ignore touches inside)
   */
  constructor(params) {
    this.renderer = params.renderer;
    this.player = params.player;
    this.joystickZone = params.joystickZone || null;

    this.cameraPointerId = null;
    this.lastX = 0;
    this.lastY = 0;
    this.sensitivity = 0.005;
    this.isDragging = false;

    // Bind handlers
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);

    const canvas = this.renderer.domElement;
    canvas.addEventListener("pointerdown", this._onPointerDown);
    canvas.addEventListener("pointermove", this._onPointerMove);
    canvas.addEventListener("pointerup", this._onPointerUp);
    canvas.addEventListener("pointercancel", this._onPointerUp);

    // Prevent scrolling / zooming
    canvas.style.touchAction = "none";
  }

  /**
   * Check if a pointer is inside the joystick zone.
   */
  _isInsideJoystick(event) {
    if (!this.joystickZone) return false;
    const rect = this.joystickZone.getBoundingClientRect();
    return (
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    );
  }

  /**
   * Check if a pointer is on the right half of the canvas.
   */
  _isOnRightHalf(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const width = rect.width;
    return x > width / 2;
  }

  _onPointerDown(e) {
    // Only handle primary button (left click / touch)
    if (e.button !== 0 && e.pointerType !== "touch") return;

    // Ignore if inside joystick zone
    if (this._isInsideJoystick(e)) return;

    // Only take camera control if on right half
    if (!this._isOnRightHalf(e)) return;

    // If we already have a camera pointer, ignore new ones
    if (this.cameraPointerId !== null) return;

    this.cameraPointerId = e.pointerId;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.isDragging = true;

    // Capture pointer to keep receiving events even if finger moves outside canvas
    e.target.setPointerCapture(e.pointerId);
    e.preventDefault();
  }

  _onPointerMove(e) {
    if (this.cameraPointerId === null || e.pointerId !== this.cameraPointerId)
      return;

    const deltaX = e.clientX - this.lastX;
    const deltaY = e.clientY - this.lastY;

    this.player.yaw -= deltaX * this.sensitivity;
    this.player.pitch -= deltaY * this.sensitivity;
    this.player.pitch = Math.max(
      -Math.PI / 2 + 0.01,
      Math.min(Math.PI / 2 - 0.01, this.player.pitch),
    );

    this.lastX = e.clientX;
    this.lastY = e.clientY;
    e.preventDefault();
  }

  _onPointerUp(e) {
    if (this.cameraPointerId === null || e.pointerId !== this.cameraPointerId)
      return;

    this.cameraPointerId = null;
    this.isDragging = false;
    e.preventDefault();
  }

  destroy() {
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("pointerdown", this._onPointerDown);
    canvas.removeEventListener("pointermove", this._onPointerMove);
    canvas.removeEventListener("pointerup", this._onPointerUp);
    canvas.removeEventListener("pointercancel", this._onPointerUp);
  }
}
