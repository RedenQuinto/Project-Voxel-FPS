/**
 * VoxelEngine – First‑person Sandbox with Environment & Collision
 * Now with Weapon Pickup System (Uzi / SMG) – DEBUGGED.
 */

import * as THREE from "three";
import * as CANNON from "cannon-es";
import { Weapon } from "./weapon.js";
import { Environment } from "./environment.js";
import { Enemy } from "./Enemy.js";
import { Character } from "./character.js";
import { MobileControls } from "./mobile/MobileControls.js";
import {
  initParticleSystem,
  spawnImpact,
  updateParticles,
} from "./effects/ImpactParticles.js";
import { WeaponManager } from "./weapons/WeaponManager.js";
import { Uzi } from "./weapons/Uzi.js";
import { WeaponSpawner } from "./weapons/WeaponSpawner.js";
import { WeaponUI } from "./weapons/WeaponUI.js";

// ─── Constants ──────────────────────────────────────────────────────────

const GRAVITY = -20.0;
const JUMP_SPEED = 8.0;
const MOVE_SPEED = 6.0;
const EYE_HEIGHT = 1.6;
const GROUND_Y = 0.0;
const PLAYER_RADIUS = 0.3;
const BULLET_RADIUS = 0.08;

// ─── Scene ─────────────────────────────────────────────────────────────

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

// ─── Camera ────────────────────────────────────────────────────────────

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
);
camera.position.set(0, EYE_HEIGHT, 5);

// ─── Renderer ──────────────────────────────────────────────────────────

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

// ─── Lights ────────────────────────────────────────────────────────────

const ambientLight = new THREE.AmbientLight(0x404060);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
sunLight.position.set(10, 20, 5);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.camera.near = 0.5;
sunLight.shadow.camera.far = 50;
sunLight.shadow.camera.left = -20;
sunLight.shadow.camera.right = 20;
sunLight.shadow.camera.top = 20;
sunLight.shadow.camera.bottom = -20;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0xccddff, 0.5);
fillLight.position.set(-10, 5, -10);
scene.add(fillLight);

// ─── Ground ──────────────────────────────────────────────────────────

const groundGeometry = new THREE.PlaneGeometry(100, 100);
const groundMaterial = new THREE.MeshStandardMaterial({
  color: 0x3a7d3a,
  roughness: 0.8,
  metalness: 0.0,
});
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2;
ground.position.y = GROUND_Y;
ground.receiveShadow = true;
scene.add(ground);

ground.userData.type = "ground";

const gridHelper = new THREE.GridHelper(100, 20, 0x888888, 0x444444);
gridHelper.position.y = GROUND_Y + 0.01;
scene.add(gridHelper);

// ─── Environment ─────────────────────────────────────────────────────

const environment = new Environment(scene, GROUND_Y);
environment.spawnRandom({ trees: 5, rocks: 3, crates: 2 }, 30, 5);

// ─── Player State ──────────────────────────────────────────────────

const player = {
  position: new THREE.Vector3(0, EYE_HEIGHT, 5),
  velocity: new THREE.Vector3(0, 0, 0),
  yaw: 0,
  pitch: 0,
  onGround: false,
  health: 5,
  maxHealth: 5,
};

// ─── Character (3D model) ─────────────────────────────────────────

const character = new Character({
  scene,
  camera,
  player,
  groundY: GROUND_Y,
  eyeHeight: EYE_HEIGHT,
});

// ─── Game State ────────────────────────────────────────────────────

const GameState = {
  START: "start",
  PLAYING: "playing",
  PAUSED: "paused",
  GAMEOVER: "gameover",
};

let currentState = GameState.START;
let isLocked = false;
let aiActive = false;

// ─── Weapon Manager ───────────────────────────────────────────────────

const weaponManager = new WeaponManager(scene, camera, GROUND_Y, character);
weaponManager.pistol.setCollisionCallback((point, radius) => {
  return environment.checkCollision(point, radius) !== null;
});

// ─── Enemy ─────────────────────────────────────────────────────────

