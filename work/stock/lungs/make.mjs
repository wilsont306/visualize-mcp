// Writes picture.json beside it: node make.mjs [other.json]. Lengths are about centimetres (but for the air sacs); x to the right, y up, seen from the front.
import { writeFileSync } from 'node:fs';
const r2 = (v) => Math.round(v * 100) / 100;
const all = (points) => points.map((p) => p.map(r2));
const mix = (a, b, t) => a + (b - a) * t;
const step = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The height of a line of points at x. */
const over = (line) => (x) => { const i = Math.max(1, line.findIndex((p) => p[0] >= x) < 0 ? line.length - 1 : line.findIndex((p) => p[0] >= x)); const [a, b] = [line[i - 1], line[i]]; return mix(a[1], b[1], Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0])))); };
/** A line made smooth (through its points). */
function smooth(line, per = 6) {
  const out = [];
  for (let i = 1; i < line.length; i++) {
    const [p0, p1, p2, p3] = [line[Math.max(0, i - 2)], line[i - 1], line[i], line[Math.min(line.length - 1, i + 1)]];
    for (let k = 0; k < per; k++) { const t = k / per; out.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t ** 3))); }
  }
  return [...out, line.at(-1)];
}
const mirror = (half) => [...half, ...half.map(([x, y]) => [-x, y]).reverse()];

// ---- Outlines of what is made of many round pieces (the tree of tubes, the bunch of sacs): the line where the distance to all of them is `by`
const capsule = ([ax, ay], [bx, by], ra, rb = ra) => (x, y) => { const [dx, dy] = [bx - ax, by - ay]; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + dx * t - x, ay + dy * t - y) - mix(ra, rb, t); };
const union = (fs) => (x, y) => fs.reduce((m, f) => Math.min(m, f(x, y)), Infinity);
function outline(f, [x0, y0, x1, y1], by = 0, tol = 0.03, s = 0.1) {
  const [nx, ny] = [Math.ceil((x1 - x0) / s), Math.ceil((y1 - y0) / s)];
  const v = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => f(x0 + i * s, y0 + j * s) - by));
  const next = new Map();
  const at = (i, j, k, l) => { const t = v[j][i] / (v[j][i] - v[l][k]); return [x0 + (i + (k - i) * t) * s, y0 + (j + (l - j) * t) * s]; };
  const key = (i, j, k, l) => (j < l || (j === l && i < k) ? `${i},${j},${k},${l}` : `${k},${l},${i},${j}`);
  const place = new Map();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    const cross = [];
    for (let e = 0; e < 4; e++) { const [a, b] = [c[e], c[(e + 1) % 4]]; const [va, vb] = [v[a[1]][a[0]] < 0, v[b[1]][b[0]] < 0]; if (va !== vb) { const id = key(...a, ...b); place.set(id, at(...a, ...b)); cross.push([id, va]); } }
    // from where one goes out of the inside to where one comes in again
    const [outs, ins] = [cross.filter((q) => q[1]), cross.filter((q) => !q[1])];
    outs.forEach((q, n) => next.set(q[0], ins[n][0]));
  }
  let best = [];
  const seen = new Set();
  for (const from of next.keys()) { if (seen.has(from)) continue; const l = []; let k = from; while (k && !seen.has(k)) { seen.add(k); l.push(place.get(k)); k = next.get(k); } if (l.length > best.length) best = l; }
  const thin = (l) => { if (l.length < 3) return l; const [a, b] = [l[0], l.at(-1)]; let [far, i] = [0, 0]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9; for (let q = 1; q < l.length - 1; q++) { const e = Math.abs((b[0] - a[0]) * (l[q][1] - a[1]) - (b[1] - a[1]) * (l[q][0] - a[0])) / d; if (e > far) [far, i] = [e, q]; } return far > tol ? [...thin(l.slice(0, i + 1)).slice(0, -1), ...thin(l.slice(i))] : [a, b]; };
  const half = best.length >> 1;
  return [...thin(best.slice(0, half + 1)).slice(0, -1), ...thin([...best.slice(half), best[0]]).slice(0, -1)];
}

