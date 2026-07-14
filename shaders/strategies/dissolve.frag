// ── strategies/dissolve.frag ─────────────────────────────────────────────────
// Foveal view: white noise / static.   Peripheral view: full coherent image.
// The canonical foveal-evasion move. Stare and it dissolves into snow.
// ─────────────────────────────────────────────────────────────────────────────
#include "../core/foveal_mask.frag"
#include "../core/peripheral_render.frag"
#include "../core/decoy_generator.frag"

void main() {
    vec2 uv = gl_FragCoord.xy / iResolution.xy;

    vec3 peripheral = render_peripheral(uv);
    vec3 decoy = render_decoy(uv, peripheral);

    // Weight is 1 at gaze (→ decoy), 0 in periphery (→ image).
    float w = foveal_weight(uv);

    // A little dithered grain at the boundary makes the dissolve feel physical.
    w = clamp(w + (white_noise(uv, iTime) - 0.5) * 0.15, 0.0, 1.0);

    vec3 col = mix(peripheral, decoy, w);
    gl_FragColor = vec4(col, 1.0);
}
