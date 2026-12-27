// A block cut out of the skin, seen from the front and a little from above. Its moments are the steps of the picture: 0 at rest, 1 small artery
// and vein wide, 2 heat goes out, 3 sweat, 4 sweat dries, 5 cold: vessels narrow, hairs upright, 6 warm again, and new cells have pushed up.
// Everything is built at rest. `goes` says where any point of it is when the vessels are wide (a) and when the hairs stand (b).
import { THREE, V, paint, solid } from './kit/kit.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, step, smin } from './kit/field.js';
import { squeeze, lines, stroke, chain, vessel, bent, RIM, THIN, HAIR } from './kit/parts.js';
import { skin, outward, shape, creases, inked, thread, bends } from './kit/solids.js';
const { PI, sin, cos, hypot, max, min, abs, sign, floor, sqrt, exp, round } = Math;

let seed = 11; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = (a, b) => a + (b - a) * chance();
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)), rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t)), pow = (v, e) => sign(v) * abs(v) ** e;
const soft = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.5, side: THREE.DoubleSide, ...o });
const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z)), false, 'centripetal');

// ---- the places. The cut is at z = 0, the block goes back from there
const W = 6.7, DEEP = 4.6, LIVE = 7.4, TOP = 7.78, LOW = -4;
const RIDGE = 1.35, LOOPS = [-0.6, 0.75, 2.1]; // the dermis reaches up into the outer layer in fingers, and in three of them one sees a loop of capillaries
/** Where the dermis ends and the outer layer begins. */
const under = (x, z = 0) => { const calm = step(1.5, 2.6, abs(x + 4.1)), w = cos((2 * PI * (x - 0.75)) / RIDGE), f = 0.5 + 0.5 * pow(w, 0.75), g = 0.72 + 0.28 * cos((2 * PI * z) / 1.15); return 5.72 + (-0.42 + 1.02 * f * g) * (0.22 + 0.78 * calm); };
/** Where the fat ends and the dermis begins. */
const bed = (x, z = 0) => 2.32 + 0.1 * sin(1.5 * x + 1) + 0.05 * sin(3.7 * x) + 0.08 * sin(1.9 * z);
// the hair in front: its tube goes from the root up to its mouth
const ROOT = [-5.3, 2.95], MOUTH = [-3.6, TOP], axis = (y) => ROOT[0] + ((y - ROOT[1]) * (MOUTH[0] - ROOT[0])) / (MOUTH[1] - ROOT[1]);
const tubeWide = (y) => 0.4 + 0.17 * exp(-(((y - 3.25) / 0.42) ** 2)) + 0.05 * step(7.2, 7.8, y);
const HAIRS = [[MOUTH[0], 0.05, 1], [-5.75, -3.1, 0.8], [-0.3, -3.9, 0.8], [3.0, -3.5, 0.85], [5.75, -2.2, 0.8]];
const PORE = [4.95, 0.05], PORES = [PORE, [-0.55, -1.3], [1.15, -2.9], [2.75, -1.6]];

// ---- the blood vessels: lines of [x, y, z, how wide, wall], and how much of the widening each takes
const AX = -1.9, VX = 3.4;
const RED = [[-7.6, 1.15, 0, 0.5, 0.12], [-4.6, 1.15, 0, 0.5, 0.12], [-2.75, 1.17, 0, 0.49, 0.12], [-2.1, 1.5, 0, 0.42, 0.11], [AX, 2.2, 0, 0.32, 0.09], [AX, 3.2, 0, 0.31, 0.08], [AX, 4.2, 0, 0.3, 0.08], [AX + 0.13, 4.66, 0, 0.29, 0.08], [-1.35, 4.82, 0, 0.23, 0.065], [-0.3, 4.84, 0, 0.21, 0.06], [1.0, 4.84, 0, 0.2, 0.06], [1.86, 4.9, 0, 0.18, 0.05]];
const BLUE = [[7.6, 1.15, 0, 0.5, 0.12], [5.8, 1.15, 0, 0.5, 0.12], [4.25, 1.17, 0, 0.49, 0.12], [3.6, 1.5, 0, 0.42, 0.11], [VX, 2.2, 0, 0.32, 0.09], [VX, 3.2, 0, 0.31, 0.08], [VX - 0.02, 3.8, 0, 0.3, 0.08], [VX - 0.18, 4.14, 0, 0.28, 0.08], [2.75, 4.26, 0, 0.23, 0.065], [1.6, 4.27, 0, 0.21, 0.06], [-0.1, 4.27, 0, 0.19, 0.055], [-0.33, 4.36, 0.08, 0.185, 0.055]];
const loopAt = (x) => [[x - 0.24, 4.9, 0, 0.185, 0.055], [x - 0.24, 5.4, 0, 0.185, 0.055], [x - 0.15, 5.78, 0, 0.185, 0.055], [x, 5.88, 0, 0.185, 0.055], [x + 0.15, 5.78, 0, 0.185, 0.055], ...(x > 2 ? [[x + 0.24, 5.4, 0, 0.185, 0.055], [x + 0.25, 4.85, 0, 0.185, 0.055], [x + 0.25, 4.3, 0, 0.185, 0.055]] : [[x + 0.24, 5.42, 0.1, 0.185, 0.055], [x + 0.25, 5.14, 0.42, 0.185, 0.055], [x + 0.25, 4.86, 0.54, 0.185, 0.055], [x + 0.25, 4.6, 0.4, 0.185, 0.055], [x + 0.26, 4.34, 0.06, 0.185, 0.055]])];
const VESSELS = [['artery', RED], ['vein', BLUE], ...LOOPS.map((x) => ['caps', loopAt(x)])];
const sampled = (pts, n = 9) => { const c = curve(pts), m = pts.length - 1; return range(m * n + 1, (i) => { const u = i / n, j = min(m - 1, floor(u)), f = u - j, p = c.getPoint(i / (m * n)), k = (q) => pts[j][q] + (pts[j + 1][q] - pts[j][q]) * f; return [p.x, p.y, p.z, k(3), k(4)]; }); };
const RUNS = VESSELS.map(([id, pts]) => ({ id, P: sampled(pts) }));
/** The nearest place on a run: { d, x, y, z, R, wall } */
function nearest(P, x, y, z, flat = false) {
  let best = 1e9, bi = 0, bu = 0;
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], ez = flat ? 0 : b[2] - a[2], qz = flat ? 0 : z - a[2], u = clamp(((x - a[0]) * ex + (y - a[1]) * ey + qz * ez) / (ex * ex + ey * ey + ez * ez)), dx = x - a[0] - ex * u, dy = y - a[1] - ey * u, dz = qz - ez * u, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; bi = i; bu = u; } }
  const a = P[bi], b = P[bi + 1], k = (q) => a[q] + (b[q] - a[q]) * bu; return { d: sqrt(best), x: k(0), y: k(1), z: k(2), R: k(3), wall: k(4) };
}

