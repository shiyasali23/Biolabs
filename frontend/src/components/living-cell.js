// The living cell on the home page, drawn on the graphics chip. The cell and its three rings turn anticlockwise together,
// the parts inside spin, drift and stretch, and the rings pass in front of the cell and behind it.
// It only moves the original picture: no colour, contrast or light is added, so it looks exactly like the still one.
//
// Timing: one full turn takes 150 seconds, a pace chosen by eye: do not speed it up. One breath is 10 seconds (0.1 Hz, calm
// breathing). The other rhythms are set apart by the golden ratio, so the scene never repeats itself exactly.
// Nothing reacts to the mouse, on purpose.
const BREATH = 10, TURN = 150, GOLDEN = (1 + Math.sqrt(5)) / 2, TAU = Math.PI * 2;
const MAX_PIXELS = 2.8e6;

// Where the round cell sits in the square picture (fractions of its side).
const CENTRE = [.5003, .4927], RADII = [.4521, .4452];

// Round parts of the picture, in pixels of the 1200px artwork. Each one moves in its own way, like a soft body in thick liquid:
// x, y, radius | spin: seconds per anticlockwise turn, on top of the cell's own (0 = none) | drift: how far it wanders, in radii
// | pace: how quickly | squash: how much it stretches and squeezes, keeping its area | pulse: how much it swells
// | float: light parts rise and heavy parts sink towards the bottom of the screen, whichever way the cell is turned | height: depth.
const PARTS = [
  [605, 592, 161, 75, .025, .19, .014, .012, -.03, 1],     // the core: heavy, slow, breathing
  [893, 781, 126, 120, .04, .23, .03, .022, -.03, .5],     // the large round part with the purple tree
  [300, 316, 62, 64, .1, .31, .075, .02, .05, .8],         // the smooth egg: stretches the most
  [855, 372, 37, 48, .1, .37, .03, .03, -.08, .5],         // dark balls: dense, they sink and jostle
  [358, 558, 34, 56, .12, .43, .05, .04, .05, .6],
  [672, 862, 37, 70, .16, .33, .07, .03, .2, .6],          // clear bubbles: light, they rise and wobble
  [285, 772, 34, 52, .15, .39, .07, .03, .18, .6],
  [318, 946, 28, 44, .13, .47, .06, .04, .14, .5],
  [418, 249, 31, 60, .12, .41, .07, .03, .14, .5],
  [997, 662, 23, 46, .14, .53, .05, .04, .12, .4],
  [510, 133, 22, 42, .12, .49, .05, .04, .1, .3],
  [183, 747, 21, 50, .12, .57, .05, .04, .1, .3],
  [633, 955, 58, 0, .11, .27, .085, .025, .14, .6],        // large soft vesicles: slow and stretchy
  [545, 885, 48, 0, .12, .29, .08, .025, .12, .4],
  [446, 420, 33, 0, .1, .35, .06, .05, .06, .4],
  [995, 352, 36, 0, .1, .32, .06, .03, .08, .4],
].map(([x, y, radius, spin, drift, pace, squash, pulse, float, height], i) => ({
  x: (x / 1200 - CENTRE[0]) / RADII[0], y: (y / 1200 - CENTRE[1]) / RADII[1], radius: radius / 1200 / RADII[0],
  spin, drift, pace, squash, pulse, float, height: height * .7, phase: i * 2.4,
}));

// Never repeats: three slow waves whose speeds are set apart by the golden ratio.
const wander = (t, phase) => .55 * Math.sin(t + phase) + .3 * Math.sin(t * GOLDEN + phase * 2.1) + .15 * Math.sin(t * GOLDEN * GOLDEN + phase * 3.7);

// Rings, the same as the drawn ones: size when lying across and when standing up (1 = the cell's own radius; they stay clear
// of the text and the edge of the hero), the same two sizes on phones, flatness, starting angle, turning speed next to the cell, colour.
const RINGS = [
  { size: [1.66, 1.4], phone: [1.22, 1.6], flat: .333, angle: -.19, rate: 1, color: [63, 165, 150], start: .5 },
  { size: [1.33, 1.33], phone: [1.2, 1.3], flat: .467, angle: 1.26, rate: 1 / GOLDEN, color: [169, 154, 85], start: 2.6 },
  { size: [1.57, 1.36], phone: [1.18, 1.48], flat: .278, angle: .49, rate: GOLDEN, color: [111, 85, 124], start: 4.6 },
];

