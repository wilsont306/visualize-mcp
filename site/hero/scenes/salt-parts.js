// Cuts a salt crystal in a glass of water out of sheets. Runs in the worker; the plan says where everything lies.
import { T, TAU, V, Pile, clamp, crowd, cut, disc, field, hyp, mix, random, steps, tint } from '../sheets.js';
import { BOND, FLOOR, HALF, LEDGES, RADIUS, alone, corner, crystal, holding, inside, plan, shells, spare, surface, unit } from '../plans/salt.js';

// Coral is plus and green to blue is minus, in the ions as in the ends of water: the two pull at each other. Of each: [low, high], the colour of its lines, that on a flat page in colours, and how black it is on one without.
const INK = 0x1f2f57, PLUS = 0x7a2323, P = {
  Cl: [[0x23796d, 0x8fd4c4], 0x0f4744, 0x8accbc, .12], Na: [[0xb23d34, 0xee8b78], PLUS, 0xf7a994, .36], O: [[0x3d93ab, 0xa3dae6], 0x14505e, 0x9ad4e0, .05], H: [[0xf0b8a6, 0xfdebe2], PLUS, 0xfce3d9, 0],
  water: [0x93c0ea, 0xeef8fd], waterInk: 0x2f62a8, idle: [0xb6d6f2, 0xe0f0fb], glassInk: 0x5d77a8,
};
// A ball is a pile of discs that lean a little to the reader, so that what is written on it stands in its middle: how high they lie, 1 being its top; how many corners they have; how flat it is.
const DISCS = { Cl: [-.45, 0, .20, .40, .62, .82], Na: [-.45, 0, .22, .42, .64, .84], O: [0, .22, .42, .72] }, CORNERS = { Cl: 44, Na: 32, O: 32 }, FLAT = .7, LEAN = .4;

// Writing, in strokes of a pen: letters one high, around their middle.
const bow = (x, z, r, from, to) => Array.from({ length: 21 }, (_, i) => { const t = (from + (to - from) * i / 20) * TAU; return [x + Math.cos(t) * r, z + Math.sin(t) * r]; }), minus = (x) => [[x, -.42], [x + .36, -.42]], plus = (x) => [minus(x), [[x + .18, -.60], [x + .18, -.24]]];
const delta = new T.CatmullRomCurve3([[.04, -.4], [-.12, -.5], [-.29, -.4], [-.22, -.2], [-.04, -.02], [.04, .2], [-.16, .46], [-.37, .22], [-.18, -.03], [-.04, -.02]].map(([x, z]) => V(x, 0, z))).getPoints(26).map((v) => [v.x, v.z]);
const WORDS = { Cl: [bow(-.38, 0, .5, .13, .87), [[.28, -.55], [.28, .5]], minus(.5)], Na: [[[-1, .5], [-1, -.5], [-.35, .5], [-.35, -.5]], bow(.18, .17, .32, 0, 1), [[.5, -.17], [.5, .5]], ...plus(.66)], O: [delta, minus(.18)], H: [delta, ...plus(.18)] };
const bar = (q, w) => [[-q, -w], [q, -w], [q, w], [-q, w]], cross = (q, w) => [[-w, -q], [w, -q], [w, -w], [q, -w], [q, w], [w, w], [w, q], [-w, q], [-w, w], [-q, w], [-q, -w], [-w, -w]];
const WET = .035, NEAR = 90;            // how black water is on the flat page; from so many pixels to a unit on, one is near