// ---- how all of it moves
const HOT = 0.92; // so much wider they get
const share = (x, y) => step(1.5, 2.5, y) * (abs(x - (AX + VX) / 2) > 2.4 ? 1 : 0.4 + 0.6 * step(1.75, 2.4, abs(x - (AX + VX) / 2)));
const bump = (x, z) => HAIRS.reduce((s, [hx, hz]) => s + exp(-(((x - hx) ** 2 + (z - hz) ** 2) / 0.36)), 0);
/** The nearest place on a run, but inside a bend it goes over softly from one leg to the other, so the wall doesn't tear there. */
function middle(P, p, d) {
  let [X, Y, all] = [0, 0, 0];
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, floor(l / 0.05)); for (let j = 0; j < n; j++) { const u = (j + 0.5) / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, w = (l / n) * exp((d * d - (x - p.x) ** 2 - (y - p.y) ** 2) / 0.1); X += w * x; Y += w * y; all += w; } }
  return [X / all, Y / all];
}
function wide(p) { // the way each point goes when the vessels get wide
  const out = V(0, 0, 0); if (p.y < 1.2 || p.y > 5.9 || p.z < -1.6 || p.z > 1.2) return out;
  for (const { P } of RUNS.slice(0, 2)) { const q = nearest(P, p.x, p.y, 0, true); if (q.d > q.R + 0.45) continue; const f = q.d < q.R ? 1 : (1 - step(0, 0.45, q.d - q.R)) * (q.R / q.d), near = 1 - step(0.75, 1.1, min(hypot(p.x - AX - 0.2, p.y - 4.6), hypot(p.x - VX + 0.2, p.y - 4.1))), soft = near ? middle(P, p, q.d) : [q.x, q.y], mx = q.x + (soft[0] - q.x) * near, my = q.y + (soft[1] - q.y) * near, k = HOT * share(mx, my) * f, deep = p.z - q.z; out.add(V(p.x - mx, p.y - my, deep * step(0.75, 0.55, abs(deep))).multiplyScalar(k)); }
  return out;
}
// in the cold the loops get narrow too, and the small vessels are narrow all along: what `wide` backwards leaves of them, down to TIGHT
const TIGHT = { artery: 0.58, vein: 0.64, caps: 0.72 }, LIMBS = RUNS.flatMap(({ id, P }) => (id === 'caps' ? [P.slice(0, 28), P.slice(27)] : [P]).map((q) => ({ id, P: q })));
function tight(p) {
  const out = V(0, 0, 0); if (p.y < 1.2 || p.y > 6.3 || p.z < -1.6 || p.z > 1.2) return out; let all = 1e-9;
  for (const { id, P } of LIMBS) { const q = nearest(P, p.x, p.y, p.z), o = q.d - q.R; if (o > 0.4) continue; const w = exp(-34 * max(0, o)), left = id === 'caps' ? 1 : 1 - 0.4 * HOT * share(q.x, q.y), f = o < 0 ? 1 : (1 - step(0, 0.4, o)) * (q.R / q.d); all += w; out.add(V(p.x - q.x, p.y - q.y, p.z - q.z).multiplyScalar(-w * f * max(0, left - TIGHT[id]) * step(1.5, 2.5, q.y))); }
  return out.multiplyScalar(1 / all);
}
function stand(p) { // and when the hairs stand up: the root swings to the right, below its mouth, and the skin round each hair rises
  const up = 0.62 * bump(p.x, p.z) * step(5.4, 7.6, p.y), ax = axis(min(p.y, TOP)), d = p.x - ax, w = (d > 0 ? 1 - step(ax + 0.45, -2.62, p.x) : 1 - step(0.45, max(0.5, ax + 6.66), -d)) * step(-2.6, -1.1, p.z) * step(1.9, 2.8, p.y);
  return V(0.26 * max(0, TOP - p.y) * w, up, 0);
}
const goes = (p, a, b) => { const q = p.clone(); if (a) q.addScaledVector(wide(p), a); if (b) q.addScaledVector(stand(p), b).addScaledVector(tight(p), b); return q; };

/** What has one id and one paint, gathered into one mesh. */
class Bag {
  parts = [];
  sheet(nu, nv, at, tint, from = null) {
    const P = [], C = [], T = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i / nu, j / nv); P.push(p.x, p.y, p.z); C.push(...tint(p, i / nu, j / nv).toArray()); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; T.push(a, b, c, b, d, c); }
    return this.raw(P, C, T, from);
  }
  /** from: a place, or a direction { to }, that says which side is out. */
  raw(P, C, T, from = null) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(T); g = mergeVertices(g, 1e-4);
    const I = g.index.array, tri = []; for (let i = 0; i < I.length; i += 3) if (I[i] !== I[i + 1] && I[i + 1] !== I[i + 2] && I[i] !== I[i + 2]) tri.push(I[i], I[i + 1], I[i + 2]);
    const Q = g.attributes.position.array; if (from) { let s = 0; const p = (k) => V(Q[3 * k], Q[3 * k + 1], Q[3 * k + 2]); for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [p(tri[i]), p(tri[i + 1]), p(tri[i + 2])]; s += b.clone().sub(a).cross(c.sub(a)).dot(from.to ?? a.sub(from)); } if (s < 0) for (let i = 0; i < tri.length; i += 3) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]]; }
    g.setIndex(tri); g.computeVertexNormals(); this.parts.push(g); return this;
  }
  ball(c, [rx, ry, rz], tint, n = 18, m = 12, wob = () => 1) { return this.sheet(n, m, (u, v) => { const a = u * 2 * PI, f = (v - 0.5) * PI, d = V(cos(f) * cos(a), sin(f), cos(f) * sin(a)), w = wob(d); return V(c.x + rx * w * d.x, c.y + ry * w * d.y, c.z + rz * w * d.z); }, tint, c); }
  tube(P, r, tint, k = 10) { const t = thread({ pos: [], nor: [], tri: [] }, P, r, k), C = []; for (let i = 0; i < t.pos.length / 3; i++) C.push(...tint(floor(i / k) / (P.length - 1), V(...t.pos.slice(3 * i, 3 * i + 3))).toArray()); return this.raw(t.pos, C, t.tri); }
  mesh(id, mat, { hull = null, cast = true } = {}) {
    const P = [], C = [], N = [], T = []; for (const g of this.parts) { const o = P.length / 3; for (const v of g.attributes.position.array) P.push(v); for (const v of g.attributes.color.array) C.push(v); for (const v of g.attributes.normal.array) N.push(v); for (const i of g.index.array) T.push(i + o); }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['color', C], ['normal', N]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(T);
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.userData.id = id; if (hull) m.add(new THREE.Mesh(g, hull)); return m;
  }
}
/** A paint that shows from both sides: for cut faces, which look either way. */
const twoSided = (m) => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };
const own = (id, o) => { o.userData.id = id; return o; };
/** A thing built twice, at rest and with the hairs up. */
const both = (make) => { const [A, B] = [make(0), make(1)], b = []; B.traverse((o) => o.isMesh && b.push(o)); let i = 0; A.traverse((o) => { if (!o.isMesh) return; const q = b[i++]; if (o.geometry.isInstancedBufferGeometry) { const p = Array.from(o.geometry.attributes.a.data.array); o.geometry = lines(p, o.material, [...p]).geometry; o.userData.also = new Float32Array(q.geometry.attributes.a.data.array); return; } if (o.material.type === 'ShaderMaterial') return; o.geometry.morphAttributes.position = [o.geometry.attributes.position.clone()]; o.userData.also = q.geometry.attributes.position.array.slice(); }); return A; };

// ---- the sweat gland: a tube coiled up in a ball, and its duct up to the pore
const COIL = V(5.26, 3.42, -0.12), SPIN = 4.965;
const coilAt = (u) => { const a = 0.9 + u * SPIN * 2 * PI, b = (a * 7) / 5 + 0.4, r = 0.62 + 0.33 * cos(b); return V(COIL.x + r * cos(a) * 1.1 + 0.05 * sin(3 * a), COIL.y + r * sin(a) * 0.98 + 0.05 * cos(2 * a), COIL.z + 0.33 * sin(b)); };
const DUCT = (() => { const e = coilAt(1), d = e.clone().sub(coilAt(0.985)).normalize(); return [e, e.clone().addScaledVector(d, 0.25), V(5.6, 4.55, 0.05), V(5.05, 4.95, 0.05), V(4.86, 5.35, 0.05), V(5.05, 5.8, 0.05), V(4.86, 6.25, 0.05), V(5.05, 6.7, 0.05), V(4.88, 7.15, 0.05), V(PORE[0], 7.55, 0.05), V(PORE[0], TOP + 0.02, 0.05)]; })();
const ductLine = new THREE.CatmullRomCurve3(DUCT, false, 'centripetal'), DUCT_OUT = 0.2, DUCT_WALL = 0.075;