const enemy = new Enemy({
  scene,
  camera,
  player,
  environment,
  groundY: GROUND_Y,
  spawnX: 8,
  spawnZ: 8,
});

// ─── Cannon‑es World for Particles ─────────────────────────────────

const world = new CANNON.World();
world.gravity.set(0, -10, 0);
world.broadphase = new CANNON.SAPBroadphase(world);
world.defaultContactMaterial.restitution = 0.3;
world.defaultContactMaterial.friction = 0.5;

// ─── Init Particle System ──────────────────────────────────────────

initParticleSystem(scene, world);

// ─── Weapon Pickup System ──────────────────────────────────────────

const weaponSpawner = new WeaponSpawner(scene, environment, GROUND_Y);
const weaponUI = new WeaponUI();

// Spawn one Uzi pickup
let uziPickup = weaponSpawner.spawn(25, 150);
console.log("[Main] Uzi pickup spawned:", uziPickup);

// ─── DOM References ────────────────────────────────────────────────

const startOverlay = document.getElementById("startOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const victoryOverlay = document.getElementById("victoryOverlay");
const heartsContainer = document.getElementById("heartsContainer");
const ammoCount = document.getElementById("ammoCount");
const reloadStatus = document.getElementById("reloadStatus");

const startButton = document.getElementById("startButton");
const resumeButton = document.getElementById("resumeButton");
const restartButton = document.getElementById("restartButton");
const mainMenuButton = document.getElementById("mainMenuButton");
const restartGameButton = document.getElementById("restartGameButton");
const victoryRestartButton = document.getElementById("victoryRestartButton");

// ─── Hearts UI ──────────────────────────────────────────────────────

function createHeartsUI() {
  if (!heartsContainer) return;
  heartsContainer.innerHTML = "";
  for (let i = 0; i < player.maxHealth; i++) {
    const heart = document.createElement("div");
    heart.className = "heart full";
    heart.dataset.index = i;
    heartsContainer.appendChild(heart);
  }
}

function updateHeartsUI() {
  if (!heartsContainer) return;
  const hearts = heartsContainer.querySelectorAll(".heart");
  hearts.forEach((heart, index) => {
    if (index < player.health) {
      heart.className = "heart full";
    } else {
      heart.className = "heart empty";
    }
  });
}

// ─── Ammo UI ────────────────────────────────────────────────────────

function updateAmmoUI() {
  if (!ammoCount || !reloadStatus) return;
  const currentWeapon = weaponManager.getCurrentWeapon();
  const current = currentWeapon.ammo ?? 0;
  const max = currentWeapon.maxAmmo ?? 0;
  ammoCount.textContent = `${current} / ${max}`;
  reloadStatus.textContent = currentWeapon.isReloading ? "Reloading..." : "";
  reloadStatus.style.display = currentWeapon.isReloading ? "block" : "none";
}

// ─── Start Screen ──────────────────────────────────────────────────

function showStartScreen() {
  resetGameState();
  currentState = GameState.START;
  aiActive = false;
  startOverlay.style.display = "flex";
  pauseOverlay.style.display = "none";
  gameOverOverlay.classList.remove("visible");
  victoryOverlay.classList.remove("visible");
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
}

function hideStartScreen() {
  startOverlay.style.display = "none";
}

startButton.addEventListener("click", () => {
  if (currentState === GameState.START) {
    hideStartScreen();
    currentState = GameState.PLAYING;
    aiActive = true;
    // Only request pointer lock on user click, not on ESC.
    if (!isMobile && !isLocked) {
      renderer.domElement.requestPointerLock();
    }
  }
});

// ─── Reset Game State ──────────────────────────────────────────────

function resetGameState() {
  player.health = player.maxHealth;
  player.position.set(0, EYE_HEIGHT, 5);
  player.velocity.set(0, 0, 0);
  player.yaw = 0;
  player.pitch = 0;
  player.onGround = false;

  enemy.respawn();
  enemy.controller?.reset?.();

  weaponManager.resetAmmo();
  // Respawn Uzi pickup
  if (uziPickup) {
    uziPickup.dispose();
  }
  uziPickup = weaponSpawner.spawn(25, 150);
  console.log("[Main] Reset – new Uzi pickup spawned");

  // Ensure pistol is equipped
  weaponManager.switchToPistol();

  updateHeartsUI();
  updateAmmoUI();

  gameOverOverlay.classList.remove("visible");
  victoryOverlay.classList.remove("visible");
}

// ─── Pause System ──────────────────────────────────────────────────

function pauseGame() {
  if (currentState !== GameState.PLAYING) return;
  currentState = GameState.PAUSED;
  pauseOverlay.style.display = "flex";
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
  enemy.stopAI?.();
}

function resumeGame() {
  if (currentState !== GameState.PAUSED) return;
  currentState = GameState.PLAYING;
  pauseOverlay.style.display = "none";
  // Only request pointer lock on user click (Resume button), not automatically.
  if (!isMobile && !isLocked) {
    renderer.domElement.requestPointerLock();
  }
  if (enemy.alive) {
    aiActive = true;
    enemy.startAI?.();
  }
}

function restartMatch() {
  resetGameState();
  currentState = GameState.PLAYING;
  aiActive = true;
  pauseOverlay.style.display = "none";
  // Only request pointer lock on user click.
  if (!isMobile && !isLocked) {
    renderer.domElement.requestPointerLock();
  }
}

function goToMainMenu() {
  pauseOverlay.style.display = "none";
  showStartScreen();
}

resumeButton.addEventListener("click", resumeGame);
restartButton.addEventListener("click", restartMatch);
mainMenuButton.addEventListener("click", goToMainMenu);

// ─── Game Over ──────────────────────────────────────────────────────

function showGameOver() {
  currentState = GameState.GAMEOVER;
  aiActive = false;
  enemy.stopAI?.();
  gameOverOverlay.classList.add("visible");
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
}

function showVictory() {
  currentState = GameState.GAMEOVER;
  aiActive = false;
  enemy.stopAI?.();
  victoryOverlay.classList.add("visible");
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
}

restartGameButton.addEventListener("click", restartMatch);
victoryRestartButton.addEventListener("click", restartMatch);

// ─── Jump & Shoot ──────────────────────────────────────────────────

function jump() {
  if (player.onGround && currentState === GameState.PLAYING) {
    player.velocity.y = JUMP_SPEED;
    player.onGround = false;
  }
}

function shoot() {
  if (currentState === GameState.PLAYING) {
    weaponManager.shoot();
  }
}

// ─── Keyboard Input Keys ───────────────────────────────────────────

const keys = {
  w: false,
  a: false,
  s: false,
  d: false,
  space: false,
};

// ─── Device Detection ──────────────────────────────────────────────

const isMobile = "ontouchstart" in window || navigator.maxTouchPoints > 0;

// ─── Mobile Controls ───────────────────────────────────────────────

let mobileControls = null;
if (isMobile) {
  console.log("📱 Mobile mode detected – initializing touch controls.");
  document.getElementById("mobileControls").style.display = "block";
  mobileControls = new MobileControls({
    player,
    weapon: weaponManager,
    enemy,
    scene,
    camera,
    renderer,
    pauseGame,
    resumeGame,
    jump,
    shoot,
    joystickZone: document.getElementById("joystickZone"),
    fireBtn: document.getElementById("fireBtn"),
    jumpBtn: document.getElementById("jumpBtn"),
    pauseBtn: document.getElementById("pauseBtnMobile"),
  });
  mobileControls.setKeysRef(keys);
  console.log("✅ Mobile controls initialized with keys reference:", keys);
}

// ─── Pointer Lock (desktop) ───────────────────────────────────────

document.addEventListener("pointerlockchange", () => {
  isLocked = document.pointerLockElement === renderer.domElement;
  console.log("[PointerLock] isLocked =", isLocked);
});

// Click on canvas to lock pointer (only if not locked and not mobile)
renderer.domElement.addEventListener("click", () => {
  if (!isMobile && currentState === GameState.PLAYING && !isLocked) {
    renderer.domElement.requestPointerLock();
  }
});

// ─── Keyboard Event Listeners ──────────────────────────────────────

document.addEventListener("keydown", (event) => {
  // Health test keys
  if (event.code === "KeyH") {
    if (
      currentState === GameState.PLAYING ||
      currentState === GameState.PAUSED
    ) {
      player.health = Math.max(0, player.health - 1);
      updateHeartsUI();
      if (player.health === 0) showGameOver();
      event.preventDefault();
    }
    return;
  }
  if (event.code === "KeyJ") {
    if (
      currentState === GameState.PLAYING ||
      currentState === GameState.PAUSED
    ) {
      player.health = Math.min(player.maxHealth, player.health + 1);
      updateHeartsUI();
      event.preventDefault();
    }
    return;
  }

  if (event.code === "Escape") {
    if (currentState === GameState.PLAYING) {
      pauseGame();
      event.preventDefault();
    } else if (currentState === GameState.PAUSED) {
      resumeGame();
      event.preventDefault();
    }
    return;
  }

  if (event.code === "KeyR") {
    if (currentState === GameState.PLAYING) {
      weaponManager.reload();
      event.preventDefault();
    }
    return;
  }

  if (isMobile) {
    event.preventDefault();
    return;
  }

  if (currentState !== GameState.PLAYING) {
    if (["KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    return;
  }

  switch (event.code) {
    case "KeyW":
      keys.w = true;
      event.preventDefault();
      break;
    case "KeyA":
      keys.a = true;
      event.preventDefault();
      break;
    case "KeyS":
      keys.s = true;
      event.preventDefault();
      break;
    case "KeyD":
      keys.d = true;
      event.preventDefault();
      break;
    case "Space":
      keys.space = true;
      event.preventDefault();
      jump();
      break;
  }
});

document.addEventListener("keyup", (event) => {
  if (isMobile) {
    event.preventDefault();
    return;
  }
  if (currentState !== GameState.PLAYING) {
    if (["KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    return;
  }
  switch (event.code) {
    case "KeyW":
      keys.w = false;
      event.preventDefault();
      break;
    case "KeyA":
      keys.a = false;
      event.preventDefault();
      break;
    case "KeyS":
      keys.s = false;
      event.preventDefault();
      break;
    case "KeyD":
      keys.d = false;
      event.preventDefault();
      break;
    case "Space":
      keys.space = false;
      event.preventDefault();
      break;
  }
});

// ─── Mouse Events (desktop) ────────────────────────────────────────

renderer.domElement.addEventListener("mousedown", (event) => {
  if (isMobile) return;
  if (event.button !== 0) return;
  if (currentState === GameState.PLAYING && isLocked) {
    weaponManager.startShooting();
    // For semi-auto weapons, we also fire once on click
    if (!weaponManager.getCurrentWeapon().autoFire) {
      shoot();
    }
  }
});

renderer.domElement.addEventListener("mouseup", (event) => {
  if (isMobile) return;
  if (event.button !== 0) return;
  weaponManager.stopShooting();
});

// ─── Mouse Look ────────────────────────────────────────────────────

document.addEventListener("mousemove", (event) => {
  if (isMobile) return;
  if (currentState !== GameState.PLAYING || !isLocked) return;
  const sensitivity = 0.002;
  player.yaw -= event.movementX * sensitivity;
  player.pitch -= event.movementY * sensitivity;
  player.pitch = Math.max(
    -Math.PI / 2 + 0.01,
    Math.min(Math.PI / 2 - 0.01, player.pitch),
  );
});

// ─── Window Resize ─────────────────────────────────────────────────

window.addEventListener("resize", () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});

// ─── Collision Resolution (player vs environment) ─────────────────

function resolvePlayerCollision() {
  const pos = player.position.clone();
  const radius = PLAYER_RADIUS;
  const isValid = (p) => environment.checkCollision(p, radius) === null;

  const testX = new THREE.Vector3(
    pos.x + player.velocity.x * 0.016,
    pos.y,
    pos.z,
  );
  if (isValid(testX)) pos.x = testX.x;
  else player.velocity.x = 0;

  const testZ = new THREE.Vector3(
    pos.x,
    pos.y,
    pos.z + player.velocity.z * 0.016,
  );
  if (isValid(testZ)) pos.z = testZ.z;
  else player.velocity.z = 0;

  player.position.copy(pos);
}

// ─── Helper: Spawn particles on bullet impact ─────────────────────

function spawnImpactParticles(origin, position, defaultType = "ground") {
  const direction = new THREE.Vector3()
    .subVectors(position, origin)
    .normalize();
  const distance = origin.distanceTo(position);
  const raycaster = new THREE.Raycaster(origin, direction, 0, distance + 0.1);
  const intersects = raycaster.intersectObjects(scene.children, true);

  if (intersects.length > 0) {
    const hit = intersects[0];
    const point = hit.point;
    const normal = hit.face.normal
      .clone()
      .transformDirection(hit.object.matrixWorld);
    let materialType = defaultType;
    let obj = hit.object;
    while (obj) {
      if (obj.userData && obj.userData.type) {
        materialType = obj.userData.type;
        break;
      }
      obj = obj.parent;
    }
    if (hit.object.userData.isEnemy) materialType = "enemy";
    spawnImpact(point, normal, materialType, 15);
  } else {
    spawnImpact(position, new THREE.Vector3(0, 1, 0), defaultType, 15);
  }
}

// ─── Animation Loop ──────────────────────────────────────────────────

const clock = new THREE.Clock();

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);

  updateAmmoUI();

  // Step the cannon world for particles
  world.step(1 / 60, delta, 3);
  updateParticles(delta);

  if (currentState === GameState.PLAYING) {
    // ─── Update current weapon ──────────────────────────────────────
    weaponManager.update(delta);

    // ─── Check if Uzi ran out of ammo ──────────────────────────────
    const currentWeapon = weaponManager.getCurrentWeapon();
    if (currentWeapon instanceof Uzi && currentWeapon.ammo <= 0) {
      console.log("[Main] Uzi empty – switching to pistol");
      weaponManager.switchToPistol();
      weaponUI.showWeaponSwitch("Pistol");
      // Respawn a new Uzi pickup somewhere else
      if (uziPickup) {
        uziPickup.dispose();
      }
      uziPickup = weaponSpawner.spawn(25, 150);
      console.log("[Main] New Uzi pickup spawned after empty");
    }

    // ─── Bullet vs Environment (with particles) ────────────────────
    const bullets = weaponManager.getBullets();
    for (let i = bullets.length - 1; i >= 0; i--) {
      const bullet = bullets[i];
      let bulletRemoved = false;

      if (environment.checkCollision(bullet.position, BULLET_RADIUS) !== null) {
        const origin =
          bullet.userData.origin ||
          bullet.position.clone().add(new THREE.Vector3(0, 0, -1));
        spawnImpactParticles(origin, bullet.position, "ground");
        weaponManager.removeBullet(bullet);
        bulletRemoved = true;
        continue;
      }

      if (!bulletRemoved && bullet.position.y <= GROUND_Y + BULLET_RADIUS) {
        spawnImpact(bullet.position, new THREE.Vector3(0, 1, 0), "ground", 15);
        weaponManager.removeBullet(bullet);
        bulletRemoved = true;
        continue;
      }
    }

    // ─── Bullet vs Enemy ─────────────────────────────────────────────
    if (aiActive && enemy.alive) {
      const enemyPos = enemy.getPosition();
      const enemyRadius = enemy.getRadius();
      const currentBullets = weaponManager.getBullets();
      for (let i = currentBullets.length - 1; i >= 0; i--) {
        const bullet = currentBullets[i];
        const dist = bullet.position.distanceTo(enemyPos);
        if (dist < enemyRadius + 0.2) {
          const normal = new THREE.Vector3()
            .subVectors(bullet.position, enemyPos)
            .normalize();
          spawnImpact(bullet.position, normal, "enemy", 15);
          enemy.takeDamage(1);
          weaponManager.removeBullet(bullet);
          if (!enemy.alive) {
            showVictory();
          }
        }
      }
    }

    // ─── Enemy bullets vs Player ────────────────────────────────────
    if (aiActive && enemy.alive) {
      const enemyBullets = enemy.weapon.getBullets();
      const playerPos = player.position;
      const playerRadius = 0.3;
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const bullet = enemyBullets[i];
        const dist = bullet.position.distanceTo(playerPos);
        if (dist < playerRadius + 0.2) {
          player.health = Math.max(0, player.health - 1);
          updateHeartsUI();
          enemy.weapon.removeBullet(bullet);
          if (player.health === 0) {
            showGameOver();
            break;
          }
        }
      }
    }

    // ─── Player physics & movement ──────────────────────────────────
    player.velocity.y += GRAVITY * delta;

    const forward = new THREE.Vector3(
      -Math.sin(player.yaw),
      0,
      -Math.cos(player.yaw),
    );
    const right = new THREE.Vector3(
      Math.cos(player.yaw),
      0,
      -Math.sin(player.yaw),
    );

    const moveX = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    const moveZ = (keys.s ? 1 : 0) - (keys.w ? 1 : 0);

    const moveDirection = new THREE.Vector3()
      .addScaledVector(forward, -moveZ)
      .addScaledVector(right, moveX)
      .normalize();

    player.velocity.x = moveDirection.x * MOVE_SPEED;
    player.velocity.z = moveDirection.z * MOVE_SPEED;

    player.position.x += player.velocity.x * delta;
    player.position.y += player.velocity.y * delta;
    player.position.z += player.velocity.z * delta;

    const minY = GROUND_Y + EYE_HEIGHT;
    if (player.position.y < minY) {
      player.position.y = minY;
      player.velocity.y = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }

    resolvePlayerCollision();

    camera.position.copy(player.position);
    const euler = new THREE.Euler(player.pitch, player.yaw, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);

    character.update(delta);

    // ─── Enemy AI update ─────────────────────────────────────────────
    if (aiActive && enemy.alive) {
      enemy.update(delta);
    } else if (currentState === GameState.GAMEOVER) {
      enemy.stopAI?.();
    }

    // ─── Weapon Pickup Detection (DEBUGGED) ──────────────────────────
    if (uziPickup && currentState === GameState.PLAYING) {
      const pickupPos = uziPickup.getPosition();
      const distToPickup = player.position.distanceTo(pickupPos);
      // Log distance every 60 frames to avoid spam
      if (Math.floor(performance.now() / 100) % 10 === 0) {
        console.log(
          `[Main] Distance to Uzi pickup: ${distToPickup.toFixed(2)} (radius: ${uziPickup.radius})`,
        );
      }
      if (distToPickup < uziPickup.radius) {
        // use the pickup's radius
        console.log("[Main] Pickup detected! Collecting Uzi...");
        // Collect the Uzi
        const uzi = new Uzi(scene, camera, GROUND_Y, character);
        uzi.setCollisionCallback((point, radius) => {
          return environment.checkCollision(point, radius) !== null;
        });
        weaponManager.switchTo(uzi);
        console.log(
          "[Main] Switched to Uzi. Current weapon:",
          weaponManager.getCurrentWeapon(),
        );
        weaponUI.showNotification(
          "🔫 Uzi Acquired!",
          "Automatic Weapon Equipped",
        );
        // Remove pickup
        uziPickup.dispose();
        uziPickup = null;
        console.log("[Main] Uzi pickup removed.");
      }
    }

    // ─── Update pickup animation ────────────────────────────────────
    if (uziPickup) {
      uziPickup.update(delta);
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();

// ─── Initial State ─────────────────────────────────────────────────

startOverlay.style.display = "flex";
pauseOverlay.style.display = "none";
gameOverOverlay.classList.remove("visible");
victoryOverlay.classList.remove("visible");
createHeartsUI();
updateHeartsUI();
updateAmmoUI();

console.log(
  "🕹️ VoxelEngine loaded – mobile support " +
    (isMobile ? "ENABLED" : "DISABLED"),
);
