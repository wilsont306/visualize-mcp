// Cuts a salt crystal in a beaker of water out of sheets. Runs in the worker; the plan says where everything lies.
import { TAU, V, Pile, crowd, cut, disc, field, hyp, random, steps } from '../sheets.js';
import { letters, long, shapes } from '../letters.js';
import { FLAT, FLOOR, RADIUS, alone, corner, crystal, hydrogens, inside, ion, plan, reader, shells, spare, surface, unit } from '../plans/salt.js';

// Coral is plus, green and blue are minus, in the ions as in the ends of water: the two pull at each other. Of each: [low, high], the colour of its lines, that on a flat page in colours, and how black it is on one without.
const INK = 0x1f2f57, PLUS = 0x7a2323, P = {
  Cl: [[0x23796d, 0x8fd4c4], 0x0f4744, 0x8accbc, .12], Na: [[0xb23d34, 0xee8b78], PLUS, 0xf7a994, .36], O: [[0x4a78cf, 0xb4cdf8], 0x24407e, 0xa9c4f2, .22], H: [[0xe58f79, 0xfddccf], PLUS, 0xf9c9ba, 0],
  water: [0x93c0ea, 0xeef8fd], waterInk: 0x2f62a8, idle: [0xa3c9ee, 0xb3d3f2], glassInk: 0x5d77a8,
};
const WET = .035;                       // how black water is on the flat page. What lies deeper than the figure in a book shows is printed like water, so that one does not see it there
const NEAR = 90;                        // from so many pixels to a unit on, one is near
// A ball is a pile of discs: between which heights they lie, 1 being its top, and how many corners they have. It leans a little to the reader, and what is written on it a little more, so that it stands in its middle.
const DISCS = { Cl: [-.80, -.56, -.34, -.12, .12, .36, .60, .82], Na: [-.80, -.52, -.16, .16, .40, .62, .84], O: [-.50, -.32, -.12, .12, .38, .62, .84], H: [-.65, -.40, -.14, .14, .38, .58] }, CORNERS = { Cl: 44, Na: 32, O: 34, H: 24 }, LEAN = .2, WRITTEN = .42;
const bar = (q, w) => [[-q, -w], [q, -w], [q, w], [-q, w]], cross = (q, w) => [[-w, -q], [w, -q], [w, -w], [q, -w], [q, w], [w, w], [w, q], [-w, q], [-w, w], [-q, w], [-q, -w], [-w, -w]];
const SYMBOL = { Cl: ['Cl', '−'], Na: ['Na', '+'], O: ['δ', '−'], H: ['δ', '+'] };

