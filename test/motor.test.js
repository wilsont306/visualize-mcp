// The electric motor on the first screen of the site, worked out again from where its parts are: which way the current goes through it, which way its field pushes, and which way it turns; and that page and 3D lie over each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BRUSH, CELL, CORE, LINES, MAGNET, RING, SLEEVE, SPRING, UP, WIRE, WIRES, cable, current, field, lead, place, plan, pole, push, rule, spin, turn, turned } from '../site/hero/plans/motor.js';
import { reader } from '../site/hero/sheets.js';

const DEGREE = Math.PI / 180;
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const way = ([from, to]) => to.map((v, i) => v - from[i]);
const unit = (v) => v.map((x) => x / Math.hypot(...v));
const near = (is, should, by, what) => assert.ok(Math.hypot(...is.map((v, i) => v - should[i])) <= by, `${what}: ${is.map((v) => v.toFixed(3))}, not ${should}`);

// The plan is measured to the right and down the page. A push needs a hand: to the right, up the page, and out of it towards the reader.
const hand = ([u, v]) => [u, -v, 0];

// The push on a wire at a place that carries this much current towards the reader, F = I L x B: beside the magnets there is no field worth the name.
const pushed = (at, much) => {
  const beside = Math.abs(Math.atan(at[1] / at[0])) > MAGNET.half;
  return beside ? [0, 0, 0] : cross([0, 0, much], hand(field(at)));
};
// How hard all wires together turn the core when it stands so: over zero is with the clock, as the reader sees it. `goes`: which way the current goes in a side
const turns = (by, goes = (side) => current(side, by)) =>
  WIRES.reduce((sum, { side, at }) => {
    const now = turned(at, by);
    return sum - cross(hand(now), pushed(now, goes(side)))[2];
  }, 0);

test('the field goes from the north pole through the core to the south pole', () => {
  assert.deepEqual([pole(-1), pole(1)], ['N', 'S']);
  for (const { side, k, line, head } of LINES) {
    const [from, to] = [line[0], line.at(-1)].map((p) => Math.hypot(...p));
    near([from, to], side < 0 ? [MAGNET.inner, CORE] : [CORE, MAGNET.inner], 0.01, 'a line ends at the face of a pole and at the core');
    const bent = Math.abs(k) > 2 ? 17 : 8; // the outermost lines pass beside the coil, where the field is already bent
    for (const piece of [...line.slice(1).map((p, i) => [line[i], p]), head]) assert.ok(dot(unit(way(piece)), field(piece[0])) > Math.cos(bent * DEGREE), `line ${k} goes as the field does, and so does its arrow head`);
    assert.ok(way(line)[0] > 0, 'on both sides from the left to the right');
  }
});

test('the dots are at the left and pushed up, the crosses at the right and pushed down, and it turns with the clock', () => {
  assert.ok(current(-1) > 0 && current(1) < 0);
  for (const side of [-1, 1]) {
    const all = WIRES.filter((wire) => wire.side === side).map(({ at }) => pushed(at, current(side)));
    const sum = all[0].map((_, i) => all.reduce((s, one) => s + one[i], 0));
    assert.ok(Math.abs(sum[0]) < 1e-9 && Math.sign(sum[1]) === -side, `the side at ${side} is pushed to ${sum}`);
    near(unit(hand(way(push(side)))), unit(sum), 1e-6, 'the arrow of the push');
    const [, from, to] = spin(side);
    assert.ok(to > from, 'the arrow on the core goes with the clock');
  }
  assert.ok(turns(0) > 0);
});

test('it goes on turning that way all round, because the current is swapped every half turn', () => {
  for (let by = 0; by < 360; by++) {
    const upright = Math.abs((by % 180) - 90);
    assert.ok(turns(by * DEGREE) >= -1e-9, `it is pushed back at ${by} degrees`);
    if (upright > 30) assert.ok(turns(by * DEGREE) > 1, `nothing turns it at ${by} degrees`);
    if (upright > 3) assert.equal(current(1, by * DEGREE), -current(1, (by + 180) * DEGREE), 'half a turn on it goes the other way');
  }
  assert.equal(current(1, 90 * DEGREE), 0, 'upright it has no current');
  assert.ok(turns(150 * DEGREE, (side) => current(side)) < -1, 'if the current were not swapped, it would be pushed back');
});

