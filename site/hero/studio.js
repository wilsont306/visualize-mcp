// The light, the pen and the page that sheets are drawn with: half a printed drawing, half a thing that stands in the light.
// Nothing in a picture but its players moves, so what darkens and what throws shadows is drawn once and kept.
import * as T from '../vendor/three.js';
import { clamp, hyp, mix } from './sheets.js';

const PRINT = .5;                       // how much of a thing stays print when it stands in the light: 1 would be a flat page, 0 a model
const LATE = .9, FLAT = .015;           // how long the last part waits, against the time one part takes; how much of its height a thing keeps in the page
const LOW = -.9, HIGH = .6;             // everything stands between these heights

// How far something has risen when the whole has come `rise` of the way, and how high a point of it is then. The shaders do the same.
const stands = (rise, late) => { const u = clamp(rise * (1 + LATE) - late * LATE); return u * u * (3 - 2 * u); };
const RISING = `uniform float rise, hop;
float stands(float late) { float u = clamp(rise * ${(1 + LATE).toFixed(2)} - late * ${LATE.toFixed(2)}, 0., 1.); return u * u * (3. - 2. * u); }
vec3 raised(vec3 p, float up) { return vec3(p.x, p.y * mix(${FLAT}, 1., up) + hop * 4. * up * (1. - up), p.z); }
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
// In the page everything keeps the depth of the place it rises to, so what is on top stays on top.
vec4 seen(vec3 p, float up) { vec4 at = projectionMatrix * viewMatrix * vec4(raised(p, up), 1.), to = projectionMatrix * viewMatrix * vec4(p, 1.); at.z = to.z / to.w * at.w; return at; }`;

const SHEET = `attribute vec4 paper, print; varying vec3 inLight, onPage, place, lean; varying float up; ${RISING}
#ifdef USE_INSTANCING
  attribute vec4 tone;
#endif
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; float late = paper.a; inLight = linear(paper.rgb); onPage = linear(print.rgb);
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n; inLight *= linear(tone.rgb); late = tone.a;
  #endif
  place = p.xyz; lean = normalize(n); up = stands(late); gl_Position = seen(place, up);
}`;
const LIGHT = `uniform sampler2D near, mid, wide; uniform highp sampler2DShadow shade; uniform mat4 lamp; uniform vec3 sun; uniform vec4 bounds; uniform float texel; varying vec3 place;
vec2 above(vec2 p) { vec2 q = (p - bounds.xy) / bounds.zw; return vec2(q.x, 1. - q.y); }
vec2 spot(int i) { float r = sqrt((float(i) + .5) / 14.), a = float(i) * 2.39996; return vec2(cos(a), sin(a)) * r; }
float shadow(vec3 p, vec3 n) {
  float over = max(texture2D(mid, above(p.xz + sun.xz / sun.y * .10)).r, texture2D(near, above(p.xz + sun.xz / sun.y * .05)).r) - p.y;
  float spread = clamp(over * .11, .0045, .06);                                      // near what throws it a shadow is sharp, further off it is soft
  vec4 q = lamp * vec4(p + n * (.006 + spread * .25), 1.); vec3 c = q.xyz * .5 + .5; c.z -= .0006 + spread * .010; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1.) return 1.;
  float s = 0.; for (int i = 0; i < 14; i++) s += texture(shade, vec3(c.xy + spot(i) * spread * texel, c.z)); return s / 14.;
}
float open(vec3 p) {                                                                  // how much sky reaches a point: how far the things around it stand above it, near by and further off
  vec2 uv = above(p.xz); float a = clamp((texture2D(near, uv).r - p.y) / .09, 0., 1.), b = clamp((texture2D(mid, uv).r - p.y) / .34, 0., 1.), c = clamp((texture2D(wide, uv).r - p.y) / 1.1, 0., 1.);
  return (1. - .36 * a) * (1. - .40 * b) * (1. - .16 * c);
}
vec3 lit(vec3 paper, vec3 n) {
  float sky = open(place), s = shadow(place, n) * clamp(dot(n, sun) / sun.y, 0., 1.22);
  vec3 deep = pow(paper, vec3(1. + .30 * (1. - s) + .35 * (1. - sky)));                // in shade a colour gets deeper, not grey
  return deep * (vec3(.40, .475, .60) * (.74 + .26 * n.y) * sky + vec3(.60, .525, .40) * s * mix(sky, 1., .55));
}
vec3 drawn(vec3 paper, vec3 print, vec3 n, float up) { return up < .001 ? print : mix(print, lit(paper, n), up * ${(1 - PRINT).toFixed(2)}); }`;
const PAINT = `varying vec3 inLight, onPage, lean; varying float up; uniform float pale; ${LIGHT}
void main() {
  gl_FragColor = vec4(mix(drawn(inLight, onPage, normalize(lean), up), vec3(.80, .85, .95), pale), 1.);
  #include <colorspace_fragment>
}`;
const GROUND = `uniform vec4 heart; uniform float square; ${RISING.split('\n').slice(0, 2).join('\n')} ${LIGHT}
void main() {
  vec2 q = place.xz / square, w = fwidth(q) * .62, d = abs(fract(q - .5) - .5), l = 1. - smoothstep(w * .6, w * 1.6, d); vec3 c = mix(vec3(.970, .980, .996), vec3(.68, .765, .895), max(l.x, l.y) * .9);
  gl_FragColor = vec4(drawn(c, c, vec3(0., 1., 0.), stands(clamp(length((place.xz - heart.xy) * vec2(1., heart.w)) / heart.z, 0., 1.))), 1.);
  #include <colorspace_fragment>
}`;
// A line from a to b, as thick as the pen: nearly black on the page, in the colour of its part when that stands.
const LINE = `attribute vec4 a, b, ink; attribute vec2 weight; uniform vec2 size; uniform float dots; varying vec4 tone; ${RISING}
vec4 nearer(vec3 p) { vec4 v = viewMatrix * vec4(p, 1.); v.xyz *= 1. - .010 / -v.z; return projectionMatrix * v; }
void main() {
  float ua = stands(a.w), ub = stands(b.w); vec4 p = nearer(raised(a.xyz, ua)), q = nearer(raised(b.xyz, ub)); vec2 d = (q.xy / q.w - p.xy / p.w) * size; float l = length(d); d = l > .0001 ? d / l : vec2(1., 0.);
  float up = position.x < .5 ? ua : ub; vec4 r = position.x < .5 ? p : q, to = nearer(position.x < .5 ? a.xyz : b.xyz); r.z = to.z / to.w * r.w;
  float thick = mix(weight.y, weight.x * clamp(9. / r.w, 1., 2.1), mix(0., ${(1 - PRINT).toFixed(2)}, up)) * dots, w = max(thick, .9 * dots);
  r.xy += (vec2(-d.y, d.x) * position.y + d * (position.x - .5) * .5) * w / size * r.w; gl_Position = r;
  tone = vec4(mix(vec3(.012, .02, .06), linear(ink.rgb), .15 + .425 * up), min(1., thick / dots / .9) * step(.001, mix(weight.y, weight.x, up)));
}`;
const INK = `varying vec4 tone; uniform float pale;
void main() {
  if (tone.a < .01) discard; gl_FragColor = vec4(mix(tone.rgb, vec3(.6, .66, .78), pale), tone.a);
  #include <colorspace_fragment>
}`;

