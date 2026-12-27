// Solids told by a function that says how far a point is from their skin (less than 0 is inside): the skin of one, with a flat face where it
// is cut, ink lines on its edges, tubes along lines, and what bends the whole of it in two ways at once.
import { THREE, V, LINE } from './kit.js';
import { clamp } from './field.js';
import { lines, chain } from './parts.js';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
const { PI, sin, cos, hypot, min, max, abs, ceil } = Math;

/** The skin where value(x, y, z) goes through 0, found on a grid of step h from lo to hi: { pos, tri }. */
export function skin(value, lo, hi, h) {
  const n = lo.map((a, k) => ceil((hi[k] - a) / h) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k), F = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[at(i, j, k)] = value(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h) || 1e-6;
  const order = [0, 1, 3, 2, 4, 5, 7, 6].map((b) => at(b & 1, (b >> 1) & 1, b >> 2)), pos = [], tri = [], known = new Map();
  const ends = [[0, 1], [1, 2], [3, 2], [0, 3], [4, 5], [5, 6], [7, 6], [4, 7], [0, 4], [1, 5], [2, 6], [3, 7]].map(([a, b]) => [order[a], order[b]]);
  const point = (o, e) => { const a = o + ends[e][0], b = o + ends[e][1], key = a * 8 + (b - a === 1 ? 0 : b - a === n[0] ? 1 : 2); if (!known.has(key)) { const t = clamp(F[a] / (F[a] - F[b]), 0.02, 0.98); known.set(key, pos.length / 3); for (const [q, s] of [[0, 1], [1, n[0]], [2, n[0] * n[1]]]) { const g = (m) => lo[q] + h * ((q === 2 ? (m / s) | 0 : ((m / s) | 0) % n[q])); pos.push(g(a) + t * (g(b) - g(a))); } } return known.get(key); };
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const o = at(i, j, k); let c = 0; for (let b = 0; b < 8; b++) if (F[o + order[b]] < 0) c |= 1 << b;
    if (!edgeTable[c]) continue;
    for (let t = c * 16; triTable[t] !== -1; t += 3) { const [a, b, d] = [0, 1, 2].map((s) => point(o, triTable[t + s])); if (a !== b && b !== d && a !== d) tri.push(a, b, d); }
  }
  return { pos, tri };
}
/** The way out of a solid at a point. */
export const outward = (value, [x, y, z], e = 0.02) => V(value(x + e, y, z) - value(x - e, y, z), value(x, y + e, z) - value(x, y - e, z), value(x, y, z + e) - value(x, y, z - e)).normalize();

/** A mesh of points, faces and colours. looks(x, y, z): which way it looks there; without it that is found from its faces. */
export function shape(pos, tri, mat, { looks = null, colour = null, line = LINE, flip = null } = {}) {
  const used = new Map(), P = [], T = []; for (const i of tri) { if (!used.has(i)) { used.set(i, P.length / 3); P.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); } T.push(used.get(i)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const n = P.length / 3;
  if (looks) {
    const N = []; for (let i = 0; i < n; i++) N.push(...looks(P[3 * i], P[3 * i + 1], P[3 * i + 2]).toArray());
    let turn = 0; const [a, b, c] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]; for (let i = 0; i < T.length; i += 3 * ceil(T.length / 1500)) { a.fromArray(P, 3 * T[i]); b.fromArray(P, 3 * T[i + 1]).sub(a); c.fromArray(P, 3 * T[i + 2]).sub(a); turn += Math.sign(b.cross(c).dot(V(...N.slice(3 * T[i], 3 * T[i] + 3)))); }
    if (turn < 0) for (let i = 0; i < T.length; i += 3) [T[i], T[i + 1]] = [T[i + 1], T[i]];
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  } else if (flip) for (let i = 0; i < T.length; i += 3) [T[i], T[i + 1]] = [T[i + 1], T[i]];
  g.setIndex(T); if (!looks) g.computeVertexNormals();
  if (colour) { const K = []; for (let i = 0; i < n; i++) colour(P[3 * i], P[3 * i + 1], P[3 * i + 2]).toArray(K, 3 * i); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); }
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; if (line) m.add(new THREE.Mesh(g, line)); return m;
}
/** Faces for which every corner is `inside`, and the others. */
export function parted({ pos, tri }, inside) { const yes = [], no = [], on = new Uint8Array(pos.length / 3); for (let i = 0; i < on.length; i++) on[i] = inside(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]) ? 1 : 0; for (let i = 0; i < tri.length; i += 3) (on[tri[i]] && on[tri[i + 1]] && on[tri[i + 2]] ? yes : no).push(tri[i], tri[i + 1], tri[i + 2]); return [yes, no]; }

