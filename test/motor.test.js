// The electric motor on the first screen of the site, worked out again from where its parts are: which way the current goes through it, which way its field pushes, and which way it turns; that page and 3D lie over each other; and that what one sees when it is switched on is at every moment what the plan says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BRUSH, CELL, CORE, DEEP, FLOOR, LINES, LOOPS, MAGNET, POINTS, PUSH, RING, ROTOR, SLEEVE, SPRING, UP, WALL, WIRE, WIRES, around, arrow, bends, brush, cable, can, circle, current, edges, field, flow, half, holder, lead, magnet, nth, place, plan, pole, push, rule, spin, strand, turn, turned } from '../site/hero/plans/motor.js';
import motor from '../site/hero/scenes/motor.js';
import { parts } from '../site/hero/scenes/motor-parts.js';
import { story, turnedBy } from '../site/hero/scenes/motor-story.js';
import { T, even, reader } from '../site/hero/sheets.js';

const DEGREE = Math.PI / 180;
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const way = ([from, to]) => to.map((v, i) => v - from[i]);
const unit = (v) => v.map((x) => x / Math.hypot(...v));
const near = (is, should, by, what) => assert.ok(Math.hypot(...is.map((v, i) => v - should[i])) <= by, `${what}: ${is.map((v) => v.toFixed(3))}, not ${should}`);

// Whether a point is within an outline
const inside = ([x, z], outline) =>
  outline.reduce((is, [a, b], i) => {
    const [c, d] = outline.at(i - 1);
    return b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a ? !is : is;
  }, false);

// Where on the plan the reader sees a point of the scene
function seen({ eye: { at, rise }, axis }, point) {
  const eye = reader({ at, rise });
  const [ahead, d] = [way([eye, at]), way([eye, point])];
  const down = [0, -Math.cos(rise * DEGREE), Math.sin(rise * DEGREE)];
  return [d[0], dot(d, down)].map((v, i) => (v * dot(ahead, ahead)) / dot(d, ahead) - axis[i]);
}

// To the right and up, for a reader who stands so steeply and has gone round so far; and where a place of the scene is in what he sees up close, from the middle to the right and up, 1 being as far as he sees
const across = ({ turn, rise }) => [[Math.cos(turn), 0, -Math.sin(turn)], [-Math.sin(turn) * Math.sin(rise * DEGREE), Math.cos(rise * DEGREE), -Math.cos(turn) * Math.sin(rise * DEGREE)]];
const lies = (view, point) => across(view).map((to) => dot(way([view.at, point]), to) / view.r);

// The plan is measured to the right and down the page. A push needs a hand: to the right, up the page, and out of it towards the reader.
const hand = ([u, v]) => [u, -v, 0];

