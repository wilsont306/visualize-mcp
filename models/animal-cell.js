// An animal cell, its front cut away so that one looks deep into it. What is a bag shows that: its skin is thick, and where it is cut one sees the
// pale room in it. All that a step tells lies in one plane, ZC, and stands out behind it: the nucleus, the folded rough ER, the Golgi, the vesicles.
// Its moments are the steps of the picture: 0 a full vesicle waits at the membrane, 1 it has opened, 2 the copy of a plan has gone to a
// ribosome, 3 a chain has grown into the ER, 4 a bag has come off the ER, 5 through the Golgi, 6 a new vesicle is at the membrane again.
// x to the right, y up, z to us.
import { THREE, V } from './kit/kit.js';
import { step, clamp } from './kit/field.js';
import { moving, lines, stroke, chain, HULL, NEAR } from './kit/parts.js';
import { skin, tubes, outward, shape } from './kit/solids.js';
const { PI, sin, cos, hypot, atan2, max, min, sqrt, abs, acos, sign, round } = Math;
const TAU = 2 * PI, RAD = PI / 180;
const rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t)), mix = (a, b, t) => a + (b - a) * t;
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
let seed = 11; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wave = (x, y, z) => (sin(2.1 * x + 1.3 * sin(1.7 * y + z)) + sin(2.7 * y + 1.1 * sin(1.9 * z + x)) + sin(2.3 * z + 1.2 * sin(2.2 * x + y))) / 3; // uneven, from -1 to 1

// ---- the measures
const CELL = { a: 7.4, b: 5.15, c: 4.7 }, TH = 0.36, CUT = 1.0; // the cell, how thick its skin is drawn, and where that is cut
const ZC = 0.75; // where the things in it are cut
const N = V(-3.75, 0.05, ZC - 0.35), R = 2.0; // the nucleus
const SPREAD = 0.3; // the sacs of the ER open like a funnel behind the cut, so that one sees their outsides with the ribosomes
const LAST = 4.12, FAT = 0.27, COAT = 0.075; // the outermost sac: how far from the middle of the nucleus, half its width; how thick the skins of the sacs are
const BAG = 0.56, SKIN = 0.2; // the vesicles
const READ = 41 * RAD; // where on the last sac the large ribosome sits

// ---- paints
const flesh = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5, ...o });
const FLESH = flesh(), DULL = flesh({ roughness: 0.8, clearcoat: 0 }), WET = flesh({ roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.6 });
const as = (id, o) => { o.userData.id = id; return o; };
function normals(pos, tri) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(tri); g.computeVertexNormals(); return g.attributes.normal.array; }
const many = (at, n = 180) => range(n + 1, (i) => V(...at(i / n)));
const inkOn = (mat, ...rows) => lines(rows.flatMap((a) => chain(a)), mat);
/** A sheet over a grid of places at(u, v). closed: v goes round. looks: which way it looks in its middle. keep(u, v): whether a cell of it is there. */
function sheet(us, vs, at, { colour = () => rgb('#fff'), mat = FLESH, closed = false, looks, line = null, keep = null } = {}) {
  const U = typeof us === 'number' ? range(us + 1, (i) => i / us) : us, W = typeof vs === 'number' ? range(vs + 1, (i) => i / vs) : vs, n = W.length, pos = [], col = [], tri = [];
  for (const u of U) for (const v of W) { const p = at(u, v); pos.push(...p); colour(u, v, p).toArray(col, col.length); }
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < n - 1; j++) { if (keep && !keep((U[i] + U[i + 1]) / 2, (W[j] + W[j + 1]) / 2)) continue; const a = i * n + j, b = a + 1, c = a + n, d = c + 1; tri.push(a, b, c, b, d, c); }
  let nor = normals(pos, tri); const i = U.length >> 1, j = n >> 1, k = 3 * (i * n + j), w = looks(U[i], W[j]);
  if (nor[k] * w[0] + nor[k + 1] * w[1] + nor[k + 2] * w[2] < 0) { for (let q = 0; q < tri.length; q += 3) [tri[q], tri[q + 1]] = [tri[q + 1], tri[q]]; nor = normals(pos, tri); }
  if (closed) for (let r = 0; r < U.length; r++) { const a = 3 * r * n, b = a + 3 * (n - 1); for (let q = 0; q < 3; q++) nor[a + q] = nor[b + q] = (nor[a + q] + nor[b + q]) / 2; }
  return moving({ pos, nor, pos1: pos, nor1: nor, col, tri }, mat, { line: Boolean(line), hull: line ?? HULL });
}
/** Several shapes { pos, nor, tri, col, colour } as one piece. */
function together(list, mat, { line = null, colour = '#ffffff' } = {}) {
  const pos = [], nor = [], col = [], tri = []; for (const a of list) { const o = pos.length / 3, c = rgb(a.colour ?? colour); for (const v of a.pos) pos.push(v); for (const v of a.nor) nor.push(v); for (const v of a.tri) tri.push(v + o); if (a.col) for (const v of a.col) col.push(v); else for (let q = 0; q < a.pos.length; q += 3) col.push(c.r, c.g, c.b); }
  return moving({ pos, nor, pos1: pos, nor1: nor, col, tri }, mat, { line: Boolean(line), hull: line ?? NEAR });
}
/** A round thread along points, r(s) thick. */
function thread(P, r, k = 7) {
  const pos = [], nor = [], tri = [], n = P.length - 1; let X = V(0.31, 0.2, 0.93);
  for (let i = 0; i <= n; i++) { const T = P[min(n, i + 1)].clone().sub(P[max(0, i - 1)]).normalize(); X = X.clone().addScaledVector(T, -X.dot(T)).normalize(); const Y = T.clone().cross(X), q = typeof r === 'function' ? r(i / n) : r; for (let j = 0; j < k; j++) { const a = (j / k) * TAU, d = X.clone().multiplyScalar(cos(a)).addScaledVector(Y, sin(a)); nor.push(...d.toArray()); pos.push(...P[i].clone().addScaledVector(d, q).toArray()); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); tri.push(a, b, a + k, b, b + k, a + k); }
  return { pos, nor, tri };
}
const ICO = [0, 1].map((k) => { const g = new THREE.IcosahedronGeometry(1, k), p = g.attributes.position.array, known = new Map(), at = [], tri = []; for (let i = 0; i < p.length; i += 3) { const key = [0, 1, 2].map((q) => round(p[i + q] * 1e3)).join(); if (!known.has(key)) { known.set(key, at.length); at.push([p[i], p[i + 1], p[i + 2]]); } tri.push(known.get(key)); } return { at, tri }; });
/** A small ball, coarse or (fine = 1) less so. */
const pea = ([x, y, z], r, colour, fine = 0) => ({ pos: ICO[fine].at.flatMap(([a, b, c]) => [x + r * a, y + r * b, z + r * c]), nor: ICO[fine].at.flat(), tri: ICO[fine].tri, colour });
/** Small things, those near each other in one list: what reaches less far is thinned less. */
const nearby = (list, wide = 2.2) => [...Map.groupBy(list, ({ pos: [x, y] }) => `${Math.floor(x / wide)} ${Math.floor(y / wide)}`).values()];
/** The head of a fat molecule, on a face that looks to us. */
const bead = ([x, y, z], r, colour) => { const pos = [x, y, z + 0.6 * r], nor = [0, 0, 1], tri = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; pos.push(x + r * cos(a), y + r * sin(a), z); nor.push(0.75 * cos(a), 0.75 * sin(a), 0.66); tri.push(0, 1 + i, 1 + (i + 1) % 10); } return { pos, nor, tri, colour }; };
/** A flat patch with an outline [x, y], at a height z. */
function flat(points, z, colour) { const k = points.length, tri = THREE.ShapeUtils.triangulateShape(points.map(([x, y]) => new THREE.Vector2(x, y)), []).flat(), pos = points.flatMap(([x, y]) => [x, y, typeof z === 'function' ? z(x, y) : z]); const [A, B, C] = tri.slice(0, 3).map((i) => points[i]); if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0) tri.reverse(); return { pos, nor: range(3 * k, (q) => (q % 3 === 2 ? 1 : 0)), tri, colour }; }

