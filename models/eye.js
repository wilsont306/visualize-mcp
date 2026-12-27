// An eye, cut in half from top to bottom, seen a little from its front so that one looks into the hollow half. Light comes from the left.
// Below it the ring of muscle with the lens, seen from the front. Its moments are the steps of the picture: 0 set for far, 1 a pencil comes near,
// 2 the ring gets narrower and the lens thicker, 3 light from the pencil's foot makes the picture, 4 the signal leaves, 5 set for far again.
// Everything goes round the x axis; the cut is the plane z = 0, and the half with z below 0 is there.
import { THREE, V, INK, paint } from './kit/kit.js';
import { step, clamp } from './kit/field.js';
import { squeeze, moving, lines, stroke, chain, bent, HULL, NEAR } from './kit/parts.js';
const { PI, sin, cos, hypot, atan2, max, min, sqrt, abs, exp, round } = Math;
const YAW = -0.55, PITCH = 0.2;
const rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t));
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
let seed = 11; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---- the measures. The ball's radius is 5; the front part is a quarter larger than it would be beside such a ball
const BALL = 5, IN_WHITE = 4.6, IN_CHOROID = 4.38, IN_CELLS = 4.18, IN_RETINA = 3.95;
const CLEAR = { x: -1.24, r: 4.1, inner: 3.8 }, EDGE = 3.1; // the cornea: a ball of its own, up to this height
const PUPIL = 1.1, HEAD = -0.385; // where the nerve leaves, as an angle from the axis at the back
const PIT = V(3.95, 0, -0.2);
const NECK = 0.42; // how thick the nerve's core is where it goes through the wall
const round3 = (x, r, a) => V(x, r * cos(a), -r * sin(a)); // round the axis: a from 0, up in the cut, to PI, down in the cut

// ---- how things are made
const flesh = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5, ...o });
const flat = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.78, envMapIntensity: 0.5 });
const FLESH = flesh(), DULL = flesh({ roughness: 0.75, clearcoat: 0 }), WET = flesh({ roughness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.2, envMapIntensity: 0.75 });
function normals(pos, tri) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(tri); g.computeVertexNormals(); return g.attributes.normal.array; }
const as = (id, o) => { o.userData.id = id; return o; };
/** A thin sheet: at(u, v) and, where it moves, to(u, v). out: a point it looks away from, or a function that gives which way it looks. */
function sheet(nu, nv, at, { to = null, colour = null, mat = FLESH, closed = false, looks, line = null, us = null, vs = null, map = (p) => p } = {}) {
  const U = us ?? range(nu + 1, (i) => i / nu), W = vs ?? range(nv + 1, (i) => i / nv), pos = [], pos1 = [], col = [], tri = [], n = W.length, white = rgb('#ffffff');
  for (const u of U) for (const v of W) { const p = at(u, v); (colour ? colour(u, v, p) : white).toArray(col, col.length); pos.push(...map(p.clone()).toArray()); if (to) pos1.push(...map(to(u, v)).toArray()); }
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; tri.push(a, b, c, b, d, c); }
  let nor = normals(pos, tri); const k = (U.length >> 1) * n + (n >> 1), want = looks(U[U.length >> 1], W[n >> 1]), m0 = map(V(0, 0, 0)), w = map(want.clone()).sub(m0);
  if (nor[3 * k] * w.x + nor[3 * k + 1] * w.y + nor[3 * k + 2] * w.z < 0) { for (let i = 0; i < tri.length; i += 3) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]]; nor = normals(pos, tri); }
  const nor1 = to ? normals(pos1, tri) : nor;
  if (closed) for (const N of new Set([nor, nor1])) for (let i = 0; i < U.length; i++) { const a = 3 * i * n, b = a + 3 * (n - 1); for (let q = 0; q < 3; q++) N[a + q] = N[b + q] = (N[a + q] + N[b + q]) / 2; }
  return moving({ pos, nor, pos1: to ? pos1 : pos, nor1, col, tri }, mat, { line: Boolean(line), hull: line ?? HULL });
}
/** A flat face in the cut between two lines of as many points. */
function between(a, b, mat, { a1 = a, b1 = b, colour = null, z = 0 } = {}) {
  const put = (A, B) => A.flatMap((p, i) => [p[0], p[1], z, B[i][0], B[i][1], z]), pos = put(a, b), pos1 = put(a1, b1), tri = [], col = [];
  for (let i = 0; i < a.length - 1; i++) { const [p, q, s] = [2 * i, 2 * i + 1, 2 * i + 2], [A, B, C] = [a[i], b[i], a[i + 1]], w = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); tri.push(...(w > 0 ? [p, q, s, q, q + 2, s] : [p, s, q, q, s, q + 2])); }
  for (let i = 0; i < a.length; i++) (colour ? colour(i / (a.length - 1)) : [rgb('#fff'), rgb('#fff')]).forEach((c) => c.toArray(col, col.length));
  const nor = pos.map((_, i) => (i % 3 === 2 ? 1 : 0)); return moving({ pos, nor, pos1, nor1: nor, col, tri }, mat, { line: false });
}
/** A flat face in the cut inside a closed line. */
function inside(a, mat, a1 = a) {
  const tri = THREE.ShapeUtils.triangulateShape(a.map(([x, y]) => new THREE.Vector2(x, y)), []).flat(), put = (A) => A.flatMap(([x, y]) => [x, y, 0]);
  for (let i = 0; i < tri.length; i += 3) { const [p, q, r] = [a[tri[i]], a[tri[i + 1]], a[tri[i + 2]]]; if ((q[0] - p[0]) * (r[1] - p[1]) < (q[1] - p[1]) * (r[0] - p[0])) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]]; }
  const nor = put(a).map((_, i) => (i % 3 === 2 ? 1 : 0)); return moving({ pos: put(a), nor, pos1: put(a1), nor1: nor, col: nor.map(() => 1), tri }, mat, { line: false });
}
const flatLine = (a, closed = false) => chain(a.map(([x, y]) => V(x, y, 0.001)), closed);
/** Ink along lines in the cut: [line, where it goes, closed]. */
const drawn = (list, mat = stroke(1.25)) => lines(list.flatMap(([a, , c]) => flatLine(a, c)), mat, list.flatMap(([a, b, c]) => flatLine(b ?? a, c)));
const down = (line) => line.map(([x, y]) => [x, -y]); // the same below the axis
const spline = (pts, n) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), false, 'centripetal'); return range(n + 1, (i) => c.getPoint(i / n)).map((p) => [p.x, p.y]); };
/** A round thread or vessel along points, r(s) thick, with k sides. */
function threadAt(P, r, k, up = V(0, 0, 1)) {
  const pos = [], nor = [], n = P.length - 1; let X = null;
  for (let i = 0; i <= n; i++) { const T = P[min(n, i + 1)].clone().sub(P[max(0, i - 1)]).normalize(); X = (X ?? (abs(T.dot(up)) > 0.9 ? V(0, 1, 0) : up).clone()).addScaledVector(T, -(X ?? (abs(T.dot(up)) > 0.9 ? V(0, 1, 0) : up)).dot(T)).normalize(); const Y = T.clone().cross(X), R = typeof r === 'function' ? r(i / n) : r; for (let j = 0; j < k; j++) { const a = (j / k) * 2 * PI, d = X.clone().multiplyScalar(cos(a)).addScaledVector(Y, sin(a)); nor.push(...d.toArray()); pos.push(...P[i].clone().addScaledVector(d, R).toArray()); } }
  const tri = []; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); tri.push(a, b, a + k, b, b + k, a + k); } return { pos, nor, tri };
}
/** Several of those as one piece. */
function together(list, mat, { line = null, colours = null } = {}) {
  const pos = [], nor = [], pos1 = [], nor1 = [], col = [], tri = []; list.forEach(([a, b = a], i) => { const o = pos.length / 3; pos.push(...a.pos); nor.push(...a.nor); pos1.push(...b.pos); nor1.push(...b.nor); tri.push(...a.tri.map((v) => v + o)); const c = rgb(colours?.[i] ?? '#ffffff'); for (let q = 0; q < a.pos.length; q += 3) col.push(c.r, c.g, c.b); });
  return moving({ pos, nor, pos1, nor1, col, tri }, mat, { line: Boolean(line), hull: line ?? HULL });
}

