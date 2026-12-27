// A chest from the front with its front wall gone: its right side is on our left. The right lung is whole, the left one is cut open along the
// tubes. Beside it, a bunch of air sacs, cut open too. Its moments are the steps of the picture: 0 breathed out, 1 the diaphragm has gone flat,
// 2 air has come in, 3 the ribs are up as well, 4 what goes on in the air sacs, 5 breathed out again.
// Everything is built breathed out. `goes` says where any point of it is when the diaphragm is down (a) and the ribs are up (b).
import { THREE, V, paint } from './kit/kit.js';
import { smax, smin, step, clamp } from './kit/field.js';
import { squeeze, lines, stroke, chain, bent, RIM, THIN, HAIR } from './kit/parts.js';
import { skin, outward, shape, sliced, edges, creases, inked, tubes, thread, threads, bends } from './kit/solids.js';
const { PI, sin, cos, hypot, atan2, max, min, abs, exp, sqrt } = Math;
const rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t)), range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
let seed = 5; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const HOME = V(-2.35, 0, 0); // where the chest stands; the air sacs stand beside it

// ---- the measures of the chest: how wide and deep it is inside at each height, the dome of the diaphragm up and flat
const WIDE = [[4.4, 0.7], [4.0, 1.5], [3.3, 2.3], [2.2, 3.02], [0.8, 3.62], [-0.8, 4.0], [-2.4, 4.2], [-4.4, 4.3]];
const wide = (y) => { if (y >= 4.4) return 0.7; if (y <= -4.4) return 4.3; let i = 0; while (y < WIDE[i + 1][0]) i++; const f = (k) => WIDE[max(0, min(7, k))], [p, q, r, s] = [f(i - 1), f(i), f(i + 1), f(i + 2)], u = (y - q[0]) / (r[0] - q[0]), m = (r[1] - p[1]) / (r[0] - p[0] || 1) * (r[0] - q[0]), n = (s[1] - q[1]) / (s[0] - q[0] || 1) * (r[0] - q[0]); return q[1] * (1 + 2 * u) * (1 - u) ** 2 + m * u * (1 - u) ** 2 + r[1] * u * u * (3 - 2 * u) + n * u * u * (u - 1); };
const DEEP = 0.68, TOP = 4.3, FOOT = [4.26, 2.9];
const rho = (x, z) => hypot(x / FOOT[0], z / FOOT[1]);
const rimAt = (x, z) => { const l = hypot(x / FOOT[0], z / FOOT[1]) || 1; return -4.35 + 0.55 * max(0, z / FOOT[1] / l) ** 2 * min(1, l * 1.5); };
const hill = (x, at, w) => exp(-(((x - at) / w) ** 2));
const domeAt = (x, z, flat) => { const r = min(1, rho(x, z)), rim = rimAt(x, z), top = flat ? -3.0 + 0.2 * hill(x, -1.9, 1.5) + 0.12 * hill(x, 2.1, 1.5) : -1.6 + 0.8 * hill(x, -1.9, 1.35) + 0.5 * hill(x, 2.1, 1.35); return rim + (top - rim) * (1 - r ** (flat ? 2.8 : 4)); };
function goes(p, a, b) {
  const { x, y, z } = p, up = domeAt(x, z, false), s = clamp((TOP - y) / (TOP - up)) ** 1.25, w = max(1.7, wide(y)), side = min(1, hypot(x / w, z / (w * DEEP))), low = step(4.8, -2.5, y);
  const lift = 0.95 * step(-1, 0.75, z / (w * DEEP)) * side * side * step(5, 4, y) * (0.65 + 0.35 * low);
  return V(x * (1 + 0.135 * b * low), y - a * (up - domeAt(x, z, true)) * s + b * lift, z * (1 + 0.1 * b * low));
}

/** The heart goes with the diaphragm it rests on, and hardly changes its shape. */
const heartGoes = (p, a, b) => { const q = V(0.5, -1.15 + 0.25 * (p.y + 1.15), 0.7); return p.clone().add(goes(q, a, b).sub(goes(q, 0, 0))); };
// ---- the heart, between the lungs and a little to its left
const HEART = V(0.5, -0.12, 0.8);
const heart = (x, y, z) => { const a = x - HEART.x, b = y - HEART.y, c = z - HEART.z, t = 0.62, u = a * cos(t) + b * sin(t), v = -a * sin(t) + b * cos(t), w = 1.08 - 0.34 * step(-0.1, -1.5, v) + 0.06 * step(0, 0.8, v); return (hypot(u / w, v / 1.36, c / 1.08) - 1) * 1.0; };

// ---- the windpipe and the tubes: [x, y, z, radius]. The left ones lie in the plane of the cut
const FORK = 2.1, PIPE = 0.47, WALL = 0.085, MOUTH = 5.75;
const BIG = [
  [[0, 6.4, 0, PIPE], [0, 4, 0, PIPE], [0, 2.7, 0, PIPE], [0, FORK + 0.1, 0, PIPE * 0.92]],
  [[0, FORK + 0.25, 0, 0.4], [0.75, 1.52, 0, 0.36], [1.4, 1.12, 0, 0.335], [1.75, 0.72, 0, 0.3], [2.05, -0.1, 0, 0.27], [2.25, -0.85, 0, 0.22]],
  [[1.35, 1.12, 0, 0.29], [1.95, 1.32, 0, 0.26], [2.35, 1.72, 0, 0.22]],
  [[0, FORK + 0.25, 0, 0.4], [-0.6, 1.5, 0, 0.38], [-1.25, 0.95, -0.02, 0.36], [-1.9, 0.4, -0.1, 0.3]],
];
const bigTubes = tubes(BIG, 0.2);
const BRANCH = { // the finer ones: [from, over, to, radius, how often it forks on]
  treeLU: [[[2.3, 1.68], [2.3, 2.15], [2.08, 2.65], 0.15, 3], [[2.32, 1.7], [2.62, 1.95], [2.85, 2.05], 0.15, 3], [[1.95, 1.32], [2.5, 1.18], [2.98, 0.98], 0.14, 3]],
  treeLL: [[[2.0, 0.05], [2.5, -0.2], [2.9, -0.55], 0.14, 3], [[2.24, -0.8], [2.6, -1.2], [2.95, -1.45], 0.14, 2], [[2.22, -0.8], [2.2, -1.15], [2.05, -1.45], 0.13, 1]],
};

