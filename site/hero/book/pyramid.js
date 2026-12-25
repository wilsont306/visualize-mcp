// The Great Pyramid as a figure in a history textbook: cut from north to south, as in an old survey, and printed from the plan of the pyramid.
import { hyp, mix } from '../sheets.js';
import { GREY, INK, printer } from './print.js';
import { BEAMS, COFFIN, HALF, HOLLOWS, METRE, REACH, ROOFS, SHAFTS, TOP, UNSEEN, WALLS, WELL, at, box, courses, page as hole, wide } from '../plans/pyramid.js';

const CASING = 3.4, ROWS = courses(1), deep = ([n, h]) => wide(h) - Math.abs(n);   // how thick the smooth stone outside is; how high each course begins; and how deep a place lies in the stone
// Where the line of a letter ends: in the white of its room. A name's line may end on a wall of it.
const ENDS = { mouth: [101.4, 17.4], king: [-12.5, 46.4], queen: [-1.2, 23.4] };

const on = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], further = (a, b, by) => on(a, b, 1 + by / hyp(b[0] - a[0], b[1] - a[1]));   // a place on a line, and one so many metres beyond its end
// what of a line lies within an outline, piece by piece
const within = (a, b, edge) => {
  const u = b[0] - a[0], v = b[1] - a[1], ts = edge.flatMap((c, i) => { const d = edge.at(i - 1), s = d[0] - c[0], t = d[1] - c[1], k = u * t - v * s, q = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / k; return q >= 0 && q < 1 ? [((c[0] - a[0]) * t - (c[1] - a[1]) * s) / k] : []; }).sort((p, q) => p - q);
  return ts.flatMap((t, i) => (i % 2 ? [[on(a, b, ts[i - 1]), on(a, b, t)]] : []));
};

