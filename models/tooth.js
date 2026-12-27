// A back tooth of the lower jaw, its front half cut away. The tooth is cut at z = 0, the gum and the bone a little farther back, so that one
// sees the round side of the roots and the fibres that hold them. Behind the cut lie real hollows: the pulp, and the hole that decay eats.
// Its moments are the steps of the picture: 0 healthy, 1 a pit in the enamel, 2 a wide patch of soft dentin under it, 3 the patch is larger and its middle has fallen out, 4 it has reached the pulp and
// pus lies at the root, 5 drilled out and filled.
// x to the right, y up from the neck of the tooth, z to us. Most lines are told for the right side and mirrored.
import { THREE, V, FINE } from './kit/kit.js';
import { step, clamp } from './kit/field.js';
import { squeeze, moving, lines, stroke, chain, HULL, NEAR } from './kit/parts.js';
import { thread, threads } from './kit/solids.js';
const { PI, sin, cos, hypot, atan2, max, min, sqrt, abs, sign, exp } = Math;
const TAU = 2 * PI, ZB = -0.42; // ZB: the cut through gum and bone
const rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t));
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
const mix = (a, b, t) => a + (b - a) * t;
let seed = 5; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wave = (x, y, z) => (sin(2.1 * x + 1.3 * sin(1.7 * y + z)) + sin(2.7 * y + 1.1 * sin(1.9 * z + x)) + sin(2.3 * z + 1.2 * sin(2.2 * x + y))) / 3;

// ---- paints
const flesh = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5, ...o });
const FLESH = flesh(), DULL = flesh({ roughness: 0.8, clearcoat: 0 }), WET = flesh({ roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 0.65 }), GLASS = flesh({ roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.85 });
const plain = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.5, ...o });
const as = (id, o) => { o.userData.id = id; return o; };
function normals(pos, tri) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(tri); g.computeVertexNormals(); return Array.from(g.attributes.normal.array); }

// ---- lines in the plane, as [x, y]
/** A smooth line through points: at(q), q from 0 to 1 along it. */
function curve(pts, n = 300) { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), false, 'centripetal'), P = c.getSpacedPoints(n).map((p) => [p.x, p.y]); return { P, at: (q) => { const f = clamp(q) * n, i = min(n - 1, f | 0), [a, b] = [P[i], P[i + 1]]; return [mix(a[0], b[0], f - i), mix(a[1], b[1], f - i)]; } }; }
/** Where a line goes through a value of x (k = 0) or y (k = 1), looked for from its start: the share along it. */
function cross({ P }, k, v) { for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i][k], P[i + 1][k]]; if (a !== b && (a - v) * (b - v) <= 0) return (i + (v - a) / (b - a)) / (P.length - 1); } return abs(P[0][k] - v) < abs(P.at(-1)[k] - v) ? 0 : 1; }
/** Both roots lean a little to the back of the mouth. */
const lean = (x, y) => x + 0.3 * clamp((-y - 1) / 5.7) ** 2;
const side = (s, [x, y]) => [lean(s * x, y), y];

const EDJ = curve([[0, 2.32], [0.5, 2.42], [1.05, 2.72], [1.55, 2.9], [2.0, 2.62], [2.32, 1.8], [2.52, 0.8], [2.65, 0]]); // where enamel lies on dentin
const ROOF = curve([[0, 0.85], [0.45, 0.93], [0.9, 1.32], [1.18, 1.5], [1.4, 1.25], [1.52, 0.6], [1.6, 0]]); // the pulp's roof with its horn, and its side
const CANAL_OUT = curve([[1.6, 0], [1.7, -1], [1.86, -2.2], [2.03, -3.8], [2.05, -5.2], [1.94, -6.72]]);
const CANAL_IN = curve([[0, -0.85], [0.55, -0.95], [0.98, -1.45], [1.25, -2.3], [1.48, -3.8], [1.6, -5.2], [1.64, -6.72]]);
const ROOT_OUT = curve([[2.65, 0], [2.69, -1.2], [2.7, -2.6], [2.68, -4.2], [2.56, -5.5], [2.28, -6.4], [1.95, -6.75]]);
const ROOT_IN = curve([[0, -2.3], [0.36, -2.46], [0.7, -3.0], [0.95, -4.0], [1.12, -5.2], [1.36, -6.3], [1.63, -6.75]]);
const edjY = (x) => EDJ.at(cross(EDJ, 0, min(abs(x), 2.6)))[1], roofY = (x) => (x = abs(x), x > 1.58 ? 0 : ROOF.at(cross(ROOF, 0, x))[1]);

// ---- the crown: how far it reaches in each direction, and how high it is on top, with its cusps and grooves
const reachAt = (a) => { const x = abs(cos(a)), z = abs(sin(a)); return ((x / 3.2) ** 2.7 + (z / 3.0) ** 2.7) ** (-1 / 2.7) * (1 - 0.05 * exp(-(((a - PI / 2) / 0.16) ** 2))); };
const GROOVES = [range(25, (i) => { const x = -2 + i / 6; return [x, -0.16 - 0.1 * cos(2.4 * x)]; }), [[0.02, -0.2], [0.1, -0.8], [0.03, -1.5], [0.1, -2.3], [0.04, -2.9]], [[-1.95, -0.2], [-2.3, -0.65]], [[1.95, -0.2], [2.3, -0.6]]].map((l) => l.map(([x, z]) => [x, z]));
const awayFrom = (line, x, z) => { let best = 9; for (let i = 0; i < line.length - 1; i++) { const [a, b] = [line[i], line[i + 1]], ex = b[0] - a[0], ez = b[1] - a[1], u = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)); best = min(best, hypot(x - a[0] - ex * u, z - a[1] - ez * u)); } return best; };
const hill = (x, z, X, Z, h, wx, wz) => h * exp(-(((x - X) / wx) ** 2) - ((z - Z) / wz) ** 2);
function topAt(x, z) {
  let y = 3.3 + hill(x, z, 1.62, -1.5, 1.15, 0.98, 0.95) + hill(x, z, -1.66, -1.55, 1.25, 1.0, 0.95) + hill(x, z, 2.05, 0.15, 0.72, 0.8, 0.9) + hill(x, z, -2.05, 0.15, 0.75, 0.8, 0.9);
  y += 0.1 * sin(5.2 * atan2(z + 1.5, abs(x) - 1.65)) * exp(-((hypot(abs(x) - 1.65, z + 1.5) - 0.85) ** 2) / 0.16);
  const d = min(...GROOVES.map((g) => awayFrom(g, x, z))); return y - 0.26 * exp(-((d / 0.13) ** 2)) * step(0, 0.35, hypot(x, z)) - 0.1 * exp(-(((d - 0) / 0.35) ** 2));
}
const EDGE = 0.8; // the top goes so far out, then the side begins
function crownAt(r, a) { const R = reachAt(a) * EDGE; r = min(r, R); return [r * cos(a), topAt(r * cos(a), -r * sin(a)), -r * sin(a)]; }
function sideAt(u, a) { // from the rim of the top, over the round shoulder, down to the neck
  const R = reachAt(a), p = crownAt(9, a), q = crownAt(R * (EDGE - 0.12), a), up = (f, y) => V(f * R * cos(a), y, -f * R * sin(a)), y = p[1];
  const c = new THREE.CatmullRomCurve3([V(...q), V(...p), up(0.915, y - 0.3), up(0.985, mix(y, 1.7, 0.5)), up(1, 1.75), up(0.97, 1.0), up(0.9, 0.35), up(0.828, -0.06)], false, 'centripetal'); return c.getPoint(mix(1 / 7, 1, u)).toArray();
}
const topY = (x) => (abs(x) < reachAt(0) * EDGE ? topAt(x, 0) : 0);

// ---- the hole at each of its six states. h: how wide it is open, hb: how wide at the foot of its shaft, w: how wide the cave is, m: how far decay reaches beyond
const HOLE = [{ h: 0.1, hb: 0.06, pit: 0.03, w: 0.3, m: 0.04, wd: 0.36 }, { h: 0.4, hb: 0.24, pit: 0.52, w: 0.3, m: 0.33, wd: 0.36 }, { h: 0.36, hb: 0.3, w: 0.36, y: 2.25, p: 2, m: 0.16, wd: 1.68, yd: 1.36, pd: 2.7 },
  { h: 0.38, hb: 0.34, w: 1.2, y: 1.66, p: 2.4, m: 0.2, wd: 2.02, yd: 1.2, pd: 2.05 }, { h: 0.9, hb: 0.98, w: 1.88, y: 0.32, p: 2.3, m: 0.2, wd: 2.1, yd: 0.1, pd: 1.6 }, { h: 1.05, hb: 1.12, w: 2.08, m: 0.01, wd: 2.09 }];