// ---- The diaphragm: the upper side of its right half, from the middle outwards; loose and tight
const DOME = [smooth([[0, -7.5], [3, -7.1], [6.8, -6.3], [9.6, -7.2], [11.6, -9.4], [12.85, -11.9], [13.4, -14.1]]), smooth([[0, -9.1], [3, -9.4], [6.8, -9.9], [9.6, -10.9], [11.6, -12.4], [12.75, -13.3], [13.4, -14.1]])];
const floor = DOME.map(over);
const APEX = 12.4;
/** Where a place in the chest is when the diaphragm is d tight and the ribs are r lifted. */
function to([x, y], { d, r }) {
  const a = Math.abs(x);
  const low = floor[0](Math.min(a, 12.9));
  const down = d * (low - floor[1](Math.min(a, 12.9))) * Math.max(0, (APEX - y) / (APEX - low)) ** 1.4;
  const wide = step(a, 0.5, 6);
  // The ribs lift the diaphragm only at its feet, where it hangs on them. Its dome stays down, and between the two everything stretches.
  const share = Math.max(0, Math.min(1, (y - low) / (APEX - low)));
  return [x * (1 + 0.06 * r * wide * step(y, 15, 2)), y - down + 1.2 * r * wide * mix(share, 1, step(a, 9.6, 13.2))];
}
/** The wall and what is in it: only the ribs move it. */
const ribs = ([x, y], { r }) => to([x, y], { d: 0, r });

// ---- The chest wall, from the top to the bottom
const IN = smooth([[5.6, 13.4], [7, 12.7], [9.2, 10.9], [11.3, 7.6], [12.6, 3], [13.2, -2], [13.45, -8], [13.4, -14.3]], 3);
const OUT = smooth([[5.6, 13.65], [8.9, 13.45], [10.8, 11.9], [13, 8], [14.4, 3], [15.1, -2], [15.4, -8], [15.35, -14.3]], 3);
const width = (line) => over(line.map(([x, y]) => [-y, x]));
const inner = (y) => width(IN)(-y);
const outer = (y) => width(OUT)(-y);
const RIBS = [13.2, 10.7, 7.8, 4.8, 1.8, -1.2, -4.2, -7.2, -10.2, -13.3];
// The muscle begins at the first rib: above that one there is none.
const WALL = mirror([[inner(13.2), 13.2], [outer(13.2), 13.2], ...OUT.filter(([, y]) => y < 13)]);
const CHEST = mirror([[5.6, 14.6], ...IN, [13.4, -14.8]]);
const MUSCLE = mirror([1.1, 0.3, -0.5].map((y) => [outer(y), y]));
const rib = (y, s) => { const [w, h, c] = [outer(y) - 0.3, 0.72, 0.4]; const [cy, wide] = [ribs([13, y], s)[1], ribs([w, y], s)[0]]; return mirror([[wide - c, cy + h], [wide - 0.1, cy + h - 0.12], [wide, cy + h - c], [wide, cy - h + c], [wide - 0.1, cy - h + 0.12], [wide - c, cy - h]]); };

const dome = ({ d, r }) => DOME[0].map((p, i) => ribs([p[0], mix(p[1], DOME[1][i][1], d)], { r }));
/** The same line, so much further in. */
const under = (line, by) => line.map((p, i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return i ? [Math.max(0.01, p[0] + ((b[1] - a[1]) / l) * by), p[1] - ((b[0] - a[0]) / l) * by] : [0, p[1] - by]; });
const DIA = 1;
const diaphragm = (s) => mirror(dome(s));
const belly = (s) => { const l = under(dome(s), DIA); return mirror([...l.slice(0, -1), [l.at(-1)[0], l.at(-1)[1] - 0.6]]); };

// ---- The lungs. Upper side and outer side follow the wall, the lower side follows the diaphragm
const GAP = 0.32;
function lung(side, s) {
  const outside = IN.filter(([, y]) => y < 12.3 && y > -9.6).map(([x, y]) => [x - GAP, y]);
  const tip = [[13, -10.6], [12.72, -11]];
  const base = DOME[0].filter(([x]) => x < 12.45 && x > (side < 0 ? 3.2 : 6.4)).map(([x, y]) => [x + 0.1, y + GAP + 0.1]).reverse();
  const middle = side < 0
    ? [[3.05, -6.2], [2.75, -4], [2.95, -1.5], [2.5, 1], [2.3, 3.6], [2.7, 6], [2.95, 9], [3.6, 11.4], [4.9, 12.35]]
    : [[6.7, -5.5], [7.25, -4.4], [7.1, -2.6], [5.9, -0.6], [4, 1], [2.9, 2.6], [2.6, 4.2], [2.9, 6.3], [3, 9], [3.6, 11.4], [4.9, 12.35]];
  return smooth([...outside.filter((_, i) => i % 3 === 0), ...tip, ...base.filter((_, i) => i % 3 === 0), ...middle, [6.2, 12.4]], 3).slice(0, -1).map(([x, y]) => to([x * side, y], s));
}

