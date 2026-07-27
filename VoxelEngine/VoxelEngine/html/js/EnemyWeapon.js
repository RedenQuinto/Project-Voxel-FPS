import * as THREE from "three";

export class EnemyWeapon {
  constructor(params) {
    this.enemy = params.enemy;
    this.scene = params.scene;
    this.camera = params.camera;
    this.player = params.player;

    // Ammo
    this.maxAmmo = 12;
    this.ammo = this.maxAmmo;
    this.totalAmmo = 48;
    this.reloadTime = 1.5;
    this.isReloading = false;
    this.reloadTimer = 0;

    // Fire rate
    this.fireRate = 0.5; // slightly faster for challenge
    this.fireCooldown = 0;
    this.bulletSpeed = 35;
    this.bulletDamage = 1;
    this.bulletRadius = 0.12;
    this.bulletLifetime = 2.5;

    this.isShooting = false;

    // ─── Bullet Pool (optimization) ──────────────────────────────
    this.poolSize = 30;
    this.bulletGeometry = new THREE.SphereGeometry(this.bulletRadius, 6, 6);
    this.bulletMaterial = new THREE.MeshStandardMaterial({
      color: 0xffaa00,
      emissive: 0xff6600,
      emissiveIntensity: 0.3,
    });
    this.bulletPool = [];
    this.activeBullets = []; // only bullets currently in flight

    // Pre-create bullets
    for (let i = 0; i < this.poolSize; i++) {
      const bullet = new THREE.Mesh(this.bulletGeometry, this.bulletMaterial);
      bullet.visible = false;
      bullet.userData.active = false;
      bullet.userData.velocity = new THREE.Vector3(0, 0, 0);
      bullet.userData.lifetime = 0;
      bullet.userData.damage = this.bulletDamage;
      this.scene.add(bullet);
      this.bulletPool.push(bullet);
    }
  }

  // ─── Public Methods ─────────────────────────────────────────────

  startShooting() {
    this.isShooting = true;
  }

  stopShooting() {
    this.isShooting = false;
  }

  resetAmmo() {
    this.ammo = this.maxAmmo;
    this.totalAmmo = 48;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.isShooting = false;
    this.clearBullets();
  }

  clearBullets() {
    for (const bullet of this.bulletPool) {
      bullet.visible = false;
      bullet.userData.active = false;
    }
    this.activeBullets = [];
  }

  // ─── Update Loop ────────────────────────────────────────────────

  update(delta) {
    // Reload handling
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
      this.updateBullets(delta);
      return;
    }

    // Auto-reload if out of ammo and have reserve
    if (this.ammo === 0 && this.totalAmmo > 0) {
      this.reload();
      this.updateBullets(delta);
      return;
    }

    // Fire cooldown
    if (this.fireCooldown > 0) {
      this.fireCooldown -= delta;
    }

    // Shooting
    if (this.isShooting && this.ammo > 0 && this.fireCooldown <= 0) {
      this.shoot();
      this.fireCooldown = this.fireRate;
      this.ammo--;
      if (this.ammo === 0 && this.totalAmmo > 0) {
        this.reload();
      }
    }

    // Update bullets
    this.updateBullets(delta);
  }

  // ─── Shooting ────────────────────────────────────────────────────

  shoot() {
    const origin = this.enemy.mesh.position.clone();
    origin.y += 0.8;

    // Aim at player with tiny spread
    const target = this.player.position.clone();
    const spread = 0.015;
    target.x += (Math.random() - 0.5) * spread;
    target.z += (Math.random() - 0.5) * spread;

    const dir = new THREE.Vector3().copy(target).sub(origin).normalize();

    // Get a bullet from the pool
    const bullet = this.getBulletFromPool();
    if (!bullet) return; // pool exhausted (shouldn't happen)

    bullet.position.copy(origin);
    bullet.visible = true;
    bullet.userData.active = true;
    bullet.userData.velocity.copy(dir).multiplyScalar(this.bulletSpeed);
    bullet.userData.lifetime = this.bulletLifetime;
    bullet.userData.damage = this.bulletDamage;

    this.activeBullets.push(bullet);
  }

  getBulletFromPool() {
    for (const bullet of this.bulletPool) {
      if (!bullet.userData.active) {
        return bullet;
      }
    }
    // Pool exhausted – expand pool (safety)
    const bullet = new THREE.Mesh(this.bulletGeometry, this.bulletMaterial);
    bullet.visible = false;
    bullet.userData.active = false;
    bullet.userData.velocity = new THREE.Vector3(0, 0, 0);
    bullet.userData.lifetime = 0;
    bullet.userData.damage = this.bulletDamage;
    this.scene.add(bullet);
    this.bulletPool.push(bullet);
    return bullet;
  }

  // ─── Reload ──────────────────────────────────────────────────────

  reload() {
    if (this.isReloading || this.ammo === this.maxAmmo || this.totalAmmo === 0)
      return;
    this.isReloading = true;
    this.reloadTimer = this.reloadTime;
  }

  // ─── Bullet Update ──────────────────────────────────────────────

  updateBullets(delta) {
    for (let i = this.activeBullets.length - 1; i >= 0; i--) {
      const bullet = this.activeBullets[i];
      // Move
      bullet.position.addScaledVector(bullet.userData.velocity, delta);
      // Lifetime
      bullet.userData.lifetime -= delta;
      // Deactivate if expired or too far
      if (bullet.userData.lifetime <= 0 || bullet.position.length() > 100) {
        this.deactivateBullet(bullet);
        continue;
      }
    }
  }

  deactivateBullet(bullet) {
    bullet.visible = false;
    bullet.userData.active = false;
    const idx = this.activeBullets.indexOf(bullet);
    if (idx !== -1) {
      this.activeBullets.splice(idx, 1);
    }
  }

  // ─── Getters for collision detection ────────────────────────────

  getBullets() {
    return this.activeBullets;
  }

  removeBullet(bullet) {
    this.deactivateBullet(bullet);
  }
}
