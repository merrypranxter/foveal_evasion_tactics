// ── strategies/chromatic.frag ────────────────────────────────────────────────
// Foveal: grayscale.   Peripheral: full hyper-saturated color.
// Inverts the usual physiology (periphery is color-poor) for an uncanny effect:
// color exists only where you can't resolve it. The grays you stare at are a
// lie the moment you look away.
// ─────────────────────────────────────────────────────────────────────────────
#include "../core/foveal_mask.frag"
#include "../core/peripheral_render.frag"

void main() {
    vec2 uv = gl_FragCoord.xy / iResolution.xy;

    // Vivid color field.
    float t = iTime * (0.4 + motion_amplification * 0.3);
    float n = fbm(uv * 5.0 + vec2(t * 0.2, -t * 0.15));
    vec3 hue = 0.5 + 0.5 * cos(TAU * (n + vec3(0.0, 0.33, 0.67)) + t);
    hue = pow(hue, vec3(0.7));                 // push saturation

    float w = foveal_weight(uv);               // 1 foveal → gray

    // Desaturate toward gaze. color_saturation_falloff sharpens the gradient.
    float g = luma(hue);
    float desat = clamp(w * (0.5 + color_saturation_falloff), 0.0, 1.0);
    vec3 col = mix(hue, vec3(g), desat);

    gl_FragColor = vec4(col, 1.0);
}
