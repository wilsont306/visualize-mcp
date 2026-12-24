// The plan of Khufu's pyramid, for the scene and for the book's page: its section from south to north, seen from the east, so north is on the right, and where its two models stand on a page.
// Metres: n north of the middle, h above the pavement. The cut follows the passages, which lie 7.3 m east of the middle.
import { V } from '../desk.js';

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
export const GRANITE = [box(-16, -5.9, 41.8, 43), box(-16, -13.63, 43, 48.84), box(-8.4, -5.84, 44.1, 48.84), ...[0, 2, 4, 6, 8].map((i) => box(-16.1 + i % 4 * .25, -5.7 - i % 3 * .3, STACK[i], STACK[i + 1]))];
export const ROOF = [[[-11, 64.05], [-11, 66.7], [-17, 62.9], [-16.2, 60.76]], [[-11, 66.7], [-11, 64.05], [-5.8, 60.76], [-5, 62.9]]];
export const SHAFTS = [[[-6.7, 43.9], [51.4, 81.2]], [[-15.3, 43.9], [-51.9, 80.6]], [[4.5, 22.7], [53.8, 62.8]], [[-4.6, 22.7], [-50.4, 60.6]]];   // two from the King's Chamber, two from the Queen's
export const SPACE = [18, 66, 17, 5];   // the space found in 2017, about here: its middle, half its length, half its height
export const PIECE = [-20.2, 13, 40.4, 67.8], TIMES = 5;   // the part shown a second time, larger
// The courses of the core, thick at the foot and thinner upwards. One here stands for about four real ones.
export const LEVELS = Array.from({ length: 48 }, (_, k) => 136 * k / 47 * (1.36 - .36 * k / 47) + (k * 7 % 5) * .12);

/* ---- Where the two models stand: x, z and how many units a metre is long. The cut of the pyramid and the front of the larger piece are there. ---- */
export function layout(d) {
  // In pixels: room for names at the left, between the two and at the right; over the tip; and under the foot, where the picture fades out.
  const LEFT = 206, BETWEEN = 132, RIGHT = 80, OVER = 4, UNDER = 20, { W, H, k } = d, court = d.phone ? 11 : 27, side = HALF + court, piece = (PIECE[1] - PIECE[0]) * TIMES, tall = TOP + ROCK + 4;   // the tip is further back than the cut, so on the page it is 4 m higher
  const spare = W - LEFT - BETWEEN - RIGHT, high = (H - OVER - UNDER) / tall, beside = Math.min(high, spare / (2 * side + piece));
  const both = beside > 1.15, q = both ? beside : Math.min(high, W * .85 / HALF / 2);   // pixels for a metre. Where both would be too small to read, the pyramid stands alone.
  const over = OVER + (high - q) * tall / 2, foot = over + tall * q, edge = Math.max(0, spare - (2 * side + piece) * q - 48) / 2;
  const stand = (x, y, metre) => { const { z } = d.under(0, y), s = d.spot(V(0, 0, z))[2] * k; return { x: (x - W / 2) / s, z, size: metre / s }; };
  return { both, q, court, side, over, whole: stand(both ? W - RIGHT - edge - side * q : W / 2, foot, q), piece: stand(LEFT + edge - PIECE[0] * TIMES * q, foot - 10, TIMES * q) };
}
