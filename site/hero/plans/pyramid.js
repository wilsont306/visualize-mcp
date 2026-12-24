// The plan of Khufu's pyramid, for the scene and for the book's page: its section from south to north, seen from the east, so north is on the right; the ways through it, with what there is to say on them; and where its two models stand on a page.
// Metres: n north of the middle, h above the pavement. The cut follows the passages, which lie 7.3 m east of the middle.
import { V, clamp, mix } from '../desk.js';

export const HALF = 115.17, TOP = 146.6, CUT = 7.3, ROCK = 38;   // half a side, the height when it was new, the cut, how much of the rock is shown
export const wide = (h) => HALF * (1 - h / TOP);   // half its width at a height

/* ---- What is inside, after Petrie's survey ---- */
export const box = (n0, n1, h0, h1) => [[n0, h0], [n1, h0], [n1, h1], [n0, h1]];
const lane = (n0, h0, n1, h1, tall = 1.34) => [[n1, h1], [n0, h0], [n0, h0 + tall], [n1, h1 + tall]];   // a sloping passage, from north to south
export const ROOMS = {
  down: lane(101.86, 16.97, 7.71, -30), low: box(-1.1, 7.71, -30, -28.9), blind: box(-25.8, -9.4, -30.6, -29.8),
  unfinished: [[-9.4, -30.6], [-6.6, -30.6], [-6.6, -32.6], [-4, -32.6], [-4, -30.4], [-1.1, -30.4], [-1.1, -26.8], [-9.4, -26.8]],
  up: lane(76.62, 4.4, 41.31, 21.67), level: box(2.61, 41.31, 21.67, 22.86), queen: [[-2.61, 21.19], [2.61, 21.19], [2.61, 25.88], [0, 27.42], [-2.61, 25.88]],
  gallery: [[-1.56, 43], [0, 43], [0, 42.08], [41.31, 21.67], [41.31, 30.2], [-1.56, 51.3]],
  door: box(-2.88, -1.56, 43, 44.1), ante: box(-5.84, -2.88, 43, 46.8), sill: box(-8.4, -5.84, 43, 44.1), king: box(-13.63, -8.4, 43, 48.84),
};
// Over the King's Chamber: beams of granite with gaps between them, the relieving chambers, and a pointed roof of limestone.
const STACK = [48.84, 50.6, 51.6, 53.2, 54.1, 55.7, 56.9, 58.5, 59.6, 61.3];
export const GAPS = [...[1, 3, 5, 7].map((i) => box(-13.63, -8.4, STACK[i], STACK[i + 1])), [[-13.63, 61.3], [-8.4, 61.3], [-8.4, 62.4], [-11, 64.05], [-13.63, 62.4]]];
// How much of the whole is hollow, in per cent, from how far each room goes from east to west; the passages 1.05, the gaps 10.6.
export const edges = (p) => p.map(([x, y], i) => [x, y, ...p[(i + 1) % p.length]]);
const area = (p) => Math.abs(edges(p).reduce((sum, [x0, y0, x1, y1]) => sum + x0 * y1 - x1 * y0, 0)) / 2, ACROSS = { king: 10.47, queen: 5.75, gallery: 1.6, ante: 1.65, unfinished: 14 };
const hollow = [...Object.entries(ROOMS).map(([name, p]) => area(p) * (ACROSS[name] ?? 1.05)), ...GAPS.map((p) => area(p) * 10.6)].reduce((a, b) => a + b);
export const HOLLOW = Math.ceil(1000 * hollow / (4 * HALF ** 2 * TOP / 3)) / 10;
export const GRANITE = [box(-16, -5.9, 41.8, 43), box(-16, -13.63, 43, 48.84), box(-8.4, -5.84, 44.1, 48.84), ...[0, 2, 4, 6, 8].map((i) => box(-16.1 + i % 4 * .25, -5.7 - i % 3 * .3, STACK[i], STACK[i + 1]))];
export const ROOF = [[[-11, 64.05], [-11, 66.7], [-17, 62.9], [-16.2, 60.76]], [[-11, 66.7], [-11, 64.05], [-5.8, 60.76], [-5, 62.9]]];
export const SHAFTS = { king: [[[-6.7, 43.9], [51.4, 81.2]], [[-15.3, 43.9], [-51.9, 80.6]]], queen: [[[4.5, 22.7], [53.8, 62.8]], [[-4.6, 22.7], [-50.4, 60.6]]] };   // two from each of the two chambers
export const SPACE = [18, 66, 17, 5];   // the space found in 2017, about here: its middle, half its length, half its height
export const PIECE = [-20.2, 13, 40.4, 67.8], TIMES = 5;   // the part shown a second time, larger
// The courses of the core, thick at the foot and thinner upwards. One here stands for about four real ones.
export const LEVELS = Array.from({ length: 48 }, (_, k) => 136 * k / 47 * (1.36 - .36 * k / 47) + (k * 7 % 5) * .12);

