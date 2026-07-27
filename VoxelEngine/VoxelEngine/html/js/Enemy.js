import * as THREE from "three";
import { EnemyController } from "./EnemyController.js";
import { EnemyWeapon } from "./EnemyWeapon.js";

export class Enemy {
  constructor(params) {
    this.scene = params.scene;
    this.camera = params.camera;
    this.player = params.player;
    this.environment = params.environment;
    this.groundY = params.groundY || 0;

    // Health
    this.maxHealth = 5;
    this.health = this.maxHealth;
    this.alive = true;

    // Movement & AI
    this.walkSpeed = 3.0;
    this.sprintSpeed = 4.5;
    this.currentSpeed = this.walkSpeed;
    this.detectionRange = 25;
    this.attackRange = 10;
    this.closeRange = 5;
    this.idealRange = 8;

    // Physics (for jumping)
    this.velocityY = 0;
    this.gravity = -25;
    this.jumpSpeed = 7;
    this.onGround = true;

    // ─── Store spawn position ──────────────────────────────────────
    this.spawnPosition = new THREE.Vector3(
      params.spawnX || 8,
      this.groundY + 0.9,
      params.spawnZ || 8,
    );

    // Mesh (box)
    const geo = new THREE.BoxGeometry(0.8, 1.8, 0.8);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff4444,
      roughness: 0.6,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.position.copy(this.spawnPosition);
    this.scene.add(this.mesh);

    // Hearts UI
    this.heartSprite = null;
    this.createHeartsUI();

    // Controller & Weapon
    this.controller = new EnemyController({
      enemy: this,
      player: this.player,
      environment: this.environment,
    });
    this.weapon = new EnemyWeapon({
      enemy: this,
      scene: this.scene,
      camera: this.camera,
      player: this.player,
    });
  }

  // ─── Hearts UI ──────────────────────────────────────────────────

  createHeartsUI() {
    if (this.heartSprite) {
      this.scene.remove(this.heartSprite);
      this.heartSprite = null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 32;
    const ctx = canvas.getContext("2d");

    const drawHearts = (health) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fullHeart = "❤️";
      const emptyHeart = "🤍";
      const fontSize = 24;
      ctx.font = `${fontSize}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < this.maxHealth; i++) {
        const x = 16 + i * 24;
        const y = 16;
        ctx.fillText(i < health ? fullHeart : emptyHeart, x, y);
      }
    };

    drawHearts(this.health);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;

    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      sizeAttenuation: true,
    });

    this.heartSprite = new THREE.Sprite(material);
    this.heartSprite.scale.set(1.2, 0.3, 1);
    this.heartSprite.position.set(0, 2.2, 0);
    this.mesh.add(this.heartSprite);
  }

  updateHeartsUI() {
    if (!this.heartSprite) return;
    const canvas = this.heartSprite.material.map.image;
    const ctx = canvas.getContext("2d");
    const fullHeart = "❤️";
    const emptyHeart = "🤍";
    const fontSize = 24;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${fontSize}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < this.maxHealth; i++) {
      const x = 16 + i * 24;
      const y = 16;
      ctx.fillText(i < this.health ? fullHeart : emptyHeart, x, y);
    }
    this.heartSprite.material.map.needsUpdate = true;
  }

  // ─── Damage & Death ─────────────────────────────────────────────

  takeDamage(amount) {
    if (!this.alive) return;
    this.health = Math.max(0, this.health - amount);
    this.updateHeartsUI();
    if (this.health === 0) {
      this.die();
    }
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    this.weapon.stopShooting();
    this.weapon.clearBullets();
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.heartSprite) {
      this.scene.remove(this.heartSprite);
      this.heartSprite.material.map = null;
      this.heartSprite.material.dispose();
      this.heartSprite = null;
    }
  }

  /**
   * Respawn the enemy at its stored spawn position.
   * @param {THREE.Vector3} [position] - optional override
   */
  respawn(position) {
    this.alive = true;
    this.health = this.maxHealth;
    this.velocityY = 0;
    this.onGround = true;
    if (!this.mesh.parent) this.scene.add(this.mesh);
    this.mesh.visible = true;
    // Use stored spawn position unless overridden
    const pos = position || this.spawnPosition;
    this.mesh.position.copy(pos);
    this.createHeartsUI();
    this.weapon.resetAmmo();
    this.controller.reset();
    this.controller.state = "IDLE";
  }

  /**
   * Force‑stop all AI activity (called on game over).
   */
  stopAI() {
    this.weapon.stopShooting();
    this.controller.reset();
    this.controller.state = "IDLE";
  }

  // ─── Update Loop ────────────────────────────────────────────────

  update(delta) {
    if (!this.alive) return;

    // Physics: gravity + jump
    this.velocityY += this.gravity * delta;
    this.mesh.position.y += this.velocityY * delta;
    const minY = this.groundY + 0.9;
    if (this.mesh.position.y < minY) {
      this.mesh.position.y = minY;
      this.velocityY = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    this.controller.update(delta);
    this.weapon.update(delta);
  }

  getPosition() {
    return this.mesh.position;
  }

  getRadius() {
    return 0.5;
  }
}
