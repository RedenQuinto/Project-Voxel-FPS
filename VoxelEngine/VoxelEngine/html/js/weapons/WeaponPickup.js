import * as THREE from "three";

export class WeaponPickup {
  constructor(scene, position) {
    this.scene = scene;
    this.position = position.clone();
    this.position.y += 0.2;
    this.mesh = null;
    this.bobPhase = Math.random() * Math.PI * 2;
    this.initialY = this.position.y;
    this.radius = 1.5; // increased for testing

    this.buildMesh();
    console.log("[WeaponPickup] Created at", this.position);
  }

  buildMesh() {
    const group = new THREE.Group();

    const bodyGeo = new THREE.BoxGeometry(0.3, 0.15, 0.5);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x222222,
      roughness: 0.4,
      metalness: 0.6,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(0, 0.1, 0);
    group.add(body);

    const barrelGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.3);
    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x444444,
      metalness: 0.8,
      roughness: 0.2,
    });
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.3);
    group.add(barrel);

    const stockGeo = new THREE.BoxGeometry(0.08, 0.08, 0.2);
    const stockMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const stock = new THREE.Mesh(stockGeo, stockMat);
    stock.position.set(0, 0.05, -0.25);
    group.add(stock);

    const gripGeo = new THREE.BoxGeometry(0.06, 0.12, 0.06);
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
    const grip = new THREE.Mesh(gripGeo, gripMat);
    grip.position.set(0, -0.05, 0);
    group.add(grip);

    const magGeo = new THREE.BoxGeometry(0.08, 0.12, 0.04);
    const magMat = new THREE.MeshStandardMaterial({ color: 0x444444 });
    const mag = new THREE.Mesh(magGeo, magMat);
    mag.position.set(0, -0.02, 0.08);
    group.add(mag);

    const ringGeo = new THREE.TorusGeometry(0.12, 0.015, 8, 16);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xff6600,
      emissive: 0xff4400,
      emissiveIntensity: 0.5,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.15;
    group.add(ring);

    group.position.copy(this.position);
    group.castShadow = true;
    group.receiveShadow = true;

    this.mesh = group;
    this.scene.add(group);
  }

  update(delta) {
    this.bobPhase += delta * 1.5;
    const bobOffset = Math.sin(this.bobPhase) * 0.1;
    this.mesh.position.y = this.initialY + bobOffset;
    this.mesh.rotation.y += delta * 0.8;
  }

  getPosition() {
    return this.mesh.position.clone();
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.children.forEach((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
    console.log("[WeaponPickup] Disposed");
  }
}
