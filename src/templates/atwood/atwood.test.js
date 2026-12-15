import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lesson, liveRows, resultRows, withDefaults } from '../../registry.js';
import { assumptions, atwoodAt, atwoodBasics, atwoodSummary, energy, graphs, refuse, spec, summary, track } from './physics.js';
import { describe, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

const params = (o) => withDefaults('atwood', o);
// Expected page text is written with ~ for the no-break space that joins each number to its unit.
const nb = (text) => text.replaceAll('~', '\u00a0');

// Hand-worked machines.
// DEF: the defaults with g = 9. m_A = 2, m_B = 1, M = 3, h = 1. Mass to speed up 2 + 1 + 3/2 = 4.5 kg, driven by
//   (2 − 1)·9 = 9 N: a = 2 m/s², A falls; 2/9 = 22.22% of g. T_A = 2·(9 − 2) = 14 N, T_B = 1·(9 + 2) = 11 N,
//   14 − 11 = 3 N = (3/2)·2. t = √(2·1/2) = 1 s, v = 2 m/s, v² = 4: A ½·2·4 = 4 J, B ½·1·4 = 2 J,
//   pulley ¼·3·4 = 3 J, together (2 − 1)·9·1 = 9 J.
//   At t = 0.5 s: A down ½·2·0.5² = 0.25 m at 2·0.5 = 1 m/s, so A at 0.75 m and B at 0.25 m; A ½·2·1² = 1 J,
//   B ½·1·1² = 0.5 J, pulley ¼·3·1² = 0.75 J, still to release 9·(1 − 0.25) = 6.75 J; 9 J in all.
// BFALLS: m_A = 1, m_B = 3, light pulley, h = 2, g = 10. 4 kg driven by 20 N: a = 5 m/s², B falls. T_A = 1·(10 + 5)
//   = 15 N, T_B = 3·(10 − 5) = 15 N. t = √(2·2/5) = √0.8 s, v = 5·√0.8 = √20 = 4.472135955 m/s, v² = 20:
//   A ½·1·20 = 10 J, B ½·3·20 = 30 J, pulley 0, together 2·10·2 = 40 J.
// BPULLEY: as BFALLS with a 2 kg pulley. 1 + 3 + 2/2 = 5 kg driven by 20 N: a = 4 m/s², B falls; 40% of g.
//   T_A = 1·(10 + 4) = 14 N, T_B = 3·(10 − 4) = 18 N, 18 − 14 = 4 N = (2/2)·4. t = √(2·2/4) = 1 s, v = 4 m/s,
//   v² = 16: A ½·1·16 = 8 J, B ½·3·16 = 24 J, pulley ¼·2·16 = 8 J, together 2·10·2 = 40 J.
//   At t = 0.5 s: B down ½·4·0.5² = 0.5 m at 2 m/s, so A at 0.5 m and B at 1.5 m; A ½·1·2² = 2 J, B ½·3·2² = 6 J,
//   pulley ¼·2·2² = 2 J, still to release 20·(2 − 0.5) = 30 J; 40 J in all.
// HEAVY: m_A = 0.5, m_B = 0.3, M = 10.4, h = 0.5, g = 12. 0.8 + 5.2 = 6 kg driven by 0.2·12 = 2.4 N: a = 0.4 m/s²,
//   0.4/12 = 3.333% of g. T_A = 0.5·(12 − 0.4) = 5.8 N, T_B = 0.3·(12 + 0.4) = 3.72 N. t = √(2·0.5/0.4) = √2.5
//   = 1.58113883 s, v = 0.4·t = √0.4 = 0.632455532 m/s, v² = 0.4: A ½·0.5·0.4 = 0.1 J, B ½·0.3·0.4 = 0.06 J,
//   pulley ¼·10.4·0.4 = 1.04 J, together 2.4·0.5 = 1.2 J. The heavy pulley takes most of it.
// EVEN: m_A = m_B = 3, M = 5, h = 1, g = 10: no drive, nothing moves, the string holds each block's 30 N weight.
const DEF = { gravity: 9 };
const BFALLS = { mass1: 1, mass2: 3, pulleyMass: 0, startHeight: 2, gravity: 10 };
const BPULLEY = { mass1: 1, mass2: 3, pulleyMass: 2, startHeight: 2, gravity: 10 };
const HEAVY = { mass1: 0.5, mass2: 0.3, pulleyMass: 10.4, startHeight: 0.5, gravity: 12 };
const EVEN = { mass1: 3, mass2: 3, pulleyMass: 5, startHeight: 1, gravity: 10 };
const CASES = [DEF, BFALLS, BPULLEY, HEAVY, EVEN, {}];

test('the server and the page read the atwood summary tested here, and nothing in range is refused', () => {
  assert.equal(summary, atwoodSummary);
  for (const o of CASES) assert.equal(refuse(params(o), (k) => k), null, JSON.stringify(o));
});

test('the atwood spec, equation and tool text are exactly these, with no refusal rules', () => {
  assert.deepEqual(Object.keys(spec), ['title', 'topic', 'params', 'results', 'live']); // no rules: nothing is refused
  assert.equal(spec.rules, undefined);
  assert.equal(spec.title, 'Atwood machine');
  assert.equal(
    spec.topic,
    'two masses hanging on one string over a pulley, the heavier let go from a height and the lighter starting on the floor (Atwood machine, a lift and its counterweight, the string tension on each side, how a heavy pulley slows it); a light, unstretchable string over a solid-disc pulley that turns without slipping on a frictionless axle, and the run ends as the falling block lands.',
  );
  assert.deepEqual(spec.params, {
    mass1: { label: 'Mass A', unit: 'kg', def: 2, min: 0.1, max: 100, step: 0.1 },
    mass2: { label: 'Mass B', unit: 'kg', def: 1, min: 0.1, max: 100, step: 0.1 },
    pulleyMass: { label: 'Pulley mass (solid disc)', unit: 'kg', def: 3, min: 0, max: 20, step: 0.1 },
    startHeight: { label: 'Drop height (heavier block)', unit: 'm', def: 1, min: 0.1, max: 10, step: 0.05 },
    gravity: { label: 'Gravity', unit: 'm/s²', def: 9.81, min: 1, max: 25, step: 0.01 },
  });
  assert.deepEqual(spec.results, {
    falls: { label: 'Falling block', unit: '' },
    acceleration: { label: 'Acceleration of each block', unit: 'm/s²' },
    tensionA: { label: 'String tension at A', unit: 'N' },
    tensionB: { label: 'String tension at B', unit: 'N' },
    hitTime: { label: 'Time to hit the floor', unit: 's', none: 'never (balanced)' },
    hitSpeed: { label: 'Speed at impact', unit: 'm/s', none: 'never (balanced)' },
    kineticA: { label: 'Kinetic energy of A at impact', unit: 'J', none: 'no impact (balanced)' },
    kineticB: { label: 'Kinetic energy of B at impact', unit: 'J', none: 'no impact (balanced)' },
    pulleySpin: { label: 'Pulley spin energy at impact', unit: 'J', none: 'no impact (balanced)' },
  });
  assert.deepEqual(spec.live, {
    speed: { label: 'Speed of the blocks', unit: 'm/s' },
    heightA: { label: 'Height of A', unit: 'm' },
    heightB: { label: 'Height of B', unit: 'm' },
  });
  for (const o of CASES) {
    assert.equal(
      atwoodSummary(params(o)).equation,
      'a = (m_A − m_B)·g / (m_A + m_B + M/2),   T_A = m_A·(g − a),   T_B = m_B·(g + a),   t = √(2h/|a|)',
      JSON.stringify(o),
    );
  }
});

test('what drives the machine and what it must move: the weight difference and m_A + m_B + M/2', () => {
  const expect = [
    // [case, drive (N), inertia (kg), M/2 (kg), a (m/s², A down +), falling block, % of g, (M/2)·|a| (N)]
    // The last is the falling side's extra pull, worked above: DEF 14 − 11 = 3 N, BPULLEY 18 − 14 = 4 N,
    // HEAVY 5.8 − 3.72 = 2.08 N.
    [DEF, 9, 4.5, 1.5, 2, 'A', 22.22222222, 3], // 100·2/9 = 200/9
    [BFALLS, 20, 4, 0, -5, 'B', 50, 0],
    [BPULLEY, 20, 5, 1, -4, 'B', 40, 4],
    [HEAVY, 2.4, 6, 5.2, 0.4, 'A', 3.333333333, 2.08], // 100·0.4/12 = 10/3
    [EVEN, 0, 8.5, 2.5, 0, null, 0, 0], // 3 + 3 + 5/2
  ];
  for (const [o, drive, inertia, pulleyShare, a, faller, percent, spinPull] of expect) {
    const b = atwoodBasics(params(o));
    const msg = JSON.stringify(o);
    close(b.drive, drive, 1e-12, `drive, ${msg}`);
    close(b.inertia, inertia, 1e-12, `inertia, ${msg}`);
    close(b.pulleyShare, pulleyShare, 1e-12, `pulley's share of the mass sped up, ${msg}`);
    close(b.a, a, 1e-12, `a, ${msg}`);
    close(b.percentOfG, percent, 1e-9, `share of g, ${msg}`);
    close(b.spinPull, spinPull, 1e-12, `pull that spins the pulley, ${msg}`);
    assert.equal(b.faller, faller, `falling block, ${msg}`);
    assert.equal(b.balanced, faller === null, `balanced, ${msg}`);
  }
});

test('atwood headline results: acceleration, both tensions, time and speed at impact, and the energy split', () => {
  const expect = [
    // [case, falls, a, T_A, T_B, t, v, KE A, KE B, pulley spin]
    [DEF, 'A (left)', 2, 14, 11, 1, 2, 4, 2, 3],
    [BFALLS, 'B (right)', 5, 15, 15, 0.894427191, 4.472135955, 10, 30, 0],
    [BPULLEY, 'B (right)', 4, 14, 18, 1, 4, 8, 24, 8],
    [HEAVY, 'A (left)', 0.4, 5.8, 3.72, 1.58113883, 0.632455532, 0.1, 0.06, 1.04],
  ];
  for (const [o, falls, a, tA, tB, t, v, kA, kB, spin] of expect) {
    const s = atwoodSummary(params(o));
    const msg = JSON.stringify(o);
    assert.equal(s.falls, falls, `falls, ${msg}`);
    close(s.acceleration, a, 1e-12, `acceleration, ${msg}`);
    close(s.tensionA, tA, 1e-12, `tension at A, ${msg}`);
    close(s.tensionB, tB, 1e-12, `tension at B, ${msg}`);
    close(s.hitTime, t, 1e-9, `time to the floor, ${msg}`);
    close(s.hitSpeed, v, 1e-9, `speed at impact, ${msg}`);
    close(s.kineticA, kA, 1e-12, `kinetic A at impact, ${msg}`);
    close(s.kineticB, kB, 1e-12, `kinetic B at impact, ${msg}`);
    close(s.pulleySpin, spin, 1e-12, `pulley spin at impact, ${msg}`);
  }
  // Balanced: nothing falls, nothing hits the floor, and the string carries each block's weight, 3·10 = 30 N.
  const even = atwoodSummary(params(EVEN));
  assert.equal(even.falls, 'neither (balanced)');
  assert.equal(even.acceleration, 0);
  close(even.tensionA, 30, 1e-12, 'balanced tension at A');
  close(even.tensionB, 30, 1e-12, 'balanced tension at B');
  for (const key of ['hitTime', 'hitSpeed', 'kineticA', 'kineticB', 'pulleySpin']) assert.equal(even[key], null, `balanced ${key}`);
});

test('limiting cases reduce to the textbook formulas', () => {
  // A light pulley: a = (m_A − m_B)·g/(m_A + m_B) and one tension 2·m_A·m_B·g/(m_A + m_B). m_A = 4, m_B = 1:
  // a = 3·10/5 = 6 m/s², T = 2·4·1·10/5 = 16 N on both sides.
  const light = atwoodSummary(params({ mass1: 4, mass2: 1, pulleyMass: 0, gravity: 10 }));
  close(light.acceleration, 6, 1e-12, 'light pulley a');
  close(light.tensionA, 16, 1e-12, 'light pulley T at A');
  close(light.tensionB, 16, 1e-12, 'light pulley T at B');
  // B almost weightless: A all but falls freely. a = 99.9·10/100.1 = 9.980019980 m/s², just under g, and the string
  // pulls with 2·100·0.1·10/100.1 = 1.998001998 N, about twice B's 1 N weight, to lift B at nearly g.
  const free = atwoodSummary(params({ mass1: 100, mass2: 0.1, pulleyMass: 0, gravity: 10 }));
  close(free.acceleration, 9.98001998, 1e-9, 'near free fall a');
  close(free.tensionA, 1.998001998, 1e-9, 'near free fall T at A');
  close(free.tensionB, 1.998001998, 1e-9, 'near free fall T at B');
  // A pulley far heavier than the blocks: a = 0.1·10/(0.3 + 10) = 1/10.3 = 0.09708737864 m/s², near 2·Δm·g/M = 0.1.
  close(atwoodSummary(params({ mass1: 0.2, mass2: 0.1, pulleyMass: 20, gravity: 10 })).acceleration, 0.09708737864, 1e-9, 'heavy pulley a');
  // One slider step from balance still moves: 0.1·10/199.9 = 0.005002501251 m/s², and A, the heavier, falls.
  const step = atwoodSummary(params({ mass1: 100, mass2: 99.9, pulleyMass: 0, gravity: 10 }));
  close(step.acceleration, 0.005002501251, 1e-9, 'one step from balance');
  assert.equal(step.falls, 'A (left)');
  // Masses equal to rounding noise balance exactly: no motion and nothing to release.
  const noise = params({ mass1: 2, mass2: 2 + 1e-12 });
  assert.equal(atwoodBasics(noise).balanced, true);
  assert.equal(atwoodSummary(noise).acceleration, 0);
  assert.equal(track(noise).at(1).potential, 0);
  assert.equal(track(noise).at(1).total, 0);
});

test('the atwood state at given times, worked by hand', () => {
  // DEF and BPULLEY at 0.5 s are worked above. BFALLS at 0.4 s: B has gone down ½·5·0.4² = 0.4 m at 2 m/s and A
  // up from the floor; A ½·1·2² = 2 J, B ½·3·2² = 6 J, still to release 20·(2 − 0.4) = 32 J; 40 J in all.
  const expect = [
    // [case, t, travel, height A, height B, vA, vB, kinetic A, kinetic B, spin, potential, total]
    [DEF, 0.5, 0.25, 0.75, 0.25, -1, 1, 1, 0.5, 0.75, 6.75, 9],
    [BFALLS, 0.4, -0.4, 0.4, 1.6, 2, -2, 2, 6, 0, 32, 40],
    [BPULLEY, 0.5, -0.5, 0.5, 1.5, 2, -2, 2, 6, 2, 30, 40],
  ];
  for (const [o, t, travel, hA, hB, vA, vB, kA, kB, spin, potential, total] of expect) {
    const st = track(params(o)).at(t);
    const msg = JSON.stringify(o);
    assert.equal(st.t, t);
    close(st.travel, travel, 1e-12, `string travel, ${msg}`);
    close(st.heightA, hA, 1e-12, `height of A, ${msg}`);
    close(st.heightB, hB, 1e-12, `height of B, ${msg}`);
    close(st.vA, vA, 1e-12, `velocity of A, ${msg}`);
    close(st.vB, vB, 1e-12, `velocity of B, ${msg}`);
    close(st.speed, Math.abs(vA), 1e-12, `speed, ${msg}`);
    close(st.kineticA, kA, 1e-12, `kinetic A, ${msg}`);
    close(st.kineticB, kB, 1e-12, `kinetic B, ${msg}`);
    close(st.blocks, kA + kB, 1e-12, `kinetic A + B, ${msg}`);
    close(st.spin, spin, 1e-12, `pulley spin, ${msg}`);
    close(st.potential, potential, 1e-12, `potential, ${msg}`);
    close(st.total, total, 1e-12, `total, ${msg}`);
  }
  // The forces and accelerations the arrows draw. DEF: weights 2·9 = 18 N and 1·9 = 9 N, pulls 14 N and 11 N, A
  // accelerating down at 2 m/s² and B up. BPULLEY: weights 10 N and 30 N, pulls 14 N and 18 N, A up at 4 m/s².
  const def = track(params(DEF)).at(0.5);
  assert.deepEqual([def.weightA, def.weightB, def.tensionA, def.tensionB, def.accA, def.accB], [18, 9, 14, 11, -2, 2]);
  const bp = track(params(BPULLEY)).at(0.5);
  assert.deepEqual([bp.weightA, bp.weightB, bp.tensionA, bp.tensionB, bp.accA, bp.accB], [10, 30, 14, 18, 4, -4]);
});

test('the heavier block starts at the drop height and the lighter on the floor, and they swap places at impact', () => {
  const expect = [
    // [case, A at the start, B at the start, A at impact, B at impact]
    [DEF, 1, 0, 0, 1],
    [BFALLS, 0, 2, 2, 0],
    [BPULLEY, 0, 2, 2, 0],
    [HEAVY, 0.5, 0, 0, 0.5],
  ];
  for (const [o, a0, b0, a1, b1] of expect) {
    const tr = track(params(o));
    const msg = JSON.stringify(o);
    close(tr.at(0).heightA, a0, 1e-12, `A at the start, ${msg}`);
    close(tr.at(0).heightB, b0, 1e-12, `B at the start, ${msg}`);
    close(tr.at(tr.horizon).heightA, a1, 1e-12, `A at impact, ${msg}`);
    close(tr.at(tr.horizon).heightB, b1, 1e-12, `B at impact, ${msg}`);
    assert.equal(tr.at(0).speed, 0, `starts at rest, ${msg}`);
    close(tr.at(tr.horizon).potential, 0, 1e-12, `nothing left to release at impact, ${msg}`);
  }
  // Balanced, A is held at the drop height and B on the floor, and there they stay.
  const tr = track(params(EVEN));
  for (const t of [0, 1, 2]) {
    assert.equal(tr.at(t).heightA, 1, `balanced A at ${t} s`);
    assert.equal(tr.at(t).heightB, 0, `balanced B at ${t} s`);
  }
});

test('the atwood track runs from release to impact (two still seconds when balanced) and holds its ends outside', () => {
  close(track(params(DEF)).horizon, 1, 1e-12, 'DEF: √1 s');
  close(track(params(BPULLEY)).horizon, 1, 1e-12, 'BPULLEY: √1 s');
  close(track(params(HEAVY)).horizon, 1.58113883, 1e-9, 'HEAVY: √2.5 s');
  assert.equal(track(params(EVEN)).horizon, 2, 'balanced');
  for (const o of CASES) {
    const tr = track(params(o));
    const { t: _a, ...first } = tr.at(0);
    const { t: _b, ...before } = tr.at(-1);
    const { t: _c, ...last } = tr.at(tr.horizon);
    const { t: _d, ...after } = tr.at(tr.horizon + 3);
    assert.deepEqual(before, first, `before release, ${JSON.stringify(o)}`);
    assert.deepEqual(after, last, `after impact, ${JSON.stringify(o)}`);
  }
});

test('Newton’s laws hold for each block and for the pulley, and the string ties the blocks together', () => {
  for (const o of CASES) {
    const p = params(o);
    const tr = track(p);
    for (let i = 0; i <= 50; i++) {
      const st = tr.at((tr.horizon * i) / 50);
      const msg = `step ${i}, ${JSON.stringify(o)}`;
      const scale = Math.max(st.weightA, st.weightB);
      // Each block, + up: m·a = T − m·g.
      assert.ok(Math.abs(p.mass1 * st.accA - (st.tensionA - st.weightA)) <= 1e-12 * scale, `A: m·a = T − mg, ${msg}`);
      assert.ok(Math.abs(p.mass2 * st.accB - (st.tensionB - st.weightB)) <= 1e-12 * scale, `B: m·a = T − mg, ${msg}`);
      // The pulley: (T_A − T_B)·R = I·α with I = ½·M·R² and α = (A's acceleration down)/R.
      assert.ok(Math.abs(st.tensionA - st.tensionB - 0.5 * p.pulleyMass * -st.accA) <= 1e-12 * scale, `pulley torque, ${msg}`);
      assert.ok(Math.abs(Math.abs(st.tensionA - st.tensionB) - atwoodBasics(p).spinPull) <= 1e-12 * scale, `spinPull is the pull difference, ${msg}`);
      // One string: what A loses in height B gains, at the same speed.
      close(st.heightA + st.heightB, p.startHeight, 1e-12, `heights add to h, ${msg}`);
      assert.equal(st.vA, -st.vB, `velocities, ${msg}`);
      assert.equal(st.accA, -st.accB, `accelerations, ${msg}`);
      close(st.weightA, p.mass1 * p.gravity, 1e-12, `weight of A, ${msg}`);
      close(st.weightB, p.mass2 * p.gravity, 1e-12, `weight of B, ${msg}`);
      assert.ok(st.tensionA > 0 && st.tensionB > 0, `the string stays taut, ${msg}`);
      assert.ok(st.heightA >= -1e-12 && st.heightA <= p.startHeight + 1e-12, `A between the floor and h, ${msg}`);
    }
    // The motion itself: heights change at the velocities, which change at the accelerations.
    const dt = 1e-5;
    for (const f of [0.25, 0.5, 0.75]) {
      const t = tr.horizon * f;
      const [lo, mid, hi] = [tr.at(t - dt), tr.at(t), tr.at(t + dt)];
      const msg = `t = ${t}, ${JSON.stringify(o)}`;
      const v = Math.max(1e-9, tr.at(tr.horizon).speed);
      assert.ok(Math.abs((hi.heightA - lo.heightA) / (2 * dt) - mid.vA) <= 1e-6 * v + 1e-9, `A's height changes at vA, ${msg}`);
      assert.ok(Math.abs((hi.heightB - lo.heightB) / (2 * dt) - mid.vB) <= 1e-6 * v + 1e-9, `B's height changes at vB, ${msg}`);
      assert.ok(Math.abs((hi.vA - lo.vA) / (2 * dt) - mid.accA) <= 1e-6 * (Math.abs(mid.accA) + 1e-9), `vA changes at accA, ${msg}`);
      assert.ok(Math.abs((hi.vB - lo.vB) / (2 * dt) - mid.accB) <= 1e-6 * (Math.abs(mid.accB) + 1e-9), `vB changes at accB, ${msg}`);
    }
  }
});

test('atwood energy: the stores add to the total, which never changes; the fall only releases, never takes back', () => {
  const totals = [[DEF, 9], [BFALLS, 40], [BPULLEY, 40], [HEAVY, 1.2], [EVEN, 0]];
  for (const [o, total] of totals) {
    const p = params(o);
    const tr = track(p);
    let potential = Infinity;
    let moving = -Infinity;
    for (let i = 0; i <= 200; i++) {
      const st = tr.at((tr.horizon * i) / 200);
      const msg = `step ${i}, ${JSON.stringify(o)}`;
      close(st.total, total, 1e-12, `total, ${msg}`);
      close(st.potential + st.kineticA + st.kineticB + st.spin, total, 1e-12, `stores add up, ${msg}`);
      close(st.blocks, st.kineticA + st.kineticB, 1e-12, `kinetic A + B, ${msg}`);
      // What the weights have done so far, drive × distance, is what the moving parts now hold (work–energy).
      close(st.kineticA + st.kineticB + st.spin, atwoodBasics(p).drive * Math.abs(st.travel), 1e-12, `work–energy, ${msg}`);
      // Shared in proportion to m_A : m_B : M/2, as the blocks and the pulley's rim move at one speed.
      close(st.kineticA * p.mass2, st.kineticB * p.mass1, 1e-12, `A and B share by mass, ${msg}`);
      close(st.spin * 2 * p.mass1, st.kineticA * p.pulleyMass, 1e-12, `pulley share is M/2, ${msg}`);
      assert.ok(st.potential <= potential + 1e-12 * (total + 1), `potential rose, ${msg}`);
      assert.ok(st.kineticA + st.kineticB + st.spin >= moving - 1e-12 * (total + 1), `moving energy fell, ${msg}`);
      for (const key of ['potential', 'kineticA', 'kineticB', 'spin']) assert.ok(st[key] >= -1e-12, `${key} ≥ 0, ${msg}`);
      potential = st.potential;
      moving = st.kineticA + st.kineticB + st.spin;
    }
  }
  // At impact, worked above: HEAVY's 10.4 kg pulley holds 1.04 J of the 1.2 J, ten times A's 0.1 J; BPULLEY's
  // 2 kg pulley holds 8 J of the 40 J.
  const end = track(params(HEAVY)).at(10);
  close(end.spin, 1.04, 1e-12, 'heavy pulley spin at impact');
  close(end.kineticA, 0.1, 1e-12, 'A at impact');
  close(track(params(BPULLEY)).at(10).spin, 8, 1e-12, 'B falls: pulley spin at impact');
});

test('each graph curve and energy-bar store is exactly the one its label names, read from the right state value', () => {
  assert.deepEqual(graphs, [
    {
      title: 'Height above the floor',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'y', unit: 'm' },
      series: [
        { key: 'heightA', label: 'A', idea: 'position' },
        { key: 'heightB', label: 'B', idea: 'position', dash: true },
      ],
    },
    {
      title: 'Energy against time',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'E', unit: 'J' },
      series: [
        { key: 'potential', label: 'potential', idea: 'potential' },
        { key: 'blocks', label: 'kinetic A + B', idea: 'kinetic' },
        { key: 'spin', label: 'pulley spin', idea: 'kinetic', dash: true },
        { key: 'total', label: 'total', idea: 'total' },
      ],
    },
  ]);
  assert.deepEqual(energy, {
    unit: 'J',
    stores: [
      { key: 'potential', label: 'potential', idea: 'potential' },
      { key: 'kineticA', label: 'kinetic A', idea: 'kinetic' },
      { key: 'spin', label: 'pulley spin', idea: 'kinetic', hatch: true },
      { key: 'kineticB', label: 'kinetic B', idea: 'kinetic' },
    ],
  });
  const read = (list, st) => Object.fromEntries(list.map((s) => [s.label, st[s.key]]));
  const [heights, energies] = graphs;
  const expect = [
    // [case, t, height curves A and B (m), energy curves (J), bar stores (J)], all worked above. At DEF every value
    // differs from the others, so no curve or store can read a neighbour's key unseen. HEAVY at impact (t = 10 is
    // after it): A on the floor, B up 0.5 m, KE A + B 0.1 + 0.06 = 0.16 J.
    [DEF, 0.5, { A: 0.75, B: 0.25 }, { potential: 6.75, 'kinetic A + B': 1.5, 'pulley spin': 0.75, total: 9 }, { potential: 6.75, 'kinetic A': 1, 'pulley spin': 0.75, 'kinetic B': 0.5 }],
    [BPULLEY, 0.5, { A: 0.5, B: 1.5 }, { potential: 30, 'kinetic A + B': 8, 'pulley spin': 2, total: 40 }, { potential: 30, 'kinetic A': 2, 'pulley spin': 2, 'kinetic B': 6 }],
    [HEAVY, 10, { A: 0, B: 0.5 }, { potential: 0, 'kinetic A + B': 0.16, 'pulley spin': 1.04, total: 1.2 }, { potential: 0, 'kinetic A': 0.1, 'pulley spin': 1.04, 'kinetic B': 0.06 }],
  ];
  for (const [o, t, y, e, bar] of expect) {
    const st = track(params(o)).at(t);
    const msg = `t = ${t}, ${JSON.stringify(o)}`;
    assert.equal(st[heights.x.key], t, `height graph x, ${msg}`);
    assert.equal(st[energies.x.key], t, `energy graph x, ${msg}`);
    for (const [label, v] of Object.entries(read(heights.series, st))) close(v, y[label], 1e-12, `height curve ${label}, ${msg}`);
    for (const [label, v] of Object.entries(read(energies.series, st))) close(v, e[label], 1e-12, `energy curve ${label}, ${msg}`);
    for (const [label, v] of Object.entries(read(energy.stores, st))) close(v, bar[label], 1e-12, `bar store ${label}, ${msg}`);
  }
});