// ---- a flat bag along a line, open in front. line: [x, y, half its width] from end to end
function outline(line, gap = 0.07) {
  const c = new THREE.CatmullRomCurve3(line.map(([x, y, w]) => V(x, y, w)), false, 'centripetal'), n = Math.ceil(c.getLength() / gap), C = c.getSpacedPoints(n), side = [], T = C.map((_, i) => { const d = C[min(n, i + 1)].clone().sub(C[max(0, i - 1)]); return atan2(d.y, d.x); });
  const put = (i, a) => side.push({ x: C[i].x, y: C[i].y, w: C[i].z, a });
  for (let i = 0; i <= n; i++) put(i, T[i] - PI / 2); for (let q = 1; q < 10; q++) put(n, T[n] - PI / 2 + q / 10 * PI);
  for (let i = n; i >= 0; i--) put(i, T[i] + PI / 2); for (let q = 1; q < 10; q++) put(0, T[0] + PI / 2 + q / 10 * PI);
  return [...side, side[0]];
}
/** to(x, y, back): where a point of the outline is so far behind the cut. */
function sac(line, { deep, to, colour, room, edge, coat = COAT, low = 0.4, z = ZC, back = 0.4, tint = null, hull = HULL, cut = () => true }) {
  const L = outline(line), S = range(L.length), at = (i, off, share, d) => { const { x, y, w, a } = L[i], q = max(0, w + off) * share, [X, Y] = to(x + q * cos(a), y + q * sin(a), d); return [X, Y, z - d]; };
  const rows = [...range(9, (i) => [i / 8 * (deep - back), 1]), ...range(7, (i) => { const a = (i + 1) / 7 * PI / 2; return [deep - back + back * sin(a), cos(a)]; })];
  const E = S.filter((i) => cut(L[i])); // where its cut edge is drawn: not where it runs into something else
  const paintAt = (i, d, p) => { const c = colour(p, d); return tint ? tint(c, L[i]) : c; };
  const out = [sheet(range(rows.length), S, (u, i) => at(i, 0, rows[u][1], rows[u][0]), { closed: true, line: hull, looks: (u, i) => [cos(L[i].a), sin(L[i].a), 0.3], colour: (u, i, p) => paintAt(i, rows[u][0], p) }),
    sheet(1, E, (u, i) => at(i, -u * coat, 1, 0), { mat: DULL, looks: () => [0, 0, 1], colour: (u, i) => (tint ? tint(rgb(edge), L[i]) : rgb(edge)) }),
    sheet([0, 0.5, 0.8, 1], S, (u, i) => at(i, -coat, u < 0.6 ? 1 : (1 - u) / 0.5, u < 0.6 ? low * 2 * u * 0.85 : low), { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: (u, i) => { const c = mixed(room[0], room[1], u); return tint ? tint(c, L[i]) : c; } })];
  out.push(inkOn(stroke(1.1), E.map((i) => V(...at(i, 0, 1, 0)).setZ(z + 0.002)), E.map((i) => V(...at(i, -coat, 1, 0)).setZ(z + 0.002))));
  return { out, L, at };
}

// ---- a round bag that joins a skin, or comes off it. In the plane of the cut it is a line that comes along the skin, turns in at the mouth
// and goes round the bag; behind the cut the same turned about its mouth. k = 0: round, with a narrow mouth. k = 1: it lies flat in the skin.
// Its skin is as large all the while. host(y, back, out): a place on the skin: so far along it, so far behind the cut, so far out of it.
// inward: the bag lies on its inner side. bare: the skin round the mouth isn't drawn, for there is one already.
const KEYS = [0, 0.16, 0.36, 0.62, 1], RIM = 9, CAP = 17, ROUND = 16;
function joining({ host, dir, size = BAG, wide, square = false, thick, coat = SKIN, gap, skinId, bagId, skinColours, bagColours, beads = false, lift = 0, inward = false, bare = false }) {
  const profile = (k, edge) => { // [how far from the axis, how far off the skin, half its thickness], from the edge to the farthest place of the bag
    const open = mix(PI - 0.32, 0.03, k), big = size * sqrt(2 / (1 - cos(open))), mouth = big * sin(open), off = gap * (1 - k) ** 1.5, P = [];
    for (let i = 0; i < RIM; i++) { const s = i / (RIM - 1); P.push([mix(edge, mouth, s), off * step(0.35, 1, s), mix(thick, mix(coat, thick, k), s) / 2]); }
    for (let i = 1; i <= CAP; i++) { const a = open * (1 - i / CAP); P.push([big * sin(a), off + big * (cos(a) - cos(open)), mix(coat, thick, k) / 2]); }
    let Q = P; for (let turn = 0; turn < 3; turn++) Q = Q.map((p, i) => (i < 1 || i >= Q.length - 2 ? p : p.map((v, q) => (Q[i - 1][q] + 2 * v + Q[i + 1][q]) / 4)));
    return Q.map((p, i) => { const a = Q[max(0, i - 1)], b = Q[min(Q.length - 1, i + 1)]; let [x, y] = [a[1] - b[1], b[0] - a[0]]; if (i === Q.length - 1) [x, y] = [0, -1]; const l = hypot(x, y) || 1; return [...p, -x / l, -y / l]; }); // and which way is out of the bag
  };
  const edgeAt = (a) => (square ? min(wide / max(abs(cos(a)), 1e-6), wide / max(abs(sin(a)), 1e-6)) : wide);
  const place = ([r, d, h, nr, nd], a, s) => { const q = r + nr * h * s, o = nd * h * s, p = host(q * cos(a), q * sin(a), (inward ? -o : o) - thick / 2); p[0] += dir * d; p[2] += lift; return p; };
  const turns = range(ROUND + 1, (i) => i / ROUND * PI), TOTAL = RIM + CAP, [first, second] = [range(RIM), range(CAP + 1, (i) => RIM - 1 + i)];
  const parts = [], all = KEYS.map((k) => turns.map((a) => profile(k, edgeAt(a))));
  const add = (id, make, tri, look, colours, mat, line) => { // make(key) gives its places
    const shapes = KEYS.map((_, q) => make(q)), g = new THREE.BufferGeometry(), nor = normals(shapes[2], tri); const w = look; let sum = 0; for (let i = 0; i < nor.length; i += 3) sum += nor[i] * w(i / 3)[0] + nor[i + 1] * w(i / 3)[1] + nor[i + 2] * w(i / 3)[2]; if (sum < 0) for (let q = 0; q < tri.length; q += 3) [tri[q], tri[q + 1]] = [tri[q + 1], tri[q]];
    const f = (a) => new THREE.BufferAttribute(new Float32Array(a), 3), c = rgb(colours); g.setAttribute('position', f(shapes[0])); g.setAttribute('normal', f(normals(shapes[0], tri))); g.setAttribute('color', f(range(shapes[0].length / 3, () => [c.r, c.g, c.b]).flat())); g.setIndex(tri);
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; if (line) m.add(new THREE.Mesh(g, line)); parts.push({ o: as(id, m), shapes, put: (p) => g.attributes.position.array.set(p) }); };
  const grid = (rows, cols) => { const t = [], c = cols.length; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < c - 1; j++) { const a = i * c + j; t.push(a, a + 1, a + c, a + 1, a + c + 1, a + c); } return t; };
  for (const [id, list, [out, inside, cut]] of [[skinId, first, skinColours], [bagId, second, bagColours]].slice(bare ? 1 : 0)) {
    for (const [s, colours] of [[1, out], [-1, inside]]) add(id, (q) => turns.flatMap((a, i) => list.flatMap((j) => place(all[q][i][j], a, s))), grid(turns, list), (n) => { const i = (n / list.length) | 0, p = all[2][i][list[n % list.length]]; return [dir * p[4] * s, p[3] * cos(turns[i]) * s, -p[3] * sin(turns[i]) * s]; }, colours, s > 0 ? FLESH : DULL, s > 0 ? NEAR : null);
    for (const e of [0, ROUND]) add(id, (q) => list.flatMap((j) => [1, -1].flatMap((s) => { const p = place(all[q][e][j], turns[e], s); p[2] = host(0, 0, 0)[2] + lift + 0.004; return p; })), grid(list, [0, 1]), () => [0, 0, 1], cut, DULL, null);
    if (beads) for (const e of [0, ROUND]) { const own = id === skinId ? [1, 3.2, 5.4] : range(8, (i) => RIM + 0.6 + i * 2.15), r = 0.07, spot = (q, j, s) => { const i = min(TOTAL - 2, j | 0), f = j - i, A = place(all[q][e][i], turns[e], s * 0.62), B = place(all[q][e][i + 1], turns[e], s * 0.62); return [mix(A[0], B[0], f), mix(A[1], B[1], f), host(0, 0, 0)[2] + lift + 0.006]; };
      const list = own.flatMap((j) => [1, -1].map((s) => [j, s])); add(id, (q) => list.flatMap(([j, s]) => bead(spot(q, j, s), r).pos), list.flatMap((_, i) => bead([0, 0, 0], 1).tri.map((v) => v + 11 * i)), () => [0, 0, 1], id === skinId ? HEAD : '#d08f3e', FLESH, null); }
    const rows = (q) => [0, ROUND].flatMap((e) => [1, -1].flatMap((s) => chain(list.map((j) => { const p = place(all[q][e][j], turns[e], s); return V(p[0], p[1], host(0, 0, 0)[2] + lift + 0.007); }))));
    const shapes = KEYS.map((_, q) => rows(q)), l = lines(shapes[0], stroke(1.1)); parts.push({ o: as(id, l), shapes, put: (p) => l.userData.set(p) });
  }
  const g = new THREE.Group(); for (const { o } of parts) g.add(o);
  const mouthAt = (k) => profile(k, wide)[RIM][0];
  return { g, mouthAt, set(k) { let i = 0; while (i < KEYS.length - 2 && k > KEYS[i + 1]) i++; const f = clamp((k - KEYS[i]) / (KEYS[i + 1] - KEYS[i])); for (const { shapes, put } of parts) { const [a, b] = [shapes[i], shapes[i + 1]]; put(a.map((v, q) => v + f * (b[q] - v))); } } };
}
/** The same bag by itself: a ball, its front half cut away. */
function bagOf(id, [out, inside, cut], beads) {
  const g = as(id, new THREE.Group()), r0 = BAG + SKIN / 2, r1 = BAG - SKIN / 2, ball = (r, u, v) => { const a = u * PI, b = v * TAU; return [r * cos(b) * cos(a / 2), r * sin(b) * cos(a / 2), -r * sin(a / 2)]; };
  g.add(sheet(12, 40, (u, v) => ball(r0, u, v), { closed: true, line: NEAR, looks: (u, v) => ball(1, u, v), colour: () => rgb(out) }), sheet(12, 40, (u, v) => ball(r1, u, v), { closed: true, mat: DULL, looks: (u, v) => ball(-1, u, v), colour: () => rgb(inside) }),
    sheet(1, 40, (u, v) => ball(mix(r0, r1, u), 0, v), { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: () => rgb(cut) }), inkOn(stroke(1.1), many((v) => { const p = ball(r0, 0, v); p[2] = 0.003; return p; }, 48), many((v) => { const p = ball(r1, 0, v); p[2] = 0.003; return p; }, 48)));
  if (beads) g.add(together(range(34, (i) => { const s = i % 2 ? 1 : -1, a = ((i >> 1) + 0.5) / 17 * TAU; return bead([(BAG + s * 0.062) * cos(a), (BAG + s * 0.062) * sin(a), 0.004], 0.07, '#d08f3e'); }), FLESH));
  return g;
}

