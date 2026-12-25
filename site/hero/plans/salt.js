// The plan of a salt crystal in a beaker of water, cut open like a figure in a book: where each ion and each water lies. x to the right, z down the page and towards the reader, y up; the page is y = 0.
// Ions are drawn to scale: 102 picometres around for sodium, 181 for chloride, 282 from one to the next. The beaker is not: it only says where one is.
import { TAU, clamp, hyp, smooth } from '../sheets.js';

const STEP = 282; export const RADIUS = { Na: 102, Cl: 181, O: 128, H: 90 };   // a water a little smaller than it is, so that one sees whom it holds
const BOND = 95.7, HALF = 104.5 / 360 * Math.PI;                    // in a water: from the oxygen to a hydrogen, and half the angle between the two
const NEAR = { Na: 243, Cl: 318 };                                         // from an ion to the oxygen of a water that holds it

const WIDE = {
  eye: { at: [0, -.12, .10], rise: 60 }, bounds: [-4.4, -5.8, 4.4, 3.3],   // where the reader looks, and how steeply; all that stands there, and above the beaker the place where the crystal is before it falls in
  step: .60, glass: { half: 3.55, top: -2.52, foot: 2.5, round: .45, thick: .16, flare: .36 }, water: -2.1,   // from one ion to the next. The beaker: half as wide as this inside, from here down to there, how round its corners are, how much wider it is at the top; where the water ends there
  block: [5, 5, 3], corner: [-2.86, 1.4],                                  // how many ions there are from left to right, down the page and one on the other; where the one at the lower left lies
  out: [.95, -.08, .06], pull: [-1.58, -.76, .06],                          // how far the corner ion has come out of its place, in steps; and on which sides of it the three waters are
  free: [['Cl', 1.12, -1.10, 0], ['Na', 2.42, .47, 0]],                    // ions that float, each with water around: where, and how that is turned
  alone: [2.95, -1.56, 2.2],                                                // a water that holds nobody: where, and which way it points
  goes: [[2.74, -.55, -1.18, -.6], [2.58, -.52, .74, -.2], [.98, -.55, -1.12, .25], [.95, -.50, 1.20, -.15]],   // in the story: where those who leave the crystal float to, [x, y, z], and how the six waters around them are turned
};
// On a phone a narrower beaker with a smaller crystal in it, so that each ion is large.
const PHONE = {
  eye: { at: [0, -.12, .06], rise: 62 }, bounds: [-3.5, -6.1, 3.5, 3.9],
  step: .64, glass: { half: 2.66, top: -3.05, foot: 3.0, round: .5, thick: .16, flare: .3 }, water: -2.6,
  block: [4, 4, 3], corner: [-2.1, 1.66], out: [.95, -.08, .06], pull: [-1.12, -.40, .32],   // the waters more in front, so that the line from its name gets to the ion
  free: [['Na', 1.45, -1.52, 0]], alone: [-1.95, -1.98, 2.2],
  goes: [[1.49, -.55, -1.80, .05], [1.59, -.52, 1.77, -.4], [1.42, -.55, .16, -.15]],
};
export const plan = (phone) => (phone ? PHONE : WIDE);
export const unit = (L) => L.step / STEP;                                  // how large a picometre is

/* ---- The beaker and the water in it ---- */
export const FLOOR = -.90;
// distance to the inside of the beaker, below 0 inside; at the top left it bends outwards, to pour from
export const inside = ({ glass: { half, top, foot, round, flare } }) => (x, z) => { const u = Math.abs(x) - half - flare * clamp((foot - z) / (foot - top)) + round - (x < 0 ? .22 : 0) * smooth(top + .42, top, z) ** 2, v = z - foot + round; return hyp(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - round; };
// where the water ends: even, and a little way up the glass
export const surface = (L) => (x) => L.water - .10 * Math.exp(-Math.max(0, L.glass.half + L.glass.flare - Math.abs(x)) / .13);
// When it dries, it goes down in the picture, from the open end to the foot. What lies on the ground goes with it, by strips: which one a place is in, from the foot on, and how many there are. In the player `pool` the water has the number 0, the line where it ends 1, and the strips have those after that.
const STRIP = .42; export const strip = ({ glass: { foot } }, z) => Math.floor((foot - z) / STRIP), strips = (L) => strip(L, L.water) + 1;
// an outline without the points that lie on a straight line between others
export const spare = (l) => { const out = [l[0]]; for (let i = 1, from = 0; i < l.length; i++) { const [ax, az] = l[from], [bx, bz] = l[(i + 1) % l.length], d = hyp(bx - ax, bz - az) || 1; let off = 0; for (let k = from + 1; k <= i; k++) off = Math.max(off, Math.abs((l[k][0] - ax) * (bz - az) - (l[k][1] - az) * (bx - ax)) / d); if (off > .0015) { out.push(l[i]); from = i; } } return out; };

/* ---- The crystal: sodium and chloride by turns, along the rows, from row to row and from layer to layer ---- */
export const FLAT = .7;                                                    // how high a ball is, for its width
// An ion by its layer from below, its row from the top of the page and its place from the left. The one that leaves, in front at the right on top, is a chloride.
export const ion = (L, [l, j, i]) => { const { step, corner: [x, z], block: [n, rows, layers] } = L; return { what: (i + j + l + n + rows + layers - 3) % 2 ? 'Na' : 'Cl', cell: [l, j, i], x: x + i * step, y: FLOOR + .03 + RADIUS.Cl * unit(L) * FLAT + l * step, z: z - (rows - 1 - j) * step }; };
// Who leaves it in the story, one after the other: first the corner, which is on its way out already, then those who stand at a corner once the ones before are gone; the last one is only pulled at. How many layers, rows and places from there.
const LEAVE = [[0, 0, 0], [0, 1, 0], [0, 2, 0], [0, 0, 1], [0, 1, 1]];
export const leaving = ({ block: [n, rows, layers], goes }) => LEAVE.slice(0, goes.length + 1).map(([l, j, i]) => [layers - 1 - l, rows - 1 - j, n - 1 - i]);
// In the story everything has a number (`one` in sheets.js): the crystal without those who leave, and what still pulls at its corner ion; each who leaves, the dark between it and the layer below, and the sign of the one below it, which one sees when it has gone; the ions that float; of each water the oxygen, its two hydrogens and what is written on the three; and the shadow of each water.
export const ONE = { crystal: 0, hold: 1, ion: (q) => 2 + q * 3, dark: (q) => 3 + q * 3, below: (q) => 4 + q * 3, floats: (i) => 17 + i, water: (w) => 19 + w * 6, shade: (w) => 181 + w };
// All that one can see of it, from above, from the front and from the right, also when they have left. `top`: it is in the figure on the page; `open`: nobody lies above it; `below`: the number of its sign, if one sees that only when who lies there has left
export function crystal(L) {
  const { block: [n, rows, layers] } = L, gone = leaving(L).map(String), who = (...cell) => gone.indexOf(`${cell}`), is = (l, j, i) => l < layers && j < rows && i < n && who(l, j, i) < 0, out = [];
  for (let l = 0; l < layers; l++) for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const q = who(l, j, i), above = who(l + 1, j, i); if (q === 0 || (q < 0 && is(l + 1, j, i) && is(l, j + 1, i) && is(l, j, i + 1))) continue;
    out.push({ ...ion(L, [l, j, i]), one: q > 0 ? ONE.ion(q) : ONE.crystal, top: l === layers - 1, open: l === layers - 1 || above === 0, below: above >= 0 && above < L.goes.length ? ONE.below(above) : null });
  }
  return out;
}

