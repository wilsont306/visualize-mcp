// Writes picture.json beside it: node make.mjs [other.json]. One unit is about 10 micrometres in the block; the pore on the right is larger. x to the right, y up.
import { writeFileSync } from 'node:fs';
const r2 = (v) => Math.round(v * 100) / 100;
const all = (points) => points.map((p) => p.map(r2));
const TAU = 2 * Math.PI;
const hidden = (id, points) => ({ id, shape: 'line', hide: true, points: all(points) });

// ---- The block of leaf: skin below, air with spongy cells, palisade cells, skin above
const WIDE = 16, LOW = 1.7, PAL = [8.2, 13.75], TOP = [13.9, 15.7], DEEP = 6;
const block = [
  { id: 'inside', shape: 'box', at: [WIDE / 2, (LOW + TOP[0]) / 2], size: [WIDE, TOP[0] - LOW], deep: DEEP, tone: 'sky' },
  { id: 'air', name: 'Air space', about: 'Gaps full of air. They all join up and lead to the pore.', empty: true, in: 'inside', shape: 'box', at: [WIDE / 2, (LOW + TOP[0]) / 2], size: [WIDE, TOP[0] - LOW], deep: DEEP * 0.75 },
  { id: 'upper', name: 'Upper epidermis', about: 'The leaf’s upper skin, mostly one cell thick. The wax on it keeps water in.', shape: 'box', at: [WIDE / 2, (TOP[0] + TOP[1]) / 2], size: [WIDE, TOP[1] - TOP[0]], deep: DEEP, tone: 'cream' },
  { id: 'upperCells', empty: true, in: 'upper', shape: 'box', at: [1.8, TOP[0] + 0.74], size: [2.84, 1.14], corner: 0.5, deep: 1.2, row: { n: 5, step: 3.1 } },
  { id: 'wax', shape: 'box', at: [WIDE / 2, TOP[1] + 0.17], size: [WIDE, 0.34], deep: DEEP, tone: 'straw' },
];

// ---- The pore, cut through. grown: 0 limp, 1 full of water
const PORE = 11;
const guardCut = (side, grown, wall = 0) => {
  const near = 0.05 + 0.5 * grown + wall, far = 1.7 + 0.45 * grown - wall, high = 0.62 + 0.2 * grown - wall;
  const cx = (near + far) / 2, half = (far - near) / 2;
  return all(Array.from({ length: 24 }, (_, i) => { const a = (TAU * i) / 24, c = Math.cos(a), s = Math.sin(a); return [PORE + side * (cx + half * Math.sign(c) * Math.abs(c) ** 0.8), LOW / 2 + high * Math.sign(s) * Math.abs(s) ** 0.8]; }));
};
const holeCut = (grown) => { const w = 1.72 + 0.39 * grown; return all([[PORE - w, -0.5], [PORE + w, -0.5], [PORE + w, LOW], [PORE - w, LOW]]); };
const lower = [
  { id: 'lower', small: 'Lower epidermis', about: 'The leaf’s lower skin. Most of the pores are in it.', shape: 'box', at: [WIDE / 2, LOW / 2], size: [WIDE, LOW], deep: DEEP, tone: 'cream' },
  { id: 'lowerCell1', empty: true, in: 'lower', shape: 'box', at: [14.6, LOW / 2], size: [2.4, 1.24], corner: 0.5, deep: 1.2 },
  { id: 'lowerCells', empty: true, in: 'lower', shape: 'box', at: [1.55, LOW / 2], size: [2.64, 1.24], corner: 0.5, deep: 1.2, row: { n: 3, step: 2.86 } },
  { id: 'gap', empty: true, in: 'lower', shape: 'path', points: holeCut(0), deep: 2.4 },
  { id: 'cutL', small: 'Guard cell, cut open', about: 'One of the same two cells as on the right.', in: 'gap', shape: 'path', points: guardCut(-1, 0), deep: 2.4, tone: 'green' },
  { id: 'cutR', in: 'gap', shape: 'path', points: guardCut(1, 0), deep: 2.4, tone: 'green' },
  { id: 'cutLRoom', empty: true, in: 'cutL', shape: 'path', points: guardCut(-1, 0, 0.2), deep: 1.4 },
  { id: 'cutRRoom', empty: true, in: 'cutR', shape: 'path', points: guardCut(1, 0, 0.2), deep: 1.4 },
];

