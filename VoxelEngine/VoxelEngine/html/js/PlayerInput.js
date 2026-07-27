/**
 * PlayerInput – Handles keyboard, mouse, and pointer lock.
 * Provides input state to the player controller.
 */

export class PlayerInput {
  constructor() {
    // Keyboard state
    this.keys = {
      w: false,
      a: false,
      s: false,
      d: false,
      space: false,
    };

    // Mouse delta (accumulated per frame)
    this.mouseDelta = { x: 0, y: 0 };

    // Pointer lock state
    this.isLocked = false;

    // Bind event listeners
    this.bindEvents();
  }

  bindEvents() {
    // Keyboard events
    document.addEventListener("keydown", (e) => this.onKeyDown(e));
    document.addEventListener("keyup", (e) => this.onKeyUp(e));

    // Mouse movement (for look)
    document.addEventListener("mousemove", (e) => this.onMouseMove(e));

    // Pointer lock change
    document.addEventListener("pointerlockchange", () => {
      this.isLocked = document.pointerLockElement !== null;
    });
  }

  onKeyDown(e) {
    const code = e.code;
    if (code === "KeyW") {
      this.keys.w = true;
      e.preventDefault();
    } else if (code === "KeyA") {
      this.keys.a = true;
      e.preventDefault();
    } else if (code === "KeyS") {
      this.keys.s = true;
      e.preventDefault();
    } else if (code === "KeyD") {
      this.keys.d = true;
      e.preventDefault();
    } else if (code === "Space") {
      this.keys.space = true;
      e.preventDefault();
    }
    // Ignore other keys; they are handled elsewhere (ESC, R, etc.)
  }

  onKeyUp(e) {
    const code = e.code;
    if (code === "KeyW") {
      this.keys.w = false;
      e.preventDefault();
    } else if (code === "KeyA") {
      this.keys.a = false;
      e.preventDefault();
    } else if (code === "KeyS") {
      this.keys.s = false;
      e.preventDefault();
    } else if (code === "KeyD") {
      this.keys.d = false;
      e.preventDefault();
    } else if (code === "Space") {
      this.keys.space = false;
      e.preventDefault();
    }
  }

  onMouseMove(e) {
    if (!this.isLocked) return;
    // Accumulate movement for the next frame
    this.mouseDelta.x += e.movementX;
    this.mouseDelta.y += e.movementY;
  }

  /**
   * Get the accumulated mouse movement since the last call.
   * @returns {{x: number, y: number}} Movement in pixels.
   */
  getMouseDelta() {
    const delta = { x: this.mouseDelta.x, y: this.mouseDelta.y };
    this.mouseDelta.x = 0;
    this.mouseDelta.y = 0;
    return delta;
  }

  /**
   * Check if a key is currently pressed.
   * @param {string} key - 'w', 'a', 's', 'd', 'space'
   */
  isKeyDown(key) {
    return this.keys[key] || false;
  }

  /**
   * Request pointer lock on a given element.
   * @param {HTMLElement} element - The element to lock.
   */
  lockPointer(element) {
    if (!this.isLocked) {
      element.requestPointerLock();
    }
  }

  /**
   * Exit pointer lock.
   */
  unlockPointer() {
    if (this.isLocked) {
      document.exitPointerLock();
    }
  }
}