// ---- the lungs
const split = { // where one lobe ends and the next begins
  R: (x, y, z) => y - (0.35 - 1.05 * z + 0.12 * (x + 2)), R2: (x, y, z) => y - (0.72 + 0.1 * (x + 2) + 0.05 * sin(2 * x)), L: (x, y, z) => y - (0.5 - 0.42 * (x - 1.8) - 1.05 * z),
};
const whole = (side) => (x, y, z) => {
  const w = wide(y) - 0.17, cavity = (hypot(x / w, z / (w * DEEP)) - 1) * w * 0.82, middle = 0.62 + 0.2 * step(0.5, -0.5, y) - side * x;
  let d = smax(cavity, middle, 0.75); d = smax(d, y - 3.95, 0.8); d = smax(d, domeAt(x, z, false) + 0.13 - y, 0.22); d = smax(d, -1.95 - 0.42 * max(0, 2.6 - z) - y, 0.3);
  return smax(d, 0.17 - heart(x, y, z), 0.22);
};
const groove = (v, w = 0.095) => 0.12 * exp(-((v / w) ** 2));
const lungR = (() => { const f = whole(-1); return (x, y, z) => { const a = split.R(x, y, z), b = split.R2(x, y, z); return max(f(x, y, z) + groove(a / 1.45) + (a > 0 ? groove(b) : 0), 0.015 - bigTubes(x, y, z)); }; })();
const lungL = (() => { const f = whole(1); return (x, y, z) => max(f(x, y, z) + groove(split.L(x, y, z) / 1.45), 0.015 - bigTubes(x, y, z)); })();

const opens = (side) => (side < 0 ? 0.98 : 1.2); // how far round to the front the wall goes, on each side
// ---- paints
const soft = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.5, ...o }), dull = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.78, envMapIntensity: 0.5, ...o });
const FLESH = soft(), BONE = paint('#f5e8c9', { rough: 0.55, coat: 0.2 }), SKY = '#a9cdf0', SKYFACE = dull('#e3effb'), WAY = paint('#6d4fd0', { rough: 0.45, coat: 0.3 });
const as = (id, ...things) => things.map((o) => { o.userData.id = id; return o; });

