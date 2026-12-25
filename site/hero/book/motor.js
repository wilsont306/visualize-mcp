// An electric motor as a figure in a physics textbook, printed from its plan: the cut across the shaft in black and one grey, with the poles, the lines of the field, a dot or a cross for each current, and the push on both sides of the coil.
import { letters as outlines } from '../letters.js';
import { TAU } from '../sheets.js';
import { CELL, CORE, LINES, SHAFT, SLEEVE, SPRING, WIRE, WIRES, arrow, bow, brush, cable, can, cell, half, holder, inside, lead, magnet, plan, push, wall, way } from '../plans/motor.js';
import { INK, printer } from './print.js';

// N, S and F already mean something here, so what has to be named has numbers. Where they stand, [right, down] from the shaft; on a phone they stand in a row above it.
const SIGNS = { magnet: [-3.72, -.62], core: [-3.5, 1.72], brush: [3.05, -1.62], commutator: [3.45, -.78], coil: [3.5, .42], battery: [4.55, .5] }, ROW = { magnet: -2.6, commutator: .02, coil: 2.55 };

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), [a, b] = L.axis, on = ([x, y]) => [W / 2 + (a + x) * u, H / 2 + (b + y) * u], flat = (line) => line.map(on), shape = ({ outer, holes }, use) => p.shape([outer, ...holes].map(flat), use), round = (r, at, use) => p.shape([flat(bow(r, 0, TAU, at, Math.max(24, Math.round(r * 64))).slice(1))], use);
  const black = (loops) => p.raw(`<path d="${loops.map((l) => `M${flat(l).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`).join('')}" fill="${INK}"/>`), write = (text, x, y, size) => black(outlines(text, x, y + size * .34, size, .5));

  /* What stands still: the housing with its two magnets */
  shape(wall, { tone: 3, wide: 1.7 }); p.shape([flat(can(inside))], { wide: 1.2 }); for (const side of [-1, 1]) { shape(magnet(side), { tone: 1, wide: 1.6 }); write(side < 0 ? 'N' : 'S', side * 2.57, 0, .62); }
  /* The field: from the north pole into the core, and out of it to the south pole. Its arrow heads stand where nothing is before it. */
  for (const { side, line } of LINES) {
    const at = (r) => { const i = line.findIndex(([x, y]) => (side < 0 ? Math.hypot(x, y) <= r : Math.hypot(x, y) >= r)), [c, d] = line[Math.max(0, i)], k = r / Math.hypot(c, d); return [c * k, d * k]; };
    p.line(flat(line), { wide: 1.1 }); black([arrow([at(side < 0 ? 2.17 : 2), at(side < 0 ? 1.99 : 2.18)], 0, .15, .13).outer]);
  }
  /* The core with its coil: a dot where the current comes towards the reader, a cross where it goes away */
  p.dotted(flat(bow(CORE, 0, TAU).slice(1)), 2, { wide: 1.7 });
  for (const { side, at: [x, y] } of WIRES) { round(WIRE, [x, y], { wide: 1.25 }); if (way(side) > 0) p.dot(on([x, y]), .036 * u); else for (const s of [-1, 1]) p.line(flat([[x - .066, y - .066 * s], [x + .066, y + .066 * s]]), { wide: 1.35 }); }
  /* The way in and out: the ring in two halves, each of which goes on in the coil, the brushes with their springs, and the wires to the battery */
  for (const side of [1, -1]) p.line(flat(lead(side)), { wide: 2.4 });
  for (const end of [-1, 1]) {
    const [from, to] = SPRING, n = 9, line = cable(L, end); shape(holder(end), { wide: 1.1 }); p.line(flat([[0, from], ...Array.from({ length: n }, (_, i) => [(i % 2 ? 1 : -1) * .1, from + (to - from) * (i + .8) / (n + .6)]), [0, to]].map(([x, y]) => [x, end * y])), { wide: 1.1 }); shape(brush(end), { tone: 4, wide: 1.4 });
    p.line(flat(line.filter(([x, y]) => x > .3 || Math.abs(y) > to + .1)), { wide: 2.4 }); const [c, d] = [.46, .62].map((t) => { const i = Math.round(t * line.length); return line[i]; }); void c; void d;
  }
  round(SLEEVE, [0, 0], { wide: 1 }); for (const side of [1, -1]) shape(half(side), { tone: 3, wide: 1.5 }); round(SHAFT, [0, 0], { tone: 1, wide: 1.4 });
  if (L.battery) { const x = L.battery, put = ({ outer }) => ({ outer: outer.map(([c, d]) => [x + c, d]), holes: [] }), [w, h] = CELL.nub; shape({ outer: [[x - w, CELL.top - h], [x + w, CELL.top - h], [x + w, CELL.top + .05], [x - w, CELL.top + .05]], holes: [] }, { tone: 3, wide: 1.3 }); shape(put(cell()), { wide: 1.6 }); write('+', x, CELL.top + .36, .62); write('−', x, CELL.foot - .34, .62); }
  else for (const end of [-1, 1]) { const line = cable(L, end), at = end < 0 ? line[0] : line.at(-1); round(.2, at, { wide: 1.4 }); write(end < 0 ? '+' : '−', ...at, .44); }
  /* The push on both sides of the coil */
  for (const side of [-1, 1]) { black([arrow(push(side), .085, .3, .25).outer]); write('F', side * .82, side * 1.62, .44); }

  p.letters(letters.map(({ part, end }) => { const [x, y] = on(phone ? [ROW[part], -2.95] : SIGNS[part]); return { part, end, x, y }; }), { signs: '123456' });
  if (phone) p.caption('17.3', ['Name 1 to 3.']); else { p.caption('17.3', ['An electric motor.', 'Name 1 to 6.', 'Which way does it turn?']); p.text(24, H - 18, ['318'], { size: 14 }); }
  return p.page;
}