const VERTEX = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0., 1.); }`;

const fragment = taps => `#version 300 es
precision highp float;
#define N ${PARTS.length}
#define TAU 6.2831853
out vec4 color;
uniform sampler2D art;
uniform vec2 size, middle, radii, turn, tilt; // turn = cosine and sine; tilt = where the view leans, in the picture's own frame
uniform float t, unit, drawn, lod;            // unit = device pixels per CSS pixel; drawn = how much of each ring is there; lod = picture detail level that matches the screen
uniform vec4 parts[N], moves[N], shapes[N];   // x y radius height | drift xy, spin cosine and sine | stretch matrix
uniform vec4 rings[3], dots[3];               // size, flatness, angle cosine and sine | position xy, angle on the ring
uniform vec3 inks[3], inner[3];
const vec2 C = vec2(${CENTRE}), R = vec2(${RADII}) * .995;

vec4 pick(vec2 s, vec2 dx, vec2 dy) {
  vec2 at = C + s * R;
${taps > 1 ? `  // Four samples inside every screen pixel keep fine lines crisp without shimmering while they move.
  dx *= R * .42; dy *= R * .42;
  return .25 * (textureLod(art, at + dx * .125 + dy * .375, lod - 1.) + textureLod(art, at - dx * .375 + dy * .125, lod - 1.)
    + textureLod(art, at + dx * .375 - dy * .125, lod - 1.) + textureLod(art, at - dx * .125 - dy * .375, lod - 1.));` : "  return textureLod(art, at, lod - .6);"}
}

// The skin of a real cell trembles in slow waves, and long waves are always bigger than short ones.
float skin(vec2 q) {
  float a = atan(q.y, q.x);
  return 1.0075 + .0036 * sin(2. * a + t * .23) + .002 * sin(3. * a - t * .31 + 1.) + .0011 * sin(4. * a + t * .43 + 2.) + .0007 * sin(5. * a - t * .53 + 4.);
}

vec3 cell(vec2 q, float r) {
  vec2 p = vec2(turn.x * q.x - turn.y * q.y, turn.y * q.x + turn.x * q.y);
  float inside = 1. - smoothstep(.8, .97, r); // the outer edge stays round
  float dome = sqrt(max(0., 1. - r * r));
  p -= tilt * dome * .35 * inside;

  // Thick liquid: slow currents that never fall into step.
  vec2 flow = vec2(
    sin(p.y * 5.1 + t * .31) + .6 * sin(p.x * 8.3 - t * .23 + p.y * 4.) + .35 * sin(p.y * 14. + t * .47),
    cos(p.x * 4.7 - t * .27) + .6 * cos(p.y * 7.9 + t * .21 + p.x * 5.) + .35 * cos(p.x * 13. - t * .41));
  p += flow * .0085 * inside;

  // The strands are held by the skin and the core. They sway like sea grass, and slow waves run along them from the core outwards.
  float held = smoothstep(.34, .6, r) * (1. - smoothstep(.66, .94, r)), around = atan(p.y, p.x);
  float sway = (.06 * sin(t * .17) + .025 * sin(t * .39 + p.x * 3.) + .011 * sin(r * 17. - t * .62 + 2. * around)) * held
    + .018 * sin(t * .21 + 1.) * smoothstep(.84, .92, r) * (1. - smoothstep(.95, 1., r));
  float cs = cos(sway), sn = sin(sway);
  p = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);

  // Every part drifts, breathes and squashes like a soft ball, and pulls what is around it.
  vec2 s = p;
  for (int i = 0; i < N; i++) {
    vec2 d = p - parts[i].xy; float reach = parts[i].z * 1.9, l = dot(d, d);
    if (l > reach * reach) continue;
    float f = (1. - smoothstep(parts[i].z * .8, reach, sqrt(l))) * inside;
    s -= f * (moves[i].xy + vec2(dot(shapes[i].xy, d), dot(shapes[i].zw, d)));
  }

  // Round parts also spin on their own, cross faded at their edge so nothing winds up or tears.
  vec2 dx = vec2(turn.x, turn.y) / radii.x, dy = vec2(-turn.y, turn.x) / radii.x; // one screen pixel, in the picture
  vec3 base = pick(s, dx, dy).rgb;
  for (int i = 0; i < 12; i++) {
    vec2 d = s - parts[i].xy; float l = dot(d, d), z = parts[i].z;
    if (l > z * z) continue;
    float m = 1. - smoothstep(z * .86, z, sqrt(l)), c = moves[i].z, n = moves[i].w;
    vec2 at = vec2(c * d.x - n * d.y, n * d.x + c * d.y) + parts[i].xy;
    if (i == 0) for (int k = 0; k < 3; k++) { // the bubbles inside the core wander on their own
      vec2 b = at - inner[k].xy; float h = inner[k].z * 2.4, o = length(b);
      if (o < h) at -= (1. - smoothstep(inner[k].z, h, o)) * inner[k].z * .5 * vec2(sin(t * (.27 + .06 * float(k)) + float(k) * 2.), cos(t * (.22 + .05 * float(k)) + float(k)));
    }
    base = mix(base, pick(at, vec2(c * dx.x - n * dx.y, n * dx.x + c * dx.y), vec2(c * dy.x - n * dy.y, n * dy.x + c * dy.y)).rgb, m);
    break;
  }

  return base;
}

