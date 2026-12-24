// The plan of merge sort, as textbooks print it: a list is cut up until each number stands alone, then neighbours are merged until all are in order.
// It is measured on the page: x to the right, z towards the reader. What stands up out of the page is set on the reader's lines of sight, so that it covers the very place where it is printed.
import { hyp, mix } from '../sheets.js';

export const LIST = [35, 16, 50, 24, 47, 12, 27, 41], ORDER = [...LIST].sort((a, b) => a - b);
// Two sorted parts into one, as the code on the card does it: the numbers in the order in which they are taken, from the left part or from the right one, each with the one it was compared with.
export function merge(left, right) {
  const l = [...left], r = [...right], takes = []; while (l.length && r.length) { const smaller = l[0] <= r[0]; takes.push(smaller ? { n: l.shift(), left: true, against: r[0] } : { n: r.shift(), left: false, against: l[0] }); }
  return [...takes, ...l.map((n) => ({ n, left: true })), ...r.map((n) => ({ n, left: false }))];
}
// The rows from the back to the front, each in its parts: the whole list, single numbers, and then one round of merging after the other. `merges`: how each part of a row was made out of two of the row before.
export const ROWS = (() => { const rows = [{ parts: [LIST], merges: [] }, { parts: LIST.map((n) => [n]), merges: [] }]; while (rows.at(-1).parts.length > 1) { const { parts } = rows.at(-1), merges = parts.flatMap((part, g) => (g % 2 ? [] : [merge(part, parts[g + 1])])); rows.push({ parts: merges.map((takes) => takes.map(({ n }) => n)), merges }); } return rows; })();
export const NAMES = ['list', 'single', 'pair', 'half', 'sorted'], LAST = ROWS.length - 1, MANY = LIST.length;
export const COMPARED = ROWS.flatMap(({ merges }) => merges.flat()).filter(({ against }) => against).length;   // how often two numbers are compared until all are in order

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
// The ways of the numbers from a row to the next, by place: [from, to]; and each as a line on the page, from the foot of one frame to the head of the next. Where it would only just miss the round plate of its merge, it bends to the rim.
export const ways = (r) => { const to = ROWS[r + 1].parts.flat(); return ROWS[r].parts.flat().map((n, i) => ({ n, i, k: to.indexOf(n) })); };
export const way = (L, r, { i, k }, n = 28) => {
  const [z0, a] = L.rows[r], [z1, b] = L.rows[r + 1], from = [across(L, r, i), z0 + a * DEEP / 2 + RIM], to = [across(L, r + 1, k), z1 - b * DEEP / 2 - RIM], deep = to[1] - from[1], bend = deep * (.6 + .3 * Math.min(1, Math.abs(to[0] - from[0]) / 4));   // the further aside a number goes, the longer it goes straight on at first; most points stand where it bends
  const plate = merges(L).filter(([m]) => m === r)[Math.floor(k / ROWS[r + 1].parts[0].length)], off = plate ? (from[0] + to[0]) / 2 - plate[1] : 1, aside = Math.abs(off) < .5 && (from[0] - plate[1]) * (to[0] - plate[1]) > 0 ? Math.sign(off) * plate[3] * .9 - off : 0;
  return Array.from({ length: n + 1 }, (_, q) => { const t = q / n - Math.sin(q / n * Math.PI * 2) * .1, u = 1 - t, c = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t, z = c * bend + d * (deep - bend) + e * deep; return [mix(from[0], to[0], d + e) + aside * Math.sin(z / deep * Math.PI) ** 2, from[1] + z]; });
};
// The pile of sheets that a number stands as, so that its top covers the place where it is printed: the middle of its foot, how wide it is, and how high. `sunk`: how deep it has gone down into its tray.
export const stack = (L, r, i, sunk = 0) => { const [z, w, , , , foot] = L.rows[r], high = ROWS[r].parts.flat()[i] * SHEET, top = foot + high - sunk, { small, to } = lift(L), [x, , deep] = to(across(L, r, i), z, top); return { at: [x, foot - sunk, deep], wide: w * small(top), high }; };
// The same from pile to pile, over the rims of both trays; and the strip of paper over it: the points of its middle, as high as its number stands.
export const SECTIONS = 31, track = (L, r, w) => { const on = way(L, r, w, SECTIONS - 3), [[a, b], [c, d]] = [on[0], on.at(-1)]; return [[a, b - RIM], ...on, [c, d + RIM]]; };
export const strip = (L, r, w) => { const { to } = lift(L); return track(L, r, w).map(([x, z], q) => to(x, z, mix(L.rows[r][5], L.rows[r + 1][5], q / (SECTIONS - 1)) + w.n * SHEET - .002)); };
// Where two parts are merged: between their frames and the one they go into, just above the highest number that passes there. [the row they stand in, x, z, how large the round plate is, how high it lies]
export const merges = (L) => [1, 2, 3].flatMap((r) => { const p = frames(L, r); return frames(L, r + 1).map(([, z], g) => [r, (p[2 * g][2] + p[2 * g + 1][0]) / 2, (p[0][3] + z) / 2, L.signs[r], L.rows[r][5] + Math.max(...ROWS[r + 1].parts[g]) * SHEET + .06]); });
// The code that merges two parts, and those of its lines that decide, which are all that the card shows from far: how large they are written there, where the first one stands, how far they are apart, and how high the card lies.
export const CODE = ['def merge(left, right):', '    merged = []', '    while left and right:', '        if left[0] <= right[0]:', '            merged.append(left.pop(0))', '        else:', '            merged.append(right.pop(0))', '    return merged + left + right'], LINES = CODE.slice(3, 7).map((line) => line.slice(8));
export const CARD = { wide: 2.02, tall: .74, high: .12, inset: .1, size: .098, first: .165, row: .15, all: { size: .061, first: .107, row: .085 } };
// A place on line `i` of all the code: `u` goes from 0 to 1 along what is written there.
export const line = (L, i, u) => { const [x, y, z] = lift(L).to(...L.card, CARD.high), { size, first, row } = CARD.all, from = CODE[i].search(/\S/), one = size * .6; return [x + CARD.inset + mix(from, CODE[i].length, u) * one, y, z + first + i * row - size * .36]; };
// The marks of the story, by number: strokes over the eight numbers, seven cuts through the list, seven rims under the round plates, and strokes over the four lines on the card.
export const MARKS = { stroke: 0, cut: 8, rim: 15, line: 22 };
// A place on such a plate, from its middle to its rim.
export const sign = (L, n, u = 0, v = 0) => { const [, x, z, R, h] = merges(L)[n]; return lift(L).to(x + u * R, z + v * R, h); };
// A place on a number as it stands there: `u` and `v` go from -.5 to .5 across it and towards the reader.
export const spot = (L, r, i, u = 0, v = 0) => { const [z, w, , , , foot] = L.rows[r]; return lift(L).to(across(L, r, i) + u * w, z + v * w * DEEP, foot + ROWS[r].parts.flat()[i] * SHEET); };
