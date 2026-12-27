// What the heart needs beside the kit: skins that move from one shape to another with their ink line, lines of an even width along
// edges, tubes with a wall one can look into and a window cut in them, thin flaps, strings, and arrows that bend.
import { THREE, V, INK, mats, solid } from './kit.js';
import { clamp, step } from './heart-field.js';
const { PI, cos, sin, acos, max, min } = Math;
export const squeeze = { value: 0 }; // 0 filled, 1 squeezed: every skin and line that moves reads it
const size = { value: new THREE.Vector2(1, 1) };
const colour = 'uniform vec3 color; void main(){ gl_FragColor = vec4(color,1.);\n#include <colorspace_fragment>\n }';
const hull = (px, moves, back = 1.0022) => { const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { px: { value: px }, size, t: squeeze, color: { value: new THREE.Color(INK) } }, fragmentShader: colour,
  vertexShader: `${moves ? 'attribute vec3 position1, normal1;' : ''} uniform float px, t; uniform vec2 size; void main(){ vec4 e = modelViewMatrix * vec4(${moves ? 'mix(position,position1,t)' : 'position'},1.); e.xyz *= ${back.toFixed(5)}; vec4 p = projectionMatrix * e; vec3 n = normalize(normalMatrix * ${moves ? 'mix(normal,normal1,t)' : 'normal'}); vec2 d = normalize((projectionMatrix * vec4(n,0.)).xy + 1e-6); p.xy += d * px * 2. / size * p.w; gl_Position = p; }` }); mats.push(m); return m; };
export const HULL = hull(1.25, true), RIM = hull(1.25), THIN = hull(0.8), HAIR = hull(0.55), LEAF = hull(1.05, false, 1.0007), NEAR = hull(1.05, true, 1.0005);
const strokes = new Map();
export function stroke(px, color = INK, lift = 0.0012) {
  const key = `${px} ${color} ${lift}`; if (strokes.has(key)) return strokes.get(key);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { px: { value: px }, lift: { value: lift }, size, t: squeeze, color: { value: new THREE.Color(color) } }, fragmentShader: colour,
    vertexShader: 'attribute vec3 a, b, a1, b1; uniform float px, t, lift; uniform vec2 size; void main(){ vec4 p = modelViewMatrix * vec4(mix(a,a1,t),1.), q = modelViewMatrix * vec4(mix(b,b1,t),1.); p.xyz *= 1. - lift; q.xyz *= 1. - lift; p = projectionMatrix * p; q = projectionMatrix * q; vec2 s = (q.xy/q.w - p.xy/p.w) * size; float l = length(s); s = l > 1e-4 ? s / l : vec2(1.,0.); vec4 o = position.x < .5 ? p : q; o.xy += (vec2(-s.y, s.x) * position.y + s * (position.x - .5) * .7) * px / size * o.w; gl_Position = o; }' });
  mats.push(m); strokes.set(key, m); return m;
}
/** Lines of an even width: from pairs of points (and where these go). */
export function lines(pairs, mat, pairs1 = pairs) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  const two = (from, x, y) => { const d = new THREE.InstancedInterleavedBuffer(from, 6, 1); g.setAttribute(x, new THREE.InterleavedBufferAttribute(d, 3, 0)); g.setAttribute(y, new THREE.InterleavedBufferAttribute(d, 3, 3)); return d; };
  const A = two(new Float32Array(pairs), 'a', 'b'), B = pairs1 === pairs ? null : two(new Float32Array(pairs1), 'a1', 'b1'); if (!B) { g.setAttribute('a1', g.attributes.a); g.setAttribute('b1', g.attributes.b); }
  g.instanceCount = pairs.length / 6; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; m.userData.set = (p) => { A.array.set(p); A.needsUpdate = true; }; return m;
}
export const chain = (points, closed = false) => { const out = []; for (let i = 0; i < points.length - (closed ? 0 : 1); i++) { const a = points[i], b = points[(i + 1) % points.length]; out.push(a.x, a.y, a.z, b.x, b.y, b.z); } return out; };
/** A skin with a second shape. data: { pos, nor, pos1, nor1, col, tri } */
export function moving({ pos, nor, pos1, nor1, col, tri }, mat, { line = true, cast = true, inked = tri, hull = HULL } = {}) {
  const g = new THREE.BufferGeometry(), f = (a) => new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), 3); g.setAttribute('position', f(pos)); g.setAttribute('normal', f(nor)); g.setAttribute('color', f(col)); g.setIndex(tri); g.morphAttributes.position = [f(pos1)]; g.morphAttributes.normal = [f(nor1)];
  const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.morphTargetInfluences = [0]; m.onBeforeRender = () => (m.morphTargetInfluences[0] = squeeze.value);
  if (line) { const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position); h.setAttribute('normal', g.attributes.normal); h.setAttribute('position1', g.morphAttributes.position[0]); h.setAttribute('normal1', g.morphAttributes.normal[0]); h.setIndex(inked); const o = new THREE.Mesh(h, hull); o.frustumCulled = false; m.add(o); } return m;
}
/** A tube with a wall. points: [x, y, z, outer radius, wall]. cut(s): the height z over which its front is cut away at s, or nothing. The cut and
 *  the open ends show the wall in `rim`. */
