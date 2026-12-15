import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECS, checkParams, lesson, liveRows, resultRows, withDefaults } from '../../registry.js';
import { assumptions, energy, graphs, inclineSummary, refuse, spec, summary, track } from './physics.js';
import { describe, formula, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

// What the page plots and fills for a state, read through each graph series' and energy store's own key, by label.
const curves = (st) => Object.fromEntries(graphs.flatMap((g) => g.series.map((q) => [q.label, st[q.key]])));
const bars = (st) => Object.fromEntries(energy.stores.map((q) => [q.label, st[q.key]]));

// A 3-4-5 slope: sin θ = 0.6, cos θ = 0.8 (tan θ = 0.75). With g = 10 and m = 2 the weight is 20 N, N = 16 N
// and the pull down the slope is 12 N, so every number below can be worked by hand.
const T345 = 36.86989764584402;
const p345 = (params) => withDefaults('incline', { slopeAngle: T345, gravity: 10, mass: 2, ...params });

function checkState(st, want, msg) {
  for (const [key, value] of Object.entries(want)) close(st[key], value, 1e-9, `${msg}: ${key}`);
}

test('incline default: pushed up a 30° slope at 5 m/s it stops, slides back and leaves at the bottom', () => {
  // N = 9.81·cos 30° = 8.495709, pull 4.905, μs·N = 3.398284, μk·N = 2.548713 N. Up: a = −(4.905 + 2.548713) =
  // −7.453713; it stops at 5 / 7.453713 = 0.6708066 s, 25 / 14.907426 = 1.677017 m up. Down: a = −2.356287, back in
  // √(3.354033 / 2.356287) = 1.193080 s, so it leaves at 1.863887 s at 2.811239 m/s; heat 2.548713·3.354033 = 8.548467 J.
  const s = summary(withDefaults('incline'));
  assert.equal(s.outcome, 'slides up, stops, slides back down');
  close(s.normalForce, 8.495709, 1e-6, 'N');
  close(s.pull, 4.905, 1e-12, 'pull');
  close(s.staticLimit, 3.398284, 1e-6, 'μs·N');
  close(s.accelerationUp, -7.453713, 1e-6, 'a up');
  close(s.accelerationDown, -2.356287, 1e-6, 'a down');
  close(s.stopTime, 0.6708066, 1e-6, 'stop time');
  close(s.endTime, 1.863887, 1e-6, 'end time');
  close(s.endSpeed, 2.811239, 1e-6, 'end speed');
  close(s.heat, 8.548467, 1e-6, 'heat');
  assert.equal(summary, inclineSummary, 'the server and the page read the summary tested here');
  assert.deepEqual(Object.keys(s).sort(), [...Object.keys(SPECS.incline.results), 'equation'].sort());
  assert.equal(s.equation, 'N = m·g·cos θ;  sliding: m·a = −m·g·sin θ ∓ μk·N (friction against the motion);  at rest it stays while tan θ ≤ μs');
  assert.equal(spec.rules, 'incline is also rejected when kineticFriction is larger than staticFriction. The block starts at the bottom of the slope when startVelocity is above 0 (pushed up it), otherwise at the top (below 0 pushed down it, 0 let go from rest).');
  assert.equal(SPECS.incline.rules, spec.rules, 'the tool description reads these rules');
});

test('incline graphs and energy bar: each curve and store is the one its label names', () => {
  const series = graphs.map((g) => [g.title, g.x.key, g.y.unit, g.series.map((q) => [q.key, q.label, q.idea, q.dash === true])]);
  assert.deepEqual(series, [
    ['Velocity along the slope (+ is up)', 't', 'm/s', [['v', 'v', 'velocity', false]]],
    ['Forces along the slope (+ is up)', 't', 'N', [['friction', 'friction f', 'force', false], ['weightAlong', 'weight along slope', 'force', true]]],
  ]);
  assert.equal(energy.unit, 'J');
  assert.deepEqual(energy.stores.map((q) => [q.key, q.label, q.idea]), [
    ['kinetic', 'kinetic', 'kinetic'],
    ['potential', 'potential', 'potential'],
    ['heat', 'heat', 'heat'],
  ]);
});

test('incline 3-4-5 slope pushed up at 4 m/s with μk = 0.25: up at −8, stops after 1 m, back down at −4', () => {
  const p = p345({ staticFriction: 0.5, kineticFriction: 0.25, startVelocity: 4 });
  const s = summary(p);
  assert.equal(s.outcome, 'slides up, stops, slides back down');
  close(s.normalForce, 16, 1e-9, 'N');
  close(s.pull, 12, 1e-9, 'pull');
  close(s.staticLimit, 8, 1e-9, 'μs·N');
  close(s.accelerationUp, -8, 1e-9, 'a up = −10·(0.6 + 0.2)');
  close(s.accelerationDown, -4, 1e-9, 'a down = −10·(0.6 − 0.2)');
  close(s.stopTime, 0.5, 1e-9, 'stops at 4/8 s');
  close(s.endTime, 1.2071068, 1e-7, 'back down 1 m in √0.5 s');
  close(s.endSpeed, 2.8284271, 1e-7, '4·√0.5 m/s');
  close(s.heat, 8, 1e-9, '4 N over 2 m');
  const tr = track(p);
  close(tr.horizon, 1.2071068, 1e-7, 'horizon is the end time');
  // t = 0.25: s = 4·0.25 − 4·0.25² = 0.75 m, v = 2; friction 4 N down the slope.
  checkState(tr.at(0.25), { s: 0.75, v: 2, a: -8, friction: -4, heat: 3, kinetic: 4, potential: 9, total: 16 }, 't = 0.25');
  checkState(tr.at(0.25), { normal: 16, weight: 20, pull: 12, weightAlong: -12 }, 'forces for the arrows');
  // The same moment as the page draws it: the curves v, f and the weight along the slope (−12 N), and the bars:
  // kinetic ½·2·2² = 4 J, potential 20 N·(0.75·0.6) m = 9 J, heat 4 N·0.75 m = 3 J.
  const now = tr.at(0.25);
  assert.equal(now[graphs[0].x.key], 0.25, 'graph 1 plots against t');
  assert.equal(now[graphs[1].x.key], 0.25, 'graph 2 plots against t');
  checkState(curves(now), { v: 2, 'friction f': -4, 'weight along slope': -12 }, 'graph curves at t = 0.25');
  checkState(bars(now), { kinetic: 4, potential: 9, heat: 3 }, 'energy bar at t = 0.25');
  // t = 1: 0.5 s into the slide down from 1 m: s = 1 − 2·0.25 = 0.5 m, v = −2; friction 4 N up the slope.
  checkState(tr.at(1), { s: 0.5, v: -2, a: -4, friction: 4, heat: 6, kinetic: 4, potential: 6, total: 16 }, 't = 1');
  // Kinetic ½·2·(−2)² = 4 J, potential 20·(0.5·0.6) = 6 J, heat 4 N over 1 m up and 0.5 m down = 6 J.
  checkState(curves(tr.at(1)), { v: -2, 'friction f': 4, 'weight along slope': -12 }, 'graph curves at t = 1');
  checkState(bars(tr.at(1)), { kinetic: 4, potential: 6, heat: 6 }, 'energy bar at t = 1');
});

test('incline pushed up where static friction can hold it: it stops and stays, held by 12 N of the 12.8 N', () => {
  const p = p345({ staticFriction: 0.8, kineticFriction: 0.5, startVelocity: 4 });
  const s = summary(p);
  assert.equal(s.outcome, 'slides up, stops and stays');
  close(s.accelerationUp, -10, 1e-9, 'a up = −10·(0.6 + 0.4)');
  assert.equal(s.accelerationDown, null);
  close(s.stopTime, 0.4, 1e-9, 'stop time');
  assert.equal(s.endTime, null);
  assert.equal(s.endSpeed, null);
  close(s.heat, 6.4, 1e-9, '8 N over 0.8 m');
  const tr = track(p);
  close(tr.horizon, 0.6, 1e-9, 'half as long again as it took to stop');
  checkState(tr.at(0.5), { s: 0.8, v: 0, a: 0, friction: 12, heat: 6.4, kinetic: 0, potential: 9.6 }, 'at rest');
});

test('incline at rest where tan θ ≤ μs stays put, held by friction equal to the pull, not μs·N', () => {
  const p = p345({ staticFriction: 0.8, kineticFriction: 0.5, startVelocity: 0 });
  const s = summary(p);
  assert.equal(s.outcome, 'stays put');
  assert.equal(s.stopTime, 0);
  for (const key of ['accelerationUp', 'accelerationDown', 'endTime', 'endSpeed']) assert.equal(s[key], null, key);
  assert.equal(s.heat, 0);
  const tr = track(p);
  assert.equal(tr.horizon, 2);
  checkState(tr.at(1), { s: 3, v: 0, a: 0, friction: 12, kinetic: 0, potential: 36, heat: 0 }, 'held at the top');
  // tan θ = μs = 0 exactly: on a level floor with no friction at all, nothing moves it either.
  const ice = summary(withDefaults('incline', { slopeAngle: 0, staticFriction: 0, kineticFriction: 0, startVelocity: 0 }));
  assert.equal(ice.outcome, 'stays put');
  assert.equal(ice.endTime, null);
});

test('incline let go from rest where tan θ > μs slips: a = −2 m/s², 4 m in 2 s, 4 m/s, 32 J of 48 J to heat', () => {
  const p = p345({ staticFriction: 0.5, kineticFriction: 0.5, startVelocity: 0, slopeLength: 4 });
  const s = summary(p);
  assert.equal(s.outcome, 'slips and slides down to the bottom');
  close(s.accelerationDown, -2, 1e-9, 'a = −10·(0.6 − 0.4)');
  assert.equal(s.stopTime, null);
  close(s.endTime, 2, 1e-9, 'end time');
  close(s.endSpeed, 4, 1e-9, 'end speed');
  close(s.heat, 32, 1e-9, '8 N over 4 m');
  checkState(track(p).at(1), { s: 3, v: -2, friction: 8, kinetic: 4, potential: 36, heat: 8, total: 48 }, 't = 1');
});

test('incline pushed down: it slows to a stop when μk·cos θ > sin θ, and speeds up when less', () => {
  const slow = p345({ staticFriction: 1, kineticFriction: 1, startVelocity: -2 });
  const s = summary(slow);
  assert.equal(s.outcome, 'slides down, stops and stays');
  close(s.accelerationDown, 2, 1e-9, 'a = −10·(0.6 − 0.8)');
  close(s.stopTime, 1, 1e-9, 'stops after 2/2 s');
  close(s.heat, 16, 1e-9, '16 N over 1 m');
  const tr = track(slow);
  close(tr.horizon, 1.5, 1e-9, 'horizon');
  checkState(tr.at(1.2), { s: 2, v: 0, friction: 12, potential: 24, heat: 16, total: 40 }, 'held 1 m down');

  const fast = p345({ staticFriction: 0.25, kineticFriction: 0.25, startVelocity: -1 });
  const f = summary(fast);
  assert.equal(f.outcome, 'slides down to the bottom');
  assert.equal(f.stopTime, null, 'it speeds up all the way, so it never stops');
  assert.equal(f.accelerationUp, null);
  close(f.accelerationDown, -4, 1e-9, 'a = −10·(0.6 − 0.2)');
  close(f.endTime, 1, 1e-9, 'v² = 1 + 2·4·3 = 25: 5 m/s after (5 − 1)/4 s');
  close(f.endSpeed, 5, 1e-9, 'end speed');
  close(f.heat, 12, 1e-9, '4 N over 3 m');
  close(track(fast).at(0).total, 37, 1e-9, '1 J moving + 36 J at the top');
});

test('incline pushed up fast enough slides off the top: v² = 25 − 2·8·1, 3 m/s after 0.25 s', () => {
  const p = p345({ staticFriction: 0.25, kineticFriction: 0.25, startVelocity: 5, slopeLength: 1 });
  const s = summary(p);
  assert.equal(s.outcome, 'slides up and off the top');
  assert.equal(s.stopTime, null);
  assert.equal(s.accelerationDown, null);
  close(s.endTime, 0.25, 1e-9, 'end time');
  close(s.endSpeed, 3, 1e-9, 'end speed');
  close(s.heat, 4, 1e-9, '4 N over 1 m');
  // The run (graphs and playback) ends as it leaves the top, at the top: a = −8, so v = 5 − 8·0.25 = 3 m/s.
  const tr = track(p);
  close(tr.horizon, 0.25, 1e-9, 'the run ends as it leaves the top');
  checkState(tr.at(0.25), { s: 1, v: 3, heat: 4, kinetic: 9, potential: 12 }, 'leaving the top: ½·2·3² = 9 J, 20·0.6 = 12 J');
});

test('incline on level ground: only friction acts along it, and nothing pulls it back', () => {
  const p = withDefaults('incline', { slopeAngle: 0, gravity: 10, mass: 2, staticFriction: 0.5, kineticFriction: 0.5, startVelocity: 3 });
  const s = summary(p);
  assert.equal(s.outcome, 'slides, stops and stays');
  close(s.normalForce, 20, 1e-12, 'N = mg');
  assert.equal(s.pull, 0);
  close(s.accelerationUp, -5, 1e-12, 'a = −μk·g');
  close(s.stopTime, 0.6, 1e-12, 'stop time');
  close(s.heat, 9, 1e-12, 'all ½·2·3² = 9 J');
  checkState(track(p).at(0.7), { s: 0.9, v: 0, friction: 0, heat: 9 }, 'at rest, no friction needed');

  const left = withDefaults('incline', { slopeAngle: 0, gravity: 10, mass: 2, staticFriction: 0.5, kineticFriction: 0.1, startVelocity: -3 });
  const l = summary(left);
  assert.equal(l.outcome, 'slides off the end');
  assert.equal(l.stopTime, null, 'it leaves the left end still moving');
  close(l.accelerationDown, 1, 1e-12, 'slows at μk·g');
  close(l.endSpeed, 1.7320508, 1e-7, 'v² = 9 − 2·1·3 = 3');
  close(l.endTime, 1.2679492, 1e-7, '(3 − √3)/1 s');
  close(l.heat, 6, 1e-12, '2 N over 3 m');
  close(track(left).horizon, 1.2679492, 1e-7, 'the run ends as it leaves');
});

test('incline on a level floor with no friction slides off the right end at the speed it started with', () => {
  // Nothing acts along it: 3 m at 2 m/s takes 1.5 s, and it leaves at 2 m/s with no heat.
  const p = withDefaults('incline', { slopeAngle: 0, slopeLength: 3, gravity: 10, mass: 1, staticFriction: 0, kineticFriction: 0, startVelocity: 2 });
  const s = summary(p);
  assert.equal(s.outcome, 'slides off the end');
  assert.equal(s.stopTime, null);
  assert.equal(s.accelerationDown, null);
  close(s.accelerationUp, 0, 0, 'nothing slows it (−0 counts as 0)');
  close(s.endTime, 1.5, 1e-12, '3 m / 2 m/s');
  close(s.endSpeed, 2, 1e-12, 'end speed');
  assert.equal(s.heat, 0);
  const tr = track(p);
  close(tr.horizon, 1.5, 1e-12, 'the run ends as it leaves the right end');
  checkState(tr.at(0.75), { s: 1.5, v: 2, a: 0, friction: 0, kinetic: 2, heat: 0 }, 'half way: ½·1·2² = 2 J');
  checkState(tr.at(9), { s: 3, v: 2 }, 'held at the right end after the run');
});

test('incline on level ground that stops exactly at an end stays there: it reaches the end at 0 m/s', () => {
  // μk·g = 0.1·10 = 1 m/s²: from 2 m/s it stops after 2 s, 2²/(2·1) = 2 m on, exactly the 2 m length. Static
  // friction then holds it (nothing pulls it), so the run lasts 1.5·2 = 3 s. Heat: μk·m·g = 1 N over 2 m = 2 J.
  const level = { slopeAngle: 0, slopeLength: 2, gravity: 10, mass: 1, staticFriction: 0.2, kineticFriction: 0.1 };
  for (const [startVelocity, rest, side] of [[2, 2, 'pushed right, it stops at the right end'], [-2, 0, 'pushed left, it stops at the left end']]) {
    const p = withDefaults('incline', { ...level, startVelocity });
    const s = summary(p);
    assert.equal(s.outcome, 'slides, stops and stays', side);
    close(s.stopTime, 2, 1e-12, `stop time, ${side}`);
    assert.equal(s.endTime, null, side);
    assert.equal(s.endSpeed, null, side);
    close(s.heat, 2, 1e-12, `heat, ${side}`);
    const tr = track(p);
    close(tr.horizon, 3, 1e-12, `horizon, ${side}`);
    checkState(tr.at(3), { s: rest, v: 0, a: 0, friction: 0, kinetic: 0, heat: 2 }, side);
  }
});

test('incline without friction: up and down at g·sin θ, back at the speed it set off, no heat', () => {
  const s = summary(withDefaults('incline', { slopeAngle: 30, gravity: 10, staticFriction: 0, kineticFriction: 0, startVelocity: 5 }));
  assert.equal(s.outcome, 'slides up, stops, slides back down');
  close(s.accelerationUp, -5, 1e-9, 'a up');
  close(s.accelerationDown, -5, 1e-9, 'a down');
  close(s.stopTime, 1, 1e-9, 'stops after 1 s, 2.5 m up');
  close(s.endTime, 2, 1e-9, 'back after 2 s');
  close(s.endSpeed, 5, 1e-9, 'end speed');
  assert.equal(s.heat, 0);

  const rest = summary(withDefaults('incline', { slopeAngle: 30, gravity: 10, staticFriction: 0, kineticFriction: 0, startVelocity: 0, slopeLength: 5 }));
  close(rest.endTime, 1.4142136, 1e-7, '5 m at 5 m/s²: √2 s');
  close(rest.endSpeed, 7.0710678, 1e-7, '√50 m/s');
});

test('incline at rest: tan θ = μs exactly still holds, a little less μs and it slips', () => {
  const at45 = (staticFriction) => summary(withDefaults('incline', { slopeAngle: 45, staticFriction, kineticFriction: 0.5, startVelocity: 0 })).outcome;
  assert.equal(at45(1), 'stays put');
  assert.equal(at45(0.99), 'slips and slides down to the bottom');
  assert.equal(summary(p345({ staticFriction: 0.75, kineticFriction: 0.5, startVelocity: 0 })).outcome, 'stays put');
  assert.equal(summary(p345({ staticFriction: 0.74, kineticFriction: 0.5, startVelocity: 0 })).outcome, 'slips and slides down to the bottom');
});

test('incline with μk = tan θ slides down at a steady speed: 3 m at 2 m/s in 1.5 s, all 42.43 J of drop to heat', () => {
  const p = withDefaults('incline', { slopeAngle: 45, gravity: 10, mass: 2, staticFriction: 1, kineticFriction: 1, startVelocity: -2 });
  const s = summary(p);
  assert.equal(s.outcome, 'slides down to the bottom');
  assert.ok(Math.abs(s.accelerationDown) < 1e-12, `a = ${s.accelerationDown}`);
  close(s.endTime, 1.5, 1e-9, 'end time');
  close(s.endSpeed, 2, 1e-9, 'end speed');
  close(s.heat, 42.426407, 1e-7, '20·cos 45° N over 3 m');
  const steady = notes(p, s, { track: track(p) });
  assert.match(steady[0], /exactly balances/);
});

test('incline refuses μk above μs, names both params, and takes μk = μs', () => {
  const problems = checkParams('incline', { staticFriction: 0.4, kineticFriction: 0.41 });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^incline: /);
  assert.match(problems[0], /μk = 0\.41/);
  assert.match(problems[0], /Lower kineticFriction or raise staticFriction\./);
  const label = (key) => SPECS.incline.params[key].label;
  assert.match(refuse(withDefaults('incline', { staticFriction: 0.4, kineticFriction: 0.41 }), label), /Lower Kinetic friction μk or raise Static friction μs\./);
  assert.deepEqual(checkParams('incline', { staticFriction: 0.4, kineticFriction: 0.4 }), []);
  assert.deepEqual(checkParams('incline', { staticFriction: 0, kineticFriction: 0 }), []);
  assert.deepEqual(checkParams('incline', { staticFriction: 1.2, kineticFriction: 1.2 }), []);
  assert.deepEqual(checkParams('incline', { slopeAngle: 60, slopeLength: 10, startVelocity: -10, mass: 20, gravity: 25 }), []);
  assert.deepEqual(checkParams('incline', { slopeAngle: 60.5 }), ['slopeAngle must be between 0 and 60']);
});

