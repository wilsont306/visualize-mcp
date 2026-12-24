// The plan of the cell: where each part lies, seen from above. x to the right, z towards the reader, y up; the page is y = 0, and the cell is let into it.
import { TAU, clamp, hyp, mix, toLine } from '../sheets.js';

const WIDE = {
  cell: [4.72, 2.72, 2.32], bounds: [-5.6, -3.6, 5.6, 3.6],                                   // half axes, and how much fuller than an ellipse; all that stands there
  nucleus: [-.95, -.04, 1.32], core: [-.59, -.18],                                            // the nucleus, and the nucleolus in it
  rough: [[1.98, 4.95], [2.10, 4.87], [2.40, 4.73], [2.62, 4.89], [2.68, 4.65], [2.80, 4.59]],   // sheets from the inside out: first and last turn around the nucleus (a quarter turn faces the reader)
  smooth: [[.45, -1.66, .88, .46, .05], [1.32, -1.38, .72, .33, .42], [-.1, -1.72, .5, .3, -.1]],   // ovals that are a net together: middle, half axes, turn
  golgi: [2.02, .22, 7], hub: [.92, .5],                                                      // … and how many sacs
  mitos: [[-2.36, 1.36, .52, -.36, 1.04], [.42, 1.52, -.08, -.40, 1.08], [2.72, 1.24, -.44, -.40, 1.06], [3.52, -.30, 1.32, -.42, .98], [2.72, -1.40, .46, -.42, 1], [-3.12, -1.22, -.78, -.38, .92]],   // … turn, height, size
  lysos: [[-1.30, 1.72, .18, -.44], [3.86, .50, .2, -.40], [1.52, 1.42, .17, -.50], [-3.66, .42, .17, -.36]],   // … size, height
  vesicles: [[1.0, -.42, .1, -.47], [1.22, 1.08, .085, -.5], [.72, -.82, .085, -.5], [3.06, .52, .11, -.44], [2.86, -.72, .1, -.42], [2.92, -.04, .115, -.40], [4.08, -.12, .115, -.12], [2.2, 1.62, .09, -.5], [-.55, 1.86, .1, -.5], [1.32, -.72, .08, -.5]],
  tracks: [[.55, 1.75, .3], [1.05, 1.15, -.2], [1.75, 1.35, .3], [2.35, 2.2, .35], [-.42, 2.3, -.3], [-.95, 1.7, .2], [-1.65, 1.5, -.25], [.1, 1, .1], [2, 1.75, -.15]],   // which way each sets out from the centrioles, how far it goes, how it bends
  gates: 13,
};
// On a phone a rounder cell with fewer of everything, so that each is large.
const PHONE = {
  cell: [2.95, 3.05, 2.25], bounds: [-3.7, -3.8, 3.7, 3.8],
  nucleus: [-.62, -.66, 1.18], core: [-.3, -.8], rough: [[1.75, 4.35], [1.95, 4.25], [2.25, 4.05]], smooth: [[.5, -2.02, .74, .34, .16], [1.2, -1.74, .54, .3, .6]],
  golgi: [1.28, .56, 5], hub: [.42, .66], mitos: [[-1.05, 1.6, .42, -.36, 1], [.55, 2.12, -.2, -.40, 1.02], [1.98, -.95, 1.05, -.42, .95]], lysos: [[-2.1, .92, .2, -.38], [1.72, 1.9, .2, -.44]],
  vesicles: [[.75, .02, .1, -.47], [2.28, .35, .11, -.40], [2.15, .98, .1, -.42], [.1, 1.4, .09, -.5]], tracks: [[.7, 1.1, .3], [1.5, 1, -.2], [2.3, 1.4, .3], [-.5, 1.6, -.3], [-1.3, 1.5, .2], [.1, .8, .1]], gates: 10,
};
export const plan = (phone) => (phone ? PHONE : WIDE);

