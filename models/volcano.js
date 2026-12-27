// A volcano on a round piece of ground, cut open in front, from its top down to its magma. Its moments are the steps of the picture:
// 0 at rest, a plug shuts it, 1 magma has climbed and its bubbles grown, 2 the froth has burst, 3 a coat of ash has fallen, 4 lava runs out,
// 5 it has set hard, 6 it has erupted again.
import { THREE, V, INK, paint, along } from './kit/kit.js';
import { step, clamp, smin } from './kit/field.js';
import { lines, stroke, chain, RIM, THIN } from './kit/parts.js';
const { PI, sin, cos, hypot, abs, exp, sqrt, max, min, round } = Math;

// ---- its measures. r: how far from the middle, a: the way round behind, from 0 (the cut on our right) to PI (the cut on our left)
const DISC = 7.3, LOW = -4.35, VENT = 0.62, MOUTH = 3.0, RIM_AT = 1.5;
const OPEN = [0.12, 0.42]; // the halves of the cut on our right and left stand towards us, as an open book does: so the left slope shows from outside too
const C = { ash: '#959eae', ashCut: '#dfe5ee', lava: '#d18371', lavaCut: '#f5c4b4', red: '#e2503a', straw: '#f0d8a2', cream: '#fbf3dc', green: '#6ea586', sky: '#8fc3f2', old: '#dd8f7b' };
const mixed = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t));

let seed = 11;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const grid = Array.from({ length: 4096 }, chance);
/** Smooth chance from -1 to 1. */
function noise(x, y, z = 0) {
  const [i, j, k] = [x, y, z].map(Math.floor), f = (v) => v * v * (3 - 2 * v), [u, v, w] = [f(x - i), f(y - j), f(z - k)];
  const g = (a, b, c) => grid[(((i + a) * 73 + (j + b) * 179 + (k + c) * 283) % 4096 + 4096) % 4096], l = (a, b, t) => a + (b - a) * t;
  return 2 * l(l(l(g(0, 0, 0), g(1, 0, 0), u), l(g(0, 1, 0), g(1, 1, 0), u), v), l(l(g(0, 0, 1), g(1, 0, 1), u), l(g(0, 1, 1), g(1, 1, 1), u), v), w) - 1;
}

// ---- where things stand
const turn = (a) => -OPEN[0] + (a * (PI + OPEN[0] + OPEN[1])) / PI;
/** On or in the mountain behind the cut. */
const ring = (r, a, y) => [r * cos(turn(a)), y, -r * sin(turn(a))];
/** On the cut, o in front of it. The fold in the middle is rounded off for what lies before it. */
const face = (x, y, o = 0) => {
  const s = x < 0 ? -1 : 1, w = OPEN[x < 0 ? 1 : 0];
  return [x * cos(w) - s * sin(w) * o * min(1, abs(x)), y, abs(x) * sin(w) + cos(w) * o];
};

// ---- the mountain: its height at each place, coat over coat
const cone = (r) => 8.6 * (exp(-r / 5) - exp(-6.75 / 5));
const bowl = (r) => MOUTH + (r - VENT) * 1.42;
const SIDE = 4.75; // the small cone on our right
const small = (r, a) => {
  const d = hypot(r * cos(a) - SIDE, r * sin(a)), up = 1.0 * (1 - step(0.22, 1.35, d)) ** 1.1;
  return smin(up, 0.6 + 0.9 * max(0, d - 0.1), 0.12);
};
// tongues of lava: from r0 to toe, round a, half as wide as `wide`, `thick` high
const tongue = (a, r0, toe, wide, thick, bend = 0) => ({ a, r0, toe, wide, thick, bend });
const OLD = [tongue(0, 1.2, 3.35, 0.9, 0.44), tongue(PI, 1.2, 4.35, 1.1, 0.46), tongue(2.66, 1.3, 5.2, 0.5, 0.28, 0.06), tongue(2.1, 1.45, 4.3, 0.42, 0.24, -0.05), tongue(1.3, 1.45, 5.4, 0.5, 0.26, 0.08), tongue(0.55, 1.45, 4.9, 0.42, 0.24, 0.06)];
const NEW = [tongue(PI, 1.05, 5.2, 0.5, 0.36), tongue(0, 1.05, 3.45, 0.62, 0.34), tongue(2.74, 1.05, 5.8, 0.55, 0.34, 0.06), tongue(0.62, 1.05, 5.2, 0.42, 0.3, 0.05), tongue(1.7, 1.05, 4.6, 0.42, 0.3, -0.06)];
const mid = (T, r) => (T.bend ? T.a + T.bend * sin(1.7 * r + T.a * 5) : T.a);
const half = (T, r, toe = T.toe) => (T.wide * (0.72 + 0.5 * step(T.r0, T.toe, r) + 0.12 * sin(2.6 * r + T.a * 3))) * (T.r0 > 1.1 ? 1 : 0.35 + 0.65 * step(T.r0, T.r0 + 0.45, r)) * (r > toe - 0.6 ? sqrt(max(0, 1 - 0.55 * ((r - toe + 0.6) / 0.6) ** 2)) : 1);
/** How high a tongue lies at r, s from its middle (0) to its edge (1). */
const over = (T, r, s, toe = T.toe) => {
  const b = 0.42, end = r > toe - b ? sqrt(max(0, 1 - ((r - toe + b) / b) ** 2)) : 1, start = step(T.r0 - 0.02, T.r0 + 0.3, r);
  return T.thick * (0.6 + 0.4 * step(1.5, 3.2, r)) * end * start * sqrt(max(0, 1 - s * s)) * (1 + 0.1 * sin(9 * r + 3 * s) * (1 - s * s));
};
const lying = (list, r, a) => list.reduce((m, T) => { if (r <= T.r0 || r >= T.toe) return m; const s = (abs(a - mid(T, r)) * r) / half(T, r); return s < 1 ? max(m, over(T, r, s)) : m; }, 0);

const gully = (r, a) => {
  const w = 0.35 * noise(a * 3, r * 0.9, 3), v = (n, k) => 1 - abs(sin(n * (a + w * 0.35) + k)) ** 0.75;
  return 0.3 * step(1.6, 3.1, r) * (1 - step(4.6, 6.6, r)) * v(8.5, 0.6) + 0.13 * step(2.6, 4.2, r) * (1 - step(5.6, 6.8, r)) * v(17, 1.1);
};
const notch = (r, a) => NEW.reduce((m, T) => max(m, exp(-((((a - T.a) * r) / 0.4) ** 2))), 0) * 0.2 * exp(-(((r - RIM_AT) / 0.35) ** 2));
const known = new Map();
const keep = (name, f) => (r, a) => { const key = `${name} ${r.toFixed(4)} ${a.toFixed(4)}`; if (!known.has(key)) known.set(key, f(r, a)); return known.get(key); };
/** The old ash slope, the coat under the last tongues. */
const slope = keep('slope', (r, a) => {
  const rough = 0.07 * noise(r * 2.2, a * 7, 1) * step(1.2, 2.4, r) + 0.1 * noise(a * 2.2, 5) * exp(-((r - 1.6) ** 2));
  return max(-0.03, smin(cone(r) + rough - gully(r, a) - notch(r, a) + small(r, a) - 0.4 * (1 - step(1.5, 2.5, r)), bowl(r), 0.42) - 0.05 * step(6.3, 7, r));
});
const fresh = (thick) => (r, a) => thick * (1 - 0.5 * step(2, 5.6, r)) * (1 - 0.8 * step(5.8, DISC - 0.02, r)) * (1 + 0.1 * noise(r * 1.6, a * 4, thick * 9)) * (r > DISC - 0.03 ? 0.5 : 1);
const ashA = fresh(0.52), ashB = fresh(0.5);
const S0 = keep('S0', (r, a) => slope(r, a) + lying(OLD, r, a));
const S1 = keep('S1', (r, a) => S0(r, a) * 1 + ashA(r, a) + 0.45 * gully(r, a));
const S2 = keep('S2', (r, a) => S1(r, a) + lying(NEW, r, a));
const S3 = keep('S3', (r, a) => S2(r, a) + ashB(r, a));
// the older coats, which show only in the cut: how far each lies under the slope
const under = (off, wave) => (r, a) => clamp(cone(r) - off - 0.4 * (1 - step(1.5, 2.5, r)) + 0.05 * sin(2.4 * r + wave + a), 0, max(0, slope(r, a)));
const tapered = (deep, toe, thick) => (r, a) => { const end = toe[a > 1 ? 1 : 0], b = 0.5, k = r > end ? 0 : r > end - b ? sqrt(1 - ((r - end + b) / b) ** 2) : 1; return min(max(0, slope(r, a)), deep(r, a) + thick * k); };
const L3 = under(2.95, 0), A2 = under(2.2, 1.3), L2 = tapered(A2, [3.35, 3.75], 0.58);
const lavaTwo = L2;

