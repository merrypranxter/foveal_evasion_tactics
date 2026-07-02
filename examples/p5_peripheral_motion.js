// foveal-evasion · PERIPHERAL MOTION — p5.js sketch
//
// Demonstrates the single most peripherally-salient cue: MOTION. A field of
// dots drifts everywhere. Near your gaze (the mouse) the dots are frozen and
// faded; in the periphery they move and brighten. The moving pattern spells a
// direction of flow you can only "see" out of the corner of your eye.
//
// Run: paste into https://editor.p5js.org/ (p5 is preloaded there), or include
// p5.min.js in an HTML page alongside this file.

const N = 900;          // dot count
const dots = [];
let fovea;              // p5.Vector, gaze center in pixels

function setup() {
  createCanvas(windowWidth, windowHeight);
  fovea = createVector(width / 2, height / 2);
  for (let i = 0; i < N; i++) {
    dots.push({
      base: createVector(random(width), random(height)),
      phase: random(TWO_PI),
      speed: random(0.5, 1.5),
    });
  }
  noStroke();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  background(8, 9, 12);
  fovea.set(mouseX || width / 2, mouseY || height / 2);

  const t = millis() * 0.001;
  const foveaR = min(width, height) * 0.14;   // foveal disc radius in px

  for (const d of dots) {
    // Eccentricity 0..1: 0 at gaze, 1 far away.
    const dist = dist2(d.base.x, d.base.y, fovea.x, fovea.y);
    const ecc = constrain(dist / (min(width, height) * 0.6), 0, 1);

    // Foveal weight (Gaussian): 1 at gaze → motion suppressed there.
    const w = Math.exp(-(dist * dist) / (2 * foveaR * foveaR));

    // Coherent drift: everything flows along a slowly rotating vector field.
    const flow = noise(d.base.x * 0.002, d.base.y * 0.002, t * 0.1) * TWO_PI * 2;
    const amp = 26 * ecc;                       // motion grows with eccentricity
    const x = d.base.x + cos(flow + d.phase) * amp * (1 - w);
    const y = d.base.y + sin(flow + d.phase) * amp * (1 - w);

    // Periphery bright, fovea dim (color is unreliable off-axis → use luma).
    const bri = lerp(40, 235, ecc) * (1 - 0.7 * w);
    fill(bri, bri * 0.98, bri * 0.9);
    circle(x, y, lerp(1.5, 3.5, ecc));
  }
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}
