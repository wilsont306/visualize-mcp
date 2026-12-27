// A cell from a green leaf, its front cut away so that one looks in. The stiff wall is cut a little farther back than the skin inside it, so
// that one sees the two are not the same. The vacuole is one large body: its skin is open in front, and the water stands in the opening.
// Its moments are the steps of the picture: 0 full, 1 in salt water: the vacuole is small and the skin has come off the wall, 2 full again.
// x to the right, y up, z to us. What moves goes from one shape (k = 0, full) to another (k = 1, in salt water).
import { THREE, V, paint } from './kit/kit.js';
import { step, clamp } from './kit/field.js';
import { squeeze, moving, lines, stroke, chain, bent, HULL, NEAR } from './kit/parts.js';
const { PI, sin, cos, hypot, atan2, max, min, sqrt, abs, acos, sign } = Math;
const TAU = 2 * PI;
const rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t));
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
let seed = 7; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wave = (x, y, z) => (sin(2.1 * x + 1.3 * sin(1.7 * y + z)) + sin(2.7 * y + 1.1 * sin(1.9 * z + x)) + sin(2.3 * z + 1.2 * sin(2.2 * x + y))) / 3; // uneven, from -1 to 1

// ---- the measures: half the width, half the height, how round the corners are
const OUT = { a: 7.1, b: 4.7, c: 2.0 }, THICK = 0.58, IN = { a: OUT.a - THICK, b: OUT.b - THICK, c: OUT.c - THICK };
const WALL_CUT = -0.42, WALL_BACK = -5.6; // the wall's cut, and its back
const LEVEL = -1.06; // how high the jelly stands
const SKIN = 0.13, SKIN_CUT = 0, SMALL = { a: 5.6, b: 3.28 };

// ---- paints
const flesh = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5, ...o });
const FLESH = flesh(), DULL = flesh({ roughness: 0.78, clearcoat: 0 }), WET = flesh({ roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.2, envMapIntensity: 0.7 });
function normals(pos, tri) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(tri); g.computeVertexNormals(); return g.attributes.normal.array; }
const as = (id, o) => { o.userData.id = id; return o; };
/** A sheet over a grid: at(u, v) and, where it moves, to(u, v), as [x, y, z]. closed: v goes round. looks: which way it looks in its middle. */
function sheet(us, vs, at, { to = null, colour = () => rgb('#fff'), mat = FLESH, closed = false, looks, line = null } = {}) {
  const U = typeof us === 'number' ? range(us + 1, (i) => i / us) : us, W = typeof vs === 'number' ? range(vs + 1, (i) => i / vs) : vs, n = W.length, pos = [], pos1 = [], col = [], tri = [];
  for (const u of U) for (const v of W) { const p = at(u, v); pos.push(...p); colour(u, v, p).toArray(col, col.length); if (to) pos1.push(...to(u, v)); }
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; tri.push(a, b, c, b, d, c); }
  let nor = normals(pos, tri); const i = U.length >> 1, j = n >> 1, k = 3 * (i * n + j), w = looks(U[i], W[j]);
  if (nor[k] * w[0] + nor[k + 1] * w[1] + nor[k + 2] * w[2] < 0) { for (let q = 0; q < tri.length; q += 3) [tri[q], tri[q + 1]] = [tri[q + 1], tri[q]]; nor = normals(pos, tri); }
  const nor1 = to ? normals(pos1, tri) : nor;
  if (closed) for (const N of new Set([nor, nor1])) for (let r = 0; r < U.length; r++) { const a = 3 * r * n, b = a + 3 * (n - 1); for (let q = 0; q < 3; q++) N[a + q] = N[b + q] = (N[a + q] + N[b + q]) / 2; }
  return moving({ pos, nor, pos1: to ? pos1 : pos, nor1, col, tri }, mat, { line: Boolean(line), hull: line ?? HULL });
}
const many = (at, n = 180) => range(n + 1, (i) => V(...at(i / n)));
const inkOn = (mat, ...rings) => lines(rings.flatMap(([a]) => chain(a)), mat, rings.flatMap(([a, b = a]) => chain(b)));
/** A round thread along points, r(s) thick. */
function thread(P, r, k = 7) {
  const pos = [], nor = [], tri = [], n = P.length - 1; let X = V(0.31, 0.2, 0.93);
  for (let i = 0; i <= n; i++) { const T = P[min(n, i + 1)].clone().sub(P[max(0, i - 1)]).normalize(); X = X.clone().addScaledVector(T, -X.dot(T)).normalize(); const Y = T.clone().cross(X), R = typeof r === 'function' ? r(i / n) : r; for (let j = 0; j < k; j++) { const a = (j / k) * TAU, d = X.clone().multiplyScalar(cos(a)).addScaledVector(Y, sin(a)); nor.push(...d.toArray()); pos.push(...P[i].clone().addScaledVector(d, R).toArray()); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); tri.push(a, b, a + k, b, b + k, a + k); }
  return { pos, nor, tri };
}
/** Several shapes { pos, nor, tri, col } as one piece. */
function together(list, mat, { line = null, colour = '#ffffff' } = {}) {
  const pos = [], nor = [], col = [], tri = []; for (const a of list) { const o = pos.length / 3, c = rgb(a.colour ?? colour); for (const v of a.pos) pos.push(v); for (const v of a.nor) nor.push(v); for (const v of a.tri) tri.push(v + o); if (a.col) col.push(...a.col); else for (let q = 0; q < a.pos.length; q += 3) col.push(c.r, c.g, c.b); }
  return moving({ pos, nor, pos1: pos, nor1: nor, col, tri }, mat, { line: Boolean(line), hull: line ?? NEAR });
}
/** An outline [r, y] turned round the y axis at (x, y, z). */
function turnedShape(profile, sides, [x, y, z], squash = 1) {
  const pos = [], tri = [], n = profile.length; for (let j = 0; j < sides; j++) { const a = (j / sides) * TAU; for (const [r, h] of profile) pos.push(x + r * cos(a), y + h, z + squash * r * sin(a)); }
  for (let j = 0; j < sides; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = ((j + 1) % sides) * n + i, d = c + 1; tri.push(a, b, c, b, d, c); }
  return { pos, nor: Array.from(normals(pos, tri)), tri };
}

