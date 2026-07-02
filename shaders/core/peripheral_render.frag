// ── core/peripheral_render.frag ──────────────────────────────────────────────
// The "real" image — tuned for the rod-dominated periphery:
//   • low spatial frequency (coarse blobs survive, fine detail does not)
//   • high temporal sensitivity (motion is amplified with eccentricity)
//   • reduced color discrimination (S/Y axis survives, R/G collapses)
//
// Provides render_peripheral(uv) as a library function (no main()).
// Depends on lib/noise.glsl and core/foveal_mask.frag.
// ─────────────────────────────────────────────────────────────────────────────
#ifndef PERIPHERAL_RENDER_FRAG
#define PERIPHERAL_RENDER_FRAG

#include "../lib/noise.glsl"
#include "./foveal_mask.frag"

// Perceptual luminance (Rec. 709).
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// Collapse color the way the periphery does: keep luminance + the blue/yellow
// (S-cone / koniocellular) axis, crush the red/green axis. `amount` 0→full
// color, 1→only luma+BY survives.
vec3 peripheral_color_collapse(vec3 c, float amount) {
    float l = luma(c);
    float by = (c.b - l) - (c.r + c.g - 2.0 * l) * 0.5; // crude blue↔yellow
    vec3 desat = vec3(l) + vec3(-0.15, -0.15, 0.30) * by;
    return mix(c, desat, clamp(amount, 0.0, 1.0));
}

// Spatial-frequency limiter: blends toward a lower-octave version of a field as
// `detail` drops. We don't have mipmaps here, so we approximate by sampling the
// generator at a coarser scale and mixing.
//
// The generator is provided by the including shader as PERIPHERAL_FIELD(uv,t).
// Default field: a drifting organic fbm landscape.
#ifndef PERIPHERAL_FIELD
vec3 _default_field(vec2 uv, float t) {
    float n = fbm(uv * 6.0 + vec2(0.0, t * 0.15));
    float m = fbm(uv * 6.0 + vec2(5.2, -t * 0.12) + n);
    vec3 a = vec3(0.05, 0.35, 0.55);
    vec3 b = vec3(0.95, 0.75, 0.20);
    return mix(a, b, smoothstep(0.3, 0.7, m));
}
#define PERIPHERAL_FIELD(uv, t) _default_field(uv, t)
#endif

vec3 render_peripheral(vec2 uv) {
    float t = iTime;

    // Motion amplification grows with eccentricity (periphery is motion-tuned).
    float ecc = clamp(eccentricity_deg(uv) / 15.0, 0.0, 1.0);
    float motion = mix(0.2, 1.6, ecc) * (0.5 + motion_amplification);
    float tt = t * motion;

    // Spatial frequency: sample fine + coarse, lerp by peripheral_detail.
    vec3 fine = PERIPHERAL_FIELD(uv, tt);
    vec3 coarse = PERIPHERAL_FIELD(floor(uv * 24.0) / 24.0, tt);
    float blur = 1.0 - clamp(peripheral_detail, 0.0, 1.0);
    vec3 col = mix(fine, coarse, blur * ecc);

    // High-contrast "pop": periphery favors contrast over hue.
    col = (col - 0.5) * (1.0 + 0.6 * ecc) + 0.5;

    // Color discrimination falls off toward the fovea center.
    float collapse = (1.0 - ecc) * color_saturation_falloff;
    col = peripheral_color_collapse(col, collapse);

    return clamp(col, 0.0, 1.0);
}

#endif