/* ---- The ways in, as somebody walks them. In the King's Chamber two steps more to look up and two to look at the walls, in the Queen's two for its walls. ---- */
const DOOR = [101.86, 17.65], FORK = [76.62, 5.05], FOOT = [41.31, 22.35];
export const WAYS = {
  king: [DOOR, FORK, FOOT, [.3, 42.7], [.25, 43.7], [-9.2, 43.7], [-11.9, 43.7]],
  queen: [DOOR, FORK, FOOT, [2.4, 22.35], [.4, 22], [-1.4, 22]],
  pit: [DOOR, FORK, [7.71, -29.35], [-1.1, -29.35], [-3.4, -29.6]],
};
export const apart = (a, b) => Math.hypot(...a.map((v, i) => b[i] - v)), along = (a, b, u) => a.map((v, i) => mix(v, b[i], u)), metres = (x) => `${Math.round(Math.abs(x))} m`;
export const MILES = Object.fromEntries(Object.entries(WAYS).map(([way, p]) => [way, p.reduce((sum, q, i) => [...sum, i ? sum[i - 1] + apart(p[i - 1], q) : 0], [])]));   // metres from the entrance to each bend
export const [, FORKED, FOOTED, HEAD, SILL, SEAT, KING] = MILES.king, QUEEN = MILES.queen.at(-1), PIT = MILES.pit.at(-1);
export const spot = (way, s) => { const m = MILES[way], i = Math.max(1, m.findIndex((x) => x >= s - 1e-9)); return along(WAYS[way][i - 1], WAYS[way][i], clamp((s - m[i - 1]) / (m[i] - m[i - 1]))); };
// For the arrow keys all three in one row, each from where it leaves the ones before: `at` to `end` of the row.
export const TOUR = [['king', 0, KING], ['queen', FOOTED, QUEEN], ['pit', FORKED, PIT]].reduce((row, [way, from, to]) => { const at = row.at(-1)?.end ?? 0; return [...row, { way, from, at, end: at + to - from }]; }, []);
export const branch = (way, s) => TOUR.find((t) => t.way === way && s > t.from + .01) ?? TOUR[0];
const SHAFT = 'Shafts 20 cm wide: nobody knows why';
const PLACES = {   // for each way: how far along it a place ends, its name, what to say there
  king: [
    [2, 'Entrance', `The way in: ${metres(ROOMS.down[1][1])} up, on the north side`],
    [FORKED, '', 'A passage down: 1.2 m high, so stoop'],
    [FOOTED, '', `A passage up: ${metres(FOOTED - FORKED)} long, 1.2 m high`],
    [SILL, 'Grand Gallery', 'Grand Gallery: 8.6 m high, 47 m long'],
    [SEAT - 1.4, '', 'Antechamber: slots, likely for doors'],
    [SEAT + .5, 'King’s Chamber', 'King’s Chamber: an empty stone coffin'],
    [SEAT + 1.9, 'Relieving chambers', 'Five gaps, perhaps to spread the weight'],
    [Infinity, 'Shafts', SHAFT],
  ],
  queen: [
    [MILES.queen[3] - 1, '', `A level passage: ${metres(MILES.queen[3] - FOOTED)} long, 1.2 m high`],
    [QUEEN - 1.5, 'Queen’s Chamber', 'Queen’s Chamber: no queen buried here'],
    [Infinity, 'Shafts', SHAFT],
  ],
  pit: [[MILES.pit[3], '', `A passage down: ${metres(MILES.pit[2])}, into the rock`], [Infinity, 'Unfinished chamber', 'Unfinished chamber: begun, then left']],
};
export const place = (way, s) => PLACES[branch(way, s).way].find(([end]) => s <= end);
// What can be pointed at: a line from a to b, the way and how far along it that is, and how many pixels nearer than the ways themselves it has to be.
const above = SEAT + 1.2;
export const TARGETS = [
  ...Object.entries(WAYS).flatMap(([way, p]) => p.slice(1, way === 'pit' ? 5 : -1).map((b, i) => [p[i], b, way, MILES[way][i], MILES[way][i + 1], 0])), [[-11, 51], [-11, 64], 'king', above, above, 0],
  ...Object.entries(SHAFTS).flatMap(([way, two]) => two.map(([a, b]) => [a, b, way, MILES[way].at(-1), MILES[way].at(-1), 6])),
];

/* ---- Where the two models stand: x, z and how many units a metre is long. The cut of the pyramid and the front of the larger piece are there. ---- */
export function layout(d) {
  // In pixels: room for names at the left, between the two and at the right; over the tip; and under the foot.
  const LEFT = 165, BETWEEN = 96, RIGHT = 80, OVER = 10, UNDER = 15, { W, H, k } = d, court = d.phone ? 11 : 27, side = HALF + court, piece = (PIECE[1] - PIECE[0]) * TIMES, tall = TOP + ROCK + 4;   // the tip is further back than the cut, so on the page it is 4 m higher
  const spare = W - LEFT - BETWEEN - RIGHT, high = (H - OVER - UNDER) / tall, beside = Math.min(high, spare / (2 * side + piece));
  const both = beside > 1.3, q = both ? beside : Math.min(high, W * .85 / HALF / 2);   // pixels for a metre. Where both would be too small to read, the pyramid stands alone.
  const over = OVER + (high - q) * tall / 2, foot = over + tall * q, edge = Math.max(0, spare - (2 * side + piece) * q - 48) / 2;
  const stand = (x, y, metre) => { const { z } = d.under(0, y), s = d.spot(V(0, 0, z))[2] * k; return { x: (x - W / 2) / s, z, size: metre / s }; };
  return { both, q, court, side, over, whole: stand(both ? W - RIGHT - edge - side * q : W / 2, foot, q), piece: stand(LEFT + edge - PIECE[0] * TIMES * q, foot - 10, TIMES * q) };
}
