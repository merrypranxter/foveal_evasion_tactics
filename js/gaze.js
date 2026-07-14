// ── js/gaze.js ───────────────────────────────────────────────────────────────
// Estimates the foveal center in normalized 0..1 coords (origin bottom-left, to
// match the GL/shader convention).
//
// Sources, in order of preference:
//   1. WebGazer.js eye tracking (opt-in — needs a webcam + a CDN load)
//   2. Mouse / touch position  (always-on proxy)
//
// Output is exponentially smoothed so the foveal disc glides instead of jumping.
// ─────────────────────────────────────────────────────────────────────────────

const WEBGAZER_CDN = "https://webgazer.cs.brown.edu/webgazer.js";

export class GazeTracker {
  constructor(target = window) {
    this.target = target;
    // Raw + smoothed positions in normalized coords (y up).
    this.raw = { x: 0.5, y: 0.5 };
    this.smooth = { x: 0.5, y: 0.5 };
    this.confidence = 0; // 0 = mouse proxy, ramps to 1 when eye gaze is live
    this.smoothing = 0.18; // 0 = frozen, 1 = instant
    this._eyeActive = false;

    this._bindPointer();
  }

  _setFromClient(clientX, clientY) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.raw.x = clientX / w;
    this.raw.y = 1.0 - clientY / h; // flip to GL convention
  }

  _bindPointer() {
    const onMove = (e) => {
      // Eye gaze, when live, takes over — but mouse still nudges.
      const p = e.touches ? e.touches[0] : e;
      if (p) this._setFromClient(p.clientX, p.clientY);
    };
    this.target.addEventListener("mousemove", onMove, { passive: true });
    this.target.addEventListener("touchmove", onMove, { passive: true });
    this.target.addEventListener("touchstart", onMove, { passive: true });
  }

  // Opt-in webcam eye tracking. Returns a promise that resolves true on success.
  async enableEyeTracking() {
    if (this._eyeActive) return true;
    try {
      await this._loadScript(WEBGAZER_CDN);
      // eslint-disable-next-line no-undef
      const wg = window.webgazer;
      if (!wg) throw new Error("webgazer global missing");

      wg.setRegression("ridge")
        .setGazeListener((data) => {
          if (!data) return;
          this._setFromClient(data.x, data.y);
          // Ramp confidence up once we start receiving samples.
          this.confidence = Math.min(1, this.confidence + 0.02);
        })
        .begin();

      // Hide WebGazer's own debug overlay; we render our own foveal disc.
      wg.showVideoPreview(false).showPredictionPoints(false);
      this._eyeActive = true;
      return true;
    } catch (err) {
      console.warn("eye tracking unavailable, staying on mouse proxy:", err);
      this.confidence = 0;
      return false;
    }
  }

  disableEyeTracking() {
    if (this._eyeActive && window.webgazer) {
      try { window.webgazer.end(); } catch (_) {}
    }
    this._eyeActive = false;
    this.confidence = 0;
  }

  _loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error(`could not load ${src}`));
      document.head.appendChild(s);
    });
  }

  // Call once per frame. Returns the smoothed gaze + confidence.
  update() {
    const k = this.smoothing;
    this.smooth.x += (this.raw.x - this.smooth.x) * k;
    this.smooth.y += (this.raw.y - this.smooth.y) * k;
    return { x: this.smooth.x, y: this.smooth.y, confidence: this.confidence };
  }
}
