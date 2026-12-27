// Cuts an SN2 reaction out of sheets: the hill of energy, on it the molecules in their three moments, and for the story one more, whose atoms go their own ways. Runs in the worker; the plan says where everything is.
import { FAR, TAU, V, Pile, crowd, cut, disc, field, hyp, reader, steps } from '../sheets.js';
import { letters, long, shapes } from '../letters.js';
import { ARROW, ATOMS, BADGE, CHARGES, FLAT, HALFWAY, HEAD, LOWER, POINTS, RADIUS, SHEETS, TILT, WRITTEN, arrows, aside, block, bond, charge, discs, edge, flank, formula, free, hoop, kept, moments, pair, plan, rim, seen, under } from '../plans/sn2.js';

// Each kind of atom has its colour wherever it is: [low, high], the colour of its lines, and its colour in print. Blue is what comes, coral what goes, and violet the two groups that stay with the carbon.
const INK = 0x1f2f57, WHITE = [[0xb9c3da, 0xffffff], 0x4c5a80, 0xf4f6fb], P = {
  C: [[0x27325a, 0x7685b4], INK, 0x5f6d9b], O: [[0x3f6fca, 0xb2ccf8], 0x24407e, 0x9dbcf1], H: WHITE, Ho: WHITE, Br: [[0xa9382f, 0xf09480], 0x7a2323, 0xf09a86], Me: [[0x8a83cc, 0xdcd8f8], 0x57519a, 0xcfcaf3], Et: [[0x554da3, 0xa49de2], 0x3a3479, 0x9d96dd],
  hill: [0xdff3ec, 0x74bfae], hillInk: 0x0f4744, bar: 0xe9edf6, hoop: 0x8f84e6, arrow: [0xffdc5f, 0xc98f14],
};
const TEXT = { Ho: 'H', Me: 'CH3', Et: 'C2H5' }, BAR = .075;                   // what is written on a ball, if that is not its name here; and how thick a bond is, from its middle