test('incline track holds the start before t = 0 and the end after the horizon', () => {
  const tr = track(p345({ staticFriction: 0.5, kineticFriction: 0.25, startVelocity: 4 }));
  const keys = ['s', 'v', 'a', 'friction', 'kinetic', 'potential', 'heat'];
  const pick = (st) => keys.map((k) => st[k]);
  assert.deepEqual(pick(tr.at(-1)), pick(tr.at(0)));
  assert.deepEqual(pick(tr.at(tr.horizon + 3)), pick(tr.at(tr.horizon)));
  checkState(tr.at(-1), { s: 0, v: 4, heat: 0 }, 'before the start');
  checkState(tr.at(9), { s: 0, v: -2.828427125, heat: 8 }, 'after the end: −2√2 m/s');
  // A start speed so small that the run underflows to 0 s still plays for 1 ns, at rest at the bottom.
  const tiny = track(withDefaults('incline', { startVelocity: 5e-324 }));
  assert.equal(tiny.horizon, 1e-9);
  checkState(tiny.at(1e-9), { s: 0, v: 0, heat: 0 }, 'underflowed run');
});

const CASES = [
  {},
  { slopeAngle: T345, gravity: 10, mass: 2, staticFriction: 0.5, kineticFriction: 0.25, startVelocity: 4 },
  { slopeAngle: T345, gravity: 10, mass: 2, staticFriction: 0.8, kineticFriction: 0.5, startVelocity: 4 },
  { slopeAngle: T345, gravity: 10, mass: 2, staticFriction: 1, kineticFriction: 1, startVelocity: -2 },
  { slopeAngle: 50, staticFriction: 0.3, kineticFriction: 0.2, startVelocity: 0, slopeLength: 8 },
  { slopeAngle: 12, staticFriction: 0.9, kineticFriction: 0.6, startVelocity: -6 },
  { slopeAngle: 0, staticFriction: 0.2, kineticFriction: 0.1, startVelocity: 2 },
];

