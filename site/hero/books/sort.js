// The same two halves as a question on an exam paper. It is filled in by hand: the smaller of the two marked numbers goes into the next box.
import { places } from '../scenes/sort.js';
import { V } from '../desk.js';
import { GREY, printer } from './print.js';

const RULES = ['MERGE(left, right)', '  merged ← empty list', '  WHILE left and right are not empty', '    IF left[0] ≤ right[0]', '      move left[0] to merged', '    ELSE', '      move right[0] to merged', '  RETURN merged + left + right'];

function draw(d) {
  const p = printer(d), { halves, half, all, left, first, home, place, BACK, FRONT, SIDE } = places(d.phone), size = d.phone ? 13.5 : Math.max(14, 18.5 * p.u), x0 = d.phone ? 12 : p.left, top = d.F + (d.phone ? 24 : 30 * p.u);
  const { list = [], pair = null } = d.now ?? {}, moved = (n) => list.find((b) => b.n === n)?.k > 0, done = list.filter((b) => b.k), full = done.length === all;
  const box = (x, z, n, { out = false, pen = false } = {}) => {
    const [cx, base, s] = d.spot(V(x, .07, z + SIDE / 2)), w = SIDE * d.k * s; p.raw(`<rect x="${(cx - w / 2).toFixed(1)}" y="${(base - w).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" fill="${GREY[0]}" stroke="#2b2a28" stroke-width="1.2"/>`);
    if (n) p.text(cx, base - w * .32, n, { size: w * (pen ? .56 : .5), from: 'middle', name: pen ? 'pen' : out ? 'out' : '' }); if (out) p.line([[cx - w * .34, base - w * .24], [cx + w * .34, base - w * .76]], { ink: '#2747a8', wide: 1.6 }); return base;
  };
  p.text(x0, top, d.phone ? ['<tspan class="bold">4</tspan>  Each half is sorted.', '     Show how merge sort', '     joins them.  <tspan class="bold">[4 marks]</tspan>'] : ['<tspan class="bold">4</tspan>   The two halves of a list have each been sorted.', '     Show how merge sort joins them into one list,', '     in order. Fill in the boxes.              <tspan class="bold">[4 marks]</tspan>'], { size });
  let base; halves.forEach((numbers, side) => numbers.forEach((n, i) => { base = box(home({ side, i }), BACK, n, { out: moved(n) }); }));
  const under = Math.max(11, 13 * p.u), dy = under * 1.35; for (const [x, name] of [[left[0], 'left half'], [left[1], 'right half']]) p.text(d.spot(V(x - SIDE / 2, .07, BACK + SIDE / 2))[0], base + dy, name, { size: under, name: 'slant' });
  for (let k = 0; k < all; k++) base = box(place(k), FRONT, done.find((b) => b.k === k + 1)?.n, { pen: true }); p.text(d.spot(V(first - SIDE / 2, .07, FRONT + SIDE / 2))[0], base + dy, 'merged list', { size: under, name: 'slant' });
  if (!d.phone) { const x = p.right - 384 * p.u, y = d.F + 34 * p.u; p.raw(`<rect x="${x}" y="${y - 22 * p.u}" width="${384 * p.u}" height="${212 * p.u}" fill="none" stroke="#2b2a28" stroke-width="1.2"/>`); RULES.forEach((line, i) => p.text(x + 18 * p.u, y + 6 * p.u + i * 24 * p.u, line.replaceAll('  ', '\u2003'), { size: 14.5 * p.u, name: 'rules' })); p.text(p.right, y + 226 * p.u, 'Turn over', { size: under, from: 'end', name: 'bold' }); }
  // the two to choose from, and the marks when all of it is right
  pair?.forEach((b) => {
    const [cx, base, s] = d.spot(V(home(b), .07, BACK + SIDE / 2)), r = SIDE * d.k * s / 2; p.part(b.side ? 'right' : 'left', `${b.n}, first of the ${b.side ? 'right' : 'left'} half`, [[[cx - r, base], [cx - r, base - 2 * r], [cx + r, base - 2 * r], [cx + r, base]]], { flat: true, name: 'now' });
  });
  if (full) p.text(x0 + (d.phone ? 88 : 384 * p.u), top + size * (d.phone ? 4.3 : 2.68), '4/4', { size: size * 1.5, name: 'red' });
  return p.page;
}

export default { kind: 'Exam paper', hint: 'Tap the smaller of the two marked numbers', draw, touch: (d, id) => d.now.pick(id === 'left' ? 0 : 1), grip: .67,
  // the line rests between two numbers, never on one
  rest(d) { const { left, home, BACK, SIDE } = places(d.phone), x = d.phone ? (home({ side: 0, i: 3 }) + left[1]) / 2 : home({ side: 1, i: 2.5 }); return d.spot(V(x, .07, BACK + SIDE / 2))[0] / d.W; } };
