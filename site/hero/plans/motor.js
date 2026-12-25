// The plan of a small electric motor, cut across its shaft and seen along it, from the side of its ring: two magnets, a round iron core with one coil on it, a ring in two halves, two brushes, and a battery.
// It is measured on the page, as a compass draws it: u to the right and v down from the middle of the shaft, in units, and angles from the right by way of below, so that a growing one turns with the clock.
import { T, TAU, V, even, mix, reader, smooth } from '../sheets.js';

const RAD = TAU / 360;
// `eye`: what the reader looks at, and how steeply; `axis`: where the shaft is, from the middle of the picture to the right and down; `battery`: how far to the right of the shaft it lies, or `ends`: where the wires end instead; `bounds`: all that stands there, [x0, z0, x1, z1].
const WIDE = { eye: { at: [0, 0, 0], rise: 60 }, axis: [-1.3, -.04], battery: 5.5, bounds: [-4.9, -3.6, 5.3, 3.9] };
const PHONE = { eye: { at: [0, 0, 0], rise: 62 }, axis: [0, .1], ends: 2.86, bounds: [-3.7, -3.5, 3.7, 3.9] };
export const plan = (phone) => (phone ? PHONE : WIDE);

// Where in the scene that lies which the reader sees at (u, v), so high above the page: on his line of sight. So all covers the very place where it is printed, however high it stands, and what is round is round for him.
export function place({ eye, axis: [a, b] }, [u, v], h) {
  const [ex, ey, ez] = reader(eye), [x, y, z] = eye.at, t = eye.rise * RAD, dy = y - (b + v) * Math.cos(t) - ey, k = (h - ey) / dy;
  return [ex + (x + a + u - ex) * k, h, ez + (z + (b + v) * Math.sin(t) - ez) * k];
}
// How high all stands above the page, or lies below it: each at its upper face; and how far some of it goes down from there. What turns goes under all that stands still in front of it: the coil with its signs and its wires to the ring under brushes, springs and holders, and only the ring itself is as high as the brushes.
export const FLOOR = -.84, UP = { housing: .26, magnet: .18, core: .3, coil: .42, lead: .46, spin: .53, sleeve: .72, brush: .77, holder: .78, ring: .79, cable: .84, shaft: .96, push: .98 }, DEEP = { lead: .06, ring: .45, sleeve: .42, brush: .25, holder: .27 };

/* ---- Lines and outlines ---- */
export const turned = ([u, v], t) => { const c = Math.cos(t), s = Math.sin(t); return [u * c - v * s, u * s + v * c]; };
const bow = (r, from, to, [u, v] = [0, 0], n = Math.max(3, Math.ceil(Math.abs(to - from) * r / .07))) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [u + r * Math.cos(a), v + r * Math.sin(a)]; });
export const circle = (r, at = [0, 0], n = Math.max(20, Math.round(r * 62))) => ({ outer: bow(r, 0, TAU, at, n).slice(1), holes: [] });
const box = (a, b, c, d) => [[[a, b], [c, b]], [[c, b], [c, d]], [[c, d], [a, d]], [[a, d], [a, b]]], upside = (end, line) => line.map(([u, v]) => [-end * u, -end * v]);
// Lines, each beginning where the one before it ends, as one, with round corners of about this size; the last one meets the first again, unless it is `open`.
function round(lines, size, open = false) {
  const cut = (line, far) => { const l = [...line]; for (;;) { const [a, b] = l, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > far || l.length < 3) { const t = Math.min(far / d, .48); return [[mix(a[0], b[0], t), mix(a[1], b[1], t)], ...l.slice(1)]; } far -= d; l.shift(); } };
  const all = lines.map((line, i) => { const l = open && !i ? line : cut(line, size); return open && i === lines.length - 1 ? l : cut(l.toReversed(), size).toReversed(); }), n = Math.max(4, Math.round(size / .035));
  return all.flatMap((l, i) => { if (open && i === all.length - 1) return l; const a = l.at(-1), next = (i + 1) % all.length, [c] = lines[next], [b] = all[next]; return [...l, ...Array.from({ length: n - 1 }, (_, j) => { const t = (j + 1) / n; return [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]); })]; });
}
// An arrow as an outline: along a straight line, or along a circle around the shaft from one angle to another; how broad it is, and how long and how broad its head
export const arrow = ([[a, b], [c, d]], broad, long, head) => { const l = Math.hypot(c - a, d - b), [e, f] = [(c - a) / l, (d - b) / l], on = (s, t) => [a + e * s - f * t, b + f * s + e * t]; return { outer: [on(0, -broad / 2), on(l - long, -broad / 2), on(l - long, -head / 2), on(l, 0), on(l - long, head / 2), on(l - long, broad / 2), on(0, broad / 2)], holes: [] }; };
export const around = (r, from, to, broad, long, head) => { const neck = to - long / r, p = (q, t) => [q * Math.cos(t), q * Math.sin(t)]; return { outer: [...bow(r + broad / 2, from, neck), p(r + head / 2, neck), p(r, to), p(r - head / 2, neck), ...bow(r - broad / 2, neck, from)], holes: [] }; };

