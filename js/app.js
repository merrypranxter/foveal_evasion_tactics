// ── js/app.js ────────────────────────────────────────────────────────────────
// Wires the renderer + gaze tracker to the DOM controls and drives the loop.
// ─────────────────────────────────────────────────────────────────────────────

import { Renderer } from "./renderer.js";
import { GazeTracker } from "./gaze.js";

// The catalogue of pieces. Paths are relative to the site root.
export const PIECES = [
  { group: "strategy", id: "dissolve",   label: "Dissolve",        path: "shaders/strategies/dissolve.frag" },
  { group: "strategy", id: "swap",       label: "Swap",            path: "shaders/strategies/swap.frag" },
  { group: "strategy", id: "depth",      label: "Depth",           path: "shaders/strategies/depth.frag" },
  { group: "strategy", id: "chromatic",  label: "Chromatic",       path: "shaders/strategies/chromatic.frag" },
  { group: "demo",     id: "portrait",   label: "Hidden Portrait", path: "shaders/demo/hidden_portrait.frag" },
  { group: "demo",     id: "text",       label: "Text Reveal",     path: "shaders/demo/text_reveal.frag" },
  { group: "demo",     id: "impossible", label: "Impossible Shape",path: "shaders/demo/impossible_shape.frag" },
];

const DEFAULT_PARAMS = {
  fovea_radius: 0.12,
  mask_softness: 1.0,
  peripheral_detail: 0.4,
  motion_amplification: 1.0,
  color_saturation_falloff: 0.6,
  decoy_type: 0,
};

const PARAM_RANGES = {
  fovea_radius:             { min: 0.02, max: 0.30, step: 0.005 },
  mask_softness:            { min: 0.2,  max: 3.0,  step: 0.05  },
  peripheral_detail:        { min: 0.0,  max: 1.0,  step: 0.01  },
  motion_amplification:     { min: 0.0,  max: 3.0,  step: 0.05  },
  color_saturation_falloff: { min: 0.0,  max: 1.0,  step: 0.01  },
};

const DECOY_LABELS = ["noise", "static (frozen)", "placeholder", "inverted"];

class App {
  constructor() {
    this.canvas = document.getElementById("stage");
    this.renderer = new Renderer(this.canvas);
    this.gaze = new GazeTracker(window);
    this.params = { ...DEFAULT_PARAMS };
    this.showDisc = false;
    this.current = null;
  }

  async init() {
    this._buildPieceButtons();
    this._buildParamControls();
    this._buildActions();
    await this.select(PIECES[0]);
    this._loop();
  }

  async select(piece) {
    this.current = piece;
    document.querySelectorAll("[data-piece]").forEach((b) =>
      b.classList.toggle("active", b.dataset.piece === piece.id));
    try {
      await this.renderer.load(piece.path);
    } catch (err) {
      this._toast(`shader error: ${err.message}`);
      console.error(err);
    }
  }

  _buildPieceButtons() {
    const mk = (groupName, sel) => {
      const host = document.querySelector(sel);
      PIECES.filter((p) => p.group === groupName).forEach((piece) => {
        const b = document.createElement("button");
        b.textContent = piece.label;
        b.dataset.piece = piece.id;
        b.addEventListener("click", () => this.select(piece));
        host.appendChild(b);
      });
    };
    mk("strategy", "#strategies");
    mk("demo", "#demos");
  }

  _buildParamControls() {
    const host = document.querySelector("#params");
    for (const [key, range] of Object.entries(PARAM_RANGES)) {
      const row = document.createElement("label");
      row.className = "param";
      const name = document.createElement("span");
      name.textContent = key.replace(/_/g, " ");
      const val = document.createElement("em");
      val.textContent = this.params[key].toFixed(2);
      const input = document.createElement("input");
      input.type = "range";
      Object.assign(input, range);
      input.value = this.params[key];
      input.addEventListener("input", () => {
        this.params[key] = parseFloat(input.value);
        val.textContent = this.params[key].toFixed(2);
      });
      row.append(name, input, val);
      host.appendChild(row);
    }

    // Decoy type selector.
    const row = document.createElement("label");
    row.className = "param";
    const name = document.createElement("span");
    name.textContent = "decoy type";
    const sel = document.createElement("select");
    DECOY_LABELS.forEach((lbl, i) => {
      const o = document.createElement("option");
      o.value = i; o.textContent = lbl;
      sel.appendChild(o);
    });
    sel.value = this.params.decoy_type;
    sel.addEventListener("change", () => { this.params.decoy_type = parseInt(sel.value, 10); });
    row.append(name, sel);
    host.appendChild(row);
  }

  _buildActions() {
    document.getElementById("toggle-disc").addEventListener("click", (e) => {
      this.showDisc = !this.showDisc;
      e.target.classList.toggle("active", this.showDisc);
      document.getElementById("disc").style.display = this.showDisc ? "block" : "none";
    });

    document.getElementById("toggle-eye").addEventListener("click", async (e) => {
      if (this.gaze._eyeActive) {
        this.gaze.disableEyeTracking();
        e.target.classList.remove("active");
        e.target.textContent = "Eye tracking";
        this._toast("eye tracking off — back to mouse");
      } else {
        e.target.textContent = "Calibrating…";
        const ok = await this.gaze.enableEyeTracking();
        e.target.textContent = "Eye tracking";
        if (ok) {
          e.target.classList.add("active");
          this._toast("look around to calibrate — WebGazer learns as you move");
        } else {
          this._toast("webcam/WebGazer unavailable — staying on mouse");
        }
      }
    });

    document.getElementById("capture").addEventListener("click", () => this._capture());

    document.getElementById("reset").addEventListener("click", () => {
      this.params = { ...DEFAULT_PARAMS };
      document.querySelectorAll("#params input[type=range]").forEach((input) => {
        const key = input.previousElementSibling.textContent.replace(/ /g, "_");
        if (key in this.params) {
          input.value = this.params[key];
          input.nextElementSibling.textContent = this.params[key].toFixed(2);
        }
      });
      document.querySelector("#params select").value = this.params.decoy_type;
    });
  }

  _capture() {
    // preserveDrawingBuffer is on, so the canvas holds the last frame.
    const url = this.canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${this.current ? this.current.id : "frame"}.png`;
    a.click();
    this._toast("frame saved — note how it looks 'wrong' when you inspect it");
  }

  _toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.remove("show"), 3200);
  }

  _loop() {
    const tick = () => {
      const g = this.gaze.update();
      this.renderer.render({ gaze: g, params: this.params });

      if (this.showDisc) {
        const disc = document.getElementById("disc");
        // gaze.y is GL-space (y up) → CSS top needs flipping.
        disc.style.left = `${g.x * 100}%`;
        disc.style.top = `${(1 - g.y) * 100}%`;
        const px = this.params.fovea_radius * window.innerHeight * 2;
        disc.style.width = disc.style.height = `${px}px`;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new App().init().catch((err) => {
    document.getElementById("toast").textContent = err.message;
    document.getElementById("toast").classList.add("show");
    console.error(err);
  });
});