/** The same, but with the faces cut through exactly where a value goes through 0: [pos, those above 0, those below]. */
export function sliced({ pos, tri }, value) {
  const P = Array.from(pos), v = range3(pos).map((p) => value(...p)), known = new Map(), out = [[], []];
  const cross = (a, b) => { const key = a < b ? `${a} ${b}` : `${b} ${a}`; if (!known.has(key)) { const t = v[a] / (v[a] - v[b]); known.set(key, P.length / 3); for (let q = 0; q < 3; q++) P.push(pos[3 * a + q] + t * (pos[3 * b + q] - pos[3 * a + q])); } return known.get(key); };
  for (let i = 0; i < tri.length; i += 3) for (const s of [0, 1]) { const ring = []; for (let k = 0; k < 3; k++) { const [a, b] = [tri[i + k], tri[i + ((k + 1) % 3)]], on = v[a] > 0 === !s; if (on) ring.push(a); if (on !== (v[b] > 0 === !s)) ring.push(cross(a, b)); } for (let k = 2; k < ring.length; k++) out[s].push(ring[0], ring[k - 1], ring[k]); }
  return [P, ...out];
}
const range3 = (pos) => Array.from({ length: pos.length / 3 }, (_, i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]);

/** Pairs of keys as long lines of keys, the closed ones first. */
function runs(pairs) {
  const next = new Map(); for (const [a, b] of pairs) for (const [p, q] of [[a, b], [b, a]]) next.set(p, [...(next.get(p) ?? []), q]);
  const seen = new Set(), out = []; const from = [...[...next.keys()].filter((k) => next.get(k).length === 1), ...next.keys()];
  for (const first of from) { if (seen.has(first)) continue; const run = [first]; seen.add(first); for (let k = first; ;) { const n = next.get(k).find((m) => !seen.has(m)); if (n === undefined) break; seen.add(n); run.push(n); k = n; } out.push({ run, closed: run.length > 2 && next.get(first).includes(run.at(-1)) }); }
  return out;
}
function even(P, closed, times) { for (let r = 0; r < times; r++) P = P.map((p, i) => (!closed && (i === 0 || i === P.length - 1) ? p : p.clone().multiplyScalar(2).add(P[(i + 1) % P.length]).add(P[(i + P.length - 1) % P.length]).multiplyScalar(0.25))); return P; }
/** The lines round some faces, made smooth: lists of points. */
export function edges(pos, tri, { times = 6, least = 8 } = {}) {
  const many = new Map(); for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) { const [a, b] = [tri[i + k], tri[i + ((k + 1) % 3)]], key = a < b ? `${a} ${b}` : `${b} ${a}`; many.set(key, (many.get(key) ?? 0) + 1); }
  return runs([...many].filter(([, n]) => n === 1).map(([k]) => k.split(' ').map(Number))).filter(({ run }) => run.length >= least).map(({ run, closed }) => ({ closed, P: even(run.map((i) => V(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2])), closed, times) }));
}
/** The lines on some faces where a value goes through 0. */
export function creases(pos, tri, value, { times = 6, least = 8, keep = () => true } = {}) {
  const at = new Map(), val = new Map(), of = (i) => { if (!val.has(i)) val.set(i, value(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2])); return val.get(i); }, pairs = [];
  for (let i = 0; i < tri.length; i += 3) { const ends = []; for (let k = 0; k < 3; k++) { const [a, b] = [tri[i + k], tri[i + ((k + 1) % 3)]].sort((p, q) => p - q), [u, v] = [of(a), of(b)]; if (u > 0 === v > 0) continue; const key = `${a} ${b}`; if (!at.has(key)) at.set(key, V(...[0, 1, 2].map((q) => pos[3 * a + q] + (pos[3 * b + q] - pos[3 * a + q]) * (u / (u - v))))); ends.push(key); } if (ends.length === 2 && ends.every((e) => keep(at.get(e)))) pairs.push(ends); }
  return runs(pairs).filter(({ run }) => run.length >= least).map(({ run, closed }) => ({ closed, P: even(run.map((k) => at.get(k)), closed, times) }));
}
export const inked = (list, mat) => lines(list.flatMap(({ P, closed }) => chain(P, closed)), mat);

