// Merge sort as a figure in a book on algorithms, printed from the plan of its rows: each part is a list in boxes, which stand where the 3D has the faces of its numbers, but upright, as a book sets them.
// The last row is empty: the reader is to fill it in, and the 3D has the answer.
import { TAU, mix } from '../sheets.js';
import { GREY, printer } from './print.js';
import { DEEP, LAST, RIM, ROWS, across, merges, plan, way, ways } from '../plans/sort.js';

export default function page({ spot, u, W, H, phone }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, thin = { wide: 1.1 }, crisp = (v) => Math.round(v - .5) + .5;   // what is upright or level lies on whole dots of the screen
  const rows = L.rows.map(([z, w], r) => {
    const x = (v) => crisp(at(v, 0, z)[0]), y = (v) => at(0, 0, z + v * w)[1], parts = []; let i = 0;
    for (const part of ROWS[r].parts) { const xs = part.map(() => across(L, r, i++)); parts.push({ part, xs: xs.map((v) => at(v, 0, z)[0]), left: x(xs[0] - (w + RIM) / 2), right: x(xs.at(-1) + (w + RIM) / 2), walls: xs.slice(1).map((v, i) => x((xs[i] + v) / 2)), mid: x((xs[0] + xs.at(-1)) / 2) }); }
    return { parts, head: crisp(y(-DEEP / 2)), foot: crisp(y(DEEP / 2)), low: y(.225), size: Math.round((y(DEEP / 2) - y(-DEEP / 2)) * 8.4) / 10 };
  });
  // what is done from one row to the next, at the left of its first line, in letters that are slanted here, as the book's type has no slanting ones
  const say = (word, r, y) => { if (!phone) p.raw(`<text transform="matrix(1 0 -.23 1 ${rows[r].parts[0].mid - 8} ${(y + 4).toFixed(1)})" font-size="14" text-anchor="end">${word}</text>`); };

  // the ways out of the list: each the middle of the strip of paper that lies there in 3D, led to the middle of its boxes
  for (const w of ways(0)) { const line = way(L, 0, w).map(([x, z]) => at(x, 0, z)), from = rows[0].parts[0].xs[w.i], to = rows[1].parts[w.k].mid, [[a, y0], [b, y1]] = [line[0], line.at(-1)]; p.line([[from, rows[0].foot], ...line.map(([x, y]) => [x + mix(from - a, to - b, (y - y0) / (y1 - y0)), y]), [to, rows[1].head]], thin); }
  say('split', 1, (rows[0].foot + rows[1].head) / 2);

  // where two parts are merged: a line from each into a round sign, with what is asked there written on it as the 3D has it, <=, and one down to what comes out
  const signs = merges(L);
  for (const r of [1, 2, 3]) for (const g of ROWS[r + 1].parts.keys()) {
    const [, x, z, R] = signs.shift(), [cx, cy] = at(x, 0, z), high = (at(x, 0, z + R)[1] - at(x, 0, z - R)[1]) / 2, { foot, parts } = rows[r], put = (list) => list.map(([a, b]) => [cx + a * high, cy + b * high]);
    for (const { mid } of parts.slice(2 * g, 2 * g + 2)) p.line(Array.from({ length: 21 }, (_, i) => { const t = i / 20, v = 1 - t, a = 3 * v * v * t, b = 3 * v * t * t, c = t ** 3; return [mix(mid, cx, b * .55 + c), mix(foot, cy, a * .95 + b + c)]; }), thin);
    p.line([[crisp(cx), cy], [crisp(cx), rows[r + 1].head]], thin); p.line(put(Array.from({ length: 48 }, (_, i) => [Math.cos(i / 48 * TAU), Math.sin(i / 48 * TAU)])), { closed: true, fill: GREY[2], wide: 1.3 });
    for (const line of [[[-.09, -.36], [-.53, .02], [-.09, .4]], [[.1, -.13], [.55, -.13]], [[.1, .2], [.55, .2]]]) p.line(put(line), { wide: 1.5 });
    if (!g) say('merge', r, cy);
  }

  // the lists, in boxes
  for (const [r, { parts, head, foot, low, size }] of rows.entries()) for (const { part, xs, left, right, walls } of parts) {
    p.line([[left, head], [right, head], [right, foot], [left, foot]], { closed: true, fill: GREY[0], wide: 1.6 });
    for (const x of walls) p.line([[x, head], [x, foot]], { wide: .8 });
    if (r < LAST) part.forEach((n, i) => p.text(xs[i], low, [n], { size, from: 'middle' }));
  }

  if (phone) p.text(10, H - 46, ['Figure 5.3', 'Fill in the', 'last row.'], { size: 13 }); else { p.caption('5.3', ['Merge sort.', 'Fill in the', 'last row.'], ['Merge sort.', 'Fill in the last row.']); if (W >= 960) p.text(24, H - 18, ['84'], { size: 14 }); }
  return p.page;
}