// The push on a wire at a place that carries this much current towards the reader, F = I L x B
const pushed = (at, much) => cross([0, 0, much], hand(field(at)));
// The push on a whole side when the core has turned so far: to the right and down, as the plan has it
const pushes = (side, by) =>
  WIRES.filter((wire) => wire.side === side).reduce(
    ([a, b], { at }) => {
      const [x, y] = pushed(turned(at, by), current(side, by));
      return [a + x, b - y];
    },
    [0, 0],
  );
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
    for (const piece of [...line.slice(1).map((p, i) => [line[i], p]), head]) assert.ok(dot(unit(way(piece)), unit(field(piece[0]))) > Math.cos(bent * DEGREE), `line ${k} goes as the field does, and so does its arrow head`);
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
    if (upright > 4) assert.ok(turns(by * DEGREE) > 0.3, `nothing turns it at ${by} degrees`);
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
    for (const h of [-0.8, 0, UP.shaft]) for (const p of [[0, 0], [-2.93, 0.4], [2.2, -1.9], [5, 1.1]]) near(seen(L, place(L, p, h)), p, 1e-6, `${p} at ${h}`);
  });

  test(`${where} nothing that turns touches what stands still, wherever it is`, () => {
    // An outline at the height of its upper face, seen straight from above; from there a thing goes straight down
    const above = (outline, h) => outline.map((p) => place(L, p, h)).map(([x, , z]) => [x, z]);
    const wall = above(can(WALL), UP.housing);
    const still = [-1, 1].flatMap((side) => [
      { what: 'a brush', outline: above(brush(side).outer, UP.brush), foot: UP.brush - DEEP.brush },
      { what: 'a holder', outline: above(holder(side).outer, UP.holder), foot: UP.holder - DEEP.holder },
      { what: 'a magnet', outline: above(magnet(side).outer, UP.magnet), foot: -Infinity },
    ]);
    const turning = [
      ...WIRES.map(({ at }) => ({ what: 'a wire', points: circle(WIRE, at, 16).outer, top: UP.coil + 0.03 })),
      ...[1, -1].flatMap((side) => [
        { what: 'a wire to the ring', points: lead(side).flatMap((p) => circle(0.06, p, 6).outer), top: UP.lead },
        { what: 'a half of the ring', points: half(side).outer, top: UP.ring },
      ]),
    ];
    for (let by = 0; by < 360; by += 3)
      for (const { what, points, top } of turning)
        for (const p of above(points.map((q) => turned(q, by * DEGREE)), top)) {
          assert.ok(inside(p, wall), `${what} is in the housing's wall at ${by} degrees`);
          for (const { what: other, outline, foot } of still) assert.ok(top < foot || !inside(p, outline), `${what} is in ${other} at ${by} degrees`);
        }
    for (const wire of WIRES.filter(({ side }) => side > 0)) for (const { p, h } of turn(wire)) assert.ok(Math.hypot(...p) <= wire.r + 1e-9 && h - WIRE > FLOOR, 'behind the core the coil is no farther out, and clear of the floor');
  });

  const things = [...parts(phone)];
  const there = [...new Set(things.map(({ part }) => part))];

  test(`${where} those three are there only where one looks at them, whole, and none before another`, () => {
    const names = ['current', 'field', 'push'];
    const tale = story(phone);
    let three = null;
    const light = { put: (name, list) => name === 'three' && (three = list), mark() {} };
    assert.deepEqual(things.filter(({ player }) => player === 'three').map(({ part }) => part).sort(), names);
    assert.ok(things.every(({ from, upto }) => !from && !upto), 'nothing else comes just because one is near');
    for (const { part, bare } of things) if (names.includes(part)) assert.ok(bare, `the ${part} is only a sign, and throws no shadow`);
    for (const part of there)
      for (const side of [-1, 1]) {
        const view = motor.layout(phone).near(part, place(L, [side * 2, side], 0));
        tale.face(light, view.turn, view.shows);
        assert.equal(!!three?.some(Boolean), ['coil', ...names].includes(part), `up at the ${part} they are ${three ? '' : 'not '}there`);
        if (!three) continue;
        for (const { p, size } of three) near([...p.toArray(), size], [0, 0, 0, 1], 1e-9, 'where the plan has them');
        const all = names.map((name) => rule(L, side)[name].map((at) => lies(view, at)));
        for (const v of all.flat(2)) assert.ok(Math.abs(v) < 0.9, `up at the ${part} one of them is cut off`);
        const slopes = all.map((ends) => Math.atan2(way(ends)[1], way(ends)[0]) / DEGREE);
        slopes.forEach((a, i) => slopes.slice(0, i).forEach((b, k) => assert.ok(Math.abs(((a - b + 540) % 180) - 90) < 65, `up at the ${part} the ${names[i]} stands before the ${names[k]}`)));
      }
  });

  test(`${where} one goes up to what one has clicked on, and it is what the slip says`, () => {
    const { own, near: up } = { ...motor, ...motor.layout(phone) }; // as picture.js reads them
    const points = things.filter(({ sheets }) => sheets).flatMap(({ part, sheets: { position } }) => Array.from({ length: position.length / 3 }, (_, i) => ({ part: own[part] ?? part, at: [...position.subarray(i * 3, i * 3 + 3)] })));
    const called = new Set(points.map(({ part }) => part));
    assert.equal(called.has('battery'), !!L.battery, 'the wires are called a battery only where one is');
    for (const part of called) {
      const all = points.filter((one) => one.part === part).map(({ at }) => at);
      const views = new Map(all.map((at) => up(part, at)).map((view) => [String(view.at), view]));
      for (const view of views.values()) {
        const far = Math.min(...all.filter((_, i) => i % 5 === 0).map((at) => Math.hypot(...lies(view, at))));
        assert.ok(far < 0.5, `up at the ${part} the nearest of it is ${far.toFixed(2)} off the middle, where 1 is as far as one sees`);
      }
    }
    if (L.battery) return;
    for (const end of [-1, 1])
      for (const u of [0, 1, 2, L.ends]) {
        const view = up('cable', place(L, [u, end * 2.08], UP.cable));
        for (const far of [1.5, L.ends]) for (const v of lies(view, place(L, [far, end * 2.08], 0.34))) assert.ok(Math.abs(v) < 1, `one who clicks ${u} beside the shaft sees the ${end < 0 ? 'plus' : 'minus'} at the end of that wire, and which way the current goes`);
      }
  });

  // What the story puts where at a moment
  const { end, steps, put, names: told } = story(phone);
  const shown = (t) => {
    const all = {};
    put({ put: (name, things) => (all[name] = things), mark() {} }, t);
    return all;
  };
  const [begins, last] = [steps[3].from, steps.at(-1).still];

  test(`${where} dots, crosses, pushes and the lit half of the ring are at every moment as the plan says`, () => {
    let swaps = 0;
    let was = current(1);
    for (let t = begins + 0.4; t < last; t += 0.02) {
      const by = turnedBy(t);
      const { rotor, signs, heads } = shown(t);
      const when = `at ${((by / DEGREE) % 360).toFixed(1)} degrees`;
      for (const side of [1, -1]) {
        const right = turned([side, 0], by)[0] > 0;
        const [goes, lit] = [current(side, by), rotor[ROTOR.ring + nth(side)].lit];
        WIRES.forEach((wire, i) => {
          if (wire.side === side) assert.deepEqual([signs[i], signs[WIRES.length + i]].map(Boolean), [!right, right].map((is) => is && flow(by) > 0.01), `${when} a wire has the wrong sign`);
        });
        assert.ok(goes < 0 ? right && lit > 0 === flow(by) > 0 : !lit, `${when} the current comes in by the half of the ring that is at the upper brush`);
        // The arrow goes where the sum of all pushes goes, and is as long as that is strong.
        const [is, should, most] = [rotor[ROTOR.push + nth(side)], pushes(side, by), pushes(side, 0)];
        const share = (Math.hypot(...should) / Math.hypot(...most)) * flow(by);
        assert.equal(is !== null, share >= 0.12, `${when} the push`);
        if (is) {
          const [from, to] = push(side).map((p) => seen(L, new T.Vector3(...place(L, p, UP.push)).applyMatrix4(is.m).toArray()));
          const whole = Math.hypot(...way(push(side)));
          near(way([from, to]).map((v) => v / whole), should.map((v) => (v / Math.hypot(...should)) * share), 0.03, `${when} the arrow of the push`);
        }
      }
      assert.deepEqual(heads.map(Boolean), [flow(by) > 0.01, flow(by) > 0.01], `${when} the arrow heads on the wires to the battery`);
      if (current(1, by) === -was) [was, swaps] = [-was, swaps + 1];
    }
    assert.equal(swaps, 6, 'in three turns it swaps six times');
  });

  test(`${where} the arrows that say which way it turns stand still, and nothing covers them`, () => {
    for (const side of [1, -1]) {
      const i = ROTOR.spin + nth(side);
      for (let t = begins + 1; t < end; t += 0.1) near(shown(t).rotor[i].m.elements, new T.Matrix4().elements, 1e-9, 'they stand still');
      const { paper, position } = things.find(({ part, player }) => part === 'push' && player === 'rotor').sheets;
      const low = Math.min(...position.filter((_, k) => k % 3 === 1 && paper[((k - 1) / 3) * 4 + 3] === i));
      assert.ok(low > Math.max(UP.lead, UP.coil + 0.036), 'what turns under them stays under them');
      for (const p of even(around(...spin(side)).outer, 0.04)) {
        assert.ok(Math.hypot(...p) > RING.r + 0.1 && Math.hypot(...p) < CORE, 'they lie over the core, beside the ring');
        for (const { outer } of [-1, 1].flatMap((end) => [brush(end), holder(end)])) assert.ok(!inside(p, outer), 'no brush and no holder is over them');
      }
    }
  });

  test(`${where} where a step waits and names the push, its arrow stands clear, and the line of its name ends at its tail`, () => {
    const named = steps.map(({ still }) => ({ still, name: told(still).find(({ part }) => part === 'push') })).filter(({ name }) => name);
    assert.deepEqual(named.map(({ still }) => turnedBy(still) > 0), phone ? [true] : [false, true], 'while it turns; and before that, where there is room beside the long arrow');
    for (const { still, name } of named) {
      const by = turnedBy(still);
      const now = (p) => seen(L, new T.Vector3(...place(L, p, UP.push)).applyMatrix4(shown(still).rotor[ROTOR.push].m).toArray());
      for (const p of even(arrow(push(1), ...PUSH).outer.map(now), 0.04)) {
        for (const { at } of WIRES) assert.ok(Math.hypot(...way([turned(at, by), p])) > WIRE + 0.03, `${(by / DEGREE).toFixed(0)} degrees on it lies on the wires`);
        for (const { outer } of [brush(1), holder(1), magnet(1)]) assert.ok(!inside(p, outer), `${(by / DEGREE).toFixed(0)} degrees on it lies on something`);
      }
      const [tail, tip] = push(1).map(now);
      assert.ok(Math.hypot(...way([tail, seen(L, name.at)])) < Math.hypot(...way([tail, tip])) / 5, 'the dot of its name covers no more of it than its end');
    }
  });

  test(`${where} every wire of the coil has its outline all the way, round the bends too, and no seam where its two golds meet`, () => {
    for (const row of LOOPS)
      for (const loop of row)
        for (let by = 0; by < 360; by += 15) {
          const line = strand(L, loop, by * DEGREE).map((p) => new T.Vector3(...p));
          const rims = edges(L, line.map((p) => p.toArray()));
          const ends = bends(L, line.map((p) => p.toArray()));
          assert.equal(rims.length, 2 * (POINTS - 1));
          line.slice(1).forEach((p, i) => {
            const [a, b] = rims[i];
            const [was, is] = [a.clone().sub(line[i]), b.clone().sub(p)];
            near([was.length(), is.length()], [WIRE, WIRE], 1e-6, 'it is as far from the middle of the wire as that is thick');
            const middle = line[i].clone().lerp(p, 0.5);
            if (was.angleTo(is) > 60 * DEGREE) assert.ok(Math.min(...ends.map((end) => end.distanceTo(middle))) < WIRE / 2, `at ${by} degrees it is open where one looks along the wire`);
          });
        }
    for (const { sheets } of things.filter(({ player }) => player?.startsWith('turns'))) {
      const tones = new Map(Array.from({ length: sheets.paper.length / 4 }, (_, i) => [sheets.paper[i * 4 + 3], [...sheets.paper.subarray(i * 4, i * 4 + 3)]]));
      for (const [i, tone] of tones) if (i % POINTS) near(tone, tones.get(i - 1), 30, 'from one point of a wire to the next its colour hardly changes');
    }
  });

  test(`${where} a cross looks like a cross, and like no plus, from wherever one goes near`, () => {
    const tale = story(phone);
    let signs;
    const light = { put: (name, things) => name === 'signs' && (signs = things), mark() {} };
    tale.put(light);
    const i = WIRES.findIndex(({ side }) => side > 0);
    const [u, v] = WIRES[i].at;
    for (const part of there)
      for (const side of [-1, 1]) {
        const view = motor.layout(phone).near(part, place(L, [side * 2, side], 0));
        const [right, up] = across(view);
        tale.face(light, view.turn);
        for (const slope of [-1, 1]) {
          const line = way([-0.04, 0.04].map((far) => new T.Vector3(...place(L, [u + far, v + slope * far], UP.coil)).applyMatrix4(signs[WIRES.length + i].m).toArray()));
          const steep = Math.abs(Math.atan2(dot(line, up), Math.abs(dot(line, right)))) / DEGREE;
          assert.ok(steep > 30 && steep < 60, `at the ${part} a line of it is ${steep.toFixed(0)} degrees steep`);
        }
      }
  });

  test(`${where} in the end all lies where it lay before, and nothing is lit`, () => {
    const [rest, after] = [undefined, end].map(shown);
    assert.deepEqual(after, rest);
    for (const thing of Object.values(rest).flat()) {
      assert.ok(!thing?.lit);
      if (thing?.m) near(thing.m.elements, new T.Matrix4().elements, 1e-9, 'it is where it was cut');
      if (thing?.turn !== undefined && thing.p && !thing.size) near([thing.turn, ...thing.p], [0, 0, 0, 0], 1e-9, 'it is where it was cut');
    }
  });
}

