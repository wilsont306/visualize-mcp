// Surfaces: paper-white solids shaded only by ink hatching, graphite smudges for shadows, and the faint printed
// grid of the paper the figure stands on. Hatching is laid in screen space from the solid's own centre, so it
// moves with the solid and never swims across it.

const NOISE = /* glsl */ `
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
`;

const SOLID_VERTEX = /* glsl */ `
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = mv.xyz;
  vNormal = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}
`;

const HATCH_FRAGMENT = /* glsl */ `
uniform vec3 uPaper;
uniform vec3 uInk;
uniform vec3 uLight;
uniform vec2 uAnchor;
uniform float uPixelRatio;
uniform vec3 uWash;
uniform float uWashAmount;
uniform float uHatch;
uniform float uSeed;
uniform float uOpacity;
varying vec3 vNormal;
varying vec3 vView;
${NOISE}
float hash11(float x) {
  return fract(sin(x * 127.1 + uSeed) * 43758.5453);
}

// Parallel pen lines at an angle, spacing and weight in CSS pixels. Each line wavers, and the pen lifts now and
// then, so a line is several strokes rather than a ruled stripe.
float hatchLines(vec2 p, float angle, float spacing, float weight) {
  vec2 d = vec2(cos(angle), sin(angle));
  float across = dot(p, vec2(-d.y, d.x));
  float along = dot(p, d);
  float row = floor(across / spacing);
  float waver = sin(along * 0.05 + row * 2.3 + uSeed) * 0.7 + sin(along * 0.13 + row * 5.1) * 0.3;
  float f = abs(fract((across + waver) / spacing) - 0.5) * spacing;
  float line = 1.0 - smoothstep(0.5 * weight - 0.5, 0.5 * weight + 0.6, f);
  float strokeLength = 26.0 + 22.0 * hash11(row);
  float piece = floor((along + hash11(row + 7.0) * strokeLength) / strokeLength);
  return line * step(0.14, hash11(row * 13.0 + piece * 3.7));
}

void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 eye = normalize(-vView);
  float lit = clamp(dot(n, normalize(uLight)), 0.0, 1.0);
  float rim = 1.0 - clamp(dot(n, eye), 0.0, 1.0);
  // One layer where the surface turns from the light, crossed where it turns further, a third in the deepest
  // shade; the edges of a round body darken a little, which is what makes it read as round.
  float dark = clamp(0.92 - lit + 0.35 * rim * rim, 0.0, 1.0);
  vec2 p = (gl_FragCoord.xy - uAnchor) / uPixelRatio;
  float h = smoothstep(0.32, 0.44, dark) * hatchLines(p, 0.785, 5.0, 0.9 + 0.8 * dark);
  h = max(h, smoothstep(0.55, 0.67, dark) * hatchLines(p, -0.785, 5.5, 0.8 + 0.7 * dark));
  h = max(h, smoothstep(0.76, 0.88, dark) * hatchLines(p, 0.12, 4.5, 0.9));
  // A watercolour wash: pigment settles unevenly into the paper.
  float pool = 0.8 + 0.4 * vnoise(p * 0.07 + uSeed);
  vec3 base = mix(uPaper, uWash, clamp(uWashAmount * pool, 0.0, 1.0));
  gl_FragColor = vec4(mix(base, uInk, h * 0.6 * uHatch), uOpacity);
}
`;

// shared: { light (view-space direction towards the light), pixelRatio, hatch (0..1, how much the hatching shows) }
export function hatchMaterial(THREE, shared, colours, seed = 0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPaper: { value: new THREE.Vector3(...colours.paperLight) },
      uInk: { value: new THREE.Vector3(...colours.ink) },
      uLight: shared.light,
      uPixelRatio: shared.pixelRatio,
      uHatch: shared.hatch,
      uAnchor: { value: new THREE.Vector2() },
      uWash: { value: new THREE.Vector3(...colours.paperLight) },
      uWashAmount: { value: 0 },
      uSeed: { value: seed % 97 },
      uOpacity: { value: 1 }, // below 1 only while a post fades in
    },
    vertexShader: SOLID_VERTEX,
    fragmentShader: HATCH_FRAGMENT,
  });
}

const FLAT_VERTEX = /* glsl */ `
varying vec2 vPlane;
void main() {
  vPlane = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SMUDGE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform vec2 uHalf;
uniform float uRound;
uniform float uSoft;
varying vec2 vPlane;
${NOISE}
float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  float d = roundBox(vPlane, uHalf, uRound);
  float a = 1.0 - smoothstep(-uSoft, uSoft, d);
  // rubbed graphite: streaky along one way, speckled by the paper's tooth
  float streak = vnoise(vPlane / uSoft * vec2(1.2, 4.0) + 3.0) * 0.5 + vnoise(gl_FragCoord.xy * 0.5) * 0.5;
  a *= (0.55 + 0.45 * streak) * uOpacity;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * a, a);
}
`;

// A soft graphite smudge on a square of side 2 * (max half-size + soft), centred on its mesh's origin.
export function smudgeMaterial(THREE, colours, { half = [0.3, 0.3], round = 0.3, soft = 0.12 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Vector3(...colours.graphite) },
      uOpacity: { value: 0 },
      uHalf: { value: new THREE.Vector2(...half) },
      uRound: { value: round },
      uSoft: { value: soft },
    },
    vertexShader: FLAT_VERTEX,
    fragmentShader: SMUDGE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
  });
}

const GRID_FRAGMENT = /* glsl */ `
uniform vec3 uMinor;
uniform vec3 uMajor;
uniform float uCell;
uniform float uEvery;
uniform vec4 uRect;
uniform float uFade;
uniform float uOpacity;
varying vec2 vPlane;
float lines(vec2 g, float width) {
  vec2 w = fwidth(g);
  vec2 f = abs(fract(g - 0.5) - 0.5) / max(w, vec2(1e-5));
  return 1.0 - clamp(min(f.x, f.y) / width, 0.0, 1.0);
}
void main() {
  vec2 g = vPlane / uCell;
  // Lines closer than a few pixels fade out rather than shimmer.
  float density = clamp(1.5 - max(fwidth(g).x, fwidth(g).y) * 5.0, 0.0, 1.0);
  float minor = lines(g, 1.0) * density;
  float major = lines(g / uEvery, 1.25);
  float edge = smoothstep(uRect.x, uRect.x + uFade, vPlane.x) * smoothstep(uRect.z, uRect.z - uFade, vPlane.x)
    * smoothstep(uRect.y, uRect.y + uFade, vPlane.y) * smoothstep(uRect.w, uRect.w - uFade, vPlane.y);
  float a = max(minor * 0.5, major * 0.75) * edge * uOpacity;
  if (a < 0.003) discard;
  vec3 c = mix(uMinor, uMajor, step(minor * 0.5, major * 0.75));
  gl_FragColor = vec4(c * a, a);
}
`;

// The paper's printed grid over rect [x0, y0, x1, y1], fading out towards its edges: cell is one square in
// scene units, every heavier line falls each `every` squares.
export function gridMaterial(THREE, colours, { cell, every = 5, rect, fade }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMinor: { value: new THREE.Vector3(...colours.grid) },
      uMajor: { value: new THREE.Vector3(...colours.gridMajor) },
      uCell: { value: cell },
      uEvery: { value: every },
      uRect: { value: new THREE.Vector4(...rect) },
      uFade: { value: fade },
      uOpacity: { value: 1 },
    },
    vertexShader: FLAT_VERTEX,
    fragmentShader: GRID_FRAGMENT,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
  });
}
