// The plan of the cell: where each part lies, seen from above. x to the right, z towards the reader, y up; the page is y = 0, and the cell is let into it.
import { T, TAU, V, disc, even, hyp, mix, random, smooth, toLine } from '../sheets.js';

const WIDE = {
  cell: [4.72, 2.72, 2.32], bounds: [-5.6, -3.6, 5.6, 3.6],                                   // half axes, and how much fuller than an ellipse; all that stands there
  nucleus: [-.95, -.04, 1.32], core: [-.59, -.18], gaps: 15,                                  // the nucleus, the nucleolus in it, and how many pores one sees where it is cut
  rough: [[1.98, 4.95], [2.10, 4.87], [2.40, 4.73], [2.62, 4.89], [2.68, 4.65], [2.80, 4.59]],   // sheets from the inside out: first and last turn around the nucleus (a quarter turn faces the reader)
  smooth: [[.45, -1.66, .88, .46, .05], [1.32, -1.38, .72, .33, .42], [-.1, -1.72, .5, .3, -.1]],   // ovals that are a net together: middle, half axes, turn
  golgi: [2.02, .22, 7], hub: [.92, .5],                                                      // … and how many sacs
  mitos: [[-2.42, 1.42, .52, -.36, 1.04], [.62, 1.66, -.08, -.40, 1.08], [2.72, 1.28, -.44, -.40, 1.06], [3.52, -.30, 1.32, -.42, .98], [2.72, -1.40, .46, -.42, 1], [-3.12, -1.22, -.78, -.38, .92]],   // … turn, height, size
  lysos: [[-1.38, 1.80, .18, -.44], [3.98, .57, .2, -.40], [1.72, 1.60, .17, -.44], [-3.66, .42, .17, -.36]],   // … size, height
  vesicles: [[1.42, -.18, .1, -.47], [.62, -.92, .085, -.5], [2.86, -.72, .1, -.42], [2.96, -.12, .115, -.40], [4.08, -.12, .115, -.12], [-3.3, 1.02, .1, -.36], [1.32, -.72, .08, -.5]],
  tracks: [[.55, 1.75, .3], [1.05, 1.15, -.2], [1.75, 1.35, .3], [2.35, 2.2, .35], [-.42, 2.3, -.3], [-.95, 1.7, .2], [-1.65, 1.5, -.25], [-.09, 2.8, .28], [2, 1.75, -.15]],   // which way each sets out from the centrioles, how far it goes, how it bends
  rider: [6, .42, .1], ways: [[3, .86, .3], [7, .66, .93]], door: [4.32, 1.3],               // a vesicle that rides on one of them: on which, how far along, its size; those that carry in the story, from where to where; and where the protein gets out
  gates: [.022, .088, .157, .204, .312, .371, .468, .528, .604, .668, .771, .842, .921],      // where the channels sit in the membrane, once around from the right
};
// On a phone a rounder cell with fewer of everything, so that each is large.
const PHONE = {
  cell: [2.95, 3.05, 2.25], bounds: [-3.7, -3.8, 3.7, 3.8],
  nucleus: [-.62, -.66, 1.18], core: [-.38, -.765], gaps: 13, rough: [[1.75, 4.35], [1.95, 4.25], [2.25, 4.05]], smooth: [[.5, -2.02, .74, .34, .16], [1.2, -1.74, .54, .3, .6]],
  golgi: [1.28, .56, 5], hub: [.42, .66], mitos: [[-1.05, 1.6, .42, -.36, 1], [.55, 2.12, -.2, -.40, 1.02], [1.98, -.95, 1.05, -.42, .95]], lysos: [[-2.1, .92, .2, -.38], [1.72, 1.9, .2, -.44]],
  vesicles: [[.75, .02, .1, -.47], [2.28, .35, .11, -.40], [-.2, 1.45, .09, -.5]], tracks: [[.7, 1.1, .3], [1.5, 1, -.2], [2.62, 1.2, .1], [-.5, 1.6, -.3], [-1.3, 1.5, .2], [.17, 1.72, .12]], rider: [1, .3, .1], ways: [[2, .8, .3], [5, .66, .95]], door: [2.72, 1.36], gates: [.03, .12, .215, .33, .43, .505, .59, .69, .81, .9],
};
export const plan = (phone) => (phone ? PHONE : WIDE);