// ---- the box: how far from its middle its edge is, in a direction
const corner = ({ a, b, c }, w) => { const x = abs(cos(w)), y = abs(sin(w)); let r = a / max(x, 1e-6); if (r * y <= b - c) return r; r = b / max(y, 1e-6); if (r * x <= a - c) return r; const m = (a - c) * x + (b - c) * y; return m + sqrt(max(0, m * m - (a - c) ** 2 - (b - c) ** 2 + c * c)); };
const way = (s) => { const w = s * TAU; return atan2(5 * sin(w), 6.6 * cos(w)); }; // s from 0 to 1 round the edge, evenly
const swell = ([x, y, z]) => [x * (1 + 0.022 * (1 - (y / 4.7) ** 2)), y * (1 + 0.03 * (1 - (x / 7.1) ** 2)), z]; // its sides are a little round
const boxAt = (m, off, s, z, part = 1) => { const w = way(s), r = part * corner({ a: m.a - off, b: m.b - off, c: max(0.35, m.c - off) }, w); return swell([r * cos(w), r * sin(w), z]); };
/** The skin when it has come off the wall: an uneven, rounder outline. */
const looseAt = (off, s, z, part = 1) => { const w = way(s), a = SMALL.a - off, b = SMALL.b - off, n = 2.9, x = abs(cos(w)), y = abs(sin(w)), r = part * ((x / a) ** n + (y / b) ** n) ** (-1 / n) * (1 + 0.012 * sin(5 * w + 1) + 0.009 * sin(9 * w + 0.6 * z)); return [r * cos(w), r * sin(w), z]; };
/** Along a bag from its rim (u = 0) to the middle of its back (u = 1): [z, how much narrower it is, share of the way out]. */
const bagOf = (front, back, round) => (u) => { if (u < 0.35) return [front + (back + round - front) * u / 0.35, 0, 1]; if (u < 0.75) { const a = ((u - 0.35) / 0.4) * PI / 2; return [back + round - round * sin(a), round * (1 - cos(a)), 1]; } return [back, round, 1 - (u - 0.75) / 0.25]; };

// ---- what lies in the cell: where it is when the cell is full and in salt water, and how large it is, for the vacuole makes room for it
const THINGS = {
  nucleus: { at: V(-4.62, -1.2, -1.0), to: V(-3.42, -0.85, -1.0), size: [1.62, 1.62, 1.62] },
  green1: { at: V(-4.25, 2.62, -0.6), to: V(-2.95, 1.72, -0.6), size: [1.55, 0.9, 1.15], tilt: 0.14 },
  green2: { at: V(-0.85, 3.2, -0.85), to: V(-0.2, 2.3, -0.85), size: [1.22, 0.62, 1.0], tilt: -0.03 },
  green3: { at: V(2.6, 3.22, -0.85), to: V(2.35, 2.26, -0.85), size: [1.22, 0.62, 1.0], tilt: 0.05 },
  green4: { at: V(5.7, 1.2, -0.9), to: V(4.55, 0.95, -0.9), size: [1.25, 0.58, 1.0], tilt: PI / 2 - 0.06 },
  green5: { at: V(1.9, -3.35, -0.85), to: V(1.72, -2.42, -0.85), size: [1.22, 0.6, 1.0], tilt: 0.03 },
  mito1: { at: V(-1.75, -3.27, -0.6), to: V(-0.8, -2.32, -0.6), size: [1.25, 0.6, 0.6], tilt: -0.06 },
  mito2: { at: V(4.92, -2.95, -0.6), to: V(4.05, -1.6, -0.6), size: [1.18, 0.58, 0.58], tilt: 0.3 },
};

// ---- the vacuole: from its middle out to where the skin of the cell is, less where something else lies
const BAG = [{ c: V(0.75, 0, -1.6), a: 5.55, b: 3.93, front: 1.95, back: 3.1, n: 0.57 }, { c: V(0.95, 0.02, -1.5), a: 2.95, b: 1.72, front: 1.75, back: 1.9, n: 0.92 }];
const OPENING = 0.86, NU = 84, NV = 176; // how wide its skin is open in front, as an angle; how fine its grid is
const pow = (x, n) => sign(x) * abs(x) ** n;
const bagWay = (g, th, w) => { const q = sin(th) ** g.n; return V(g.a * q * pow(cos(w), g.n), g.b * q * pow(sin(w), g.n), cos(th) > 0 ? g.front * cos(th) ** 0.85 : -g.back * abs(cos(th)) ** 0.8); };
const VAC = BAG.map((g, k) => {
  const dirs = [], first = [], R = []; for (let i = 0; i <= NU; i++) for (let j = 0; j < NV; j++) { const p = bagWay(g, (i / NU) * PI, (j / NV) * TAU), r = p.length(); dirs.push(p.multiplyScalar(1 / r)); first.push(r); }
  dirs.forEach((d, q) => { let r = first[q]; for (const it of Object.values(THINGS)) { const gap = 0.15, s = it.size.map((v) => v + gap), t = -(it.tilt ?? 0), turn = (v) => V((v.x * cos(t) - v.y * sin(t)) / s[0], (v.x * sin(t) + v.y * cos(t)) / s[1], v.z / s[2]), o = turn(g.c.clone().sub(k ? it.to : it.at)), e = turn(d), A = e.dot(e), B = o.dot(e), D = B * B - A * (o.dot(o) - 1); if (D > 0 && B < 0) r = min(r, (-B - sqrt(D)) / A); } R.push(r); });
  let r = R; for (let turn = 0; turn < 14; turn++) r = r.map((v, q) => { const i = (q / NV) | 0, j = q % NV, at = (a, b) => r[max(0, min(NU, a)) * NV + ((b + NV) % NV)]; return min(R[q] + 0.04, 0.4 * v + 0.15 * (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1))); });
  for (const i of [0, NU]) { const mean = r.slice(i * NV, (i + 1) * NV).reduce((a, b) => a + b) / NV; for (let j = 0; j < NV; j++) r[i * NV + j] = mean; }
  return { ...g, r };
});
/** A place on its skin: th from 0 in front to PI at the back, v from 0 to 1 round it, off: how far out. */
function vacAt(k, th, v, off = 0) { const g = VAC[k], y = clamp(th / PI) * NU, x = (((v % 1) + 1) % 1) * NV, i = min(NU - 1, y | 0), j = x | 0, f = y - i, e = x - j, at = (a, b) => g.r[a * NV + (b % NV)], r = (at(i, j) * (1 - e) + at(i, j + 1) * e) * (1 - f) + (at(i + 1, j) * (1 - e) + at(i + 1, j + 1) * e) * f; const d = bagWay(g, clamp(th, 0, PI), v * TAU).normalize(); return d.multiplyScalar(r + off).add(g.c).toArray(); }
const openAt = (v) => OPENING + 0.035 * sin(3 * TAU * v + 0.6) + 0.03 * sin(5 * TAU * v + 2);

