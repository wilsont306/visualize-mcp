// The area under a curve in numbers, and where the figure lies on the page. x to the right, z towards the reader, y up; the page is y = 0.
import { V, clamp, hyp, lift, mix, random, reader, tint } from '../sheets.js';

// The curve is y = ½x²(3 − x) from 0 to 3; the area under it is 27/8. A slice is as tall as the curve at its left side: too short while the curve climbs, too tall where it falls.
export const END = 3, EXACT = 27 / 8, CUTS = [6, 12, 24, 48, 96], FIRST = CUTS[0], THIN = CUTS.at(-1);   // … how many slices there are at first, and when each has been cut in two, again and again
export const height = (x) => x * x * (END - x) / 2;
export const slices = (n) => Array.from({ length: n }, (_, i) => ({ x: i * END / n, w: END / n, h: height(i * END / n) }));
export const sum = (n) => slices(n).reduce((s, { w, h }) => s + w * h, 0), upto = (x) => x ** 3 / 2 - x ** 4 / 8, told = (v) => (Math.round(v * 1e3) / 1e3).toFixed(3);

// What cutting a slice in two adds to it, or takes away: its right half gets the height of the curve at its own left side.
export const gain = ({ x, w, h }) => w / 2 * (height(x + w / 2) - h);
// What the slices miss, and what they have too much
export const missed = (n) => slices(n).reduce((s, { x, w, h }) => s + Math.max(0, upto(x + w) - upto(x) - w * h), 0), over = (n) => sum(n) + missed(n) - EXACT;

/* ---- On the page ---- */
// `square`: a square of the page's grid; the graph's units are four of them. `graph`: where its corner lies, and its unit; `sums`: the same for the tray beside it, where one square is an area of 1; on a phone it is `lying` below.
// `high`: how high the slices stand, and by how much what is too much stands over them; `tray`: how high the tray's slices stand.
const WIDE = { square: .6, eye: { at: [.35, -.12, .3], rise: 63 }, graph: [-5.4, 2.4, 2.4], sums: [3.15, 2.4, 1.5], high: 1.3, over: .34, tray: .86, bounds: [-6.4, -3.8, 6.2, 4.4] };
const PHONE = { square: .425, eye: { at: [0, -.12, .28], rise: 62 }, graph: [-2.55, .425, 1.7], sums: [-2.55, 3.2, 1.55], lying: true, high: .82, over: .24, tray: .62, bounds: [-3.6, -4.4, 3.6, 4.4] };
export const plan = (phone) => (phone ? PHONE : WIDE);
export const AXIS = .05, EDGE = .07;    // how high the axis lies, and by how much the wall along the curve, and around the tray, stands over the slices

// Everything lies on the reader's lines of sight, so that it is seen just where the grid of the page says it is, however high it stands: a place on the graph, or in the tray, by its numbers, as it is at a height.
export const places = (L, [X, Z, U]) => { const { to } = lift(L.eye); return (x, y, h = 0) => { const [a, , b] = to(X + x * U, Z - y * U, h); return [a, b]; }; };
// … what was cut as high as `from`, standing on the axis: as high as `to`, and still seen at its place
export const raised = (L, from, to) => { const [ex, , ez] = reader(L.eye), { small } = lift(L.eye), s = small(to) / small(from), up = (to - AXIS) / (from - AXIS); return { p: V(ex * (1 - s), AXIS * (1 - up), ez * (1 - s)), size: [s, up, s] }; };
// … and a place of the page as it is on an upright face that looks at the reader, at `z`: how far to the right, and how high; and how far to the right of a line of the page a place on such a face is seen.
export const upright = (L, z) => { const [ex, ey, ez] = reader(L.eye); return (x, y) => { const t = (z - ez) / (y - ez); return [ex + (x - ex) * t, ey * (1 - t)]; }; };
export const beyond = (L, x) => { const [ex, ey] = reader(L.eye); return ([a, h]) => ((a - ex) * ey - (x - ex) * (ey - h)) / ey; };

