// Cuts the area under a curve out of sheets. Runs in the worker; the plan has the numbers and says where everything lies.
// A coral wall stands along the curve: what it holds is the exact area. Blue slices fill it. Where one is too short, one looks down along the wall; where one is too tall, it goes on over the wall, in amber.
import { Pile, T, area, crowd, disc, hyp, lift, mix, rgb, tint, within } from '../sheets.js';
import { letters, shapes } from '../letters.js';
import { AXIS, BLUE, CUTS, DEEP, EDGE, END, EXACT, FACE, FIRST, GAP, LEAF, LEAVES, LINING, STEEP, THIN, beyond, boards, crown, gain, height, marked, places, plan, raised, slices, sum, told, upright, wall } from '../plans/area.js';

const INK = 0x1f2f57, WHITE = 0xffffff, PAGE = 0xfbfcfe, P = {
  wall: 0xf08f7e, wallSide: 0xf9beb2, deep: 0xf0917f, wallFront: 0xff9480, wallInk: 0x7a2323, sliceSide: 0xe6eefe, thin: 0x7f9fe8, square: 0x5a80da, number: 0x13224f,
  over: 0xf3cd92, overSide: 0xffc885, overInk: 0x74480f, ruler: 0xf6f8fd, rulerSide: 0xd3def2, yellow: 0xffd23f, yellowSide: 0xe5a51e,
  grey: .14, squares: .13,              // how black the slices are printed, and how heavy the squares on them
};
const NEAR = 122, CLOSE = 210;          // NEAR: from how many pixels to a unit the small print shows, and what is said of the whole curve no longer does; CLOSE: from how many the 1 of the upright axis goes as well, since one would only see half of it
const shape = (outer, holes = []) => ({ outer: area(outer) > 0 ? outer : outer.slice().reverse(), holes }), box = ([x0, z0], [x1, z1]) => shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const along = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(mix(a, b, i / n)));
// What is left of an outline where `f` is above 0
const keep = (l, f) => l.flatMap((a, i) => { const b = l[(i + 1) % l.length], p = f(a), q = f(b), at = () => a.map((v, k) => mix(v, b[k], p / (p - q))); return p > 0 ? (q > 0 ? [b] : [at()]) : q > 0 ? [at(), b] : []; });
// A line, moved by `d` to its left as it goes, with the way that side looks: [x, y, z, nx, nz]
const beside = (l, d) => l.map(([x, y, z], i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], k = hyp(b[0] - a[0], b[2] - a[2]) || 1, nx = (b[2] - a[2]) / k, nz = (a[0] - b[0]) / k; return [x + nx * d, y, z + nz * d, nx, nz]; });

// A wall along a line of places of its top, from `a` to `b` beside that line, down to its `foot`. `deep`: the colour there; `sides`: which of the two are there, for where another piece goes on nobody sees one.
function raise(p, line, a, b, { top, side, deep, ink = 0, pen, sides = [0, 1], foot = AXIS }) {
  const rims = [a, b].map((d) => beside(line, d)), put = (r, i, y, n, c) => p.put(rims[r][i][0], y, rims[r][i][2], ...n, rgb(c), [...rgb(c), ink * 255]);
  const strip = (from) => { for (let i = 0; i < line.length - 1; i++) { const q = from + i * 2; p.index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } };
  let from = p.place.length / 3; line.forEach(([, y], i) => { put(0, i, y, [0, 1, 0], top); put(1, i, y, [0, 1, 0], top); }); strip(from);
  for (const r of sides) { from = p.place.length / 3; line.forEach(([, y], i) => { const [, , , nx, nz] = rims[r][i], n = r ? [nx, 0, nz] : [-nx, 0, -nz]; put(r, i, y, n, side); put(r, i, foot, n, deep); }); strip(from); if (pen) p.pen(rims[r].map(([x, y, z]) => [x, y, z]), pen); }
}