// ---- the skin of the cell, as a place on a ball that is wider than it is high
const HEAD = '#7f9fe6';
const cellAt = (w, z, off = 0) => { const s = sqrt(max(0, 1 - (z / (CELL.c + off)) ** 2)); return [(CELL.a + off) * s * cos(w), (CELL.b + off) * s * sin(w), z]; };
const GATE = 1.3, GATE_W = GATE / CELL.b; // the piece of it that opens
const EDGE_X = cellAt(0, CUT)[0];
const DOCK = V(EDGE_X - TH - BAG - SKIN / 2 - 0.05, 0, CUT);

// ---- the rough ER: one bag that goes to and fro round the nucleus. [angle, distance from its middle, half its width]
const polar = (a, r) => [N.x + r * cos(a), N.y + r * sin(a)];
const ER_LINE = (() => {
  const P = [], arc = (a, b, r, w) => range(Math.ceil(abs(b - a) / 9) + 1, (i, n = Math.ceil(abs(b - a) / 9)) => P.push([...polar(mix(a, b, i / n) * RAD, r), typeof w === 'function' ? w(i / n) : w]));
  const turn = (a, r0, r1, way, w0, w1) => { const m = (r0 + r1) / 2, h = (r1 - r0) / 2; for (const q of [-45, 0, 45]) P.push([...polar(a * RAD + way * 1.0 * h * cos(q * RAD) / m, m + h * sin(q * RAD)), mix(w0, w1, 0.5 + q / 90)]); };
  P.push([...polar(-88 * RAD, R - 0.13), 0.11], [...polar(-82 * RAD, R + 0.05), 0.13], [...polar(-74 * RAD, R + 0.32), 0.15]);
  arc(-64, 38, 2.44, 0.155); turn(38, 2.44, 2.96, 1, 0.155, 0.155); arc(38, -50, 2.96, 0.155); turn(-50, 2.96, 3.48, -1, 0.155, 0.155); arc(-50, 38, 3.48, 0.155); turn(40, 3.48, LAST, 1, 0.16, 0.22); arc(38, -44, LAST, (u) => 0.24 + (FAT - 0.24) * step(0, 0.15, u));
  return P;
})();
const funnel = (x, y, d) => { const s = 1 + SPREAD * d / 2.4; return [N.x + (x - N.x) * s, N.y + (y - N.y) * s]; };
// ---- the Golgi: four sacs like bowls that stand one in the other
const SACS = [{ id: 'sac1', x: 2.38, half: 1.35 }, { id: 'sac2', x: 2.98, half: 1.85 }, { id: 'sac3', x: 3.58, half: 1.8 }, { id: 'sac4', x: 4.18, half: 1.5 }], WIDE = 0.2, HOLLOW = 6.4;
const bowl = (x, y, d) => { const s = sqrt(max(0.05, 1 - (d / 2.75) ** 2)); return [x + d * d * 0.1, y * s]; };

