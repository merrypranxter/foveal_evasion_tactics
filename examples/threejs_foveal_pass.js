// foveal-evasion · THREE.JS POST-PROCESSING PASS
//
// Drop this into a Three.js project to foveate ANY scene you're already
// rendering: the periphery keeps your scene, the fovea dissolves it into a decoy
// (static by default). Great for turning an existing WebGL scene into a
// gaze-contingent piece without touching its materials.
//
// Requires three + its postprocessing addons:
//   import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
//   import { RenderPass }     from "three/addons/postprocessing/RenderPass.js";
//   import { ShaderPass }     from "three/addons/postprocessing/ShaderPass.js";
//
// Wiring:
//   const composer = new EffectComposer(renderer);
//   composer.addPass(new RenderPass(scene, camera));
//   const foveal = new ShaderPass(FovealEvasionShader);
//   composer.addPass(foveal);
//   // each frame:
//   foveal.uniforms.uGaze.value.set(gx, gy);        // 0..1, y up
//   foveal.uniforms.uTime.value = clock.getElapsedTime();
//   foveal.uniforms.uResolution.value.set(w, h);
//   composer.render();

import { Vector2 } from "three";

export const FovealEvasionShader = {
  name: "FovealEvasionShader",

  uniforms: {
    tDiffuse:     { value: null },              // supplied by EffectComposer
    uGaze:        { value: new Vector2(0.5, 0.5) },
    uTime:        { value: 0 },
    uResolution:  { value: new Vector2(1, 1) },
    uFoveaRadius: { value: 0.12 },
    uSoftness:    { value: 1.0 },
    uDecoy:       { value: 0 },                 // 0 noise · 1 frozen · 2 gray
  },

  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,

  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2  uGaze;
    uniform float uTime;
    uniform vec2  uResolution;
    uniform float uFoveaRadius;
    uniform float uSoftness;
    uniform int   uDecoy;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec3 scene = texture2D(tDiffuse, vUv).rgb;

      // Aspect-corrected Gaussian foveal mask (1 at gaze → decoy).
      float aspect = uResolution.x / uResolution.y;
      vec2 d = vUv - uGaze; d.x *= aspect;
      float sigma = max(uFoveaRadius * uSoftness, 1e-3);
      float w = exp(-dot(d, d) / (2.0 * sigma * sigma));

      // Decoy variants.
      vec3 decoy;
      if (uDecoy == 1) {
        decoy = vec3(hash21(floor(vUv * uResolution)));         // frozen static
      } else if (uDecoy == 2) {
        float g = dot(scene, vec3(0.2126, 0.7152, 0.0722));
        decoy = vec3(g);                                        // gray scene
      } else {
        decoy = vec3(hash21(vUv * uResolution + uTime * 60.0)); // live snow
        w = clamp(w + (decoy.r - 0.5) * 0.15, 0.0, 1.0);        // dither edge
      }

      gl_FragColor = vec4(mix(scene, decoy, w), 1.0);
    }
  `,
};