// ---- Palisade cells: seven columns side by side, green grains along their walls
const N = 7, STEP = 2.27, FIRST = (WIDE - (N - 1) * STEP) / 2;
const column = (i) => FIRST + i * STEP;
const row = { n: N, step: STEP };
const mid = (PAL[0] + PAL[1]) / 2, high = PAL[1] - PAL[0];
const grain = (id, x, y, more) => ({ id, in: 'palRoom', shape: 'oval', at: [r2(FIRST + x), r2(y)], size: [0.44, 0.8], deep: 0.6, tone: 'green', row, ...more });
const palisade = [
  { id: 'pal', name: 'Palisade cell', about: 'A tall green cell. They stand side by side, like the posts of a fence.', in: 'air', shape: 'box', at: [r2(FIRST), mid], size: [2.12, high], corner: 0.75, round: 'standing', cut: true, tone: 'green', row },
  { id: 'palRoom', empty: true, in: 'pal', shape: 'box', at: [r2(FIRST), r2(mid - 0.06)], size: [1.76, r2(high - 0.5)], corner: 0.6, round: 'standing', row },
  // The large one is where sugar is made; to its right there is room for what goes in and comes out.
  grain('grain1', -0.4, 12.2, { name: 'Chloroplast', about: 'A green grain. In here light, water and carbon dioxide become sugar.', size: [0.85, 1.85], deep: 0.9 }),
  grain('grain2', 0.62, 10.9), grain('grain3', -0.62, 10.3), grain('grain4', 0.62, 9.9),
];

// ---- Spongy cells: lumpy, with gaps between
const blob = ([x, y], [w, h], turn, lump, shrink = 0) => {
  const ps = Array.from({ length: 28 }, (_, i) => { const a = (TAU * i) / 28, r = 1 + lump * Math.cos(3 * a + turn) + lump * 0.5 * Math.cos(2 * a + 2 * turn); return [r * Math.cos(a), r * Math.sin(a)]; });
  const [x0, x1, y0, y1] = [Math.min(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1])), Math.max(...ps.map((p) => p[1]))];
  return all(ps.map(([a, b]) => [x - w / 2 + shrink + ((a - x0) / (x1 - x0)) * (w - 2 * shrink), y - h / 2 + shrink + ((b - y0) / (y1 - y0)) * (h - 2 * shrink)]));
};
// middle, size, how it is turned, and where its grain is (one each: there may be no more than 140 things; `free` moves it inwards until it is clear of the wall)
const SPONGE = [
  [[1.25, 6.65], [2.3, 3], 0.4, [-0.4, 0.6]],
  [[1.3, 3.45], [2.4, 3.4], 2, [-0.45, 0.5]],
  [[4.3, 6.5], [2.2, 3.3], 1.2, [-0.3, 0.6]],
  [[7.95, 6.7], [2.9, 2.9], 3, [-0.4, 0.45]],
  [[8.0, 3.45], [2.5, 3.5], 5, [-0.35, 0.6]],
  [[11.55, 2.9], [3.7, 2.4], 5.5, [-0.8, 0]],
  [[14.85, 6.6], [2.2, 3.1], 4, [-0.3, 0.6]],
  [[14.8, 3.35], [2.3, 3.3], 1.6, [0.35, 0.6]],
];
const GRAIN = [0.85, 0.55], CLEAR = 0.08;
const toEdge = (loop, x, y) => {
  let least = Infinity, odd = false;
  loop.forEach(([ax, ay], i) => {
    const [bx, by] = loop[(i + 1) % loop.length], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    least = Math.min(least, Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y));
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) odd = !odd;
  });
  return odd ? least : -least;
};
const free = (room, [x, y], [dx, dy]) => {
  const fits = (k) => Array.from({ length: 32 }, (_, i) => (TAU * i) / 32).every((a) => toEdge(room, x + k * dx + (GRAIN[0] / 2) * Math.cos(a), y + k * dy + (GRAIN[1] / 2) * Math.sin(a)) >= CLEAR);
  for (let k = 1; k >= 0; k -= 0.05) if (fits(k)) return [r2(x + k * dx), r2(y + k * dy)];
  throw new Error(`no room for the grain at ${x}, ${y}`);
};
for (const c of SPONGE) { c[0][0] = WIDE - c[0][0]; c[3][0] *= -1; }
const wall = (i) => (i === 7 ? 0.38 : 0.27); // the cell with the name has a thicker wall: there the line of its name ends
const spongy = SPONGE.flatMap(([at, size, turn, grain], i) => [
  { id: `sp${i + 1}`, in: 'air', shape: 'path', points: blob(at, size, turn, 0.09), deep: 2.4, tone: 'green', ...(i === 7 && { name: 'Spongy cell', about: 'A lumpy green cell. These lie loosely, with air between them.' }) },
  { id: `sp${i + 1}Room`, empty: true, in: `sp${i + 1}`, shape: 'path', points: blob(at, size, turn, 0.09, wall(i)), deep: 1.6 },
  { id: `sg${i + 1}`, in: `sp${i + 1}Room`, shape: 'oval', at: free(blob(at, size, turn, 0.09, wall(i)), at, grain), size: GRAIN, deep: 0.6, tone: 'green' },
]);

