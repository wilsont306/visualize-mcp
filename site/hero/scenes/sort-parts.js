// Cuts merge sort out of sheets: the trays its parts lie in, a pile of paper for every number in every row, the ways from pile to pile, and the card with the code. Runs in the worker; the plan says where everything lies on the page.
// At the left of the line it is the plain figure of a textbook: frames, numbers and thin lines. What stands below them is white there, and has no lines.
import { letters, shapes } from '../letters.js';
import { TAU, Pile, disc, hyp, lift, mix, steps, tint } from '../sheets.js';
import { CARD, CODE, DEEP, LAST, LINES, MANY, MARKS, NAMES, ORDER, ROWS, SECTIONS, SHEET, RIM, across, frames, merges, plan, stack, strip, way, ways } from '../plans/sort.js';

// One box of pigments: the ink, the trays [low, high], the numbers from the smallest to the largest, the round plates where two parts are merged, and the two words of the code that have a colour.
const INK = 0x1f2f57, P = { tray: [0x9db6e6, 0xdfe9fb], floor: 0xe9f0fc, edge: 0x5d77a8, sign: { top: 0xf08a74, side: 0xd1604c, pen: 0x8e2f2f, ink: 0x4a1416 }, card: 0xfbfcff, left: 0x2f5ec4, right: 0xb8402d, number: [0xd6eed8, 0x9ad6c3, 0x5fbcc0, 0x4a98c9, 0x6c78d6] };
const shade = (n) => { const c = P.number, q = ORDER.indexOf(n) / (ORDER.length - 1) * (c.length - 1), i = Math.min(c.length - 2, q | 0); return tint(c[i], c[i + 1], q - i); };   // in even steps from the smallest number to the largest
const GREY = .07;                      // how grey a number is printed whose part is in order: all but those of the list one starts with

// a sheet with round corners, and the face of a number
const card = (x0, z0, x1, z1, r = .05, n = 3) => ({ outer: [[x1, z1], [x0, z1], [x0, z0], [x1, z0]].flatMap(([x, z], q) => Array.from({ length: n + 1 }, (_, i) => { const a = (q + i / n) * TAU / 4, cx = x === x0 ? x + r : x - r, cz = z === z0 ? z + r : z - r; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; })), holes: [] }), FACE = card(-.488, .012 - DEEP / 2, .488, DEEP / 2 - .012, .075, 5);
// a line of print, and of code: its middle at x, its foot at z
const printed = (text, x, z, size) => shapes(letters(text, x, z, size, .5)), typed = (text, x, z, size) => shapes(letters(text, x, z, size, .5, true));

