// The area under a curve as a figure in a maths textbook, printed from the plan of the graph: grey is what the slices cover, hatched what they miss, dotted what they have too much.
// What is level lies just where the 3D has it. What is upright leans there, as one sees it from above; here it stands, and by a place so near its head that the curve still runs into the wall that is built along it.
import { mix } from '../sheets.js';
import { long } from '../letters.js';
import { GREY, INK, printer } from './print.js';
import { END, EXACT, FIRST, STEEP, height, plan, slices, sum } from '../plans/area.js';

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, all = slices(FIRST), full = sum(FIRST), [GX, GZ, U] = L.graph, [SX, SZ, V] = L.sums;
  const real = (x, y) => at(GX + x * U, 0, GZ - y * U), on = (x, y) => [real(x, mix(.8, height(x), 2 / 3))[0], real(0, y)[1]], run = ({ x, w }) => Array.from({ length: 31 }, (_, i) => on(x + w * i / 30, height(x + w * i / 30)));
  const flat = (points, fill) => p.line(points, { closed: true, fill, ink: 'none' }), hatched = (points) => { flat(points, GREY[0]); flat(points, 'url(#missed)'); };
  // a number or a letter of the figure, about its middle; x and y are slanted by the drawing, as the book's type has no slanting letters
  const set = (c, x, y, size) => ('xy'.includes(c) ? p.raw(`<text transform="matrix(1 0 -.23 1 ${x.toFixed(1)} ${y.toFixed(1)})" font-size="${size}" text-anchor="middle">${c}</text>`) : p.text(x, y, [c], { size, from: 'middle' }));
  p.raw(`<defs><pattern id="missed" width="4.4" height="4.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-65)"><path d="M0 2.2H4.4" stroke="${INK}" stroke-width=".75"/></pattern></defs>`);

  // the slices, and what lies between them and the curve; a dot where a slice takes its height from it
  for (const s of all) { const { x, w, h } = s, top = [on(x + w, h), on(x, h)], box = [on(x + w, 0), ...top, on(x, 0)], rest = [...run(s), ...top]; flat(box, GREY[1]); if (x < STEEP) hatched(rest); else p.dotted(rest, 2, { ink: 'none' }); p.line(box); }
  p.line(all.flatMap(run), { wide: 2.8 }); for (const { x, h } of all) p.dot(on(x, h), Math.max(2.5, u * .048));

  // the axes, as long as in 3D, and their numbers
  const [ox, oy] = on(0, 0), size = Math.max(14, Math.round(u * .27)), a = size * .2, [[right], [, up]] = phone ? [real(3.32, 0), real(0, 2.39)] : [real(3.25, 0), real(0, 2.24)];
  p.line([[ox - 7, oy], [right - 2 * a, oy]], { wide: 1.5 }); p.line([[ox, oy + 7], [ox, up + 2 * a]], { wide: 1.5 }); flat([[right, oy], [right - 3 * a, oy - a], [right - 3 * a, oy + a]], INK); flat([[ox, up], [ox - a, up + 3 * a], [ox + a, up + 3 * a]], INK);
  for (const n of [0, 1, 2, 3]) { const [x] = on(n, 0); if (n) p.line([[x, oy], [x, oy + 5]]); set(`${n}`, x, oy + size + 6, size); }
  for (const n of [1, 2]) { const [, y] = on(0, n); p.line([[ox - 5, y], [ox, y]]); set(`${n}`, ox - 9 - size * .3, y + size * .34, size); }
  set('x', right - a, oy + size + 5, size + 1); set('y', ox - 7 - size * .4, up + size * .4, size + 1);

  // The equation of the curve, each letter where the 3D has it, so that it goes on across the line. There they lean and are wider than high, as one sees them; here they are upright, about the middle of that.
  const law = 'y = ½x²(3 − x)', [x, y, em] = phone ? [.15, 2.16, .37] : [.13, 1.98, .42], place = (dx, dy) => spot([GX + x * U + dx, 0, GZ - y * U - dy]), [left, foot] = place(0, 0), wide = place(em, 0)[0] - left, [lean, top] = place(0, em), tall = foot - top;
  [...law].forEach((c, i) => { if (c !== ' ') set(c, left + (long(law.slice(0, i), 1) + long(c, 1) / 2) * wide + ('xy'.includes(c) ? 0 : .3 * (lean - left)), foot, Math.round(Math.sqrt(wide * tall) * 10) / 10); });

  // The slices put together, and in the frame of the exact area what is still missing. In a standing tray the joints between them would lie either where the 3D has not got them or untrue; so only a lying one has any.
  const tray = (v, w) => (L.lying ? [at(SX + v * V, 0, SZ - V / 2)[0], at(SX, 0, SZ - w * V)[1]] : [at(SX + w * V, 0, SZ - EXACT / 2 * V)[0], at(SX, 0, SZ - v * V)[1]]), part = (from, to) => [tray(from, 0), tray(to, 0), tray(to, 1), tray(from, 1)];
  flat(part(0, full), GREY[1]); hatched(part(full, EXACT)); p.line([tray(full, 0), tray(full, 1)]); if (L.lying) all.reduce((v, { w, h }) => { p.line([tray(v, 0), tray(v, 1)]); return v + w * h; }, 0);
  p.line(part(0, EXACT), { closed: true, wide: 2.1 });

  // The letters; that of the exact area points at its frame, not at the gap in it. And the caption: under the tray on a phone, clear of the tag; where the graph leaves no room beside it, in its empty corner.
  p.letters(letters.map((n) => ({ ...n, end: { curve: on(1.3, height(1.3)), exact: phone ? [n.x - 11, tray(0, 1)[1]] : [tray(0, 1)[0], n.y] }[n.part] ?? n.end })));
  const name = `Name A to ${'ABCDEF'[letters.length - 1]}.`, task = ['Find the area', 'under the curve.', name], short = ['Find the area.', name];
  if (phone) ['Figure 8.2', ...short].forEach((words, i) => p.text(10, tray(0, 0)[1] + 16 + 15.5 * i, [words], { size: 13, bold: !i }));
  else if (W < 960 || ox > 165) p.caption('8.2', task, short); else p.text(ox + 24, foot + 40, ['Figure 8.2', ...task], { size: 16 });
  if (W >= 960) p.text(24, H - 18, ['143'], { size: 14 });
  return p.page;
}
