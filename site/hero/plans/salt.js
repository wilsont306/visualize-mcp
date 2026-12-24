// The plan of a salt crystal in a beaker of water, cut open like a figure in a book: where each ion and each water lies. x to the right, z down the page and towards the reader, y up; the page is y = 0.
// Ions are drawn to scale: 102 picometres around for sodium, 181 for chloride, 282 from one to the next. The beaker is not: it only says where one is.
import { FAR, TAU, clamp, hyp, smooth } from '../sheets.js';

const STEP = 282; export const RADIUS = { Na: 102, Cl: 181, O: 128, H: 90 };   // a water a little smaller than it is, so that one sees whom it holds
const BOND = 95.7, HALF = 104.5 / 360 * Math.PI;                    // in a water: from the oxygen to a hydrogen, and half the angle between the two
const NEAR = { Na: 243, Cl: 318 };                                         // from an ion to the oxygen of a water that holds it

const WIDE = {
  eye: { at: [0, -.12, .10], rise: 60 }, bounds: [-4.4, -3.2, 4.4, 3.3],   // where the reader looks, and how steeply; all that stands there
  step: .60, glass: { half: 3.55, top: -2.52, foot: 2.5, round: .45, thick: .16, flare: .36 }, water: -2.1,   // from one ion to the next. The beaker: half as wide as this inside, from here down to there, how round its corners are, how much wider it is at the top; where the water ends there
  block: [5, 5, 3], corner: [-2.86, 1.4],                                  // how many ions there are from left to right, down the page and one on the other; where the one at the lower left lies
  out: [.95, -.08, .06], pull: [-1.58, -.76, .06],                          // how far the corner ion has come out of its place, in steps; and on which sides of it the three waters are
  free: [['Cl', 1.12, -1.10, 0], ['Na', 2.42, .55, 0]],                    // ions that float, each with water around: where, and how that is turned
  alone: [2.95, -1.56, 2.2],                                                // a water that holds nobody: where, and which way it points
};
// On a phone a narrower beaker with a smaller crystal in it, so that each ion is large.
const PHONE = {
  eye: { at: [0, -.12, .06], rise: 62 }, bounds: [-3.5, -3.8, 3.5, 3.9],
  step: .64, glass: { half: 2.66, top: -3.05, foot: 3.0, round: .5, thick: .16, flare: .3 }, water: -2.6,
  block: [4, 4, 3], corner: [-2.1, 1.66], out: [.95, -.08, .06], pull: [-1.12, -.40, .32],   // the waters more in front, so that the line from its name gets to the ion
  free: [['Na', 1.45, -1.52, 0]], alone: [-1.95, -1.98, 2.2],
};
export const plan = (phone) => (phone ? PHONE : WIDE);
export const unit = (L) => L.step / STEP;                                  // how large a picometre is
export const reader = ({ eye: { at: [x, y, z], rise } }) => { const a = rise * Math.PI / 180; return [x, y + Math.sin(a) * FAR, z + Math.cos(a) * FAR]; };

