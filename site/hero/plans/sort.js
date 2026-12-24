// The plan of merge sort, as textbooks print it: a list is cut up until each number stands alone, then neighbours are merged until all are in order.
// It is measured on the page: x to the right, z towards the reader. What stands up out of the page is set on the reader's lines of sight, so that it covers the very place where it is printed.
import { hyp, mix } from '../sheets.js';

export const LIST = [35, 16, 50, 24, 47, 12, 27, 41], ORDER = [...LIST].sort((a, b) => a - b);
// Two sorted parts into one: what the code on the card does, with its comparisons counted.
export function merge(left, right) { const l = [...left], r = [...right], merged = []; let compared = 0; while (l.length && r.length) { compared++; merged.push((l[0] <= r[0] ? l : r).shift()); } return { merged: [...merged, ...l, ...r], compared }; }
// The rows from the back to the front, each in its parts: the whole list, single numbers, and then one round of merging after the other. `compared`: how often two numbers are compared to make a row.
export const ROWS = (() => { const rows = [{ parts: [LIST], compared: 0 }, { parts: LIST.map((n) => [n]), compared: 0 }]; while (rows.at(-1).parts.length > 1) { const { parts } = rows.at(-1), next = { parts: [], compared: 0 }; for (let g = 0; g < parts.length; g += 2) { const { merged, compared } = merge(parts[g], parts[g + 1]); next.parts.push(merged); next.compared += compared; } rows.push(next); } return rows; })();
export const NAMES = ['list', 'single', 'pair', 'half', 'sorted'], LAST = ROWS.length - 1;

// `eye`: what the reader looks at, and how steeply; `rows`: where each lies, how wide a number is, how far neighbours are apart, how much more between pairs and between fours, and how high its trays are;
// `signs`: how large the round plates between two parts are, row by row; `card`: the corner of the card with the code; `bounds`: all that stands there.
const FAR = 14.6;                       // how far off the reader stands (picture.js)
const WIDE = {
  eye: { at: [0, .1, .1], rise: 60 }, bounds: [-5.3, -3.8, 7.7, 3.8],
  rows: [[-2.97, .57, .63, 0, 0, .15], [-1.77, .57, 1.14, .06, .46, .13], [-.61, .57, .65, .84, .36, .11], [.51, .58, .65, 0, 1.20, .09], [1.75, .86, .925, 0, 0, .07]],
  signs: [0, .17, .20, .26], card: [4.30, .74],
};
const PHONE = {
  eye: { at: [0, .1, 0], rise: 62 }, bounds: [-4.4, -4.6, 4.4, 4.6],
  rows: [[-3.38, .70, .76, 0, 0, .15], [-2.02, .67, .92, .04, .08, .13], [-.64, .69, .75, .42, .20, .11], [.72, .70, .77, 0, .84, .09], [2.36, .83, .885, 0, 0, .07]],
  signs: [0, .20, .23, .29], card: null,
};
export const plan = (phone) => (phone ? PHONE : WIDE);
export const RIM = .06, DEEP = .84, FRONT = .50;                               // how far a tray goes beyond its numbers; how deep a number is against its width; and what room the sorted list has in front, for its places
export const SHEET = .0115;                                                    // a number stands as many sheets high as it says
// A place of the page, at a height: how much smaller things are there, and where they stand to cover it.
export const lift = ({ eye: { at: [ex, y, z], rise } }) => { const a = rise * Math.PI / 180, ey = y + Math.sin(a) * FAR, ez = z + Math.cos(a) * FAR; return { small: (h) => (ey - h) / ey, to: (x, z, h) => { const s = (ey - h) / ey; return [ex + (x - ex) * s, h, ez + (z - ez) * s]; } }; };

// where the number at place `i` of a row stands
export const across = ({ rows }, r, i) => { const [, , next, two, four] = rows[r]; return (i - 3.5) * next + (Math.floor(i / 2) - 1.5) * two + (Math.floor(i / 4) - .5) * four; };
// the frames around the parts of a row: [x0, z0, x1, z1]
export const frames = (L, r) => { const [z, w] = L.rows[r], e = w / 2 + RIM, d = w * DEEP / 2 + RIM; let i = 0; return ROWS[r].parts.map(({ length: n }) => { const box = [across(L, r, i) - e, z - d, across(L, r, i + n - 1) + e, z + d + (r === LAST ? FRONT : 0)]; i += n; return box; }); };
// The ways of the numbers from a row to the next, by place: [from, to]; and each as a line on the page, from the foot of one frame to the head of the next.
export const ways = (r) => { const to = ROWS[r + 1].parts.flat(); return ROWS[r].parts.flat().map((n, i) => ({ n, i, k: to.indexOf(n) })); };
export const way = (L, r, { i, k }, n = 28) => {
  const [z0, a] = L.rows[r], [z1, b] = L.rows[r + 1], from = [across(L, r, i), z0 + a * DEEP / 2 + RIM], to = [across(L, r + 1, k), z1 - b * DEEP / 2 - RIM], deep = to[1] - from[1], bend = deep * (.6 + .3 * Math.min(1, Math.abs(to[0] - from[0]) / 4));   // the further aside a number goes, the longer it goes straight on at first; most points stand where it bends
  return Array.from({ length: n + 1 }, (_, q) => { const t = q / n - Math.sin(q / n * Math.PI * 2) * .1, u = 1 - t, c = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t; return [mix(from[0], to[0], d + e), from[1] + c * bend + d * (deep - bend) + e * deep]; });
};
// Where two parts are merged: between their frames and the one they go into, just above the highest number that passes there. [the row they stand in, x, z, how large the round plate is, how high it lies]
export const merges = (L) => [1, 2, 3].flatMap((r) => { const p = frames(L, r); return frames(L, r + 1).map(([, z], g) => [r, (p[2 * g][2] + p[2 * g + 1][0]) / 2, (p[0][3] + z) / 2, L.signs[r], L.rows[r][5] + Math.max(...ROWS[r + 1].parts[g]) * SHEET + .06]); });
// A place on such a plate, from its middle to its rim.
export const sign = (L, n, u = 0, v = 0) => { const [, x, z, R, h] = merges(L)[n]; return lift(L).to(x + u * R, z + v * R, h); };
// A place on a number as it stands there: `u` and `v` go from -.5 to .5 across it and towards the reader.
export const spot = (L, r, i, u = 0, v = 0) => { const [z, w, , , , foot] = L.rows[r]; return lift(L).to(across(L, r, i) + u * w, z + v * w * DEEP, foot + ROWS[r].parts.flat()[i] * SHEET); };