// The wave in which things rise starts at the nucleus: its middle, how far it goes, and how much slower it is towards the reader and away.
export const heart = ({ nucleus: [x, z], cell: [a, b] }) => [x, z, Math.max(a + Math.abs(x), b + Math.abs(z)), a / b > 1.4 ? 1.35 : 1];

/* ---- The bowl of the cell ---- */
export const FLOOR = -.70, LEDGES = [[.37, .11], [.47, -.01], [.60, -.13], [.77, -.27], [.97, -.41], [1.20, -.55]];   // how far in from the edge each step begins, and how high it lies
// the edge of the cell: rounder than an ellipse, and not quite even
export const wall = ({ cell: [a, b, n] }) => Array.from({ length: 220 }, (_, i) => { const t = i / 220 * TAU, c = Math.cos(t), s = Math.sin(t), r = (Math.abs(c / a) ** n + Math.abs(s / b) ** n) ** (-1 / n) * (1 + .012 * Math.sin(2 * t + .6) + .010 * Math.sin(3 * t + 1.9) + .005 * Math.sin(5 * t)); return [c * r, s * r]; });
export const edgeOf = (L) => toLine(wall(L));

/* ---- The nucleus: a little wider than it is deep, and turned ---- */
const LEAN = -.25, WIDER = 1.05, SHORTER = .96;
export const turned = (x, z, [cx, cz], a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dz = z - cz; return [dx * c + dz * s, -dx * s + dz * c]; };
export const nucleus = ({ nucleus: [nx, nz, r] }) => (x, z) => { const [u, w] = turned(x, z, [nx, nz], LEAN), a = Math.atan2(w, u); return hyp(u / WIDER, w / SHORTER) - r * (1 + .012 * Math.sin(3 * a + 1)); };
// the angle at which a place lies on it, from 0 to 1, and the place at an angle, `out` from its edge
export const round = ({ nucleus: [nx, nz] }) => (x, z) => { const [u, w] = turned(x, z, [nx, nz], LEAN); return Math.atan2(w / SHORTER, u / WIDER) / TAU; };
export const onNucleus = ({ nucleus: [nx, nz, r] }) => (a, out = 0) => { const c = Math.cos(LEAN), s = Math.sin(LEAN), x = Math.cos(a) * (r + out) * WIDER, z = Math.sin(a) * (r + out) * SHORTER; return [nx + x * c - z * s, nz + x * s + z * c]; };
export const outward = (a) => { const c = Math.cos(LEAN), s = Math.sin(LEAN), x = Math.cos(a), z = Math.sin(a); return [x * c - z * s, x * s + z * c]; };

/* ---- The rough ER: how far from the middle of the nucleus the edge of a sheet runs, and a place on it ---- */
export const reach = (L, k, a) => L.nucleus[2] + .15 + k * .195 + .035 * Math.sin(a * 5 + k * 1.3) + .02 * Math.sin(a * 11 + k * 2.1);
export const onRough = (L, k, a, back = 0) => [L.nucleus[0] + Math.cos(a) * (reach(L, k, a) - back) * 1.04, L.nucleus[1] + Math.sin(a) * (reach(L, k, a) - back)];
export const roughHigh = (k) => -.03 - k * .11;

/* ---- The Golgi: sacs on circles around a place to the right of it, the first one next to the nucleus ---- */
export const golgi = ({ golgi: [x, z, n] }) => { const c = [x + 1.62, z - .1], bend = [-.03, .05, -.02, .04, 0, .02, -.06]; return { c, sacs: Array.from({ length: n }, (_, k) => ({ r: 2.02 - k * .143, half: .5 - .01 * k + bend[k], y: -.56 + k * .078 })), at: (k, a, out = 0) => { const r = 2.02 - k * .143 + out; return [c[0] - Math.cos(a) * r, c[1] + Math.sin(a) * r]; } }; };
export { clamp, mix };