/* ---- What stands still ---- */
// The housing is round where the magnets are, and flat above and below.
const CAN = { r: 3.12, flat: 2.42, corner: .36 }; export const WALL = .16;
export const can = (inn = 0) => {
  const r = CAN.r - inn, flat = CAN.flat - inn, c = CAN.corner - inn, u = Math.sqrt((r - c) ** 2 - (flat - c) ** 2), t = Math.atan2(flat - c, u), end = (s, w, from, to) => bow(c, from, to, [s * u, w * (flat - c)]);
  return [...bow(r, -t, t), ...end(1, 1, t, TAU / 4), ...end(-1, 1, TAU / 4, TAU / 2 - t), ...bow(r, TAU / 2 - t, TAU / 2 + t), ...end(-1, -1, TAU / 2 + t, TAU * .75), ...end(1, -1, TAU * .75, TAU - t)];
};
export const wall = (inn = 0) => ({ outer: can(inn), holes: [can(WALL + inn / 2).reverse()] });
// The magnets: the north pole of the left one is towards the core, and the south pole of the right one. So the field goes from left to right.
export const MAGNET = { inner: 2.2, r: 2.93, half: 47 * RAD }, pole = (side) => (side < 0 ? 'N' : 'S');
export const magnet = (side, inn = 0) => { const { inner, r, half } = MAGNET, m = side > 0 ? 0 : TAU / 2, a = inner + inn, b = r - inn, w = half - inn / 2.5, p = (r, t) => [r * Math.cos(t), r * Math.sin(t)]; return { outer: round([bow(b, m - w, m + w), [p(b, m + w), p(a, m + w)], bow(a, m + w, m - w), [p(a, m - w), p(b, m - w)]], .07), holes: [] }; };
// The brushes press on the ring from above and from below (`end`: -1, 1), each with a spring behind it, in a holder on the housing.
export const BRUSH = { wide: .28, from: .7, to: 1.22 }, SPRING = [1.22, 1.72];
export const brush = (end) => { const { wide, from, to } = BRUSH, w = wide / 2, a = Math.asin(w / from), v = from * Math.cos(a); return { outer: upside(end, round([[[w, -v], [w, -to]], [[w, -to], [-w, -to]], [[-w, -to], [-w, -v]], bow(from, TAU * .75 - a, TAU * .75 + a)], .035).reverse()), holes: [] }; };
export const holder = (end) => { const o = .25, i = .185, a = .95, b = 1.74, c = 1.84, s = CAN.flat - WALL + .02, arm = .13; return { outer: upside(end, [[o, -a], [o, -c], [arm, -c], [arm, -s], [-arm, -s], [-arm, -c], [-o, -c], [-o, -a], [-i, -a], [-i, -b], [i, -b], [i, -a]].reverse()), holes: [] }; };

