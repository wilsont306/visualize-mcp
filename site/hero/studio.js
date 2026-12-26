// The light, the pen and the squared paper that sheets are drawn with: half as a book prints it, half standing in the light.
// Nothing in a picture but its players moves, so what darkens and what throws shadows is drawn once and kept; and once more, there where a player has gone.
import * as T from '../vendor/three.js';
import { mix, rgb, stand } from './sheets.js';

const PRINT = .5;                       // how much of a thing stays print when it stands in the light: 1 would be a flat page, 0 a model
const BALLS = 4;                        // how many round shadows can be put anywhere, for players that throw none by themselves
const MANY = 256;                       // how many things a player can have

const COLOUR = `const vec3 PAPER = vec3(.984, .988, .996), INK = vec3(.114, .141, .200), MARKER = vec3(1., .863, .373);   // as they are shown, not as light
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 shown(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }`;
const SQUARES = 'uniform float square; float ruled(vec2 p) { vec2 q = p / square, w = fwidth(q) * .62, d = abs(fract(q - .5) - .5), l = 1. - smoothstep(w * .6, w * 1.6, d); return max(l.x, l.y) * .9; }';   // the paper is ruled in squares

// Where a thing of a player is now: the four columns of its matrix, and in their last row its tone, and how lit it is, or below 0 how pale. `by`: 0 nothing here is a player's, 1 each thing has its number, 2 it is one of a crowd.
const THING = `uniform highp sampler2D moves; uniform int by;
mat4 thing(float number) { int i = by > 1 ? gl_InstanceID : int(number * 255. + .5); return mat4(texelFetch(moves, ivec2(0, i), 0), texelFetch(moves, ivec2(1, i), 0), texelFetch(moves, ivec2(2, i), 0), texelFetch(moves, ivec2(3, i), 0)); }`;
const SHEET = `attribute vec4 paper, print; varying vec3 colour, pale, place, lean; varying float mark; ${COLOUR} ${THING}
#ifdef USE_INSTANCING
  attribute vec4 tone;
#endif
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; colour = linear(paper.rgb); pale = linear(print.rgb); mark = 0.;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n; colour *= linear(tone.rgb);
  #endif
  if (by > 0) { mat4 m = thing(paper.a); mat3 t = mat3(m); p.xyz = t * position + m[3].xyz; n = t * (n / max(vec3(dot(t[0], t[0]), dot(t[1], t[1]), dot(t[2], t[2])), 1e-9)); colour *= linear(vec3(m[0].w, m[1].w, m[2].w)); mark = m[3].w; }
  p = modelMatrix * p; place = p.xyz; lean = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * p;
}`;
const LIGHT = `uniform sampler2D near, mid, wide; uniform highp sampler2DShadow shade, follows; uniform bool live; uniform mat4 lamp; uniform vec3 sun; uniform vec4 bounds, balls[${BALLS}]; uniform vec2 texel; uniform int skip; varying vec3 place;
vec2 above(vec2 p) { vec2 q = (p - bounds.xy) / bounds.zw; return vec2(q.x, 1. - q.y); }
vec2 spot(int i) { float r = sqrt((float(i) + .5) / 14.), a = float(i) * 2.39996; return vec2(cos(a), sin(a)) * r; }
float shadow(vec3 p, vec3 n) {
  float over = max(texture2D(mid, above(p.xz + sun.xz / sun.y * .10)).r, texture2D(near, above(p.xz + sun.xz / sun.y * .05)).r) - p.y;
  float spread = clamp(over * .11, .0045, .06);                                      // near what throws it a shadow is sharp, further off it is soft
  vec4 q = lamp * vec4(p + n * (.006 + spread * .25), 1.); vec3 c = q.xyz * .5 + .5; c.z -= .0006 + spread * .010; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1.) return 1.;
  float s = 0., all = 0.; for (int i = 0; i < 14; i += skip) { vec3 at = vec3(c.xy + spot(i) * spread * texel, c.z); float l = texture(shade, at); s += live ? min(l, texture(follows, at)) : l; all++; } return s / all;
}
float open(vec3 p) {                                                                  // how much sky reaches a point: how far the things around it stand above it, near by and further off
  vec2 uv = above(p.xz); float a = clamp((texture2D(near, uv).r - p.y) / .09, 0., 1.), b = clamp((texture2D(mid, uv).r - p.y) / .34, 0., 1.), c = clamp((texture2D(wide, uv).r - p.y) / 1.1, 0., 1.);
  return (1. - .36 * a) * (1. - .40 * b) * (1. - .16 * c);
}
float past(vec3 p) {                                                                  // how much of the sun gets past the balls
  float s = 1.; for (int i = 0; i < ${BALLS}; i++) { vec3 d = balls[i].xyz - p; float r = balls[i].w, far = dot(d, sun); if (r > 0. && far > r * .6) s *= 1. - .85 * smoothstep(r * 1.2, r * .6, length(d - sun * far)); } return s;
}
vec3 lit(vec3 paper, vec3 n) {
  float sky = open(place), s = shadow(place, n) * past(place) * clamp(dot(n, sun) / sun.y, 0., 1.22);
  vec3 deep = pow(paper, vec3(1. + .30 * (1. - s) + .35 * (1. - sky)));                // in shade a colour gets deeper, not grey
  return deep * (vec3(.40, .475, .60) * (.74 + .26 * n.y) * sky + vec3(.60, .525, .40) * s * mix(sky, 1., .55));
}`;
// `faint`: how pale a part is while one points at another one; `told`: how lit it is in a story, or below 0 how pale.
const PAINT = `varying vec3 colour, pale, lean; varying float mark; uniform float faint, told; ${COLOUR} ${LIGHT}
void main() {
  float on = clamp(mark + told, 0., 1.), gone = max(faint, -mark - told); vec3 yellow = linear(MARKER);
  gl_FragColor = vec4(shown(mix(mix(lit(mix(colour, yellow, on), normalize(lean)), mix(pale, yellow, on), ${PRINT.toFixed(2)}), vec3(.80, .85, .95), gone)), 1.);
}`;
// The paper itself, with its squares.
const GROUND = `${COLOUR} ${SQUARES} ${LIGHT}
void main() { vec3 c = mix(linear(PAPER), vec3(.68, .765, .895), ruled(place.xz)); gl_FragColor = vec4(shown(mix(lit(c, vec3(0., 1., 0.)), c, ${PRINT.toFixed(2)})), 1.); }`;
// A piece of a line, from a to b, as thick as the pen, in the colour of its part. Where it goes on, to the points `before` and `after` it, both end along the middle of the corner, so that nothing is missing there and nothing drawn twice;
// only a very sharp corner stays open. A line that goes on behind the reader ends where he begins to see, .2 before him: closer by, `nearer` would turn it round. `nearer`: straight towards his eye, so that the edge it runs along does
// not hide half of it, by four pixels at most: further, and it would show through what lies over it. `weight`: how thick it is in the light, where it gets thicker close by, and how thick in print; `thick`: how many pixels that makes, and how far off its middle one is.
// `weight`: what the pen says of it; `large`: how many pixels a unit has there.
const LINE = `attribute vec3 a, b, before, after; attribute vec4 ink; attribute vec3 weight; uniform vec2 size; uniform float dots; varying vec3 tone; varying vec2 thick; varying float mark; ${COLOUR} ${THING}
vec4 nearer(vec3 v) { return projectionMatrix * vec4(v * (1. - min(.012 / max(-v.z, .5), 4. * dots / size.y / projectionMatrix[1][1])), 1.); } vec3 seen(vec3 p) { return (modelViewMatrix * vec4(p, 1.)).xyz; } vec3 ahead(vec3 p, vec3 q) { return p.z > -.2 && q.z < -.2 ? mix(p, q, (p.z + .2) / (p.z - q.z)) : p; }
vec2 across(vec4 p, vec4 q, vec2 none) { vec2 d = (q.xy / q.w - p.xy / p.w) * size; float l = length(d); return l > .0001 ? vec2(-d.y, d.x) / l : none; }
void main() {
  bool first = position.x < .5; vec3 from = a, to = b, next = first ? before : after; mark = 0.; if (by > 0) { mat4 m = thing(ink.a); mat3 t = mat3(m); from = t * a + m[3].xyz; to = t * b + m[3].xyz; next = t * next + m[3].xyz; mark = m[3].w; }
  from = seen(from); to = seen(to); next = seen(next); vec3 here = first ? from : to, end = first ? ahead(from, to) : ahead(to, from); next = end == here ? ahead(next, here) : end;
  vec4 p = nearer(ahead(from, to)), q = nearer(ahead(to, from)), o = nearer(next), r = first ? p : q; vec2 n = across(p, q, vec2(0., 1.)), both = n + (first ? across(o, p, n) : across(q, o, n)); float turn = dot(both, n); if (turn > .4) n = both / turn;
  float large = size.y / dots * projectionMatrix[1][1] / r.w; thick.x = mix(weight.x * clamp(9. / r.w, 1., 2.1), weight.y, ${PRINT.toFixed(2)}) * dots * (weight.z > 0. ? clamp(1.2 * large / weight.z - .2, 0., 1.) : 1.); thick.y = position.y * (max(thick.x, .9 * dots) + 1.5);
  r.xy += n * thick.y / size * r.w; gl_Position = r; tone = mix(linear(INK), linear(ink.rgb), .575);
}`;
const INK = `varying vec3 tone; varying vec2 thick; varying float mark; uniform float faint, told, dots; ${COLOUR}
void main() { float a = clamp(max(thick.x, .9 * dots) / 2. - abs(thick.y) + .5, 0., 1.) * min(1., thick.x / dots / .9); if (a < .01) discard; gl_FragColor = vec4(shown(mix(tone, vec3(.6, .66, .78), max(faint, -mark - told))), a); }`;
const FULL = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
// What has been drawn, onto the screen. `part`: how much of its picture the drawing fills, across and down. If that has fewer dots than the screen, there are curves between them (Catmull and Rom: four dots across and four down, read at five places), so that all edges stay as clear as they can be.
const SHOW = `varying vec2 at; uniform sampler2D drawn; uniform vec2 part;
vec3 look(vec2 p, vec2 all) { return texture2D(drawn, min(p, part * all - .5) / all).rgb; }
void main() {
  vec2 all = vec2(textureSize(drawn, 0)), p = at * part * all; if (part.x == 1.) { gl_FragColor = vec4(look(p, all), 1.); return; }
  vec2 c = floor(p - .5) + .5, f = p - c, a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), d = f * (.5 + f * (2. - 1.5 * f)), e = f * f * (-.5 + .5 * f), m = b + d, q = c + d / m;
  vec3 s = look(q, all) * m.x * m.y + (look(vec2(q.x, c.y - 1.), all) * a.y + look(vec2(q.x, c.y + 2.), all) * e.y) * m.x + (look(vec2(c.x - 1., q.y), all) * a.x + look(vec2(c.x + 2., q.y), all) * e.x) * m.y;
  gl_FragColor = vec4(s / (m.x * m.y + m.x * (a.y + e.y) + m.y * (a.x + e.x)), 1.);
}`;
const BLUR = 'varying vec2 at; uniform sampler2D from; uniform vec2 by; void main() { float s = 0., w = 0.; for (int i = -12; i <= 12; i++) { float k = exp(-float(i * i) / 60.); s += texture2D(from, at + by * float(i)).r * k; w += k; } gl_FragColor = vec4(s / w, 0., 0., 1.); }';

