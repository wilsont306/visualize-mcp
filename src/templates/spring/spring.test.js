import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lesson, withDefaults } from '../../registry.js';
import { assumptions, energy, graphs, springAt, springCrossing, springPass, springSummary, springSwing, summary, track } from './physics.js';
import { describe, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

test('undamped spring period is 2*pi*sqrt(m/k) and the motion returns after one period', () => {
  const p = withDefaults('spring', { mass: 2, stiffness: 8, damping: 0, displacement: 0.3, velocity: 0.5 });
  const s = springSummary(p);
  close(s.period, 2 * Math.PI * Math.sqrt(2 / 8), 1e-12, 'period formula');
  const back = springAt(p, s.period);
  close(back.x, p.displacement, 1e-9, 'position after one period');
  close(back.v, p.velocity, 1e-9, 'velocity after one period');
});

test('damped spring solutions satisfy the ODE and their initial conditions in all three regimes', () => {
  for (const damping of [0.2, 4, 8]) { // underdamped, critical (2*sqrt(k*m)), overdamped
    const p = withDefaults('spring', { mass: 1, stiffness: 4, damping, displacement: 0.7, velocity: -0.3 });
    assert.ok(springSummary(p).regime, 'regime is named');
    const x0 = springAt(p, 0);
    close(x0.x, p.displacement, 1e-12, 'x(0)');
    close(x0.v, p.velocity, 1e-9, 'v(0)');
    const h = 1e-4;
    for (const t of [0.5, 1.3, 2.7]) {
      const xm = springAt(p, t - h);
      const xc = springAt(p, t);
      const xp = springAt(p, t + h);
      const acc = (xp.x - 2 * xc.x + xm.x) / (h * h);
      const residual = p.mass * acc + p.damping * xc.v + p.stiffness * xc.x;
      assert.ok(Math.abs(residual) < 1e-4, `ODE residual ${residual} at damping ${damping}, t=${t}`);
    }
  }
});

test('spring regime is named from ζ = c / (2√(k·m)), and ζ = 1 exactly is critically damped', () => {
  const cases = [
    [{ mass: 1, stiffness: 4, damping: 0.2 }, 0.05, 'underdamped'],
    [{ mass: 1, stiffness: 4, damping: 4 }, 1, 'critically damped'],
    [{ mass: 2, stiffness: 8, damping: 8 }, 1, 'critically damped'],
    [{ mass: 1, stiffness: 4, damping: 8 }, 2, 'overdamped'],
  ];
  for (const [params, zeta, regime] of cases) {
    const s = springSummary(withDefaults('spring', params));
    close(s.dampingRatio, zeta, 1e-12, `ζ for ${JSON.stringify(params)}`);
    assert.equal(s.regime, regime, `regime for ${JSON.stringify(params)}`);
  }
});

test('damped spring period is 2π/ω_d with ω_d = ω0·√(1 − ζ²), and none from critical damping up', () => {
  // m = 1, k = 4, c = 2: ω0 = 2, ζ = 0.5, ω_d = √3, T = 2π/√3 = 3.627599 s. Without damping it would be π s.
  close(springSummary(withDefaults('spring', { mass: 1, stiffness: 4, damping: 2 })).period, 3.627599, 1e-6, 'damped period');
  assert.equal(springSummary(withDefaults('spring', { mass: 1, stiffness: 4, damping: 4 })).period, null);
  assert.equal(springSummary(withDefaults('spring', { mass: 1, stiffness: 4, damping: 8 })).period, null);
});

test('spring energy is ½·m·v² + ½·k·x², at the start and later on', () => {
  // m = 2, k = 8, x0 = 0.5 m, v0 = 1 m/s: E = ½·2·1² + ½·8·0.5² = 1 + 1 = 2 J, kept for all time with no damping.
  const free = withDefaults('spring', { mass: 2, stiffness: 8, damping: 0, displacement: 0.5, velocity: 1 });
  close(springAt(free, 0).energy, 2, 1e-12, 'energy at t = 0');
  close(springAt(free, 0.3).energy, 2, 1e-12, 'energy at t = 0.3 s');
  // Critically damped, m = 1, k = 4, c = 4, x0 = 0, v0 = 1: x = t·e^(−2t) and v = (1 − 2t)·e^(−2t).
  // At t = 0.5 s, v = 0 and x = 0.5/e, so E = ½·4·(0.5/e)² = 0.5/e² = 0.06766764 J.
  const damped = withDefaults('spring', { mass: 1, stiffness: 4, damping: 4, displacement: 0, velocity: 1 });
  close(springAt(damped, 0).energy, 0.5, 1e-12, 'energy at t = 0: ½·1·1²');
  close(springAt(damped, 0.5).energy, 0.06766764, 1e-6, 'energy at t = 0.5 s');
});

// ---- The track the page plays and plots ----

// Undamped, light damping (shown for two periods), underdamped, critical and overdamped.
const CASES = [
  { mass: 2, stiffness: 8, damping: 0, displacement: 0.5, velocity: 1 },
  { mass: 1, stiffness: 4, damping: 0.15, displacement: 0.7, velocity: -0.3 },
  { mass: 1, stiffness: 4, damping: 2, displacement: 0.7, velocity: -0.3 },
  { mass: 1, stiffness: 4, damping: 4, displacement: 0, velocity: 1 },
  { mass: 1, stiffness: 4, damping: 8, displacement: -2, velocity: 5 },
];

test('the server and the page read the spring summary tested here', () => {
  assert.equal(summary, springSummary);
});

test("the spring's equation line writes the derivatives as the formula and the symbols do", () => {
  // The symbol rows define dx/dt and d²x/dt², not x' and x''.
  assert.equal(summary(withDefaults('spring')).equation, 'm·d²x/dt² + c·dx/dt + k·x = 0,   ω₀ = √(k/m),   ζ = c / (2√(k·m))');
});

test('the spring track shows four time constants of the slowest decay, at most 30 s, or two undamped periods', () => {
  // m = 1, k = 4, so ω0 = 2 rad/s. Underdamped, the motion dies away at ζ·ω0 = c/2 per second; past critical, at
  // ω0·(ζ − √(ζ² − 1)). Up to 0.1 per second it barely dies away, so the page shows two undamped periods, 2π s.
  const horizon = (params) => track(withDefaults('spring', { mass: 1, stiffness: 4, ...params })).horizon;
  close(horizon({ damping: 2 }), 4, 1e-12, 'ζ = 0.5: 4 / 1');
  close(horizon({ damping: 0.3 }), 4 / 0.15, 1e-12, 'ζ = 0.075: 4 / 0.15');
  assert.equal(horizon({ damping: 0.22 }), 30, 'ζ = 0.055: 4 / 0.11 = 36.4, capped at 30');
  close(horizon({ damping: 0.15 }), 2 * Math.PI, 1e-12, 'ζ = 0.0375 decays at 0.075 per second: two periods');
  close(horizon({ damping: 0 }), 2 * Math.PI, 1e-12, 'undamped: two periods');
  close(horizon({ damping: 4 }), 2, 1e-12, 'critical, ζ = 1: 4 / 2');
  close(horizon({ damping: 8 }), 7.464102, 1e-6, 'overdamped, ζ = 2: 4 / (2·(2 − √3))');
  // m = 1, k = 1, undamped: ω0 = 1 rad/s, so two periods are 4π s.
  close(track(withDefaults('spring', { mass: 1, stiffness: 1, damping: 0 })).horizon, 4 * Math.PI, 1e-12, 'ω0 = 1');
  // ζ = 2.8/(2√1.96) is 0.9999999999999999 as a double: critical damping. Slow (ω0 = √(0.1/19.6) = 1/14 rad/s), it
  // gets two periods, 2·2π·14 = 56π s, as a slow swing does: 30 s left the block 37% of its start out.
  close(track(withDefaults('spring', { mass: 19.6, stiffness: 0.1, damping: 2.8 })).horizon, 56 * Math.PI, 1e-12, 'slow and critical: two periods');
});

test('the spring track gives the motion of springAt at every time, as finite numbers', () => {
  for (const params of CASES) {
    const p = withDefaults('spring', params);
    const tr = track(p);
    for (let i = 0; i <= 400; i++) {
      const t = (tr.horizon * i) / 400;
      const st = tr.at(t);
      for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} is ${v} at t = ${t}, ${JSON.stringify(params)}`);
      assert.equal(st.t, t);
      const { x, v, kinetic, potential, energy } = st;
      assert.deepEqual({ x, v, kinetic, potential, energy }, springAt(p, t));
      assert.equal(st.total, st.energy);
    }
  }
});

test('spring energy splits into ½·m·v² moving and ½·k·x² in the spring', () => {
  // m = 2, k = 8, from x = 0.5 m at 1 m/s with no damping: 1 J moving and 1 J in the spring, as worked above. A
  // quarter period (π/4 s) on, x = 0.5·cos 2t + 0.5·sin 2t = 0.5 m and v = −1·sin 2t + 1·cos 2t = −1 m/s: the same split.
  const p = withDefaults('spring', CASES[0]);
  for (const t of [0, Math.PI / 4]) {
    const st = track(p).at(t);
    close(st.kinetic, 1, 1e-12, `moving at t = ${t} s`);
    close(st.potential, 1, 1e-12, `in the spring at t = ${t} s`);
  }
  // Critically damped from x = 0 at 1 m/s, as worked above: at t = 0.5 s it is at rest at 0.5/e m, all 0.06766764 J in
  // the spring, so the damper has taken 0.5 − 0.06766764 = 0.4323324 J.
  const st = track(withDefaults('spring', CASES[3])).at(0.5);
  close(st.kinetic, 0, 1e-12, 'moving at 0.5 s');
  close(st.potential, 0.06766764, 1e-6, 'in the spring at 0.5 s');
  close(st.lost, 0.4323324, 1e-6, 'taken by the damper by 0.5 s');
});

test('kinetic + potential + lost is the start energy at every time; lost never falls and is zero without damping', () => {
  for (const params of CASES) {
    const p = withDefaults('spring', params);
    const tr = track(p);
    const start = 0.5 * p.mass * p.velocity ** 2 + 0.5 * p.stiffness * p.displacement ** 2;
    let lost = 0;
    for (let i = 0; i <= 400; i++) {
      const st = tr.at((tr.horizon * i) / 400);
      const msg = `step ${i}, ${JSON.stringify(params)}`;
      close(st.kinetic + st.potential + st.lost, start, 1e-12, `energy shared out, ${msg}`);
      assert.ok(st.lost >= lost - 1e-12 * start, `lost fell from ${lost} to ${st.lost}, ${msg}`);
      if (p.damping === 0) assert.ok(Math.abs(st.lost) <= 1e-12 * start, `lost ${st.lost} with no damping, ${msg}`);
      lost = st.lost;
    }
  }
});

test('what the spring has lost is the work of the damper, the integral of c·v²', () => {
  for (const params of CASES) {
    const p = withDefaults('spring', params);
    const tr = track(p);
    // Simpson's rule over the whole track, fine enough for the overdamped case's fast decay.
    const n = 20000;
    const h = tr.horizon / n;
    let work = 0;
    for (let i = 0; i <= n; i++) {
      const weight = i === 0 || i === n ? 1 : i % 2 ? 4 : 2;
      work += weight * p.damping * tr.at(i * h).v ** 2;
    }
    work *= h / 3;
    const start = tr.at(0).energy;
    assert.ok(Math.abs(tr.at(tr.horizon).lost - work) <= 1e-9 * start, `lost ${tr.at(tr.horizon).lost} vs work ${work}, ${JSON.stringify(params)}`);
  }
});

test('the spring force is −k·x and the damping force −c·v, and together they give m·a', () => {
  for (const params of CASES) {
    const p = withDefaults('spring', params);
    const tr = track(p);
    const dt = 1e-5;
    for (let i = 1; i <= 50; i++) {
      const t = (tr.horizon * i) / 51;
      const st = tr.at(t);
      const msg = `t = ${t}, ${JSON.stringify(params)}`;
      close(st.springForce, -p.stiffness * st.x, 1e-12, `spring force, ${msg}`);
      close(st.dampingForce, -p.damping * st.v, 1e-12, `damping force, ${msg}`);
      const a = (tr.at(t + dt).v - tr.at(t - dt).v) / (2 * dt);
      const scale = p.stiffness * Math.abs(p.displacement) + p.damping * Math.abs(p.velocity) + p.mass * Math.abs(p.velocity);
      assert.ok(Math.abs(p.mass * a - (st.springForce + st.dampingForce)) <= 1e-6 * scale, `m·a = ${p.mass * a}, forces ${st.springForce + st.dampingForce}, ${msg}`);
    }
  }
});

const SPRING = (mass, stiffness, damping, displacement, velocity) => ({ mass, stiffness, damping, displacement, velocity });

test('from critical damping up, a block started fast towards x = 0 still passes it, once', () => {
  // Critical: m = 1, k = 4, c = 4 give ω0 = 2 and ζ = 4 / (2·√4) = 1. x = (x0 + (v0 + ω0·x0)·t)·e^(−ω0·t) is 0 at
  // t = −x0 / (v0 + ω0·x0) = −0.5 / (−5 + 1) = 0.125 s.
  assert.equal(springCrossing(SPRING(1, 4, 4, 0.5, -5)), 0.125);
  // Overdamped: m = 20, k = 0.1, c = 20 give ω0 = 0.07071 and ζ = 7.071, roots −0.5 ± 0.495 = −0.005025 and −0.995.
  // From x0 = −2, v0 = 5: C1 = (5 − 0.995·2) / 0.99 = 3.0406 and C2 = −2 − C1 = −5.0406, so x = 0 at
  // t = ln(5.0406 / 3.0406) / 0.99 = 0.5106 s.
  close(springCrossing(SPRING(20, 0.1, 20, -2, 5)), 0.5106, 1e-4, 'overdamped crossing');
  assert.equal(springCrossing(SPRING(1, 1, 4, 1, 0)), null, 'let go from rest it creeps back without crossing');
  assert.equal(springCrossing(SPRING(1, 4, 0.2, 0.5, 0)), null, 'underdamped: it crosses again and again');
});

test('the notes and the description say what the motion shown does, in every regime', () => {
  const words = (p) => {
    const s = springSummary(p);
    return { notes: notes(p, s, { track: track(p) }), describe: describe(p, s) };
  };
  // The start energy is ½·m·v0² + ½·k·x0²: ½·1·25 + ½·4·0.25 = 13 J.
  assert.deepEqual(words(SPRING(1, 4, 4, 0.5, -5)).notes, [
    'ζ = 1: critically damped, the quickest return that does not swing back and forth. Started towards x = 0 this fast, it still passes x = 0 once, at t = 0.125 s, before it settles.',
    'It starts with 13 J; the damper turns it into heat, and the total stays 13 J.',
  ]);
  // ½·20·25 + ½·0.1·4 = 250.2 J.
  assert.deepEqual(words(SPRING(20, 0.1, 20, -2, 5)).notes, [
    'ζ = 7.071 is over 1: overdamped, so it does not swing back and forth. Started towards x = 0 this fast, it still passes x = 0 once, at t = 0.5106 s, before it settles.',
    'It starts with 250.2 J; the damper turns it into heat, and the total stays 250.2 J.',
  ]);
  // ζ = 4 / (2·√1) = 2; ½·1·1² = 0.5 J.
  assert.deepEqual(words(SPRING(1, 1, 4, 1, 0)).notes, [
    'ζ = 2 is over 1: overdamped, so it does not swing back and forth. It creeps back to x = 0.',
    'It starts with 0.5 J; the damper turns it into heat, and the total stays 0.5 J.',
  ]);
  // c = 0: ζ = 0 and the period is 2π·√(m/k) = π s.
  const free = words(SPRING(1, 4, 0, 0.5, 0));
  assert.deepEqual(free.notes, ['ζ = 0: with no damping it swings for ever, once every 3.142 s.', 'Its 0.5 J only swaps between spring and block.']);
  assert.match(free.describe, /and the motion is undamped, with a period of 3\.142 s\. Arrows show/);
  const still = words(SPRING(1, 4, 0.2, 0, 0));
  assert.deepEqual(still.notes, ['Starting at rest at x = 0, it has no energy and stays put.']);
  assert.match(still.describe, /It starts at rest at x = 0, the rest position, so it stays there\.$/);
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('spring', params).find((q) => q.id === id);

test('the spring lesson answers from the physics at the defaults', () => {
  // 1 kg, k = 4 N/m, c = 0.2 N·s/m: ω0 = 2 rad/s, ζ = 0.2/(2·2) = 0.05, period 2π/(2·√(1 − 0.05²)) = 3.146 s.
  // At 4 kg: ω0 = 1, ζ = 0.025, period 2π/√(1 − 0.025²) = 6.285 s. At c = 2: ζ = 0.5, and each time it turns back
  // it is e^(−π·0.5/√0.75) = 16.3% as far from x = 0 as the time before (my RK4: 0.5 m, then −0.08152 m at 1.814 s).
  assert.deepEqual(lesson('spring').map((q) => [q.id, q.answer]), [['heavier', 'up'], ['wider', 'same'], ['damped', 'swings']]);
  assert.match(asked({}, 'heavier').explain, /^The period went from 3\.146 s to 6\.285 s\. A heavier block/);
  assert.match(asked({}, 'wider').explain, /^The period is 3\.146 s both times\./);
  assert.match(asked({}, 'damped').explain, /^With c = 2 N·s\/m, ζ = c \/ \(2√\(k·m\)\) = 0\.5, still under 1, .* 16\.3% as far/);
  const period = [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']];
  const about = 'The time for one swing (the period)…';
  const pin = (q) => ({ id: q.id, ask: q.ask, about: q.about, options: q.options, answer: q.answer, changes: q.changes, explain: q.explain });
  assert.deepEqual(lesson('spring').map(pin), [
    {
      id: 'heavier',
      ask: 'Use a block four times as heavy.',
      about,
      options: period,
      answer: 'up',
      changes: [{ key: 'mass', from: 1, to: 4 }],
      explain: 'The period went from 3.146 s to 6.285 s. A heavier block is harder to speed up and slow down, so the same spring swings it more slowly.',
    },
    {
      id: 'wider',
      ask: 'Start it twice as far from the middle.',
      about,
      options: period,
      answer: 'same',
      changes: [{ key: 'displacement', from: 0.5, to: 1 }],
      explain: "The period is 3.146 s both times. The spring's pull grows in step with the stretch: twice as far out it pulls twice as hard, so a bigger swing is also a faster one, and every swing takes the same time.",
    },
    {
      id: 'damped',
      ask: 'Make the damping ten times as strong.',
      about: 'Once it starts moving, the block…',
      options: [['swings', 'swings back and forth'], ['settles', 'settles without swinging back and forth']],
      answer: 'swings',
      changes: [{ key: 'damping', from: 0.2, to: 2 }],
      explain: 'With c = 2 N·s/m, ζ = c / (2√(k·m)) = 0.5, still under 1, so it overshoots: each time it turns back, it is 16.3% as far from x = 0 as the time before, on the other side.',
    },
  ]);
});

test('the spring lesson answers from the physics at other settings', () => {
  // 2 kg, k = 50 N/m, c = 1: ω0 = 5, ζ = 1/(2·10) = 0.05, period 1.258 s; at 8 kg ω0 = 2.5, ζ = 0.025: 2.514 s.
  const p = { mass: 2, stiffness: 50, damping: 1, displacement: -0.4, velocity: 1 };
  assert.deepEqual(lesson('spring', p).map((q) => [q.id, q.answer]), [['heavier', 'up'], ['wider', 'same'], ['damped', 'swings']]);
  assert.match(asked(p, 'heavier').explain, /^The period went from 1\.258 s to 2\.514 s\./);
  assert.match(asked(p, 'wider').explain, /^The period is 1\.258 s both times\./);
  assert.match(asked(p, 'damped').explain, /^With c = 10 N·s\/m, .* = 0\.5, .* 16\.3% as far/);
  // Heavily damped (c = 3.6, ζ = 0.9): period 2π/(2·√0.19) = 7.207 s, and 7.036 s at 4 kg (ζ = 0.45), shorter. But
  // each time it turns back it is e^(−π·0.9/√0.19) = 0.152% as far out as the time before: it is not seen to swing,
  // so the period questions wait.
  assert.equal(asked({ damping: 3.6 }, 'heavier'), undefined);
  assert.equal(asked({ damping: 3.6 }, 'wider'), undefined);
  // k = 5, c = 4: ω0² − (c/2m)² is 5 − 4 = 1 at 1 kg and 1.25 − 0.25 = 1 at 4 kg, so the period would stay 2π s; but
  // ζ = 4/(2√5) = 0.894 and the swing back is e^(−2π) = 0.187%.
  assert.equal(asked({ stiffness: 5, damping: 4 }, 'heavier'), undefined);
  // c = 1 becomes 10: ζ = 10/4 = 2.5, so it settles. c = 0.35 becomes 3.5: ζ = 0.875, swings of e^(−π·0.875/0.484)
  // = 0.34%, too small to call.
  assert.equal(asked({ damping: 1 }, 'damped').answer, 'settles');
  assert.match(asked({ damping: 1 }, 'damped').explain, /^With c = 10 N·s\/m, ζ = c \/ \(2√\(k·m\)\) = 2\.5, 1 or more/);
  assert.equal(asked({ damping: 0.35 }, 'damped'), undefined);
  // Starting at rest in the middle, nothing moves, so nothing is asked.
  assert.deepEqual(lesson('spring', { displacement: 0 }), []);
});

test('the spring cheat sheet works its example from the physics module', () => {
  const p = withDefaults('spring');
  // e^(−π·0.05/√0.9975) = 0.8545: my RK4 turns back at 0.5 m, −0.4272 m (1.573 s) and 0.3651 m (3.146 s), so each
  // turn is 85.45% as far out as the one half a period before, and a whole period (one swing) gives 73.01%.
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A 1 kg block on a spring with k = 4 N/m and damping c = 0.2 N·s/m is pulled 0.5 m and let go. How long does each swing take?',
    'ω_0 = √(k/m) = 2 rad/s and ζ = c / (2√(k·m)) = 0.05, under 1, so it swings.',
    'Damped period: 2π / (ω_0·√(1 − ζ²)) = 3.146 s.',
    'Each time it turns back, it is e^(−πζ/√(1 − ζ²)) = 85.45% as far from x = 0 as the time before, on the other side.',
  ]);
  const half = summary(p).period / 2;
  close(springAt(p, half).x, -0.427234, 1e-5, 'the first turn back, half a period on');
  close(springAt(p, 2 * half).x, 0.365058, 1e-5, 'the next, a whole period on');
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [
    ['m', 'kg'],
    ['x', 'm'],
    ['dx/dt', 'm/s'],
    ['d²x/dt²', 'm/s²'],
    ['t', 's'],
    ['c', 'N·s/m'],
    ['k', 'N/m'],
    ['ω_0', 'rad/s'],
    ['ζ', ''],
  ]);
  assert.equal(assumptions.length, 3);
  assert.equal(assumptions[0], "The spring has no mass and obeys Hooke's law: its pull is k times the stretch, however far it is stretched.");
});

test('the period questions wait while the block is not seen to swing back, as the damping question does', () => {
  // m 1, k 4, c 3.95: ζ = 3.95/4 = 0.9875, so the swing back is e^(−π·0.9875/√0.02484) = 2.8e-9 of the turn before;
  // the run is 4/(ζ·ω0) = 2.025 s of a 19.93 s period. Before, 'heavier' said "gets shorter" and 'wider' "the same".
  assert.equal(asked({ damping: 3.95 }, 'heavier'), undefined);
  assert.equal(asked({ damping: 3.95 }, 'wider'), undefined);
  // The 2% line: c 3.1 gives ζ = 0.775 and a swing back of e^(−π·0.775/√0.399375) = 2.122%, asked (6.816 s at 4 kg,
  // ζ = 0.3875, against 4.971 s); c 3.15 gives ζ = 0.7875 and e^(−π·0.7875/√0.37984) = 1.806%, not asked.
  assert.match(asked({ damping: 3.1 }, 'heavier').explain, /^The period went from 4\.971 s to 6\.816 s\./);
  assert.equal(asked({ damping: 3.1 }, 'wider').answer, 'same');
  assert.equal(asked({ damping: 3.15 }, 'heavier'), undefined);
  assert.equal(asked({ damping: 3.15 }, 'wider'), undefined);
  // Four times the mass keeps or shortens the period only when ζ² ≥ 0.8, where the swing back is at most e^(−2π) =
  // 0.187%: so whenever 'heavier' is asked, the period gets longer.
  for (let c = 0; c <= 20; c += 0.05) {
    for (const stiffness of [0.5, 4, 50]) {
      const q = asked({ stiffness, damping: Number(c.toFixed(2)) }, 'heavier');
      if (q) assert.equal(q.answer, 'up', `k ${stiffness}, c ${c}`);
    }
  }
});

test('the damping question says when a fast start still carries the block past x = 0', () => {
  // From x0 = 0.5 m at −5 m/s with c 0.4 → 4: ζ = 1 and x = (0.5 + (−5 + 2·0.5)·t)·e^(−2t), zero at t = 0.5/4 = 0.125 s;
  // my RK4 then turns back at −0.573 m (0.625 s), further out than it started.
  assert.equal(
    asked({ velocity: -5, damping: 0.4 }, 'damped').explain,
    'With c = 4 N·s/m, ζ = c / (2√(k·m)) = 1, 1 or more, so the damper soaks up the motion before the block can swing back and forth. Started towards x = 0 this fast, it still passes x = 0 once, at t = 0.125 s, and then creeps back.',
  );
  // Let go from rest it creeps back without passing x = 0: c 1 → 10, ζ = 2.5.
  assert.equal(asked({ damping: 1 }, 'damped').explain, 'With c = 10 N·s/m, ζ = c / (2√(k·m)) = 2.5, 1 or more, so the damper soaks up the motion before the block can swing back and forth.');
});

test('the notes say when a swing back is too small to see, and what the block seems to do', () => {
  const said = (params) => {
    const p = withDefaults('spring', params);
    return notes(p, summary(p), { track: track(p) })[0];
  };
  // m 1, k 4, c 3.6: ζ = 0.9, and each turn is e^(−π·0.9/√0.19) = 0.1524% as far out as the one before. Let go from
  // rest, my RK4 stays above 0.01437 m for the whole 2.222 s run; it first passes x = 0 at 3.086 s, by 0.76 mm.
  assert.equal(said({ damping: 3.6 }), 'ζ = 0.9 is under 1, so in theory it swings back and forth, but each time it turns back it is only 0.1524% as far from x = 0 as the time before, too little to see. It seems to creep back to x = 0 without swinging.');
  // c 3.95: ζ = 0.9875, 2.8e-9 of the turn before.
  assert.equal(said({ damping: 3.95 }), 'ζ = 0.9875 is under 1, so in theory it swings back and forth, but each time it turns back it is less than 0.001% as far from x = 0 as the time before, too little to see. It seems to creep back to x = 0 without swinging.');
  // Started at −5 m/s: my RK4 passes x = 0 at 0.1215 s and turns back at −0.6528 m (0.6389 s), well past it.
  assert.equal(said({ damping: 3.6, velocity: -5 }), 'ζ = 0.9 is under 1, so in theory it swings back and forth, but each time it turns back it is only 0.1524% as far from x = 0 as the time before, too little to see. Started towards x = 0 this fast, it passes x = 0 at t = 0.1215 s, then turns and seems to creep back to x = 0.');
  // Started at −0.2 m/s: it passes x = 0 at 2.965 s but turns back at only −0.78 mm, 0.16% of its start.
  assert.equal(said({ damping: 3.6, velocity: -0.2 }), 'ζ = 0.9 is under 1, so in theory it swings back and forth, but each time it turns back it is only 0.1524% as far from x = 0 as the time before, too little to see. It seems to creep back to x = 0 without swinging.');
  // c 0.2 swings back 85.45% of the way: that it can see.
  assert.equal(said({}), 'ζ = 0.05 is under 1, so it overshoots and rings down: underdamped.');
});

test('the notes never print ζ as 1 beside "under 1" or "over 1"', () => {
  const said = (p) => notes(p, summary(p), { track: track(p) })[0];
  // m 0.4, k 111.4, c 13.35: ζ = 13.35/(2√44.56) = 0.999951, which prints as 1. Let go from rest it first passes x = 0 at
  // (asin ζ + π/2)/ω_d = 18.9 s (ω0 = √278.5 = 16.69, ω_d = ω0·√(1 − ζ²) = 0.1653), long after the run of 4/(ζ·ω0) = 0.2397 s.
  assert.equal(said(SPRING(0.4, 111.4, 13.35, 0.5, 0)), 'ζ is just under 1, so in theory it swings back and forth, but each time it turns back it is less than 0.001% as far from x = 0 as the time before, too little to see. It seems to creep back to x = 0 without swinging.');
  // m 0.1, k 6.8, c 1.65: ζ = 1.65/(2√0.68) = 1.000459, which also prints as 1.
  assert.equal(said(SPRING(0.1, 6.8, 1.65, 0.5, 0)), 'ζ is just over 1: overdamped, so it does not swing back and forth. It creeps back to x = 0.');
  // Every mass step, every seventh stiffness step and the damping steps either side of critical.
  let near = 0;
  for (let mi = 1; mi <= 200; mi++) {
    for (let ki = 1; ki <= 2000; ki += 7) {
      const [mass, stiffness] = [mi / 10, ki / 10];
      const ci = Math.floor(40 * Math.sqrt(stiffness * mass));
      for (const damping of [ci / 20, (ci + 1) / 20]) {
        if (damping > 20) continue;
        const line = said(SPRING(mass, stiffness, damping, 0.5, 0));
        assert.doesNotMatch(line, /ζ = 1 is (under|over) 1/, `m ${mass}, k ${stiffness}, c ${damping}`);
        if (line.startsWith('ζ is just')) near++;
      }
    }
  }
  assert.ok(near > 0, 'the scan reaches a ζ that prints as 1');
});

test('the notes say when the run ends before the block swings back', () => {
  const said = (p) => notes(p, summary(p), { track: track(p) })[0];
  // m 11.9, k 0.2, c 2.4 from rest: ω0 = √(0.2/11.9) = 0.12964 rad/s and ζ = 2.4/(2√2.38) = 0.7778, so each swing back is
  // e^(−πζ/√(1 − ζ²)) = 2.048% of the turn before. But ζ·ω0 = 0.1008 per second gives a run of 4/0.1008 = 39.67 s, cut to
  // 30 s, and it first passes x = 0 at (asin ζ + π/2)/ω_d = 30.22 s (my RK4: 30.2187 s, then turns at 38.56 s).
  assert.equal(said(SPRING(11.9, 0.2, 2.4, 0.5, 0)), 'ζ = 0.7778 is under 1, so it swings back and forth, but the run ends before it turns back on the other side of x = 0.');
  // The other two slider positions like it: ζ = 3.6/(2√5.34) = 0.7789 and 3.6/(2√5.37) = 0.7768, first passing x = 0 at
  // 30.26 s and 30.18 s (my RK4), after their 30 s runs.
  assert.match(said(SPRING(17.8, 0.3, 3.6, 0.5, 0)), /^ζ = 0\.7789 is under 1, so it swings back and forth, but the run ends before it turns back/);
  assert.match(said(SPRING(17.9, 0.3, 3.6, 0.5, 0)), /^ζ = 0\.7768 is under 1, so it swings back and forth, but the run ends before it turns back/);
  // m 0.3, k 50, c 6 from x = 0 at 1 m/s: ω0 = 12.91, ζ = 6/(2√15) = 0.7746 and the run is 4/(ζ·ω0) = 0.4 s. It goes out,
  // passes x = 0 at π/ω_d = 0.3848 s and turns at (3π/2 − asin ζ)/ω_d = 0.4686 s (my RK4 agrees): the run shows it only
  // 0.28 mm past x = 0.
  assert.equal(said(SPRING(0.3, 50, 6, 0, 1)), 'ζ = 0.7746 is under 1, so it swings back and forth, but the run ends before it turns back on the other side of x = 0.');
  // m 1, k 4 from x = 0 at 1 m/s: with c 2.8 (ζ = 0.7, ω_d = 1.4283) it turns at (3π/2 − asin ζ)/ω_d = 2.756 s, inside its
  // 4/1.4 = 2.857 s run; with c 3 (ζ = 0.75, ω_d = 1.3229) at 2.921 s, after its 4/1.5 = 2.667 s run (my RK4 agrees).
  assert.equal(said(SPRING(1, 4, 2.8, 0, 1)), 'ζ = 0.7 is under 1, so it overshoots and rings down: underdamped.');
  assert.equal(said(SPRING(1, 4, 3, 0, 1)), 'ζ = 0.75 is under 1, so it swings back and forth, but the run ends before it turns back on the other side of x = 0.');
});

test('a fast start towards x = 0 is said to pass it only when it does so inside the run', () => {
  const said = (p) => notes(p, summary(p), { track: track(p) })[0];
  // Critical, m 1, k 4, c 4, from 0.5 m at −1.05 m/s: D = −1.05 + 2·0.5 = −0.05, so x = 0 at 0.5/0.05 = 10 s, and the turn
  // 1/ω0 later is at (−0.05/2)·e^(−21) = −1.9e-11 m (my RK4: 10.000 s, −1.896e-11 m). The run is 4/ω0 = 2 s.
  assert.equal(said(SPRING(1, 4, 4, 0.5, -1.05)), 'ζ = 1: critically damped, the quickest return that does not swing back and forth.');
  assert.equal(asked({ damping: 0.4, velocity: -1.05 }, 'damped').explain, 'With c = 4 N·s/m, ζ = c / (2√(k·m)) = 1, 1 or more, so the damper soaks up the motion before the block can swing back and forth.');
  // m 2, k 7, c 7.5 from 0.3 m at −0.6 m/s: ζ = 7.5/(2√14) = 1.002, with rates r1 = −1.75 and r2 = −2 per second. As
  // v0 = r2·x0, x = 0.3·e^(−2t) never reaches x = 0 (my RK4 agrees); rounding put a pass at 130.1 s, after the 4/1.75 = 2.286 s run.
  assert.equal(said(SPRING(2, 7, 7.5, 0.3, -0.6)), 'ζ = 1.002 is over 1: overdamped, so it does not swing back and forth. It creeps back to x = 0.');
  assert.equal(asked(SPRING(2, 7, 0.75, 0.3, -0.6), 'damped').explain, 'With c = 7.5 N·s/m, ζ = c / (2√(k·m)) = 1.002, 1 or more, so the damper soaks up the motion before the block can swing back and forth.');
});

test('a pass of x = 0 is told only when the run shows the block 2% of its start past it, and a turn only when the run shows it too', () => {
  const said = (p) => notes(p, summary(p), { track: track(p) })[0];
  // The numbers are from my RK4 (dt 1e-4), and each run is 30 s unless said. Too little past x = 0 to see: m 18.2, k 0.3,
  // c 3.65 from 2 m at −0.05 m/s crosses at 28.99 s and is 1.09 cm (0.55%) past at 30 s, turning at 37.41 s, 4.03 cm out;
  // m 19.8, k 0.1, c 3.1 from 2 m at −0.25 m/s crosses at 26.58 s and is 2.18 cm (1.09%) past at 30 s; m 1, k 1, c 4 from
  // 1 m at −3.8 m/s turns 1.09 cm past at 1.9 s, inside its 14.93 s run.
  assert.equal(said(SPRING(18.2, 0.3, 3.65, 2, -0.05)), 'ζ = 0.781 is under 1, so in theory it swings back and forth, but each time it turns back it is only 1.966% as far from x = 0 as the time before, too little to see. It seems to creep back to x = 0 without swinging.');
  assert.equal(said(SPRING(19.8, 0.1, 3.1, 2, -0.25)), 'ζ = 1.102 is over 1: overdamped, so it does not swing back and forth. It creeps back to x = 0.');
  assert.equal(asked(SPRING(19.8, 0.1, 0.31, 2, -0.25), 'damped').explain, 'With c = 3.1 N·s/m, ζ = c / (2√(k·m)) = 1.102, 1 or more, so the damper soaks up the motion before the block can swing back and forth.');
  assert.equal(said(SPRING(1, 1, 4, 1, -3.8)), 'ζ = 2 is over 1: overdamped, so it does not swing back and forth. It creeps back to x = 0.');
  // m 10, k 0.2, c 2.55 from 2 m at −0.05 m/s is still 5.9 cm short of x = 0 at 30 s, and crosses at 42.55 s.
  assert.equal(said(SPRING(10, 0.2, 2.55, 2, -0.05)), 'ζ = 0.9016 is under 1, so in theory it swings back and forth, but each time it turns back it is only 0.1435% as far from x = 0 as the time before, too little to see. It seems to creep back to x = 0 without swinging.');
  // Past it, but the run ends before it turns: m 5.8, k 0.1, c 1.25 from 1 m at −0.1 m/s crosses at 22.31 s and is 2.16 cm
  // (2.2%) past at 30 s, turning at 30.42 s; m 14.8, c 2.45 crosses at 24.11 s and is 4.04 cm past, turning at 36.25 s.
  // m 16.9, k 0.1, c 2.6 (ζ = 1, slow, so a run of two periods, 4π·13 = 163.4 s) from 2 m at −0.25 m/s crosses at 20.8 s
  // and turns at 33.8 s, (2 − 0.25·33.8/2.6)·e^(−2.6) = −9.28 cm, 4.6% of its start: the run shows the turn and the settling.
  assert.equal(said(SPRING(5.8, 0.1, 1.25, 1, -0.1)), 'ζ = 0.8207 is under 1, so in theory it swings back and forth, but each time it turns back it is only 1.098% as far from x = 0 as the time before, too little to see. Started towards x = 0 this fast, it passes x = 0 at t = 22.31 s, and the run ends before it turns back.');
  assert.equal(said(SPRING(16.9, 0.1, 2.6, 2, -0.25)), 'ζ = 1: critically damped, the quickest return that does not swing back and forth. Started towards x = 0 this fast, it still passes x = 0 once, at t = 20.8 s, before it settles.');
  assert.equal(said(SPRING(14.8, 0.1, 2.45, 2, -0.25)), 'ζ = 1.007 is over 1: overdamped, so it does not swing back and forth. Started towards x = 0 this fast, it still passes x = 0 once, at t = 24.11 s, and the run ends before it turns back.');
  assert.equal(asked(SPRING(16.9, 0.1, 0.26, 2, -0.25), 'damped').explain, 'With c = 2.6 N·s/m, ζ = c / (2√(k·m)) = 1, 1 or more, so the damper soaks up the motion before the block can swing back and forth. Started towards x = 0 this fast, it still passes x = 0 once, at t = 20.8 s, and then creeps back.');
  // x = −0.3889·e^(−1.6t) + 0.8889·e^(−2.5t): the 2.5 s run shows the turn 1.456 cm (2.9%) past x = 0 at 1.414 s, and
  // by its end the block is back to 0.54 cm (1.1%). The turn is what counts.
  assert.equal(said(SPRING(1, 4, 4.1, 0.5, -1.6)), 'ζ = 1.025 is over 1: overdamped, so it does not swing back and forth. Started towards x = 0 this fast, it still passes x = 0 once, at t = 0.9185 s, before it settles.');
});

test('the damping and period questions wait while the run does not show the block swing back', () => {
  // m 0.3, k 50 from x = 0 at 1 m/s: c 0.6 → 6 lands on the run above, which ends just after it passes x = 0.
  assert.equal(asked(SPRING(0.3, 50, 0.6, 0, 1), 'damped'), undefined);
  // m 11.9, k 0.2 from rest: c 0.24 (off the slider's steps, as a tool call may send) → 2.4 lands on the 30 s run that ends
  // before it reaches x = 0. On the same runs 'wider' said "stays the same" and 'heavier' "gets longer".
  assert.equal(asked({ mass: 11.9, stiffness: 0.2, damping: 0.24 }, 'damped'), undefined);
  assert.equal(asked({ mass: 11.9, stiffness: 0.2, damping: 2.4 }, 'wider'), undefined);
  assert.equal(asked(SPRING(0.3, 50, 6, 0, 1), 'heavier'), undefined);
  // m 1, k 4 from x = 0 at 1 m/s: c 0.28 → 2.8 turns back inside its run, each time e^(−π·0.7/√0.51) = 4.599% as far out
  // (my RK4: −0.010544 m after 0.229284 m); c 0.3 → 3 turns back after its run's end.
  assert.equal(asked(SPRING(1, 4, 0.28, 0, 1), 'damped').explain, 'With c = 2.8 N·s/m, ζ = c / (2√(k·m)) = 0.7, still under 1, so it overshoots: each time it turns back, it is 4.599% as far from x = 0 as the time before, on the other side.');
  assert.equal(asked(SPRING(1, 4, 0.3, 0, 1), 'damped'), undefined);
});

test('the description gives a period only when the run shows the block swing back and forth', () => {
  const told = (params) => {
    const p = withDefaults('spring', params);
    return describe(p, summary(p));
  };
  // c 3.95: each swing back is 2.8e-9 of the turn before. m 11.9, k 0.2, c 2.4: the 30 s run ends before x = 0.
  assert.match(told({ damping: 3.95 }), /, and the motion is underdamped\. Arrows show/);
  assert.match(told({ mass: 11.9, stiffness: 0.2, damping: 2.4 }), /, and the motion is underdamped\. Arrows show/);
  // The defaults swing back 85.45% of the way: a period of 3.146 s, worked above.
  assert.match(told({}), /, and the motion is underdamped, with a period of 3\.146 s\. Arrows show/);
});

test('springPass: underdamped and started towards x = 0, when it passes x = 0 and where it next turns back', () => {
  // m 1, k 4, c 3.6, from 0.5 m at −5 m/s: ω0 = 2, ζ = 0.9, ζ·ω0 = 1.8, ω_d = 2√0.19 = 0.871780. B = (−5 + 1.8·0.5)/ω_d
  // = −4.703021 and φ = atan2(B, 0.5) = −1.464879, so x = 0 at (φ + π/2)/ω_d = 0.121495 s and the turn at
  // (φ + π − asin 0.9)/ω_d = 0.638858 s, where x = √(0.25 + B²)·e^(−1.8·0.638858)·(−√0.19) = −0.652800 m (my RK4 agrees).
  const pass = springPass(SPRING(1, 4, 3.6, 0.5, -5));
  close(pass.cross, 0.121495, 1e-5, 'passes x = 0');
  close(pass.turn, -0.6528, 1e-5, 'turns back');
  // Mirrored, the same times and the other side.
  close(springPass(SPRING(1, 4, 3.6, -0.5, 5)).turn, 0.6528, 1e-5, 'mirrored');
  // Let go from rest, moving away, at x = 0, or from critical damping up: null.
  for (const p of [SPRING(1, 4, 3.6, 0.5, 0), SPRING(1, 4, 3.6, 0.5, 1), SPRING(1, 4, 3.6, 0, -1), SPRING(1, 4, 4, 0.5, -5)]) assert.equal(springPass(p), null, JSON.stringify(p));
});

test('springSwing: when the block first passes x = 0, how far out it got before, and when and where it next turns', () => {
  const swing = (params, { cross, reach, at, turn }) => {
    const s = springSwing(params);
    const msg = JSON.stringify(params);
    close(s.cross, cross, 1e-5, `passes x = 0, ${msg}`);
    close(s.reach, reach, 1e-5, `furthest out before, ${msg}`);
    close(s.at, at, 1e-5, `turns, ${msg}`);
    close(s.turn, turn, 1e-5, `where it turns, ${msg}`);
  };
  // From rest, m 1, k 4, c 3.1: ω0 = 2, ζ = 0.775, ω_d = 2√(1 − ζ²) = 1.263922. It passes x = 0 at (asin ζ + π/2)/ω_d =
  // 1.944353 s and turns at π/ω_d = 2.485590 s, at −0.5·e^(−πζ/√(1 − ζ²)) = −0.0106116 m. My RK4 agrees.
  swing(SPRING(1, 4, 3.1, 0.5, 0), { cross: 1.944353, reach: 0.5, at: 2.485590, turn: -0.0106116 });
  // From x = 0 at 1 m/s, c 2.8 (ζ = 0.7, ω_d = 1.428286): out to a turn at (π/2 − asin ζ)/ω_d = 0.556891 s, where my RK4
  // has 0.229284 m; back through x = 0 at π/ω_d = 2.199555 s; it turns at (3π/2 − asin ζ)/ω_d = 2.756445 s, at −0.0105443 m.
  swing(SPRING(1, 4, 2.8, 0, 1), { cross: 2.199555, reach: 0.229284, at: 2.756445, turn: -0.0105443 });
  // Moving away, from 0.5 m at 1 m/s with c 2 (ζ = 0.5): my RK4 goes out to 0.640094 m, passes x = 0 at 1.511499 s and
  // turns at 2.116099 s, at −0.104357 m (16.30% of 0.640094 m, as e^(−π·0.5/√0.75) says).
  swing(SPRING(1, 4, 2, 0.5, 1), { cross: 1.511499, reach: 0.640094, at: 2.116099, turn: -0.104357 });
  // Started towards x = 0, as in the springPass test: furthest out at the start.
  swing(SPRING(1, 4, 3.6, 0.5, -5), { cross: 0.121495, reach: 0.5, at: 0.638858, turn: -0.6528 });
  // Critical, from 0.5 m at −5 m/s: x = 0 at 0.125 s (worked above), and v = (v0 − ω0·D·t)·e^(−ω0·t) = 0 at
  // t = −5/(2·−4) = 0.625 s, where x = (0.5 − 4·0.625)·e^(−1.25) = −0.573010 m.
  swing(SPRING(1, 4, 4, 0.5, -5), { cross: 0.125, reach: 0.5, at: 0.625, turn: -0.573010 });
  // Overdamped, m 20, k 0.1, c 20 from −2 m at 5 m/s: x = 0 at 0.510601 s (worked above), and v = 0 a time
  // ln(r2/r1)/(r1 − r2) = ln(0.994975/0.005025)/0.98995 = 5.341930 s later, at 5.852531 s, where my RK4 has 2.937575 m.
  swing(SPRING(20, 0.1, 20, -2, 5), { cross: 0.510601, reach: 2, at: 5.852531, turn: 2.937575 });
  // At rest, and overdamped or critical from rest: it never passes x = 0.
  for (const p of [SPRING(1, 4, 0.2, 0, 0), SPRING(1, 1, 4, 1, 0), SPRING(1, 4, 4, 0.5, 0)]) assert.equal(springSwing(p), null, JSON.stringify(p));
});

test("the energy graph's total is the energy bar's stores added up, at every moment", () => {
  // One meaning of total: kinetic + elastic + heat, the start energy. At the defaults it is ½·4·0.5² = 0.5 J all run,
  // while at the end of the run (30 s) the block and spring hold only 0.001268 J (my RK4).
  const [total] = graphs.filter((g) => g.y.unit === energy.unit).flatMap((g) => g.series.filter((q) => q.idea === 'total'));
  for (const params of [{}, ...CASES]) {
    const tr = track(withDefaults('spring', params));
    for (let i = 0; i <= 240; i++) {
      const st = tr.at((tr.horizon * i) / 240);
      close(st[total.key], energy.stores.reduce((sum, q) => sum + st[q.key], 0), 1e-12, `step ${i}, ${JSON.stringify(params)}`);
    }
  }
  const end = track(withDefaults('spring')).at(30);
  close(end[total.key], 0.5, 1e-12, 'the total at 30 s');
  close(end.kinetic + end.potential, 0.001268, 1e-3, 'what the block and spring still hold at 30 s');
});

test('a slow critically damped run lasts two undamped periods, long enough to settle', () => {
  // The review's input: m 14.4, k 0.1, c 2.4, so ω0 = √(0.1/14.4) = 1/12 rad/s and ζ = 2.4/(2·√1.44) = 1. Two periods
  // are 2·2π·12 = 48π = 150.8 s, where x = x0·(1 + ω0·t)·e^(−ω0·t) = 0.5·(1 + 4π)·e^(−4π) = 2.366e-5 m. At 30 s it
  // was 0.5·(1 + 2.5)·e^(−2.5) = 0.1436 m, 29% of the start.
  const run = track(withDefaults('spring', { mass: 14.4, stiffness: 0.1, damping: 2.4, displacement: 0.5, velocity: 0 }));
  close(run.horizon, 48 * Math.PI, 1e-12, 'two periods');
  close(run.at(run.horizon).x, 0.5 * (1 + 4 * Math.PI) * Math.exp(-4 * Math.PI), 1e-6, 'settled to 5e-5 of the start');
  // Overdamped runs keep the 30 s cap: ζ = 2.45/2.4 = 1.021 dies away at ω0·(ζ − √(ζ² − 1)) = 0.06797/s, and 4/0.06797 = 58.85 s.
  assert.equal(track(withDefaults('spring', { mass: 14.4, stiffness: 0.1, damping: 2.45 })).horizon, 30);
});
