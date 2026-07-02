# Gaze-Contingent Rendering

A *gaze-contingent display* changes what it shows based on where the viewer is
looking. The technique dates to McConkie & Rayner's reading studies in the
1970s (the "moving window" paradigm) and is now standard in foveated rendering
for VR. We use it for the opposite of efficiency: instead of saving GPU work in
the periphery, we hide the artwork there.

## The pipeline

```
 gaze source ──▶ smoothing ──▶ foveal_mask ──▶ blend(peripheral, decoy) ──▶ frame
   (eye / mouse)              (Gaussian disc)
```

1. **Estimate the foveal center.** Best case: an eye tracker. Worst case: the
   mouse, which people unconsciously move toward where they attend.
2. **Smooth it.** Raw gaze is jittery (microsaccades, tracker noise). We apply
   exponential smoothing (`GazeTracker.smoothing`) so the foveal disc glides.
3. **Build the mask.** `foveal_weight(uv)` → 1 at the center, 0 in the
   periphery (see `core/foveal_mask.frag`).
4. **Blend.** `mix(peripheral_image, foveal_decoy, weight)`.

## Gaze sources

### Mouse / touch proxy (default, always on)

Not the fovea — but a usable stand-in, and it needs no permissions or hardware.
The interaction becomes "the cursor is your gaze," which is honest enough for an
art piece and lets people *deliberately* drag the blind spot around.

### WebGazer.js (opt-in webcam eye tracking)

[WebGazer](https://webgazer.cs.brown.edu/) does in-browser gaze estimation from
a regular webcam. It self-calibrates from clicks/mouse movement. Accuracy is
coarse (a few degrees) and lighting-dependent — fine for a periphery-vs-fovea
split where the disc is already soft and several degrees wide.

`GazeTracker.enableEyeTracking()` lazy-loads WebGazer from its CDN and falls
back silently to the mouse if the webcam or script is unavailable.

### Eye trackers (Tobii, EyeLink, etc.)

For installations. Feed real gaze samples into `GazeTracker.raw` (normalized
0..1, origin **bottom-left** to match GL) and the rest of the pipeline is
identical. A WebSocket bridge from the tracker SDK is the usual path.

### Head tracking (fallback)

When no eye data exists, head pose (via `getUserMedia` + a face-mesh model) is a
weak proxy: people tend to orient their head toward attention. Lower confidence,
but better than a fixed center for large displays.

## Latency is the enemy

The illusion breaks if the decoy lags behind a saccade — for a few hundred
milliseconds the viewer glimpses the "real" image at the new fixation before the
mask catches up. Mitigations:

- **Keep end-to-end latency low.** Render at display refresh; avoid heavy
  per-frame CPU work between sampling gaze and drawing.
- **Predict saccades.** Saccades are ballistic; their landing point can be
  extrapolated from peak velocity. Even a crude forward-prediction of one frame
  helps.
- **Exploit saccadic suppression.** Vision is suppressed *during* a saccade
  (~20–100 ms of partial blindness). Swaps made mid-flight go unnoticed — this
  is the entire premise of the sibling repo `saccadic_masking_exploits`.
- **Soften the boundary.** A wide Gaussian edge (`mask_softness`) is far more
  forgiving of tracker error than a hard disc; there's no crisp line to "catch."

## Confidence-aware rendering

`gaze_confidence` (0 = mouse proxy, → 1 = locked eye gaze) is passed to every
shader. Use it to scale how aggressive the evasion is: with low confidence,
widen the disc and soften the effect so a mis-estimate doesn't reveal the piece;
with high confidence, tighten it for a sharper foveal collapse.

## Calibration notes

- Ask viewers to sit a roughly fixed distance away; the degrees-per-pixel
  mapping in `eccentricity_deg()` assumes the viewport subtends ~30° of visual
  angle. Adjust `FIELD_DEG` for your screen size and viewing distance.
- For WebGazer, a 20–30 second "look at your cursor while you move it" warm-up
  dramatically improves accuracy.