export function make() {
  const model = new THREE.Group(), add = (id, ...things) => { for (const o of things) model.add(id ? as(id, o) : o); return things[0]; };

  // ---- the skin of the cell: two layers of fat, their heads out and in, their tails between
  const blue = rgb('#86a8ea'), deepBlue = rgb('#5f86d8');
  const across = (to) => range(181, (i) => i / 180 * TAU + 0).concat([GATE_W, TAU - GATE_W]).sort((a, b) => a - b);
  const depth = [...range(9, (i) => CUT - i / 8 * GATE), ...range(26, (i) => { const a = (i + 1) / 26; const z0 = CUT - GATE; return mix(z0, -CELL.c + 1e-6, 1 - (1 - a) ** 1.6); })], shut = (z, w) => !(z > CUT - GATE && (w < GATE_W || w > TAU - GATE_W));
  add('skin', sheet(depth, across(), (z, w) => cellAt(w, z), { closed: true, keep: shut, line: HULL, looks: (z, w) => [cos(w), sin(w), 0], colour: (z, w, [x, y]) => blue.clone().lerp(deepBlue, 0.3 + 0.4 * wave(x * 1.1, y * 1.1, z * 1.1)) }));
  add('room', sheet(depth.map((z) => max(z, -CELL.c + TH + 1e-6)), across(), (z, w) => cellAt(w, z, -TH), { closed: true, keep: shut, mat: DULL, looks: (z, w) => [-cos(w), -sin(w), 0], colour: (z, w, [x, y]) => mixed('#d9e4fb', '#a9bfee', 0.2 + 0.16 * (CUT - z) + 0.14 * wave(x * 0.7, y * 0.7, z)) }));
  add('skin', sheet([0, 1], across(), (u, w) => cellAt(w, CUT, -u * TH), { closed: true, keep: (u, w) => shut(CUT, w), mat: DULL, looks: () => [0, 0, 1], colour: () => rgb('#eef3fe') }));
  const round_ = (off, a = GATE_W, b = TAU - GATE_W, n = 170) => range(n + 1, (i) => V(...cellAt(mix(a, b, i / n), CUT, off)).setZ(CUT + 0.003));
  add('skin', inkOn(stroke(1.3), round_(0), round_(-TH)));
  const fats = (from, to, n) => { const heads = [], tails = []; for (let i = 0; i < n; i++) { const w = mix(from, to, (i + 0.5) / n); for (const s of [1, -1]) { const at = (o) => cellAt(w, CUT, -TH / 2 + s * o); heads.push(bead([...at(0.112).slice(0, 2), CUT + 0.004], 0.071, HEAD)); tails.push([0.045, 0.004].map((o) => V(...at(o)).setZ(CUT + 0.004))); } } return [together(heads, FLESH), inkOn(stroke(0.9, '#8ea9de'), ...tails)]; };
  // evenly along the edge
  { const W = range(1201, (i) => mix(GATE_W, TAU - GATE_W, i / 1200)), S = [0]; for (let i = 1; i <= 1200; i++) { const [a, b] = [cellAt(W[i - 1], CUT), cellAt(W[i], CUT)]; S.push(S[i - 1] + hypot(a[0] - b[0], a[1] - b[1])); } const n = round(S[1200] / 0.175), heads = [], tails = []; let k = 0;
    for (let i = 0; i < n; i++) { const s = (i + 0.5) / n * S[1200]; while (S[k + 1] < s) k++; const w = mix(W[k], W[k + 1], (s - S[k]) / (S[k + 1] - S[k])); for (const q of [1, -1]) { const at = (o) => cellAt(w, CUT, -TH / 2 + q * o); heads.push(bead([...at(0.112).slice(0, 2), CUT + 0.004], 0.071, HEAD)); tails.push([0.05, 0.006].map((o) => V(...at(o)).setZ(CUT + 0.004))); } }
    add('skin', together(heads, FLESH), inkOn(stroke(0.9, '#8ea9de'), ...tails)); }
  // the piece where the vesicle joins it: shut, and as it opens
  const gate = as('skin', new THREE.Group()); model.add(gate); { const W = range(17, (i) => mix(-GATE_W, GATE_W, i / 16)), Z = depth.slice(0, 9), pale = () => rgb('#eef3fe');
    gate.add(sheet(Z, W, (z, w) => cellAt(w, z), { line: HULL, looks: () => [1, 0, 0], colour: (z, w, [x, y]) => blue.clone().lerp(deepBlue, 0.3 + 0.4 * wave(x * 1.1, y * 1.1, z * 1.1)) }), as('room', sheet(Z, W, (z, w) => cellAt(w, z, -TH), { mat: DULL, looks: () => [-1, 0, 0], colour: () => rgb('#c9d7f7') })), sheet([0, 1], W, (u, w) => cellAt(w, CUT, -u * TH), { mat: DULL, looks: () => [0, 0, 1], colour: pale }), inkOn(stroke(1.3), round_(0, -GATE_W, GATE_W, 16), round_(-TH, -GATE_W, GATE_W, 16)), ...fats(-GATE_W, GATE_W, 15)); }
  const GOLD = ['#e6b15c', '#fbe6bf', '#f7d79c'], SKY = ['#8db4f4', '#e3ecfd', '#b9d0fa'];
  const opening = joining({ host: (y, back, out) => cellAt(y / CELL.b, CUT - back, out), dir: -1, inward: true, wide: GATE, square: true, thick: TH, gap: 0.3, skinId: 'skin', bagId: 'vesicle', skinColours: ['#c9d7f7', '#86a8ea', '#eef3fe'], bagColours: GOLD, beads: true }); model.add(opening.g);

  nucleus(add);

  // ---- the rough ER, and the ribosomes on it
  const sky = rgb('#a5c3f7'), skyDeep = rgb('#7ba3ec'), rose = rgb('#ee8f7f');
  const er = sac(ER_LINE, { deep: 2.5, to: funnel, colour: ([x, y], d) => sky.clone().lerp(skyDeep, 0.25 + 0.2 * d + 0.15 * wave(x, y, d)), room: ['#e9f0fe', '#c4d6fa'], edge: '#7ea6f0', cut: ({ x, y, w, a }) => hypot(x + w * cos(a) - N.x, y + w * sin(a) - N.y) > R - 0.03, tint: (c, { x, y }) => c.clone().lerp(rose, 0.85 * step(R + 0.42, R + 0.02, hypot(x - N.x, y - N.y))) }); add('er', ...er.out);
  { // where its room runs into the room between the two skins of the nucleus
    const c = new THREE.CatmullRomCurve3(ER_LINE.slice(0, 4).map(([x, y]) => V(x, y, 0)), false, 'centripetal'), P = c.getPoints(12).slice(0, 8), T = P.map((p, i) => (P[i + 1] ?? p).clone().sub(P[i - 1] ?? p).normalize()), w = 0.05; add('er', together([flat([...P.map((p, i) => [p.x - T[i].y * w, p.y + T[i].x * w]), ...P.map((p, i) => [p.x + T[i].y * w, p.y - T[i].x * w]).reverse()], ZC + 0.045, '#f6d6ce')], DULL)); }
  { const list = [], { L, at } = er, put = (i, d, r = 0.082) => { const p = at(i, 0.045, 1, d); list.push(pea(p, r * (0.92 + 0.16 * chance()), i % 3 ? '#3f68c8' : '#5079d6', 1)); };
    let way = 0; for (let i = 1; i < L.length - 1; i++) { const { x, y, w, a } = L[i], far = hypot(x - N.x, y - N.y), ang = atan2(y - N.y, x - N.x), out = cos(a - ang); way += hypot(L[i].x - L[i - 1].x + L[i].w * cos(L[i].a) - L[i - 1].w * cos(L[i - 1].a), L[i].y - L[i - 1].y + L[i].w * sin(L[i].a) - L[i - 1].w * sin(L[i - 1].a)); if (way < 0.235) continue; way = 0; if (far < R + 0.25) continue;
      const last = far > LAST - 0.1 && out > 0.2; if (last && (abs(ang - READ) < 0.19 || abs(ang) < 0.32)) { for (const d of abs(ang) < 0.32 ? [1.3, 1.65, 2.0] : [1.0, 1.35, 1.7, 2.05]) put(i, d + 0.12 * (i % 2)); continue; }
      if (out > -0.2) for (const d of last ? [0.22, 0.6, 1.0, 1.35, 1.7, 2.05] : [0.2, 0.5]) put(i, d + 0.12 * (i % 2)); else put(i, 0.16); }
    add('er', ...nearby(list).map((some) => together(some, FLESH))); }

  // ---- the large ribosome: two parts, the copy runs between them
  { const d = V(cos(READ), sin(READ), 0), t = V(d.y, -d.x, 0), foot = N.x === 0 ? 0 : LAST + FAT, lump = (r, [a, b, c], k) => { const o = V(N.x, N.y, ZC + 0.02).addScaledVector(d, r); return sheet(26, 40, (u, v) => { const h = u * PI, w = v * TAU, e = [cos(h), sin(h) * cos(w), sin(h) * sin(w)], s = 1 + 0.07 * wave(e[0] * 2 + k, e[1] * 2.2, e[2] * 2), p = o.clone().addScaledVector(d, a * s * sign(e[0]) * abs(e[0]) ** 0.8).addScaledVector(t, b * s * e[1]); p.z += c * s * e[2]; return p.toArray(); }, { closed: true, line: HULL, mat: WET, looks: (u, v) => { const h = u * PI, w = v * TAU; return d.clone().multiplyScalar(cos(h)).addScaledVector(t, sin(h) * cos(w)).add(V(0, 0, sin(h) * sin(w))).toArray(); }, colour: (u, v, [x, y, z]) => mixed(k ? '#7fa4f2' : '#4f7fe6', k ? '#a3bffa' : '#7098ee', 0.5 + 0.5 * wave(x * 5, y * 5, z * 5)) }); };
    add('big', lump(foot + 0.3, [0.33, 0.56, 0.46], 0)); add('little', lump(foot + 1.03, [0.2, 0.47, 0.38], 1)); }

  // ---- the Golgi
  const straw = rgb('#eebf6c'), tan = rgb('#d9983f'), face = (s, y, off) => s.x + y * y / HOLLOW + off;
  for (const s of SACS) { const line = range(15, (i) => { const y = mix(-s.half, s.half, i / 14); return [face(s, y, 0), y, WIDE * (1 + 0.42 * step(0.72, 1, abs(y) / s.half))]; }); add(s.id, ...sac(line, { deep: 2.0, back: 0.35, to: bowl, colour: ([x, y], d) => straw.clone().lerp(tan, 0.2 + 0.22 * d + 0.15 * wave(x, y * 1.5, d)), room: ['#fdf3dc', '#f3d9a4'], edge: '#dca04a' }).out); }
  // small bags that come off its edges
  const small = (id, at, r) => { const b = sheet(16, 26, (u, v) => { const a = u * PI, w = v * TAU; return [at[0] + r * sin(a) * cos(w), at[1] + r * sin(a) * sin(w), at[2] + r * cos(a)]; }, { closed: true, line: NEAR, mat: WET, looks: (u, v) => [sin(u * PI) * cos(v * TAU), sin(u * PI) * sin(v * TAU), cos(u * PI)], colour: () => rgb('#eebf6c') }); add(id, b); };
  small('shuttle1', [4.12, 2.42, 0.45], 0.2); small('shuttle1', [3.25, 2.42, 0.1], 0.17); small('shuttle2', [4.5, -2.12, 0.4], 0.19); small('shuttle2', [2.75, -1.98, 0.35], 0.16); small('shuttle2', [5.05, -1.75, 0.0], 0.17);

  // ---- bags that come off the ER, join the first sac, and come off the last one
  const erHost = (y, back, out) => { const r = (LAST + FAT + out) * (1 + SPREAD * back / 2.4), a = y / (LAST + FAT); return [N.x + r * cos(a), N.y + r * sin(a), ZC - back]; }, sacHost = (s, side) => (y, back, out) => { const [x, Y] = bowl(face(s, y, side * (WIDE + out)), y, back); return [x, Y, ZC - back]; };
  const skyRim = ['#a5c3f7', '#e3ecfd', '#7ea6f0'], goldRim = ['#e6b15c', '#fbe6bf', '#dca04a'];
  const off = joining({ host: erHost, dir: 1, wide: 1.2, thick: COAT + 0.02, gap: 0.06, skinId: 'er', bagId: 'cab', skinColours: skyRim, bagColours: SKY, lift: 0.05, bare: true });
  const into = joining({ host: sacHost(SACS[0], -1), dir: -1, wide: 1.2, thick: COAT + 0.02, gap: 0.06, skinId: 'sac1', bagId: 'cab', skinColours: goldRim, bagColours: SKY, lift: 0.05, bare: true });
  const away = joining({ host: sacHost(SACS[3], 1), dir: 1, wide: 1.2, thick: COAT + 0.02, gap: 0.06, skinId: 'sac4', bagId: 'vesicle', skinColours: goldRim, bagColours: GOLD, lift: 0.05, bare: true }); model.add(off.g, into.g, away.g);
  // the doorway in the skin of the sac: a pale patch over its cut
  const doorway = (id, host, colour, z) => { const n = 9, wide = 0.05, pos = [], tri = [], c = rgb(colour), col = []; for (let i = 0; i < n; i++) for (const s of [0, 1]) { pos.push(0, 0, ZC); col.push(c.r, c.g, c.b); } for (let i = 0; i < n - 1; i++) tri.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    const at = (m) => { const p = []; for (let i = 0; i < n; i++) { const y = mix(-m, m, i / (n - 1)); for (const o of [0.03 + wide, -COAT - 0.03]) { const q = host(y, 0, o); p.push(q[0], q[1], ZC + z); } } return p; }; const p = at(0.3), a = [0, 1, 2].map((i) => V(p[3 * i], p[3 * i + 1], 0)); if (a[1].sub(a[0]).cross(a[2].sub(a[0])).z < 0) for (let q = 0; q < tri.length; q += 3) [tri[q], tri[q + 1]] = [tri[q + 1], tri[q]];
    const m = moving({ pos: p, nor: range(6 * n, (q) => (q % 3 === 2 ? 1 : 0)), pos1: p, nor1: p, col, tri }, DULL, { line: false }); m.geometry.morphAttributes = {}; m.castShadow = false; m.userData.wide = (w) => m.geometry.attributes.position.array.set(at(w)); add(id, m); return m; };
  const doors = [doorway('er', erHost, '#e6eefe', 0.045), doorway('sac1', sacHost(SACS[0], -1), '#fdf3dc', 0.045), doorway('sac4', sacHost(SACS[3], 1), '#fdf3dc', 0.045)];
  // the hole through which the chain comes in
  const hole = add('er', together([flat([[-0.075, -0.09], [0.075, -0.09], [0.075, 0.09], [-0.075, 0.09]].map(([a, b]) => { const r = LAST + FAT - COAT / 2 + b, w = READ + a / r; return polar(w, r); }), ZC + 0.006, '#e6eefe')], DULL));
  const cab = bagOf('cab', SKY), vesicle = bagOf('vesicle', GOLD, true); model.add(cab, vesicle);

  mitochondria(add); smoothEr(add); centrosome(add); lysosomes(add);

  // ---- ribosomes that swim by themselves
  { const spots = [[0.95, 2.25], [1.35, 2.75], [0.75, 1.55], [1.5, 1.75], [1.75, 2.3], [0.55, 2.75], [5.6, 1.15], [6.1, 1.35], [5.55, -1.0], [6.05, -1.3], [5.3, 2.95], [-5.9, 1.9], [-6.2, 1.35], [-6.15, -1.35], [-5.75, -1.95], [2.25, -2.35], [1.95, -1.6], [0.3, -1.9], [0.75, -0.95], [1.75, -0.95]]; add('free1', together(spots.flatMap(([x, y], i) => { const z = 0.15 - 0.5 * (i % 3), a = i * 2.1; return [pea([x, y, z], 0.1, '#4a75d8', 1), pea([x + 0.09 * cos(a), y + 0.09 * sin(a), z + 0.04], 0.07, '#7fa4f2', 1)]; }), FLESH)); }

  // ---- what travels
  const violet = ['#8f7be0', '#a596ea', '#7a66cf'], mover = (id, list, mat = FLESH) => { const o = together(list, mat, { line: NEAR }); o.geometry.morphAttributes = {}; o.onBeforeRender = () => {}; const base = o.geometry.attributes.position.array.slice(); add(id, o); return { o, base }; };
  // a protein: a chain, folded up into a knot
  const LINKS = 12, folds = range(LINKS, (i) => { const s = i / (LINKS - 1), z = 1 - 2 * (i + 0.5) / LINKS, a = i * 2.39996; return [0.105 * sqrt(1 - z * z) * cos(a) * (0.85 + 0.2 * (i % 2)), 0.105 * sqrt(1 - z * z) * sin(a), 0.1 * z + 0.02 * s]; });
  const chainOf = (id) => { const m = mover(id, range(LINKS, (i) => pea([0, 0, 0], 0.075, violet[i % 3], 1))); return { o: m.o, set(at) { const P = m.o.geometry.attributes.position.array, n = ICO[1].at.length; for (let i = 0; i < LINKS; i++) { const [x, y, z] = at(i); for (let q = 0; q < n; q++) { const k = 3 * (i * n + q); P[k] = m.base[k] + x; P[k + 1] = m.base[k + 1] + y; P[k + 2] = m.base[k + 2] + z; } } } }; };
  const lumen = (a) => V(...polar(a, LAST), ZC + 0.05), EXIT = V(...polar(READ, LAST + FAT + 0.08), ZC + 0.05), TIP = lumen(READ - 0.27), BEND = lumen(READ - 0.03);
  const stretched = (g, i) => { const s = i / (LINKS - 1), to = s < 0.25 ? EXIT.clone().lerp(BEND, s / 0.25) : BEND.clone().lerp(TIP, (s - 0.25) / 0.75); return EXIT.clone().lerp(to, g); };
  const fresh = ['new1', 'new2', 'new3'].map(chainOf), growing = chainOf('chain'), done = ['p1', 'p2', 'p3'].map((id) => mover(id, folds.map((p, i) => pea(p, 0.075, violet[i % 3], 1)))), inSacs = [];
  const mark = mover('new1', [pea([0, 0, 0], 0.05, violet[0])]); // the name Protein goes along with the first one, in the vesicle too
  for (const [id, s, y] of [['on1', 1, -0.95], ['on2', 1, 0.75], ['on3', 2, -0.4], ['on4', 2, 1.0], ['on5', 3, -0.95], ['on6', 3, 0.95]]) inSacs.push({ ...mover(id, folds.map((p, i) => pea(p, 0.075, violet[i % 3], 1))), at: V(face(SACS[s], y, 0), y, ZC - 0.02), s, y });
  const put = ({ o, base }, p) => { const P = o.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 3) { P[i] = base[i] + p.x; P[i + 1] = base[i + 1] + p.y; P[i + 2] = base[i + 2] + p.z; } };
  const CARRY = [V(-0.13, 0.19, 0.03), V(-0.16, -0.17, 0.03), V(0.19, -0.03, 0.03)], REST = [7, 15, 23].map((a) => lumen(a * RAD)), GOES = [[0.03, 0.2, 0.34], [0.33, 0.5, 0.62], [0.61, 0.77, 0.88]]; // when each begins to grow, is long enough, has folded up
  // the copy of the plan: a row of beads on a line that is a sum of powers of s, so that few ways to go are enough for it
  const groove = V(...polar(READ, LAST + FAT + 0.74), ZC + 0.24), G = quartic(V(-4.35, 0.62, 0.28), 0.32, V(...polar(71 * RAD, R - 0.13), ZC + 0.12), 0.72, groove, V(sin(READ), -cos(READ), 0).multiplyScalar(6.2), 1, V(1.15, 1.0, ZC + 0.35));
  const COPY = 21, LONG = 0.3, copy = mover('copy4', range(COPY, () => pea([0, 0, 0], 0.085, '#c8323f', 1)).map((b, i) => ({ ...b, colour: ['#d8434a', '#b52a3a', '#ee7a72'][i % 3] })));
  const copyAt = (s, i) => G(s - i / (COPY - 1) * LONG).add(V(0, 0, 0.0)).add(V(0.035 * sin(i * 1.9), 0.035 * cos(i * 2.3), 0)), setCopy = (s) => { const P = copy.o.geometry.attributes.position.array, n = ICO[1].at.length; for (let i = 0; i < COPY; i++) { const p = copyAt(s, i); for (let q = 0; q < n; q++) { const k = 3 * (i * n + q); P[k] = copy.base[k] + p.x; P[k + 1] = copy.base[k + 1] + p.y; P[k + 2] = copy.base[k + 2] + p.z; } } };
  const copyS = (t) => (t < 2 ? mix(0.3, 0.77, step(0.12, 0.95, t - 1)) : mix(0.77, 0.98, clamp((t - 2) / 0.97)));

  // ---- where the bags and what is in them are at t
  const erBud = V(...erHost(0, 0, BAG + 0.1)), cabOff = erBud.clone().add(V(0.12, 0, 0)), cabAt = (t) => { const to = V(face(SACS[0], 0, -WIDE - BAG - 0.12), 0, ZC); return erBud.clone().lerp(cabOff, step(3.7, 3.95, t)).lerp(to, step(4.03, 4.25, t)); };
  const lastBud = V(face(SACS[3], 0, WIDE + BAG + 0.1), 0, ZC), free = lastBud.clone().add(V(0.14, 0, 0)), vesicleAt = (t) => (t < 4 ? DOCK.clone() : lastBud.clone().lerp(free, step(4.86, 4.98, t)).lerp(DOCK, step(5.04, 5.9, t)));
  const OUTSIDE = [V(7.85, 0.85, CUT), V(7.8, -0.3, CUT), V(8.12, 0.28, CUT)], IN1 = [0.55, -0.55, 0].map((y) => V(face(SACS[0], y, 0), y, ZC + 0.05)), IN4 = [0.45, -0.45, 0].map((y) => V(face(SACS[3], y, 0), y, ZC + 0.05));
  const newAt = (j, t) => { const c = TIP.clone().lerp(REST[j], step(GOES[j][1], GOES[j][2] + 0.06, t - 2)); if (t <= 3) return c; if (t <= 4.28) { const a = 3.08 + 0.1 * j; return REST[j].clone().lerp(cabAt(t).add(CARRY[j]), step(a, a + 0.38, t)); } return cabAt(4.3).add(CARRY[j]).lerp(IN1[j], step(4.3, 4.5, t)); };
  const pAt = (j, t) => (t < 2 ? DOCK.clone().add(CARRY[j]).lerp(OUTSIDE[j], step(0.22 + 0.06 * (2 - j), 0.62 + 0.09 * (2 - j), t)) : t <= 4.4 ? IN4[j] : t < 4.86 ? IN4[j].clone().lerp(lastBud.clone().add(CARRY[j]), step(4.45, 4.8, t)) : vesicleAt(t).add(CARRY[j]));
  const pose = (t) => {
    // 1: the vesicle runs into one with the membrane
    const open = t > 0.12 && t < 1.06; opening.set(step(0.15, 0.95, t)); opening.g.visible = open; gate.visible = !open;
    vesicle.position.copy(vesicleAt(t)); vesicle.visible = t < 0.13 || t > 4.86;
    done.forEach((d, j) => { put(d, pAt(j, t)); d.o.visible = t < 1.06 || t > 4.42; }); put(mark, pAt(0, t)); mark.o.visible = done[0].o.visible && (t < 2 || t > 5.6);
    // 2 and 3: the copy goes out and is read
    setCopy(copyS(clamp(t, 1, 3))); copy.o.visible = t > 1.07 && t < 3.03;
    fresh.forEach((c, j) => { const u = t - 2, [a, b, e] = GOES[j], g = step(a, b, u), f = t < 1 ? 1 : step(b, e, u), at = newAt(j, t); c.set((i) => { const p = stretched(g, i).multiplyScalar(1 - f).addScaledVector(at, f); return [p.x + f * folds[i][0], p.y + f * folds[i][1], p.z + f * folds[i][2]]; }); c.o.visible = u > a && t < 6.1; });
    growing.set((i) => stretched(0.75 * (t < 1 ? 1 : step(0.86, 1, t - 2)), i).toArray()); growing.o.visible = t > 2.87 && t < 3.03; hole.visible = t > 2.02 && t < 3.03;
    // 4: a bag comes off the ER. 5: it joins the first sac, and another comes off the last
    const bud = 1 - step(3.02, 3.62, t); off.set(bud); off.g.visible = t > 3.02 && t < 3.68; doors[0].userData.wide(off.mouthAt(bud) * 0.94); doors[0].visible = off.g.visible;
    cab.position.copy(cabAt(t)); cab.visible = t > 3.68 && t < 4.28;
    const join = step(4.3, 4.6, t); into.set(join); into.g.visible = t > 4.28 && t < 5.03; doors[1].userData.wide(into.mouthAt(join) * 0.94); doors[1].visible = into.g.visible && t < 4.68;
    const leave = 1 - step(4.42, 4.82, t); away.set(leave); away.g.visible = t > 4.42 && t < 4.86; doors[2].userData.wide(away.mouthAt(leave) * 0.94); doors[2].visible = away.g.visible;
    inSacs.forEach((d) => { const y = d.y - 0.16 * sign(d.y) * step(4.1, 4.9, t); put(d, V(face(SACS[d.s], y, 0), y, ZC - 0.02)); d.o.visible = t > 4.08; });
  };
  return { model, steps: 6, pose, floor: -5.5, times: [2600, 3000, 5000, 2600, 3800, 1700],
    lit: { ...Object.fromEntries(['p1', 'p2', 'p3', 'new1', 'new2', 'new3', 'chain', 'on1', 'on2', 'on3', 'on4', 'on5', 'on6', 'copy4'].map((id) => [id, 0.12])), big: 0.8, little: 0.8, cab: 0.3 },
    small: {
      smooth: { at: V(1.02, -3.42, 0.3), room: 0.6, beside: [-50, 122], wide: true, during: [[1.95, 3.4], [4.4, 6]] },
      core: { at: V(-4.72, -0.62, 0.0), room: 0.6 }, dna1: { at: V(-3.35, 0.15, 0.2), room: 0.4 }, lyso: { at: V(5.3, 2.1, 0.3), room: 0.45, beside: [150, 5], wide: true, during: [[1.95, 6]] }, cen1: { at: V(1.62, -1.44, 0.34), room: 0.4, beside: [48, 176], wide: true, during: [[1.95, 3.4], [5.9, 6]] },
      copy4: { at: (t) => copyAt(copyS(clamp(t, 1, 3)), 17).add(V(0, 0, 0.07)), room: 0.3, beside: (t) => (t < 2.3 ? [-90, -135] : [70, -150]), during: [[1.1, 3.02]] },
      new1: { at: (t) => (t < 1.6 || t > 5.6 ? pAt(0, t < 1.6 ? min(t, 1) : t) : newAt(0, max(t, 2.3))).add(V(0, 0, 0.12)), room: 0.2, beside: (t) => (t > 4.3 && t < 5.5 ? [25, -210] : [140, -170]), during: [[0, 1.05], [2.3, 5.45], [5.75, 6]] },
      cab: { at: (t) => cabAt(clamp(t, 3.5, 4.25)).add(V(0.02, -BAG, 0.0)), room: 0.4, beside: [40, 260], during: [[3.55, 4.3]] },
    },
    simplified: 'The front of the cell and of the parts in it is cut away. The vesicles, the proteins, the DNA, all skins and the ribosomes are drawn far too big or thick. The ribosome with the name is the biggest of all. A real cell has far more of nearly everything. The closed green shapes are mitochondria too. The lilac tubes at the bottom are the smooth ER, where the cell makes fats. The helper proteins and the inner threads are left out, but for a few rails at the centrosome.',
    view: { yaw: 0.27, pitch: 0.27, dist: 27, look: V(0.4, 0, -0.6), reach: 7.6 },
    names: (t) => [
      { id: 'skin', at: V(...cellAt(2.35, CUT, -TH / 2)), dx: -120, dy: -50, near: 13 },
      { id: 'nucleus', at: V(...polar(158 * RAD, R - 0.13), ZC), dx: -190, dy: -40, near: 13 },
      { id: 'er', at: V(...polar(-24 * RAD, LAST), ZC - 0.3), dx: -120, dy: 170, near: 14 },
      { id: 'big', at: V(...polar(READ, LAST + FAT + 0.3), ZC + 0.45), dx: -60, dy: -150, near: 9 },
      { id: 'sac2', at: V(face(SACS[1], 1.6, 0), 1.6, ZC - 0.3), dx: 260, dy: -165, near: 13 },
      { id: 'mito5', at: V(4.42, -2.78, 0.53), dx: 190, dy: 60, near: 9 },
      { id: 'vesicle', at: t < 4 ? V(...[mix(DOCK.x - 0.1, EDGE_X - TH / 2, step(0.12, 0.9, min(t, 1))), mix(-BAG, -0.5, step(0.12, 0.9, min(t, 1))), CUT]) : vesicleAt(max(t, 4.86)).add(V(0.05, -BAG, 0)), dx: 150 + 50 * step(0.3, 0.9, t) * (1 - step(1.1, 1.9, t)), dy: 70 - 20 * step(0.3, 0.9, t) * (1 - step(1.1, 1.9, t)), near: 9 },
    ] };
}

