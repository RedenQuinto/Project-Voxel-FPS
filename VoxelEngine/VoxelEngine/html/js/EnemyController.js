import * as THREE from "three";

export class EnemyController {
  constructor(params) {
    this.enemy = params.enemy;
    this.player = params.player;
    this.environment = params.environment;

    // State machine
    this.state = "IDLE";
    this.previousState = "IDLE";
    this.stateTimer = 0;
    this.attackTimer = 0;

    // Dodge
    this.isDodging = false;
    this.dodgeDirection = new THREE.Vector3(0, 0, 1);
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeDuration = 0.35;

    // Strafe
    this.isStrafing = false;
    this.strafeDirection = 1;
    this.strafeTimer = 0;

    // Jump
    this.jumpCooldown = 0;

    // Smooth rotation
    this.targetQuat = new THREE.Quaternion();
    this.currentQuat = new THREE.Quaternion().copy(this.enemy.mesh.quaternion);

    // Movement smoothing
    this.moveTarget = this.enemy.mesh.position.clone();
    this.smoothFactor = 0.15;

    // Combat flags
    this.isPlayerAiming = false;
    this.lastDodgeTime = 0;

    // Defensive health threshold (30%)
    this.defensiveHealthThreshold = 0.3;
  }

  reset() {
    this.state = "IDLE";
    this.isDodging = false;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.isStrafing = false;
    this.strafeTimer = 0;
    this.jumpCooldown = 0;
    this.enemy.weapon.stopShooting();
  }

  update(delta) {
    const ePos = this.enemy.mesh.position;
    const pPos = this.player.position;
    if (!ePos || !pPos || !this.enemy.alive) return;

    const dx = pPos.x - ePos.x;
    const dz = pPos.z - ePos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const dirToPlayer = new THREE.Vector3(dx, 0, dz).normalize();

    // Detect if player is aiming at enemy
    this.isPlayerAiming = this.isPlayerAimingAtEnemy();

    // Cooldowns
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= delta;
    if (this.jumpCooldown > 0) this.jumpCooldown -= delta;

    // Determine health status
    const healthPercent = this.enemy.health / this.enemy.maxHealth;
    const isDefensive = healthPercent <= this.defensiveHealthThreshold;

    // ─── State Decision ────────────────────────────────────────────

    let desiredState = this.state;

    if (!this.enemy.alive) {
      desiredState = "DEAD";
    } else if (this.enemy.weapon.isReloading) {
      desiredState = "RELOAD";
    } else if (dist > this.enemy.detectionRange) {
      desiredState = "IDLE";
    } else if (
      this.enemy.weapon.ammo === 0 &&
      this.enemy.weapon.totalAmmo > 0
    ) {
      desiredState = "RELOAD";
    } else if (this.isDodging) {
      desiredState = "DODGE";
    } else if (isDefensive) {
      // Defensive mode: retreat if close, otherwise attack
      if (dist < this.enemy.attackRange * 1.2) {
        desiredState = "RETREAT";
      } else {
        desiredState = "ATTACK";
      }
    } else if (dist < this.enemy.closeRange) {
      desiredState = "RETREAT";
    } else if (this.enemy.weapon.ammo > 0 && dist <= this.enemy.attackRange) {
      if (
        this.isPlayerAiming &&
        this.dodgeCooldown === 0 &&
        Math.random() < 0.3
      ) {
        this.triggerDodge(dirToPlayer);
        desiredState = "DODGE";
      } else {
        desiredState = "ATTACK";
      }
    } else if (dist > this.enemy.attackRange) {
      desiredState = "CHASE";
    } else {
      desiredState = "IDLE";
    }

    // State transition
    if (desiredState !== this.state) {
      this.state = desiredState;
      this.stateTimer = 0;
    }
    this.stateTimer += delta;

    // ─── Execute State ─────────────────────────────────────────────

    switch (this.state) {
      case "IDLE":
        this.handleIdle(delta);
        break;
      case "CHASE":
        this.handleChase(delta, dirToPlayer, dist);
        break;
      case "ATTACK":
        this.handleAttack(delta, dirToPlayer, dist, isDefensive);
        break;
      case "DODGE":
        this.handleDodge(delta);
        break;
      case "RELOAD":
        this.handleReload(delta, dirToPlayer);
        break;
      case "RETREAT":
        this.handleRetreat(delta, dirToPlayer, dist, isDefensive);
        break;
      case "DEAD":
        this.handleDead(delta);
        break;
      default:
        break;
    }

    // ─── Common updates ────────────────────────────────────────────

    // Smooth rotation (always face player unless dodging)
    if (this.state !== "DODGE" && this.state !== "IDLE") {
      const angle = Math.atan2(dx, dz);
      this.targetQuat.setFromEuler(new THREE.Euler(0, angle, 0));
      this.currentQuat.slerp(this.targetQuat, 0.15);
      this.enemy.mesh.quaternion.copy(this.currentQuat);
    }
  }

  // ─── State Handlers ──────────────────────────────────────────────