const FLAT = 0.6, KNEE = 1.52; // the drilled hole: level with this height in the pulp's room, and from there out to the enamel
const floorAt = (k, x) => { const o = HOLE[k]; x = abs(x); if (k < 2) return edjY(x) - 0.004; if (x >= o.w) return edjY(x); if (k === 5) return x < KNEE ? FLAT : mix(FLAT, edjY(o.w), (x - KNEE) / (o.w - KNEE)); return min(edjY(x), o.y + (edjY(o.w) - o.y) * (x / o.w) ** o.p); };
const deepAt = (k, x) => { const o = HOLE[k]; x = abs(x); if (k < 2) return edjY(x) - 0.012; if (k === 5) return floorAt(5, x); const y = min(edjY(x), o.yd + (edjY(o.wd) - o.yd) * min(1, x / o.wd) ** o.pd); return x > 1.55 ? y : k === 4 && roofY(x) > floorAt(4, x) ? floorAt(4, x) : max(y, roofY(x) + (k < 4 ? 0.05 : -0.02), k === 4 ? 0 : -9); }; // how far down the dentin is damaged
const rimAt = (k, a) => HOLE[k].h * (1 + (k === 4 ? 0.13 * sin(5 * a) * sin(a) + 0.08 * sin(9 * a) * sin(a) : k === 5 ? 0.12 * sin(a) : 0.1 * sin(3 * a) * sin(a)));
const footAt = (k, x) => (k < 2 ? topY(0) - HOLE[k].pit + 0.4 * HOLE[k].pit * (abs(x) / HOLE[k].hb) ** 2 : edjY(x)); // where the shaft in the enamel ends
/** The line on top of the enamel in the cut, from the middle of the hole to the neck, and below it the line where dentin begins. */
const N_FOOT = 5, N_WALL = 6, N_TOP = 26, N_SIDE = 26;
function enamelLines(k, s) {
  const o = HOLE[k], A = [], B = [], under = (x) => [s * x, edjY(x)], qh = cross(EDJ, 0, o.h), a = s > 0 ? 0 : PI;
  for (let i = 0; i < N_FOOT; i++) { const x = o.hb * (i + 0.02) / N_FOOT; A.push([s * x, footAt(k, x) + (k < 2 ? 0 : 0.0015)]); B.push(under(x)); }
  for (let i = 0; i < N_WALL; i++) { const f = i / N_WALL, x = mix(o.hb, o.h, f); A.push([s * x, mix(footAt(k, o.hb), topY(o.h), f)]); B.push(under(mix(o.hb, o.h, f))); }
  const R = reachAt(a) * EDGE; for (let i = 0; i < N_TOP; i++) { const p = crownAt(mix(o.h, R, i / N_TOP), a); A.push([p[0], p[1]]); } for (let i = 0; i <= N_SIDE; i++) { const p = sideAt(i / N_SIDE, a); A.push([p[0], p[1]]); }
  const n = N_TOP + N_SIDE; for (let i = 0; i <= n; i++) { const p = EDJ.at(mix(qh, 1, (i / n) ** 1.05)); B.push([s * p[0], p[1]]); }
  return { A, B };
}
const N_D = 60;
/** The top of the dentin (the hole's floor, then where the enamel lies on it), and the pulp below. */
function dentinLines(k, s) {
  const o = HOLE[k], cut = k < 2 ? 0.02 : o.w, qw = cross(EDJ, 0, cut), A = [], B = [], half = N_D / 2;
  for (let i = 0; i <= N_D; i++) { if (i < half) { let x = cut * i / half; if (k === 5) x = max(x, KNEE); A.push([s * x, floorAt(k, x)]); } else { const p = EDJ.at(mix(qw, 1, (i - half) / half)); A.push([s * p[0], p[1]]); }
    const p = ROOF.at(i / N_D); if (k === 4) p[1] = min(p[1], floorAt(4, p[0])); if (k === 5 && (p[1] > FLAT || p[0] < 1)) { p[0] = KNEE; p[1] = FLAT; } B.push([s * p[0], p[1]]); }
  return { A, B };
}

// ---- how things are made
const KEYED = []; // what goes from state to state
function key(mesh, shapes, array) { KEYED.push((k) => { const i = min(shapes.length - 2, k | 0), f = k - i, [a, b] = [shapes[i], shapes[i + 1]]; for (let j = 0; j < a.length; j++) array[j] = a[j] + f * (b[j] - a[j]); }); return mesh; }
const still = (data, mat, o) => { const m = moving({ pos1: data.pos, nor1: data.nor, col: data.pos.map(() => 1), ...data }, mat, o); m.geometry.morphAttributes = {}; m.onBeforeRender = () => {}; return m; };
/** A grid of points at(u, v) as [x, y, z], at each of its states when there are some. */
function sheet(us, vs, at, { states = null, rest = 0, colour = () => rgb('#fff'), mat = FLESH, looks, line = null, probe = [0.5, 0.5] } = {}) {
  const U = typeof us === 'number' ? range(us + 1, (i) => i / us) : us, W = typeof vs === 'number' ? range(vs + 1, (i) => i / vs) : vs, n = W.length, tri = [], put = (k) => { const pos = []; for (const u of U) for (const v of W) pos.push(...at(u, v, k)); return pos; };
  const all = states ? states.map(put) : [put(0)], pos = all[rest], col = []; let q = 0; for (const u of U) for (const v of W) { colour(u, v, pos.slice(q, q + 3)).toArray(col, col.length); q += 3; }
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; tri.push(a, b, c, b, d, c); }
  let nor = normals(pos, tri); const k = 3 * (((U.length - 1) * probe[0] | 0) * n + ((n - 1) * probe[1] | 0)), w = looks; if (nor[k] * w[0] + nor[k + 1] * w[1] + nor[k + 2] * w[2] < 0) { for (let i = 0; i < tri.length; i += 3) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]]; nor = nor.map((v) => -v); }
  const m = still({ pos: Float32Array.from(pos), nor, col, tri }, mat, { line: Boolean(line), hull: line ?? HULL }); return states ? key(m, all, m.geometry.attributes.position.array) : m;
}
/** A flat face between two lines of as many points, at each state. colour(i, 0 or 1). */
function between(pairs, mat, { z = 0, colour = () => rgb('#fff'), up = 1, rest = 0 } = {}) {
  const put = ([a, b]) => a.flatMap((p, i) => [p[0], p[1], z, b[i][0], b[i][1], z]), all = pairs.map(put), tri = [], col = [], n = pairs[0][0].length;
  for (let i = 0; i < n - 1; i++) { const [p, q, r, s] = [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 3]; tri.push(...(up > 0 ? [p, q, r, q, s, r] : [p, r, q, q, r, s])); }
  for (let i = 0; i < n; i++) for (const e of [0, 1]) colour(i / (n - 1), e, pairs[rest][e][i]).toArray(col, col.length);
  const m = still({ pos: Float32Array.from(all[rest]), nor: all[rest].map((_, i) => (i % 3 === 2 ? 1 : 0)), col, tri }, mat, { line: false }); return pairs.length > 1 ? key(m, all, m.geometry.attributes.position.array) : m;
}
/** Ink along lines in the cut, at each state. */
const flat = (l, z = 0.002) => l.map((p) => V(p[0], p[1], p[2] ?? z));
const ink = (list, mat = stroke(1.25), z) => lines(list.flatMap((l) => chain(flat(l, z))), mat);
function keyInk(shapes, mat = stroke(1.25), z) { const all = shapes.map((list) => list.flatMap((l) => chain(flat(l, z)))), m = lines(all[0], mat); return key(m, all, m.geometry.attributes.a.data.array); }
/** A flat face inside a line, with holes in it. */
function inside(loop, mat, z, holes = [], colour = null) {
  const v2 = (l) => l.map(([x, y]) => new THREE.Vector2(x, y)), A = v2(loop), H = holes.map(v2); if (THREE.ShapeUtils.isClockWise(A)) A.reverse(); for (const h of H) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
  const tri = THREE.ShapeUtils.triangulateShape(A, H).flat(), all = [...A, ...H.flat()], pos = all.flatMap((p) => [p.x, p.y, z]); return still({ pos, nor: pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), tri, ...(colour ? { col: all.flatMap((p) => colour(p.x, p.y).toArray()) } : {}) }, mat, { line: false });
}
/** How far a point is from a line in the plane. */
const off = (line, x, y, closed = false) => { let best = 1e9; const n = line.length; for (let i = 0; i < n - (closed ? 0 : 1); i++) { const [ax, ay] = line[i], [bx, by] = line[(i + 1) % n], ex = bx - ax, ey = by - ay, u = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)), dx = x - ax - ex * u, dy = y - ay - ey * u; best = min(best, dx * dx + dy * dy); } return sqrt(best); };
/** The same line, moved to its right by d(i). */
const beside = (l, d) => l.map((p, i) => { const a = l[max(0, i - 1)], b = l[min(l.length - 1, i + 1)], n = hypot(b[0] - a[0], b[1] - a[1]) || 1, w = typeof d === 'function' ? d(i / (l.length - 1), p) : d; return [p[0] + w * (b[1] - a[1]) / n, p[1] - w * (b[0] - a[0]) / n]; });

