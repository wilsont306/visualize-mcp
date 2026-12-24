// The plan of merge sort, as textbooks print it: a list is cut up until each number stands alone, then neighbours are merged until all are in order. x to the right, z towards the reader, y up; the page is y = 0.
import { clamp, hyp, mix, smooth } from '../sheets.js';

export const LIST = [35, 16, 50, 24, 47, 12, 27, 41];
// Two sorted parts into one: what the code on the card does, with its comparisons counted.
export function merge(left, right) { const l = [...left], r = [...right], merged = []; let compared = 0; while (l.length && r.length) { compared++; merged.push((l[0] <= r[0] ? l : r).shift()); } return { merged: [...merged, ...l, ...r], compared }; }
// The rows from the back to the front, each in its parts: the whole list, single numbers, and then one round of merging after the other. `compared`: how often two numbers are compared to make a row.
export const ROWS = (() => { const rows = [{ parts: [LIST], compared: 0 }, { parts: LIST.map((n) => [n]), compared: 0 }]; while (rows.at(-1).parts.length > 1) { const { parts } = rows.at(-1), next = { parts: [], compared: 0 }; for (let g = 0; g < parts.length; g += 2) { const { merged, compared } = merge(parts[g], parts[g + 1]); next.parts.push(merged); next.compared += compared; } rows.push(next); } return rows; })();
export const NAMES = ['list', 'single', 'pair', 'half', 'sorted'];

// Each row: where it lies, how high its plates are, how wide a number is, how thick a sheet against that, how far neighbours are apart, and how much more between pairs and between fours.
const WIDE = {
  bounds: [-5.1, -3.3, 6.5, 3.3], reach: 5.1,                                  // all that stands there; how far to the sides the tree goes at most
  rows: [[-2.22, .36, .55, .0170, .61, 0, 0], [-1.20, .29, .50, .0170, 1.06, .08, .46], [-.24, .22, .52, .0170, .575, .86, .36], [.74, .15, .55, .0170, .605, 0, 1.18], [2.02, .08, .79, .0230, .855, 0, 0]],
  card: [4.05, .96, .054],                                                     // the card with the code: its corner, and how large the letters are
};
const PHONE = {
  bounds: [-4.2, -4.2, 4.2, 4.2], reach: 4.2,
  rows: [[-3.00, .36, .66, .0170, .72, 0, 0], [-1.56, .29, .62, .0170, .91, .04, .06], [-.12, .22, .64, .0170, .69, .42, .20], [1.32, .15, .66, .0170, .72, 0, .86], [2.92, .08, .80, .0215, .865, 0, 0]], card: null,
};
export const plan = (phone) => (phone ? PHONE : WIDE);
export const RIM = .055, FOOT = .13;                                           // how far a plate goes beyond its numbers, and in front of them, where something is written

// where the number at place `i` of a row stands
export const across = ({ rows }, r, i) => { const [, , , , next, two, four] = rows[r]; return (i - 3.5) * next + (Math.floor(i / 2) - 1.5) * two + (Math.floor(i / 4) - .5) * four; };
// the plates of a row, each under one part: [x0, z0, x1, z1]
export const plates = (L, r) => { const [z, , w] = L.rows[r], e = w / 2 + RIM; let i = 0; return ROWS[r].parts.map(({ length: n }) => { const box = [across(L, r, i) - e, z - e, across(L, r, i + n - 1) + e, z + e + FOOT]; i += n; return box; }); };
// The ways of the numbers from a row to the next, by place: [from, to].
export const ways = (r) => { const to = ROWS[r + 1].parts.flat(); return ROWS[r].parts.flat().map((n, i) => ({ n, i, k: to.indexOf(n) })); };
export const way = (L, r, { i, k }, n = 26) => { const [z0, , a] = L.rows[r], [z1, , b] = L.rows[r + 1], x0 = across(L, r, i), x1 = across(L, r + 1, k); return Array.from({ length: n + 1 }, (_, q) => { const t = q / n; return [mix(x0, x1, smooth(.04, .96, t)), mix(z0 + a / 2, z1 - b / 2, t)]; }); };
// how high a way lies: level on its plates, falling between them
export const high = ({ rows }, r) => { const [z0, y0, a] = rows[r], [z1, y1, b] = rows[r + 1]; return (z) => mix(y0, y1, clamp((z - z0 - a / 2 - RIM - FOOT) / (z1 - z0 - (a + b) / 2 - RIM * 2 - FOOT))); };
// Where two parts are merged: between their plates. [the row they stand in, x, z]
export const merges = (L) => [1, 2, 3].flatMap((r) => { const p = plates(L, r); return p.flatMap(([, , a, z], g) => (g % 2 ? [] : [[r, (a + p[g + 1][0]) / 2, z - .02]])); });
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); };
// How far a place is from everything that stands there: the ground of the tree is cut along this.
export function around(L) {
  const boxes = L.rows.flatMap((_, r) => plates(L, r)).map(([a, b, c, d]) => [(a + c) / 2, (b + d) / 2, (c - a) / 2, (d - b) / 2]), roads = [0, 1, 2, 3].flatMap((r) => ways(r).flatMap((w) => { const l = way(L, r, w, 6); return l.slice(1).map((q, k) => [...l[k], ...q]); }));
  return (x, z) => {
    let d = 2; for (const [cx, cz, w, h] of boxes) { const u = Math.abs(x - cx) - w, v = Math.abs(z - cz) - h; if (u < 1 && v < 1) d = smin(d, hyp(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v)), .22); }
    for (const [ax, az, bx, bz] of roads) if (z > az - 1 && z < bz + 1) { const ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)); d = smin(d, hyp(x - ax - ex * t, z - az - ez * t) - .06, .14); } return d;
  };
}