export function vessel(points, { out, inside, rim, cut = null, tint = null, n = 80, round = 40, ends = [true, true], slant = 0 }) {
  const g = new THREE.Group(), c = new THREE.CatmullRomCurve3(points.map((p) => V(p[0], p[1], p[2])), false, 'centripetal'), K = points.length - 1;
  const own = (s, k) => { const u = s * K, i = min(K - 1, u | 0), f = u - i, g = (j) => points[max(0, min(K, j))][k] ?? 0, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
  const spots = Array.from({ length: n + 1 }, (_, i) => i / n), ring = (s) => { const p = c.getPoint(s), T = c.getTangent(s).normalize(), N = V(0, 0, 1).addScaledVector(T, -T.z).normalize(), B = T.clone().cross(N), R = own(s, 3), w = own(s, 4), z = cut?.(s, p, N, R); const open = (r) => (z == null ? 0 : acos(clamp((z - p.z) / (r * N.z), -1, 1))); return { s, p, T, N, B, R, r: R - w, a: open(R), b: open(R - w) }; };
  if (cut) for (const k of ['a', 'b']) for (let i = 0; i < n; i++) { let [lo, hi] = [i / n, (i + 1) / n]; const A = ring(lo)[k] > 0, Z = ring(hi)[k] > 0; if (A === Z) continue; for (let t = 0; t < 30; t++) { const m = (lo + hi) / 2; if (ring(m)[k] > 0 === A) lo = m; else hi = m; } for (let t = 0; t <= 26; t++) spots.push(clamp(A ? lo - 0.05 * (t / 26) ** 2 : hi + 0.05 * (t / 26) ** 2)); }
  const rings = spots.sort((x, y) => x - y).filter((x, i, all) => !i || x - all[i - 1] > 1e-6).map(ring); n = rings.length - 1;
  const long = c.getLength(); rings.forEach((q) => { const u = q.s, way = min(0.5, (3 * q.R) / long); q.move = slant * ((ends[1] ? -step(1 - way, 1, u) : 0) + (ends[0] ? step(way, 0, u) : 0)); }); const at = (q, r, a) => q.p.clone().addScaledVector(q.N, r * cos(a)).addScaledVector(q.B, r * sin(a)).addScaledVector(q.T, q.move * r * (1 + cos(a)));
  const surface = (r, open, flip, mat, o) => { const P = [], tri = [], W = round + 1; for (const q of rings) for (let j = 0; j <= round; j++) { const a = q[open] + (j / round) * (2 * PI - 2 * q[open]); P.push(...at(q, q[r], a).toArray()); } for (let i = 0; i < n; i++) for (let j = 0; j < round; j++) { const a = i * W + j, b = a + 1, d = a + W, e = d + 1; tri.push(...(flip ? [a, b, d, b, e, d] : [a, d, b, b, d, e])); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(tri); if (o?.tint) { const K = []; for (const q of rings) { const k = o.tint(q.s); for (let j = 0; j <= round; j++) K.push(k.r, k.g, k.b); } G.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); } const m = solid(G, mat, { crease: 3, line: RIM, ...o }); g.add(m); return m; };
  surface('R', 'a', true, out); surface('r', 'b', false, inside, { line: null, tint });
  const flat = (P, tri) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(tri); G.computeVertexNormals(); const m = new THREE.Mesh(G, rim); m.receiveShadow = true; g.add(m); };
  if (cut) for (const side of [1, -1]) { const P = [], tri = [], o = [], l = []; rings.forEach((q, i) => { if (q.a <= 0 && !(rings[i + 1]?.a > 0 || rings[i - 1]?.a > 0)) return; const x = at(q, q.R, side * q.a), y = q.b > 0 || q.a <= 0 ? at(q, q.r, side * q.b) : at(q, q.R * cos(q.a), 0); if (q.a <= 0) y.copy(x); P.push(...x.toArray(), ...y.toArray()); o.push(x); if (q.b > 0) l.push(y); else if (l.length && rings[i - 1].b > 0) l.push(at(q, q.r, 0)); const k = P.length / 3; if (k > 2) tri.push(k - 4, k - 3, k - 2, k - 3, k - 1, k - 2); }); if (P.length > 6) { flat(P, tri); const foot = rings[0].b > 0 ? chain([o[0], l[0]]) : []; g.add(lines([...chain(o), ...chain(l), ...foot], stroke(1.25))); } }
  for (const [k, q] of [[0, rings[0]], [1, rings[n]]]) if (ends[k]) { const P = [], tri = [], o = [], l = []; for (let j = 0; j <= round; j++) { const x = at(q, q.R, q.a + (j / round) * (2 * PI - 2 * q.a)), y = at(q, q.r, q.b + (j / round) * (2 * PI - 2 * q.b)); P.push(...x.toArray(), ...y.toArray()); o.push(x); l.push(y); if (j) { const m = 2 * j; tri.push(m - 2, m - 1, m, m - 1, m + 1, m); } } flat(P, tri); g.add(lines([...chain(o), ...chain(l)], stroke(1.25))); }
  g.userData = { curve: c, rings }; return g;
}
/** A ring round a doorway, cut through: half a circle behind the cut, with its two cut ends. */
export function band(at, r, mat, face) { const p = Array.from({ length: 41 }, (_, i) => at((i / 40) * PI)), g = new THREE.Group(); g.add(solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 48, r, 10, false), mat, { line: THIN, crease: 3 })); for (const q of [p[0], p[40]]) { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 24), face); d.position.set(q.x, q.y, 0.004); g.add(d); } return g; }
/** A small vessel that lies on the skin and moves with it: where(x, y) gives a point's place on the back, down(x, y) where that place goes. */
export function twig(points, r, mat, where) { const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0)), false, 'centripetal'), n = 70, k = 10, on = (t) => { const P = []; for (let i = 0; i <= n; i++) { const q = c.getPoint(i / n); P.push(V(...where(q.x, q.y, t))); } for (let s = 0; s < 3; s++) for (let i = 1; i < n; i++) P[i].z = (P[i - 1].z + 2 * P[i].z + P[i + 1].z) / 4; return P; };
  const make = (P) => { const pos = [], nor = []; for (let i = 0; i <= n; i++) { const R = r * (1 - 0.92 * (i / n) ** 1.6) * min(1, 0.1 + 1.2 * Math.sqrt((i / n) * 12)), T = P[min(n, i + 1)].clone().sub(P[max(0, i - 1)]).normalize(), X = V(0, 0, 1).addScaledVector(T, -T.z).normalize(), Y = T.clone().cross(X); for (let j = 0; j < k; j++) { const a = (j / k) * 2 * PI, d = X.clone().multiplyScalar(cos(a)).addScaledVector(Y, sin(a)); nor.push(...d.toArray()); pos.push(...P[i].clone().addScaledVector(d, R).toArray()); } } return [pos, nor]; };
  const [pos, nor] = make(on(0)), [pos1, nor1] = make(on(1)), tri = []; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); tri.push(a, b, a + k, b, b + k, a + k); } return moving({ pos, nor, pos1, nor1, col: pos.map(() => 1), tri }, mat, { hull: NEAR }); }