export function make() {
  KEYED.length = 0; seed = 5;
  const model = new THREE.Group(), add = (id, ...things) => { for (const o of things) model.add(as(id, o)); return things[0]; }, shown = []; // [mesh, when(t)]
  const when = (f, m) => { shown.push([m, f]); return m; }, STATES = range(6), sides = [1, -1];

  // ---- the enamel: its glassy skin with cusps and grooves, and its face in the cut
  const white = rgb('#f3f4f5'), blue = rgb('#dfe9f6'), cream = rgb('#f7efdf'), as3 = range(65, (i) => i / 64);
  const shade = (u, v, [x, y, z]) => { const d = min(...GROOVES.map((g) => awayFrom(g, x, z))); return white.clone().lerp(blue, 0.45 * step(3.9, 3.2, y) * step(2.4, 3.4, y)).lerp(rgb('#c9bfae'), y > 2.6 ? 0.6 * exp(-((d / 0.1) ** 2)) : 0).lerp(cream, 0.8 * step(1.2, 0.1, y)); };
  add('enamel', sheet(range(40, (i) => (i / 39) ** 0.85), as3, (u, v, k) => { const a = v * PI, r = rimAt(k, a); return crownAt(mix(r, reachAt(a) * EDGE, u), a); }, { states: STATES, looks: [0, 1, 0], mat: GLASS, colour: shade, line: HULL }));
  add('enamel', sheet(24, as3, (u, v) => sideAt(u, v * PI), { looks: [0, 0, -1], mat: GLASS, colour: shade, line: HULL }));
  when((t) => t < 0.5, add('enamel', sheet(4, 24, (u, v) => crownAt(max(u, 0.01) * 0.102, v * PI), { looks: [0, 1, 0], mat: GLASS, colour: shade })));
  { const run = GROOVES.map((l, i) => { const c = curve(l, 40).P; return c.filter(([x, z]) => (i === 1 ? z < -1.2 && z > -2.75 : abs(x) > 1.12 && z < -0.03 && hypot(x, z) < 2.5)); }), split = run.flatMap((l) => sides.map((s) => l.filter(([x]) => (l[0][0] < 0 && l.at(-1)[0] > 0 && abs(l[0][0]) > 1 ? s * x > 0 : s > 0)))).filter((l) => l.length > 2); add('enamel', lines(split.flatMap((l) => chain(l.map(([x, z]) => V(x, topAt(x, z) + 0.012, z)))), stroke(1, '#8b8578', 0.0016))); }
  for (const s of sides) {
    const E = STATES.map((k) => enamelLines(k, s)), D = STATES.map((k) => dentinLines(k, s));
    add('enamel', between(E.map(({ A, B }) => [A, B]), flesh({ roughness: 0.35, clearcoat: 0.6 }), { up: s, colour: (i, e) => mixed('#fbfcfe', '#e4ebf5', e) }));
    add('dentin', between(D.map(({ A, B }) => [A, B]), DULL, { up: s, colour: (i, e) => mixed('#f1d6a4', '#e9c78f', e) }));
    model.add(keyInk(E.map(({ A }) => [A])), keyInk(E.map(({ B }) => [B.slice(N_FOOT)]), stroke(1.1)), keyInk(D.map(({ A }) => [A]), stroke(1.1)), keyInk(D.map(({ B }) => [B]), stroke(1.1)));
    // the fine rods in the enamel
    const rods = []; for (let i = 1; i < 46; i++) { const f = 0.3 + 0.68 * i / 46, n = E[0].A.length - 1, a = E[0].A[Math.round(mix(N_FOOT + N_WALL, n, f))], b = E[0].B[Math.round(mix(N_FOOT + N_WALL, n, f))]; if (abs(a[0]) < 1.4 || abs(b[0]) < 1.4) continue; const g = 0.1 + 0.12 * chance(), e = 0.7 + 0.22 * chance(); rods.push(range(5, (j) => { const q = mix(g, e, j / 4), w = 0.025 * sin(q * 9); return [mix(b[0], a[0], q) + w, mix(b[1], a[1], q) + w]; })); } add('enamel', ink(rods, stroke(0.75, '#c3cedd', 0.0006)));
    // the fine lines in the dentin: bent like an S, from the pulp to the enamel. Where decay has been, they are gone
    const N = 44, tubes = STATES.map((k) => range(N, (i) => { const f = (i + 0.5) / N, p = ROOF.at(0.02 + 0.97 * f), q = EDJ.at(0.03 + 0.95 * f), L = hypot(q[0] - p[0], q[1] - p[1]), at = (g) => { const w = 0.05 * sin(g * TAU); return [mix(p[0], q[0], g) + (w * (q[1] - p[1])) / L, mix(p[1], q[1], g) - (w * (q[0] - p[0])) / L]; }; let g1 = 0.96; for (let g = 0.05; g < 0.96; g += 0.01) { const [x, y] = at(g); if (k > 1 && x < HOLE[k].wd && y > deepAt(k, x) - 0.03) { g1 = g - 0.01; break; } } if (g1 < 0.1) return range(7, (j) => [s * p[0], p[1], -2.4 - 0.01 * j]); return range(7, (j) => { const [x, y] = at(mix(0.05, g1, j / 6)); return [s * x, y, 0.003]; }); }));
    add('dentin', keyInk(tubes, stroke(0.8, '#c99f62', 0.0006)));
  }

  // ---- the roots: dentin round the canal, a thin skin of cement, and the round side that stands out of the bone
  const T = 70; const rootLine = (s) => [...range(T + 1, (i) => side(s, ROOT_OUT.at(i / T))), ...range(T + 1, (i) => side(s, ROOT_IN.at(1 - i / T)))]; // from the neck round the tip to where the roots part
  const cement = rgb('#c49a68'), cementDark = rgb('#b9925f');
  for (const s of sides) {
    const put = (c) => range(T + 1, (i) => side(s, c.at(i / T))), [ro, co, ri, ci] = [ROOT_OUT, CANAL_OUT, ROOT_IN, CANAL_IN].map(put), tone = (i, e) => mixed('#f1d6a4', '#e9c78f', e);
    add('root', between([[ro, co]], DULL, { up: s, colour: tone }), between([[ri, ci]], DULL, { up: -s, colour: tone })); model.add(ink([co, ci], stroke(1.1)), ink([ro, ri]));
    const band = (l, d) => [l, beside(l, (f) => d * (0.05 + 0.31 * step(0.4, 0.86, f) * (1 - 0.5 * step(0.93, 1, f))))]; add('root', between([band(ro, s)], DULL, { z: 0.003, up: s, colour: () => cement }), between([band(ri, -s)], DULL, { z: 0.003, up: -s, colour: () => cement })); model.add(ink([band(ro, s)[1], band(ri, -s)[1]], stroke(0.75, '#a47a45')));
    const lines2 = []; for (const [a, b, d] of [[ROOT_OUT, CANAL_OUT, 1], [ROOT_IN, CANAL_IN, -1]]) for (let i = 1; i < 44; i++) { const f = i / 44, p = b.at(f), q = a.at(d > 0 ? f * 0.97 : 0.04 + f * 0.93), L = hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.2) continue; const e = 1 - 0.16 / L; lines2.push(range(6, (j) => { const g = mix(0.08, max(0.3, e), j / 5), w = 0.035 * sin(g * TAU) * d; return side(s, [mix(p[0], q[0], g), mix(p[1], q[1], g) + w]); })); } add('root', ink(lines2, stroke(0.8, '#c99f62', 0.0006), 0.003));
    const L = rootLine(s), n = L.length - 1, round = beside(L, s * 0.1); add('root', sheet(range(n + 1, (i) => i / n), 4, (u, v) => { const i = Math.round(u * n), f = v ** 2; return [mix(L[i][0], round[i][0], f), mix(L[i][1], round[i][1], f), -0.9 * v]; }, { looks: [s, 0.05, 0], probe: [0.2, 0.3], mat: DULL, colour: (u, v, p) => cement.clone().lerp(cementDark, 0.25 + 0.25 * wave(p[0] * 3, p[1] * 3, p[2] * 4) + 0.3 * v) }));
  }

  // ---- the bone: a block with sockets, its face full of small rooms
  const GAP = 0.32, CREST = -1.22, X = 6.1, LOW = -8.15, DEEP = 4.4, socket = (s) => beside(rootLine(s), s * -GAP), cutLow = (l) => l.filter(([, y]) => y < CREST);
  const right = cutLow(socket(1)).filter((p, i, all) => i < all.length * 0.6 || p[0] > lean(0.02, -2.6)).reverse(), left = cutLow(socket(-1)).filter((p, i, all) => i < all.length * 0.6 || p[0] < lean(-0.02, -2.6));
  const bone = [[-X, LOW], [-X, CREST - 0.12], [-5, CREST - 0.05], [-3.7, CREST + 0.05], [-2.69 - GAP, CREST + 0.03], ...left, ...right, [2.69 + GAP, CREST + 0.03], [3.7, CREST + 0.05], [5, CREST - 0.05], [X, CREST - 0.12], [X, LOW]];
  const within = (l, x, y) => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) on = !on; return on; };
  const DOT = [4.55, -5.35], tipX = (s) => lean(s * 1.8, -6.8), rooms = [], blob = (x, y, r) => { const t = chance() * PI, e = 0.72 + 0.28 * chance(), f = chance() * 6; return range(12, (i) => { const a = (i / 12) * TAU, q = r * (1 + 0.13 * sin(2 * a + f) + 0.1 * sin(3 * a + 2 * f)), c = q * cos(a), d = q * e * sin(a); return [x + c * cos(t) - d * sin(t), y + c * sin(t) + d * cos(t)]; }); };
  for (const [r, tries] of [[0.27, 260], [0.22, 900], [0.17, 1600], [0.12, 2200]]) for (let i = 0; i < tries && rooms.length < 230; i++) { const x = mix(-X, X, chance()), y = mix(LOW, CREST, chance()); if (!within(bone, x, y) || off(bone, x, y, true) < r * 1.2 + 0.17 || hypot(x - DOT[0], y - DOT[1]) < r + 0.25 || rooms.some((o) => hypot(o.x - x, o.y - y) < (o.r + r) * 1.1 + 0.05) || (y < -6.6 && abs(x - tipX(1)) < r + 0.4) || (y < -6.6 && abs(x - tipX(-1)) < r + 0.35)) continue; rooms.push({ x, y, r, P: blob(x, y, r) }); }
  add('bone', inside(bone, DULL, ZB, rooms.map((o) => o.P), (x, y) => rgb('#f8eed6')));
  model.add(ink([bone.slice(1, -1), [...bone.slice(-2), bone[0], bone[1]]], stroke(1.3), ZB + 0.003), ink(rooms.map((o) => [...o.P, o.P[0]]), stroke(0.95, '#8a6a3a'), ZB + 0.003));
  { const pos = [], tri = [], col = []; for (const { x, y, r, P } of rooms) { const o = pos.length / 3; [[1, 0, '#dcbd8a'], [0.8, 0.75, '#c49c66'], [0.4, 1.05, '#ad8450']].forEach(([f, d, c]) => P.forEach(([a, b]) => { pos.push(x + (a - x) * f, y + (b - y) * f, ZB - d * r); rgb(c).toArray(col, col.length); })); for (let j = 0; j < 2; j++) for (let i = 0; i < 12; i++) { const a = o + j * 12 + i, b = o + j * 12 + ((i + 1) % 12); tri.push(a, b, a + 12, b, b + 12, a + 12); } for (let i = 1; i < 11; i++) tri.push(o + 24, o + 24 + i, o + 25 + i); } const nor = normals(pos, tri); add('bone', still({ pos, nor, col, tri }, DULL, { line: false })); }
  const wall = (c) => { const w = 9; const x = abs(cos(c)), z = abs(sin(c)); return ((x / X) ** w + (z / DEEP) ** w) ** (-1 / w); }, around = (v) => { const q = v * PI, c = atan2(DEEP * sin(q), X * cos(q)), r = wall(c); return [r * cos(c), ZB - r * sin(c)]; }, vs = range(61, (i) => i / 60);
  add('bone', sheet(18, vs, (u, v) => { const [x, z] = around(v), y = mix(CREST - 0.12, LOW, u); return [x, y, z]; }, { looks: [0, 0, -1], mat: DULL, line: HULL, colour: (u, v, p) => mixed('#f3e6c8', '#dcc79c', 0.3 + 0.35 * wave(p[0], p[1] * 1.5, p[2])) }));
  add('bone', sheet(1, vs, (u, v) => { const [x, z] = around(v); return [x * (1 - u), LOW, ZB + (z - ZB) * (1 - u)]; }, { looks: [0, -1, 0], mat: DULL, colour: () => rgb('#e6d6b0') }));
  { const pits = [], nicks = []; for (const s of sides) for (let i = 0; i < 26; i++) { const z = ZB - 0.45 - 3.1 * chance(), y = mix(LOW + 0.3, CREST - 0.5, chance()), l = 0.08 + 0.1 * chance(); pits.push(range(5, (j) => V(s * (X + 0.015), y + l * sin(j * PI / 2), z + 0.7 * l * cos(j * PI / 2)))); } for (let i = 0; i < 40; i++) { const x = mix(-5, 5, chance()), y = mix(LOW + 0.4, CREST - 0.5, chance()); nicks.push([V(x, y, ZB - DEEP - 0.02), V(x + 0.2 + 0.4 * chance(), y + 0.05, ZB - DEEP - 0.02)]); } add('bone', lines([...pits, ...nicks].flatMap((l) => chain(l)), stroke(0.9, '#b3925a'))); }

  // ---- the thin layer that holds the root, and its fibres from the bone to the cement
  for (const s of sides) {
    const L = rootLine(s), S = beside(L, s * -GAP - s * 0.03), keep = L.map((p, i) => i).filter((i) => L[i][1] < CREST + 0.3 && (i < L.length * 0.6 || s * (S[i][0] - lean(0, -2.6)) > -0.02)); add('lig', between([[[...keep.map((i) => S[i]), [lean(0, -2.64), -2.66]], [...keep.map((i) => L[i]), [lean(0, -2.3), -2.3]]]], DULL, { z: ZB - 0.06, up: s, colour: (i, e) => mixed('#dd8f84', '#f0b3a6', e) }));
    const into = { pos: [], nor: [], tri: [] }, line = curve(keep.map((i) => L[i]), 400), out = curve(keep.map((i) => S[i]), 400); for (let i = 0; i < 88; i++) { const f = (i + 0.5) / 88, a = line.at(f), b = out.at(clamp(f + (i % 2 ? 0.006 : -0.006))); if (hypot(a[0] - tipX(s), a[1] + 6.75) < 0.17 || max(a[1], b[1]) > CREST - 0.02) continue; thread(into, [V(...a, ZB + 0.16), V(mix(a[0], b[0], 0.5), mix(a[1], b[1], 0.5), ZB + 0.12), V(...b, ZB - 0.02)], 0.026, 4); } add('lig', threads(into, plain('#fbe3da', { roughness: 0.7 }), null));
  }

  // ---- the gum: it lies on the bone and sits tight round the neck
  const A0 = 0.14, margin = (v) => 0.2 + 0.42 * cos(v * PI) ** 2, neckAt = (v) => { const a = mix(A0, PI - A0, v), y = margin(v), R = reachAt(a) * mix(0.84, 0.93, clamp(y / 0.65)); return [R * cos(a), min(ZB, -R * sin(a))]; };
  const hillOf = [[0, -0.2], [0.012, -0.03], [0.05, 0.02], [0.12, -0.03], [0.3, null, 0.6], [0.55, null, 0.22], [0.8, null, 0.03], [0.93, null, -0.05], [0.985, null, -0.17], [1, null, -0.4], [1, CREST - 0.12 + 0.0, -1]], gumAt = (u, v) => { const f = u * (hillOf.length - 1), i = min(hillOf.length - 2, f | 0), e = f - i, m = margin(v), base = -0.2, h = ([, d, k]) => (k === undefined ? m + d : k === -1 ? d : base + (m - base) * max(0, k) + min(0, k)), [p, q] = [hillOf[i], hillOf[i + 1]], s = mix(p[0], q[0], e), n = neckAt(v), o = around(v); return [mix(n[0], o[0], s), mix(h(p), h(q), e) + 0.03 * wave(n[0] + 3 * s, 2, n[1] - 3 * s) * sin(PI * min(1, s)), mix(n[1], o[1], s)]; };
  const red = rgb('#dd6f63'), rosy = rgb('#efa196'); add('gum', sheet(range(41, (i) => i / 40), vs, gumAt, { looks: [0, 0, -1], probe: [0.95, 0.5], mat: WET, line: HULL, colour: (u, v, p) => rosy.clone().lerp(red, step(0.05, 0.45, u)).lerp(rgb('#c4574e'), 0.3 + 0.3 * wave(p[0] * 1.3, p[1], p[2] * 1.3)) }));
  { const dots = []; for (let i = 0; i < 260; i++) { const u = 0.36 + 0.42 * chance(), v = chance(), p = V(...gumAt(u, v)), q = V(...gumAt(u + 0.004, v + 0.004)); p.y += 0.015; q.y += 0.015; dots.push([p, q]); } add('gum', lines(dots.flatMap((l) => chain(l)), stroke(1.2, '#b4504a', 0.0012))); }
  for (const s of sides) { const v = s > 0 ? 0 : 1, top = range(41, (i) => gumAt(i / 40, v)).slice(0, -1).map(([x, y]) => [x, y]), R = curve(rootLine(s).slice(0, 26), 60).P.filter(([, y]) => y > CREST + 0.3), foot = [[s * X, CREST - 0.12], [s * 5, CREST - 0.05], [s * 3.7, CREST + 0.05], [s * (2.69 + GAP), CREST + 0.03], [s * (2.69 + 0.12), CREST + 0.2]], loop = [...top, ...foot, ...R.reverse(), [s * 2.7, 0.15]];
    add('gum', inside(loop, DULL, ZB, [], (x, y) => rgb('#ef9b8d').lerp(rgb('#e27f72'), step(-0.1, -0.8, y)))); model.add(ink([[...loop]], stroke(1.25), ZB + 0.003));
    const threads2 = range(16, (i) => { const x = s * (3.1 + 0.18 * i + 0.1 * chance()), t = top.reduce((a, b) => (abs(b[0] - x) < abs(a[0] - x) ? b : a))[1]; return [[x, CREST + 0.1], [x + s * 0.06, mix(CREST, t, 0.4)], [x - s * 0.03, mix(CREST, t, 0.75 - 0.15 * chance())]]; }); add('gum', ink(threads2, stroke(0.8, '#c4635a', 0.0008), ZB + 0.004)); }

  // ---- the pulp: a hollow lined with soft tissue. In rows from top to bottom, so that it can fall ill, be taken out and be filled one after the other
  const ILL = curve(range(61, (i) => { const p = ROOF.at(i / 60); return [p[0], min(p[1], floorAt(4, p[0]))]; }));
  const peakAt = (roof) => { let best = 0; roof.P.forEach((p, i) => { if (p[1] > roof.P[best][1]) best = i; }); return { up: { P: roof.P.slice(0, best + 1) }, down: { P: roof.P.slice(best) }, y: roof.P[best][1] }; };
  const spot = (l, y) => { const q = cross(l, 1, y) * (l.P.length - 1), i = min(l.P.length - 2, q | 0); return mix(l.P[i][0], l.P[i + 1][0], q - i); };
  function hollow(roof, open = false) {
    const pk = peakAt(roof), mid = roof.P[0][1], out = (y) => (y > 0 ? spot(pk.down, y) : spot(CANAL_OUT, y)), inn = (y) => (y > mid ? spot(pk.up, y) : y < -0.85 ? spot(CANAL_IN, y) : 0);
    const half = [...(open ? [[1.6, 2]] : roof.P.filter((_, i) => i % 5 === 0)), ...CANAL_OUT.P.filter((_, i) => i % 6 === 0)], loop = [...half, ...CANAL_IN.P.filter((_, i) => i % 6 === 0).reverse()], dep = (x, y) => { if (x < 0.001) x = 0; const d = min(0.95, off(loop, x, y)); return -0.95 * sqrt(d * (1.9 - d)); };
    return { mid, y: pk.y, out, inn, dep };
  }
  const ROWS = [['horn', 1], ['horn', -1], ['mid', 0], ['c1', 1], ['c1', -1], ['c2', 1], ['c2', -1], ['c3', 1], ['c3', -1]], SPAN = { c1: [-0.85, -2.7], c2: [-2.65, -4.75], c3: [-4.7, -6.72] };
  const lining = (H, [name, s], id, tone, mat) => { const [a, b] = name === 'horn' ? [H.y - 0.004, H.mid] : name === 'mid' ? [H.mid + 0.001, -0.852] : SPAN[name], n = name === 'horn' ? 14 : 18, vv = range(23, (i) => (1 - cos((i / 22) * PI)) / 2);
    return add(id, sheet(n, name === 'mid' ? range(45, (i) => i / 44) : vv, (u, v) => { const y = mix(a, b, u), o = H.out(y); if (name === 'mid') { const x = mix(-o, o, v); return [lean(x, y), y, H.dep(abs(x), y)]; } const x = mix(H.inn(y), o, v), z = H.dep(x, y); return [lean(s * x, y), y, v === 0 && (y < -0.86 || y > H.mid + 0.01) ? 0 : v === 1 ? 0 : z]; }, { looks: [0, 0, 1], mat, colour: (u, v, p) => tone(p) })); };
  const rose = (p) => mixed('#ee9f98', '#c65f60', 0.35 + 0.35 * wave(p[0] * 1.6, p[1] * 1.6, p[2] * 2) - 0.4 * p[2] - 0.25), sick = (p) => mixed('#a9b98a', '#6f8a5c', 0.35 + 0.4 * wave(p[0] * 1.6, p[1] * 1.6, p[2] * 2) - 0.3 * p[2] - 0.15), clean = (p) => mixed('#ecd2a2', '#c79f66', -0.6 * p[2]);
  const HEALTHY = hollow(ROOF), INFECTED = hollow(ILL), EMPTY = hollow(curve(range(61, (i) => { const p = ROOF.at(i / 60); return [p[0], min(p[1], FLAT + 0.01 * p[0])]; })), true), order = { horn: 0, mid: 0, c1: 1, c2: 2, c3: 3 }, fallsIll = (n) => 3.36 + 0.13 * order[n], isOut = (n) => 4.12 + 0.07 * order[n];
  for (const row of ROWS) { const [n] = row; when((t) => t < fallsIll(n), lining(HEALTHY, row, 'pulp', rose, WET)); when((t) => t >= fallsIll(n) && t < isOut(n), lining(INFECTED, row, 'pulp', sick, WET)); when((t) => t >= isOut(n), lining(EMPTY, row, n[0] === 'c' ? 'root' : 'dentin', clean, DULL)); }

  // ---- what runs in the pulp: nerve on the left, artery and vein on the right. They fork again and again
  const PAINT = { nerve: plain('#fbeec4', { roughness: 0.45 }), artery: plain('#d8362c', { roughness: 0.35 }), vein: plain('#3f6fd8', { roughness: 0.35 }) };
  const run = (id, group, r, pts, end = 0.35) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(lean(x, y), y, z)), false, 'centripetal'), n = max(6, Math.round(c.getLength() / 0.16)); thread(group[id] ??= { pos: [], nor: [], tri: [] }, c.getPoints(n), (s) => r * mix(1, end, s), 8); };
  const low = {}, main = {}, high = {}, lo = {}; // below the tooth; up to where the decay comes; above that; and what is left of the lowest part
  run('nerveLow', low, 0.13, [[-1.72, LOW, ZB], [-1.77, -7.72, ZB]], 1); run('nerveLow', lo, 0.13, [[-1.77, -7.74, ZB], [-1.79, -7.4, ZB], [-1.8, -6.95, ZB + 0.06], [-1.8, -6.6, -0.15]], 0.8); run('arteryLow', low, 0.09, [[1.62, LOW, ZB - 0.0], [1.68, -7.5, ZB + 0.02], [1.7, -6.95, ZB + 0.08], [1.71, -6.6, -0.13]], 0.85); run('veinLow', low, 0.1, [[1.95, LOW, ZB - 0.0], [1.9, -7.5, ZB + 0.02], [1.885, -6.95, ZB + 0.08], [1.875, -6.6, -0.13]], 0.8);
  run('nerve', main, 0.125, [[-1.8, -6.64, -0.15], [-1.82, -5.2, -0.2], [-1.75, -3.8, -0.22], [-1.55, -2.2, -0.26], [-1.36, -1.2, -0.3], [-1.2, -0.45, -0.32]], 0.8);
  for (const [r, p] of [[0.1, [[-1.21, -0.5, -0.32], [-1.22, 0.1, -0.3], [-1.24, 0.65, -0.25], [-1.17, 1.3, -0.12]]], [0.055, [[-1.24, 0.3, -0.28], [-1.4, 0.62, -0.2], [-1.38, 1.0, -0.12]]], [0.085, [[-1.21, -0.5, -0.32], [-0.98, 0.05, -0.34], [-0.86, 0.55, -0.3], [-0.92, 1.08, -0.16]]], [0.055, [[-0.97, 0.1, -0.34], [-0.68, 0.36, -0.32], [-0.5, 0.78, -0.16]]], [0.04, [[-0.72, 0.32, -0.32], [-0.42, 0.4, -0.3], [-0.2, 0.68, -0.16]]], [0.038, [[-0.87, 0.6, -0.3], [-0.7, 0.8, -0.22], [-0.68, 1.02, -0.12]]]]) run('nerve', high, r, p);
  run('artery', main, 0.085, [[1.71, -6.64, -0.13], [1.73, -5.2, -0.18], [1.65, -3.8, -0.2], [1.42, -2.2, -0.24], [1.2, -1.2, -0.28], [1.02, -0.5, -0.3]], 0.95); run('vein', main, 0.095, [[1.875, -6.64, -0.13], [1.94, -5.2, -0.18], [1.87, -3.8, -0.2], [1.67, -2.2, -0.24], [1.48, -1.2, -0.28], [1.38, -0.45, -0.3]], 0.95);
  for (const [id, r, p] of [['artery', 0.075, [[1.03, -0.55, -0.3], [0.98, 0.1, -0.32], [1.05, 0.7, -0.26], [1.14, 1.32, -0.12]]], ['artery', 0.055, [[1.0, -0.35, -0.3], [0.72, 0.05, -0.32], [0.55, 0.45, -0.28], [0.6, 0.88, -0.15]]], ['artery', 0.042, [[0.66, 0.18, -0.32], [0.38, 0.32, -0.32], [0.18, 0.7, -0.16]]], ['artery', 0.04, [[1.03, 0.55, -0.27], [0.86, 0.8, -0.2], [0.86, 1.12, -0.12]]], ['vein', 0.085, [[1.38, -0.5, -0.3], [1.38, 0.2, -0.28], [1.36, 0.8, -0.22], [1.28, 1.28, -0.12], [1.14, 1.32, -0.12]]], ['vein', 0.055, [[1.39, 0.0, -0.24], [1.2, 0.3, -0.2], [0.98, 0.4, -0.17], [0.8, 0.62, -0.17], [0.74, 0.98, -0.12], [0.6, 0.88, -0.15]]], ['vein', 0.04, [[0.86, 0.52, -0.16], [0.55, 0.62, -0.17], [0.36, 0.55, -0.2], [0.18, 0.7, -0.16]]]]) run(id, high, r, p, 0.55);
  const paintOf = (id) => PAINT[id.replace('Low', '')]; when((t) => t < 3.8 || t >= 4.24, add('nerveLow', threads(lo.nerveLow, paintOf('nerveLow'), FINE))); for (const [id, g] of Object.entries(low)) add(id, threads(g, paintOf(id), FINE)); for (const [id, g] of Object.entries(main)) when((t) => t < 4.16, add(id, threads(g, paintOf(id), FINE))); for (const [id, g] of Object.entries(high)) when((t) => t < 3.3, add(id, threads(g, paintOf(id), FINE)));
  // when the tooth is ill, only short ends are left
  { const g = {}; run('nerve', g, 0.09, [[-1.21, -0.5, -0.32], [-1.22, 0.1, -0.3], [-1.25, 0.55, -0.24]], 0.5); run('nerve', g, 0.07, [[-1.21, -0.45, -0.32], [-0.98, -0.1, -0.34], [-0.8, 0.12, -0.3]], 0.5); run('artery', g, 0.075, [[1.03, -0.55, -0.3], [0.98, 0, -0.32], [1.02, 0.35, -0.28]], 0.5); run('vein', g, 0.085, [[1.38, -0.5, -0.3], [1.38, 0.1, -0.28], [1.34, 0.5, -0.22]], 0.5); for (const [id, h] of Object.entries(g)) when((t) => t >= 3.3 && t < 4.16, add(id, threads(h, paintOf(id), FINE))); }

  // ---- the hole and the decay round it. While they aren't shown they stand as at step 3, for the thinning looks at that shape
  const before = KEYED.length;
  const holeAt = (u, v, k) => { // u across, from -1 to 1; v up: to 0.5 the cave, from there the shaft
    const o = HOLE[k], x = abs(u) < 0.45 ? o.hb * u / 0.45 : sign(u) * mix(o.hb, o.w, k < 2 ? 0 : (abs(u) - 0.45) / 0.55), c = sqrt(max(0, 1 - (u / 0.45) ** 2)), foot = footAt(k, min(abs(x), o.hb)), roof = k < 2 ? foot : edjY(x), low = k < 2 ? foot - 0.002 : floorAt(k, x), open = abs(u) < 0.45;
    if (v <= 0.5) { const s = v * 2, bump = k === 5 && s < 0.5 ? 1 : sqrt(max(0, 1 - (2 * s - 1) ** 2)), e5 = min(0.95, max(0, 1.62 - abs(x))), d = k < 2 ? 0 : k === 5 ? 0.95 * sqrt(e5 * (1.9 - e5)) : 0.8 * o.w * sqrt(max(0, 1 - (x / o.w) ** 2)); return [x, mix(low, roof, s) + 0.0001 * s, -max(d * bump, open ? s * o.hb * c * (k < 2 ? 0.8 : 1) : 0) - 0.001]; }
    const s = (v - 0.5) * 2; if (!open) return [x, roof + 0.0001 * (1 + s), -0.002]; const a = atan2(c, u / 0.45), R = rimAt(k, a), X1 = R * cos(a), Z1 = -R * sin(a); return [mix(x, X1, s), mix(roof, topAt(X1, Z1), s), mix(-o.hb * c * (k < 2 ? 0.8 : 1), Z1, s) - 0.001]; };
  const US = [...range(13, (i) => -1 + 0.55 * i / 12), ...range(17, (i) => -0.45 + 0.9 * (i + 1) / 18), ...range(13, (i) => 0.45 + 0.55 * i / 12)], VS = [...range(17, (i) => (1 - cos((i / 16) * PI)) / 4), ...range(8, (i) => 0.5 + (i + 1) / 16)], dark = (u, v, [x, y, z]) => mixed('#5b5049', '#38302c', 0.5 + 0.5 * wave(x * 4, y * 4, z * 4 + 1));
  const HOLES = STATES.map((k) => (k ? k : 0)); const K = (t) => step(0.45, 0.95, t) + step(1.08, 1.92, t) + step(2.08, 2.92, t) + step(3.05, 3.55, t) + step(4.28, 4.52, t);
  when((t) => t >= 0.5 && t < 4.3, add('decay', sheet(US, VS, holeAt, { states: HOLES, rest: 3, looks: [0, 0, 1], probe: [0.5, 0.35], mat: DULL, colour: dark })));
  when((t) => t >= 4.3, add('dentin', sheet(US, VS, (u, v) => holeAt(u, v, 5), { looks: [0, 0, 1], probe: [0.5, 0.35], mat: DULL, colour: (u, v, p) => clean(p) })));
  for (const s of sides) {
    const E = STATES.map((k) => { const { A } = enamelLines(k, s), o = HOLE[k], a = A.slice(0, N_FOOT + N_WALL + 1); if (k < 2) return [a, a.map(([x, y], i) => (i < N_FOOT ? [x * (o.hb + o.m) / o.hb, y - 0.5 * o.m] : ((f) => [s * (mix(o.hb, o.h, f) + o.m), mix(y - 0.55 * o.m, topY(o.h + o.m) - 0.002, f)])((i - N_FOOT) / N_WALL)))]; return [a.map((p, i) => (i < N_FOOT ? [s * (o.hb + 0.001 * i), edjY(o.hb)] : p)), a.map(([, y], i) => { const f = i < N_FOOT ? 0 : (i - N_FOOT) / N_WALL, x = mix(o.hb, o.h, f) + o.m * (1.5 - 0.5 * f); return [s * x, mix(edjY(x), topY(x) - 0.002, f)]; })]; });
    when((t) => t >= 0.5 && t < 4.3, add('decay', between(E, DULL, { z: 0.006, up: s, rest: 3, colour: (i, e) => mixed('#54463b', '#a08466', e) })));
  }

  // the soft dentin: flush with the cut, brown and crumbly, from the hole (or the enamel) down to where the dentin is sound
  const frayed = (k, x) => { const y = deepAt(k, x), far = floorAt(k, x) - y; return y + min(0.035, 0.2 * max(0, far)) * (sin(11 * x + 1) + 0.7 * sin(23 * x)); }, softAt = (u, v, k) => { const x = u * HOLE[k].wd; return [x, mix(floorAt(k, x), frayed(k, x), v), 0.007]; };
  const crumb = (u, v, p) => { const n = wave(p[0] * 7, p[1] * 7, 2) + 0.7 * wave(p[0] * 15, p[1] * 15, 5); return mixed('#7a4f30', '#a9764a', 0.45 + 0.4 * n + 0.25 * v); };
  when((t) => t >= 1.1 && t < 4.3, add('decay', sheet(range(97, (i) => i / 48 - 1), 10, softAt, { states: STATES, rest: 3, looks: [0, 0, 1], mat: DULL, colour: crumb })));
  { const bits = range(46, () => ({ u: 1.8 * chance() - 0.9, v: 0.1 + 0.78 * chance(), r: 0.025 + 0.035 * chance(), f: 6 * chance() })), at = (k, few) => bits.filter((_, i) => i % 3 === 0 === few).map(({ u, v, r, f }) => { const [x, y] = softAt(u, v, k), room = min(1, max(0, floorAt(k, x) - deepAt(k, x)) / 0.35); return range(11, (i) => { const a = f + i / 10 * TAU, q = r * room * (1 + 0.16 * sin(3 * a + f)); return [x + 1.3 * q * cos(a), y + q * sin(a)]; }); });
    const bitInk = [keyInk(STATES.map((k) => at(k, false)), stroke(1, '#65402a', 0.0006), 0.009), keyInk(STATES.map((k) => at(k, true)), stroke(1, '#bd8d5e', 0.0006), 0.009), keyInk(STATES.map((k) => [range(61, (i) => softAt(i / 30 - 1, 1, k))]), stroke(1, '#5a3a22'), 0.009)]; for (const m of bitInk) { add('decay', m); when((t) => t >= 1.1 && t < 4.3, m); } }
  const rotKeys = KEYED.splice(before);

  // ---- the sticky film in the groove on top: over the enamel behind the cut, and its edge in the cut
  const thick = (k) => [0.01, 0.13, 0.13, 0.13, 0.13, 0.13][k], filmR = (k, a) => max(HOLE[k].h + 0.12, [0.7, 1.5, 1.55, 1.6, 1.72, 1.72][k] * (1 - 0.24 * sin(a)) + 0.09 * sin(a * 7) + 0.05 * sin(a * 17 + 1));
  const filmAt = (u, v, k) => { const a = v * PI, r = mix(rimAt(k, a) * (k ? 0.96 : 0.2), filmR(k, a), u), p = crownAt(r, a), e = sqrt(max(0, 1 - max(0, (u - 0.72) / 0.28) ** 2)) * sqrt(max(0, 1 - max(0, (0.1 - u) / 0.1) ** 2)), bumps = 1 + 0.3 * sin(p[0] * 7 + 2 * sin(p[2] * 5)) * sin(p[2] * 7 + 1.3 * sin(p[0] * 4)); return [p[0], p[1] + 0.004 + thick(k) * e * bumps, p[2]]; };
  const FU = [0, 0.03, 0.07, 0.12, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.68, 0.75, 0.82, 0.88, 0.94, 0.98, 1], film = (t) => (t < 1 ? step(0.05, 0.45, t) : K(t)), green = (u, v, p) => mixed('#5fae86', '#a9d6ae', 0.5 + 0.5 * wave(p[0] * 6, p[1] * 5, p[2] * 6)), own = KEYED.length;
  const film1 = add('plaque', sheet(FU, 64, filmAt, { states: STATES, looks: [0, 1, 0], mat: WET, colour: green, line: NEAR }));
  const films = [film1]; for (const s of sides) { const v = s > 0 ? 0 : 1, m = STATES.map((k) => [FU.map((u) => filmAt(u, v, k)), FU.map((u) => { const p = filmAt(u, v, k); return [p[0], topY(p[0]) - 0.01]; })]); films.push(add('plaque', between(m, DULL, { z: 0.01, up: s, colour: () => rgb('#7cc199') })), keyInk(m.map(([a]) => [a]), stroke(1.1, '#2f6e50'), 0.013)); model.add(films.at(-1)); }
  const filmKeys = KEYED.splice(own); films.forEach((m) => when((t) => t > 0.06 && t < 4.14, m));

  // ---- bacteria: short rods, far too large, that sit in the soft dentin, and in the hole
  const rod = (into, p, a, l = 0.13, r = 0.075) => { const d = V(cos(a), sin(a), 0.2).multiplyScalar(l), P = range(9, (i) => p.clone().addScaledVector(d, (i - 4) / 4)); thread(into, P, (s) => r * sqrt(max(0.02, 1 - abs(2 * s - 1) ** 3.5)), 9); };
  const GERMS = [['germ0', -0.62], ['germ1', 0.62], ['germ2', 0.02]].map(([id, f], n) => { const into = { pos: [], nor: [], tri: [] }; [[-0.17, 0.02, 0.35], [0.12, 0.0, -0.2], [-0.02, 0.17, 0.9]].forEach(([x, y, a], i) => rod(into, V(x, y, -0.06 * i), a + n)); const m = add(id, threads(into, plain('#3fa878', { roughness: 0.35 }), FINE)); const at = (k) => { const soft = n < 2 || k === 2, x = k === 2 ? [-0.68, 0.72, 0.1][n] : k === 3 ? [-1.3, 1.32, 0.02][n] : f * HOLE[k].w; return soft && k < 4 ? V(x, mix(edjY(x), deepAt(k, x), k === 2 && n === 2 ? 0.62 : 0.52), 0.075) : V(x, max(floorAt(k, x), floorAt(k, x - 0.2), floorAt(k, x + 0.2)) + 0.11, -0.16); }; when((t) => t > 1.72 && t < 4.14, m); return { m, at }; });
  const germAt = (g, t) => { const k = clamp(K(t), 2, 4), i = min(3, k | 0); return g.at(i).lerp(g.at(i + 1), k - i); };

  // ---- the pocket of pus at the tip of the root
  const PUS = V(tipX(-1), -7.02, ZB), pusLine = (f) => range(41, (i) => { const a = (i / 40) * TAU, r = 1 + 0.05 * sin(3 * a + 1) + 0.03 * sin(5 * a); return [PUS.x + f * 1.12 * r * cos(a), PUS.y + f * 0.84 * r * sin(a)]; }), pocket = new THREE.Group();
  pocket.add(as('pus', sheet(9, 40, (u, v) => { const f = max(0.004, u), a = v * TAU, r = 1 + 0.05 * sin(3 * a + 1) + 0.03 * sin(5 * a); return [f * 0.98 * r * cos(a), f * 0.71 * r * sin(a), 0.004 + 0.2 * sqrt(1 - f * f * 0.998)]; }, { looks: [0, 0, 1], mat: WET, colour: (u, v, p) => mixed('#b9cf82', '#8fae5c', 0.4 + 0.5 * wave(p[0] * 2.4, p[1] * 2.4, 1) + 0.3 * u) })));
  { const P = (f) => pusLine(f).map(([x, y]) => [x - PUS.x, y - PUS.y]); pocket.add(as('pus', between([[P(1), range(41, (i) => { const a = (i / 40) * TAU, r = 1 + 0.05 * sin(3 * a + 1) + 0.03 * sin(5 * a); return [0.8 * r * cos(a), 0.56 * r * sin(a)]; })]], DULL, { z: 0.012, up: -1, colour: () => rgb('#c9776a') })), ink([P(1)], stroke(1.25), 0.016), ink([P(0.86).map(([x, y]) => [x, y * 0.98])], stroke(0.9, '#5d7a3c'), 0.03)); }
  pocket.position.copy(PUS).add(V(0, 0, 0.05)); model.add(pocket);
  // the gap it leaves in the bone: a hollow painted on the cut, dark at the upper left where the edge keeps the light off
  const gap = new THREE.Group(), ringed = (f) => pusLine(f).map(([x, y]) => [x - PUS.x, y - PUS.y]);
  gap.add(as('pocket', sheet(9, 40, (u, v) => { const [x, y] = ringed(max(0.004, u))[Math.round(v * 40)]; return [x, y, 0.004]; }, { looks: [0, 0, 1], mat: DULL, colour: (u, v, p) => mixed('#8a6338', '#cfa976', clamp(0.5 + 0.42 * (p[0] / 1.12 - p[1] / 0.84) - 0.25 * u)) })), ink([ringed(1)], stroke(1.25), 0.012));
  gap.position.copy(PUS).add(V(0, 0, 0.012)); model.add(gap);

  // ---- the filling, from the canals up
  const sky = (p) => mixed('#a9d3f6', '#93c3ec', 0.4 + 0.5 * wave(p[0] * 2, p[1] * 2, 0)), deep = (p) => mixed('#5f8fc4', '#4d7cb3', 0.4 + 0.5 * wave(p[0] * 2, p[1] * 2, 0)), HARD = flesh({ roughness: 0.32, clearcoat: 0.7 }), FZ = 0.012, bands = [];
  const strip = (id, from, to, n, at) => { const l = range(n + 1, (i) => at(mix(from, to, i / n))), m = add(id, between([[l.map((p) => p[0]), l.map((p) => p[1])]], HARD, { z: FZ, up: -1, colour: (i, e, p) => (id === 'filling' ? sky : deep)(p) })); const edge = ink([l.map((p) => p[0]), l.map((p) => p[1])], stroke(1.2), FZ + 0.003); model.add(edge); return [m, edge]; };
  const JOIN = -1.95; for (const [i, s] of [[0, -1], [1, 1]]) { const n = 6; for (let j = 0; j < n; j++) { const y0 = mix(-6.68, JOIN, j / n), y1 = mix(-6.68, JOIN, (j + 1) / n); bands.push([strip(i ? 'seal2' : 'seal', y0, y1, 8, (y) => { const a = side(s, [spot(CANAL_IN, y), y]), b = side(s, [spot(CANAL_OUT, y), y]); return s > 0 ? [b, a] : [a, b]; }).flat(), 4.56 + 0.2 * j / n]); } }
  for (const s of sides) { const seam = ink([[side(s, [spot(CANAL_IN, JOIN), JOIN]), side(s, [spot(CANAL_OUT, JOIN), JOIN])]], stroke(1.3), FZ + 0.004); model.add(seam); bands.push([[seam], 4.77]); }
  for (const s of sides) bands.push([strip('filling', JOIN, -0.85, 8, (y) => { const a = side(s, [spot(CANAL_IN, y), y]), b = side(s, [spot(CANAL_OUT, y), y]); return s > 0 ? [b, a] : [a, b]; }), 4.77]);
  for (let j = 0; j < 3; j++) bands.push([strip('filling', mix(-0.85, FLAT, j / 3), mix(-0.85, FLAT, (j + 1) / 3), 5, (y) => { const x = y > 0 ? spot(ROOF.P.length ? { P: ROOF.P.slice(170) } : ROOF, y) : spot(CANAL_OUT, y); return [[lean(x, y), y], [lean(-x, y), y]]; }), 4.8 + 0.03 * j]);
  { const o = HOLE[5], right5 = [], low5 = []; for (let i = 0; i <= 14; i++) { const x = o.hb * i / 14, X1 = o.h * i / 14; right5.push([X1, topY(X1)]); low5.push([x, FLAT]); } right5.push([mix(o.h, o.hb, 0.98), edjY(o.hb)]); low5.push([o.hb + 0.002, FLAT]); for (let i = 1; i <= 14; i++) { const x = mix(o.hb, o.w, i / 14); right5.push([x, edjY(x)]); low5.push([x, floorAt(5, x)]); }
    const parts = []; for (const s of sides) { const f = (l) => l.map(([x, y]) => [s * x, y]); parts.push(add('filling', between([[f(right5), f(low5)]], HARD, { z: FZ, up: s, colour: (i, e, p) => sky(p) }))); const e = ink([f(right5), f(low5.filter(([x]) => x >= KNEE))], stroke(1.25), FZ + 0.003); model.add(e); parts.push(e); }
    const lid = add('filling', sheet(12, 48, (u, v) => { const a = v * PI, r = max(0.002, u) * (rimAt(5, a) + 0.01), p = crownAt(r, a); const q = crownAt(rimAt(5, a) + 0.01, a); return [p[0], mix(topY(0) + 0.05, q[1], u ** 2) + 0.012, p[2]]; }, { looks: [0, 1, 0], mat: HARD, colour: (u, v, p) => sky(p) })); parts.push(lid); const rim = lines(chain(range(49, (i) => { const a = (i / 48) * PI, p = crownAt(rimAt(5, a) + 0.01, a); return V(p[0], p[1] + 0.02, p[2]); })), stroke(1.15)); model.add(rim); parts.push(rim); bands.push([parts, 4.9]); }
  for (const [list, from] of bands) for (const m of list.flat()) when((t) => t >= from, m);

  const cave = (t) => { const k = K(t), i = min(4, k | 0), at = (j) => (j < 2 ? V(-0.41, topY(0.4) - 0.22, 0.012) : j < 4 ? ((x) => V(x, mix(edjY(x), deepAt(j, x), 0.5), 0.012))(j === 2 ? -1.2 : -1.66) : V(-0.33 * HOLE[j].w, mix(floorAt(j, 0.33 * HOLE[j].w), edjY(0.33 * HOLE[j].w), 0.55), -0.35 * HOLE[j].w)); return at(i).lerp(at(i + 1), k - i); };
  return { model, steps: 5, squeeze, floor: LOW - 0.02, times: [1800, 1600, 1600, 2400, 3200], lit: { decay: 0.02, pus: 0.3, filling: 0.14, seal: 0.04, seal2: 0.04 },
    small: { lig: { at: V(lean(-0.95, -5.1), -5.1, ZB + 0.12), room: 0.3 }, artery: { at: V(1.06, -0.62, -0.2), room: 0.3 }, vein: { at: V(1.375, 0.35, -0.19), room: 0.3 }, plaque: { at: V(...((p) => [p[0], p[1] + 0.12, p[2]])(crownAt(1.15, 0.5))), room: 0.5, beside: [70, -60], wide: [[0.95, 1.05]] }, germ2: { at: (t) => germAt(GERMS[2], t).add(V(0.1, 0, 0.08)), room: 0.4, whole: [[1.95, 2.05]], beside: (t) => [235, t > 3.3 ? -66 : 0], wide: true }, filling: { at: V(0.1, 0.1, FZ), room: 0.8, beside: [230, 62], wide: [[4.9, 5]] }, pus: { at: PUS.clone().add(V(-0.3, -0.35, 0.15)), room: 0.6, beside: [-190, 20], wide: [[3.95, 4.05]] } },
    simplified: 'The canals are filled with another material than the top, so here they are a darker blue. Nerve, vessels and the layer of fibres are drawn too thick, and bacteria far too big. The roots are a little short. Nerve and vessels run in every root, and they fork far finer than here. Root and crown have no seam. The colours of nerve, vessels, pus and filling are for telling them apart.',
    view: { yaw: 0.24, pitch: 0.27, dist: 33.5, look: V(0.1, -2.15, -1), reach: 8 },
    pose(t) { const k = clamp(K(t), 0, 5); for (const f of KEYED) f(k); const m = clamp(film(t), 0, 5); for (const f of filmKeys) f(m); for (const f of rotKeys) f(t < 0.43 ? 3 : k); for (const [o, f] of shown) o.visible = f(t); for (const g of GERMS) g.m.position.copy(germAt(g, t)); const s = step(3.72, 3.97, t); pocket.visible = t > 3.72 && t < 4.24; pocket.scale.setScalar(max(0.05, s)); gap.visible = t > 3.72; gap.scale.setScalar(max(0.05, s)); },
    names(t) {
      return [{ id: 'bone', at: V(...DOT, ZB + 0.004), dx: 175, dy: 20, near: 14 }, { id: 'gum', at: V(...gumAt(0.5, 0.07)), dx: 190, dy: -30, near: 13 }, { id: 'enamel', at: V(2.62, 2.4, 0.01), dx: 190, dy: -60, near: 13 }, { id: 'root', at: V(...side(-1, ((p) => [p[0] - 0.17, p[1]])(ROOT_OUT.at(0.84))), 0.006), dx: -200, dy: 5, near: 13 }, { id: 'dentin', at: V(-2.0, 1.1, 0.004), dx: -200, dy: -20, near: 11 },
        { id: 'pulp', at: V(0.1, -0.35, HEALTHY.dep(0.1, -0.35) + 0.01), dx: 230, dy: 60, near: 10 }, { id: 'nerve', at: V(lean(-1.72, -3.6), -3.6, -0.1), dx: -190, dy: -10, near: 10 }, { id: 'decay', at: cave(t), dx: -190, dy: -90, near: 9 }];
    } };
}
