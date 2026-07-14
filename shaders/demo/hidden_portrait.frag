// ── demo/hidden_portrait.frag ────────────────────────────────────────────────
// A face that only exists in your periphery. The visual system detects facial
// "gist" off-axis remarkably well; fixate and the features dissolve into grain.
// ─────────────────────────────────────────────────────────────────────────────
#include "../core/foveal_mask.frag"
#include "../core/decoy_generator.frag"
#include "../lib/noise.glsl"

float sdEllipse(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }

// A soft, low-frequency stylized face. Low-SF features survive in periphery.
vec3 face(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(iResolution.x / iResolution.y, 1.0);

    // Head.
    float head = smoothstep(0.02, -0.02, sdEllipse(p, vec2(0.26, 0.34)));
    // Eyes.
    float eyeL = smoothstep(0.01, -0.01, sdEllipse(p - vec2(-0.10, 0.07), vec2(0.05, 0.03)));
    float eyeR = smoothstep(0.01, -0.01, sdEllipse(p - vec2( 0.10, 0.07), vec2(0.05, 0.03)));
    // Mouth (a wide soft arc).
    float mouth = smoothstep(0.012, -0.012, sdEllipse(p - vec2(0.0, -0.13), vec2(0.12, 0.025)));

    vec3 skin = vec3(0.62, 0.46, 0.40);
    vec3 col = mix(vec3(0.03), skin, head);
    col = mix(col, vec3(0.05, 0.04, 0.06), max(eyeL, eyeR));
    col = mix(col, vec3(0.30, 0.10, 0.12), mouth);

    // Soft shading so it reads as a volume in the periphery.
    col *= 0.7 + 0.3 * smoothstep(0.4, -0.4, p.y);
    return col;
}

void main() {
    vec2 uv = gl_FragCoord.xy / iResolution.xy;

    vec3 portrait = face(uv);
    vec3 decoy = render_decoy(uv, portrait);

    float w = foveal_weight(uv);
    // Extra dither so the face crumbles convincingly under direct fixation.
    w = clamp(w + (white_noise(uv, iTime) - 0.5) * 0.25, 0.0, 1.0);

    gl_FragColor = vec4(mix(portrait, decoy, w), 1.0);
}
