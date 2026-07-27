import * as THREE from "three";

export class Weapon {
  /**
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   * @param {number} groundY
   * @param {Object} character - reference to Character instance (for muzzle)
   */
  constructor(scene, camera, groundY = 0, character = null) {
    this.scene = scene;
    this.camera = camera;
    this.groundY = groundY;
    this.character = character; // for muzzle position

    // ─── Ammo ──────────────────────────────────────────────
    this.maxAmmo = 10;
    this.ammo = this.maxAmmo;
    this.totalAmmo = 50;
    this.isReloading = false;
    this.reloadTime = 1.8;
    this.reloadTimer = 0;

    // ─── Fire rate ─────────────────────────────────────────
    this.fireRate = 0.3;
    this.fireCooldown = 0;
    this.bulletSpeed = 40;
    this.bulletDamage = 1;
    this.bulletLifetime = 2.0;

    // ─── Bullets ──────────────────────────────────────────
    this.bullets = [];
    this.bulletGeometry = new THREE.SphereGeometry(0.08, 6, 6);
    this.bulletMaterial = new THREE.MeshStandardMaterial({
      color: 0xffdd44,
      emissive: 0xff8800,
      emissiveIntensity: 0.5,
    });

    // Collision callback (set externally)
    this.collisionCallback = null;
  }

  setCollisionCallback(callback) {
    this.collisionCallback = callback;
  }

  // ─── Shooting ────────────────────────────────────────────

  shoot() {
    if (this.isReloading) return;
    if (this.ammo <= 0) {
      this.reload();
      return;
    }
    if (this.fireCooldown > 0) return;

    // Determine bullet origin
    let origin;
    let direction;

    if (this.character && this.character.getMuzzlePosition) {
      // Use muzzle position from character
      origin = this.character.getMuzzlePosition();
      // Direction still follows camera (FPS)
      direction = new THREE.Vector3(0, 0, -1).applyQuaternion(
        this.camera.quaternion,
      );
    } else {
      // Fallback to camera position
      origin = this.camera.position.clone();
      direction = new THREE.Vector3(0, 0, -1).applyQuaternion(
        this.camera.quaternion,
      );
    }

    const bullet = new THREE.Mesh(this.bulletGeometry, this.bulletMaterial);
    bullet.position.copy(origin);
    bullet.userData.velocity = direction
      .clone()
      .multiplyScalar(this.bulletSpeed);
    bullet.userData.damage = this.bulletDamage;
    bullet.userData.lifetime = this.bulletLifetime;
    bullet.userData.origin = origin.clone();
    this.scene.add(bullet);
    this.bullets.push(bullet);

    this.ammo--;
    this.fireCooldown = this.fireRate;

    if (this.ammo === 0 && this.totalAmmo > 0) {
      this.reload();
    }
  }

  // ─── Reload ──────────────────────────────────────────────

  reload() {
    if (this.isReloading) return;
    if (this.ammo === this.maxAmmo) return;
    if (this.totalAmmo === 0) return;
    this.isReloading = true;
    this.reloadTimer = this.reloadTime;
  }

  // ─── Update ──────────────────────────────────────────────

  update(delta) {
    // Reload timer
    if (this.isReloading) {
      this.reloadTimer -= delta;
      if (this.reloadTimer <= 0) {
        const needed = this.maxAmmo - this.ammo;
        const available = Math.min(needed, this.totalAmmo);
        this.ammo += available;
        this.totalAmmo -= available;
        this.isReloading = false;
        this.reloadTimer = 0;
      }
    }

    // Cooldown
    if (this.fireCooldown > 0) {
      this.fireCooldown -= delta;
    }

    // Update bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.position.addScaledVector(b.userData.velocity, delta);
      b.userData.lifetime -= delta;
      if (b.userData.lifetime <= 0 || b.position.length() > 100) {
        this.scene.remove(b);
        this.bullets.splice(i, 1);
        continue;
      }
      if (this.collisionCallback && this.collisionCallback(b.position, 0.08)) {
        this.scene.remove(b);
        this.bullets.splice(i, 1);
        continue;
      }
    }
  }

  // ─── Bullet management ──────────────────────────────────

  getBullets() {
    return this.bullets;
  }

  removeBullet(bullet) {
    const idx = this.bullets.indexOf(bullet);
    if (idx !== -1) {
      this.scene.remove(bullet);
      this.bullets.splice(idx, 1);
    }
  }

  resetAmmo() {
    this.ammo = this.maxAmmo;
    this.totalAmmo = 50;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.bullets.forEach((b) => this.scene.remove(b));
    this.bullets = [];
  }
}
