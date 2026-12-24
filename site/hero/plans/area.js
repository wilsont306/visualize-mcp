// The area under a curve in numbers, and where the figure lies on the page. x to the right, z towards the reader, y up; the page is y = 0.
// The curve is y = ½x²(3 − x) from 0 to 3; the area under it is 27/8. A slice is as tall as the curve at its left edge: too short while the curve climbs, too tall where it falls.
export const END = 3, EXACT = 27 / 8, FIRST = 6, THIN = 96;   // … how many slices there are at first, and in the end
export const height = (x) => x * x * (END - x) / 2;
export const slices = (n) => Array.from({ length: n }, (_, i) => ({ x: i * END / n, w: END / n, h: height(i * END / n) }));
export const sum = (n) => slices(n).reduce((s, { w, h }) => s + w * h, 0), upto = (x) => x ** 3 / 2 - x ** 4 / 8, told = (v) => (Math.round(v * 1e3) / 1e3).toFixed(3);

// What cutting a slice in two adds to it, or takes away: its right half gets the height of the curve at its own left edge.
export const gain = ({ x, w, h }) => w / 2 * (height(x + w / 2) - h);
// What the slices miss, and what they have too much
export const missed = (n) => slices(n).reduce((s, { x, w, h }) => s + Math.max(0, upto(x + w) - upto(x) - w * h), 0), over = (n) => sum(n) + missed(n) - EXACT;

/* ---- On the page ---- */
// `square`: a square of the page's grid; the graph's units are four of them. `graph`: where its corner lies, and its unit; `sums`: the same for the tray beside it, where one square is an area of 1; on a phone it is `lying` below.
// `high`: how high the slices stand, and by how much what is too much stands over them; `tray`: how high the tray's slices stand.
const FAR = 14.6;                       // how far off the reader stands (picture.js)
const at = ({ at: [x, y, z], rise }) => { const a = rise * Math.PI / 180; return [x, y + Math.sin(a) * FAR, z + Math.cos(a) * FAR]; };
const WIDE = { square: .6, eye: { at: [.35, -.12, .37], rise: 63 }, graph: [-5.4, 2.4, 2.4], sums: [3.15, 2.4, 1.5], high: 1.3, over: .34, tray: .86, bounds: [-6.4, -3.8, 6.2, 4.4] };
const PHONE = { square: .425, eye: { at: [0, -.12, .1], rise: 62 }, graph: [-2.72, .32, 1.7], sums: [-2.62, 3.3, 1.55], lying: true, high: .82, over: .24, tray: .62, bounds: [-3.6, -4.4, 3.6, 4.4] };
export const plan = (phone) => (phone ? PHONE : WIDE);
export const AXIS = .05, EDGE = .07;    // how high the axis lies, and by how much the wall along the curve, and around the tray, stands over the slices

// Everything lies on the reader's lines of sight, so that it is seen just where the grid of the page says it is, however high it stands: a place of the page, as it is at a height.
export const lift = (L) => { const [ex, ey, ez] = at(L.eye); return (x, z, h) => { const s = (ey - h) / ey; return [ex + (x - ex) * s, ez + (z - ez) * s]; }; };
// … a place on the graph, or in the tray, by its numbers
export const places = (L, [X, Z, U]) => { const up = lift(L); return (x, y, h = 0) => up(X + x * U, Z - y * U, h); };
// … and a place of the page as it is on an upright face that looks at the reader, at `z`: how far to the right, and how high; and how far to the right of a line of the page a place on such a face is seen.
export const upright = (L, z) => { const [ex, ey, ez] = at(L.eye); return (x, y) => { const t = (z - ez) / (y - ez); return [ex + (x - ex) * t, ey * (1 - t)]; }; };
export const beyond = (L, x) => { const [ex, ey] = at(L.eye); return ([a, h]) => ((a - ex) * ey - (x - ex) * (ey - h)) / ey; };
// From where the reader sees a place: how steeply, and from which side.
export function sight(L, [x, y, z]) { const [ex, ey, ez] = at(L.eye); return { rise: Math.atan2(ey - y, Math.hypot(ex - x, ez - z)) * 180 / Math.PI, turn: Math.atan2(ex - x, ez - z) }; }