/* ---- The bowl of the cell ---- */
export const FLOOR = -.70, LEDGES = [[.37, .11], [.47, -.01], [.60, -.13], [.77, -.27], [.97, -.41], [1.20, -.55]];   // how far in from the edge each step begins, and how high it lies
// how far in a step reaches at a place: its edge is not quite even
export const ledge = (d, x, z) => d + .15 * (d - .33) * (Math.sin(x * 1.9 + d * 6) + Math.cos(z * 2.6 - x * .8 - d * 5));
// how high something has to lie to rest on these steps: `points` are its foot, `low` where it would like to lie
export const rest = (L) => { const edge = edgeOf(L); return (points, low) => { let y = FLOOR; for (const [x, z] of points) { const d = -edge(x, z); for (const [q, h] of LEDGES) if (d < q + .05) { y = Math.max(y, h); break; } } return Math.max(low, y); }; };
// the edge of the cell: rounder than an ellipse, and not quite even
export const wall = ({ cell: [a, b, n] }) => Array.from({ length: 220 }, (_, i) => { const t = i / 220 * TAU, c = Math.cos(t), s = Math.sin(t), r = (Math.abs(c / a) ** n + Math.abs(s / b) ** n) ** (-1 / n) * (1 + .012 * Math.sin(2 * t + .6) + .010 * Math.sin(3 * t + 1.9) + .005 * Math.sin(5 * t)); return [c * r, s * r]; });
export const edgeOf = (L) => toLine(wall(L));
// The membrane: a place for each pair of lipids, the way out of the cell there, and which places are channels. `inn`: how far in from the edge.
export const skin = (L) => {
  const places = even(wall(L), .0815), n = places.length, out = places.map((_, i) => { const a = places[(i + n - 1) % n], b = places[(i + 1) % n], x = b[1] - a[1], z = a[0] - b[0], d = hyp(x, z); return [x / d, z / d]; });
  return { n, out, doors: L.gates.map((g) => Math.round(g * n)), at(i, inn, aside = 0) { const k = (i + n) % n, [x, z] = places[k], [ox, oz] = out[k]; return [x - ox * inn - oz * aside, z - oz * inn + ox * aside]; } };
};

/* ---- The nucleus: a little wider than it is deep, and turned ---- */
const LEAN = -.25, WIDER = 1.05, SHORTER = .96;
export const turned = (x, z, [cx, cz], a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dz = z - cz; return [dx * c + dz * s, -dx * s + dz * c]; };
export const nucleus = ({ nucleus: [nx, nz, r] }) => (x, z) => { const [u, w] = turned(x, z, [nx, nz], LEAN), a = Math.atan2(w, u); return hyp(u / WIDER, w / SHORTER) - r * (1 + .012 * Math.sin(3 * a + 1)); };
// the angle at which a place lies on it, from 0 to 1, and the place at an angle, `out` from its edge
export const round = ({ nucleus: [nx, nz] }) => (x, z) => { const [u, w] = turned(x, z, [nx, nz], LEAN); return Math.atan2(w / SHORTER, u / WIDER) / TAU; };
export const onNucleus = ({ nucleus: [nx, nz, r] }) => (a, out = 0) => { const c = Math.cos(LEAN), s = Math.sin(LEAN), x = Math.cos(a) * (r + out) * WIDER, z = Math.sin(a) * (r + out) * SHORTER; return [nx + x * c - z * s, nz + x * s + z * c]; };
export const outward = (a) => { const c = Math.cos(LEAN), s = Math.sin(LEAN), x = Math.cos(a), z = Math.sin(a); return [x * c - z * s, x * s + z * c]; };
// Its pores, in rows around the shoulder: the angle, how far out, how high, and how steeply each looks up. One more hangs in every gap of the cut.
export const pores = [[21, -.145, .01, .85, 0], [23, -.018, -.17, .62, .5], [23, .055, -.38, .25, 0]].map(([n, out, y, up, o]) => Array.from({ length: n }, (_, i) => ({ a: (i + o + .2 * Math.sin(i * 5)) / n * TAU, out, y, up })));

/* ---- DNA: the threads run back and forth between two angles, at these distances from the middle. The rows lie inside the wall, which reaches .53 in from the edge (a bead is .03 wide to each side), and each ends where the nucleolus begins, .29 from its middle. One gene lies open ---- */
export const runs = ({ nucleus: [nx, nz, nr], core: [cx, cz] }) => (a0, a1, radii, k) => radii.map((r, i) => {
  const size = (nr - .56) / .77, n = Math.max(4, Math.round((a1 - a0) * r / .13)); return Array.from({ length: n + 1 }, (_, j) => {
    const u = i % 2 ? 1 - j / n : j / n, a = mix(a0 + .06 / r, a1 - .06 / r, u), q = (r + .035 * Math.sin(a * 6 + k * 2) * smooth(.98, .6, r)) * size; return V(nx + Math.cos(a) * q * 1.03, -.262, nz + Math.sin(a) * q * .95); }).filter(({ x, z }) => hyp(x - cx, z - cz) > .32);
});
export const curve = (points) => new T.CatmullRomCurve3(points, false, 'centripetal');
export const gene = (L) => { const [first, open, ...more] = runs(L)(2.14, 3.38, [.73, .59, .43, .33, .23], 4); return { first, open, more, way: curve(open) }; };