export function make() {
  const model = new THREE.Group(), add = (id, ...things) => { for (const o of things) model.add(as(id, o)); };

  // ---- the wall
  const outBag = bagOf(WALL_CUT, WALL_BACK, 1.5), inBag = bagOf(WALL_CUT, WALL_BACK + THICK, 1.1), green = rgb('#8ecab0'), deepGreen = rgb('#5fa98d'), pale = rgb('#dff0e4');
  const outer = (u, s) => { const [z, off, part] = outBag(u); return boxAt(OUT, off, s, z, part); }, inner = (u, s) => { const [z, off, part] = inBag(u); return boxAt(IN, off, s, z, part); };
  add('wall', sheet(range(41, (i) => i / 40), 150, outer, { closed: true, line: HULL, mat: DULL, looks: (u, s) => { const w = way(s); return [cos(w), sin(w), -0.3]; }, colour: (u, s, [x, y, z]) => green.clone().lerp(deepGreen, 0.22 + 0.3 * wave(x * 0.7, y * 0.7, z * 1.6)) }));
  add('wall', sheet(30, 130, inner, { closed: true, mat: DULL, looks: (u, s) => { const w = way(s); return [-cos(w), -sin(w), 0.3]; }, colour: () => rgb('#79b99e') }));
  const rim = (off) => (s) => boxAt(OUT, off, s, WALL_CUT); add('wall', sheet(1, 150, (u, s) => rim(u * THICK)(s), { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: () => pale }));
  add('wall', inkOn(stroke(1.35), [many(rim(0))], [many(rim(THICK))]));
  // the threads of cellulose: in layers in the cut, and crosswise on its outside
  { const cut = []; for (let i = 0; i < 150; i++) { const off = 0.09 + 0.1 * (i % 5), s = chance(), l = 0.012 + 0.03 * chance(); cut.push([range(6, (j) => { const p = rim(off + 0.012 * sin(j * 2 + i))(s + l * j / 5); p[2] += 0.004; return V(...p); })]); } add('wall', inkOn(stroke(0.85, '#6fae94', 0.0006), ...cut)); }
  { const over = []; for (let i = 0; i < 460; i++) { const s = chance(), u = 0.01 + 0.9 * chance() ** 0.8, part = outBag(u)[2], lean = (i % 2 ? 1 : -1) * (0.03 + 0.03 * chance()) * (u < 0.35 ? 1 : 1.4), long = (0.014 + 0.02 * chance()) / max(0.3, part); if (part < 0.25) continue; over.push([range(6, (j) => { const q = j / 5 - 0.5, [x, y, z] = outer(clamp(u + q * lean + 0.002 * sin(3 * j + i), 0.004, 0.97), s + q * long); return V(x * 1.0015, y * 1.0015, z - (u > 0.7 ? 0.006 : 0)); })]); } add('wall', inkOn(stroke(0.8, '#4f9a7e', 0.0008), ...over)); }

  { const over = []; for (let i = 0; i < 170; i++) { const s = chance(), u = 0.04 + 0.9 * chance(), lean = (i % 2 ? 1 : -1) * 0.05, long = 0.01 + 0.012 * chance(); over.push([range(5, (j) => { const q = j / 4 - 0.5, [x, y, z] = inner(clamp(u + q * lean), s + q * long); return V(x * 0.997, y * 0.997, z + 0.008); })]); } add('wall', inkOn(stroke(0.8, '#5c9f84', 0.0006), ...over)); }

  // ---- the skin of the cell
  const TIGHT = { a: IN.a - 0.02, b: IN.b - 0.02, c: IN.c }, skinOut = bagOf(SKIN_CUT, WALL_BACK + THICK + 0.05, 1.15), skinIn = bagOf(SKIN_CUT, WALL_BACK + THICK + 0.05 + SKIN, 1.1), looseOut = bagOf(SKIN_CUT - 0.1, -4.4, 1.5), looseIn = bagOf(SKIN_CUT - 0.1, -4.4 + SKIN, 1.45);
  const bag = (f, off) => (u, s) => { const [z, o, part] = f(u); return boxAt(TIGHT, o + off, s, z, part); }, loose = (f, off) => (u, s) => { const [z, o, part] = f(u); return looseAt(o + off, s, z, part); };
  const blue = rgb('#7fa3ea'), side = (k) => (u, s) => { const w = way(s); return [k * cos(w), k * sin(w), -0.3 * k]; };
  add('membrane', sheet(36, 150, bag(skinOut, 0), { to: loose(looseOut, 0), closed: true, line: HULL, looks: side(1), colour: () => blue }));
  add('membrane', sheet(range(9, (i) => 0.4 * i / 8), 130, bag(skinIn, SKIN), { to: loose(looseIn, SKIN), closed: true, mat: DULL, looks: side(-1), colour: () => rgb('#a9bff0') }));
  // The jelly fills it to a little under the cut, level and calm, and creeps up the skin a little.
  const JELLY = flesh({ roughness: 0.3, clearcoat: 0.6 }), clear = rgb('#d3e6f2');
  { const us = [0, 0.2, 0.36, ...range(19, (i) => 0.4 + 0.03 * i), 0.96, 0.975, 0.988, 1], it = THINGS.nucleus, beside = (x, y) => hypot(x - it.at.x, y - it.at.y) - it.size[0];
    const start = (u, v) => boxAt(TIGHT, SKIN - 0.01, v, LEVEL + 0.26 * Math.exp((u - 1) * 40), u);
    const goes = (u, v) => { const [x, y, z] = start(u, v), [X, Y] = looseAt(SKIN - 0.01, v, 0, u); if (u === 1) return [X, Y, z]; const a = 1 / (max(0, beside(x, y)) ** 2 + 0.004), b = 0.6 + 1 / ((1 - u) * hypot(x, y)) ** 2 / 9, w = a / (a + b); return [X + w * (x + it.to.x - it.at.x - X), Y + w * (y + it.to.y - it.at.y - Y), z]; };
    const jelly = sheet(us, 220, start, { to: goes, closed: true, mat: JELLY, looks: () => [0, 0, 1], colour: () => clear });
    // none of it in the hollow of the cut nucleus
    const g = jelly.geometry, P = g.attributes.position, tri = [...g.index.array], left = []; for (let q = 0; q < tri.length; q += 3) if (![0, 1, 2].every((e) => beside(P.getX(tri[q + e]), P.getY(tri[q + e])) < -0.03)) left.push(tri[q], tri[q + 1], tri[q + 2]); g.setIndex(left); add('room', jelly); }
  // its rim is round, with two rows of beads as fat makes them
  const lip = (f, m) => (u, s) => { const a = u * PI, o = SKIN / 2 * (1 - cos(a)), z = 0.075 * sin(a); const p = m ? looseAt(o, s, SKIN_CUT - 0.1 + z) : boxAt(TIGHT, o, s, SKIN_CUT + z); return p; };
  add('membrane', sheet(6, 150, lip(0, 0), { to: lip(0, 1), closed: true, looks: () => [0, 0, 1], colour: () => rgb('#5f8ce8') }));
  add('membrane', inkOn(stroke(1.2), [many((s) => bag(skinIn, SKIN)(0, s)), many((s) => loose(looseIn, SKIN)(0, s))]));

  // ---- the vacuole: its skin, thick at the opening, and the water in it
  const violet = rgb('#a596ea'), dark = rgb('#8474cf'), light = rgb('#c9bff6'), from = (v) => openAt(v), GRID = range(56, (i) => i / 55), COAT = 0.17;
  const curl = (th, v) => 0.05 * step(0.28, 0.02, th - from(v)); // the edge stands up a little
  const outside = (k) => (u, v) => { const a = from(v), th = a + (PI - a) * u; return vacAt(k, th, v, curl(th, v)); };
  const away = (u, v) => { const p = V(...vacAt(0, from(v) + (PI - from(v)) * u, v)).sub(VAC[0].c); return p.toArray(); };
  add('vacuole', sheet(GRID, NV, outside(0), { to: outside(1), closed: true, line: HULL, looks: away, mat: WET, colour: (u, v, [x, y, z]) => violet.clone().lerp(light, 0.4 + 0.4 * wave(x * 0.5, y * 0.6, z * 0.6)).lerp(dark, 0.5 * step(0.35, 0.75, u)) }));
  const lipOf = (k) => (u, v) => { const a = from(v), b = u * PI; return vacAt(k, a - 0.035 * sin(b), v, 0.05 - COAT / 2 * (1 - cos(b))); };
  add('vacuole', sheet(6, NV, lipOf(0), { to: lipOf(1), closed: true, looks: () => [0, 0, 1], colour: () => rgb('#c6bbf5') }));
  add('vacuole', inkOn(stroke(1.2), [many((s) => outside(0)(0, s)), many((s) => outside(1)(0, s))], [many((s) => lipOf(0)(1, s)), many((s) => lipOf(1)(1, s))]));
  const water = (k) => (u, v) => vacAt(k, u * (from(v) + 0.1), v, -COAT * 0.75);
  add('sap', sheet(26, NV / 2, water(0), { to: water(1), closed: true, mat: WET, looks: () => [0, 0, 1], colour: (u, v, [x, y]) => mixed('#6f9df0', '#b9d3fb', 0.45 + 0.13 * y + 0.22 * wave(x * 0.55, y * 0.9, 1)) }));

  { const at = (k, x, y) => { const g = VAC[k], X = x * g.a, Y = y * g.b; let v = atan2(pow(Y / g.b, 1 / g.n), pow(X / g.a, 1 / g.n)) / TAU, lo = 0, hi = 1.2; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, p = vacAt(k, m, v); if (hypot(p[0] - g.c.x, p[1] - g.c.y) < hypot(X, Y)) lo = m; else hi = m; } return V(...vacAt(k, lo, v, -COAT * 0.75 + 0.012)); };
    const rows = []; for (const [y, x0, x1] of [[0.44, -0.42, -0.12], [0.4, 0.18, 0.46], [0.2, -0.1, 0.24], [0.16, -0.5, -0.3], [-0.06, 0.3, 0.52], [-0.1, -0.4, -0.08], [-0.3, 0.02, 0.32], [-0.38, -0.46, -0.24], [-0.5, 0.3, 0.46]]) rows.push([0, 1].map((k) => range(25, (i) => { const x = x0 + (x1 - x0) * i / 24; return at(k, x, y + 0.012 * sin(x * 42)); }))); add('sap', inkOn(stroke(1.1, '#dbe9ff', 0.0008), ...rows)); }

  // ---- the rest: each lies in a group of its own and is carried along
  const carried = Object.fromEntries(Object.entries(THINGS).map(([name, it]) => { const g = as(name, new THREE.Group()); g.rotation.z = it.tilt ?? 0; model.add(g); return [name, { ...it, g }]; }));
  nucleus(carried.nucleus.g, 1.6);
  chloroplast(carried.green1, true); for (const n of ['green2', 'green3', 'green4', 'green5']) chloroplast(carried[n], false, n);
  mitochondrion(carried.mito1, 'fold1'); mitochondrion(carried.mito2, 'fold2');

  // what goes down in the jelly shines through it: a seam of its colour round each, just on the jelly
  const seam = (at, tone, { to = null, n = 72 } = {}) => { const o = sheet([0, 0.2, 0.4, 0.6, 0.8, 1], n, at, { to, closed: true, mat: JELLY, looks: () => [0, 0, 1], colour: (u) => rgb(tone).lerp(clear, 0.4 + 0.6 * step(0, 1, u)) }); o.castShadow = false; return as('room', o); };
  Object.entries(carried).forEach(([name, { g, at: { z }, to, tilt = 0, size: [a, b] }], i) => { const wide = name === 'nucleus' ? 0.32 : 0.28; g.add(seam((u, v) => { const w = v * TAU, n = V(cos(w) / a, sin(w) / b, 0).normalize(); let far = wide;
      for (; far > 0; far -= 0.02) { const X = a * cos(w) + n.x * far, Y = b * sin(w) + n.y * far, x = to.x + X * cos(tilt) - Y * sin(tilt), y = to.y + X * sin(tilt) + Y * cos(tilt), e = looseAt(SKIN + 0.02, atan2(y / 5, x / 6.6) / TAU, LEVEL); if (hypot(x, y) < hypot(e[0], e[1])) break; } // it stays inside the skin
      const o = -0.06 + (far + 0.06) * u; return [a * cos(w) + n.x * o, b * sin(w) + n.y * o, LEVEL - z + 0.014 + 0.003 * i]; }, name === 'nucleus' ? '#d98f8d' : name.startsWith('mito') ? '#d8b083' : '#7cc3a0')); });
  { const shore = [0, 1].map((k) => range(NV + 1, (j) => { let lo = OPENING, hi = PI / 2 + 0.3; for (let n = 0; n < 20; n++) { const m = (lo + hi) / 2; if (vacAt(k, m, j / NV)[2] > LEVEL) lo = m; else hi = m; } return vacAt(k, lo, j / NV); }));
    const round = (k) => (u, v) => { const [x, y] = shore[k][Math.round(v * NV)], c = VAC[k].c, d = hypot(x - c.x, y - c.y), o = 1 + (-0.06 + 0.36 * u) / d; return [c.x + (x - c.x) * o, c.y + (y - c.y) * o, LEVEL + 0.01]; }; model.add(seam(round(0), '#a99ce6', { to: round(1), n: NV })); }

  // ---- the way of the water: out in the first step, in again in the second. The arrows are no part of the cell
  const sea = paint('#2f6fe0', { rough: 0.45, coat: 0.3 }), ways = [[[2.7, 0.0], [8.7, -0.15]], [[0.95, 0.75], [0.95, 6.0]], [[-1.2, 1.15], [-8.9, 2.1]], [[0.15, -0.75], [0.1, -5.9]]];
  const flows = [];
  for (const back of [false, true]) for (const [a, b] of ways) { const p = V(...a, 0.75), q = V(...b, 0.45), [f, t] = back ? [q, p] : [p, q], d = t.clone().sub(f), arrow = bent([f, f.clone().lerp(t, 0.5), t], sea, { r: 0.14, head: 0.38, long: 0.75 }), g = as('water', new THREE.Group()); arrow.castShadow = arrow.receiveShadow = false; arrow.userData = {}; g.add(arrow); model.add(g); flows.push({ g, back, d: d.multiplyScalar(0.3) }); }

  const out = (t) => step(0.2, 0.9, t) * (1 - step(1.2, 1.9, t));
  const place = (name, dx, dy, dz) => { const it = THINGS[name]; return it.at.clone().lerp(it.to, squeeze.value).add(V(dx, dy, dz)); };
  const onSkin = (a, b) => V(...a).lerp(V(...b), squeeze.value);
  const along = (name, x, y, z) => (t) => THINGS[name].to.clone().sub(THINGS[name].at).multiplyScalar(out(t)).add(V(x, y, z)); // a place that goes along with its thing
  return { model, steps: 2, squeeze, floor: -6.05, times: [2000, 2000],
    lit: { membrane: 0.3, vacuole: 0.25 },
    small: { core: { at: along('nucleus', -4.71, -1.3, -0.93), room: 0.54 }, disc1: { at: along('green1', -4.3, 2.77, -0.46), room: 0.57 }, fold1: { at: along('mito1', -1.67, -3.12, -0.45), room: 0.44 },
      sap: { at: V(1.75, -0.4, 0.3), room: 1.2, beside: [225, 150], wide: true } },
    simplified: 'A real cell is about 0.05 mm long and holds many more chloroplasts. The jelly of the cytoplasm is really clear. The blue arrows show which way water goes. The front of the vacuole’s skin is cut away. The wall and both skins are drawn far too thick. When the membrane comes off the wall, salt water fills the gap. That water isn’t drawn. Other small parts are left out.',
    view: { yaw: -0.44, pitch: 0.3, dist: 29.5, look: V(0, 0, -1.4), reach: 7.6 },
    pose(t) {
      squeeze.value = out(t);
      for (const { at, to, g } of Object.values(carried)) g.position.copy(at).lerp(to, squeeze.value);
      for (const { g, back, d } of flows) { const s = t - (back ? 1 : 0); g.visible = back ? t > 1.08 : t > 0.08 && t < 1.05; g.position.copy(d).multiplyScalar(-1 + step(0.05, 0.85, s)); }
    },
    names() {
      return [
        { id: 'wall', at: V(...boxAt(OUT, THICK / 2, 0.165, WALL_CUT)), dx: 120, dy: -78, near: 14 },
        { id: 'membrane', at: onSkin(boxAt(TIGHT, 0.06, 0.1, 0.07), looseAt(-0.02, 0.17, -0.45)), dx: 180, dy: -45 + 10 * squeeze.value, near: 12 },
        { id: 'room', at: V(-4.3, -3.4, -0.9).lerp(V(-2.42, -2.7, -0.95), squeeze.value), dx: -165, dy: 48, near: 14 },
        { id: 'vacuole', at: onSkin(vacAt(0, from(0.122) + 0.14, 0.122, 0.04), vacAt(1, from(0.1) + 0.06, 0.1, 0.05)), dx: 230, dy: 30, near: 24 },
        { id: 'nucleus', at: place('nucleus', -1.05, -0.6, 1.0), dx: -170, dy: 20, near: 12 },
        { id: 'green1', at: place('green1', -1.22, -0.13, 0.12), dx: -170, dy: -30, near: 11 },
        { id: 'mito1', at: place('mito1', -1.0, 0.0, 0.17), dx: -60, dy: 112, near: 10 },
      ];
    } };
}

