// ── fullscreen.vert ──────────────────────────────────────────────────────────
// Single triangle/quad that covers the viewport. Shared by every program.
// The renderer binds a buffer of clip-space positions to a_position.
// ─────────────────────────────────────────────────────────────────────────────
attribute vec2 a_position;

void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
}