/* ---- Water that holds an ion: with its oxygen if that is sodium, with one hydrogen if it is chloride. ---- */
// `way`: on which side of the ion it is, and in what it gives, which way the water points; `k`: if that is odd, one hydrogen holds chloride, if it is even, the other; `far`: how many times its true distance it is away, if it does not hold it yet.
// It lies higher or lower than the ion, along the reader's line of sight, so that he sees it at that distance and sees what holds the ion: the oxygen beside sodium, all of a hydrogen over the edge of chloride. The further in front, the higher: of two that meet one lies over the other.
const UP = { Na: -.10, Cl: .46 };
export const holding = (L, { what, x, y, z }, way, k, far = 1) => { const d = NEAR[what] * unit(L) * far, up = UP[what] + .06 * Math.sin(way + .3); return { x: x + Math.cos(way) * d, y: y + up, z: z + Math.sin(way) * d + up / Math.tan(L.eye.rise * Math.PI / 180), way: what === 'Na' ? way : way + Math.PI + HALF * (k % 2 ? 1 : -1) }; };
// the corner ion, already out of its place, and the three waters that pull at it; `BY`: with which of their hydrogens these hold it, and those that join them in the story
export const BY = [0, 1, 1, 1, 1, 1];
export const corner = (L) => { const home = ion(L, leaving(L)[0]), [a, b, c] = L.out, out = { ...home, top: true, open: true, x: home.x + L.step * a, y: home.y + L.step * b, z: home.z + L.step * c }; return { ...out, home, waters: L.pull.map((way, k) => holding(L, out, way, BY[k])) }; };
// one of the six waters around an ion that floats
const around = (L, o, spin, k) => holding(L, o, spin + k / 6 * TAU, k);
// the ions that float, near the ground, so that their shadows lie under them
export const shells = (L) => L.free.map(([what, x, z, spin]) => { const o = { what, top: true, open: true, x, y: what === 'Na' ? -.52 : -.58, z }; return { ...o, waters: Array.from({ length: 6 }, (_, k) => around(L, o, spin, k)) }; });
export const OVER = .05;                                                   // how much higher its oxygen lies
// where its two hydrogens lie: a little lower, so that the oxygen lies on them
export const hydrogens = (L, { x, y, z, way }) => [-1, 1].map((s) => ({ x: x + Math.cos(way + s * HALF) * BOND * unit(L), y: y - .12, z: z + Math.sin(way + s * HALF) * BOND * unit(L) }));
// Where what is written on these stands, and how large it is: off their middle, away from the oxygen as one sees the two, for that covers it. On one that lies behind the oxygen it is not there, so that it does not look out half.
export const signs = (L, o) => { const far = BOND * unit(L); return hydrogens(L, o).map(({ x, y, z }) => { const a = x - o.x, b = z - o.z + .6 * far, by = far / hyp(a, b); return { x: x + a * by * .64, y, z: z + b * by * .4, size: smooth(-.55, -.51, (z - o.z) / far) }; }); };
export const alone = ({ alone: [x, z, way] }) => ({ x, y: -.5, z, way });
// All waters, by their numbers: those of the picture at rest, and as many more as the story needs: six for each ion that leaves, and three for the one that is only pulled at. These are cut where they hold it.
export const waters = (L) => {
  const rest = [...corner(L).waters, ...shells(L).flatMap((o) => o.waters), alone(L)], all = leaving(L).flatMap((cell, q) => { const o = ion(L, cell), [x, y, z, spin] = L.goes[q] ?? [o.x, o.y, o.z, 0]; return Array.from({ length: L.goes[q] ? 6 : 3 }, (_, k) => around(L, { ...o, x, y, z }, spin, k)); });
  return [...rest, ...all.slice(rest.length)];
};
