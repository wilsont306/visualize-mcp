// An ear cut open from the front: its outer ear is whole, the block of flesh and bone behind it is cut in the plane z = 0 and the half with
// z below 0 is there. In it the canal, the eardrum, three small bones in their room full of air. To the right the inner ear, bone taken off its
// front, so that one looks into the wound tube. Under it the same tube once more, rolled out and cut along its length.
// Its moments are the steps of the picture: 0 rest, 1 pushes of air are in the canal, 2 the first has pushed everything in and the round window out,
// 3 all has swung back, 4 a high note shakes the strip near its start, 5 a low one near its far end, 6 signals run along the nerve.
import { THREE, V, paint } from './kit/kit.js';
import { smax, smin, step, clamp } from './kit/field.js';
import { lines, stroke, chain, bent, RIM, THIN, HAIR } from './kit/parts.js';
import { skin, outward, shape, sliced, edges, creases, inked, tubes, thread, threads } from './kit/solids.js';
const { PI, sin, cos, hypot, atan2, max, min, abs, exp, sqrt, asin } = Math;
const rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t)), range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
let seed = 7; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const bump = (x, at, w) => exp(-(((x - at) / w) ** 2));
const curve = (P, closed = false) => new THREE.CatmullRomCurve3(P.map((p) => V(p[0], p[1], p[2] ?? 0)), closed, 'centripetal');
const smooth = (P, n) => curve(P, true).getPoints(n).slice(0, n).map((p) => [p.x, p.y]);

// ---- paints
const soft = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5, ...o }), dull = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.78, envMapIntensity: 0.5, ...o });
const SKIN = soft(), MATT = soft({ roughness: 0.8, clearcoat: 0 }), IVORY = soft({ roughness: 0.4, clearcoat: 0.45 });
const as = (id, ...things) => things.map((o) => { o.userData.id = id; return o; });

// ---- ways to tell a solid: how far a point is from its skin, less than 0 inside
/** From a closed line in the plane. */
function flatTo(line) {
  const n = line.length, S = line.map(([ax, ay], i) => { const [bx, by] = line[(i + 1) % n], ex = bx - ax, ey = by - ay; return [ax, ay, ex, ey, ex * ex + ey * ey, by]; });
  return (x, y) => { let best = 1e9, inside = false; for (const [ax, ay, ex, ey, l, by] of S) { const wx = x - ax, wy = y - ay, u = clamp((wx * ex + wy * ey) / l), d = (wx - u * ex) ** 2 + (wy - u * ey) ** 2; if (d < best) best = d; if (ay > y !== by > y && x < (ex * wy) / ey + ax) inside = !inside; } return inside ? -sqrt(best) : sqrt(best); };
}
/** The same, kept for a grid of places, for it is asked very often. */
function kept(f, [x0, x1], [y0, y1], h = 0.04) { const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, a = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) a[i + nx * j] = f(x0 + i * h, y0 + j * h); return (x, y) => { const u = clamp((x - x0) / h, 0, nx - 1.001), v = clamp((y - y0) / h, 0, ny - 1.001), i = u | 0, j = v | 0, s = u - i, t = v - j, o = i + nx * j; return (a[o] * (1 - s) + a[o + 1] * s) * (1 - t) + (a[o + nx] * (1 - s) + a[o + nx + 1] * s) * t; }; }
/** A flat outline with a depth, its far edges rounded. */
const deep = (d, z, depth, r) => { const a = d + r, b = -z - depth + r; return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - r; };
const egg = (x, y, z, [cx, cy, cz], [a, b, c]) => { const k = hypot((x - cx) / a, (y - cy) / b, (z - cz) / c), l = hypot((x - cx) / a / a, (y - cy) / b / b, (z - cz) / c / c); return l < 1e-6 ? -min(a, b, c) : (k * (k - 1)) / l; };

// ---- the eardrum: a shallow cone that slants. Its rim is round DRUM, its tip looks into the middle ear
const LEAN = 0.44, DRUM = V(-1.6, -0.35, 0), R = 1.4, UP = V(-sin(LEAN), cos(LEAN), 0), IN = V(cos(LEAN), sin(LEAN), 0), DEEP = 0.44;
const before = (x, y) => (x - DRUM.x) * IN.x + (y - DRUM.y) * IN.y; // less than 0 on the side of the canal
const drumAt = (r, a, off = 0) => DRUM.clone().addScaledVector(UP, R * r * cos(a)).add(V(0, 0, -R * r * sin(a))).addScaledVector(IN, DEEP * (1 - (r * r) / (0.12 + 0.88 * r)) + off);
const TIP = drumAt(0, 0);

// ---- how the chain moves: hammer and anvil turn together round an axis through their heads, the stirrup goes in and out
const HINGE = V(-0.9, 1.85, 0), SWING = 0.2, HEAD = V(0.36, 0.33, 0.07);
const turned = (p, w) => V(-w * (p.y - HINGE.y), w * (p.x - HINGE.x), 0); // how far a point goes when they turn by w
const FOOT = turned(HEAD, SWING).x;

// ---- the canal, the room of the bones, the tube to the throat, the two windows
const CANAL = tubes([[[-4.5, 0.0, -0.1, 0.4], [-4.2, 0.03, -0.06, 0.5], [-3.6, 0.1, 0, 0.64], [-3, 0.06, 0, 0.66], [-2.35, -0.12, 0, 0.92], [-1.75, -0.3, 0, 1.33]]], 0.05);
const ROOM = kept(flatTo(smooth([[-2.33, 0.95], [-2.4, 1.4], [-2.4, 1.95], [-2.1, 2.55], [-1.35, 2.86], [-0.2, 2.86], [0.75, 2.66], [1.35, 2.2], [1.57, 1.5], [1.6, 0.85], [1.57, -0.15], [1.36, -0.5], [1.46, -0.7], [1.62, -0.82], [1.62, -1.78], [1.45, -2.05], [0.95, -2.25], [0.1, -2.25], [-0.6, -2.1], [-1.1, -1.72], [-1.75, -1.0]], 130)), [-3, 2.2], [-2.8, 3.2]);
const PIPE = tubes([[[0.45, -1.85, 0, 0.4], [1.0, -2.4, 0, 0.27], [1.45, -3.0, 0, 0.27], [1.95, -4.3, 0, 0.34]]], 0.05);
const OVAL = V(1.72, 0.33, 0), ROUND = V(1.74, -1.36, 0), RR = 0.54, TILT = 0.62, LONG = V(0, cos(TILT), sin(TILT)), WIDE = V(0, -sin(TILT), cos(TILT)); // the stirrup is turned a little, so that both its bows show
const ovalD = (y, z, more = 0) => { const a = (y - OVAL.y) * LONG.y + (z - OVAL.z) * LONG.z, b = (y - OVAL.y) * WIDE.y + (z - OVAL.z) * WIDE.z, p = 0.6 + more, q = 0.36 + more, k = hypot(a / p, b / q), l = hypot(a / p / p, b / q / q); return l < 1e-6 ? -q : (k * (k - 1)) / l; };
const canalIn = (x, y, z) => max(CANAL(x, y, z), before(x, y) - 0.02), roomIn = (x, y, z) => smax(deep(ROOM(x, y), z, 1.5, 0.6), -before(x, y) - 0.02, 0.03), ovalIn = (x, y, z) => max(ovalD(y, z), 1.3 - x, x - 2.4), roundIn = (x, y, z) => max(hypot(y - ROUND.y, z) - RR, 1.3 - x, x - 2.4);
const holes = (x, y, z) => min(x < -0.7 ? canalIn(x, y, z) : 9, x > -3 ? smin(roomIn(x, y, z), PIPE(x, y, z), 0.12) : 9, x > 1 ? min(ovalIn(x, y, z), roundIn(x, y, z)) : 9);
const BLOCK = kept(flatTo(smooth([[-4.42, 3.0], [-4.1, 3.5], [-3.4, 3.62], [-2.55, 3.5], [-1.5, 3.62], [-0.2, 3.8], [0.9, 3.7], [1.6, 3.35], [1.92, 2.7], [1.96, 1.6], [1.96, 0.2], [1.96, -1.2], [2.0, -2.1], [2.2, -2.75], [2.38, -3.2], [2.22, -3.55], [1.55, -3.55], [0.4, -3.4], [-0.9, -3.25], [-2.1, -3.15], [-3.2, -3.2], [-4.05, -3.05], [-4.4, -2.5], [-4.42, 0]], 170)), [-5.6, 3], [-4.2, 4.3]);
const SEAM = (x, y) => x + 2.72 - 0.1 * sin(1.7 * y) - 0.05 * cos(4 * y); // flesh to its left, bone to its right
const block = (x, y, z) => deep(BLOCK(x, y), z, 2.35, 0.5);