/** The line of fourth order through a, b at u, c at v (there it goes along d) and e at w. */
function quartic(a, u, b, v, c, d, w, e) {
  const row = (s) => [s, s * s, s ** 3, s ** 4], solve = (A, B, C, D, E) => { // f = A + s x + s² y + s³ z + s⁴ q
    const M = [[...row(u), B - A], [...row(v), C - A], [1, 2 * v, 3 * v * v, 4 * v ** 3, D], [...row(w), E - A]]; for (let i = 0; i < 4; i++) { const k = M[i][i]; M[i] = M[i].map((x) => x / k); for (let j = 0; j < 4; j++) if (j !== i) { const f = M[j][i]; M[j] = M[j].map((x, q) => x - f * M[i][q]); } } return [A, ...M.map((m) => m[4])]; };
  const all = ['x', 'y', 'z'].map((k) => solve(a[k], b[k], c[k], d[k], e[k])); return (s) => V(...all.map((f) => f.reduceRight((sum, k) => sum * s + k, 0)));
}

/** The nucleus: a ball, its front cut off. In the cut its two skins, which run into each other at every pore. */
function nucleus(add) {
  const IN = R - 0.26, H = ZC - N.z, ball = (r, th, a) => [N.x + r * sin(th) * cos(a), N.y + r * sin(th) * sin(a), N.z + r * cos(th)], t0 = acos(H / R), t1 = acos(H / IN), red = rgb('#e8796a'), deep = rgb('#cf5548');
  const way = (s) => (u, v) => [s * cos(v * TAU), s * sin(v * TAU), -0.2 * s];
  add('nucleus', sheet(30, 72, (u, v) => ball(R, t0 + (PI - t0) * u, v * TAU), { closed: true, line: HULL, looks: way(1), colour: (u, v, [x, y, z]) => red.clone().lerp(deep, 0.4 + 0.35 * wave(x * 2, y * 2, z * 2)) }));
  add('inside', sheet(26, 64, (u, v) => ball(IN, t1 + (PI - 1e-3 - t1) * u, v * TAU), { closed: true, mat: DULL, looks: way(-1), colour: (u) => mixed('#fbd9ce', '#ee9f90', 0.15 + 0.95 * u) }));
  const r0 = IN * sin(t1), r1 = R * sin(t0), m = (r0 + r1) / 2, n = 10, gap = 0.17, first = 71 * RAD - PI / n; // one pore where the copy goes out
  const sausage = (i, w) => { const a0 = first + (i - 1) / n * TAU + PI / n * 1 + gap / m + (0.13 - w) / m, a1 = first + i / n * TAU + PI / n * 1 - gap / m - (0.13 - w) / m, e = w / m, P = []; for (let q = 0; q <= 14; q++) P.push([m + w, mix(a0 + e, a1 - e, q / 14)]); for (let q = 1; q < 8; q++) { const b = PI / 2 - q / 8 * PI; P.push([m + w * sin(b), a1 - e + e * cos(b)]); } for (let q = 0; q <= 14; q++) P.push([m - w, mix(a1 - e, a0 + e, q / 14)]); for (let q = 1; q < 8; q++) { const b = -PI / 2 + q / 8 * PI; P.push([m + w * sin(b), a0 + e - e * cos(b)]); } return P.map(([r, a]) => polar2(r, a)); };
  const polar2 = (r, a) => [N.x + r * cos(a), N.y + r * sin(a)];
  add('nucleus', sheet(1, 90, (u, v) => [...polar2(mix(r0, r1, u), v * TAU), ZC - 0.004], { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: () => rgb('#fff1ea') }));
  add('nucleus', together(range(n, (i) => flat(sausage(i, 0.13), ZC, '#e4695a')), DULL)); add('nucleus', together(range(n, (i) => flat(sausage(i, 0.062), ZC + 0.003, '#f9d3ca')), DULL));
  const ring = (P, z) => [...P, P[0]].map(([x, y]) => V(x, y, z)); add('nucleus', inkOn(stroke(1.1), ...range(n, (i) => ring(sausage(i, 0.13), ZC + 0.004))), inkOn(stroke(0.8, '#8f2f2b'), ...range(n, (i) => ring(sausage(i, 0.062), ZC + 0.006))));
  // the pores: rings with a dark hole, outside and inside
  { const rings = [], holes = [], X = V(0, 0, 1), k = 90; for (let i = 0; i < k; i++) { const z = 1 - 2 * (i + 0.5) / k, a = i * 2.39996, d = V(sqrt(1 - z * z) * cos(a), sqrt(1 - z * z) * sin(a), z); for (const s of [1, -1]) { if (z > (s > 0 ? cos(t0) : cos(t1)) - 0.12 || (s > 0 && (z < -0.6 || (d.x > 0.2 && d.y < 0.7)))) continue; const o = d.clone().multiplyScalar(s), q = new THREE.Quaternion().setFromUnitVectors(X, o), put = (geo, lift) => { const p = geo.attributes.position, nn = geo.attributes.normal, pos = [], nor = []; for (let j = 0; j < p.count; j++) { pos.push(...V(p.getX(j), p.getY(j), p.getZ(j)).applyQuaternion(q).addScaledVector(d, (s > 0 ? R : IN) + s * lift).add(N).toArray()); nor.push(...V(nn.getX(j), nn.getY(j), nn.getZ(j)).applyQuaternion(q).toArray()); } return { pos, nor, tri: [...geo.index.array] }; }; (s > 0 ? rings : holes).push({ ...put(new THREE.TorusGeometry(0.095, 0.036, 4, 9), 0.004), colour: s > 0 ? '#f6ab9c' : '#d9705f' }, { ...put(new THREE.CircleGeometry(0.075, 8), 0.012), colour: s > 0 ? '#7c2524' : '#8f3432' }); } }
    add('nucleus', together(rings, FLESH)); add('inside', together(holes, FLESH)); }
  // the DNA. In front one thread, drawn as what it is: two strands round each other, with steps between them
  { const c = new THREE.CatmullRomCurve3([[-4.55, 1.15, 0.0], [-4.1, 0.98, 0.18], [-3.55, 0.75, 0.2], [-3.3, 0.2, 0.18], [-2.95, -0.3, 0.14], [-3.15, -0.85, 0.05], [-3.75, -1.2, -0.05]].map((p) => V(...p)), false, 'centripetal'), n = 190, turns = 9, rad = 0.13, C = c.getSpacedPoints(n), strand = [[], []]; for (let i = 0; i <= n; i++) { const T = c.getTangentAt(i / n), X = V(0, 0, 1).addScaledVector(T, -T.z).normalize(), Y = T.clone().cross(X); for (const s of [0, 1]) { const a = i / n * turns * TAU + s * 2.5; strand[s].push(C[i].clone().addScaledVector(X, rad * cos(a)).addScaledVector(Y, rad * sin(a))); } }
    const steps = range(44, (i) => { const k = round((i + 0.5) / 44 * n); return { ...thread([strand[0][k], strand[1][k]], 0.022, 4), colour: i % 2 ? '#f6c6ba' : '#e59a8c' }; }); add('dna1', together([{ ...thread(strand[0], 0.045, 6), colour: '#a62f45' }, { ...thread(strand[1], 0.045, 6), colour: '#d0505a' }], FLESH, { line: NEAR }), together(steps, FLESH)); }
  // the rest lies farther back, wound up loosely
  { const list = [], back = (a, th, r) => V(...ball(r, th, a)); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.35, th = 1.95 + 0.42 * (i % 2), P = range(30, (j) => { const s = j / 29, b = a + 1.0 * (s - 0.5) + 0.1 * sin(9 * s + i), h = th + 0.13 * sin(8 * s + 2 * i); return back(b, h, IN - 0.12 - 0.05 * sin(13 * s + i)); }); list.push({ ...thread(new THREE.CatmullRomCurve3(P).getPoints(60), (s) => 0.055 * min(1, 0.1 + 9 * min(s, 1 - s)), 6), colour: i % 2 ? '#b8414c' : '#9c3040' }); } add('dna2', ...list.map((one) => together([one], FLESH, { line: NEAR }))); }
  const at = V(-4.75, -0.6, -0.55); add('core', sheet(20, 32, (u, v) => { const x = sin(u * PI) * cos(v * TAU), y = sin(u * PI) * sin(v * TAU), z = cos(u * PI), r = 0.58 * (1 + 0.05 * wave(x * 4, y * 4, z * 4)); return [at.x + r * x, at.y + r * y, at.z + r * z]; }, { closed: true, line: NEAR, looks: (u, v) => [sin(u * PI) * cos(v * TAU), sin(u * PI) * sin(v * TAU), cos(u * PI)], colour: (u, v, [x, y, z]) => mixed('#8f2539', '#c9505a', 0.5 + 0.7 * wave(x * 7, y * 7, z * 7)) }));
}

