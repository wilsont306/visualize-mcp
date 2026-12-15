import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkParams, lesson, liveRows, resultRows, withDefaults } from '../../registry.js';
import { TANK, assumptions, buoyancyAt, buoyancySummary, energy, graphs, refuse, spec, summary, track } from './physics.js';
import { describe, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};
const params = (q) => withDefaults('buoyancy', q);

// Worked by hand with g = 10 m/s². The tank is 3.6a wide and 5a/3 across, so its floor is A = 6a² and a block partly
// under, lowered by s, is under by d = k·s with k = 6a² / (6a² − a²) = 1.2. The fluid starts 1.5a deep.
const FLOAT = params({ blockDensity: 500, fluidDensity: 1000, blockSize: 0.2, gravity: 10 });
const SINK = params({ blockDensity: 2700, fluidDensity: 1000, blockSize: 0.1, gravity: 10 });
const NEUTRAL = params({ blockDensity: 1000, fluidDensity: 1000, blockSize: 0.1, gravity: 10 });

test('a floating block: its mass, weight, the fraction under and the buoyant force fully under', () => {
  const s = buoyancySummary(FLOAT);
  assert.equal(s.outcome, 'floats');
  close(s.mass, 4, 1e-12, 'm = 500 kg/m³ · 0.2³ m³ = 500 · 0.008 = 4 kg');
  close(s.weight, 40, 1e-12, 'mg = 4 · 10 = 40 N');
  close(s.fractionUnder, 0.5, 1e-12, 'd/a = 500 / 1000');
  close(s.buoyancyFull, 80, 1e-12, 'ρf·g·a³ = 1000 · 10 · 0.008 = 80 N');
  assert.equal(s.apparentWeight, null, 'it never goes fully under');
});

test('a sinking block: the scale reads mg − ρf·g·a³ fully under', () => {
  const s = buoyancySummary(SINK);
  assert.equal(s.outcome, 'sinks');
  close(s.mass, 2.7, 1e-12, 'm = 2700 · 0.001 = 2.7 kg');
  close(s.weight, 27, 1e-12, 'mg = 2.7 · 10 = 27 N');
  close(s.buoyancyFull, 10, 1e-12, 'ρf·g·a³ = 1000 · 10 · 0.001 = 10 N');
  close(s.apparentWeight, 17, 1e-12, '27 − 10 = 17 N');
  assert.equal(s.fractionUnder, null, 'it never floats');
});

test('a block as dense as the fluid is neutrally buoyant: fully under it weighs nothing on the scale', () => {
  const s = buoyancySummary(NEUTRAL);
  assert.equal(s.outcome, 'neutrally buoyant');
  close(s.weight, 10, 1e-12, 'mg = 1000 · 0.001 · 10 = 10 N');
  close(s.buoyancyFull, 10, 1e-12, 'ρf·g·a³ = 10 N');
  assert.equal(s.apparentWeight, 0, 'exactly zero: 10 − 10');
  assert.equal(s.fractionUnder, 1, 'all of it under');
  const end = track(NEUTRAL).at(Infinity);
  close(end.fraction, 1, 1e-12, 'it ends just under');
  close(end.level - end.bottom, 0.1, 1e-12, 'its top at the surface: depth = a');
  assert.ok(end.reading >= 0 && end.reading <= 1e-12 * end.weight, `and the string slack: ${end.reading}`);
});

test("one slider step either side of the fluid's density: 990 kg/m³ floats, 1010 kg/m³ sinks", () => {
  // a = 0.1 m and g = 10 in water: fully under, the buoyant force is 1000 · 10 · 0.001 = 10 N.
  // 990: m = 0.99 kg, mg = 9.9 N < 10 N, so it floats 0.99 under, d = 0.099 m, reached lowered 0.099 / 1.2 = 0.0825 m.
  // Its bottom is then 0.099 m deep, the string slack, and the 9.9 · 0.0825 = 0.81675 J given up splits in half:
  // fluid raised ½ · 1000 · 10 · 0.01 · 1.2 · 0.0825² = 60 · 0.00680625 = 0.408375 J.
  const light = params({ blockDensity: 990, fluidDensity: 1000, blockSize: 0.1, gravity: 10 });
  const s = buoyancySummary(light);
  assert.equal(s.outcome, 'floats');
  close(s.weight, 9.9, 1e-12, 'mg = 0.99 · 10');
  close(s.fractionUnder, 0.99, 1e-12, 'fraction under = 990 / 1000');
  assert.equal(s.apparentWeight, null, 'it never goes fully under');
  const rest = track(light).at(Infinity);
  close(rest.lowered, 0.0825, 1e-12, 'lowered 0.0825 m');
  close(rest.submerged, 0.099, 1e-12, 'd = 0.099 m');
  close(rest.depth, 0.099, 1e-12, 'its bottom 0.099 m deep');
  assert.ok(rest.reading >= 0 && rest.reading <= 1e-12 * rest.weight, `the string slack: ${rest.reading}`);
  close(rest.total, 0.81675, 1e-12, 'energy given up');
  close(rest.fluidRaised, 0.408375, 1e-12, 'half to the fluid');
  // 1010: mg = 10.1 N > 10 N, so it sinks and the scale reads 10.1 − 10 = 0.1 N fully under. The winch stops with
  // its bottom 1.3a = 0.13 m under the risen surface.
  const heavy = params({ blockDensity: 1010, fluidDensity: 1000, blockSize: 0.1, gravity: 10 });
  const h = buoyancySummary(heavy);
  assert.equal(h.outcome, 'sinks');
  close(h.weight, 10.1, 1e-12, 'mg = 1.01 · 10');
  assert.equal(h.fractionUnder, null, 'it never floats');
  close(h.apparentWeight, 0.1, 1e-12, 'apparent weight 10.1 − 10');
  const end = track(heavy).at(Infinity);
  close(end.submerged, 0.1, 1e-12, 'all of it under');
  close(end.depth, 0.13, 1e-12, 'its bottom 0.13 m deep');
  close(end.reading, 0.1, 1e-12, 'the scale reads 0.1 N');
});

