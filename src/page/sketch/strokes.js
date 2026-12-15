// Hand-drawn strokes for WebGL. A stroke is a polyline in a part's own space; the vertex shader turns each point
// into a ribbon of fixed screen width, so a line keeps its weight however far the camera is. The hand is in the
// points (wobble, bow and overshoot past corners, from seeded noise, so nothing moves between frames) and in the
// width along the stroke (pen pressure). The fragment shader adds pencil grain and draws the stroke on over time.
import { rng, noise1 } from './random.js';

// Widths in CSS pixels. Wobble, bow and overshoot scale a hand's tremor of about a pixel at the figure's size.
export const PENS = {
  ink: { width: 2.0, grain: 0.05, wobble: 0.8, bow: 1, overshoot: 1, colour: 'ink' },
  pencil: { width: 1.35, grain: 0.85, wobble: 1.1, bow: 1.3, overshoot: 1.6, colour: 'graphite' },
  felt: { width: 2.6, grain: 0.1, wobble: 0.6, bow: 0.7, overshoot: 0.4, colour: 'ink' },
  fine: { width: 1.3, grain: 0.05, wobble: 0.5, bow: 0.5, overshoot: 0.6, colour: 'ink' },
};

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const p3 = (p) => [p[0], p[1], p[2] ?? 0];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// A unit vector at right angles to dir, in the plane whose normal is n (the plane the line is drawn in).
function across(dir, n = [0, 0, 1]) {
  for (const m of [n, [0, 1, 0], [1, 0, 0]]) {
    const c = [m[1] * dir[2] - m[2] * dir[1], m[2] * dir[0] - m[0] * dir[2], m[0] * dir[1] - m[1] * dir[0]];
    const l = Math.hypot(c[0], c[1], c[2]);
    if (l > 1e-6) return [c[0] / l, c[1] / l, c[2] / l];
  }
  return [0, 1, 0];
}

// Collects strokes for one rigid part. unit is scene units per CSS pixel at the figure's design size.
export class Sketch {
  constructor(seed, unit, colours) {
    this.rand = rng(seed);
    this.noise = noise1(rng(seed ^ 0x9e3779b9), 211);
    this.unit = unit;
    this.colours = colours;
    this.strokes = [];
    this.walk = this.rand() * 100;
  }

  style(o) {
    const pen = PENS[o.pen ?? 'ink'];
    return { ...pen, ...o, colour: o.colour ?? pen.colour };
  }

