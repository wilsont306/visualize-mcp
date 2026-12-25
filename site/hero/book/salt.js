// Salt in water as a figure in a chemistry textbook, printed from the plan of the crystal in its beaker.
import { TAU, V, cut, field, reader } from '../sheets.js';
import { GREY, INK, printer } from './print.js';
import { FLAT, OVER, RADIUS, alone, corner, crystal, hydrogens, inside, plan, shells, spare, surface, unit } from '../plans/salt.js';

const LEAN = .2, TOP = .82, WRITTEN = .42;   // of a ball in 3D: how far it leans to the reader, where it is cut off, and how far in front its sign stands (scenes/salt-parts.js)
const HOOK = .07;                        // how long the ends of a bracket are

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, pm = unit(L), eye = reader(L.eye), { half, top: brim, foot, thick, flare } = L.glass, wall = inside(L), level = surface(L);
  // Water: an even light grey up to its surface. Over its edge the beaker, white, and the marks to measure by.
  const all = field(wall, [-half - .7, brim - .2, half + .7, foot + .5], .045), shape = (f, y, use) => { for (const { outer } of cut(f)) p.line(spare(outer).map(([x, z]) => at(x, y, [foot, foot + thick].find((low) => Math.abs(z - low) < .004) ?? z)), { closed: true, ...use }); };
  shape(all.map((v, x, z) => Math.max(v - .05, level(x) - z)), 0, { fill: GREY[1], ink: 'none' }); p.line(Array.from({ length: 90 }, (_, i) => { const x = (i / 89 * 2 - 1) * (half + flare); return at(x, 0, level(x)); }), { wide: 1.3 });
  shape(all.map((v, x, z) => Math.max(Math.abs(v - thick / 2) - thick / 2, brim - z)), .09, { fill: GREY[0], wide: 1.7 });
  for (let z = foot - .75; z > L.water + .3; z -= .92) { const x = half + flare * (foot - z) / (foot - brim) - .1; p.line([at(x - .26, 0, z), at(x, 0, z)], { wide: 1.1 }); }
  // A ball as the reader sees it end: a circle. What is minus is grey and what is plus white, in the ions as in the ends of water.
  const circle = ({ x, y, z, what }, use) => {
    const r = RADIUS[what] * pm * 1.01, high = r * FLAT, [a, b, c] = [eye[0] - x, eye[1] - y, eye[2] - z], m = V(a / r, b / high, (c - LEAN * b) / r).normalize(), v = V(0, 1).cross(m).normalize(), w = v.clone().cross(m);
    const line = Array.from({ length: 48 }, (_, i) => { const t = i / 48 * TAU, q = v.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); return at(x + q.x * r, y + q.y * high, z + q.z * r + LEAN * q.y * high); }); if (what === 'Cl' && !use.dash) p.dotted(line, 2, use); else p.line(line, { closed: true, fill: GREY[what === 'O' ? 2 : 0], ...use });
  };
  // The sign of an ion, as high as on the ball, but in the middle of the circle and upright.
  const sign = ({ x, y, z, what }) => { const r = RADIUS[what] * pm, h = r * FLAT * TOP, bar = (a, b) => p.line([[-a, -b], [a, -b], [a, b], [-a, b]].map(([i, j]) => [at(x + i, y, z)[0], at(x + i, y + h + .02, z + h * WRITTEN + j)[1]]), { closed: true, fill: INK, ink: 'none' }); if (what === 'Cl') bar(r * .36, r * .075); else { bar(r * .46, r * .12); bar(r * .12, r * .46); } };
  // The crystal's upper layer, the place that its corner ion has left, and that ion with the waters that hold it; the ions that float, and a water alone. The further ones first.
  const out = corner(L), floats = shells(L), ions = [...crystal(L).filter(({ top }) => top), out, ...floats], waters = [...[out, ...floats].flatMap((o) => o.waters), alone(L)].flatMap((o) => [{ ...o, what: 'O', y: o.y + OVER }, ...hydrogens(L, o).map((h) => ({ ...h, what: 'H' }))]), far = ({ x, y, z }) => V(x, y, z).distanceTo(V(...eye));
  circle(out.home, { fill: 'none', wide: 1, dash: '3 3' }); for (const o of [...ions, ...waters].sort((a, b) => far(b) - far(a))) { circle(o, { wide: 1.35 }); if (o.what === 'Cl' || o.what === 'Na') sign(o); }
  // What a letter means as a whole has a bracket: the crystal, and the waters around an ion. On a phone the letters stand over the figure, and that of the crystal under it.
  const list = letters.map((l) => ({ ...l, y: phone ? 28 : l.y })), [whole, held, shell] = ['crystal', 'corner', 'shell'].map((name) => list.find(({ part }) => part === name)), bracket = (l, line, end) => { p.raw(`<g data-part="${l.part}">`); p.line(line, { wide: 1.1 }); p.raw('</g>'); l.end = end; };
  { const { y } = out.home, r = RADIUS.Cl * pm, [x, z] = L.corner, from = x - r, to = x + (L.block[0] - 1) * L.step + r, low = z + r + .22; bracket(whole, [at(from, y, low - HOOK), at(from, y, low), at(to, y, low), at(to, y, low - HOOK)], at(from + (phone ? 1.2 : .34), y, low)); }
  if (phone) { whole.x = whole.end[0] - 32; whole.y = whole.end[1] + 23; held.end = at(out.x - .07, out.y + .1, out.z - .12); held.x = held.end[0] + 11; }
  { const { x, y, z } = floats.at(-1), [px, py] = at(x, y, z), way = Math.atan2(shell.y - py, shell.x - px), on = (t, r) => at(x + Math.cos(way + t) * r, y, z + Math.sin(way + t) * r), far = 446 * pm; bracket(shell, [on(-.62, far - HOOK), ...Array.from({ length: 21 }, (_, i) => on(i / 20 * 1.24 - .62, far)), on(.62, far - HOOK)], on(0, far)); }
  p.letters(list);
  if (phone) p.text(10, 22, ['Figure 7.3', 'Name A to C.'], { size: 13 }); else { p.caption('7.3', ['Salt dissolving', 'in water.', 'Name the', 'parts A to F.'], ['Salt in water.', 'Name parts A to F.']); if (W >= 960) p.text(24, H - 18, ['118'], { size: 14 }); }
  return p.page;
}
