// Cuts an electric motor, open across its shaft, out of sheets. Runs in the worker; the plan says where everything lies.
import { Pile, TAU, disc, mix, ringed, steps, tint } from '../sheets.js';
import { letters, shapes } from '../letters.js';
import { BRUSH, CELL, CORE, HEIGHTS, LINES, SHAFT, SLEEVE, SPRING, WIRE, WIRES, arrow, bow, brush, cable, can, cell, half, holder, inside, lead, magnet, place, plan, push, wall, way } from '../plans/motor.js';

// One box of pigments: [deep, pale] of each family, and the colour its lines are drawn in. North is red and south is blue; whatever the current runs through is gold; the field is violet, the push green.
const INK = 0x1f2f57, P = {
  north: [0xb8463f, 0xee8f7f], northInk: 0x7a2323, south: [0x5577c4, 0xa9c0ee], southInk: 0x243c80, copper: [0xc98a3c, 0xf3cd92], copperInk: 0x74480f, field: [0x8b86c9, 0xc3bfe9], fieldInk: 0x57519a, push: [0x3d8f86, 0x86cbbd], pushInk: 0x0f4744,
  steel: [0x9cb3da, 0xf7f9fe], steelInk: 0x5d77a8, rim: 0xf6f8fd, floor: 0xd3dff3, cream: [0xd9c48f, 0xfaf1d8], creamInk: 0x7d6a35, carbon: [0x39435f, 0x7f8aa8],
};
const FLOOR = HEIGHTS[0];