/* ---- Boards. Seen from the front a board shows its thickness: what one sees of it, front and top, is its shape on the page. So its front stands at the foot of the figure, and it is a box whatever it covers ---- */
export const GAP = .014, HALF = .05, LINING = .03, FACE = .006;   // between two slices; half of the thickness of the wall along the curve; what one sees of its inner side belongs to what is missed; and so far before the boards stand their fronts, that no edge behind shows through
export const LEAVES = THIN / FIRST, STEEP = 2;       // how many of the thinnest slices make one of the first; and where the curve turns to fall
export const marked = ({ x, w }) => [0, 1].map((k) => mix(x + GAP, x + w - GAP, (LEAVES / 2 - 1 + k) / LEAVES));   // from where to where the thin slice reaches that stands for all of them in each of the first
// How high stands what is too much, after so many cuts: the less there is of it, the lower, until it is no higher than the wall that it goes on behind.
export const crown = (L, k) => L.high + Math.max(EDGE, L.over / 2 ** k);
// `of`: the graph or the tray. `foot`: where everything stands; `most(y)`: how high something may be whose far end is at y on the page, so that it does not stand in front of more than that.
export const boards = (L, of = L.graph) => {
  const on = places(L, of), foot = on(0, 0, AXIS)[1], most = (y, front = foot) => { const [q, r] = [0, 1].map((h) => on(0, y, h)[1]); return (front - q) / (r - q); };
  // the box that covers the page from x0 to x1 and from `from` up to y, at the most `high`: its far left corner, and its sizes
  const box = (x0, x1, y, high, from = 0) => { const h = Math.max(AXIS, Math.min(high, most(y))), [left, far] = on(x0, y, h), [right] = on(x1, y, h); return { p: V(left, AXIS, far), size: [right - left, h - AXIS, Math.max(.001, Math.min(foot, on(x0, from, h)[1]) - far)] }; };
  return { on, foot, most, box };
};
// The wall along the curve: `crest(x)`: how high it is there. Near its left end the curve is so low that the wall has to be lower too; at its right end, `last`, the wall stops where that would begin.
// `far(X)`: how far back its far side is, straight above a place of the page; past its end that is the front of the figure. `tall(x)`: how high a slice may stand that begins at x, so that it stays below the wall.
export const wall = (L) => {
  const { on, most, foot } = boards(L), top = L.high + EDGE, half = HALF * Math.sqrt(L.graph[2] / WIDE.graph[2]), k = .4, last = Array.from({ length: 401 }, (_, i) => STEEP + (END - STEEP) * i / 400).findLast((x) => most(height(x)) > top);
  const crest = (x) => { if (x > STEEP) return top; const b = most(height(x), foot - half - LINING), t = clamp(.5 + .5 * (b - top) / k); return Math.max(AXIS + .01, mix(b, top, t) - k * t * (1 - t)); };
  const rim = (x, less = 0) => { const y = crest(x), [a, b] = on(x, height(x), y); return [a, Math.max(AXIS, y - less), b]; };
  const side = Array.from({ length: 241 }, (_, i) => { const x = mix(STEEP - .1, last, i / 240), [[a, , b], [c, , d]] = [rim(x - .01), rim(x + .01)], l = hyp(c - a, d - b), [p, , q] = rim(x); return [p + (d - b) / l * half, q - (c - a) / l * half]; });
  const far = (X) => { const i = side.findIndex(([x]) => x > X); if (i < 0) return foot; if (!i) return side[0][1]; const [[a, b], [c, d]] = [side[i - 1], side[i]]; return mix(b, d, (X - a) / (c - a)); };
  return { crest, rim, half, last, far, tall: (x) => Math.max(AXIS, Math.min(L.high, crest(x) - EDGE)) };
};
// Every leaf of a slice has a tint of its own: the more area its slice has at first, the deeper its blue, and then a little lighter or deeper than that.
export const BLUE = [0xccdbfc, 0x98b4f2], DEEP = 0x2f4c9a, blue = (a) => tint(...BLUE, a);
export const LEAF = (() => { const rnd = random(5); return slices(FIRST).flatMap(({ w, h }) => Array.from({ length: LEAVES }, () => tint(blue(w * h), rnd() > .5 ? 0xffffff : DEEP, rnd() * .07))); })();

// From where the reader sees a place: how steeply, and from which side.
export function sight(L, [x, y, z]) { const [ex, ey, ez] = reader(L.eye); return { rise: Math.atan2(ey - y, Math.hypot(ex - x, ez - z)) * 180 / Math.PI, turn: Math.atan2(ex - x, ez - z) }; }