/** The mitochondria: round sticks. One is cut along, to show the folds of its inner skin. */
function mitochondria(add) {
  const green = rgb('#5fbb98'), deep = rgb('#3f9676');
  const lay = (id, [x, y, z], turn, lean, things) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0, lean, turn); g.add(...things); add(id, g); };
  const whole = (a, b) => { const long = a - b; return sheet(range(33), 32, (u, v) => { const s = u < 11 ? -long + b * (cos((1 - u / 10) * PI / 2) - 1) * 1 + 0 : 0, h = v * TAU; let x, r; if (u <= 10) { const q = u / 10 * PI / 2; x = -long - b * cos(q); r = b * sin(q); } else if (u >= 22) { const q = (u - 22) / 10 * PI / 2; x = long + b * sin(q); r = b * cos(q); } else { x = mix(-long, long, (u - 10) / 12); r = b; } r = max(r, 1e-3) * (1 + 0.02 * sin(7 * x + s * 0)); return [x, r * cos(h), r * sin(h)]; }, { closed: true, line: HULL, mat: WET, looks: (u, v) => [0, cos(v * TAU), sin(v * TAU)], colour: (u, v, [x, y, z]) => green.clone().lerp(deep, 0.35 + 0.4 * wave(x * 2, y * 2.5, z * 2.5)) }); };
  lay('mito1', [-5.0, 2.72, -0.9], 0.5, 0.2, [whole(1.05, 0.46)]); lay('mito2', [2.35, 3.5, -0.75], -0.08, 0, cutMito(1.1, 0.5)); lay('mito3', [-4.6, -3.1, -0.7], -0.35, 0, [whole(1.05, 0.46)]);
  lay('mito5', [3.6, -3.22, 0.4], 0.32, 0, cutMito(1.32, 0.62));
}
function cutMito(a, b) {
  const long = a - b, Z = 0.12, t0 = acos(Z / b), coat = 0.085, out = [];
  const pill = (r, w, z) => { const x = cos(w), y = sin(w), s = sqrt(max(0, r * r - z * z)); return [sign(x) * long * min(1, abs(x) * 6) + s * x, s * y, z]; };
  out.push(sheet(20, 96, (u, v) => pill(b, v * TAU, b * cos(t0 + (PI - t0) * u)), { closed: true, line: HULL, looks: (u, v) => [cos(v * TAU), sin(v * TAU), -0.4], colour: (u, v, [x, y, z]) => mixed('#5fbb98', '#3f9676', 0.3 + 0.35 * wave(x * 2, y * 2, z * 3)) }));
  const edge = (off) => (v) => { const p = pill(sqrt(b * b - Z * Z) - off, v * TAU, 0); return [p[0], p[1], Z]; };
  out.push(sheet(1, 96, (u, v) => edge(u * coat)(v), { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: () => rgb('#a9dcc6') }));
  out.push(sheet(5, 96, (u, v) => { const p = edge(coat)(v), s = u < 0.41 ? 1 : 1 - (u - 0.4) / 0.6; return [p[0] * s, p[1] * s, Z - 0.26 * min(1, u / 0.4)]; }, { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: (u) => mixed('#3f9676', '#2f7d62', u) }));
  out.push(inkOn(stroke(1.2), ...[0, coat].map((o) => many((v) => { const p = edge(o)(v); return [p[0], p[1], Z + 0.003]; }, 96))));
  // one line that runs along the wall and turns in again and again, from above and from below by turns
  const P = [], r = b - coat - 0.1, n = 6, gap = (2 * (long + 0.14)) / (n - 1), w = 0.075, half = (x) => (abs(x) < long ? r : sqrt(max(0, r * r - (abs(x) - long) ** 2)));
  const side = (up) => { for (let i = 0; i < n; i++) { const k = up ? n - 1 - i : i; if ((k % 2 === 0) !== up) continue; const x = (k - (n - 1) / 2) * gap, s = up ? 1 : -1, d = up ? -1 : 1, y = half(x) * s, tip = -s * (half(x) - 0.17); P.push([x - d * w * 2.0, y], [x - d * w, y - s * 0.09], [x - d * w, (y + tip) / 2], [x - d * w, tip + s * 0.05], [x, tip], [x + d * w, tip + s * 0.05], [x + d * w, (y + tip) / 2], [x + d * w, y - s * 0.09], [x + d * w * 2.0, y]); } };
  const cap = (s) => { for (const q of [-0.62, 0, 0.62]) P.push([s * (long + r * cos(q)), s * r * sin(q)]); }; side(false); cap(1); side(true); cap(-1);
  const M = 360, C = new THREE.CatmullRomCurve3(P.map(([x, y]) => V(x, y, 0)), true, 'centripetal').getPoints(M), W = 0.032, low = Z - 0.26, top = Z + 0.03, sect = [[-W, low], [-W, top - 0.04], [-W * 0.55, top], [W * 0.55, top], [W, top - 0.04], [W, low]], pos = [], tri = [], m = sect.length;
  for (let i = 0; i <= M; i++) { const p = C[i], q = C[(i + 1) % M], o = C[(i + M - 1) % M], T = q.clone().sub(o).normalize(); for (const [d, z] of sect) pos.push(p.x - T.y * d, p.y + T.x * d, z); }
  for (let i = 0; i < M; i++) for (let j = 0; j < m - 1; j++) { const p = i * m + j, q = p + 1, s = p + m, t = s + 1; tri.push(p, s, q, q, s, t); }
  let nor = normals(pos, tri); if (nor[8] < 0) { for (let i = 0; i < tri.length; i += 3) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]]; nor = normals(pos, tri); }
  out.push(together([{ pos, nor: Array.from(nor), tri }], DULL, { line: NEAR, colour: '#e6f7ee' })); return out;
}

