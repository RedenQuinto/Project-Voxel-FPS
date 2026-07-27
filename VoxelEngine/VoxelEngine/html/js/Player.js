/**
 * Player – Main entry point for the player system.
 * Combines input, controller, and provides a clean update interface.
 */

import { PlayerInput } from "./PlayerInput.js";
import { PlayerController } from "./PlayerController.js";
import { Character } from "./character.js";

export class Player {
  /**
   * @param {Object} params
   * @param {THREE.Scene} params.scene - The scene.
   * @param {THREE.Camera} params.camera - The camera.
   * @param {Object} params.environment - Environment instance.
   * @param {number} params.groundY - Ground level.
   * @param {number} params.eyeHeight - Camera height.
   * @param {number} params.moveSpeed - Movement speed.
   * @param {number} params.jumpSpeed - Jump speed.
   * @param {number} params.gravity - Gravity.
   * @param {number} params.playerRadius - Collision radius.
   */
  constructor(params) {
    // Create input
    this.input = new PlayerInput();

    // Create controller (handles physics, movement, camera)
    this.controller = new PlayerController({
      scene: params.scene,
      camera: params.camera,
      environment: params.environment,
      groundY: params.groundY || 0,
      eyeHeight: params.eyeHeight || 1.6,
      moveSpeed: params.moveSpeed || 6.0,
      jumpSpeed: params.jumpSpeed || 8.0,
      gravity: params.gravity || -20.0,
      playerRadius: params.playerRadius || 0.3,
    });

    // Connect input to controller
    this.controller.setInput(this.input);

    // ── Create the character (visual representation) ──
    this.character = new Character({
      scene: params.scene,
      camera: params.camera,
      player: this.controller, // pass controller to sync position/rotation
      groundY: params.groundY || 0,
      eyeHeight: params.eyeHeight || 1.6,
    });

    // Load character models asynchronously
    this.character.load().then(() => {
      console.log("✅ Player character ready.");
    });

    // Expose methods for convenience
    this.getPosition = () => this.controller.getPosition();
    this.getCameraQuaternion = () => this.controller.getCameraQuaternion();
    this.reset = (pos) => this.controller.reset(pos);
    this.lockPointer = (element) => this.input.lockPointer(element);
    this.unlockPointer = () => this.input.unlockPointer();
    this.isPointerLocked = () => this.input.isLocked;
  }

  /**
   * Update the player each frame.
   * @param {number} delta - Time step.
   */
  update(delta) {
    // Update controller (physics, movement, camera)
    this.controller.update(delta);

    // Update character (animations, body position, arms)
    this.character.update(delta);
  }

  /**
   * Get the player's current position.
   */
  getPosition() {
    return this.controller.getPosition();
  }

  /**
   * Get the camera's quaternion for weapon alignment.
   */
  getCameraQuaternion() {
    return this.controller.getCameraQuaternion();
  }

  /**
   * Set the player's spawn position.
   */
  reset(position) {
    this.controller.reset(position);
    // Also reset character position
    if (this.character) {
      this.character.setPosition(position);
    }
  }

  /**
   * Lock pointer (call from main game when ready).
   */
  lock() {
    this.input.lockPointer(document.body);
  }

  /**
   * Unlock pointer.
   */
  unlock() {
    this.input.unlockPointer();
  }

  /**
   * Check if pointer is locked.
   */
  isLocked() {
    return this.input.isLocked;
  }
}
