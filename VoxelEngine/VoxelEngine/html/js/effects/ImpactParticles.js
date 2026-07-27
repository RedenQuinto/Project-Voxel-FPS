import ParticleManager from "./ParticleManager.js";

let particleManager = null;

export function initParticleSystem(scene, world) {
  particleManager = new ParticleManager(scene, world);
}

export function spawnImpact(
  position,
  normal,
  materialType = "ground",
  count = 15,
) {
  if (!particleManager) {
    console.warn("Particle system not initialized.");
    return;
  }
  const safeCount = Math.min(Math.max(count, 10), 20);
  particleManager.spawnImpact(position, normal, materialType, safeCount);
}

export function updateParticles(delta) {
  if (particleManager) {
    particleManager.update(delta);
  }
}

export function clearAllParticles() {
  if (particleManager) {
    particleManager.clearAll();
  }
}
