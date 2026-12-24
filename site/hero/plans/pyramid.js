// The plan of Khufu's pyramid: its section from north to south, laid into the page. Measured in metres, n north of the middle and h above the pavement; after Petrie's survey of 1883, and where he could not look, after Perring and Dormion.
// One looks east, so north is at the left. The rooms do not lie in one plane: each is shown opened from the west.
import { clamp, hyp, mix } from '../sheets.js';

export const HALF = 115.17, TOP = 146.6, ROCK = 38.6;   // half a side, the height when it was new, how much of the rock is shown
export const wide = (h) => HALF * (1 - h / TOP);       // half its width at a height
const box = (n0, n1, h0, h1) => [[n0, h0], [n1, h0], [n1, h1], [n0, h1]];

/* ---- Where a place lies in the picture: a metre is this long, and the pavement runs here ---- */
export const M = .034, FOOT = 1.9;
export const at = ([n, h]) => [-n * M, FOOT - h * M], back = (x, z) => [-x / M, (FOOT - z) / M];

/* ---- The ways and rooms. Each reaches a hand into the next, so that together they are one hollow. ---- */
const lane = (n0, h0, n1, h1, tall = 1.3) => [[n1, h1], [n0, h0], [n0, h0 + tall], [n1, h1 + tall]];   // a sloping passage, down or up from north to south
const slope = (from, to, n) => mix(from[1], to[1], (n - from[0]) / (to[0] - from[0]));
const DOWN = [[101.86, 16.97], [7.71, -30]], UP = [[76.62, 4.4], [41.31, 21.67]];
const down = (n) => slope(...DOWN, n), up = (n) => slope(...UP, n);
export const GALLERY = { foot: 41.31, head: -1.56, step: 0, tall: 8.6, floor: (n) => 42.08 - .494 * n };   // the steps in its walls run along with its floor
export const HOLLOWS = {
  down: lane(112, down(112), 7.4, down(7.4)), low: box(-1.3, 8.2, -30, -28.85), up: lane(77.9, up(77.9), 41, up(41)), level: box(2.3, 41.6, 21.67, 22.9), queen: [[-2.61, 21.19], [2.61, 21.19], [2.61, 25.88], [0, 27.42], [-2.61, 25.88]],
  gallery: [[-1.56, 43], [0, 43], [0, 42.08], [41.31, 21.67], [41.31, 30.27], [-1.56, 51.45]], door: box(-3.1, -1.3, 43.01, 44.12), ante: box(-5.84, -2.88, 43, 46.8), sill: box(-8.7, -5.6, 43.02, 44.13), king: box(-13.63, -8.4, 43, 48.84),
  unfinished: [[-9.4, -30.6], [-6.6, -30.7], [-6.5, -32.7], [-4.1, -32.7], [-4, -30.4], [-1.1, -30.3], [-1.1, -26.8], [-9.4, -26.9]], blind: box(-24, -9.2, -30.5, -29.6),
};
// a rough shaft from the foot of the gallery to the passage below
export const WELL = [[41.9, 22.2], [42.2, 12.6], [39.6, 6.2], [39.4, 0], [30.6, -9.4], [21.9, -18.2], [19.4, -24.6]];
// Over the King's Chamber: five rows of granite beams with low spaces between them, and a pointed roof of limestone.
const STACK = [48.84, 50.6, 51.6, 53.2, 54.1, 55.7, 56.9, 58.5, 59.6, 61.3];
export const SPACES = [...[1, 3, 5, 7].map((i) => box(-13.63, -8.4, STACK[i] - .02, STACK[i + 1] + .02)), [[-13.63, 61.28], [-8.4, 61.28], [-8.4, 62.4], [-11.02, 64.05], [-13.63, 62.4]]];
export const BEAMS = [0, 2, 4, 6, 8].map((i) => [-15.7 - i % 3 * .35, -6.2 + i % 4 * .2, STACK[i], STACK[i + 1]]);
export const WALLS = { granite: [box(-16.2, -5.9, 41.6, 43), box(-15.9, -13.63, 43, 48.84), box(-8.4, -5.9, 44.12, 48.84), box(-15.7, -13.63, 50.6, 51.6), box(-8.4, -6.3, 50.6, 51.6), box(-15.4, -13.63, 53.2, 54.1), box(-8.4, -6.6, 53.2, 54.1)], lime: [box(-15.6, -13.63, 55.7, 56.9), box(-8.4, -6.4, 55.7, 56.9), box(-15.3, -13.63, 58.5, 59.6), box(-8.4, -6.5, 58.5, 59.6)] };
export const ROOFS = [[[-11.02, 64.05], [-11.02, 67], [-17.3, 63.05], [-16.4, 60.7]], [[-11.02, 67], [-11.02, 64.05], [-5.64, 60.7], [-4.74, 63.05]], [[0, 27.42], [0, 29.9], [-5, 27], [-4.2, 24.9]], [[0, 29.9], [0, 27.42], [4.2, 24.9], [5, 27]]];
// Shafts a hand wide: two from the King's Chamber to the outside, two from the Queen's that stop within the stone.
export const SHAFTS = { king: [[[-7.6, 44.2], [-6.4, 44.4], [51.4, 81.2]], [[-14.4, 44.1], [-51.9, 80.6]]], queen: [[[3.4, 22.9], [5, 23], [53.8, 62.8]], [[-3.4, 22.9], [-5, 23], [-50.4, 60.6]]] };
export const UNSEEN = { middle: [21, 60.5], long: 15, tall: 4 };   // a space that cosmic rays have shown over the gallery: about here, at least 30 m long

