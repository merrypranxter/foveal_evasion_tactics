// ── core/decoy_generator.frag ────────────────────────────────────────────────
// What you see where you ARE looking. Designed to be uninteresting enough that
// the eye gives up and wanders — at which point the periphery blooms.
//
//   decoy_type: 0 noise · 1 static(frozen) · 2 placeholder · 3 inverted
//
// Provides render_decoy(uv, peripheral) as a library function (no main()).
// `peripheral` is passed in so decoy_type 3 (inverted) can reference it.
// ─────────────────────────────────────────────────────────────────────────────
#ifndef DECOY_GENERATOR_FRAG
#define DECOY_GENERATOR_FRAG

#include "../lib/noise.glsl"

// A deliberately dull placeholder: flat slab + faint static grid. Boring on
// purpose. The eye finds nothing to fixate and drifts off.
vec3 _placeholder(vec2 uv) {
    vec3 base = vec3(0.12, 0.12, 0.13);
    vec2 g = abs(fract(uv * 18.0) - 0.5);
    float grid = smoothstep(0.46, 0.5, max(g.x, g.y));
    return base + grid * 0.03;
}

vec3 render_decoy(vec2 uv, vec3 peripheral) {
    if (decoy_type == 0) {
        // Live white noise — TV snow.
        float n = white_noise(uv, iTime);
        return vec3(n);
    } else if (decoy_type == 1) {
        // Frozen static: same noise but time-locked, so it reads as a still
        // photo of grain. Change-blindness friendly.
        float n = hash21(floor(uv * iResolution.xy));
        return vec3(n) * 0.9 + 0.05;
    } else if (decoy_type == 2) {
        // Boring geometric placeholder.
        return _placeholder(uv);
    } else {
        // Inverted periphery: foveal image is the *negative* of the hidden one.
        return vec3(1.0) - peripheral;
    }
}

#endif
