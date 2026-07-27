import * as THREE from "three";
import * as CANNON from "cannon-es";

/**
 * Singleton manager for all particle effects.
 * Handles creation, physics integration, and lifetime management.
 * Fragments stay on the ground for 5 seconds before fading.
 */
class ParticleManager {
  constructor(scene, world) {
    if (ParticleManager.instance) {
      return ParticleManager.instance;
    }
    this.scene = scene;
    this.world = world;
    this.particleGroups = [];
    this.materialCache = new Map();

    ParticleManager.instance = this;
  }

  /**
   * Spawn an impact particle group.
   * @param {THREE.Vector3} position - World position of impact.
   * @param {THREE.Vector3} normal - Surface normal (for direction bias).
   * @param {string} materialType - 'ground', 'enemy', 'tree', 'stone', 'metal'.
   * @param {number} count - Number of fragments (10-20).
   */
  spawnImpact(position, normal, materialType = "ground", count = 15) {
    const color = this.getColorForMaterial(materialType);
    const fragments = [];

    for (let i = 0; i < count; i++) {
      const size = 0.05 + Math.random() * 0.15;
      const geometry = new THREE.BoxGeometry(size, size, size);
      // Use a unique material per fragment to allow independent opacity
      const material = this.getMaterial(color).clone();
      const mesh = new THREE.Mesh(geometry, material);

      const offset = new THREE.Vector3(
        (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 0.3,
      );
      mesh.position.copy(position).add(offset);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() - 0.5,
          Math.random() - 0.5,
        ).normalize(),
      );
      this.scene.add(mesh);

      const shape = new CANNON.Box(
        new CANNON.Vec3(size / 2, size / 2, size / 2),
      );
      const body = new CANNON.Body({ mass: 0.1 + Math.random() * 0.2 });
      body.addShape(shape);
      body.position.set(mesh.position.x, mesh.position.y, mesh.position.z);
      body.quaternion.set(
        mesh.quaternion.x,
        mesh.quaternion.y,
        mesh.quaternion.z,
        mesh.quaternion.w,
      );

      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 3,
        Math.random() * 3 + 1,
        (Math.random() - 0.5) * 3,
      );
      velocity.add(normal.clone().multiplyScalar(1 + Math.random() * 2));
      body.velocity.set(velocity.x, velocity.y, velocity.z);
      body.angularVelocity.set(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
      );
      this.world.addBody(body);

      fragments.push({
        mesh,
        body,
        life: 5.5, // total lifetime: 5.5 seconds (5s rest + 0.5s fade)
        maxLife: 5.5,
        opacity: 1.0,
      });
    }

    this.particleGroups.push({
      fragments,
      active: true,
      createdAt: performance.now() / 1000,
    });
  }

  getMaterial(color) {
    const key = color.getHex();
    if (!this.materialCache.has(key)) {
      const mat = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.7,
        metalness: 0.1,
      });
      this.materialCache.set(key, mat);
    }
    return this.materialCache.get(key);
  }

  getColorForMaterial(type) {
    switch (type) {
      case "enemy":
        return new THREE.Color(0xff3333);
      case "tree":
        return new THREE.Color(0x8b4513);
      case "stone":
        return new THREE.Color(0x808080);
      case "metal":
        return new THREE.Color(0x444444);
      case "ground":
      default:
        return new THREE.Color(0x8b7355);
    }
  }

  update(delta) {
    const toRemove = [];

    for (let g = 0; g < this.particleGroups.length; g++) {
      const group = this.particleGroups[g];
      let allDead = true;

      for (let i = 0; i < group.fragments.length; i++) {
        const frag = group.fragments[i];
        // Update life
        frag.life -= delta;

        if (frag.life <= 0) {
          frag.opacity = 0;
          // Mark for removal after the loop
        } else {
          allDead = false;
          // Sync mesh with physics (so fragments follow physics even after settling)
          frag.mesh.position.copy(frag.body.position);
          frag.mesh.quaternion.copy(frag.body.quaternion);

          // Fade out only in the last 0.5 seconds
          if (frag.life < 0.5) {
            frag.opacity = frag.life / 0.5;
          } else {
            frag.opacity = 1.0;
          }
        }

        // Apply opacity to material
        frag.mesh.material.opacity = frag.opacity;
        frag.mesh.material.transparent = true;
      }

      // If all fragments have life <= 0, mark group for removal
      if (allDead) {
        toRemove.push(g);
      }
    }

    // Remove groups that are completely dead
    for (let g = toRemove.length - 1; g >= 0; g--) {
      const idx = toRemove[g];
      const group = this.particleGroups[idx];
      for (const frag of group.fragments) {
        // Remove from scene
        this.scene.remove(frag.mesh);
        // Remove from physics world
        this.world.removeBody(frag.body);
        // Dispose geometry and material
        frag.mesh.geometry.dispose();
        frag.mesh.material.dispose();
      }
      this.particleGroups.splice(idx, 1);
    }
  }

  clearAll() {
    for (const group of this.particleGroups) {
      for (const frag of group.fragments) {
        this.scene.remove(frag.mesh);
        this.world.removeBody(frag.body);
        frag.mesh.geometry.dispose();
        frag.mesh.material.dispose();
      }
    }
    this.particleGroups = [];
  }
}

export default ParticleManager;
