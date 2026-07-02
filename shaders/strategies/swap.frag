// ── strategies/swap.frag ─────────────────────────────────────────────────────
// Two *different* images. Foveal: a boring geometric placeholder. Peripheral: a
// complex organic scene. Neither is "noise" — the trick is that the eye keeps
// confirming the dull version wherever it lands.
// ─────────────────────────────────────────────────────────────────────────────
#include "../core/foveal_mask.frag"
#include "../core/peripheral_render.frag"

// Override the default peripheral field with a busier organic scene so the
// contrast against the flat foveal placeholder is stronger.
vec3 organic_scene(vec2 uv, float t) {
    float n = fbm(uv * 4.0 + vec2(t * 0.1, 0.0));
    float ridges = abs(fbm(uv * 8.0 - vec2(0.0, t * 0.07)) - 0.5) * 2.0;
    vec3 deep = vec3(0.10, 0.02, 0.18);
    vec3 bloom = vec3(0.95, 0.45, 0.65);
    vec3 c = mix(deep, bloom, smoothstep(0.2, 0.8, n));
    c += vec3(0.2, 0.5, 0.3) * (1.0 - ridges);
    return c;
}

vec3 flat_placeholder(vec2 uv) {
    // Calm, low-contrast geometry. Nothing rewards a fixation.
    vec2 g = floor(uv * 6.0);
    float checker = mod(g.x + g.y, 2.0);
    return mix(vec3(0.18, 0.19, 0.21), vec3(0.22, 0.23, 0.25), checker);
}

void main() {
    vec2 uv = gl_FragCoord.xy / iResolution.xy;

    vec3 peripheral = organic_scene(uv, iTime);
    vec3 placeholder = flat_placeholder(uv);

    float w = foveal_weight(uv);
    vec3 col = mix(peripheral, placeholder, w);
    gl_FragColor = vec4(col, 1.0);
}
