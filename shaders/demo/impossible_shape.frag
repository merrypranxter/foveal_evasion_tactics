// ── demo/impossible_shape.frag ───────────────────────────────────────────────
// Geometry that violates foveal inspection. Peripherally it reads as a single
// solid, coherent ribbon-ring with consistent lighting. Fixate a junction and
// the depth cues contradict each other — the junctions never resolve, because
// up close we scramble the phase that the periphery happily integrates.
// ─────────────────────────────────────────────────────────────────────────────
#include "../core/foveal_mask.frag"
#include "../lib/noise.glsl"

// Three overlapping bar-gratings rotated 120° apart. Where they reinforce, the
// periphery infers a continuous 3D ribbon (Penrose-ish). The fovea sees only
// flat, conflicting stripes.
float grating(vec2 p, float ang, float freq, float phase) {
    vec2 d = vec2(cos(ang), sin(ang));
    return 0.5 + 0.5 * sin(dot(p, d) * freq + phase);
}

void main() {
    vec2 uv = gl_FragCoord.xy / iResolution.xy;
    vec2 p = (uv - 0.5) * vec2(iResolution.x / iResolution.y, 1.0);

    float w = foveal_weight(uv);     // 1 foveal, 0 peripheral
    float ecc = 1.0 - w;

    float r = length(p);
    float a = atan(p.y, p.x);
    float spin = iTime * 0.3;

    // Ring mask — the ribbon lives in an annulus.
    float ring = smoothstep(0.32, 0.30, r) * smoothstep(0.14, 0.16, r);

    // Foveal scramble: high-frequency phase noise that only the center sees.
    float scramble = (fbm(p * 18.0 + spin) - 0.5) * 6.0 * w;

    // Three gratings whose constructive interference implies a twisting solid.
    float freq = 60.0;
    float g1 = grating(p, a * 3.0 + spin, freq, scramble);
    float g2 = grating(p, a * 3.0 + spin + TAU / 3.0, freq, scramble + 1.7);
    float g3 = grating(p, a * 3.0 + spin + 2.0 * TAU / 3.0, freq, scramble + 3.4);

    // Peripheral integration: average → smooth shaded ribbon.
    // Foveal: take the max → harsh contradictory stripes that won't close.
    float smoothBand = (g1 + g2 + g3) / 3.0;
    float harshBand = max(max(g1, g2), g3);
    float band = mix(smoothBand, harshBand, w);

    // Fake the ribbon's cross-section shading from angle + radius.
    float shade = 0.5 + 0.5 * sin(a * 3.0 + spin + r * 8.0);
    vec3 ribbon = mix(vec3(0.1, 0.2, 0.4), vec3(1.0, 0.85, 0.4), band * shade);

    vec3 bg = vec3(0.04, 0.05, 0.07);
    vec3 col = mix(bg, ribbon, ring);

    // A touch of peripheral contrast boost.
    col = (col - 0.5) * (1.0 + 0.5 * ecc) + 0.5;
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