/** How deep the cut face is hollowed at a place, so that what lies in it can be seen as a body. */
const ductRun = range(60, (i) => { const p = ductLine.getPoint(i / 59); return [p.x, p.y, 0, DUCT_OUT, 0]; });
const MUSCLE = [V(-4.72, 3.62, 0.02), V(-3.72, 4.34, 0.08), V(-2.62, 5.12, 0.02)], OIL = V(-3.72, 5.12, 0.02), TOUCH = V(0.75, 2.72, 0);
const hollow = (() => { const muscle = curve(MUSCLE.map((p) => p.toArray())).getPoints(14).map((p) => [p.x, p.y, 0, 0.2, 0]), low = (d, R, D) => D * (1 - step(R - 0.05, R + 0.09, d));
  return (x, y) => { let z = 0; const add = (q) => { z = max(z, q); };
    for (const { id, P } of RUNS) { const q = nearest(P, x, y, 0, true); add(low(q.d, q.R - (id === 'caps' ? 0.05 : 0), q.R - q.z + 0.03)); }
    if (y > 2.2) { const R = tubeWide(y) * step(2.45, 2.95, y); add(low(abs(x - axis(y)) * 0.94, R, R + 0.05)); }
    if (x < -2) { add(low(nearest(muscle, x, y, 0, true).d, 0.16, 0.2)); add(low(hypot((x - OIL.x) / 1.1, y - OIL.y), 0.4, 0.42)); }
    if (x > 3.8) { add(low(hypot(x - COIL.x, y - COIL.y), 1.06, 0.62)); add(low(nearest(ductRun, x, y, 0, true).d, DUCT_OUT, DUCT_OUT)); }
    add(low(hypot((x - TOUCH.x) / 1.42, y - TOUCH.y), 0.5, 0.45)); return z; }; })();

const FLESH = '#eea99c', FLESH_DEEP = '#dd9389', PALE = '#fbeede', CELL = ['#a493ea', '#b5a6ec', '#cbbfee', '#dfd3ea', '#eedfd8', '#f3e3c8'];
/** The four sides of the block: at(a, y, off) is a place on one, a along it, off out of it. */
const SIDES = [{ long: 2 * W, front: true, at: (a, y, off = 0) => V(a - W, y, off), to: V(0, 0, 1) }, { long: DEEP, at: (a, y, off = 0) => V(-W - off, y, -a), to: V(-1, 0, 0) }, { long: DEEP, at: (a, y, off = 0) => V(W + off, y, -a), to: V(1, 0, 0) }, { long: 2 * W, at: (a, y, off = 0) => V(a - W, y, -DEEP - off), to: V(0, 0, -1) }];

