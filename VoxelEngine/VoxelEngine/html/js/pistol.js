import * as THREE from "three";

export class Pistol {
  constructor(camera, scene) {
    this.camera = camera;
    this.scene = scene;

    this.group = new THREE.Group();
    this.buildPistol();
    this.scene.add(this.group);

    // Visible position (lower-right, closer to center)
    this.positionOffset = new THREE.Vector3(0.4, -0.25, -0.6);
    this.rotationOffset = new THREE.Euler(-0.05, -0.15, 0.05);
    this.time = 0;
    this.bobSpeed = 8.0;
    this.bobAmplitude = 0.005;
    this.idleSway = { x: 0, y: 0, z: 0 };
  }

  buildPistol() {
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x2a2a2a,
      roughness: 0.6,
      metalness: 0.3,
    });
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0x4a4a4a,
      roughness: 0.5,
      metalness: 0.2,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      roughness: 0.8,
    });
    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x333333,
      roughness: 0.4,
      metalness: 0.5,
    });

    const scale = 1.2; // larger for visibility

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.12 * scale, 0.06 * scale, 0.3 * scale),
      darkMat,
    );
    body.position.set(0, 0.02 * scale, -0.05 * scale);
    this.group.add(body);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025 * scale, 0.025 * scale, 0.25 * scale, 8),
      barrelMat,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02 * scale, -0.2 * scale);
    this.group.add(barrel);

    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03 * scale, 0.035 * scale, 0.04 * scale, 8),
      barrelMat,
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.02 * scale, -0.32 * scale);
    this.group.add(tip);

    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.06 * scale, 0.12 * scale, 0.04 * scale),
      gripMat,
    );
    grip.position.set(0, -0.06 * scale, 0.1 * scale);
    grip.rotation.x = 0.2;
    this.group.add(grip);

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.04 * scale, 0.02 * scale, 0.03 * scale),
      darkMat,
    );
    guard.position.set(0, -0.02 * scale, 0.06 * scale);
    this.group.add(guard);

    for (let i = 0; i < 3; i++) {
      const serr = new THREE.Mesh(
        new THREE.BoxGeometry(0.02 * scale, 0.01 * scale, 0.02 * scale),
        lightMat,
      );
      serr.position.set(0, 0.05 * scale, -0.1 * scale + i * 0.04 * scale);
      this.group.add(serr);
    }

    const sight = new THREE.Mesh(
      new THREE.BoxGeometry(0.02 * scale, 0.01 * scale, 0.015 * scale),
      lightMat,
    );
    sight.position.set(0, 0.05 * scale, 0.1 * scale);
    this.group.add(sight);

    const fsight = new THREE.Mesh(
      new THREE.BoxGeometry(0.015 * scale, 0.015 * scale, 0.015 * scale),
      lightMat,
    );
    fsight.position.set(0, 0.05 * scale, -0.15 * scale);
    this.group.add(fsight);

    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xffaa00,
      emissive: 0xff4400,
      emissiveIntensity: 0.1,
    });
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.01 * scale, 6, 6),
      glowMat,
    );
    glow.position.set(0, 0.02 * scale, -0.34 * scale);
    this.group.add(glow);
  }

  update(delta, playerPos, isMoving) {
    this.time += delta;

    const swayAmount = 0.002;
    this.idleSway.x = Math.sin(this.time * 0.5) * swayAmount;
    this.idleSway.y = Math.sin(this.time * 0.7 + 1.2) * swayAmount * 0.6;
    this.idleSway.z = Math.sin(this.time * 0.3 + 0.8) * swayAmount * 0.3;

    let bobX = 0,
      bobY = 0;
    if (isMoving) {
      const bobSpeed = this.bobSpeed;
      const bobAmp = this.bobAmplitude;
      bobX = Math.sin(this.time * bobSpeed) * bobAmp;
      bobY = Math.cos(this.time * bobSpeed * 2) * bobAmp * 0.5;
    }

    const pos = new THREE.Vector3().copy(this.positionOffset);
    pos.x += this.idleSway.x + bobX;
    pos.y += this.idleSway.y + bobY;
    pos.z += this.idleSway.z;

    const camPos = this.camera.position;
    const camQuat = this.camera.quaternion;

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camQuat);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camQuat);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camQuat);

    this.group.position.copy(camPos);
    this.group.position.add(forward.clone().multiplyScalar(pos.z));
    this.group.position.add(right.clone().multiplyScalar(pos.x));
    this.group.position.add(up.clone().multiplyScalar(pos.y));

    this.group.quaternion.copy(camQuat);
    const euler = new THREE.Euler().setFromQuaternion(this.group.quaternion);
    euler.x += this.rotationOffset.x + this.idleSway.x * 0.1;
    euler.y += this.rotationOffset.y + this.idleSway.y * 0.1;
    euler.z += this.rotationOffset.z;
    this.group.quaternion.setFromEuler(euler);
  }
}
