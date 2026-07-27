/**
 * MobileControls – Main orchestrator for touch controls.
 * Only instantiated on touch devices.
 */

import { MobileJoystick } from "./MobileJoystick.js";
import { MobileButtons } from "./MobileButtons.js";
import { MobileCamera } from "./MobileCamera.js";

export class MobileControls {
  constructor(params) {
    this.player = params.player;
    this.weapon = params.weapon;
    this.enemy = params.enemy;
    this.scene = params.scene;
    this.camera = params.camera;
    this.renderer = params.renderer;
    this.joystickZone = params.joystickZone;

    // Create joystick
    this.joystick = new MobileJoystick({
      zone: this.joystickZone,
      onMove: (dir) => {
        // optional callback
      },
    });

    // Buttons
    this.buttons = new MobileButtons({
      fireBtn: params.fireBtn,
      jumpBtn: params.jumpBtn,
      pauseBtn: params.pauseBtn,
      onFire: params.shoot,
      onJump: params.jump,
      onPause: () => {
        if (this._isPaused) {
          params.resumeGame();
        } else {
          params.pauseGame();
        }
        this._isPaused = !this._isPaused;
      },
    });

    // Camera drag (right side) – pass joystickZone to avoid conflicts
    this.cameraControl = new MobileCamera({
      renderer: params.renderer,
      player: params.player,
      joystickZone: this.joystickZone,
    });

    this._isPaused = false;
    this.keysRef = null;
  }

  setKeysRef(keys) {
    this.keysRef = keys;
    this.joystick.setKeysRef(keys);
  }

  setPaused(paused) {
    this._isPaused = paused;
  }

  dispose() {
    this.joystick.destroy();
    this.buttons.destroy();
    this.cameraControl.destroy();
  }
}