// ---- the parts that move when the ring gets narrower: each as it is for far (k = 0) and for near (k = 1)
const LENS = [{ x: -2.55, h: 2.05, front: 0.85, back: 1.08 }, { x: -2.6, h: 1.78, front: 1.38, back: 1.34 }];
/** The lens's outline: s from 0 at its front to 1 at its rim to 2 at its back; part: how far in, 1 is its skin. */
const lensAt = (k, s, part = 1) => { const L = LENS[k], a = s * PI / 2, c = cos(a); return [L.x - part * (c > 0 ? L.front : L.back) * c * (1 + 0.1 * sin(a) ** 2), part * L.h * sin(a) ** 0.92]; };
const RING = [[[-3.42, 3.07], [-3.22, 2.98], [-2.98, 2.9], [-2.7, 2.88], [-2.42, 3.02], [-2.1, 3.36], [-1.72, 3.82], [-1.38, 4.08], [-1.05, 4.24]], [[-3.42, 3.07], [-3.32, 2.82], [-3.12, 2.52], [-2.82, 2.42], [-2.5, 2.6], [-2.16, 3.1], [-1.76, 3.74], [-1.38, 4.08], [-1.05, 4.24]]];
const CREST = RING.map((r) => spline(r, 24)); const crest = (k, u) => { const f = clamp(u) * 24, i = min(23, f | 0), [a, b] = [CREST[k][i], CREST[k][i + 1]]; return [a[0] + (b[0] - a[0]) * (f - i), a[1] + (b[1] - a[1]) * (f - i)]; };
const FOLD = (u) => 0.34 * step(0.08, 0.3, u) * (1 - step(0.5, 0.86, u)); // how deep the valleys between the folds of the ring are
const ringAt = (k, u, a, folds) => { const [x, r] = crest(k, u), w = (0.5 - 0.5 * cos(a * folds)) ** 1.5; return round3(x + 0.35 * FOLD(u) * w, r + FOLD(u) * w, a); };

/** The ring of muscle, the threads and the lens, from angle 0 to `turn`, with so many folds to a half turn. */
function frontParts(add, { turn, folds, map = (p) => p, ids, whole, sets, thick, fine }) {
  const wet = paint('#c9cdf6', { rough: 0.16, coat: 1 }), out = (u, a) => round3(0, -1, a * turn), red = rgb('#c9574c'), hi = rgb('#ef9a8a'), deep = rgb('#8c2f2b'), dark = rgb('#6f3027'), half = turn / PI;
  add(ids.muscle, sheet(0, round(folds * half * fine), (u, a) => ringAt(0, u, a * turn, folds), { us: range(21, (i) => i / 20), to: (u, a) => ringAt(1, u, a * turn, folds), looks: out, map, closed: whole, mat: FLESH, line: whole ? HULL : null,
    colour: (u, a) => { const w = 0.5 - 0.5 * cos(a * turn * folds); return red.clone().lerp(hi, step(0.05, 0.3, u) * (1 - step(0.55, 0.75, u)) * (1 - w)).lerp(deep, 0.75 * w * min(1, FOLD(u) * 4)).lerp(dark, 0.55 * step(0.62, 0.8, u)); } }));
  // the threads: from the valleys between the folds to the lens, some to its front, some to its rim, some to its back
  const threads = [], from = sets === 3 ? [[0.3, 0.72], [0.42, 1.0], [0.6, 1.3]] : [[0.26, 0.74], [0.42, 0.98]], valleys = round(folds * half);
  for (let i = 0; i < valleys; i++) for (const [n, [u, s]] of from.entries()) {
    const a = ((i + 0.5 + (n - 1) * 0.16) / folds) * PI, line = (k) => { const A = ringAt(k, u, a, folds), [x, r] = lensAt(k, s), B = round3(x, r - 0.03, a), side = V(0, -sin(a), -cos(a)); return range(10, (j) => { const q = j / 9, wave = k * sin(q * PI * 3) * (0.35 + sin(q * PI)) * 0.085; return map(A.clone().lerp(B, q).addScaledVector(side, wave).add(V(k * 0.5 * wave, 0, 0))); }); };
    threads.push([0, 1].map((k) => threadAt(line(k), thick, 3)));
  }
  const cream = paint('#fdf3d8', { rough: 0.6, coat: 0 }); cream.emissive = rgb('#fdf3d8'); cream.emissiveIntensity = 0.22; for (let i = 0; i < threads.length; i += 3) add(ids.fibres, together(threads.slice(i, i + 3), cream));
  const lens = (k) => (s, a) => { const [x, r] = lensAt(k, s * 2); return round3(x, max(r, 1e-3), a * turn); };
  add(ids.lens, sheet(34, whole ? 56 : 44, lens(0), { to: lens(1), looks: (s, a) => round3(s < 0.5 ? -0.1 : 0.1, 1, a * turn), map, closed: whole, mat: wet, line: whole ? NEAR : HULL }));
}

// ---- the inner face of the retina: a bowl with a small pit in it
const BOWL_END = 1.86; // how far round to the front it reaches, from the back
const bowl = (th, a, lift = 0) => { const d = round3(cos(th), sin(th), a), p = d.clone().multiplyScalar(IN_RETINA), far = p.distanceTo(PIT); return d.multiplyScalar(IN_RETINA - lift + 0.17 * exp(-((far / 0.3) ** 2)) - 0.035 * exp(-(((far - 0.62) / 0.2) ** 2))); };
const toBowl = (p, lift = 0) => { const q = p.clone().normalize(); return bowl(atan2(hypot(q.y, q.z), q.x), atan2(-q.z, q.y), lift); };
const headAt = V(cos(HEAD), sin(HEAD), 0), across = V(-sin(HEAD), cos(HEAD), 0);
const nerveAt = (s) => headAt.clone().multiplyScalar(s).addScaledVector(across, 0.02 * max(0, s - 5) ** 2); // along the nerve, from the middle of the ball
const core = (s) => NECK + 0.2 * step(4.7, 5.7, s);