/** The smooth ER: a net of tubes that goes on from the last sac of the rough one. */
function smoothEr(add) {
  const [x, y] = polar(-49 * RAD, LAST), z = 0.0, r = 0.13, K = [[x, y, 0.35], [-0.15, -3.0, 0.1], [0.45, -2.55, 0.1], [0.25, -3.6, -0.1], [1.05, -3.05, 0.1], [1.0, -3.85, -0.2], [1.7, -2.65, 0.0], [1.85, -3.4, -0.1], [-0.55, -3.75, -0.1], [0.35, -4.1, -0.5], [1.55, -4.0, -0.6]];
  const T = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 6], [4, 7], [5, 7], [6, 7], [0, 8], [8, 3], [8, 9], [9, 5], [5, 10], [10, 7]].map(([a, b], i) => { const [p, q] = [K[a], K[b]], m = p.map((v, k) => (v + q[k]) / 2 + (k === 1 ? 0.07 : 0.1) * (i % 2 ? 1 : -1)); return [[...p, r * 1.15], [...m, r * 0.9], [...q, r * 1.15]]; });
  const value = tubes(T, 0.16), s = skin(value, [-1.7, -4.6, -1.1], [2.2, -2.2, 0.7], 0.065); add('smooth', shape(s.pos, s.tri, flesh({ roughness: 0.42, clearcoat: 0.45 }), { looks: (a, b, c) => outward(value, [a, b, c]), line: NEAR0, colour: (a, b, c) => mixed('#c3b8f0', '#9c8fdc', 0.4 + 0.5 * wave(a * 2, b * 2, c * 2)) }));
}
const NEAR0 = (() => { const m = NEAR.clone(); m.uniforms.px = { value: 1.05 }; return m; })();