test('incline energy: kinetic + potential + heat is the start energy at every time, and heat never falls', () => {
  for (const params of CASES) {
    const tr = track(withDefaults('incline', params));
    const start = tr.at(0).total;
    let heat = 0;
    for (let i = 0; i <= 60; i++) {
      const st = tr.at((tr.horizon * i) / 60);
      // The bar's own stores, read through their keys, make up the start energy.
      close(energy.stores.reduce((sum, q) => sum + st[q.key], 0), start, 1e-9, `the bar's stores at step ${i} of ${JSON.stringify(params)}`);
      close(st.total, start, 1e-9, `total at step ${i} of ${JSON.stringify(params)}`);
      const bar = bars(st);
      assert.ok(bar.heat >= heat - 1e-12, `heat falls at step ${i} of ${JSON.stringify(params)}`);
      assert.ok(bar.kinetic >= 0 && bar.potential >= -1e-9 && bar.heat >= 0, `stores stay positive at step ${i}`);
      heat = bar.heat;
    }
    close(heat, summary(withDefaults('incline', params)).heat, 1e-9, 'heat at the end is the summary heat');
  }
});

test('incline forces: friction plus the weight along the slope is m·a, kinetic friction is μk·N, static at most μs·N', () => {
  for (const params of CASES) {
    const p = withDefaults('incline', params);
    const s = summary(p);
    const tr = track(p);
    for (let i = 0; i <= 40; i++) {
      const st = tr.at((tr.horizon * i) / 40);
      close(st.friction + st.weightAlong, p.mass * st.a, 1e-9, `Newton at step ${i} of ${JSON.stringify(params)}`);
      if (st.a === 0 && st.v === 0) assert.ok(Math.abs(st.friction) <= s.staticLimit + 1e-12, 'static friction within μs·N');
      else close(Math.abs(st.friction), p.kineticFriction * s.normalForce, 1e-9, 'kinetic friction is μk·N');
    }
  }
});

