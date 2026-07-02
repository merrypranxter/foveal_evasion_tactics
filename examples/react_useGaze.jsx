// foveal-evasion · REACT
//
// A `useGaze()` hook (mouse proxy + optional WebGazer) and a <FovealEvasion>
// component that renders a WebGL dissolve behind its children. Zero deps beyond
// React. Copy into a Vite/Next/CRA project.
//
//   import { FovealEvasion } from "./react_useGaze.jsx";
//   <FovealEvasion style={{ width: "100vw", height: "100vh" }} />

import { useEffect, useRef, useState, useCallback } from "react";

const WEBGAZER_CDN = "https://webgazer.cs.brown.edu/webgazer.js";

/** Normalized gaze (0..1, origin bottom-left to match GL). */
export function useGaze({ smoothing = 0.18 } = {}) {
  const gaze = useRef({ x: 0.5, y: 0.5, confidence: 0 });
  const raw = useRef({ x: 0.5, y: 0.5 });
  const smooth = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const onMove = (e) => {
      const p = e.touches ? e.touches[0] : e;
      if (!p) return;
      raw.current.x = p.clientX / window.innerWidth;
      raw.current.y = 1 - p.clientY / window.innerHeight; // flip to GL space
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });

    let running = true;
    const tick = () => {
      if (!running) return;
      smooth.current.x += (raw.current.x - smooth.current.x) * smoothing;
      smooth.current.y += (raw.current.y - smooth.current.y) * smoothing;
      gaze.current.x = smooth.current.x;
      gaze.current.y = smooth.current.y;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    return () => {
      running = false;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchmove", onMove);
    };
  }, [smoothing]);

  const enableEyeTracking = useCallback(async () => {
    try {
      await new Promise((res, rej) => {
        if (document.querySelector(`script[src="${WEBGAZER_CDN}"]`)) return res();
        const s = document.createElement("script");
        s.src = WEBGAZER_CDN; s.async = true;
        s.onload = res; s.onerror = () => rej(new Error("webgazer load failed"));
        document.head.appendChild(s);
      });
      const wg = window.webgazer;
      wg.setGazeListener((data) => {
        if (!data) return;
        raw.current.x = data.x / window.innerWidth;
        raw.current.y = 1 - data.y / window.innerHeight;
        gaze.current.confidence = Math.min(1, gaze.current.confidence + 0.02);
      }).begin();
      wg.showVideoPreview(false).showPredictionPoints(false);
      return true;
    } catch (err) {
      console.warn("eye tracking unavailable:", err);
      return false;
    }
  }, []);

  return { gaze, enableEyeTracking };
}

const FRAG = `
  precision highp float;
  uniform vec2 uRes; uniform float uTime; uniform vec2 uGaze;
  float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
    float a=hash21(i),b=hash21(i+vec2(1,0)),c=hash21(i+vec2(0,1)),d=hash21(i+vec2(1,1));
    return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
  void main(){
    vec2 uv = gl_FragCoord.xy/uRes;
    float n = vnoise(uv*6.0+vec2(0.0,uTime*0.15));
    float m = vnoise(uv*6.0+vec2(5.2,-uTime*0.12)+n);
    vec3 img = mix(vec3(0.05,0.35,0.55), vec3(0.95,0.75,0.20), smoothstep(0.3,0.7,m));
    float snow = hash21(gl_FragCoord.xy+uTime*60.0);
    float aspect = uRes.x/uRes.y; vec2 d = uv-uGaze; d.x*=aspect;
    float w = exp(-dot(d,d)/(2.0*0.12*0.12));
    w = clamp(w+(snow-0.5)*0.15,0.0,1.0);
    gl_FragColor = vec4(mix(img, vec3(snow), w), 1.0);
  }`;

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }`;

export function FovealEvasion({ style, children }) {
  const canvasRef = useRef(null);
  const { gaze } = useGaze();
  const [error, setError] = useState(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext("webgl");
    if (!gl) { setError("WebGL unavailable"); return; }

    const mk = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER,
      new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const uGaze = gl.getUniformLocation(prog, "uGaze");
    const start = performance.now();
    let raf;

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    addEventListener("resize", resize);

    const draw = () => {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (performance.now() - start) / 1000);
      gl.uniform2f(uGaze, gaze.current.x, gaze.current.y);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      raf = requestAnimationFrame(draw);
    };
    draw();

    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); };
  }, [gaze]);

  return (
    <div style={{ position: "relative", ...style }}>
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block", cursor: "crosshair" }} />
      {error && <div style={{ position: "absolute", inset: 0, color: "#f66" }}>{error}</div>}
      {children}
    </div>
  );
}