const CELLS = []; // where the cells of the front are
/** The place between them that is farthest from any. */
const gap = (x0, x1, y0, y1) => { let [best, at] = [-1, null]; for (let x = x0; x <= x1; x += 0.03) for (let y = y0; y <= y1; y += 0.03) { const d = min(...CELLS.map(([a, b, w, h]) => hypot(max(0, abs(x - a) - w / 2), max(0, abs(y - b) - h / 2)))); if (d > best) [best, at] = [d, [x, y]]; } return at; };
function block(model) {
  const flesh = new Bag(), outer = new Bag(), young = new Bag(), cells = new Bag(), dead = new Bag(), fat = new Bag(), lobes = new Bag(), ink = [], fine = [], strands = new Bag(), pale = [], kernels = [];
  for (const { long, front, at, to } of SIDES) {
    const n = round(long / (front ? 0.045 : 0.12)), where = (a) => { const p = at(a, 0); return [p.x, p.z]; }, J = (a) => under(...where(a)), F = (a) => bed(...where(a)), dig = (a, y) => (front ? hollow(a - W, y) : 0);
    const face = (bag, y0, y1, m, tint) => bag.sheet(n, m, (u, v) => { const a = u * long, y = y0(a) + (y1(a) - y0(a)) * v; return at(a, y, -dig(a, y)); }, tint, { to });
    face(flesh, F, J, front ? 80 : 14, (p) => (front ? mixed(p.y > 5.85 && p.x > -1.2 ? '#f7bdb2' : FLESH, FLESH_DEEP, p.y > 5.85 ? 0 : -p.z / 0.62) : rgb(FLESH))); face(outer, J, () => LIVE, front ? 44 : 6, (p) => (front ? mixed('#f8ead6', '#ecd2b8', -p.z / 0.5) : rgb('#f8ead6'))); face(dead, () => LIVE, () => TOP - 0.02, front ? 8 : 2, () => rgb('#e2bd8d'));
    const run = (f, off = 0.006) => range(n + 1, (i) => { const a = (i / n) * long, y = f(a); return at(a, y, off - dig(a, y)); });
    // a line stops where something lies over it
    const open = (f) => { const all = run(f); let part = []; const out = []; all.forEach((p, i) => { if (dig((i / n) * long, f((i / n) * long)) > 0.12) { if (part.length > 1) out.push(...chain(part)); part = []; } else part.push(p); }); return [...out, ...(part.length > 1 ? chain(part) : [])]; };
    ink.push(...open(J)); fine.push(...open(F)); ink.push(...open(() => LIVE));
    // the cells: round and young at the foot, flatter and paler above, thin dead scales on top
    const laidOut = front ? MOVERS.flatMap((x) => PLACES(x).slice(1, 5).map(([y, w, h]) => [x + W, y, w, h])) : [], pad = (bag, a, y, w, h, lift, col, seedNucleus) => { if (seedNucleus && laidOut.some(([p, q, m, n]) => abs(p - a) < 0.39 * (m + w) && abs(q - y) < 0.37 * (n + h))) return; laidOut.push([a, y, w, h]); if (front) CELLS.push([a - W, y, w, h]); const k = front ? 14 : at === SIDES[3].at ? 6 : 8, c = at(a, y), turn = 0.12 * sin(9 * a + 5 * y); if (front && [[0, 0], [w / 2, 0], [-w / 2, 0]].some(([p, q]) => dig(a + p, y + q) > 0.02)) return; if (a - w / 2 < 0.02 || a + w / 2 > long - 0.02) return;
      const rings = front ? [[0, 1], [0.8, 0.8], [1, 0]] : [[0, 0.8], [1, 0]];
      bag.sheet(k, rings.length - 1, (u, v) => { const [r, o] = rings[round(v * (rings.length - 1))], q = u * 2 * PI, e = 0.72, x = (w / 2) * r * pow(cos(q), e), z = (h / 2) * r * pow(sin(q), e); return at(a + x - turn * z, y + z + turn * x, 0.004 + lift * o); }, () => rgb(col), { to });
      if (seedNucleus && front) kernels.push([c.x, c.y, 0.004 + lift + 0.006, w * 0.2, h * 0.2]);
      if (at !== SIDES[3].at) (bag === young ? fine : pale).push(...chain(range(k, (i) => { const q = (i / k) * 2 * PI, x = (w / 2) * pow(cos(q), 0.72), z = (h / 2) * pow(sin(q), 0.72); return at(a + x - turn * z, y + z + turn * x, 0.008); }), true)); return c; };
    const rows = [[0.0, 0.2, 0.31], [0.21, 0.37, 0.36], [0.36, 0.54, 0.42], [0.54, 0.71, 0.52], [0.71, 0.86, 0.66], [0.86, 1, 0.8]];
    // the lowest row follows the wave
    { let [a, last] = [0.18, -1]; const d = 0.02; for (let gone = 0; a < long - 0.15; a += d) { gone += hypot(d, J(a + d) - J(a)); if (last >= 0 && gone < 0.315) continue; gone = 0; last = a; const s = (J(a + 0.03) - J(a - 0.03)) / 0.06, l = hypot(1, s); pad(young, a - (0.17 * s) / l, J(a) + 0.17 / l + 0.01, 0.3, 0.3, 0.05, CELL[0], true); } }
    rows.forEach(([v0, v1, w], r) => { if (!r) return; const m = round(long / w), s = long / m; range(m + 1, (i) => { const a = (i + (r % 2 ? 0.5 : 0) + 0.12 * sin(7 * i + r)) * s, h0 = J(a) + 0.03, H = LIVE - h0, y = h0 + ((v0 + v1) / 2) * H; if (front && MOVERS.some((x) => abs(a - W - x) < 0.26 + 0.03 * r + s / 2 - 0.05 && r > 0)) return; pad(r ? cells : young, a, y, s * 0.93, (v1 - v0) * H * 0.9, 0.05 - 0.004 * r, CELL[r], r < 4); }); });
    if (at !== SIDES[3].at) range(4, (r) => { const h = (TOP - LIVE - 0.02) / 4, m = round(long / 1.05), s = long / m; range(m + 1, (i) => pad(dead, (i + 0.27 * r + 0.1 * sin(5 * i + 2 * r)) * s, LIVE + 0.01 + (r + 0.5) * h, s * 0.97, h * 0.92, 0.045, ['#efd3a6', '#eccd9d', '#f1d8af', '#ecca98'][(r + i) % 4], false)); });
    // the fat: round lobes, with pale walls between
    face(fat, () => 0, F, front ? 50 : 4, () => rgb('#fbf0d6'));
    const line = [[0.36, 0.95, 0.42], [1.16, 0.95, 0.44], [1.93, 0.92, 0.38]];
    line.forEach(([y, s0, r], j) => { const m = round(long / s0), s = long / m; range(m, (i) => { const a = (i + 0.5) * s + 0.06 * sin(8 * i + 3 * j), x = a - W, k = 1 + 0.08 * sin(5 * i + 2 * j); let [ry, yy] = [r * k, y]; if (front) { const q = min(...RUNS.slice(0, 2).map(({ P }) => { const o = nearest(P, x, y, 0, true); return o.d - o.R; })); if (abs(x - TOUCH.x) < 0.38) return; if (j === 1 && q < 0.4) return; if (j !== 1 && q < 0.42) { ry = max(0.2, q - 0.03); if (q < 0.18) return; } if (j === 2 && hypot((x - TOUCH.x) / 1.42, y - TOUCH.y) < 0.95) return; } const top = F(a) - 0.04; if (yy + ry > top) { ry = (top - yy + ry) / 2; yy = top - ry; } if (yy - ry < 0.03) { ry = (yy + ry - 0.03) / 2; yy = 0.03 + ry; }
      if (long === DEEP && a < 0.95 && yy + ry > 0.55 && yy - ry < 1.7) return; // the large vessel comes out here
      lobes.sheet(front ? 18 : at === SIDES[3].at ? 8 : 10, front ? 6 : at === SIDES[3].at ? 3 : 4, (u, v) => { const q = u * 2 * PI, f = v * 1.75, w = 1 + 0.05 * sin(4 * cos(q) + i) * cos(3 * sin(q) + j); return at(a + s * 0.485 * w * sin(f) * cos(q), yy + ry * w * sin(f) * sin(q), 0.24 * cos(f) - 0.0); }, (p) => mixed('#e6bf6e', '#f7e2ab', ((p.y - yy) / ry) * 0.5 + 0.6), { to }); }); });
    for (const a of [0, long]) ink.push(...chain([at(a, 0), at(a, TOP)])); ink.push(...chain([at(0, 0), at(long, 0)]));
    // the fibres that make the dermis tough
    seed = 5 + round(10 * long); const laid = []; range(front ? 900 : 200, () => { if (laid.length > (front ? 46 : 16)) return; const a = any(0.3, long - 0.9), l = any(0.35, 0.62), y = any(F(a) + 0.12, 5.2), tilt = any(-0.35, 0.35), P = range(8, (i) => { const u = i / 7; return [a + l * u, y + tilt * l * u + 0.045 * sin(u * 9 + a)]; }); if (P.some(([p, q]) => q > J(p) - 0.12 || q < F(p) + 0.08 || dig(p, q) > 0.01) || laid.some(([p, q]) => abs(p - a) < 0.62 && abs(q - y) < 0.15)) return; laid.push([a, y]); strands.tube(P.map(([p, q]) => at(p, q, 0.004)), (u) => 0.032 * sin(PI * clamp(u, 0.04, 0.96)) ** 0.5, () => rgb('#d9857b'), 4); });
  }
  fat.sheet(1, 1, (u, v) => V(-W + 2 * W * u, 0, -DEEP * v), () => rgb('#e9dab2'), { to: V(0, -1, 0) });
  // the surface: small fields with fine furrows between, a dip at each hair and pore
  const fields = []; seed = 41; for (let i = 0; i < 3000 && fields.length < 120; i++) { const p = [any(-W, W), any(-DEEP, 0)]; if (fields.every((q) => hypot(q[0] - p[0], (q[1] - p[1]) * 1.1) > 0.7)) fields.push(p); }
  const furrow = (x, z) => { let [a, b] = [9, 9]; for (const q of fields) { const d = hypot(q[0] - x, (q[1] - z) * 1.1); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
  const crest = (x, z) => { const edge = min(W - abs(x), -z, DEEP + z); let y = TOP - 0.11 * (1 - step(0, 0.17, furrow(x, z))) * step(0, 0.12, edge) - 0.05 * (1 - step(0, 0.1, edge)); HAIRS.forEach(([hx, hz], i) => { if (i) y -= 0.22 * (1 - step(0.1, 0.24, hypot(x - hx, z - hz))); }); PORES.forEach(([px, pz], i) => { if (i) y -= 0.25 * (1 - step(0.07, 0.17, hypot(x - px, z - pz))); }); return y; };
  dead.sheet(230, 80, (u, v) => { const x = -W + 2 * W * u, z = -DEEP * v; return V(x, crest(x, z), z); }, (p) => mixed('#b98558', '#f2d5b0', (p.y - TOP + 0.09) / 0.08), { to: V(0, 1, 0) });
  for (const z of [0, -DEEP]) ink.push(...chain(range(80, (i) => V(-W + (2 * W * i) / 79, TOP - 0.045, z)))); for (const x of [-W, W]) ink.push(...chain([V(x, TOP - 0.045, 0), V(x, TOP - 0.045, -DEEP)]));
  // the kernels of the living cells: in small lots, so that they stay round
  for (let i = 0; i < kernels.length; i += 45) { const b = new Bag(); for (const [x, y, z, w, h] of kernels.slice(i, i + 45)) { const n = 8, P = range(n, (k) => [x + w * cos((k / n) * 2 * PI), y + h * sin((k / n) * 2 * PI), z]).flat(), T = range(n - 2, (k) => [0, k + 1, k + 2]).flat(); b.raw(P, range(n, () => rgb('#5d4bb3').toArray()).flat(), T); } model.add(b.mesh('epi', soft(), { cast: false })); }
  model.add(flesh.mesh('dermis', soft({ roughness: 0.75, clearcoat: 0.1 })), strands.mesh('dermis', soft(), { cast: false }), outer.mesh('epi', soft({ clearcoat: 0 })), cells.mesh('epi', soft(), { cast: false }), young.mesh('basal2', soft(), { cast: false }), dead.mesh('dead', soft({ roughness: 0.6 })), fat.mesh('fat', soft()), lobes.mesh('fat', soft({ roughness: 0.4, clearcoat: 0.4 }), { hull: THIN }));
  for (const [id, l] of [['dermis', lines(ink, stroke(1.25))], ['basal2', lines(fine, stroke(0.8, '#4a4066', 0.0008))], ['epi', lines(pale, stroke(0.7, '#8f7a78', 0.0008))]]) model.add(own(id, l));
}

// ---- the vessels, cut open in front
function vessels(model) {
  const box = new Map(), S = 0.4, key = (x, y) => floor(x / S) * 1000 + floor(y / S); RUNS.forEach(({ P }, r) => P.forEach((p, i) => { if (!i) return; const a = P[i - 1], e = p[3] + 0.16; for (let x = floor((min(a[0], p[0]) - e) / S); x <= floor((max(a[0], p[0]) + e) / S); x++) for (let y = floor((min(a[1], p[1]) - e) / S); y <= floor((max(a[1], p[1]) + e) / S); y++) { const k = x * 1000 + y; if (!box.has(k)) box.set(k, RUNS.map(() => [])); box.get(k)[r].push([a, p]); } }));
  const tell = (x, y, z) => { const b = box.get(key(x, y)); if (!b) return null; let [out, room, best, who, all, high] = [9, 9, 9, 0, 0, 0]; const whole = step(6.25, 6.6, abs(x)); b.forEach((segs, r) => { let [o, w, top] = [9, 9, 0]; for (const [p, q] of segs) { const n = nearest([p, q], x, y, z), d = n.d - n.R; if (d < o) { o = d; top = n.z + (0.3 + 1.2 * whole) * n.R; } if (d + n.wall < w) w = d + n.wall; if (d < best) [best, who] = [d, r]; } if (o < 9) { const k = exp(-16 * o); all += k; high += k * top; out = out > 8 ? o : smin(out, o, 0.1); room = room > 8 ? w : smin(room, w, 0.08); } }); return { out, room, who, cut: z - high / (all || 1) }; };
  const value = (x, y, z) => { const q = tell(x, y, z); return q ? max(q.out, -q.room, q.cut, abs(x) - 7.2) : 0.3; };
  const { pos, tri } = skin(value, [-7.3, 0.55, -0.74], [7.3, 6.17, 0.8], 0.037), sets = VESSELS.map(() => []);
  for (let i = 0; i < tri.length; i += 3) { const c = [0, 1, 2].map((k) => (pos[3 * tri[i] + k] + pos[3 * tri[i + 1] + k] + pos[3 * tri[i + 2] + k]) / 3), q = tell(...c); sets[q?.who ?? 0].push(tri[i], tri[i + 1], tri[i + 2]); }
  const red = '#de4f43', blue = '#4a78dc', violet = '#9a7fe0';
  const base = (x, y, who) => { const id = VESSELS[who][0]; if (id === 'artery') return rgb(red); if (id === 'vein') return rgb(blue); const c = LOOPS[who - 2], left = x < c; return mixed(violet, left ? red : blue, 1 - step(4.85, 5.5, y)); };
  const colour = (x, y, z) => { const q = tell(x, y, z); if (!q) return rgb(red); const c = base(x, y, q.who); if (q.cut > -0.022 || abs(x) > 7.17) return c.lerp(rgb('#ffffff'), 0.66); return q.room < 0.022 ? c.lerp(rgb('#ffffff'), 0.24) : c; };
  const groups = [['artery', [0]], ['vein', [1]], ['caps', [2, 3, 4]]], looks = (x, y, z) => outward(value, [x, y, z], 0.012);
  const mat = soft({ roughness: 0.42, clearcoat: 0.4 });
  for (const [id, of] of groups) { const T = of.flatMap((k) => sets[k]), put = (t, name) => { if (!t.length) return; const m = shape(pos, t, mat, { looks, colour, line: RIM }); model.add(own(name, m)); };
    // the large vessels deep down are not what gets wide
    if (id === 'artery' || id === 'vein') { const up = [], low = []; for (let i = 0; i < T.length; i += 3) (pos[3 * T[i] + 1] > 1.95 ? up : low).push(T[i], T[i + 1], T[i + 2]); put(up, id); put(low, id === 'artery' ? 'mainA' : 'mainV'); } else put(T, id);
    model.add(own(id, inked(creases(pos, T, (x, y, z) => (tell(x, y, z)?.cut ?? 1) + 0.014, { times: 8, least: 14 }), stroke(1.05)))); }
}

// ---- the hair with its tube, oil gland and muscle
const HAIR_AT = (i, b) => { const [hx, hz, k] = HAIRS[i], up = b * 0.6, lean = [[0, 0], [0.42, 0.95], [1.02, 1.78], [1.82, 2.42], [2.72, 2.82]], rise = [[0, 0], [0.1, 1.1], [0.22, 1.9], [0.39, 2.65], [0.6, 3.25]]; return range(5, (j) => V(hx + k * (b ? rise : lean)[j][0], TOP + up + k * (b ? rise : lean)[j][1], hz)); };
function hairs(model) {
  const brown = (s) => mixed('#8a5a24', '#c98e42', 0.25 + s), mat = soft({ roughness: 0.45, clearcoat: 0.4 });
  model.add(both((b) => { // the one in front goes down to its root
    const inside = range(9, (j) => { const y = ROOT[1] + 0.32 + ((TOP - ROOT[1] - 0.32) * j) / 9, p = V(axis(y), y, 0.06); return b ? goes(p, 0, 1) : p; }), line = new THREE.CatmullRomCurve3([...inside, ...HAIR_AT(0, b).map((p) => p.setZ(0.06))], false, 'centripetal'), bag = new Bag(), n = 90, own1 = (u) => (0.165 + 0.13 * exp(-((u / 0.045) ** 2))) * (u < 0.02 ? 0.55 + 0.45 * (u / 0.02) : 1) * (1 - 0.86 * step(0.72, 1, u));
    bag.tube(range(n + 1, (i) => line.getPoint(i / n)), own1, (s) => (s < 0.05 ? rgb('#7b4d1f') : brown(0.35 + 0.4 * sin(40 * s) ** 2 * 0.4)), 14); return bag.mesh('hair', mat, { hull: RIM }); }));
  range(4, (i) => model.add(both((b) => { const line = new THREE.CatmullRomCurve3([HAIR_AT(i + 1, b)[0].clone().add(V(0, -0.3, 0)), ...HAIR_AT(i + 1, b)], false, 'centripetal'), bag = new Bag(); bag.tube(range(29, (j) => line.getPoint(j / 28)), (u) => 0.125 * (1 - 0.86 * step(0.55, 1, u)), (s) => brown(0.4 + 0.3 * s), 10); return bag.mesh(`hair${i + 2}`, mat, { hull: RIM }); })));
  // the tube, cut open in front
  const ys = [ROOT[1] - 0.02, 3.0, 3.12, 3.35, 3.65, 4.0, 4.6, 5.4, 6.2, 7.0, 7.5, TOP + 0.02], pts = ys.map((y, i) => [axis(y), y, 0.02, i === 0 ? 0.1 : i === 1 ? 0.33 : i === 2 ? 0.47 : tubeWide(y) - 0.02, i === 0 ? 0.08 : i === 1 ? 0.13 : 0.12]);
  const tube = vessel(pts, { out: paint('#ecd0a0', { rough: 0.5 }), inside: paint('#c79a78', { rough: 0.8, coat: 0 }), rim: twoSided(paint('#fdf1d8', { rough: 0.6 })), cut: () => 0.1, n: 90, ends: [false, true] }); model.add(own('follicle', tube));
  // the oil gland: a bunch of small sacs that opens into the tube
  const oil = new Bag(), gold = (p) => mixed('#e0a94e', '#f4d488', 0.5 + (p.y - OIL.y) * 1.2); for (const [x, y, z, r] of [[0, 0.02, 0.1, 0.25], [0.26, 0.14, 0.02, 0.19], [0.28, -0.12, 0.05, 0.18], [0.02, 0.24, 0, 0.18], [-0.02, -0.2, 0.05, 0.16], [0.14, 0.02, 0.2, 0.17]]) oil.ball(V(OIL.x + x, OIL.y + y, OIL.z + z), [r, r, r], gold, 14, 9);
  oil.tube(range(9, (i) => V(OIL.x - 0.05 - 0.55 * (i / 8), OIL.y + 0.02 + 0.12 * (i / 8), 0.1)), (u) => 0.13 - 0.03 * u, () => rgb('#eec878'), 12); model.add(own('oil', oil.mesh('oil', mat, { hull: THIN })));
  bends(tube, goes); bends(model.children.at(-1), goes);
  // the muscle: a bundle that gets short and thick
  model.add(both((b) => { const g = new THREE.Group(), to = (p) => (b ? goes(p, 0, 1) : p.clone()), [A, M, C] = MUSCLE.map(to), line = new THREE.CatmullRomCurve3([A, b ? A.clone().lerp(C, 0.5).add(V(0, 0, 0.1)) : M, C], false, 'centripetal'), P = range(33, (i) => line.getPoint(i / 32)), r = (u) => (b ? 0.27 : 0.175) * (0.35 + 0.65 * sin(PI * clamp(u, 0, 1)) ** 0.7), bag = new Bag(); bag.tube(P, r, () => rgb('#c8453d'), 16); g.add(bag.mesh('muscle', soft({ roughness: 0.4, clearcoat: 0.4 }), { hull: RIM }));
    const N = C.clone().sub(A).normalize().cross(V(0, 0, 1)), ink = []; for (const q of [-0.62, -0.22, 0.2, 0.6]) ink.push(...chain(range(17, (i) => { const u = 0.08 + (0.84 * i) / 16; return line.getPoint(u).addScaledVector(N, r(u) * q).add(V(0, 0, r(u) * sqrt(1 - q * q) + 0.004)); }))); g.add(lines(ink, stroke(0.8, '#7c2420', 0.001))); return own('muscle', g); }));
  return tube;
}

// ---- the sweat gland, and the sweat in it
function gland(model) {
  const bag = new Bag(), white = (s, p) => mixed('#b9c6d8', '#f7f9fc', step(-0.55, 0.15, p.z)); bag.tube(range(331, (i) => coilAt(i / 330)), (u) => 0.128 * (u < 0.006 ? 0.6 : 1), white, 12); model.add(bag.mesh('gland', soft({ roughness: 0.35, clearcoat: 0.5 }), { hull: RIM }));
  const pts = range(29, (i) => { const p = ductLine.getPoint(i / 28); return [p.x, p.y, p.z, 0.128 + (DUCT_OUT - 0.128) * step(0, 0.2, i / 28), DUCT_WALL]; });
  const duct = vessel(pts, { out: paint('#e8edf5', { rough: 0.35, coat: 0.4 }), inside: paint('#aebccf', { rough: 0.7, coat: 0 }), rim: twoSided(paint('#ffffff', { rough: 0.5 })), cut: (s, p) => (s < 0.1 ? null : p.z + 0.05), n: 110, ends: [false, true] }); model.add(own('gland', duct));
  // the sweat: a blue thread that grows up the duct, piece by piece
  const sky = paint('#4f9be8', { rough: 0.15, coat: 0.8 }), N = 22; return range(N, (i) => { const [a, b] = [0.13 + (0.87 * i) / N, 0.13 + (0.87 * (i + 1.04)) / N], t = thread({ pos: [], nor: [], tri: [] }, range(5, (k) => ductLine.getPoint(min(1, a + ((b - a) * k) / 4))), 0.115, 8), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3)); g.setIndex(t.tri); const m = own('sweat', new THREE.Mesh(g, sky)); m.castShadow = false; m.receiveShadow = true; model.add(m); return m; });
}

