# Contributing

Thanks for poking at the blind spot. This is a small, dependency-free art
engine — keep it that way.

## Ground rules

- **No build step, no runtime dependencies.** Plain ES modules, plain GLSL,
  plain CSS. If you reach for a bundler or a framework, reconsider.
- **Shaders target WebGL1 / GLSL ES 1.00.** No bitwise operators, no `switch`,
  no dynamic array indexing in fragment shaders, and always keep `for` loop
  bounds constant. See `docs/architecture.md` for the workarounds we use.
- **Respect the uniform contract.** It lives once in `shaders/lib/preamble.glsl`
  and is mirrored in `js/renderer.js`. Add uniforms in both places (plus a
  control in `js/app.js` if it's user-tunable).

## Adding a piece

1. Create `shaders/strategies/<name>.frag` or `shaders/demo/<name>.frag`.
2. `#include` the core helpers you need; write a `main()` that ends with
   `gl_FragColor = ...`.
3. Register it in the `PIECES` array in `js/app.js`.
4. Reload — no rebuild.

The load-bearing rule of the whole project: **`foveal_weight(uv)` is 1 where the
viewer is looking.** Put degradation / decoy where the weight is high; put the
real artwork where it is low. And keep the periphery moving, or Troxler fading
will erase it (see `docs/peripheral_vision.md`).

## Before you push

- Run `npm start` and confirm every strategy and demo compiles (open the
  console — shader compile errors are logged with numbered source).
- Check it on a non-square window; the foveal disc should stay circular.
- If you touched an example, make sure it still stands alone (examples must not
  import from `js/`).

## Style

Match the surrounding code: terse comments that explain the *why* (usually a bit
of visual physiology), lowercase-with-underscores for GLSL identifiers,
camelCase for JS. Cite a source when you encode a perceptual assumption.
