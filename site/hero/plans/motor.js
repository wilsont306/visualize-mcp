// The plan of a small electric motor, cut across its shaft and seen along it, from the side of its ring: two magnets, a round iron core with one coil on it, a ring in two halves, two brushes, and a battery.
// It is measured on the page, as a compass draws it: u to the right and v down from the middle of the shaft, in units, and angles from the right by way of below, so that a growing one turns with the clock.
import { TAU, reader } from '../sheets.js';

const RAD = TAU / 360;
// `eye`: what the reader looks at, and how steeply; `axis`: where the shaft is, from the middle of the picture to the right and down; `battery`: how far to the right of the shaft it lies, or `ends`: where the wires end instead; `bounds`: all that stands there, [x0, z0, x1, z1].
const WIDE = { eye: { at: [0, 0, 0], rise: 60 }, axis: [-1.3, -.04], battery: 5.5, bounds: [-4.9, -3.6, 5.3, 3.9] };
const PHONE = { eye: { at: [0, 0, 0], rise: 62 }, axis: [0, .1], ends: 2.86, bounds: [-3.7, -3.5, 3.7, 3.9] };
export const plan = (phone) => (phone ? PHONE : WIDE);
export const HEIGHTS = [-.8, 1.1];

// Where in the scene that lies which the reader sees at (u, v), so high above the page: on his line of sight. So all covers the very place where it is printed, however high it stands, and what is round is round for him.
export function place({ eye, axis: [a, b] }, [u, v], h) {
  const [ex, ey, ez] = reader(eye), [x, y, z] = eye.at, t = eye.rise * RAD, dy = y - (b + v) * Math.cos(t) - ey, k = (h - ey) / dy;
  return [ex + (x + a + u - ex) * k, h, ez + (z + (b + v) * Math.sin(t) - ez) * k];
}

/* ---- Lines and outlines ---- */
export const turned = ([u, v], t) => { const c = Math.cos(t), s = Math.sin(t); return [u * c - v * s, u * s + v * c]; };
export const bow = (r, from, to, [u, v] = [0, 0], n = Math.max(3, Math.ceil(Math.abs(to - from) * r / .07))) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [u + r * Math.cos(a), v + r * Math.sin(a)]; });
const box = (a, b, c, d) => [[[a, b], [c, b]], [[c, b], [c, d]], [[c, d], [a, d]], [[a, d], [a, b]]];
// Lines, each beginning where the one before it ends, as one, with round corners of about this size; the last one meets the first again, unless it is `open`.
function round(lines, size, open = false) {
  const cut = (line, far) => { const l = [...line]; for (;;) { const [a, b] = l, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > far || l.length < 3) { const t = Math.min(far / d, .48); return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ...l.slice(1)]; } far -= d; l.shift(); } };
  const all = lines.map((line, i) => { const l = open && !i ? line : cut(line, size); return open && i === lines.length - 1 ? l : cut(l.toReversed(), size).toReversed(); });
  return all.flatMap((l, i) => { if (open && i === all.length - 1) return l; const a = l.at(-1), [c] = lines[(i + 1) % all.length], [b] = all[(i + 1) % all.length]; return [...l, ...[.25, .5, .75].map((t) => [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]))]; });
}

/* ---- What stands still ---- */
// The housing is round where the magnets are, and flat above and below.
const CAN = { r: 3.12, flat: 2.42, corner: .36 }, WALL = .16; export const inside = WALL;
export const can = (inn = 0) => {
  const r = CAN.r - inn, flat = CAN.flat - inn, c = CAN.corner - inn, u = Math.sqrt((r - c) ** 2 - (flat - c) ** 2), t = Math.atan2(flat - c, u), end = (s, w, from, to) => bow(c, from, to, [s * u, w * (flat - c)]);
  return [...bow(r, -t, t), ...end(1, 1, t, TAU / 4), ...end(-1, 1, TAU / 4, TAU / 2 - t), ...bow(r, TAU / 2 - t, TAU / 2 + t), ...end(-1, -1, TAU / 2 + t, TAU * .75), ...end(1, -1, TAU * .75, TAU - t)];
};
export const wall = { outer: can(), holes: [can(WALL).reverse()] };
// The magnets: the north pole of the left one is towards the core, and the south pole of the right one. So the field goes from left to right.
export const MAGNET = { inner: 2.2, r: 2.93, half: 47 * RAD };
export const magnet = (side, inn = 0) => { const { inner, r, half } = MAGNET, m = side > 0 ? 0 : TAU / 2, a = inner + inn, b = r - inn, w = half - inn / 2.5, p = (r, t) => [r * Math.cos(t), r * Math.sin(t)]; return { outer: round([bow(b, m - w, m + w), [p(b, m + w), p(a, m + w)], bow(a, m + w, m - w), [p(a, m - w), p(b, m - w)]], .07), holes: [] }; };
// The brushes press on the ring from above and from below (`end`: -1, 1), each with a spring behind it in a holder that the housing carries.
export const BRUSH = { wide: .28, from: .7, to: 1.22 }, SPRING = [1.22, 1.72], EXIT = 2.08;
export const brush = (end) => { const { wide, from, to } = BRUSH, w = wide / 2, a = Math.asin(w / from), v = from * Math.cos(a), face = bow(from, TAU * .75 - a, TAU * .75 + a); return { outer: round([[[w, -v], [w, -to]], [[w, -to], [-w, -to]], [[-w, -to], [-w, -v]], face], .035).reverse().map(([u, y]) => [-end * u, -end * y]), holes: [] }; };
export const holder = (end) => { const o = .25, i = .185, a = .95, b = 1.72, c = 1.82, s = CAN.flat - WALL + .02, arm = .13, half = [[o, -a], [o, -c], [arm, -c], [arm, -s], [-arm, -s], [-arm, -c], [-o, -c], [-o, -a], [-i, -a], [-i, -b], [i, -b], [i, -a]]; return { outer: half.reverse().map(([u, v]) => [-end * u, -end * v]), holes: [] }; };

