// The same cell as a figure in a biology textbook: flat, grey, with letters to name. It is printed from the scene's own plan.
import { mix } from '../desk.js';
import { plan } from '../plans/cell.js';
import { GREY, printer } from './print.js';

function draw(d) {
  const { L, on, rim, polar, sheet, er: [outer, ...holes], golgi, mito } = plan(d.phone), p = printer(d, on), { at } = p, [nx, nz, nr] = L.nucleus, INK = '#2b2a28';
  const grey = (tone, shape) => { shape({ fill: GREY[tone] }); shape({ fill: 'url(#dots)', ink: 'none' }); }, ring = (x, z, r, more, n) => p.ring(x, 0, z, r, r, more, 0, n);
  // a line of the plan, set down at x and z, turned and sized
  const shape = (line, more, x = 0, z = 0, turn = 0, size = 1) => { const c = Math.cos(turn) * size, s = Math.sin(turn) * size; p.line(line.map(([a, b]) => at(x + a * c + b * s, 0, z - a * s + b * c)), { closed: true, fill: GREY[0], ...more }); };
  const edge = (out) => rim.map(([x, z, a, b]) => [x + a * out, z + b * out]); shape(edge(.056), { fill: GREY[2], wide: 1.8 }); shape(edge(-.456), { wide: 1.4 });
  // rough and smooth ER, with the ribosomes of the rough one as dots
  shape(outer, { fill: GREY[1] }); for (const hole of holes) shape(hole);
  L.sheets.forEach(([from, to,,, half], k) => { for (let i = 1; i < 26; i++) for (const side of [-1, 1]) { const { x, z } = sheet(k, mix(from, to, i / 26), 0, side * (half + .075)), [cx, cy] = at(x, 0, z); p.raw(`<circle cx="${cx}" cy="${cy}" r="${(1.7 * p.u).toFixed(1)}" fill="${INK}"/>`); } });
  // nucleus with its pores, and nucleolus
  grey(1, (m) => ring(nx, nz, nr, { wide: 1.8, ...m })); ring(nx, nz, nr - .18, { fill: 'none' }); for (let i = 0; i < 16; i++) { const { x, z } = polar((i + .3) / 16 * Math.PI * 2, nr - .09); ring(x, z, .06, {}, 12); } grey(3, (m) => ring(nx + .3, nz - .12, .385, m));
  golgi.forEach((line, k) => shape(line, { fill: GREY[k % 2] }));
  for (const [x, z, turn, size] of L.mitochondria) { grey(2, (m) => shape(mito.outer, { wide: 1.5, ...m }, x, z, turn, size)); shape(mito.inner, { wide: 1.1 }, x, z, turn, size); }
  for (const [x, z, r] of L.lysosomes) grey(1, (m) => ring(x, z, r, m, 28)); for (const [x, z, r] of L.peroxisomes) ring(x, z, r, {}, 24);
  // two centrioles, one seen from its end and one from its side
  if (L.hub) { const [x, z] = L.hub; ring(x, z, .22, { fill: GREY[3] }, 24); shape([[-.22, -.2], [.22, -.2], [.22, .2], [-.22, .2]], { fill: GREY[3] }, x + .06, z - .42); }
  // letters where the names of the scene stand, from left to right, or at a place of their own
  const parts = Object.values(L.labels).sort(([, a], [, b]) => a[0] - b[0]);
  parts.forEach(([[x, , z], name, [a, b] = name], i) => { const left = d.W / 2 + a * p.u, top = d.F + b * p.u, end = at(x, 0, z); p.line([[left + Math.sign(end[0] - left) * 9, top], end], { wide: 1 }); p.text(left, top + 5, 'ABCDEF'[i], { size: 15, from: 'middle', name: 'bold' }); });
  // The caption stands under the figure, in the corner that the cell leaves free and clear of the line's own words, or else above it.
  const figure = '<tspan class="bold">Figure 4.2</tspan>', foot = (reach) => Math.max(...edge(.056).map(([x, z]) => at(x, 0, z)).filter(([x]) => x < reach).map(([, y]) => y)) + 18, size = 13;
  if (d.phone) { p.text(8, 20, figure, { size }); p.text(8, foot(82) - 4, ['Name A–C.', 'Not to scale.'], { size }); }
  else if (d.W < 900) p.text(24, d.H - 42, [`${figure}  An animal cell, not to scale.`, 'Name the parts A to F.'], { size });
  else { const top = foot(160), low = top + 62 < d.H - 14; p.text(24, low ? top : 34, [figure, 'An animal cell,', 'not to scale.', 'Name parts A to F.']); p.text(24, low ? 34 : d.H - 18, '61', { size }); }
  return p.page;
}

export default { kind: 'Textbook', draw, rest: .5 };
