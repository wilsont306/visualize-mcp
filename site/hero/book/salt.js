// Salt in water as a figure in a chemistry textbook, printed from the plan of the crystal in its beaker.
import { TAU, V, cut, field, hyp, reader, within } from '../sheets.js';
import { GREY, INK, printer } from './print.js';
import { FLAT, OVER, RADIUS, alone, corner, crystal, hydrogens, inside, plan, shells, spare, surface, unit } from '../plans/salt.js';

const LEAN = .2, TOP = .82, WRITTEN = .42;   // of a ball in 3D: how far it leans to the reader, where it is cut off, and how far in front its sign stands (scenes/salt-parts.js)
const HOOK = .07;                        // how long the ends of a bracket are

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, pm = unit(L), eye = V(...reader(L.eye)), { half, top: brim, foot, thick, flare } = L.glass, wall = inside(L), level = surface(L);
  // Water: an even light grey up to its surface. Over its edge the beaker, white, and the marks to measure by.
  const all = field(wall, [-half - .7, brim - .2, half + .7, foot + .5], .045), shape = (f, y, use) => { for (const { outer } of cut(f)) p.line(spare(outer).map(([x, z]) => at(x, y, [foot, foot + thick].find((low) => Math.abs(z - low) < .004) ?? z)), { closed: true, ...use }); };
  shape(all.map((v, x, z) => Math.max(v - .05, level(x) - z)), 0, { fill: GREY[1], ink: 'none' }); p.line(Array.from({ length: 90 }, (_, i) => { const x = (i / 89 * 2 - 1) * (half + flare); return at(x, 0, level(x)); }), { wide: 1.3 });
  shape(all.map((v, x, z) => Math.max(Math.abs(v - thick / 2) - thick / 2, brim - z)), .09, { fill: GREY[0], wide: 1.7 });
  for (let z = foot - .75; z > L.water + .3; z -= .92) { const x = half + flare * (foot - z) / (foot - brim) - .1; p.line([at(x - .26, 0, z), at(x, 0, z)], { wide: 1.1 }); }
  // The outline of a ball as the reader sees it: a circle. What is minus is grey and what is plus white, in the ions as in the ends of water.
  const round = ({ x, y, z, what }, k = 1.01) => {
    const r = RADIUS[what] * pm * k, high = r * FLAT, [a, b, c] = [eye.x - x, eye.y - y, eye.z - z], m = V(a / r, b / high, (c - LEAN * b) / r).normalize(), v = V(0, 1).cross(m).normalize(), w = v.clone().cross(m);
    return Array.from({ length: 48 }, (_, i) => { const t = i / 48 * TAU, q = v.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); return spot([x + q.x * r, y + q.y * high, z + q.z * r + LEAN * q.y * high]); });
  };
  // The sign of an ion, as high as on the ball, but in the middle of the circle and upright.
  const sign = ({ x, y, z, what }) => { const r = RADIUS[what] * pm, h = r * FLAT * TOP, bar = (a, b) => p.line([[-a, -b], [a, -b], [a, b], [-a, b]].map(([i, j]) => [at(x + i, y, z)[0], at(x + i, y + h + .02, z + h * WRITTEN + j)[1]]), { closed: true, fill: INK, ink: 'none' }); if (what === 'Cl') bar(r * .36, r * .075); else { bar(r * .46, r * .12); bar(r * .12, r * .46); } };
  // The crystal's upper layer, the place that its corner ion has left, and that ion with the waters that hold it; the ions that float, and a water alone.
  // Of each water the end that holds an ion lies in front: its oxygen, or one hydrogen (`on`: with what that is drawn).
  const out = corner(L), floats = shells(L), held = [out, ...floats], gap = (a, b) => hyp(a.x - b.x, a.y - b.y, a.z - b.z), far = (o) => gap(o.on ?? o, eye);
  const water = (o, ion) => { const O = { ...o, what: 'O', y: o.y + OVER }, hs = hydrogens(L, o).map((h) => ({ ...h, what: 'H' })); if (ion?.what === 'Cl') hs.sort((a, b) => gap(a, ion) - gap(b, ion))[0].on = O; return [...hs, O]; };
  const balls = [...crystal(L).filter(({ top }) => top), ...held, ...held.flatMap((ion) => ion.waters.flatMap((o) => water(o, ion))), ...water(alone(L))].sort((a, b) => far(a) - far(b)), drawn = [];
  // From the front to the back: a hydrogen of whose rim less than a seventh would be seen is left out. Printed from the back to the front.
  for (const o of balls) { o.line = round(o); if (o.what !== 'H' || round(o, .88).filter((q) => !drawn.some(({ line }) => within(q, line))).length > 6) drawn.unshift(o); }
  p.line(round(out.home), { closed: true, wide: 1, dash: '3 3' });
  for (const o of drawn) { const { what, line } = o; if (what === 'Cl') p.dotted(line, 2, { wide: 1.4 }); else p.line(line, { closed: true, fill: GREY[what === 'O' ? 2 : 0], wide: what === 'H' ? 1.2 : 1.4 }); if (what === 'Cl' || what === 'Na') sign(o); }
  // What a letter means as a whole has a bracket: the crystal, and the waters around an ion. At a side the letters stand in a column; on a phone they stand over the figure, and that of the crystal under it.
  const column = Math.max(...letters.map(({ x }) => x)), list = letters.map((l) => (phone ? { ...l, y: 28 } : { ...l, x: l.x > l.end[0] ? column : l.x })), [whole, one, shell] = ['crystal', 'corner', 'shell'].map((name) => list.find(({ part }) => part === name)), bracket = (l, line, end) => { p.raw(`<g data-part="${l.part}">`); p.line(line, { wide: 1.1 }); p.raw('</g>'); l.end = end; };
  { const { y } = out.home, r = RADIUS.Cl * pm, [x, z] = L.corner, from = x - r, to = x + (L.block[0] - 1) * L.step + r, low = z + r + .22; bracket(whole, [at(from, y, low - HOOK), at(from, y, low), at(to, y, low), at(to, y, low - HOOK)], at(from + (phone ? 1.2 : .34), y, low)); }
  if (phone) { whole.x = whole.end[0] - 32; whole.y = whole.end[1] + 23; one.end = at(out.x - .07, out.y + .1, out.z - .12); one.x = one.end[0] + 11; }
  { const { x, y, z } = floats.at(-1), [px, py] = at(x, y, z), way = Math.atan2(shell.y - py, shell.x - px), on = (t, r) => at(x + Math.cos(way + t) * r, y, z + Math.sin(way + t) * r), wide = 446 * pm; bracket(shell, [on(-.62, wide - HOOK), ...Array.from({ length: 21 }, (_, i) => on(i / 20 * 1.24 - .62, wide)), on(.62, wide - HOOK)], on(0, wide)); }
  p.letters(list);
  if (phone) p.text(10, 22, ['Figure 7.3', 'Name A to C.'], { size: 13 }); else { p.caption('7.3', ['Salt dissolving', 'in water.', 'Name the', 'parts A to F.'], ['Salt in water.', 'Name parts A to F.']); if (W >= 960) p.text(24, H - 18, ['118'], { size: 14 }); }
  return p.page;
}
