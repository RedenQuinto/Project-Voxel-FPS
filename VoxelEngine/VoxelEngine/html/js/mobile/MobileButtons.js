/**
 * MobileButtons – Handles fire, jump, and pause buttons.
 */

export class MobileButtons {
  /**
   * @param {Object} params
   * @param {HTMLElement} params.fireBtn - Fire button element
   * @param {HTMLElement} params.jumpBtn - Jump button element
   * @param {HTMLElement} params.pauseBtn - Pause button element
   * @param {Function} params.onFire - Called when fire is triggered (single shot)
   * @param {Function} params.onJump - Called when jump is triggered
   * @param {Function} params.onPause - Called when pause is triggered
   */
  constructor(params) {
    this.fireBtn = params.fireBtn;
    this.jumpBtn = params.jumpBtn;
    this.pauseBtn = params.pauseBtn;
    this.onFire = params.onFire || (() => {});
    this.onJump = params.onJump || (() => {});
    this.onPause = params.onPause || (() => {});

    this.fireInterval = null;

    // ── Fire button: single tap / hold for auto-fire ──
    this.fireBtn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.onFire(); // initial shot

      // Start auto-fire after a delay
      this.fireInterval = setInterval(() => {
        this.onFire();
      }, 150); // matches weapon fire rate
    });

    this.fireBtn.addEventListener("touchend", (e) => {
      e.preventDefault();
      if (this.fireInterval) {
        clearInterval(this.fireInterval);
        this.fireInterval = null;
      }
    });

    this.fireBtn.addEventListener("touchcancel", (e) => {
      if (this.fireInterval) {
        clearInterval(this.fireInterval);
        this.fireInterval = null;
      }
    });

    // ── Jump button ──
    this.jumpBtn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.onJump();
    });

    // ── Pause button ──
    this.pauseBtn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.onPause();
    });

    // Prevent default touch actions on all buttons (no scrolling)
    [this.fireBtn, this.jumpBtn, this.pauseBtn].forEach((btn) => {
      btn.addEventListener("touchmove", (e) => e.preventDefault(), {
        passive: false,
      });
    });
  }

  /**
   * Clean up intervals and listeners.
   */
  destroy() {
    if (this.fireInterval) {
      clearInterval(this.fireInterval);
      this.fireInterval = null;
    }
    // Remove event listeners (optional)
  }
}