// ---- the touch sensor: layers like an onion's, cut open, and the nerve that leads down from it
function touch(model) {
  const bag = new Bag(), [rx, ry] = [0.72, 0.5], K = 6, green = '#3fa37f'; bag.sheet(40, 10, (u, v) => { const a = u * 2 * PI, f = (v * PI) / 2; return V(TOUCH.x + rx * cos(a) * cos(f), TOUCH.y + ry * sin(a) * cos(f), 0.1 - 0.5 * sin(f)); }, () => rgb(green), V(TOUCH.x, TOUCH.y, 0));
  range(K, (k) => { const a0 = 1 - k / (K + 0.6), a1 = 1 - (k + 1) / (K + 0.6); bag.sheet(40, 3, (u, v) => { const a = u * 2 * PI, r = a0 + (a1 - a0) * v; return V(TOUCH.x + rx * r * cos(a), TOUCH.y + ry * r * sin(a), 0.1 - 0.035 * k - 0.03 * (v > 0.8 ? 1 : 0)); }, () => rgb(k % 2 ? '#f2faf4' : '#8fd3b6'), { to: V(0, 0, 1) }); });
  const e = 1 - K / (K + 0.6); bag.ball(V(TOUCH.x, TOUCH.y, -0.1), [rx * e * 2.2, ry * e * 1.7, 0.16], () => rgb('#2c8263'), 18, 12); model.add(bag.mesh('touch', soft({ roughness: 0.45 }), { hull: RIM }));
  const ink = []; range(K, (k) => ink.push(...chain(range(48, (i) => { const a = (i / 48) * 2 * PI, r = 1 - k / (K + 0.6); return V(TOUCH.x + rx * r * cos(a), TOUCH.y + ry * r * sin(a), 0.11 - 0.035 * max(0, k - 1)); }), true))); model.add(own('touch', lines(ink, stroke(0.8, '#245c48', 0.001))));
  const nerve = new Bag(), up = curve([[0.78, -0.02, 0.12], [0.7, 0.6, 0.16], [0.82, 1.3, 0.16], [0.75, 2.0, 0.14], [0.75, 2.3, 0.14], [0.75, 2.62, 0.02]]); nerve.tube(range(41, (i) => up.getPoint(i / 40)), (u) => 0.12 - 0.05 * u, () => rgb(green), 12); model.add(nerve.mesh('nerve', soft({ roughness: 0.4 }), { hull: THIN }));
}