export function* parts(phone) {
  const L = plan(phone), { high, tray, lying } = L, [X, Z, U] = L.graph, S = U / 2.4, { on, most, foot: FRONT } = boards(L), { rim, half: HALF, last: LAST, far } = wall(L), { to } = lift(L.eye), up = (x, z, h) => { const [a, , b] = to(x, z, h); return [a, b]; }, all = slices(FIRST), falls = ({ x }) => x >= STEEP;
  const TOP = crown(L, 0), PRINT = TOP + .04, STUD = .07 * Math.sqrt(S), pile = () => new Pile(), thing = (part, p, use) => ({ part, ...p.arrays, ...use });   // PRINT: where the lines are that are only on the page, over everything
  const cutOff = (l) => keep(l, ([, z]) => FRONT + 1e-6 - z), ridge = (a, b, less) => along(a, b, Math.max(2, Math.round((b - a) * 50)), (x) => rim(x, less));   // what a top would have in front of the figure's foot is not there; a piece of the wall's top

  /* ---- Lines, letters ---- */
  // A line that is only printed on the page, through places [x, y] of a figure; and hatching of what lies between two heights at each x, but for a `gap` [x0, y0, x1, y1].
  const printed = (p, of, l, weight) => p.pen(l.map(([a, b]) => { const [x, z] = of(a, b, PRINT); return [x, PRINT, z]; }), [INK, 0, weight]);
  const dashed = (p, l, pen) => l.slice(1).forEach((b, i) => { const a = l[i], n = Math.max(1, Math.round(hyp(b[0] - a[0], b[2] - a[2]) / .07)); for (let k = 0; k < n; k++) p.pen([k + .15, k + .75].map((q) => a.map((v, c) => mix(v, b[c], q / n))), pen); });
  const runs = (l, ok, draw) => { let run = []; for (const q of [...l, null]) if (q && ok(q)) run.push(q); else { if (run.length > 1) draw([run[0], run.at(-1)]); run = []; } };
  const hatch = (p, [a, b], [low, high], way = 1, of = on, gap = [9, 9, 9, 9]) => {
    const w = b - a, from = Math.min(...along(a, b, 20, low)), e = Math.max(...along(a, b, 20, high)) - from, free = ([x, y]) => (of !== on || all.every((q) => hyp(q.x - x, q.h - y) * U > STUD + .015)) && !(x > gap[0] && x < gap[2] && y > gap[1] && y < gap[3]);
    for (let q = .04; q < w + e; q += .062) runs(along(0, 1, 80, (t) => [way > 0 ? a + q - t * e : b - q + t * e, from + t * e]), ([x, y]) => x >= a && x <= b && y >= low(x) && y <= high(x) && free([x, y]), (l) => printed(p, of, l, .7));
  };
  // The squares of the page go on over what lies on it: on a top at height h, as far as `ok` goes, and on the page itself.
  const squares = (p, of, [A, B], ok, h, pen) => { for (let i = 0; i <= A * 4; i++) runs(along(0, B, 240, (y) => [i / 4, y]), ok, line); for (let j = 0; j <= B * 4; j++) runs(along(0, A, 240, (x) => [x, j / 4]), ok, line); function line(l) { p.pen(l.map(([a, b]) => { const [x, z] = of(a, b, h); return [x, h, z]; }), pen); } };
  // Letters: each an outline with its holes. They lie at a height, a little thick, or stand on an upright face.
  const type = (p, text, x, z, size, middle, { h = .02, t = .008, top = INK } = {}) => p.sheet(shapes(letters(text, x, z, size, middle)).map(({ outer, holes }) => ({ outer: outer.map((q) => up(...q, h)), holes: holes.map((l) => l.map((q) => up(...q, h))) })), { y: h, t, top, side: top, print: INK, ink: 1, bevel: 0 });
  const flat = (p, { outer, holes = [] }, set, way, top, ink, print = top) => { const l = [outer, ...holes].map((l) => l.map((q) => new T.Vector2(...q))), from = p.place.length / 3; for (const { x, y } of l.flat()) p.put(...set(x, y), ...way, rgb(top), [...rgb(print), ink * 255]); for (const t of T.ShapeUtils.triangulateShape(l[0], l.slice(1))) p.index.push(...t.map((i) => from + i)); return p; };
  const face = (p, l, z, ...how) => flat(p, l, (x, y) => [x, y, z], [0, 0, 1], ...how), lid = (p, outer, y, ...how) => flat(p, { outer }, (x, z) => [x, y, z], [0, 1, 0], ...how);   // an upright face; and only the top of a board, for boards side by side, which have no sides to be seen, and no seams
  const upon = (p, [a, b], top, ...how) => face(p, { outer: [[a, AXIS], [b, AXIS], [b, top], [a, top]] }, ...how);
  const stand = upright(L, FRONT + FACE * 3), stamp = (p, text, x, z, size) => { const at = ([a, b]) => { const [q, y] = stand(a, b); return [mix(q, stand(a, z)[0], .3), y]; }; for (const { outer, holes } of shapes(letters(text, x, z, size, .5))) face(p, { outer: outer.map(at), holes: holes.map((l) => l.map(at)) }, FRONT + FACE * 3, P.number, 1, INK); };   // … as they lie on the page, but less slanted
  // The middle of what is free for a number on the front of a slice from a to b: between its edges on the page, and where it stands, which lean a little as one sees them.
  const free = (a, b) => { const [l, r] = [a, b].map((x) => [X + x * U, ...[.03, .14].map((y) => { const [p, q] = [0, 1].map((v) => stand(v, Z - y * U)[0]); return (on(x, 0, high)[0] - p) / (q - p); })]); return (Math.max(...l) + Math.min(...r)) / 2; };
  // In small print what the next cut would add to a slice, or take away from it, in the middle of the corner that it would fill or cut off: a little to the left where one also sees the next slice's side in it, a little to the right where the wall takes away of it, and over none of the squares that lie on what is too much.
  const change = (p, one, h) => { const by = gain(one), { x, w } = one, y = (one.h + height(x + w / 2)) / 2, line = Math.round(y * 4) / 4, [a, b] = by > 0 ? [phone ? .675 : .705, y] : Math.abs(y - line) < .04 ? [.75, line + .07] : [.81, y + .015]; type(p, `${by > 0 ? '+' : '−'}${told(Math.abs(by))}`, X + (x + w * a) * U, Z - (b - .018) * U, (phone ? .105 : .12) * S, .5, { h, top: by > 0 ? P.wallInk : P.overInk }); };

  /* ---- What is missed: the wall as one sees it over a slice that is too short, and the floor at its foot ---- */
  {
    const p = pile(), next = pile(); p.sheet(shape(cutOff([...along(0, END, 120, (x) => on(x, height(x), AXIS)), on(END, 0, AXIS), on(0, 0, AXIS)])), { y: AXIS, t: .03, top: P.deep, ink: 0, bevel: 0 });
    for (const one of all) if (!falls(one)) {
      const { x, w, h } = one, m = x + w / 2, y = high + .01; raise(p, ridge(Math.max(x, .14), x + w, EDGE + .004), -HALF - LINING, -HALF, { top: P.wallSide, side: P.wallSide, deep: P.deep }); hatch(p, [x, x + w], [() => h, height], -1, on, h ? undefined : [.31, 0, .43, .1]);
      // where the next slice would stand, once this one is cut in two
      dashed(next, [[m, h], [m, height(m)], [x + w, height(m)]].map(([a, b]) => { const c = Math.min(y, most(b, FRONT + .01)), [X, Z] = on(a, b, c); return [X, c, Z]; }), [DEEP, 1.5, 0]); if (h) change(next, one, y);
    }
    const edge = pile(), [r] = on(all[1].x + GAP, 0, high); face(edge, { outer: keep([[r - 1, AXIS], [r, AXIS], [r, high], [r - 1, high]], beyond(L, X + all[1].x * U)) }, FRONT + FACE * 1.5, tint(P.wallSide, P.wall, .8), P.grey);   // beside the first slice that has a height
    yield thing('missed', p); yield thing('missed', edge, { player: 'beside', bare: true }); yield thing('next', next, { from: NEAR, bare: true });
  }

  /* ---- The slices: each a board of sixteen thin leaves side by side, which are the slices of the last cut. Those that are too short make way in the story for slices that grow, and all lines go. ---- */
  const leaf = (p, j, l, y) => lid(p, l, y, LEAF[j], P.grey, BLUE[0]), core = (h) => ({ y: h - .01, t: h - .01 - AXIS, top: DEEP, side: P.sliceSide, print: BLUE[0], ink: P.grey, bevel: 0 }), hair = [DEEP, .4, 0], grid = [P.square, .55, 0];   // a leaf; and what it lies on, which one sees between two slices
  {
    const short = pile(), tall = pile(), rules = pile(), words = pile(), fine = pile(), leaves = pile(), thin = pile();
    // They lie on two pieces, those that climb on one and those that fall on the other, so that one sees no joint between two slices.
    for (const [p, l] of [[short, all.filter((one) => one.h && !falls(one)).flatMap(({ x, w, h }) => [[x, h], [x + w, h]])], [tall, along(STEEP, END, 24, (x) => [x, height(x)])]]) p.sheet(shape(cutOff([...l, [l.at(-1)[0], 0], [l[0][0], 0]].map(([a, b]) => on(a, b, high - .01)))), core(high));
    all.forEach((one, i) => {
      const { x, w, h } = one, down = falls(one), p = down ? tall : short, end = (t) => (down ? height(t) : h), top = (t) => on(t, end(t), high), cut = (a, b, y) => cutOff([...along(a, b, down ? 6 : 1, (t) => on(t, end(t), y)), on(b, 0, y), on(a, 0, y)]); if (!h) return;
      for (let j = 0; j < LEAVES; j++) { const [a, b] = [j, j + 1].map((k) => mix(x + GAP, x + w - GAP, k / LEAVES)), l = cut(a, b, high); if (l.length < 3) continue; leaf(p, i * LEAVES + j, l, high); if (j) { const [q, z] = top(a); if (z < FRONT) leaves.pen([[q, high, z], [q, high, FRONT + FACE], [q, AXIS, FRONT + FACE]], hair); } }
      { const [a, b] = marked(one), y = high + .004, l = cut(a, b, y), c = [P.thin, P.grey]; lid(thin, l, y, ...c); thin.pen(l.map(([a, b]) => [a, y, b]), [INK, 1.1, 0], true); upon(thin, [l.at(-1)[0], l.at(-2)[0]], high, FRONT + FACE * 1.5, ...c); }
      const l = cut(x + GAP, x + w - GAP, high), front = l.filter(([, z]) => Math.abs(z - FRONT) < 1e-3).map(([a]) => a).sort((a, b) => a - b); short.pen(l.map(([a, b]) => [a, high, b]), [INK, 1.1, 0], true); for (const a of front) short.pen([[a, high, FRONT + FACE], [a, AXIS, FRONT + FACE]], [INK, .9, 0]); upon(p, front, high, FRONT + FACE, P.sliceSide, P.grey);
      squares(rules, on, [END, 2], ([a, b]) => a > x + GAP * 2 && a < x + w - GAP * 2 && b < end(a) - GAP * 2 && on(a, b, high)[1] < FRONT, high, grid);
      printed(tall, on, [[x, 0], [x, h - STUD / U]], 1.2); printed(tall, on, [[x + STUD / U, h], [x + w, h], [x + w, down && x + w < END ? height(x + w) + STUD / U : 0]], 1.2);
      const c = free(x, Math.min(x + w, END - .06)); stamp(words.one(i), told(w * h), c, Z - .036 * U, .28 * S); stamp(fine, `½ × ${h}`, c, Z - .155 * U, .125 * S);
    });
    stamp(words.one(0), '0', X + .37 * U, Z - .02 * U, .24 * S); squares(tall, on, [END, 2], ([x, y]) => y < Math.min(height(x), all.find((q) => x <= q.x + q.w).h) && all.every((q) => hyp(q.x - x, q.h - y) * U > STUD), PRINT, [INK, 0, P.squares]);
    yield thing('slice', short, { player: 'six' }); yield thing('slice', tall); yield thing('slice', rules, { player: 'squares', bare: true }); yield thing('slice', words, { player: 'heights', bare: true }); yield thing('slice', fine, { bare: true, from: NEAR }); yield thing('slice', leaves, { from: NEAR }); yield thing('leaf', thin, { from: NEAR, bare: true });
  }

  /* ---- Too much: what a slice has outside the wall. It stands on the wall's far side, and higher. After every cut there is less of it, until the wall hides it: thing 0 is what six slices have too much, thing 1 twelve; and 5 are the corners that the first cut takes off, 6 those of the second. ---- */
  {
    const p = pile(), next = pile(), rules = pile(); CUTS.slice(0, -1).forEach((n, k) => {
      const y = crown(L, k), before = raised(L, y, crown(L, Math.max(0, k - 1))), end = (FRONT - .02 - before.p.z) / before.size[2];   // `end`: so far to the front that nothing stands out there while it is still as high as before the cut
      const piece = (i, a, b, back, front, use) => { const outer = keep([...along(a, b, 60, (q) => [q, Math.min(front, far(q))]), [b, -9], [a, -9]], ([, z]) => z - back); if (outer.length > 2) p.one(i).sheet(shape(outer), { y, t: y - AXIS, top: P.over, side: P.overSide, ink: 0, ...use }); return outer; };   // what lies between two places from `back` on, as far as `front`, or the wall
      for (const one of slices(n).filter(falls)) {
        const { x, w, h } = one, m = x + w / 2, [left, back] = on(x, h, y), [right] = on(x + w, 0, y), [half, front] = on(m, height(m), y), pen = [P.overInk, 1.1 - k * .18, 0], l = piece(k, left, right, back, end, { bevel: .01, pen }); piece(CUTS.length + k, half, right, back, front, { bevel: 0, pen });
        if (k) continue; p.one(0); hatch(p, [x, x + w], [height, () => h]); squares(rules, on, [END, 2], ([a, b]) => a > x + GAP && a < x + w - GAP && b < h - GAP && within(on(a, b, y), l), y, [P.overInk, .4, 0]);
        dashed(next, [[m, h], [m, height(m)], [x + w, height(m)]].map(([a, b]) => { const [X, Z] = on(a, b, y + .01); return [X, y + .01, Z]; }), [P.overInk, 1.5, 0]); change(next, one, y + .01);   // where the next cut would run
      }
    });
    yield thing('over', p, { player: 'over' }); yield thing('over', rules, { player: 'squares', bare: true }); yield thing('off', next, { from: NEAR, bare: true });
  }

  /* ---- The curve: the wall itself, and a stud wherever a slice takes its height from it. On the page both are ink. ---- */
  const coral = { top: P.wall, side: P.wallSide, deep: P.deep }, edge = [P.wallInk, 1.5, 0], THICK = phone ? 3.6 : 4.3, LAP = .01;   // LAP: so far do two pieces lie on each other that meet, so that nothing shines through between them
  {
    const p = pile(), low = pile(); raise(p, ridge(0, LAST), 0, HALF, { ...coral, pen: edge, sides: [1] }); raise(p, ridge(0, STEEP), -HALF, LAP, { ...coral, pen: edge, sides: [0] }); raise(p, ridge(STEEP, LAST), -HALF, LAP, { ...coral, deep: P.wallSide, foot: high - .02, ink: P.grey, pen: edge, sides: [0] });
    // From where it ends the curve goes on down to the axis on the front of the figure.
    const curve = along(LAST, END, 30, (x) => [X + x * U, 0, Z - height(x) * U]), [end] = cutOff(along(STEEP, END, 200, (x) => on(x, height(x), high))).reduce((a, b) => (a[0] > b[0] ? a : b)), z = FRONT + HALF, to = upright(L, z), rims = [HALF, 0, -HALF].map((d) => beside(curve, d * 1.1).map(([x, , z]) => to(x, z)));
    face(low, { outer: keep([...along(2.6, END, 60, (x) => stand(X + x * U, Z - height(x) * U)), stand(X + 2.6 * U, Z)], ([a]) => a - end + LAP) }, FRONT + FACE * 1.5, P.wallSide, P.grey);
    [0, P.grey].forEach((ink, i) => { face(low, { outer: [...rims[i], ...rims[i + 1].slice().reverse()] }, z, P.wallFront, ink); low.pen(rims[i * 2].map(([a, b]) => [a, b, z]), edge); });
    for (const { x, w } of all) printed(p, on, along(x, x + w, 40, (t) => [t, height(t)]).filter(([a, b]) => all.every((q) => hyp(q.x - a, q.h - b) * U > STUD)), THICK);
    yield thing('curve', p); yield thing('curve', low, { bare: true }); yield { part: 'stud', ...crowd(pile().sheet(disc(0, 0, STUD, 28), { y: .06, t: .06, top: WHITE, side: P.rulerSide, ink: 0, pen: [INK, 1.3, 1.4], bevel: .012 }), Array(CUTS[2]).fill({})), player: 'studs', bare: true };
  }

  /* ---- The axes: two white rulers with an arrow, and the numbers beside them. ---- */
  {
    const p = pile(), wide = .17, ruler = (a, b) => p.sheet(box(up(...a, AXIS), up(...b, AXIS)), { y: AXIS, t: .05, top: P.ruler, side: P.rulerSide, ink: 0 }), RIGHT = (phone ? 3.2 : 3.17) * U, HIGH = (phone ? 2.27 : 2.16) * U;
    ruler([X - wide, Z], [X + RIGHT - .1, Z + wide]); ruler([X - wide, Z - HIGH + .1], [X, Z + wide]);
    const LINE = AXIS + .03, mark = (l, pen) => p.pen(l.map(([x, z]) => { const [a, b] = up(x, z, LINE); return [a, LINE, b]; }), pen);   // LINE: how high the lines lie: a little over the rulers, and before the fronts that stand along the x axis
    mark([[X, Z + wide], [X, Z - HIGH - .06]], [INK, 1.3, 1.6]); mark([[X - wide, Z], [X + RIGHT + .06, Z]], [INK, 2.6, 0]); for (const [a, b] of [[-wide, -STUD], [STUD, RIGHT + .06]]) printed(p, on, [[a / U, 0], [b / U, 0]], 1.6);   // on the page the x axis runs over everything but the stud
    for (let i = 0; i <= 12; i++) mark([[X + i * U / 4, Z], [X + i * U / 4, Z + (i % 4 ? .07 : .14)]], [INK, .7, i % 4 ? .7 : 1.1]); for (let i = 0; i <= 8; i++) mark([[X, Z - i * U / 4], [X - (i % 4 ? .07 : .14), Z - i * U / 4]], [INK, .7, i % 4 ? .7 : 1.1]);
    const arrow = (x, z, dx, dz) => p.sheet(shape([[x + dx * .2, z + dz * .2], [x - dz * .075, z + dx * .075], [x + dx * .04, z + dz * .04], [x + dz * .075, z - dx * .075]].map(([a, b]) => up(a, b, AXIS))), { y: AXIS + .01, t: .05, top: INK, ink: 1 });
    arrow(X + RIGHT, Z, 1, 0); arrow(X, Z - HIGH, 0, -1);
    [0, 1, 2, 3].forEach((n) => type(p, `${n}`, X + n * U, Z + wide + .37, .37, .5)); type(p, 'x', X + RIGHT + .02, Z + wide + .28, .42, .5);
    const one = pile(), says = pile(); [one, says].forEach((to, i) => type(to, `${i + 1}`, X - wide - .2, Z - (i + 1) * U + .12, .37, .5)); type(says, 'y', X - .32, Z - HIGH, .42, .5); type(says, 'y = ½x²(3 − x)', X + (phone ? .15 : .13) * U, Z - (phone ? 2.16 : 1.98) * U, phone ? .37 : .42);
    yield thing('axis', p); yield thing('axis', one, { upto: CLOSE, bare: true }); yield thing('axis', says, { upto: NEAR, bare: true });
  }

  /* ---- The tray: it holds as much as the wall along the curve does. In it the same slices, each made as wide as the tray; what is missing is left open. ---- */
  {
    const [X, , V] = L.sums, [A, B] = lying ? [EXACT, 1] : [1, EXACT], place = places(L, L.sums), Z = L.sums[1], FOOT = place(0, 0, AXIS)[1], at = (a, b, h) => { const [x, z] = place(a, b, h); return [x, Math.min(z, FOOT)]; }, w = HALF * 2 / V, y = tray + EDGE, full = sum(FIRST);   // a: to the right, b: upwards on the page
    const p = pile(), q = pile(), rules = pile(), words = pile(), leaves = pile(), run = (u, v = 1) => (lying ? [u, v] : [v, u]);
    p.sheet(box(at(0, 0, y), at(A, B, y)), { y: AXIS, t: .03, top: P.deep, ink: 0, bevel: 0 });
    p.sheet(shape([[-w, 0], [-w, B + w], [A + w, B + w], [A + w, 0], [A, 0], [A, B], [0, B], [0, 0]].map(([a, b]) => at(a, b, y))), { y, t: y - AXIS, top: P.wall, side: P.wallSide, ink: 0, bevel: 0, pen: [P.wallInk, 1.5, 0] });
    { const [l] = at(-w, 0, y), [r] = at(A + w, 0, y); p.sheet(box([l, FOOT], [r, FOOT + HALF * 1.6]), { y: .11, t: .11, top: P.wall, side: P.wallSide, ink: 0, bevel: 0, pen: [P.wallInk, 1.3, 0] }); }
    // Their fronts, once more, because on the page they are bounded by the lines of the tray, and not by upright ones.
    const front = (p, a, b, h, c) => { const [[l], [r]] = [at(a, 0, y), at(b, 0, y)], from = beyond(L, X), upto = beyond(L, X + (lying ? full : A) * V), not = (f) => (q) => -f(q), all = [[l, 0], [r, 0], [r, h], [l, h]]; for (const [ink, piece] of [[0, keep(all, not(from))], [P.grey, keep(keep(all, from), not(upto))], [0, keep(all, upto)]]) if (piece.length > 2) face(p, { outer: piece }, FOOT + FACE, c, ink); };
    front(p, -w, 0, y, P.wallSide); front(q, 0, lying ? full : 1, tray, P.sliceSide); front(p, A, A + w, y, P.wallSide);
    p.sheet(box([at(A, 0, y)[0], FOOT - .4], [X + A * V, FOOT]), { y: .006, t: .004, top: PAGE, ink: P.grey, bevel: 0 });   // where it stands back from its line on the page
    const e = .018 / V; for (const [a, b, c, d] of [[-e, 0, A + e, 0], [-e, B, A + e, B], [0, -e, 0, B + e], [A, -e, A, B + e]]) printed(p, place, [[a, b], [c, d]], THICK);
    hatch(p, lying ? [full, EXACT] : [0, 1], lying ? [() => 0, () => 1] : [() => full, () => EXACT], -1, place);
    q.sheet(box(at(...run(0, 0), tray - .01), at(...run(full, 1), tray - .01)), core(tray));
    let u = 0; const low = lying ? 0 : keep([[0, 0], [0, 1]], ([, b]) => FOOT - place(0, b, tray)[1] - 1e-9)[0][1];   // where the top of the lowest slice begins
    for (const { x, w, h } of lying ? all : [...all].reverse()) if (h) {
      const long = w * h, g = Math.min(.014, long / 12), from = u + (u ? g : 0), upto = u + long - g, first = x / w * LEAVES, strip = (a, b, h = tray) => box(at(...run(a, 0), h), at(...run(b, 1), h));
      for (let j = 0; j < LEAVES; j++) { const [a, b] = [j, j + 1].map((k) => mix(from, upto, k / LEAVES)); if (at(...run(b), tray)[1] === FOOT && !lying) continue; leaf(q, first + (lying ? j : LEAVES - 1 - j), strip(a, b).outer, tray); if (j) leaves.pen([0, 1].map((v) => { const [x, z] = at(...run(a, v), tray); return [x, tray, z]; }), hair); }
      q.pen(strip(from, upto).outer.map(([x, z]) => [x, tray, z]), [INK, 1.1, 0], true); if (u + long < full) printed(q, place, [run(u + long, 0), run(u + long, 1)], 1.2);
      if (lying) for (const a of [from, upto]) { const [x] = at(a, 0, tray); if (a) q.pen([[x, tray, FOOT + FACE], [x, AXIS, FOOT + FACE]], [INK, .9, 0]); }
      squares(rules, place, [A, B], ([a, b]) => { const v = lying ? a : b; return v > from + .01 && v < upto - .01 && place(a, b, tray)[1] < FOOT; }, tray, grid);
      if (!lying) { const size = long > .4 ? .36 : .225; words.one(x / w); type(words, told(long), X + V / 2, Z - mix(Math.max(from, low), upto, .5) * V + size * .345, size, .5, { h: tray + .012, top: P.number }); } u += long;
    }
    squares(q, place, [A, B], ([a, b]) => (lying ? a : b) < full, PRINT, [INK, 0, P.squares]);
    yield thing('exact', p); yield thing('sum', q, { player: 'five' }); yield thing('sum', rules, { player: 'marks', bare: true }); if (!lying) yield thing('sum', words, { player: 'areas', bare: true }); yield thing('sum', leaves, { from: NEAR });
  }

  /* ---- What moves when the slices are cut thinner: boxes. Each is one unit large, and the story says where it stands and how large it is. Of the leaves one sees the lids; the blocks under them only throw the shadow. ---- */
  {
    const block = (top, side = top, print = top, pen) => pile().sheet(box([0, 0], [1, 1]), { y: 1, t: 1, top, side, print, ink: 0, bevel: 0, pen }), lines = (...l) => pile().pen(l, [INK, 1.1, 0]), many = (part, player, n, p, use) => ({ part, ...crowd(p, Array(n).fill({ size: 0 })), player, ...use }), slice = () => lid(pile(), box([0, 0], [1, 1]).outer, 1, WHITE, 0, BLUE[0]);
    const end = [[0, 1, 0], [1, 1, 0]], left = [[0, 1, 0], [0, 1, 1], [0, 0, 1]], right = [[1, 1, 0], [1, 1, 1], [1, 0, 1]];
    yield many('slice', 'leaves', THIN, slice(), { bare: true }); yield many('slice', 'leaves', THIN, block(WHITE), { upto: 0 }); yield many('slice', 'fronts', LEAVES + 8, block(P.sliceSide).pen([[0, 1, 1], [1, 1, 1]], [INK, 1.1, 0]), { bare: true }); yield many('slice', 'ends', THIN, lines(...end)); yield many('slice', 'sides', THIN, lines(...left)); yield many('slice', 'slots', FIRST * 2, block(DEEP, DEEP, BLUE[0]), { bare: true }); yield many('sum', 'gaps', FIRST, block(DEEP, DEEP, BLUE[0]), { bare: true });
    yield many('sum', 'strips', THIN, slice(), { bare: true }); yield many('sum', 'joints', THIN, lines(...(lying ? right : end))); yield many('sum', 'body', 1, block(P.sliceSide, P.sliceSide, P.sliceSide, [INK, 1.1, 0])); yield many('sum', 'plates', FIRST, block(WHITE, WHITE, BLUE[0], [INK, 1.1, 0])); yield many('story', 'knives', THIN * 2, block(P.yellow, P.yellowSide), { bare: true });
  }
}
