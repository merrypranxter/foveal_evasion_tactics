// ── strategies/depth.frag ────────────────────────────────────────────────────
// Foveal: flat 2D.   Peripheral: stereoscopic depth via parallax cues.
// We fake depth monocularly using motion parallax + shading that only resolves
// off-axis. Look straight at it and the volume flattens to a plate.
// ─────────────────────────────────────────────────────────────────────────────
#include "../core/foveal_mask.frag"
#include "../lib/noise.glsl"

// A height field we'll light and parallax-shift.
float height(vec2 p) {
    return fbm(p * 3.0) * 0.7 + fbm(p * 9.0) * 0.3;
}

void main() {
    vec2 uv = gl_FragCoord.xy / iResolution.xy;
    float w = foveal_weight(uv);          // 1 foveal, 0 peripheral
    float ecc = 1.0 - w;

    // Parallax: shift sampling by a depth-dependent amount that oscillates,
    // simulating the micro-parallax the periphery integrates into depth.
    float h = height(uv);
    vec2 sway = vec2(sin(iTime * 0.8), cos(iTime * 0.6)) * 0.02 * ecc;
    vec2 p2 = uv + sway * h;
    float h2 = height(p2);

    // Normal-based shading from the height field gradient.
    vec2 e = vec2(1.0 / iResolution.x, 0.0);
    float hx = height(p2 + e.xy) - height(p2 - e.xy);
    float hy = height(p2 + e.yx) - height(p2 - e.yx);
    vec3 n = normalize(vec3(-hx, -hy, 0.06));
    vec3 L = normalize(vec3(0.5, 0.6, 0.8));
    float diff = clamp(dot(n, L), 0.0, 1.0);

    // Peripheral: full shaded relief. Foveal: flatten to mid-gray plate.
    vec3 relief = mix(vec3(0.08, 0.10, 0.16), vec3(0.85, 0.90, 1.0), diff);
    relief += vec3(0.1, 0.05, 0.0) * h2;          // warm depth tint
    vec3 flat_plate = vec3(0.35 + 0.05 * h);      // depth cues removed

    vec3 col = mix(relief, flat_plate, w);
    gl_FragColor = vec4(col, 1.0);
}