// ---- The vein: tubes for water above, tubes for sugar below
const V = [4.55, 6.15], VR = 2.12;
const WATER = [[-0.92, 0.35], [0, 1.02], [0.92, 0.35]].map(([x, y]) => [r2(V[0] + x), r2(V[1] + y)]);
const SUGAR = [[-0.95, -0.72], [0, -1.32], [0.95, -0.72]].map(([x, y]) => [r2(V[0] + x), r2(V[1] + y)]);
const vein = [
  { id: 'vein', name: 'Vein', about: 'A bundle of thin tubes. It leads back into the stem.', in: 'air', shape: 'oval', at: V, size: [2 * VR, 2 * VR], deep: DEEP * 0.75, tone: 'cream' },
  ...WATER.flatMap((at, i) => [
    { id: `xy${i + 1}`, in: 'vein', shape: 'oval', at, size: [1.02, 1.02], deep: 1.8, tone: 'blue', ...(i === 0 && { small: 'Water tube', about: 'It brings water from the roots. Books say xylem.' }) },
    { id: `xy${i + 1}Room`, empty: true, in: `xy${i + 1}`, shape: 'oval', at, size: [0.76, 0.76], deep: 1.7 },
  ]),
  ...SUGAR.flatMap((at, i) => [
    { id: `ph${i + 1}`, in: 'vein', shape: 'oval', at, size: [1, 1], deep: 1.8, tone: 'straw', ...(i === 0 && { small: 'Sugar tube', about: 'It carries sugar to all of the plant. Books say phloem.' }) },
    { id: `ph${i + 1}Room`, empty: true, in: `ph${i + 1}`, shape: 'oval', at, size: [0.76, 0.76], deep: 1.7 },
  ]),
];