// One graphics card for all pictures, one after the other. Its programs are the same for all of them, so the first picture leaves its own `known` when it goes, and no other one has to wait for them.
let card = null, known = null;
const start = () => { try { return new T.WebGLRenderer({ powerPreference: 'high-performance' }); } catch { return null; } };

// `bounds`: [x0, z0, x1, z1] of all that stands there, and `heights`: the lowest and the highest of it; `hole`: outlines the paper is open along; `square`: how large its squares are
export function studio({ bounds: [x0, z0, x1, z1], heights: [low, high] = [-.9, .6], hole = [], square = .62, fine = true }) {
  const camera = new T.PerspectiveCamera(22, 2, 1, 60), renderer = card ??= start(); if (!renderer) return { camera, resize() {}, off() {} };   // no 3D on this computer: nobody can draw, but one still knows where everything would stand
  const scene = new T.Scene(), gl = renderer.getContext(), W = x1 - x0, D = z1 - z0, sun = new T.Vector3(-.44, 1, -.36).normalize();   // the light comes from the top left of the picture
  const own = [], mine = (one) => { own.push(one); return one; }, target = (w, h, use) => mine(new T.WebGLRenderTarget(w, h, use));   // `own`: what has to go with the picture
  const drawn = target(1, 1, { samples: 4 }); renderer.info.autoReset = false;
  const U = Object.fromEntries(Object.entries({ near: null, mid: null, wide: null, shade: null, follows: null, live: false, lamp: new T.Matrix4(), sun, bounds: new T.Vector4(x0, z0, W, D), texel: new T.Vector2(), skip: 1, size: new T.Vector2(1, 1), dots: 1, square, balls: Array.from({ length: BALLS }, () => new T.Vector4(0, 0, 0, 0)) }).map(([k, value]) => [k, { value }]));
  const materials = [], material = (vertexShader, fragmentShader, uniforms = {}, use = {}) => { const m = new T.ShaderMaterial({ uniforms: { ...U, moves: { value: null }, by: { value: 0 }, ...uniforms }, vertexShader, fragmentShader, side: T.DoubleSide, ...use }); materials.push(m); return m; };
  const only = new T.Mesh(new T.PlaneGeometry(2, 2)), front = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), cover = (material, to) => { only.material = material; renderer.setRenderTarget(to); renderer.render(only, front); };
  const show = material(FULL, SHOW, { drawn: { value: drawn.texture }, part: { value: new T.Vector2(1, 1) } }, { depthTest: false });

  /* ---- What is in the picture ---- */
  const parts = {}, players = {}, names = ['page'], lines = [], solids = [], scattered = [], quad = [0, -.5, 0, 1, -.5, 0, 0, .5, 0, 1, .5, 0];
  const part = (name) => (parts[name] ??= (() => { const own = { faint: { value: 0 }, told: { value: 0 } }; names.push(name); return { id: names.length - 1, ...own, paint: material(SHEET, PAINT, own), ink: material(LINE, INK, own, { transparent: true, depthWrite: false }) }; })());
  const geometry = (g, all, Kind) => { for (const [name, array, n, whole] of all) g.setAttribute(name, new Kind(array, n, whole)); return g; };
  const set = (m, use, id = 0, to = solids) => {
    Object.assign(m.userData, use); if (use.player) m.frustumCulled = false; to.push(m); scene.add(m); const { player, by = 0 } = use, moves = player ? players[player].moves : null;
    m.onAfterRender = () => renderer.state.disable(gl.SAMPLE_COVERAGE); m.onBeforeRender = (r, s, c, g, now) => { if (!s.overrideMaterial) partly(use); const u = now.uniforms; if (u.by.value === by && u.moves.value === moves && !u.id) return; u.by.value = by; u.moves.value = moves; if (u.id) u.id.value = id; now.uniformsNeedUpdate = true; }; return m;
  };
  // A player: `now`: where its things are, as THING reads it from `moves`, which the graphics card has from the beginning, even if nobody puts them anywhere before one goes near; `size`: how large each of them is, of those that throw a shadow, and `reach`: which piece of the plan it stands over; `away`: none of it is there.
  const cast = (name) => (players[name] ??= (() => { const now = new Float32Array(MANY * 16), moves = mine(new T.DataTexture(now, 4, MANY, T.RGBAFormat, T.FloatType)); moves.needsUpdate = true; return { now, moves, size: [], reach: [], crowds: [], away: true }; })());
  const next = new Float32Array(MANY * 16), it = new T.Matrix4(), span = (a, b) => (a && b ? a.map((v, i) => Math[i < 2 ? 'min' : 'max'](v, b[i])) : a ?? b), dye = ({ now }, i, tone, mark = 0) => { for (let k = 0; k < 3; k++) now[i * 16 + k * 4 + 3] = tone[k] / 255; now[i * 16 + 15] = mark; };
  // Puts a player's things where the matrices in `next` say, and remembers which piece of the plan looks different after that.
  function seat(one) {
    for (let i = 0, o = 0; i < MANY; i++, o += 16) {
      const box = one.size[one.crowds.length ? 0 : i]; if (!box || next.subarray(o, o + 15).every((v, k) => k % 4 === 3 || v === one.now[o + k])) continue;
      const { min, max } = box.clone().applyMatrix4(it.fromArray(next, o)), at = next[o + 15] ? [min.x, min.z, max.x, max.z] : null; moved = span(span(moved, one.reach[i]), at); one.reach[i] = at;
    }
    one.now.set(next); one.moves.needsUpdate = true; seen = coming = null;
  }
  // What sheets.js made: a pile, or a crowd of one small thing. `from`, `upto`: only drawn when a unit is at least so many pixels large, or less than that. Or two numbers: how far off the reader stands when it begins to come or go, and when it has; in between it does so bit by bit. `bare`: it throws no shadow;
  // `player`: its name in a story, where its things are somewhere else every moment: those of a pile are not there at all until `put` says where. `stays`: a player that hardly moves, so that its shadow may stay.
  function add({ part: name, sheets, pens, place, tone, count = 1, player, ...use }) {
    const { id, paint, ink } = part(name), one = player && cast(player), many = place && player;
    if (sheets) {
      const g = geometry(many ? new T.InstancedBufferGeometry() : new T.BufferGeometry(), [['position', sheets.position, 3], ['normal', sheets.normal, 4, true], ['paper', sheets.paper, 4, true], ['print', sheets.print, 4, true]], T.BufferAttribute); g.setIndex(new T.BufferAttribute(sheets.index, 1)); let m;
      if (place && !player) { geometry(g, [['tone', tone.slice(), 4, true]], T.InstancedBufferAttribute); m = new T.InstancedMesh(g, paint, count); m.instanceMatrix = new T.InstancedBufferAttribute(place.slice(), 16); if (use.from && use.bare) { g.computeBoundingSphere(); m.frustumCulled = false; scattered.push({ m, place, tone }); } } else m = new T.Mesh(g, paint);
      if (many) one.crowds.push([g, 1]); if (one && !use.bare && !use.stays) for (let i = 0; i < sheets.position.length; i += 3) (one.size[many ? 0 : sheets.paper[i / 3 * 4 + 3]] ??= new T.Box3()).expandByPoint(ray.fromArray(sheets.position, i));
      set(m, { ...use, player, by: many ? 2 : +!!player }, id);
    }
    if (pens && (!place || player)) {
      const n = pens.a.length / 3, again = (v) => { const all = new v.constructor(v.length * count); for (let i = 0; i < all.length; i += v.length) all.set(v, i); return all; }, inks = again(pens.ink); if (many) for (let i = 0; i < n * count; i++) inks[i * 4 + 3] = i / n;
      const g = geometry(new T.InstancedBufferGeometry(), [...['a', 'b', 'before', 'after'].map((k) => [k, again(pens[k]), 3]), ['ink', inks, 4, true], ['weight', again(pens.weight), 3]], T.InstancedBufferAttribute); g.setAttribute('position', new T.Float32BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 2, 1, 3]); if (many) one.crowds.push([g, n]);
      g.boundingSphere = new T.Box3().setFromBufferAttribute(g.attributes.a).getBoundingSphere(new T.Sphere()); set(new T.Mesh(g, ink), { ...use, player, by: +!!player }, id, lines).renderOrder = 3; g.instanceCount = n * count;
    }
    if (many) { for (const [g, n] of one.crowds) g.instanceCount = count * n; one.away = false; one.now.fill(0); next.fill(0); next.set(place); seat(one); for (let i = 0; i < count; i++) dye(one, i, tone.subarray(i * 4)); }
  }
  // The paper: as far as something stands on it, and a wide frame around that, in pieces a few units large, which have all their corners in common with what lies beside them. Long triangles that reach behind the reader are drawn askew, and the squares would break where the frame begins.
  {
    const points = (l) => l.map((p) => new T.Vector2(...p)), shape = (outer, holes = []) => Object.assign(new T.Shape(points(outer)), { holes: holes.map((l) => new T.Path(points(l))) });
    const cuts = (...at) => [...at.slice(1).flatMap((to, i) => { const n = Math.ceil((to - at[i]) / 4); return Array.from({ length: n }, (_, k) => mix(at[i], to, k / n)); }), at.at(-1)], X = cuts(-30, x0, x1, 30), Z = cuts(-30, z0, z1, 30);
    const long = X.filter((x) => x >= x0 && x <= x1), deep = Z.filter((z) => z >= z0 && z <= z1), here = [...long.map((x) => [x, z0]), ...deep.slice(1).map((z) => [x1, z]), ...long.slice(0, -1).reverse().map((x) => [x, z1]), ...deep.slice(1, -1).reverse().map((z) => [x0, z])];
    const frame = X.slice(1).flatMap((c, i) => Z.slice(1).flatMap((d, k) => { const a = X[i], b = Z[k]; return a >= x0 && c <= x1 && b >= z0 && d <= z1 ? [] : [shape([[a, b], [c, b], [c, d], [a, d]])]; }));
    set(new T.Mesh(new T.ShapeGeometry([shape(here, hole), ...frame]).rotateX(Math.PI / 2), material(SHEET, GROUND)), {}).renderOrder = 2;
  }

  /* ---- The light: what stands where as seen from straight above, the same blurred three times for the darkening, and the shadows. Drawn once, and again there where a player has gone ---- */
  const most = fine ? 1536 : 1024, plan = (w, use) => target(w, Math.round(w * D / W), { type: T.HalfFloatType, format: T.RedFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...use }), pair = (w) => [plan(w), plan(w)];
  const fixed = plan(most, { depthBuffer: true }), all = plan(most), near = pair(most), mid = pair(most / 2), wide = pair(most / 4); U.near.value = near[1].texture; U.mid.value = mid[1].texture; U.wide.value = wide[1].texture;   // `fixed`: how high everything stands that never moves; `all`: that, and the players
  const dark = (S) => { const t = target(S, S, { format: T.RedFormat, depthTexture: new T.DepthTexture(S, S, T.UnsignedIntType) }), d = t.depthTexture; d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; return t; }, shade = dark(fine ? 4096 : 2048), follows = dark(fine ? 2048 : 1024);   // the shadows of what never moves, and those of the players
  const HEIGHT = 'varying vec3 place; void main() { gl_FragColor = vec4(place.y, 0., 0., 1.); }', height = material(SHEET, HEIGHT), highest = material(SHEET, HEIGHT, {}, { depthTest: false, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor }), shadow = material(SHEET, HEIGHT, {}, { colorWrite: false });
  const which = material(SHEET, 'varying vec3 place; uniform float id; uniform vec2 heights; void main() { gl_FragColor = vec4((place.y - heights.x) / (heights.y - heights.x), id / 255., 0., 1.); }', { id: { value: 0 }, heights: { value: new T.Vector2(low, high) } });
  const blur = material(FULL, BLUR, { from: { value: null }, by: { value: new T.Vector2() } }, { depthTest: false });
  const above = new T.OrthographicCamera(-W / 2, W / 2, D / 2, -D / 2, 0, 20); above.position.set(x0 + W / 2, 10, z0 + D / 2); above.up.set(0, 0, -1); above.lookAt(x0 + W / 2, 0, z0 + D / 2); above.updateMatrixWorld();
  // The lamp. What it sees lies the way the plan does, and has room for all of the scene; `reach`: how far that goes to each side, and up and down
  const side = new T.Vector3(sun.y, -sun.x, 0).normalize(), reach = [side, sun.clone().cross(side)].map(({ x, y, z }) => (Math.abs(x) * W + Math.abs(z) * D) / 2 + Math.abs(y) * Math.max(-low, high)), lamp = new T.OrthographicCamera(-reach[0], reach[0], reach[1], -reach[1], 1, 24);
  lamp.up.set(0, 0, -1); lamp.position.copy(sun).multiplyScalar(12).add(new T.Vector3(x0 + W / 2, 0, z0 + D / 2)); lamp.lookAt(x0 + W / 2, 0, z0 + D / 2); lamp.updateMatrixWorld(); U.lamp.value.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse); U.texel.value.set(...reach.map((r) => .5 / r));
  const here = ({ player }) => !player || !players[player].away, roams = ({ player, bare, stays }) => !!player && !bare && !stays, stands = (use) => !use.bare && !roams(use) && here(use), goes = (use) => roams(use) && here(use);
  // Draws those things of the scene that `these` says yes to, without their lines; `over`: over what is there already.
  const take = (material, from, to, these, over = false) => { for (const l of lines) l.visible = false; for (const m of solids) m.visible = these(m.userData); scene.overrideMaterial = material; renderer.setClearColor(0x000000, 1); renderer.autoClear = !over; renderer.setRenderTarget(to); renderer.render(scene, from); renderer.autoClear = true; scene.overrideMaterial = null; };
  // A piece of the plan is [x0, z0, x1, z1]. `within`: only so much of a target is drawn, and the rest of it stays.
  const wider = ([a, b, c, d], x, z = x) => [a - x, b - z, c + x, d + z], within = (t, [a, b, c, d]) => { const w = t.width / W, h = t.height / D, x = Math.floor((a - x0) * w), y = Math.floor((z1 - d) * h); t.scissorTest = true; t.scissor.set(x, y, Math.max(0, Math.ceil((c - x0) * w) - x), Math.max(0, Math.ceil((z1 - b) * h) - y)); return t; };
  const smear = (from, x, z, to) => { blur.uniforms.from.value = from.texture; blur.uniforms.by.value.set(x / 12 / W, z / 12 / D); cover(blur, to); }, softer = (from, by, [a, b], piece) => { const to = wider(piece, by * 1.1); smear(from, by, 0, within(a, wider(to, 0, by * 1.1))); smear(a, 0, by, within(b, to)); return to; };
  let lively = false, moved = null, seen = null, coming = null;   // `lively`: some players throw shadows; `moved`: the piece of the plan where these have moved since it was drawn; `seen`: of every place on the screen, how high that is and which part, as numbers, as one saw it `then`; `coming`: that is on its way
  function follow(piece) {
    if (lively) { smear(fixed, 0, 0, within(all, wider(piece, .02))); take(highest, above, all, goes, true); } const from = lively ? all : fixed;
    softer(from, .075, near, piece); softer(mid[1], .9, wide, softer(from, .27, mid, piece)); if (lively) take(shadow, lamp, follows, goes); moved = null;
  }
  function* bake() {
    lively = solids.some((m) => roams(m.userData)); U.live.value = lively; U.shade.value = shade.depthTexture; U.follows.value = (lively ? follows : shade).depthTexture;
    take(height, above, fixed, stands); yield; follow([x0, z0, x1, z1]); if (!lively) for (const t of [fixed, near[0], mid[0], wide[0]]) t.dispose(); yield; take(shadow, lamp, shade, stands);
  }
  // The programs of the graphics card. Where it can it works them out beside the page; and all is asked about them before there is a drawing whose end an answer would have to wait for.
  let learning = null, learned = false, gone = false;
  async function learn() {
    const all = new T.Scene(), { geometry: g } = only, how = renderer.extensions.has('KHR_parallel_shader_compile') ? 'compileAsync' : 'compile'; all.add(new T.Mesh(g, blur), new T.Mesh(g, highest)); for (const m of [height, which]) all.add(new T.Mesh(g, m), new T.InstancedMesh(g, m, 1));
    for (const [what, to] of [[scene, drawn], [all, drawn], [new T.Mesh(g, show), null]]) { renderer.setRenderTarget(to); await renderer[how](what, camera); } for (const p of renderer.info.programs) { p.getUniforms(); p.getAttributes(); } learned = true;
  }

  /* ---- Asked by the picture ---- */
  const ray = new T.Vector3(), ids = target(1, 1), now = new T.Matrix4(), then = new T.Matrix4(); let across = 1, tall = 1, dots = 1;   // how large the box is, and how many dots the screen has to a pixel
  let size = 1;   // how many pixels a unit was large when it was last drawn
  const off = () => camera.projectionMatrix.elements[5] * tall / size / 2;   // … and how far off the reader stood then
  // How many quarters of a thing are there then. The graphics card looks at every dot in four places: what comes is seen in one of them, in two, in three, and what it takes the place of in the others.
  const come = (to) => { if (!to.length) return size < to ? 0 : 4; const t = (off() - to[0]) / (to[1] - to[0]); return t < 0 ? 0 : t < 1 ? 1 + Math.floor(t * 3) : 4; }, shown = ({ from = 0, upto = 1e9 }) => come(from) > 0 && come(upto) < 4;
  const partly = ({ from = 0, upto = 1e9 }) => { const goes = come(upto), n = goes || come(from); if (n < 4) { renderer.state.enable(gl.SAMPLE_COVERAGE); gl.sampleCoverage(n / 4, goes > 0); } };
  // Of a crowd that is only there up close (`scattered`) few things are in sight then, and only those are drawn.
  const sight = new T.Frustum(), round = new T.Sphere();
  function gather() {
    sight.setFromProjectionMatrix(it.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const { m, place, tone } of scattered) if (shown(m.userData)) {
      const { instanceMatrix: at, geometry: { boundingSphere, attributes: { tone: tones } } } = m; m.count = 0; at.needsUpdate = tones.needsUpdate = true;
      for (let i = 0; i < tone.length / 4; i++) if (sight.intersectsSphere(round.copy(boundingSphere).applyMatrix4(it.fromArray(place, i * 16)))) { at.array.set(place.subarray(i * 16, i * 16 + 16), m.count * 16); tones.array.set(tone.subarray(i * 4, i * 4 + 4), m.count++ * 4); }
    }
  }
  // All of it, `share` of the dots across and down that it could have, and then on the screen. With fewer dots the shadows are looked up at fewer places, too.
  function draw(scale, share = 1) {
    const { width, height } = drawn, w = Math.round(width * share), h = Math.round(height * share); drawn.viewport.set(0, 0, w, h); drawn.scissor.set(0, 0, w, h); U.size.value.set(w / 2, h / 2); U.dots.value = dots * share; U.skip.value = share < .7 ? 3 : 1; show.uniforms.part.value.set(w / width, h / height);
    renderer.info.reset(); if (moved) follow(moved); size = scale; gather(); for (const m of [...solids, ...lines]) m.visible = here(m.userData) && shown(m.userData); renderer.setClearColor(0xfbfcfe, 1); renderer.setRenderTarget(drawn); renderer.render(scene, camera); cover(show, null);
  }
  const same = () => then.equals(now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), number = () => { same(); then.copy(now); seen = coming = null; gather(); take(which, camera, ids, (use) => here(use) && shown(use)); return new Uint8Array(across * tall * 4); };   // all of it as numbers
  const frame = () => new Promise(requestAnimationFrame);
  return {
    renderer, camera, parts, add, draw,
    // What has to be done once before the first drawing, and again when the graphics card has lost everything: in pieces, so that the page never stands still for long.
    async prepare() { await (learning = learn()); const light = bake(); while (!gone && !light.next().done) await frame(); },
    // What is only there up close, or in a story, or lies outside the box as yet, would be new to the graphics card when it comes for the first time. So that gets it before: a piece at a time, the first corner of each drawn on a single dot, and what comes or goes bit by bit once with every number of its quarters. Then it draws all once more, and says how many milliseconds that took.
    async rehearse(scale) {
      const all = [...solids, ...lines], bits = ({ from, upto }) => [from, upto].find((to) => to?.length), late = all.filter((m) => m.userData.from || bits(m.userData) || m.userData.player || !sight.intersectsObject(m)).flatMap((m) => (bits(m.userData) ? [.2, .5, .8].map((part) => [m, mix(...bits(m.userData), part)]) : [[m]])); let since = performance.now();
      for (const [m, away] of late) { if (away) size = camera.projectionMatrix.elements[5] * tall / away / 2; for (const one of all) one.visible = one === m; const { frustumCulled, count, geometry: g } = m, { instanceCount } = g; m.frustumCulled = false; if (count) m.count = 1; if (instanceCount) g.instanceCount = 1; g.setDrawRange(0, 3); drawn.scissor.set(0, 0, 1, 1); renderer.setRenderTarget(drawn); renderer.render(scene, camera); g.setDrawRange(0, Infinity); if (instanceCount) g.instanceCount = instanceCount; Object.assign(m, { frustumCulled, count }); if (performance.now() - since > 6) { await frame(); if (gone) return 0; since = performance.now(); } }
      const dot = new Uint8Array(4), done = () => renderer.readRenderTargetPixelsAsync(drawn, 0, 0, 1, 1, dot); await done(); if (gone) return 0; since = performance.now(); draw(scale); await done(); return performance.now() - since;
    },
    // What `pick` has to know, worked out beside the page while nothing moves.
    look() { if ((seen || coming) && same()) return coming; const all = number(), mine = coming = renderer.readRenderTargetPixelsAsync(ids, 0, 0, across, tall, all).then(() => { if (coming === mine) { seen = all; coming = null; } }, () => {}); return mine; },
    // The part one sees at a place on the screen (from -1 to 1), and where on it that is. `now`: if nobody knows that yet, it is worked out at once; otherwise one is told nothing until it is there.
    pick(x, y, now = true) {
      if (!seen || !same()) { if (!now) return; const all = number(); renderer.readRenderTargetPixels(ids, 0, 0, across, tall, all); seen = all; }
      const q = (Math.min(tall - 1, Math.floor((y + 1) / 2 * tall)) * across + Math.min(across - 1, Math.floor((x + 1) / 2 * across))) * 4; if (!seen[q + 1]) return null;
      const h = seen[q] / 255 * (high - low) + low, { x: ex, y: ey, z: ez } = camera.position; ray.set(x, y, .5).unproject(camera).sub(camera.position); const far = (h - ey) / ray.y; return { part: names[seen[q + 1]], at: [ex + ray.x * far, h, ez + ray.z * far] };
    },
    // Where a player's things are now: of a pile the first thing, the second and so on, of a crowd as many as there are; without a list none is there. Each is { p, turn or q, size: one number or [across, up, deep], or m: all that as a matrix, c: its tone,
    // lit, pale: how much, from 0 to 1 }; what is not said of it is as it was cut, so {} is a thing at its place, and null is one that is not there.
    put(name, list) {
      const one = players[name]; one.away = !list?.some(Boolean); for (const [g, n] of one.crowds) g.instanceCount = (list?.length ?? 0) * n; if (one.away) list = [];
      next.fill(0); stand(list, next); seat(one); list.forEach((thing, i) => { if (thing) dye(one, i, rgb(thing.c ?? 0xffffff), (thing.lit ?? 0) - (thing.pale ?? 0)); });
    },
    // The same for all of a part, for as long as nothing else is said.
    mark(part, { lit = 0, pale = 0 } = {}) { parts[part].told.value = lit - pale; },
    // Round shadows of players that throw none by themselves: [x, y, z, r]
    set balls(list) { U.balls.value.forEach((v, i) => v.set(...(list[i] ?? [0, 0, 0, 0]))); },
    // Gives back all that the graphics card keeps for this picture, but not while it is still busy with its programs.
    async off() { gone = true; await learning; for (const m of [only, ...solids, ...lines]) { m.geometry.dispose(); m.dispose?.(); } for (const one of own) one.dispose(); if (learned && !known) known = materials; else for (const m of materials) m.dispose(); },
    // `w`, `h`: how large the box is, `to`: how many dots a pixel gets
    // The canvas is the same one for all pictures, and a new size wipes it: so it keeps the one it has while another picture is made and the one before is still to be seen.
    resize(w, h, to) { across = Math.max(1, Math.round(w)); tall = Math.max(1, Math.round(h)); dots = to; seen = coming = null; ids.setSize(across, tall); const { domElement: canvas } = renderer, [width, height] = [w, h].map((v) => Math.round(v * dots)); if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false); Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` }); drawn.setSize(width, height); drawn.scissorTest = true; },
  };
}
