// The same cell as a figure in a biology textbook: flat, grey, with letters to name.
import { T, V } from '../desk.js';
import { GREY, printer } from './print.js';

const ON = new T.Matrix4().compose(V(0, .86, 4.42), new T.Quaternion(), V(.79, .79, .79)), DOTS = 'url(#dots)';
const LETTERS = [['A', [-5.3, 0, -1.45], [-540, 82]], ['B', [-3.42, 0, -1], [-462, 52]], ['C', [-2, 0, -.75], [-372, 24]], ['D', [1.96, 0, .02], [318, 24]], ['E', [3.8, 0, -1.3], [440, 52]], ['F', [4.95, 0, -.42], [536, 82]]];

function draw(d) {
  const p = printer(d, ON), { at } = p, both = (fill, shape) => { shape({ fill }); shape({ fill: DOTS, ink: 'none' }); };
  // membrane
  p.ring(0, 0, 0, 6.12, 3.07, { fill: GREY[2], wide: 1.8 }, 0, 120); p.ring(0, 0, 0, 5.68, 2.64, { wide: 1.4 }, 0, 120);
  // rough ER, with ribosomes as dots
  for (let k = 0; k < 4; k++) { const r = 1.52 + k * .34, wall = (off) => Array.from({ length: 41 }, (_, i) => { const a = 1.72 - k * .05 + (2.9 + k * .08) * i / 40, w = r + off; return at(-1.5 + Math.cos(a) * w * 1.13, 0, -.12 + Math.sin(a) * Math.min(w, 2.42 + off) * (.97 - k * .02)); }); p.line([...wall(0), ...wall(.17).reverse()], { closed: true, fill: GREY[k % 2 ? 0 : 1] }); wall(.24).forEach((q, i) => { if (i % 2) p.raw(`<circle cx="${q[0]}" cy="${q[1]}" r="${(1.6 * p.u).toFixed(1)}" fill="#2b2a28"/>`); }); }
  // nucleus and nucleolus
  both(GREY[1], (m) => p.ring(-1.5, 0, -.12, 1.27, 1.27, { wide: 1.8, ...m })); p.ring(-1.5, 0, -.12, 1.14, 1.14, { fill: 'none' }); both(GREY[3], (m) => p.ring(-1.2, 0, -.24, .33, .33, m));
  // smooth ER
  for (const [x, z, a, b] of [[.7, -1.95, .5, .16], [1.35, -1.7, .55, .15], [1.75, -2, .4, .15], [.85, -1.45, .42, .13]]) p.ring(x, 0, z, a, b, {}, .2);
  // Golgi
  for (let k = 0; k < 6; k++) { const w = (1.02 - Math.abs(k - 2.4) * .08) * .86, side = (off) => Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return at(1.5 + k * .225 + t * t * .36 + off, 0, .72 + t * w); }); p.line([...side(-.06), ...side(.07).reverse()], { closed: true, fill: GREY[k % 2 ? 1 : 0] }); }
  // mitochondria with their folds
  for (const [x, z, turn, s] of [[3.72, -1.22, .3, .98], [4.3, .85, -.7, .95], [-4.3, 1.02, .5, .92], [-.35, 2.08, -.15, .85]]) { const spot = (a, b) => at(x + (a * Math.cos(turn) + b * Math.sin(turn)) * s, 0, z + (-a * Math.sin(turn) + b * Math.cos(turn)) * s); both(GREY[2], (m) => p.ring(x, 0, z, .86 * s, .4 * s, { wide: 1.5, ...m }, turn)); p.line(Array.from({ length: 37 }, (_, i) => { const a = -.7 + i / 36 * 1.4, h = .27 * Math.sqrt(Math.max(0, 1 - (a / .76) ** 2)); return spot(a, [1, 1, -.5, -.5][i % 4] * h); }), { wide: 1.2 }); }
  // lysosomes and vesicles
  for (const [x, z, r] of [[4.95, -.42, .3], [2.62, -2.05, .24], [-3.15, 1.98, .25], [3.05, 1.78, .29], [-4.95, -.2, .25]]) both(GREY[1], (m) => p.ring(x, 0, z, r, r, m, 0, 28)); for (const [x, z, r] of [[3.2, .3, .15], [3.6, 1.12, .14], [3.75, 1.75, .13], [1.02, 1.62, .12], [.62, .98, .13]]) p.ring(x, 0, z, r, r, {}, 0, 20);
  // centrioles
  for (const [x, z] of [[.18, .5], [.42, .1]]) p.line([at(x - .12, 0, z - .16), at(x + .12, 0, z - .16), at(x + .12, 0, z + .16), at(x - .12, 0, z + .16)], { closed: true, fill: GREY[3] });
  for (const [letter, to, pos] of LETTERS) { if (d.phone && 'AE'.includes(letter)) continue; const x = d.W / 2 + pos[0] * p.u, y = d.F + pos[1] * p.u, end = at(...to); p.line([[x + Math.sign(end[0] - x) * 9 * p.u, y], end], { wide: 1 }); p.text(x, y + 5.5 * p.u, letter, { size: Math.max(13, 17 * p.u), from: 'middle', name: 'bold' }); }
  // the caption stands in the corner, or under the figure where the corner is too small for it
  if (d.phone) p.text(14, d.H - 86, ['<tspan class="bold">Figure 4.2</tspan>', 'An animal cell.', 'Name the parts A to F.'], { size: 13 });
  else if (d.W < 900) p.text(24, d.H - 42, ['<tspan class="bold">Figure 4.2</tspan>  An animal cell.', 'Name the parts A to F.'], { size: 13 });
  else { p.text(24, 34, ['<tspan class="bold">Figure 4.2</tspan>', 'An animal cell.', 'Name the', 'parts A to F.'], { size: 15 }); p.text(24, d.H - 18, '61', { size: 13 }); }
  return p.page;
}

export default { kind: 'Textbook', draw, rest: .5 };