// ---- in two places one follows the cells on their way up: each takes the place, and the shape, of the one above it
const MOVERS = [0.075, 2.775];
const PLACES = (x) => { const y0 = under(x) + 0.02, H = LIVE - y0, v = [[0.0, 0.17, 0.36], [0.18, 0.4, 0.54], [0.41, 0.6, 0.62], [0.61, 0.75, 0.7], [0.76, 0.88, 0.78], [0.89, 0.99, 0.84]]; return [...v.map(([a, b, w]) => [y0 + ((a + b) / 2) * H, w, (b - a) * H * 0.9]), [LIVE + 0.12, 0.95, 0.18]]; };
function movers(model) {
  const out = [];
  MOVERS.forEach((x, c) => { const P = PLACES(x), n = c + 1, ids = [`new${n}`, `mid${n}`, `mid${n}`, `high${n}`, `high${n}`, `high${n}`]; ids.forEach((id, k) => {
    const n = 16, round1 = ([y, w, h], q, r, z) => range(n, (i) => { const a = (i / n) * 2 * PI; return V(x + (w / 2) * q * r * pow(cos(a), 0.72), y + (h / 2) * q * r * pow(sin(a), 0.72), z); });
    const form = (p, tiny) => { const b = new Bag(), q = tiny ? 0.3 : 1, rings = [[0, 0.06], [0.8, 0.045], [1, 0.008]].map(([r, z]) => round1(p, q, r, z)); b.sheet(n, 2, (u, v) => rings[round(v * 2)][round(u * n) % n], () => rgb(CELL[k]), { to: V(0, 0, 1) }); if (k < 4) { const c = range(8, (i) => { const a = (i / 8) * 2 * PI; return [x + p[1] * 0.2 * q * cos(a), p[0] + p[2] * 0.2 * q * sin(a), 0.068]; }); b.raw(c.flat(), range(8, () => rgb('#5d4bb3').toArray()).flat(), range(6, (i) => [0, i + 1, i + 2]).flat()); } return { m: b.mesh(id, soft(), { cast: false }), l: chain(rings[2], true) }; };
    const { m: A, l: l0 } = form(P[k], k === 0), { m: B, l: l1 } = form(P[k + 1]), from = A.geometry.attributes.position.array.slice(), to = B.geometry.attributes.position.array, line = own(id, lines([...l0], stroke(k ? 0.75 : 0.8, k ? '#8f7a78' : '#4a4066', 0.0008))); model.add(A, line); out.push((s) => { const p = A.geometry.attributes.position.array; for (let i = 0; i < p.length; i++) p[i] = from[i] + (to[i] - from[i]) * s; line.userData.set(l0.map((v, i) => v + (l1[i] - v) * s)); A.visible = line.visible = k > 0 || s > 0.02; }); }); });
  // which way they go
  const up = own('new1', bent([V(1.02, 6.15, 0.3), V(1.02, 6.6, 0.3), V(1.02, 7.3, 0.3)], paint('#7a63d6', { rough: 0.5 }), { r: 0.075, head: 0.19, long: 0.36 })); up.traverse((o) => { o.castShadow = o.receiveShadow = false; }); model.add(up); out.push((s) => { up.visible = s > 0.02; up.position.y = -0.35 * (1 - s); });
  // old scales that come off
  const FLAKES = [[MOVERS[0], 0.05, 0.45, 1, -0.35], [MOVERS[1], 0.05, 0.45, 2, 0.4], [-2.4, -0.9, 0.36, 1, 0.3], [1.5, -1.9, 0.36, 1, 0.35], [4.3, -1.1, 0.38, 2, -0.3], [-4.9, -1.7, 0.36, 1, -0.3], [3.9, -3.3, 0.34, 2, 0.4], [-2.2, -3.2, 0.36, 1, -0.3], [-6.0, -0.5, 0.34, 1, 0.3], [6.0, -0.6, 0.34, 2, 0.3]];
  FLAKES.forEach(([x, z, wide, n, tilt], i) => { const r = 0.68 * wide, b = new Bag(); for (const side of [1, -1]) b.sheet(12, 3, (u, v) => { const a = u * 2 * PI, k = v * (1 + 0.14 * sin(3 * a + i) + 0.07 * sin(5 * a)), d = [r * k * cos(a), r * 0.8 * k * sin(a)]; return V(d[0], 0.32 * d[0] ** 2 / r + 0.1 * d[1] * d[1] / r + side * 0.035 * (1 - v ** 4), d[1]); }, () => rgb('#dfb47e'), { to: V(0, side, 0) }); const m = b.mesh(`flake${n}`, soft({ roughness: 0.6 }), { hull: RIM }); model.add(m); out.push((s) => { const q = clamp(s * 1.25 - 0.25 * ((i * 0.37) % 1)); m.visible = s > 0.02; m.position.set(x + 0.55 * tilt * 2 * q, TOP + 0.03 + (0.75 + 0.5 * ((i * 0.61) % 1)) * q, z + 0.12); m.rotation.set(0.5 * q, 0, tilt * 1.6 * q); }); });
  return out;
}

