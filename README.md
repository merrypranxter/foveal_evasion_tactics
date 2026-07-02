# foveal_evasion_tactics

> Art that renders only in peripheral vision. Collapses to static when stared at directly.

## What This Is

The human eye has two visual systems:
- **Fovea** (central 1-2°): High acuity, color, detail — but only where you look
- **Periphery** (everything else): Motion-sensitive, low-res, monochrome-dominant — but covers most of the visual field

This repo exploits that split. The artwork exists *only* where you're not looking. Stare at it directly and it dissolves into noise. Look away and it blooms into impossible geometry.

## Quick Start

No build step. You just need a static server (shaders are fetched over HTTP, so `file://` won't work):

```bash
npm start          # → http://localhost:8080  (zero dependencies, Node's http)
# or any static server you like:
python3 -m http.server 8080
```

Open the page and **move the mouse** — the coherent image lives wherever the cursor *isn't*. Pick a strategy or demo from the panel, tune the parameters, and optionally flip on webcam eye tracking (WebGazer). See [`docs/gaze_contingent.md`](docs/gaze_contingent.md) for how gaze is estimated and [`docs/architecture.md`](docs/architecture.md) for how the engine is wired.

## Core Mechanism

1. **Gaze Tracking** — Mouse/touch position proxies for foveal center. Eye-tracking support via WebGazer.js or similar.
2. **Foveal Mask** — A soft-edged disc centered on gaze. Inside = degradation. Outside = enhancement.
3. **Peripheral Enhancement** — The "real" image lives in the periphery: high-contrast, motion-based, spatial-frequency-tuned for rod-cell sensitivity.
4. **Foveal Decoy** — Inside the mask: either static noise, a low-res placeholder, or a *different* image designed to be boring enough that your eyes wander.

## Visual Strategies

| Strategy | Foveal View | Peripheral View |
|----------|------------|-----------------|
| **Dissolve** | White noise / static | Full coherent image |
| **Swap** | Boring geometric placeholder | Complex organic scene |
| **Depth** | Flat 2D | Stereoscopic depth via peripheral parallax cues |
| **Color** | Grayscale | Full hyper-saturated color |
| **Motion** | Frozen frame | Smooth animation (periphery is motion-sensitive) |
| **Form** | No recognizable objects | Faces / figures / text (periphery can detect gist) |

## Technical Implementation

```glsl
// Fragment shader: foveal evasion
uniform vec2 gaze_position;    // Normalized 0-1
uniform float fovea_radius;    // ~0.05 to 0.15
uniform float edge_softness;   // Gaussian falloff

void main() {
    vec2 uv = gl_FragCoord.xy / iResolution.xy;
    float dist = length(uv - gaze_position);
    
    // Foveal mask: 1 at gaze center, 0 in periphery
    float foveal_weight = exp(-dist*dist / (2.0 * fovea_radius * fovea_radius));
    
    vec3 peripheral_image = render_peripheral(uv);
    vec3 foveal_decoy = render_decoy(uv);
    
    // Blend: more decoy near gaze, more image in periphery
    vec3 color = mix(peripheral_image, foveal_decoy, foveal_weight);
    
    gl_FragColor = vec4(color, 1.0);
}
```

## Peripheral Rendering

The periphery has different visual properties:
- **Lower spatial frequency** — details blur, only coarse patterns survive
- **Higher temporal sensitivity** — motion pops, flicker is visible
- **Reduced color discrimination** — blues and yellows survive better than reds/greens
- **Crowding** — objects near each other merge perceptually

We exploit all of these.

## Parameters

- `fovea_radius` — size of central blind spot (degrees of visual angle)
- `mask_softness` — Gaussian edge width
- `peripheral_detail` — spatial frequency cutoff for peripheral render
- `motion_amplification` — how much more motion in periphery
- `color_saturation_falloff` — how color desaturates toward center
- `decoy_type` — noise / static / placeholder / inverted

## Repository Layout

```
foveal_evasion_tactics/
├── index.html                    # the live gaze-contingent gallery
├── css/style.css                 # control-panel styling
├── js/
│   ├── app.js                    # piece registry, UI, render loop
│   ├── renderer.js               # WebGL + #include resolver + uniform contract
│   └── gaze.js                   # mouse / WebGazer → normalized gaze
├── scripts/serve.js              # zero-dependency static server (npm start)
├── shaders/
│   ├── lib/
│   │   ├── preamble.glsl         # auto-prepended uniform contract
│   │   ├── fullscreen.vert       # shared fullscreen-quad vertex shader
│   │   └── noise.glsl            # hash / value-noise / fbm helpers
│   ├── core/
│   │   ├── foveal_mask.frag      # gaze-driven masking (foveal_weight, eccentricity)
│   │   ├── peripheral_render.frag# low-SF, high-motion, color-collapse render
│   │   └── decoy_generator.frag  # noise / static / placeholder / inverted
│   ├── strategies/
│   │   ├── dissolve.frag         # peripheral image, foveal noise
│   │   ├── swap.frag             # two different images
│   │   ├── depth.frag            # peripheral 3D, foveal flat
│   │   └── chromatic.frag        # peripheral color, foveal gray
│   └── demo/
│       ├── hidden_portrait.frag  # face only in periphery
│       ├── text_reveal.frag      # message only when not looking
│       └── impossible_shape.frag # geometry that violates foveal inspection
├── examples/                     # standalone snippets (Shadertoy, p5, Python, Three.js, React, canvas2d)
├── docs/
│   ├── peripheral_vision.md      # the physiology we exploit
│   ├── gaze_contingent.md        # tracking, latency, calibration
│   ├── architecture.md           # #include system + uniform contract
│   └── references.md             # annotated bibliography
└── .github/agents/               # the foveal-evasion custom agent
```

Want the technique in another stack? [`examples/`](examples/) has copy-pasteable
ports: a Shadertoy shader, a no-WebGL 2D-canvas version, a p5.js sketch, an
offline Python compositor, a Three.js post-processing pass, and a React hook.

## References

- Strasburger et al. (2011). *Peripheral vision and pattern recognition*
- Anstis (1998). *Explaining visual illusions*
- Troxler (1804). *Über das Verschwinden gegebener Gegenstände innerhalb unseres Gesichtskreises*

Full annotated bibliography (crowding, change blindness, foveated rendering, saccadic suppression) in [`docs/references.md`](docs/references.md).

## Related

- `saccadic_masking_exploits` — sibling repo: exploits saccadic suppression instead of foveal acuity
- `phosphene_field` — shared interest in vision-as-artifact

---

*The art is not on the screen. The art is in the gap between where you look and what you see.*
