import { Weapon } from "../weapon.js";

export class WeaponManager {
  constructor(scene, camera, groundY, character) {
    this.scene = scene;
    this.camera = camera;
    this.groundY = groundY;
    this.character = character;

    // Default pistol
    this.pistol = new Weapon(scene, camera, groundY, character);
    this.currentWeapon = this.pistol;
    this.weapons = [this.pistol];
    this.isMouseDown = false;
  }

  /**
   * Switch to a different weapon.
   * @param {Weapon} newWeapon - The weapon instance to switch to.
   */
  switchTo(newWeapon) {
    // Clean up old weapon's bullets
    this.currentWeapon.bullets.forEach((b) => {
      this.scene.remove(b);
    });
    this.currentWeapon.bullets = [];

    this.currentWeapon = newWeapon;
    // If weapon is not already in list, add it
    if (!this.weapons.includes(newWeapon)) {
      this.weapons.push(newWeapon);
    }
  }

  /**
   * Switch back to pistol.
   */
  switchToPistol() {
    this.switchTo(this.pistol);
    // Reset pistol state if needed (ammo, reload)
    this.pistol.isReloading = false;
    this.pistol.reloadTimer = 0;
    // Ensure pistol has ammo (refill from reserve?)
    // Pistol handles reload itself; we just switch.
  }

  /**
   * Called when mouse is pressed down.
   */
  startShooting() {
    this.isMouseDown = true;
    // For non-auto weapons (pistol), we shoot once per click; we'll handle that in main loop.
    // For auto weapons, we'll fire continuously while held.
  }

  /**
   * Called when mouse is released.
   */
  stopShooting() {
    this.isMouseDown = false;
  }

  /**
   * Update the current weapon (called each frame).
   * @param {number} delta - Time step.
   */
  update(delta) {
    this.currentWeapon.update(delta);

    // Handle continuous fire for automatic weapons
    if (this.isMouseDown && this.currentWeapon.autoFire) {
      this.currentWeapon.shoot();
    }
  }

  /**
   * Shoot the current weapon (for semi-auto).
   */
  shoot() {
    if (!this.currentWeapon.autoFire) {
      this.currentWeapon.shoot();
    }
    // For auto, shooting is handled in update().
  }

  /**
   * Reload the current weapon.
   */
  reload() {
    this.currentWeapon.reload();
  }

  /**
   * Get the current weapon instance.
   */
  getCurrentWeapon() {
    return this.currentWeapon;
  }

  /**
   * Get all bullets from current weapon.
   */
  getBullets() {
    return this.currentWeapon.bullets || [];
  }

  /**
   * Remove a bullet (delegated).
   */
  removeBullet(bullet) {
    this.currentWeapon.removeBullet(bullet);
  }

  /**
   * Reset ammo (for restart).
   */
  resetAmmo() {
    this.pistol.resetAmmo();
    // If current weapon is not pistol, reset it too if it has reset method
    if (this.currentWeapon !== this.pistol && this.currentWeapon.resetAmmo) {
      this.currentWeapon.resetAmmo();
    }
  }
}