// ---- The same pore from below, larger
const Q = [21.4, 12.1], LONG = 3.6, SLIT = 2.4;
const lens = (y, wide, long) => (Math.abs(y) >= long ? 0 : wide * (1 - (y / long) ** 2) ** 0.75);
// A full cell is thicker than a limp one, and yet the gap is wider: 1.48 thick and 1.72, the gap 0.72 and 1.8.
const outer = (grown) => 1.84 + 0.78 * grown;
const bean = (side, grown) => {
  const out = outer(grown), gap = 0.36 + 0.54 * grown, n = 12;
  const back = Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (i / n - 0.5); return [side * out * Math.cos(a) ** 0.85, LONG * Math.sin(a)]; });
  const inner = Array.from({ length: n + 1 }, (_, i) => { const y = LONG * 0.97 * (1 - (2 * i) / n); return [side * Math.max(0.01, lens(y, gap, SLIT)), y]; });
  return all([...back, ...inner].map(([x, y]) => [Q[0] + x, Q[1] + y]));
};
const LAP = 0.06; // the hole is so much smaller than the two cells in it: else its marker shows round them
const both = (grown) => { const out = outer(grown); return all(Array.from({ length: 28 }, (_, i) => { const a = (TAU * i) / 28, c = Math.cos(a); return [Q[0] + (out - LAP) * Math.sign(c) * Math.abs(c) ** 0.85, Q[1] + (LONG - LAP) * Math.sin(a)]; })); };
const at = (x, y) => [r2(Q[0] + x), r2(Q[1] + y)];
const poly = (...points) => points.map(([x, y]) => at(x, y * 1.14));
/** The skin cells round the two: they give water to them and make room. s: how far a point goes along with the guard cell's back. */
const skin = (grown) => {
  const d = outer(grown) - outer(1), p = (x, y, s = 0) => [x + s * d, y];
  return {
    skin1: poly(p(-3.6, 3.6), p(-3.1, 4), p(-0.6, 4.05), p(1.4, 4), p(1.8, 3.2, 0.2), p(0, 3.35), p(-1.6, 3, -0.4), p(-2.5, 2.1, -0.8), p(-3.5, 1.9)),
    skin2: poly(p(3.75, 2.2), p(3.75, 3.6), p(2.4, 4), p(2.3, 3.3, 0.3), p(2.9, 2.2, 0.8), p(2.86, 0, 1), p(2.93, -1.4, 0.9), p(3.75, -1.6), p(3.78, 0)),
    skin3: poly(p(-3.75, 1.4), p(-2.9, 1.6, -0.8), p(-2.86, 0, -1), p(-2.93, -1.4, -0.9), p(-3.75, -1.6), p(-3.78, 0)),
    skin4: poly(p(3.6, -3.6), p(3.1, -4), p(0.6, -4.05), p(-3.1, -4), p(-3.6, -3.6), p(-3.5, -2.1), p(-2.4, -2.2, -0.8), p(-1.6, -3, -0.4), p(0, -3.35), p(1.6, -3, 0.4), p(2.4, -2.2, 0.8), p(3.5, -2.1)),
  };
};
const below = [
  { id: 'patch', shape: 'box', at: Q, size: [8.2, 9.9], corner: 1, deep: 1.6, tone: 'cream' },
  ...Object.entries(skin(0)).map(([id, points]) => ({ id, empty: true, in: 'patch', shape: 'path', points, smooth: true, deep: 0.5 })),
  { id: 'stoma', name: 'Stoma', about: 'A pore, the leaf’s mouth. Books say stoma, and stomata for many.', empty: true, in: 'patch', shape: 'path', points: both(0), deep: 1.6 },
  { id: 'guardL', name: 'Guard cell', about: 'Two of them lie round each pore. They open and shut it.', in: 'stoma', shape: 'path', points: bean(-1, 0), deep: 1.2, tone: 'green' },
  { id: 'guardR', in: 'stoma', shape: 'path', points: bean(1, 0), deep: 1.2, tone: 'green' },
];
/** Four drops that go from the skin cells beside into the two guard cells, and back: an upper and a lower pair. */
const SIP = { out: 3.2, in: 1.4 }; // inside the cell when it is limp and when it is full
const sips = [1, -1].map((s, i) => ({ id: `sip${i + 1}`, in: ['patch', 'skin2', 'skin3', 'stoma', 'guardL', 'guardR'], shape: 'oval', size: [0.75, 0.75], tone: 'blue', at: at(-SIP.out, 0.75 * s), row: { n: 2, step: 2 * SIP.out } }));
const sip = (where) => Object.fromEntries([1, -1].flatMap((s, i) => [-1, 1].map((side, k) => [`sip${i + 1}.${k + 1}`, { at: at(SIP[where] * side, 0.75 * s) }])));