export function* parts(phone) {
  const L = plan(phone), pm = unit(L), eye = reader(L), pile = () => new Pile(), rnd = random(7), size = Object.fromEntries(Object.entries(RADIUS).map(([what, r]) => [what, r * pm]));
  const thing = (part, p, use) => ({ part, ...p.arrays, ...use }), taken = [], wall = inside(L), top = surface(L), deep = (x, z) => z - top(x);   // `taken`: [x, y, z, how wide] of what already lies there; `deep`: how far below the surface of the water
  const words = () => ({ far: pile(), near: pile() }), written = (part, p, { far, near }) => [thing(part, p), thing(part, far, { upto: NEAR, bare: true }), thing(part, near, { from: NEAR, bare: true })].filter(({ sheets, pens }) => sheets || pens);   // a part with what is written on it

  /* The beaker, cut open: a rim of the page's white, with marks at the right to measure by. The water in it is as deep as the picture goes. */
  {
    const { half, top: brim, foot, thick, flare } = L.glass, glass = pile(), pool = pile(), f = field(wall, [-half - .7, brim - .2, half + .7, foot + .5], .045), [low, high] = P.water, tone = steps(high, low, 4), print = 0xdcebf7;
    const band = (from, to, end) => cut(f.map((v, x, z) => Math.max(Math.abs(v - (from + to) / 2) - (to - from) / 2, brim + end - z))).map(({ outer, holes }) => ({ outer: spare(outer), holes: holes.map(spare) }));
    glass.sheet(band(0, thick, 0), { y: .10, t: .12, top: 0xf7fafd, side: 0xc9dbea, print: 0xe9f1f8, pen: [INK, 1.5, 1.6] }).sheet(band(.045, thick - .045, .05), { y: .14, t: .04, top: 0xffffff, side: 0xd3e3ef, print: 0xf4f8fc, pen: [P.glassInk, .5, 0] });
    const lie = f.map((v, x, z) => Math.max(v - .03, -deep(x, z))), far = (x, z) => Math.min(-wall(x, z), deep(x, z)), between = (from, to) => cut(lie.map((v, x, z) => { const d = far(x, z); return Math.max(v, from - d, d - to); }));
    pool.sheet(between(-9, .09), { y: -.01, t: .1, bevel: .012, top: tone[0], side: 0xffffff, print, ink: WET }).pen(Array.from({ length: 90 }, (_, i) => { const x = (i / 89 * 2 - 1) * (half + flare + .02); return [x, 0, top(x)]; }), [P.waterInk, 1.3]);
    pool.sheet(between(.05, .2), { y: -.45, t: .42, bevel: .012, top: tone[1], side: tone[0], print, ink: WET }).sheet(between(.1, 99), { y: FLOOR, t: .03, top: tone[3], print, ink: WET });
    for (let i = 0, z = foot - .75; z > L.water + .3; z -= .46, i++) { const x = half + flare * (foot - z) / (foot - brim) - .07; glass.pen([[x - (i % 2 ? .2 : .36), .13, z], [x, .13, z]], [P.glassInk, 1.1, 1]); }
    yield thing('glass', glass); yield thing('pool', pool);
  }

  /* A ball. The line around it runs where the reader sees it end. From far an ion only has its sign, from near all balls have their symbols. */
  const around = ({ x, y, z }, r, high) => {
    const [a, b, c] = [eye[0] - x, eye[1] - y, eye[2] - z], m = V(a / r, b / high, (c - LEAN * b) / r).normalize(), u = V(0, 1).cross(m).normalize(), v = u.clone().cross(m);
    return (n) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, p = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); return [p.x * r, p.y * high, p.z * r + LEAN * p.y * high]; });
  };
  const ball = (p, w, o) => {
    const { what, aside: [u, v] = [0, 0] } = o, s = size[what], high = s * FLAT, [[low, light], pen, print, black] = P[what], ink = o.top ? black : WET, [foot, ...list] = DISCS[what], tone = steps(low, light, list.length), end = list.at(-1) * high;
    p.at(o.x, o.y, o.z); list.forEach((h, i) => { const from = list[i - 1] ?? foot, far = Math.abs(h) > Math.abs(from) ? h : from; p.sheet(disc(0, far * high * LEAN, s * Math.sqrt(1 - far * far), CORNERS[what]), { y: h * high, t: (h - from) * high, bevel: .006, top: tone[i], print, ink }); });
    p.pen(around(o, s * 1.01, high * 1.01)(CORNERS[what] + 12), [pen, 1.15, o.top ? 1.4 : 0], true); taken.push([o.x, o.y, o.z, s]); if (!o.open) return;
    const z = end * WRITTEN, use = { y: end + .02, t: .008, bevel: 0, top: pen, print: INK, ink: o.top ? 1 : WET };
    if (what === 'Cl' || what === 'Na') w.far.at(o.x, o.y, o.z).sheet({ outer: (what === 'Cl' ? bar(s * .36, s * .075) : cross(s * .46, s * .12)).map(([a, b]) => [a, b + z]), holes: [] }, { ...use, t: .016 });
    const [text, sign] = SYMBOL[what], tall = s * { Cl: .74, Na: .88, O: .8, H: .72 }[what], from = -(long(text, tall) + long(sign, tall * .72)) / 2;
    w.near.at(o.x + u, o.y, o.z + v).sheet(shapes([...letters(text, from, z + tall * .32, tall), ...letters(sign, from + long(text, tall), z + tall * .02, tall * .72)]), use);
  };
  /* A water: an oxygen on two hydrogens. What is written on these stands where the oxygen does not cover them. */
  const water = (p, w, o) => { const use = { top: true, open: true }, out = hydrogens(L, o, 1.6); ball(p, w, { ...use, ...o, what: 'O', y: o.y + .05 }); hydrogens(L, o).forEach((h, i) => ball(p, w, { ...use, ...h, what: 'H', aside: [out[i].x - h.x, out[i].z - h.z] })); };

  /* The crystal. Between its layers lies a dark sheet, so that one does not see through the gaps. And in it stands a block that is never drawn: it only keeps the light from falling through them. */
  {
    const ions = crystal(L), core = pile(), block = pile(), { block: [n, rows, layers], step, corner: [x, z] } = L, dark = 0x2f6d66, a = x, b = x + (n - 1) * step, c = z - (rows - 1) * step, d = z, grid = Array.from({ length: n * rows }, (_, k) => [a + k % n * step, d - Math.floor(k / n) * step]);
    const beside = (u, v, a, b, c, d) => Math.max(a - u, u - b, c - v, v - d), box = (by, notch) => (u, v) => Math.min(beside(u, v, a + by, b - by, c + by, d - notch), beside(u, v, a + by, b - notch, c + by, d - by)), balls = (open) => (u, v) => Math.min(box(0, open ? step : 0)(u, v), ...grid.filter((p, k) => !open || k !== n - 1).map(([p, q]) => hyp(u - p, v - q) - step * .6));
    const fill = (p, f, y, t) => p.sheet(cut(field(f, [a - .5, c - .5, b + .5, d + .5], .06)), { y, t, bevel: 0, top: dark, side: dark, print: dark, ink: WET }), under = (l) => ion(L, [l, 0, 0]).y - step * .3;
    for (let l = 1; l < layers; l++) { const open = l === layers - 1; fill(core, box(step * .25, step * (open ? 1.2 : .25)), under(l), step * .2); fill(block, balls(open), under(l), under(l) - (open ? under(l - 1) : FLOOR)); } yield thing('crystal', block, { upto: 0 });
    yield thing('crystal', core); for (const [part, what] of [['chloride', 'Cl'], ['sodium', 'Na']]) { const p = pile(), w = words(); for (const o of ions) if (o.what === what) ball(p, w, o); yield* written(part, p, w); }
  }
  /* At its corner the ion that water is taking out of it, and what still pulls it back. */
  {
    const p = pile(), w = words(), hold = pile(), o = corner(L), from = [o.x, o.y, o.z]; ball(p, w, o); for (const one of o.waters) water(p, w, one);
    for (const [a, b, c] of [[-1, 0, 0], [0, 0, -1], [0, -1, 0]]) { const to = [o.home.x + a * L.step, o.home.y + b * L.step, o.home.z + c * L.step], long = hyp(...to.map((v, i) => v - from[i])), at = (d) => from.map((v, i) => v + (to[i] - v) * d / long); for (let d = size.Cl * .8; d < long - size.Na * .8; d += .075) hold.rod([at(d), at(d + .04)], .013, { top: INK }); }
    yield* written('corner', p, w); yield thing('hold', hold, { from: NEAR, bare: true });
  }
  /* The ions that float, and a water alone. */
  { const p = pile(), w = words(); for (const o of shells(L)) { ball(p, w, o); for (const one of o.waters) water(p, w, one); } yield* written('shell', p, w); }
  { const p = pile(), w = words(); water(p, w, alone(L)); yield* written('water', p, w); }

  /* The rest of the water lies pale on the ground where the light reaches it, each at least 280 picometres from the next, as in real water. */
  {
    const wide = 230 * pm, ends = hydrogens(L, { x: 0, y: 0, z: 0, way: 0 }), body = cut(field((x, z) => Math.min(hyp(x, z) - size.O, ...ends.map((h) => hyp(x - h.x, z - h.z) - size.H)), [-wide, -wide, wide, wide], .023));
    const one = pile(), list = [], { half, foot } = L.glass, use = { bevel: .008, side: 0xb9d6f2, lip: 0x9cc4ec, print: 0xcfe2f6, ink: WET }; one.sheet(body, { ...use, y: .012, t: .02, top: P.idle[1] }).sheet(disc(0, 0, size.O * .97, 28), { ...use, y: .03, t: .018, top: P.idle[0] });
    for (let i = 0; i < 9000; i++) { const x = (rnd() * 2 - 1) * half, z = L.water + rnd() * (foot - L.water); if (wall(x, z) < -.5 && deep(x, z) > .5 && taken.every(([a, b, c, r]) => [0, .22, .44].every((s) => hyp(a + (b - FLOOR) * s - x, c + (b - FLOOR) * s * .82 - z) > r + size.O)) && list.every(({ p }) => hyp(p.x - x, p.z - z) > 280 * pm)) list.push({ p: V(x, FLOOR, z), turn: rnd() * TAU }); }
    yield { part: 'idle', bare: true, ...crowd(one, list) };
  }
}
