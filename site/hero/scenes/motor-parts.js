// Cuts an electric motor, open across its shaft, out of sheets. Runs in the worker; the plan says where everything lies.
import { Pile, V, TAU, mix, steps, tint } from '../sheets.js';
import { letters, shapes } from '../letters.js';
import { CELL, CORE, FLOOR, LINES, SLEEVE, SPRING, UP, WALL, WIRE, WIRES, around, arrow, brush, cable, can, cell, circle, current, half, holder, lead, magnet, place, plan, pole, push, rise, rule, shaft, sight, sign, spin, turn, wall } from '../plans/motor.js';

// One box of pigments: [deep, pale] of each family, and the colour its lines are drawn in (of the poles the third one). North is red and south is blue; whatever the current runs through is gold; the field is violet, the push green.
// NEAR: how far off the reader stands when what is only there up close begins to come, and when it has.
const NEAR = [5.1, 4.85], INK = 0x1f2f57, P = {
  N: [0xb8463f, 0xee8f7f, 0x7a2323], S: [0x5577c4, 0xa9c0ee, 0x243c80], gold: [0xc98a3c, 0xf3cd92], goldInk: 0x74480f, field: [0x6f69b5, 0x9a95d2], fieldInk: 0x57519a, push: [0x3d8f86, 0x86cbbd], pushInk: 0x0f4744,
  steel: [0x9cb3da, 0xf7f9fe], steelInk: 0x5d77a8, rim: 0xf6f8fd, floor: 0xd3dff3, cream: [0xe6d5a6, 0xfaf1d8], creamInk: 0x7d6a35, carbon: [0x55607f, 0x7f8aa8],
};