// ---- the outer ear, in places of its own: u to its front, v up, w out of it
const EAR = V(-4.95, 0.05, 0.05), PHI = 0.86, eu = V(sin(PHI), 0, cos(PHI)), ew = V(-cos(PHI), 0, sin(PHI));
const inEar = (x, y, z) => { const a = x - EAR.x, c = z - EAR.z; return [a * eu.x + c * eu.z, y - EAR.y, a * ew.x + c * ew.z]; }, fromEar = (u, v, w) => EAR.clone().addScaledVector(eu, u).addScaledVector(ew, w).add(V(0, v, 0));
const RIMLINE = kept(flatTo(smooth([[0.82, 0.9], [0.84, 1.75], [0.45, 2.6], [-0.4, 3.05], [-1.3, 2.88], [-2.0, 2.25], [-2.28, 1.25], [-2.15, 0.15], [-1.85, -0.85], [-1.5, -1.7], [-1.15, -2.4], [-0.6, -2.85], [0.05, -2.72], [0.45, -2.15], [0.68, -1.4], [0.85, -0.6], [0.88, 0.2]], 110)), [-3, 1.6], [-3.6, 3.7]);
const HELIX = tubes([[[-0.55, 0.2, -0.3, 0.1], [-0.15, 0.48, -0.08, 0.14], [0.35, 0.85, 0.16, 0.17], [0.66, 1.4, 0.28, 0.19], [0.6, 2.0, 0.34, 0.21], [0.2, 2.6, 0.38, 0.23], [-0.45, 2.85, 0.4, 0.24], [-1.2, 2.68, 0.42, 0.24], [-1.82, 2.08, 0.44, 0.24], [-2.06, 1.2, 0.44, 0.23], [-1.95, 0.2, 0.4, 0.2], [-1.66, -0.75, 0.32, 0.16], [-1.38, -1.5, 0.22, 0.11], [-1.2, -2.0, 0.14, 0.05]]], 0.05);
const ANTI = tubes([[[-0.62, -1.32, 0.2, 0.16], [-0.98, -1.0, 0.26, 0.18], [-1.24, -0.35, 0.33, 0.21], [-1.3, 0.45, 0.35, 0.23], [-1.12, 1.15, 0.33, 0.23], [-1.05, 1.7, 0.27, 0.18], [-0.8, 2.25, 0.16, 0.1]], [[-1.12, 1.1, 0.33, 0.21], [-0.62, 1.42, 0.27, 0.17], [0.0, 1.52, 0.18, 0.13], [0.4, 1.5, 0.1, 0.08]]], 0.14);
const bowl = (u, v) => step(1.12, 0.45, hypot((u + 0.18) / 1.02, (v + 0.08) / 1.28));
const auricle = (u, v, w) => {
  if (abs(w) > 1.7) return abs(w) - 1.2; const e = RIMLINE(u, v); if (e > 0.9) return e - 0.3;
  const lobe = step(-1.7, -2.3, v), mid = 0.03 - 0.66 * bowl(u, v) + 0.1 * lobe - 0.08 * bump(hypot((u + 0.45) / 0.55, (v - 1.95) / 0.4), 0, 0.8), h = 0.15 + 0.07 * lobe;
  let d = smax(abs(w - mid) * 0.8 - h, e + 0.02, 0.22); d = smin(d, HELIX(u, v, w), 0.07); d = smin(d, ANTI(u, v, w), 0.13);
  d = smin(d, egg(u, v, w, [0.66, -0.1, 0.16], [0.22, 0.4, 0.26]), 0.16); return smin(d, egg(u, v, w, [-0.42, -1.28, 0.16], [0.36, 0.2, 0.2]), 0.16);
};
const outer = (x, y, z) => (x > -3 ? 9 : auricle(...inEar(x, y, z)));

// ---- the three small bones
const hammer = (() => { const t = tubes([[[TIP.x + 0.03, TIP.y - 0.02, 0.06, 0.1], [-1.43, 0.16, 0.06, 0.105], [-1.7, 0.6, 0.06, 0.13], [-1.79, 0.88, 0.06, 0.17], [-1.74, 1.2, 0.05, 0.17], [-1.6, 1.52, 0.05, 0.22]], [[-1.76, 0.85, 0.06, 0.13], [-1.98, 0.82, 0.05, 0.06]], [[-1.72, 1.2, 0.06, 0.09], [-1.66, 1.1, 0.42, 0.04]]], 0.14); return (x, y, z) => smin(t(x, y, z), egg(x, y, z, [-1.44, 1.95, 0.04], [0.43, 0.5, 0.42]), 0.26); })();
const anvil = (() => { const t = tubes([[[-0.55, 1.95, 0, 0.3], [-0.05, 2.02, -0.25, 0.22], [0.42, 2.06, -0.55, 0.11], [0.62, 2.05, -0.7, 0.07]], [[-0.55, 1.75, 0, 0.3], [-0.32, 1.25, 0.05, 0.18], [-0.2, 0.8, 0.07, 0.125], [-0.1, 0.48, 0.07, 0.11], [0.03, 0.34, 0.07, 0.1], [0.14, 0.33, 0.07, 0.1]]], 0.2); return (x, y, z) => smax(smin(smin(t(x, y, z), egg(x, y, z, [-0.72, 1.92, 0.02], [0.42, 0.44, 0.36]), 0.2), egg(x, y, z, [0.17, 0.33, 0.07], [0.09, 0.14, 0.14]), 0.05), 0.035 - hammer(x, y, z), 0.05); })();
const bowAt = (x, q) => [x, OVAL.y + q * LONG.y, 0.07 * step(1.3, 0.5, x) + q * LONG.z];
const stirrup = (() => { const t = tubes([[[0.36, 0.33, 0.07, 0.13], [0.55, 0.33, 0.07, 0.1]], [[...bowAt(0.5, 0), 0.1], [...bowAt(0.72, 0.18), 0.1], [...bowAt(1.05, 0.4), 0.1], [...bowAt(1.45, 0.48), 0.1], [...bowAt(1.69, 0.47), 0.11]], [[...bowAt(0.5, 0), 0.1], [...bowAt(0.72, -0.2), 0.1], [...bowAt(1.05, -0.43), 0.105], [...bowAt(1.45, -0.51), 0.105], [...bowAt(1.69, -0.49), 0.11]]], 0.09);
  return (x, y, z) => smin(smax(t(x, y, z), 0.29 - x, 0.05), smax(ovalD(y, z, -0.015), abs(x - 1.72) - 0.06, 0.05), 0.07); })();

// ---- the snail: a tube wound two and a half times, each turn nearer to us and thinner. q counts the turns
const SNAIL = V(5.2, 0, 0), TURNS = 2.5, FROM = (215 * PI) / 180;
const spin = (q) => FROM + 2 * PI * q, wide = (q) => 2.25 - 0.87 * q + 0.088 * q * q, bore = (q) => 0.42 - 0.1 * q + 0.012 * q * q, lip = (q) => 0.42 * q, WALL = 0.125;
const inSnail = (q, r, z) => { const a = spin(q); return V(SNAIL.x + (wide(q) + r) * cos(a), SNAIL.y + (wide(q) + r) * sin(a), lip(q) + z); };
// the strip: from the wall between the windows into the snail. First it stands upright, then it lies flat. s goes along it from 0 to 1
const START = [[1.95, -0.66, -0.16], [2.35, -0.78, -0.16], [2.85, -0.95, -0.17]].map((p) => V(...p));
const TRACK = (() => { const P = [...START, ...range(121, (i) => inSnail(0.02 + (2.36 * i) / 120, 0.05, -0.17))], c = new THREE.CatmullRomCurve3(P, false, 'centripetal'); c.arcLengthDivisions = 900; return c; })();
const LENGTH = TRACK.getLength();
const track = (s) => { const p = TRACK.getPointAt(clamp(s)), T = TRACK.getTangentAt(clamp(s)), a = V(p.x - SNAIL.x, p.y - SNAIL.y, 0).normalize(), k = step(1.0, 2.9, s * LENGTH), up = V(0, 0, 1), side = V(T.y, -T.x, 0).normalize(), w = up.multiplyScalar(1 - k).addScaledVector(side.dot(a) < 0 ? side.negate() : side, k).normalize(), n = w.clone().cross(T).normalize(); if (n.z < 0 || (k < 0.5 && n.y < 0)) n.negate(); return { p, T, w, n }; };
const broad = (s) => 0.08 + 0.045 * s;

