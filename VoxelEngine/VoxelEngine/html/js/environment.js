/**
 * Environment – Low-poly obstacles with collision
 *
 * Generates trees, rocks, and crates placed randomly around the map.
 * Each obstacle provides collision detection for the player and projectiles.
 */

import * as THREE from "three";

export class Environment {
  /**
   * @param {THREE.Scene} scene - The scene to add objects to.
   * @param {number} groundY - The Y level of the ground.
   */
  constructor(scene, groundY = 0) {
    this.scene = scene;
    this.groundY = groundY;
    this.obstacles = [];
    this.colliders = [];
  }

  /**
   * Spawn a random set of obstacles within a radius, avoiding overlaps and player spawn.
   */
  spawnRandom(
    counts = { trees: 5, rocks: 3, crates: 2 },
    radius = 30,
    minDistanceFromPlayer = 5,
  ) {
    const positions = [];

    const isValidPosition = (x, z, size) => {
      const distFromOrigin = Math.sqrt(x * x + z * z);
      if (distFromOrigin < minDistanceFromPlayer) return false;
      if (distFromOrigin > radius) return false;

      const margin = 1.5;
      for (const pos of positions) {
        const dx = pos.x - x;
        const dz = pos.z - z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < pos.size + size + margin) {
          return false;
        }
      }
      return true;
    };

    const getRandomPosition = (size) => {
      let attempts = 0;
      while (attempts < 100) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * (radius - 2) + 2;
        const x = Math.cos(angle) * dist;
        const z = Math.sin(angle) * dist;
        if (isValidPosition(x, z, size)) {
          return { x, z };
        }
        attempts++;
      }
      return null;
    };

    // Trees (size ~1.2 for spacing – now larger)
    for (let i = 0; i < counts.trees; i++) {
      const pos = getRandomPosition(1.2);
      if (pos) {
        this.addTree(pos.x, pos.z);
        positions.push({ x: pos.x, z: pos.z, size: 1.2 });
      }
    }

    // Rocks (size ~0.8)
    for (let i = 0; i < counts.rocks; i++) {
      const pos = getRandomPosition(0.8);
      if (pos) {
        this.addRock(pos.x, pos.z);
        positions.push({ x: pos.x, z: pos.z, size: 0.8 });
      }
    }

    // Crates (size ~0.6)
    for (let i = 0; i < counts.crates; i++) {
      const pos = getRandomPosition(0.6);
      if (pos) {
        this.addCrate(pos.x, pos.z);
        positions.push({ x: pos.x, z: pos.z, size: 0.6 });
      }
    }

    console.log(`🌳 Environment spawned: ${this.obstacles.length} obstacles`);
  }

  // ─── Obstacle Creators ─────────────────────────────────────────────

  /**
   * Create a tree at (x, z) with trunk and leaves.
   * Collision: a large cylinder covering the entire tree (leaves included).
   */
  addTree(x, z) {
    const group = new THREE.Group();

    // Trunk – cylinder
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.2, 1.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x8b5a2b,
      roughness: 0.8,
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.6;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    // Leaves – three stacked cones
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x2e8b57,
      roughness: 0.6,
    });
    const heights = [0.4, 0.3, 0.25];
    const radii = [0.6, 0.45, 0.3];
    for (let i = 0; i < 3; i++) {
      const coneGeo = new THREE.ConeGeometry(radii[i], heights[i], 6);
      const cone = new THREE.Mesh(coneGeo, leafMat);
      cone.position.y = 1.2 + i * 0.3;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);
    }

    group.position.set(x, this.groundY, z);
    this.scene.add(group);

    // Collider: large cylinder covering the whole tree (trunk + leaves)
    // Radius 0.8 covers the widest leaves, height 2.0 covers from ground to top.
    const collider = {
      type: "cylinder",
      center: new THREE.Vector3(x, this.groundY + 1.0, z),
      radius: 0.8,
      height: 2.0,
      intersects: (point, radius) => {
        const dx = point.x - x;
        const dz = point.z - z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist > radius + 0.8) return false;
        // Vertical range: groundY to groundY + 2.0
        if (point.y < this.groundY || point.y > this.groundY + 2.0)
          return false;
        return true;
      },
    };
    this.colliders.push(collider);
    this.obstacles.push({ meshes: group.children, group, collider });
  }

  /**
   * Create a rock at (x, z) using DodecahedronGeometry.
   * Collision: sphere slightly larger than visual.
   */
  addRock(x, z) {
    const geo = new THREE.DodecahedronGeometry(0.5, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x808080,
      roughness: 0.9,
      metalness: 0.1,
      flatShading: true,
    });
    const rock = new THREE.Mesh(geo, mat);
    rock.position.set(x, this.groundY + 0.4, z);
    rock.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI,
    );
    rock.castShadow = true;
    rock.receiveShadow = true;
    this.scene.add(rock);

    // Collider: sphere with radius 0.6 (slightly larger than visual)
    const collider = {
      type: "sphere",
      center: new THREE.Vector3(x, this.groundY + 0.4, z),
      radius: 0.6,
      intersects: (point, radius) => {
        const dx = point.x - x;
        const dy = point.y - (this.groundY + 0.4);
        const dz = point.z - z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        return dist < radius + 0.6;
      },
    };
    this.colliders.push(collider);
    this.obstacles.push({ meshes: [rock], group: rock, collider });
  }

  /**
   * Create a crate at (x, z) using BoxGeometry.
   * Collision: box with half-size 0.4 (slightly larger than visual).
   */
  addCrate(x, z) {
    const geo = new THREE.BoxGeometry(0.7, 0.7, 0.7);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc68b5b,
      roughness: 0.7,
      flatShading: true,
    });
    const crate = new THREE.Mesh(geo, mat);
    crate.position.set(x, this.groundY + 0.35, z);
    crate.rotation.y = Math.random() * Math.PI * 2;
    crate.castShadow = true;
    crate.receiveShadow = true;
    this.scene.add(crate);

    // Collider: box with half-size 0.4
    const halfSize = 0.4;
    const collider = {
      type: "box",
      center: new THREE.Vector3(x, this.groundY + 0.35, z),
      halfSize: new THREE.Vector3(halfSize, halfSize, halfSize),
      intersects: (point, radius) => {
        const dx = Math.abs(point.x - x);
        const dy = Math.abs(point.y - (this.groundY + 0.35));
        const dz = Math.abs(point.z - z);
        const rx = halfSize + radius;
        const ry = halfSize + radius;
        const rz = halfSize + radius;
        if (dx > rx || dy > ry || dz > rz) return false;
        return true;
      },
    };
    this.colliders.push(collider);
    this.obstacles.push({ meshes: [crate], group: crate, collider });
  }

  /**
   * Check if a sphere at `point` with `radius` collides with any obstacle.
   * Returns the first collided obstacle's collider or null.
   */
  checkCollision(point, radius) {
    for (const collider of this.colliders) {
      if (collider.intersects(point, radius)) {
        return collider;
      }
    }
    return null;
  }

  /**
   * Get the flat list of all colliders for external use.
   */
  getColliders() {
    return this.colliders;
  }
}
