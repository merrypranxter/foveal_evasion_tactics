// foveal-evasion · DISSOLVE — Shadertoy edition
// Paste into a new shader at https://www.shadertoy.com and move the mouse.
// The coherent image lives in your periphery; fixate the cursor and it dissolves
// into static. (Shadertoy provides iResolution, iTime, iMouse for us.)

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i), b = hash21(i + vec2(1, 0));
    float c = hash21(i + vec2(0, 1)), d = hash21(i + vec2(1, 1));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
    float v = 0.0, amp = 0.5;
    mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) { v += amp * vnoise(p); p = r * p * 2.0; amp *= 0.5; }
    return v;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;

    // Gaze = mouse (fall back to center before the first click).
    vec2 gaze = iMouse.z > 0.5 ? iMouse.xy / iResolution.xy : vec2(0.5);

    // The hidden image: a drifting organic field (low spatial frequency).
    float n = fbm(uv * 6.0 + vec2(0.0, iTime * 0.15));
    float m = fbm(uv * 6.0 + vec2(5.2, -iTime * 0.12) + n);
    vec3 image = mix(vec3(0.05, 0.35, 0.55), vec3(0.95, 0.75, 0.20),
                     smoothstep(0.3, 0.7, m));

    // Live static decoy.
    float snow = hash21(fragCoord + iTime * 60.0);
    vec3 decoy = vec3(snow);

    // Aspect-corrected Gaussian foveal mask (1 at gaze, 0 in periphery).
    float aspect = iResolution.x / iResolution.y;
    vec2 d = uv - gaze; d.x *= aspect;
    float sigma = 0.12;
    float w = exp(-dot(d, d) / (2.0 * sigma * sigma));
    w = clamp(w + (snow - 0.5) * 0.15, 0.0, 1.0); // dithered boundary

    fragColor = vec4(mix(image, decoy, w), 1.0);
}