// ---- the strip's shakes. high and low: where along it, and how long the wave is
const HIGH = { at: 0.2, spread: 0.075, long: 0.25 }, LOW = { at: 0.8, spread: 0.1, long: 0.32 }, GIVE = { at: 0.055, spread: 0.04 };
const swell = (N, s) => exp(-(((s - N.at) / (N.spread * (s > N.at ? 0.8 : 1.25))) ** 2)) * step(0, 0.04, s) * step(1, 0.95, s);
/** How far the strip is out at s, from what shakes it: { give, hc, hs, lc, ls }. */
const out = (m, s) => m.give * swell(GIVE, s) + swell(HIGH, s) * (m.hc * cos((2 * PI * (s - HIGH.at)) / HIGH.long) + m.hs * sin((2 * PI * (s - HIGH.at)) / HIGH.long)) + swell(LOW, s) * (m.lc * cos((2 * PI * (s - LOW.at)) / LOW.long) + m.ls * sin((2 * PI * (s - LOW.at)) / LOW.long));

/** What moves at a moment. */
function motion(t) {
  let push = step(1.3, 1.75, t) - 1.5 * step(2.1, 2.7, t) + 0.5 * step(3, 3.25, t); const m = { give: 0, hc: 0, hs: 0, lc: 0, ls: 0, rod: 0 };
  m.give = -(push > 0 ? push : 1.12 * push) * (1 - step(3, 3.2, t));
  if (t > 3.2) { const a = 0.6 * step(3.2, 3.4, t) * (1 - step(4, 4.15, t)), f = 2 * PI * 3.25 * ((min(t, 4) - 3.2) / 0.8); push += a * sin(f); m.hc = -a * 1.7 * cos(f); m.hs = -a * 1.7 * sin(f); }
  if (t > 4.1) { const a = 0.85 * step(4.1, 4.4, t), f = 2 * PI * 1.25 * ((min(t, 5) - 4.1) / 0.9) + 2 * PI * step(5, 5.6, t); push += a * sin(f); m.lc = -a * 1.2 * cos(f); m.ls = -a * 1.2 * sin(f); }
  m.push = push; m.pop = push > 0 ? push : 1.12 * push; return m;
}

/** A sheet from rows of points. away(p): a way it looks, roughly. */
function sheet(rows, mat, away, { colour = null, line = null, closed = false } = {}) {
  const n = rows[0].length, pos = rows.flat().flatMap((p) => p.toArray()), tri = []; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - (closed ? 0 : 1); j++) { const a = i * n + j, b = i * n + ((j + 1) % n); tri.push(a, b, a + n, b, b + n, a + n); }
  let sum = 0; const [a, b, c] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]; for (let i = 0; i < tri.length; i += 3) { a.fromArray(pos, 3 * tri[i]); b.fromArray(pos, 3 * tri[i + 1]); c.fromArray(pos, 3 * tri[i + 2]); const mid = a.clone().add(b).add(c).divideScalar(3); sum += b.sub(a).cross(c.sub(a)).dot(away(mid)); }
  return shape(pos, tri, mat, { flip: sum < 0, colour, line });
}
/** A flat face inside a closed line, looking at us. */
function face(P, mat, z = 0) { const tri = THREE.ShapeUtils.triangulateShape(P.map(([x, y]) => new THREE.Vector2(x, y)), []).flat(); return shape(P.flatMap(([x, y]) => [x, y, z]), tri, mat, { looks: () => V(0, 0, 1), line: null }); }
/** Makes a mesh or a line that goes(p, m) moves: m is what motion() says. The list of them is gone through at every moment. */
function mover() {
  const all = [];
  return { all, live(o, goes) { const g = o.geometry, inst = g.isInstancedBufferGeometry, at = inst ? g.attributes.a.data.array : g.attributes.position.array; all.push({ o, base: Float32Array.from(at), at, inst, goes }); return o; },
    set(m) { const p = V(0, 0, 0); for (const { o, base, at, inst, goes } of all) { for (let i = 0; i < base.length; i += 3) { p.fromArray(base, i); const d = goes(p, m); at[i] = base[i] + d.x; at[i + 1] = base[i + 1] + d.y; at[i + 2] = base[i + 2] + d.z; } if (inst) o.geometry.attributes.a.data.needsUpdate = true; else o.geometry.attributes.position.needsUpdate = true; } } };
}
/** Lines on a cut face, a hair in front of it, so that the thinned faces never cover them. */
const ahead = (list, by = 0.028) => list.map(({ P, closed }) => ({ closed, P: P.map((p) => V(p.x, p.y, p.z + by)) }));
const wire = (P, r, mat, k = 8, line = null) => threads(thread({ pos: [], nor: [], tri: [] }, P, r, k), mat, line);