/** The nucleus: a ball whose front is cut off a little to the right, with a double skin and pores in it, threads of DNA and a round core. */
function nucleus(g, R) {
  const N = V(0.06, 0.28, 0.95).normalize(), IN = R - 0.2, H = 0.5 * R, tilted = new THREE.Group(); tilted.quaternion.setFromUnitVectors(V(0, 0, 1), N); g.add(tilted);
  const ball = (r, th, a) => [r * sin(th) * cos(a), r * sin(th) * sin(a), r * cos(th)], add = (o, id) => tilted.add(id ? as(id, o) : o);
  const t0 = acos(H / R), t1 = acos(H / IN), red = rgb('#e4695a'), deep = rgb('#c74d42');
  add(sheet(30, 60, (u, v) => ball(R, t0 + (PI - t0) * u, v * TAU), { closed: true, line: HULL, looks: (u, v) => ball(1, t0 + (PI - t0) * u, v * TAU), colour: (u, v, [x, y, z]) => red.clone().lerp(deep, 0.35 + 0.3 * wave(x * 2, y * 2, z * 2)) }));
  add(sheet(26, 56, (u, v) => ball(IN, t1 + (PI - 1e-3 - t1) * u, v * TAU), { closed: true, mat: DULL, looks: (u, v) => ball(-1, t1 + (PI - t1) * u, v * TAU), colour: (u) => mixed('#f7c0b2', '#ee9f90', u) }), 'jelly');
  const [r0, r1] = [IN * sin(t1), R * sin(t0)], circle = (r, z = H + 0.002) => range(73, (i) => V(r * cos(i / 72 * TAU), r * sin(i / 72 * TAU), z));
  add(sheet(1, 72, (u, v) => [(r0 + (r1 - r0) * u) * cos(v * TAU), (r0 + (r1 - r0) * u) * sin(v * TAU), H], { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: () => rgb('#e4695a') }));
  add(inkOn(stroke(1.2), [circle(r0)], [circle(r1)]));
  // the room between its two skins, with a gap at each pore
  { const list = [], ink = [], n = 15, m = (r0 + r1) / 2, w = (r1 - r0) * 0.27; for (let i = 0; i < n; i++) { const a0 = (i + 0.11) / n * TAU, a1 = (i + 0.89) / n * TAU, e = w / m, P = []; for (let q = 0; q <= 8; q++) P.push([m + w, a0 + e + (a1 - a0 - 2 * e) * q / 8]); for (let q = 1; q < 6; q++) { const b = PI / 2 - q / 6 * PI; P.push([m + w * sin(b), a1 - e + e * cos(b)]); } for (let q = 0; q <= 8; q++) P.push([m - w, a1 - e - (a1 - a0 - 2 * e) * q / 8]); for (let q = 1; q < 6; q++) { const b = -PI / 2 + q / 6 * PI; P.push([m + w * sin(b), a0 + e - e * cos(b)]); } const pts = P.map(([r, a]) => [r * cos(a), r * sin(a), H + 0.012]), k = pts.length, tri = []; for (let q = 0; q < 8; q++) tri.push(0 + q, q + 1, 0); for (const [x, y, z] of THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), [])) tri.push(z, y, x); const A = pts[tri.at(-3)], B = pts[tri.at(-2)], C = pts[tri.at(-1)]; if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0) tri.reverse(); list.push({ pos: pts.flat(), nor: range(3 * k, (q) => (q % 3 === 2 ? 1 : 0)), tri }); ink.push([[...pts, pts[0]].map((p) => V(p[0], p[1], p[2] + 0.004))]); } add(together(list, flesh({ roughness: 0.8, clearcoat: 0 }), { colour: '#fbd5c9' }), 'nucleus'); add(inkOn(stroke(0.8, '#8f2f2b'), ...ink)); }
  // the pores: rings with a dark hole, all over its outside
  { const rings = [], holes = [], n = 96, X = V(0, 0, 1); for (let i = 0; i < n; i++) { const z = 1 - 2 * (i + 0.5) / n; if (z > cos(t0) - 0.09) continue; const a = i * 2.39996, d = V(sqrt(1 - z * z) * cos(a), sqrt(1 - z * z) * sin(a), z), q = new THREE.Quaternion().setFromUnitVectors(X, d), put = (geo, lift) => { const p = geo.attributes.position, nn = geo.attributes.normal, pos = [], nor = []; for (let k = 0; k < p.count; k++) { pos.push(...V(p.getX(k), p.getY(k), p.getZ(k)).applyQuaternion(q).addScaledVector(d, R + lift).toArray()); nor.push(...V(nn.getX(k), nn.getY(k), nn.getZ(k)).applyQuaternion(q).toArray()); } return { pos, nor, tri: [...geo.index.array] }; }; rings.push(put(new THREE.TorusGeometry(0.085, 0.034, 5, 10), 0.004)); holes.push(put(new THREE.CircleGeometry(0.07, 9), 0.012)); }
    add(together(rings, FLESH, { colour: '#f3a293' })); add(together(holes, DULL, { colour: '#7c2524' })); }
  // threads of DNA, wound up loosely along the inside
  { const list = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.35, th = 1.62 + 0.55 * (i % 3), P = range(40, (j) => { const s = j / 39, b = a + 1.15 * (s - 0.5) + 0.1 * sin(9 * s + i), h = th + 0.19 * sin(9 * s + 2 * i); return V(...ball(IN - 0.1 - 0.05 * sin(13 * s + i), h, b)); }); list.push({ ...thread(new THREE.CatmullRomCurve3(P).getPoints(80), (s) => 0.062 * min(1, 0.1 + 9 * min(s, 1 - s)), 8), colour: i % 2 ? '#a8323a' : '#8c2a3a' }); } add(together(list, FLESH, { line: NEAR }), 'jelly'); }
  const at = V(0.12, -0.12, -0.45); add(sheet(20, 30, (u, v) => { const [x, y, z] = ball(1, u * PI, v * TAU), r = 0.52 * (1 + 0.05 * wave(x * 4, y * 4, z * 4)); return [at.x + r * x, at.y + r * y, at.z + r * z]; }, { closed: true, line: NEAR, looks: (u, v) => ball(1, u * PI, v * TAU), colour: (u, v, [x, y, z]) => mixed('#a92c32', '#d2554d', 0.5 + 0.6 * wave(x * 6, y * 6, z * 6)) }), 'core');
}

