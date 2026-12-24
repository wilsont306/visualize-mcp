// Cuts the area under a curve out of sheets. Runs in the worker; the plan has the numbers and says where everything lies.
import { Pile, disc, hyp, mix, random, tint, steps } from '../sheets.js';
import { AXIS, DOWN, END, EXACT, FIRST, HIGH, THIN, UP, WIRE, gain, height, letters, lift, places, plan, slices, sum, told } from '../plans/area.js';

const INK = 0x1f2f57, P = {
  slice: [0xc3d6fd, 0x5a80da], sliceInk: 0x2f4c9a, slicePrint: 0xb9ccf5, floor: 0x40589a, number: 0x13224f, missed: [0xffe9df, 0xc23a34], missedInk: 0x8e2f2f, missedPrint: 0xf5baaa, over: [0xfef0d2, 0xd18f3e], overInk: 0x74480f, overPrint: 0xf7dba6,
  slices: .14,                          // how grey they are printed
  wire: 0x2a4386, ruler: 0xf6f8fd, rulerSide: 0xd3def2,
};
const LEAVES = THIN / FIRST;            // how many of the thinnest slices make one of the first
const BANDS = [0, .045, .105, .18, .27];   // how far from the curve each step begins
const NEAR = 105;                      // from how many pixels to a unit the small print shows
const PRINT = HIGH + UP + .03, STUD = .036;   // where the lines are that are only on the page: over everything; and the room they leave for the studs
const SHEET = .06;                      // how thick the sheets are that everything is cut from
const area = (l) => { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += l[j][0] * l[i][1] - l[i][0] * l[j][1]; return s; };
const shape = (outer) => ({ outer: area(outer) > 0 ? outer : outer.slice().reverse(), holes: [] }), box = ([x0, z0], [x1, z1]) => shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const along = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(mix(a, b, i / n)));

