// ── noise.glsl ───────────────────────────────────────────────────────────────
// Cheap hash / value-noise / fbm helpers. GLSL ES 1.00 compatible.
// #include "../lib/noise.glsl"
// ─────────────────────────────────────────────────────────────────────────────
#ifndef NOISE_GLSL
#define NOISE_GLSL

// Integer-ish hash → [0,1). Stable across drivers (no sin() precision games).
float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
    float n = hash21(p);
    return vec2(n, hash21(p + n));
}

// White noise that also varies in time — the classic "TV static" decoy.
float white_noise(vec2 uv, float t) {
    return hash21(uv * iResolution.xy + vec2(t * 71.0, t * 113.0));
}

// Smooth value noise.
float value_noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);          // smoothstep interp
    float a = hash21(i + vec2(0.0, 0.0));
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Fractal Brownian motion — organic, periphery-friendly texture.
float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
        v += amp * value_noise(p);
        p = rot * p * 2.0;
        amp *= 0.5;
    }
    return v;
}

#endif