export function make() {
  const model = new THREE.Group(), add = (id, ...things) => { model.add(...as(id, ...things)); return things[0]; }, ink = stroke(1.25), fine = stroke(1), { live, set } = mover(), movers = [];

  // ---- the outer ear and the flesh behind it
  const fleshAll = (x, y, z) => max(smin(outer(x, y, z), max(block(x, y, z), z), 0.18), -holes(x, y, z));
  const front = (x, y, z) => (outer(x, y, z) < 0.02 ? -1 : z + 0.02);
  const pits = (x, y, z) => { const [u, v, w] = inEar(x, y, z); return outer(x, y, z) > 0.25 || w < -0.75 ? 0 : max(0.85 * step(0.3, -0.35, w) * bowl(u, v) + 0.35 * step(0.55, 0.4, bowl(u, v)) * step(0.45, 0.2, w) * step(0.12, -0.05, RIMLINE(u, v) + 0.35) * step(-1.7, -1.0, v), 0); };
  { const s = skin((x, y, z) => max(fleshAll(x, y, z), SEAM(x, y) - 0.03), [-7.2, -3.5, -2.55], [-2.45, 3.9, 1.5], 0.058), [P, rest, cutTri] = sliced(s, (x, y, z) => -front(x, y, z));
    const inner = [], skinTri = [], side = []; for (let i = 0; i < rest.length; i += 3) { const c = [0, 1, 2].map((q) => (P[3 * rest[i] + q] + P[3 * rest[i + 1] + q] + P[3 * rest[i + 2] + q]) / 3), t = [rest[i], rest[i + 1], rest[i + 2]]; (abs(CANAL(...c)) < 0.05 && c[0] > -4.9 ? inner : SEAM(c[0], c[1]) > 0.0 ? side : skinTri).push(...t); }
    const looks = (...p) => outward(fleshAll, p, 0.03);
    add('auricle', shape(P, skinTri, SKIN, { looks, line: RIM, colour: (x, y, z) => mixed(mixed('#f3bfa9', '#eeb09c', step(1, -3, y)), '#cf8573', pits(x, y, z)) }));
    add('canal', shape(P, inner, MATT, { looks, line: null, colour: (x, y, z) => mixed('#f6cdbb', '#cf8d7c', step(-0.1, -0.9, z) * 0.75 + 0.55 * step(-3.9, -4.35, x)) }));
    const lining = (x, y) => min(0.1 - CANAL(x, y, 0), 9), rind = (x, y) => max(BLOCK(x, y) + 0.12, lining(x, y)); // the skin, cut, is a band of its own
    const [Q, , flesh] = sliced({ pos: P, tri: cutTri }, (x, y) => rind(x, y));
    add('auricle', shape(P, cutTri, dull('#f2b8a6'), { looks: () => V(0, 0, 1), line: null })); add('flesh', shape(Q.map((v, i) => (i % 3 === 2 ? v + 0.018 : v)), flesh, dull('#fbeedd'), { looks: () => V(0, 0, 1), line: null }));
    model.add(inked(ahead(edges(P, cutTri)), ink), inked(ahead(creases(P, cutTri, rind)), stroke(0.9, '#b9685a')));
    // lumps of fat, and gristle over and under the canal
    const grit = [[[-4.2, 0.98], [-3.95, 1.12], [-3.5, 1.1], [-3.15, 0.98], [-3.12, 0.86], [-3.5, 0.9], [-4.0, 0.88]], [[-4.2, -0.86], [-3.9, -0.8], [-3.4, -0.78], [-3.1, -0.86], [-3.15, -1.0], [-3.6, -1.06], [-4.05, -1.04]]].map((g) => smooth(g, 40)); grit.forEach((g, i) => { add(`gristle${i + 1}`, face(g, dull('#c9d6e6'), 0.024)); model.add(lines(chain(g.map(([x, y]) => V(x, y, 0.026)), true), stroke(1, '#6d7f99'))); });
    const spots = []; for (let i = 0; i < 4000 && spots.length < 42; i++) { const x = -4.02 + 1.3 * chance(), y = -3 + 6.5 * chance(), r = 0.1 + 0.07 * chance(); if (BLOCK(x, y) > -0.2 - r || CANAL(x, y, 0) < 0.62 + r || SEAM(x, y) > -0.1 - r || spots.some(([a, b, q]) => hypot(a - x, b - y) < r + q + 0.05)) continue; spots.push([x, y, r]); }
    const blobs = spots.map(([x, y, r]) => { const a = 3 * chance(); return range(14, (i) => { const b = (i / 14) * 2 * PI; const X = r * 1.25 * cos(b), Y = r * 0.85 * sin(b); return [x + X * cos(a) - Y * sin(a), y + X * sin(a) + Y * cos(a)]; }); }); blobs.forEach((b, i) => add(`fat${i % 10}`, face(b, dull('#f3d9ae'), 0.024))); model.add(lines(blobs.flatMap((b) => chain(b.map(([x, y]) => V(x, y, 0.028)), true)), stroke(0.8, '#c79a63'))); }

  // ---- the bone, with the room full of air, the tube to the throat and the two windows
  const boneAll = (x, y, z) => max(block(x, y, z), z, -holes(x, y, z), -SEAM(x, y));
  { const s = skin(boneAll, [-3.0, -3.95, -2.55], [2.65, 4.0, 0.1], 0.07), [P, cutTri, rest] = sliced(s, (x, y, z) => z + 0.02), by = { bone: [], cavity: [], canal: [], tube: [] };
    for (let i = 0; i < rest.length; i += 3) { const c = [0, 1, 2].map((q) => (P[3 * rest[i] + q] + P[3 * rest[i + 1] + q] + P[3 * rest[i + 2] + q]) / 3), room = abs(roomIn(...c)), way = abs(PIPE(...c)), can = abs(canalIn(...c)); by[can < 0.05 && can < room ? 'canal' : way < 0.06 && way < room && c[1] < -2.1 ? 'tube' : room < 0.07 || (c[0] > 1.3 && c[0] < 1.93 && holes(...c) > -0.07 && holes(...c) < 0.07) || (way < 0.06 && c[1] > -2.8) ? 'cavity' : 'bone'].push(rest[i], rest[i + 1], rest[i + 2]); }
    const looks = (...p) => outward(boneAll, p, 0.03);
    add('bone', shape(P, by.bone, MATT, { looks, line: RIM, colour: () => rgb('#e8d3a6') }));
    add('canal', shape(P, by.canal, MATT, { looks, line: null, colour: (x, y, z) => mixed('#f6cdbb', '#cf8d7c', step(-0.1, -0.9, z) * 0.75) }));
    const sill = (x, y) => step(0.95, 1.35, x) * step(-1.05, -0.8, y) * step(0.05, -0.2, y), airy = (x, y, z) => mixed('#f3dcd0', '#cfa79c', step(-0.15, -1.45, z)).lerp(mixed('#e8aa9d', '#c07a70', step(0, -0.3, z)), step(-1.95, -2.5, y)).lerp(mixed('#fbf1d9', '#d9bf92', step(-0.05, -1.3, z)), 0.9 * sill(x, y)); add('cavity', shape(P, by.cavity, MATT, { looks, line: null, colour: (x, y, z) => airy(x, y, z) }));
    add('tube', shape(P, by.tube, MATT, { looks, line: null, colour: (x, y, z) => airy(x, y, z) }));
    const raised = (Q) => Q.map((v, i) => (i % 3 === 2 ? v + 0.018 : v)); add('bone', shape(P, cutTri, dull('#fbf1d9'), { looks: () => V(0, 0, 1), line: null })); const rind = (x, y) => max(BLOCK(x, y) + 0.13, 0.1 - max(CANAL(x, y, 0), before(x, y) - 0.02), 0.13 - holes(x, y, 0)), lining = (x, y) => 0.09 - max(CANAL(x, y, 0), before(x, y));
    const [Q, hard, spongy] = sliced({ pos: P, tri: cutTri }, rind), [Q2, pink] = sliced({ pos: Q, tri: hard }, lining);
    add('bone', shape(raised(Q), spongy, dull('#f1deb4'), { looks: () => V(0, 0, 1), line: null })); add('canal', shape(raised(Q2), pink, dull('#f2b8a6'), { looks: () => V(0, 0, 1), line: null }));
    model.add(inked(ahead(edges(P, cutTri)), ink), inked(ahead(creases(P, cutTri, (x, y) => rind(x, y))), stroke(0.8, '#c9ab72')));
    const pores = []; for (let i = 0; i < 9000 && pores.length < 110; i++) { const x = -2.6 + 5 * chance(), y = -3.5 + 7.2 * chance(), r = 0.05 + 0.08 * chance() ** 1.5; if (rind(x, y) > -0.05 - r || SEAM(x, y) < 0.08 + r || pores.some(([a, b, q]) => hypot(a - x, b - y) < r + q + 0.045)) continue; pores.push([x, y, r]); }
    const rings = pores.map(([x, y, r]) => { const a = 3 * chance(), k = 0.65 + 0.3 * chance(); return range(12, (i) => { const b = (i / 12) * 2 * PI, w = 1 + 0.12 * sin(3 * b + a), X = r * 1.2 * w * cos(b), Y = r * k * w * sin(b); return [x + X * cos(a) - Y * sin(a), y + X * sin(a) + Y * cos(a)]; }); }), pos = [], tri = []; for (const g of rings) { const o = pos.length / 3; g.forEach(([x, y]) => pos.push(x, y, 0.024)); for (let j = 1; j < 11; j++) tri.push(o, o + j, o + j + 1); } add('marrow0', shape(pos, tri, dull('#d9b87f'), { looks: () => V(0, 0, 1), line: null }));
    model.add(lines(rings.flatMap((g) => chain(g.map(([x, y]) => V(x, y, 0.028)), true)), stroke(0.7, '#a98450'))); }

  // ---- the eardrum: half of it, for it is cut too
  const drumGoes = (p, m) => { const q = p.clone().sub(DRUM), a = q.dot(UP), r = min(1, hypot(a, q.z) / R); return turned(p, SWING * m.push).multiplyScalar(1 - r * r); };
  { const rs = range(13, (i) => i / 12), rows = (off) => rs.map((r) => range(33, (j) => drumAt(max(r, 1e-3), (j / 32) * PI, off))), pink = (x, y, z) => { const p = V(x, y, z).sub(DRUM), a = p.dot(UP), r = hypot(a, p.z) / R; return mixed(mixed('#e58a7c', '#f2ab9d', step(0, 0.7, r)), '#d06f63', step(0.86, 1, r)); };
    add('drum', live(sheet(rows(-0.035), soft({ roughness: 0.35, clearcoat: 0.5 }), () => IN.clone().negate(), { colour: pink, line: THIN }), drumGoes), live(sheet(rows(0.035), SKIN, () => IN, { colour: pink }), drumGoes));
    const across = range(41, (i) => (i / 20 - 1)), edge = (off) => across.map((k) => drumAt(abs(k), k > 0 ? 0 : PI, off).add(V(0, 0, 0.008))), [A, B] = [edge(-0.045), edge(0.045)];
    add('drum', live(sheet([A, B], dull('#d9675b', { side: 2 }), () => V(0, 0, 1)), drumGoes)); model.add(live(lines([...chain(A), ...chain(B)], ink), drumGoes));
    model.add(live(lines(range(26).flatMap((i) => { const a = ((i + 0.5) / 26) * PI; return chain(range(5, (k) => drumAt(0.35 + 0.14 * k, a, -0.04))); }), stroke(0.7, '#c9685c', 0.0008)), drumGoes)); }

  // ---- the bones
  const bone = (id, f, lo, hi, tint, h = 0.042) => { const s = skin(f, lo, hi, h), g = new THREE.Group(); g.add(...as(id, shape(s.pos, s.tri, IVORY, { looks: (...p) => outward(f, p, 0.015), colour: tint, line: RIM }))); model.add(g); return g; };
  const shade = (f, a, b) => (x, y, z) => { const n = outward(f, [x, y, z], 0.03); return mixed(a, b, 0.55 * step(0.1, -0.9, n.y) + 0.3 * step(0.1, -0.7, n.x)); };
  const H = bone('hammer', hammer, [-2.12, -0.35, -0.5], [-0.9, 2.55, 0.6], shade(hammer, '#fdfdfb', '#c9cfdb')), A = bone('anvil', anvil, [-1.25, 0.1, -0.85], [0.75, 2.5, 0.5], shade(anvil, '#f6e6bf', '#cfae77')), S = bone('stirrup', stirrup, [0.18, -0.35, -0.5], [1.9, 1.05, 0.6], shade(stirrup, '#fdfdfb', '#c3cadb'), 0.036);
  const around = (g, w) => { g.rotation.z = w; g.position.copy(HINGE).sub(HINGE.clone().applyAxisAngle(V(0, 0, 1), w)); };
  // the cord that holds the hammer to the roof
  { const c = curve([[-1.42, 2.36, 0.02], [-1.38, 2.6, 0], [-1.3, 2.92, -0.05]]).getPoints(8); add('band', live(wire(c, (s) => 0.08 + 0.05 * abs(2 * s - 1), paint('#efe4cf'), 10, THIN), (p, m) => turned(p, SWING * m.push).multiplyScalar(step(2.9, 2.4, p.y)))); }

  // ---- the front rooms of the inner ear, cut in the same plane
  const HALL = tubes([[[1.75, -1.28, -0.12, 0.6], [2.4, -1.22, -0.12, 0.54], [2.95, -1.12, -0.11, 0.47], [3.36, -1.29, -0.1, 0.44], [3.75, -1.72, -0.1, 0.43]]], 0.1), hallIn = (x, y, z) => smin(egg(x, y, z, [2.5, 0.3, -0.1], [0.78, 1.0, 0.75]), HALL(x, y, z), 0.6);
  const until = (x, y) => atan2(y, x - SNAIL.x) + 2 * PI - spin(0.012); // where the snail's own tube takes over
  { const hall = (x, y, z) => { const d = hallIn(x, y, z); return max(d - WALL, -d, z, 1.965 - x, x > 3 && y < -0.75 ? until(x, y) * 2 : -9); }, s = skin(hall, [1.9, -2.4, -1.1], [4.1, 1.55, 0.1], 0.055), [P, cut, rest] = sliced(s, (x, y, z) => z + 0.02), [P2, out2, in2] = sliced({ pos: P, tri: rest }, (x, y, z) => hallIn(x, y, z) - WALL / 2), looks = (x, y, z) => outward(hallIn, [x, y, z], 0.03).multiplyScalar(hallIn(x, y, z) > WALL / 2 ? 1 : -1);
    add('shell', shape(P2, out2, IVORY, { looks, colour: () => rgb('#f7f6f2'), line: RIM }), shape(P2, in2, MATT, { looks, colour: () => rgb('#c3d5f3'), line: null }), shape(P, cut, dull('#fffefa'), { looks: () => V(0, 0, 1), line: null })); model.add(inked(ahead(edges(P, cut), 0.015), ink));
    const wet = (x, y, z) => max(hallIn(x, y, z) - 0.05, z + 0.2, -z - 0.27, 1.96 - x, x > 3 && y < -0.75 ? until(x, y) * 2 : -9), w = skin(wet, [1.9, -2.3, -0.3], [4.0, 1.5, -0.16], 0.03); add('liquid', shape(w.pos, w.tri, soft({ roughness: 0.25, clearcoat: 0.7 }), { looks: (x, y, z) => (z > -0.24 ? V(0, 0, 1) : outward(wet, [x, y, z])), colour: () => rgb('#a6c5f7'), line: null })); }

  // ---- the snail itself
  { const n = 300, end = 2.44, qs = range(n + 1, (i) => (end * i) / n), k = 18, tip = (q) => sqrt(max(0.0, 1 - max(0, (q - (end - 0.09)) / 0.09) ** 2)), prof = (q, w, a) => { const r = (bore(q) + w) * (0.04 + 0.96 * tip(q)); return [r * cos(a), -0.1 + r * sin(a)]; }, a0 = (q, w) => asin(min(1, 0.1 / ((bore(q) + w) * (0.04 + 0.96 * tip(q)) + 1e-6)));
    const ringOf = (w) => (q) => { const s = a0(q, w); return range(k + 1, (j) => { const a = s - ((PI + 2 * s) * j) / k, [r, z] = prof(q, w, a); return inSnail(q, r, z); }); }, mid = (p) => { const a = atan2(p.y, p.x - SNAIL.x), r = hypot(p.x - SNAIL.x, p.y); let best = null; for (let t = 0; t < 4; t++) { const q = (a - FROM) / (2 * PI) + t; if (q < -0.02 || q > 2.5) continue; const c = inSnail(q, 0, -0.1); if (!best || c.distanceTo(p) < best.distanceTo(p)) best = c; } return p.clone().sub(best ?? p); };
    const parts = 4, each2 = (q0, q1) => { const own = qs.filter((q) => q >= q0 - 1e-6 && q <= q1 + 1e-6);
      add('shell', sheet(own.map(ringOf(WALL)), IVORY, mid, { colour: (x, y, z) => mixed('#f7f6f2', '#dcdfe8', step(0.2, -0.5, z) * 0.6), line: RIM }), sheet(own.map(ringOf(0)), MATT, (p) => mid(p).negate(), { colour: () => rgb('#c3d5f3') }));
      for (const s of [0, k]) add('shell', sheet(own.map((q) => [ringOf(0)(q)[s], ringOf(WALL)(q)[s]]), dull('#fffefa', { side: 2 }), () => V(0, 0, 1)));
      add('liquid', sheet(own.map((q) => { const z = -0.27, r = sqrt(max(1e-4, (bore(q) * (0.04 + 0.96 * tip(q))) ** 2 - (z + 0.1) ** 2)); return range(5, (j) => inSnail(q, r * (j / 2 - 1), z)); }), soft({ roughness: 0.25, clearcoat: 0.7 }), () => V(0, 0, 1), { colour: () => rgb('#a6c5f7') })); };
    for (let i = 0; i < parts; i++) each2((end * i) / parts, (end * (i + 1)) / parts);
    model.add(lines([0, k].flatMap((s) => [WALL, 0].flatMap((w) => chain(qs.map((q) => ringOf(w)(q)[s])))), ink));
    // a shelf of bone holds the strip on its inner side
    const shelf = (q) => 0.02 - 0.02 * q - (bore(q) + 0.02) * step(0.5, 0.2, q), qa = qs.filter((q) => q > 0.2 && q < 2.36); add('shell', sheet(qa.map((q) => [inSnail(q, -bore(q) * 0.985, -0.19), inSnail(q, -bore(q) * 0.985, -0.16), inSnail(q, shelf(q), -0.18), inSnail(q, shelf(q), -0.19)]), dull('#fbf3e2', { side: 2 }), () => V(0, 0, 1))); }
  // its middle: a cone in which the nerve's fibres meet
  { const prof = [[0.93, 1e-3], [0.925, 0.14], [0.88, 0.24], [0.72, 0.3], [0.5, 0.45], [0.2, 0.75], [-0.1, 1.1], [-0.45, 1.35], [-0.72, 1.1], [-0.82, 0.6], [-0.85, 1e-3]], n = 40; add('core', sheet(prof.map(([z, r]) => range(n, (j) => V(SNAIL.x + 0.02 + r * cos((j / n) * 2 * PI), SNAIL.y + 0.02 + r * sin((j / n) * 2 * PI), z))), SKIN, (p) => V(p.x - SNAIL.x, p.y, p.z), { closed: true, line: RIM, colour: () => rgb('#e6c68c') })); }

  // ---- the soft strip in it, and ten hair cells on it
  const gold = paint('#e6b84f', { rough: 0.4, coat: 0.4 }), goldHair = paint('#b98420', { rough: 0.5, coat: 0.2 }), golden = [], violet = paint('#8d79e2', { rough: 0.4, coat: 0.4 }), tuft = paint('#4a3aa0', { rough: 0.5, coat: 0.2 });
  const near = new Map(), sOf = (p) => { const key = `${p.x.toFixed(4)} ${p.y.toFixed(4)} ${p.z.toFixed(4)}`; if (!near.has(key)) { let [b, s] = [9, 0]; for (let i = 0; i <= 700; i++) { const d = TRACK.getPointAt(i / 700).distanceTo(p); if (d < b) { b = d; s = i / 700; } } near.set(key, { s, n: track(s).n }); } return near.get(key); };
  const ROCK = 0.12, stripGoes = (p, m) => { const { s, n } = sOf(p); const d = n.clone().multiplyScalar(ROCK * out(m, s)); d.z *= step(0.1, 0.16, s); return d; };
  for (const [a, b] of [[0, 0.25], [0.25, 0.5], [0.5, 0.75], [0.75, 1]]) { const rows = range(66, (i) => { const s = a + ((b - a) * i) / 65, { p, w, n } = track(s), h = broad(s), th = 0.03; return [[-h, -th], [h, -th], [h, th], [-h, th]].map(([x, y]) => p.clone().addScaledVector(w, x).addScaledVector(n, y)); }); add('strip', live(sheet(rows, dull('#dd5148', { roughness: 0.45 }), (p) => p.clone().sub(track(sOf(p).s).p), { closed: true, line: THIN }), stripGoes)); }
  const few = (N) => range(5, (i) => N.at + (i - 2) * 0.019);
  for (const [id, N] of [['cellsHigh', HIGH], ['cellsLow', LOW]]) { const body = { pos: [], nor: [], tri: [] }, hair = { pos: [], nor: [], tri: [] }; for (const s of few(N)) { const { p, w, n, T } = track(s), r = 0.12, foot = p.clone().addScaledVector(n, 0.03); thread(body, range(7, (i) => foot.clone().addScaledVector(n, 0.2 * (i / 6))), (u) => r * sqrt(max(0.02, 1 - (2 * u - 1) ** 4)), 10); for (const k of [-1, 0, 1]) thread(hair, [0.17, 0.32].map((h) => foot.clone().addScaledVector(n, h).addScaledVector(w, 0.045 * k)), 0.014, 4); }
    add(id, live(threads(body, violet, THIN), stripGoes), live(threads(hair, tuft), stripGoes)); if (N === LOW) for (const o of [add(id, live(threads(body, gold, THIN), stripGoes)), add(id, live(threads(hair, goldHair), stripGoes))]) golden.push(o); }
  // threads of the nerve run from the low and the high cells over the shelf to the middle
  const ray = (s, a = 0) => { const { p } = track(s), d = V(SNAIL.x - p.x, SNAIL.y - p.y, 0), l = d.length(), q = d.normalize(); return [p.clone().addScaledVector(q, 0.12).add(V(0, 0, 0.0)), p.clone().addScaledVector(q, min(0.32, l - 0.2)).add(V(0, 0, 0.02 + a))]; };
  model.add(lines(few(HIGH).concat(few(LOW)).flatMap((s) => chain(ray(s))), stroke(1.2, '#b98a3e', 0.002)));

  // ---- the three balance loops: half-round tubes, each with a swelling at one foot
  const loop = (id, P) => add(id, wire(curve(P).getPoints(44), (u) => 0.135 + 0.11 * bump(u, 0.1, 0.075), IVORY.clone(), 14, RIM));
  const pale = (m) => { m.material = paint('#f4f3ef', { rough: 0.4, coat: 0.45 }); return m; };
  pale(loop('loop1', [[2.45, 0.95, -0.5], [2.2, 1.6, -0.35], [2.24, 2.45, -0.3], [2.75, 3.15, -0.5], [3.45, 3.12, -0.75], [3.82, 2.45, -0.95], [3.65, 1.75, -1.05], [3.1, 1.0, -0.9]]));
  pale(loop('loop2', [[3.1, 0.5, -0.8], [3.9, 0.9, -1.75], [4.75, 1.75, -2.2], [5.0, 2.65, -2.15], [4.55, 3.0, -1.8], [4.0, 2.5, -1.4], [3.68, 1.8, -1.1]]));
  pale(loop('loop2', [[2.6, 1.0, -0.6], [2.5, 1.5, -0.95], [2.85, 1.85, -1.75], [3.55, 1.95, -2.1], [4.05, 1.8, -1.8], [3.85, 1.5, -1.25], [3.2, 1.0, -0.8]]));

  // ---- the hearing nerve: a bundle of threads in its sheath, from the back of the snail's middle away to the brain
  const TRUNK = curve([[5.2, 0.05, -0.75], [5.9, 0.12, -1.25], [6.9, 0.3, -1.35], [8.0, 0.5, -1.3], [9.6, 0.8, -1.2]]), trunk = (s, a, r) => { const p = TRUNK.getPointAt(s), T = TRUNK.getTangentAt(s), Y = V(0, 1, 0).addScaledVector(T, -T.y).normalize(), Z = T.clone().cross(Y); return p.addScaledVector(Y, r * cos(a)).addScaledVector(Z, r * sin(a)); };
  const cordId = ['nerveA', 'nerve', 'nerveB'], tan = ['#ecd2a0', '#e2c288', '#f0dbb2']; range(9).forEach((i) => { const a = (i / 8) * 2 * PI + 0.4, r = i === 8 ? 0 : 0.3; add(cordId[i % 3], wire(range(25, (j) => trunk(0.05 + 0.95 * (j / 24), a + 0.25 * (j / 24), r)), 0.135, paint(tan[i % 3], { rough: 0.55 }), 9, THIN)); });

  // ---- what lies in the two windows: liquid up to the plate and up to the skin, and the skin
  const POP = 0.5, roundGoes = (p, m) => { const r = min(1, hypot(p.y - ROUND.y, p.z) / RR); return V(-POP * m.pop * (1 - r * r) * (p.x < 1.95 ? 1 : 0), 0, 0); }, footGoes = (p, m) => V(p.x < 1.8 ? FOOT * m.push : 0, 0, 0);
  { const ys = range(17, (i) => ROUND.y - RR + (2 * RR * i) / 16), dome = (y, z, off) => { const r = min(1, hypot(y - ROUND.y, z) / RR); return V(ROUND.x + 0.05 * (1 - r * r) + off * (1 - 0.75 * r ** 6), y, z); };
    const rows = (off) => range(9, (i) => range(21, (j) => { const r = max(1e-3, i / 8) * (RR + 0.02), a = PI / 2 + (j / 20) * PI; return dome(ROUND.y + r * sin(a), r * cos(a), off); }));
    add('round', live(sheet(rows(-0.085), soft({ roughness: 0.3, clearcoat: 0.6 }), () => V(-1, 0, 0), { colour: () => rgb('#e97a6c'), line: THIN }), roundGoes)); const [a, b] = [-0.09, 0.07].map((o) => ys.map((y) => dome(y, 0, o).setZ(0.012))); add('round', live(sheet([a, b], dull('#e0695d', { side: 2 }), () => V(0, 0, 1)), roundGoes)); model.add(live(lines([...chain(a), ...chain(b)], ink), roundGoes));
    add('skinLiquid', live(sheet([ys.map((y) => dome(y, 0, 0.05).setZ(-0.02)), ys.map((y) => V(2.34, y, -0.02))], dull('#a6c5f7'), () => V(0, 0, 1)), roundGoes)); add('footLiquid', live(sheet([range(9, (i) => V(1.75, OVAL.y - 0.5 + i / 8, -0.02)), range(9, (i) => V(2.2, OVAL.y - 0.5 + i / 8, -0.02))], dull('#a6c5f7'), () => V(0, 0, 1)), footGoes)); }

  // ---- the tube of the snail once more, rolled out: cut along its length, the strip between liquid above and below
  const X0 = 1.35, X1 = 9.1, YM = -5.15, half = (x) => 1.24 - 0.2 * clamp((x - X0) / (X1 - X0)), at = (s) => X0 + 0.12 + (X1 - X0 - 0.85) * s, TALL = 0.42, LAID = new THREE.Matrix4().makeTranslation(5.95, 0, 0.15).multiply(new THREE.Matrix4().makeRotationY(-0.4)).multiply(new THREE.Matrix4().makeTranslation(-5.4, 0, 0)), laid = (p) => p.clone().applyMatrix4(LAID), roll = new THREE.Group(), into = (id, ...things) => { roll.add(...as(id, ...things)); return things[0]; },  stripIn = (p, m) => V(0, TALL * out(m, clamp((p.x - X0 - 0.12) / (X1 - X0 - 0.85))), 0);
  roll.applyMatrix4(LAID); model.add(roll);
  { const line = (w) => { const P = []; const r = half(X1) + w; for (let i = 0; i <= 30; i++) { const x = X0 - w * 0.9 + (X1 - 0.75 - X0 + w * 0.9) * (i / 30); P.push([x, YM - half(x) - w]); } for (let i = 1; i < 16; i++) { const a = -PI / 2 + (i / 16) * PI; P.push([X1 - 0.75 + (0.75 + w) * cos(a), YM + r * sin(a)]); } for (let i = 30; i >= 0; i--) { const x = X0 - w * 0.9 + (X1 - 0.75 - X0 + w * 0.9) * (i / 30); P.push([x, YM + half(x) + w]); } return P; }, big = line(0.12), small = line(0), up = (P, z) => P.map(([x, y]) => V(x, y, z));
    const c = V(6, YM, 0), away = (p) => V(p.x - c.x, (p.y - YM) * 5, 0); into('shell', sheet([up(big, 0), up(big, -0.7), up(big.map(([x, y]) => [x + (c.x - x) * 0.02, YM + (y - YM) * 0.8]), -0.9)], IVORY, away, { closed: true, line: RIM, colour: () => rgb('#f7f6f2') }), sheet([up(big, 0), up(small, 0)], dull('#fffefa', { side: 2 }), () => V(0, 0, 1), { closed: true }), sheet([up(small, 0), up(small, -0.35)], MATT, (p) => away(p).negate(), { closed: true, colour: () => rgb('#c3d5f3') }), face(big.map(([x, y]) => [x, YM + (y - YM) * 0.8]), dull('#e8e8ec', { side: 2 }), -0.9));
    roll.add(lines([...chain(up(big, 0.002), true), ...chain(up(small, 0.002), true)], ink)); into('liquid', face(small, dull('#a6c5f7', { roughness: 0.4 }), -0.34));
    const rows = range(120, (i) => { const s = i / 119, x = at(s), h = 0.06; return [[h, -0.33], [h, 0.02 + 0.1 * s], [-h, 0.02 + 0.1 * s], [-h, -0.33]].map(([y, z]) => V(x, YM + y, z)); }); into('strip', live(sheet(rows, dull('#dd5148', { roughness: 0.45 }), (p) => V(0, p.y - YM, 0.2 + p.z), { closed: true, line: THIN }), stripIn));
    const slope = (s, m) => (TALL * (out(m, s + 0.004) - out(m, s - 0.004))) / (0.008 * (X1 - X0 - 0.85));
    for (const [id, N] of [['cellsHigh', HIGH], ['cellsLow', LOW]]) { const one = (part, mat, line) => { const all = { pos: [], nor: [], tri: [] }, own = []; for (let i = 0; i < 5; i++) { const s = N.at + (i - 2) * 0.049, from = all.pos.length; part(all, at(s)); for (let k = from; k < all.pos.length; k += 3) own.push(s); } const o = threads(all, mat, line), g = o.geometry.attributes.position, base = Float32Array.from(g.array); into(id, o); return { s: own, base, at: g.array, geo: g }; };
      const Z = 0.0, cell = one((into, x) => thread(into, range(11, (i) => V(x, YM + 0.05 + 0.42 * (i / 10), Z)), (u) => 0.14 * sqrt(max(0.03, 1 - abs(2 * u - 1) ** 5)) * (1 - 0.18 * sin(PI * u)), 12), violet, THIN), hair = one((into, x) => { for (const k of [-2, -1, 0, 1, 2]) thread(into, range(5, (i) => V(x + 0.045 * k, YM + 0.45 + (0.32 + 0.035 * k) * (i / 4), Z + 0.03)), 0.022, 5); }, tuft, null), turns = [[cell, false], [hair, true]]; if (N === LOW) for (const [q, mat, isHair, line] of [[cell, gold, false, THIN], [hair, goldHair, true, null]]) { const g = q.geo; const src = roll.children.find((c) => c.geometry?.attributes.position === g), m = new THREE.Mesh(src.geometry, mat); if (line) m.add(new THREE.Mesh(src.geometry, line)); m.castShadow = m.receiveShadow = true; golden.push(into(id, m)); }
      for (const [q, isHair] of turns) movers.push((m) => { for (let i = 0; i < q.s.length; i++) { const s = q.s[i], X = at(s), o = 3 * i, y = q.base[o + 1] - YM, x = q.base[o] - X, e = out(m, s), k = slope(s, m) * 0.2, bend = isHair ? 0.8 * e * max(0, y - 0.45) + 0.8 * e * max(0, y - 0.45) ** 2 : 0; q.at[o] = q.base[o] - k * y + bend; q.at[o + 1] = q.base[o + 1] + TALL * e + k * x; } q.geo.needsUpdate = true; }); } }
  // the link: from the edges of the snail to the ends of the rolled-out tube
  add('zoom', lines([...chain([V(3.3, -1.75, 0.02), laid(V(X0 + 0.02, YM + 1.36, 0))]), ...chain([V(7.35, -1.1, 0.1), laid(V(X1 - 0.55, YM + 1.12, 0))])], stroke(1.3, '#8a94a8')));

  // ---- sound: thin green dishes. Some come in from outside, some run down the canal
  const GREEN = paint('#2f9a6c', { rough: 0.45, coat: 0.3 }), dish = (id, r, whole) => { const rows = range(7, (i) => { const a = 0.78 * (i / 6); return range(whole ? 25 : 17, (j) => { const b = whole ? (j / 24) * 2 * PI : (j / 16) * PI; return V((r / sin(0.78)) * (cos(a) - 1), (r / sin(0.78)) * sin(a) * cos(b), -(r / sin(0.78)) * sin(a) * sin(b)); }); }), g = new THREE.Group(), o = sheet(rows, new THREE.MeshPhysicalMaterial({ color: '#46b185', roughness: 0.5, clearcoat: 0.3, envMapIntensity: 0.5, side: 2 }), () => V(1, 0, 0)), rim = whole ? [...rows[6]] : [...rows[6].slice().reverse().slice(0, 1), ...rows.slice().reverse().map((q) => q[16]), ...rows.map((q) => q[0])], edge = wire(rim, 0.055, GREEN, 7, THIN); for (const m of [o, edge]) m.castShadow = m.receiveShadow = false; g.add(...as(id, o, edge)); model.add(g); return g; };
  const REACH = [-4.05, -1.82], fit = (x) => 0.55 + 0.25 * step(-3, -2.1, x), wayIn = (x) => -0.02 + 0.1 * bump(x, -3.6, 0.6) - 0.2 * step(-3, -2.1, x);
  const beat = { a: { ids: ['push1', 'push2', 'push3', 'push4'], gap: 0.78 }, b: { ids: ['high1', 'push2', 'high2', 'push3', 'high3', 'push4', 'high4'], gap: 0.4 }, c: { ids: ['high1', 'high4'], gap: 1.75 } };
  const train = (ids, gap, n, when) => range(n, (i) => ({ g: dish(ids[i % ids.length], 0.58, false), i, gap, when }));
  const first = (t) => -2.42 - 1.95 * (1 - step(0.3, 1, t)) + 0.7 * step(1.05, 1.35, t) + 0.03 * step(2.08, 2.12, t);
  const trains = [...train(beat.a.ids, beat.a.gap, 4, (t) => (t < 0.35 || t >= 3.02 ? null : first(t))), ...train(beat.b.ids, beat.b.gap, 14, (t) => (t < 3.02 || t > 4.02 ? null : -4.4 + 5.08 * ((t - 3)))), ...train(beat.c.ids, beat.c.gap, 3, (t) => (t < 4.05 ? null : -3.9 + 2.18 * ((min(t, 5) - 4))))];
  // outside: whole dishes on the way to the ear
  const comes = ['push3', 'push2', 'push1'].map((id, i) => { const g = dish(id, 0.95 - 0.12 * i, true); return { g, i }; });

  // ---- arrows for the way of the push through the liquid
  const BLUE = paint('#1f5fe8', { rough: 0.45, coat: 0.3 }), arrow = (id, P, o) => { const m = bent(P, BLUE, o); if (o.bare) m.clear(); m.castShadow = m.receiveShadow = false; return (o.roll ? into : add)(id, m); };
  const way = [arrow('way', [[2.12, 0.42, 0.12], [2.62, 0.18, 0.16], [2.86, -0.45, 0.18], [2.72, -1.0, 0.18], [2.12, -1.28, 0.14]].map((p) => V(...p)), { r: 0.085, head: 0.23, long: 0.42 }), arrow('way', [[X0 + 0.12, YM + 0.8, 0], [X0 + 0.36, YM + 0.68, 0.12], [X0 + 0.5, YM + 0.05, 0.16], [X0 + 0.42, YM - 0.55, 0.12], [X0 + 0.1, YM - 0.8, 0]].map((p) => V(...p)), { roll: true, r: 0.085, head: 0.24, long: 0.42 }), arrow('way', [[1.02, ROUND.y + 0.12, 0.1], [0.6, ROUND.y + 0.12, 0.12], [0.1, ROUND.y + 0.12, 0.12]].map((p) => V(...p)), { r: 0.085, head: 0.23, long: 0.42 })];
  const along = (s1) => [V(2.3, 0.35, 0.05), V(2.65, -0.2, 0.06), V(3.08, -0.76, 0.08), V(3.42, -1.16, 0.06), ...range(Math.ceil(s1 * 40 + 3), (i) => inSnail(0.06 + ((s1 - 0.06) * i) / (Math.ceil(s1 * 40 + 3) - 1), -0.15, 0.02))];
  const high = [arrow('wayHigh', along(0.14), { bare: true, r: 0.065, head: 0.17, long: 0.34 }), arrow('wayHigh', [V(X0 + 0.1, YM + 1.0, 0.02), V(X0 + 0.7, YM + 1.0, 0.04), V(at(0.2) - 0.2, YM + 1.0, 0.05)], { roll: true, r: 0.075, head: 0.2, long: 0.38 })];
  const low = [arrow('wayLow', along(1.45), { bare: true, r: 0.06, head: 0.16, long: 0.34 }), arrow('wayLow', [V(X0 + 0.1, YM + 1.0, 0.02), V(5.2, YM + 0.95, 0.04), V(at(0.8) - 0.6, YM + 0.88, 0.05)], { roll: true, r: 0.075, head: 0.2, long: 0.38 })];

  const plain = []; model.traverse((o) => { if (o.isMesh && o.userData.id === 'cellsLow' && !golden.includes(o)) plain.push(o); });

  // ---- the signals: magenta beads along two threads of the nerve
  const bead = paint('#c22f9c', { rough: 0.35, coat: 0.5 }), beads = range(8, (i) => { const g = new THREE.SphereGeometry(0.19, 14, 10), m = new THREE.Mesh(g, bead); m.add(new THREE.Mesh(g, THIN)); m.castShadow = false; m.receiveShadow = true; add(i % 2 ? 'signal2' : 'signal', m); return { m, i }; });
  // they start at the hair cells, run to the middle and into it
  const sparks = few(LOW).flatMap((s, k) => [0, 1].map((j) => { const g = new THREE.SphereGeometry(0.085, 12, 9), m = new THREE.Mesh(g, bead); m.add(new THREE.Mesh(g, HAIR)); m.castShadow = false; add('signal', m); const [a] = ray(s); return { m, a: a.add(V(0, 0, 0.12)), b: V(SNAIL.x + 0.02, SNAIL.y + 0.02, 1.0).lerp(V(a.x, a.y, 1.0), 0.12), k, j }; }));

  const here = (p, t, goes) => p.clone().add(goes(p, motion(t)));
  return { model, steps: 6, floor: -6.65, times: [1500, 2200, 1500, 2800, 2800, 2400],
    lit: { liquid: 0.1, push1: 0.12, push2: 0.12, push3: 0.12, push4: 0.12, high1: 0.12, high2: 0.12, high3: 0.12, high4: 0.12, way: 0, wayHigh: 0, wayLow: 0, footLiquid: 0, skinLiquid: 0, signal: 0.05, signal2: 0.05, drum: 0.2, round: 0.5, strip: 0.04, cellsHigh: 0.8, cellsLow: 0.8 },
    small: { push1: { at: (t) => { const x = clamp(first(clamp(t, 0.35, 2)), REACH[0], REACH[1] + 0.12); return V(x, wayIn(x) + 0.62 * fit(x), 0.12); }, room: 0.6, beside: [-190, -140], wide: true, during: [[0.5, 2.05]] }, cellsHigh: { at: (t) => { const s = t > 4.3 ? LOW.at - 0.098 : HIGH.at + 0.098 * (t > 3.02 ? -1 : 1); return laid(V(at(s), YM + 0.25 + TALL * out(motion(t), s), 0.1)); }, room: 0.6, beside: (t) => (t > 4.3 ? [45, 66] : t > 3.02 ? [6, 66] : [-30, 66]), wide: [[3.05, 6]] }, strip: { at: (t) => laid(V(at(0.6), YM + TALL * out(motion(t), 0.6), 0.07)), room: 0.8, beside: (t) => (t > 4.3 ? [-75, 62] : t > 3.02 ? [45, 104] : [45, 62]), wide: [[1.05, 4.05]] }, liquid: { at: laid(V(at(0.6), YM - 0.55, -0.33)), room: 0.8 }, core: { at: V(SNAIL.x + 0.02, SNAIL.y + 0.02, 0.94), room: 0.4 }, loop1: { at: V(2.75, 2.97, -0.47), room: 0.8, beside: [82, -48], during: [[0, 1.05]], wide: true }, cavity: { at: V(0.55, 1.35, -1.4), room: 1.2 }, tube: { at: V(1.25, -2.72, -0.25), room: 0.5 } },
    simplified: 'The inner parts and all movements are far too big. The long tube below is the tube of the cochlea again, rolled out. In the cochlea the soft strip really reaches from wall to wall, and its liquid is clear. Left out are the bone round the cochlea, the small muscles and the nerve for balance. The stirrup is turned a little to show its two bows. Real sound waves are far longer.',
    view: { yaw: -0.4, pitch: 0.16, dist: 30, look: V(0.9, -1.15, -0.4), reach: 8.3 },
    pose(t) {
      const m = motion(t); set(m); for (const f of movers) f(m);
      const w = SWING * m.push; around(H, w); around(A, w);
      { const d = turned(HEAD, w), tilt = -atan2(d.y, 1.36), foot = V(OVAL.x, OVAL.y, 0); S.rotation.z = tilt; S.position.copy(foot).sub(foot.clone().applyAxisAngle(V(0, 0, 1), tilt)).add(V(d.x, 0, 0)); }
      for (const { g, i, gap, when } of trains) { const x0 = when(t), x = (x0 ?? 0) - i * gap; g.visible = x0 !== null && x > REACH[0] && x < REACH[1] + 0.12; const X = clamp(x, REACH[0], REACH[1] + 0.12); g.position.set(X, wayIn(X), 0.03); g.rotation.z = 0.3 * step(-2.3, -1.75, X); g.scale.set(1, fit(X) / 0.58, fit(X) / 0.58); }
      for (const { g, i } of comes) { const d = clamp(t < 0.03 ? 1 : 2.9 * (1 - clamp(t / 0.62)) - 0.8 * i + 0.8, 0.1, 2.9); g.visible = t > 0.04 && t < 0.75 && d > 0.1 && d < 2.9; g.position.set(-5.0 - d, 0.05, 0.35 + 0.22 * d); }
      const late = t > 5.02; for (const o of golden) o.visible = late; for (const o of plain) o.visible = !late;
      way.forEach((a) => (a.visible = t > 1.4 && t < 2.08)); high.forEach((a) => (a.visible = t > 3.2 && t < 4.05)); low.forEach((a) => (a.visible = t > 4.2 && t < 5.05));
      for (const { m: b, i } of beads) { const s = 1.0 * step(5.15, 6, t) * 0.62 + 0.42 - 0.095 * i + 0.02; b.visible = t > 5.2 && s > 0.12; const j = i % 2; b.position.copy(trunk(clamp(s), j ? 1.2 : 0.35, 0.33)).add(V(0, 0, 0.12)); }
      for (const { m: b, a, b: c, k, j } of sparks) { const u = 2.2 * (t - 5.08) - 0.5 * j - 0.11 * ((k * 2) % 5), go = (u > 1 ? u - 1 : u); b.visible = t > 5.08 && u > 0; b.position.copy(a).lerp(c, clamp(go)); b.position.z += 0.1 * sin(PI * clamp(go)); }
    },
    names(t) {
      const turn = (p, m) => turned(p, SWING * m.push), [x, y, z] = bowAt(1.12, 0.42);
      return [{ id: 'canal', at: V(-3.15, -0.42, -0.42), dx: -105, dy: 150, near: 12 }, { id: 'shell', at: inSnail(0.6, bore(0.6) + WALL * 0.55, 0), dx: 105, dy: -60, near: 14 }, { id: 'drum', at: here(drumAt(0.55, 2.2, -0.04), t, drumGoes), dx: -50, dy: 150, near: 11 }, { id: 'hammer', at: here(V(-1.5, 2.0, 0.46), t, turn), dx: -90, dy: -110, near: 11 }, { id: 'anvil', at: here(V(-0.6, 1.95, 0.36), t, turn), dx: -8, dy: -120, near: 11 },
        { id: 'stirrup', at: here(V(x - 0.03, y, z + 0.1), t, (p, m) => V(FOOT * m.push, 0.04 * m.push, 0)), dx: 40, dy: -190, near: 9 }, { id: 'round', at: here(V(ROUND.x - 0.07, ROUND.y - 0.36, -0.1), t, roundGoes), dx: t > 3.02 && t < 4.3 ? -108 : -95, dy: t > 3.02 && t < 4.3 ? 195 : 165, near: 9 }, { id: 'nerve', at: trunk(0.86, 0, 0.42), dx: 60, dy: 80, near: 11 }];
    } };
}