  // A straight line from a to b that bows a little, wavers, and runs past both ends as a quick hand does.
  line(a, b, o = {}) {
    const st = this.style(o);
    const A = p3(a);
    const B = p3(b);
    const len = dist(A, B);
    if (len < 1e-9) return this;
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len, (B[2] - A[2]) / len];
    const side = across(dir, st.normal);
    const u = this.unit;
    const r = this.rand;
    const cap = 0.18 * len;
    const over = st.overshoot === false ? [0, 0] : [Math.min(cap, (1 + 3 * r()) * st.overshoot * u), Math.min(cap, (1.5 + 4 * r()) * st.overshoot * u)];
    const bow = (r() * 2 - 1) * Math.min(3.2, (0.012 * len) / u) * st.bow * u;
    const total = len + over[0] + over[1];
    const n = Math.max(2, Math.ceil(total / (5 * u)) + 1);
    const walk = (this.walk += 17.3);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const s = -over[0] + (total * i) / (n - 1);
      const off = this.noise(walk + s / u / 40) * 0.85 * st.wobble * u + Math.sin(Math.PI * clamp01(s / len)) * bow;
      pts.push([A[0] + dir[0] * s + side[0] * off, A[1] + dir[1] * s + side[1] * off, A[2] + dir[2] * s + side[2] * off]);
    }
    return this.add(pts, st);
  }

  // A smooth curve through points, wavering across its length. o.along gives each point's draw-on order (0..1)
  // instead of its share of the length, for paths that should be drawn in time order.
  path(points, o = {}) {
    const st = this.style(o);
    const P = points.map(p3);
    const cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + dist(P[i], P[i - 1]));
    const total = cum[cum.length - 1];
    if (!(total > 1e-9)) return this;
    const u = this.unit;
    const n = Math.max(2, Math.ceil(total / (4 * u)) + 1);
    const walk = (this.walk += 23.9);
    const pts = [];
    const along = o.along ? [] : null;
    let j = 0;
    for (let i = 0; i < n; i++) {
      const s = (total * i) / (n - 1);
      while (j < P.length - 2 && cum[j + 1] < s) j++;
      const a = P[j];
      const b = P[j + 1];
      const seg = cum[j + 1] - cum[j];
      const f = seg > 0 ? clamp01((s - cum[j]) / seg) : 0;
      const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const tl = Math.hypot(t[0], t[1], t[2]) || 1;
      const side = across([t[0] / tl, t[1] / tl, t[2] / tl], st.normal);
      const off = this.noise(walk + s / u / 40) * 0.85 * st.wobble * u;
      pts.push([a[0] + t[0] * f + side[0] * off, a[1] + t[1] * f + side[1] * off, a[2] + t[2] * f + side[2] * off]);
      if (along) along.push(o.along[j] + (o.along[j + 1] - o.along[j]) * f);
    }
    return this.add(pts, st, along);
  }

  // An arc of a circle about c, in the plane z = c[2], from angle a0 to a1 (radians).
  arc(c, r, a0, a1, o = {}) {
    const C = p3(c);
    const n = Math.max(8, Math.ceil((Math.abs(a1 - a0) * r) / (3 * this.unit)));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([C[0] + r * Math.cos(a), C[1] + r * Math.sin(a), C[2]]);
    }
    return this.path(pts, o);
  }

  // A freehand circle: it runs on past where it started and does not quite meet itself.
  circle(c, r, o = {}) {
    const C = p3(c);
    const a0 = this.rand() * TAU;
    const sweep = TAU + 0.2 + 0.25 * this.rand();
    const drift = (this.rand() - 0.5) * 3 * this.unit;
    const n = Math.max(16, Math.ceil((sweep * r) / (3 * this.unit)));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const a = a0 + sweep * k;
      const rr = r + drift * k;
      pts.push([C[0] + rr * Math.cos(a), C[1] + rr * Math.sin(a), C[2]]);
    }
    return this.path(pts, o);
  }

  // The outline of a sphere of radius r: a freehand circle that always faces the camera (drawn by the
  // billboard material), so it is the sphere's silhouette from any side.
  ring(r, o = {}) {
    const st = this.style({ ...o, billboard: true, radius: r });
    const a0 = this.rand() * TAU;
    const sweep = TAU + 0.25 + 0.3 * this.rand();
    const n = Math.max(24, Math.ceil((sweep * r) / (3 * this.unit)));
    const amp = (0.85 * st.wobble * this.unit) / r;
    const drift = ((this.rand() - 0.5) * 2.6 * this.unit) / r;
    const walk = (this.walk += 31.1);
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const a = a0 + sweep * k;
      const rr = 1 + drift * k + this.noise(walk + (a * r) / this.unit / 40) * amp;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr, 0]);
    }
    return this.add(pts, st);
  }

  add(pts, st, along = null) {
    const n = pts.length;
    const P = new Float32Array(n * 3);
    const cum = new Float32Array(n);
    const scale = st.billboard ? st.radius : 1;
    for (let i = 0; i < n; i++) {
      P.set(pts[i], i * 3);
      if (i > 0) cum[i] = cum[i - 1] + dist(pts[i], pts[i - 1]) * scale;
    }
    const total = cum[n - 1] || 1;
    // Pressure: the pen lands, presses, and lifts a little before the end.
    const W = new Float32Array(n);
    const walk = (this.walk += 11.7);
    for (let i = 0; i < n; i++) {
      const k = cum[i] / total;
      const press = smooth(0, 0.06, k) * (1 - 0.35 * smooth(0.82, 1, k));
      W[i] = st.width * (0.55 + 0.45 * press) * (1 + 0.14 * this.noise(walk + cum[i] / this.unit / 22));
    }
    const A = new Float32Array(n);
    for (let i = 0; i < n; i++) A[i] = along ? along[i] : cum[i] / total;
    this.strokes.push({
      n,
      P,
      W,
      cum,
      along: A,
      colour: this.colours[st.colour],
      grain: st.grain,
      dash: st.dash ? st.dash * this.unit : 0,
      stage: st.stage ?? 1,
      length: total,
      billboard: Boolean(st.billboard),
      radius: st.radius ?? 0,
      start: 0,
      dur: 0,
    });
    return this;
  }
}