  handleIdle(delta) {
    this.enemy.weapon.stopShooting();
    this.enemy.currentSpeed = this.enemy.walkSpeed;
  }

  handleChase(delta, dirToPlayer, dist) {
    this.enemy.weapon.stopShooting();
    this.enemy.currentSpeed = this.enemy.sprintSpeed;

    const speed = this.enemy.currentSpeed * delta;
    const moveVec = dirToPlayer.clone().multiplyScalar(speed);
    const newPos = this.enemy.mesh.position.clone().add(moveVec);

    if (this.isPositionValid(newPos)) {
      this.enemy.mesh.position.copy(newPos);
    } else {
      const right = new THREE.Vector3()
        .crossVectors(dirToPlayer, new THREE.Vector3(0, 1, 0))
        .normalize();
      for (let i = -1; i <= 1; i += 2) {
        const sideVec = right.clone().multiplyScalar(i * 0.8);
        const testPos = this.enemy.mesh.position
          .clone()
          .add(sideVec)
          .add(moveVec);
        if (this.isPositionValid(testPos)) {
          this.enemy.mesh.position.copy(testPos);
          break;
        }
      }
      if (this.enemy.onGround && this.jumpCooldown === 0) {
        this.enemy.velocityY = this.enemy.jumpSpeed;
        this.enemy.onGround = false;
        this.jumpCooldown = 2.0;
      }
    }

    if (dist <= this.enemy.attackRange) {
      this.state = "ATTACK";
    }
  }

  handleAttack(delta, dirToPlayer, dist, isDefensive) {
    this.enemy.weapon.startShooting();
    this.enemy.currentSpeed = this.enemy.walkSpeed;

    // If defensive, focus on strafing and dodging
    if (isDefensive) {
      this.enemy.currentSpeed = this.enemy.walkSpeed * 0.8;
      // Strafe
      if (!this.isStrafing && Math.random() < 0.05) {
        this.isStrafing = true;
        this.strafeDirection = Math.random() < 0.5 ? 1 : -1;
        this.strafeTimer = 0.5 + Math.random() * 1.0;
      }
      if (this.isStrafing) {
        this.strafeTimer -= delta;
        const right = new THREE.Vector3()
          .crossVectors(dirToPlayer, new THREE.Vector3(0, 1, 0))
          .normalize();
        const moveVec = right
          .clone()
          .multiplyScalar(
            this.enemy.currentSpeed * delta * this.strafeDirection,
          );
        const newPos = this.enemy.mesh.position.clone().add(moveVec);
        if (this.isPositionValid(newPos)) {
          this.enemy.mesh.position.copy(newPos);
        }
        if (this.strafeTimer <= 0) {
          this.isStrafing = false;
        }
      }
      // Dodge
      if (this.dodgeCooldown === 0 && Math.random() < 0.1) {
        this.triggerDodge(dirToPlayer);
      }
      return;
    }

    // Normal attack: strafe and dodge
    this.attackTimer += delta;

    if (!this.isStrafing && this.attackTimer > 1.5 && Math.random() < 0.4) {
      this.isStrafing = true;
      this.strafeDirection = Math.random() < 0.5 ? 1 : -1;
      this.strafeTimer = 1.0 + Math.random() * 1.5;
      this.attackTimer = 0;
    }

    if (this.isStrafing) {
      this.strafeTimer -= delta;
      const right = new THREE.Vector3()
        .crossVectors(dirToPlayer, new THREE.Vector3(0, 1, 0))
        .normalize();
      const strafeSpeed =
        this.enemy.currentSpeed * 0.8 * delta * this.strafeDirection;
      const moveVec = right.clone().multiplyScalar(strafeSpeed);
      const newPos = this.enemy.mesh.position.clone().add(moveVec);
      if (this.isPositionValid(newPos)) {
        this.enemy.mesh.position.copy(newPos);
      }
      if (this.strafeTimer <= 0) {
        this.isStrafing = false;
      }
    }

    if (
      this.isPlayerAiming &&
      this.dodgeCooldown === 0 &&
      Math.random() < 0.2
    ) {
      this.triggerDodge(dirToPlayer);
      this.state = "DODGE";
      return;
    }

    if (dist < this.enemy.closeRange) {
      this.state = "RETREAT";
      this.enemy.weapon.stopShooting();
      return;
    }

    if (dist > this.enemy.attackRange * 1.2) {
      this.state = "CHASE";
      this.enemy.weapon.stopShooting();
    }
  }

  handleDodge(delta) {
    const speed = this.enemy.sprintSpeed * 1.2 * delta;
    const moveVec = this.dodgeDirection.clone().multiplyScalar(speed);
    const newPos = this.enemy.mesh.position.clone().add(moveVec);
    if (this.isPositionValid(newPos)) {
      this.enemy.mesh.position.copy(newPos);
    }

    if (this.enemy.onGround && Math.random() < 0.1 && this.jumpCooldown === 0) {
      this.enemy.velocityY = this.enemy.jumpSpeed;
      this.enemy.onGround = false;
      this.jumpCooldown = 2.0;
    }

    this.dodgeTimer -= delta;
    if (this.dodgeTimer <= 0) {
      this.isDodging = false;
      this.dodgeCooldown = 1.2;
      const dist = this.enemy.mesh.position.distanceTo(this.player.position);
      if (dist <= this.enemy.attackRange) {
        this.state = "ATTACK";
      } else {
        this.state = "CHASE";
      }
    }
  }

