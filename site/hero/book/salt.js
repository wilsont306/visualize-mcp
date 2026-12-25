// Salt in water as a figure in a chemistry textbook, printed from the plan of the crystal in its beaker.
import { TAU, V, cut, field, reader } from '../sheets.js';
import { GREY, INK, printer } from './print.js';
import { FLAT, OVER, RADIUS, alone, corner, crystal, hydrogens, inside, plan, shells, spare, surface, unit } from '../plans/salt.js';

const LEAN = .2;                        // a ball in 3D leans so much to the reader
const TONE = { Cl: 1, Na: 3, O: 2, H: 0 };

export default function page({ spot, u, W, H, phone, letters }) {
  const L = plan(phone), p = printer(spot, u, W, H), { at } = p, pm = unit(L), eye = reader(L.eye), { half, top: brim, foot, thick, flare } = L.glass, wall = inside(L), level = surface(L);
  const f = field(wall, [-half - .7, brim - .2, half + .7, foot + .5], .045), flat = (l, y) => spare(l).map(([x, z]) => at(x, y, z));
  // the water, and where it ends
  const [wet] = cut(f.map((v, x, z) => Math.max(v - .05, level(x) - z))); p.line(flat(wet.outer, 0), { closed: true, fill: GREY[0], ink: 'none' });
  p.line(Array.from({ length: 90 }, (_, i) => { const x = (i / 89 * 2 - 1) * (half + flare + .02); return at(x, 0, level(x)); }), { wide: 1.3 });
  // the beaker
  for (const { outer } of cut(f.map((v, x, z) => Math.max(Math.abs(v - thick / 2) - thick / 2, brim - z)))) p.line(flat(outer, .09), { closed: true, fill: GREY[0], wide: 1.6 });
  // ions and waters: circles, the further ones first
  const water = (o) => [{ ...o, what: 'O', y: o.y + OVER }, ...hydrogens(L, o).map((h) => ({ ...h, what: 'H' }))], out = corner(L), floats = shells(L);
  const balls = [...crystal(L).filter(({ top }) => top), out, ...floats, ...[out, ...floats].flatMap(({ waters }) => waters.flatMap(water)), ...water(alone(L))], far = ({ x, y, z }) => V(x, y, z).distanceTo(V(...eye));
  for (const o of balls.sort((a, b) => far(b) - far(a))) {
    const s = RADIUS[o.what] * pm * 1.01, high = s * FLAT, [a, b, c] = [eye[0] - o.x, eye[1] - o.y, eye[2] - o.z], m = V(a / s, b / high, (c - LEAN * b) / s).normalize(), q = V(0, 1).cross(m).normalize(), w = q.clone().cross(m);
    p.line(Array.from({ length: 48 }, (_, i) => { const t = i / 48 * TAU, e = q.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); return at(o.x + e.x * s, o.y + e.y * high, o.z + e.z * s + LEAN * e.y * high); }), { closed: true, fill: GREY[TONE[o.what]], wide: 1.3 });
    if (o.what === 'Cl' || o.what === 'Na') { const r = RADIUS[o.what] * pm, y = .82 * r * FLAT, bar = (a, b) => p.line([[-a, -b], [a, -b], [a, b], [-a, b]].map(([i, j]) => at(o.x + i, o.y + y + .02, o.z + y * .42 + j)), { closed: true, fill: INK, ink: 'none' }); if (o.what === 'Cl') bar(r * .36, r * .075); else { bar(r * .46, r * .12); bar(r * .12, r * .46); } }
  }
  p.letters(letters, { row: phone ? 28 : undefined }); if (phone) p.text(10, H - 28, ['Figure 7.3', 'Name A to C.'], { size: 13 }); else { p.caption('7.3', ['Salt dissolving', 'in water.', 'Name the', 'parts A to F.'], ['Salt in water.', 'Name parts A to F.']); if (W >= 960) p.text(24, H - 18, ['118'], { size: 14 }); }
  return p.page;
}