// ---- The tubes: [from, to, how thick at both ends, how wide inside at both ends], all as radii. The last twigs are hollow only where they begin.
const MAIN = [
  [[0, 11], [0, 6.3], 1.5, 1.45],
  [[0, 6.3], [-3.3, 2.7], 1.12, 1.05], [[-3.3, 2.7], [-5.2, -0.7], 1.05, 0.9],
  [[0, 6.3], [4.3, 3.5], 1.05, 1], [[4.3, 3.5], [7.7, 0.4], 1, 0.9],
];
const twig = (a, b) => [a, b, 0.44, 0.16];
// One outline for each lobe: how deep such a part is, is worked out on 44 by 44 places over it. One for a whole lung would be too coarse and get holes.
const LOBES = {
  RU: [[[-2.4, 3.8], [-5.2, 6.1], 0.85, 0.8, 0.5, 0.47], [[-5.2, 6.1], [-5.7, 9], 0.76, 0.6, 0.47, 0.4], [[-5.2, 6.1], [-8.3, 7], 0.68, 0.5, 0.4, 0.3], twig([-5.7, 9], [-4.6, 11]), twig([-5.7, 9], [-7.1, 10.8]), twig([-8.3, 7], [-9.6, 8.7]), twig([-8.3, 7], [-10.8, 6])],
  RM: [[[-3.95, 1.12], [-8, 0.9], 0.72, 0.5, 0.42, 0.3], twig([-8, 0.9], [-10.7, 2.1]), twig([-8, 0.9], [-11.3, -0.8])],
  RL: [[[-4.2, 1.1], [-5.2, -0.7], 0.95, 0.88, 0.6, 0.6], [[-5.2, -0.7], [-5, -3.6], 0.66, 0.48, 0.38, 0.28], [[-5.2, -0.7], [-8.2, -3.4], 0.85, 0.65, 0.5, 0.42], twig([-5, -3.6], [-4, -5.4]), twig([-5, -3.6], [-6.1, -5.1]), twig([-8.2, -3.4], [-7.9, -5.3]), twig([-8.2, -3.4], [-10.9, -5.8]), twig([-8.2, -3.4], [-11.2, -3])],
  LU: [[[4.3, 3.5], [6.2, 6.3], 0.85, 0.78, 0.5, 0.47], [[6.2, 6.3], [5.7, 9], 0.74, 0.6, 0.47, 0.4], [[6.2, 6.3], [8.9, 6.9], 0.66, 0.5, 0.4, 0.3], twig([5.7, 9], [4.6, 11]), twig([5.7, 9], [7.1, 10.8]), twig([8.9, 6.9], [9.9, 8.6]), twig([8.9, 6.9], [11.2, 5.6])],
  LL: [[[6.4, 1.58], [7.7, 0.4], 0.95, 0.88, 0.6, 0.6], [[7.7, 0.4], [9.2, -3.4], 0.85, 0.65, 0.5, 0.42], twig([7.7, 0.4], [11.6, 1.6]), twig([8.5, -1.5], [11.7, -2.1]), twig([9.2, -3.4], [8.3, -5.4]), twig([9.2, -3.4], [11.4, -5.6])],
};
const NECK = 7.6; // here the windpipe ends and the bronchi begin
const PIPE = [[-1.5, 20.6], [-1.5, NECK], [1.5, NECK], [1.5, 20.6]];
const FRAME = [-14, -8, 14, 13];
const skinOf = (list) => outline(union(list.map(([a, b, p, q]) => capsule(a, b, p, q))), FRAME, 0, 0.035);
const roomOf = (list) => outline(union(list.map(([a, b, , , u, w]) => (u ? capsule(a, b, u, w) : capsule(a, [mix(a[0], b[0], 0.55), mix(a[1], b[1], 0.55)], 0.2, 0.02)))), FRAME, 0, 0.02, 0.05);
const TUBES = { ...Object.fromEntries(Object.entries(LOBES).map(([k, l]) => [`tree${k}`, skinOf(l)])), treeM: skinOf(MAIN).map(([x, y]) => [x, Math.min(y, NECK + 2)]) };
const ROOMS = Object.fromEntries(Object.entries(LOBES).map(([k, l]) => [`room${k}`, roomOf(l)]));
const LOBE = Object.keys(LOBES).map((k) => `tree${k}`);
// How the windpipe and the two bronchi are hollow: [the way, how wide]
const BORES = [
  [[[0, 22], [0, 6.2]], 1.95],
  // The first goes round the fork into the left one: two pipes that met right in the fork would leave a ragged edge there. It is a hair wider, so that the beginning of the second lies inside it.
  [[[-5.05, -0.43], [-3.3, 2.7], [0, 6.3], [4.3, 3.5]], 1.3], [[[0, 6.3], [4.3, 3.5], [7.5, 0.58]], 1.25],
];
/** The first ends, and the second begins, on the straight piece between the fork and the left lung, wherever that has moved to. */
const boreAt = (i, s) => { const l = BORES[i][0].map((p) => to(p, s)); const on = (a, b, t) => [0, 1].map((c) => mix(a[c], b[c], t)); if (i === 1) l[3] = on(l[2], l[3], 0.4); if (i === 2) l[0] = on(l[0], l[1], 0.3); return all(l); };
const ringAt = (y, { d }) => { const c = to([-1.27, y], { d, r: 0 }); return all([[-1.27, c[1] - 0.42], [-1.27, c[1] + 0.42]]); };
const RINGS = [18.9, 16.6, 14.3, 12, 9.7];
const HEART = smooth([[0, 1.3], [-1.5, 1.2], [-2.4, 0], [-2.5, -2], [-1.7, -3.9], [0.4, -5.2], [3, -6], [5.1, -6.2], [6.2, -5.5], [6, -3.9], [5, -1.9], [3.7, 0.3], [2.4, 1.35], [0, 1.3]], 4).slice(0, -1);
const STUBS = { cava: [[[-1.4, 1], [-1.35, 2.7]], 1, 'blue'], aorta: [[[0, 1.1], [0.1, 3.3]], 1.4, 'red'], artery: [[[1.3, 1.1], [1.75, 2.6]], 1.25, 'blue'] };
const SINK = 2.3; // so far the heart goes down with the diaphragm it rests on
const heart = ({ d }) => HEART.map(([x, y]) => [x, y - SINK * d]);