// ---- What goes in and out
const C5 = r2(column(5)), C4 = r2(column(4)), C3 = r2(column(3)), C2 = r2(column(2));
// Each of the two cells gets one of carbon dioxide and one of water, and gives one sugar and one oxygen. All go into the large grain and come out of it.
const H = 9.1; // the height at which things go from cell to cell: there the cells are closest
const upA = [[PORE, -0.3], [PORE, 2.2], [12.6, 3.6], [13.2, 5], [13.2, 7.6], [C5 + 0.1, 9], [C5, 10], [C5, 11.1], [C5 + 0.4, 11.9], [C5 + 0.4, 12.5], [C5 - 0.4, 12.5]];
const upB = [[PORE, -0.3], [PORE, 2.2], [10.3, 3.8], [10.05, 5.2], [10.05, 7.6], [C4, 9], [C4, 10], [C4, 11.1], [C4 + 0.4, 11.9], [C4 + 0.4, 12.5], [C4 - 0.4, 12.5]];
const fromVein = [WATER[2], [5.5, 7.6], [5.5, 8.5], [C2, H], [C3, H]];
const toVein = [[C3, H], [C2, H], [5.5, 8.5], [5.55, 7.6], [6.3, 6.7]];
const lines = [
  hidden('wayA', [[12.6, -1.5], ...upA]),
  hidden('wayB', [[8.6, -2.6], [9.8, -1.6], ...upB]),
  hidden('wayO', [...upA.toReversed(), [12.2, -1.3], [13.6, -2.4]]),
  hidden('wayP', [...upB.toReversed(), [9.7, -1.4]]),
  hidden('wayW', [...fromVein, [C4, H], [C5 - 0.1, H], [C5, 9.6], [C5, 11.1], [C5 - 0.4, 11.85]]),
  hidden('wayX', [...fromVein, [C4 - 0.1, H], [C4, 9.6], [C4, 11.1], [C4 - 0.4, 11.85]]),
  hidden('wayV', [WATER[2], [6.5, 5.6], [7.2, 4.6], [7.65, 3.5], [8.1, 2.75], [9.3, 2.6], [10.7, 2.4], [PORE, 1.6], [PORE, -0.4], [11.2, -2.6]]),
  hidden('wayS', [[C5 - 0.4, 11.85], [C5, 11.1], [C5, 9.6], [C5 - 0.1, H], [C4, H], ...toVein, [6.25, 6.1], SUGAR[2]]),
  hidden('wayT', [[C4 - 0.4, 11.85], [C4, 11.1], [C4, 9.6], [C4 - 0.1, H], ...toVein, [6.28, 5.9], [6.25, 5.2], [5.6, 4.75], SUGAR[1]]),
];
const long = (l) => l.slice(1).reduce((s, p, i) => [...s, s.at(-1) + Math.hypot(p[0] - l[i][0], p[1] - l[i][1])], [0]);
/** Where on a line its point nearest to this place is, 0 to 1. */
const go = (id, x, y) => {
  const l = lines.find((q) => q.id === id).points, far = long(l);
  let best = [Infinity, 0];
  for (let i = 1; i < l.length; i++) for (let t = 0; t <= 1; t += 0.01) { const d = Math.hypot(l[i - 1][0] + t * (l[i][0] - l[i - 1][0]) - x, l[i - 1][1] + t * (l[i][1] - l[i - 1][1]) - y); if (d < best[0]) best = [d, (far[i - 1] + t * (far[i] - far[i - 1])) / far.at(-1)]; }
  return Math.round(best[1] * 1e3) / 1e3;
};
const ball = (id, along, at_, tone, size, more = {}) => ({ id, in: ['air', 'gap', 'pal', 'palRoom', 'grain1', 'vein', 'xy3', 'xy3Room', 'ph2', 'ph2Room', 'ph3', 'ph3Room', 'sp5', 'sp5Room'], shape: 'oval', along, go: at_, size: [size, size], tone, ...more });
const WET = 0.46, OXY = 0.6, SUG = 0.42;
const BEAD = { shape: 'box', size: [0.42, 0.72], corner: 0.21, round: 'standing', tone: 'grey' }; // long, so that it is no ball on the page either
const movers = [
  { ...ball('ca', 'wayA', 0, 'grey', 1, { small: 'Carbon dioxide', about: 'A gas in the air. The leaf builds sugar from it.' }), ...BEAD },
  { ...ball('cb', 'wayB', 0, 'grey', 1), ...BEAD },
  { id: 'stay', at: [6.4, -1.4], ...BEAD, row: { n: 2, step: 9 } },
  ball('wa', 'wayW', 0, 'blue', WET, { hide: true }), ball('wb', 'wayX', 0, 'blue', WET, { hide: true }),
  ball('va1', 'wayV', 0, 'blue', WET, { hide: true, small: 'Water', about: 'It soaks from the vein into the cells. Some leaves by the pore as vapour.' }), ball('va2', 'wayV', 0, 'blue', WET, { hide: true }),
  ball('ox1', 'wayO', 0, 'red', OXY, { hide: true, small: 'Oxygen', about: 'It is left over when sugar is made. It is the gas that we breathe in.' }), ball('ox2', 'wayP', 0, 'red', OXY, { hide: true }),
  { ...ball('su1', 'wayS', 0, 'white', SUG, { hide: true, small: 'Sugar', about: 'Food for the plant. It is built in the green grains.' }), shape: 'box', deep: SUG },
  { ...ball('su2', 'wayT', 0, 'white', SUG, { hide: true }), shape: 'box', deep: SUG },
];
const ray = (foot) => all([[column(2), 19.2], [column(2), foot]]);
const rays = [{ id: 'ray', shape: 'arrow', points: ray(16.4), hide: true, row: { n: 4, step: STEP } }];

