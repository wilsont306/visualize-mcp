// An electric motor as a figure in a physics textbook, printed from its plan: the cut across the shaft in black and one grey, with the poles, the lines of the field, a dot or a cross for each current, and the push on both sides of the coil.
import { letters as outlines } from '../letters.js';
import { mix } from '../sheets.js';
import { CELL, CORE, LINES, SLEEVE, SPRING, WALL, WIRE, WIRES, arrow, brush, cable, can, cell, circle, current, half, holder, lead, magnet, plan, pole, push, rise, shaft, sign, wall } from '../plans/motor.js';
import { INK, printer } from './print.js';

// N, S and F already mean something here, so what has to be named has numbers. Where they stand, [right, down] from the shaft; on a phone they stand in a row above it.
const SIGNS = { core: [-3.5, 1.72], magnet: [-3.72, -.62], brush: [3.12, -1.62], commutator: [3.45, -.78], coil: [3.5, .42], battery: [6.42, .86] }, ROW = { magnet: -1.55, commutator: .5, coil: 2.55 };

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), [a, b] = L.axis, on = ([x, y]) => [W / 2 + (a + x) * u, H / 2 + (b + y) * u], flat = (line) => line.map(on), shape = ({ outer, holes }, use) => p.shape([outer, ...holes].map(flat), use), beside = ({ outer }, x) => ({ outer: outer.map(([c, d]) => [c + x, d]), holes: [] });
  const black = (loops) => p.raw(`<path d="${loops.map((l) => `M${flat(l).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`).join('')}" fill="${INK}"/>`), write = (text, x, y, size) => black(outlines(text, x, y + size * rise(text), size, .5));

  /* What stands still: the housing with its two magnets */
  shape(wall(), { tone: 3, wide: 1.7 }); p.shape([flat(can(WALL))], { wide: 1.2 }); for (const side of [-1, 1]) { shape(magnet(side), { tone: 1, wide: 1.6 }); write(pole(side), side * 2.57, 0, .62); }
  /* The field: from the north pole into the core, and out of it to the south pole */
  for (const { line, head } of LINES) { p.line(flat(line), { wide: 1.1 }); black([arrow(head, 0, .15, .13).outer]); }
  /* The core with its coil: a dot where the current comes towards the reader, a cross where it goes away */
  p.dotted(flat(circle(CORE).outer), 2, { wide: 1.7 });
  for (const { side, at: [x, y] } of WIRES) { shape(circle(WIRE, [x, y]), { wide: 1.25 }); if (current(side) > 0) p.dot(on([x, y]), .036 * u); else for (const s of [-1, 1]) p.line(flat([[x - .066, y - .066 * s], [x + .066, y + .066 * s]]), { wide: 1.35 }); }
  /* The current's way in and out: the wires of the battery, the brushes with their springs, and the ring in two halves, each of which goes on in the coil */
  for (const side of [1, -1]) p.line(flat(lead(side)), { wide: 2.4 });
  for (const end of [-1, 1]) {
    const [from, to] = SPRING, n = 9; shape(holder(end), { wide: 1.1 }); p.line(flat([[0, from], ...Array.from({ length: n }, (_, i) => [(i % 2 ? 1 : -1) * .1, mix(from, to, (i + .8) / (n + .6))]), [0, to]].map(([x, y]) => [x, end * y])), { wide: 1.1 }); shape(brush(end), { tone: 4, wide: 1.4 });
    p.line(flat(cable(L, end)), { wide: 2.4 }); black([arrow(sign(L, end).line, 0, .24, .2).outer]);
  }
  shape(circle(SLEEVE), { wide: 1 }); for (const side of [1, -1]) shape(half(side), { tone: 3, wide: 1.5 }); shape(shaft(), { tone: 1, wide: 1.4 });
  if (L.battery) { const x = L.battery, { top, foot, cap, nub } = CELL; shape(beside(cell(nub, top - nub, top + .05), x), { tone: 3, wide: 1.3 }); shape(beside(cell(), x), { wide: 1.6 }); shape(beside(cell(CELL.r, top, cap), x), { tone: 1, wide: 1.3 }); write('+', x, (top + cap) / 2, .56); write('−', x, foot - .34, .56); }
  else for (const end of [-1, 1]) { const line = cable(L, end), at = end < 0 ? line[0] : line.at(-1); shape(circle(.21, at), { wide: 1.4 }); write(end < 0 ? '+' : '−', ...at, .44); }
  /* The push on both sides of the coil */
  for (const side of [-1, 1]) { black([arrow(push(side), .085, .3, .25).outer]); write('F', side * 1.02, side * 1.42, .44); }

  p.letters(letters.map(({ part, end }) => { const [x, y] = on(phone ? [ROW[part], -2.74] : SIGNS[part]); return { part, end, x, y }; }), { signs: '123456' });
  // On a phone the question stands over the last number: under the caption the line would push the first one over it.
  if (phone) { const [x, y] = on([3.1, -2.74]); p.caption('17.3', ['Name 1 to 3.']); p.text(x - 75, y - 31, ['Which way', 'does it turn?'], { size: 13 }); } else { p.caption('17.3', ['An electric motor.', 'Name 1 to 6.', 'Which way does it turn?'], ['Name 1 to 6.', 'Which way does it turn?']); p.text(24, H - 18, ['318'], { size: 14 }); }
  return p.page;
}
