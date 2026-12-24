// The light, the pen and the page that sheets are drawn with. Everything is drawn two ways in one go: as a book prints it, and half printed, half standing in the light. Then the two pictures
// are put together at a line. They show the same things from the same place, so every outline runs through the line; and to move the line, nothing has to be drawn again.
// Nothing in a picture but its players moves, so what darkens and what throws shadows is drawn once and kept.
import * as T from '../vendor/three.js';
import { hyp, stand } from './sheets.js';

const BLACK = true;                     // the page is printed in black ink; without this, in the pale colours of the parts
const PRINT = .5;                       // how much of a thing stays print when it stands in the light: 1 would be a flat page, 0 a model
const BALLS = 4;                        // how many players can throw a shadow at a time
const COLUMNS = 512, COMES = 250;       // how finely the picture remembers what the line has passed, and how many milliseconds that takes to come up

const COLOUR = `const vec3 PAPER = vec3(.984, .988, .996), INK = vec3(.114, .141, .200);   // of the page: as it is shown, not as light
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 shown(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }`;
const BOTH = 'layout(location = 0) out vec4 onPage; layout(location = 1) out vec4 inLight;';

const SHEET = `attribute vec4 paper, print; varying vec3 colour, pale, page, place, lean; ${COLOUR}
#ifdef USE_INSTANCING
  attribute vec4 tone;
#endif
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; colour = linear(paper.rgb); pale = linear(print.rgb); page = ${BLACK ? 'mix(PAPER, INK, print.a)' : 'print.rgb'};
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n; colour *= linear(tone.rgb);
  #endif
  p = modelMatrix * p; place = p.xyz; lean = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * p;
}`;
const LIGHT = `uniform sampler2D near, mid, wide; uniform highp sampler2DShadow shade; uniform mat4 lamp; uniform vec3 sun; uniform vec4 bounds, balls[${BALLS}]; uniform float texel; varying vec3 place;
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
float past(vec3 p) {                                                                  // how much of the sun gets past the players, which throw round shadows
  float s = 1.; for (int i = 0; i < ${BALLS}; i++) { vec3 d = balls[i].xyz - p; float r = balls[i].w, far = dot(d, sun); if (r > 0. && far > r * .6) s *= 1. - .85 * smoothstep(r * 1.2, r * .6, length(d - sun * far)); } return s;
}
vec3 lit(vec3 paper, vec3 n) {
  float sky = open(place), s = shadow(place, n) * past(place) * clamp(dot(n, sun) / sun.y, 0., 1.22);
  vec3 deep = pow(paper, vec3(1. + .30 * (1. - s) + .35 * (1. - sky)));                // in shade a colour gets deeper, not grey
  return deep * (vec3(.40, .475, .60) * (.74 + .26 * n.y) * sky + vec3(.60, .525, .40) * s * mix(sky, 1., .55));
}`;
const PAINT = `${BOTH} varying vec3 colour, pale, page, lean; uniform float faint; ${COLOUR} ${LIGHT}
void main() {
  onPage = vec4(mix(page, PAPER, faint), 1.); inLight = vec4(shown(mix(mix(lit(colour, normalize(lean)), pale, ${PRINT.toFixed(2)}), vec3(.80, .85, .95), faint)), 1.);
}`;
// The page itself, with its squares.
const GROUND = `${BOTH} uniform float square; ${COLOUR} ${LIGHT}
void main() {
  vec2 q = place.xz / square, w = fwidth(q) * .62, d = abs(fract(q - .5) - .5), l = 1. - smoothstep(w * .6, w * 1.6, d); float rule = max(l.x, l.y) * .9; vec3 c = mix(linear(PAPER), vec3(.68, .765, .895), rule);
  onPage = vec4(${BLACK ? 'mix(PAPER, INK, rule * .10)' : 'shown(c)'}, 1.); inLight = vec4(shown(mix(lit(c, vec3(0., 1., 0.)), c, ${PRINT.toFixed(2)})), 1.);
}`;
// A line from a to b, as thick as the pen: ink on the page, in the colour of its part where that stands in the light. `thick`: how many pixels it is on the page and in the light, and how far off its middle one is. `nearer`: straight towards the eye, so that the edge it runs along does not hide half of it, by four pixels at most: further, and it would show through what lies over it.
const LINE = `attribute vec3 a, b; attribute vec4 ink; attribute vec2 weight; uniform vec2 size; uniform float dots; varying vec3 tone, thick; ${COLOUR}
vec4 nearer(vec3 p) { vec4 v = modelViewMatrix * vec4(p, 1.); v.xyz *= 1. - min(.012 / -v.z, 4. * dots / size.y / projectionMatrix[1][1]); return projectionMatrix * v; }
void main() {
  vec4 p = nearer(a), q = nearer(b), r = position.x < .5 ? p : q; vec2 d = (q.xy / q.w - p.xy / p.w) * size; float l = length(d); d = l > .0001 ? d / l : vec2(1., 0.);
  thick.xy = vec2(weight.y, weight.x > 0. ? mix(weight.x * clamp(9. / r.w, 1., 2.1), weight.y, ${PRINT.toFixed(2)}) : 0.) * dots; float w = max(max(thick.x, thick.y), .9 * dots); thick.z = position.y * (w + 1.5);
  r.xy += vec2(-d.y, d.x) * thick.z / size * r.w; gl_Position = r; tone = mix(linear(INK), linear(ink.rgb), .575);
}`;
const INK = `${BOTH} varying vec3 tone, thick; uniform float faint, dots; ${COLOUR}
float covers(float w) { return clamp(max(w, .9 * dots) / 2. - abs(thick.z) + .5, 0., 1.) * min(1., w / dots / .9); }
void main() {
  float a = covers(thick.x), b = covers(thick.y); if (max(a, b) < .01) discard;
  onPage = vec4(mix(${BLACK ? 'INK' : 'shown(tone * .5)'}, PAPER, faint), a); inLight = vec4(shown(mix(tone, vec3(.6, .66, .78), faint)), b);
}`;
const FULL = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
// The page at the left of the line, the light at its right. `passed` says of every column of the picture how far it has come up since the line passed it.
const JOIN = `uniform sampler2D page, light, passed; uniform float line; varying vec2 at;
void main() {
  float n = ${COLUMNS}., next = (floor(line * n + .5) + .5) / n, u = texture2D(passed, vec2(at.x > line ? max(at.x, next) : min(at.x, next - 1. / n), .5)).r; ivec2 p = ivec2(gl_FragCoord.xy);
  gl_FragColor = vec4(mix(texelFetch(page, p, 0).rgb, texelFetch(light, p, 0).rgb, u * u * (3. - 2. * u)), 1.);
}`;
const BLUR = 'varying vec2 at; uniform sampler2D from; uniform vec2 by; void main() { float s = 0., w = 0.; for (int i = -12; i <= 12; i++) { float k = exp(-float(i * i) / 60.); s += texture2D(from, at + by * float(i)).r * k; w += k; } gl_FragColor = vec4(s / w, 0., 0., 1.); }';

