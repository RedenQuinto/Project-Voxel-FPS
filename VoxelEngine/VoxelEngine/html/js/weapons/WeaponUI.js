export class WeaponUI {
  constructor() {
    this.notificationElement = null;
    this.notificationTimer = null;
    this.createNotificationElement();
    console.log("[WeaponUI] Initialized");
  }

  createNotificationElement() {
    const el = document.createElement("div");
    el.id = "weaponNotification";
    el.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0,0,0,0.8);
            color: white;
            padding: 20px 30px;
            border-radius: 8px;
            font-size: 24px;
            text-align: center;
            pointer-events: none;
            z-index: 1000;
            opacity: 0;
            transition: opacity 0.3s ease;
            border: 2px solid #ffaa44;
            box-shadow: 0 0 20px rgba(255,170,68,0.3);
            font-family: 'Arial', sans-serif;
        `;
    document.body.appendChild(el);
    this.notificationElement = el;
    console.log("[WeaponUI] Notification element created");
  }

  showNotification(title, subtitle = "") {
    console.log("[WeaponUI] showNotification called:", title, subtitle);
    const el = this.notificationElement;
    if (!el) {
      console.error("[WeaponUI] Notification element missing");
      return;
    }
    el.innerHTML = `<div style="font-size: 28px; margin-bottom: 6px;">${title}</div>
                        ${subtitle ? `<div style="font-size: 16px; color: #aaa;">${subtitle}</div>` : ""}`;
    el.style.opacity = "1";
    clearTimeout(this.notificationTimer);
    this.notificationTimer = setTimeout(() => {
      el.style.opacity = "0";
    }, 2000);
  }

  showWeaponSwitch(weaponName) {
    this.showNotification(`🔄 ${weaponName} Equipped`);
  }

  dispose() {
    if (this.notificationElement) {
      document.body.removeChild(this.notificationElement);
    }
    console.log("[WeaponUI] Disposed");
  }
}