// Distance in pixels from a ring's line, and where on the ring this spot is.
float ring(vec4 k, vec2 w, out vec2 e) {
  vec2 u = vec2(k.z * w.x + k.w * w.y, -k.w * w.x + k.z * w.y), axes = vec2(k.x, k.x * k.y);
  e = u / axes; float n = max(length(e), 1e-4);
  return abs(n - 1.) * n / max(length(e / axes), 1e-4) * radii.x;
}

void over(inout vec4 under, vec3 ink, float alpha) { under = vec4(ink * alpha, alpha) + under * (1. - alpha); }

void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - middle, q = at / radii, w = at / radii.x;
  if (length(q) < 1.1) q /= skin(q);
  float r = length(q), edge = clamp((1. - r) * radii.x + .5, 0., 1.);
  vec4 back = vec4(0.), front = vec4(0.);
  for (int i = 0; i < 3; i++) {
    vec2 e; float d = ring(rings[i], w, e);
    float behind = mod(atan(e.y, e.x) - dots[i].z, TAU); // how far behind the dot, along its path
    float tail = exp(-behind * 1.8), there = smoothstep(0., .25, drawn * TAU - behind);
    float line = clamp(unit * (.5 + .2 * tail) + .5 - d, 0., 1.), alpha = line * (.42 + .2 * tail) * there;
    float dotSize = unit * mix(4.4, 5.4, dots[i].w), far = length(at - dots[i].xy);
    float ball = clamp(dotSize + .5 - far, 0., 1.), core = clamp(dotSize - 2. * unit + .5 - far, 0., 1.);
    float halo = exp(-max(far - dotSize, 0.) / (unit * 4.)) * .16;
    bool lineFront = e.y > 0., dotFront = dots[i].w > .5;
    if (lineFront) over(front, inks[i], min(alpha, 1.)); else over(back, inks[i], min(alpha, 1.));
    vec4 bead = vec4(0.);
    over(bead, inks[i], halo * step(ball, .999)); over(bead, vec3(1.), ball); over(bead, inks[i], core);
    bead *= smoothstep(0., .08, drawn);
    if (dotFront) front = bead + front * (1. - bead.a); else back = bead + back * (1. - bead.a);
  }
  color = back;
  if (edge > 0.) color = vec4(cell(q, r), 1.) * edge + color * (1. - edge);
  color = front + color * (1. - front.a);
}`;

export function startLivingCell(canvas, image) {
  const frame = canvas.parentElement, hero = canvas.closest("section");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl || gl.isContextLost()) return null;
  const compile = (type, source) => { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); return shader; };
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const program = gl.createProgram();
  for (const shader of [compile(gl.VERTEX_SHADER, VERTEX), compile(gl.FRAGMENT_SHADER, fragment(touch ? 1 : 4))]) { gl.attachShader(program, shader); gl.deleteShader(shader); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV === "development") console.warn("Living cell:", gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s)).join("\n"), gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.bindAttribLocation(program, 0, "a");
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const u = {};
  for (const name of ["size", "middle", "radii", "turn", "tilt", "t", "unit", "drawn", "lod", "parts", "moves", "shapes", "rings", "dots", "inks", "inner"]) u[name] = gl.getUniformLocation(program, name);
  const parts = new Float32Array(PARTS.length * 4), moves = new Float32Array(PARTS.length * 4), shapes = new Float32Array(PARTS.length * 4);
  const rings = new Float32Array(12), dots = new Float32Array(12);
  PARTS.forEach((part, i) => parts.set([part.x, part.y, part.radius, part.height], i * 4));
  gl.uniform4fv(u.parts, parts);
  gl.uniform3fv(u.inner, [[700, 622, 16], [672, 564, 14], [712, 540, 9]].flatMap(([x, y, z]) => [(x / 1200 - CENTRE[0]) / RADII[0], (y / 1200 - CENTRE[1]) / RADII[1], z / 1200 / RADII[0]]));
  gl.uniform3fv(u.inks, RINGS.flatMap(ring => ring.color.map(v => v / 255)));

  // The canvas covers the cell and its rings but never more than the hero, and it sits on whole screen pixels:
  // half a pixel off is enough to blur everything.
  let view = null, quality = 1;
  const layout = () => {
    const box = frame.getBoundingClientRect(), bounds = hero.getBoundingClientRect();
    if (!box.width) { view = null; return; }
    const phone = window.innerWidth <= 820 ? 1 : 0, radius = box.width * RADII[0];
    const x = box.left + box.width * CENTRE[0], y = box.top + box.height * CENTRE[1], [across, up] = phone ? RINGS[0].phone : RINGS[0].size, wide = radius * across + 14, tall = radius * up + 14;
    const real = Math.min(3, window.devicePixelRatio || 1), scrollY = window.scrollY;
    const snap = v => Math.round(v * real) / real;
    const left = snap(Math.max(bounds.left, x - wide)), right = snap(Math.min(bounds.right, x + wide));
    const above = snap(Math.max(bounds.top, y - tall) + scrollY) - scrollY, below = snap(Math.min(bounds.bottom, y + tall) + scrollY) - scrollY;
    const width = right - left, height = below - above;
    if (width <= 0 || height <= 0) { view = null; return; }
    const unit = Math.min(real, Math.sqrt(MAX_PIXELS / (width * height))) * quality;
    canvas.style.left = `${left - box.left}px`; canvas.style.top = `${above - box.top}px`;
    canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
    const w = Math.round(width * unit), h = Math.round(height * unit);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    view = { w, h, unit, phone, x: (x - left) * unit, y: (y - above) * unit, rx: radius * unit, ry: box.height * RADII[1] * unit };
  };

  let time = 0, turned = 0, drawn = 0;
  const draw = () => {
    if (!view) return;
    const angle = turned * TAU, cos = Math.cos(angle), sin = Math.sin(angle);
    const breath = .5 - .5 * Math.cos((time / BREATH) * TAU);
    // The view circles slowly around the cell. Seeing near things move more than far ones is what makes the eye read depth.
    const nod = (time / (BREATH * GOLDEN ** 3)) * TAU, tx = .018 * Math.cos(nod), ty = .018 * Math.sin(nod);
    const lx = cos * tx - sin * ty, ly = sin * tx + cos * ty;
    // Which way is down on the screen, seen from inside the turning cell.
    const downX = sin, downY = cos;
    PARTS.forEach((part, i) => {
      const k = part.phase, z = part.radius, pace = time * part.pace;
      const squash = part.squash * wander(pace * 1.3, k), swell = i ? part.pulse * wander(pace * .8, k * .6) : part.pulse * (breath * 2 - 1);
      const axis = k + .9 * wander(pace * .4, k * 1.3), ax = Math.cos(axis), ay = Math.sin(axis);
      // Liquid pushes each part round a little unevenly, never at a machine's steady speed.
      const spin = part.spin ? (time / part.spin) * TAU + .16 * wander(pace * .7, k * .9) : 0;
      moves.set([
        z * (part.drift * wander(pace, k) - part.float * downX) + lx * part.height,
        z * (part.drift * wander(pace * .87, k * 1.7 + 1) - part.float * downY) + ly * part.height, Math.cos(spin), Math.sin(spin)], i * 4);
      shapes.set([squash * (2 * ax * ax - 1) + swell, squash * 2 * ax * ay, squash * 2 * ax * ay, squash * (2 * ay * ay - 1) + swell], i * 4);
    });
    const grow = 1 + .004 * breath;
    RINGS.forEach((ring, i) => {
      const lean = ring.angle - angle * ring.rate, c = Math.cos(lean), s = Math.sin(lean), [across, up] = view.phone ? ring.phone : ring.size, size = Math.hypot(across * c, up * s);
      const flat = ring.flat + .05 * Math.sin((time / (BREATH * GOLDEN ** (i + 2))) * TAU + i * 2);
      // Kepler's rule for real orbits: the wider the ring, the slower its dot.
      const on = ring.start - (time / (10 * ring.size[0] ** 1.5)) * TAU, x = Math.cos(on) * size, y = Math.sin(on) * size * flat;
      rings.set([size, flat, c, s], i * 4);
      dots.set([(c * x - s * y) * view.rx, (s * x + c * y) * view.rx, ((on % TAU) + TAU) % TAU, Math.sin(on) * .5 + .5], i * 4);
    });
    gl.uniform2f(u.size, view.w, view.h);
    gl.uniform2f(u.middle, view.x, view.y);
    gl.uniform2f(u.radii, view.rx * grow, view.ry * grow);
    gl.uniform2f(u.turn, cos, sin);
    gl.uniform2f(u.tilt, lx, ly);
    gl.uniform1f(u.t, time);
    gl.uniform1f(u.unit, view.unit);
    gl.uniform1f(u.drawn, drawn);
    gl.uniform1f(u.lod, Math.log2((image.naturalWidth * RADII[0]) / view.rx));
    gl.uniform4fv(u.moves, moves);
    gl.uniform4fv(u.shapes, shapes);
    gl.uniform4fv(u.rings, rings);
    gl.uniform4fv(u.dots, dots);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Smoothness comes first: if a device cannot keep up, draw slightly fewer pixels. If that does not help
  // (a phone in battery saver runs at 30 frames whatever we do), go back to full sharpness.
  let samples = 0, total = 0, slow = 0, settled = false;
  const pace = delta => {
    if (settled || time < 1.5 || delta > .25) return;
    samples++; total += delta;
    if (samples < 50) return;
    const average = total / samples;
    samples = 0; total = 0;
    if (!slow) { if (average > .0215) { slow = average; quality = .7; layout(); } else if (time > 12) settled = true; }
    else { settled = true; if (average > slow * .85) { quality = 1; layout(); } }
  };

  let request = 0, last = 0, lost = false;
  const loop = now => {
    request = requestAnimationFrame(loop);
    const delta = last ? (now - last) / 1000 : 0, step = Math.min(delta, .05);
    last = now;
    time += step;
    // It eases in from rest over two seconds.
    const start = Math.min(1, time / 2);
    turned += (step / TURN) * start * start * (3 - 2 * start);
    drawn = Math.min(1, drawn + step / 2.4);
    draw();
    pace(delta);
  };
  const stop = () => { cancelAnimationFrame(request); request = 0; last = 0; };
  const play = () => { if (!request && !lost) request = requestAnimationFrame(loop); };
  // If the browser takes the graphics chip back, the still picture underneath shows again.
  const onLost = () => { lost = true; stop(); canvas.hidden = true; };
  const resized = new ResizeObserver(() => { layout(); if (request || time) draw(); });

  layout();
  draw();
  resized.observe(frame); resized.observe(hero);
  canvas.addEventListener("webglcontextlost", onLost);
  return {
    play, stop,
    seek(seconds) { time = seconds; turned = seconds / TURN; drawn = 1; draw(); },
    destroy() {
      stop(); resized.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteTexture(texture); gl.deleteBuffer(buffer); gl.deleteProgram(program);
    },
  };
}
