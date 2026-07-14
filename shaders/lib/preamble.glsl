// ── preamble.glsl ────────────────────────────────────────────────────────────
// Auto-prepended to every fragment shader by js/renderer.js before compilation.
// Declares the uniform contract shared by all core / strategy / demo shaders.
// Do NOT #include this file yourself — the loader injects it exactly once.
//
// Coordinate convention: all positions are normalized 0..1 with the ORIGIN AT
// BOTTOM-LEFT (WebGL/GL convention). gaze_position is supplied in this space.
// ─────────────────────────────────────────────────────────────────────────────

#ifdef GL_ES
precision highp float;
#endif

uniform vec2  iResolution;            // viewport size in device pixels
uniform float iTime;                  // seconds since load
uniform int   iFrame;                 // frames since load

uniform vec2  gaze_position;          // foveal center, normalized 0..1
uniform float gaze_confidence;        // 0 = no tracker, 1 = locked-on eye gaze

// ── tunable parameters (mirror the table in README "Parameters") ─────────────
uniform float fovea_radius;           // size of central blind disc (0.02..0.30)
uniform float mask_softness;          // Gaussian edge width multiplier (0.2..3.0)
uniform float peripheral_detail;      // spatial-frequency cutoff (0..1, low = blurrier)
uniform float motion_amplification;   // extra peripheral motion gain (0..3)
uniform float color_saturation_falloff; // how fast color dies toward gaze (0..1)
uniform int   decoy_type;             // 0 noise · 1 static · 2 placeholder · 3 inverted

#define PI 3.14159265359
#define TAU 6.28318530718
