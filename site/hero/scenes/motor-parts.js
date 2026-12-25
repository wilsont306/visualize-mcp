// Cuts an electric motor, open across its shaft, out of sheets. Runs in the worker; the plan says where everything lies.
import { Pile, V, TAU, mix, smooth, steps, tint } from '../sheets.js';
import { letters, shapes } from '../letters.js';
import { CELL, CORE, DEEP, FLOOR, LEAD, LINES, LOOPS, POINTS, PUSH, ROTOR, SHARE, SLEEVE, SPRING, UP, WALL, WIRE, WIRES, around, arrow, begins, brush, cable, can, cell, circle, half, holder, link, magnet, nth, outside, place, plan, pole, push, rise, rule, shaft, sight, sign, spin, strand, wall } from '../plans/motor.js';

// One box of pigments: [deep, pale] of each family, and the colour its lines are drawn in (of the poles the third one). North is red and south is blue; whatever the current runs through is gold; the field is violet, the push green.
const INK = 0x1f2f57, P = {
  N: [0xb8463f, 0xee8f7f, 0x7a2323], S: [0x5577c4, 0xa9c0ee, 0x243c80], gold: [0xc98a3c, 0xf3cd92], goldInk: 0x74480f, field: [0x6f69b5, 0x9a95d2], fieldInk: 0x57519a, push: [0x3d8f86, 0x86cbbd], pushInk: 0x0f4744,
  steel: [0x9cb3da, 0xf7f9fe], steelInk: 0x5d77a8, rim: 0xf6f8fd, floor: 0xd3dff3, cream: [0xe6d5a6, 0xfaf1d8], creamInk: 0x7d6a35, carbon: [0x55607f, 0x7f8aa8],
};
// Each side of the coil has a gold of its own, and so has the half of the ring that it hangs on: that one sees which is which when they have changed places. Behind the core one goes over into the other (`t`: from 0 to 1 along a turn), as it is all one wire.
const own = { 1: (c) => tint(c, 0x97541a, .34), [-1]: (c) => tint(c, 0xfff2d4, .42) }, over = (c) => (t) => tint(own[1](c), own[-1](c), smooth(.25, .75, t));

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

  /* The coil: its wires, cut through, copper in a skin of varnish; each goes round behind the core and comes back at the other side. A dot says where the current comes towards the reader, and a cross where it goes away: every wire has both, and the story says which one is there. */
  {
    const h = UP.coil, ends = pile(), signs = pile(), ink = [P.goldInk, .85, 1], flat = (p, shapes, top) => p.sheet(on(shapes, top), { y: top, t: .012, top: INK, print: INK, bevel: 0 });
    WIRES.forEach(({ side, at: c }, i) => {
      const gold = own[side], [u, v] = c, e = .064, w = .012; ends.one(ROTOR.wire + i).sheet(on(circle(WIRE, c, 22), h), { y: h, t: .05, top: gold(0xb9742c), side: gold(0xe0a458), print: gold(0xe2ab63), bevel: .006, pen: [P.goldInk, 1, 1.25] }).sheet(on(circle(WIRE - .03, c, 20), h + .012), { y: h + .012, t: .014, top: gold(0xf6d09a), side: gold(0xe9b873), print: gold(0xf3cd92), bevel: .004 });
      flat(signs.one(i), circle(.043, c, 14), h + .024); for (const s of [-1, 1]) flat(signs.one(WIRES.length + i), { outer: [[-e, -w], [e, -w], [e, w], [-e, w]].map(([a, b]) => [u + (a - s * b) * Math.SQRT1_2, v + (s * a + b) * Math.SQRT1_2]), holes: [] }, h + .024);
    });
    for (const side of [1, -1]) ends.strip(link(side).map(({ p, h }) => spot(p, h)), .12, { t: DEEP.lead, top: own[side](0xecb566), side: own[side](P.gold[0]), print: own[side](P.gold[1]), pen: [P.goldInk, 1, 1.25], first: ROTOR.lead + nth(side) * LEAD });
    yield thing('coil', ends, { player: 'rotor' }); yield thing('coil', signs, { player: 'signs', bare: true });
    for (const row in LOOPS) { const p = pile(); LOOPS[row].forEach((one, i) => p.rod(strand(L, one), WIRE, { top: over(0xf0bb73), print: over(0xecb974), sides: 12, first: i * POINTS })); yield thing('coil', p, { player: `turns ${row}` }); }
    for (let i = 0; i < LOOPS.flat().length; i += SHARE) { const p = pile(), many = Math.min(SHARE, LOOPS.flat().length - i) * (POINTS - 1) * 2; for (let k = 0; k < many; k++) p.one(k).pen([[0, 0, 0], [1, 0, 0]], ink); yield thing('coil', p, { player: `edges ${i / SHARE}` }); }
    const p = pile(), [a, b] = [V(1), sight(L, V())].map((v, i, l) => (i ? l[0].clone().cross(v).normalize() : v)), round = Array.from({ length: 24 }, (_, i) => { const t = i / 24 * TAU; return a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)).multiplyScalar(WIRE).toArray(); }); for (let i = 0; i < WIRES.length; i++) p.one(i).pen(round, ink, true); yield thing('coil', p, { player: 'bends' });
  }

  /* The ring in two halves on a sleeve that lets no current through, and the shaft */
  {
    const ring = pile(), axle = pile(), h = UP.ring, s = UP.sleeve, a = UP.shaft, n = 6; for (const side of [1, -1]) for (let i = 0; i < n; i++) { const gold = own[side]; ring.one(ROTOR.ring + nth(side)).sheet(on(half(side), h), { y: h - i * DEEP.ring / n, t: DEEP.ring / n * .88, top: gold(i ? 0xd49a4c : 0xf0be78), side: gold(i % 2 ? 0xd9a052 : 0xf3cd92), print: gold(0xedbb74), pen: i ? [P.goldInk, .45, 0] : [P.goldInk, 1.3, 1.6] }); }
    axle.one(ROTOR.sleeve).sheet(on(circle(SLEEVE), s), { y: s, t: DEEP.sleeve, top: P.cream[1], side: P.cream[0], print: 0xf6ecd0, pen: [P.creamInk, .8, 1] });
    axle.one(ROTOR.shaft); for (let i = 0; i < 3; i++) axle.sheet(on(shaft(), a), { y: a - i * .085, t: .075, top: i ? 0xb7c5e0 : 0xdde6f5, side: i % 2 ? 0x9fb1d3 : 0xc3cfe6, print: 0xdbe4f4, pen: [INK, i ? .5 : 1.2, i ? 0 : 1.5] }); axle.sheet(on(circle(.05, [0, 0], 14), a + .004), { y: a + .004, t: .004, top: 0x8ea2c9, print: 0xb7c5e0, bevel: 0 });
    yield thing('commutator', ring, { player: 'rotor' }); yield thing('shaft', axle, { player: 'rotor' });
  }

  /* The brushes, each with its spring, in a holder on the housing. In the story the current lights them up. */
  const ways = [-1, 1].map((end) => ({ end, out: outside(L, end), first: begins(L, end) })), lights = { player: 'outside', stays: true };
  {
    const p = pile(), hold = pile(), h = UP.brush, middle = UP.brush - DEEP.brush / 2, [a, b] = SPRING, round = 26, n = 6 * round;
    for (const { end, out, first } of ways) {
      hold.sheet(on(holder(end), UP.holder), { y: UP.holder, t: DEEP.holder, top: P.cream[1], side: P.cream[0], print: 0xf6ecd0, pen: [P.creamInk, 1, 1.2] });
      wire(p.one(first + out.length), Array.from({ length: n + 1 }, (_, i) => { const w = i / round * TAU; return spot([.115 * Math.sin(w), end * mix(a, b, i / n)], middle + .1 * Math.cos(w)); }), .02, { top: 0xe3a85c, print: 0xedbb74, pen: [P.goldInk, .5, .6] });
      p.one(first + out.length + 1); for (let i = 0; i < 3; i++) p.sheet(on(brush(end), h), { y: h - i * DEEP.brush / 3, t: DEEP.brush / 3 * .9, top: i ? P.carbon[0] : 0x626d8c, side: i % 2 ? 0x5a6585 : P.carbon[1], print: 0x6f7a97, pen: i ? [INK, .4, 0] : [INK, 1.2, 1.5] });
    }
    yield thing('brush', p, lights); yield thing('holder', hold);
  }

  /* The field: from the north pole into the core, and out of it to the south pole */
  {
    const p = pile(); for (const { k, line, head } of LINES) {
      const h = Math.abs(k) > 2 ? UP.coil + .09 : .3;   // the outermost ones pass beside the coil, and nothing hides them
      p.strip(line.map((c) => spot(c, h - .02)), .03, { t: .015, top: P.field[0], pen: [P.fieldInk, .6, .8] });
      p.sheet(on(arrow(head, 0, .2, .17), h), { y: h, t: .03, top: 0x8b86c9, side: P.field[0], print: P.field[1], pen: [P.fieldInk, .9, 1.1], bevel: .006 });
    } yield thing('field', p, { bare: true });
  }

  /* The push on both sides of the coil, and which way all turns by it */
  {
    const p = pile(), h = UP.push; for (const side of [-1, 1]) {
      p.one(ROTOR.push + nth(side)); for (let i = 0; i < 2; i++) p.sheet(on(arrow(push(side), ...PUSH), h), { y: h - i * .06, t: .052, top: i ? P.push[0] : 0x66b3a6, side: i ? P.push[0] : 0x9bd6ca, print: 0x6fbdb0, pen: [P.pushInk, i ? .5 : 1.3, i ? 0 : 1.6] });
      p.one(ROTOR.spin + nth(side)).sheet(on(around(...spin(side)), UP.spin), { y: UP.spin, t: .04, top: 0x86cbbd, side: P.push[0], print: 0x9bd6ca, pen: [P.pushInk, 1, 1.2] });
    } yield thing('push', p, { player: 'rotor', bare: true });
    const three = { field: { top: 0x8b86c9, print: P.field[1], pen: [P.fieldInk, .8, 1] }, current: { top: 0xffc862, print: 0xf7c86a, pen: [P.goldInk, .9, 1.1] }, push: { top: 0x66b3a6, print: 0x6fbdb0, pen: [P.pushInk, .8, 1] } };
    for (const name in three) { const p = pile(); for (const side of [-1, 1]) dart(p.one(nth(side)), rule(L, side)[name], three[name]); yield thing(name, p, { player: 'three', bare: true }); }
  }

  /* The battery, or the two ends of the wires where one belongs */
  {
    const wires = pile(), heads = pile(), body = pile(), x = L.battery;
    for (const { end, out, first } of ways) {
      const { line, h: y } = sign(L, end); wires.strip(out.map(({ p, h }) => spot(p, h)), .12, { t: .05, top: 0xecb566, side: P.gold[0], print: P.gold[1], pen: [P.goldInk, 1.05, 1.3], first });
      heads.one(nth(-end)).sheet(on(arrow(line, 0, .34, .32), y), { y, t: .045, top: 0xf0be78, side: P.gold[0], print: P.gold[1], pen: [P.goldInk, 1.1, 1.4] });
    }
    if (x) {
      const n = 7, high = .5, body_ = steps(P.gold[0], P.gold[1], n), cap = steps(0x3f4a68, 0x7f8aa8, n);
      for (let i = 0; i < n; i++) { const a = (i + 1) / n * TAU / 4 * .96, y = high * Math.sin(a), wide = CELL.r * Math.cos(i / n * TAU / 4), pen = [i ? .5 : 1.3, i ? 0 : 1.6]; body.sheet(on(beside(cell(wide, CELL.cap), x), y), { y, t: .075, top: body_[i], print: 0xf3cd92, pen: [P.goldInk, ...pen] }).sheet(on(beside(cell(wide, CELL.top, CELL.cap - .012), x), y), { y, t: .075, top: cap[i], print: 0x7f8aa8, pen: [INK, ...pen] }); }
      for (let i = 0; i < 3; i++) { const y = .22 + i * .055; body.sheet(on(beside(cell(CELL.nub * [1, .92, .7][i], CELL.top - CELL.nub, CELL.top - .012), x), y), { y, t: .05, top: [0xb7c5e0, 0xcbd7ed, 0xe7edf8][i], print: 0xdbe4f4, pen: [INK, i ? .5 : 1.1, i ? 0 : 1.3] }); }
      print(body, '+', x, (CELL.top + CELL.cap) / 2, .56, high + .02, 0xffffff); print(body, '−', x, CELL.foot - .34, .56, high + .02);
    } else for (const end of [-1, 1]) { const l = cable(L, end), c = end < 0 ? l[0] : l.at(-1), y = .38; body.sheet(on(circle(.21, c, 30), y), { y, t: .34, top: 0xf0be78, side: P.gold[0], print: 0xedbb74, pen: [P.goldInk, 1.2, 1.4] }); print(body, end < 0 ? '+' : '−', ...c, .44, y + .014); }
    yield thing('cable', wires, lights); yield thing('cable', heads, { player: 'heads' }); yield thing(x ? 'battery' : 'cable', body);
  }
}