/** The centrosome: two barrels, each of nine times three small tubes, and the first of the rails that start at them. */
function centrosome(add) {
  const barrel = (at, dir, r, long) => { const d = V(...dir).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), list = [], o = V(...at); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const a = i / 9 * TAU + j * 0.24, s = r * (1 + 0.1 * j), p = V(s * cos(a), s * sin(a), 0), [A, B] = [-long / 2, long / 2].map((z) => p.clone().setZ(z).applyQuaternion(q).add(o)); const t = thread([A, B], 0.05, 6), k = t.pos.length / 3; const lid = t.pos.slice(18), tri = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]; list.push({ ...t, colour: j % 2 ? '#e9dcb4' : '#f8eecf' }, { pos: lid, nor: range(6, () => d.toArray()).flat(), tri, colour: '#b79f62' }); } return together(list, FLESH, { line: NEAR }); };
  add('cen1', barrel([1.02, -1.62, 0.25], [0.35, 0.12, 1], 0.27, 0.62)); add('cen2', barrel([1.62, -1.5, 0.1], [1, 0.25, 0.25], 0.22, 0.62));
  const rails = [[-0.75, 0.55, -0.55], [-0.1, 0.95, -0.35], [0.75, 0.7, -0.5], [-0.75, -0.35, -0.5], [0.25, -0.75, -0.35], [0.95, -0.45, -0.5]].map((d) => { const e = V(...d).normalize(), o = V(1.15, -1.6, 0.0); return thread([o.clone().addScaledVector(e, 0.2), o.clone().addScaledVector(e, 1.15)], 0.035, 6); });
  add('rails', together(rails, FLESH, { colour: '#f4ead0', line: NEAR }));
}

/** Lysosomes: bags, open in front, with worn-out bits in them. */
function lysosomes(add) {
  for (const [x, y, z, r, k] of [[5.3, 2.1, 0.15, 0.47, 0], [5.75, -1.95, -0.45, 0.38, 1]]) {
    const H = 0.3 * r, inn = r - 0.075, t0 = acos(H / r), t1 = acos(H / inn), ball = (q, th, v) => [x + q * sin(th) * cos(v * TAU), y + q * sin(th) * sin(v * TAU), z + q * cos(th)], way = (s) => (u, v) => [s * cos(v * TAU), s * sin(v * TAU), 0];
    add('lyso', sheet(18, 40, (u, v) => ball(r, mix(t0, PI, u), v), { closed: true, line: HULL, looks: way(1), colour: () => rgb('#d9739a') }), sheet(14, 36, (u, v) => ball(inn, mix(t1, PI - 1e-3, u), v), { closed: true, mat: DULL, looks: way(-1), colour: (u) => mixed('#f8d6e2', '#e79fba', u) }), sheet(1, 40, (u, v) => { const p = ball(u ? r : inn, u ? t0 : t1, v); p[2] = z + H; return p; }, { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: () => rgb('#e58fb0') }), inkOn(stroke(1.1), ...[[r, t0], [inn, t1]].map(([q, t]) => many((v) => { const p = ball(q, t, v); p[2] = z + H + 0.003; return p; }, 40))));
    const bits = [[-0.14, 0.1, 0.13, '#8f97a8'], [0.13, 0.13, 0.09, '#7f889b'], [0.08, -0.12, 0.12, '#a3aabb'], [-0.13, -0.15, 0.08, '#7f889b']].map(([a, b, s, colour], i) => { const p = pea([0, 0, 0], 1, colour, 1); return { ...p, pos: p.pos.map((v, q) => (q % 3 === 0 ? x + a + v * s * 1.3 : q % 3 === 1 ? y + b + v * s * 0.8 : z - 0.02 + v * s * 0.8)) }; }); add('scrap', together(k ? bits.slice(0, 3) : bits, DULL, { line: NEAR }));
  }
}