test('the defaults: a 0.1 m cube of 600 kg/m³ in water floats 0.6 under', () => {
  const p = withDefaults('buoyancy');
  const s = buoyancySummary(p);
  assert.equal(s.outcome, 'floats');
  close(s.mass, 0.6, 1e-12, '600 · 0.001 = 0.6 kg');
  close(s.weight, 5.886, 1e-12, '0.6 · 9.81 = 5.886 N');
  close(s.fractionUnder, 0.6, 1e-12, '600 / 1000');
  close(s.buoyancyFull, 9.81, 1e-12, '1000 · 9.81 · 0.001 = 9.81 N');
  // Lowered s = 0.06 / 1.2 = 0.05 m at 1 cm/s: 5 s, and the page plays 4/3 of that. The shots are taken at 30%,
  // t = 2 s: s = 0.02 m, d = 0.024 m, F_b = 1000 · 9.81 · 0.01 · 0.024 = 2.3544 N, T = 5.886 − 2.3544 = 3.5316 N.
  const tr = track(p);
  close(tr.horizon, 20 / 3, 1e-12, 'horizon 6.667 s');
  const st = tr.at(0.3 * tr.horizon);
  close(st.depth, 0.024, 1e-12, 'depth at 30%');
  close(st.buoyancy, 2.3544, 1e-12, 'F_b at 30%');
  close(st.reading, 3.5316, 1e-12, 'T at 30%');
});

test('a floating block halfway down, worked by hand', () => {
  // t = 5 s: s = 0.05 m, d = 1.2 · 0.05 = 0.06 m, the level rises by a²·d / A = d/6 = 0.01 m from 0.3 m.
  const st = track(FLOAT).at(5);
  close(st.lowered, 0.05, 1e-12, 's = 1 cm/s · 5 s');
  close(st.submerged, 0.06, 1e-12, 'd = k·s');
  close(st.fraction, 0.3, 1e-12, 'd/a = 0.06/0.2');
  close(st.bottom, 0.25, 1e-12, 'bottom = 0.3 − 0.05 m above the floor');
  close(st.level, 0.31, 1e-12, 'level = 0.3 + 0.01 m');
  close(st.depth, 0.06, 1e-12, 'depth = 0.31 − 0.25');
  close(st.buoyancy, 24, 1e-12, 'F_b = 1000 · 10 · 0.04 · 0.06 = 24 N');
  close(st.reading, 16, 1e-12, 'T = 40 − 24 = 16 N');
  close(st.weight, 40, 1e-12, 'mg');
  // Energies from where it ends, s = 0.1/1.2 = 1/12 m: total = 40/12 = 3.3333 J. Block height 40·(1/12 − 0.05) =
  // 1.3333 J. Fluid raised ½·ρf·g·a²·k·s² = ½ · 1000 · 10 · 0.04 · 1.2 · 0.0025 = 0.6 J. Heat 40 · 0.05 − 0.6 = 1.4 J.
  close(st.total, 10 / 3, 1e-12, 'total');
  close(st.blockHeight, 4 / 3, 1e-12, 'block height');
  close(st.fluidRaised, 0.6, 1e-12, 'fluid raised');
  close(st.heat, 1.4, 1e-12, 'heat');
});

test('a floating block stops when the scale reads zero, d = a·ρb/ρf under, and rests there', () => {
  // s = 1/12 m in 8.3333 s; the page plays 4/3 of that, 100/9 s.
  const tr = track(FLOAT);
  close(tr.stopTime, 25 / 3, 1e-12, 'stop time');
  close(tr.horizon, 100 / 9, 1e-12, 'horizon');
  for (const t of [tr.stopTime, 10, tr.horizon]) {
    const st = tr.at(t);
    close(st.submerged, 0.1, 1e-12, `d = 0.2 · 0.5 at ${t} s`);
    close(st.buoyancy, 40, 1e-12, `F_b = mg at ${t} s`);
    assert.ok(st.reading >= 0 && st.reading <= 1e-12 * st.weight, `T = 0 at ${t} s: ${st.reading}`);
    close(st.level, 0.3 + 0.1 / 6, 1e-12, `level = 0.3 + 0.1/6 at ${t} s`);
    close(st.bottom, 0.3 - 1 / 12, 1e-12, `bottom at ${t} s`);
    // ½ · 1000 · 10 · 0.04 · 1.2 · (1/12)² = 240/144 = 1.6667 J lifts the fluid; the brake takes the rest.
    close(st.fluidRaised, 5 / 3, 1e-12, `fluid raised at ${t} s`);
    close(st.heat, 5 / 3, 1e-12, `heat at ${t} s`);
    close(st.blockHeight, 0, 1e-12, `block height at ${t} s`);
  }
});