export function* parts(phone) {
  const L = plan(phone), { rows } = L, { small, to } = lift(L.eye), pile = () => new Pile(), thing = (part, p, use) => ({ part, ...p.arrays, ...use }), NEAR = 115;   // from how many pixels to a unit one sees the small things
  const PRINTS = 1, flat = (p, line, weight, closed) => p.pen(line.map(([x, z]) => to(x, z, PRINTS)), [INK, 0, weight], closed);   // a line that is only on the page: it is printed over everything that stands there
  // The frame of a thing once more, a little nearer to the reader and only on the page: of the first one single dots get lost next to walls that one sees edge-on. `x`, `z`, `size`: where the thing is on the page and how large there, `high`: how high up it is, `y`: how high on it the first frame runs.
  const firm = (p, [x, z], high, size, { outer }, y) => p.at(...to(x, z, high + .1), 0, size * small(high + .1)).pen(outer.map(([u, v]) => [u, y, v]), [INK, 0, .9], true);

  /* The rows. What belongs together lies in one tray, as in the frame of a list, and a number is a pile with as many sheets as it says: from far one sees its tens, from near every sheet. */
  for (const [r, [z, w, , , , foot]] of rows.entries()) {
    const last = r === LAST, trays = pile(), tens = pile(), ones = pile(), numbers = ROWS[r].parts.flat(), k = small(foot), level = Math.max(1, Math.round(foot / .05)), tone = steps(P.tray[0], P.tray[1], level + 1);
    const front = last ? 0 : to(0, z, foot + ORDER.at(-1) * SHEET)[2] + w * DEEP / 2 * k + RIM;                          // where a tray ends towards the reader: it holds the foot of the highest pile
    for (const [a, b, c, d] of frames(L, r)) {
      const [x0, , z0] = to(a, b, foot), [x1, , z1] = to(c, d, foot), shape = card(x0, z0, x1, last ? z1 : front, .07, 5);
      for (let q = 0; q < level; q++) trays.sheet(shape, { y: (q + 1) / level * (foot - .03), t: (foot - .03) / level, top: tone[q], side: tone[q], print: tint(tone[q], 0xffffff, .3), ink: 0, pen: [P.edge, .45, 0] });
      trays.sheet(shape, { y: foot, t: .03, top: P.floor, side: tone[level], print: P.floor, ink: 0, pen: [INK, 1, 0] }); flat(trays, card(a, b, c, d, .07, 5).outer, 1.2, true);
    }
    numbers.forEach((n, i) => {
      const { at: [x, , y], wide: s } = stack(L, r, i), t = SHEET / s, c = shade(n), ink = tint(c, INK, .78), side = tint(c, 0xffffff, .15), print = tint(c, 0xffffff, .3), box = (q, m) => { const e = Math.floor((n - 1) / 10 - Math.floor(q / 10)) * .008; return card(-.5 - e, -.5 * DEEP - e, .5 + e, .5 * DEEP + e, .085, m); };
      const digits = printed(String(n), 0, .225, .68), levels = phone ? [tens] : [tens, ones]; for (const p of levels) p.at(x, foot, y, 0, s).one(r * MANY + i);
      for (let q = 0; q < n; q += 10) { const up = Math.min(n, q + 10), top = up === n; tens.sheet(box(q, 4), { y: up * t, t: (up - q) * t, top: top ? c : side, side, lip: top ? tint(c, 0xffffff, .5) : tint(side, INK, .25), bevel: .012, print, ink: 0, pen: [ink, top ? 1.05 : .4, top ? 1.2 : 0] }); }
      if (!phone) for (let q = 0; q < n; q++) { const top = q === n - 1; ones.sheet(box(q, top ? 5 : 2), { y: (q + 1) * t, t, top: top ? c : side, side: q % 2 ? tint(side, 0xffffff, .45) : side, lip: tint(side, INK, .42), bevel: top ? .009 : .006, print, ink: 0, pen: top ? [ink, 1.05, 1.2] : q % 10 === 9 ? [ink, .8, 0] : undefined }); }
      for (const p of levels) { if (r) p.sheet(FACE, { y: n * t + .002, t: .002, bevel: 0, top: c, print, ink: GREY }); p.sheet(digits, { y: n * t + .005, t: .003, bevel: 0, top: 0x14203f, ink: 1 }); }   // only the face of a number is grey on the page
      firm(tens, [across(L, r, i), z], foot + n * SHEET, w, box(n - 1, 4), -.012);
    });
    // the places of the sorted list are written in front of it
    if (last) numbers.forEach((_, i) => { const [x, y, z1] = to(across(L, r, i), frames(L, r)[0][3] - .09, foot); trays.at(x, y, z1).sheet(typed(String(i), 0, 0, phone ? .2 : .15), { y: .003, t: .002, bevel: 0, top: 0x44547f, ink: .9 }); });
    // near by, the two numbers in front of each merge have a tag that says how the code calls them
    if (r && !last) { const called = pile(); ROWS[r].parts.forEach(({ length: many }, g) => { const i = g * many, word = g % 2 ? 'right' : 'left', n = numbers[i], h = foot + n * SHEET, size = .13; let at = -.3 * size * (word.length + 3); called.at(...to(across(L, r, i), z, h), 0, w * small(h)).sheet(card(at - .03, .258, .03 - at, .397, .03), { y: .005, t: .002, bevel: 0, top: P.card }); for (const text of [word, '[0]']) { called.sheet(shapes(letters(text, at, .362, size, 0, true)), { y: .008, t: .002, bevel: 0, top: P[word], ink: 1 }); at += text.length * .6 * size; } }); yield thing(NAMES[r], called, { from: NEAR, bare: true, player: 'called' }); }
    yield thing(NAMES[r], trays); yield thing(NAMES[r], tens, { upto: phone ? undefined : NEAR, player: 'numbers' }); if (!phone) yield thing(NAMES[r], ones, { from: NEAR, player: 'numbers', bare: true });
  }

  /* The ways of the numbers from row to row: strips of paper from pile to pile, each as high as its number stands, so that they cross like roads. On the page each is a line, which stops at the round plate where two parts are merged. */
  const page = pile(); for (let r = 0; r < LAST; r++) {
    const p = pile(), broad = phone ? .17 : .15, signs = merges(L).filter(([m]) => m === r);
    for (const w of ways(r)) {
      const c = shade(w.n); p.strip(strip(L, r, w), broad, { first: w.i * SECTIONS, top: tint(c, 0xffffff, .12), side: tint(c, INK, .25), print: tint(c, 0xffffff, .3), ink: 0, pen: [tint(c, INK, .72), .7, 0] });
      for (const run of signs.reduce((runs, sign) => runs.flatMap((l) => beside(l, sign)), [way(L, r, w)])) if (run.length > 1) flat(page, run, 1.1);
    }
    yield thing('way', p, { bare: true, player: `way ${r}` });
  }
  yield thing('way', page);

  /* Where two parts are merged a round plate says what is asked there, again and again. */
  {
    const p = pile(), SIGN = tint(P.sign.top, 0xffffff, .12); for (const [i, [, x, z, R, h]] of merges(L).entries()) { const [X, Y, Z] = to(x, z, h); p.at(X, Y, Z, 0, R * small(h)).one(i); for (const y of [-.26, -.13, 0]) p.sheet(disc(0, 0, 1, 40), { y, t: .13, top: P.sign.top, side: P.sign.side, print: SIGN, ink: 0, bevel: .03, pen: [P.sign.pen, y ? .5 : 1, y ? 0 : 1.2] }); p.sheet(disc(0, 0, .97, 40), { y: .005, t: .005, bevel: 0, top: P.sign.top, print: SIGN, ink: .16 }).sheet(typed('<=', 0, .38, 1.06), { y: .01, t: .006, bevel: 0, top: P.sign.ink, ink: 1 }); firm(p, [x, z], h, R, disc(0, 0, 1, 40), -.03); }
    yield thing('merge', p, { player: 'plates' });
  }

  /* What marks in yellow what is going on in the story: a stroke over the face of each number and over each line of the code, cuts through the list, and a rim under each round plate. All are one unit large here. */
  {
    const p = pile(), YELLOW = { top: 0xffdc5f, print: 0xffe27a, ink: 0, bevel: 0 }; for (const [first, many, shape, t] of [[MARKS.stroke, MANY, FACE, .001], [MARKS.cut, MANY - 1, card(-.5, -.5, .5, .5, .1), .02], [MARKS.rim, MANY - 1, disc(0, 0, 1, 48), .02], [MARKS.line, LINES.length, card(-.5, -.5, .5, .5, .05), .001]]) for (let i = 0; i < many; i++) p.one(first + i).sheet(shape, { y: 0, t, ...YELLOW });
    yield thing('story', p, { bare: true, player: 'marks' });
  }

  /* The card with the code: from far the lines that decide, from near all that merges two parts. */
  if (L.card) {
    const p = pile(), { wide, tall, high: h, inset } = CARD, [x, , z] = to(...L.card, h); for (const [y, top] of [[-.08, 0xdfe7f6], [-.04, 0xeaf0fa], [0, P.card]]) p.at(x, h, z).sheet(card(0, 0, wide, tall, .05, 5), { y, t: .04, top, side: tint(P.tray[0], 0xffffff, .3), print: 0xffffff, ink: 0, pen: y ? [P.edge, .5, 0] : [INK, 1, 1.2] }); firm(p, L.card, h, 1 / small(h), card(0, 0, wide, tall, .05, 5), -.009); yield thing('code', p, { player: 'card' });
    const write = (lines, { size, first, row }) => { const p = pile().at(x, h, z); lines.forEach((line, i) => { let at = inset; for (const text of line.split(/\b(left|right)\b/)) { p.sheet(shapes(letters(text, at, first + i * row, size, 0, true)), { y: .0025, t: .002, bevel: 0, top: P[text] ?? 0x1d2747, ink: .95 }); at += text.length * .6 * size; } }); return p; };
    yield thing('code', write(LINES, CARD), { upto: NEAR, player: 'card', bare: true }); yield thing('code', write(CODE, CARD.all), { from: NEAR, player: 'card', bare: true });
  }
}

// What of a line of the page lies outside a round plate: its pieces, cut at the rim.
function beside(line, [, x, z, R]) {
  const runs = [[]], off = ([u, v]) => hyp(u - x, v - z) - R; line.forEach((q, i) => { const a = line[i - 1], d = a && off(a), e = off(q); if (a && d * e < 0) { const t = d / (d - e), rim = [mix(a[0], q[0], t), mix(a[1], q[1], t)]; if (e < 0) runs.at(-1).push(rim); else runs.push([rim]); } if (e >= 0) runs.at(-1).push(q); }); return runs;
}