/* ---- The beaker and the water in it ---- */
export const FLOOR = -.90;
// distance to the inside of the beaker, below 0 inside; at the top left it bends outwards, to pour from
export const inside = ({ glass: { half, top, foot, round, flare } }) => (x, z) => { const u = Math.abs(x) - half - flare * clamp((foot - z) / (foot - top)) + round - (x < 0 ? .22 : 0) * smooth(top + .42, top, z) ** 2, v = z - foot + round; return hyp(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - round; };
// where the water ends: even, and a little way up the glass
export const surface = (L) => (x) => L.water - .10 * Math.exp(-Math.max(0, L.glass.half + L.glass.flare - Math.abs(x)) / .13);
// an outline without the points that lie on a straight line between others
export const spare = (l) => { const out = [l[0]]; for (let i = 1, from = 0; i < l.length; i++) { const [ax, az] = l[from], [bx, bz] = l[(i + 1) % l.length], d = hyp(bx - ax, bz - az) || 1; let off = 0; for (let k = from + 1; k <= i; k++) off = Math.max(off, Math.abs((l[k][0] - ax) * (bz - az) - (l[k][1] - az) * (bx - ax)) / d); if (off > .0015) { out.push(l[i]); from = i; } } return out; };

/* ---- The crystal: sodium and chloride by turns, along the rows, from row to row and from layer to layer ---- */
export const FLAT = .7;                                                    // how high a ball is, for its width
// An ion by its layer from below, its row from the top of the page and its place from the left. The one that leaves, in front at the right on top, is a chloride.
export const ion = (L, [l, j, i]) => { const { step, corner: [x, z], block: [n, rows, layers] } = L; return { what: (i + j + l + n + rows + layers - 3) % 2 ? 'Na' : 'Cl', cell: [l, j, i], x: x + i * step, y: FLOOR + .03 + RADIUS.Cl * unit(L) * FLAT + l * step, z: z - (rows - 1 - j) * step }; };
export const leaving = ({ block: [n, rows, layers] }) => [layers - 1, rows - 1, n - 1];
// all that one can see of it, from above, from the front and from the right. `top`: it is in the figure on the page; `open`: nobody lies above it
export function crystal(L) {
  const { block: [n, rows, layers] } = L, gone = `${leaving(L)}`, is = (l, j, i) => l < layers && j < rows && i < n && `${[l, j, i]}` !== gone, out = [];
  for (let l = 0; l < layers; l++) for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) if (is(l, j, i) && !(is(l + 1, j, i) && is(l, j + 1, i) && is(l, j, i + 1))) out.push({ ...ion(L, [l, j, i]), top: l === layers - 1, open: !is(l + 1, j, i) }); return out;
}

/* ---- Water that holds an ion: with its oxygen if that is sodium, with one hydrogen if it is chloride. ---- */
// `way`: on which side of the ion it is, and in what it gives, which way the water points; `up`: how much higher it lies, along the reader's line of sight, so that he sees it at its true distance.
const holding = (L, { what, x, y, z }, way, k, up) => { const d = NEAR[what] * unit(L); return { x: x + Math.cos(way) * d, y: y + up, z: z + Math.sin(way) * d + up / Math.tan(L.eye.rise * Math.PI / 180), way: what === 'Na' ? way : way + Math.PI + HALF * (k % 2 ? 1 : -1) }; };
const UP = { Na: -.10, Cl: .46 };                                          // so that one sees what holds the ion: the oxygen beside sodium, all of a hydrogen over the edge of chloride
// the corner ion, already out of its place, and the three waters that pull at it
export const corner = (L) => { const home = ion(L, leaving(L)), [a, b, c] = L.out, out = { ...home, top: true, open: true, x: home.x + L.step * a, y: home.y + L.step * b, z: home.z + L.step * c }; return { ...out, home, waters: L.pull.map((way, k) => holding(L, out, way, k, UP.Cl)) }; };
// the ions that float, near the ground, so that their shadows lie under them: around each six waters, by turns a little higher and lower
export const shells = (L) => L.free.map(([what, x, z, spin]) => { const o = { what, top: true, open: true, x, y: what === 'Na' ? -.52 : -.58, z }; return { ...o, waters: Array.from({ length: 6 }, (_, k) => holding(L, o, spin + k / 6 * TAU, k, UP[what] + (k % 2 ? .05 : -.05))) }; });
// where its two hydrogens lie: a little lower, so that the oxygen lies on them; `far`: how far from the middle of the oxygen, 1 being where they are
export const hydrogens = (L, { x, y, z, way }, far = 1) => [-1, 1].map((s) => ({ x: x + Math.cos(way + s * HALF) * BOND * unit(L) * far, y: y - .12, z: z + Math.sin(way + s * HALF) * BOND * unit(L) * far }));
export const alone = ({ alone: [x, z, way] }) => ({ x, y: -.5, z, way });