export function make() {
  const model = new THREE.Group(), chest = new THREE.Group(), add = (id, ...things) => chest.add(...as(id, ...things));
  chest.position.copy(HOME); model.add(chest);
  const ink = stroke(1.25), fineInk = stroke(1), cutInk = (s, tri, o) => inked(edges(s.pos, tri, o), ink);

  // ---- the right lung, whole: three lobes, each a shade of its own, and the net one sees on its skin
  const lobes = { R: (x, y, z) => { const a = split.R(x, y, z), b = split.R2(x, y, z); return mixed(a < 0 ? '#e58f86' : b > 0 ? '#f3aea3' : '#ee9f95', '#b9605a', min(1, (groove(a / 1.45, 0.11) + (a > 0 ? groove(b, 0.11) : 0)) * 4.5)); }, L: (x, y, z) => mixed(split.L(x, y, z) < 0 ? '#e58f86' : '#f3aea3', '#b9605a', groove(split.L(x, y, z) / 1.45, 0.11) * 4.5) };
  { const s = skin(lungR, [-4.3, -4.3, -2.95], [-0.3, 4.2, 2.95], 0.08), m = shape(s.pos, s.tri, FLESH, { looks: (...p) => outward(lungR, p, 0.05), colour: lobes.R, line: RIM });
    add('lungR', m, inked([...creases(s.pos, s.tri, split.R, { times: 10 }), ...creases(s.pos, s.tri, split.R2, { times: 10, keep: (p) => split.R(p.x, p.y, p.z) > 0.03 })], fineInk));
    add('lungR', net(s, (x, y, z) => min(abs(split.R(x, y, z)) / 1.45, split.R(x, y, z) > 0 ? abs(split.R2(x, y, z)) : 9) > 0.16)); }

  // ---- the left lung, cut open
  const cutL = (x, y, z) => max(lungL(x, y, z), z), s = skin(cutL, [0.3, -4.3, -2.9], [4.3, 4.2, 0.1], 0.09), [slicedPos, face, back] = sliced(s, (x, y, z) => z + 0.02); s.pos = slicedPos;
  const inLung = (x, y) => -max(whole(1)(x, y, 0), 0.02 - bigTubes(x, y, 0));
  add('lungL', shape(s.pos, back, FLESH, { looks: (...p) => outward(lungL, p, 0.05), colour: lobes.L, line: RIM }), shape(s.pos, face, dull('#fbd9d2'), { looks: () => V(0, 0, 1), line: null }), cutInk(s, face), inked(creases(s.pos, back, split.L, { times: 10 }), fineInk));

  // ---- the finer tubes: each forks again and again, and gets thinner
  const taken = [], ends = [];
  for (const [id, list] of Object.entries(BRANCH)) {
    const into = { pos: [], nor: [], tri: [] }, up = id === 'treeLU', free = (x, y) => inLung(x, y) > 0.13 && (split.L(x, y, 0) > 0) === up && abs(split.L(x, y, 0)) > 0.13;
    const grow = (P, r, left) => {
      const C = new THREE.CatmullRomCurve3(P, false, 'centripetal'), Q = range(11, (i) => C.getPoint(i / 10)); thread(into, Q, (u) => r * (1 - 0.28 * u), r > 0.09 ? 10 : 7); for (const q of Q) taken.push([q.x, q.y]);
      const end = P.at(-1), T = C.getTangent(1), a0 = atan2(T.y, T.x); if (!left) { ends.push(end); return; } let more = 0;
      for (const turn of [0.55, -0.55]) for (const [k, l] of [[1, 1], [1.3, 0.85], [0.7, 1], [1.6, 0.7]]) {
        const a = a0 + turn * k + 0.25 * (chance() - 0.5), long = (0.26 + 0.17 * left) * l * (0.9 + 0.25 * chance()), to = end.clone().add(V(cos(a) * long, sin(a) * long, 0)), mid = end.clone().lerp(to, 0.5).add(V(cos(a0) * long * 0.12, sin(a0) * long * 0.12, 0));
        if (!free(to.x, to.y) || !free(mid.x, mid.y) || taken.some(([x, y]) => hypot(x - to.x, y - to.y) < 0.17 || (hypot(x - mid.x, y - mid.y) < 0.09 && hypot(x - end.x, y - end.y) > 0.12))) continue;
        grow([end, mid, to], r * 0.7, left - 1); more++; break;
      }
      if (!more) ends.push(end);
    };
    for (const [a, b, c, r, n] of list) grow([a, b, c].map(([x, y]) => V(x, y, 0.02)), r, n);
    add(id, threads(into, paint(SKY, { rough: 0.45, coat: 0.35 }), THIN));
  }
  // one of them ends in a tiny bunch of air sacs: it is the one that stands enlarged beside the chest
  const from = ends.filter((q) => q.y > 1.2).reduce((p, q) => (q.x + 0.3 * q.y > p.x + 0.3 * p.y ? q : p)).clone();
  for (const i of range(7)) { const g = new THREE.SphereGeometry(0.08, 10, 8).translate(from.x + (i ? 0.1 * cos(i * 1.047) : 0), from.y + (i ? 0.1 * sin(i * 1.047) : 0), i ? 0.06 : 0.12), m = new THREE.Mesh(g, paint('#e58f86')); m.add(new THREE.Mesh(g, HAIR)); m.castShadow = m.receiveShadow = true; add('treeLU', m); }
  // the lung between them is a sponge: small rooms, cut open
  { const spots = []; for (let i = 0; i < 9000 && spots.length < 330; i++) { const x = 0.6 + 3.6 * chance(), y = -3.3 + 7.3 * chance(), r = 0.035 + 0.04 * chance(); if (inLung(x, y) < 0.1 + r || abs(split.L(x, y, 0)) < 0.1 + r || taken.some(([a, b]) => hypot(a - x, b - y) < 0.12 + r) || spots.some(([a, b, q]) => hypot(a - x, b - y) < 0.09 + r + q)) continue; spots.push([x, y, r]); }
    add('lungL', lines(spots.flatMap(([x, y, r]) => { const t = 6 * chance(); return chain(range(6, (i) => V(x + r * cos(t + i * PI / 3), y + r * 0.8 * sin(t + i * PI / 3), 0.004)), true); }), stroke(0.9, '#d98f86', 0.0008))); }

  // ---- the windpipe and the wide tubes: one hollow thing. Its front is gone from under the first rings down into the left lung
  const front = (x, y) => 0.62 * step(4.42, 4.95, y) + 0.62 * step(-1.05, -1.5, x);
  const pipe = (x, y, z) => { const d = bigTubes(x, y, z); return max(d, -(d + WALL), y - MOUTH, z - front(x, y), y < 0 ? -0.86 - y : -9); };
  { const S = skin(pipe, [-1.75, -1, -0.56], [2.75, 6, 0.56], 0.055), [slicedPos, cut, rest] = sliced(S, (x, y, z) => (front(x, y) < 0.5 ? z - front(x, y) + 0.015 : -1)); S.pos = slicedPos;
    const own = (x, y) => (y > FORK + 0.12 ? 'bore0' : x < 0.75 ? 'treeM' : 'bore2'), by = {}; for (const [k, tri] of [['cut', cut], ['rest', rest]]) for (let i = 0; i < tri.length; i += 3) { const c = [0, 1].map((q) => (S.pos[3 * tri[i] + q] + S.pos[3 * tri[i + 1] + q] + S.pos[3 * tri[i + 2] + q]) / 3), id = own(...c) === 'treeM' && c[0] > 0.1 ? 'bore2' : own(...c); ((by[id] ??= { cut: [], rest: [] })[k]).push(tri[i], tri[i + 1], tri[i + 2]); }
    const looks = (x, y, z) => { const d = bigTubes(x, y, z); return y > MOUTH - 0.01 && d < -0.012 && d > 0.012 - WALL ? V(0, 1, 0) : outward((a, b, c) => bigTubes(a, b, c), [x, y, z]).multiplyScalar(d < -WALL / 2 ? -1 : 1); };
    const colour = (x, y, z) => (bigTubes(x, y, z) < -WALL / 2 ? mixed('#c4ddf6', '#7fa9d6', step(-0.02, -0.4, z) * 0.9 + (y > 4.6 ? 0.5 : 0)) : rgb(SKY));
    for (const [id, t] of Object.entries(by)) { const [P, outer, inner] = sliced({ pos: S.pos, tri: t.rest }, (x, y, z) => bigTubes(x, y, z) + WALL / 2); add(id, shape(P, outer, FLESH, { looks, colour, line: RIM }), shape(P, inner, FLESH, { looks, colour, line: null })); if (t.cut.length) add(id, shape(S.pos, t.cut, SKYFACE, { looks: () => V(0, 0, 1), line: null })); }
    add('bore0', cutInk(S, cut)); }
  // its rings of cartilage: open behind, and cut where the tube is
  const ringAt = (y, r, from, to, flip = 1) => { // from and to: angles from the front
    const n = 26, k = 12, pos = [], tri = []; for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n; for (let j = 0; j < k; j++) { const q = (j / k) * 2 * PI, c = cos(q), v = sin(q), R = r + 0.02 + 0.075 * Math.sign(c) * abs(c) ** 0.6; pos.push(flip * R * sin(a), y + 0.1 * Math.sign(v) * abs(v) ** 0.6, R * cos(a)); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; tri.push(a, a + k, b, b, a + k, b + k); } for (const [i, s] of [[0, 1], [n, -1]]) for (let j = 1; j < k - 1; j++) { const a = i * k; tri.push(...(s > 0 ? [a, a + j, a + j + 1] : [a, a + j + 1, a + j])); }
    return shape(pos, tri, BONE, { line: THIN, flip: flip < 0 });
  };
  range(9, (i) => 5.52 - 0.36 * i).forEach((y, i) => { const id = i === 1 ? 'ring3' : `ring${(i % 5) + 1}`, fix = id === 'ring3' && i !== 1 ? 'ring2' : id; if (y > 4.9) add(fix, ringAt(y, PIPE, -2.5, 2.5)); else { const a = y > 4.4 ? 1.25 : PI / 2 - 0.02; add(fix, ringAt(y, PIPE, a, 2.6), ringAt(y, PIPE, a, 2.6, -1)); } });

  // ---- the heart, whole, its vessels cut short
  const pump = new THREE.Group(); model.add(pump); pump.position.copy(HOME);
  { const add = (id, ...things) => pump.add(...as(id, ...things)); const s = skin(heart, [-1.4, -1.8, -0.5], [2.2, 1.5, 2.1], 0.09), groove = (x, y, z) => x - 0.72 - 0.5 * (y + 0.1) + 0.12 * sin(3 * y); add('heart', shape(s.pos, s.tri, FLESH, { looks: (...p) => outward(heart, p), colour: (x, y, z) => mixed('#d5584f', '#b8433f', step(0.4, -1.4, y) * 0.6), line: RIM }));
    const run = (f, keep) => creases(s.pos, s.tri, f, { times: 8, keep }); const on = (list, r, c) => { const into = { pos: [], nor: [], tri: [] }; for (const { P } of list) if (P.length > 9) { const Q = P.filter((_, i) => i % 3 === 0); const D = Q[0].y < Q.at(-1).y ? Q.reverse() : Q; thread(into, D, (u) => r * (1 - 0.7 * u), 7); } if (into.pos.length) add('heart', threads(into, paint(c, { rough: 0.45 }), HAIR)); };
    on(run(groove, (p) => p.z > 0.9 && p.y < 0.7 && p.y > -1.05), 0.05, '#f0a39a'); on(run((x, y, z) => y - 0.32 - 0.35 * x - 0.03 * sin(5 * x), (p) => p.z > 0.8 && p.x < 0.55 && p.x > -0.45), 0.045, '#f0a39a');
    const stub = (id, P, r, out, rim, dark) => { const c = new THREE.CatmullRomCurve3(P.map((p) => V(...p)), false, 'centripetal'), into = { pos: [], nor: [], tri: [] }, Q = range(15, (i) => c.getPoint(i / 14)), T = c.getTangent(1), end = Q.at(-1); thread(into, Q, r, 20); add(id, threads(into, paint(out, { rough: 0.45, coat: 0.35 }), RIM)); for (const [R, m, o] of [[r * 0.985, dull(rim), 0.004], [r * 0.72, dull(dark), 0.012]]) { const d = new THREE.Mesh(new THREE.CircleGeometry(R, 24), m); d.position.copy(end).addScaledVector(T, o); d.quaternion.setFromUnitVectors(V(0, 0, 1), T); d.updateMatrix(); d.geometry.applyMatrix4(d.matrix); d.position.set(0, 0, 0); d.quaternion.identity(); add(id, d); const h = range(24, (i) => V(R * cos(i * PI / 12), R * sin(i * PI / 12), 0.004).applyMatrix4(d.matrix)); add(id, lines(chain(h, true), stroke(1.05))); } };
    stub('cava', [[-0.42, 0.2, 0.62], [-0.46, 0.8, 0.6], [-0.48, 1.28, 0.6]], 0.2, '#6f97ec', '#d6e2fd', '#2c4b9c'); stub('aorta', [[0.05, 0.3, 0.9], [0.03, 0.9, 0.85], [0.03, 1.42, 0.78]], 0.27, '#e27364', '#fcd3c9', '#8f3028'); stub('artery', [[0.75, 0.3, 1.0], [0.68, 0.8, 0.95], [0.62, 1.22, 0.82]], 0.23, '#6f97ec', '#d6e2fd', '#2c4b9c'); }

  // ---- the diaphragm: a dome of muscle, its fibres running up from its edge
  { const nr = 26, nt = 72, at = (r, a, d) => { const x = FOOT[0] * r * sin(a), z = FOOT[1] * r * cos(a); return V(x, domeAt(x, z, false) - d, z); }, rs = range(nr + 1, (i) => 1 - (1 - i / nr) ** 1.6), pos = [], tri = [], row = nt; for (const d of [0, 0.2]) for (const r of rs) for (let j = 0; j < nt; j++) pos.push(...at(max(r, 1e-3) * (d ? 0.965 : 1), (j / nt) * 2 * PI, d).toArray());
    const M = (nr + 1) * nt; for (let i = 0; i < nr; i++) for (let j = 0; j < nt; j++) { const a = i * row + j, b = i * row + (j + 1) % nt, c = a + row, d = b + row; tri.push(a, c, b, b, c, d, M + a, M + b, M + c, M + b, M + d, M + c); } for (let j = 0; j < nt; j++) { const a = nr * row + j, b = nr * row + (j + 1) % nt; tri.push(a, M + a, b, b, M + a, M + b); }
    add('dia', shape(pos, tri, FLESH, { line: RIM, colour: (x, y, z) => mixed('#dc6a5b', '#c9544a', step(0.7, 0.2, rho(x, z))) }));
    const grain = range(96, (i) => { const a = (i + 0.6 * chance()) / 96 * 2 * PI, from = 0.42 + 0.3 * chance(), to = 0.9 + 0.09 * chance(); return chain(range(6, (k) => at(from + (to - from) * k / 5, a + 0.012 * sin(k * 2), -0.008))); }); add('dia', lines(grain.flat(), stroke(0.95, '#a63c36', 0.0008))); }

  // ---- the wall: ten ribs on each side with the muscles between them, from the backbone round to where the front is gone
  const out = 0.2, wallAt = (side, a, y, o = 0) => { const z0 = cos(a), Y = y - 0.55 * z0, w = wide(Y) + out + o; return V(side * w * sin(a), Y, w * DEEP * z0); }; // a from 0, in front, to PI at the backbone
  const LAST = 3.1, high = (i) => 3.62 - 0.83 * i;
  for (const side of [-1, 1]) {
    const OPEN = opens(side);
    for (let i = 0; i < 10; i++) { const n = 30, k = 14, pos = [], tri = []; for (let q = 0; q <= n; q++) { const a = OPEN - 0.05 + (LAST - OPEN) * q / n; for (let j = 0; j < k; j++) { const u = (j / k) * 2 * PI, c = cos(u), v = sin(u); pos.push(...wallAt(side, a, high(i) + 0.2 * Math.sign(v) * abs(v) ** 0.75, 0.135 * Math.sign(c) * abs(c) ** 0.75).toArray()); } }
      for (let q = 0; q < n; q++) for (let j = 0; j < k; j++) { const a = q * k + j, b = q * k + (j + 1) % k; tri.push(a, a + k, b, b, a + k, b + k); } for (const [q, s] of [[0, 1], [n, -1]]) for (let j = 1; j < k - 1; j++) { const a = q * k; tri.push(...(s > 0 ? [a, a + j, a + j + 1] : [a, a + j + 1, a + j])); }
      add(`rib${i + 1}`, shape(pos, tri, BONE, { line: RIM, flip: side < 0 }));
      add(`rib${i + 1}`, inked([{ closed: true, P: range(k, (j) => V(...pos.slice(3 * j, 3 * j + 3)).add(V(0, 0, 0.01))) }], fineInk)); }
    const n = 34, m = 40, pos = [], tri = [], W = m + 1, M = W * (n + 1), y0 = high(0), y1 = high(9); for (const o of [0.06, -0.06]) for (let q = 0; q <= n; q++) for (let j = 0; j <= m; j++) pos.push(...wallAt(side, OPEN + (LAST - OPEN) * q / n, y0 + (y1 - y0) * j / m, o).toArray());
    const quad = (a, b, c, d) => tri.push(a, b, c, b, d, c); for (let q = 0; q < n; q++) for (let j = 0; j < m; j++) { const a = q * W + j; quad(a, a + 1, a + W, a + W + 1); quad(M + a, M + a + W, M + a + 1, M + a + W + 1); } for (let j = 0; j < m; j++) quad(j, M + j, j + 1, M + j + 1);
    add('muscle', shape(pos, tri, dull('#dd6e60', { roughness: 0.6 }), { line: RIM, flip: side < 0 }));
    const fibre = []; for (let i = 0; i < 9; i++) for (let q = 0; q < 24; q++) { const a = OPEN + 0.12 + (LAST - OPEN - 0.3) * (q + 0.4 * chance()) / 24; fibre.push(...chain(range(2, (k) => wallAt(side, a - 0.1 * k, high(i) - 0.22 - 0.39 * k, 0.068)))); } add('muscle', lines(fibre, stroke(0.85, '#a63c36', 0.0008)));
  }
  // the backbone, plain: a block for each pair of ribs
  for (let i = -1; i < 10; i++) { const y = 3.62 - 0.83 * i + 0.55, w = wide(y) * DEEP, g = new THREE.CylinderGeometry(0.44, 0.44, 0.72, 20, 1), p = g.attributes.position.array; for (let q = 0; q < p.length; q += 3) p[q + 2] *= 0.75; const b = new THREE.Mesh(g, BONE), sp = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.75, 8), BONE); b.add(new THREE.Mesh(g, RIM)); b.position.set(0, y, -max(1.55, w) - 0.12); sp.rotation.x = -2.2; sp.add(new THREE.Mesh(sp.geometry, RIM)); sp.position.copy(b.position).add(V(0, -0.15, -0.5)); for (const o of [b, sp]) { o.castShadow = o.receiveShadow = true; o.updateMatrix(); o.geometry = o.geometry.clone().applyMatrix4(o.matrix); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.children[0].geometry = o.geometry; } add('wall', b, sp); }

  bends(chest, goes); bends(pump, heartGoes);

  // ---- the air sacs, enlarged: a bunch of small rooms round the end of the thinnest tube, cut open in front but for the ones at the top
  const S = 1.13, SPOT = V(4.55, 2.5, 0), bunch = new THREE.Group(), addS = (id, ...things) => bunch.add(...as(id, ...things)); bunch.position.copy(SPOT); bunch.scale.setScalar(S); model.add(bunch);
  const CUT = 0.32, ball = (x, y, z, r) => [x, y, z, r], bubbles = [...range(7, (k) => { const a = PI / 2 + (k + 1) * PI / 4; return ball(1.0 * cos(a), 1.0 * sin(a), 0.05 * sin(k * 2), 0.6); }), ...range(5, (k) => { const a = PI / 2 + (k + 0.5) * 2 * PI / 5; return ball(0.72 * cos(a), 0.72 * sin(a), -0.85, 0.6); }), ball(0, 0, -1.15, 0.6), ball(-0.62, 1.42, -0.1, 0.5), ball(0.62, 1.42, -0.1, 0.5), ball(-0.5, 1.28, 0.5, 0.42), ball(0.5, 1.28, 0.5, 0.42), ball(0, 1.12, 0.62, 0.42), ball(0, 1.5, -0.7, 0.5)];
  const DUCT = tubes([[[0, 3.3, 0, 0.36], [0, 2.2, 0, 0.35], [0, 1.2, 0, 0.36], [0, 0.4, 0, 0.42]]], 0.1);
  const sacsOut = (x, y, z) => { let d = 9; for (const [a, b, c, r] of bubbles) d = smin(d, hypot(x - a, y - b, z - c) - r, 0.12); return d; }, sacsIn = (x, y, z) => { let d = smin(hypot(x, y, z + 0.1) - 0.74, hypot(x, y - 0.95, z - 0.1) - 0.42, 0.1); for (const [a, b, c, r] of bubbles) d = smin(d, hypot(x - a, y - b, z - c) - r + 0.085, 0.1); return smin(d, DUCT(x, y, z, -0.07), 0.06); };
  const cutS = (y) => CUT + 1.0 * step(0.84, 1.06, y), LIP = 0.05, sacs = (x, y, z) => smax(smax(sacsOut(x, y, z), -sacsIn(x, y, z), 0.05), z - cutS(y), 0.09);
  { const g = skin(sacs, [-1.8, -1.8, -1.95], [1.8, 2.1, 1.1], 0.053), lip = (x, y, z) => z - cutS(y) + LIP, isIn = (x, y, z) => abs(sacsIn(x, y, z)) < abs(sacsOut(x, y, z)), [pos, top, rest] = sliced(g, lip), inner = [], outer = [];
    for (let i = 0; i < rest.length; i += 3) { const c = [0, 1, 2].map((q) => (pos[3 * rest[i] + q] + pos[3 * rest[i + 1] + q] + pos[3 * rest[i + 2] + q]) / 3); (isIn(...c) ? inner : outer).push(rest[i], rest[i + 1], rest[i + 2]); }
    const looks = (...p) => outward(sacs, p, 0.03); addS('sacs', shape(pos, outer, FLESH, { looks, colour: () => rgb('#f2a99e'), line: RIM }), shape(pos, top, dull('#fde0d9'), { looks, line: null }), inked(edges(pos, top, { times: 5 }), stroke(1.1)));
    addS('sacRoom', shape(pos, inner, FLESH, { looks, colour: (x, y, z) => mixed('#f4b5aa', '#cf766e', step(0.2, -1.5, z)), line: null }));
    const pipeS = (x, y, z) => { const d = DUCT(x, y, z); return max(d, -(d + 0.075), y - 3.0, -sacsOut(x, y, z) - 0.02, 1.2 - y); }, t = skin(pipeS, [-0.5, 1.2, -0.5], [0.5, 3.1, 0.5], 0.055); addS('duct', shape(t.pos, t.tri, FLESH, { looks: (x, y, z) => (y > 2.98 ? V(0, 1, 0) : outward((a, b, c) => DUCT(a, b, c), [x, y, z]).multiplyScalar(DUCT(x, y, z) < -0.037 ? -1 : 1)), colour: (x, y, z) => (DUCT(x, y, z) < -0.037 ? rgb('#7fa9d6') : rgb(SKY)), line: RIM })); }
  // the vessel that passes it: blue on the way in, red on the way out, cut open so that one sees what is in it
  const laneAt = new THREE.CatmullRomCurve3([[-1.3, 2.95], [-1.32, 2.4], [-1.45, 1.75], [-1.78, 0.95], [-1.9, 0], [-1.66, -0.95], [-1.0, -1.66], [0, -1.92], [1.0, -1.66], [1.66, -0.95], [1.9, 0], [1.78, 0.95], [1.45, 1.75], [1.32, 2.4], [1.3, 2.95]].map(([x, y]) => V(x, y, 0.28)), false, 'centripetal'), turnsRed = (x) => step(-0.6, 0.6, x);
  for (const [id, u0] of [['capIn', 0], ['capOut', 0.5]]) { const n = 44, rows = range(n + 1, (i) => { const u = u0 + i / n / 2, p = laneAt.getPointAt(u), T = laneAt.getTangentAt(u); return { p, N: V(T.y, -T.x, 0).normalize() }; }), band = (list, o) => { const pos = [], tri = [], k = list.length; for (const { p, N } of rows) for (const [r, a] of list) pos.push(...p.clone().addScaledVector(N, r * cos(a)).add(V(0, 0, r * sin(a))).toArray()); for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + 1; tri.push(a, a + k, b, b, a + k, b + k); } return shape(pos, tri, o.mat ?? FLESH, o); }, arc = (r) => range(15, (j) => [r, 0.1 - (j / 14) * (PI + 0.2)]);
    const [out, hollow] = [0.3, 0.235], face = (side) => band(side > 0 ? [[out, 0.1], [hollow, 0.1]] : [[hollow, -PI - 0.1], [out, -PI - 0.1]], { mat: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.5, side: 2 }), looks: () => V(0, 0, 1), colour: (x) => mixed('#d6e2fd', '#fcd3c9', turnsRed(x)), line: null });
    const near = (x, y) => { let best = rows[0]; for (const q of rows) if (hypot(q.p.x - x, q.p.y - y) < hypot(best.p.x - x, best.p.y - y)) best = q; return best; }, away = (s) => (x, y, z) => { const { p, N } = near(x, y), d = (x - p.x) * N.x + (y - p.y) * N.y; return N.clone().multiplyScalar(d).add(V(0, 0, z - p.z)).normalize().multiplyScalar(s); };
    addS(id, band(arc(out), { looks: away(1), colour: (x) => mixed('#5f8ce8', '#dd5a4c', turnsRed(x)), line: RIM }), band(arc(hollow), { looks: away(-1), colour: (x) => mixed('#a9c2f8', '#f7b3a8', turnsRed(x)), line: null }), face(1), face(-1));
    const rim = (r, a) => rows.map(({ p, N }) => p.clone().addScaledVector(N, r * cos(a)).add(V(0, 0, r * sin(a) + 0.004))); addS(id, inked([[out, 0.1], [hollow, 0.1], [out, -PI - 0.1], [hollow, -PI - 0.1]].map(([r, a]) => ({ P: rim(r, a), closed: false })), ink)); }
  // and the net of the finest ones round the sacs that are whole
  for (const side of [-1, 1]) { const into = { pos: [], nor: [], tri: [] }, onSac = (p) => { for (let i = 0; i < 8; i++) p.addScaledVector(outward(sacsOut, p.toArray()), -sacsOut(p.x, p.y, p.z) + 0.015); return p; };
    const way = (P) => { const c = new THREE.CatmullRomCurve3(P.map((p) => V(p[0] * side, p[1], p[2])), false, 'centripetal'), Q = range(17, (i) => onSac(c.getPoint(i / 16))).filter((p) => p.y > 1.0 || p.z < CUT - 0.12); if (Q.length > 5) thread(into, Q, 0.05, 5); };
    way([[1.3, 1.7, 0.1], [0.95, 1.5, 0.6], [0.4, 1.55, 0.95], [0.03, 1.35, 1.1]]); way([[1.3, 1.7, 0.1], [0.9, 1.2, 0.75], [0.45, 1.12, 1], [0.03, 1.08, 1.1]]); way([[0.62, 2, 0.1], [0.62, 1.7, 0.6], [0.55, 1.3, 1], [0.5, 1.0, 0.95]]); way([[1.3, 1.8, 0], [0.9, 2, 0], [0.5, 1.95, 0.3], [0.32, 1.7, 0.6], [0.25, 1.3, 1], [0.2, 1.0, 1.05]]); way([[0.95, 1.9, 0], [0.95, 1.6, 0.5], [0.85, 1.1, 0.6], [0.8, 1.0, 0.5]]);
    for (const h of [-1.0, -0.4, 0.2, 0.8]) way([[1.7, h, 0], [1.3, h + 0.1, -0.7], [0.7, h, -1.5], [0.02, h - 0.1, -1.8]]); for (const h of [0.4, 0.9, 1.35]) way([[h, 1.6, -0.6], [h, 0.8, -1.4], [h, 0, -1.7], [h, -0.9, -1.4], [h * 0.8, -1.5, -0.4]]);
    addS(side < 0 ? 'capIn' : 'capOut', threads(into, paint(side < 0 ? '#4f7fe4' : '#d9493d', { rough: 0.4, coat: 0.4 }), HAIR)); }
  bends(bunch, (p, a, b) => p.multiplyScalar(1 + 0.035 * a + 0.035 * b));

  // ---- the link: a small ring round the end of a tube in the lung, and from there to the large picture of it
  { const c = from.clone().add(HOME), R = 0.42, ring = range(30, (i) => V(c.x + R * cos(i * PI / 15), c.y + R * sin(i * PI / 15), 0.25)), to = [V(SPOT.x - 1.62 * S, SPOT.y + 2.2 * S, 0.45), V(SPOT.x - 1.98 * S, SPOT.y - 0.75 * S, 0.45)], sides = [V(c.x + 0.05, c.y + R, 0.25), V(c.x + 0.1, c.y - R * 0.93, 0.25)], pairs = [...chain(ring, true), ...sides.flatMap((p, k) => chain([p, p.clone().lerp(to[k], 0.3).setZ(1.7), p.clone().lerp(to[k], 0.8).setZ(1.7), to[k]]))];
    const go = (a, b) => { const d = goes(from.clone(), a, b).sub(from), o = pairs.slice(); for (let i = 0; i < o.length; i += 3) if (hypot(o[i] - c.x, o[i + 1] - c.y) < R + 0.05) { o[i] += d.x; o[i + 1] += d.y; o[i + 2] += d.z; } return o; }, l = lines(pairs, stroke(1.7), go(1, 0)); l.userData.also = go(0, 1); model.add(...as('zoom', l)); }

  // ---- the air: white balls. Each has its way from outside down the windpipe; how far along it is changes with the step
  const pearl = paint('#ffffff', { rough: 0.35, coat: 0.5 }), dot = (id, r, mat, where = model) => { const g = new THREE.SphereGeometry(r, 14, 10), m = new THREE.Mesh(g, mat); m.add(new THREE.Mesh(g, THIN)); m.castShadow = false; m.receiveShadow = true; where.add(...as(id, m)); return m; };
  const route = (P) => { const c = new THREE.CatmullRomCurve3(P.map((p) => V(...p)), false, 'centripetal'); return (u) => c.getPointAt(clamp(u)); };
  const down = [[0, MOUTH + 0.1, 0.02], [0, 4.2, 0.02], [0, 2.9, 0.04], [0, 2.3, 0.08]], Z = 0.16;
  const WAYS = { // where each kind of ball ends
    newa: [[-0.6, 1.5, 0], [-1.25, 0.95, 0], [-1.8, 0.45, -0.1]], newb: [[-0.6, 1.5, 0], [-1.25, 0.95, 0], [-1.8, 0.45, -0.1]],
    newc: [[0.75, 1.52, 0.1], [1.4, 1.14, 0.1], [1.95, 1.32, 0.1], [2.33, 1.72, Z], [2.3, 2.15, Z + 0.05], [2.08, 2.65, Z]], newd: [[0.75, 1.52, 0.1], [1.4, 1.14, 0.1], [1.95, 1.32, 0.1], [2.5, 1.18, Z], [2.98, 0.98, Z]],
    newe: [[0.75, 1.52, 0.1], [1.4, 1.12, 0.1], [1.75, 0.72, 0.1], [2.05, -0.1, 0.1], [2.25, -0.8, Z], [2.6, -1.2, Z], [2.95, -1.45, Z]], newf: [[0.75, 1.52, 0.1], [1.4, 1.12, 0.1], [1.75, 0.72, 0.1], [2.02, 0, Z], [2.5, -0.2, Z], [2.9, -0.55, Z]],
  };
  // [part, way, where it waits outside, how far after breathing in, and after the ribs]
  const AIR = [['newc2', 'newc', [0.0, 6.05], 1, 1], ['newe1', 'newe', [-0.42, 6.3], 1, 1], ['newa1', 'newa', [0.5, 6.42], 1, 1], ['newb2', 'newf', [0.02, 6.72], 0.97, 1], ['newc1', 'newd', [-0.95, 6.55], 0.92, 1], ['newa2', 'newe', [1.1, 6.62], 0.7, 0.86], ['newb1', 'newa', [0.55, 6.95], 0.86, 1], ['newe2', 'newc', [-0.5, 6.98], 0.56, 0.84], ['newb1', 'newf', [-1.5, 6.82], 0.46, 0.8], ['newe2', 'newe', [1.65, 6.9], 0.33, 0.585], ['newa2', 'newd', [0.05, 7.28], 0.26, 0.83], ['newe2', 'newe', [-1.05, 7.22], 0.14, 0.47], ['newa2', 'newa', [1.12, 7.2], 0.06, 0.74], ['newb1', 'newc', [1.75, 7.45], 0, 0.4], ['newb1', 'newe', [-1.75, 7.4], 0, 0.22]];
  const air = AIR.map(([id, w, [x, y], g2, g3], i) => ({ m: dot(id, 0.165, pearl), at: route([[x, y - 0.25, 0.1], ...down, ...WAYS[w]]), g2, g3, i }));
  const still = [[1.35, 3.0], [1.75, 1.95], [3.35, 0.35], [1.55, -0.45], [3.35, -1.95], [1.75, -1.15]].filter(([x, y]) => inLung(x, y) > 0.2).map(([x, y], i) => ({ m: dot(`air${6 + (i % 5)}`, 0.165, pearl), p: V(x, y, 0.06) }));

  // ---- the gases, large as balls: oxygen green, carbon dioxide grey. [part, from, to at step 4, at step 5]
  const green = paint('#2f9a6c', { rough: 0.4, coat: 0.4 }), grey = paint('#77808f', { rough: 0.4, coat: 0.4 }), Q = 0.42;
  const L = (u) => { const p = laneAt.getPointAt(u); return [p.x, p.y]; };
  const GAS = [['ox1', green, [0.12, 0.18]], ['ox2', green, [0.98, -0.25], L(0.625)], ['ox3', green, [0.35, -0.85], L(0.735)], ['ox4', green, [-0.6, -0.6], L(0.51)], ['ox4', green, [1.0, 0.62], L(0.847)], ['ox3', green, [-0.35, 0.45]],
    ['co1', grey, L(0.24), [-0.95, 0.35], [-0.35, 0.95]], ['co3', grey, L(0.35), [-0.72, -0.2], [0, 2.35]], ['co3', grey, L(0.43), [0.1, -0.5], [0, 3.5]], ['co2', grey, L(0.13)]];
  const gas = GAS.map(([id, mat, a, b = a, c = b]) => ({ m: dot(id, 0.15, mat, bunch), a: V(...a, Q), b: V(...b, Q), c: V(...c, c[1] > 1.5 ? 0 : Q) }));
  // ---- the red cells: small discs with a dip on both faces, dark blue on the way in as in books, red once they have oxygen
  const disc = new THREE.LatheGeometry([[0, 0.03], [0.07, 0.035], [0.125, 0.062], [0.185, 0.03], [0.185, -0.03], [0.125, -0.062], [0.07, -0.035], [0, -0.03]].map(([x, y]) => new THREE.Vector2(max(x, 1e-4), -y)), 16).rotateX(PI / 2 - 0.3).scale(1.12, 1.12, 1.12), ROOM = 9, cells = [];
  for (let i = -7; i < ROOM; i++) for (const [id, c, red] of (i < -2 ? [0] : [0, 1]).map((k) => [['cell1', '#2f4fae', false], ['cell5', '#c22f27', true]][k])) { const m = new THREE.Mesh(disc, paint(c, { rough: 0.45, coat: 0.3 })); m.add(new THREE.Mesh(disc, HAIR)); m.castShadow = false; m.receiveShadow = true; bunch.add(...as(id, m)); m.position.z = 0; cells.push({ m, i, red }); }

  // ---- arrows for what moves
  const arrow = (id, P, o) => { const m = bent(P.map((p) => V(...p)), WAY, o); m.castShadow = m.receiveShadow = false; model.add(...as(id, m)); return m; }, BOLD = { r: 0.15, head: 0.38, long: 0.6 };
  const PLACES = [-1.75, 1.75].map((x) => x + HOME.x), downs = PLACES.map((x) => arrow('down', [[x, 0.85, 0], [x, 0.1, 0], [x, -0.65, 0]], BOLD)), ups = PLACES.map((x) => arrow('up', [[x, -0.65, 0], [x, 0.1, 0], [x, 0.85, 0]], BOLD));
  const lifts = [-1, 1].map((s) => arrow(s < 0 ? 'lift1' : 'lift2', [[s * 5.05, -3.1, 0.6], [s * 5.45, -2.2, 0.6], [s * 5.62, -1.1, 0.6]].map(([x, y, z]) => [x + HOME.x, y, z]), BOLD));

  const also = { value: 0 }, share = (t) => ({ a: step(0.05, 0.95, t) * (1 - step(4.05, 4.85, t)), b: step(2.05, 2.95, t) * (1 - step(4.05, 4.85, t)) });
  const here = (p, t) => { const { a, b } = share(t); return goes(p, 0, 0).add(goes(p, a, 0).sub(goes(p, 0, 0))).add(goes(p, 0, b).sub(goes(p, 0, 0))).add(HOME); };
  const inBunch = (x, y, z, t) => { const { a, b } = share(t); return V(x, y, z).multiplyScalar(S * (1 + 0.035 * a + 0.035 * b)).add(SPOT); };
  return { model, steps: 5, squeeze, also, floor: -5.3, times: [1500, 2600, 1800, 2600, 2400], lit: { sacs: 0.5, dia: 0.75, ...Object.fromEntries([...AIR.map(([id]) => [id, 0.85]), ...range(10, (i) => [`rib${i + 1}`, 0.8])]) },
    small: { cell5: { at: laneAt.getPointAt(5.5 / ROOM).multiplyScalar(S).add(SPOT), room: 0.25 }, heart: { at: (t) => here(V(0.55, -0.8, 1.85), t), room: 0.6, beside: [10, 215], wide: true }, ring3: { at: V(0.22, 5.16, PIPE + 0.08).add(HOME), room: 0.25 }, ox1: { at: V(0.12, 0.16, Q + 0.14).multiplyScalar(S * 1.035).add(SPOT), room: 0.2 } },
    simplified: 'A ball stands for much air. The left lung is cut open, the right one is whole. Left out are most tubes, the lungs’ own large blood vessels, the breastbone and the belly. Blood is never really blue. The tubes, the capillary and the gap round the lungs are far too wide. A bunch has more air sacs than this, and their walls are far thinner.',
    view: { yaw: 0.06, pitch: 0.12, dist: 29.5, look: V(-0.05, 1.05, 0), reach: 7.6 },
    pose(t) {
      const { a, b } = share(t); squeeze.value = a; also.value = b;
      for (const { m, at, g2, g3, i } of air) { const d = 0.012 * i, g = g2 * step(1.02 + d, 1.98, t) + (g3 - g2) * step(2.1, 2.98, t) - g3 * step(4.12, 4.98 - d, t); m.position.copy(here(at(g), t)); }
      for (const { m, p } of still) m.position.copy(here(p, t));
      const grown = 1 + 0.035 * a + 0.035 * b, k = step(3.15, 3.9, t), l = step(4.05, 4.95, t); for (const { m, a, b, c } of gas) m.position.copy(a).lerp(b, k).lerp(c, l).multiplyScalar(grown);
      const gone = t + step(3, 4, t); for (const { m, i, red } of cells) { const s = (i + 0.5 + gone) / ROOM; m.position.copy(laneAt.getPointAt(clamp(s))).multiplyScalar(grown); m.visible = s > 0.03 && s < 0.97 && s > 0.49 === red; }
      for (const m of downs) { m.visible = t > 0.25 && t < 1.05; m.position.y = -2.35 - 0.95 * step(0.1, 1, t); m.position.z = 3.1; }
      for (const m of ups) { m.visible = t > 4.25; m.position.y = -3.3 + 0.95 * step(4.1, 4.9, t); m.position.z = 3.1; }
      for (const m of lifts) { m.visible = t > 2.2 && t < 3.05; m.position.y = -0.25 + 0.45 * step(2.1, 3, t); }
    },
    names(t) {
      return [{ id: 'rib6', at: here(wallAt(1, opens(1) + 0.1, high(5), 0.15), t), dx: 120, dy: 20, near: 11 }, { id: 'muscle', at: here(wallAt(-1, opens(-1) + 0.07, high(4) - 0.41, 0.08), t), dx: -130, dy: -10, near: 11 }, { id: 'dia', at: here(V(-2.6, domeAt(-2.6, 2.05, false), 2.05), t), dx: -210, dy: 30, near: 14 },
        { id: 'lungR', at: here(V(-2.3, 1.9, 1.35), t), dx: -170, dy: -60, near: 14 }, { id: 'bore0', at: here(V(0.1, 4.98, PIPE + 0.02), t), dx: -120, dy: -20, near: 9 }, { id: 'bore2', at: here(V(1.02, 1.36, -0.1), t), dx: t > 2.1 && t < 3.2 ? 150 : 190, dy: t > 2.1 && t < 3.2 ? 208 : 150, near: 9 },
        { id: 'sacRoom', at: inBunch(0.72, -0.62, -0.3, t), dx: 110, dy: 120, near: 9 }, { id: 'capOut', at: inBunch(laneAt.getPointAt(0.779).x, laneAt.getPointAt(0.779).y, 0.05, t), dx: 100, dy: -50, near: 9 }];
    } };
}

