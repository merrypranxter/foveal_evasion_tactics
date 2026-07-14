# Architecture

How the pieces fit together. Read this before writing a new shader.

```
index.html ─ loads ─▶ js/app.js
                         ├─ js/renderer.js   (WebGL, #include resolver, uniforms)
                         └─ js/gaze.js       (mouse / WebGazer → normalized gaze)

shaders/
  lib/
    preamble.glsl     ← auto-prepended to EVERY fragment shader (uniform contract)
    fullscreen.vert   ← shared vertex shader (one fullscreen triangle pair)
    noise.glsl        ← hash / value-noise / fbm helpers
  core/
    foveal_mask.frag       ← foveal_weight(), foveal_disc(), eccentricity_deg()
    peripheral_render.frag ← render_peripheral(), color collapse, SF limiter
    decoy_generator.frag   ← render_decoy() — noise / static / placeholder / inverted
  strategies/  dissolve · swap · depth · chromatic   (complete shaders w/ main())
  demo/        hidden_portrait · text_reveal · impossible_shape
```

## The `#include` system

WebGL has no native `#include`. `js/renderer.js` implements a small recursive
resolver:

- `#include "relative/path"` is resolved **relative to the including file**.
- Each file is inlined **at most once** per program (deduped by path); the
  in-shader `#ifndef GUARD … #endif` blocks are a second layer of protection.
- `lib/preamble.glsl` is **not** included manually — the loader prepends it
  exactly once so every shader sees the uniform declarations.

So a strategy shader just does:

```glsl
#include "../core/foveal_mask.frag"
#include "../core/peripheral_render.frag"
#include "../core/decoy_generator.frag"

void main() {
    vec2 uv = gl_FragCoord.xy / iResolution.xy;
    vec3 peripheral = render_peripheral(uv);
    vec3 decoy = render_decoy(uv, peripheral);
    gl_FragColor = vec4(mix(peripheral, decoy, foveal_weight(uv)), 1.0);
}
```

## The uniform contract

Declared once in `lib/preamble.glsl`. Set every frame by `Renderer.render()`:

| uniform | type | meaning |
|---|---|---|
| `iResolution` | vec2 | viewport size in device px |
| `iTime` | float | seconds since the piece loaded |
| `iFrame` | int | frames since load |
| `gaze_position` | vec2 | foveal center, normalized 0..1, **origin bottom-left** |
| `gaze_confidence` | float | 0 = mouse proxy, → 1 = locked eye gaze |
| `fovea_radius` | float | central disc size (≈ 0.02–0.30) |
| `mask_softness` | float | Gaussian edge width multiplier |
| `peripheral_detail` | float | spatial-frequency cutoff (low = blurrier) |
| `motion_amplification` | float | extra peripheral motion gain |
| `color_saturation_falloff` | float | how fast color dies toward gaze |
| `decoy_type` | int | 0 noise · 1 static · 2 placeholder · 3 inverted |

If you add a uniform: declare it in `preamble.glsl`, add it to `UNIFORM_NAMES`
in `renderer.js`, and set it in `render()`. Add a control in `app.js` if it
should be user-tunable.

## Conventions / gotchas

- **Target GLSL ES 1.00 (WebGL1).** No bitwise operators, no dynamic array
  indexing in the fragment shader, no `switch`. `demo/text_reveal.frag` shows
  the float-math workaround for bit extraction.
- **Coordinates are y-up, 0..1.** `gl_FragCoord.xy / iResolution.xy` gives this
  directly. `gaze_position` is already in this space.
- **Foveal weight = 1 means "you are looking here."** Put degradation/decoy
  where the weight is high; put the real image where it is low.
- **Keep the periphery moving** to defeat Troxler fading (see
  [`peripheral_vision.md`](./peripheral_vision.md)).

## Adding a new piece

1. Create `shaders/strategies/<name>.frag` or `shaders/demo/<name>.frag`.
2. `#include` whatever core helpers you need; write a `main()`.
3. Register it in the `PIECES` array in `js/app.js`.
4. That's it — no build step. Reload the page.