export function make() {
  const model = new THREE.Group(), body = new THREE.Group(); block(body); vessels(body); touch(body); bends(body, goes); model.add(body);
  hairs(model); const sweat = gland(model), rising = movers(model);
  // ---- blood cells: small discs with a dip on both faces. Each goes through one of the three loops
  const disc = new THREE.LatheGeometry([[0, 0.02], [0.08, 0.045], [0.122, 0.02], [0.122, -0.02], [0.08, -0.045], [0, -0.03]].map(([x, y]) => new THREE.Vector2(max(x, 1e-4), -y)), 10).rotateX(PI / 2 - 0.25), reds = paint('#b81f1a', { rough: 0.4, coat: 0.4 }), blues = paint('#24449f', { rough: 0.4, coat: 0.4 });
  const bead = (id, mat) => { const m = own(id, new THREE.Mesh(disc, mat)); m.add(new THREE.Mesh(disc, HAIR)); m.castShadow = false; m.receiveShadow = true; model.add(m); return m; };
  const way = LOOPS.map((x) => { const l = loopAt(x), before = RED.filter((p) => p[0] < x - 0.45), after = [...BLUE].reverse().filter((p) => p[0] > x + 0.5); return curve([...before, ...l, ...after].map((p) => [p[0], p[1], p[2]])); }), half = LOOPS.map((x, i) => { const c = way[i]; let best = 0, y = 0; range(400, (k) => { const p = c.getPointAt(k / 400); if (p.y > y) [y, best] = [p.y, k / 400]; }); return best; });
  const lane = (c, s, off, a) => { const p = c.getPointAt(s), T = c.getTangentAt(s), N = V(-T.y, T.x, 0).normalize(), q = min(...RUNS.slice(0, 2).map(({ P }) => { const o = nearest(P, p.x, p.y, p.z); return o.d < 0.05 ? -o.R : 0; })), R = -q; p.addScaledVector(N, off * max(0, R - 0.22) * (1 + 2.2 * HOT * max(0, a) * share(p.x, p.y))); p.z += 0.03; return p; };
  const blood = [], N1 = 11, N2 = 24; range(N1, (i) => blood.push({ i, s0: (i + 0.5) / N1, k: i % 3, off: [0, 0.5, -0.5][i % 3], id: 'cells' })); range(N2, (i) => blood.push({ i, s0: (i + 0.3) / N2, k: (i + 1) % 3, off: [-0.95, 0.9, 0.1, -0.4, 0.55][i % 5], id: 'more' })); for (const b of blood) { b.red = bead(b.id, reds); b.blue = bead(b.id, blues); }
  const flown = (t) => 0.3 * step(0, 1, t) + 0.36 * step(1, 2, t) + 0.16 * step(2, 3, t) + 0.16 * step(3, 4, t) + 0.12 * step(4.15, 5, t) + 0.3 * step(5.4, 6, t); // how far the blood has gone on its way
  const STAY = [2, 4, 6]; // these few still go round in the cold, a little smaller, to fit the narrow vessels
  // ---- heat, drops and vapour
  const hot = paint('#ee7340', { rough: 0.5, coat: 0.3 }), heats = LOOPS.map((x, i) => { const y0 = i === 1 ? 5.75 : 5.6, L = i === 1 ? 4.5 : 4.1, m = bent(range(9, (k) => V(x + 0.16 * sin((k / 8) * 2.2 * PI), y0 + (L * k) / 8, 0.55)), hot, { r: 0.14, head: 0.36, long: 0.6 }); m.traverse((o) => { o.castShadow = o.receiveShadow = false; }); model.add(own(`heat${i + 1}`, m)); return m; });
  const lost = [[0.35, -2.1], [3.85, -1.5]].map(([x, z], i) => { const m = bent(range(7, (k) => V(x + 0.1 * sin((k / 6) * 2 * PI), TOP + 0.35 + (1.75 * k) / 6, z)), hot, { r: 0.1, head: 0.26, long: 0.44 }); m.traverse((o) => { o.castShadow = o.receiveShadow = false; }); model.add(own(`mist${i + 2}a`, m)); return m; }); // drying takes heat along
  const water = paint('#63acf0', { rough: 0.08, coat: 1 }), dome = new THREE.LatheGeometry(range(13, (i) => { const a = (i / 12) * (PI / 2); return new THREE.Vector2(max(1e-4, 0.52 * sin(a) + 0.05 * sin(2 * a)), 0.5 * cos(a)); }).reverse(), 26), drops = PORES.map(([x, z], i) => { const m = solid(dome, water, { line: RIM, crease: 3 }); m.position.set(x, TOP - 0.12, z + (i ? 0 : 0.02)); model.add(own(`drop${i + 1}`, m)); return m; });
  const vapour = paint('#a9d3f7', { rough: 0.3, coat: 0.5 }), mist = PORES.flatMap(([x, z], i) => range(4, (k) => { const m = solid(new THREE.SphereGeometry(1, 16, 10), vapour, { line: THIN, crease: 3, cast: false }); m.receiveShadow = false; model.add(own(`mist${i + 1}${k % 2 ? 'b' : 'a'}`, m)); return { m, x, z, k, i }; }));

  const LOWEST = CELLS.filter(([x]) => x > -6.2 && x < -5).sort((a, b) => a[1] - b[1])[0]; // a young cell far from the vessels
  const FREE = gap(5.75, 6.4, 6.2, 7.2);
  model.position.y = LOW; const also = { value: 0 }, at = (x, y, z) => V(x, y + LOW, z);
  const state = (t) => ({ a: step(0.05, 0.6, t) - 1.4 * step(4.05, 4.6, t) + 0.4 * step(5.02, 5.4, t), b: step(4.2, 4.85, t) - step(5.02, 5.4, t) });
  const here = (x, y, z, t) => { const { a, b } = state(t); return goes(V(x, y, z), a, b).add(V(0, LOW, 0)); };
  return {
    model, steps: 6, squeeze, also, floor: LOW - 0.02, times: [3000, 2600, 2800, 2600, 2800, 3600], lit: { artery: 0.12, vein: 0.12, lumA: 0.12, lumV: 0.12, muscle: 0.12, hair: 0.1, hair2: 0.1, hair3: 0.1, hair4: 0.1, hair5: 0.1, follicle: 0.06, oil: 0.1, sweat: 0.1, sweat0: 0.1, drop1: 0.1, drop2: 0.1, drop3: 0.1, drop4: 0.1, ...Object.fromEntries(mist.map(({ i, k }) => [`mist${i + 1}${k % 2 ? 'b' : 'a'}`, 0.1])), ...Object.fromEntries([1, 2].flatMap((n) => ['new', 'mid', 'high', 'flake'].map((k) => [k + n, k === 'flake' ? 0.12 : 0.2]))), heat1: 0.15, heat2: 0.15, heat3: 0.15, cells: 0.05, more: 0.05 },
    view: { yaw: -0.42, pitch: 0.32, dist: 31, look: V(0, 0.85, -1.2), reach: 8.6 },
    simplified: 'Not to scale. The outer layer, tubes, blood cells and sweat are far too big. The dermis is hollowed out in front to show what lies in it. Three loops stand for a fine net, and much is left out. Red stands for fresh blood and blue for used blood, not for hot and cold. Real blood is always red, and real vapour can’t be seen.',
    pose(t) {
      const { a, b } = state(t); squeeze.value = a; also.value = b;
      const flow = flown(t), surge = 1.0 * (1 - step(0.12, 1, t));
      for (const { i, s0, k, off, id, red, blue } of blood) { const more = id === 'more', s = more ? ((s0 + flow) % 1) - surge : (s0 + flow) % 1, there = s > 0.015 && s < 0.985 && (more ? t > 0.1 && t < 4.08 + 0.4 * ((i * 0.618) % 1) : STAY.includes(i) || t < 4.08 + 0.4 * ((i * 0.618) % 1) || t > 5.35), p = lane(way[k], clamp(s), off * (1 - b), a); for (const m of [red, blue]) { m.position.copy(p); m.scale.setScalar(1 - 0.28 * b * step(1.7, 2.4, p.y)); } red.visible = there && s < half[k]; blue.visible = there && s >= half[k]; }
      heats.forEach((m, i) => { const s = step(1.05 + 0.08 * i, 1.7 + 0.08 * i, t); m.visible = t > 1.05 && t < 2.08; m.position.y = -1.3 * (1 - s); });
      const up = step(2.08, 2.62, t) * sweat.length; sweat.forEach((m, i) => { m.visible = i < up - 0.01 && t > 2.08 && t < 4.15; });
      drops.forEach((m, i) => { const s = step(2.55 + 0.06 * i, 2.97, t), dry = step(3.1, 3.95, t); m.visible = s > 0.01 && t < 4.15; const k = t < 2 ? 1 : max(0.02, s); m.scale.set(k * (1 - 0.32 * dry), k * (1 - 0.55 * dry), k * (1 - 0.32 * dry)); });
      for (const { m, x, z, k, i } of mist) { const s = step(3.08 + 0.1 * (3 - k), 3.98, t); m.visible = s > 0.02 && t < 4.15; m.position.set(x + 0.22 * sin(2.1 * k + i), TOP + 0.35 + s * (0.42 + 0.5 * k), z); m.scale.setScalar((0.17 - 0.022 * k) * (t < 3 ? 1 : min(1, 0.3 + s))); }
      lost.forEach((m, i) => { const s = step(3.12 + 0.1 * i, 3.85 + 0.1 * i, t); m.visible = s > 0.02 && t < 4.12; m.position.y = -0.7 * (1 - s); });
      const s = step(5.4, 5.98, t); rising.forEach((f) => f(s));
    },
    small: {
      drop1: { at: at(PORE[0], TOP + 0.25, 0.4), room: 0.4, during: [[2.7, 4.1]], beside: [110, -90], wide: [[2.9, 4.1]] },
      caps: { at: (t) => here(LOOPS[2], 5.86, 0.05, t), room: 0.25, beside: [120, -205], whole: [[0.95, 2.05]] }, touch: { at: at(TOUCH.x + 0.45, TOUCH.y - 0.12, 0.08), room: 0.3, beside: [-60, 190], wide: [[0, 0.05]] },
      oil: { at: (t) => here(OIL.x + 0.12, OIL.y + 0.05, 0.36, t), room: 0.3, beside: [-240, -170], wide: true }, dead: { at: at(-1.0, TOP, -0.7), room: 0.6, beside: [40, -150], whole: [[5.95, 6]] }, basal2: { at: at(LOWEST[0], LOWEST[1], 0.06), room: 0.2, beside: [-150, -60], whole: [[5.95, 6]] },
      cells: { at: (t) => { const s = (6.5 / N1 + flown(t)) % 1; return lane(way[0], clamp(s), 0, 0).add(V(0, LOW, 0.05)); }, room: 0.2 },
    },
    names(t) {
      const hair = HAIR_AT(0, 0)[2].lerp(HAIR_AT(0, 1)[2], state(t).b);
      return [
        { id: 'fat', at: at(5.0, 0.36, 0.24), dx: 150, dy: 45, near: 13 },
        { id: 'dermis', at: at(-6.2, 4.6, 0.01), dx: -120, dy: -10, near: 15 },
        { id: 'epi', at: at(...FREE, 0.02), dx: 120, dy: -30, near: 12 },
        { id: 'hair', at: hair.setZ(0.18).add(V(0, LOW, 0)), dx: t > 4.5 && t < 5.2 ? -65 : -15, dy: t > 4.5 && t < 5.2 ? -8 : -70, near: 14 },
        { id: 'muscle', at: here(-3.72, 4.32, 0.24, t), dx: -260, dy: 30, near: 11 },
        { id: 'artery', at: at(-4.9, 1.12, -0.3), dx: -150, dy: 20, near: 12 },
        { id: 'vein', at: at(VX, 3.0, -0.18), dx: 290, dy: 40, near: 12 },
        { id: 'gland', at: at(5.72, 3.2, 0.2), dx: 130, dy: 10, near: 12 },
      ];
    },
  };
}