/* ---- What turns ---- */
export const CORE = 1.36, SLEEVE = .41, RING = { inner: .42, r: .68, gap: .32 };
// The shaft is flat on one side, so that one sees it turn.
export const shaft = () => { const r = .2, a = Math.acos(.62); return { outer: bow(r, TAU * .75 + a, TAU * 1.75 - a), holes: [] }; };
// The two halves of the ring (`side`: 1 the upper one, that the right side of the coil hangs on, and -1 the lower one with the left side), with a gap between them that is a little wider than a brush: no brush ever touches both.
export const half = (side) => { const { inner, r, gap } = RING, a = Math.asin(gap / 2 / r), b = Math.asin(gap / 2 / inner), out = bow(r, TAU / 2 + a, TAU - a), inn = bow(inner, TAU - b, TAU / 2 + b); return { outer: round([out, [out.at(-1), inn[0]], inn, [inn.at(-1), out[0]]], .04).map(([u, v]) => [side * u, side * v]), holes: [] }; };
// The coil lies on the core in two rows, the wires of its right side (1) and those of its left one (-1), each side turned half round against the other. `at`: where the middle of a wire is; `t`: at which angle from its side's middle.
export const WIRE = .145; const ROWS = [[1.525, 6], [1.782, 5]], NEXT = .197;
export const WIRES = [1, -1].flatMap((side) => ROWS.flatMap(([r, n], row) => Array.from({ length: n }, (_, i) => { const t = (i - (n - 1) / 2) * NEXT; return { side, row, i, r, t, at: [side * r * Math.cos(t), side * r * Math.sin(t)] }; })));
export const BEND = 11;   // so many of the points of a turn are at each end of it, and in the bend there
// Each wire of the right side goes down along the core, round behind it, and up again at the left: that is one turn of the coil. Half of them go round above the shaft and half below it. `line`: places [u, v] and how high each is.
const BEHIND = [[[1.235, -.39], [1.525, -.68], [1.525, -.39]], [[1.235, -.68], [1.782, -.68], [1.782, -.39]]];   // how far from the shaft and how high, for the wires of each row, those farther off the middle later
export const turn = ({ row, r, t }) => {
  const way = t < 0 ? -1 : 1, [q, y] = BEHIND[row][Math.floor(Math.abs(t) / NEXT + .01)], bend = .17, on = (a, h) => { const far = mix(r, q, smooth(0, .3, a)); return { p: [far * Math.cos(Math.abs(t) + a), way * far * Math.sin(Math.abs(t) + a)], h }; }, end = Math.PI - 2 * Math.abs(t), out = [on(0, UP.coil), on(0, (UP.coil + y + bend) / 2)];
  for (let i = 0; i <= BEND - 3; i++) { const w = i / (BEND - 3) * TAU / 4; out.push(on((1 - Math.cos(w)) * bend / r, y + bend * (1 - Math.sin(w)))); } const n = 20, a = bend / r; for (let i = 1; i <= n / 2; i++) out.push(on(mix(a, end / 2, i / n * 2), y));
  return [...out, ...out.slice(0, -1).reverse().map(({ p: [u, v], h }) => ({ p: [-u, v], h }))];
};
// The coil begins and ends at the ring: a wire goes from each half to the first wire of its side.
export const LEAD = 19, lead = (side, n = LEAD - 1) => { const [a, b, [x, y]] = [[.44, -.4], [.8, -.76], WIRES[0].at], far = Math.hypot(b[0] - x, b[1] - y) / (WIRE - .02), c = [x + (b[0] - x) / far, y + (b[1] - y) / far]; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [0, 1].map((k) => side * ((1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k])); }); };

/* ---- Current, field and push ---- */
// Which way the current goes in a side of the coil when the core has turned so far (0: as it is drawn): 1 towards the reader, -1 away from him, 0 not at all. The brush above brings it, and the half of the ring that is above takes it on.
// `flow`: how much of it there is, from 0 to 1. While the gap of the ring passes the brush there is none, and it is all there again as soon as the brush lies on the ring as far as `FIRM`.
const LOOSE = Math.asin(RING.gap / 2 / RING.r) - Math.asin(BRUSH.wide / 2 / BRUSH.from), FIRM = 6 * RAD, upright = (turn) => Math.asin(Math.min(1, Math.abs(Math.cos(turn))));
export const current = (side, turn = 0) => (upright(turn) < LOOSE ? 0 : -side * Math.sign(Math.cos(turn))), flow = (turn) => smooth(LOOSE, FIRM, upright(turn));
// The field between the magnets and the core: along the radius, in towards the core at the left and out of it at the right. It is strongest at the middle of a pole, where it is 1 here, and half way between the poles there is none. (That, too, is from the calculation of the lines below, made smooth: with it the coil is turned as hard at every angle as there, within a hundredth.)
export const field = ([u, v]) => { const r = Math.hypot(u, v), a = Math.acos(Math.min(1, Math.abs(u) / r)) / RAD, s = Math.sign(u) * (1 - smooth(15, 78, a)); return [s * u / r, s * v / r]; };
// How a side of the coil is pushed when the core has turned so far, [to the right, down]: that is the sum over its wires of F = I L x B, and 1 as the core is drawn. `by`: how hard that turns the core, too, over 0 with the clock.
const all = (side, turn) => { const i = current(side, turn); let [a, b, by] = [0, 0, 0]; for (const w of WIRES) if (w.side === side) { const at = turned(w.at, turn), [u, v] = field(at), f = [i * v, -i * u]; a += f[0]; b += f[1]; by += at[0] * f[1] - at[1] * f[0]; } return { push: [a, b], by }; }, MOST = all(1, 0);
export const pushed = (side, turn) => { const { push: [a, b], by } = all(side, turn), most = MOST.push[1]; return { push: [a / most, b / most], by: by / MOST.by }; };
// Its lines, evenly spaced in flux, worked out for this very shape (a two-dimensional calculation with ferrite magnets and iron): at how many degrees each is at these distances from the shaft. Only those that the coil is in, or that pass right beside it.
const AWAY = [1.36, 1.5, 1.64, 1.78, 1.92, 2.06, 2.2], BENT = [[0, 0, 0, 0, 0, 0, 0], [10.5, 10.5, 10.3, 10.2, 10, 9.8, 9.6], [21.4, 21.3, 20.9, 20.5, 20, 19.5, 19.1], [33.6, 33.3, 32.5, 31.5, 30.3, 29.3, 28.5]];
export const LINES = [-1, 1].flatMap((side) => [-3, -2, -1, 0, 1, 2, 3].map((k) => {
  const at = (r) => { let i = 1; while (i < AWAY.length - 1 && AWAY[i] < r) i++; const [a, b] = BENT[Math.abs(k)].slice(i - 1), t = Math.sign(k) * mix(a, b, (r - AWAY[i - 1]) / (AWAY[i] - AWAY[i - 1])) * RAD; return [side * r * Math.cos(t), r * Math.sin(t)]; }, line = AWAY.map(at);
  return { side, k, line: side < 0 ? line.reverse() : line, head: side < 0 ? [at(2.17), at(1.98)] : [at(1.99), at(2.18)] };   // `head`: where its arrow head is, where nothing is before it
}));
// The push on each side of the coil, as an arrow from the end of its wires: up at the left, down at the right. `PUSH`: how broad it is, and how long and how broad its head.
export const push = (side) => [[side * 1.25, side * .97], [side * 1.25, side * 1.88]], PUSH = [.17, .38, .42];
// So all turns with the clock, as two arrows over the core say, bent as `around` has it. They stand still, there where nothing ever comes before them: between the brushes, and over the wires to the ring, that go by below.
export const spin = (side) => { const m = side > 0 ? 0 : TAU / 2; return [1.02, m + 10 * RAD, m + 61 * RAD, .1, .3, .3]; };