export function* parts(phone) {
  const NEAR = [.95 * FAR, .87 * FAR];     // on the way from the one distance to the other what is there for close by takes the place of what is there for far: up close and in the story the reader always stands nearer, before the whole picture never, however large his box is
  const L = plan(phone), eye = V(...reader(L.eye)), [before, halfway, after] = moments(L), pile = () => new Pile(), thing = (part, p, use) => ({ part, ...(p.arrays ?? p), ...use });

  /* The hill: sheets one before the other, each a little lower than the one behind it, and on them what it is. */
  {
    const p = pile(), w = pile(), tone = steps(...P.hill, SHEETS), [a, b, c, d] = block(L), round = .22, box = (x, z) => { const u = Math.max(a - x, x - c) + round, v = z - d + round; return hyp(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - round; };
    for (let k = 0; k < SHEETS; k++) p.sheet(cut(field((x, z) => Math.max(box(x, z), edge(L, x, k) - z), [a - .2, b - .2, c + .2, d + .2], .05)), { y: (k + 1) * L.thick, t: L.thick, bevel: .012, top: tone[k], pen: [P.hillInk, k ? 1 : 1.7, k ? .8 : 1.8] });
    const { at: [x, z], size, up } = L.energy, use = { y: SHEETS * L.thick + .012, t: .012, bevel: 0, top: P.hillInk }; w.sheet(shapes(formula('Energy', x, z + size * .33, size)), use).sheet({ outer: ARROW.map(([u, v]) => [up + u * size, z + v * size]), holes: [] }, use);
    yield thing('hill', p); yield thing('hill', w, { player: 'word', bare: true });
  }

  /* What the molecules are made of. A ball with what it is on its top is cut in four piles: `p`, what one sees of it; `far` and `near`, what is written on it, for far and for close by; and `s`, the disc that throws its shadow and is never seen. */
  const four = (i = 0) => Object.fromEntries(['p', 'far', 'near', 's'].map((k) => [k, pile().one(i)])), all = (part, { p, far, near, s }, player) => [thing(part, p, { player, bare: true }), thing(part, far, { player, bare: true, upto: NEAR }), thing(part, near, { player, bare: true, from: NEAR }), thing(part, s, { player, upto: 0 })];
  // Letters on a top so high above the middle of a ball or a badge. From far they stand in its middle as the reader sees it, and upright, not slanted as what lies on a table at one's side; up close one has them before one anyway. `place`: where they are cut, if that is not where he sees them
  const { rise } = L.eye, slant = ({ x, y, z }) => { const a = rise * Math.PI / 180; return (eye.x - x) * Math.cos(a) / ((eye.y - y) * Math.sin(a) + (eye.z - z) * Math.cos(a)); };
  const write = ({ far, near }, at, loops, top, tone, place = at) => { for (const [p, k, by] of [[far, slant(at), .75], [near, 0, .5]]) { const { x, z } = aside(eye, at, top, by); p.at(...place.toArray()).sheet(shapes(loops.map((l) => l.map(([a, b]) => [a + x + b * k, b + z]))), { y: top + .014, t: .008, bevel: 0, top: tone }); } };
  const name = (to, what, at, place) => { const size = WRITTEN[what]; write(to, at, formula(TEXT[what] ?? what, 0, size * .34 + (LOWER[what] ?? 0), size), discs(what).at(-1), what === 'C' ? 0xffffff : INK, place); };
  // The discs of a ball; the line around it, where the reader sees it end; and what throws its shadow: a disc close under it on the page or on the hill, so that it lies beside its ball
  const corners = (what) => (RADIUS[what] < .35 ? 28 : 44), body = (p, what) => { const r = RADIUS[what], [[low, light], , print] = P[what], [foot, ...list] = discs(what), tone = steps(low, light, list.length); list.forEach((h, i) => { const from = list[i - 1] ?? foot, far = Math.abs(h) > Math.abs(from) ? h : from; p.sheet(disc(0, far * TILT, Math.sqrt(r * r - (far / FLAT) ** 2), corners(what)), { y: h, t: h - from, bevel: .007, top: tone[i], print }); }); };
  const line = (p, what, a, b) => { const n = corners(what) + 12; p.pen(Array.from({ length: n }, (_, i) => { const t = i / n * TAU; return a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)).toArray(); }), [P[what][1], 1.5, 1.6], true); }, cloud = (p, what) => p.sheet(disc(0, 0, RADIUS[what], 28), { y: 0, t: .06, bevel: 0, top: P[what][0][0] });
  const ball = (to, what, at) => { to.p.at(...at.toArray()); body(to.p, what); line(to.p, what, ...rim(eye, what, at)); name(to, what, at); cloud(to.s.at(...under(L, eye, at, RADIUS[what]).toArray()), what); };
  // A bond, or a piece of one: a bar with a line along both its sides, `side` being the way from its middle to one of them
  const stick = (p, a, b, side) => { const on = (t, s = 0) => a.clone().lerp(b, t).addScaledVector(side, s).toArray(); return p.rod([on(-.002), on(0), on(1), on(1.002)], (t) => (t > .1 && t < .9 ? BAR : .001), { top: P.bar, sides: 12 }).pen([on(0, 1), on(1, 1), on(1, -1), on(0, -1)], [INK, 1.2, 1.3], true); };
  const bar = (p, ...which) => { p.at(); for (const [a, b] of bond(...which)) stick(p, a, b, flank(eye, a, b).multiplyScalar(BAR)); return p; };
  const three = (to, m) => { for (const what of ['H', 'Me', 'Et']) { bar(to.p, m, 'C', what); ball(to, what, m[what]); } ball(to, 'C', m.C); }, water = (to, m) => { bar(to.p, m, 'O', 'Ho'); ball(to, 'O', m.O); ball(to, 'Ho', m.Ho); };
  // The charge of an atom in a moment
  const badge = (to, one, place = charge(L, one)) => {
    const text = one[2], half = text.length > 1, size = half ? .27 : .44; to.p.at(...place.toArray()).sheet(disc(0, 0, half ? BADGE * 1.18 : BADGE, 30), { y: .03, t: .06, bevel: .01, top: 0xffffff, side: 0xc9d3e8, pen: [INK, 1.2, 1.3] });
    write(to, charge(L, one), letters(text, -long(text, size) / 2, size * (half ? .33 : .235), size), .03, INK, place);
  };
  // An electron, like a pearl; the hoop on the bonds of the three, seen when there is room for it; and a way in dashes
  const pearl = (p, { x, y, z } = V()) => { p.at(x, y, z); [[-.03, .07, 0x2b4684], [.02, .095, 0x3b5da8], [.07, .07, 0x6f92da]].forEach(([y, r, top], i) => p.sheet(disc(0, 0, r, 20), { y, t: .05, bevel: .008, top, pen: i === 1 ? [INK, 1.2, 1.3] : undefined })); return p; };
  const ring = (p, u) => p.rod(Array.from({ length: 73 }, (_, k) => hoop(L, u, k * 5).toArray()), .026, { top: P.hoop, sides: 8 }), dashes = (p, a, b) => { const on = (t) => a.clone().lerp(b, t).toArray(); for (let i = 1; i < 7; i++) p.rod([on(i / 7), on((i + .55) / 7)], .022, { top: 0x35508f, sides: 8 }); return p; };

  /* The three moments. Each is a player, for while the story is told they are away, and is one thing of it; only the bromide that has gone is one for itself. */
  {
    // Before: the hydroxide with the pair of electrons that it brings, and the molecule that it comes to; between them the way of the two, straight to the carbon and in one line with the bromine
    const player = 'before', use = { player, bare: true }, to = four(), it = four(), br = four(), two = pair(L); water(to, before); badge(to, CHARGES[0]); yield* all('nucleophile', to, player); yield thing('pair', two.reduce(pearl, pile()), use);
    yield thing('backside', dashes(pile(), two[0].clone().lerp(two[1], .5), free(L)), use); three(it, before); bar(it.p, before, 'C', 'Br'); yield* all('backside', it, player); yield thing('backside', ring(pile(), 0), { ...use, from: NEAR }); ball(br, 'Br', before.Br); yield* all('leaving', br, player);
  }
  {
    // Halfway: the new bond and the old one both in pieces. Around it the brackets of the books, each a thing, and with the right one the double dagger
    const player = 'halfway', use = { player, bare: true }, to = four(); water(to, halfway); three(to, halfway); ball(to, 'Br', halfway.Br); badge(to, CHARGES[1]); badge(to, CHARGES[2]); yield* all('halfway', to, player); yield thing('plane', ring(pile(), .5), { ...use, from: NEAR });
    for (const [part, a, b] of [['made', 'O', 'C'], ['broken', 'C', 'Br']]) yield thing(part, bar(pile(), halfway, a, b, HALFWAY), use);
    const b = pile(), { left, right, top, foot, dagger: [x, y] } = L.bracket, hook = .24, half = .028, plate = (points) => b.sheet({ outer: points.map(([x, down]) => { const { x: a, z } = seen(L, x, down, .08); return [a, z]; }), holes: [] }, { y: .08, t: .06, bevel: 0, top: 0x33426f, side: 0x8f9bc0, print: INK }), stroke = (x0, y0, x1, y1) => plate([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    for (const [k, [at, s]] of [[left, 1], [right, -1]].entries()) { b.one(k); const [i, o, end] = [at + s * half, at - s * half, at + s * hook], c = [[o, top - half], [end, top - half], [end, top + half], [i, top + half], [i, foot - half], [end, foot - half], [end, foot + half], [o, foot + half]]; plate(s > 0 ? c : c.reverse()); }
    stroke(x - .022, y - .16, x + .022, y + .2); for (const h of [-.07, .07]) stroke(x - .09, y + h - .02, x + .09, y + h + .02); yield thing('halfway', b, { player: 'bracket' });
  }
  {
    const player = 'after', use = { player, bare: true }, to = four(), br = four(1); water(to, after); three(to, after); yield* all('inversion', to, player); yield thing('inversion', ring(pile(), 1), { ...use, from: NEAR }); yield thing('bond', bar(pile(), after, 'O', 'C'), use);
    ball(br, 'Br', after.Br); badge(br, CHARGES[3]); yield* all('leaving', br, player); yield thing('kept', kept(L).reduce(pearl, pile().one(1)), use);
  }

  /* The molecule of the story, which goes over the hill: each thing is cut around its own middle, and the story says where that is by then. */
  {
    const o = V(), told = (player, p, use) => thing('story', p, { player, bare: true, ...use }), it = four(), lines = pile(), signs = four(), bows = pile();
    // The balls; the lines around them, circles that the story gives their shape; what throws their shadows; and their letters twice, for from far they stand upright only in one place: as they are before, and as they are afterwards
    ATOMS.forEach((what, i) => { for (const p of [lines, ...Object.values(it)]) p.one(i).at(); body(it.p, what); line(lines, what, V(1), V(0, 0, 1)); cloud(it.s, what); [before, after].forEach((m, k) => { for (const p of [it.far, it.near]) p.one(i + k * ATOMS.length); name(it, what, m[what], aside(eye, m[what], discs(what).at(-1)).negate()); }); });
    yield told('balls', it.p); yield told('lines', lines); yield told('letters', it.far, { upto: NEAR }); yield told('letters', it.near, { from: NEAR }); yield told('shadows', it.s, { bare: false, upto: 0 });
    // Many of one: the pieces of bonds, cut along x from 0 to 1, and the electrons; then the way of the first two, the hoop, and the charges
    yield told('bonds', crowd(stick(pile(), o, V(1), V(0, 0, BAR)), Array(10).fill({}))); yield told('electrons', crowd(pearl(pile()), Array(4).fill({}))); yield told('way', dashes(pile(), o, V(1))); yield told('hoop', ring(pile().at(...halfway.C.clone().negate().toArray()), .5), { from: NEAR });
    CHARGES.forEach((one, i) => { for (const p of Object.values(signs)) p.one(i); badge(signs, one, o); }); yield told('charges', signs.p); yield told('charges', signs.far, { upto: NEAR }); yield told('charges', signs.near, { from: NEAR });
    // The arrows: each point of their lines is a thing, so that they roll out, and after those the head is one
    arrows(L).forEach((way, i) => { const first = i * (POINTS + 1), [top, side] = P.arrow, use = { t: .05, top, side, pen: [INK, 1.2, 1.3] }; bows.at().strip(way.map((p) => p.toArray()), .075, { ...use, first }).one(first + POINTS).at().sheet({ outer: HEAD, holes: [] }, { ...use, y: .012, bevel: 0 }); }); yield told('arrows', bows);
  }
}