/** The vessels on the retina: from the head of the nerve, forking again and again, and round the pit. */
function vessels() {
  const red = [], dark = [], away = (p, q) => p.distanceTo(q);
  const grow = (list, p, way, r, long, bend, depth) => {
    const line = [p.clone()], ds = 0.16; let at = p.clone(), dir = way.clone(), gone = 0; const forks = []; let next = 0.75 + 0.5 * chance(), side = chance() < 0.5 ? 1 : -1;
    while (gone < long) {
      const N = at.clone().normalize(); dir.addScaledVector(N, -dir.dot(N)).normalize(); const S = N.clone().cross(dir); let turn = bend + 0.35 * sin(gone * 3.1 + r * 90);
      const off = at.clone().sub(PIT); if (off.length() < 1.15) turn += Math.sign(S.dot(off)) * (1.15 - off.length()) * 3.2;
      dir.addScaledVector(S, turn * ds).normalize(); at = toBowl(at.clone().addScaledVector(dir, ds), 0.03); const th = atan2(hypot(at.y, at.z), at.x); if (at.z > -0.07 || th > BOWL_END - 0.16 || away(at, PIT) < 0.62) break;
      gone += ds; line.push(at.clone()); if (gone > next && depth) { forks.push([at.clone(), dir.clone().applyAxisAngle(N, side * (0.55 + 0.3 * chance())), r * (0.72 - 0.35 * gone / long), (long - gone) * 0.72, side * 0.12]); side = -side; next = gone + 0.6 + 0.6 * chance(); }
    }
    if (line.length > 3) list.push(threadAt(line, (s) => r * (1 - 0.55 * s) * (s > 0.999 ? 0.3 : 1), depth > 1 ? 7 : 5, V(0.3, 0.5, 0.8))); for (const [a, b, c, d, e] of forks) if (c > 0.018) grow(list, a, b, c, d, e, depth - 1);
  };
  const start = toBowl(headAt.clone().add(V(0, 0, -0.03)), 0.09), dir = (up, in_) => across.clone().multiplyScalar(up).add(V(0, 0, -in_));
  for (const [list, r, o] of [[red, 0.062, 0], [dark, 0.078, 0.12]]) { grow(list, start.clone().add(V(0, 0.05 - o, -0.06)), dir(0.45 - o, 1), r, 7.6, 0.3 + o * 0.6, 3); grow(list, start.clone().add(V(0, -0.05 - o, -0.05)), dir(-0.85 - o, 0.75), r, 6.8, -0.12 - o * 0.7, 3); grow(list, start.clone().add(V(0, -o, -0.08)), dir(-0.2 - o, 1), r * 0.8, 6, -0.02 + o * 0.5, 2); }
  return { red, dark };
}

/** The pencil: a six-sided stick with its point up, foot at 0. where(p) puts a point into the model. */
const PENCIL = { r: 0.3, wood: 1.85, lead: 2.42, top: 2.62 };