/** A chloroplast: a lens. Open: its front is cut off, and one sees the stacks of discs in it. */
function chloroplast({ g, size: [a, b, c] }, open, name = '') {
  const lens = (k, th, w) => { const s = sin(th), y = abs(sin(w)); return [k[0] * s * cos(w), k[1] * s * sin(w) * (1 - 0.12 * (1 - y)), k[2] * cos(th)]; }, out = [a, b, c], green = rgb('#4fae7e'), deep = rgb('#2f8159');
  if (!open) {
    const spots = range(34, (i) => { const z = 1 - 2 * (i + 0.5) / 34, q = i * 2.39996 + name.length; return V(sqrt(1 - z * z) * cos(q), sqrt(1 - z * z) * sin(q), z); }); // the stacks shine through as dark grains
    g.add(sheet(44, 80, (u, v) => lens(out, u * PI, v * TAU), { closed: true, line: HULL, looks: (u, v) => lens([1, 1, 1], u * PI, v * TAU), colour: (u, v) => { const d = V(...lens([1, 1, 1], u * PI, v * TAU)).normalize(), far = min(...spots.map((s) => s.distanceTo(d))); return green.clone().lerp(deep, 0.75 * step(0.2, 0.1, far)); } }));
    return;
  }
  const H = 0.12, t0 = acos(H), skin = 0.1, inn = [a - skin, b - skin, c - skin], t1 = acos(H * c / inn[2]), z0 = H * c;
  g.add(sheet(26, 72, (u, v) => lens(out, t0 + (PI - t0) * u, v * TAU), { closed: true, line: HULL, looks: (u, v) => lens([1, 1, 1], t0 + (PI - t0) * u, v * TAU), colour: () => green }));
  const deepIn = (u, v) => { const p = lens(inn, t1 + (PI - t1) * u, v * TAU); return [p[0], p[1], max(p[2], -0.42)]; }; g.add(sheet(22, 60, deepIn, { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: () => rgb('#cdebcb') }));
  g.add(sheet(1, 72, (u, v) => { const p = lens(inn, t1, v * TAU), q = lens(out, t0, v * TAU); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, z0]; }, { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: () => rgb('#8fd3a6') }));
  const line = (k, t) => many((v) => { const p = lens(k, t, v * TAU); return [p[0], p[1], z0 + 0.003]; }, 80); g.add(inkOn(stroke(1.2), [line(inn, t1)], [line(out, t0)])); g.add(inkOn(stroke(0.8, '#2f7d59'), [many((v) => { const p = lens(inn, t1, v * TAU), q = lens(out, t0, v * TAU); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z0 + 0.004]; }, 80)]));
  // the stacks: round discs one on the other, and here and there a skin that goes from one stack to the next
  const discs = [], sheets = [], h = 0.15, r = 0.262, front = z0 - 0.17, col = ['#4cb27b', '#2a8054'];
  const row = [-0.76, -0.2, 0.36, 0.92], tall = row.map((x) => max(2, Math.floor((2 * (inn[1] - 0.09) * sqrt(max(0, 1 - ((abs(x) + 0.16) / inn[0]) ** 2))) / h)));
  row.forEach((x, i) => { const n = min(tall[i], i % 2 ? 9 : 10), y0 = -(n - 1) * h / 2; range(n, (k) => discs.push({ ...turnedShape([[1e-3, h * 0.42], [r * 0.86, h * 0.42], [r, h * 0.16], [r, -h * 0.16], [r * 0.86, -h * 0.42], [1e-3, -h * 0.42]], 20, [x, y0 + k * h, front - 0.02 * (k % 2)]), colour: col[k % 2] }));
    if (i < 3) for (const k of [-2, 1, 3]) { const y = (k + (i % 2) * 0.5) * h, m = min(n, min(tall[i + 1], 9)); if (abs(y) > (m / 2 - 0.6) * h) continue; const x0 = x + 0.1, x1 = row[i + 1] - 0.1, d = 0.02, pos = [], tri = []; for (const [px, pz] of [[x0, front + 0.1], [x1, front + 0.1], [x1, front - 0.25], [x0, front - 0.25]]) pos.push(px, y + d, pz, px, y - d, pz); tri.push(0, 2, 4, 0, 4, 6, 1, 5, 3, 1, 7, 5, 0, 1, 2, 1, 3, 2); sheets.push({ pos, nor: Array.from(normals(pos, tri)), tri }); } });
  g.add(as('disc1', together(discs, FLESH)), as('disc1', together(sheets, flesh({ side: 2 }), { colour: '#3f9f6e' })));
}