export function* parts(phone) {
  const L = plan(phone), pile = () => new Pile(), thing = (part, p, use) => ({ part, ...p.arrays, ...use });
  // What lies on the page at (u, v) from the shaft, there where one sees it so high up. A thing goes straight down from its upper face.
  const at = (h) => (p) => { const [x, , z] = place(L, p, h); return [x, z]; }, on = ({ outer, holes }, h) => ({ outer: outer.map(at(h)), holes: holes.map((l) => l.map(at(h))) }), spot = (p, h) => place(L, p, h), round = (r, [u, v] = [0, 0], n = Math.max(20, Math.round(r * 60))) => ({ outer: bow(r, 0, TAU, [u, v], n).slice(1), holes: [] });

  /* The housing: a rim of thin steel, and inside it goes down to a pale floor */
  {
    const rim = pile(), bowl = pile(), top = .26, wide = (d) => on({ outer: can(d), holes: [can(inside + d / 2).reverse()] }, top), n = 5, tone = steps(0xeef3fb, P.steel[0], n + 1);
    rim.sheet(on(wall, top), { y: top, t: .055, top: P.rim, side: 0xd3def2, print: 0xe4ebf8, pen: [INK, 1.5, 1.7] });
    for (let i = 0; i < n; i++) bowl.sheet(wide(i % 2 ? .016 : .03), { y: top - .07 - i * .2, t: .185, top: tone[i], side: tint(tone[i], 0xffffff, .45), print: P.floor, bevel: .012, pen: [P.steelInk, .4, 0] });
    bowl.sheet(on({ outer: can(.05), holes: [] }, top), { y: FLOOR, t: .03, top: tone.at(-1), print: P.floor }); yield thing('housing', rim); yield thing('housing', bowl);
  }

  /* The magnets: thick curved blocks */
  for (const side of [-1, 1]) {
    const p = pile(), top = .18, [deep, pale] = side < 0 ? P.north : P.south, ink = side < 0 ? P.northInk : P.southInk, n = 6, tone = steps(pale, deep, n + 2);
    for (let i = 0; i < n; i++) p.sheet(on(magnet(side, i % 2 ? .014 : 0), top), { y: top - i * .163, t: .15, top: tone[i ? i + 1 : 0], side: tone[i + 1], lip: tint(tone[i], 0xffffff, .35), print: tone[1], pen: i ? [ink, .45, 0] : [ink, 1.3, 1.6] });
    const [name] = shapes(letters(side < 0 ? 'N' : 'S', side * 2.57, .62 * .34, .62, .5)); p.sheet(on(name, top + .02), { y: top + .02, t: .022, top: INK, side: INK, print: INK, bevel: .004 }); yield thing('magnet', p);
  }

  /* The core: thin sheets of iron, one behind the other */
  {
    const p = pile(), top = .3, n = 11, down = (top - FLOOR) / n, disc = on(round(CORE), top), small = on(round(CORE - .014), top);
    for (let i = 0; i < n; i++) p.sheet(i % 2 ? small : disc, { y: top - i * down, t: down * .86, top: i ? 0xb7c5e0 : 0xc6d2e9, side: i % 2 ? 0x9fb1d3 : 0xd5dff1, print: 0xd6dfef, pen: i ? [P.steelInk, .4, 0] : [INK, 1.4, 1.7] });
    yield thing('core', p);
  }

  /* The coil: the ends of its wires, copper in a skin of varnish, with a dot where the current comes towards the reader and a cross where it goes away; and the wires that go to the ring */
  {
    const p = pile(), sign = pile(), top = .42;
    for (const { side, at: c } of WIRES) {
      p.sheet(on(round(WIRE, c, 22), top), { y: top, t: top - FLOOR, top: 0xb9742c, side: 0xe0a458, lip: 0xf3cd92, print: 0xe2ab63, bevel: .012, pen: [P.copperInk, 1, 1.25] }).sheet(on(round(WIRE - .03, c, 20), top + .012), { y: top + .012, t: .014, top: 0xf6d09a, side: 0xe9b873, print: 0xf3cd92, bevel: .004 });
      const [u, v] = c, h = top + .024; if (way(side) > 0) sign.sheet(on(round(.042, c, 14), h), { y: h, t: .012, top: INK, print: INK, bevel: 0 });
      else for (const s of [-1, 1]) { const e = .062, w = .0115, l = [[-e, -w], [e, -w], [e, w], [-e, w]].map(([a, b]) => [u + (a - s * b) * .7071, v + (s * a + b) * .7071]); sign.sheet(on({ outer: l, holes: [] }, h), { y: h, t: .012, top: INK, print: INK, bevel: 0 }); }
    }
    for (const side of [1, -1]) { const l = lead(side, 18), h = (t) => mix(.52, .44, t); p.strip(l.map((c, i) => spot(c, h(i / (l.length - 1)))), .12, { t: .06, top: 0xecb566, side: 0xc98a3c, print: 0xf3cd92, pen: [P.copperInk, 1, 1.25] }); }
    yield thing('coil', p); yield thing('coil', sign, { bare: true });
  }

  /* The ring in two halves on a sleeve that lets no current through, and the shaft */
  {
    const ring = pile(), shaft = pile(), top = .62; for (const side of [1, -1]) for (let i = 0; i < 4; i++) ring.sheet(on(half(side), top), { y: top - i * .08, t: .07, top: i ? 0xd49a4c : 0xf0be78, side: i % 2 ? 0xd9a052 : 0xf3cd92, print: 0xedbb74, pen: i ? [P.copperInk, .45, 0] : [P.copperInk, 1.3, 1.6] });
    shaft.sheet(on(round(SLEEVE), .54), { y: .54, t: .24, top: P.cream[1], side: P.cream[0], print: 0xf6ecd0, pen: [P.creamInk, .8, 1] });
    for (let i = 0; i < 3; i++) shaft.sheet(on(round(SHAFT - i * .02 + .02), .78), { y: .78 - i * .09, t: .08, top: i ? 0xc3cfe6 : 0xe7edf8, side: 0xaebddb, print: 0xe4ebf8, pen: [INK, i ? .5 : 1.2, i ? 0 : 1.5] }); yield thing('commutator', ring); yield thing('shaft', shaft);
  }

  /* The brushes, each with its spring, in a holder on the housing */
  {
    const p = pile(), hold = pile(), spring = pile(), top = .6;
    for (const end of [-1, 1]) {
      hold.sheet(on(holder(end), top), { y: top, t: .3, top: P.cream[1], side: 0xe6d5a6, print: 0xf6ecd0, pen: [P.creamInk, 1, 1.2] });
      for (let i = 0; i < 3; i++) p.sheet(on(brush(end), top - .02), { y: top - .02 - i * .085, t: .076, top: i ? 0x55607f : 0x626d8c, side: i % 2 ? 0x5a6585 : 0x7f8aa8, print: 0x6f7a97, pen: i ? [INK, .4, 0] : [INK, 1.2, 1.5] });
      const [a, b] = SPRING, turns = 6, n = turns * 14; spring.rod(Array.from({ length: n + 1 }, (_, i) => { const w = i / 14 * TAU; return spot([.115 * Math.sin(w), end * mix(a, b, i / n)], .47 + .1 * Math.cos(w)); }), .017, { top: 0x7d8fb5, print: 0x9cb3da, sides: 6 });
    }
    yield thing('brush', p); yield thing('brush', spring); yield thing('holder', hold);
  }

  /* The field: arrows from the north pole into the core, and out of it to the south pole */
  {
    const p = pile(), h = .3; for (const { side, line } of LINES) {
      const to = (r) => { const i = Math.max(0, line.findIndex(([x, y]) => (side < 0 ? Math.hypot(x, y) <= r : Math.hypot(x, y) >= r))), [c, d] = line[i], k = r / Math.hypot(c, d); return [c * k, d * k]; };
      p.strip(line.map((c) => spot(c, h - .02)), .03, { t: .015, top: P.field[0], pen: [P.fieldInk, .6, .8] }); p.sheet(on(arrow([to(side < 0 ? 2.18 : 1.97), to(side < 0 ? 1.96 : 2.19)], 0, .2, .17), h), { y: h, t: .03, top: 0x8b86c9, side: 0x6f69b5, print: 0x9a95d2, pen: [P.fieldInk, .9, 1.1], bevel: .006 });
    } yield thing('field', p);
  }

  /* The push on both sides of the coil */
  {
    const p = pile(), h = .74; for (const side of [-1, 1]) for (let i = 0; i < 2; i++) p.sheet(on(arrow(push(side), .17, .4, .42), h), { y: h - i * .06, t: .052, top: i ? P.push[0] : 0x66b3a6, side: i ? 0x3d8f86 : 0x9bd6ca, print: 0x6fbdb0, pen: [P.pushInk, i ? .5 : 1.3, i ? 0 : 1.6] }); yield thing('push', p);
  }

  /* The battery, or the two ends of the wires where one belongs */
  {
    const wire = pile(), body = pile();
    for (const end of [-1, 1]) {
      const l = cable(L, end), path = end < 0 ? [...l].reverse() : l, n = path.length - 1, far = L.battery ? .22 : .1, line = path.map((c, i) => spot(c, mix(.64, far, (i / n) ** 1.6))); wire.strip(line, .12, { t: .05, top: 0xecb566, side: 0xc98a3c, print: 0xf3cd92, pen: [P.copperInk, 1.05, 1.3] });
    }
    if (L.battery) {
      const x = L.battery, n = 6, high = .46, shift = ({ outer }) => ({ outer: outer.map(([c, d]) => [x + c, d]), holes: [] }), [w, h] = CELL.nub, tone = steps(0x8fa3cf, 0xf1f5fc, n);
      for (let i = 0; i < n; i++) { const y = high * Math.sin((i + 1) / n * TAU / 4), inn = CELL.r * (1 - Math.cos(Math.asin(Math.min(1, (i + .35) / n)))); body.sheet(on(shift(cell(inn)), y), { y, t: .07, top: tone[i], print: 0xe4ebf8, pen: [INK, i < n - 1 ? .5 : 1, i ? 0 : 1.6] }); }
      body.sheet(on({ outer: [[x - w, CELL.top - h], [x + w, CELL.top - h], [x + w, CELL.top + .02], [x - w, CELL.top + .02]], holes: [] }, .3), { y: .3, t: .16, top: 0xf0be78, side: 0xd49a4c, print: 0xedbb74, pen: [P.copperInk, 1.1, 1.3] });
      for (const [text, v] of [['+', CELL.top + .36], ['−', CELL.foot - .34]]) for (const s of shapes(letters(text, x, v + .62 * .34, .62, .5))) body.sheet(on(s, high + .015), { y: high + .015, t: .015, top: INK, side: INK, print: INK, bevel: .003 });
    } else for (const end of [-1, 1]) { const l = cable(L, end), c = end < 0 ? l[0] : l.at(-1), y = .16; body.sheet(on(round(.2, c, 30), y), { y, t: .08, top: 0xf0be78, side: 0xd49a4c, print: 0xedbb74, pen: [P.copperInk, 1.2, 1.4] }); for (const s of shapes(letters(end < 0 ? '+' : '−', c[0], c[1] + .44 * .34, .44, .5))) body.sheet(on(s, y + .014), { y: y + .014, t: .013, top: INK, side: INK, print: INK, bevel: .003 }); }
    yield thing('cable', wire); yield thing('battery', body);
  }
  void disc; void ringed; void BRUSH;
}