export function* parts(phone) {
  const L = plan(phone), pm = unit(L), pile = () => new Pile(), rnd = random(7), size = Object.fromEntries(Object.entries(RADIUS).map(([what, r]) => [what, r * pm]));
  const thing = (part, p, use) => ({ part, ...p.arrays, ...use }), taken = [], wall = inside(L), top = surface(L), deep = (x, z) => z - top(x);   // `taken`: [x, y, z, how wide] of what already lies there; `deep`: how far below the surface of the water
  const words = () => ({ far: pile(), near: pile() }), written = (part, p, { far, near }) => [thing(part, p), thing(part, far, { upto: NEAR }), thing(part, near, { from: NEAR })].filter(({ sheets, pens }) => sheets || pens);   // a part with what is written on it

  /* The glass, cut open: a rim of the page's white. The water in it goes down in steps, from its surface and from the sides; at the foot, towards the reader, the wall is steep. */
  {
    const { half, top: brim, foot, thick } = L.glass, glass = pile(), pool = pile(), f = field(wall, [-half - .7, brim - .2, half + .7, foot + .5], .045), tone = steps(P.water[1], P.water[0], LEDGES.length + 1);
    const band = (from, to, end) => cut(f.map((v, x, z) => Math.max(Math.abs(v - (from + to) / 2) - (to - from) / 2, brim + end - z))).map(({ outer, holes }) => ({ outer: spare(outer), holes: holes.map(spare) }));
    glass.sheet(band(0, thick, 0), { y: .10, t: .12, top: 0xf7fafd, side: 0xc9dbea, print: 0xe9f1f8, pen: [INK, 1.5, 1.6] }).sheet(band(.055, thick - .055, .05), { y: .14, t: .04, top: 0xffffff, side: 0xd3e3ef, print: 0xf4f8fc, pen: [P.glassInk, .5, 0] });
    const wet = f.map((v, x, z) => Math.max(v - .03, -deep(x, z))), far = (x, z) => Math.min(half - Math.abs(x), deep(x, z), (foot - z) * 4) + .03 * Math.sin(x * 1.7 + z) * Math.cos(z * 1.9), between = (from, to) => cut(wet.map((v, x, z) => { const d = far(x, z); return Math.max(v, from - d, d - to); }));
    pool.sheet(between(-9, .3), { y: -.01, t: .1, bevel: .012, top: tone[0], side: 0xffffff, print: 0xdcebf7, ink: WET }).pen(Array.from({ length: 90 }, (_, i) => { const x = (i / 89 * 2 - 1) * (half + .02); return [x, 0, top(x)]; }), [P.waterInk, 1.3]);
    LEDGES.forEach(([d, y], i) => pool.sheet(between(d, (LEDGES[i + 1]?.[0] ?? .43) + .12), { y, t: .22, bevel: .012, top: tone[i], side: tint(tone[i], 0xffffff, .5), print: 0xdcebf7, ink: WET })); pool.sheet(between(.3, 99), { y: FLOOR, t: .03, top: tone.at(-1), print: 0xdcebf7, ink: WET });
    yield thing('glass', glass); yield thing('pool', pool);
  }

  /* An ion. From far it only has its sign, from near its symbol. */
  const discs = (what) => DISCS[what].map((h) => ({ y: h * size[what] * FLAT, lean: Math.max(0, h) * size[what] * FLAT * LEAN, r: size[what] * Math.sqrt(1 - Math.max(0, h) ** 2) * (h < 0 ? .86 : 1) }));
  const write = (p, what, { x, y, z }, tall, ink, weight) => { p.at(x, y, z, 0, tall); for (const l of WORDS[what]) p.pen(l.map(([a, b]) => [a, 0, b]), [ink, weight, 0]); };
  // The line around a ball runs where the reader sees it end: in front along the foot of its widest disc, `foot` high, and at the back along the edge of the next one.
  const around = (p, what, [low, high], foot, pen, y0 = 0) => p.pen(Array.from({ length: CORNERS[what] }, (_, i) => { const t = i / CORNERS[what] * TAU, s = Math.sin(t), { y, lean, r } = s < -.37 ? high : low; return [Math.cos(t) * r, y0 + mix(y, foot, clamp(s * 4 + .5)), lean + s * r]; }), pen, true);
  const ball = (p, w, o) => {
    const { what } = o, a = size[what], [[low, high], pen, print, ink] = P[what], list = discs(what), tone = steps(low, high, list.length), end = list.at(-1); p.at(o.x, o.y, o.z);
    list.forEach(({ y, lean, r }, i) => p.sheet(disc(0, lean, r, CORNERS[what]), { y, t: y - (list[i - 1]?.y ?? -.55 * a), bevel: .006, top: tone[i], print, ink, pen: i ? [pen, .45, 0] : null })); around(p, what, list.slice(1), list[0].y, [pen, 1.15, 1.4]); taken.push([o.x, o.y, o.z, a]);
    if (o.top === false) return; const line = what === 'Cl' ? bar(a * .36, a * .075) : cross(a * .46, a * .12); w.far.at(o.x, o.y, o.z).sheet({ outer: line.map(([x, z]) => [x, z + end.lean]), holes: [] }, { y: end.y + .014, t: .016, bevel: 0, top: pen, print: INK, ink: 1 });
    write(w.near, what, { x: o.x, y: o.y + end.y + .01, z: o.z + end.lean }, a * (what === 'Cl' ? .42 : .46), pen, 3);
  };
  /* A water: an oxygen and two hydrogens that point along `way`. From near its ends say which is a little plus and which a little minus. */
  const arms = [-1, 1].map((s) => [Math.cos(s * HALF) * BOND * pm, Math.sin(s * HALF) * BOND * pm]), wide = (RADIUS.O + BOND) * pm, body = cut(field((x, z) => Math.min(hyp(x, z) - size.O, ...arms.map(([u, w]) => hyp(x - u, z - w) - size.H)), [-wide, -wide, wide, wide], .023));
  const water = (p, { near }, { x, y, z, way }) => {
    const [[low, high], pen, print, ink] = P.O, list = discs('O'), tone = steps(low, high, list.length), end = list.at(-1); p.at(x, y, z, way).sheet(body, { y: 0, t: .09, bevel: .008, top: P.H[0][1], side: P.H[0][0], print: P.H[2], ink: P.H[3], pen: [pen, 1.05, 1.2] });
    for (const [u, w] of arms) p.sheet(disc(u, w, size.H * .72, 18), { y: .035, t: .035, bevel: .008, top: 0xfff6f0, side: P.H[0][0], print: P.H[2], ink: P.H[3], pen: [PLUS, .35, 0] });
    p.at(x, y, z); list.forEach(({ y, lean, r }, i) => p.sheet(disc(0, lean, r, CORNERS.O), { y: .04 + y, t: i ? y - list[i - 1].y : .05, bevel: .006, top: tone[i], print, ink, pen: i ? [pen, .45, 0] : null })); around(p, 'O', [list[1], list[1]], 0, [pen, 1, 1.2], .04); taken.push([x, y, z, size.O]);
    write(near, 'O', { x, y: y + .05 + end.y, z: z + end.lean }, size.O * .62, pen, 1.7); for (const s of [-1, 1]) write(near, 'H', { x: x + Math.cos(way + s * HALF) * size.O * 1.25, y: y + .045, z: z + Math.sin(way + s * HALF) * size.O * 1.25 }, size.H * .47, PLUS, 1.6);
  };

  /* The crystal; at its corner the ion that water is taking out of it, and what still pulls it back. */
  const ions = crystal(L); for (const [part, what] of [['chloride', 'Cl'], ['sodium', 'Na']]) { const p = pile(), w = words(); for (const o of ions) if (o.what === what) ball(p, w, o); yield* written(part, p, w); }
  {
    const p = pile(), w = words(), hold = pile(), o = corner(L), from = [o.x, o.y, o.z]; ball(p, w, o); for (const one of o.waters) water(p, w, one);
    for (const [a, b, c] of [[-1, 0, 0], [0, 0, 1], [0, -1, 0]]) { const to = [o.home.x + a * L.step, o.home.y + b * L.step, o.home.z + c * L.step], long = hyp(...to.map((v, i) => v - from[i])), at = (d) => from.map((v, i) => v + (to[i] - v) * d / long); for (let d = size.Cl * .8; d < long - size.Na * .8; d += .075) hold.rod([at(d), at(d + .04)], .013, { top: INK }); }
    yield* written('corner', p, w); yield thing('hold', hold, { from: NEAR });
  }
  /* The ions that float, and water at work along the open sides of the crystal. */
  { const p = pile(), w = words(); for (const o of shells(L)) { ball(p, w, o); for (const one of o.waters) water(p, w, one); } yield* written('shell', p, w); }
  {
    const p = pile(), w = words(), room = ({ x, y, z }) => taken.every(([a, b, c, r]) => hyp(a - x, b - y, c - z) > (r + size.O) * .93); water(p, w, alone(L));
    for (const o of ions) for (const [k, [a, b]] of o.open.entries()) { const [l, j] = o.cell; if (!l || a < 0 || b > 0 || (a ? l === 1 && j % 2 : l === 1 && j)) continue; const one = holding(L, o, Math.atan2(b, a), k, -.05); if (room(one)) water(p, w, one); }
    yield* written('water', p, w);
  }

  /* The rest of the water lies pale on the ground, each at least 280 picometres from the next, as in real water. */
  {
    const one = pile(), list = [], { half, foot } = L.glass; one.sheet(body, { y: .05, t: .07, bevel: .014, top: P.idle[1], side: 0xe3ebf6, lip: 0x86a8d2, print: 0xe4eef8, ink: WET }).sheet(disc(0, 0, size.O * .97, 28), { y: .09, t: .04, bevel: .014, top: P.idle[0], side: 0xe3ebf6, lip: 0x86a8d2, print: 0xdce8f5, ink: WET });
    for (let i = 0; i < 9000; i++) { const x = (rnd() * 2 - 1) * half, z = L.water + rnd() * (foot - L.water); if (wall(x, z) < -.55 && deep(x, z) > .55 && taken.every(([a, b, c, r]) => hyp(a - x, c - z) > (b < -.4 ? r + size.O : size.O * .8)) && list.every(({ p }) => hyp(p.x - x, p.z - z) > 280 * pm)) list.push({ p: V(x, FLOOR, z), turn: rnd() * TAU }); }
    yield { part: 'idle', ...crowd(one, list) };
  }
}