/** A thin flap: at(u, v, t) is a point of its middle sheet, u along the edge it is held by, v from there to its free edge. */
export class Flap {
  constructor(at, mat, { nu = 26, nv = 16, thick = 0.11, foot = false, taper = false } = {}) {
    Object.assign(this, { at, nu, nv, thick, taper }); const W = nu + 1, M = W * (nv + 1), tri = []; this.M = M;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; tri.push(a, b, c, b, d, c, M + a, M + c, M + b, M + b, M + c, M + d); }
    const rim = [...Array(nu).fill(0).map((_, i) => [i + 1, i]), ...Array(nu).fill(0).map((_, i) => [nv * W + i, nv * W + i + 1]), ...Array(nv).fill(0).map((_, j) => [j * W, (j + 1) * W]), ...Array(nv).fill(0).map((_, j) => [(j + 1) * W + nu, j * W + nu])]; for (const [a, b] of rim) tri.push(a, b, M + a, b, M + b, M + a);
    this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * M * 3), 3)); this.g.setIndex(tri); this.mesh = new THREE.Mesh(this.g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.line = new THREE.Mesh(this.g, LEAF); this.line.frustumCulled = false; this.mesh.add(this.line);
    if (foot) { this.foot = lines(new Array(6 * nu).fill(0), stroke(1.3, INK, 0.0022)); this.mesh.add(this.foot); }
  }
  set(t) {
    const { nu, nv, at, M, thick } = this, W = nu + 1, P = [], n = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), out = this.g.attributes.position.array; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(at(i / nu, j / nv, t));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = j * W + i; a.subVectors(P[j * W + min(nu, i + 1)], P[j * W + max(0, i - 1)]); b.subVectors(P[min(nv, j + 1) * W + i], P[max(0, j - 1) * W + i]); n.crossVectors(a, b); if (n.lengthSq() < 1e-12) n.set(0, 0, 1); n.normalize().multiplyScalar((thick / 2) * (1 - 0.35 * (j / nv)) * (this.taper ? 0.12 + 0.88 * min(1, 4 * min(i, nu - i) / nu) : 1)); const p = P[q]; out[3 * q] = p.x + n.x; out[3 * q + 1] = p.y + n.y; out[3 * q + 2] = p.z + n.z; out[3 * (M + q)] = p.x - n.x; out[3 * (M + q) + 1] = p.y - n.y; out[3 * (M + q) + 2] = p.z - n.z; }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); this.foot?.userData.set(chain(P.slice(0, W)));
  }
}
/** A string from a to b that hangs through a little; it can be set anew. */
export function cord(mat, r = 0.035) {
  const n = 10, k = 7, g = new THREE.BufferGeometry(), tri = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * k * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * k * 3), 3)); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); tri.push(a, b, a + k, b, b + k, a + k); } g.setIndex(tri);
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = true; const l = new THREE.Mesh(g, HAIR); l.frustumCulled = false; m.add(l);
  m.userData.set = (a, b, slack) => { const P = g.attributes.position.array, N = g.attributes.normal.array, T = b.clone().sub(a).normalize(), X = V(0, 0, 1).cross(T).normalize(), Y = T.clone().cross(X); for (let i = 0; i <= n; i++) { const s = i / n, p = a.clone().lerp(b, s).add(slack.clone().multiplyScalar(4 * s * (1 - s))); for (let j = 0; j < k; j++) { const q = (j / k) * 2 * PI, d = X.clone().multiplyScalar(cos(q)).addScaledVector(Y, sin(q)), o = 3 * (i * k + j); N[o] = d.x; N[o + 1] = d.y; N[o + 2] = d.z; P[o] = p.x + d.x * r; P[o + 1] = p.y + d.y * r; P[o + 2] = p.z + d.z * r; } } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
  return m;
}
/** An arrow along a line: a round shaft that starts thin, and a head. */
export function bent(points, mat, { r = 0.13, head = 0.32, long = 0.6 } = {}) {
  const c = new THREE.CatmullRomCurve3(points, false, 'centripetal'), L = c.getLength(), n = 64, k = 20, P = [], tri = [], tail = 1 - long / L; const prof = Array.from({ length: n + 1 }, (_, i) => { const s = (i / n) * tail; return [s, r * (0.35 + 0.65 * step(0, 0.35, s))]; }); prof.unshift([0, 1e-3]); prof.push([tail, head], [tail + (0.06 / L), head]); for (let i = 1; i <= 8; i++) prof.push([tail + 0.06 / L + ((1 - tail - 0.06 / L) * i) / 8, head * (1 - i / 8) + 0.004]);
  for (const [s, R] of prof) { const u = min(1, s), p = c.getPointAt(u), T = c.getTangentAt(u), X = V(0, 0, 1).addScaledVector(T, -T.z).normalize(), Y = T.clone().cross(X); for (let j = 0; j < k; j++) { const a = (j / k) * 2 * PI; P.push(...p.clone().addScaledVector(X, R * cos(a)).addScaledVector(Y, R * sin(a)).toArray()); } }
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); tri.push(a, b, a + k, b, b + k, a + k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(tri); return solid(g, mat, { crease: 0.7, line: RIM });
}