// One geometry for many strokes: two vertices per point, two triangles per segment.
export function strokeGeometry(THREE, strokes) {
  let nv = 0;
  let ni = 0;
  for (const s of strokes) {
    nv += 2 * s.n;
    ni += 6 * (s.n - 1);
  }
  const position = new Float32Array(nv * 3);
  const prev = new Float32Array(nv * 3);
  const next = new Float32Array(nv * 3);
  const side = new Float32Array(nv);
  const width = new Float32Array(nv);
  const along = new Float32Array(nv);
  const arc = new Float32Array(nv);
  const color = new Float32Array(nv * 3);
  const style = new Float32Array(nv * 4);
  const index = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let v = 0;
  let k = 0;
  for (const s of strokes) {
    const base = v;
    for (let i = 0; i < s.n; i++) {
      const ip = Math.max(0, i - 1) * 3;
      const ic = i * 3;
      const inx = Math.min(s.n - 1, i + 1) * 3;
      for (let sd = -1; sd <= 1; sd += 2) {
        position.set(s.P.subarray(ic, ic + 3), v * 3);
        prev.set(s.P.subarray(ip, ip + 3), v * 3);
        next.set(s.P.subarray(inx, inx + 3), v * 3);
        side[v] = sd;
        width[v] = s.W[i];
        along[v] = s.along[i];
        arc[v] = s.cum[i];
        color.set(s.colour, v * 3);
        style[v * 4] = s.grain;
        style[v * 4 + 1] = s.start;
        style[v * 4 + 2] = s.dur;
        style[v * 4 + 3] = s.dash;
        v++;
      }
    }
    for (let i = 0; i < s.n - 1; i++) {
      const a = base + 2 * i;
      index[k++] = a;
      index[k++] = a + 1;
      index[k++] = a + 2;
      index[k++] = a + 1;
      index[k++] = a + 3;
      index[k++] = a + 2;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('prev', new THREE.BufferAttribute(prev, 3));
  g.setAttribute('next', new THREE.BufferAttribute(next, 3));
  g.setAttribute('side', new THREE.BufferAttribute(side, 1));
  g.setAttribute('width', new THREE.BufferAttribute(width, 1));
  g.setAttribute('along', new THREE.BufferAttribute(along, 1));
  g.setAttribute('arc', new THREE.BufferAttribute(arc, 1));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('style', new THREE.BufferAttribute(style, 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

const VERTEX = /* glsl */ `
attribute vec3 prev;
attribute vec3 next;
attribute float side;
attribute float width;
attribute float along;
attribute float arc;
attribute vec3 color;
attribute vec4 style;
uniform vec2 uViewport;
uniform float uPixelRatio;
uniform float uBias;
uniform float uRadius;
varying vec3 vColor;
varying float vSide;
varying float vAlong;
varying float vArc;
varying vec4 vStyle;
varying float vWidth;
varying float vCover;

vec4 viewPoint(vec3 p) {
#ifdef BILLBOARD
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  c.xy += p.xy * uRadius;
  return c;
#else
  return modelViewMatrix * vec4(p, 1.0);
#endif
}

void main() {
  vec4 mc = viewPoint(position);
  vec4 c = projectionMatrix * mc;
  vec4 a = projectionMatrix * viewPoint(prev);
  vec4 b = projectionMatrix * viewPoint(next);
  vec2 halfView = 0.5 * uViewport;
  vec2 sc = c.xy / c.w * halfView;
  vec2 d1 = sc - a.xy / a.w * halfView;
  vec2 d2 = b.xy / b.w * halfView - sc;
  float l1 = length(d1);
  float l2 = length(d2);
  vec2 t1 = l1 > 1e-4 ? d1 / l1 : (l2 > 1e-4 ? d2 / l2 : vec2(1.0, 0.0));
  vec2 t2 = l2 > 1e-4 ? d2 / l2 : t1;
  vec2 sum = t1 + t2;
  vec2 tangent = length(sum) > 1e-3 ? normalize(sum) : t1;
  vec2 normal = vec2(-tangent.y, tangent.x);
  float miter = 1.0 / max(dot(normal, vec2(-t1.y, t1.x)), 0.6);
  float w = width * uPixelRatio;
  vCover = clamp(w, 0.0, 1.0);
  w = max(w, 1.0);
  vWidth = w;
  c.xy += normal * side * 0.5 * w * miter / halfView * c.w;
  // Pull the stroke towards the eye along its own line of sight: it keeps its place on screen and wins the depth
  // test against the surface it is drawn on. A sphere's outline is pulled to the sphere's front.
#ifdef BILLBOARD
  float pull = uBias + uRadius * 1.02;
#else
  float pull = uBias;
#endif
  vec3 eye = mc.xyz * max(0.0, 1.0 - pull / max(length(mc.xyz), 1e-6));
  vec4 cz = projectionMatrix * vec4(eye, 1.0);
  c.z = cz.z / cz.w * c.w;
  gl_Position = c;
  vColor = color;
  vSide = side;
  vAlong = along;
  vArc = arc;
  vStyle = style;
}
`;

const FRAGMENT = /* glsl */ `
uniform float uDraw;
uniform float uReveal;
uniform float uOpacity;
uniform float uGrain;
varying vec3 vColor;
varying float vSide;
varying float vAlong;
varying float vArc;
varying vec4 vStyle;
varying float vWidth;
varying float vCover;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  float shown = vStyle.z > 0.0 ? clamp((uDraw - vStyle.y) / vStyle.z, 0.0, 1.0) : 1.0;
  if (vAlong > min(shown, uReveal)) discard;
  if (vStyle.w > 0.0 && fract(vArc / vStyle.w) > 0.56) discard;
  float edge = 1.0 - smoothstep(1.0 - 1.6 / vWidth, 1.0, abs(vSide));
  // Pencil catches on the paper's tooth (fixed to the page) and leaves streaks along the stroke.
  float tooth = vnoise(gl_FragCoord.xy * 0.6) * 0.45 + vnoise(vec2(vArc * uGrain, vSide * 1.7 + 3.1)) * 0.55;
  float grain = mix(1.0, smoothstep(0.18, 0.78, tooth), vStyle.x);
  float alpha = edge * grain * vCover * uOpacity;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vColor * alpha, alpha);
}
`;

// shared holds the uniforms every stroke reads (viewport, pixel ratio, draw clock); the rest are per material.
export function strokeMaterial(THREE, shared, { billboard = false, bias = 0, radius = 1, grain = 1, opacity = 1 } = {}) {
  return new THREE.ShaderMaterial({
    defines: billboard ? { BILLBOARD: '' } : {},
    uniforms: {
      uViewport: shared.viewport,
      uPixelRatio: shared.pixelRatio,
      uDraw: shared.draw,
      uBias: { value: bias },
      uRadius: { value: radius },
      uGrain: { value: grain },
      uReveal: { value: 2 },
      uOpacity: { value: opacity },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.DoubleSide, // a ribbon's winding depends on which way it was drawn
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
  });
}
