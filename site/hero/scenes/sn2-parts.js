// Cuts an SN2 reaction out of sheets: the hill of energy, and on it the molecules in their three moments. Runs in the worker; the plan says where everything is.
import { TAU, V, Pile, cut, disc, field, hyp, reader, steps } from '../sheets.js';
import { letters, long, shapes } from '../letters.js';
import { ARROW, BADGE, CHARGES, FLAT, LOWER, RADIUS, SHEETS, WRITTEN, block, charge, edge, formula, free, height, hoop, kept, moments, pair, plan, seen } from '../plans/sn2.js';

// Each kind of atom has its colour wherever it is: [low, high], the colour of its lines, and its colour in print. Blue is what comes, coral what goes, and violet the two groups that stay with the carbon.
const INK = 0x1f2f57, WHITE = [[0xb9c3da, 0xffffff], 0x4c5a80, 0xf4f6fb], P = {
  C: [[0x27325a, 0x7685b4], INK, 0x5f6d9b], O: [[0x3f6fca, 0xb2ccf8], 0x24407e, 0x9dbcf1], H: WHITE, Ho: WHITE, Br: [[0xa9382f, 0xf09480], 0x7a2323, 0xf09a86], Me: [[0x8a83cc, 0xdcd8f8], 0x57519a, 0xcfcaf3], Et: [[0x554da3, 0xa49de2], 0x3a3479, 0x9d96dd],
  hill: [0xdff3ec, 0x74bfae], hillInk: 0x0f4744, bar: 0xe9edf6, hoop: 0x8f84e6,
};
// A ball is a pile of discs: between which heights they lie, 1 being its top, and how many corners they have. It leans a little to the reader.
const DISCS = { flat: [-.86, -.60, -.34, -.08, .18, .40, .58], big: [-.86, -.62, -.36, -.10, .16, .40, .60, .76], small: [-.80, -.46, -.12, .20, .48, .72] }, LEAN = .2;

