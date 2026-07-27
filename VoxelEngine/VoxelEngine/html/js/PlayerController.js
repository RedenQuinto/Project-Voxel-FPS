/**
 * PlayerController – Handles movement, jump, gravity, and collision.
 * Uses input from PlayerInput and environment collision checks.
 */

import * as THREE from "three";

export class PlayerController {
  /**
   * @param {Object} params
   * @param {THREE.Scene} params.scene - Scene for adding player body (shadow).
   * @param {THREE.Camera} params.camera - Camera to follow.
   * @param {Object} params.environment - Environment instance with checkCollision().
   * @param {number} params.groundY - Ground level.
   * @param {number} params.eyeHeight - Camera height above ground.
   * @param {number} params.moveSpeed - Movement speed (units/s).
   * @param {number} params.jumpSpeed - Initial jump velocity.
   * @param {number} params.gravity - Acceleration due to gravity.
   * @param {number} params.playerRadius - Radius for collision with obstacles.
   */
  constructor(params) {
    this.scene = params.scene;
    this.camera = params.camera;
    this.environment = params.environment;
    this.groundY = params.groundY || 0;
    this.eyeHeight = params.eyeHeight || 1.6;
    this.moveSpeed = params.moveSpeed || 6.0;
    this.jumpSpeed = params.jumpSpeed || 8.0;
    this.gravity = params.gravity || -20.0;
    this.playerRadius = params.playerRadius || 0.3;

    // Player state
    this.position = new THREE.Vector3(0, this.eyeHeight, 5);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;

    // ── Create the circular shadow (replaces the old box) ──
    this.shadow = this.createCircularShadow();
    this.scene.add(this.shadow);

    // Store input and camera reference
    this.input = null; // will be set via setInput()
    this.initialized = false;
  }

  /**
   * Set the input handler.
   * @param {PlayerInput} input - Input instance.
   */
  setInput(input) {
    this.input = input;
    this.initialized = true;
  }

  /**
   * Create a soft circular shadow using a canvas texture.
   * @returns {THREE.Mesh} The shadow mesh.
   */
  createCircularShadow() {
    // 1. Build a canvas texture with a radial gradient
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(0,0,0,0.6)");
    gradient.addColorStop(0.4, "rgba(0,0,0,0.35)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;

    // 2. Create the mesh
    const geometry = new THREE.CircleGeometry(0.6, 16); // radius, segments (lightweight)
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false, // prevent z‑fighting with ground
      blending: THREE.MultiplyBlending, // darkens the ground naturally
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2; // lay flat on the ground
    mesh.position.y = this.groundY + 0.01; // slight offset to avoid flicker
    mesh.renderOrder = -1; // render behind everything else
    return mesh;
  }

  /**
   * Update the player physics and camera.
   * @param {number} delta - Time step.
   */
  update(delta) {
    if (!this.initialized) return;

    // ── Handle mouse look ──────────────────────────────────────
    const mouseDelta = this.input.getMouseDelta();
    const sensitivity = 0.002;
    this.yaw -= mouseDelta.x * sensitivity;
    this.pitch -= mouseDelta.y * sensitivity;
    this.pitch = Math.max(
      -Math.PI / 2 + 0.01,
      Math.min(Math.PI / 2 - 0.01, this.pitch),
    );

    // ── Movement ──────────────────────────────────────────────
    const forward = new THREE.Vector3(
      -Math.sin(this.yaw),
      0,
      -Math.cos(this.yaw),
    );
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const moveX =
      (this.input.isKeyDown("d") ? 1 : 0) - (this.input.isKeyDown("a") ? 1 : 0);
    const moveZ =
      (this.input.isKeyDown("s") ? 1 : 0) - (this.input.isKeyDown("w") ? 1 : 0);

    const moveDirection = new THREE.Vector3()
      .addScaledVector(forward, -moveZ)
      .addScaledVector(right, moveX)
      .normalize();

    // Apply horizontal velocity
    this.velocity.x = moveDirection.x * this.moveSpeed;
    this.velocity.z = moveDirection.z * this.moveSpeed;

    // ── Jump ──────────────────────────────────────────────────
    if (this.input.isKeyDown("space") && this.onGround) {
      this.velocity.y = this.jumpSpeed;
      this.onGround = false;
    }

    // ── Gravity ──────────────────────────────────────────────
    this.velocity.y += this.gravity * delta;

    // ── Integrate position ──────────────────────────────────
    this.position.x += this.velocity.x * delta;
    this.position.y += this.velocity.y * delta;
    this.position.z += this.velocity.z * delta;

    // ── Ground collision ────────────────────────────────────
    const minY = this.groundY + this.eyeHeight;
    if (this.position.y < minY) {
      this.position.y = minY;
      this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    // ── Environment collision resolution ────────────────────
    this.resolveCollision();

    // ── Update camera ────────────────────────────────────────
    this.camera.position.copy(this.position);
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, "YXZ");
    this.camera.quaternion.setFromEuler(euler);

    // ── Update the circular shadow ──────────────────────────
    // Follow player horizontally
    this.shadow.position.x = this.position.x;
    this.shadow.position.z = this.position.z;

    // Scale based on height above ground (jump effect)
    const heightAboveGround = Math.max(
      0,
      this.position.y - this.groundY - this.eyeHeight,
    );
    const scale = 1 + 0.15 * heightAboveGround; // grows slightly when jumping
    this.shadow.scale.set(scale, scale, 1);
  }

  /**
   * Resolve collision with environment obstacles using sliding.
   */
  resolveCollision() {
    const radius = this.playerRadius;
    const pos = this.position;

    // Helper to check if a point is valid (no collision)
    const isValid = (p) => {
      return this.environment.checkCollision(p, radius) === null;
    };

    // Check X axis
    const testX = new THREE.Vector3(
      pos.x + this.velocity.x * 0.016,
      pos.y,
      pos.z,
    );
    if (isValid(testX)) {
      pos.x = testX.x;
    } else {
      this.velocity.x = 0;
    }

    // Check Z axis
    const testZ = new THREE.Vector3(
      pos.x,
      pos.y,
      pos.z + this.velocity.z * 0.016,
    );
    if (isValid(testZ)) {
      pos.z = testZ.z;
    } else {
      this.velocity.z = 0;
    }

    // Y-axis collision with obstacles (optional – for low overhangs)
    // We skip this for simplicity, but we could check if there's an obstacle above.
    // Not required for now.
  }

  /**
   * Get the player's current position (for other systems like weapon).
   */
  getPosition() {
    return this.position;
  }

  /**
   * Get the player's camera quaternion (for weapon).
   */
  getCameraQuaternion() {
    return this.camera.quaternion;
  }

  /**
   * Reset player to spawn.
   */
  reset(position = new THREE.Vector3(0, 1.6, 5)) {
    this.position.copy(position);
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
  }
}