/** A finger of muscle: a cone along points [x, y, z, radius], its foot in the wall and the last point its round tip. Its colour goes from the
 *  wall's at the foot to its own; to(x, y, z) is where each point goes in the squeeze. */
export function finger(points, wall, own, mat, to) {
  { const [a, b] = points, d = V(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize().multiplyScalar(a[3]); points = [[a[0] + d.x, a[1] + d.y, a[2] + d.z, a[3]], ...points]; } // both ends are round
  const c = new THREE.CatmullRomCurve3(points.map((p) => V(p[0], p[1], p[2])), false, 'centripetal'), n = 52, k = 28, K = points.length - 1, rad = (s) => { const u = s * K, i = min(K - 1, u | 0), f = step(0, 1, u - i); return points[i][3] * (1 - f) + points[i + 1][3] * f; };
  const make = (map) => { const pos = []; const mid = Array.from({ length: n + 1 }, (_, i) => map(c.getPoint(i / n))); for (let i = 0; i <= n; i++) { const s = i / n, L = c.getLength(), end = s > 0.5, cap = points[end ? K : 0][3], left = L * (end ? 1 - s : s), R = rad(s) * (left < cap ? Math.sqrt(max(0, 1 - (1 - left / cap) ** 2)) : 1) + 1e-3, T = mid[min(n, i + 1)].clone().sub(mid[max(0, i - 1)]).normalize(), X = V(0, 0, 1).addScaledVector(T, -T.z).normalize(), Y = T.clone().cross(X); for (let j = 0; j < k; j++) { const a = (j / k) * 2 * PI, lump = 1 + 0.07 * cos(3 * a + 1.1 + 2.2 * s) * (1 - 0.5 * s); pos.push(...mid[i].clone().addScaledVector(X, R * lump * cos(a)).addScaledVector(Y, R * lump * sin(a)).toArray()); } } return pos; };
  const tri = []; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); tri.push(a, b, a + k, b, b + k, a + k); }
  const pos = make((p) => p), pos1 = make((p) => V(...to(p.x, p.y, p.z))), nor = (P) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(tri); g.computeVertexNormals(); return g.attributes.normal.array; };
  const col = [], w = new THREE.Color(wall), o = new THREE.Color(own), q = new THREE.Color(); for (let i = 0; i <= n; i++) { q.copy(w).lerp(o, step(0.2, 0.62, i / n)); for (let j = 0; j < k; j++) col.push(q.r, q.g, q.b); }
  const m = moving({ pos, nor: nor(pos), pos1, nor1: nor(pos1), col, tri }, mat, { hull: NEAR }), grain = [], grain1 = []; // two short lines along its front, as the fibres in the cut
  for (const [j, a, b] of [[1, 0.4, 0.8], [k - 3, 0.5, 0.88]]) for (let i = Math.round(a * n); i < Math.round(b * n); i++) for (const [P, G] of [[pos, grain], [pos1, grain1]]) for (const e of [i, i + 1]) G.push(...P.slice(3 * (e * k + j), 3 * (e * k + j) + 3));
  m.add(lines(grain, stroke(0.9, '#c98573', 0.0008), grain1)); return m;
}
