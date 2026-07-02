# Examples

Standalone, copy-pasteable demonstrations of the foveal-evasion technique in
different stacks. Each is self-contained — none depend on the main `js/` engine —
so you can lift one into your own project.

| File | Stack | What it shows |
|---|---|---|
| [`shadertoy_dissolve.glsl`](./shadertoy_dissolve.glsl) | Shadertoy | The dissolve strategy as a single `mainImage`, paste-and-go. |
| [`canvas2d_dissolve.html`](./canvas2d_dissolve.html) | Vanilla `<canvas>` 2D | No-WebGL version — per-pixel ImageData, mouse-gaze. |
| [`p5_peripheral_motion.js`](./p5_peripheral_motion.js) | p5.js | Motion-only periphery: dots that drift where you aren't looking. |
| [`offline_foveal.py`](./offline_foveal.py) | Python + NumPy/Pillow | Bake a gaze-contingent composite of two images for a fixed fixation. |
| [`threejs_foveal_pass.js`](./threejs_foveal_pass.js) | Three.js | A post-processing `ShaderPass` that foveates any rendered scene. |
| [`react_useGaze.jsx`](./react_useGaze.jsx) | React | A `useGaze()` hook + a `<FovealEvasion>` component. |

## Running them

- **Shadertoy** — create a new shader, replace the buffer with the file's
  contents, hit play, move the mouse.
- **canvas2d** — open the `.html` directly (it needs no server) or serve it.
- **p5.js** — drop the `.js` into the [p5 web editor](https://editor.p5js.org/)
  alongside the p5 library, or wrap it in an HTML page that includes p5.
- **Python** — `pip install pillow numpy`, then
  `python offline_foveal.py periphery.png fovea.png out.png 0.5 0.5`.
- **Three.js / React** — these are integration snippets; import them into an
  existing project (instructions in each file's header).
