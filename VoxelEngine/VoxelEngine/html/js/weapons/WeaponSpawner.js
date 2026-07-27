import * as THREE from "three";
import { WeaponPickup } from "./WeaponPickup.js";

export class WeaponSpawner {
  /**
   * @param {THREE.Scene} scene - Three.js scene.
   * @param {Environment} environment - Environment collision checker.
   * @param {number} groundY - Ground height.
   */
  constructor(scene, environment, groundY = 0) {
    this.scene = scene;
    this.environment = environment;
    this.groundY = groundY;
    this.pickup = null;
  }

  /**
   * Spawn a weapon pickup at a random valid position.
   * @param {number} radius - Search radius from origin (0,0).
   * @param {number} attempts - Max attempts to find a valid position.
   */
  spawn(radius = 30, attempts = 100) {
    if (this.pickup) {
      this.pickup.dispose();
      this.pickup = null;
    }

    let position = null;
    for (let i = 0; i < attempts; i++) {
      const x = (Math.random() - 0.5) * radius * 2;
      const z = (Math.random() - 0.5) * radius * 2;
      const testPos = new THREE.Vector3(x, this.groundY + 0.5, z);
      if (this.environment.checkCollision(testPos, 0.5) === null) {
        position = testPos;
        break;
      }
    }

    if (!position) {
      position = new THREE.Vector3(5, this.groundY + 0.5, 5);
    }

    this.pickup = new WeaponPickup(this.scene, position);
    return this.pickup;
  }

  getPickup() {
    return this.pickup;
  }

  removePickup() {
    if (this.pickup) {
      this.pickup.dispose();
      this.pickup = null;
    }
  }
}