// ---- meshes. at(t) gives all points of one that moves
const acts = [];
const as = (id, o) => ((o.userData.id = id), o);
const sheet = (n, m, flip = false) => { const tri = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; tri.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); } return tri; };
const coloured = (rough = 0.7, coat = 0.1) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.4, envMapIntensity: 0.5 });
const MAT = { earth: coloured(0.85, 0), cut: coloured(0.8, 0), hot: coloured(0.35, 0.5), rock: coloured(0.75, 0.05), cloud: coloured(0.9, 0),
  // one plain colour for what a step is about and is red or rose: on colours at the points the page's yellow does not show
  lava: paint(C.red, { rough: 0.4, coat: 0.5 }), crust: paint(C.lava, { rough: 0.8, coat: 0 }), crustCut: paint(C.lavaCut, { rough: 0.8, coat: 0 }), gas: paint('#b9dbf8', { rough: 0.2, coat: 0.8 }) };
function skin(id, mat, at, tri, tint, { line = null, pale = false, moves = true } = {}) {
  const g = new THREE.BufferGeometry(), p = Float32Array.from(at(0).flat());
  if (!mat.vertexColors) tint = () => C.ash;
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(tri); g.computeVertexNormals();
  const col = new Float32Array(p.length), c = new THREE.Color(); for (let i = 0; i < p.length / 3; i++) c.set(tint(i, p[3 * i], p[3 * i + 1], p[3 * i + 2])).toArray(col, 3 * i);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = as(id, new THREE.Mesh(g, mat)); m.castShadow = !pale; m.receiveShadow = true;
  if (line) m.add(new THREE.Mesh(g, line));
  if (moves) acts.push((t) => p.set(at(t).flat()));
  return m;
}
const still = { moves: false };
const during = (o, ...spans) => (acts.push((t) => (o.visible = spans.some(([a, b]) => t >= a - 1e-6 && t <= b + 1e-6))), o);
/** A line on the model that moves with what it lies on: at(t) gives its points. */
function drawnLine(id, at, px = 1.25, color = INK, moves = true, lift = 0.0014) { const o = as(id, lines(chain(at(0).map((p) => V(...p))), stroke(px, color, lift))); if (moves) acts.push((t) => o.userData.set(chain(at(t).map((p) => V(...p))))); return o; }

// ---- what happens when
const ashOne = (t) => (t < 1.8 ? 1 : step(2.12, 2.95, t));
const ashTwo = (t) => (t < 4.8 ? 1 : step(5.62, 6, t));
const runs = (t) => (t < 2.8 ? 1 : clamp((t - 3.22) / 0.74));
const top = (t) => S1(VENT, 0) - S0(VENT, 0); // how much the vent has grown with the first coat
const LIFT1 = top(), LIFT2 = S3(VENT, 0) - S2(VENT, 0);
const raised = (t) => (t < 1.8 ? 0 : LIFT1 * ashOne(t)) + (t < 4.8 ? 0 : LIFT2 * ashTwo(t));
const magma = (t) => along([[0, -1.0], [0.9, 2.42], [1, 2.42], [1.22, 2.5], [1.7, -0.2], [2, -0.2], [2.9, 3.2], [3.1, 3.7], [4.0, 3.7], [4.45, 2.6], [4.9, 0.6], [5, 0.6], [5.14, 2.9], [5.25, 3.4], [5.5, 0.6], [5.75, 0.6], [6, 2.9]], t);
const room = (t) => along([[1.1, 0], [1.8, 1], [4.2, 1], [5, 0], [5.25, 0], [5.6, 1]], t); // the chamber has given some away
const lake = (t) => along([[3.0, 0], [3.3, 1], [4.1, 1], [4.75, 0]], t);

// ---- the chamber: its line in the cut
const WIDE = 4.0, MID = -2.86;
const roof = (x) => { const u = abs(x), e = sqrt(max(0, 1 - (x / WIDE) ** 2)); return MID + 0.98 * e ** 0.9 * (1 + 0.1 * sin(2.1 * x + 0.8)) + 0.62 * exp(-max(0, u - VENT) / 0.3); };
const floorOf = (x) => MID - 1.12 * sqrt(max(0, 1 - (x / WIDE) ** 2)) ** 0.9 * (1 + 0.08 * sin(1.7 * x + 2));
const shrunk = ([x, y], k) => { const u = max(0, 1 - max(0, hypot(x / WIDE, (y - MID) / 1.1) - 1) / 0.55), w = k * 0.09 * u * u * step(-1.1, -1.75, y); return [x * (1 - w * 0.9), y + (MID - y) * w * 1.5]; };

// ---- beds of rock. each line: its height at a place
const BEDS = [[0, 0], [-0.3, 0.02], [-0.98, 0.07], [-1.62, 0.08], [-2.35, 0.1], [-3.08, 0.1], [-3.76, 0.08], [LOW, 0]];
const bed = (k, x, z = 0) => BEDS[k][0] + BEDS[k][1] * (sin(0.62 * x + 0.5 * k) + 0.6 * sin(1.13 * x + 0.9 * z + k));

