// The area under a curve as a figure in a maths textbook, printed from the plan of the graph: grey is what the slices cover, hatched what they miss, dotted what they have too much.
// What is level lies just where the 3D has it. What is upright there leans, as one sees it from above; here it stands, by a place near its head, so that the curve still meets the wall that stands on it.
import { mix } from '../sheets.js';
import { GREY, INK, printer } from './print.js';
import { END, EXACT, FIRST, STEEP, height, plan, slices, sum } from '../plans/area.js';

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, all = slices(FIRST), [GX, GZ, U] = L.graph, [SX, SZ, V] = L.sums;
  const real = (x, y) => at(GX + x * U, 0, GZ - y * U), on = (x, y) => [real(x, mix(.8, height(x), 2 / 3))[0], real(0, y)[1]], run = ({ x, w }) => Array.from({ length: 31 }, (_, i) => on(x + w * i / 30, height(x + w * i / 30)));
  const flat = (points, fill) => p.line(points, { closed: true, fill, ink: 'none' }), hatched = (points) => { flat(points, GREY[0]); flat(points, 'url(#missed)'); };
  p.raw(`<defs><pattern id="missed" width="4.4" height="4.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 2.2H4.4" stroke="${INK}" stroke-width=".75"/></pattern></defs>`);

  // the slices, with what lies between them and the curve
  for (const s of all) { const { x, w, h } = s, top = [on(x + w, h), on(x, h)], box = [on(x + w, 0), ...top, on(x, 0)], rest = [...run(s), ...top]; flat(box, GREY[1]); if (x < STEEP) hatched(rest); else p.dotted(rest, 2, { ink: 'none' }); p.line(box); }
  p.line(all.flatMap(run), { wide: 2.8 });

  // the axes and their numbers; the letters on them are slanted here, as the book's type has no slanting ones
  const [ox, oy] = on(0, 0), size = Math.max(13, Math.min(16, u * .23)), right = real(3.2, 0)[0], up = real(0, 2)[1] - size * 1.6, a = size * .21, slant = (word, x, y) => p.raw(`<text transform="matrix(1 0 -.23 1 ${x.toFixed(1)} ${y.toFixed(1)})" font-size="${(size + 1).toFixed(1)}" text-anchor="middle">${word}</text>`);
  p.line([[ox - 7, oy], [right, oy]], { wide: 1.5 }); p.line([[ox, oy + 7], [ox, up]], { wide: 1.5 });
  for (const tip of [[[right + 2 * a, oy], [right - a, oy - a], [right - a, oy + a]], [[ox, up - 2 * a], [ox - a, up + a], [ox + a, up + a]]]) flat(tip, INK);
  for (let n = 0; n <= END; n++) { const [x] = on(n, 0); if (n) p.line([[x, oy], [x, oy + 5]]); p.text(x, oy + size + 7, [n], { size, from: 'middle' }); }
  for (const n of [1, 2]) { const [, y] = on(0, n); p.line([[ox - 5, y], [ox, y]]); p.text(ox - 9, y + size * .33, [n], { size, from: 'end' }); }
  slant('x', right, oy + size + 6); slant('y', ox - 14, up + 2);
  for (const { x, h } of all) p.dot(on(x, h), Math.max(2.5, u * .048));   // a slice is as tall as the curve is here

  // the slices put together, and in the frame of the exact area what is still missing
  const tray = (v, w) => (L.lying ? [at(SX + v * V, 0, SZ - V / 2)[0], at(SX, 0, SZ - w * V)[1]] : [at(SX + w * V, 0, SZ - EXACT / 2 * V)[0], at(SX, 0, SZ - v * V)[1]]), part = (from, to) => [tray(from, 0), tray(to, 0), tray(to, 1), tray(from, 1)], full = sum(FIRST);
  flat(part(0, full), GREY[1]); hatched(part(full, EXACT)); p.line(part(0, full), { closed: true }); p.line(part(0, EXACT), { closed: true, wide: 2.8 });
  if (L.lying) all.reduce((v, { w, h }) => { p.line([tray(v, 0), tray(v, 1)]); return v + w * h; }, 0);

  // The letters. That of the exact area points at its frame, not at the gap in it.
  p.letters(letters.map((n) => (n.part === 'exact' ? { ...n, end: phone ? [n.x - 11, tray(0, 1)[1]] : [tray(0, 1)[0], n.y] } : n)));
  if (phone) p.text(10, H - 46, ['Figure 8.2', 'Find the area.', 'Name A to D.'], { size: 13 });
  else { const beside = ox > 185, big = W >= 960 ? 16 : 14; p.text(beside ? 24 : ox + (W >= 960 ? 24 : 16), W >= 960 ? 36 : 22, ['Figure 8.2', 'Find the area under', 'the curve.', 'Name A to F.'], { size: big }); if (W >= 960) p.text(24, H - 18, ['143'], { size: 14 }); }
  return p.page;
}
