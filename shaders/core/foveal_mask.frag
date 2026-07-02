// ── core/foveal_mask.frag ────────────────────────────────────────────────────
// Gaze-driven Gaussian masking. The heart of the whole engine.
//
//   foveal_weight(uv)  → 1.0 at the gaze center, → 0.0 in the far periphery.
//
// "Inside the mask" (weight ≈ 1) is where the eye has high acuity, so that is
// where we DEGRADE / show the decoy. "Outside" (weight ≈ 0) is periphery, where
// the real image lives. Strategies blend with: mix(peripheral, decoy, weight).
//
// Provides as a library (no main()): #include from strategy/demo shaders.
// ─────────────────────────────────────────────────────────────────────────────
#ifndef FOVEAL_MASK_FRAG
#define FOVEAL_MASK_FRAG

// Aspect-corrected distance from the current fragment to the gaze center, in
// units where 1.0 ≈ the full screen height. Keeps the foveal disc circular on
// non-square viewports.
float gaze_distance(vec2 uv) {
    float aspect = iResolution.x / iResolution.y;
    vec2 d = uv - gaze_position;
    d.x *= aspect;
    return length(d);
}

// Core Gaussian falloff. sigma = fovea_radius * mask_softness.
float foveal_weight(vec2 uv) {
    float dist = gaze_distance(uv);
    float sigma = max(fovea_radius * mask_softness, 1e-3);
    return exp(-(dist * dist) / (2.0 * sigma * sigma));
}

// A harder-edged variant (smoothstep disc) for strategies that want a crisp
// boundary instead of a soft Gaussian bloom.
float foveal_disc(vec2 uv) {
    float dist = gaze_distance(uv);
    float edge = fovea_radius * mask_softness;
    return 1.0 - smoothstep(fovea_radius - edge, fovea_radius + edge, dist);
}

// Eccentricity in *approximate degrees of visual angle*. Assumes the viewport
// height subtends ~30° at a typical 60cm viewing distance — good enough to make
// the physiology-based falloffs feel right. Tune for your own setup in docs.
float eccentricity_deg(vec2 uv) {
    const float FIELD_DEG = 30.0;
    return gaze_distance(uv) * FIELD_DEG;
}

#endif