/* ---- The stone: courses thick at the foot and thinner upwards. From far one here stands for four; from near there are 200, as many as one can count today. ---- */
const N = 50; export const courses = (fine) => Array.from({ length: N * fine + 1 }, (_, k) => { const u = k / N / fine; return TOP * u * (1.32 - .32 * u); });

// How far a place is from an outline, in metres: 0 within it
export const apart = ([n, h], line) => { let d = 1e9, odd = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [a, b] = line[j], [c, e] = line[i], u = c - a, v = e - b, t = clamp(((n - a) * u + (h - b) * v) / (u * u + v * v)); d = Math.min(d, hyp(n - a - u * t, h - b - v * t)); if ((e > h) !== (b > h) && n < (a - c) * (h - e) / (b - e) + c) odd = !odd; } return odd ? 0 : d; };
const AROUND = [HOLLOWS.gallery, HOLLOWS.up, HOLLOWS.level, HOLLOWS.queen, HOLLOWS.ante, box(-16, -5.9, 41.6, 61.3), ...ROOFS, lane(97, down(97), 40, down(40))];
export const nearest = (p) => AROUND.reduce((d, line) => Math.min(d, apart(p, line)), 1e9);

/* ---- How high it all stands. The pyramid leans out of the page, its tip most; around the rooms the stone is taken away, step by step; the rock goes down into the page. ---- */
const STEP = .085, FLOOR = .02;
export const lean = (h) => .34 + .20 * h / TOP;
export const stone = (p) => { const full = lean(p[1]), t = clamp((nearest(p) - 4) / 40), down = Math.round((1 - t) * (full - FLOOR) / STEP); return [Math.max(FLOOR, full - down * STEP), down]; };   // … and how many steps down that is
export const LINED = .21, WAY = .175, HEART = .25;     // the white stone around the ways, the ways themselves, and the granite of the King's Chamber
export const BEDS = [0, -3.4, -8.2, -12.6, -18.4, -23.4, -28.2, -33].map((h, i) => ({ h, y: -.03 - i * .046, wave: (n) => (i ? .35 * Math.sin(n * .031 + i * 1.7) + .22 * Math.sin(n * .21 + i * 2.3) + .16 * Math.sin(n * .53 + i) : 0) }));
export const rock = ([n, h]) => BEDS.findLast((b) => h <= b.h + b.wave(n))?.y ?? BEDS[0].y;

// The edge of the hole in the page through which one sees the rock
const REACH = [146, -134], torn = (h, i) => 2.2 * Math.sin(h * .31 + i) + 1.3 * Math.sin(h * .83 + i * 2) + h * .12;
export const earth = (more = 0) => { const p = []; for (let n = REACH[1]; n <= REACH[0]; n += 4) p.push([n, 0]); for (let h = -2; h > -ROCK; h -= 2) p.push([REACH[0] + torn(h, 1) + more, h]); for (let n = REACH[0] - 4; n >= REACH[1] + 4; n -= 4) p.push([n, -ROCK + .9 * Math.sin(n * .07) + .5 * Math.sin(n * .19) - more]); for (let h = 2 - ROCK; h < 0; h += 2) p.push([REACH[1] - torn(h, 4) - more, h]); return p.reverse(); };
export const page = () => [...earth().filter(([, h]) => h < 0), [REACH[0], 0], [HALF, 0], [0, TOP], [-HALF, 0], [REACH[1], 0]];
export { box };
