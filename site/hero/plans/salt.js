// The plan of a salt crystal in a glass of water, cut open like a figure in a book: where each ion and each water lies. x to the right, z down the page and towards the reader, y up; the page is y = 0.
// Ions are drawn to scale: 102 picometres around for sodium, 181 for chloride, 282 from one to the next. The glass is not: it only says where one is.
import { TAU, hyp, smooth } from '../sheets.js';

const STEP = 282; export const RADIUS = { Na: 102, Cl: 181, O: 128, H: 90 };   // a water a little smaller than it is, so that one sees whom it holds
export const BOND = 95.7, HALF = 104.5 / 360 * Math.PI;                    // in a water: from the oxygen to a hydrogen, and half the angle between the two
const NEAR = { Na: 243, Cl: 318 };                                         // from an ion to the oxygen of a water that holds it

const WIDE = {
  step: .55, bounds: [-5.6, -3.6, 5.6, 3.6],                               // from one ion to the next; all that stands there
  glass: { half: 4.3, top: -2.52, foot: 2.5, round: .8, thick: .2 }, water: -2.1,   // half as wide as this, from here down to there, and how round its corners are; where the water ends at the top
  corner: [-3.62, 1.90], layers: [[6, 8, 9, 10, 11], [5, 6, 8, 9, 10], [3, 5, 7, 7, 8]],   // the lowest ion at the left; layer upon layer, how many ions each row has, the one furthest up the page first
  leaving: [2, 2, 6], seen: { Na: [2, 2, 3], Cl: [2, 3, 3] },              // layer, row and place of the ion on its way out, and of the two one can go up to
  free: [['Cl', 1.38, -1.02, .52], ['Na', 3.22, -1.02, .52], ['Na', 3.18, .98, .52]],   // ions that float, each with water around: where, and how that is turned
  alone: [2.05, .42, 2.2],                                                 // a water that holds nobody: where, and which way it points
};
// On a phone a narrower glass with a smaller crystal in it, so that each ion is large.
const PHONE = {
  step: .60, bounds: [-3.7, -3.9, 3.7, 3.9],
  glass: { half: 2.72, top: -3.05, foot: 3.0, round: .8, thick: .2 }, water: -2.6,
  corner: [-2.02, 2.34], layers: [[4, 5, 7], [3, 5, 6], [3, 4, 5]], leaving: [2, 1, 3], seen: { Na: [2, 2, 1], Cl: [2, 1, 1] },
  free: [['Cl', -1.25, -1.35, .52], ['Na', 1.3, -1.42, .52]], alone: [1.9, .45, 2.2],
};
export const plan = (phone) => (phone ? PHONE : WIDE);
export const unit = (L) => L.step / STEP;                                  // how large a picometre is
// Things rise from the crystal outwards: the middle of that wave, how far it goes, and how much slower it is up and down the page.
export const heart = (L) => [L.corner[0] + 2, L.corner[1] - 1.2, L.glass.half * 1.7, 1.3];

/* ---- The glass and the water in it ---- */
export const FLOOR = -.90, LEDGES = [[.10, -.12], [.24, -.32], [.40, -.56]];   // how far in from the glass each step begins, and how high it lies
// distance to the inside of the glass, below 0 inside; at the top it bends outwards
export const inside = ({ glass: { half, top, foot, round } }) => (x, z) => { const u = Math.abs(x) - half + round - .17 * smooth(top + .42, top, z) ** 2, v = z - foot + round; return hyp(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - round; };
// where the water ends: nearly even, and a little way up the glass
export const surface = (L) => (x) => L.water - .10 * Math.exp(-Math.max(0, L.glass.half - Math.abs(x)) / .13) - .012 * Math.sin(x * 2.3 + 1);
// an outline without the points that lie on a straight line between others
export const spare = (l) => { const out = [l[0]]; for (let i = 1, from = 0; i < l.length; i++) { const [ax, az] = l[from], [bx, bz] = l[(i + 1) % l.length], d = hyp(bx - ax, bz - az) || 1; let off = 0; for (let k = from + 1; k <= i; k++) off = Math.max(off, Math.abs((l[k][0] - ax) * (bz - az) - (l[k][1] - az) * (bx - ax)) / d); if (off > .0015) { out.push(l[i]); from = i; } } return out; };

/* ---- The crystal: sodium and chloride by turns, along the rows, from row to row and from layer to layer ---- */
const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const ion = (L, [l, j, i]) => { const { step, corner: [x, z], layers: [{ length: rows }] } = L; return { what: (i + j + l + rows) % 2 ? 'Cl' : 'Na', cell: [l, j, i], x: x + i * step, y: FLOOR + .03 + RADIUS.Cl * unit(L) * .7 + l * step, z: z - (rows - 1 - j) * step }; };
// all that one can see of it: `open` are the sides on which nobody sits, `top` says that nobody sits above
export function crystal(L) {
  const { layers, leaving } = L, is = (l, j, i) => i >= 0 && i < (layers[l]?.[j] ?? 0) && `${[l, j, i]}` !== `${leaving}`, out = [];
  layers.forEach((counts, l) => counts.forEach((n, j) => { for (let i = 0; i < n; i++) if (is(l, j, i)) { const open = WAYS.filter(([a, b]) => !is(l, j + b, i + a)), top = !is(l + 1, j, i); if (open.length || top) out.push({ ...ion(L, [l, j, i]), open, top }); } })); return out;
}

/* ---- Water that holds an ion: with its oxygen if that is sodium, with one hydrogen if it is chloride. `way`: on which side of the ion, and then which way the water points. ---- */
export const holding = (L, { what, x, y, z }, way, k, up) => { const d = NEAR[what] * unit(L); return { x: x + Math.cos(way) * d, y: y + up, z: z + Math.sin(way) * d, way: what === 'Na' ? way : way + Math.PI + HALF * (k % 2 ? 1 : -1) }; };
// the corner ion, already a little out of its place, and the three waters that pull at it
export const corner = (L) => { const home = ion(L, L.leaving), out = { ...home, x: home.x + L.step * .42, y: home.y - .02, z: home.z - L.step * .5 }; return { ...out, home, waters: [-1.95, -.9, .15].map((way, k) => holding(L, out, way, k, k === 1 ? .02 : -.08)) }; };
// the ions that float: around each six waters, by turns a little higher and lower
export const shells = (L) => L.free.map(([what, x, z, spin]) => { const o = { what, x, y: what === 'Na' ? .12 : .08, z }; return { ...o, waters: Array.from({ length: 6 }, (_, k) => holding(L, o, spin + k / 6 * TAU, k, (what === 'Na' ? -.18 : -.10) + (k % 2 ? 1 : -1) * (what === 'Na' ? .09 : .07))) }; });
export const alone = ({ alone: [x, z, way] }) => ({ x, y: -.1, z, way });
