// The same cell as a figure in a biology textbook: flat, grey, with letters to name. It is printed from the scene's own plan.
// A part that is touched opens: the page is cut out around it and its name takes the place of the letter.
import { mix } from '../desk.js';
import { plan, ring as circle } from '../plans/cell.js';
import { PARTS } from '../scenes/cell.js';
import { GREY, printer } from './print.js';

const HIGH = { nucleus: .58, rough: .46, smooth: .46, membrane: .02, golgi: .5, mito: .5, lyso: .34, perox: .34, hub: .56 };
let opened = new Set(), last = null, fresh = null;

function draw(d) {
  const { L, on, rim, polar, sheet, strands, er: [outer, ...holes], golgi, mito } = plan(d.phone), p = printer(d, on), { at } = p, [nx, nz, nr] = L.nucleus, INK = '#2b2a28';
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
  // What can be touched: every part of the drawing, the copies of a part one by one. Six have a letter, where the names of the scene stand.
  const placed = (line, [x, z, turn = 0, size = 1]) => { const c = Math.cos(turn) * size, s = Math.sin(turn) * size; return line.map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); }, round = ([x, z, r]) => [circle(x, z, r, 32)], long = L.sheets.length;
  const letters = Object.entries(L.labels).sort(([, [, a]], [, [, b]]) => a[0] - b[0]), named = letters.filter(([part]) => opened.has(part)).length;
  // Words never lie on words: every letter and caption has its box, and a name takes the first free place it is offered.
  const foot = d.phone ? Math.max(...edge(.056).map(([x, z]) => at(x, 0, z)).filter(([x]) => x < 82).map(([, y]) => y)) + 14 : d.H - 42, wideness = (name) => name.length * (d.phone ? 7.2 : 7.8), spots = letters.map(([part, [, pos, phone]]) => { const [a, b] = phone ?? pos; return { part, x: d.W / 2 + a * p.u, y: d.F + b * p.u + 5 }; });
  const box = (x, y, w, h = 15) => [x - w / 2, y - h + 2, x + w / 2, y + 4], taken = [...(d.phone ? [box(44, 20, 74), box(56, foot + 18, 100, 36)] : d.W < 1000 ? [box(150, foot + 18, 256, 36)] : [box(74, 96, 104, 80)]), box(d.covered, d.H / 2 + 14, 44, 34)];
  const free = (own, name, places) => { const w = wideness(name), clear = ([x, y]) => { const [l, t, r, b] = box(x, y, w); return l > 4 && t > 2 && r < d.covered - 4 && ![...taken, ...spots.filter((q) => q.part !== own && q.x < d.covered).map((q) => q.box ?? box(q.x, q.y, 20))].some(([a, c, e, f]) => l < e && a < r && t < f && c < b); }; return places.find(clear); };
  spots.forEach((spot, i) => { if (opened.has(spot.part)) { const [name] = PARTS[spot.part], side = wideness(name) / 2 - 8; [spot.x] = spot.x < d.covered && free(spot.part, name, [i ? 0 : -side, 0, -10, 10, -20, 20, -side, side].map((by) => [spot.x + by, spot.y])) || [spot.x]; spot.box = box(spot.x, spot.y, wideness(name)); } });
  const touch = (id, lines, more) => {
    const part = id.split('-')[0], [name, line] = PARTS[part], open = opened.has(id), n = letters.findIndex(([own]) => own === id), pen = `x="0" y="0" text-anchor="middle" font-size="${d.phone ? 13 : 14}"`; let print = '';
    if (n >= 0) {
      const [[x, y, z], pos, phone] = letters[n][1], left = d.W / 2 + (phone ?? pos)[0] * p.u, { x: own, y: top } = spots[n], end = at(x, open ? y : 0, z);
      print = `<path class="lead" d="M${left + (open ? 0 : Math.sign(end[0] - left) * 9)} ${top + (open ? 4 : -5)}L${end.join(' ')}"/>${open ? `<circle class="end" cx="${end[0]}" cy="${end[1]}" r="2.6"/>` : ''}<g transform="translate(${own} ${top})">${open ? `<text class="named" ${pen}>${name}</text>` : `<circle class="spot" r="15" cy="-5"/><text class="bold" x="0" y="0" text-anchor="middle" font-size="15">${'ABCDEF'[n]}</text>`}</g>`;
    } else if (id === last) {
      const all = lines.flat().map(([x, z]) => at(x, HIGH[part], z)), range = (k) => { const v = all.map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; }, [x0, x1] = range(0), [y0, y1] = range(1), middle = (x0 + x1) / 2, side = wideness(name) / 2;
      const place = x0 < d.covered - 12 && free(id, name, [y0 - 12, y1 + 28, y1 + 44, (y0 + y1) / 2].flatMap((y) => [middle, d.covered - side - 8, x0 + side, x1 - side, x0 - side - 8, x1 + side + 8].map((x) => [x, y]))); if (place) print = `<g transform="translate(${place.join(' ')})"><text class="named" ${pen}>${name}</text></g>`;
    }
    p.part(id, `${n < 0 ? '' : `Part ${'ABCDEF'[n]}`}${open ? `${n < 0 ? '' : ': '}${name}. ${line.replace('\n', ' ')}` : n < 0 ? 'A part without a letter' : ''}`, lines, { high: HIGH[part], low: part === 'membrane' ? -.22 : 0, open, fresh: fresh === id, tab: n < 0 ? -1 : 0, more: print, ...more });
  };
  touch('membrane', [edge(.056), edge(-.456).reverse()]);
  if (!d.phone) touch('smooth', strands.slice(long).map(([line]) => line), { wide: .1 }); touch('rough', strands.slice(0, long).map(([line]) => line), { wide: .16, also: [.26, .5].map((off) => Array.from({ length: 13 }, (_, i) => { const { x, z } = sheet(0, mix(1.9, 4.1, i / 12), 0, off); return [x, z]; })) });   // with the gap between the sheets and the nucleus
  touch('nucleus', round([nx, nz, nr])); touch('golgi', golgi); if (L.hub) touch('hub', round([L.hub[0] + .03, L.hub[1] - .2, .46]));
  L.mitochondria.forEach(([x, z, turn, size], i) => touch(i ? `mito-${i}` : 'mito', [placed(mito.outer, [x, z, turn, size])], { also: [placed(mito.outer, [x, z, turn, size * 1.25])] })); L.lysosomes.forEach((place, i) => touch(i ? `lyso-${i}` : 'lyso', round(place))); L.peroxisomes.forEach((place, i) => touch(`perox-${i}`, round(place)));
  const figure = '<tspan class="bold">Figure 4.2</tspan>';
  if (d.phone) {   // in the two free corners of the page, clear of the line's own words
    p.text(8, 20, figure, { size: 13, name: 'over', over: true }); p.text(8, foot, [named ? `${named} of 3 named.` : 'Name A–C.', 'Not to scale.'], { size: 13, name: 'over', over: true });
  } else if (d.W < 1000) p.text(24, foot, [`${figure}  An animal cell, not to scale.`, named ? `${named} of 6 named.` : 'Name the parts A to F.'], { size: 13, name: 'over', over: true });
  else { p.text(24, 34, [figure, 'An animal cell,', 'not to scale.', named ? `${named} of 6 named.` : 'Name parts A to F.'], { size: 15, name: 'over', over: true }); p.text(24, d.H - 18, '61', { size: 13, name: 'over', over: true }); }
  return p.page;
}

// Touched, a part opens, or closes again.
function touch(d, id) {
  fresh = null; if (opened.delete(id)) { last = null; d.say(); return; }
  opened.add(fresh = last = id); const [name, line] = PARTS[id.split('-')[0]]; d.say(`${name}: ${line.replace('\n', ' ').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`);
}

export default { kind: 'Textbook', hint: 'Tap a part of the drawing to open it', draw, touch, first: 'nucleus', start() { opened = new Set(); last = fresh = null; }, rest: .5 };