// Up close one wire of each side shows how the three stand to each other: the current goes along it, the field across it, and the push at right angles to both. Arrows from place to place in the scene, all through one point over the end of the wire.
export const rule = (L, side) => { const c = place(L, WIRES.find((w) => w.side === side && w.row && !w.t).at, UP.coil), over = (x, y, z) => [c[0] + x, c[1] + y, c[2] + z], up = current(side) > 0, h = .46; return { at: over(0, h, 0), field: [over(-.34, h, 0), over(.5, h, 0)], current: up ? [over(0, .02, 0), over(0, .98, 0)] : [over(0, .94, 0), over(0, .03, 0)], push: [over(0, h, 0), over(0, h, side * .62)] }; };

/* ---- The battery and its wires ---- */
export const CELL = { r: .42, top: -1.02, foot: 1.1, cap: -.42, nub: .15 };
const OUT = 2.08;                       // how far above and below the shaft they leave the housing
// The wire from the plus to the brush above (-1), and the one from the brush below (1) to the minus, each as the current goes. It begins or ends at the spring of the brush, which hands the current on.
export const cable = ({ battery, ends }, end) => {
  const w = end * OUT, to = battery ?? ends, down = end < 0 ? CELL.top - CELL.nub : CELL.foot, line = round([[[0, end * SPRING[1]], [0, w]], [[0, w], [to, w]], ...(battery ? [[[to, w], [to, down]]] : [])], .24, true); return end < 0 ? line.reverse() : line;
};
// The arrow head on it, that says which way the current goes: where its middle is, from where to where it goes (`line`), and how high it lies
export const sign = (L, end) => { const at = [L.battery ? L.battery * .62 : 1.5, end * OUT], off = ({ p }) => Math.abs(p[0] - at[0]); return { at, line: [-end, end].map((s) => [at[0] + s * .17, at[1]]), h: outside(L, end).reduce((a, b) => (off(b) < off(a) ? b : a)).h + .03 }; };
// How far the middle of a printed sign is above the line it is written on, in parts of its size
export const rise = (sign) => ('+−'.includes(sign) ? .232 : .345);
export const cell = (wide = CELL.r, from = CELL.top, to = CELL.foot) => ({ outer: round(box(-wide, from, wide, to), .08), holes: [] });