export default function page({ spot, u, W, H, phone, letters }) {
  const p = printer(spot, u, W, H), put = (q) => { const [x, z] = at(q); return p.at(x, 0, z); }, line = (l, use) => p.line(l.map(put), use), shape = (l, use) => line(l, { closed: true, ...use });
  const strokes = (lines, wide, ink = INK) => p.raw(`<path d="${lines.map((l) => `M${l.map((q) => q.join(' ')).join('L')}`).join('')}" fill="none" stroke="${ink}" stroke-width="${(wide * p.pen).toFixed(1)}"/>`);
  // What lies open together: one outline around all of it, and one tone within
  const open = (list, tone) => { for (const l of list) shape(l, { wide: 2.6 }); for (const l of list) shape(l, { fill: GREY[tone], ink: GREY[tone], wide: .4 }); };
  // the rock, hatched
  const rock = hole().filter(([, h]) => h <= 0), hatch = []; for (let n = REACH[1] - 60; n < REACH[0]; n += 6 / u / METRE) hatch.push(...within([n, 5], [n + 60, -55], rock)); strokes(hatch.map((l) => l.map(put)), .8, GREY[4]);
  // the pyramid: smooth white casing outside, and within it the courses of rough stone, step by step
  shape([[HALF, 0], [0, TOP], [-HALF, 0]], { fill: GREY[0], wide: 1.8 });
  const steps = ROWS.slice(1).flatMap((h, i) => { const n = wide(h) - CASING; return n > 0 ? [[n, ROWS[i]], [n, h]] : []; }); p.dotted([...steps, ...steps.map(([n, h]) => [-n, h]).reverse()].map(put), 2, { wide: .9 });
  line([[REACH[0], 0], [REACH[1], 0]], { wide: 1.8 }); p.raw('<g stroke-linejoin="round">');
  // the narrow shafts: where one ends deep in the stone it goes on under the wall of a room, or of the gallery
  const shafts = SHAFTS.map(({ line: l }) => { const end = (a, b) => (deep(b) > 40 ? further(a, b, 3) : b); return [end(l[1], l[0]), ...l.slice(1, -1), end(l.at(-2), l.at(-1))]; }); for (const l of shafts) line(l, { wide: 2.4 }); for (const l of shafts) line(l, { wide: .9, ink: GREY[0] });
  // the granite of the King's Chamber, and then all that is hollow; the way down is open at the outside
  open([...WALLS.granite, ...BEAMS.map(([a, b, h0, h1]) => box(a, b, h0, h1))], 3);
  const { down: [low, far, high, near], ...rooms } = HOLLOWS, out = (a, b) => on(a, b, deep(a) / (deep(a) - deep(b))), mouth = [out(low, far), out(near, high)], low5 = BEAMS.at(-1)[3];
  open([[low, ...mouth, near], ...Object.values(rooms), [...WELL[0], ...[...WELL[1]].reverse()], ...BEAMS.slice(1).map(([, , h], i) => box(-13.63, -8.4, BEAMS[i][3], h)), [[-15.4, low5], [-6.6, low5], [-11.02, 64.05]]], 0);
  shape([low, further(low, mouth[0], .4), further(near, mouth[1], .4), near], { fill: GREY[0], ink: 'none' });
  for (const l of ROOFS) shape(l, { fill: GREY[0], wide: 1.1 }); shape(COFFIN, { fill: GREY[4], wide: .7 }); p.raw('</g>');
  // a space that nobody has reached: its place is known, not its shape
  strokes(UNSEEN.flatMap((q, i) => (i % 2 ? [] : [[q, UNSEEN[i + 1]].map(put)])), 1);
  // how long 50 m are, and where north is, at the places where they lie on the ground in 3D; `by(a, b, foot)`: b metres up, upright over the place at `foot`
  if (!phone) {
    const size = Math.round(2.8 * u) / 10, by = (a, b, foot = b) => [put([-130 - a, 5 + foot])[0], put([-130 - a, 5 + b])[1]], tip = by(8, 19.6);
    strokes([[by(0, 3, 0), by(0, 0), by(50, 0), by(50, 3, 0)], ...[10, 20, 30, 40].map((a) => [by(a, 0), by(a, 1.6, 0)]), [by(28, 19.6), tip], [by(11, 21, 19.6), tip, by(11, 18.2, 19.6)]], 1.2);
    p.text(...by(25, 4), ['50 m'], { size, from: 'middle' }); p.text(...by(0, 17), ['N'], { size });
  }
  // On a phone the letters stand over the figure, so their lines come from below them; and that of the King's Chamber stands further to the side, so that its line passes the roof.
  letters.forEach((l, i) => { const one = []; one[i] = { ...l, end: ENDS[l.part] ? put(ENDS[l.part]) : l.end, x: phone && l.part === 'king' ? W / 2 + 2.05 * u : l.x }; p.letters(one, { row: phone && l.y < l.end[1] ? l.y : undefined }); });
  // The caption: beside the figure, in a smaller box in two lines above it, on a phone right under the rock. There it also keeps clear of the names that take the places of the letters.
  const name = `Name A to ${'ABCDEFGHIJ'[letters.length - 1]}.`, big = W >= 960, foot = Math.max(...rock.map((q) => put(q)[1])) + 18, tall = foot <= H - 82;
  if (phone) p.text(10, foot, ['Figure 2.4', ...(tall ? ['The Great Pyramid,', 'cut north to south.'] : ['The Great Pyramid.']), name], { size: 13 }); else if (big) p.text(24, 36, ['Figure 2.4', 'The Great Pyramid,', 'cut from north to south.', name], { size: 16 });
  else { p.text(14, 26, ['Figure 2.4'], { size: 14, bold: true }); p.text(90, 26, ['The Great Pyramid,'], { size: 14 }); p.text(14, 45, [`cut from north to south. ${name}`], { size: 14 }); }
  if (big) p.text(24, H - 18, ['27'], { size: 14 }); return p.page;
}