export function make() {
  acts.length = 0;
  const model = new THREE.Group(), add = (...all) => model.add(...all.filter(Boolean));
  const LEFT = PI, sides = [0, LEFT], X = (r, a) => (a ? -r : r);

  // ---- the ground
  const xs = []; { for (let x = -DISC; x <= DISC + 1e-6; x += DISC / 90) xs.push(x); for (let i = 0; i <= 60; i++) xs.push(-WIDE * cos((i / 60) * PI)); for (const s of [-1, 1]) for (let i = 0; i <= 10; i++) xs.push(s * (VENT + (i / 10) ** 2 * 0.5)); xs.push(0); xs.sort((a, b) => a - b); }
  const cols = xs.filter((x, i) => !i || x - xs[i - 1] > 1e-5);
  const BED = [C.green, C.straw, C.cream, C.straw, C.cream, C.straw, C.cream], bedId = (k) => (k ? 'bed2' : 'soil');
  for (let k = 0; k < BEDS.length - 1; k++) {
    const P = [], tri = [], strip = (x0, x1, f) => { const [a, b] = f(x0), [c, d] = f(x1); if (a - b < 1e-4 && c - d < 1e-4) return; const n = P.length; P.push([x0, a], [x0, b], [x1, c], [x1, d]); tri.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
    for (let i = 0; i < cols.length - 1; i++) { const [x0, x1] = [cols[i], cols[i + 1]], m = (x0 + x1) / 2, up = (x) => bed(k, x), low = (x) => bed(k + 1, x);
      if (abs(m) > WIDE) { strip(x0, x1, (x) => [up(x), max(low(x), min(up(x), MID))]); strip(x0, x1, (x) => [min(up(x), max(low(x), MID)), low(x)]); } // parted where the chamber's tip is
      else { if (abs(m) > VENT) strip(x0, x1, (x) => [up(x), max(low(x), min(up(x), roof(x)))]); strip(x0, x1, (x) => [min(up(x), max(low(x), floorOf(x))), low(x)]); } }
    const base = new THREE.Color(BED[k]);
    add(skin(bedId(k), MAT.cut, (t) => P.map((p) => face(...shrunk(p, room(t)))), tri, (i) => mixed(base, '#ffffff', k ? 0.1 : 0.05), { pale: true, moves: k > 1 }));
    // the outside of the drum
    const n = 72, out = (t) => { const o = []; for (let i = 0; i <= n; i++) for (const j of [k, k + 1]) { const a = (i / n) * PI; o.push(ring(DISC, a, bed(j, DISC * cos(a), DISC * sin(a) * (j && j < BEDS.length - 1 ? 1 : 0)))); } return o; };
    add(skin(bedId(k), MAT.earth, out, sheet(n, 1, false), () => mixed(base, '#8a7350', 0.1), { ...still, line: RIM }));
    if (k) { // the lines between them, on the cut and round the outside
      const on = (from, to) => cols.filter((x) => x >= from - 1e-6 && x <= to + 1e-6), inside = (x) => { const y = bed(k, x); return abs(x) < VENT + 1e-6 && y > MID ? true : abs(x) < WIDE && y < roof(x) && y > floorOf(x); };
      let run = []; for (const x of [...on(-DISC, DISC), null]) { if (x != null && !inside(x)) run.push(x); else { if (run.length > 1) { const xs = run; add(drawnLine('bed2', (t) => xs.map((x) => face(...shrunk([x, bed(k, x)], room(t)), 0.003)), 1, INK, k > 1)); } run = []; } }
      add(drawnLine('bed2', () => Array.from({ length: 61 }, (_, i) => { const a = (i / 60) * PI; return ring(DISC + 0.004, a, bed(k, DISC * cos(a), DISC * sin(a))); }), 0.9, INK, false));
    }
  }
  { // the edge of the cut, the bottom
    const o = []; for (let i = 0; i <= 24; i++) for (const r of [0, DISC]) o.push(ring(r, (i / 24) * PI, LOW)); add(skin('bed2', MAT.earth, () => o, sheet(24, 1, true), () => '#cbb48a', still));
    add(drawnLine('bed2', () => [face(-DISC, 0.0), face(-DISC, LOW), face(0, LOW), face(DISC, LOW), face(DISC, 0.0)], 1.3, INK, false));
  }
  { // what a rock is made of, drawn as in a book: dots in the sandstone, short dashes in the shale
    const dots = [], dash = []; for (let i = 0; i < 520; i++) { const x = -DISC + 0.15 + (2 * DISC - 0.3) * chance(), y = LOW + 0.1 + (-0.45 - LOW) * chance(); let k = 1; while (bed(k + 1, x) > y) k++; const near = min(bed(k, x) - y, y - bed(k + 1, x)); if (near < 0.12 || k < 1) continue; const e = abs(x) < WIDE + 0.3 && y < roof(clamp(x, -WIDE, WIDE)) + 0.25 && y > floorOf(clamp(x, -WIDE, WIDE)) - 0.25; if (e || abs(x) < VENT + 0.15) continue; const w = k % 2 ? 0.035 : 0.17; (k % 2 ? dots : dash).push(...chain([V(...face(x - w, y, 0.002)), V(...face(x + w, y + 0.01, 0.002))])); }
    add(as('bed2', lines(dots, stroke(1.6, '#b98f45', 0.0008))), as('bed2', lines(dash, stroke(1, '#c9ae74', 0.0008))));
  }

  // ---- the mountain's skins: the old ash with its gullies, then each new coat
  const radii = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => from + (to - from) * (i / n));
  const surface = (id, S, rs, m, tint, o = {}) => { const cells = rs.flatMap((r) => Array.from({ length: m + 1 }, (_, j) => [r, (j / m) * PI])); return skin(id, o.mat ?? MAT.earth, (t) => cells.map(([r, a], i) => (r === VENT && i <= m ? ring(r - 0.012, a, S(r, a, t) - 0.22) : ring(r, a, S(r, a, t)))), sheet(rs.length - 1, m, true), (i, x, y, z) => tint(...cells[i], y), o); };
  const ashTint = (light) => (r, a, y) => { const n = noise(r * 3, a * 9, 7) * 0.5 + noise(r * 7, a * 20, 2) * 0.3; const c = mixed(C.ash, '#5b6476', light ? 0.02 + 0.14 * n : 0.1 + 1.9 * gully(r, a) + 0.22 * n); return light ? c : c.lerp(new THREE.Color('#5b8f6f'), step(0.32, -0.02, y + 0.12 * n)); };
  const deep = (r, a) => mixed('#8a5546', C.ash, step(MOUTH - 0.2, 4.1, bowl(r)) + 0.12 * noise(a * 9, r * 5));
  add(surface('crater', slope, [VENT, ...radii(VENT, RIM_AT, 10)], 72, deep, still));
  add(surface('ash1', slope, radii(RIM_AT, DISC, 74), 220, ashTint(false), { ...still, line: RIM }));
  const coat = (id, from, to, g, first) => { const S = (r, a, t) => from(r, a) + (to(r, a) - from(r, a)) * g(t) + 0.004; const o = surface(id, S, [VENT, ...radii(VENT, RIM_AT, 7), ...radii(RIM_AT, DISC, 50).slice(1)], 130, ashTint(true), { line: RIM }); during(o, first); return o; };
  add(coat('coat1', S0, S1, ashOne, [2.12, 9]), coat('coat2', S2, S3, ashTwo, [5.62, 9]));

  // tongues on the outside. T.a at the cut: only its half behind is there
  function flow(id, T, S, mat, tint, { reach = () => 1, lift = () => 0, line = THIN } = {}) {
    const n = 34, m = 10, cut = T.a === 0 || T.a === PI, cells = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) cells.push([1 - (1 - i / n) ** 1.25, cut ? j / m : (2 * j) / m - 1]);
    const at = (toe, o) => cells.map(([u, s], q) => { const r = T.r0 + (toe - T.r0) * u, w = (s * half(T, r, toe)) / r, a = cut ? (T.a ? PI - w : w) : mid(T, r) + w; return ring(r, clamp(a, 0, PI), S(r, clamp(a, 0, PI)) + max(over(T, r, s, toe), 0) - (abs(s) > 0.99 ? 0.05 : 0) + o(q)); });
    const keys = [0.08, 0.36, 0.68, 1], forms = keys.map((k) => at(T.r0 + (T.toe - T.r0) * k, () => 0)); // a few shapes on its way, and between two of them straight on
    const speck = cells.map(([u, s]) => 0.5 + 0.5 * noise(u * 9, s * 2.5, T.a * 7));
    const pose = (t) => { const k = clamp(reach(t), keys[0], 1); let i = 0; while (i < keys.length - 2 && k > keys[i + 1]) i++; const f = (k - keys[i]) / (keys[i + 1] - keys[i]), l = lift(t); return forms[i].map((p, q) => p.map((v, c) => v + (forms[i + 1][q][c] - v) * f + (c === 1 && l ? l[0] * speck[q] + l[1] : 0))); };
    return skin(id, mat, pose, sheet(n, m, T.a !== PI), (i, x, y) => tint(cells[i][0], cells[i][1], T), { line, moves: Boolean(lift(0)) || reach !== undefined && id === 'run' });
  }
  const crust = (u, s, T) => mixed(C.lava, '#a4553f', 0.42 + 0.42 * noise(u * 14, s * 3, T.a * 3) + 0.25 * sin(u * 46 + 3 * s * s)), glow = (u, s, T) => mixed(C.red, '#f58d5e', 0.35 + 0.5 * noise(u * 8, s * 4, T.a) - 0.25 * abs(s));
  for (const T of OLD) add(flow('lava1', T, slope, MAT.rock, crust));
  const hot = (T) => during(flow('run', T, S1, MAT.lava, glow, { reach: runs }), [3.22, 4.9]);
  // It sets hard: the crust is a second skin that comes up through the first in patches.
  const sets = (t) => (t < 3.8 ? 1 : clamp((t - 4.05) / 0.75)), up = (t) => [0.09 * (1 - sets(t)) * -1, 0.018 * sets(t) - 0.012 * (1 - sets(t))];
  const cold = (T) => during(flow('run', T, S1, MAT.crust, crust, { reach: () => 1, lift: up }), [4.05, 9]);
  for (const T of NEW) add(hot(T), cold(T));

  // ---- the coats in the cut: between two heights, from the vent outwards, on both sides
  const rs = [...radii(VENT, 1.7, 26), ...radii(1.7, DISC, 120).slice(1)];
  function band(id, low, high, color, { spans, line = true, z = 0, to = DISC, grain = 0, still: rest = true, mat = MAT.cut } = {}) {
    for (const a of sides) {
      const own = rs.filter((r) => r <= to + 0.06 && high(r, a, 0) - low(r, a, 0) > (rest ? 0.004 : -1)); if (own.length < 2) continue;
      const cells = own.flatMap((r) => [[r, 0], [r, 0.5], [r, 1]]), P = (t) => cells.map(([r, s]) => { const l = low(r, a, t); return face(X(r, a), l + (high(r, a, t) - l) * s, z); });
      const o = skin(id, mat, P, sheet(own.length - 1, 2, a === 0), (i) => mixed(color, '#8b8fa0', 0.1 * noise(cells[i][0] * 6, cells[i][1] * 3 + a, 4)), { pale: true, moves: !rest });
      add(spans ? during(o, spans) : o);
      if (line) { const l = drawnLine(id, (t) => own.map((r) => face(X(r, a), high(r, a, t), z + 0.004)), 1.25, INK, !rest); add(spans ? during(l, spans) : l); }
      if (grain) { // stones in the ash, or cracks in the lava
        const list = [], n = grain === 'ash' ? 150 : 46; for (let i = 0; i < n; i++) { const r = VENT + 0.1 + (6.2 - VENT) * chance() ** 1.2, s = 0.16 + 0.68 * chance(), h = high(r, a, 0) - low(r, a, 0); if (h < 0.16) continue; list.push([r, s, h]); }
        const at = (t) => list.flatMap(([r, s, h]) => { const y = (r, s) => low(r, a, t) + (high(r, a, t) - low(r, a, t)) * s; return grain === 'ash' ? chain([V(...face(X(r - 0.025, a), y(r - 0.025, s), z + 0.003)), V(...face(X(r + 0.03, a), y(r + 0.03, s), z + 0.003))]) : chain([V(...face(X(r, a), y(r, 0.12), z + 0.003)), V(...face(X(r + 0.03 * sin(r * 40), a), y(r, 0.12 + s * 0.8), z + 0.003))]); });
        const g = as(id, lines(at(0), grain === 'ash' ? stroke(1.6, '#97a3b8', 0.0008) : stroke(1, '#d08f7d', 0.0008))); if (!rest) acts.push((t) => g.userData.set(at(t))); add(spans ? during(g, spans) : g); }
    }
  }
  const zero = () => 0, plus = (S) => (r, a) => max(0, S(r, a));
  band('lava3', zero, L3, C.lavaCut, { grain: 'lava' }); band('ash2', L3, A2, C.ashCut, { grain: 'ash' }); band('lava2', A2, lavaTwo, C.lavaCut, { grain: 'lava' }); band('ash1', lavaTwo, plus(slope), C.ashCut, { grain: 'ash' });
  band('lava1', plus(slope), plus(S0), C.lavaCut, { grain: 'lava' });
  const grown = (from, to, g) => (r, a, t) => from(r, a) + (to(r, a) - from(r, a)) * g(t);
  band('coat1', S0, grown(S0, S1, ashOne), C.ashCut, { spans: [2.12, 9], grain: 'ash', still: false }); band('coat2', S2, grown(S2, S3, ashTwo), C.ashCut, { spans: [5.62, 9], grain: 'ash', still: false });
  // the new lava in the cut
  for (const T of NEW.slice(0, 2)) {
    const us = Array.from({ length: 61 }, (_, i) => 1 - (1 - i / 60) ** 1.3), form = (k) => { const toe = T.r0 + (T.toe - T.r0) * k; return us.flatMap((u) => { const r = T.r0 + (toe - T.r0) * u, y = S1(r, T.a), h = over(T, r, 0, toe); return [[X(r, T.a), y], [X(r, T.a), y + h / 2], [X(r, T.a), y + h]]; }); }, keys = [0.08, 0.36, 0.68, 1], forms = keys.map(form);
    const at = (t) => { const k = clamp(runs(t), keys[0], 1); let i = 0; while (i < 2 && k > keys[i + 1]) i++; const f = (k - keys[i]) / (keys[i + 1] - keys[i]); return forms[i].map(([x, y], q) => [x + (forms[i + 1][q][0] - x) * f, y + (forms[i + 1][q][1] - y) * f]); };
    add(during(skin('run', MAT.lava, (t) => at(t).map(([x, y]) => face(x, y, 0.004)), sheet(60, 2, T.a === 0), (i) => mixed(C.red, '#f58d5e', 0.3 * (i % 3)), { pale: true }), [3.22, 4.9]));
    const own = forms[3].map((_, q) => 0.5 + 0.5 * noise(q * 0.23, (q % 3) * 1.7, T.a)); add(during(skin('run', MAT.crustCut, (t) => forms[3].map(([x, y], q) => face(x, y, 0.004 + 0.014 * sets(t) - (1 - sets(t)) * 0.08 * own[q] - 0.004)), sheet(60, 2, T.a === 0), () => C.lavaCut, { pale: true }), [4.05, 9]));
    add(during(drawnLine('run', (t) => at(t).filter((_, q) => q % 3 === 2).map(([x, y]) => face(x, y, 0.022))), [3.22, 9]), during(drawnLine('run', (t) => at(t).filter((_, q) => q % 3 === 0).map(([x, y]) => face(x, y, 0.022))), [3.22, 9]));
  }

  // ---- the vent: half a pipe behind the cut, its wall burnt dark, and the edges of it and of the chamber
  { const n = 14, m = 28, cells = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) cells.push([i / n, (j / m) * PI]);
    add(skin('vent', MAT.rock, (t) => cells.map(([u, a]) => ring(VENT, a, -2.3 + u * (MOUTH - 0.14 + raised(t) + 2.3))), sheet(n, m, true), (i) => mixed('#6e3a30', '#a66553', cells[i][0] ** 2), { pale: true }));
    for (const s of [-1, 1]) add(drawnLine('vent', (t) => [face(s * VENT, MOUTH + raised(t), 0.004), face(s * VENT, -1.2, 0.004)], 1.3));
    const line = [...Array.from({ length: 50 }, (_, i) => [VENT + (WIDE - VENT) * sin((i / 50) * (PI / 2)), 1]), ...Array.from({ length: 81 }, (_, i) => [WIDE * cos((i / 80) * PI), 0]), ...Array.from({ length: 51 }, (_, i) => [-(VENT + (WIDE - VENT) * sin(((50 - i) / 50) * (PI / 2))), 1])].map(([x, u]) => [x, u ? roof(x) : floorOf(x)]);
    add(drawnLine('chamber', (t) => line.map((p) => face(...shrunk(p, room(t)), 0.004)), 1.35));
    // behind the magma, dark
    add(skin('chamber', MAT.rock, (t) => line.flatMap((p) => { const [x, y] = shrunk(p, room(t)); return [face(x, y, -0.01), face(x * 0.9, MID + (y - MID) * 0.8, -0.5)]; }), sheet(line.length - 1, 1, false), (i) => (i % 2 ? '#5d2a22' : '#9a5344'), { pale: true })); }

  // ---- the magma: a body with a round front in the chamber, and a round column in the vent
  const hotTint = (x, y, z) => mixed(C.red, '#f6955f', 0.28 + 0.75 * noise(x * 0.9 + 0.6 * noise(x, y * 2, 3), y * 2.6 + 0.5 * sin(x), 6) ).lerp(new THREE.Color('#b32d20'), clamp(0.45 * noise(x * 1.3 + 4, y * 3.4 + 0.4 * sin(1.4 * x), 9) + 0.05));
  { const n = 16, m = 110, cells = [[0, 0]]; const tri = []; for (let i = 1; i <= n; i++) for (let j = 0; j < m; j++) cells.push([i / n, (j / m) * 2 * PI]); for (let j = 0; j < m; j++) { tri.push(0, 1 + j, 1 + ((j + 1) % m)); for (let i = 0; i < n - 1; i++) { const a = 1 + i * m + j, b = 1 + i * m + ((j + 1) % m), c = a + m, d = b + m; tri.push(a, c, b, b, c, d); } }
    const bent = (x) => sqrt(x * x + 0.5) - 0.25, place = ([u, w]) => { const x = WIDE * 0.985 * cos(w), edge = sin(w) > 0 ? min(roof(x), MID + 1.25) : floorOf(x); return [x * u, MID + (edge - MID) * u * 0.97]; };
    add(skin('chamber', MAT.hot, (t) => cells.map(([u, w]) => { const [x, y] = place([u, w]), q = shrunk([x, y], room(t)); return face(q[0], q[1], (0.62 * sqrt(max(0, 1 - u ** 3)) + 0.05 * noise(x * 1.5, y * 2.2, 5) * (1 - u)) - 0.02 + (1 - u ** 4) * (bent(x) - abs(x)) * sin(OPEN[x < 0 ? 1 : 0])); }), tri, (i, x, y, z) => hotTint(x, y, z), { line: THIN, pale: true })); }
  { const m = 36, rows = [...Array.from({ length: 13 }, (_, i) => [-2.3 + i * 0.1, 0, 0.56 + 0.8 * exp(-i / 2.4)]), ...Array.from({ length: 24 }, (_, i) => [-1.1, (i + 1) / 25, 0.56]), ...Array.from({ length: 9 }, (_, i) => [-1.1, 1, 0.56, (i / 8) * PI / 2])], cells = rows.flatMap((q) => Array.from({ length: m + 1 }, (_, j) => [q, (j / m) * 2 * PI]));
    const up = magma; add(skin('vent', MAT.hot, (t) => cells.map(([[y0, u, r, cap], w]) => { const y = u ? y0 + u * (max(up(t), -0.9) - 0.3 - y0) : y0, k = cap === undefined ? 1 : max(0.02, cos(cap)); return [r * k * sin(w), y + (cap ? 0.3 * sin(cap) : 0), min(r * k, 0.6) * cos(w)]; }), sheet(rows.length - 1, m, false), (i, x, y) => hotTint(x, y < -1.4 ? y : -1.4 + (y + 1.4) * 0.5), { line: THIN, pale: true })); }
  // the lake of lava in the crater
  { const yOf = (l) => MOUTH + LIFT1 - 0.05 + l * 1.02, n = 8, m = 60, cells = []; for (let i = 0; i <= n + 4; i++) for (let j = 0; j <= m; j++) cells.push([i, (j / m) * 2 * PI]);
    const at = (t) => { const l = t < 2.9 ? 1 : lake(t), y = yOf(l), R = VENT + 0.02 + l * 0.7; return cells.map(([i, w]) => { const k = i <= n ? i / n : 1, f = i > n ? (i - n) / 4 : 0, r = (R + (VENT * 0.8 - R) * f) * k, [sx, sz] = [sin(w), cos(w)]; return [r * sx, y + (i > n ? (yOf(0) - y) * f - 0.02 : -0.05 * k ** 6), (sz > 0 ? 0.62 : 1) * r * sz + abs(r * sx) * 0.12]; }); };
    add(during(skin('lake', MAT.hot, at, sheet(n + 4, m, true), (i, x, y, z) => mixed(C.red, '#f8a26c', 0.45 + 0.6 * noise(x * 3, z * 3, 2)), { line: THIN, pale: true }), [3.02, 4.75])); }
  // the way the magma comes into the chamber from below
  { const m = 24, rows = [-3.2, -3.65, -3.9, -4.15, LOW - 0.02]; add(skin('chamber', MAT.hot, () => rows.flatMap((y, i) => Array.from({ length: m + 1 }, (_, j) => { const w = -PI / 2 + (j / m) * PI, r = 0.36 + 0.3 * exp(-i * 1.4); return face(-2.5 - 0.08 * i + r * sin(w), y, 0.42 * r * cos(w)); })), sheet(4, m, true), (i, x, y) => hotTint(x * 2, y), { ...still, line: THIN, pale: true })); }

  // ---- old rock that once was magma, standing out from the cut: the dyke, the sill and the side vent
  const hard = (u, s) => mixed(C.old, '#b9604b', 0.25 + 0.4 * noise(u * 9, s * 3, 8));
  function slab(id, low, high, n = 40, out = 0.1) { const across = [[0, -0.01], [0.05, 0.6], [0.16, 1], [0.5, 1.12], [0.84, 1], [0.95, 0.6], [1, -0.01]], P = []; for (let i = 0; i <= n; i++) { const a = low(i / n), b = high(i / n), k = min(1, 5 * hypot(b[0] - a[0], b[1] - a[1])); for (const [s, o] of across) P.push(face(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, out * o * k)); } return skin(id, MAT.rock, () => P, sheet(n, 6, true), (i) => hard(((i / 7) | 0) / n, i % 7), { ...still, line: THIN, pale: true }); }
  const dyke = new THREE.CatmullRomCurve3([[-2.3, -2.2], [-2.55, -1.4], [-2.72, -0.6], [-3.0, 0.2], [-3.08, 0.85], [-3.25, 1.32]].map(([x, y]) => V(x, y, 0)));
  const edge = (s) => (u) => { const p = dyke.getPoint(u), T = dyke.getTangent(u), w = s * 0.17 * (1 - 0.92 * u ** 7) * (1 + 0.1 * sin(u * 19)); return [p.x + T.y * w, p.y - T.x * w]; };
  add(slab('dike', edge(1), edge(-1), 46, 0.04));
  const sillX = (u) => 0.68 + 4.7 * u, sillH = (u) => 0.2 * min(1, (1 - u) * 5) ** 0.6; add(slab('sill', (u) => [sillX(u), bed(2, sillX(u)) - sillH(u) * 0.8], (u) => [sillX(u), bed(2, sillX(u)) + sillH(u)], 50, 0.04));
  { const c = new THREE.CatmullRomCurve3([[0.6, -0.02], [1.6, 0.12], [2.9, 0.32], [3.95, 0.7], [4.5, 1.2], [SIDE, 1.72]].map(([x, y]) => V(x, y, 0)), false, 'centripetal'), n = 60, m = 18, P = [];
    for (let i = 0; i <= n + 3; i++) { const u = min(1, i / n), p = c.getPoint(u), T = c.getTangent(u), k = i > n ? [0.7, 0.4, 0.02][i - n - 1] : 1, r = (0.2 + 0.03 * sin(u * 21)) * k; for (let j = 0; j <= m; j++) { const w = (j / m) * 2 * PI; P.push(face(p.x - T.y * r * cos(w), p.y + T.x * r * cos(w) + (i > n ? 0.05 * (i - n) : 0), r * sin(w))); } }
    add(skin('branch', MAT.rock, () => P, sheet(n + 3, m, false), (i) => hard((i / 19 | 0) / 40, (i % 19) / 6), { ...still, line: THIN, pale: true })); }

  // ---- the plug: a long body of hard lava in the vent, whose head breaks into pieces
  const HEAD = 2.05, TOP = 3.3, LOWEST = -1.0;
  const body = (low, high, dome) => { const m = 36, rows = [[0, 0.9], [0.02, 1], ...Array.from({ length: 22 }, (_, i) => [0.02 + 0.96 * ((i + 1) / 23), 1]), ...(dome ? [[1, 1], [1, 0.93, 0.1], [1, 0.72, 0.2], [1, 0.4, 0.26], [1, 0.02, 0.28]] : [[1, 1], [1, 0.02]])], cells = rows.flatMap((q, i) => Array.from({ length: m + 1 }, (_, j) => [q, (j / m) * 2 * PI, i]));
    return [cells, (t, R = 0.585, much = 0) => cells.map(([[u, k, h = 0], w]) => { const [a, b] = [low(t), high(t)], y = a + (b - a) * u + h, r = R * k + much * noise(3 + sin(w) * 2, u * 9, cos(w) * 2); return [r * sin(w), y, r * cos(w)]; }), sheet(rows.length - 1, m, false)]; };
  const plugTint = (cells) => (i) => { const [[u], w] = cells[i]; return mixed(C.lava, '#a4553f', 0.3 + 0.55 * noise(sin(w) * 2.2 + 5, u * 8, cos(w) * 2)); };
  { const [cells, at, tri] = body((t) => LOWEST + (HEAD - 0.12 - LOWEST) * (t > 0.95 ? 0 : step(0, 0.72, t)), () => HEAD, false); add(during(skin('plug', MAT.crust, (t) => at(t, 0.585), tri, plugTint(cells), { line: THIN, pale: true }), [0, 0.7])); }
  { const lowTo = (t) => (t < 4.95 ? 0.2 : 0.2 + (HEAD + LIFT1 - 0.3) * step(5, 5.14, t)), [cells, at, tri] = body(lowTo, () => TOP + LIFT1 - 0.12, true), hardens = (t) => (t < 4 ? 1 : clamp((t - 4.3) / 0.55));
    add(during(skin('plug', MAT.crust, (t) => at(t, 0.5 + 0.09 * hardens(t), 0.09 * hardens(t) * (1 - hardens(t)) * 1.2), tri, plugTint(cells), { line: THIN, pale: true }), [4.35, 5.08])); }
  // its head: two rings of three pieces, which fly out one after the other
  const PIECE = []; for (let l = 0; l < 2; l++) for (let k = 0; k < 3; k++) PIECE.push({ l, a0: l * 0.75 - 0.9 + (k * 2 * PI) / 3 + 0.2 * sin(k * 5 + l), a1: l * 0.75 - 0.9 + ((k + 1) * 2 * PI) / 3 + 0.2 * sin((k + 1) * 5 + l) });
  PIECE.forEach(({ l, a0, a1 }, k) => {
    const n = 6, h = 2, y0 = HEAD + l * 0.68, y1 = l ? TOP : HEAD + 0.68, P = [], tri = [], last = k % 3 === 2 ? a0 : a0; const R = 0.585;
    const top = (r, w) => (l ? 0.26 * sqrt(max(0, 1 - (r / 0.6) ** 2)) : 0) + 0.05 * sin(5 * w + 2 * r); // rough where it breaks
    const quad = (pts) => { const o = P.length; P.push(...pts); tri.push(o, o + 1, o + 2, o, o + 2, o + 3); }, pt = (r, w, u) => { const a = y0 + (l ? 0.05 * sin(5 * w + 2 * r) : 0), b = y1 + top(r, w); return [r * sin(w), a + (b - a) * u, r * cos(w)]; };
    for (let i = 0; i < n; i++) { const [w0, w1] = [last + ((a1 - a0) * i) / n, last + ((a1 - a0) * (i + 1)) / n]; for (let j = 0; j < h; j++) quad([pt(R, w0, j / h), pt(R, w1, j / h), pt(R, w1, (j + 1) / h), pt(R, w0, (j + 1) / h)]); for (let j = 0; j < h; j++) { const [r0, r1] = [0.02 + ((R - 0.02) * j) / h, 0.02 + ((R - 0.02) * (j + 1)) / h]; quad([pt(r0, w0, 1), pt(r1, w0, 1), pt(r1, w1, 1), pt(r0, w1, 1)]); quad([pt(r0, w1, 0), pt(r1, w1, 0), pt(r1, w0, 0), pt(r0, w0, 0)]); } }
    for (const [w, s] of [[a0, 1], [a1, -1]]) for (let j = 0; j < h; j++) { const [r0, r1] = [0.02 + ((R - 0.02) * j) / h, 0.02 + ((R - 0.02) * (j + 1)) / h], q = [pt(r0, w, 0), pt(r1, w, 0), pt(r1, w, 1), pt(r0, w, 1)]; quad(s > 0 ? q : q.reverse()); }
    const am = (a0 + a1) / 2, dir = [sin(am), cos(am)], axis = V(cos(am), 0, -sin(am)), mid3 = V(0.3 * dir[0], (y0 + y1) / 2, 0.3 * dir[1]), q = new THREE.Quaternion(), v = V(0, 0, 0), sideways = (k % 2 ? 1 : -1) * (1.6 + 0.5 * k);
    const at = (t) => { const again = t > 3, s = again ? t - 5.06 : t, base = again ? LIFT1 - 0.1 : 0, crack = step(0.45, 1, again ? s * 9 : s), fly = min(0.65, again ? max(0, s - 0.1) * 1.6 : max(0, s - 1.02)); q.setFromAxisAngle(axis, 0.24 * crack * (l ? 1 : 0.5) + 6 * fly);
      const move = [dir[0] * crack * (l ? 0.2 : 0.1) + sideways * 2.6 * fly, base + crack * (l ? 0.62 : 0.3) + 15 * fly - 19 * fly * fly, dir[1] * crack * (l ? 0.12 : 0.05) - 1.6 * fly]; return P.map((p) => { v.set(...p).sub(mid3).applyQuaternion(q).add(mid3); return [v.x + move[0], v.y + move[1], v.z + move[2]]; }); };
    add(during(skin('plug', MAT.crust, at, tri, (i, x, y, z) => (hypot(x, z) > 0.55 ? mixed(C.lava, '#a4553f', 0.3 + 0.55 * noise(x * 3.8 + 5, y * 2.4, z * 3.8)) : mixed(C.lavaCut, C.lava, 0.3)), { line: THIN, pale: true }), [0, 1.6], [5.1, 5.5]));
  });

  // ---- bubbles: tiny low down, larger and larger the higher they are
  const ball = (fine) => { const p = new THREE.IcosahedronGeometry(1, fine).attributes.position.array, known = new Map(), pts = [], tri = []; for (let i = 0; i < p.length; i += 3) { const key = [p[i], p[i + 1], p[i + 2]].map((v) => v.toFixed(4)).join(); if (!known.has(key)) { known.set(key, pts.length); pts.push([p[i], p[i + 1], p[i + 2]]); } tri.push(known.get(key)); } return { pts, tri }; }, BALL = [1, 2, 3].map(ball);
  const front = ({ pts, tri }) => { const now = new Map(), P = [], out = []; for (let i = 0; i < tri.length; i += 3) { const f = [tri[i], tri[i + 1], tri[i + 2]]; if (f.every((k) => pts[k][2] < -0.35)) continue; for (const k of f) { if (!now.has(k)) { now.set(k, P.length); P.push(pts[k]); } out.push(now.get(k)); } } return { pts: P, tri: out }; }, HALF = BALL.map(front); // the back of a bubble lies in the magma
  const bubbles = [[-0.2, -1.15, 0.045], [0.18, -1.0, 0.05], [-0.05, -0.8, 0.06], [0.3, -0.68, 0.065], [-0.32, -0.6, 0.07], [0.05, -0.42, 0.08], [-0.24, -0.2, 0.09], [0.28, -0.18, 0.1], [0.0, 0.06, 0.11], [-0.33, 0.28, 0.125], [0.29, 0.3, 0.14], [-0.06, 0.54, 0.155], [0.33, 0.78, 0.175], [-0.3, 0.86, 0.19], [0.1, 1.18, 0.215], [-0.32, 1.45, 0.225], [0.3, 1.62, 0.255], [-0.15, 2.02, 0.33]];
  bubbles.forEach(([x, y, r], k) => {
    const unit = HALF[r > 0.17 ? 2 : r > 0.09 ? 1 : 0], low = -1.1 + 0.022 * k, z = sqrt(max(0, 0.56 ** 2 - x * x)) * (r > 0.2 ? 0.92 : 0.98), high = y > -0.35;
    const at = (t) => { let [cy, R] = [y, r]; if (t > 0.03 && t < 1) { const g = step(0.05, 0.98, t); cy = low + (y - low) * g; R = 0.035 + (r - 0.035) * g ** 1.5; } else if (t >= 1) { const g = clamp((t - 1) / 0.45); cy = high ? y + 2.6 * g : y + 0.5 * clamp((t - 2) / 0.5); R = high ? r * (1 + 0.35 * g) : r * (1 - 0.95 * clamp((t - 2.0) / 0.5)); } return unit.pts.map(([a, b, c]) => [x + a * R, cy + b * R, z + c * R * 0.8]); };
    add(during(skin('gas14', MAT.gas, at, unit.tri, (i) => mixed('#8fc3f2', '#e4f2ff', 0.5 + 0.5 * unit.pts[i][1]), { line: THIN, pale: true }), [0.05, high ? 1.3 + 0.1 * (y / 2) : 2.45]));
  });

  // ---- lumps: round balls with smaller bulges, which make the column and the cloud
  function lumps(id, list, at, spans, tint, { bulge = 0.09, mat = MAT.cloud, line = THIN, unit = BALL[2] } = {}) {
    const fine = list.map((_, k) => unit.pts.map(([a, b, c]) => { const w = 1 + bulge * (abs(sin(3.1 * a + k) + sin(3.4 * b + 2 * k) + sin(3.7 * c + 1.3 * k)) - 0.9); return [a * w, b * w, c * w]; })), P = (t) => list.flatMap((l, k) => { const [x, y, z, r] = at(l, t, k); return fine[k].map(([a, b, c]) => [x + a * r, y + b * r, z + c * r]); });
    const N = unit.pts.length, rest = P(0), where = list.map((l, k) => at(l, 0, k)), buried = rest.map(([x, y, z], i) => where.some(([a, b, c, r], k) => k !== ((i / N) | 0) && hypot(x - a, y - b, z - c) < r * 0.72)), tri = list.flatMap((_, k) => unit.tri.map((i) => i + k * N)), left = []; for (let i = 0; i < tri.length; i += 3) if (!(buried[tri[i]] && buried[tri[i + 1]] && buried[tri[i + 2]])) left.push(tri[i], tri[i + 1], tri[i + 2]);
    return during(skin(id, mat, P, left, (i, x, y, z) => tint(((i / N) | 0), unit.pts[i % N], y), { line, pale: true }), ...spans);
  }
  const grey = (k, [a, b], y) => mixed('#8b95a9', '#d5dbe6', 0.5 + 0.42 * b + 0.12 * sin(k * 7) - 0.1 * a);
  const COLUMN = []; for (let i = 0; i < 13; i++) { const u = i / 12, y = 2.75 + u * 3.5, w = 0.42 + 0.5 * u ** 1.4 + (i % 2) * 0.05; COLUMN.push([(i % 2 ? 0.2 : -0.2) * (0.7 + u), y, 0.12 * sin(i * 2.4), w]); }
  const second = (t) => (t > 4 ? { up: LIFT1 + 0.35, s: t < 5.5 ? 1 + (t - 5.12) / 0.4 : 2 + (t - 5.5) * 2 } : { up: 0, s: t }); // the second time, all of it within one step
  const rising = ([x, y, z, r], t) => { const { up, s } = second(t < 0.9 ? 2 : t), g = step(1.12, 1.62, s), away = clamp((s - 2.02) / 0.3); return [x * (0.6 + 0.4 * g), 2.4 + (y - 2.4) * g + up + (6.6 - y) * away * 1, z, r * (0.45 + 0.55 * g) * (1 - 0.35 * away)]; };
  const eruption = [[1.14, 2.3], [5.18, 5.66]];
  add(lumps('column', COLUMN, rising, eruption, grey));
  // in the vent: gas that rushes up, with torn bits of magma in it
  const JET = Array.from({ length: 11 }, (_, i) => [(i % 2 ? 0.13 : -0.13), -0.05 + i * 0.29, 0.06 * sin(i * 3), 0.4 + 0.03 * sin(i * 5)]), rush = ([x, y, z, r], t) => { const { up, s } = second(t < 0.9 ? 2 : t), g = step(1.1, 1.5, s); return [x, 2.4 + (y - 2.4) * g + up * step(1, 3, y), z, r * (0.6 + 0.4 * g) * (1 - 0.6 * clamp((s - 2.02) / 0.3))]; };
  add(lumps('jet', JET, rush, eruption, (k, [, b]) => mixed('#aab4c4', '#eef2f7', 0.5 + 0.45 * b), { unit: BALL[1] }));
  const shard = ball(0);
  const torn = (id, list, at, spans, color, line = THIN) => { const own = list.flatMap((l, k) => shard.pts.map(([a, b, c]) => { const j = (q) => 1 + 0.75 * noise(a * 3 + k * 3.1 + 9 * l[0], b * 3 + q, c * 3 + k + l[0]); return [a * j(1) * 1.15, b * j(1) * 0.85, c * j(1)]; })), n = shard.pts.length, P = (t) => list.flatMap((l, k) => { const [x, y, z, r] = at(l, t, k); return own.slice(k * n, k * n + n).map(([a, b, c]) => [x + a * r, y + b * r, z + c * r]); }); return during(skin(id, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, envMapIntensity: 0.5 }), P, list.flatMap((_, k) => shard.tri.map((i) => i + k * n)), (i) => mixed(color, '#ffffff', 0.12 * (i % 3)), { line, pale: true }), ...spans); };
  add(torn('jet', Array.from({ length: 13 }, (_, i) => [0.36 * sin(i * 2.1), 0.05 + i * 0.235, 0.46 + 0.05 * cos(i * 3), 0.1 + 0.045 * (i % 3)]), rush, eruption, C.red));
  // The cloud: small over the crater, then a wide head, then a thin and wider one that sinks as ash.
  const CLOUD = []; for (const [y, z, w, n, r] of [[6.0, 0.1, 1.5, 4, 0.72], [6.6, 0.4, 3.2, 7, 0.92], [6.55, -1.0, 3.7, 6, 0.95], [7.35, -0.1, 2.6, 6, 0.9], [7.25, -1.4, 2.7, 4, 0.95], [7.85, -0.6, 1.2, 3, 0.75]]) for (let i = 0; i < n; i++) { const u = n > 1 ? (2 * i) / (n - 1) - 1 : 0; CLOUD.push([u * w + 0.12 * sin(9 * i + y), y + 0.16 * sin(5 * i + 3 * y) - 0.28 * u * u, z + 0.25 * cos(4 * i + y), r * (1 - 0.24 * abs(u) + 0.1 * sin(7 * i + y))]); }
  const drift = ([x, y, z, r], t, k) => { const { s } = second(t < 0.9 ? 2 : t), g = step(1.3, 1.98, s), d = step(2.05, 2.95, s), off = t < 4 ? clamp((s - 3) / 0.35) : 0, b = [0.25 * x * (0.3 + 0.7 * g) + 0.75 * x * g, 5.0 + (y - 5.0) * g, z * g, r * (0.35 + 0.65 * g)]; return [b[0] * (1 + 0.3 * d + 0.3 * off), b[1] + d * (0.45 - 0.35 * (y - 7)) + 0.5 * off, b[2], b[3] * (1 - 0.18 * d) * (1 - 0.9 * off)]; };
  add(lumps('cloud', CLOUD, drift, [[1.34, 3.3], [5.32, 6]], grey));
  // Torn magma that is thrown out, and falls on the slopes.
  const thrown = [[-2.9, 9.6, 0.27], [2.7, 9.9, 0.26], [-4.4, 9.8, 0.24], [4.3, 9.6, 0.25], [-1.9, 8.6, 0.19], [3.3, 8.7, 0.18], [-5.6, 10.6, 0.2], [5.7, 10.4, 0.21]];
  thrown.forEach(([vx, vy, r], k) => { const start = 1.2 + 0.05 * (k % 4), at = (l, t) => { const { up, s } = second(t < 0.9 ? 2 : t), f = clamp(s - start, 0, 1.25); return [0.1 * vx + vx * f, 3.6 + up + vy * f - 11.5 * f * f, -0.35 - 0.7 * f, r]; }; add(torn('bomb1', [[vx, vy, r]], at, [[start + 0.02, 2.4], [5.12 + (start - 1) * 0.4, 5.7]], C.red)); });
  // Ash that falls, in loose showers one over the other. Below the slope the mountain hides it.
  for (let q = 0; q < 6; q++) {
    const list = Array.from({ length: 18 }, () => { let x, z; do { x = -6.6 + 13.2 * chance(); z = 0.95 * abs(x) * sin(OPEN[x < 0 ? 1 : 0]) - 0.3 - 1.8 * chance(); } while (abs(x) < 1.7); return [x, 0.55 + q * 0.92 + 0.9 * chance(), z, 0.09 + 0.055 * chance()]; });
    const at = ([x, y, z, r], t) => { const s = second(t < 0.9 ? 3 : t).s; return [x, y + 7 * (3 - s), z, r]; }, first = 3 - (6.1 - (1.45 + q * 0.92)) / 7;
    add(torn('fall1', list, at, [[max(2.1, first), 3 + 0.1 * (q + 1)], [min(5.98, 5.5 + (max(2.1, first) - 2) / 2), 6]], '#7d889c', null));
  }

  const on = (r, a, S) => { const p = ring(r, a, S(r, a) + 0.02); return V(...p); }, cut = (x, y) => V(...face(x, y, 0.03));
  const view = { yaw: -0.16, pitch: 0.265, dist: 34, look: V(0, 1.45, 0), reach: 7.6 };
  return { model, steps: 6, floor: LOW, view,
    lit: { cloud: 0.25, column: 0.25, gas14: 0.3, run: 0.3, coat1: 0.3, coat2: 0.3, plug: 0.35 }, small: { plug: { at: V(0.1, 1.5, 0.64), room: 0.5, beside: [-215, -120], during: [[0, 0.35], [4.75, 5.15]] } }, times: [1400, 1800, 1500, 1800, 1500, 2800],
    simplified: 'Not to scale. A real vent is far thinner, and most bubbles are tiny and sit inside the magma. The chamber lies kilometres down. Slopes are gentler, and one eruption adds far less. Wind really drops more ash on one side. Magma and plug are shown whole, not cut.',
    pose(t) { for (const act of acts) act(t); },
    names(t) {
      const r = raised(t);
      return [{ id: 'cloud', at: on(1.62, 2.6, (a, b) => slope(a, b) + r).lerp(V(-1.9, 6.75, 0.75), max(step(1.05, 1.6, t) - step(3, 3.4, t), step(5.15, 5.6, t))), dx: -170, dy: -40 - 30 * (1 - max(step(1.05, 1.6, t) - step(3, 3.4, t), step(5.15, 5.6, t))), near: 21 }, { id: 'crater', at: on(1.02, 2.3, (a, b) => slope(a, b) + r), spots: [on(1.3, 2.2, (a, b) => slope(a, b) + r)], dx: 170, dy: -60, near: 12 },
        { id: 'ash1', at: cut(-2.35, 2.12), spots: [on(4, 2.3, S0)], dx: -210, dy: -40, near: 12 }, { id: 'lava2', at: cut(2.1, 1.62), spots: [], dx: 230, dy: -70, near: 12 },
        { id: 'gas14', at: V(-0.1, along([[0, -1.15], [1, 1.95], [1.4, -0.7], [6, -0.7]], t), 0.75), dx: -230, dy: along([[0, 30], [1, 105], [1.4, 30]], t), near: 10 }, { id: 'branch', at: cut(3.9, 0.68).add(V(0, 0, 0.18)), dx: 190, dy: -40, near: 12 },
        { id: 'vent', at: V(0.45, 0.35, 0.4), dx: 250, dy: 60, near: 14 }, { id: 'chamber', at: V(...face(-1.9, -3.0, 0.65)), dx: -200, dy: 20, near: 16 }];
    } };
}