/* ---- What turns ---- */
export const CORE = 1.36, SHAFT = .2, SLEEVE = .41, RING = { inner: .42, r: .68, gap: .32 };
// The two halves of the ring (`side`: 1 the upper one, that the right side of the coil hangs on, and -1 the lower one with the left side), with a gap between them that is a little wider than a brush: no brush ever touches both.
export const half = (side) => { const { inner, r, gap } = RING, a = Math.asin(gap / 2 / r), b = Math.asin(gap / 2 / inner), out = bow(r, TAU / 2 + a, TAU - a), inn = bow(inner, TAU - b, TAU / 2 + b); return { outer: round([out, [out.at(-1), inn[0]], inn, [inn.at(-1), out[0]]], .04).map(([u, v]) => [side * u, side * v]), holes: [] }; };
// The coil lies on the core in two rows, the wires of its right side (1) and those of its left one (-1), each side turned half round against the other. `at`: where the middle of a wire is.
export const WIRE = .145; const ROWS = [[1.525, 6], [1.782, 5]], NEXT = .197;
export const WIRES = [1, -1].flatMap((side) => ROWS.flatMap(([r, n], row) => Array.from({ length: n }, (_, i) => { const t = (i - (n - 1) / 2) * NEXT; return { side, row, i, at: [side * r * Math.cos(t), side * r * Math.sin(t)] }; })));
// The coil begins and ends at the ring: a wire goes from each half to the first wire of its side.
export const lead = (side, n = 14) => { const [a, b, c] = [[.44, -.4], [.86, -.8], WIRES.find((w) => w.side === 1).at]; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [0, 1].map((k) => side * ((1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k])); }); };

/* ---- Current, field and push ---- */
// Which way the current goes in a side of the coil when the core has turned so far (0: as it is drawn): 1 towards the reader, -1 away from him, 0 not at all. The brush above brings it, and what it touches is the half of the ring that is above.
const LOOSE = Math.sin(Math.asin(RING.gap / 2 / RING.r) - Math.asin(BRUSH.wide / 2 / BRUSH.from));
export const way = (side, turn = 0) => { const up = Math.cos(turn); return Math.abs(up) < LOOSE ? 0 : -side * Math.sign(up); };
// The field between the magnets and the core: along the radius, in towards the core at the left and out of it at the right.
export const field = ([u, v]) => { const r = Math.hypot(u, v), s = Math.sign(u); return [s * u / r, s * v / r]; };
// Its lines, evenly spaced in flux, worked out for this very shape (a two-dimensional calculation with ferrite magnets and iron): at how many degrees each is at these distances from the shaft. Only those that the coil is in, or that pass right beside it.
const AWAY = [1.36, 1.5, 1.64, 1.78, 1.92, 2.06, 2.2], BENT = [[0, 0, 0, 0, 0, 0, 0], [10.5, 10.5, 10.3, 10.2, 10, 9.8, 9.6], [21.4, 21.3, 20.9, 20.5, 20, 19.5, 19.1], [33.6, 33.3, 32.5, 31.5, 30.3, 29.3, 28.5]];
export const LINES = [-1, 1].flatMap((side) => [-3, -2, -1, 0, 1, 2, 3].map((k) => { const line = AWAY.map((r, i) => { const t = Math.sign(k) * BENT[Math.abs(k)][i] * RAD; return [side * r * Math.cos(t), r * Math.sin(t)]; }); return { side, k, line: side < 0 ? line.toReversed() : line }; }));
// The push on each side of the coil, as an arrow from the end of its wires: up at the left, down at the right, [[u, v], [u, v]]. So all turns with the clock.
export const push = (side) => [[side * 1.25, side * .97], [side * 1.25, side * 1.98]];
export const TURNS = 1;
// An arrow as an outline: how broad it is, and how long and how broad its head
export const arrow = ([[a, b], [c, d]], broad, long, head) => { const l = Math.hypot(c - a, d - b), [e, f] = [(c - a) / l, (d - b) / l], on = (s, t) => [a + e * s - f * t, b + f * s + e * t]; return { outer: [on(0, -broad / 2), on(l - long, -broad / 2), on(l - long, -head / 2), on(l, 0), on(l - long, head / 2), on(l - long, broad / 2), on(0, broad / 2)], holes: [] }; };

/* ---- The battery and its wires ---- */
export const CELL = { r: .42, top: -1.02, foot: 1.1, nub: [.15, .15] };
// The wire from the plus to the brush above (-1), and the one from the brush below (1) to the minus, each as the current goes.
export const cable = ({ battery, ends }, end) => {
  const w = end * EXIT, to = battery ?? ends, down = end < 0 ? CELL.top - CELL.nub[1] : CELL.foot, line = [[[0, end * BRUSH.to], [0, w]], [[0, w], [to, w]], ...(battery ? [[[to, w], [to, down]]] : [])], l = round(line, .26, true); return end < 0 ? l.reverse() : l;
};
export const cell = (inn = 0) => ({ outer: round(box(-CELL.r + inn, CELL.top + inn, CELL.r - inn, CELL.foot - inn), .09), holes: [] });