// ---- The air: where each ball is at rest; the map of the chest takes it along
const BALL = 0.8; // it has to fit into the tubes
const AIR = [[-7.4, 8.9], [-9.4, 4.9], [-6.3, 4.5], [-8.8, -2], [-10.7, -4.25], [7.6, 9], [11, 3.8], [8.2, 4.3], [10.6, -0.6], [9.9, -5.7]];
// The ways of new air: from outside, through the tubes, to its place in the lung. In the lung they move with it.
const WAYS = {
  a: [[-3.4, 22.6], [-1.6, 22.2], [-0.2, 20.5], [0, 18], [0, 6.3], [-2.6, 3.5], [-5.2, 6.1], [-5.55, 8.1]],
  b: [[-1.2, 24.4], [-0.3, 22.4], [0, 20], [0, 18], [0, 6.3], [-3.3, 2.7], [-5.2, -0.7], [-7.7, -2.95]],
  c: [[1.2, 24.4], [0.3, 22.4], [0, 20], [0, 18], [0, 6.3], [4.3, 3.5], [6.2, 6.3], [5.85, 8.2]],
  e: [[3.4, 22.6], [1.6, 22.2], [0.2, 20.5], [0, 18], [0, 6.3], [4.3, 3.5], [7.7, 0.4], [8.95, -2.77]],
};
// Where each new ball is on its way: at rest, diaphragm tight, air in, ribs lifted
const FLOW = { a1: [0, 0, 1, 1], b1: [0, 0, 0.62, 0.86], b2: [0.27, 0.27, 1, 1], c1: [0, 0, 0.45, 0.63], c2: [0.45, 0.45, 1, 1], e1: [0, 0, 1, 1], a2: [0.07, 0.07, 0.32, 0.87], e2: [0.13, 0.13, 0.23, 0.85] };