export function* parts(phone) {
  const L = plan(phone), pile = () => new Pile(), up = lift(L), S = L.graph[2] / 2.4, rnd = random(5), all = slices(FIRST), on = places(L, L.graph);
  const thing = (part, p, use) => ({ part, ...p.arrays, ...use }), curve = (a, b, h, n = Math.max(2, Math.round((b - a) * 40))) => along(a, b, n, (x) => on(x, height(x), h));
  // Seen from the front a thing shows its thickness. What is seen of it, front and top, is its shape on the page: so its front stands on the axis, and what the top would have in front of that is cut off.
  const FRONT = on(0, 0, AXIS)[1], cutOff = (l) => l.flatMap((a, i) => { const b = l[(i + 1) % l.length], over = (q) => q[1] > FRONT + 1e-6, t = (FRONT - a[1]) / (b[1] - a[1]), at = [mix(a[0], b[0], t), FRONT]; return over(a) ? (over(b) ? [] : [at]) : over(b) ? [a, at] : [a]; });
  // how high a thing can be at x without being seen over the curve
  const below = (x) => { const [a, b] = [0, 1].map((h) => on(x, height(x), h)[1]); return (FRONT - a) / (b - a); };
  // Sheets that reach from y down by t, all of one shape, or of `shape(y)`. `side`: the two colours of their edges.
  const stack = (p, what, { y, t, side, pen, ...use }) => { const n = Math.max(1, Math.round(t / SHEET)); for (let k = 0; k < n; k++) { const l = cutOff(typeof what === 'function' ? what(y - k * t / n) : what); if (l.length > 2) p.sheet(shape(l), { ...use, y: y - k * t / n, t: t / n, side: side[k % 2], pen: k ? undefined : pen, bevel: .007 }); } };
  // A line that is only printed on the page, through places [x, y] of a figure; and hatching of what lies between two heights at each x.
  const printed = (p, of, l, ink, weight) => p.pen(l.map(([a, b]) => { const [x, z] = of(a, b, PRINT); return [x, PRINT, z]; }), [ink, 0, weight]);
  const dashed = (p, l, pen) => l.slice(1).forEach((b, i) => { const a = l[i], n = Math.max(1, Math.round(hyp(b[0] - a[0], b[2] - a[2]) / .07)); for (let k = 0; k < n; k++) p.pen([k + .15, k + .75].map((q) => a.map((v, c) => mix(v, b[c], q / n))), pen); });
  const hatch = (p, [a, b], [low, high], ink, way = 1, of = on) => {
    const w = b - a, from = Math.min(...along(a, b, 20, low)), e = Math.max(...along(a, b, 20, high)) - from;
    for (let q = .04; q < w + e; q += .062) { let run = []; for (const [x, y] of [...along(0, 1, 80, (t) => [way > 0 ? a + q - t * e : b - q + t * e, from + t * e]), [b + 1, 0]]) if (x >= a && x <= b && y >= low(x) && y <= high(x) && (of !== on || all.every((q) => hyp(q.x - x, q.h - y) > STUD))) run.push([x, y]); else { if (run.length > 1) printed(p, of, [run[0], run.at(-1)], ink, .7); run = []; } }
  };
  // Letters that lie at a height, a little thick.
  const type = (p, text, x, z, size, middle, { h = .045, t = .035, top = INK } = {}) => {
    const loops = letters(text, x, z, size, middle).map((l) => l.map(([x, z]) => up(x, z, h))), holds = (o, [x, z]) => { const xs = o.map((q) => q[0]), zs = o.map((q) => q[1]); return x > Math.min(...xs) && x < Math.max(...xs) && z > Math.min(...zs) && z < Math.max(...zs); };
    p.sheet(loops.filter((l) => area(l) > 0).map((o) => ({ outer: o, holes: loops.filter((l) => area(l) < 0 && holds(o, l[0])) })), { y: h, t, top, side: tint(top, 0xffffff, .12), print: INK, ink: 1, bevel: Math.min(.006, t / 3) });
  };

  // In small print what the next cut would add to a slice, or take away from it, in the corner that it would fill or cut off.
  const change = (p, one, y) => { const by = gain(one), { x, w, h } = one, [X, Z, U] = L.graph; type(p, `${by > 0 ? '+' : '−'}${told(Math.abs(by))}`, X + (x + w * .75) * U, Z - (Math.min(h, height(x + w / 2)) + .025) * U, .125 * S, .5, { h: y + .012, t: .01, top: by > 0 ? P.missedInk : P.overInk }); };

  // The corner between a slice and the curve, over it (side 1) or under it (-1). `near`: only what is no further than d from the curve; otherwise only what is further. `tuck`: how far it goes on under the boards beside it.
  const corner = ({ x, w, h }, side, d, near, tuck = 0) => {
    const b = x + w, low = h ? h - tuck : 0, line = along(Math.max(0, x - .1), Math.min(END, b + .3), 160, (t) => { const s = t * (END - 1.5 * t), k = side * d / hyp(1, s); return [t - s * k, height(t) + k]; }).filter(([p, q]) => p >= x && p <= b + tuck && side * (h - q) >= -tuck);
    const rim = along(x, b + tuck, 40, (t) => [t, t > END ? 0 : height(t)]), end = [b + tuck, low], first = [x, low]; if (line.length < 2) return near ? [...rim, end, first] : [];
    return near ? [...rim, [b + tuck, line.at(-1)[1]], ...line.reverse(), [line.at(-1)[0], low], first] : [[line[0][0], low], ...line, [b + tuck, line.at(-1)[1]], end];
  };

  /* ---- The missed corners: under the curve and above the slice. They go down in steps from the curve. ---- */
  {
    const p = pile(), next = pile(), n = BANDS.length, tone = steps(...P.missed, n), deep = (k) => HIGH - .02 - (DOWN - .02) * k / (n - 1);
    for (const one of all) if (height(one.x + one.w) > one.h) {
      BANDS.forEach((_, k) => { const y = deep(k), l = corner(one, -1, BANDS[k + 1] ?? 9, true, one.h ? .02 : .002), at = (y) => l.map(([a, b]) => on(a, b, y)); stack(p, one.h ? at(y) : at, { y, t: one.h && k < n - 1 ? DOWN / (n - 1) + .02 : y - AXIS, top: tone[k], side: [tint(tone[k], 0xffffff, .35), tint(tone[k], P.missed[1], .3)], print: P.missedPrint, ink: 0, pen: [P.missedInk, .4, 0] }); });
      hatch(p, [one.x, one.x + one.w], [() => one.h, height], P.missedInk, -1);
      // where the next board would stand, once this slice is cut in two
      const { x, w, h } = one, m = x + w / 2, y = HIGH + .01, rim = [[m, h], [m, height(m)], [x + w, height(m)]]; dashed(next, rim.map(([a, b]) => { const [X, Z] = on(a, b, y); return [X, y, Z]; }), [P.sliceInk, 1.5, 0]); if (h) change(next, one, HIGH);
    }
    yield thing('missed', p); yield thing('next', next, { from: NEAR, bare: true });
  }

  /* ---- The slices: each a board of sixteen thin leaves side by side, which are the slices of the last cut. The more area, the deeper its blue. ---- */
  const GAP = .008, blue = (a) => tint(...P.slice, a), leaf = (c) => tint(c, rnd() > .5 ? 0xffffff : P.sliceInk, rnd() * .16), use = (c) => { const top = leaf(c); return { top, side: tint(top, 0xffffff, .25), print: P.slicePrint, ink: P.slices, bevel: 0 }; }, hair = [P.sliceInk, .35, 0];
  const number = (p, a, x, z, size) => type(p, told(a), x, z, size, .5, { h: HIGH + .02, t: .012, top: P.number });
  {
    const p = pile(), words = pile(), sums = pile(), [X, Z, U] = L.graph, upto = (x) => Math.min(HIGH, below(x));
    p.sheet(shape(cutOff([...curve(0, END, AXIS), on(END, 0, AXIS), on(0, 0, AXIS)])), { y: AXIS, t: .03, top: P.floor, print: P.slicePrint, ink: P.slices, bevel: 0 });
    for (const { x, w, h } of all) if (h) {
      const falls = height(x + w) < h, a = x + GAP, b = x + w - GAP, c = blue(w * h), top = (t) => on(t, falls ? height(t) : h, HIGH);
      for (let j = 0; j < LEAVES; j++) {
        const [from, to] = [j, j + 1].map((k) => mix(a, b, k / LEAVES)), y = falls ? upto(to) : HIGH, [l, r] = [top(from), top(to)]; if (y < AXIS + .02) continue;
        p.sheet(shape(cutOff([l, r, [r[0], FRONT], [l[0], FRONT]])), { y, t: y - AXIS, ...use(c) }); if (j) p.pen([[l[0], y, l[1]], [l[0], y, FRONT], [l[0], AXIS, FRONT]], hair);
      }
      const [l, r] = [top(a), top(b)]; for (const [q, z] of [l, r]) if (z < FRONT) p.pen([[q, HIGH, z], [q, HIGH, FRONT], [q, AXIS, FRONT]], [INK, 1, 0]); if (!falls) p.pen([l, r].map(([x, z]) => [x, HIGH, z]), [INK, 1.2, 0]); p.pen([[l[0], HIGH, FRONT], [r[0], HIGH, FRONT]], [P.sliceInk, .8, 0]);
      const g = .014; p.pen([[l[0] + g, HIGH, FRONT], [l[0] + g, HIGH, l[1] + g], [r[0], HIGH, r[1] + g]].slice(0, falls ? 2 : 3), [0xffffff, 1, 0]);
      printed(p, on, [[x, 0], [x, h - STUD]], INK, 1.2); printed(p, on, [[x + STUD, h], [x + w, h], [x + w, falls ? height(x + w) + STUD * (x + w < END) : 0]], INK, 1.2); if (h > (phone ? .5 : 0)) type(sums, `½ × ${h}`, X + (x + w / 2) * U, Z - (phone ? .31 : .235) * U, .13 * S, .5, { h: HIGH + .02, t: .012, top: P.number }); number(words, w * h, X + (x + w * (falls && x + w === END ? .46 : .5)) * U, Z - (phone ? .185 : .11) * U, .36 * S);
    }
    yield thing('slice', p); yield thing('slice', words, { bare: true }); yield thing('slice', sums, { bare: true, from: NEAR });
  }

  /* ---- Too much: what a slice has above the curve. It goes up in steps from the curve. ---- */
  {
    const p = pile(), next = pile(), n = BANDS.length, tone = steps(...P.over, n), high = (k) => HIGH + UP * k / (n - 1), ROOM = .012;   // … beside the wire
    for (const one of all) if (height(one.x + one.w) < one.h) {
      BANDS.forEach((d, k) => { const y = high(k), l = corner(one, 1, d + ROOM), at = (y) => l.map(([a, b]) => on(a, b, y)); if (l.length) stack(p, k ? at(y) : at, { y, t: k ? UP / (n - 1) + .01 : HIGH, top: tone[k], side: [tint(tone[k], 0xffffff, .4), tint(tone[k], P.over[1], .3)], print: P.overPrint, ink: 0, pen: [P.overInk, .4, 0] }); });
      const { x, w, h } = one, m = x + w / 2, y = high(n - 1) + .01; hatch(p, [x, x + w], [height, () => h], P.overInk);
      dashed(next, [[m, h], [m, height(m)], [x + w, height(m)]].map(([a, b]) => { const [X, Z] = on(a, b, y); return [X, y, Z]; }), [P.overInk, 1.5, 0]); change(next, one, y);   // where the next cut would run
    }
    yield thing('over', p); yield thing('off', next, { from: NEAR, bare: true });
  }

  /* ---- The curve: a wire over it all, down to the axis at both ends, and a stud wherever a slice takes its height from it. ---- */
  const wire = { top: P.wire, print: INK, ink: 1, sides: 8 };
  {
    const p = pile(), studs = pile(), tall = (x) => WIRE - HIGH + Math.min(HIGH, below(x)); p.rod(along(0, END, 150, (a) => { const y = tall(a), [x, z] = on(a, height(a), y); return [x, y, z]; }), .030, wire);
    for (const { x, h } of all) { const y = tall(x) + (x ? .10 : .06), [X, Z] = on(x, h, y); studs.sheet(disc(X, Z, .07, 24), { y, t: .05, top: 0xffffff, side: 0xd3def2, ink: 0, pen: [INK, 1.3, 1.4], bevel: .012 }); }
    yield thing('curve', p, { bare: true }); yield thing('curve', studs, { bare: true });
  }

  /* ---- The axes: two white rulers with an arrow, and the numbers beside them. ---- */
  {
    const p = pile(), [X, Z, U] = L.graph, wide = .17, ruler = (a, b) => p.sheet(box(up(...a, AXIS), up(...b, AXIS)), { y: AXIS, t: .05, top: P.ruler, side: P.rulerSide, ink: 0 });
    ruler([X - wide, Z], [X + 3.22 * U, Z + wide]); ruler([X - wide, Z - 2.16 * U], [X, Z + wide]);
    const mark = (l, pen) => p.pen(l.map(([x, z]) => { const [a, b] = up(x, z, AXIS); return [a, AXIS, b]; }), pen);
    mark([[X - wide, Z], [X + 3.3 * U, Z]], [INK, 1.3, 1.6]); mark([[X, Z + wide], [X, Z - 2.24 * U]], [INK, 1.3, 1.6]);
    for (let i = 0; i <= 12; i++) mark([[X + i * U / 4, Z], [X + i * U / 4, Z + (i % 4 ? .07 : .14)]], [INK, .7, i % 4 ? .7 : 1.1]); for (let i = 0; i <= 8; i++) mark([[X, Z - i * U / 4], [X - (i % 4 ? .07 : .14), Z - i * U / 4]], [INK, .7, i % 4 ? .7 : 1.1]);
    const arrow = (x, z, dx, dz) => p.sheet(shape([[x + dx * .2, z + dz * .2], [x - dz * .075, z + dx * .075], [x + dx * .04, z + dz * .04], [x + dz * .075, z - dx * .075]].map(([a, b]) => up(a, b, AXIS))), { y: AXIS + .01, t: .05, top: INK, ink: 1 });
    arrow(X + 3.3 * U, Z, 1, 0); arrow(X, Z - 2.24 * U, 0, -1);
    [0, 1, 2, 3].forEach((n) => type(p, `${n}`, X + n * U, Z + wide + .37, .37, .5)); [1, 2].forEach((n) => type(p, `${n}`, X - wide - .2, Z - n * U + .12, .37, .5)); type(p, 'x', X + 3.3 * U + .14, Z + wide + .28, .42, .5); type(p, 'y', X - .32, Z - 2.24 * U, .42, .5);
    type(p, 'y = ½x²(3 − x)', X + (phone ? .08 : .13) * U, Z - (phone ? 2.44 : 2.03) * U, phone ? .39 : .42);
    yield thing('axis', p);
  }

  /* ---- The tray: as large as the area under the curve, and in it the same slices, each made as wide as the tray. ---- */
  {
    const { lying } = L, [X, Z, V] = L.sums, place = places(L, L.sums), to = (u, v, h) => (lying ? place(u, v, h) : place(v, u, h));   // u: along the tray, v: across it
    // Standing, the tray is to the right of the reader, who sees the thickness of its left side as well.
    const [LEFT, FRONT] = place(0, 0, AXIS), at = (u, v, h) => { const [x, z] = to(u, v, h); return [lying ? x : Math.max(x, LEFT), Math.min(z, FRONT)]; }, FAR = lying ? 1 : .975, LAST = lying ? EXACT - .02 : EXACT;
    const p = pile(), q = pile(), words = pile(), frame = pile(), low = HIGH - .07, gap = { top: P.missed[1], side: tint(P.missed[1], 0xffffff, .3), print: P.missedPrint, ink: 0 };
    // What is still missing: a floor beside the slices, and on it a block that stands nearly as high as they do, where the reader does not see its side.
    const full = sum(FIRST), side = lying ? 0 : (HIGH - AXIS) * .4 / V; q.sheet(box(at(full, 0, AXIS), at(0, FAR, AXIS)), { y: AXIS, t: .03, top: P.floor, print: P.slicePrint, ink: P.slices, bevel: 0 });
    p.sheet(box(at(full, FAR, AXIS), at(LAST, 0, AXIS)), { y: AXIS, t: .03, ...gap }).sheet(box(at(full, FAR, low), at(LAST, side, low)), { y: low, t: low - AXIS, ...gap }); hatch(p, lying ? [full, EXACT] : [0, 1], lying ? [() => 0, () => 1] : [() => full, () => EXACT], P.missedInk, -1, place);
    let u = 0; for (const { w, h } of all) if (h) {
      const a = w * h, c = blue(a), g = Math.min(.016, a / 12), from = u + (lying || u ? g : 0), upto = u + a - g, strip = (a, b, h = HIGH) => box(at(a, 0, h), at(b, FAR, h)), edge = (u) => [0, FAR].map((v) => at(u, v, HIGH));
      for (let j = 0; j < LEAVES; j++) {
        const [a, b] = [j, j + 1].map((k) => mix(from, upto, k / LEAVES)); q.sheet(strip(a, b), { y: HIGH, t: HIGH - AXIS, ...use(c) });
        if (j) { const [[x, z], [s, t]] = edge(a); q.pen([[x, AXIS, z], [x, HIGH, z], [s, HIGH, t]], hair); }
      }
      const [[x0, z0], [x1, z1]] = edge(from), [[x2, z2], [x3, z3]] = edge(upto); q.pen([[x0, z0], [x1, z1], [x3, z3], [x2, z2]].map(([x, z]) => [x, HIGH, z]), [INK, 1, 0], true); for (const [x, z] of [[x0, z0], lying || !u ? (lying ? [x2, z2] : [x1, z1]) : [x2, z2]]) q.pen([[x, HIGH, z], [x, AXIS, z]], [INK, .9, 0]);
      printed(q, to, [[u + a, 0], [u + a, 1]], INK, 1.2);
      const long = a * V, size = lying ? Math.min(.33, (long - .1) / 2.65) : .36, middle = u + a / 2; if (long > .5) number(words, a, X + (lying ? middle : .5) * V, Z - (lying ? .5 : middle) * V + size * .32, size); u += a;
    }
    const c = [[0, 0], [EXACT, 0], [EXACT, 1], [0, 1]].map(([u, v]) => { const y = (lying ? v : u) ? WIRE : AXIS + .03, [x, z] = to(u, v, y); return [x, y, z]; }); for (let i = 0; i < 4; i++) frame.rod([c[i], c[(i + 1) % 4]], .030, wire);
    yield thing('exact', p); yield thing('sum', q); yield thing('sum', words, { bare: true }); yield thing('exact', frame);
  }
}