  handleReload(delta, dirToPlayer) {
    this.enemy.weapon.stopShooting();
    this.enemy.currentSpeed = this.enemy.walkSpeed;

    const dist = this.enemy.mesh.position.distanceTo(this.player.position);
    if (dist < this.enemy.closeRange * 1.5) {
      const retreatVec = dirToPlayer
        .clone()
        .multiplyScalar(-this.enemy.currentSpeed * 0.6 * delta);
      const newPos = this.enemy.mesh.position.clone().add(retreatVec);
      if (this.isPositionValid(newPos)) {
        this.enemy.mesh.position.copy(newPos);
      }
    }

    if (!this.enemy.weapon.isReloading) {
      const dist = this.enemy.mesh.position.distanceTo(this.player.position);
      if (dist <= this.enemy.attackRange) {
        this.state = "ATTACK";
      } else {
        this.state = "CHASE";
      }
    }
  }

  handleRetreat(delta, dirToPlayer, dist, isDefensive) {
    // If in defensive mode, keep shooting while retreating
    if (isDefensive) {
      this.enemy.weapon.startShooting();
    } else {
      this.enemy.weapon.stopShooting();
    }
    this.enemy.currentSpeed =
      this.enemy.sprintSpeed * (isDefensive ? 0.8 : 1.0);

    const right = new THREE.Vector3()
      .crossVectors(dirToPlayer, new THREE.Vector3(0, 1, 0))
      .normalize();
    const retreatDir = dirToPlayer.clone().multiplyScalar(-1);
    if (Math.random() < 0.5) {
      retreatDir.add(right.clone().multiplyScalar((Math.random() - 0.5) * 0.6));
    }
    retreatDir.normalize();

    const speed = this.enemy.currentSpeed * delta;
    const moveVec = retreatDir.clone().multiplyScalar(speed);
    const newPos = this.enemy.mesh.position.clone().add(moveVec);
    if (this.isPositionValid(newPos)) {
      this.enemy.mesh.position.copy(newPos);
    } else {
      const sideDir = right.clone().multiplyScalar((Math.random() - 0.5) * 2);
      const sidePos = this.enemy.mesh.position
        .clone()
        .add(sideDir.multiplyScalar(speed));
      if (this.isPositionValid(sidePos)) {
        this.enemy.mesh.position.copy(sidePos);
      }
    }

    // If distance is safe, return to attack
    if (dist > this.enemy.closeRange * 1.3) {
      if (dist <= this.enemy.attackRange) {
        this.state = "ATTACK";
      } else {
        this.state = "CHASE";
      }
    }
  }

  handleDead(delta) {
    // Do nothing
  }

  // ─── Dodge Trigger ───────────────────────────────────────────────

  triggerDodge(dirToPlayer) {
    if (this.isDodging || this.dodgeCooldown > 0) return;

    const right = new THREE.Vector3()
      .crossVectors(dirToPlayer, new THREE.Vector3(0, 1, 0))
      .normalize();
    const choice = Math.random();
    if (choice < 0.35) {
      this.dodgeDirection.copy(right);
    } else if (choice < 0.7) {
      this.dodgeDirection.copy(right).multiplyScalar(-1);
    } else if (choice < 0.85) {
      this.dodgeDirection.copy(dirToPlayer).multiplyScalar(-1);
    } else {
      this.dodgeDirection
        .copy(right)
        .multiplyScalar((Math.random() - 0.5) * 0.8)
        .add(dirToPlayer.clone().multiplyScalar(-0.6));
      this.dodgeDirection.normalize();
    }

    this.isDodging = true;
    this.dodgeTimer = this.dodgeDuration;
    this.state = "DODGE";
    this.enemy.weapon.stopShooting();
  }

  // ─── Player Aim Detection ────────────────────────────────────────

  isPlayerAimingAtEnemy() {
    const enemyPos = this.enemy.mesh.position.clone();
    enemyPos.y += 0.9;
    const playerPos = this.player.position.clone();
    playerPos.y += 1.6;

    const dirToEnemy = new THREE.Vector3()
      .copy(enemyPos)
      .sub(playerPos)
      .normalize();
    const playerForward = new THREE.Vector3(
      -Math.sin(this.player.yaw),
      0,
      -Math.cos(this.player.yaw),
    );
    const angle = playerForward.angleTo(dirToEnemy);
    return angle < 0.26;
  }

  // ─── Obstacle Check ──────────────────────────────────────────────

  isPositionValid(position) {
    const radius = this.enemy.getRadius();
    if (position.y < this.enemy.groundY + 0.9) return false;
    if (this.environment && this.environment.checkCollision) {
      const result = this.environment.checkCollision(position, radius);
      return result === null;
    }
    return true;
  }
}