/** How far a point is from round tubes: each a list of [x, y, z, radius]. k: how softly they go over into each other. */
export function tubes(list, k = 0.12) {
  const parts = list.flatMap((pts) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2])), false, 'centripetal'), m = pts.length - 1, n = 5 * m, s = Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * m, j = min(m - 1, u | 0), p = c.getPoint(i / n); return [p.x, p.y, p.z, pts[j][3] + (pts[j + 1][3] - pts[j][3]) * (u - j)]; }); return [s]; });
  const one = (s, x, y, z) => { let best = 9; for (let i = 0; i < s.length - 1; i++) { const a = s[i], b = s[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], u = clamp(((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez)); best = min(best, hypot(x - a[0] - ex * u, y - a[1] - ey * u, z - a[2] - ez * u) - a[3] - (b[3] - a[3]) * u); } return best; };
  return (x, y, z, wide = 0) => { let d = 9; for (const s of parts) { const e = one(s, x, y, z) - wide, h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * 0.25; } return d; };
}
/** One round thread along points, r(s) thick, with k sides: added to { pos, nor, tri }. */
export function thread(into, P, r, k = 8) {
  const n = P.length - 1, o = into.pos.length / 3; let X = null;
  for (let i = 0; i <= n; i++) { const T = P[min(n, i + 1)].clone().sub(P[max(0, i - 1)]).normalize(), up = X ?? (abs(T.z) > 0.9 ? V(0, 1, 0) : V(0, 0, 1)); X = up.clone().addScaledVector(T, -up.dot(T)).normalize(); const Y = T.clone().cross(X), R = typeof r === 'function' ? r(i / n) : r; for (let j = 0; j < k; j++) { const a = (j / k) * 2 * PI, d = X.clone().multiplyScalar(cos(a)).addScaledVector(Y, sin(a)); into.nor.push(...d.toArray()); into.pos.push(...P[i].clone().addScaledVector(d, R).toArray()); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = o + i * k + j, b = o + i * k + ((j + 1) % k); into.tri.push(a, b, a + k, b, b + k, a + k); }
  for (const [i, s] of [[0, -1], [n, 1]]) for (let j = 1; j < k - 1; j++) { const a = o + i * k; into.tri.push(...(s < 0 ? [a, a + j + 1, a + j] : [a, a + j, a + j + 1])); }
  return into;
}
export function threads(into, mat, line) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(into.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(into.nor, 3)); g.setIndex(into.tri); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; if (line) m.add(new THREE.Mesh(g, line)); return m; }

/** Gives everything in a thing two ways to go, which `squeeze` and `also` set: to(point, a, b) says where a point is with these shares. */
export function bends(thing, to) {
  thing.traverse((o) => {
    if (!o.isMesh || (o.material.type === 'ShaderMaterial' && !o.geometry.isInstancedBufferGeometry)) return;
    const g = o.geometry, went = (list, a, b) => { const out = new Float32Array(list.length); for (let i = 0; i < list.length; i += 3) to(V(list[i], list[i + 1], list[i + 2]), a, b).toArray(out, i); return out; };
    if (g.isInstancedBufferGeometry) { const all = Array.from(g.attributes.a.data.array), one = lines(all, o.material, Array.from(went(all, 1, 0))); o.geometry = one.geometry; o.userData.also = went(all, 0, 1); return; }
    const p = g.attributes.position.array; g.morphAttributes.position = [new THREE.BufferAttribute(went(p, 1, 0), 3)]; o.userData.also = went(p, 0, 1);
  });
  return thing;
}