// ---- The air sacs, hugely enlarged: one bunch, cut open, with the blood vessel round it
const C = [20, 13.2];
const SACS = [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = ((i - 3) * 47 - 90) * (Math.PI / 180); return [C[0] + 2.9 * Math.cos(a), C[1] + 2.9 * Math.sin(a)]; });
const bunch = union([...SACS.map((p) => capsule(p, p, 1.36)), capsule(C, C, 1.7)]);
/** The bunch, `by` larger all round, with a neck in its middle that goes up into the tube. */
const sacsBy = (by, up) => (x, y) => Math.min(bunch(x, y) - by, capsule(C, [C[0], C[1] + up], 0.75 + by)(x, y));
const BOX = [C[0] - 8, C[1] - 7, C[0] + 8, C[1] + 13];
const TOP = C[1] + 7.6;
const SKIN = 0.3;
// Wall and hollow both open into the tube. The wall has to end inside the lower end of the tube: any higher it shows through behind it, any lower there is a hole.
const sacOut = outline(sacsBy(SKIN, 2.4), BOX);
const sacIn = outline(sacsBy(0, 4.4), BOX);
const DUCT = [[C[0], C[1] + 3], [C[0], TOP]];
const DUCT_IN = [[C[0], C[1] + 1.4], [C[0], TOP + 0.6]];
const MIDDLE = 1.2; // so far from the sac's room is the middle of the vessel
/** A place on a line, 0 to 1. */
const onto = (line, t) => { const run = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1])); let left = t * run.reduce((a, b) => a + b, 0); const i = Math.max(0, run.findIndex((l) => (left -= l) <= 1e-9)); return [0, 1].map((c) => mix(line[i + 1][c], line[i][c], -left / run[i])); };
/** The way of the blood: the middle of the vessel, from the upper left round to the upper right. */
const SHIFT = 0.13;
const BLOOD = (() => {
  const l = outline(sacsBy(0, 9.5), BOX, MIDDLE).filter(([x, y]) => y < C[1] + 3.6 && !(y > C[1] && Math.abs(x - C[0]) < 2.4));
  const angle = ([x, y]) => (Math.atan2(y - C[1], x - C[0]) * 180) / Math.PI;
  const from = l.map((p) => [(450 - angle(p)) % 360, p]).sort((a, b) => b[0] - a[0]).map((q) => q[1]);
  // evenly, and without the sharp corners between two sacs
  const line = [[C[0] - 2.75, C[1] + 7], [C[0] - 2.75, C[1] + 5.4], ...from, [C[0] + 2.75, C[1] + 5.4], [C[0] + 2.75, C[1] + 7]];
  let run = Array.from({ length: 41 }, (_, i) => onto(line, i / 40));
  for (let pass = 0; pass < 3; pass++) run = run.map((p, i) => (i && i < 40 ? p.map((v, c) => (run[i - 1][c] + 2 * v + run[i + 1][c]) / 4) : p));
  for (const i of [19, 21]) run[i][1] = run[20][1]; // level at the bottom, where blue meets red
  return run;
})();
const grow = ({ d, r }) => 1 + 0.045 * d + 0.025 * r;
// Where the blood runs: nearer the sacs than the middle of the vessel. The wall to the air is thin, and the outer one thick enough for the dot of a name.
const STREAM = BLOOD.map((p, i) => { const [a, b] = [BLOOD[Math.max(0, i - 1)], BLOOD[Math.min(40, i + 1)]]; const [u, v] = [b[0] - a[0], b[1] - a[1]]; const n = Math.hypot(u, v); return [p[0] - v / n * SHIFT, p[1] + u / n * SHIFT]; });
const HALF = [BLOOD.slice(0, 21), BLOOD.slice(20)];
const sac = (points, s) => all(points.map(([x, y]) => [C[0] + (x - C[0]) * grow(s), C[1] + (y - C[1]) * grow(s)]));

const S = { rest: { d: 0, r: 0 }, tight: { d: 1, r: 0 }, wide: { d: 1, r: 1 } };
const map = (points, s) => all(points.map((p) => to(p, s)));
const path = (id, points, more) => ({ id, shape: 'path', points: all(points), ...more });
const CELLS = [[0.05, 0.17], [0.17, 0.29], [0.29, 0.41], [0.41, 0.55], [0.6, 0.72], [0.78, 0.9]];
const inBlood = (t) => onto(STREAM, t);
const near = (x, y) => [C[0] + x, C[1] + y];
// Oxygen and carbon dioxide: where they are before they change places, after it, and breathed out: from under the mouth of the tube, or they cut through its wall
const GAS = {
  ox1: [near(0.75, -0.35), near(0.75, -0.35), near(0.75, -0.35)], ox2: [near(1.7, 1.1), inBlood(0.81), inBlood(0.81)], ox3: [near(1.3, -1.7), inBlood(0.64), inBlood(0.64)], ox4: [near(0, -2.4), inBlood(0.48), inBlood(0.48)],
  co1: [inBlood(0.11), near(-0.2, 0.6), near(0, 8.7)], co2: [inBlood(0.23), near(-2, -0.7), near(-0.4, 0.5)], co3: [inBlood(0.35), near(-0.75, -2.15), near(0, 5.8)],
};
const arrow = (id, ...points) => ({ id, shape: 'arrow', points, hide: true });