test('a sinking block partly and fully under, worked by hand', () => {
  const tr = track(SINK);
  // Just under at s = a/k = 1/12 m; then lowered until its bottom is 1.3a = 0.13 m under the surface, which has
  // risen a³/A = a/6: s = 0.13 − 0.1/6 = 0.113333 m, in 11.3333 s, played over 4/3 of that.
  close(tr.stopTime, 34 / 3, 1e-12, 'stop time');
  close(tr.horizon, 136 / 9, 1e-12, 'horizon 15.111 s');
  // t = 5 s: s = 0.05, d = 0.06 m, F_b = 1000 · 10 · 0.01 · 0.06 = 6 N, T = 27 − 6 = 21 N.
  const partly = tr.at(5);
  close(partly.depth, 0.06, 1e-12, 'depth at 5 s');
  close(partly.buoyancy, 6, 1e-12, 'F_b at 5 s');
  close(partly.reading, 21, 1e-12, 'T at 5 s');
  close(partly.fluidRaised, 0.15, 1e-12, '½ · 1000 · 10 · 0.01 · 1.2 · 0.05² = 0.15 J');
  // t = 10 s: s = 0.1 m, past 1/12, so fully under: F_b = 10 N, T = 17 N. Level 0.15 + 0.1/6 = 0.166667 m,
  // bottom 0.15 − 0.1 = 0.05 m, depth 0.116667 m. Fluid raised F_b·(s − (a/k)/2) = 10 · (0.1 − 1/24) = 0.583333 J,
  // heat 27 · 0.1 − 0.583333 = 2.116667 J, block height 27 · (0.113333 − 0.1) = 0.36 J, total 27 · 0.113333 = 3.06 J.
  const fully = tr.at(10);
  close(fully.submerged, 0.1, 1e-12, 'd = a');
  close(fully.buoyancy, 10, 1e-12, 'F_b at 10 s');
  close(fully.reading, 17, 1e-12, 'T at 10 s');
  close(fully.level, 0.15 + 0.1 / 6, 1e-12, 'level at 10 s');
  close(fully.bottom, 0.05, 1e-12, 'bottom at 10 s');
  close(fully.depth, 0.1 + 0.1 / 6, 1e-12, 'depth at 10 s');
  close(fully.fluidRaised, 0.7 / 1.2, 1e-12, 'fluid raised at 10 s');
  close(fully.heat, 2.7 - 0.7 / 1.2, 1e-12, 'heat at 10 s');
  close(fully.blockHeight, 0.36, 1e-12, 'block height at 10 s');
  close(fully.total, 3.06, 1e-12, 'total');
  // The end: the bottom 0.13 m under the surface and 0.15 − 0.113333 = 0.036667 m above the floor; T stays 17 N.
  const end = tr.at(tr.horizon);
  close(end.depth, 0.13, 1e-12, 'depth at the end');
  close(end.bottom, 0.15 - 0.34 / 3, 1e-12, 'bottom at the end');
  close(end.reading, 17, 1e-12, 'T at the end');
  close(end.fluidRaised, 10 * (0.34 / 3 - 1 / 24), 1e-12, 'fluid raised at the end: 10 · (0.113333 − 0.041667)');
});

test('the graph and the energy bar plot the hand-worked numbers, each under its own name', () => {
  // FLOAT at 5 s (worked above): lowered 0.05 m, its bottom 0.06 m deep; F_b 24 N, T 16 N, mg 40 N; block height
  // 4/3 J, fluid raised 0.6 J, brake heat 1.4 J.
  // SINK at 10 s (worked above), fully under: lowered 0.1 m and d = 0.1 m, but its bottom is 0.1 + 0.1/6 = 0.116667 m
  // deep, as the surface rose a/6; F_b 10 N, T 17 N, mg 27 N; block height 0.36 J, fluid raised
  // 10 · (0.1 − 1/24) = 7/12 J, brake heat 27 · 0.1 − 7/12 = 2.116667 J.
  assert.equal(graphs.length, 1);
  const [graph] = graphs;
  const cases = [
    [FLOAT, 5, 0.06, { 'buoyant force': 24, 'scale reading': 16, weight: 40 }, { 'block height': 4 / 3, 'fluid raised': 0.6, 'brake heat': 1.4 }],
    [SINK, 10, 0.1 + 0.1 / 6, { 'buoyant force': 10, 'scale reading': 17, weight: 27 }, { 'block height': 0.36, 'fluid raised': 7 / 12, 'brake heat': 2.7 - 7 / 12 }],
  ];
  for (const [p, t, depth, forces, stores] of cases) {
    const st = track(p).at(t);
    close(st[graph.x.key], depth, 1e-12, `the x axis is the depth of its bottom at ${t} s`);
    assert.deepEqual(graph.series.map((s) => s.label), Object.keys(forces));
    for (const s of graph.series) close(st[s.key], forces[s.label], 1e-12, `graph: ${s.label} at ${t} s`);
    assert.deepEqual(energy.stores.map((s) => s.label), Object.keys(stores));
    for (const s of energy.stores) close(st[s.key], stores[s.label], 1e-12, `energy bar: ${s.label} at ${t} s`);
  }
});

