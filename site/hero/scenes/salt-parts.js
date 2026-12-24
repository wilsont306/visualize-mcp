// Cuts a salt crystal in a beaker of water out of sheets. Runs in the worker; the plan says where everything lies.
import { TAU, V, Pile, clamp, crowd, cut, disc, field, hyp, lift, random, reader, ringed, steps } from '../sheets.js';
import { letters, long, shapes } from '../letters.js';
import { FLAT, FLOOR, ONE, OVER, RADIUS, corner, crystal, hydrogens, inside, ion, leaving, plan, shells, spare, strip, surface, unit, waters } from '../plans/salt.js';

// Coral is plus, green and blue are minus, in the ions as in the ends of water: the two pull at each other. Of each: [low, high], the colour of its lines, that on a flat page in colours, and how black it is on one without.
const INK = 0x1f2f57, PLUS = 0x7a2323, P = {
  Cl: [[0x23796d, 0x8fd4c4], 0x0f4744, 0x8accbc, .12], Na: [[0xb23d34, 0xee8b78], PLUS, 0xf7a994, .36], O: [[0x4a78cf, 0xb4cdf8], 0x24407e, 0xa9c4f2, .22], H: [[0xe58f79, 0xfddccf], PLUS, 0xf9c9ba, .004],
  water: [0x93c0ea, 0xeef8fd], waterInk: 0x2f62a8, idle: [0xa3c9ee, 0xb3d3f2], glassInk: 0x5d77a8,
};
const WET = .035;                       // how black water is on the flat page. What lies deeper than the figure in a book shows is printed like water, so that one does not see it there
const NEAR = 90;                        // from so many pixels to a unit on, one is near
// A ball is a pile of discs: between which heights they lie, 1 being its top, and how many corners they have. It leans a little to the reader, and what is written on it a little more, so that it stands in its middle.
const DISCS = { Cl: [-.80, -.56, -.34, -.12, .12, .36, .60, .82], Na: [-.80, -.52, -.16, .16, .40, .62, .84], O: [-.50, -.32, -.12, .12, .38, .62, .84], H: [-.65, -.40, -.14, .14, .38, .58] }, CORNERS = { Cl: 44, Na: 32, O: 34, H: 24 }, LEAN = .2, WRITTEN = .42;
const bar = (q, w) => [[-q, -w], [q, -w], [q, w], [-q, w]], cross = (q, w) => [[-w, -q], [w, -q], [w, -w], [q, -w], [q, w], [w, w], [w, q], [-w, q], [-w, w], [-q, w], [-q, -w], [-w, -w]];
const SYMBOL = { Cl: ['Cl', '−'], Na: ['Na', '+'], O: ['δ', '−'], H: ['δ', '+'] };