test('the atwood track is finite numbers everywhere on a grid over the slider ranges', () => {
  const grid = {
    mass1: [0.1, 50, 100],
    mass2: [0.1, 50, 100],
    pulleyMass: [0, 10, 20],
    startHeight: [0.1, 5, 10],
    gravity: [1, 9.81, 25],
  };
  let count = 0;
  for (const mass1 of grid.mass1)
    for (const mass2 of grid.mass2)
      for (const pulleyMass of grid.pulleyMass)
        for (const startHeight of grid.startHeight)
          for (const gravity of grid.gravity) {
            const p = params({ mass1, mass2, pulleyMass, startHeight, gravity });
            assert.equal(refuse(p, (k) => k), null);
            const tr = track(p);
            const msg = JSON.stringify(p);
            assert.ok(Number.isFinite(tr.horizon) && tr.horizon > 0, `horizon ${tr.horizon}, ${msg}`);
            for (const t of [-1, 0, 0.3 * tr.horizon, 0.7 * tr.horizon, tr.horizon, tr.horizon + 1]) {
              const st = tr.at(t);
              for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} is ${v} at t = ${t}, ${msg}`);
            }
            const s = atwoodSummary(p);
            for (const key of ['acceleration', 'tensionA', 'tensionB']) assert.ok(Number.isFinite(s[key]), `${key}, ${msg}`);
            count++;
          }
  assert.equal(count, 243);
});

test('the atwood results and live rows print with their units, and a balanced machine says it never lands', () => {
  assert.deepEqual(Object.fromEntries(resultRows('atwood', atwoodSummary(params(DEF)))), {
    'Falling block': 'A (left)',
    'Acceleration of each block': '2 m/s²',
    'String tension at A': '14 N',
    'String tension at B': '11 N',
    'Time to hit the floor': '1 s',
    'Speed at impact': '2 m/s',
    'Kinetic energy of A at impact': '4 J',
    'Kinetic energy of B at impact': '2 J',
    'Pulley spin energy at impact': '3 J',
  });
  // The page's own defaults, g = 9.81: a = 9.81/4.5 = 2.18 m/s², T_A = 2·(9.81 − 2.18) = 15.26 N,
  // T_B = 9.81 + 2.18 = 11.99 N, t = √(2/2.18) = √0.9174 = 0.9578 s, v² = 2·2.18·1 = 4.36 so v = 2.088 m/s,
  // A ½·2·4.36 = 4.36 J, B 2.18 J, pulley ¼·3·4.36 = 3.27 J.
  assert.deepEqual(Object.fromEntries(resultRows('atwood', atwoodSummary(params({})))), {
    'Falling block': 'A (left)',
    'Acceleration of each block': '2.18 m/s²',
    'String tension at A': '15.26 N',
    'String tension at B': '11.99 N',
    'Time to hit the floor': '0.9578 s',
    'Speed at impact': '2.088 m/s',
    'Kinetic energy of A at impact': '4.36 J',
    'Kinetic energy of B at impact': '2.18 J',
    'Pulley spin energy at impact': '3.27 J',
  });
  const even = Object.fromEntries(resultRows('atwood', atwoodSummary(params(EVEN))));
  assert.equal(even['Falling block'], 'neither (balanced)');
  assert.equal(even['Acceleration of each block'], '0 m/s²');
  assert.equal(even['Time to hit the floor'], 'never (balanced)');
  assert.equal(even['Speed at impact'], 'never (balanced)');
  assert.equal(even['Kinetic energy of A at impact'], 'no impact (balanced)');
  assert.equal(even['Pulley spin energy at impact'], 'no impact (balanced)');
  const live = Object.fromEntries(liveRows('atwood', track(params(DEF)).at(0.5)));
  assert.deepEqual(live, { 'Speed of the blocks': '1 m/s', 'Height of A': '0.75 m', 'Height of B': '0.25 m' });
  // The page's state comes straight from atwoodAt.
  const { t, ...rest } = track(params(HEAVY)).at(0.7);
  assert.equal(t, 0.7);
  assert.deepEqual(rest, atwoodAt(params(HEAVY), 0.7));
});

const page = (o) => {
  const p = params(o);
  const s = atwoodSummary(p);
  return { notes: notes(p, s, { track: track(p) }), describe: describe(p, s) };
};

test('the atwood notes and description carry the numbers worked above, in each regime', () => {
  const def = page(DEF);
  assert.deepEqual(def.notes, [
    'Only the 9~N difference in weight drives the machine, and it has to speed up 4.5~kg (both blocks and half the 3~kg pulley): a~=~2~m/s², 22.22% of g.',
    'The string pulls A up with 14~N but B with only 11~N: the 3~N difference is what spins the pulley up.',
    'At impact the 9~J released is split 2~:~1~:~1.5, in proportion to the masses sped up: 4~J in A, 2~J in B and 3~J in the pulley.',
  ].map(nb));
  assert.equal(
    def.describe,
    nb("Side view of an Atwood machine: block A (2~kg) on the left and block B (1~kg) on the right hang from one string over a 3~kg pulley (a solid disc). A, the heavier, starts 1~m above the floor and B rests on the floor. Let go, A falls and B rises at 2~m/s², and A hits the floor after 1~s at 2~m/s. The string pulls up on A with 14~N and on B with 11~N. Arrows show each block's weight (mg), the string's pull (T) and the acceleration (a); the blocks and the pulley colour with their share of the kinetic energy."),
  );
  // The page's own defaults, worked in the results test: 9.81 N drives 4.5 kg at 2.18 m/s², 2.18/9.81 = 22.22% of g;
  // (3/2)·2.18 = 3.27 N; 9.81 J released, split 2 : 1 : 1.5 as 4.36, 2.18 and 3.27 J.
  assert.deepEqual(page({}).notes, [
    'Only the 9.81~N difference in weight drives the machine, and it has to speed up 4.5~kg (both blocks and half the 3~kg pulley): a~=~2.18~m/s², 22.22% of g.',
    'The string pulls A up with 15.26~N but B with only 11.99~N: the 3.27~N difference is what spins the pulley up.',
    'At impact the 9.81~J released is split 2~:~1~:~1.5, in proportion to the masses sped up: 4.36~J in A, 2.18~J in B and 3.27~J in the pulley.',
  ].map(nb));
  const bfalls = page(BFALLS);
  assert.deepEqual(bfalls.notes, [
    'Only the 20~N difference in weight drives the machine, and it has to speed up 4~kg (both blocks, as the pulley is light): a~=~-5~m/s², 50% of g.',
    "With a light pulley the string pulls both blocks with the same 15~N: less than B's weight, more than A's.",
    'At impact the 40~J released is split 1~:~3, in proportion to the masses sped up: 10~J in A and 30~J in B; a light pulley takes none.',
  ].map(nb));
  assert.equal(
    bfalls.describe,
    nb("Side view of an Atwood machine: block A (1~kg) on the left and block B (3~kg) on the right hang from one string over a light pulley. B, the heavier, starts 2~m above the floor and A rests on the floor. Let go, B falls and A rises at 5~m/s², and B hits the floor after 0.8944~s at 4.472~m/s. The string pulls up on A with 15~N and on B with 15~N. Arrows show each block's weight (mg), the string's pull (T) and the acceleration (a); the blocks colour with their share of the kinetic energy."),
  );
  // B falls with a pulley: the falling side is B, so B's pull is the larger, and the pulley takes 8 of the 40 J.
  assert.deepEqual(page(BPULLEY).notes, [
    'Only the 20~N difference in weight drives the machine, and it has to speed up 5~kg (both blocks and half the 2~kg pulley): a~=~-4~m/s², 40% of g.',
    'The string pulls B up with 18~N but A with only 14~N: the 4~N difference is what spins the pulley up.',
    'At impact the 40~J released is split 1~:~3~:~1, in proportion to the masses sped up: 8~J in A, 24~J in B and 8~J in the pulley.',
  ].map(nb));
  const even = page(EVEN);
  assert.deepEqual(even.notes, [
    'A and B weigh the same, 30~N each, so nothing drives the machine: let go, both stay at rest.',
    'The string holds each block up with exactly its weight. Make one mass larger to set them moving.',
  ].map(nb));
  assert.equal(
    even.describe,
    nb("Side view of an Atwood machine: block A (3~kg) on the left and block B (3~kg) on the right hang from one string over a 5~kg pulley (a solid disc). A is held 1~m above the floor and B rests on it. They weigh the same, so let go they stay at rest: the string pulls each up with 30~N, its weight. Arrows show each block's weight (mg) and the string's pull (T)."),
  );
  // One step from balance with a heavy pulley, g = 1: a = 0.1/209.9, so T_A = 99.952 N and T_B = 99.948 N print
  // alike (99.95 N), and the note says so rather than "99.95 N but only 99.95 N"; (M/2)·a = 0.004764 N.
  const near = page({ mass1: 100, mass2: 99.9, pulleyMass: 20, gravity: 1 });
  assert.equal(near.notes[1], nb('The string pulls A and B up with all but the same 99.95~N: the 0.004764~N difference is what spins the pulley up.'));
});

test('describe() names the arrows too short to draw: under 1/15 of the largest force, or a under 2/70 of g', () => {
  // One scale draws every force, the heavier weight 0.3 long; an arrow under 0.02 is left out, so a force under
  // 0.02/0.3 = 1/15 of the heavier weight is. The a arrow is 0.7 long at a = g, so |a| under 0.02/0.7 of g is too.
  const arrows = (o) => page(o).describe.split('Arrows show ')[1];
  const all = "each block's weight (mg), the string's pull (T) and the acceleration (a); the blocks colour with their share of the kinetic energy.";
  // 100 kg against 0.1 kg, g = 25: A's weight 2500 N; B's 2.5 N is 0.3·2.5/2500 = 0.0003 long; the pull
  // 2·100·0.1·25/100.1 = 4.995 N is 0.0006 long; a = 99.9·25/100.1 = 24.95 m/s² is 0.7·24.95/25 = 0.6986 long.
  assert.equal(
    arrows({ mass1: 100, mass2: 0.1, pulleyMass: 0, startHeight: 10, gravity: 25 }),
    "each block's weight (mg), the string's pull (T) and the acceleration (a), but B's weight, the string's pull on A and the string's pull on B are too small to draw to scale; the blocks colour with their share of the kinetic energy.",
  );
  // 0.1 kg against 100 kg with a 20 kg pulley, g = 25: 110.1 kg driven by 99.9·25 N, a = 22.68 m/s². B's weight
  // 2500 N is the largest; A's 2.5 N is 0.0003 long; A's pull 0.1·(25 + 22.68) = 4.768 N is 0.3·4.768/2500 =
  // 0.00057 long; B's pull 100·(25 − 22.68) = 231.6 N is 0.3·231.6/2500 = 0.0278 long and stays.
  assert.equal(
    arrows({ mass1: 0.1, mass2: 100, pulleyMass: 20, startHeight: 0.1, gravity: 25 }),
    "each block's weight (mg), the string's pull (T) and the acceleration (a), but A's weight and the string's pull on A are too small to draw to scale; the blocks and the pulley colour with their share of the kinetic energy.",
  );
  // 16 kg against 1 kg, g = 10: B's weight is 0.3·10/160 = 0.01875 long, left out; the pull 2·16·1·10/17 = 18.82 N
  // is 0.0353 long and stays. At 14 kg B's weight is 0.3·10/140 = 0.0214 long and stays.
  assert.equal(arrows({ mass1: 16, mass2: 1, pulleyMass: 0, gravity: 10 }), all.replace(';', ", but B's weight is too small to draw to scale;"));
  assert.equal(arrows({ mass1: 14, mass2: 1, pulleyMass: 0, gravity: 10 }), all);
  // 2.1 kg against 2 kg: a = 0.1/4.1 = 2.439% of g, 0.7·0.1/4.1 = 0.01707 long, left out. 3.2 against 3 kg:
  // 0.2/6.2 = 3.226% of g, 0.7·0.2/6.2 = 0.02258 long, drawn. The forces all stay (the smallest is B's 2/2.1 of A's).
  assert.equal(arrows({ mass1: 2.1, mass2: 2, pulleyMass: 0, gravity: 10 }), all.replace(';', ', but the acceleration is too small to draw to scale;'));
  assert.equal(arrows({ mass1: 3.2, mass2: 3, pulleyMass: 0, gravity: 10 }), all);
  // a's arrow is 0.7 long at a = g, whatever g is. 2.1 against 2 kg at g = 25: a = 25·0.1/4.1 = 0.6098 m/s²,
  // 0.7·0.6098/25 = 0.01707 long, left out (on a 9.81 scale it would be 0.0435, drawn). The defaults at g = 1:
  // a = 1/4.5 = 0.2222 m/s², 0.7·0.2222/1 = 0.1556 long, drawn (on a 9.81 scale 0.0159, left out); the forces are
  // 2 N, 1 N, 2·(1 − 0.2222) = 1.556 N and 1·(1 + 0.2222) = 1.222 N, all over 1/15 of 2 N.
  assert.equal(arrows({ mass1: 2.1, mass2: 2, pulleyMass: 0, gravity: 25 }), all.replace(';', ', but the acceleration is too small to draw to scale;'));
  assert.equal(arrows({ gravity: 1 }), all.replace('the blocks colour', 'the blocks and the pulley colour'));
  // Exactly 29 to 1 with a light pulley, g = 10: a = 2.8·10/3 = 9.333 m/s², and both pulls are
  // 2·2.9·0.1·10/3 = 1.9333 N, 0.3·1.9333/29 = 0.02 long, right on the line: equal pulls show together, though in
  // floats they differ in the last bits. B's 1 N weight is 0.3/29 = 0.01034 long, left out.
  assert.equal(arrows({ mass1: 2.9, mass2: 0.1, pulleyMass: 0, gravity: 10 }), all.replace(';', ", but B's weight is too small to draw to scale;"));
  // One step from balance with a heavy pulley, g = 1: a = 0.1/209.9 = 4.764e-4 m/s², 0.000333 long, left out; the
  // forces are all near 100 N, so all drawn.
  assert.ok(
    arrows({ mass1: 99.9, mass2: 100, pulleyMass: 20, startHeight: 10, gravity: 1 }).startsWith("each block's weight (mg), the string's pull (T) and the acceleration (a), but the acceleration is too small to draw to scale; the blocks and the pulley colour"),
  );
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('atwood', params).find((q) => q.id === id);

test('the Atwood lesson answers from the physics at the defaults', () => {
  // 2 kg and 1 kg over a 3 kg pulley: a = 9.81/(3 + 1.5) = 2.18 m/s², down 1 m in √(2/2.18) = 0.9578 s. A 6 kg
  // pulley: a = 9.81/6 = 1.635, t = 1.106 s. 4 kg and 2 kg: a = 19.62/7.5 = 2.616. A at 20 kg: a = 19·9.81/22.5 =
  // 8.284, so the pull on B is 1·(9.81 + 8.284) = 18.09 N, up from 11.99 N, under 2·9.81 = 19.62 N.
  assert.deepEqual(lesson('atwood').map((q) => [q.id, q.answer]), [['pulley', 'up'], ['both', 'up'], ['heavyA', 'up']]);
  assert.match(asked({}, 'pulley').explain, /^The fall took 0\.9578 s and now takes 1\.106 s\. .*from 2\.18 m\/s² to 1\.635 m\/s²\.$/);
  assert.match(asked({}, 'both').explain, /^The acceleration went from 2\.18 m\/s² to 2\.616 m\/s²\./);
  assert.match(asked({}, 'heavyA').explain, /^The string's pull on B went from 11\.99 N to 18\.09 N, still under A's new weight of 196\.2 N\. .*\(now 8\.284 m\/s²\).* 19\.62 N\.$/);
  // Each question as the page poses it: the 3 kg pulley doubles to 6 kg, the 2 kg and 1 kg blocks to 4 kg and 2 kg,
  // and A goes from 2 kg to 20 kg.
  const more = [['up', 'goes up'], ['same', 'stays the same'], ['down', 'goes down']];
  assert.deepEqual(lesson('atwood').map((q) => [q.id, q.ask, q.about, q.options, q.answer, q.changes]), [
    ['pulley', 'Use a pulley twice as heavy.', 'The time until the falling block hits the floor…', [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']], 'up', [{ key: 'pulleyMass', from: 3, to: 6 }]],
    ['both', 'Make both blocks twice as heavy.', 'How fast the blocks speed up (their acceleration)…', more, 'up', [{ key: 'mass1', from: 2, to: 4 }, { key: 'mass2', from: 1, to: 2 }]],
    ['heavyA', 'Make block A ten times as heavy.', 'The pull of the string on block B…', more, 'up', [{ key: 'mass1', from: 2, to: 20 }]],
  ]);
});

test('the Atwood lesson answers from the physics at other settings', () => {
  // 5 kg and 2 kg over a 4 kg pulley at g = 1.62: a = 3·1.62/9 = 0.54 m/s², down 3 m in √(6/0.54) = 3.333 s; an
  // 8 kg pulley: a = 4.86/11 = 0.4418, 3.685 s. 10 kg and 4 kg: 9.72/16 = 0.6075. A at 50 kg: a = 48·1.62/54 =
  // 1.44, pull on B 2·(1.62 + 1.44) = 6.12 N, up from 2·(1.62 + 0.54) = 4.32 N, under 6.48 N.
  const p = { mass1: 5, mass2: 2, pulleyMass: 4, startHeight: 3, gravity: 1.62 };
  assert.deepEqual(lesson('atwood', p).map((q) => [q.id, q.answer]), [['pulley', 'up'], ['both', 'up'], ['heavyA', 'up']]);
  assert.match(asked(p, 'pulley').explain, /^The fall took 3\.333 s and now takes 3\.685 s\. .*from 0\.54 m\/s² to 0\.4418 m\/s²\.$/);
  assert.match(asked(p, 'both').explain, /^The acceleration went from 0\.54 m\/s² to 0\.6075 m\/s²\./);
  assert.match(asked(p, 'heavyA').explain, /^The string's pull on B went from 4\.32 N to 6\.12 N, still under A's new weight of 81 N\. .*\(now 1\.44 m\/s²\).* 6\.48 N\.$/);
  // A light pulley: 9.81/3 = 3.27 m/s² whether the blocks are 2 and 1 kg or 4 and 2 kg; and no pulley to double.
  assert.equal(asked({ pulleyMass: 0 }, 'both').answer, 'same');
  assert.match(asked({ pulleyMass: 0 }, 'both').explain, /^The acceleration stays 3\.27 m\/s²\./);
  assert.equal(asked({ pulleyMass: 0 }, 'pulley'), undefined);
  // B falling (3 kg against 5 kg) is asked too: a = −2·9.81/9.5 = −2.065 m/s², T_B = 5·(9.81 − 2.065) = 38.72 N;
  // A at 30 kg falls at 25·9.81/36.5 = 6.719 m/s², T_B = 5·(9.81 + 6.719) = 82.65 N. Balanced blocks pose both
  // questions about the blocks, but nothing falls, so not the pulley's.
  assert.match(asked({ mass1: 3, mass2: 5 }, 'heavyA').explain, /^The string's pull on B went from 38\.72 N to 82\.65 N, still under A's new weight of 294\.3 N\. .*\(now 6\.719 m\/s²\).* 98\.1 N\.$/);
  assert.deepEqual(lesson('atwood', { mass1: 1, mass2: 1 }).map((q) => [q.id, q.answer]), [['both', 'same'], ['heavyA', 'up']]);
});

test('ten times A is asked whichever block falls, and the explanation follows the block that falls after it', () => {
  // The review's machine: 1 kg and 1 kg over a 3 kg pulley balance, T_B = 9.81 N. A at 10 kg falls at
  // 9·9.81/12.5 = 7.063 m/s², so T_B = 9.81 + 7.063 = 16.87 N, under 2·9.81 = 19.62 N. Doubled, the blocks still
  // balance: a stays 0.
  const even = { mass1: 1, mass2: 1 };
  assert.equal(
    asked(even, 'heavyA').explain,
    "The string's pull on B went from 9.81 N to 16.87 N, still under A's new weight of 98.1 N. The string pulls B only as hard as it takes to lift B at the machine's acceleration (now 7.063 m/s²), and that can never reach g, so the pull stays under twice B's weight, 19.62 N.",
  );
  assert.equal(asked(even, 'both').answer, 'same');
  assert.equal(asked(even, 'both').explain, 'The acceleration stays 0 m/s²: equal weights doubled are still equal, so nothing drives the machine and the blocks stay at rest.');
  // B falls before, A after: 1 kg against 2 kg, a = −9.81/4.5 = −2.18, T_B = 2·(9.81 − 2.18) = 15.26 N; A at 10 kg,
  // a = 8·9.81/13.5 = 5.813, T_B = 2·(9.81 + 5.813) = 31.25 N, under 2·19.62 = 39.24 N.
  assert.equal(
    asked({ mass1: 1, mass2: 2 }, 'heavyA').explain,
    "The string's pull on B went from 15.26 N to 31.25 N, still under A's new weight of 98.1 N. The string pulls B only as hard as it takes to lift B at the machine's acceleration (now 5.813 m/s²), and that can never reach g, so the pull stays under twice B's weight, 39.24 N.",
  );
  // B falls both times: 0.1 kg against 5 kg, a = −4.9·9.81/6.6 = −7.283, T_B = 5·(9.81 − 7.283) = 12.63 N; A at
  // 1 kg, a = −4·9.81/7.5 = −5.232, T_B = 5·(9.81 − 5.232) = 22.89 N, under B's 5·9.81 = 49.05 N.
  assert.equal(
    asked({ mass1: 0.1, mass2: 5 }, 'heavyA').explain,
    "The string's pull on B went from 12.63 N to 22.89 N. B still outweighs A, so B still falls, but A now holds it back more: B speeds up at only 5.232 m/s² instead of 7.283 m/s², so the string holds up more of B's 49.05 N weight.",
  );
  // Balanced after: 0.2 kg against 2 kg, a = −1.8·9.81/3.7 = −4.772, T_B = 2·(9.81 − 4.772) = 10.08 N; A at 2 kg
  // balances B, and T_B is B's 2·9.81 = 19.62 N.
  assert.equal(
    asked({ mass1: 0.2, mass2: 2 }, 'heavyA').explain,
    "The string's pull on B went from 10.08 N to 19.62 N, B's whole weight. A now weighs as much as B, so the blocks balance and stay at rest, and the string holds each up with exactly its weight.",
  );
  // A only a little heavier after, light pulley: 0.3 kg against 2.9 kg, T = 2·0.3·2.9·9.81/3.2 = 5.334 N; A at
  // 3 kg, a = 0.1·9.81/5.9 = 0.1663 m/s², T_B = 2.9·(9.81 + 0.1663) = 28.93 N, only just under 3·9.81 = 29.43 N.
  assert.equal(
    asked({ mass1: 0.3, mass2: 2.9, pulleyMass: 0 }, 'heavyA').explain,
    "The string's pull on B went from 5.334 N to 28.93 N, still under A's new weight of 29.43 N. The string pulls B only as hard as it takes to lift B at the machine's acceleration (now 0.1663 m/s²), and that can never reach g, so the pull stays under twice B's weight, 56.9 N.",
  );
  // Off the slider's steps, as a tool call may give. A at 100 kg against 99.99 kg: a = 0.01·9.81/201.49 =
  // 4.869e-4 m/s², T_B = 99.99·(9.81 + 0.000487) = 980.95 N, which prints as A's 981 N; before, a = −89.99·9.81/111.49
  // = −7.918, T_B = 99.99·(9.81 − 7.918) = 189.2 N.
  assert.equal(
    asked({ mass1: 10, mass2: 99.99 }, 'heavyA').explain,
    "The string's pull on B went from 189.2 N to 981 N, the same to 4 figures as A's new weight, as A is only just the heavier. The string pulls B only as hard as it takes to lift B at the machine's acceleration (now 4.87e-4 m/s²), and that can never reach g, so the pull stays under twice B's weight, 1962 N.",
  );
  // B at 1.500001 kg against A's 1.5 kg: a = −0.000001·9.81/4.500001 = −2.18e-6 m/s², so T_B is B's whole
  // 14.72 N to 4 figures; before, A at 0.15 kg: a = −1.350001·9.81/3.150001 = −4.204, T_B = 1.500001·(9.81 − 4.204)
  // = 8.409 N.
  assert.equal(
    asked({ mass1: 0.15, mass2: 1.500001 }, 'heavyA').explain,
    "The string's pull on B went from 8.409 N to 14.72 N. B still outweighs A, so B still falls, but A now holds it back more: B speeds up at only 2.18e-6 m/s² instead of 4.204 m/s², so the string holds up nearly all of B's 14.72 N weight.",
  );
  // 1 kg and 1.001 kg doubled land on 2 kg and 2 kg: the 0.001 kg that drove them is gone, so "doubling both
  // doubles the weight difference" would be false, and the question waits.
  assert.equal(asked({ mass1: 1, mass2: 1.001, pulleyMass: 0 }, 'both'), undefined);
});

test('the Atwood cheat sheet works its example from the physics module', () => {
  // T_A = 2·(9.81 − 2.18) = 15.26 N, T_B = 1·(9.81 + 2.18) = 11.99 N.
  const p = withDefaults('atwood');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'Block A (2 kg) and block B (1 kg) hang either side of a 3 kg pulley. The heavier one is let go 1 m above the floor, where g = 9.81 m/s². How fast do they speed up, and how hard does the string pull?',
    'a = (m_A − m_B)·g / (m_A + m_B + M/2) = 2.18 m/s².',
    'T_A = m_A·(g − a) = 15.26 N and T_B = m_B·(g + a) = 11.99 N: the string pulls harder on the falling side, and the difference turns the pulley.',
    'It reaches the floor after t = √(2h/|a|) = 0.9578 s.',
  ]);
});

test('the Atwood cheat sheet gives every symbol, h and t too, with its unit, and a its sign', () => {
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [['a', 'm/s²'], ['m_A', 'kg'], ['m_B', 'kg'], ['g', 'm/s²'], ['M', 'kg'], ['T_A', 'N'], ['T_B', 'N'], ['h', 'm'], ['t', 's']]);
  assert.deepEqual(sheet.symbols[0], ['a', "A's acceleration downwards (B's upwards); negative when B is the heavier", 'm/s²']);
  assert.deepEqual(sheet.symbols.slice(-2), [['h', 'drop height of the heavier block', 'm'], ['t', 'time for it to reach the floor', 's']]);
  // Why the sign: 1 kg against 2 kg over a 3 kg pulley, the card's a is 9.81/4.5 = 2.18 m/s², with B falling. The
  // sheet's T_A = m_A·(g − a) and T_B = m_B·(g + a) give the card's 1·(9.81 + 2.18) = 11.99 N and 2·(9.81 − 2.18)
  // = 15.26 N only with a = −2.18; with +2.18 they would give 7.63 N and 23.98 N.
  const s = summary(params({ mass1: 1, mass2: 2 }));
  close(s.acceleration, 2.18, 1e-12, "the card's a");
  const a = -s.acceleration; // signed as the sheet says: B is the heavier
  close(1 * (9.81 - a), 11.99, 1e-12, 'T_A with a signed');
  close(2 * (9.81 + a), 15.26, 1e-12, 'T_B with a signed');
  close(s.tensionA, 11.99, 1e-12, "the card's T_A");
  close(s.tensionB, 15.26, 1e-12, "the card's T_B");
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'The string has no mass, does not stretch and does not slip on the pulley.');
});

test('a question waits while its numbers would print as 0, or while only the sliders’ rounding gives its answer', () => {
  const ids = (o) => lesson('atwood', o).map((q) => q.id);
  // B 1e-9 kg heavier: |a| = 1e-9·1/(0.2 + 1.5) = 5.9e-10 m/s², which prints as 0 before and after the change.
  assert.ok(!ids({ mass1: 0.1, mass2: 0.100000001, pulleyMass: 3, gravity: 1 }).includes('pulley'));
  // Doubled exactly, 42.6756 and 38.5656 kg with a 4.0023 kg pulley go from 4.11·2.2249/(81.2412 + 2.00115) to
  // 8.22·2.2249/(162.4824 + 2.00115) m/s²: up 1.22%, too little to see. Only the steps (85.4 and 77.1 kg) make it 2.19%.
  assert.ok(!ids({ mass1: 42.6756, mass2: 38.5656, pulleyMass: 4.0023, gravity: 2.2249 }).includes('both'));
  assert.ok(ids({}).includes('both') && ids({}).includes('pulley'), 'both asked at the defaults');
});

test("'both' is asked while the weight difference played is within 2% of twice, and names the factors played", () => {
  // From 10.04 kg and 10 kg the steps 20.1 kg and 20 kg make the difference 0.04 kg → 0.1 kg, 2.5 times: left out.
  assert.equal(asked({ mass1: 10.04, mass2: 10, pulleyMass: 3 }, 'both'), undefined);
  // From 6.04 kg and 9.15667 kg the steps 12.1 kg and 18.3 kg make the difference 3.117 kg → 6.2 kg, 1.989 times: asked.
  // a = |mA − mB|·g/(mA + mB + M/2): 3.117·3.57/16.30 = 0.6827 m/s², then 6.2·3.57/31.5 = 0.7027 m/s².
  const q = asked({ mass1: 6.04, mass2: 9.15667, pulleyMass: 2.2, startHeight: 6.1, gravity: 3.57 }, 'both');
  assert.deepEqual([q.changes.map((c) => c.to), q.answer], [[12.1, 18.3], 'up']);
  assert.equal(q.explain, 'The acceleration went from 0.6827 m/s² to 0.7027 m/s². Making A 2.003 times and B 1.999 times as heavy makes the weight difference that drives the machine 1.989 times as big, but not the pulley it also has to spin, so the pulley holds it back less.');
  // Equal blocks of 2.01 kg play 4 kg each, 1.99 times. With no pulley, 2.01 kg and 1.005 kg play 4 kg and 2 kg, and
  // a = 1.005·9.81/3.015 = 3.27 m/s² stays.
  assert.match(asked({ mass1: 2.01, mass2: 2.01 }, 'both').explain, /equal weights made 1\.99 times as heavy are still equal/);
  assert.equal(asked({ mass1: 2.01, mass2: 1.005, pulleyMass: 0 }, 'both').explain, 'The acceleration stays 3.27 m/s². Making A 1.99 times and B 1.99 times as heavy makes the weight difference that drives the machine 1.99 times as big and makes everything it has to speed up 1.99 times as big, so the two cancel.');
});