test('the run starts with the block touching the fluid, and holds before the start and after the end', () => {
  for (const p of [FLOAT, SINK, NEUTRAL, withDefaults('buoyancy')]) {
    const tr = track(p);
    const start = tr.at(0);
    assert.equal(start.lowered, 0);
    assert.equal(start.depth, 0);
    assert.equal(start.buoyancy, 0);
    assert.equal(start.reading, start.weight, 'the scale reads mg in air');
    close(start.bottom, 1.5 * p.blockSize, 1e-12, 'its bottom at the surface, 1.5a up');
    const { t: _a, ...before } = tr.at(-3);
    const { t: _b, ...first } = start;
    assert.deepEqual(before, first, 'before the start');
    const { t: _c, ...after } = tr.at(tr.horizon + 7);
    const { t: _d, ...last } = tr.at(tr.stopTime);
    assert.deepEqual(after, last, 'after the end, as when the winch stopped');
    assert.equal(tr.at(4.5).t, 4.5);
  }
});

test('the fraction under when it floats is ρb/ρf, whatever the gravity and the block size', () => {
  for (const [blockDensity, fluidDensity] of [[100, 13600], [600, 1000], [917, 1025], [7870, 13600], [500, 500]]) {
    for (const gravity of [1, 9.81, 25]) {
      for (const blockSize of [0.02, 0.37, 1]) {
        const p = params({ blockDensity, fluidDensity, gravity, blockSize });
        const s = buoyancySummary(p);
        close(s.fractionUnder, blockDensity / fluidDensity, 1e-12, `summary for ${JSON.stringify(p)}`);
        const end = track(p).at(Infinity);
        close(end.fraction, blockDensity / fluidDensity, 1e-12, `where it rests for ${JSON.stringify(p)}`);
        assert.ok(end.reading >= 0 && end.reading <= 1e-12 * end.weight, `the string slack for ${JSON.stringify(p)}: ${end.reading}`);
      }
    }
  }
});

test('the motion does not depend on gravity, and every force is proportional to it', () => {
  for (const q of [{ blockDensity: 600 }, { blockDensity: 2700 }, { blockDensity: 1000 }]) {
    const one = track(params({ ...q, gravity: 1 }));
    const big = track(params({ ...q, gravity: 25 }));
    assert.equal(one.horizon, big.horizon);
    for (const t of [0, 1.7, 4, 8.8, 13]) {
      const [a, b] = [one.at(t), big.at(t)];
      for (const key of ['lowered', 'submerged', 'fraction', 'bottom', 'level', 'depth']) assert.equal(a[key], b[key], `${key} at ${t} s`);
      for (const key of ['buoyancy', 'reading', 'weight', 'blockHeight', 'fluidRaised', 'heat', 'total']) close(b[key], 25 * a[key], 1e-12, `${key} at ${t} s`);
    }
  }
});

// Each param at its least, a middle value and its most, every combination, and the times the page and tests use.
const SLIDERS = Object.entries(spec.params).map(([key, s]) => [key, [s.min, s.def, s.max]]);
const GRID = SLIDERS.reduce((list, [key, values]) => list.flatMap((q) => values.map((v) => ({ ...q, [key]: v }))), [{}]);
const timesFor = (tr) => [-1, 0, ...Array.from({ length: 61 }, (_, i) => (tr.horizon * i) / 60), tr.stopTime, tr.horizon + 1, 10 * tr.horizon];

