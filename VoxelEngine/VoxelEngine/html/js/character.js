/**
 * Character Loader – Integrates 3D models (Character_01.glb + pistol.glb)
 *
 * Responsibilities:
 * - Load Character_01.glb (full body) and pistol.glb
 * - Attach pistol to right hand (or fallback holder)
 * - Provide muzzle position for bullet spawning
 * - Cast shadows, follow player position/rotation
 * - Support future animations (skeleton, bones)
 * - Fallback to primitives if GLB fails
 */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

export class Character {
  /**
   * @param {Object} params
   * @param {THREE.Scene} params.scene
   * @param {THREE.Camera} params.camera
   * @param {Object} params.player - reference with .position, .yaw, .pitch
   * @param {number} params.groundY
   * @param {number} params.eyeHeight
   */
  constructor(params) {
    this.scene = params.scene;
    this.camera = params.camera;
    this.player = params.player;
    this.groundY = params.groundY || 0;
    this.eyeHeight = params.eyeHeight || 1.6;

    // Main groups
    this.bodyGroup = new THREE.Group(); // full character
    this.armsGroup = new THREE.Group(); // first‑person arms/weapon (attached to camera)
    this.scene.add(this.bodyGroup);
    this.camera.add(this.armsGroup);

    // Weapon holder (for pistol)
    this.weaponHolder = new THREE.Object3D();
    this.weaponHolder.name = "weaponHolder";
    this.armsGroup.add(this.weaponHolder);

    // Muzzle point (for bullet spawning)
    this.muzzle = new THREE.Object3D();
    this.muzzle.name = "muzzle";
    // Default position (fallback)
    this.muzzle.position.set(0.3, -0.1, -0.6);
    this.weaponHolder.add(this.muzzle);

    // Model references
    this.characterModel = null;
    this.pistolModel = null;
    this.fallbackBody = null;
    this.fallbackPistol = null;

    // Animation support
    this.mixer = null;
    this.animations = new Map();
    this.currentAnimation = null;

    this.isLoaded = false;
    this.loadingPromise = null;

    // Default positions
    this.bodyGroup.position.y = this.groundY;
    this.armsGroup.position.set(0.15, -0.2, -0.3);
    this.armsGroup.rotation.x = -0.1;

    // Load immediately
    this.load();
  }