// `bounds`: [x0, z0, x1, z1] of all that stands there; `hole`: outlines the page is open along; `heart`: [x, z, reach, z against x] of the wave in which things rise, from the middle outwards.
export function studio({ bounds: [x0, z0, x1, z1], hole, heart, square = .62, fine = true }) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }), scene = new T.Scene(), camera = new T.PerspectiveCamera(22, 2, 1, 60), W = x1 - x0, D = z1 - z0, sun = new T.Vector3(-.44, 1, -.36).normalize();   // the light comes from the top left of the picture
  renderer.setClearColor(0xfbfcfe); renderer.info.autoReset = false;
  const U = Object.fromEntries(Object.entries({ near: null, mid: null, wide: null, shade: null, lamp: new T.Matrix4(), sun, bounds: new T.Vector4(x0, z0, W, D), heart: new T.Vector4(...heart), rise: 0, texel: 1, size: new T.Vector2(1, 1), dots: 1, square }).map(([k, value]) => [k, { value }]));
  const material = (vertexShader, fragmentShader, own = {}, use = {}) => new T.ShaderMaterial({ uniforms: { ...U, hop: { value: 0 }, ...own }, vertexShader, fragmentShader, ...use });
  const late = (x, z) => clamp(hyp(x - heart[0], (z - heart[1]) * heart[3]) / heart[2]);

  /* ---- What is in the picture ---- */
  const parts = {}, names = ['page'], lines = [], solids = [];
  const part = (name) => (parts[name] ??= (() => { const own = { pale: { value: 0 }, hop: { value: 0 } }; names.push(name); return { id: names.length - 1, own, paint: material(SHEET, PAINT, own, { side: T.DoubleSide }), ink: material(LINE, INK, own, { transparent: true, depthWrite: false }) }; })());
  const attributes = (g, sheets) => { g.setAttribute('position', new T.BufferAttribute(sheets.position, 3)); g.setAttribute('normal', new T.BufferAttribute(sheets.normal, 4, true)); g.setAttribute('paper', new T.BufferAttribute(sheets.paper, 4, true)); g.setAttribute('print', new T.BufferAttribute(sheets.print, 4, true)); g.setIndex(new T.BufferAttribute(sheets.index, 1)); return g; };
  const put = (m, id, use) => { m.frustumCulled = false; Object.assign(m.userData, use); m.onBeforeRender = (r, s, c, g, now) => { if (now.uniforms.id) { now.uniforms.id.value = id; now.uniformsNeedUpdate = true; } }; solids.push(m); scene.add(m); return m; };
  const quad = [0, -.5, 0, 1, -.5, 0, 0, .5, 0, 1, .5, 0];
  // What sheets.js made: a pile, or a crowd of one small thing. `bare`: it throws no shadow; `from`, `upto`: only drawn when a unit is at least so many pixels large, or less than that.
  function add({ part: name, sheets, pens, place, tone, count, ...use }) {
    const { id, paint, ink } = part(name); let m = null;
    if (place) { const g = attributes(new T.BufferGeometry(), sheets); g.setAttribute('tone', new T.InstancedBufferAttribute(tone, 4, true)); m = new T.InstancedMesh(g, paint, count); m.instanceMatrix = new T.InstancedBufferAttribute(place, 16); put(m, id, use); }
    else if (sheets) m = put(new T.Mesh(attributes(new T.BufferGeometry(), sheets), paint), id, use);
    if (pens && !place) {
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('a', new T.InstancedBufferAttribute(pens.a, 4)); g.setAttribute('b', new T.InstancedBufferAttribute(pens.b, 4)); g.setAttribute('ink', new T.InstancedBufferAttribute(pens.ink, 4, true)); g.setAttribute('weight', new T.InstancedBufferAttribute(pens.weight, 2)); g.instanceCount = pens.a.length / 4;
      const line = new T.Mesh(g, ink); line.frustumCulled = false; line.renderOrder = 2; Object.assign(line.userData, use); lines.push(line); scene.add(line);
    }
    return m;
  }
  { const e = 30, shape = new T.Shape([[-e, -e], [e, -e], [e, e], [-e, e]].map((p) => new T.Vector2(...p))); shape.holes = hole.map((l) => new T.Path(l.map((p) => new T.Vector2(...p))));
    const g = new T.ShapeGeometry(shape), { position } = g.attributes, n = position.count; for (let i = 0; i < n; i++) position.setXYZ(i, position.getX(i), 0, position.getY(i));
    const flat = attributes(new T.BufferGeometry(), { position: position.array, normal: Int8Array.from({ length: n * 4 }, (_, i) => (i % 4 === 1 ? 127 : 0)), paper: new Uint8Array(n * 4), print: new Uint8Array(n * 4), index: Uint32Array.from(g.index.array) }); put(new T.Mesh(flat, material(SHEET, GROUND, {}, { side: T.DoubleSide })), 0); }

  /* ---- Drawn once: what stands where as seen from straight above, the same blurred three times for the darkening, and the shadows ---- */
  const only = new T.Mesh(new T.PlaneGeometry(2, 2)), front = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), target = (w, h, use) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...use });
  const height = material(SHEET, `varying vec3 place; uniform float id; void main() { gl_FragColor = vec4(place.y, 0., 0., 1.); }`, { id: { value: 0 } }, { side: T.DoubleSide }), which = material(SHEET, `varying vec3 place; uniform float id; void main() { gl_FragColor = vec4((place.y - (${LOW})) / ${(HIGH - LOW).toFixed(1)}, id / 255., 0., 1.); }`, { id: { value: 0 } }, { side: T.DoubleSide });
  const blur = new T.ShaderMaterial({ uniforms: { from: { value: null }, by: { value: new T.Vector2() } }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 at; uniform sampler2D from; uniform vec2 by; void main() { float s = 0., w = 0.; for (int i = -12; i <= 12; i++) { float k = exp(-float(i * i) / 60.); s += texture2D(from, at + by * float(i)).r * k; w += k; } gl_FragColor = vec4(s / w, 0., 0., 1.); }', depthTest: false });
  const above = new T.OrthographicCamera(-W / 2, W / 2, D / 2, -D / 2, 0, 20); above.position.set(x0 + W / 2, 10, z0 + D / 2); above.up.set(0, 0, -1); above.lookAt(x0 + W / 2, 0, z0 + D / 2); above.updateMatrixWorld();
  let map = null;
  async function bake() {
    const was = U.rise.value, wide = fine ? 1536 : 1024, tall = (w) => Math.round(w * D / W); U.rise.value = 1; for (const l of lines) l.visible = false; for (const m of solids) m.visible = !m.userData.bare; renderer.setClearColor(0x000000, 1);
    const take = (material, from, to) => { scene.overrideMaterial = material; renderer.setRenderTarget(to); renderer.clear(); renderer.render(scene, from); scene.overrideMaterial = null; };
    const softer = (from, radius, w) => { const h = tall(w), a = target(w, h), b = target(w, h); only.material = blur; for (const [f, t, x, y] of [[from, a, radius / 12 / W, 0], [a, b, 0, radius / 12 / D]]) { blur.uniforms.from.value = f.texture; blur.uniforms.by.value.set(x, y); renderer.setRenderTarget(t); renderer.render(only, front); } a.dispose(); return b; };
    const sharp = target(wide, tall(wide), { depthBuffer: true }); take(height, above, sharp); const far = softer(sharp, .27, wide / 2); U.near.value = softer(sharp, .075, wide).texture; U.mid.value = far.texture; U.wide.value = softer(far, .9, wide / 4).texture; sharp.dispose();
    const S = Math.min(fine ? 4096 : 2048, renderer.capabilities.maxTextureSize), r = Math.hypot(W, D) / 2 * .8, lamp = new T.OrthographicCamera(-r, r, r * .72, -r * .72, 1, 24); lamp.position.copy(sun).multiplyScalar(12).add(new T.Vector3(x0 + W / 2, 0, z0 + D / 2)); lamp.lookAt(x0 + W / 2, 0, z0 + D / 2); lamp.updateMatrixWorld();
    const shade = new T.WebGLRenderTarget(S, S, { depthTexture: new T.DepthTexture(S, S, T.UnsignedIntType) }); shade.depthTexture.compareFunction = T.LessEqualCompare; shade.depthTexture.minFilter = shade.depthTexture.magFilter = T.LinearFilter;
    height.colorWrite = false; take(height, lamp, shade); height.colorWrite = true; U.shade.value = shade.depthTexture; U.lamp.value.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse); U.texel.value = .5 / r;
    const w = 1024, h = tall(w), ids = new T.WebGLRenderTarget(w, h); take(which, above, ids);
    renderer.setRenderTarget(null); renderer.setClearColor(0xfbfcfe); for (const m of [...solids, ...lines]) m.visible = true; U.rise.value = was;
    const data = new Uint8Array(w * h * 4); await renderer.readRenderTargetPixelsAsync(ids, 0, 0, w, h, data); ids.dispose(); map = { w, h, data };
  }

  /* ---- Asked by the picture ---- */
  const ray = new T.Vector3(), eye = new T.Vector3();
  return {
    renderer, scene, camera, parts, add, bake, late,
    get rise() { return U.rise.value; }, set rise(v) { U.rise.value = v; },
    // where a point of the picture is now, on its way out of the page
    now(p, hop = 0, wait = late(p.x, p.z)) { const up = stands(U.rise.value, wait); return p.setY(p.y * mix(FLAT, 1, up) + hop * 4 * up * (1 - up)); },
    // The part one sees at a place on the screen (from -1 to 1): along the line of sight, the first thing that stands as high as the line is there.
    pick(x, y) {
      if (!map) return null; eye.copy(camera.position); ray.set(x, y, .5).unproject(camera).sub(eye); ray.divideScalar(-ray.y);
      const flat = U.rise.value < .5, top = flat ? 0 : HIGH, deep = flat ? 0 : HIGH - LOW, n = flat ? 0 : 60;
      for (let i = 0; i <= n; i++) {
        const y = top - (n ? i / n : 0) * deep, far = eye.y - y, i0 = Math.floor((eye.x + ray.x * far - x0) / W * map.w), j0 = Math.floor((1 - (eye.z + ray.z * far - z0) / D) * map.h); if (i0 < 0 || j0 < 0 || i0 >= map.w || j0 >= map.h) continue;
        const q = (j0 * map.w + i0) * 4; if (flat || y <= map.data[q] / 255 * (HIGH - LOW) + LOW + .01) return names[map.data[q + 1]] === 'page' ? null : names[map.data[q + 1]];
      }
      return null;
    },
    // `scale`: how many pixels a unit is large; what would only be specks is left out
    draw(scale) { for (const m of [...solids, ...lines]) m.visible = scale >= (m.userData.from ?? 0) && scale < (m.userData.upto ?? 1e9); renderer.info.reset(); renderer.render(scene, camera); },
    off() { scene.traverse((m) => m.geometry?.dispose()); renderer.dispose(); renderer.forceContextLoss(); },
    resize(w, h, dots) { renderer.setPixelRatio(dots); renderer.setSize(w, h, false); U.size.value.set(w * dots / 2, h * dots / 2); U.dots.value = dots; },
  };
}