export function* parts(phone) {
  const L = plan(phone), pm = unit(L), eye = reader(L.eye), pile = () => new Pile(), rnd = random(7), size = Object.fromEntries(Object.entries(RADIUS).map(([what, r]) => [what, r * pm]));
  const thing = (part, p, use) => ({ part, ...p.arrays, ...use }), taken = [], wall = inside(L), top = surface(L), deep = (x, z) => z - top(x);   // `taken`: [x, y, z, how wide] of what already lies there; `deep`: how far below the surface of the water
  // What can move in the story: the player `salt`, whose things have the numbers of `ONE`. Each ball is cut around [0, 0, 0], and says itself where it is; the rest of the crystal, and what belongs to it, is cut where it stands.
  const salt = (part, p, use) => thing(part, p, { player: 'salt', ...use }), words = () => ({ far: pile(), near: pile() }), shade = pile();   // `words`: what is written on a part; `shade`: plain balls that are never seen, but throw the shadows
  const written = (part, p, { far, near }) => [salt(part, p, { bare: true }), salt(part, far, { upto: NEAR, bare: true }), salt(part, near, { from: NEAR, bare: true })].filter(({ sheets, pens }) => sheets || pens);

  /* The beaker, cut open: a rim of the page's white, and its back, which one only sees when the water in front of it has dried. The marks at the right, to measure by, lie deep enough for all that floats to hide them. The water is as deep as the picture goes; it is the player `pool`, for the story lets it go down. */
  {
    const { half, top: brim, foot, thick, flare } = L.glass, glass = pile(), pool = pile(), f = field(wall, [-half - .7, brim - .2, half + .7, foot + .5], .045), [low, high] = P.water, tone = steps(high, low, 4), print = 0xdcebf7, { to } = lift(L.eye);
    const band = (from, to, end) => cut(f.map((v, x, z) => Math.max(Math.abs(v - (from + to) / 2) - (to - from) / 2, brim + end - z))).map(({ outer, holes }) => ({ outer: spare(outer), holes: holes.map(spare) }));
    glass.sheet(band(0, thick, 0), { y: .10, t: .12, top: 0xf7fafd, side: 0xc9dbea, print: 0xe9f1f8, pen: [INK, 1.5, 1.6] }).sheet(band(.045, thick - .045, .05), { y: .14, t: .04, top: 0xffffff, side: 0xd3e3ef, print: 0xf4f8fc, pen: [P.glassInk, .5, 0] });
    const lie = f.map((v, x, z) => Math.max(v - .03, -deep(x, z))), far = (x, z) => Math.min(-wall(x, z), deep(x, z)), between = (from, to) => cut(lie.map((v, x, z) => { const d = far(x, z); return Math.max(v, from - d, d - to); }));
    glass.sheet(cut(lie), { y: FLOOR - .05, t: .03, top: 0xf4f8fc, print: 0xf4f8fc, ink: 0 });
    pool.sheet(between(-9, .09), { y: -.01, t: .1, bevel: .012, top: tone[0], side: 0xffffff, print, ink: WET }).one(1).pen(Array.from({ length: 90 }, (_, i) => { const x = (i / 89 * 2 - 1) * (half + flare + .02); return [x, 0, top(x)]; }), [P.waterInk, 1.3]);
    pool.one(0).sheet(between(.05, .2), { y: -.45, t: .42, bevel: .012, top: tone[1], side: tone[0], print, ink: WET }).sheet(between(.1, 99), { y: FLOOR, t: .03, top: tone[3], print, ink: WET });
    for (let i = 0, z = foot - .75; z > L.water + .3; z -= .46, i++) { const x = half + flare * (foot - z) / (foot - brim) - .1; glass.pen([to(x - (i % 2 ? .15 : .26), z, -.3), to(x, z, -.3)], [P.glassInk, 1.1, 1]); }
    yield thing('glass', glass); yield thing('pool', pool, { player: 'pool', bare: true });
  }

  /* A ball. The line around it runs where the reader sees it end. From far an ion only has its sign, from near all balls have their symbols. */
  const around = ({ x, y, z }, r, high) => {
    const [a, b, c] = [eye[0] - x, eye[1] - y, eye[2] - z], m = V(a / r, b / high, (c - LEAN * b) / r).normalize(), u = V(0, 1).cross(m).normalize(), v = u.clone().cross(m);
    return (n) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, p = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); return [p.x * r, p.y * high, p.z * r + LEAN * p.y * high]; });
  };
  const round = (what) => { const [foot, ...list] = DISCS[what], wide = list.map((h, i) => Math.sqrt(1 - Math.max(Math.abs(h), Math.abs(list[i - 1] ?? foot)) ** 2)); return { foot, list, wide, s: size[what], high: size[what] * FLAT }; };
  // a plain ball in the place of one that is seen, for its shadow
  const plain = (one, what, at, lean = LEAN) => { const { foot, list, wide, s, high } = round(what), rings = [[foot, 0], ...list.map((h, i) => [h, Math.min(wide[i], wide[i + 1] ?? 0)])].flatMap((ring, i) => (list[i - 1] < 0 && list[i] > 0 ? [ring, [0, 1]] : [ring])); shade.one(one).at(...at).rod(rings.map(([h]) => [0, h * high, h * high * lean]), (t) => rings[Math.round(t * (rings.length - 1))][1] * s, { top: P[what][0][0], sides: 18 }); };
  // `one`: its number, `sign`: that of what is written on it; `moves`: it goes its own way, so it is cut around [0, 0, 0]
  const ball = (p, w, o) => {
    const { what, one, sign = one, moves } = o, { foot, list, wide, s, high } = round(what), [[low, light], pen, print, black] = P[what], ink = o.top ? black : WET, tone = steps(low, light, list.length), end = list.at(-1) * high, at = moves ? [0, 0, 0] : [o.x, o.y, o.z], on = sign === ONE.crystal ? at : [0, 0, 0];
    p.one(one).at(...at); list.forEach((h, i) => { const from = list[i - 1] ?? foot, far = Math.abs(h) > Math.abs(from) ? h : from; p.sheet(disc(0, far * high * LEAN, s * wide[i], CORNERS[what]), { y: h * high, t: (h - from) * high, bevel: .006, top: tone[i], print, ink }); });
    p.pen(around(o, s * 1.01, high * 1.01)(CORNERS[what] + 12), [pen, 1.15, o.top ? 1.4 : 0], true); taken.push([o.x, o.y, o.z, s]); if (what === 'Cl' || what === 'Na') plain(one, what, at); if (!o.open && !o.below) return;
    const z = end * WRITTEN, use = { y: end + .02, t: .008, bevel: 0, top: pen, print: INK, ink: o.top ? 1 : WET };
    if (what === 'Cl' || what === 'Na') w.far.one(sign).at(...on).sheet({ outer: (what === 'Cl' ? bar(s * .36, s * .075) : cross(s * .46, s * .12)).map(([a, b]) => [a, b + z]), holes: [] }, { ...use, t: .016 });
    const [text, charge] = SYMBOL[what], tall = s * { Cl: .74, Na: .88, O: .8, H: .64 }[what], from = -(long(text, tall) + long(charge, tall * .72)) / 2;
    w.near.one(sign).at(...on).sheet(shapes([...letters(text, from, z + tall * .32, tall), ...letters(charge, from + long(text, tall), z + tall * .02, tall * .72)]), use);
  };
  /* A water: an oxygen on two hydrogens. What is written on these stands where the oxygen does not cover them. Its shadow is that of all three, and turns with it. */
  const water = (p, w, o, i) => {
    const use = { top: true, open: true, moves: true }, one = ONE.water(i); [{ ...o, what: 'O', y: o.y + OVER }, ...hydrogens(L, o).map((h) => ({ ...h, what: 'H' }))].forEach((b, i) => ball(p, w, { ...use, ...b, one: one + i, sign: one + 3 + i }));
    plain(ONE.shade(i), 'O', [0, 0, 0], 0); for (const h of hydrogens(L, { x: 0, y: -OVER, z: 0, way: 0 })) plain(ONE.shade(i), 'H', [h.x, h.y, h.z], 0);
  };

  /* The crystal. Between its layers lies a dark sheet, so that one does not see through the gaps. And in it stands a block that is never drawn: it only keeps the light from falling through them. */
  {
    const ions = crystal(L), core = pile(), block = pile(), { block: [n, rows, layers], step, corner: [x, z] } = L, dark = 0x2f6d66, a = x, b = x + (n - 1) * step, c = z - (rows - 1) * step, d = z, gone = leaving(L), by = step * .25, under = (l) => ion(L, [l, 0, 0]).y - step * .3;
    const beside = (u, v, a, b, c, d) => Math.max(a - u, u - b, c - v, v - d), at = ([, j, i]) => [a + i * step, d - (rows - 1 - j) * step], cell = (p, q, by = 0) => [p - step - by, p - by, q - step - by, q - by], reach = [a - .5, c - .5, b + .5, d + .5];
    const fill = (p, f, y, t) => p.sheet(cut(field(f, reach, .06)), { y, t, bevel: 0, top: dark, side: dark, print: dark, ink: WET }), box = (by, holes) => (u, v) => holes.reduce((s, h) => Math.max(s, -beside(u, v, ...h)), beside(u, v, a + by, b - by, c + by, d - by));
    for (let l = 1; l < layers; l++) {
      const here = gone.flatMap((o, q) => (o[0] === l ? [[q, at(o)]] : [])), stay = Array.from({ length: n * rows }, (_, k) => [a + k % n * step, d - Math.floor(k / n) * step]).filter(([p, r]) => !here.some(([, [u, v]]) => hyp(u - p, v - r) < .01)), low = under(l) - (l === layers - 1 ? under(l - 1) : FLOOR);
      fill(core.one(ONE.crystal), box(by, here.map(([, [p, r]]) => cell(p, r, by))), under(l), step * .2); const whole = box(0, here.map(([, [p, r]]) => cell(p, r))); fill(block.one(ONE.crystal), (u, v) => Math.min(whole(u, v), ...stay.map(([p, r]) => hyp(u - p, v - r) - step * .6)), under(l), low);
      for (const [q, [p, r]] of here) if (q) { const [e, f, g, h] = cell(p, r, by); core.one(ONE.dark(q)).sheet({ outer: [[e, g], [f, g], [f, h], [e, h]], holes: [] }, { y: under(l), t: step * .2, bevel: 0, top: dark, side: dark, print: dark, ink: WET }); fill(block.one(ONE.dark(q)), (u, v) => Math.min(hyp(u - p, v - r) - step * .6, beside(u, v, ...cell(p, r))), under(l), low); }
    }
    yield salt('crystal', block, { upto: 0 }); yield salt('crystal', core);
    for (const [part, what] of [['chloride', 'Cl'], ['sodium', 'Na']]) { const p = pile(), w = words(); for (const o of ions) if (o.what === what) ball(p, w, { ...o, moves: o.one !== ONE.crystal, sign: o.below ?? o.one }); yield* written(part, p, w); }
  }
  /* At its corner the ion that water is taking out of it, and what still pulls it back. Then the ions that float, a water alone, and the waters that only come in the story. */
  {
    const all = waters(L), out = corner(L), floats = shells(L), { length: held } = out.waters, rest = held + floats.length * 6, few = (part, ions, from, upto) => { const p = pile(), w = words(); for (const o of ions) ball(p, w, { ...o, moves: true }); for (let i = from; i < upto; i++) water(p, w, all[i], i); return written(part, p, w); };
    const hold = pile().one(ONE.hold), from = [out.x, out.y, out.z];
    // Dashes from it to the ball beside it, to the one behind it, and to the side that one sees of the one below it, past what is written there; `less`: how many radii of that ball they end before its middle.
    for (const [a, b, c, less] of [[-1, 0, 0, .8], [0, 0, -1, .8], [.25, -.87, .17, 0]]) { const to = [out.home.x + a * L.step, out.home.y + b * L.step, out.home.z + c * L.step], long = hyp(...to.map((v, i) => v - from[i])), at = (d) => from.map((v, i) => v + (to[i] - v) * d / long); for (let d = size.Cl * .8; d + .04 < long - size.Na * less; d += .075) hold.rod([at(d), at(d + .04)], .013, { top: INK }); }
    yield* few('corner', [{ ...out, one: ONE.ion(0) }], 0, held); yield salt('hold', hold, { from: NEAR, bare: true }); yield* few('shell', floats.map((o, i) => ({ ...o, one: ONE.floats(i) })), held, rest); yield* few('water', [], rest, rest + 1);
    const { length } = taken; yield* few('story', [], rest + 1, all.length); taken.length = length; yield salt('crystal', shade, { upto: 0 });
  }

  /* What only the story has: yellow dots where something holds, a ring around the ion that it is about, and the water that splashes when the crystal falls in. */
  {
    const many = (player, p, n) => ({ part: 'story', player, bare: true, ...crowd(p, Array(n).fill({ p: V(), size: 0 })) }), use = { top: 0xffd23f, side: 0xe5a51e, bevel: .1 }, drop = pile();
    yield many('dot', pile().sheet(disc(0, 0, 1, 12), { ...use, y: .7, t: 1.3, bevel: .3, pen: [0x5a3d08, .9] }), 40); yield many('ring', pile().sheet(ringed(0, 0, 1, .86, 64), { ...use, y: .05, t: .1, bevel: .03, pen: [0x5a3d08, .9] }), 5);
    const wet = { bevel: .012, top: P.idle[1], side: 0xb9d6f2, lip: 0x9cc4ec }, wave = pile();
    [-.6, 0, .55].forEach((h, i) => drop.sheet(disc(0, 0, Math.sqrt(1 - h * h), 14), { ...wet, y: h + .4, t: .5, bevel: .05, top: P.idle[+(i < 2)] })); yield many('drop', drop.pen(disc(0, 0, 1, 24).outer.map(([x, z]) => [x, .3, z]), [P.waterInk, .9], true), 16);
    // the water that goes up beside the crystal, in three tongues: from where, by way of where, to where, and how wide each is there
    const tongues = [[[.08, .1], [.10, -.60], [.36, -.98], .20, .05], [[.44, .1], [.52, -.42], [.90, -.68], .17, .045], [[.80, .1], [.96, -.22], [1.30, -.34], .14, .04]].flatMap(([a, b, c, from, to]) => Array.from({ length: 15 }, (_, i) => { const u = i / 14, v = 1 - u; return [a[0] * v * v + b[0] * 2 * u * v + c[0] * u * u, a[1] * v * v + b[1] * 2 * u * v + c[1] * u * u, from + (to - from) * u]; }));
    const up = cut(field((x, z) => { let near = Math.abs(x - .5) < .62 ? -z : 9; for (const [a, b, r] of tongues) { const d = hyp(x - a, z - b) - r, h = clamp(.5 + (near - d) / .24); near = near + (d - near) * h - .12 * h * (1 - h); } return Math.max(near, z - .04); }, [-.4, -1.2, 1.6, .2], .03));
    [0, 1].forEach((i) => wave.one(i).sheet(up, { ...wet, y: 0, t: .05, pen: [P.waterInk, 1.2] })); yield { part: 'story', player: 'splash', bare: true, ...wave.arrays };
  }

  /* The rest of the water lies pale on the ground where the light reaches it, each at least 280 picometres from the next, as in real water. */
  {
    const wide = 230 * pm, ends = hydrogens(L, { x: 0, y: 0, z: 0, way: 0 }), body = cut(field((x, z) => Math.min(hyp(x, z) - size.O, ...ends.map((h) => hyp(x - h.x, z - h.z) - size.H)), [-wide, -wide, wide, wide], .023));
    const all = pile(), list = [], { half, foot } = L.glass, use = { bevel: .008, side: 0xb9d6f2, lip: 0x9cc4ec, print: 0xcfe2f6, ink: WET };
    for (let i = 0; i < 9000; i++) { const x = (rnd() * 2 - 1) * half, z = L.water + rnd() * (foot - L.water); if (wall(x, z) < -.5 && deep(x, z) > .5 && taken.every(([a, b, c, r]) => [0, .22, .44].every((s) => hyp(a + (b - FLOOR) * s - x, c + (b - FLOOR) * s * .82 - z) > r + size.O)) && list.every(([a, c]) => hyp(a - x, c - z) > 280 * pm)) list.push([x, z]); }
    for (const [x, z] of list) all.one(2 + strip(L, z)).at(x, FLOOR, z, rnd() * TAU).sheet(body, { ...use, y: .012, t: .02, top: P.idle[1] }).sheet(disc(0, 0, size.O * .97, 28), { ...use, y: .03, t: .018, top: P.idle[0] });
    yield thing('idle', all, { player: 'pool', bare: true });
  }
}
