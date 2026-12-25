// Merge sort as a figure in a book on algorithms, printed from the plan of its rows: each part is a list in boxes, which stand where the 3D has the faces of its numbers, but upright, as a book sets them.
// The last row is empty: the reader is to fill it in, and the 3D has the answer.
import { TAU, mix } from '../sheets.js';
import { GREY, printer } from './print.js';
import { DEEP, LAST, RIM, ROWS, across, merges, plan, way, ways } from '../plans/sort.js';

export default function page({ spot, u, W, H, phone }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, thin = { wide: 1.1 }, crisp = (v) => Math.round(v - .5) + .5;   // what is upright or level lies on whole dots of the screen
  const rows = L.rows.map(([z, w], r) => {
    const x = (v) => at(v, 0, z)[0], one = x(1) - x(0), parts = []; let i = 0;
    for (const part of ROWS[r].parts) { const xs = part.map(() => across(L, r, i++)); parts.push({ part, xs: xs.map(x), left: crisp(x(xs[0] - (w + RIM) / 2)), right: crisp(x(xs.at(-1) + (w + RIM) / 2)), mid: x((xs[0] + xs.at(-1)) / 2) }); }
    return { parts, head: crisp(at(0, 0, z - w * DEEP / 2)[1]), foot: crisp(at(0, 0, z + w * DEEP / 2)[1]), low: at(0, 0, z + .225 * w)[1], size: Math.round(.61 * w * one * 10) / 10 };
  });

  // the ways out of the list: each the middle of the strip of paper that lies there in 3D, led to the middle of its boxes
  const out = ways(0).map((w) => { const line = way(L, 0, w).map(([x, z]) => at(x, 0, z)), from = rows[0].parts[0].xs[w.i], to = rows[1].parts[w.k].mid, [[a, y0], [b, y1]] = [line[0], line.at(-1)]; return [[from, rows[0].foot], ...line.map(([x, y]) => [x + mix(from - a, to - b, (y - y0) / (y1 - y0)), y]), [to, rows[1].head]]; });
  for (const line of out) p.line(line, thin);

  // where two parts are merged: a line from each into a round sign, which says what is asked there, and one down to what comes out
  const signs = merges(L).map(([r, x, z, R], n, all) => {
    const [cx, cy] = at(x, 0, z), high = (at(x, 0, z + R)[1] - at(x, 0, z - R)[1]) / 2, g = n - all.findIndex(([q]) => q === r), above = rows[r], put = (list) => list.map(([a, b]) => [cx + a * high, cy + b * high]);
    for (const { mid } of above.parts.slice(2 * g, 2 * g + 2)) p.line(Array.from({ length: 21 }, (_, i) => { const t = i / 20, v = 1 - t, a = v ** 3, b = 3 * v * v * t, c = 3 * v * t * t; return [mix(mid, cx, c * .55 + t ** 3), mix(above.foot, cy, b * .95 + c + t ** 3)]; }), thin);
    p.line([[cx, cy], [cx, rows[r + 1].head]], thin); p.dotted(put(Array.from({ length: 48 }, (_, i) => [Math.cos(i / 48 * TAU), Math.sin(i / 48 * TAU)])), 1, { wide: 1.3 });
    for (const line of [[[-.09, -.36], [-.53, .02], [-.09, .4]], [[.1, -.13], [.55, -.13]], [[.1, .2], [.55, .2]]]) p.line(put(line), { wide: 1.5 });
    return { r, cy };
  });

  // the lists, in boxes
  for (const [r, { parts, head, foot, low, size }] of rows.entries()) for (const { part, xs, left, right } of parts) {
    p.line([[left, head], [right, head], [right, foot], [left, foot]], { closed: true, fill: GREY[0], wide: 1.6 });
    for (let i = 1; i < xs.length; i++) { const x = crisp((xs[i - 1] + xs[i]) / 2); p.line([[x, head], [x, foot]], { wide: .8 }); }
    if (r < LAST) part.forEach((n, i) => p.text(xs[i], low, [n], { size, from: 'middle' }));
  }

  // beside the first of each, what is done from row to row
  const say = (word, x, y) => p.raw(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="14" font-style="italic" text-anchor="end">${word}</text>`);
  if (!phone) { const [x, y] = out[0][16]; say('split', x - 14, y - 6); for (const { r, cy } of signs.filter(({ r }, n) => signs.findIndex((s) => s.r === r) === n)) say('merge', rows[r].parts[0].mid - 8, cy + 4); }

  if (phone) p.text(10, H - 28, ['Figure 5.3', 'Fill in the empty boxes.'], { size: 13 }); else { p.caption('5.3', ['Merge sort.', 'Fill in the', 'empty boxes.'], ['Merge sort. Fill in', 'the empty boxes.']); if (W >= 960) p.text(24, H - 18, ['84'], { size: 14 }); }
  return p.page;
}