  /**
   * Load all GLB models asynchronously.
   */
  async load() {
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        const loader = new GLTFLoader();
        // Draco support (optional)
        const dracoLoader = new DRACOLoader();
        dracoLoader.setDecoderPath(
          "https://www.gstatic.com/draco/versioned/decoders/1.5.6/",
        );
        loader.setDRACOLoader(dracoLoader);

        // ✅ Corrected pistol path
        const [charResult, pistolResult] = await Promise.all([
          this.loadModel(loader, "assets/models/Character_01.glb"),
          this.loadModel(loader, "assets/weapons/pistol.glb"),
        ]);

        // ── Character ──
        if (charResult) {
          this.characterModel = charResult.scene;
          this.setupModel(this.characterModel);
          this.bodyGroup.add(this.characterModel);

          // Store animations if present
          if (charResult.animations && charResult.animations.length) {
            this.setupAnimations(charResult.animations);
          }

          // Find right hand bone (if skeleton exists)
          const rightHand =
            this.findBone(this.characterModel, "right_hand") ||
            this.findBone(this.characterModel, "RightHand") ||
            this.findBone(this.characterModel, "hand_r");
          if (rightHand) {
            this.handBone = rightHand;
          }
        } else {
          console.warn("⚠️ Character_01.glb not found, using fallback body.");
          this.fallbackBody = this.createFallbackBody();
          this.bodyGroup.add(this.fallbackBody);
        }

        // ── Pistol ──
        if (pistolResult) {
          this.pistolModel = pistolResult.scene;
          this.setupModel(this.pistolModel);

          // Attach pistol to hand bone (if found) else to weaponHolder
          if (this.handBone) {
            this.handBone.add(this.pistolModel);
            // Adjust position relative to hand
            this.pistolModel.position.set(0, 0, 0);
            this.pistolModel.rotation.set(0, 0, 0);
          } else {
            // Attach to weaponHolder (fallback)
            this.weaponHolder.add(this.pistolModel);
            this.pistolModel.position.set(0.15, -0.05, -0.15);
            this.pistolModel.rotation.set(0, 0, 0);
          }

          // Try to find muzzle point inside pistol model
          const muzzle = this.findMuzzle(this.pistolModel);
          if (muzzle) {
            // Replace our muzzle with the found one
            this.muzzle.parent.remove(this.muzzle);
            this.muzzle = muzzle;
          }
        } else {
          console.warn("⚠️ pistol.glb not found, using fallback pistol.");
          this.fallbackPistol = this.createFallbackPistol();
          // Attach to weaponHolder
          this.weaponHolder.add(this.fallbackPistol);
          this.fallbackPistol.position.set(0.15, -0.05, -0.15);
          this.fallbackPistol.rotation.set(0, 0, 0);
        }

        // ── Setup animation mixer ──
        if (this.characterModel && this.characterModel.animations) {
          this.mixer = new THREE.AnimationMixer(this.characterModel);
          this.characterModel.animations.forEach((clip) => {
            const action = this.mixer.clipAction(clip);
            this.animations.set(clip.name, action);
          });
        }

        this.isLoaded = true;
        console.log("✅ Character system ready with 3D models.");
      } catch (error) {
        console.error("❌ Character load error:", error);
        // Ensure fallbacks exist
        if (!this.fallbackBody) {
          this.fallbackBody = this.createFallbackBody();
          this.bodyGroup.add(this.fallbackBody);
        }
        if (!this.fallbackPistol) {
          this.fallbackPistol = this.createFallbackPistol();
          this.weaponHolder.add(this.fallbackPistol);
          this.fallbackPistol.position.set(0.15, -0.05, -0.15);
          this.fallbackPistol.rotation.set(0, 0, 0);
        }
        this.isLoaded = false;
      }
    })();

    return this.loadingPromise;
  }

  /**
   * Load a single GLB with error handling.
   */
  loadModel(loader, path) {
    return new Promise((resolve) => {
      loader.load(
        path,
        (gltf) => resolve(gltf),
        undefined,
        (error) => {
          console.warn(`⚠️ Failed to load ${path}:`, error.message || error);
          resolve(null);
        },
      );
    });
  }

  /**
   * Setup model: enable shadows and prepare for animations.
   */
  setupModel(model) {
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        if (node.material) {
          node.material.shadowSide = THREE.FrontSide;
        }
      }
    });
  }

  /**
   * Find a bone by name (case-insensitive).
   */
  findBone(model, name) {
    let result = null;
    model.traverse((node) => {
      if (node.isBone && node.name.toLowerCase().includes(name.toLowerCase())) {
        result = node;
      }
    });
    return result;
  }

  /**
   * Find a muzzle point (by name or by position).
   */
  findMuzzle(model) {
    let muzzle = null;
    model.traverse((node) => {
      if (
        node.isObject3D &&
        (node.name.toLowerCase().includes("muzzle") ||
          node.name.toLowerCase().includes("barrel"))
      ) {
        muzzle = node;
      }
    });
    return muzzle;
  }

  /**
   * Setup animations from GLTF clips.
   */
  setupAnimations(animations) {
    if (!this.mixer) {
      this._pendingAnimations = animations;
      return;
    }
    animations.forEach((clip) => {
      const action = this.mixer.clipAction(clip);
      this.animations.set(clip.name, action);
    });
  }

  // ─── Fallback Creators (visible primitives) ──────────────────────────

  createFallbackBody() {
    const group = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xf5d0b8,
      roughness: 0.5,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x2c3e50,
      roughness: 0.7,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0x3498db,
      roughness: 0.5,
    });
    const shoesMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      roughness: 0.8,
    });

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.3),
      shirtMat,
    );
    torso.position.set(0, 0.9, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), skinMat);
    head.position.set(0, 1.3, 0);
    head.castShadow = true;
    head.receiveShadow = true;
    group.add(head);

    const legL = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.5, 0.12),
      pantsMat,
    );
    legL.position.set(-0.12, 0.45, 0);
    legL.castShadow = true;
    legL.receiveShadow = true;
    group.add(legL);

    const legR = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.5, 0.12),
      pantsMat,
    );
    legR.position.set(0.12, 0.45, 0);
    legR.castShadow = true;
    legR.receiveShadow = true;
    group.add(legR);

    const shoeL = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, 0.2),
      shoesMat,
    );
    shoeL.position.set(-0.12, 0.18, 0.04);
    shoeL.castShadow = true;
    shoeL.receiveShadow = true;
    group.add(shoeL);

    const shoeR = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, 0.2),
      shoesMat,
    );
    shoeR.position.set(0.12, 0.18, 0.04);
    shoeR.castShadow = true;
    shoeR.receiveShadow = true;
    group.add(shoeR);

    const armL = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.4, 0.06),
      skinMat,
    );
    armL.position.set(-0.3, 0.85, 0);
    armL.castShadow = true;
    armL.receiveShadow = true;
    group.add(armL);

    const armR = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.4, 0.06),
      skinMat,
    );
    armR.position.set(0.3, 0.85, 0);
    armR.castShadow = true;
    armR.receiveShadow = true;
    group.add(armR);

    return group;
  }

  createFallbackPistol() {
    const group = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x444444,
      roughness: 0.4,
      metalness: 0.7,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x222222,
      roughness: 0.6,
    });

    // Barrel
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.025, 0.2, 6),
      metalMat,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0, 0.1);
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    group.add(barrel);

    // Grip
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.08, 0.03),
      darkMat,
    );
    grip.position.set(0, -0.04, -0.04);
    grip.castShadow = true;
    grip.receiveShadow = true;
    group.add(grip);

    // Slide
    const slide = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.03, 0.12),
      metalMat,
    );
    slide.position.set(0, 0.015, 0.04);
    slide.castShadow = true;
    slide.receiveShadow = true;
    group.add(slide);

    // Muzzle point
    const muzzle = new THREE.Object3D();
    muzzle.name = "muzzle";
    muzzle.position.set(0, 0.01, 0.2);
    group.add(muzzle);

    return group;
  }

  // ─── Public API ──────────────────────────────────────────────────────

  /**
   * Update character each frame.
   * @param {number} delta
   */
  update(delta) {
    // Update animations
    if (this.mixer) {
      this.mixer.update(delta);
    }

    // Sync body with player position/rotation
    if (this.player) {
      const pos = this.player.position;
      if (pos) {
        this.bodyGroup.position.x = pos.x;
        this.bodyGroup.position.z = pos.z;
        this.bodyGroup.position.y = this.groundY;
        if (this.player.yaw !== undefined) {
          this.bodyGroup.rotation.y = this.player.yaw;
        }
      }
    }
  }

  /**
   * Get the world position of the muzzle (for bullet spawning).
   * @returns {THREE.Vector3}
   */
  getMuzzlePosition() {
    const worldPos = new THREE.Vector3();
    this.muzzle.getWorldPosition(worldPos);
    return worldPos;
  }

  /**
   * Get the world quaternion of the muzzle (for bullet direction).
   * @returns {THREE.Quaternion}
   */
  getMuzzleQuaternion() {
    const worldQuat = new THREE.Quaternion();
    this.muzzle.getWorldQuaternion(worldQuat);
    return worldQuat;
  }

  /**
   * Play an animation.
   */
  playAnimation(name, fadeIn = 0.2, weight = 1.0) {
    if (!this.mixer) return;
    const action = this.animations.get(name);
    if (!action) {
      console.warn(`⚠️ Animation "${name}" not found.`);
      return;
    }
    if (this.currentAnimation !== name) {
      if (this.currentAnimation) {
        const prev = this.animations.get(this.currentAnimation);
        if (prev) prev.fadeOut(fadeIn);
      }
      action.reset().fadeIn(fadeIn).setWeight(weight).play();
      this.currentAnimation = name;
    }
  }

  stopAnimation(name, fadeOut = 0.2) {
    if (!this.mixer) return;
    const action = this.animations.get(name);
    if (action) {
      action.fadeOut(fadeOut);
      if (this.currentAnimation === name) this.currentAnimation = null;
    }
  }

  stopAllAnimations() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.currentAnimation = null;
    }
  }

  dispose() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    this.animations.clear();

    const disposeModel = (model) => {
      if (!model) return;
      model.traverse((node) => {
        if (node.isMesh) {
          node.geometry?.dispose();
          if (Array.isArray(node.material)) {
            node.material.forEach((m) => m.dispose());
          } else {
            node.material?.dispose();
          }
        }
      });
      this.scene.remove(model);
    };

    disposeModel(this.characterModel);
    disposeModel(this.pistolModel);
    disposeModel(this.fallbackBody);
    disposeModel(this.fallbackPistol);

    this.bodyGroup.remove(...this.bodyGroup.children);
    this.armsGroup.remove(...this.armsGroup.children);
    this.scene.remove(this.bodyGroup);
    this.camera.remove(this.armsGroup);
    this.isLoaded = false;
  }
}