test('the track is finite numbers at every time over the slider grid, with a finite horizon', () => {
  assert.equal(GRID.length, 81);
  const keys = [graphs[0].x.key, ...graphs[0].series.map((s) => s.key), ...energy.stores.map((s) => s.key), 'total', ...Object.keys(spec.live)];
  for (const q of GRID) {
    const p = params(q);
    const tr = track(p);
    assert.ok(Number.isFinite(tr.horizon) && tr.horizon > 0, `horizon ${tr.horizon} for ${JSON.stringify(q)}`);
    for (const t of timesFor(tr)) {
      const st = tr.at(t);
      for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} is ${v} at t = ${t}, ${JSON.stringify(q)}`);
      for (const key of keys) assert.equal(typeof st[key], 'number', `${key} at t = ${t}`);
      const { t: _t, ...rest } = st;
      assert.deepEqual(rest, buoyancyAt(p, t));
      for (const [label, text] of liveRows('buoyancy', st)) assert.match(text, / (m|N)$/, `${label}: ${text}`);
    }
  }
});

test("Archimedes: the buoyant force is the weight of the fluid the level rise holds, and with the string's pull it carries mg", () => {
  for (const q of GRID) {
    const p = params(q);
    const a = p.blockSize;
    const tr = track(p);
    for (const t of timesFor(tr)) {
      const st = tr.at(t);
      // The fluid pushed aside, a²·d, spreads over the floor A = 6a²: the level rises by a²·d / A above 1.5a.
      close(st.buoyancy, p.fluidDensity * p.gravity * 6 * a * a * (st.level - 1.5 * a), 1e-9, `F_b = ρf·g·A·Δh, ${JSON.stringify(q)} at ${t}`);
      assert.ok(st.reading >= 0, `the scale never reads below zero: ${st.reading}`);
      assert.ok(st.buoyancy <= st.weight * (1 + 1e-12), 'while lowered on the string, F_b never exceeds mg');
      close(st.buoyancy + st.reading, st.weight, 1e-12, `F_b + T = mg, ${JSON.stringify(q)} at ${t}`);
      // The highest surface, a sinking block's, is 1.5a + a/6 = 1.667a: under the drawn rim, TANK.height = 2a.
      assert.ok(st.level <= TANK.height * a + 1e-12 && st.bottom > 0, 'the fluid stays under the drawn rim and the block off the floor');
    }
  }
});

test('the energy stores add up to the total; heat and the fluid raised never fall, nor the block rise', () => {
  for (const q of GRID) {
    const tr = track(params(q));
    let prev = null;
    for (const t of timesFor(tr).slice(1).sort((x, y) => x - y)) {
      const st = tr.at(t);
      const tol = 1e-12 * st.total;
      close(st.blockHeight + st.fluidRaised + st.heat, st.total, 1e-12, `stores sum, ${JSON.stringify(q)} at ${t}`);
      close(st.total, st.weight * tr.at(Infinity).lowered, 1e-12, 'the total is mg times the whole way down');
      for (const key of ['blockHeight', 'fluidRaised', 'heat']) assert.ok(st[key] >= -tol, `${key} ≥ 0`);
      if (prev) {
        assert.ok(st.heat >= prev.heat - tol, `heat never falls, ${JSON.stringify(q)} at ${t}`);
        assert.ok(st.fluidRaised >= prev.fluidRaised - tol, 'the fluid is only lifted');
        assert.ok(st.blockHeight <= prev.blockHeight + tol, 'the block only goes down');
      }
      prev = st;
    }
  }
});

test("the fluid raised is the rise in the fluid's potential energy, worked from the shape of the fluid", () => {
  // Fluid fills the tank (floor A = 6a²) up to the level h, less the block from its bottom z to z + d:
  // PE = ρf·g·(A·h²/2 − a²·((z + d)² − z²)/2), taken from the start.
  const pe = (p, st) => {
    const a = p.blockSize;
    const z = st.bottom;
    return p.fluidDensity * p.gravity * ((6 * a * a * st.level ** 2) / 2 - (a * a * ((z + st.submerged) ** 2 - z ** 2)) / 2);
  };
  for (const q of GRID) {
    const p = params(q);
    const tr = track(p);
    const start = pe(p, tr.at(0));
    for (const t of timesFor(tr)) {
      const st = tr.at(t);
      assert.ok(Math.abs(pe(p, st) - start - st.fluidRaised) <= 1e-9 * start, `${JSON.stringify(q)} at ${t}: ${pe(p, st) - start} vs ${st.fluidRaised}`);
    }
  }
});

test("the brake's heat is the work of the string's pull, ∫T ds, over the whole way down", () => {
  for (const p of [FLOAT, SINK, NEUTRAL, withDefaults('buoyancy'), params({ blockDensity: 20000, fluidDensity: 500, blockSize: 1, gravity: 25 })]) {
    const tr = track(p);
    const n = 4000;
    let work = 0;
    let prev = tr.at(0);
    for (let i = 1; i <= n; i++) {
      const st = tr.at((tr.stopTime * i) / n);
      work += ((st.reading + prev.reading) / 2) * (st.lowered - prev.lowered);
      prev = st;
    }
    close(work, prev.heat, 1e-6, `∫T ds for ${JSON.stringify(p)}`);
  }
});

test('floating at rest, the fluid raised and the brake share the energy given up half and half', () => {
  for (const p of [FLOAT, NEUTRAL, withDefaults('buoyancy'), params({ blockDensity: 100, fluidDensity: 13600 })]) {
    const end = track(p).at(Infinity);
    close(end.fluidRaised, end.total / 2, 1e-12, `fluid raised for ${JSON.stringify(p)}`);
    close(end.heat, end.total / 2, 1e-12, `heat for ${JSON.stringify(p)}`);
  }
  // The defaults: 5.886 N · 0.05 m = 0.2943 J, 0.14715 J each.
  const end = track(withDefaults('buoyancy')).at(Infinity);
  close(end.total, 0.2943, 1e-12, 'default total');
  close(end.heat, 0.14715, 1e-12, 'default heat');
});

test('every slider value in range is accepted, and values just outside are refused by name', () => {
  for (const q of GRID) {
    assert.equal(refuse(params(q), (k) => k), null);
    assert.deepEqual(checkParams('buoyancy', q), []);
  }
  for (const [key, s] of Object.entries(spec.params)) {
    assert.deepEqual(checkParams('buoyancy', { [key]: s.min }), [], `${key} at its least`);
    assert.deepEqual(checkParams('buoyancy', { [key]: s.max }), [], `${key} at its most`);
    for (const v of [s.min - s.step, s.max + s.step]) {
      assert.deepEqual(checkParams('buoyancy', { [key]: v }), [`${key} must be between ${s.min} and ${s.max}`]);
    }
  }
  assert.equal(spec.rules, undefined, 'nothing is refused, so no rules');
});

test('the server and the page read the buoyancy summary tested here, with its keys and units', () => {
  assert.equal(summary, buoyancySummary);
  const s = buoyancySummary(withDefaults('buoyancy'));
  assert.deepEqual(Object.keys(s).sort(), [...Object.keys(spec.results), 'equation'].sort());
  // The tool's text result prints this line: the density ratio the right way up (a block half as dense floats half under).
  assert.equal(s.equation, 'F_b = ρ_f·g·a²·d, the weight of the fluid pushed aside;  scale reading T = m·g − F_b;  it floats with d/a = ρ_b/ρ_f');
  assert.deepEqual(resultRows('buoyancy', s), [
    ['Floats or sinks', 'floats'],
    ['Block mass', '0.6 kg'],
    ['Weight mg', '5.886 N'],
    ['Fraction under, floating', '0.6'],
    ['Buoyant force fully under', '9.81 N'],
    ['Scale reading fully under', 'none: it floats'],
  ]);
  const sink = Object.fromEntries(resultRows('buoyancy', buoyancySummary(SINK)));
  assert.equal(sink['Fraction under, floating'], 'none: it sinks');
  assert.equal(sink['Scale reading fully under'], '17 N');
  assert.equal(Object.fromEntries(resultRows('buoyancy', buoyancySummary(NEUTRAL)))['Scale reading fully under'], '0 N');
  assert.deepEqual(liveRows('buoyancy', track(withDefaults('buoyancy')).at(0)), [
    ['Depth of its bottom', '0 m'],
    ['Buoyant force', '0 N'],
    ['Scale reading', '5.886 N'],
  ]);
});

test('the notes and the description quote the results and the end of the run', () => {
  const run = (p) => ({ track: track(p), horizon: track(p).horizon });
  // Floating: lowered 1/12 = 0.08333 m, its bottom 0.1 m deep (the surface rose 0.1/6 m); 40 · 1/12 = 3.333 J, half each.
  assert.deepEqual(notes(FLOAT, buoyancySummary(FLOAT), run(FLOAT)), [
    'It floats once the buoyant force, the weight of the fluid it pushes aside, reaches its own weight, 40 N.',
    "Then 0.5 of its height is under: 500 ÷ 1000, its density over the fluid's, whatever the gravity.",
    "Lowered 0.08333 m, its bottom ends 0.1 m deep, as the fluid it pushes aside lifts the surface; it gives up 3.333 J, half lifting the fluid and half heating the winch's brake.",
  ]);
  // Sinking: lowered 0.113333 m, its bottom 0.13 m deep; 27 · 0.113333 = 3.06 J; fluid 10 · (0.113333 − 0.041667) =
  // 0.716667 J; heat 3.06 − 0.716667 = 2.343333 J.
  assert.deepEqual(notes(SINK, buoyancySummary(SINK), run(SINK)), [
    'Fully under it pushes aside fluid weighing 10 N, less than its own 27 N, so it sinks.',
    'The scale reads 17 N, and lowering it deeper does not change that: under the surface it always pushes aside the same fluid.',
    "Lowered 0.1133 m, its bottom ends 0.13 m deep, as the fluid it pushes aside lifts the surface; it gives up 3.06 J: 0.7167 J lifts the fluid and 2.343 J heats the winch's brake.",
  ]);
  // Neutral: lowered a/k = 0.1/1.2 = 0.08333 m, just under, its bottom a = 0.1 m deep; 10 · 0.08333 = 0.8333 J, half each.
  assert.deepEqual(notes(NEUTRAL, buoyancySummary(NEUTRAL), run(NEUTRAL)), [
    "Its density equals the fluid's, so fully under it pushes aside fluid weighing exactly its own 10 N: the scale reads zero.",
    'It floats with its top at the surface and, pushed deeper, would stay wherever it is left.',
    "Lowered 0.08333 m, its bottom ends 0.1 m deep, as the fluid it pushes aside lifts the surface; it gives up 0.8333 J, half lifting the fluid and half heating the winch's brake.",
  ]);
  // The description holds for both views and states the model: slow lowering, no drag, the block held upright.
  assert.equal(
    describe(SINK, buoyancySummary(SINK)),
    "A 0.1 m cube of 2700 kg/m³ (2.7 kg) hangs on a string from a dial scale and is lowered by a winch, at a steady 0.01 m/s, into a tank of fluid of 1000 kg/m³: drawn side on with the tank cut through, or lifted into 3D as a glass tank. It goes down slowly, so the forces on it balance at every moment (drag and waves are left out), and it is held upright. It sinks: fully under, the buoyant force is 10 N, so the scale reads 17 N instead of its weight, 27 N. Arrows show its weight (mg), the buoyant force (F_b) and the string's pull (T), which the scale's needle shows too.",
  );
  assert.match(describe(FLOAT, buoyancySummary(FLOAT)), /It floats with 0\.5 of its height under, where the buoyant force equals its weight, 40 N, and the scale reads zero\./);
  assert.match(describe(NEUTRAL, buoyancySummary(NEUTRAL)), /Its density equals the fluid's: fully under, the buoyant force equals its weight, 10 N, and the scale reads zero\./);
  // A floating block whose fraction is not ½, so the part under and the part above (1 − 0.6 = 0.4) print differently:
  // the defaults, 600 in 1000 kg/m³, float with 600 ÷ 1000 = 0.6 of the height under.
  const D = withDefaults('buoyancy');
  assert.equal(notes(D, buoyancySummary(D), run(D))[1], "Then 0.6 of its height is under: 600 ÷ 1000, its density over the fluid's, whatever the gravity.");
  assert.match(describe(D, buoyancySummary(D)), /It floats with 0\.6 of its height under, where the buoyant force equals its weight, 5\.886 N, and the scale reads zero\./);
});

test('the graph axes, the energy unit and the slider units are the ones the page prints', () => {
  assert.deepEqual(graphs[0].x, { key: 'depth', label: 'depth', unit: 'm' });
  assert.deepEqual(graphs[0].y, { label: 'F', unit: 'N' });
  assert.equal(energy.unit, 'J');
  const units = Object.fromEntries(Object.entries(spec.params).map(([key, { unit }]) => [key, unit]));
  assert.deepEqual(units, { blockDensity: 'kg/m³', fluidDensity: 'kg/m³', blockSize: 'm', gravity: 'm/s²' });
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('buoyancy', params).find((q) => q.id === id);

test('the buoyancy lesson answers from the physics at the defaults', () => {
  // 600 kg/m³ in 1000 kg/m³ floats 0.6 under. A 0.2 m block is 600·0.008 = 4.8 kg against 0.6 kg, still 60%.
  // In 1500 kg/m³: 600/1500 = 40%. On the Moon it weighs 0.6·1.62 = 0.972 N instead of 5.886 N, still 60%.
  assert.deepEqual(lesson('buoyancy').map((q) => [q.id, q.answer]), [['bigger', 'same'], ['denser', 'down'], ['moon', 'same']]);
  assert.match(asked({}, 'bigger').explain, /^60% of it is under both times: .*600 ÷ 1000\. Twice the side makes it 8 times as heavy \(4\.8 kg instead of 0\.6 kg\)/);
  assert.match(asked({}, 'denser').explain, /^The share under went from 60% to 40%\./);
  assert.match(asked({}, 'moon').explain, /^60% of it is under both times\. On the Moon the block weighs less \(0\.972 N instead of 5\.886 N\)/);
  // Each question in full: the side from 0.1 to 0.2 m, the fluid from 1000 to 1.5·1000 = 1500 kg/m³, gravity from 9.81
  // to the Moon's 1.62 m/s²; the options and the explanation. Twice the side is 2³ = 8 times as heavy.
  const MORE = [['up', 'goes up'], ['same', 'stays the same'], ['down', 'goes down']];
  const about = 'Once it settles, the share of the block under the surface…';
  assert.deepEqual(lesson('buoyancy').map(({ id, ask, about, options, changes }) => ({ id, ask, about, options, changes })), [
    { id: 'bigger', ask: 'Use a block with twice the side.', about, options: MORE, changes: [{ key: 'blockSize', from: 0.1, to: 0.2 }] },
    { id: 'denser', ask: 'Use a fluid one and a half times as dense.', about, options: MORE, changes: [{ key: 'fluidDensity', from: 1000, to: 1500 }] },
    { id: 'moon', ask: 'Take it to the Moon, where gravity is 1.62 m/s².', about, options: MORE, changes: [{ key: 'gravity', from: 9.81, to: 1.62 }] },
  ]);
  assert.equal(
    asked({}, 'bigger').explain,
    "60% of it is under both times: the share under is its density over the fluid's, 600 ÷ 1000. Twice the side makes it 8 times as heavy (4.8 kg instead of 0.6 kg), but at the same share under it also pushes aside 8 times as much fluid.",
  );
  assert.equal(asked({}, 'denser').explain, 'The share under went from 60% to 40%. A denser fluid holds the block up with less of it under: it only has to push aside its own weight of fluid.');
  assert.equal(
    asked({}, 'moon').explain,
    '60% of it is under both times. On the Moon the block weighs less (0.972 N instead of 5.886 N), but so does the fluid it pushes aside, in the same proportion, so it floats at the same share.',
  );
});

test('the buoyancy lesson answers from the physics at other settings', () => {
  // A 0.2 m aluminium block (2700 kg/m³) in water sinks: 21.6 kg, 172.8 kg at twice the side; 1500 kg/m³ is still
  // too light; on the Moon 21.6·1.62 = 34.99 N instead of 211.9 N.
  const p = { blockDensity: 2700, blockSize: 0.2 };
  assert.deepEqual(lesson('buoyancy', p).map((q) => [q.id, q.answer]), [['bigger', 'same'], ['denser', 'same'], ['moon', 'same']]);
  assert.match(asked(p, 'bigger').explain, /^It sinks both times\. Twice the side makes it 8 times as heavy \(172\.8 kg instead of 21\.6 kg\)/);
  assert.match(asked(p, 'denser').explain, /^It sinks both times: even fluid of 1500 kg\/m³ is less dense than the block's 2700 kg\/m³/);
  assert.match(asked(p, 'moon').explain, /^It sinks both times\. On the Moon the block weighs less \(34\.99 N instead of 211\.9 N\)/);
  // 1200 kg/m³ sinks in water but floats 1200/1500 = 80% under in 1500 kg/m³; 1500 kg/m³ just hangs there.
  assert.equal(asked({ blockDensity: 1200 }, 'denser').answer, 'down');
  assert.match(asked({ blockDensity: 1200 }, 'denser').explain, /^It sank before: .* it floats with 80% under\.$/);
  assert.equal(asked({ blockDensity: 1500 }, 'denser').answer, 'same');
  assert.match(asked({ blockDensity: 1500 }, 'denser').explain, /just as dense, so fully under it hangs where it is/);
  // From g = 1 the Moon pulls harder: 0.972 N instead of 0.6 N. Twice 0.6 m and 1.5 × 10000 kg/m³ are off the sliders.
  assert.match(asked({ gravity: 1 }, 'moon').explain, /weighs more \(0\.972 N instead of 0\.6 N\)/);
  assert.equal(asked({ blockSize: 0.6 }, 'bigger'), undefined);
  assert.equal(asked({ fluidDensity: 10000 }, 'denser'), undefined);
});

test('the buoyancy cheat sheet works its example from the physics module', () => {
  // 600·0.1³ = 0.6 kg weighing 5.886 N; fully under it would push aside 1000·9.81·0.001 = 9.81 N; d = 0.06 m.
  const p = withDefaults('buoyancy');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A cube 0.1 m on a side, of density 600 kg/m³, is lowered into fluid of density 1000 kg/m³, where g = 9.81 m/s². Does it float, and how much of it ends up under?',
    'Its mass is m = ρ_b·a³ = 0.6 kg, so it weighs m·g = 5.886 N.',
    'Fully under, it would push aside fluid weighing F_b = ρ_f·g·a³ = 9.81 N, more than its weight, so it floats.',
    'It floats with d/a = ρ_b/ρ_f = 0.6 of its side under: d = 0.06 m, and the scale reads 0.',
  ]);
});

test("the buoyancy cheat sheet: d is how much of the block's height is under, never its depth, and each symbol's unit", () => {
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [['F_b', 'N'], ['ρ_f', 'kg/m³'], ['g', 'm/s²'], ['a', 'm'], ['d', 'm'], ['T', 'N'], ['m', 'kg'], ['ρ_b', 'kg/m³']]);
  assert.deepEqual(sheet.symbols[4], ['d', "how much of the block's height is under the surface (at most a)", 'm']);
  // 2700 kg/m³ at the defaults sinks, and the winch stops with its bottom 1.3a = 0.13 m deep. F_b = ρ_f·g·a²·d with
  // d = a = 0.1 m: 1000·9.81·0.01·0.1 = 9.81 N, so T = 2700·0.001·9.81 − 9.81 = 26.487 − 9.81 = 16.677 N. The depth
  // in its place would give 1000·9.81·0.01·0.13 = 12.75 N.
  const p = withDefaults('buoyancy', { blockDensity: 2700 });
  const tr = track(p);
  assert.deepEqual(liveRows('buoyancy', tr.at(tr.horizon)), [
    ['Depth of its bottom', '0.13 m'],
    ['Buoyant force', '9.81 N'],
    ['Scale reading', '16.68 N'],
  ]);
  close(tr.at(tr.horizon).submerged, 0.1, 1e-12, 'd = a, not the depth');
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'The block is lowered so slowly that the forces on it always balance: no splashes, waves or drag.');
});

test("'bigger' names the masses played when the side played is a step a little off twice", () => {
  // 0.444 m asked twice as long plays the step 0.89 m, 2.0045 times. 600 kg/m³ · 0.444³ m³ = 52.52 kg and
  // 600 · 0.89³ = 423.0 kg: 8.054 times, not the 8 times a doubled side gives.
  const q = asked({ blockSize: 0.444 }, 'bigger');
  assert.deepEqual(q.changes, [{ key: 'blockSize', from: 0.444, to: 0.89 }]);
  assert.equal(q.explain, "60% of it is under both times: the share under is its density over the fluid's, 600 ÷ 1000. The bigger block is 8.054 times as heavy (423 kg instead of 52.52 kg), but at the same share under it also pushes aside 8.054 times as much fluid.");
  // 0.24995 m plays 0.5 m, 2.0004 times: the side prints as twice, but the mass, 2.0004³ = 8.005 times, does not.
  // 600 · 0.24995³ = 9.369 kg and 600 · 0.5³ = 75 kg.
  assert.match(asked({ blockSize: 0.24995 }, 'bigger').explain, /The bigger block is 8\.005 times as heavy \(75 kg instead of 9\.369 kg\)/);
  assert.match(asked({}, 'bigger').explain, /Twice the side makes it 8 times as heavy \(4\.8 kg instead of 0\.6 kg\)/);
});