/** The fine net on the skin of a lung: the edges of its smallest pieces, as short thin lines. */
function net({ pos, tri }, keep) {
  const at = [], n = pos.length / 3, used = new Uint8Array(n); for (const i of tri) used[i] = 1;
  for (let k = 0; k < 6000 && at.length < 190; k++) { const i = (chance() * n) | 0, p = V(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); if (used[i] && p.z > -0.6 && at.every((q) => q.distanceTo(p) > 0.36)) at.push(p); }
  const near = (p) => { let [a, b, i] = [9, 9, 0]; at.forEach((q, k) => { const d = p.distanceTo(q); if (d < a) { b = a; a = d; i = k; } else if (d < b) b = d; }); return [a, b, i]; }, out = [], owner = new Map(), of = (i) => { if (!owner.has(i)) owner.set(i, near(V(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]))[2]); return owner.get(i); };
  for (let i = 0; i < tri.length; i += 3) { const v = [tri[i], tri[i + 1], tri[i + 2]], o = v.map(of), mid = (a, b) => V(...[0, 1, 2].map((q) => (pos[3 * a + q] + pos[3 * b + q]) / 2)); if (min(...v.map((k) => pos[3 * k + 2])) < -0.3 || !v.every((k) => keep(pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]))) continue; const c = [[0, 1], [1, 2], [2, 0]].filter(([a, b]) => o[a] !== o[b]).map(([a, b]) => mid(v[a], v[b])); if (c.length === 2) out.push(c); }
  const key = (p) => p.toArray().map((x) => x.toFixed(4)).join(), all = new Map(), next = new Map(); for (const [a, b] of out) for (const [p, q] of [[a, b], [b, a]]) { all.set(key(p), p); next.set(key(p), [...(next.get(key(p)) ?? []), key(q)]); }
  const seen = new Set(), list = []; for (const f of [...[...next.keys()].filter((k) => next.get(k).length === 1), ...next.keys()]) { if (seen.has(f)) continue; const run = [f]; seen.add(f); for (let k = f; ;) { const m = next.get(k).find((q) => !seen.has(q)); if (!m) break; seen.add(m); run.push(m); k = m; } if (run.length < 4) continue; let P = run.map((k) => all.get(k)); for (let r = 0; r < 5; r++) P = P.map((p, i) => (i && i < P.length - 1 ? p.clone().multiplyScalar(2).add(P[i - 1]).add(P[i + 1]).multiplyScalar(0.25) : p)); list.push(...chain(P.filter((_, i) => i % 2 === 0 || i === P.length - 1))); }
  return lines(list, stroke(0.8, '#cf7f77', 0.0008));
}