export function make() {
  const model = new THREE.Group(), add = (id, ...things) => { for (const o of things) model.add(as(id, o)); };
  const arc = (R, from, to, n = 80) => range(n + 1, (i) => { const a = from + (to - from) * i / n; return [R * cos(a), R * sin(a)]; });
  const ORA = PI / 2 + 0.24; // where the layers inside end and the ring of muscle begins, in the cut

  // ---- the white skin and the clear window in it
  const limb = PI - atan2(EDGE, sqrt(BALL ** 2 - EDGE ** 2)), LIMB = limb + 0.004, white = rgb('#fbfaf6'), rosy = rgb('#f3ddd4');
  add('sclera', sheet(46, 56, (u, v) => round3(BALL * cos(u * LIMB), BALL * sin(u * LIMB) + 1e-3, v * PI), { looks: (u, v) => round3(cos(u * LIMB), sin(u * LIMB), v * PI), mat: FLESH, line: HULL, colour: (u) => white.clone().lerp(rosy, 0.5 * step(0.8, 1, u)) }));
  add('sclera', sheet(20, 48, (u, v) => { const a = ORA - 0.3 + u * (limb + 0.02 - ORA + 0.3); return round3(IN_WHITE * cos(a), IN_WHITE * sin(a), v * PI); }, { looks: (u, v) => round3(0.5, -1, v * PI), mat: DULL, colour: () => rgb('#e9d8d0') }));
  const nearHead = (R, side, w = NECK) => HEAD + side * Math.asin(w / R), cutWhite = flat('#fdfbf6'), limbIn = PI - Math.asin(3.02 / IN_WHITE);
  const clearAt = (R, th) => [CLEAR.x - R * cos(th), R * sin(th)], outEdge = Math.asin(EDGE / CLEAR.r), inEdge = Math.asin(2.97 / CLEAR.inner);
  const whites = [[arc(BALL, nearHead(BALL, 1), limb, 100), arc(IN_WHITE, nearHead(IN_WHITE, 1), limbIn, 100)], [arc(BALL, nearHead(BALL, -1), -limb, 100), arc(IN_WHITE, nearHead(IN_WHITE, -1), -limbIn, 100)]];
  const clear = flesh({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 0.9 }), sky = rgb('#bcd8f5'), pale = rgb('#dcecfb');
  add('cornea', sheet(24, 52, (u, v) => { const [x, r] = clearAt(CLEAR.r, u * outEdge); return round3(x, r + 1e-3, v * PI); }, { looks: (u, v) => round3(-1, u, v * PI), mat: clear, line: HULL, colour: (u) => sky.clone().lerp(white, 0.75 * step(0.88, 1, u)) }));
  add('cornea', sheet(24, 52, (u, v) => { const [x, r] = clearAt(CLEAR.inner, u * inEdge); return round3(x, r + 1e-3, v * PI); }, { looks: (u, v) => round3(1, -u, v * PI), mat: clear, colour: (u) => pale.clone().lerp(white, 0.6 * step(0.86, 1, u)) }));
  const cOut = range(61, (i) => clearAt(CLEAR.r, (i / 30 - 1) * outEdge)), cIn = range(61, (i) => clearAt(CLEAR.inner, (i / 30 - 1) * inEdge)); add('cornea', between(cOut, cIn, flat('#e2f0fd')));
  model.add(drawn([[cOut], [cIn], [[cOut[0], cIn[0]]], [[cOut[60], cIn[60]]]]), drawn([range(61, (i) => clearAt(4.03, (i / 30 - 1) * outEdge * 0.99)), range(61, (i) => clearAt(3.87, (i / 30 - 1) * inEdge * 1.01))].map((l) => [l]), stroke(0.7, '#8fb4dc')));
  for (const [a, b] of whites) add('sclera', between(a, b, cutWhite)); model.add(drawn(whites.flatMap(([a, b]) => [[a], [b]])));
  // long pale fibres in the tough skin
  model.add(drawn(range(70, (i) => { const s = i % 2 ? 1 : -1, a = s * (0.55 + 1.85 * chance()), R = 4.68 + 0.25 * chance(); return [arc(R, a, a + 0.05 + 0.1 * chance(), 4)]; }), stroke(0.8, '#d9d0c4', 0.0006)));

  // ---- the layers inside: the skin full of vessels, the cells that feel light, the rest of the retina
  const layer = (R0, R1, side, end = ORA, w = NECK, pit = false) => { const a = nearHead(R0, side, w), b = nearHead(R1, side, w), n = 110; return [arc(R0, a, side * end, n), range(n + 1, (i) => { const th = b + (side * end - b) * i / n; if (!pit) return [R1 * cos(th), R1 * sin(th)]; const p = bowl(abs(th), th < 0 ? PI : 0); return [p.x, p.y]; })]; };
  const inked = [];
  for (const side of [1, -1]) {
    const [c0, c1] = layer(IN_WHITE, IN_CHOROID, side, ORA + 0.1), [s0, s1] = layer(IN_CHOROID, IN_CELLS, side), [r0, r1] = layer(IN_CELLS, IN_RETINA, side, ORA, NECK, true);
    add('choroid', between(c0, c1, flat('#ea8278'))); add('cells', between(s0, s1, flat('#ddd5f8'))); add('retina', between(r0, r1, flat('#fde6c4'))); inked.push([c1], [s1], [r1], [[s0.at(-1), s1.at(-1)]], [[r0.at(-1), r1.at(-1)]]);
    // small vessels in the choroid, cut across and along
    const holes = []; for (let i = 0; i < 60; i++) { const a = nearHead(4.5, side, 0.55) + side * 0.03 + (side * ORA - nearHead(4.5, side, 0.55)) * (i + 0.5 * chance()) / 60, l = 0.012 + 0.02 * (i % 3); holes.push([arc(4.45 + 0.09 * chance(), a, a + side * l, 3)]); } model.add(drawn(holes, stroke(1.3, '#bf4a43', 0.0008)));
    // rods, thin, and cones, pointed: they stand with their feet to the choroid
    const n = 116, a0 = nearHead(IN_CELLS, side) + side * 0.012, pegs = []; for (let i = 0; i < n; i++) { const a = a0 + (side * (ORA - 0.015) - a0) * i / (n - 1), cone = i % 4 === 2 || abs(a) < 0.09, w = cone ? 0.0062 : 0.0034, at = (R, d) => [R * cos(a + d), R * sin(a + d)]; pegs.push({ cone, p: cone ? [at(4.2, -w), at(4.2, w), at(4.33, 0.0014), at(4.33, -0.0014)] : [at(4.2, -w), at(4.2, w), at(4.36, w), at(4.36, -w)] }); }
    for (let i = 0; i < n; i += 58) { const pos = [], col = [], tri = [], nor = []; for (const { cone, p } of pegs.slice(i, i + 58)) { const o = pos.length / 3; for (const [x, y] of p) { pos.push(x, y, 0.004); nor.push(0, 0, 1); rgb(cone ? '#4f3fa6' : '#7f6ed0').toArray(col, col.length); } tri.push(o, o + 1, o + 2, o, o + 2, o + 3); } add('cells', moving({ pos, nor, pos1: pos, nor1: nor, col, tri }, flesh({ side: 2, clearcoat: 0, roughness: 0.8 }), { line: false })); }
  }
  model.add(drawn(inked, stroke(1.05)));
  // the bowl: its edge at the front is scalloped
  const orange = rgb('#fbc39a'), warm = rgb('#f2a677'), far = rgb('#e59a78'), macula = rgb('#c4683a'), headTone = rgb('#ffe9cd'), end = (a) => ORA + 0.035 * (cos(a * 34) - 1) * sin(a) ** 0.3;
  const us = [0, 0.012, 0.024, 0.036, 0.05, 0.064, 0.08, 0.1, 0.12, 0.145, 0.17, 0.2, 0.235, 0.27, 0.31, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.94, 0.97, 0.99, 1];
  add('retina', sheet(0, 170, (u, v) => bowl(max(1e-3, u) * end(v * PI), v * PI), { us, looks: (u, v) => round3(-cos(u * ORA), -sin(u * ORA), v * PI), mat: flesh({ emissive: rgb('#ffffff'), emissiveIntensity: 0.08 }), colour: (u, v, p) => { const d = p.distanceTo(PIT), h = p.distanceTo(headAt.clone().multiplyScalar(IN_RETINA)); return orange.clone().lerp(warm, 0.75 * step(0.3, 0.75, u)).lerp(far, 0.7 * step(0.75, 1, u)).lerp(macula, 0.75 * exp(-((d / 0.55) ** 2))).lerp(headTone, 0.5 * step(0.95, 0.4, h)); } }));
  add('retina', sheet(1, 170, (u, v) => bowl(end(v * PI), v * PI).multiplyScalar(1 + u * 0.1), { looks: (u, v) => V(-1, 0, 0), mat: DULL, colour: () => rgb('#f7c493') })); // its edge has a thickness

  add('choroid', sheet(4, 60, (u, v) => { const a = ORA - 0.16 + 0.3 * u; return round3(4.35 * cos(a), 4.35 * sin(a), v * PI); }, { looks: (u, v) => round3(0, -1, v * PI), mat: DULL, colour: () => rgb('#b9564c') })); // between the bowl's edge and the ring
  add('fovea', sheet(6, 30, (u, v) => { const a = v * 2 * PI, q = 0.34 * u; return toBowl(V(PIT.x, q * cos(a), min(-0.003, PIT.z + q * sin(a))), 0.022); }, { looks: () => V(-1, 0, 0), mat: DULL, closed: true, colour: (u) => mixed('#b65a30', '#e08a58', step(0.2, 1, u)) }));

  // ---- the ring of muscle, the threads and the lens, and their faces in the cut
  const FOLDS = 30; frontParts(add, { turn: PI, folds: FOLDS, sets: 3, thick: 0.024, fine: 8, whole: false, ids: { muscle: 'muscle', fibres: 'fibres', lens: 'lens' } });
  const meat = flat('#f8c3b8'), edges = []; for (const flip of [(l) => l, down]) { const outer = arc(IN_WHITE, ORA + 0.1, limbIn, 24), face = (k) => flip([...CREST[k], ...outer]); add('muscle', inside(face(0), meat, face(1))); edges.push([flip(CREST[0]), flip(CREST[1])]);
    // the fibres of the muscle run from its front end backwards
    const grain = []; for (let i = 1; i < 8; i++) { const w = i / 8, run = (k) => flip(range(9, (j) => { const q = 0.06 + 0.8 * j / 8, [x, r] = crest(k, 0.1 + 0.88 * q), a = limbIn + (ORA + 0.1 - limbIn) * q, g = 0.12 + 0.8 * w; return [x + (IN_WHITE * cos(a) - x) * g, r + (IN_WHITE * sin(a) - r) * g]; })); grain.push([run(0), run(1)]); } model.add(drawn(grain, stroke(0.9, '#cf7468', 0.0008))); }
  model.add(drawn(edges));
  const ringOf = (k, part) => range(73, (i) => { const s = i / 18; return s <= 2 ? lensAt(k, s, part) : ((p) => [p[0], -p[1]])(lensAt(k, 4 - s, part)); }), shells = [1, 0.95, 0.72, 0.45].map((p) => [ringOf(0, p), ringOf(1, p)]);
  ['#f2f1ff', '#d2d4f8', '#c0d6f6', '#dcd6fb'].forEach((c, i) => { const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.5, envMapIntensity: 0.55 }), [a, a1] = shells[i]; add('lens', shells[i + 1] ? between(a, shells[i + 1][0], m, { a1, b1: shells[i + 1][1] }) : inside(a.slice(0, 72), m, a1.slice(0, 72))); });
  model.add(drawn([shells[0]]), drawn([shells[2], shells[3]], stroke(0.8, '#7f86c4')));

  // ---- the iris: a disc with a hole, folded like a fine curtain towards it
  const irisX = [(r) => -3.44 - 0.2 * step(3, 1.1, r), (r) => -3.44 - 0.62 * step(3, 1.0, r)], waves = range(7, () => [chance() * 6.28, chance() * 6.28]), IR = (u) => 3.02 - (3.02 - PUPIL) * u;
  const strand = (a, u) => { let v = 0; for (const [i, f] of [31, 47, 74, 101].entries()) v += cos(a * f + waves[i][0] + 1.4 * sin(u * 5 + waves[i][1])) * [0.32, 0.3, 0.22, 0.16][i]; return v; }; // the threads one sees in it
  const relief = (a, u) => 0.045 * strand(a, u) * step(0, 0.12, u) * step(1, 0.93, u) + 0.07 * exp(-(((u - 0.74 - 0.02 * sin(a * 13)) / 0.055) ** 2)) + 0.03 * cos(u * 34) * step(0.55, 0.3, u) - 0.05 * step(0.94, 1, u);
  const irisAt = (k) => (u, v) => { const a = v * PI, r = IR(u); return round3(irisX[k](r) - relief(a, u), r, a); }, back = (k) => (u, v) => round3(irisX[k](IR(u)) + 0.17, IR(u), v * PI), rim = (k) => (u, v) => { const p = irisAt(k)(1, v), q = back(k)(1, v), a = u * PI; return p.clone().lerp(q, (1 - cos(a)) / 2).add(round3(0, -0.07 * sin(a), v * PI)); };
  const brown = rgb('#a56c38'), amber = rgb('#ecb76c'), darkest = rgb('#67401f'), green = rgb('#a39a5a'), inBack = (u, v) => V(-1, 0, 0);
  const irisUs = [0, 0.05, 0.1, 0.17, 0.24, 0.31, 0.38, 0.45, 0.52, 0.59, 0.64, 0.68, 0.71, 0.74, 0.77, 0.81, 0.87, 0.93, 0.97, 1];
  add('iris', sheet(0, 260, irisAt(0), { us: irisUs, to: irisAt(1), looks: inBack, mat: flesh({ roughness: 0.45, clearcoat: 0.45 }), colour: (u, v) => { const s = strand(v * PI, u); return brown.clone().lerp(green, 0.55 * step(0.15, 0.45, u) * (1 - step(0.55, 0.75, u))).lerp(amber, 0.85 * exp(-(((u - 0.8) / 0.13) ** 2))).lerp(amber, clamp(0.45 * s)).lerp(darkest, clamp(-0.6 * s)).lerp(darkest, 0.75 * step(0.14, 0, u) + 0.8 * step(0.93, 1, u)); } }));
  add('iris', sheet(4, 60, rim(0), { to: rim(1), looks: (u, v) => round3(0, -1, v * PI), mat: DULL, line: NEAR, colour: () => darkest }), sheet(8, 60, back(0), { to: back(1), looks: () => V(1, 0, 0), mat: DULL, colour: () => rgb('#5a2c1c') }));
  const irisCut = []; for (const v of [0, 1]) { const f = (k) => [...range(17, (i) => irisAt(k)(i / 16, v)), ...range(5, (i) => rim(k)((i + 1) / 6, v)), ...range(9, (i) => back(k)(1 - i / 8, v))].map((p) => [p.x, p.y]); add('iris', inside(f(0), flat('#dcae78'), f(1))); irisCut.push([f(0), f(1), true]); } model.add(drawn(irisCut));

  // ---- the nerve: a bundle of cords in its sheath, cut along
  const NERVE = [4.93, 7.58], tubeAt = (r) => (u, v) => { const s = NERVE[0] + u * (NERVE[1] - NERVE[0]), a = v * PI; return nerveAt(s).addScaledVector(across, r(s) * cos(a)).add(V(0, 0, -r(s) * sin(a))); }, outer = (s) => core(s) + 0.05 + 0.13 * step(4.9, 5.3, s) + 0.12 * step(5.25, 4.85, s), hollow = (s) => core(s) + 0.02, outN = (sign) => (u, v) => across.clone().multiplyScalar(sign * cos(v * PI)).add(V(0, 0, -sign * sin(v * PI)));
  add('nerve', sheet(26, 26, tubeAt(outer), { looks: outN(1), line: HULL, colour: () => white })); add('nerve', sheet(20, 20, tubeAt(hollow), { looks: outN(-1), mat: DULL, colour: () => rgb('#d99a6a') }));
  const edge = (r, side) => range(31, (i) => tubeAt(r)(i / 30, side > 0 ? 0 : 1)).map((p) => [p.x, p.y]); for (const side of [1, -1]) { const [a, b] = [edge(outer, side), edge(hollow, side)]; add('nerve', between(a, b, cutWhite)); model.add(drawn([[a], [b], [[a.at(-1), b.at(-1)]]])); }
  const cap = range(17, (i) => tubeAt(outer)(1, i / 16)), capIn = range(17, (i) => tubeAt(hollow)(1, i / 16)); { const pos = cap.flatMap((p, i) => [...p.toArray(), ...capIn[i].toArray()]), tri = range(16, (i) => [2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3]).flat(), m = new THREE.MeshPhysicalMaterial({ color: '#fdfbf6', roughness: 0.78, side: 2, envMapIntensity: 0.5 }), nor = pos.map((_, i) => nerveAt(8).sub(nerveAt(7.9)).normalize().toArray()[i % 3]); add('nerve', moving({ pos, nor, pos1: pos, nor1: nor, col: pos.map(() => 1), tri }, m, { line: false })); model.add(lines([...chain(cap), ...chain(capIn)], stroke(1.25))); }
  // farther out the sheath is whole, and the cords come out of its end
  { const S = [6.7, 7.6], R = (u) => outer(S[0] + u * (S[1] - S[0])) + 0.012, on = (u, v, r) => { const a = v * 2 * PI; return nerveAt(S[0] + u * (S[1] - S[0])).addScaledVector(across, r * cos(a)).add(V(0, 0, r * sin(a))); }, away = (sign) => (u, v) => across.clone().multiplyScalar(sign * cos(v * 2 * PI)).add(V(0, 0, sign * sin(v * 2 * PI)));
    const flatRing = (u) => sheet(1, 40, (q, v) => on(u, v, R(u) - 0.16 * q), { looks: () => headAt.clone().multiplyScalar(u ? 1 : -1), closed: true, mat: DULL, colour: () => rgb('#fdf8ee') });
    add('nerve', sheet(4, 40, (u, v) => on(u, v, R(u)), { looks: away(1), closed: true, line: HULL, colour: () => rgb('#f8f2e8') }), sheet(2, 32, (u, v) => on(u, v, R(u) - 0.16), { looks: away(-1), closed: true, mat: DULL, colour: () => rgb('#d9a878') }), flatRing(0), flatRing(1));
    for (const u of [0, 1]) model.add(lines([0, 0.16].flatMap((d) => chain(range(40, (i) => on(u, i / 40, R(u) - d)), true)), stroke(1.1))); }
  add('core', sheet(20, 14, (u, v) => { const s = IN_RETINA - 0.02 + u * 1.2, r = s > 4.93 ? hollow(s) : NECK + 0.01, a = v * PI; return nerveAt(s).addScaledVector(across, r * cos(a)).add(V(0, 0, -r * sin(a))); }, { looks: outN(-1), mat: DULL, colour: () => rgb('#d99a6a') }));
  const cords = [], straw = paint('#f7cf92', { rough: 0.5, coat: 0.3 }), pale2 = paint('#fff0d6', { rough: 0.5, coat: 0.3 });
  const cordAt = (y, z, from, to, n) => range(n + 1, (i) => { const s = from + (to - from) * i / n, open = 1 + 0.5 * step(4.25, 3.9, s); return nerveAt(s).addScaledVector(across, y * core(s) * open).add(V(0, 0, z * core(s))); });
  for (const y of [-0.86, -0.58, -0.3, 0.3, 0.58, 0.86]) cords.push([y, -0.02, 3.95, 8.15 + 0.12 * cos(y * 9), 22]); for (const y of [-0.72, -0.44, -0.15, 0.15, 0.44, 0.72]) cords.push([y, -0.3, 7.3, 8.2 + 0.1 * sin(y * 11), 5]); for (const y of [-0.6, -0.3, 0, 0.3, 0.6]) cords.push([y, 0.3, 7.3, 8.15 + 0.1 * sin(y * 8), 5]); for (const y of [-0.3, 0, 0.3]) cords.push([y, 0.6, 7.3, 8.1 + 0.1 * cos(y * 7), 5]); for (const y of [-0.5, -0.18, 0.18, 0.5]) cords.push([y, -0.6, 7.3, 8.12 + 0.1 * cos(y * 7), 5]);
  cords.forEach(([y, z, a, b, n], i) => { const P = cordAt(y, z, a, b, n), r = (s) => (s < 0.001 ? 0.004 : s > 0.999 ? 0.045 : s > 0.985 ? 0.075 : 0.145 * core(a + (b - a) * s)); add(i % 2 ? 'bundle1' : 'core', together([[threadAt(P, r, 8)]], i % 2 ? pale2 : straw, { line: NEAR })); });
  const blood = paint('#cf3a31', { rough: 0.4, coat: 0.4 }), blood2 = paint('#96272c', { rough: 0.4, coat: 0.4 });
  add('artery', together([[threadAt(cordAt(0.11, 0.02, 3.9, 8.35, 20), 0.06, 7)]], blood, { line: NEAR }), together([[threadAt(cordAt(-0.11, 0.02, 3.9, 8.3, 20), 0.066, 7)]], blood2, { line: NEAR }));
  // its head in the bowl: a pale round place with a dip
  add('nerve', sheet(8, 20, (u, v) => { const a = v * PI, r = 0.62 * u, p = toBowl(headAt.clone().multiplyScalar(IN_RETINA).addScaledVector(across, r * cos(a)).add(V(0, 0, -r * sin(a) - 0.002))); return p.multiplyScalar(1 - 0.006 * sin(u * PI) - 0.002); }, { looks: () => headAt.clone().negate(), mat: DULL, colour: (u) => mixed('#fff1da', '#f6bd8a', step(0.72, 1, u)) }));
  const tree = vessels(); add('artery', together(tree.red.map((v) => [v]), blood), together(tree.dark.map((v) => [v]), blood2));

  // ---- the light. Each ray: its corners when set for far, when the pencil has come, and when the lens is thick
  const ends = { far: [[-9.1, 0.97, 0.3], [-5.22, 0.97, 0.12], [-3.33, 0.82, 0.05], [-1.55, 0.67, 0.05], [4.08, 0, -0.2]], blur: [[-8, 0.02, 0.5], [-5.24, 0.92, 0.2], [-3.3, 0.98, 0.05], [-1.6, 0.93, 0.05], [4.0, 0.33, -0.2]], sharp: [[-8, 0.02, 0.5], [-5.24, 0.92, 0.2], [-3.8, 0.95, 0.05], [-1.42, 0.83, 0.05], [4.08, 0, -0.2]] };
  const rayShape = (corners, side) => { const c = corners.map(([x, y, z]) => V(x, y * side, z)), P = []; for (let i = 0; i < 4; i++) for (const q of i === 0 ? [0, 0.5, 0.501, 0.62, 0.63, 0.96] : [0.04, 0.96]) P.push(c[i].clone().lerp(c[i + 1], q)); P.push(c[4]); const { pos, nor, tri } = threadAt(P, 0.075, 8); for (const [i, r] of [[2, 0.2], [3, 0.03]]) for (let j = 0; j < 8; j++) for (let q = 0; q < 3; q++) { const o = 3 * (8 * i + j) + q; pos[o] = P[i].toArray()[q] + nor[o] * r; } for (let j = 0; j < 8; j++) for (let q = 0; q < 3; q++) pos[3 * (32 + j) + q] = P[4].toArray()[q] + nor[3 * (32 + j) + q] * 0.075; return { pos, nor, tri }; };
  const blue = paint('#3f74e0', { rough: 0.45, coat: 0.3 }), rays = [1, -1].map((side) => { const s = Object.fromEntries(Object.entries(ends).map(([k, c]) => [k, rayShape(c, side)])), m = together([[s.far]], blue, { line: NEAR }); m.geometry.morphAttributes = {}; add(side > 0 ? 'ray1' : 'ray2', m); return { s, at: m.geometry.attributes.position }; });
  // where the light lands: a point, or a patch
  const spot = sheet(5, 24, (u, v) => V(0, 0, 0), { looks: () => V(-1, 0, 0), mat: paint('#3f74e0', { rough: 0.6, coat: 0 }) }), spotAt = (R) => { const P = []; for (let i = 0; i <= 5; i++) for (let j = 0; j <= 24; j++) { const a = (j / 24) * 2 * PI, r = R * i / 5, z = PIT.z + r * sin(a); P.push(...toBowl(V(PIT.x, r * cos(a), min(z, -0.004)), 0.04).toArray()); } return P; }, SPOT = [spotAt(0.1), spotAt(0.4)]; add('miss1', spot); { const g = spot.geometry; g.morphAttributes = {}; g.attributes.position.array.set(SPOT[0]); const n = normals(SPOT[1], [...g.index.array]); if (n[3 * 60] > 0) { const t = g.index.array; for (let i = 0; i < t.length; i += 3) [t[i], t[i + 1]] = [t[i + 1], t[i]]; } for (let i = 0; i < g.attributes.normal.array.length; i += 3) g.attributes.normal.array.set([-1, 0, 0], i); }
  // where it would meet: dashes that show through the wall
  const dashes = [1, -1].flatMap((side) => range(7, (i) => { const a = V(4.1, 0.32 * side, -0.2), b = V(7.1, 0, -0.2), P = [0, 0.55].map((q) => a.clone().lerp(b, (i + q) / 6.6)), m = together([[threadAt(P, 0.045, 6)]], flat('#1f3f94')); m.userData.over = true; m.castShadow = false; add('miss1', m); return m; }));

  // ---- the pencil, and its picture upside down on the retina
  const pencil = new THREE.Group(), foot = V(-8, -PENCIL.top, 0.5), six = (r, y, turn = 0) => (v) => { const a = v * 2 * PI, w = turn ? r / cos(((a + PI / 6) % (PI / 3)) - PI / 6) * cos(PI / 6) : r; return foot.clone().add(V(w * sin(a), y, w * cos(a))); };
  const wood = (v) => PENCIL.wood + 0.09 * cos(v * 12 * PI), shape = (rows) => (u, v) => { const i = min(rows.length - 2, (u * (rows.length - 1)) | 0); return rows[i](v).lerp(rows[i + 1](v), u * (rows.length - 1) - i); }, about = (u, v) => V(sin(v * 2 * PI), 0.05, cos(v * 2 * PI)), cone = (y) => (PENCIL.r * (PENCIL.top - y)) / (PENCIL.top - PENCIL.wood);
  const parts = [sheet(3, 72, shape([six(1e-3, 0), six(PENCIL.r, 0, 1), six(PENCIL.r, 0.02, 1), (v) => six(PENCIL.r, wood(v), 1)(v)]), { looks: about, line: HULL, mat: paint('#43a07c', { rough: 0.4, coat: 0.5 }) }), sheet(3, 72, shape([(v) => six(cone(wood(v)) * 0.99, wood(v))(v), six(cone(2.1), 2.1), six(cone(2.25), 2.25), six(cone(PENCIL.lead), PENCIL.lead)]), { looks: about, line: HULL, mat: paint('#f0d2a0', { rough: 0.7, coat: 0 }) }), sheet(2, 24, shape([six(cone(PENCIL.lead), PENCIL.lead), six(cone(2.55), 2.55), six(0.012, PENCIL.top)]), { looks: about, line: HULL, mat: paint('#4b5468', { rough: 0.4 }) })];
  ['body', 'wood', 'lead'].forEach((id, i) => pencil.add(as(id, parts[i]))); model.add(pencil);
  const TOP = 0.6, pic = (from, to, w0, w1, n) => sheet(n, 6, (u, v) => { const th = from + (to - from) * u, w = w0 + (w1 - w0) * u, z = -0.42 + (2 * v - 1) * w; return toBowl(V(cos(th), sin(th), z / IN_RETINA), 0.03); }, { looks: () => V(-1, 0, 0), mat: null, line: null });
  const picture = [];
  for (const [id, a, b, w0, w1, color, n, k] of [['pic3', 0.02, 0.07, 0.015, 0.07, '#4b5468', 2, 1], ['pic2', 0.07, 0.19, 0.07, 0.34, '#f3d9ad', 3, 1], ['pic1', 0.19, TOP, 0.34, 0.34, '#43a07c', 8, 4]]) for (let i = 0; i < k; i++) { const m = pic(a + (b - a) * i / k, a + (b - a) * (i + 1) / k, w0 + (w1 - w0) * i / k, w0 + (w1 - w0) * (i + 1) / k, n); m.material = paint(color, { rough: 0.6, coat: 0.1 }); add(id, m); picture.push(m); }
  { const side = (w) => range(24, (i) => { const th = 0.02 + (TOP - 0.02) * i / 23, W = th < 0.07 ? 0.015 + (0.055 * (th - 0.02)) / 0.05 : th < 0.19 ? 0.07 + (0.27 * (th - 0.07)) / 0.12 : 0.34; return toBowl(V(cos(th), sin(th), (-0.42 + w * W) / IN_RETINA), 0.035); }), rimOf = lines(chain([...side(-1), ...side(1).reverse()], true), stroke(1.1)); model.add(rimOf); picture.push(rimOf); }
  // the light from the pencil's foot grows from there to the top of the picture
  const slant = [[-7.85, -2.45, 0.5], [-5.08, -1.28, 0.2], [-3.85, -0.62, 0.05], [-1.3, 0.42, 0.05]].map((p) => V(...p)); slant.push(toBowl(V(cos(TOP), sin(TOP), -0.42 / IN_RETINA), 0.03)); const greenRay = paint('#2f9a6c', { rough: 0.45, coat: 0.3 }), foots = []; { const L = [0]; for (let i = 1; i < 5; i++) L.push(L[i - 1] + slant[i].distanceTo(slant[i - 1])); const on = (s) => { let i = 0; while (i < 3 && s > L[i + 1]) i++; return slant[i].clone().lerp(slant[i + 1], (s - L[i]) / (L[i + 1] - L[i])); }, n = 14; for (let i = 0; i < n; i++) { const [a, b] = [L[4] * i / n, L[4] * (i + 1) / n], P = [a, ...L.filter((x) => x > a + 0.02 && x < b - 0.02), b].map(on), m = together([[threadAt(P, 0.075, 8)]], greenRay, { line: NEAR }); add('ray3', m); foots.push(m); } const h = together([[threadAt([1.35, 1.36, 1.75].map(on), (s) => (s < 0.3 ? 0.2 : s < 0.9 ? 0.2 : 0.015), 10)]], greenRay, { line: NEAR }); add('ray3', h); foots.splice(2, 0, h); }

  // ---- the signal: along the nerve and out of it
  const sig = nerveAt(7).sub(nerveAt(6)).normalize(), signal = bent([nerveAt(5.2).add(V(0, 0.05, 0.5)), nerveAt(6.9).add(V(0, 0.05, 1.05)), nerveAt(9.7).add(V(0, 0.05, 1.05))], paint('#7d62ea', { rough: 0.45, coat: 0.3 }), { r: 0.19, head: 0.5, long: 0.85 }), going = new THREE.Group(); going.add(as('signal', signal)); model.add(going);
  // and first along the retina, from the picture to the head of the nerve
  const overBowl = (th, z, lift) => toBowl(V(cos(th), sin(th), z), lift), first = bent([overBowl(0.42, -0.24, 0.22), overBowl(0.2, -0.26, 0.24), overBowl(-0.05, -0.24, 0.24), overBowl(-0.3, -0.12, 0.2)], signal.material, { r: 0.13, head: 0.32, long: 0.55 }); add('signal', first);

  // ---- the ring and the lens once more, from the front: it looks to where the camera stands
  const SIZE = 0.44, RINGAT = V(-6.3, -4.68, 0.4), beta = PI / 2 + YAW, turned = new THREE.Matrix4().makeRotationY(beta), map = (p) => p.clone().sub(V(-2.6, 0, 0)).multiplyScalar(SIZE).applyMatrix4(turned).add(RINGAT), small = { turn: 2 * PI, folds: 14, sets: 2, thick: 0.026, fine: 8, whole: true, map, ids: { muscle: 'frontRing', fibres: 'frontThreads', lens: 'frontLens' } };
  frontParts(add, small); { const wall = [[-3.42, 3.07], [-3.4, 3.3], [-3.2, 3.62], [-2.9, 3.86], [-2.3, 4.05], [-1.6, 4.2], [-1.05, 4.24]]; add('frontRing', sheet(0, 72, (u, v) => { const q = u * 6, i = min(5, q | 0), [a, b] = [wall[i], wall[i + 1]]; return round3(a[0] + (b[0] - a[0]) * (q - i), a[1] + (b[1] - a[1]) * (q - i), v * 2 * PI); }, { us: range(7, (i) => i / 6), looks: (u, v) => round3(-0.3, 1, v * 2 * PI), map, closed: true, line: HULL, colour: () => rgb('#e98373') }));
    add('frontRing', sheet(1, 40, (u, v) => round3(-1.1, 1e-3 + u * 4.2, v * 2 * PI), { looks: () => V(-1, 0, 0), map, closed: true, mat: DULL, colour: () => rgb('#6b3436') }));
    const along = range(56, (i) => { const a = (i / 56) * 2 * PI + 0.02 * cos(i * 5); return range(6, (j) => { const [p, q] = [wall[j], wall[min(6, j + 1)]], o = 0.02; return map(round3((p[0] + q[0]) / 2 - o, (p[1] + q[1]) / 2 + o, a)); }).slice(i % 2, 5 - (i % 3 === 0 ? 1 : 0)); }); model.add(lines(along.flatMap((l) => chain(l)), stroke(0.8, '#c4584b'))); }

  // the pupil is a hole: a line across it, with a stop at each end
  const gauge = new THREE.Group(), px = irisX[0](PUPIL) - 0.1, gate = PUPIL - 0.05; gauge.add(as('pupil', lines([V(px, -gate, 0.06), V(px, gate, 0.06), ...[-1, 1].flatMap((s) => [V(px - 0.17, s * gate, 0.06), V(px + 0.17, s * gate, 0.06)])].flatMap((p) => p.toArray()), stroke(2.2)))); model.add(gauge);
  const arrived = (t) => step(0.3, 0.95, t) * (1 - step(4.05, 4.9, t)); // the light from the pencil
  const near = (t) => step(1.05, 1.95, t) * (1 - step(4.05, 4.95, t)), place = (u, k) => round3(...((p, q) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k])(crest(0, u), crest(1, u)), 0);
  const mid = (a, b, k) => V(...a, 0.01).lerp(V(...b, 0.01), k);
  return { model, steps: 5, squeeze, floor: -6.75,
    lit: { ray1: 0.08, ray2: 0.08, ray3: 0.08, lens: 0.3, frontLens: 0.3, muscle: 0.4, frontRing: 0.4 },
    small: { frontRing: { at: RINGAT.clone().add(V(1.5, -0.55, 0.75)), room: 1.2, beside: [125, 42], wide: true } },
    free: [{ at: V(-8, 0.02, 0.5), room: 0.5, from: 0.3, to: 4.12 }], // the tip of the pencil: the light comes from there
    simplified: 'Lens and cornea are really clear as glass, and clear jelly fills the ball. The front part, the layers and the threads are drawn too large, and so is the change of the lens. For near things the pupil also gets smaller, which isn’t shown. The small ring is the same muscle and lens again, seen from the front. The pencil stands too near. The nerve really leaves nearer the nose.',
    view: { yaw: YAW, pitch: PITCH, dist: 33, look: V(-0.6, -1.4, -0.6), reach: 7.6 },
    pose(t) {
      const come = arrived(t), k = near(t); squeeze.value = k;
      for (const { s, at } of rays) { const [A, B, C] = [s.far.pos, s.blur.pos, s.sharp.pos], a = at.array; for (let i = 0; i < a.length; i++) a[i] = t < 1 ? A[i] + come * (B[i] - A[i]) : t < 4 ? B[i] + k * (C[i] - B[i]) : A[i] + come * (C[i] - A[i]); }
      { const a = spot.geometry.attributes.position.array, w = come * (t < 4 ? 1 - k : 0); for (let i = 0; i < a.length; i++) a[i] = SPOT[0][i] + w * (SPOT[1][i] - SPOT[0][i]); }
      gauge.position.x = (irisX[1](PUPIL) - irisX[0](PUPIL)) * k;
      for (const d of dashes) d.visible = t > 0.8 && t < 1.25;
      pencil.visible = t > 0.08 && t < 4.12; pencil.position.y = -1.6 * (1 - step(0.05, 0.6, t));
      foots.forEach((m, i) => (m.visible = t > 2.1 + 0.5 * i / foots.length && t < 4.12)); picture.forEach((m, i) => (m.visible = t > 2.62 + (i < 6 ? 0.045 * i : 0.25) && t < 4.12));
      first.visible = t > 3.12 && t < 4.12; going.visible = t > 3.4 && t < 4.12; going.position.copy(sig).multiplyScalar(-1.6 * (1 - step(3.35, 3.95, t)));
    },
    names(t) {
      // While the pencil is there, the pupil's name stands higher, so that its line keeps off the tip too.
      const k = near(t), at = (p) => ({ at: p }), lens = mid(lensAt(0, 1.35, 0.78), lensAt(1, 1.35, 0.78), k), thread = mid(CREST[0][10], CREST[1][10], k).lerp(mid(lensAt(0, 1), lensAt(1, 1), k), 0.45);
      const iris = irisAt(0)(0.5, 0.36).lerp(irisAt(1)(0.5, 0.36), k), hole = V(px + (irisX[1](PUPIL) - irisX[0](PUPIL)) * k, -0.12, 0.06);
      return [{ id: 'cornea', ...at(V(...clearAt(3.95, 0.63), 0).add(V(0, 0, 0.01))), dx: -175, dy: -34, near: 11 }, { id: 'retina', ...at(bowl(1.3, 0.5)), spots: [bowl(0.75, 0.9)], dx: 150, dy: -60, near: 14 }, { id: 'nerve', ...at(nerveAt(7.15).add(V(0, -0.35, 0.62))), dx: 60, dy: 90, near: 11 }, { id: 'muscle', at: mid(CREST[0][11], CREST[1][11], k).add(V(-0.05, 0.42, 0)), dx: -75, dy: -72, near: 10 }, { id: 'iris', at: iris, dx: -190, dy: -24, near: 10 }, { id: 'pupil', at: hole, dx: -215, dy: 28 - 48 * arrived(t), near: 10 }, { id: 'lens', at: V(lens.x, -lens.y, 0.02), dx: 60, dy: 150, near: 11 }, { id: 'fibres', at: thread, dx: -215, dy: -64, near: 9 }];
    } };
}
