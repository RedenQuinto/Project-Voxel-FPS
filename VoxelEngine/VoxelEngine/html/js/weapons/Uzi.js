import * as THREE from "three";

export class Uzi {
  constructor(scene, camera, groundY, character) {
    this.scene = scene;
    this.camera = camera;
    this.groundY = groundY;
    this.character = character;

    this.maxAmmo = 25;
    this.ammo = 25;
    this.totalAmmo = 0;
    this.isReloading = false;
    this.reloadTime = 0;
    this.reloadTimer = 0;
    this.fireRate = 0.08;
    this.fireCooldown = 0;
    this.bulletSpeed = 45;
    this.bulletDamage = 1;
    this.bulletLifetime = 2.0;
    this.autoFire = true;

    this.bullets = [];
    this.bulletGeometry = new THREE.SphereGeometry(0.08, 6, 6);
    this.bulletMaterial = new THREE.MeshStandardMaterial({
      color: 0xffaa44,
      emissive: 0xff6600,
      emissiveIntensity: 0.3,
    });

    this.collisionCallback = null;
  }

  setCollisionCallback(callback) {
    this.collisionCallback = callback;
  }

  shoot() {
    if (this.isReloading) return;
    if (this.ammo <= 0) {
      // WeaponManager will handle empty ammo
      return;
    }
    if (this.fireCooldown > 0) return;

    let origin;
    let direction;
    if (this.character && this.character.getMuzzlePosition) {
      origin = this.character.getMuzzlePosition();
      direction = new THREE.Vector3(0, 0, -1).applyQuaternion(
        this.camera.quaternion,
      );
    } else {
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
  }

  reload() {
    // No reload for Uzi
  }

  update(delta) {
    if (this.fireCooldown > 0) {
      this.fireCooldown -= delta;
    }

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
    this.isReloading = false;
    this.reloadTimer = 0;
    this.bullets.forEach((b) => this.scene.remove(b));
    this.bullets = [];
  }
}