const parts = [...block, ...lower, ...palisade, ...spongy, ...vein, ...below, ...sips, ...lines, ...movers, ...rays];
const open = (g) => ({ gap: { points: holeCut(g) }, cutL: { points: guardCut(-1, g) }, cutR: { points: guardCut(1, g) }, cutLRoom: { points: guardCut(-1, g, 0.2) }, cutRRoom: { points: guardCut(1, g, 0.2) }, stoma: { points: both(g) }, guardL: { points: bean(-1, g) }, guardR: { points: bean(1, g) }, ...Object.fromEntries(Object.entries(skin(g)).map(([id, points]) => [id, { points }])) });
const picture = {
  v: 1, id: 'leaf',
  checked: { on: '2026-12-26', sources: [
    { title: 'OpenStax, Biology 2e: 8.1 Overview of Photosynthesis', url: 'https://openstax.org/books/biology-2e/pages/8-1-overview-of-photosynthesis' },
    { title: 'OpenStax, Biology 2e: 30.4 Leaves', url: 'https://openstax.org/books/biology-2e/pages/30-4-leaves' },
    { title: 'OpenStax, Biology 2e: 30.5 Transport of Water and Solutes in Plants', url: 'https://openstax.org/books/biology-2e/pages/30-5-transport-of-water-and-solutes-in-plants' },
    { title: 'OpenStax, Biology for AP Courses: chapter 9, Science Practice Challenge Questions (how stomata open and close)', url: 'https://openstax.org/books/biology-ap-courses/pages/9-science-practice-challenge-questions' },
  ] },
  caption: 'A slice of a green leaf at dawn, much enlarged. On the right: one of its pores, seen from below.',
  simplified: 'Left out: most cells, tubes and grains. Pores and grains are too big. Each ball or cube stands for very many. All green cells make sugar; two show it here.',
  guess: {
    q: 'At sunrise water (the four balls beside them) flows into {guardL} and into its twin. Both swell. What happens to {stoma} between them?',
    options: ['It gets narrower: the cells fill it', 'It gets wider: the cells bend apart', 'It stays as it is: only the cells grow'], answer: 1,
    because: 'The two cells hold on to each other at both ends. When they fill up, they bend apart in the middle, like two lips opening. When they lose water they go limp, and the pore shuts again.', after: 1,
  },
  parts,
  stages: [
    { do: 'Let the sun shine (arrows)', then: 'The guard cells fill with water, and the pore opens', first: ['ray', 'sip1', 'sip2'], show: ['ray'], change: { ...sip('in'), ...open(1) }, lit: ['stoma', 'cutL', 'cutR'] },
    { do: 'Let air drift in', then: 'Carbon dioxide drifts in through the pore', say: 'Air holds a little of this gas (long grey beads). It drifts through the gaps between the spongy cells and into the green cells. The leaf needs it to build sugar.', change: { ca: { go: go('wayA', C5 + 0.4, 12.4) }, cb: { go: go('wayB', C4 + 0.4, 12.4) } }, lit: ['cutL', 'cutR', 'stoma'] },
    { do: 'Bring water', then: 'Water comes from the roots, through the vein', say: 'Water (small blue balls) comes up in thin tubes, like juice in a straw: the upper ones in the vein. From there it soaks into the green cells. Books call these tubes xylem.', first: ['wa', 'va1'], show: ['wa', 'wb', 'va1', 'va2'], change: { wa: { go: go('wayW', C5, 10.4) }, wb: { go: go('wayX', C4, 10.4) }, va1: { go: go('wayV', 8.1, 2.8) }, va2: { go: go('wayV', 7.65, 3.5) } }, lit: ['xy1', 'xy2', 'xy3'] },
    { do: 'Make sugar', then: 'The green grains build sugar. Oxygen is left over', say: 'Sunlight gives the power. Out of water and carbon dioxide the grains build sugar (white cubes). Oxygen (big red balls) is left over. Books call this photosynthesis.', first: ['ray', 'ca', 'cb', 'wa', 'wb'], hide: ['ca', 'cb', 'wa', 'wb'], show: ['ox1', 'ox2', 'su1', 'su2'], change: { ray: { points: ray(13.3) }, ca: { go: 1 }, cb: { go: 1 }, wa: { go: 1 }, wb: { go: 1 }, ox1: { go: go('wayO', C5 + 0.4, 12.4) }, ox2: { go: go('wayP', C4 + 0.4, 12.4) }, su1: { go: go('wayS', C5, 10.9) }, su2: { go: go('wayT', C4, 10.9) } }, lit: ['pal.5', 'pal.6'] },
    { do: 'Send it on its way', then: 'Sugar leaves by the vein, oxygen by the pore', say: 'The lower tubes of the vein carry sugar to the roots and to all that grows. Books call them phloem. Oxygen drifts out of the pore. Some water gets lost there too, as vapour.', first: ['su1', 'su2', 'va1', 'va2'], change: { su1: { go: 1 }, su2: { go: 1 }, ox1: { go: 1 }, ox2: { go: 1 }, va1: { go: 1 }, va2: { go: 0.93 } }, lit: ['vein', 'stoma'] },
    { do: 'Let a hot, dry day come', then: 'The guard cells go limp, and the pore nearly shuts', say: 'Now the leaf loses less water. But hardly any new carbon dioxide comes in, so it makes less sugar. A leaf always has to balance thirst against hunger.', first: ['sip1', 'sip2'], change: { ...sip('out'), ...open(0) }, lit: ['stoma', 'cutL', 'cutR'] },
  ],
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), JSON.stringify(picture));
