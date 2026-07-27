/**
 * MobileJoystick – Wrapper for NippleJS.
 * Provides analog movement input.
 */

export class MobileJoystick {
  constructor(params) {
    this.zone = params.zone;
    this.onMove = params.onMove || (() => {});
    this.deadZone = params.deadZone || 0.1;
    this.keysRef = null;

    if (typeof nipplejs === "undefined") {
      console.error("❌ NippleJS not loaded! Joystick will not work.");
      return;
    }

    console.log("📱 Creating NippleJS joystick...");
    this.nipple = nipplejs.create({
      zone: this.zone,
      mode: "static",
      position: { left: "50%", top: "50%" },
      color: "white",
      size: 120,
      restJoystick: true,
      shape: "circle",
      dynamicPage: true,
    });

    this.nipple.on("move", (evt, data) => {
      let x = data.vector.x || 0;
      let y = data.vector.y || 0;

      // Apply dead zone
      const len = Math.sqrt(x * x + y * y);
      if (len < this.deadZone) {
        x = 0;
        y = 0;
      }

      if (this.keysRef) {
        // 🎯 FIX: Swap vertical mapping (up → forward, down → backward)
        // Horizontal (x) remains correct.
        this.keysRef.w = y > 0.1; // forward when joystick is pulled DOWN
        this.keysRef.s = y < -0.1; // backward when joystick is pushed UP
        this.keysRef.a = x < -0.1; // left (correct)
        this.keysRef.d = x > 0.1; // right (correct)
      } else {
        console.warn("⚠️ Joystick: keysRef is null – movement will not work.");
      }

      this.onMove({ x, y });
    });

    this.nipple.on("end", () => {
      if (this.keysRef) {
        this.keysRef.w = false;
        this.keysRef.s = false;
        this.keysRef.a = false;
        this.keysRef.d = false;
      }
      this.onMove({ x: 0, y: 0 });
    });

    console.log("✅ NippleJS joystick created.");
  }

  setKeysRef(keys) {
    this.keysRef = keys;
    console.log("📌 Joystick received keys reference:", keys);
  }

  destroy() {
    if (this.nipple) {
      this.nipple.destroy();
      this.nipple = null;
    }
  }
}
