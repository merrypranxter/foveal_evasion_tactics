# Peripheral Vision — the physiology we exploit

The whole engine rests on the fact that human vision is wildly non-uniform. What
you "see" is a reconstruction stitched from one tiny high-resolution patch and a
vast, cheap, motion-tuned remainder. Foveal-evasion art lives in the seam.

## The two systems

| | Fovea | Periphery |
|---|---|---|
| Angular extent | central ~1–2° | the remaining ~200° |
| Dominant photoreceptor | cones | rods |
| Acuity | ~60 cycles/deg | falls off steeply with eccentricity |
| Color | full trichromatic | weak; collapses toward luminance |
| Temporal sensitivity | moderate | high (flicker/motion "pops") |
| Pooling | minimal | strong (crowding) |

### Acuity falls off fast

Visual acuity drops roughly hyperbolically with eccentricity *E* (degrees from
the fovea). A common engineering approximation is the **cortical magnification**
form:

```
acuity(E) ≈ acuity_0 / (1 + E / E2)
```

where `E2` (the eccentricity at which acuity halves) is around **2–3°** for
high-contrast detail. This is exactly the curve our `peripheral_detail` /
spatial-frequency cutoff is imitating: detail you could resolve on-axis simply
isn't available a few degrees out.

In `shaders/core/foveal_mask.frag` we expose `eccentricity_deg(uv)` so shaders
can drive effects off an approximate degrees-of-visual-angle value rather than
raw screen distance.

### Color discrimination collapses outward

Rods don't carry color, and cone density plummets with eccentricity. Color
discrimination degrades **anisotropically**: the blue–yellow (S-cone /
koniocellular) axis survives noticeably better than red–green. That's why
`peripheral_color_collapse()` in `core/peripheral_render.frag` preserves a
blue↔yellow term while crushing the red↔green one, instead of just desaturating
uniformly.

### Motion & flicker are amplified

The peripheral retina is biased toward magnocellular (motion/luminance,
fast, color-blind) pathways. Motion and flicker are detected *better* off-axis
in some regimes — the classic "I saw something move out of the corner of my
eye." We lean on this with `motion_amplification`, scaling temporal change with
eccentricity so the periphery shimmers while the center stays comparatively
still.

### Crowding

In the periphery, an object flanked by others becomes **unidentifiable** even
when it is large enough to resolve in isolation — features get pooled over a
region that grows with eccentricity (Bouma's law: critical spacing ≈ 0.5 × E).
Crowding is why peripheral text reads as "word-shaped gist" rather than letters,
which is the loophole `demo/text_reveal.frag` drives through.

## Troxler fading

Fixate steadily and unchanging peripheral stimuli **fade from awareness** within
seconds (Troxler, 1804). The visual system discounts what doesn't change. This
is a gift and a curse:

- Gift: a *static* periphery will vanish under steady fixation, reinforcing the
  "nothing there" read of a decoy.
- Curse: our *real* peripheral image must keep changing (motion, drift, flicker)
  or it, too, fades. Hence the constant low-level animation in the peripheral
  field.

## Practical takeaways baked into the shaders

1. **Put detail where it can't be resolved.** Fine structure belongs off-axis as
   coarse, high-contrast pattern — not crisp lines.
2. **Carry information in luminance and motion, not hue.** Color is a bonus in
   the periphery, never the load-bearing channel.
3. **Keep the periphery alive.** Drift everything slowly to defeat Troxler
   fading.
4. **Make the fovea boring.** A decoy that offers nothing to fixate lets the eye
   wander, which is when the piece appears.

See [`gaze_contingent.md`](./gaze_contingent.md) for how we actually track the
fovea and update in real time.