/** A mitochondrion, cut along: two skins, and the inner one goes in folds across the room. */
function mitochondrion({ g, size: [a, b] }, fold) {
  const long = a - b, Z = 0.12, H = Z / b, t0 = acos(H), skin = 0.085; // a round stick: its middle line reaches `long` to either side
  const pill = (r, w, z) => { const x = cos(w), y = sin(w), s = sqrt(max(0, r * r - z * z)); return [sign(x) * long * min(1, abs(x) * 6) + s * x, s * y, z]; };
  const outside = (u, v) => pill(b, v * TAU, b * cos(t0 + (PI - t0) * u)), straw = rgb('#e0a052'), tan = rgb('#c98438');
  g.add(sheet(20, 96, outside, { closed: true, line: HULL, looks: (u, v) => [cos(v * TAU), sin(v * TAU), -0.4], colour: (u, v, [x, y, z]) => straw.clone().lerp(tan, 0.3 + 0.35 * wave(x * 2, y * 2, z * 3)) }));
  const edge = (off) => (v) => { const p = pill(sqrt(b * b - Z * Z) - off, v * TAU, 0); return [p[0], p[1], Z]; };
  g.add(sheet(1, 96, (u, v) => edge(u * skin)(v), { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: () => rgb('#f3cf9a') }));
  g.add(sheet(5, 96, (u, v) => { const p = edge(skin + 0.0)(v), s = u < 0.41 ? 1 : 1 - (u - 0.4) / 0.6; return [p[0] * s, p[1] * s, Z - 0.24 * min(1, u / 0.4)]; }, { closed: true, mat: DULL, looks: () => [0, 0, 1], colour: (u) => mixed('#c9803a', '#b86f30', u) }));
  g.add(inkOn(stroke(1.2), [many((v) => { const p = edge(0)(v); return [p[0], p[1], Z + 0.003]; }, 96)], [many((v) => { const p = edge(skin)(v); return [p[0], p[1], Z + 0.003]; }, 96)]));
  // the folds: one line that runs along the wall and turns in again and again, from above and from below by turns
  const P = [], r = b - skin - 0.1, n = 5, gap = (2 * (long + 0.12)) / (n - 1), w = 0.075, half = (x) => (abs(x) < long ? r : sqrt(max(0, r * r - (abs(x) - long) ** 2)));
  const side = (up) => { for (let i = 0; i < n; i++) { const k = up ? n - 1 - i : i; if ((k % 2 === 0) !== up) continue; const x = (k - (n - 1) / 2) * gap, s = up ? 1 : -1, d = up ? -1 : 1, y = half(x) * s, tip = -s * (half(x) - 0.17); P.push([x - d * w * 2.0, y], [x - d * w, y - s * 0.09], [x - d * w, (y + tip) / 2], [x - d * w, tip + s * 0.05], [x, tip], [x + d * w, tip + s * 0.05], [x + d * w, (y + tip) / 2], [x + d * w, y - s * 0.09], [x + d * w * 2.0, y]); } };
  const cap = (s) => { for (const q of [-0.62, 0, 0.62]) P.push([s * (long + r * cos(q)), s * r * sin(q)]); }; side(false); cap(1); side(true); cap(-1);
  const curve = new THREE.CatmullRomCurve3(P.map(([x, y]) => V(x, y, 0)), true, 'centripetal'), C = curve.getPoints(340), W = 0.03, low = Z - 0.24, top = Z + 0.03, sect = [[-W, low], [-W, top - 0.04], [-W * 0.55, top], [W * 0.55, top], [W, top - 0.04], [W, low]], pos = [], tri = [], m = sect.length;
  for (let i = 0; i <= 340; i++) { const p = C[i], q = C[(i + 1) % 340], o = C[(i + 339) % 340], T = q.clone().sub(o).normalize(); for (const [d, z] of sect) pos.push(p.x - T.y * d, p.y + T.x * d, z); }
  for (let i = 0; i < 340; i++) for (let j = 0; j < m - 1; j++) { const p = i * m + j, q = p + 1, s = p + m, t = s + 1; tri.push(p, s, q, q, s, t); }
  let nor = normals(pos, tri); if (nor[3 * (2 * 0 + 2) + 2] < 0) { for (let i = 0; i < tri.length; i += 3) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]]; nor = normals(pos, tri); }
  g.add(as(fold, together([{ pos, nor: Array.from(nor), tri }], DULL, { line: NEAR, colour: '#fdf1d3' })));
}