export function* parts(phone) {
  const L = plan(phone), pile = () => new Pile(), thing = (part, p, use) => ({ part, ...p.arrays, ...use });
  // What lies on the page at [u, v] from the shaft, there where one sees it so high up. A thing goes straight down from its upper face.
  const spot = (p, h) => place(L, p, h), at = (h) => (p) => { const [x, , z] = spot(p, h); return [x, z]; }, on = ({ outer, holes }, h) => ({ outer: outer.map(at(h)), holes: holes.map((l) => l.map(at(h))) }), beside = ({ outer, holes }, u) => ({ outer: outer.map(([a, b]) => [a + u, b]), holes });
  const print = (p, words, u, v, size, h, top = INK) => { for (const s of shapes(letters(words, u, v + size * rise(words), size, .5))) p.sheet(on(s, h), { y: h, t: .02, top, side: top, bevel: .003 }); };
  // A wire as a pen draws it: round, with a line along either side of it as the reader sees them, except where it goes straight away from him. `miss`: at which of its points there is no line either
  const wire = (p, points, r, { top, print, pen, sides = 8, miss = () => false }) => { const l = points.map((q) => V(...q)), thick = typeof r === 'function' ? r : () => r; p.rod(points, r, { top, print, sides }); const rims = [[[], []]]; l.forEach((q, i) => { const side = l[Math.min(l.length - 1, i + 1)].clone().sub(l[Math.max(0, i - 1)]).normalize().cross(sight(L, q)); if (side.length() < .42 || miss(Math.min(i, l.length - 1 - i))) { if (rims.at(-1)[0].length) rims.push([[], []]); return; } side.setLength(thick(i / (l.length - 1))); rims.at(-1)[0].push(q.clone().add(side).toArray()); rims.at(-1)[1].push(q.clone().sub(side).toArray()); }); for (const rim of rims.flat()) if (rim.length > 1) p.pen(rim, pen); };
  const dart = (p, [from, to], { top, print, pen }) => { const a = V(...from), b = V(...to), n = a.clone().lerp(b, 1 - .2 / a.distanceTo(b)); wire(p, [a.toArray(), n.toArray()], .03, { top, print, pen, sides: 10 }); wire(p, [n.toArray(), b.toArray()], (t) => .085 * (1 - t), { top, print, pen, sides: 14 }); wire(p, [n.toArray(), n.clone().lerp(b, -.012).toArray()], (t) => .085 * (1 - t), { top, print, pen, sides: 14 }); };   // an arrow that stands in space

  /* The housing: a rim of thin steel, and inside it goes down to a pale floor */
  {
    const rim = pile(), bowl = pile(), h = UP.housing, n = 5, tone = steps(0xeef3fb, P.steel[0], n + 1);
    rim.sheet(on(wall(), h), { y: h, t: .055, top: P.rim, side: 0xd3def2, print: 0xe4ebf8, pen: [INK, 1.5, 1.7] });
    for (let i = 0; i < n; i++) bowl.sheet(on(wall(i % 2 ? .02 : .034), h), { y: h - .07 - i * .2, t: .185, top: tone[i], side: tint(tone[i], 0xffffff, .45), print: P.floor, bevel: .012, pen: [P.steelInk, .4, 0] });
    bowl.sheet(on({ outer: can(WALL / 2), holes: [] }, h), { y: FLOOR, t: .03, top: tone.at(-1), print: P.floor }); yield thing('housing', rim); yield thing('housing', bowl);
  }

  /* The magnets: thick curved blocks */
  for (const side of [-1, 1]) {
    const p = pile(), h = UP.magnet, name = pole(side), [deep, pale, ink] = P[name], n = 6, tone = steps(pale, deep, n + 2);
    for (let i = 0; i < n; i++) p.sheet(on(magnet(side, i % 2 ? .014 : 0), h), { y: h - i * .163, t: .15, top: tone[i ? i + 1 : 0], side: tone[i + 1], lip: tint(tone[i], 0xffffff, .35), print: tone[1], pen: i ? [ink, .45, 0] : [ink, 1.3, 1.6] });
    print(p, name, side * 2.57, 0, .62, h + .02); yield thing('magnet', p);
  }

  /* The core: thin sheets of iron, one behind the other, and rivets that hold them */
  {
    const p = pile(), h = UP.core, n = 7, down = .078; for (let i = 0; i < n; i++) p.sheet(on(circle(CORE - (i % 2 ? .014 : 0)), h), { y: h - i * down, t: down * .86, top: i ? 0xa3b4d6 : 0xbccae5, side: i % 2 ? 0x8ea2c9 : 0xcbd7ed, print: 0xd0daed, pen: i ? [P.steelInk, .45, 0] : [INK, 1.4, 1.7] });
    yield thing('core', p);
  }

  /* The coil: its wires, cut through, copper in a skin of varnish; each goes round behind the core and comes back at the other side. A dot says where the current comes towards the reader, and a cross where it goes away. */
  {
    const p = pile(), signs = pile(), h = UP.coil, copper = { top: 0xf0bb73, print: 0xecb974, pen: [P.goldInk, .85, 1], miss: (i) => i > 1 && i < 8 };
    for (const one of WIRES) {
      if (one.side > 0) wire(p, turn(one).map((q) => { const [x, z] = at(h)(q.p); return [x, q.h, z]; }), WIRE, copper);
      const { side, at: c } = one, [u, v] = c, top = h + .012; p.sheet(on(circle(WIRE, c, 22), h), { y: h, t: .05, top: 0xb9742c, side: 0xe0a458, print: 0xe2ab63, bevel: .006, pen: [P.goldInk, 1, 1.25] }).sheet(on(circle(WIRE - .03, c, 20), top), { y: top, t: .014, top: 0xf6d09a, side: 0xe9b873, print: 0xf3cd92, bevel: .004 });
      if (current(side) > 0) signs.sheet(on(circle(.043, c, 14), top + .012), { y: top + .012, t: .012, top: INK, print: INK, bevel: 0 });
      else for (const s of [-1, 1]) { const e = .064, w = .012; signs.sheet(on({ outer: [[-e, -w], [e, -w], [e, w], [-e, w]].map(([a, b]) => [u + (a - s * b) * Math.SQRT1_2, v + (s * a + b) * Math.SQRT1_2]), holes: [] }, top + .012), { y: top + .012, t: .012, top: INK, print: INK, bevel: 0 }); }
    }
    for (const side of [1, -1]) { const l = lead(side, 18); p.strip(l.map((c, i) => spot(c, mix(.52, h + .02, i / (l.length - 1)))), .12, { t: .06, top: 0xecb566, side: P.gold[0], print: P.gold[1], pen: [P.goldInk, 1, 1.25] }); }
    yield thing('coil', p); yield thing('coil', signs, { bare: true });
  }

  /* The ring in two halves on a sleeve that lets no current through, and the shaft */
  {
    const ring = pile(), axle = pile(), h = UP.ring, s = UP.sleeve, a = UP.shaft; for (const side of [1, -1]) for (let i = 0; i < 4; i++) ring.sheet(on(half(side), h), { y: h - i * .08, t: .07, top: i ? 0xd49a4c : 0xf0be78, side: i % 2 ? 0xd9a052 : 0xf3cd92, print: 0xedbb74, pen: i ? [P.goldInk, .45, 0] : [P.goldInk, 1.3, 1.6] });
    axle.sheet(on(circle(SLEEVE), s), { y: s, t: .24, top: P.cream[1], side: P.cream[0], print: 0xf6ecd0, pen: [P.creamInk, .8, 1] });
    for (let i = 0; i < 3; i++) axle.sheet(on(shaft(), a), { y: a - i * .085, t: .075, top: i ? 0xb7c5e0 : 0xdde6f5, side: i % 2 ? 0x9fb1d3 : 0xc3cfe6, print: 0xdbe4f4, pen: [INK, i ? .5 : 1.2, i ? 0 : 1.5] }); axle.sheet(on(circle(.05, [0, 0], 14), a + .004), { y: a + .004, t: .004, top: 0x8ea2c9, print: 0xb7c5e0, bevel: 0 });
    yield thing('commutator', ring); yield thing('shaft', axle);
  }

  /* The brushes, each with its spring, in a holder on the housing */
  {
    const p = pile(), hold = pile(), spring = pile(), h = UP.brush, [a, b] = SPRING, n = 6 * 16;
    for (const end of [-1, 1]) {
      hold.sheet(on(holder(end), UP.holder), { y: UP.holder, t: .3, top: P.cream[1], side: P.cream[0], print: 0xf6ecd0, pen: [P.creamInk, 1, 1.2] });
      for (let i = 0; i < 3; i++) p.sheet(on(brush(end), h), { y: h - i * .085, t: .076, top: i ? P.carbon[0] : 0x626d8c, side: i % 2 ? 0x5a6585 : P.carbon[1], print: 0x6f7a97, pen: i ? [INK, .4, 0] : [INK, 1.2, 1.5] });
      wire(spring, Array.from({ length: n + 1 }, (_, i) => { const w = i / 16 * TAU; return spot([.115 * Math.sin(w), end * mix(a, b, i / n)], .47 + .1 * Math.cos(w)); }), .02, { top: 0xe3a85c, print: 0xedbb74, sides: 6, pen: [P.goldInk, .5, .6] });
    }
    yield thing('brush', p); yield thing('brush', spring); yield thing('holder', hold);
  }

  /* The field: from the north pole into the core, and out of it to the south pole */
  {
    const p = pile(); for (const { k, line, head } of LINES) {
      const by = Math.abs(k) > 2, h = by ? UP.coil + .06 : .3;   // the outermost ones pass beside the coil, and nothing hides them
      p.strip(line.filter(([u, v]) => by || Math.hypot(u, v) > 1.45).map((c) => spot(c, h - .02)), .03, { t: .015, top: P.field[0], pen: [P.fieldInk, .6, .8] });
      p.sheet(on(arrow(head, 0, .2, .17), h), { y: h, t: .03, top: 0x8b86c9, side: P.field[0], print: P.field[1], pen: [P.fieldInk, .9, 1.1], bevel: .006 });
    } yield thing('field', p, { bare: true });
  }

  /* The push on both sides of the coil, and which way all turns by it */
  {
    const p = pile(), q = pile(), h = UP.push; for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) p.sheet(on(arrow(push(side), .17, .38, .42), h), { y: h - i * .06, t: .052, top: i ? P.push[0] : 0x66b3a6, side: i ? P.push[0] : 0x9bd6ca, print: 0x6fbdb0, pen: [P.pushInk, i ? .5 : 1.3, i ? 0 : 1.6] });
      const [r, from, to] = spin(side), y = UP.core + .045; q.sheet(on(around(r, from, to, .1, .3, .3), y), { y, t: .04, top: 0x86cbbd, side: P.push[0], print: 0x9bd6ca, pen: [P.pushInk, 1, 1.2] });
    } yield thing('push', p); yield thing('push', q);
    const three = { field: { top: 0x8b86c9, print: P.field[1], pen: [P.fieldInk, .8, 1] }, current: { top: 0xffc862, print: 0xf7c86a, pen: [P.goldInk, .9, 1.1] }, push: { top: 0x66b3a6, print: 0x6fbdb0, pen: [P.pushInk, .8, 1] } };
    for (const name in three) { const one = pile(); for (const side of [-1, 1]) dart(one, rule(L, side)[name], three[name]); yield thing(name, one, { from: NEAR, bare: true }); }
  }

  /* The battery, or the two ends of the wires where one belongs */
  {
    const wires = pile(), body = pile(), ends = [-1, 1], x = L.battery;
    for (const end of ends) {
      const line = cable(L, end), path = end < 0 ? line.toReversed() : line, run = [0]; path.forEach((c, i) => { if (i) run.push(run[i - 1] + Math.hypot(c[0] - path[i - 1][0], c[1] - path[i - 1][1])); }); const high = (d) => (d < 1 ? UP.cable : mix(UP.cable, x ? .24 : .34, (d - 1) / (run.at(-1) - 1)));
      wires.strip(path.map((c, i) => spot(c, high(run[i]))), .12, { t: .05, top: 0xecb566, side: P.gold[0], print: P.gold[1], pen: [P.goldInk, 1.05, 1.3] });
      const tip = sign(L, end), y = high(tip[1][0] + .3) + .03; wires.sheet(on(arrow(tip, 0, .34, .32), y), { y, t: .045, top: 0xf0be78, side: P.gold[0], print: P.gold[1], pen: [P.goldInk, 1.1, 1.4] });
    }
    if (x) {
      const n = 7, high = .5, body_ = steps(P.gold[0], P.gold[1], n), cap = steps(0x3f4a68, 0x7f8aa8, n);
      for (let i = 0; i < n; i++) { const a = (i + 1) / n * TAU / 4 * .96, y = high * Math.sin(a), wide = CELL.r * Math.cos(i / n * TAU / 4), pen = [i ? .5 : 1.3, i ? 0 : 1.6]; body.sheet(on(beside(cell(wide, CELL.cap), x), y), { y, t: .075, top: body_[i], print: 0xf3cd92, pen: [P.goldInk, ...pen] }).sheet(on(beside(cell(wide, CELL.top, CELL.cap - .012), x), y), { y, t: .075, top: cap[i], print: 0x7f8aa8, pen: [INK, ...pen] }); }
      for (let i = 0; i < 3; i++) { const y = .22 + i * .055; body.sheet(on(beside(cell(CELL.nub * [1, .92, .7][i], CELL.top - CELL.nub, CELL.top - .012), x), y), { y, t: .05, top: [0xb7c5e0, 0xcbd7ed, 0xe7edf8][i], print: 0xdbe4f4, pen: [INK, i ? .5 : 1.1, i ? 0 : 1.3] }); }
      print(body, '+', x, (CELL.top + CELL.cap) / 2, .56, high + .02, 0xffffff); print(body, '−', x, CELL.foot - .34, .56, high + .02);
    } else for (const end of ends) { const l = cable(L, end), c = end < 0 ? l[0] : l.at(-1), y = .38; body.sheet(on(circle(.21, c, 30), y), { y, t: .34, top: 0xf0be78, side: P.gold[0], print: 0xedbb74, pen: [P.goldInk, 1.2, 1.4] }); print(body, end < 0 ? '+' : '−', ...c, .44, y + .014); }
    yield thing('cable', wires); yield thing('battery', body);
  }
}