test('no brush ever touches both halves of the ring', () => {
  const [gap, brush] = [RING.gap / 2 / RING.r, BRUSH.wide / 2 / BRUSH.from].map(Math.asin);
  assert.ok(gap > brush && gap - brush < 4 * DEGREE, 'the gap is only a little wider than a brush');
});

for (const phone of [false, true]) {
  const where = phone ? 'on a phone' : 'on a computer';
  const L = plan(phone);

  test(`${where} the current goes from the plus through brush, ring and coil back to the minus`, () => {
    const [to, back] = [cable(L, -1), cable(L, 1)];
    const plus = L.battery ? [L.battery, CELL.top - CELL.nub] : [L.ends, to[0][1]];
    const minus = L.battery ? [L.battery, CELL.foot] : [L.ends, back.at(-1)[1]];
    near(to[0], plus, 1e-9, 'it leaves the plus');
    near(to.at(-1), [0, -SPRING[1]], 1e-9, 'and comes to the brush above');
    near(back[0], [0, SPRING[1]], 1e-9, 'it leaves the brush below');
    near(back.at(-1), minus, 1e-9, 'and comes to the minus');
    assert.ok(BRUSH.from > RING.r && BRUSH.from - RING.r < 0.03 && RING.inner > SLEEVE, 'the brushes are on the ring, and the ring is on its sleeve');
    for (const side of [1, -1]) {
      const [from, end] = [lead(side)[0], lead(side).at(-1)];
      const first = WIRES.find((wire) => wire.side === side).at;
      assert.ok(from[1] * side < -RING.gap / 2 && Math.hypot(...from) < RING.r, 'a wire goes from its half of the ring');
      near([Math.hypot(end[0] - first[0], end[1] - first[1])], [WIRE - 0.02], 1e-6, 'to the first wire of its side');
    }
    for (const wire of WIRES.filter(({ side }) => side > 0)) {
      const round = turn(wire);
      const other = WIRES.map(({ side, at }) => ({ side, far: Math.hypot(at[0] - round.at(-1).p[0], at[1] - round.at(-1).p[1]) })).sort((a, b) => a.far - b.far)[0];
      near(round[0].p, wire.at, 1e-9, 'a turn begins at a wire on the right');
      assert.ok(other.side < 0 && other.far < 1e-9 && round.some(({ h }) => h < UP.core - 0.6), 'and goes round behind the core to one on the left');
    }
  });

  test(`${where} the three arrows up close stand at right angles, and the push is where the hand says`, () => {
    for (const side of [-1, 1]) {
      const { field: b, current: i, push: f } = rule(L, side);
      near(unit(way(f)), unit(cross(way(i), way(b))), 1e-9, `at the side ${side}`);
      assert.equal(Math.sign(way(i)[1]), current(side), 'out of the page is up');
      assert.equal(Math.sign(way(f)[2]), side, 'down the page is towards the reader');
    }
  });

  test(`${where} everything in 3D covers the place where it is printed, however high it stands`, () => {
    const { at, rise } = L.eye;
    const [eye, tilt] = [reader(L.eye), rise * DEGREE];
    const ahead = unit(way([eye, at]));
    const far = Math.hypot(...way([eye, at]));
    for (const h of [-0.8, 0, UP.shaft])
      for (const p of [[0, 0], [-2.93, 0.4], [2.2, -1.9], [5, 1.1]]) {
        const d = way([eye, place(L, p, h)]);
        const seen = [d[0], -dot(d, [0, Math.cos(tilt), -Math.sin(tilt)])].map((v) => (v * far) / dot(d, ahead));
        near(seen, [L.axis[0] + p[0], L.axis[1] + p[1]], 1e-6, `${p} at ${h}`);
      }
  });
}