/* ---- For whoever draws it, at rest and while it turns ---- */
// The line of sight of someone who stands where the reader does, from a place in the scene: for the outlines of round things
export const sight = ({ eye }, at) => V(...reader(eye)).sub(at).normalize();
// What turns, or lights up when the current comes, is cut in things that each have a number, as a story needs them. In `rotor`: the two halves of the ring, the shaft and the sleeve on it, the arrows on the core and those of the push, each for the right side and then for the left one; the ends of the wires; and the points of the two wires to the ring. In `signs`: a dot for each wire, and then a cross for each.
export const ROTOR = { ring: 0, shaft: 2, sleeve: 3, spin: 4, push: 6, wire: 8, lead: 30 }, nth = (side) => (side > 0 ? 0 : 1);
// The turns of the coil behind that, those of a row together, each with so many points. For their outline, so many of them share one player.
export const LOOPS = [0, 1].map((row) => WIRES.filter((w) => w.side > 0 && w.row === row)), POINTS = turn(LOOPS[0][0]).length, SHARE = Math.floor(256 / (POINTS - 1) / 2);
// The points of a turn in the scene when the core has turned so far: [x, y, z]; and of a wire to the ring: [u, v] and how high
export const strand = (L, loop, by = 0) => turn(loop).map(({ p, h }) => { const [x, , z] = place(L, turned(p, by), UP.coil); return [x, h, z]; });
export const link = (side) => lead(side).map((p, i, l) => ({ p, h: mix(UP.lead, UP.coil + .02, i / (l.length - 1)) }));
// The two edges of a turn, as the reader sees them: from where to where each piece of them goes, first on one side, then on the other
export const edges = (L, line) => { const at = line.map((p) => V(...p)), out = at.map((p, i) => at[Math.min(at.length - 1, i + 1)].clone().sub(at[Math.max(0, i - 1)]).cross(sight(L, p)).setLength(WIRE)); return [1, -1].flatMap((s) => { const edge = at.map((p, i) => p.clone().addScaledVector(out[i], s)); return edge.slice(1).map((p, i) => [edge[i], p]); }); };
// In a bend there is a place where one looks along the wire, and round that place it ends for whoever sees it: where it is at either end of a turn
export const bends = (L, line) => [line, line.toReversed()].map((l) => { const at = l.slice(0, BEND + 2).map((p) => V(...p)), sum = V(); let all = 0; for (let i = 1; i <= BEND; i++) { const w = 1 / (at[i + 1].clone().sub(at[i - 1]).normalize().cross(sight(L, at[i])).lengthSq() ** 2 + 1e-6); all += w; sum.addScaledVector(at[i], w); } return sum.divideScalar(all); });
// The way of the current outside: from the spring of the brush above (-1) or below (1) to the battery, in even steps: [u, v] and how high. Its points, the spring and the brush are the things of the player `outside`, and `begins` says at which number those of either way begin. The arrow heads on both are the player `heads`, as they go when no current flows.
const EVERY = .06; export const outside = (L, end) => { const line = cable(L, end), path = even(end < 0 ? line.toReversed() : line, EVERY, false), far = (path.length - 1) * EVERY; return path.map((p, i) => ({ p, h: mix(UP.cable, L.battery ? .24 : .34, Math.max(0, (i * EVERY - 1) / (far - 1))) })); };
export const begins = (L, end) => (end < 0 ? 0 : outside(L, -1).length + 2);
// Something cut at these `points` of the plan, so high up: where it is when they have gone `to` other ones. That is a matrix, the one that comes closest: seen from the reader's place what turns about the shaft goes a little askew in the scene.
export function carried(L, points, h) {
  const at = (p) => { const [x, , z] = place(L, p, h); return [x, z]; }, middle = (l) => [0, 1].map((k) => l.reduce((s, p) => s + p[k], 0) / l.length), from = points.map(at), c = middle(from), off = from.map(([x, z]) => [x - c[0], z - c[1]]), sum = (f) => off.reduce((s, p, i) => s + f(p, i), 0), xx = sum(([x]) => x * x), xz = sum(([x, z]) => x * z), zz = sum(([, z]) => z * z), whole = xx * zz - xz * xz;
  return (to, up = 0) => { const now = to.map(at), m = middle(now), [[a, b], [d, e]] = [0, 1].map((k) => { const x = sum((p, i) => p[0] * now[i][k]), z = sum((p, i) => p[1] * now[i][k]); return [(x * zz - z * xz) / whole, (z * xx - x * xz) / whole]; }); return new T.Matrix4().set(a, 0, b, m[0] - a * c[0] - b * c[1], 0, 1, 0, up, d, 0, e, m[1] - d * c[0] - e * c[1], 0, 0, 0, 1); };
}
