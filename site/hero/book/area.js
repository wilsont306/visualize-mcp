// The area under a curve as a figure in a maths textbook, printed from the plan of the graph: grey is what the slices cover, hatched what they miss, dotted what they have too much.
// What is level lies just where the 3D has it. What is upright leans there, as one sees it from above; here it stands, and by a place so near its head that the curve still runs into the wall that is built along it.
import { mix } from '../sheets.js';
import { letters as outlines, long } from '../letters.js';
import { GREY, INK, printer } from './print.js';
import { END, EXACT, FIRST, STEEP, height, plan, slices, sum } from '../plans/area.js';

const NUMBERS = .29, HATCH = .075;      // in units of the drawing, as everything but the words: how large the numbers are, and how far apart the lines of what is hatched

// what of a line lies within an outline, piece by piece
const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], within = (a, b, edge) => {
  const u = b[0] - a[0], v = b[1] - a[1], ts = edge.flatMap((c, i) => { const d = edge.at(i - 1), s = d[0] - c[0], t = d[1] - c[1], k = u * t - v * s, q = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / k; return q >= 0 && q < 1 ? [((c[0] - a[0]) * t - (c[1] - a[1]) * s) / k] : []; }).sort((p, q) => p - q);
  return ts.flatMap((t, i) => (i % 2 ? [[between(a, b, ts[i - 1]), between(a, b, t)]] : []));
};

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, all = slices(FIRST), full = sum(FIRST), [GX, GZ, U] = L.graph, [SX, SZ, V] = L.sums;
  const real = (x, y) => at(GX + x * U, 0, GZ - y * U), on = (x, y) => [real(x, mix(.8, height(x), 2 / 3))[0], real(0, y)[1]], run = ({ x, w }) => Array.from({ length: 31 }, (_, i) => on(x + w * i / 30, height(x + w * i / 30)));
  const flat = (points, fill) => p.line(points, { closed: true, fill, ink: 'none' }), way = (loops, end = '') => loops.map((l) => `M${l.map((q) => q.map((v) => Math.round(v * 10) / 10).join(' ')).join('L')}${end}`).join('');
  // hatched: steeper than the curve ever is, so that no line runs along it
  const hatched = (points) => {
    const [c, s] = [.42, .91], far = points.map(([x, y]) => (x * s + y * c) / HATCH / u), lines = []; for (let i = Math.ceil(Math.min(...far)); i < Math.max(...far); i++) { const [x, y] = [s, c].map((v) => v * i * HATCH * u); lines.push(...within([x - c * W, y + s * W], [x + c * W, y - s * W], points)); }
    flat(points, GREY[0]); p.raw(`<path d="${way(lines)}" fill="none" stroke="${INK}" stroke-width="${(.95 * p.pen).toFixed(2)}"/>`);
  };
  // Numbers and formulas, out of the same type as in 3D. `middle`: at which point of them the place is, from their left end, 0, to the right one
  const set = (words, x, y, size, middle = .5) => p.raw(`<path d="${way(outlines(words, x, y, size, middle), 'Z')}" fill="${INK}"/>`);

  // the slices, and what lies between them and the curve; a dot where a slice takes its height from it
  for (const s of all) { const { x, w, h } = s, top = [on(x + w, h), on(x, h)], box = [on(x + w, 0), ...top, on(x, 0)], rest = [...run(s), ...top]; flat(box, GREY[1]); if (x < STEEP) hatched(rest); else p.dotted(rest, 2, { ink: 'none' }); p.line(box); }
  p.line(all.flatMap(run), { wide: 2.8 }); for (const { x, h } of all) p.dot(on(x, h), Math.max(2.5, u * .048));

  // the axes, as long as in 3D
  const [ox, oy] = on(0, 0), size = NUMBERS * u, a = size * .2, tick = size * .27, [[right], [, up]] = phone ? [real(3.32, 0), real(0, 2.39)] : [real(3.25, 0), real(0, 2.24)];
  p.line([[ox - tick, oy], [right - 2 * a, oy]], { wide: 1.5 }); p.line([[ox, oy + tick], [ox, up + 2 * a]], { wide: 1.5 }); flat([[right, oy], [right - 3 * a, oy - a], [right - 3 * a, oy + a]], INK); flat([[ox, up], [ox - a, up + 3 * a], [ox + a, up + 3 * a]], INK);
  for (const n of [0, 1, 2, 3]) { const [x] = on(n, 0); if (n) p.line([[x, oy], [x, oy + tick]]); set(`${n}`, x, oy + size * 1.3, size); }
  for (const n of [1, 2]) { const [, y] = on(0, n); p.line([[ox - tick, y], [ox, y]]); set(`${n}`, ox - size * .45, y + size * .34, size, 1); }
  set('x', right - a, oy + size * 1.28, size * 1.1); set('y', ox - size * .8, up + size * .45, size * 1.1);

  // The equation of the curve, each letter where the 3D has it, so that it goes on across the line. There they lean and are wider than high, as one sees them; here they are upright, about the middle of that.
  const law = 'y = ½x²(3 − x)', [x, y, em] = phone ? [.15, 2.16, .37] : [.13, 1.98, .42], place = (dx, dy) => spot([GX + x * U + dx, 0, GZ - y * U - dy]), [left, foot] = place(0, 0), wide = place(em, 0)[0] - left, [lean, top] = place(0, em), tall = foot - top;
  [...law].forEach((c, i) => { if (c !== ' ') set(c, left + (long(law.slice(0, i), 1) + long(c, 1) / 2) * wide + .3 * (lean - left), foot, Math.sqrt(wide * tall)); });

  // The slices put together, and in the frame of the exact area what is still missing. In a standing tray the joints between them would lie either where the 3D has not got them or untrue; so only a lying one has any.
  const tray = (v, w) => (L.lying ? [at(SX + v * V, 0, SZ - V / 2)[0], at(SX, 0, SZ - w * V)[1]] : [at(SX + w * V, 0, SZ - EXACT / 2 * V)[0], at(SX, 0, SZ - v * V)[1]]), part = (from, to) => [tray(from, 0), tray(to, 0), tray(to, 1), tray(from, 1)];
  flat(part(0, full), GREY[1]); hatched(part(full, EXACT)); p.line([tray(full, 0), tray(full, 1)]); if (L.lying) all.reduce((v, { w, h }) => { p.line([tray(v, 0), tray(v, 1)]); return v + w * h; }, 0);
  p.line(part(0, EXACT), { closed: true, wide: 2.1 });

  // The letters: that of a slice points past the dot beside it, that of the exact area at its frame and not at the gap in it. And the caption: before the graph if there is room, else under the equation; on a phone under the tray, clear of the tag.
  p.letters(letters.map((n) => ({ ...n, end: { curve: on(1.3, height(1.3)), slice: on(1.36, .75), exact: phone ? [n.x - 11, tray(0, 1)[1]] : [tray(0, 1)[0], n.y] }[n.part] ?? n.end })));
  const big = !phone && W >= 960, words = ['Figure 8.2', ...(big ? ['Find the area', 'under the curve.'] : ['Find the area.']), `Name A to ${'ABCDEF'[letters.length - 1]}.`];
  if (phone) words.forEach((line, i) => p.text(10, tray(0, 0)[1] + 16 + 15.5 * i, [line], { size: 13, bold: !i }));
  else if (ox > 165) p.text(24, 36, words, { size: big ? 16 : 14 }); else p.text(ox + (big ? 24 : 14), foot + (big ? 40 : 32), words, { size: big ? 16 : W < 700 ? 13 : 14 });
  if (big) p.text(24, H - 18, ['143'], { size: 14 });
  return p.page;
}