/* ---- The rough ER: how far from the middle of the nucleus the edge of a sheet runs, and a place on it ---- */
export const reach = (L, k, a) => L.nucleus[2] + .15 + k * .195 + .035 * Math.sin(a * 5 + k * 1.3) + .02 * Math.sin(a * 11 + k * 2.1);
export const onRough = (L, k, a, back = 0) => [L.nucleus[0] + Math.cos(a) * (reach(L, k, a) - back) * 1.04, L.nucleus[1] + Math.sin(a) * (reach(L, k, a) - back)];
export const roughHigh = (k) => -.03 - k * .11;
// Its ribosomes sit in rows, where neither the nucleus nor the next sheet nor a step of the bowl lies over them, nor that sheet in front of them for a reader who looks down on it; each list here is up to eight next to each other, which read the same message.
export const ribosomes = (L) => {
  const rnd = random(7), nuc = nucleus(L), edge = edgeOf(L), [nx, nz, nr] = L.nucleus, end = .13 / nr, lists = []; let row = []; const done = () => { if (row.length) lists.push(row); row = []; };
  const beyond = (k, x, z) => hyp((x - nx) / 1.04, z - nz) - reach(L, k, Math.atan2(z - nz, x - nx));   // how far a place is outside the edge of a sheet
  const under = (x, z, y, k) => nuc(x, z) < .035 || (k > 0 && (beyond(k - 1, x, z) < .03 || beyond(k - 1, x, z + .09) < .02)) || LEDGES.some(([d, h]) => h > y && edge(x, z) + ledge(d, x, z) > -.03);
  L.rough.forEach(([from, to], k) => { const y = roughHigh(k); for (const [q, back] of [[0, .046], [1, .112], [2, .24], [3, .32]].slice(0, k ? 2 : 4)) {
    for (let a = from + end + q * .02; a < to - end; a += .074 / reach(L, k, a)) { const [x, z] = onRough(L, k, a, back); if (rnd() < .06 || under(x, z, y, k)) done(); else if (row.push({ at: [x, y, z], k, a, size: .66 + rnd() * .1 }) === 8) done(); } done();
  } }); return lists;
};

/* ---- The Golgi: sacs on circles around a place to the right of it, the first one next to the nucleus ---- */
export const golgi = ({ golgi: [x, z, n] }) => { const c = [x + 1.62, z - .1], bend = [-.03, .05, -.02, .04, 0, .02, -.06]; return { c, sacs: Array.from({ length: n }, (_, k) => ({ r: 2.02 - k * .143, half: .5 - .01 * k + bend[k], y: -.56 + k * .078 })), at: (k, a, out = 0) => { const r = 2.02 - k * .143 + out; return [c[0] - Math.cos(a) * r, c[1] + Math.sin(a) * r]; } }; };

/* ---- What rests on the floor. Mitochondria: how high each lies, and a place on it, `u` along and `w` across from its middle; round things, [x, z, size, height]: the place of their middle ---- */
export const MITO = [.40, .27];         // half the length of the straight part of a mitochondrion, and how wide it is to each side
export const mito = (L) => ([x, z, turn, low, size]) => { const c = Math.cos(turn), s = Math.sin(turn), on = (u, w) => [x + (u * c - w * s) * size, z + (u * s + w * c) * size], [long, wide] = MITO; return { on, y: rest(L)(Array.from({ length: 63 }, (_, i) => on(Math.cos(i / 10) * (long + wide), Math.sin(i / 10) * (wide + .02))), low - .19 * size) + .19 * size }; };
export const ball = (L) => ([x, z, size, low]) => [x, rest(L)(disc(x, z, size, 12).outer, low - size * .3) + size * .3, z];

/* ---- The tracks that set out from the foot of the centrioles: the place `t` of the way along track i. They lie on the floor, pass under the Golgi, and end under the steps of the bowl ---- */
export const track = ({ hub: [x, z], tracks }, i, t) => { const [a, l, bend] = tracks[i], r = .24 + t * l, b = a + bend * t * t; return [x + Math.cos(b) * r, -.677 + (i % 3) * .012, z + Math.sin(b) * r * .9]; };
// Something carried along one: the foot of the motor that walks there, which way it goes, and the middle of what it carries, which hangs a little behind the track, so that one sees the motor. `back`: it goes to the centrioles.
export const behind = (size) => .02 + size * .8, over = (size) => .10 + size * .3;
export const carried = (L, i, t, size, back = false) => {
  const [x, y, z] = track(L, i, t), [bx, , bz] = track(L, i, t - .02), way = back ? -1 : 1, turn = Math.atan2((z - bz) * way, (x - bx) * way), side = Math.cos(turn) > 0 ? -1 : 1, foot = [x, y + .014, z];
  return { foot, turn, side, at: [x - Math.sin(turn) * side * behind(size), foot[1] + over(size), z + Math.cos(turn) * side * behind(size)] };
};
// The pair of lipids in the middle of the place where the protein gets out, and how many to each side of it move.
export const door = (L) => { const { n, at } = skin(L), far = (i) => { const [x, z] = at(i, 0); return hyp(x - L.door[0], z - L.door[1]); }; let i = 0; for (let k = 1; k < n; k++) if (far(k) < far(i)) i = k; return { middle: i, reach: 9 }; };