const RIB = 5; // which one has the name
const R = S.rest;
const parts = [
  path('wall', WALL, { round: 'standing', tone: 'red' }),
  ...RIBS.map((y, i) => path(`rib${i + 1}`, rib(y, R), { in: 'wall', round: 'standing', tone: 'cream', ...(i === RIB && { name: 'Rib', about: 'A curved bone. All of them together are the cage that guards the lungs.' }) })),
  // From near a part without a name goes by the name of what it is in. So the wall has none, or each rib would be called a muscle: this one piece of it has.
  path('muscle', MUSCLE, { in: 'wall', round: 'standing', tone: 'red', name: 'Intercostal muscle', about: 'Muscle between the ribs. It lifts them when you breathe in.' }),
  path('chest', CHEST, { empty: true, in: ['wall', 'muscle', ...RIBS.map((_, i) => `rib${i + 1}`)], round: 'standing' }),
  path('dia', diaphragm(R), { in: 'chest', round: 'standing', tone: 'red', name: 'Diaphragm', about: 'A sheet of muscle. It closes the chest off from the belly.' }),
  path('belly', belly(R), { empty: true, in: 'dia', round: 'standing' }),
  ...Object.entries(STUBS).map(([id, [points, wide, tone]]) => ({ id, in: 'chest', shape: 'pipe', points, wide, tone })),
  path('heart', heart(R), { in: 'chest', round: 'all', tone: 'red', small: 'Heart', about: 'It lies between the lungs. Its vessels are cut short here.' }),
  path('lungR', lung(-1, R), { in: 'chest', round: 'all', cut: true, tone: 'rose', name: 'Right lung', about: 'It is on the left, as when someone faces you. A soft sponge of tiny air sacs.' }),
  path('lungL', lung(1, R), { in: 'chest', round: 'all', cut: true, tone: 'rose', small: 'Left lung', about: 'A little smaller than the right one: the heart needs room too.' }),
  ...Object.entries(TUBES).map(([id, l]) => path(id, l, { in: id === 'treeM' ? ['chest', 'lungR', 'lungL', ...LOBE] : ['chest', id[4] === 'R' ? 'lungR' : 'lungL'], round: 'all', tone: 'sky', deep: id === 'treeM' ? 2 : id === 'treeRL' || id === 'treeLL' ? 1.6 : 1.2 })),
  path('pipe', PIPE, { in: ['chest', 'treeM'], round: 'standing', tone: 'sky' }),
  ...Object.entries(ROOMS).map(([id, l]) => path(id, l, { empty: true, in: [`tree${id.slice(4)}`, 'treeM'], round: 'all', deep: id === 'roomRL' ? 0.6 : id === 'roomLL' ? 0.5 : 0.35 })),
  ...BORES.map(([, wide], i) => ({ id: `bore${i}`, empty: true, in: i ? ['treeM', i === 1 ? 'treeRL' : 'treeLL'] : ['pipe', 'treeM'], shape: 'pipe', points: boreAt(i, R), wide, ...(!i && { name: 'Windpipe', about: 'The way in and out for all the air. Books call it the trachea.' }), ...(i === 2 && { name: 'Bronchus', about: 'The windpipe forks into two bronchi. They fork again and again, like branches.' }) })),
  ...RINGS.map((y, i) => ({ id: `ring${i + 1}`, in: ['pipe', 'chest'], shape: 'pipe', points: ringAt(y, R), wide: 0.46, row: { n: 2, step: 2.54 }, tone: 'cream', ...(i === 2 && { small: 'Cartilage ring', about: 'Firm but bendy, like the tip of your nose. Keeps the windpipe open. Open behind.' }) })),
  ...AIR.map((at, i) => ({ id: `air${i + 1}`, in: i > 4 ? 'lungL' : 'lungR', shape: 'oval', at, size: [BALL, BALL], tone: 'white' })),
  { id: 'outside', shape: 'oval', at: [-5.3, 21.2], size: [BALL, BALL], tone: 'white', row: { n: 2, step: 10.6 } },
  ...Object.entries(WAYS).map(([id, points]) => ({ id: `way${id}`, shape: 'line', points, hide: true })),
  ...Object.entries(FLOW).map(([id, [go]]) => ({ id: `new${id}`, in: ['pipe', 'treeM', ...LOBE, 'lungR', 'lungL'], shape: 'oval', along: `way${id[0]}`, go, size: [BALL, BALL], tone: 'white' })),
  path('sacs', sacOut, { round: 'all', tone: 'rose' }),
  path('sacRoom', sacIn, { empty: true, in: 'sacs', name: 'Air sacs', about: 'Tiny bubbles at the ends of the thinnest tubes. Books call them alveoli.' }),
  { id: 'duct', in: 'sacs', shape: 'pipe', points: all(DUCT), wide: 2.1, tone: 'sky', small: 'Bronchiole', about: 'The thinnest kind of tube. It brings air to the sacs and takes it away.' },
  { id: 'ductRoom', empty: true, in: ['duct', 'sacs'], shape: 'pipe', points: all(DUCT_IN), wide: 1.5 },
  ({ id: 'capIn', shape: 'pipe', points: all(HALF[0]), wide: 1.7, tone: 'blue', small: 'Blood coming in', about: 'It has less oxygen than it had. Books draw it blue. Really it is dark red.' }),
  ({ id: 'capOut', shape: 'pipe', points: all(HALF[1]), wide: 1.7, tone: 'red', name: 'Capillary', about: 'A very thin blood vessel. Blue blood comes in on the left, red goes out here.' }),
  ({ id: 'blood', shape: 'pipe', points: all([[STREAM[0][0], STREAM[0][1] + 0.5], ...STREAM.slice(1, -1), [STREAM[40][0], STREAM[40][1] + 0.5]]), wide: 1.15, empty: true, in: ['capIn', 'capOut'] }),
  { id: 'wayBlood', shape: 'line', points: all(STREAM), hide: true },
  ...CELLS.map(([go], i) => ({ id: `cell${i + 1}`, in: 'blood', shape: 'oval', along: 'wayBlood', go, size: [0.85, 0.85], tone: i > 3 ? 'red' : 'blue', ...(i === 4 && { small: 'Red blood cell', about: 'It carries oxygen from the lungs to every part of the body.' }) })),
  ...Object.entries(GAS).map(([id, [at]]) => ({ id, in: ['sacRoom', 'sacs', 'duct', 'ductRoom', 'capIn', 'capOut', 'blood'], shape: 'oval', at: at.map(r2), size: [0.7, 0.7], tone: id[0] === 'o' ? 'green' : 'grey', ...(id === 'ox1' && { small: 'Oxygen', about: 'The part of the air that the body needs.' }), ...(id === 'co2' && { small: 'Carbon dioxide', about: 'A gas the body wants to get rid of. The blood brings it here.' }) })),
  { ...arrow('down', [-5, -11.7], [-5, -15]), row: { n: 2, step: 10 } },
  { ...arrow('up', [-5, -13.5], [-5, -9]), row: { n: 2, step: 10 } },
  arrow('lift1', [-18, -11.8], [-19.15, -8.4]), arrow('lift2', [18, -11.8], [19.15, -8.4]),
  { id: 'zoom', shape: 'line', points: [[11.6, 6.4], near(-5.05, -4.1)], hide: true },
];
const change = (s, n) => ({
  wall: { points: all(WALL.map((p) => ribs(p, s))) }, muscle: { points: all(MUSCLE.map((p) => ribs(p, s))) },
  ...Object.fromEntries(RIBS.map((y, i) => [`rib${i + 1}`, { points: all(rib(y, s)) }])),
  chest: { points: all(CHEST.map((p) => ribs(p, s))) },
  dia: { points: all(diaphragm(s)) }, belly: { points: all(belly(s)) }, heart: { points: all(heart(s)) },
  lungR: { points: all(lung(-1, s)) }, lungL: { points: all(lung(1, s)) },
  pipe: { points: map(PIPE, s) }, ...Object.fromEntries(Object.entries({ ...TUBES, ...ROOMS }).map(([id, l]) => [id, { points: map(l, s) }])),
  ...Object.fromEntries(Object.entries(STUBS).map(([id, [points]]) => [id, { points: all(points.map(([x, y]) => [x, y - SINK * s.d])) }])),
  ...Object.fromEntries(BORES.map((_, i) => [`bore${i}`, { points: boreAt(i, s) }])),
  ...Object.fromEntries(RINGS.map((y, i) => [`ring${i + 1}`, { points: ringAt(y, s) }])),
  ...Object.fromEntries(AIR.map((at, i) => [`air${i + 1}`, { at: to(at, s).map(r2) }])),
  ...Object.fromEntries(Object.entries(WAYS).map(([id, points]) => [`way${id}`, { points: map(points, s) }])),
  sacs: { points: sac(sacOut, s) }, sacRoom: { points: sac(sacIn, s) }, duct: { points: sac(DUCT, s) }, ductRoom: { points: sac(DUCT_IN, s) }, capIn: { points: sac(HALF[0], s) }, capOut: { points: sac(HALF[1], s) }, blood: { points: sac([[STREAM[0][0], STREAM[0][1] + 0.5], ...STREAM.slice(1, -1), [STREAM[40][0], STREAM[40][1] + 0.5]], s) }, wayBlood: { points: sac(STREAM, s) },
});
const flow = (n) => Object.fromEntries(Object.entries(FLOW).map(([id, go]) => [`new${id}`, { go: go[n] }]));
const cells = Object.fromEntries(CELLS.map(([, go], i) => [`cell${i + 1}`, { go, ...(i === 3 && { tone: 'red' }) }]));
const gas = (n, s) => Object.fromEntries(Object.entries(GAS).map(([id, at]) => [id, { at: sac([at[n]], s)[0] }]));
const picture = {
  v: 1,
  id: 'lungs',
  checked: {
    on: '2026-12-25',
    sources: [
      { title: 'OpenStax, Anatomy and Physiology 2e: 22.3 The Process of Breathing', url: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/22-3-the-process-of-breathing' },
      { title: 'OpenStax, Biology 2e: 39.3 Breathing', url: 'https://openstax.org/books/biology-2e/pages/39-3-breathing' },
    ],
  },
  caption: 'A chest cut open, from the front, just after breathing out. White balls are air. Top right: air sacs, hugely enlarged.',
  simplified: 'A ball stands for much air. Left out: the lungs’ sponge, most tubes, backbone, breastbone, belly. The capillary and the gap round the lungs are far too wide.',
  guess: {
    q: 'You take a deep breath. What makes {lungR} larger?',
    options: ['Air rushes in and blows it up like a balloon', '{dia} flattens, and {lungR} stretches with it', '{dia} arches up and pumps air into {lungR}'],
    answer: 1,
    because: '{dia} is a muscle. When it tightens it flattens, so there is more room in the chest. {lungR} clings to the chest and is pulled along. New air comes only because of that.',
    after: 1,
  },
  parts,
  stages: [
    { do: 'Tighten the diaphragm', then: 'It flattens, and both lungs stretch down with it', change: { ...change(S.tight), ...gas(0, S.tight) }, show: ['down'], lit: ['dia'] },
    { do: 'Let the air follow', then: 'Air flows down the windpipe into the lungs', say: 'The air inside has more room now, so it presses less than the air outside. That pushes new air in, as into a squeezed bottle when you let go. In your body both happen at once.', change: flow(2), hide: ['down'], lit: Object.keys(FLOW).filter((id) => FLOW[id][2] !== FLOW[id][1]).map((id) => `new${id}`) },
    { do: 'Lift the ribs as well', then: 'The chest gets wider, and more air flows in', say: 'The muscles between the ribs pull them up and out, like the handle of a bucket: lift it, and it swings outwards. The lungs stretch along again, and air follows again.', change: { ...change(S.wide), ...flow(3), ...gas(0, S.wide) }, show: ['lift1', 'lift2'], lit: RIBS.map((_, i) => `rib${i + 1}`) },
    { do: 'Look into the air sacs', then: 'Oxygen goes into the blood, carbon dioxide comes out', say: 'The wall between air and blood is far thinner than a hair, so gases slip through. Oxygen (green in 3D) goes in, and the blood turns bright red. Carbon dioxide (grey) comes out.', change: { ...cells, ...gas(1, S.wide) }, show: ['zoom'], hide: ['lift1', 'lift2'], lit: ['sacs'] },
    { do: 'Breathe out', then: 'The diaphragm rises, the lungs shrink, and air flows out', say: 'Both muscles just let go. The lungs are stretchy like a rubber band: they shrink by themselves and press the air out. In calm breathing no muscle has to push.', change: { ...change(S.rest), ...flow(0), ...gas(2, S.rest) }, show: ['up'], hide: ['zoom'], lit: ['dia'] },
  ],
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), `${JSON.stringify(picture)}\n`);
console.log(parts.length, 'parts', ...Object.entries({ ...TUBES, ...ROOMS }).map(([k, l]) => `${k} ${l.length}`), 'sacs', sacOut.length, sacIn.length, 'lung', lung(-1, R).length);