// `bounds`: [x0, z0, x1, z1] of all that stands there, and `heights`: the lowest and the highest of it; `hole`: outlines the page is open along; `square`: how large its squares are
export function studio({ bounds: [x0, z0, x1, z1], heights: [low, high] = [-.9, .6], hole, square = .62, fine = true }) {
  const renderer = new T.WebGLRenderer({ powerPreference: 'high-performance' }), scene = new T.Scene(), camera = new T.PerspectiveCamera(22, 2, 1, 60), W = x1 - x0, D = z1 - z0, sun = new T.Vector3(-.44, 1, -.36).normalize();   // the light comes from the top left of the picture
  const both = new T.WebGLRenderTarget(1, 1, { count: 2, samples: 4, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), up = new Uint8Array(COLUMNS), passed = new T.DataTexture(up, COLUMNS, 1, T.RedFormat); passed.minFilter = passed.magFilter = T.LinearFilter; passed.needsUpdate = true; renderer.info.autoReset = false;
  const U = Object.fromEntries(Object.entries({ near: null, mid: null, wide: null, shade: null, lamp: new T.Matrix4(), sun, bounds: new T.Vector4(x0, z0, W, D), texel: 1, size: new T.Vector2(1, 1), dots: 1, square, balls: Array.from({ length: BALLS }, () => new T.Vector4()) }).map(([k, value]) => [k, { value }]));
  const material = (vertexShader, fragmentShader, own = {}, use = {}) => new T.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader, fragmentShader, side: T.DoubleSide, ...use }), two = { glslVersion: T.GLSL3 };
  const only = new T.Mesh(new T.PlaneGeometry(2, 2)), front = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), cover = (material, to) => { only.material = material; renderer.setRenderTarget(to); renderer.render(only, front); };
  const join = material(FULL, JOIN, { page: { value: both.textures[0] }, light: { value: both.textures[1] }, passed: { value: passed }, line: { value: 1 } }, { depthTest: false });

  /* ---- What is in the picture ---- */
  const parts = {}, players = {}, names = ['page'], lines = [], solids = [], quad = [0, -.5, 0, 1, -.5, 0, 0, .5, 0, 1, .5, 0];
  const part = (name) => (parts[name] ??= (() => { const own = { faint: { value: 0 } }; names.push(name); return { id: names.length - 1, faint: own.faint, paint: material(SHEET, PAINT, own, two), ink: material(LINE, INK, own, { ...two, transparent: true, depthWrite: false }) }; })());
  const geometry = (g, all, Kind) => { for (const [name, array, n, whole] of all) g.setAttribute(name, new Kind(array, n, whole)); return g; };
  const set = (m, id, use) => { Object.assign(m.userData, use); m.onBeforeRender = (r, s, c, g, now) => { if (now.uniforms.id) { now.uniforms.id.value = id; now.uniformsNeedUpdate = true; } }; solids.push(m); scene.add(m); return m; }, moving = (m, name, away) => { if (!name) return; m.frustumCulled = false; m.userData.away = away; (players[name] ??= []).push(m); };
  // What sheets.js made: a pile, or a crowd of one small thing. `bare`: it throws no shadow; `from`, `upto`: only drawn when a unit is at least so many pixels large, or less than that;
  // `player`: its name in a story, where it is somewhere else every moment; a pile among them is not there at all until `put` says where.
  function add({ part: name, sheets, pens, place, tone, count, player, ...use }) {
    const { id, paint, ink } = part(name);
    if (sheets) {
      const g = geometry(new T.BufferGeometry(), [['position', sheets.position, 3], ['normal', sheets.normal, 4, true], ['paper', sheets.paper, 4, true], ['print', sheets.print, 4, true]], T.BufferAttribute); g.setIndex(new T.BufferAttribute(sheets.index, 1)); let m;
      if (place) { geometry(g, [['tone', tone, 4, true]], T.InstancedBufferAttribute); m = new T.InstancedMesh(g, paint, count); m.instanceMatrix = new T.InstancedBufferAttribute(place, 16); } else m = new T.Mesh(g, paint);
      moving(set(m, id, use), player, !place);
    }
    if (pens && (!place || player)) {
      const again = (v) => { const all = new v.constructor(v.length * (count ?? 1)); for (let i = 0; i < all.length; i += v.length) all.set(v, i); return all; };
      const g = geometry(new T.InstancedBufferGeometry(), [['a', again(pens.a), 3], ['b', again(pens.b), 3], ['ink', again(pens.ink), 4, true], ['weight', again(pens.weight), 2]], T.InstancedBufferAttribute), line = new T.Mesh(g, ink); g.setAttribute('position', new T.Float32BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = pens.a.length / 3;
      g.boundingSphere = new T.Box3().setFromBufferAttribute(g.attributes.a).getBoundingSphere(new T.Sphere()); line.renderOrder = 3; Object.assign(line.userData, use, place && { pens }); lines.push(line); scene.add(line); moving(line, player, true);
    }
  }
  // The page: as far as something stands on it, and a wide frame around that. In one piece it would have long thin triangles that reach behind the reader, which graphics cards draw askew.
  {
    const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], points = (l) => l.map((p) => new T.Vector2(...p)), shape = (outer, holes) => Object.assign(new T.Shape(points(outer)), { holes: holes.map((l) => new T.Path(points(l))) }), here = box(x0, z0, x1, z1);
    set(new T.Mesh(new T.ShapeGeometry([shape(here, hole), shape(box(-30, -30, 30, 30), [here])]).rotateX(Math.PI / 2), material(SHEET, GROUND, {}, two)), 0).renderOrder = 2;
  }

  /* ---- Drawn once: what stands where as seen from straight above, the same blurred three times for the darkening, and the shadows ---- */
  const target = (w, h, use) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...use });
  const height = material(SHEET, 'varying vec3 place; void main() { gl_FragColor = vec4(place.y, 0., 0., 1.); }'), which = material(SHEET, `varying vec3 place; uniform float id; void main() { gl_FragColor = vec4((place.y - (${low.toFixed(3)})) / ${(high - low).toFixed(3)}, id / 255., 0., 1.); }`, { id: { value: 0 } });
  const blur = new T.ShaderMaterial({ uniforms: { from: { value: null }, by: { value: new T.Vector2() } }, vertexShader: FULL, fragmentShader: BLUR, depthTest: false });
  const above = new T.OrthographicCamera(-W / 2, W / 2, D / 2, -D / 2, 0, 20); above.position.set(x0 + W / 2, 10, z0 + D / 2); above.up.set(0, 0, -1); above.lookAt(x0 + W / 2, 0, z0 + D / 2); above.updateMatrixWorld();
  const take = (material, from, to) => { scene.overrideMaterial = material; renderer.setRenderTarget(to); renderer.clear(); renderer.render(scene, from); scene.overrideMaterial = null; };
  function* bake() {
    const wide = fine ? 1536 : 1024, tall = (w) => Math.round(w * D / W); for (const l of lines) l.visible = false; for (const m of solids) m.visible = !m.userData.bare && !m.userData.away; renderer.setClearColor(0x000000, 1);
    const softer = (from, radius, w) => { const h = tall(w), a = target(w, h), b = target(w, h); for (const [f, t, x, y] of [[from, a, radius / 12 / W, 0], [a, b, 0, radius / 12 / D]]) { blur.uniforms.from.value = f.texture; blur.uniforms.by.value.set(x, y); cover(blur, t); } a.dispose(); return b; };
    const sharp = target(wide, tall(wide), { depthBuffer: true }); take(height, above, sharp); yield; const far = softer(sharp, .27, wide / 2); U.near.value = softer(sharp, .075, wide).texture; U.mid.value = far.texture; U.wide.value = softer(far, .9, wide / 4).texture; sharp.dispose(); yield;
    const S = Math.min(fine ? 4096 : 2048, renderer.capabilities.maxTextureSize), r = hyp(W, D) / 2 * .8, lamp = new T.OrthographicCamera(-r, r, r * .72, -r * .72, 1, 24); lamp.position.copy(sun).multiplyScalar(12).add(new T.Vector3(x0 + W / 2, 0, z0 + D / 2)); lamp.lookAt(x0 + W / 2, 0, z0 + D / 2); lamp.updateMatrixWorld();
    const shade = new T.WebGLRenderTarget(S, S, { depthTexture: new T.DepthTexture(S, S, T.UnsignedIntType) }); shade.depthTexture.compareFunction = T.LessEqualCompare; shade.depthTexture.minFilter = shade.depthTexture.magFilter = T.LinearFilter;
    height.colorWrite = false; take(height, lamp, shade); height.colorWrite = true; U.shade.value = shade.depthTexture; U.lamp.value.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse); U.texel.value = .5 / r;
  }
  // The programs of the graphics card. Where it can it works them out beside the page; and all is asked about them before there is a drawing whose end an answer would have to wait for.
  async function learn() {
    const all = new T.Scene(), { geometry: g } = only, how = renderer.extensions.has('KHR_parallel_shader_compile') ? 'compileAsync' : 'compile'; all.add(new T.Mesh(g, blur)); for (const m of [height, which]) all.add(new T.Mesh(g, m), new T.InstancedMesh(g, m, 1));
    for (const [what, to] of [[scene, both], [all, both], [new T.Mesh(g, join), null]]) { renderer.setRenderTarget(to); await renderer[how](what, camera); } for (const p of renderer.info.programs) { p.getUniforms(); p.getAttributes(); }
  }

  /* ---- Asked by the picture ---- */
  const ray = new T.Vector3(), ids = new T.WebGLRenderTarget(1, 1), now = new T.Matrix4(), then = new T.Matrix4(); let seen = null, wide = 1, tall = 1;   // `seen`: of every place on the screen, how high that is and which part, as numbers, as one saw it `then`
  const show = (scale) => { for (const m of [...solids, ...lines]) m.visible = !m.userData.away && scale >= (m.userData.from ?? 0) && scale < (m.userData.upto ?? 1e9); };
  return {
    renderer, camera, parts, add,
    // What has to be done once before the first drawing, and again when the graphics card has lost everything: in pieces, so that the page never stands still for long.
    async prepare() { await learn(); for (const _ of bake()) await new Promise(requestAnimationFrame); },
    // The part one sees at a place on the screen (from -1 to 1), and where on it that is. All of it is drawn once more for that, as numbers, when one first asks after the reader or something in it has moved.
    pick(x, y) {
      if (!seen || !then.equals(now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))) {
        then.copy(now); seen = new Uint8Array(wide * tall * 4); ids.setSize(wide, tall); for (const l of lines) l.visible = false; renderer.setClearColor(0x000000, 1); take(which, camera, ids); renderer.readRenderTargetPixels(ids, 0, 0, wide, tall, seen);
      }
      const q = (Math.min(tall - 1, Math.floor((y + 1) / 2 * tall)) * wide + Math.min(wide - 1, Math.floor((x + 1) / 2 * wide))) * 4; if (!seen[q + 1]) return null;
      const h = seen[q] / 255 * (high - low) + low, { x: ex, y: ey, z: ez } = camera.position; ray.set(x, y, .5).unproject(camera).sub(camera.position); const far = (h - ey) / ray.y; return { part: names[seen[q + 1]], at: [ex + ray.x * far, h, ez + ray.z * far] };
    },
    // Where players are now: a list like a crowd's for each, or none when it is not there; `balls`: the round shadows they throw, [x, y, z, r]
    put(name, list) {
      let where = null; seen = null; for (const m of players[name]) {
        const { pens } = m.userData, g = m.geometry; if (m.userData.away = !list?.length) continue;
        if (m.isInstancedMesh) { where = m.instanceMatrix.array; stand(list, where, g.attributes.tone.array); m.count = list.length; m.instanceMatrix.needsUpdate = g.attributes.tone.needsUpdate = true; }
        else if (pens) { for (const k of ['a', 'b']) { const from = pens[k], to = g.attributes[k]; for (let i = 0; i < list.length; i++) for (let j = 0; j < from.length; j += 3) ray.fromArray(from, j).applyMatrix4(now.fromArray(where, i * 16)).toArray(to.array, i * from.length + j); to.needsUpdate = true; } g.instanceCount = list.length * pens.a.length / 3; }
        else { stand(list, m.matrix.elements); m.matrixAutoUpdate = false; m.matrixWorldNeedsUpdate = true; }
      }
    },
    set balls(list) { U.balls.value.forEach((v, i) => v.set(...(list[i] ?? [0, 0, 0, 0]))); },
    // `scale`: how many pixels a unit is large; what would only be specks is left out
    draw(scale) { show(scale); renderer.info.reset(); renderer.setClearColor(0xfbfcfe, 1); renderer.setRenderTarget(both); renderer.render(scene, camera); this.join(); },
    /* The line: where it is, from 0 at the left edge to 1 at the right one … */
    set line(at) { join.uniforms.line.value = at; },
    // … what it has passed comes up, and what it has gone back over lies down again: true until all of it has …
    settle(ms) { const step = Math.ceil(ms / COMES * 255), { value: line } = join.uniforms.line; let busy = false; for (let i = 0; i < COLUMNS; i++) { const to = (i + .5) / COLUMNS > line ? 255 : 0; if (up[i] !== to) { up[i] = to ? Math.min(255, up[i] + step) : Math.max(0, up[i] - step); busy = true; } } if (busy) passed.needsUpdate = true; return busy; },
    // … and the page and the light, put together there.
    join() { cover(join, null); },
    off() { scene.traverse((m) => m.geometry?.dispose()); both.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
    resize(w, h, dots) { wide = Math.max(1, Math.round(w)); tall = Math.max(1, Math.round(h)); seen = null; renderer.setPixelRatio(dots); renderer.setSize(w, h, false); const { width, height } = renderer.domElement; both.setSize(width, height); U.size.value.set(width / 2, height / 2); U.dots.value = dots; },
  };
}