export function* parts(phone) {
  const NEAR = phone ? 45 : 87;          // so many pixels to a unit has one up close in every box, and the whole picture only in the largest
  const L = plan(phone), eye = V(...reader(L.eye)), [before, halfway, after] = moments(L), pile = () => new Pile(), thing = (part, p, use) => ({ part, ...p.arrays, ...use });

  /* The hill: sheets one before the other, each a little lower than the one behind it, and on them what it is. */
  {
    const p = pile(), w = pile(), tone = steps(...P.hill, SHEETS), [a, b, c, d] = block(L), round = .22, box = (x, z) => { const u = Math.max(a - x, x - c) + round, v = z - d + round; return hyp(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - round; };
    for (let k = 0; k < SHEETS; k++) p.sheet(cut(field((x, z) => Math.max(box(x, z), edge(L, x, k) - z), [a - .2, b - .2, c + .2, d + .2], .05)), { y: (k + 1) * L.thick, t: L.thick, bevel: .012, top: tone[k], pen: [P.hillInk, k ? 1 : 1.7, k ? .8 : 1.8] });
    const { at: [x, z], size, up } = L.energy, use = { y: SHEETS * L.thick + .012, t: .012, bevel: 0, top: P.hillInk }; w.sheet(shapes(formula('Energy', x, z + size * .33, size)), use).sheet({ outer: ARROW.map(([u, v]) => [up + u * size, z + v * size]), holes: [] }, use);
    yield thing('hill', p); yield thing('hill', w, { bare: true });
  }

  /* A ball, with what it is on its top. The line around it runs where the reader sees it end. Its shadow is that of a disc close under it on the page or on the hill, so that it lies beside its ball. */
  const all = () => ({ p: pile(), far: pile(), near: pile(), s: pile() }), both = (part, { p, far, near, s }) => [thing(part, p, { bare: true }), thing(part, far, { upto: NEAR, bare: true }), thing(part, near, { from: NEAR, bare: true }), thing(part, s, { upto: 0 })];   // the balls and bars, what is written on them, from far and up close, and the discs for their shadows, which are never seen
  // Letters on a top so high above the middle of a ball or a badge. From far they stand in its middle as the reader sees it, and upright, not slanted as what lies on a table at one's side; up close one has them before one anyway.
  const { rise } = L.eye, slant = ({ x, y, z }) => { const a = rise * Math.PI / 180; return (eye.x - x) * Math.cos(a) / ((eye.y - y) * Math.sin(a) + (eye.z - z) * Math.cos(a)); };
  const write = ({ far, near }, at, loops, top, tone) => { const { x, y, z } = at; for (const [w, k, by] of [[far, slant(at), .75], [near, 0, .5]]) w.at(x, y, z).sheet(shapes(loops.map((l) => l.map(([a, b]) => [a + (eye.x - x) * by * top / (eye.y - y) + b * k, b + (eye.z - z) * by * top / (eye.y - y)]))), { y: top + .014, t: .008, bevel: 0, top: tone }); };
  // Where the disc for the shadow of a ball lies, `r` being how wide it is: behind it for the reader, close over the page or over the hill, and there not beyond its edge, or it would throw a cloud on the page before it.
  const under = (at, r) => { let h = 0, q = at; const down = () => eye.clone().lerp(at, (eye.y - h - .2) / (eye.y - at.y)); for (let i = 0; i < 2; i++) { q = down(); h = height(L, q.x, Math.min(q.z, L.hill.foot)); } q = down(); if (h) q.z = Math.min(q.z, L.hill.foot - r - .1); return q; };
  const ball = (to, what, at, text = what) => {
    const { p, s } = to, { x, y, z } = at, r = RADIUS[what], high = r * FLAT, [foot, ...list] = DISCS[r < .35 ? 'small' : what === 'C' ? 'flat' : 'big'], n = r < .35 ? 28 : 44, [[low, light], ink, print] = P[what], tone = steps(low, light, list.length), top = list.at(-1) * high;
    p.at(x, y, z); list.forEach((h, i) => { const from = list[i - 1] ?? foot, far = Math.abs(h) > Math.abs(from) ? h : from; p.sheet(disc(0, far * high * LEAN, r * Math.sqrt(1 - far * far), n), { y: h * high, t: (h - from) * high, bevel: .007, top: tone[i], print }); });
    const m = V((eye.x - x) / r, (eye.y - y) / high, (eye.z - z - LEAN * (eye.y - y)) / r).normalize(), u = V(0, 1).cross(m).normalize(), v = u.clone().cross(m);
    p.pen(Array.from({ length: n + 12 }, (_, i) => { const t = i / (n + 12) * TAU, q = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)).multiplyScalar(1.01); return [q.x * r, q.y * high, q.z * r + LEAN * q.y * high]; }), [ink, 1.5, 1.6], true);
    const size = WRITTEN[what], q = under(at, r); write(to, at, formula(text, 0, size * .34 + (LOWER[what] ?? 0), size), top, what === 'C' ? 0xffffff : INK); s.at(q.x, q.y, q.z).sheet(disc(0, 0, r, 28), { y: 0, t: .06, bevel: 0, top: low });
  };
  // A bond: a bar from ball to ball, with a line along both its sides as the reader sees them. `half`: one that is only half there, in pieces.
  const bar = ({ p }, m, a, b, half = 0) => {
    const from = m[a], way = m[b].clone().sub(from), long = way.length(), r = .075; way.divideScalar(long); const start = RADIUS[a] * .9, end = long - RADIUS[b] * .82, side = eye.clone().sub(from).cross(way).normalize().multiplyScalar(r), on = (d, s = 0) => from.clone().addScaledVector(way, d).addScaledVector(side, s).toArray();
    p.at(); const piece = (from, to) => { p.rod([on(from - .002), on(from), on(to), on(to + .002)], (t) => (t > .1 && t < .9 ? r : .001), { top: P.bar, sides: 12 }).pen([on(from, 1), on(to, 1), on(to, -1), on(from, -1)], [INK, 1.2, 1.3], true); };
    if (!half) return piece(start, end); const step = (end - start) / half; for (let i = 0; i < half; i++) piece(start + (i + .22) * step, start + (i + .78) * step);
  };
  const three = (to, m) => { for (const what of ['H', 'Me', 'Et']) { bar(to, m, 'C', what); ball(to, what, m[what], { Me: 'CH3', Et: 'C2H5' }[what]); } ball(to, 'C', m.C); }, water = (to, m) => { bar(to, m, 'O', 'Ho'); ball(to, 'O', m.O); ball(to, 'Ho', m.Ho, 'H'); };
  // the charge of an atom in a moment
  const badge = (to, what, i) => {
    const one = CHARGES.find(([a, b]) => a === what && b === i), at = charge(L, one), { x, y, z } = at, text = one[2], half = text.length > 1, size = half ? .27 : .44; to.p.at(x, y, z).sheet(disc(0, 0, half ? BADGE * 1.18 : BADGE, 30), { y: .03, t: .06, bevel: .01, top: 0xffffff, side: 0xc9d3e8, pen: [INK, 1.2, 1.3] });
    write(to, at, letters(text, -long(text, size) / 2, size * (half ? .33 : .235), size), .03, INK);
  };

  // Two electrons, like two pearls
  const electrons = (list) => { const p = pile(); for (const { x, y, z } of list) { p.at(x, y, z); [[-.03, .07, 0x2b4684], [.02, .095, 0x3b5da8], [.07, .07, 0x6f92da]].forEach(([y, r, top], i) => p.sheet(disc(0, 0, r, 20), { y, t: .05, bevel: .008, top, pen: i === 1 ? [INK, 1.2, 1.3] : undefined })); } return p; };
  // The hoop on the bonds of the three, seen when there is room for it
  const ring = (part, i) => { const p = pile(); p.rod(Array.from({ length: 73 }, (_, k) => hoop(L, i, k * 5).toArray()), .026, { top: P.hoop, sides: 8 }); return thing(part, p, { from: NEAR, bare: true }); };

  /* Before: the hydroxide with the pair of electrons that it brings, and the molecule that it comes to */
  {
    const to = all(), q = all(), r = all(); water(to, before); badge(to, 'O', 0); yield* both('nucleophile', to);
    yield thing('pair', electrons(pair(L)), { bare: true });
    // The way that they go, straight to the carbon and in one line with the bromine
    const way = pile(), [from, end] = [pair(L)[0].clone().lerp(pair(L)[1], .5), free(L)], on = (t) => from.clone().lerp(end, t).toArray(); for (let i = 1; i < 7; i++) way.rod([on(i / 7), on((i + .55) / 7)], .022, { top: 0x35508f, sides: 8 }); yield thing('backside', way, { bare: true });
    three(q, before); bar(q, before, 'C', 'Br'); yield* both('backside', q); yield ring('backside', 0); ball(r, 'Br', before.Br); yield* both('leaving', r);
  }
  /* Halfway: the new bond and the old one both in pieces. Around it the brackets of the books */
  {
    const to = all(); water(to, halfway); three(to, halfway); ball(to, 'Br', halfway.Br); badge(to, 'O', 1); badge(to, 'Br', 1); yield* both('halfway', to); yield ring('plane', 1);
    for (const [part, a, b] of [['made', 'O', 'C'], ['broken', 'C', 'Br']]) { const p = pile(); bar({ p }, halfway, a, b, 3); yield thing(part, p, { bare: true }); }
    const b = pile(), { left, right, top, foot, dagger: [x, y] } = L.bracket, hook = .24, half = .028, plate = (points) => b.sheet({ outer: points.map(([x, down]) => { const { x: a, z } = seen(L, x, down, .08); return [a, z]; }), holes: [] }, { y: .08, t: .06, bevel: 0, top: 0x33426f, side: 0x8f9bc0, print: INK }), stroke = (x0, y0, x1, y1) => plate([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    for (const [at, s] of [[left, 1], [right, -1]]) { const [i, o, end] = [at + s * half, at - s * half, at + s * hook], c = [[o, top - half], [end, top - half], [end, top + half], [i, top + half], [i, foot - half], [end, foot - half], [end, foot + half], [o, foot + half]]; plate(s > 0 ? c : c.reverse()); }
    stroke(x - .022, y - .16, x + .022, y + .2); for (const h of [-.07, .07]) stroke(x - .09, y + h - .02, x + .09, y + h + .02); yield thing('halfway', b);
  }
  /* After */
  { const to = all(), r = all(), p = pile(); water(to, after); three(to, after); yield* both('inversion', to); yield ring('inversion', 2); bar({ p }, after, 'O', 'C'); yield thing('bond', p, { bare: true }); ball(r, 'Br', after.Br); badge(r, 'Br', 2); yield* both('leaving', r); yield thing('kept', electrons(kept(L)), { bare: true }); }
}