test('incline track and summary are finite over the slider ranges, and the block never leaves the slope', () => {
  const spec = SPECS.incline.params;
  const keys = Object.keys(spec);
  const values = keys.map((k) => [spec[k].min, spec[k].def, spec[k].max]);
  const stateKeys = ['s', 'v', 'a', 'friction', 'weightAlong', 'kinetic', 'potential', 'heat', 'total'];
  let checked = 0;
  for (let n = 0; n < 3 ** keys.length; n++) {
    const params = Object.fromEntries(keys.map((k, i) => [k, values[i][Math.floor(n / 3 ** i) % 3]]));
    if (checkParams('incline', params).length) continue;
    const p = withDefaults('incline', params);
    const s = summary(p);
    for (const [key, v] of Object.entries(s)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${key} for ${JSON.stringify(params)}`);
    const tr = track(p);
    assert.ok(Number.isFinite(tr.horizon) && tr.horizon > 0, `horizon for ${JSON.stringify(params)}`);
    for (const t of [-1, 0, tr.horizon / 3, tr.horizon, tr.horizon + 1]) {
      const st = tr.at(t);
      for (const key of stateKeys) assert.ok(Number.isFinite(st[key]), `${key} at t = ${t} for ${JSON.stringify(params)}`);
      assert.ok(st.s >= -1e-9 && st.s <= p.slopeLength + 1e-9, `s = ${st.s} at t = ${t} for ${JSON.stringify(params)}`);
    }
    checked++;
  }
  assert.equal(checked, 1458, 'all 3^7 = 2187 but the 729 with μk > μs');
});

test('incline rows on the page and in the tool result, for the defaults', () => {
  const p = withDefaults('incline');
  const rows = Object.fromEntries(resultRows('incline', summary(p)));
  assert.equal(rows['What happens'], 'slides up, stops, slides back down');
  assert.equal(rows['Normal force N = mg cos θ'], '8.496 N');
  assert.equal(rows['Acceleration sliding up'], '-7.454 m/s²');
  assert.equal(rows['v = 0 at'], '0.6708 s');
  assert.equal(rows['Heat from friction'], '8.548 J');
  assert.deepEqual(liveRows('incline', track(p).at(0)), [
    ['Distance up the slope', '0 m'],
    ['Velocity', '5 m/s'],
    ['Acceleration', '-7.454 m/s²'],
    ['Friction force', '-2.549 N'],
  ]);
  const held = Object.fromEntries(resultRows('incline', summary(p345({ staticFriction: 0.8, kineticFriction: 0.5, startVelocity: 0 }))));
  assert.equal(held['Acceleration sliding down'], 'does not slide down');
  assert.equal(held['Leaves the slope at'], 'stays on the slope');
  assert.equal(held['v = 0 at'], '0 s', 'at rest from the start');
  const slips = Object.fromEntries(resultRows('incline', summary(p345({ staticFriction: 0.5, kineticFriction: 0.5, startVelocity: 0 }))));
  assert.equal(slips['v = 0 at'], 'never stops');
});

test('incline notes and description give the numbers of the run', () => {
  const p = withDefaults('incline');
  const s = summary(p);
  // The numbers worked in the first test: μk·N 2.548713, pull 4.905, 7.453713 up, μs·N 3.398284, 2.356287 down,
  // back at 2.811239 m/s. One idea a note.
  assert.deepEqual(notes(p, s, { track: track(p) }), [
    'Going up, friction (2.549 N) and the 4.905 N pull both slow it, at 7.454 m/s².',
    "At the stop the pull beats static friction's 3.398 N limit, so it slides back down.",
    'Friction now points up the slope: it speeds up at only 2.356 m/s², returning at 2.811 m/s.',
  ]);
  const words = describe(p, s);
  for (const n of ['30° slope 3 m long', 'pushed up the slope at 5 m/s', 'stops after 0.6708 s', 'A dimension marks the 3 m the block can slide; the slope is drawn one block longer']) {
    assert.ok(words.includes(n), `description gives ${n}`);
  }
  const held = p345({ staticFriction: 0.8, kineticFriction: 0.5, startVelocity: 0 });
  const heldText = notes(held, summary(held), { track: track(held) }).join(' ');
  assert.match(heldText, /needs only 12 N of its 12\.8 N limit/);
  assert.match(heldText, /steeper than 38\.66°/, 'the angle of repose, atan 0.8');
  // Friction μk·N = 0.5·16 = 8 N; a = −10·(0.6 − 0.4) = −2; without friction g·sin θ = 6 m/s².
  const slip = p345({ staticFriction: 0.5, kineticFriction: 0.5, startVelocity: 0, slopeLength: 4 });
  assert.match(notes(slip, summary(slip), { track: track(slip) }).join(' '), /Friction \(8 N\) cancels part of the pull: it speeds up at 2 m\/s², not g·sin θ = 6 m\/s²/);
});

test('incline description names only the arrows the run draws', () => {
  const arrowsIn = (params) => {
    const p = withDefaults('incline', params);
    return describe(p, summary(p)).match(/Arrows show (.*?)\. A dimension/)[1];
  };
  const parts = "its weight mg with the weight's parts along and across the slope (mg sin θ, mg cos θ)";
  assert.equal(arrowsIn({}), `${parts}, the normal force N, friction f, its velocity v and its acceleration a`);
  // Held at rest: static friction 12 N of the 20 N weight, but nothing moves, so no v and no a.
  assert.equal(arrowsIn({ slopeAngle: T345, gravity: 10, mass: 2, staticFriction: 0.8, kineticFriction: 0.5, startVelocity: 0 }), `${parts}, the normal force N and friction f`);
  // μk = tan 45° = 1: it slides at a steady 2 m/s, so a is zero all run.
  assert.equal(arrowsIn({ slopeAngle: 45, staticFriction: 1, kineticFriction: 1, startVelocity: -2 }), `${parts}, the normal force N, friction f and its velocity v`);
  // A frictionless level floor: no friction and no acceleration; at rest on it, not even v.
  assert.equal(arrowsIn({ slopeAngle: 0, staticFriction: 0, kineticFriction: 0, startVelocity: 2 }), 'its weight mg, the normal force N and its velocity v');
  assert.equal(arrowsIn({ slopeAngle: 0, startVelocity: 0 }), 'its weight mg and the normal force N');
  // μk = 0.01 at 30°: friction 0.01·cos 30° = 0.9% of the weight, under the 4% an arrow needs to show.
  assert.equal(arrowsIn({ slopeAngle: 30, staticFriction: 0.02, kineticFriction: 0.01, startVelocity: 0 }), `${parts}, the normal force N, its velocity v and its acceleration a`);
  // At 1° the weight's parts are not drawn: mg sin 1° is 1.7% of the weight.
  assert.equal(arrowsIn({ slopeAngle: 1, staticFriction: 0.2, kineticFriction: 0.1, startVelocity: -2 }), 'its weight mg, the normal force N, friction f, its velocity v and its acceleration a');
});

test('incline notes on level ground say which way + is', () => {
  // μk·g = 0.1·10 = 1 m/s² against it: from 2 m/s it stops after 2 s; friction μk·m·g = 1 N.
  const p = withDefaults('incline', { slopeAngle: 0, slopeLength: 3, gravity: 10, mass: 1, staticFriction: 0.2, kineticFriction: 0.1, startVelocity: 2 });
  assert.deepEqual(notes(p, summary(p), { track: track(p) }), [
    'Only friction (1 N) acts along the floor: it slows at 1 m/s².',
    'It stops after 2 s and stays: nothing pulls it back.',
    'On level ground, “up the slope” in the results means to the right (+).',
  ]);
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('incline', params).find((q) => q.id === id);

test('the slope lesson answers from the physics at the defaults', () => {
  // 30°, μs 0.4, μk 0.3, up at 5 m/s: a = −9.81·(0.5 + 0.3·cos 30°) = −7.454 m/s², so it stops after 0.6708 s,
  // 1.677 m up; tan 30° = 0.5774 > 0.4, so it slides back down at 9.81·(0.5 − 0.2598) = 2.356 m/s² and leaves the
  // bottom after 0.6708 + √(2·1.677/2.356) = 1.864 s, at any mass. With μs = 0.6: up to 0.6·8.496 = 5.097 N of grip
  // against a 4.905 N pull, so it stays. At 45°: N = 9.81·cos 45° = 6.937 N instead of 8.496 N.
  assert.deepEqual(lesson('incline').map((q) => [q.id, q.answer]), [['heavier', 'same'], ['grippier', 'stays'], ['steeper', 'down']]);
  assert.match(asked({}, 'heavier').explain, /^It takes 1\.864 s both times: it slides up, stops, slides back down\./);
  assert.match(asked({}, 'grippier').explain, /^Static friction can hold up to μs·N = 5\.097 N, and the pull down the slope, m·g·sin θ, is only 4\.905 N, so it stays put: tan θ = 0\.5774 is no more than μs = 0\.6\.$/);
  assert.match(asked({}, 'steeper').explain, /^The slope's push went from 8\.496 N to 6\.937 N\./);
  const pin = (q) => ({ id: q.id, ask: q.ask, about: q.about, options: q.options, answer: q.answer, changes: q.changes, explain: q.explain });
  assert.deepEqual(lesson('incline').map(pin), [
    {
      id: 'heavier',
      ask: 'Use a block twice as heavy.',
      about: 'The time until it stops for good or leaves the slope…',
      options: [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']],
      answer: 'same',
      changes: [{ key: 'mass', from: 1, to: 2 }],
      explain: 'It takes 1.864 s both times: it slides up, stops, slides back down. Twice the mass is pulled down the slope twice as hard and rubs on it twice as hard, but it is also twice as hard to speed up or slow down, so every acceleration stays the same.',
    },
    {
      id: 'grippier',
      ask: 'Make the surface grip harder at rest: μs up by 0.2.',
      about: 'Once it is at rest on the slope, the block…',
      options: [['slides', 'slides down the slope'], ['stays', 'stays put']],
      answer: 'stays',
      changes: [{ key: 'staticFriction', from: 0.4, to: 0.6 }],
      explain: 'Static friction can hold up to μs·N = 5.097 N, and the pull down the slope, m·g·sin θ, is only 4.905 N, so it stays put: tan θ = 0.5774 is no more than μs = 0.6.',
    },
    {
      id: 'steeper',
      ask: 'Make the slope 15° steeper.',
      about: 'The push of the slope on the block (the normal force)…',
      options: [['up', 'goes up'], ['same', 'stays the same'], ['down', 'goes down']],
      answer: 'down',
      changes: [{ key: 'slopeAngle', from: 30, to: 45 }],
      explain: "The slope's push went from 8.496 N to 6.937 N. On a steeper slope less of the block's weight presses into the slope (N = m·g·cos θ), so the slope pushes back less.",
    },
  ]);
});

test('the slope lesson on level ground and without friction names only the forces there are', () => {
  // Level, μk 0.3, pushed at 3 m/s: it slows at 0.3·9.81 = 2.943 m/s² and stops after 3/2.943 = 1.019 s, 1.529 m on.
  // Nothing pulls it along the floor, so the question about it slipping once at rest is not asked.
  const level = { slopeAngle: 0, startVelocity: 3 };
  assert.deepEqual(lesson('incline', level).map((q) => q.id), ['heavier', 'steeper']);
  assert.equal(asked(level, 'heavier').explain, 'It takes 1.019 s both times: it slides, stops and stays. Twice the mass rubs on the floor twice as hard, but it is also twice as hard to speed up or slow down, so every acceleration stays the same.');
  // No friction on a 30° slope, up at 5 m/s: up and back at g·sin 30° = 4.905 m/s², 1.019 s each way, 2.039 s in all.
  const ice = { staticFriction: 0, kineticFriction: 0 };
  assert.equal(asked(ice, 'heavier').explain, 'It takes 2.039 s both times: it slides up, stops, slides back down. Twice the mass is pulled down the slope twice as hard, but it is also twice as hard to speed up or slow down, so every acceleration stays the same.');
  // No friction on level ground: 3 m at 2 m/s, 1.5 s, at any mass.
  assert.equal(asked({ ...ice, slopeAngle: 0, startVelocity: 2 }, 'heavier').explain, 'It takes 1.5 s both times: it slides off the end. With no friction on a level floor, nothing changes its speed, whatever its mass.');
});

test('the slope assumption says friction at rest gives just what holds the block, up to μs·N, as the readouts do', () => {
  // 20°, μs 0.5, μk 0.3, let go from rest: the pull m·g·sin 20° = 3.355 N is under μs·N = 0.5·9.81·cos 20° = 4.609 N
  // (tan 20° = 0.364 ≤ 0.5), so it stays put, held by 3.355 N of friction, not 4.609 N.
  const p = withDefaults('incline', { slopeAngle: 20, staticFriction: 0.5, kineticFriction: 0.3, startVelocity: 0 });
  const s = summary(p);
  assert.equal(s.outcome, 'stays put');
  close(s.staticLimit, 4.609192, 1e-6, 'μs·N');
  for (const t of [0, 1, 2]) close(track(p).at(t).friction, 3.355218, 1e-6, `friction at t = ${t} s`);
  assert.equal(assumptions[1], 'Sliding friction is μk times the push between block and slope, the same at every speed; at rest, friction gives just what holds the block, up to μs times that push.');
});

test('the slope lesson answers from the physics at other settings', () => {
  // 20°, 5 m, μs 0.5, μk 0.2, 3 kg up at 4 m/s: a = −9.81·(sin 20° + 0.2·cos 20°) = −5.199 m/s², stopping after
  // 0.7694 s, and tan 20° = 0.364 ≤ 0.5 holds it. N = 3·9.81·cos 20° = 27.66 N, 0.7·27.66 = 19.36 N of grip against
  // 3·9.81·sin 20° = 10.07 N; at 35° N = 24.11 N.
  const p = { slopeAngle: 20, slopeLength: 5, staticFriction: 0.5, kineticFriction: 0.2, startVelocity: 4, mass: 3 };
  assert.deepEqual(lesson('incline', p).map((q) => [q.id, q.answer]), [['heavier', 'same'], ['grippier', 'stays'], ['steeper', 'down']]);
  assert.match(asked(p, 'heavier').explain, /^It takes 0\.7694 s both times: it slides up, stops and stays\./);
  assert.match(asked(p, 'grippier').explain, /^Static friction can hold up to μs·N = 19\.36 N, .* is only 10\.07 N, .*tan θ = 0\.364 is no more than μs = 0\.7\.$/);
  assert.match(asked(p, 'steeper').explain, /^The slope's push went from 27\.66 N to 24\.11 N\./);
  // At 45°, μs = 0.6 holds 0.6·6.937 = 4.162 N against a 6.937 N pull: it slides, since tan 45° = 1 > 0.6.
  assert.equal(asked({ slopeAngle: 45 }, 'grippier').answer, 'slides');
  assert.match(asked({ slopeAngle: 45 }, 'grippier').explain, /^Static friction can hold up to μs·N = 4\.162 N, but the pull down the slope, m·g·sin θ, is 6\.937 N, so it slides down: tan θ = 1 is more than μs = 0\.6\.$/);
  // Off the top at 9 m/s it never rests on the slope; a block that stays put has no run to time; 50° + 15° is off
  // the slider.
  assert.equal(asked({ startVelocity: 9 }, 'grippier'), undefined);
  assert.equal(asked({ startVelocity: 0, slopeAngle: 10 }, 'heavier'), undefined);
  assert.equal(asked({ slopeAngle: 50, staticFriction: 1.2 }, 'steeper'), undefined);
});

test('the slope cheat sheet works its example from the physics module', () => {
  // N = 9.81·cos 30° = 8.496 N; μk·N = 2.549 N.
  const p = withDefaults('incline');
  // μ_s and μ_k as the symbols and the formula write them, which the sheet sets with subscripts.
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A 1 kg block is pushed up a 30° slope at 5 m/s, with μ_s = 0.4 and μ_k = 0.3, where g = 9.81 m/s². Does it come back down?',
    'N = m·g·cos θ = 8.496 N, so friction while it slides is μ_k·N = 2.549 N.',
    'Sliding up, gravity and friction both pull it back: a = −g·sin θ − μ_k·N/m = -7.454 m/s², so it stops after 0.6708 s.',
    'At rest, tan θ = 0.5774 is more than μ_s = 0.4, so static friction cannot hold it: it slides back down and leaves the bottom after 1.864 s.',
  ]);
  assert.equal(sheet.mistakes[1], 'Using μ_s while it slides, or μ_k while it sits still: static friction is for at rest, kinetic friction for sliding.');
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [
    ['N', 'N'],
    ['m', 'kg'],
    ['g', 'm/s²'],
    ['θ', '°'],
    ['a', 'm/s²'],
    ['μ_k', ''],
    ['μ_s', ''],
  ]);
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'The block slides without tipping or rolling, and the slope does not move.');
});

test('the slope formula sets each function name off with thin spaces, so mg sin θ does not read mgsinθ', () => {
  const names = formula.match(/<mi>(?:sin|cos|tan)<\/mi>/g);
  assert.equal(names.length, 3);
  assert.equal(formula.match(/<mspace width="0\.\d+em"\/><mi>(?:sin|cos|tan)<\/mi><mo>⁡<\/mo><mspace width="0\.17em"\/>/g)?.length, 3);
});

test("'heavier' names the factor played when the mass played is a step a little off twice", () => {
  // 2.01 kg asked twice as heavy plays the step 4 kg, 4/2.01 = 1.99 times.
  assert.equal(asked({ mass: 2.01 }, 'heavier').explain, 'It takes 1.864 s both times: it slides up, stops, slides back down. 1.99 times the mass is pulled down the slope 1.99 times as hard and rubs on it 1.99 times as hard, but it is also 1.99 times as hard to speed up or slow down, so every acceleration stays the same.');
});