test('the current swaps just while the gap of the ring passes the brush', () => {
  // The brush above reaches so far to each side of the top, and each half of the ring so far to each side of its middle, seen from the shaft.
  const [wide, far] = [Math.asin(BRUSH.wide / 2 / BRUSH.from), Math.PI / 2 - Math.asin(RING.gap / 2 / RING.r)];
  for (let by = 0; by < 360; by += 0.25) {
    const touches = [1, -1].filter((side) => {
      const middle = turned([0, -side], by * DEGREE);
      return Math.acos(Math.max(-1, Math.min(1, -middle[1]))) < wide + far;
    });
    assert.ok(touches.length < 2, `the brush joins both halves at ${by} degrees`);
    assert.deepEqual([1, -1].filter((side) => current(side, by * DEGREE) < 0), touches, `at ${by} degrees the current goes away from the reader in the side whose half is at the brush above`);
  }
});

test('it is told in short sentences, and turns in one movement that gathers speed and comes to a halt without a jerk', () => {
  const { end, steps } = story(false);
  assert.ok(end < 20 && steps.length <= 7);
  steps.forEach(({ from, says, still }, i) => {
    for (const words of [says].flat()) assert.ok(words.length <= 42, words);
    assert.ok(from < still && still <= (steps[i + 1]?.from ?? end) && still < end, `step ${i + 1}`);
  });
  const frame = 1 / 60;
  const [begins, last] = [steps[3].from, steps.at(-1).still];
  const speeds = Array.from({ length: Math.ceil(end / frame) }, (_, i) => (turnedBy((i + 1) * frame) - turnedBy(i * frame)) / frame);
  assert.ok(speeds.every((v, i) => v >= 0 && (i * frame > begins - frame || v === 0)), 'it never goes back, and waits until it is pushed');
  assert.ok(Math.max(...speeds.slice(1).map((v, i) => Math.abs(v - speeds[i]))) < 0.12, 'no jerk');
  near([turnedBy(last) / DEGREE, turnedBy(end) / DEGREE], [1080, 1080], 1e-6, 'it ends as it began');
  const passed = Array.from({ length: 5 }, (_, i) => speeds.findIndex((_, k) => turnedBy(k * frame) >= i * Math.PI + 0.01) * frame);
  const halves = passed.slice(1).map((t, i) => t - passed[i]);
  assert.ok(halves.every((t, i) => !i || t < halves[i - 1]), `each half turn is quicker than the one before: ${halves.map((t) => t.toFixed(2))}`);
});
