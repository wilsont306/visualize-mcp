// Round things that are cut open along their axis: an outline turned round the x axis, with a pale flat face where it is cut, and arrows
// that go round such a thing. An angle of 0 looks at us (+z), a quarter turn is up (+y).
import { THREE, V, LINE } from './kit.js';
import { lines, chain, stroke } from './parts.js';
const { PI, cos, sin, hypot, tan, atan2, abs, min, ceil } = Math;
export const TURN = PI / 180;
export const on = (x, r, a) => V(x, r * sin(a), r * cos(a));

/** An outline [x, r, how round this corner is] as places with the way the surface looks there. A corner with no roundness that turns
 *  little is part of a bend, and one that turns much stays sharp. */
export function outline(corners, closed = true) {
  const n = corners.length, area = corners.reduce((s, [x, r], i) => { const [a, b] = corners[(i + 1) % n]; return s + x * b - a * r; }, 0), side = area > 0 ? 1 : -1, out = [];
  corners.forEach(([x, r, round = 0], i) => {
    const p = corners[(i + n - 1) % n], q = corners[(i + 1) % n], u = [x - p[0], r - p[1]], v = [q[0] - x, q[1] - r], lu = hypot(...u), lv = hypot(...v), nu = [side * u[1] / lu, -side * u[0] / lu], nv = [side * v[1] / lv, -side * v[0] / lv];
    if (!closed && i === 0) return out.push([x, r, ...nv]); if (!closed && i === n - 1) return out.push([x, r, ...nu]);
    const turn = atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]);
    if (round) { const k = tan(abs(turn) / 2), R = min(round, 0.49 * lu / k, 0.49 * lv / k), back = R * k, m = 5, A = [x - u[0] / lu * back, r - u[1] / lu * back], convex = side * turn > 0 ? 1 : -1, C = [A[0] - convex * R * nu[0], A[1] - convex * R * nu[1]]; for (let j = 0; j <= m; j++) { const a = turn * j / m, w = [nu[0] * cos(a) - nu[1] * sin(a), nu[0] * sin(a) + nu[1] * cos(a)]; out.push([C[0] + convex * R * w[0], C[1] + convex * R * w[1], ...w]); } }
    else if (abs(turn) < 0.5) { const w = [nu[0] + nv[0], nu[1] + nv[1]], l = hypot(...w); out.push([x, r, w[0] / l, w[1] / l]); } else out.push([x, r, ...nu], [x, r, ...nv]);
  });
  return out;
}
const mesh = (pos, nor, tri, mat, line) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(tri); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; if (line) m.add(new THREE.Mesh(g, line)); return m; };
/** The outline turned from angle a to b. face: the paint of the cut, at both ends. closed: false for a sheet that is a part of a whole. */
export function lathe(corners, a, b, mat, { face = null, closed = true, line = LINE, ink = 1.25, fine = 4 } = {}) {
  const P = outline(corners, closed), k = P.length, n = ceil((b - a) / (fine * TURN)), pos = [], nor = [], tri = [], g = new THREE.Group();
  for (let i = 0; i <= n; i++) { const w = a + (b - a) * i / n; for (const [x, r, nx, nr] of P) { pos.push(x, r * sin(w), r * cos(w)); nor.push(nx, nr * sin(w), nr * cos(w)); } }
  const way = corners.reduce((s, [x, r], i) => { const [c, d] = corners[(i + 1) % corners.length]; return s + x * d - c * r; }, 0) > 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < k - (closed ? 0 : 1); j++) { const p = i * k + j, q = i * k + (j + 1) % k, s = p + k, t = q + k; tri.push(...(way ? [p, s, q, q, s, t] : [p, q, s, q, t, s])); }
  g.add(mesh(pos, nor, tri, mat, line));
  if (face) {
    const flat = P.map(([x, r]) => new THREE.Vector2(x, r)), faces = THREE.ShapeUtils.triangulateShape(flat, []);
    for (const [w, s] of [[a, -1], [b, 1]]) { const at = P.map(([x, r]) => on(x, r, w)), N = [0, s * cos(w), -s * sin(w)]; const probe = V(0, 0, 0); { const [i, j, l] = faces[0]; probe.crossVectors(at[j].clone().sub(at[i]), at[l].clone().sub(at[i])); } const flip = probe.dot(V(...N)) < 0; g.add(mesh(at.flatMap((p) => p.toArray()), at.flatMap(() => N), faces.flatMap(([i, j, l]) => (flip ? [i, l, j] : [i, j, l])), face, null)); if (ink) g.add(lines(chain(at, true), stroke(ink))); }
  }
  return g;
}
/** A line round the axis, from angle a to b. */
export const hoop = (x, r, a, b, mat, n = 90) => lines(chain(Array.from({ length: n + 1 }, (_, i) => on(x, r, a + (b - a) * i / n))), mat);
/** One turn or a part of one of a wire that goes round the axis and on along it: from x0 at angle a to x1 at b. Its cut ends are round and pale. */
export function wind(x0, x1, r, thick, a, b, mat, face, { line = null, fine = 6, sides = 10 } = {}) {
  const n = Math.max(1, ceil((b - a) / (fine * TURN))), pos = [], nor = [], tri = [], g = new THREE.Group();
  for (let i = 0; i <= n; i++) { const w = a + (b - a) * i / n, x = x0 + (x1 - x0) * i / n; for (let j = 0; j < sides; j++) { const q = j / sides * 2 * PI, N = [cos(q), sin(q) * sin(w), sin(q) * cos(w)]; pos.push(x + thick * N[0], (r + thick * sin(q)) * sin(w), (r + thick * sin(q)) * cos(w)); nor.push(...N); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const p = i * sides + j, q = i * sides + (j + 1) % sides; tri.push(p, p + sides, q, q, p + sides, q + sides); }
  g.add(mesh(pos, nor, tri, mat, line));
  for (const [w, x, s] of [[a, x0, -1], [b, x1, 1]]) { const at = Array.from({ length: 14 }, (_, j) => { const q = j / 14 * 2 * PI; return on(x + thick * cos(q), r + thick * sin(q), w); }), N = [0, s * cos(w), -s * sin(w)]; const t = []; for (let j = 1; j < 13; j++) t.push(...(s < 0 ? [0, j, j + 1] : [0, j + 1, j])); g.add(mesh(at.flatMap((p) => p.toArray()), at.flatMap(() => N), t, face, null), lines(chain(at, true), stroke(0.9))); }
  return g;
}
/** An arrow that goes round the axis at x, from angle a to b, either way. */
export function around(x, r, a, b, mat, { thick = 0.13, head = 0.36, long = 0.75, line = LINE } = {}) {
  const L = abs(b - a) * r, tail = 1 - long / L, prof = [[0, 1e-3], [0, thick * 0.6], [0.03, thick], ...Array.from({ length: 28 }, (_, i) => [0.03 + (tail - 0.03) * (i + 1) / 28, thick]), [tail, head], [tail + 0.05 / L, head * 1.02], ...Array.from({ length: 8 }, (_, i) => [tail + 0.05 / L + (1 - tail - 0.05 / L) * (i + 1) / 8, head * (1 - (i + 1) / 8) + 0.004])], k = 20, pos = [], tri = [];
  for (const [s, R] of prof) { const w = a + (b - a) * s; for (let j = 0; j < k; j++) { const q = j / k * 2 * PI; pos.push(...on(x + R * cos(q), r + R * sin(q), w).toArray()); } }
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < k; j++) { const p = i * k + j, q = i * k + (j + 1) % k; tri.push(...(b > a ? [p, p + k, q, q, p + k, q + k] : [p, q, p + k, q, q + k, p + k])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(tri); return { geometry: g, mat, line };
}
