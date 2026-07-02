// ── js/renderer.js ───────────────────────────────────────────────────────────
// WebGL1 renderer for the foveal-evasion shaders.
//
//  • Loads a fragment shader, resolves `#include "relative/path"` recursively,
//    prepends shaders/lib/preamble.glsl, and compiles against a shared
//    fullscreen vertex shader.
//  • Exposes setUniforms() + render() driven by app.js's animation loop.
// ─────────────────────────────────────────────────────────────────────────────

const SHADER_ROOT = "shaders";
const PREAMBLE = `${SHADER_ROOT}/lib/preamble.glsl`;
const VERT = `${SHADER_ROOT}/lib/fullscreen.vert`;

// ── tiny fetch cache ─────────────────────────────────────────────────────────
const _textCache = new Map();
async function fetchText(path) {
  if (_textCache.has(path)) return _textCache.get(path);
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`failed to load ${path}: ${res.status}`);
  const txt = await res.text();
  _textCache.set(path, txt);
  return txt;
}

// Resolve a/b/../c style relative paths against a base directory.
function resolvePath(baseDir, rel) {
  const parts = (baseDir ? baseDir.split("/") : []).concat(rel.split("/"));
  const out = [];
  for (const p of parts) {
    if (p === "" || p === ".") continue;
    if (p === "..") out.pop();
    else out.push(p);
  }
  return out.join("/");
}

function dirOf(path) {
  const i = path.lastIndexOf("/");
  return i === -1 ? "" : path.slice(0, i);
}

// Recursively inline #include directives. `seen` dedupes so a file pulled in
// from two places is only emitted once (the in-shader #ifndef guards also
// protect against redefinition, but this keeps the source short).
const INCLUDE_RE = /^[ \t]*#include[ \t]+"([^"]+)"[ \t]*$/gm;
async function resolveIncludes(path, seen) {
  if (seen.has(path)) return ""; // already inlined
  seen.add(path);

  const src = await fetchText(path);
  const baseDir = dirOf(path);
  const matches = [...src.matchAll(INCLUDE_RE)];

  let out = "";
  let cursor = 0;
  for (const m of matches) {
    out += src.slice(cursor, m.index);
    const incPath = resolvePath(baseDir, m[1]);
    out += `\n// ── inlined ${incPath} ──\n`;
    out += await resolveIncludes(incPath, seen);
    cursor = m.index + m[0].length;
  }
  out += src.slice(cursor);
  return out;
}

// ── GL helpers ───────────────────────────────────────────────────────────────
function compile(gl, type, source, label) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    console.error(`[${label}] compile error:\n${log}\n--- source ---\n${numberLines(source)}`);
    gl.deleteShader(sh);
    throw new Error(`${label} failed to compile: ${log}`);
  }
  return sh;
}

function numberLines(src) {
  return src.split("\n").map((l, i) => `${String(i + 1).padStart(4)} | ${l}`).join("\n");
}

const UNIFORM_NAMES = [
  "iResolution", "iTime", "iFrame",
  "gaze_position", "gaze_confidence",
  "fovea_radius", "mask_softness", "peripheral_detail",
  "motion_amplification", "color_saturation_falloff", "decoy_type",
];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl =
      canvas.getContext("webgl", { antialias: false, preserveDrawingBuffer: true }) ||
      canvas.getContext("experimental-webgl");
    if (!gl) throw new Error("WebGL is not available in this browser.");
    this.gl = gl;
    this.program = null;
    this.uniforms = {};
    this.frame = 0;
    this.startTime = performance.now();
    this._initQuad();
  }

  _initQuad() {
    const gl = this.gl;
    // Two triangles covering clip space.
    const verts = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  }

  // Load + compile a fragment shader path into the active program.
  async load(fragPath) {
    const gl = this.gl;
    const [preamble, vertSrc, fragBody] = await Promise.all([
      fetchText(PREAMBLE),
      fetchText(VERT),
      resolveIncludes(fragPath, new Set()),
    ]);

    const fragSrc = `${preamble}\n${fragBody}`;

    const vs = compile(gl, gl.VERTEX_SHADER, vertSrc, "vertex");
    const fs = compile(gl, gl.FRAGMENT_SHADER, fragSrc, `fragment:${fragPath}`);

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, "a_position");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`link error: ${gl.getProgramInfoLog(prog)}`);
    }

    if (this.program) gl.deleteProgram(this.program);
    this.program = prog;

    this.uniforms = {};
    for (const name of UNIFORM_NAMES) {
      this.uniforms[name] = gl.getUniformLocation(prog, name);
    }

    // Reset the clock so each piece starts fresh.
    this.startTime = performance.now();
    this.frame = 0;
  }

  resize() {
    const gl = this.gl;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(this.canvas.clientWidth * dpr);
    const h = Math.floor(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  // state: { gaze:{x,y,confidence}, params:{...} }
  render(state) {
    const gl = this.gl;
    if (!this.program) return;
    this.resize();

    gl.useProgram(this.program);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const u = this.uniforms;
    const t = (performance.now() - this.startTime) / 1000;
    gl.uniform2f(u.iResolution, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.iTime, t);
    gl.uniform1i(u.iFrame, this.frame);

    const g = state.gaze;
    gl.uniform2f(u.gaze_position, g.x, g.y);
    gl.uniform1f(u.gaze_confidence, g.confidence);

    const p = state.params;
    gl.uniform1f(u.fovea_radius, p.fovea_radius);
    gl.uniform1f(u.mask_softness, p.mask_softness);
    gl.uniform1f(u.peripheral_detail, p.peripheral_detail);
    gl.uniform1f(u.motion_amplification, p.motion_amplification);
    gl.uniform1f(u.color_saturation_falloff, p.color_saturation_falloff);
    gl.uniform1i(u.decoy_type, p.decoy_type);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    this.frame++;
  }
}
