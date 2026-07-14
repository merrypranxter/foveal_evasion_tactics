// ── demo/text_reveal.frag ────────────────────────────────────────────────────
// A message only legible when you are NOT looking at it: "LOOK AWAY".
// The periphery reads word gist; the fovea (where the letters are sharp) is
// overwritten with noise, so the reading happens only off-axis.
//
// Glyphs are a 5×5 bitmap font decoded with float math (no bitwise ops, so this
// stays WebGL1 / GLSL ES 1.00 compatible).
// ─────────────────────────────────────────────────────────────────────────────
#include "../core/foveal_mask.frag"
#include "../lib/noise.glsl"

// Row bit patterns (5 bits each, top row first), packed as integers 0..31.
// 1 = ink. Returned as float for float-based bit extraction.
float glyphRow(int id, int row) {
    // id: 0 space, 1 L, 2 O, 3 K, 4 A, 5 W, 6 Y
    if (id == 1) {            // L
        if (row == 0) return 16.0; if (row == 1) return 16.0;
        if (row == 2) return 16.0; if (row == 3) return 16.0; return 31.0;
    } else if (id == 2) {     // O
        if (row == 0) return 14.0; if (row == 1) return 17.0;
        if (row == 2) return 17.0; if (row == 3) return 17.0; return 14.0;
    } else if (id == 3) {     // K
        if (row == 0) return 18.0; if (row == 1) return 20.0;
        if (row == 2) return 24.0; if (row == 3) return 20.0; return 18.0;
    } else if (id == 4) {     // A
        if (row == 0) return 14.0; if (row == 1) return 17.0;
        if (row == 2) return 31.0; if (row == 3) return 17.0; return 17.0;
    } else if (id == 5) {     // W
        if (row == 0) return 17.0; if (row == 1) return 17.0;
        if (row == 2) return 21.0; if (row == 3) return 21.0; return 10.0;
    } else if (id == 6) {     // Y
        if (row == 0) return 17.0; if (row == 1) return 10.0;
        if (row == 2) return 4.0;  if (row == 3) return 4.0;  return 4.0;
    }
    return 0.0;               // space
}

// Phrase "LOOK AWAY" → glyph ids per cell.
int phrase(int i) {
    if (i == 0) return 1;     // L
    if (i == 1) return 2;     // O
    if (i == 2) return 2;     // O
    if (i == 3) return 3;     // K
    if (i == 4) return 0;     // (space)
    if (i == 5) return 4;     // A
    if (i == 6) return 5;     // W
    if (i == 7) return 4;     // A
    return 6;                 // Y
}

// Returns 1.0 where the letter ink covers uv, else 0.0.
float textMask(vec2 uv) {
    const float CELLS = 9.0;
    // Text band, vertically centered.
    float bandY = (uv.y - 0.45) / 0.10;     // 0..1 inside the band
    if (bandY < 0.0 || bandY > 1.0) return 0.0;

    float gx = uv.x * CELLS;
    int idx = int(floor(gx));
    if (idx < 0 || idx > 8) return 0.0;
    float fx = fract(gx);

    // 5×5 grid with a little horizontal margin so glyphs don't touch.
    float cx = (fx - 0.1) / 0.8;            // remap 0.1..0.9 → 0..1
    if (cx < 0.0 || cx > 1.0) return 0.0;

    int col = int(floor(cx * 5.0));
    int row = int(floor((1.0 - bandY) * 5.0));
    float rb = glyphRow(phrase(idx), row);

    // bit = floor(rb / 2^(4-col)) mod 2
    float bit = mod(floor(rb / pow(2.0, 4.0 - float(col))), 2.0);
    return bit;
}

void main() {
    vec2 uv = gl_FragCoord.xy / iResolution.xy;

    // High-contrast text on a quietly shifting ground (motion aids periphery).
    float ink = textMask(uv);
    vec3 ground = vec3(0.06, 0.07, 0.09) + 0.02 * fbm(uv * 8.0 + iTime * 0.2);
    vec3 letters = vec3(0.95, 0.92, 0.80);
    vec3 message = mix(ground, letters, ink);

    // Fovea: pure static, destroying legibility wherever you fixate.
    float n = white_noise(uv, iTime);
    vec3 decoy = vec3(n);

    float w = foveal_weight(uv);
    gl_FragColor = vec4(mix(message, decoy, w), 1.0);
}
