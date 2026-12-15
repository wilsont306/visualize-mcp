import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lesson, liveRows, liveScales, withDefaults } from '../../registry.js';
import { assumptions, pendulumEnergy, pendulumEnergyParts, pendulumSim, pendulumSummary, summary, track } from './physics.js';
import { formula, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

// Times where theta crosses zero going from negative to positive (one per period).
function upCrossings(values, dt) {
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const a = values[i - 1];
    const b = values[i];
    if (a < 0 && b >= 0) out.push((i - 1 + -a / (b - a)) * dt);
  }
  return out;
}

test('pendulum small-angle period is 2*pi*sqrt(L/g) and the exact period matches the simulation', () => {
  const small = withDefaults('pendulum', { length: 1.5, startAngle: 2 });
  const sSmall = pendulumSummary(small);
  close(sSmall.smallAnglePeriod, 2 * Math.PI * Math.sqrt(1.5 / 9.81), 1e-12, 'small-angle formula');
  close(sSmall.period, sSmall.smallAnglePeriod, 1e-3, 'exact period near small-angle at 2 degrees');

  const big = withDefaults('pendulum', { length: 1, startAngle: 60 });
  const sim = pendulumSim(big, { tEnd: 20, dt: 0.001 });
  const crossings = upCrossings(sim.theta, sim.dt);
  const measured = crossings[1] - crossings[0];
  // The real error is 4e-11 of the period; one broken RK4 stage makes it 6e-7.
  close(measured, pendulumSummary(big).period, 5e-10, 'simulated period at 60 degrees');
});

test('pendulum energy drift stays small over many periods', () => {
  const p = withDefaults('pendulum', { length: 2, startAngle: 40 });
  const period = pendulumSummary(p).period;
  const dt = period / 400;
  const sim = pendulumSim(p, { tEnd: 50 * period, dt });
  const e0 = pendulumEnergy(p, sim.theta[0], sim.omega[0]);
  let worst = 0;
  for (let i = 0; i <= sim.n; i++) {
    worst = Math.max(worst, Math.abs(pendulumEnergy(p, sim.theta[i], sim.omega[i]) - e0) / Math.abs(e0));
  }
  // The real drift is 4e-9; one broken RK4 stage makes it 1e-4.
  assert.ok(worst < 5e-8, `relative energy drift ${worst}`);
});

test('pendulum energy per kg is measured from the lowest point, and the speed there is √(2E)', () => {
  // L = 5 m, g = 10 m/s². From 60° the bob starts L·(1 − cos 60°) = 2.5 m above the bottom: E = 25 J/kg and the
  // speed at the bottom is √50 = 7.071068 m/s. From 90° it starts 5 m up: 50 J/kg and 10 m/s.
  const p60 = withDefaults('pendulum', { length: 5, gravity: 10, startAngle: 60 });
  close(pendulumSummary(p60).startEnergy, 25, 1e-12, 'start energy from 60°');
  close(pendulumSummary(p60).maxSpeed, 7.071068, 1e-6, 'speed at the bottom from 60°');
  close(pendulumEnergy(p60, Math.PI / 3, 0), 25, 1e-12, 'at rest at 60°');
  close(pendulumEnergy(p60, 0, 2), 50, 1e-12, 'at the bottom turning at 2 rad/s: ½·5²·2²');
  const p90 = withDefaults('pendulum', { length: 5, gravity: 10, startAngle: 90 });
  close(pendulumSummary(p90).startEnergy, 50, 1e-12, 'start energy from 90°');
  close(pendulumSummary(p90).maxSpeed, 10, 1e-12, 'speed at the bottom from 90°');
});

test('pendulum energy per kg splits into ½·L²·ω² moving and g·L·(1 − cos θ) of height', () => {
  // L = 5 m, g = 10 m/s², as above. At rest at 60°: nothing moving, 25 J/kg of height. At the bottom turning at
  // 2 rad/s: ½·5²·2² = 50 J/kg moving, no height. Level with the pivot turning at 1 rad/s: 12.5 moving, 50 of height.
  const p = withDefaults('pendulum', { length: 5, gravity: 10 });
  const expect = [
    // [theta, omega, kinetic, potential]
    [Math.PI / 3, 0, 0, 25],
    [0, 2, 50, 0],
    [Math.PI / 2, -1, 12.5, 50],
  ];
  for (const [theta, omega, kinetic, potential] of expect) {
    const parts = pendulumEnergyParts(p, theta, omega);
    close(parts.kinetic, kinetic, 1e-12, `moving at θ = ${theta}, ω = ${omega}`);
    close(parts.potential, potential, 1e-12, `height at θ = ${theta}, ω = ${omega}`);
    close(pendulumEnergy(p, theta, omega), kinetic + potential, 1e-12, `the energy is the sum at θ = ${theta}, ω = ${omega}`);
  }
});

// ---- The track the page plays and plots ----

// The defaults, a 60° swing and the slider's widest swing, the hardest for RK4.
// 2 m from 70.5° is a run whose 2T / (T/400) rounds to just over 800, so it takes an 801st step.
const CASES = [{}, { length: 1, startAngle: 60 }, { startAngle: 170 }, { length: 2, startAngle: 70.5 }];

test('the server and the page read the pendulum summary tested here', () => {
  assert.equal(summary, pendulumSummary);
  assert.equal(summary(withDefaults('pendulum')).equation, 'd²θ/dt² = −(g/L)·sin θ   (exact period: 4·√(L/g)·K(sin(θ₀/2)))');
});

test('the pendulum track runs two periods', () => {
  // Defaults, L = 2 m, g = 9.81, from 30°: T = 4·√(L/g)·K(sin 15°) = 2.886395582 s, so 5.772791165 s.
  close(track(withDefaults('pendulum')).horizon, 5.772791165, 1e-9, 'defaults');
  for (const params of CASES) {
    const p = withDefaults('pendulum', params);
    close(track(p).horizon, 2 * pendulumSummary(p).period, 1e-12, JSON.stringify(params));
  }
});

test('at each of its RK4 steps (400 a period) the pendulum track reads that step, as finite numbers', () => {
  for (const params of CASES) {
    const p = withDefaults('pendulum', params);
    const { period, maxSpeed } = pendulumSummary(p);
    const sim = pendulumSim(p, { tEnd: 2 * period, dt: period / 400 });
    const tr = track(p);
    const th0 = (p.startAngle * Math.PI) / 180;
    const w0 = maxSpeed / p.length; // the fastest it turns, at the bottom
    for (let i = 0; i <= 800; i++) {
      const t = (tr.horizon * i) / 800;
      const st = tr.at(t);
      for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} is ${v} at t = ${t}, ${JSON.stringify(params)}`);
      assert.equal(st.t, t);
      // To rounding: the real gap is under 3e-15 of the swing.
      assert.ok(Math.abs(st.theta - sim.theta[i]) <= 1e-13 * th0, `θ at step ${i}: ${st.theta} vs ${sim.theta[i]}`);
      assert.ok(Math.abs(st.omega - sim.omega[i]) <= 1e-13 * w0, `ω at step ${i}: ${st.omega} vs ${sim.omega[i]}`);
    }
    // Before the start and after the end it holds the first and last states.
    assert.equal(tr.at(-1).theta, sim.theta[0]);
    // The last state is the one at 2T, step 800, even where rounding gives the run an 801st step past it.
    assert.equal(tr.at(tr.horizon + 1).theta, tr.at(tr.horizon).theta);
    assert.ok(Math.abs(tr.at(tr.horizon).theta - sim.theta[Math.round(tr.horizon / sim.dt)]) <= 1e-13 * th0);
    assert.ok(Number.isFinite(tr.at(tr.horizon + 1).omega));
  }
});

// The swing at a time between the track's steps, by my own exact solution sin(θ/2) = k·sn(K − √(g/L)·t, k) with
// k = sin(θ₀/2), which my own RK4 with 2 µs steps matches to 2e-7°: [params, t (s), angle (°), ω (rad/s)].
const BETWEEN = [
  [{}, 0.7835, -4.0532729, -1.1356732],
  [{}, 3.633, -1.6416565, -1.1446678],
  [{ length: 1, startAngle: 60 }, 0.5, 6.8421996, -3.1097053],
  [{ length: 1, startAngle: 60 }, 1.7, 15.1343649, 3.0215069],
  [{ startAngle: 170 }, 2, -64.4957736, -3.7262489],
  [{ startAngle: 170 }, 9.1, -98.4625752, -2.8665818],
  [{ length: 1, startAngle: 170 }, 1.2164, 2.495851, -6.2388554],
  [{ length: 0.5, startAngle: 170, gravity: 1 }, 13.48, 10.8411314, -2.8049672],
  [{ length: 10, startAngle: 170, gravity: 1 }, 10, 71.2778329, -0.5110357],
];

test('between its steps the pendulum track reads the swing at the time asked, not at the nearest step', () => {
  for (const [params, t, angle, omega] of BETWEEN) {
    const p = withDefaults('pendulum', params);
    const st = track(p).at(t);
    const msg = `t = ${t} s, ${JSON.stringify(params)}`;
    assert.equal(st.t, t);
    // 400 RK4 steps a period keep within 1.2e-6 of the swing (from 170°; 6e-9 from 30° or 60°). The nearest step,
    // up to T/800 away, was 0.07° to 2.1° off at these times.
    assert.ok(Math.abs(st.angle - angle) <= 2e-6 * p.startAngle, `angle ${st.angle}° against ${angle}°, ${msg}`);
    assert.ok(Math.abs(st.omega - omega) <= (2e-6 * pendulumSummary(p).maxSpeed) / p.length, `ω ${st.omega} against ${omega} rad/s, ${msg}`);
  }
});

test('at the defaults the pendulum reads 1.182° at 3.59 s, as the experiment tool and the paused page print it', () => {
  // L = 2 m from 30°, g = 9.81: by the exact solution above θ(3.59 s) = 1.1816603° and ω = −1.145515 rad/s. Read at
  // the nearest step, 3.5936 s, it printed 0.9478°.
  const tr = track(withDefaults('pendulum'));
  const st = tr.at(3.59);
  close(st.angle, 1.1816603, 1e-6, 'angle at 3.59 s (°)');
  close(st.omega, -1.145515, 1e-6, 'ω at 3.59 s (rad/s)');
  assert.deepEqual(liveRows('pendulum', st, liveScales('pendulum', tr)), [['Angle', '1.182°'], ['Angular velocity', '-1.146 rad/s'], ['Energy drift', '0 %']]);
});

test('the angular velocity row is signed: the sign is the direction of the swing', () => {
  // Defaults at 0.7909 s, just past the bottom on its way out to the left (clockwise): θ = −4.5342202° and ω = −1.1329556 rad/s
  // by the exact solution above. The row was called 'Angular speed', and a speed cannot be negative.
  const tr = track(withDefaults('pendulum'));
  assert.deepEqual(liveRows('pendulum', tr.at(0.7909), liveScales('pendulum', tr)), [['Angle', '-4.534°'], ['Angular velocity', '-1.133 rad/s'], ['Energy drift', '0 %']]);
});

test('the pendulum bob: the angle in degrees, its place below the pivot, and a velocity along its circle', () => {
  // Defaults, L = 2 m from 30°: the bob starts at rest at x = 2·sin 30° = 1 m, y = −2·cos 30° = −1.732051 m.
  const p = withDefaults('pendulum');
  const start = track(p).at(0);
  close(start.angle, 30, 1e-12, 'angle at the start (°)');
  close(start.x, 1, 1e-12, 'x at the start (m)');
  close(start.y, -1.732051, 1e-6, 'y at the start (m)');
  assert.equal(start.speed, 0);
  for (const params of CASES) {
    const q = withDefaults('pendulum', params);
    const tr = track(q);
    for (let i = 0; i <= 100; i++) {
      const st = tr.at((tr.horizon * i) / 100);
      const msg = `step ${i}, ${JSON.stringify(params)}`;
      close(st.angle, (st.theta * 180) / Math.PI, 1e-12, `angle in degrees, ${msg}`);
      close(Math.hypot(st.x, st.y), q.length, 1e-12, `on the rod's circle, ${msg}`);
      close(st.speed, q.length * Math.abs(st.omega), 1e-12, `speed is L·|ω|, ${msg}`);
      close(Math.hypot(st.vx, st.vy), st.speed, 1e-12, `velocity has the speed, ${msg}`);
      assert.ok(Math.abs(st.x * st.vx + st.y * st.vy) <= 1e-12 * q.length * (st.speed + 1), `velocity is along the circle, ${msg}`);
      // Turning anticlockwise (ω > 0) the bob below the pivot moves right.
      if (Math.abs(st.theta) < 0.1 && Math.abs(st.omega) > 0.1) assert.equal(Math.sign(st.vx), Math.sign(st.omega), `direction, ${msg}`);
      assert.equal(st.weight, q.gravity);
    }
  }
});

test('kinetic + potential energy per kg is the total, and the total stays the start energy (live drift in %)', () => {
  for (const params of CASES) {
    const p = withDefaults('pendulum', params);
    const s = pendulumSummary(p);
    const tr = track(p);
    for (let i = 0; i <= 800; i++) {
      const st = tr.at((tr.horizon * i) / 800);
      const msg = `step ${i}, ${JSON.stringify(params)}`;
      const parts = pendulumEnergyParts(p, st.theta, st.omega);
      assert.equal(st.kinetic, parts.kinetic, `moving, ${msg}`);
      assert.equal(st.potential, parts.potential, `height, ${msg}`);
      close(st.kinetic + st.potential, st.total, 1e-12, `total is the sum, ${msg}`);
      // The real drift over two periods is at most 2.3e-8 (from 170°); one broken RK4 stage makes it far larger.
      close(st.total, s.startEnergy, 1e-7, `total stays the start energy, ${msg}`);
      close(st.drift, (100 * (st.total - s.startEnergy)) / s.startEnergy, 1e-9, `drift in percent, ${msg}`);
    }
    assert.equal(tr.at(0).drift, 0);
  }
});

test('the string tension per kg is g·cos θ + L·ω², which energy makes g·(3·cos θ − 2·cos θ0)', () => {
  // Defaults, g = 9.81 from 30°: at rest at the start T = 9.81·cos 30° = 8.495709 N/kg. A quarter period in the bob
  // passes the bottom, where T = g·(3 − 2·cos 30°) = 12.438582 N/kg.
  const p = withDefaults('pendulum');
  const { period } = pendulumSummary(p);
  close(track(p).at(0).tension, 8.495709211, 1e-9, 'tension at the start (N/kg)');
  close(track(p).at(period / 4).tension, 12.438581578, 1e-8, 'tension at the bottom (N/kg)');
  for (const params of CASES) {
    const q = withDefaults('pendulum', params);
    const cos0 = Math.cos((q.startAngle * Math.PI) / 180);
    const tr = track(q);
    for (let i = 0; i <= 800; i++) {
      const st = tr.at((tr.horizon * i) / 800);
      const msg = `step ${i}, ${JSON.stringify(params)}`;
      close(st.tension, q.gravity * Math.cos(st.theta) + q.length * st.omega ** 2, 1e-12, `T = g·cos θ + L·ω², ${msg}`);
      // The real error is at most 9.3e-8 of g (from 170°).
      assert.ok(Math.abs(st.tension - q.gravity * (3 * Math.cos(st.theta) - 2 * cos0)) <= 5e-7 * q.gravity, `T = g·(3·cos θ − 2·cos θ0), ${msg}`);
    }
  }
});

test('the live angle prints in degrees with the degree sign and no space', () => {
  const rows = Object.fromEntries(liveRows('pendulum', track(withDefaults('pendulum')).at(0)));
  assert.equal(rows.Angle, '30°');
  assert.equal(rows['Angular velocity'], '0 rad/s');
  assert.equal(rows['Energy drift'], '0 %');
});

test('above 90° the notes say it needs a rod, which pushes the bob out near the top', () => {
  const at = (startAngle) => {
    const p = withDefaults('pendulum', { startAngle });
    return notes(p, summary(p));
  };
  assert.equal(at(90).length, 2, 'up to 90° a string would do');
  assert.equal(at(120)[2], 'Above 90° this needs a rod: near the top the rod pushes the bob out (T points away from the pivot), where a string would go slack.');
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('pendulum', params).find((q) => q.id === id);

test('the pendulum lesson answers from the physics at the defaults', () => {
  // L = 2 m, θ0 = 30°, g = 9.81: T = 4·√(2/9.81)·K(sin 15°) = 2.886 s. Twice as long, T grows by √2 to 4.082 s;
  // on the Moon (1.62 m/s²) by √(9.81/1.62) to 7.103 s; from 60° K(sin 30°)/K(sin 15°) = 1.0548, so 3.045 s.
  assert.deepEqual(lesson('pendulum').map((q) => [q.id, q.answer]), [['longer', 'up'], ['moon', 'up'], ['wider', 'up']]);
  assert.match(asked({}, 'longer').explain, /^The period went from 2\.886 s to 4\.082 s, 1\.414 times as long\./);
  assert.match(asked({}, 'moon').explain, /^The period went from 2\.886 s to 7\.103 s\. The Moon pulls with 1\.62 m\/s² instead of 9\.81 m\/s²/);
  assert.match(asked({}, 'wider').explain, /^The period went from 2\.886 s to 3\.045 s, 5\.5% longer\./);
  assert.deepEqual(asked({}, 'longer').changes, [{ key: 'length', from: 2, to: 4 }]);
  assert.deepEqual(asked({}, 'moon').after, { length: 2, startAngle: 30, gravity: 1.62 });
  // Each question in full: what it asks, what to watch, the choices, the right one, the change and the explanation.
  // √2 = 1.414; 3.045/2.886 is 5.48% longer, 5.5% to 2 figures.
  const PERIOD = [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']];
  const about = 'The time for one swing (the period)…';
  assert.deepEqual(
    lesson('pendulum').map((q) => [q.ask, q.about, q.options, q.answer, q.changes, q.explain]),
    [
      ['Make the rod twice as long.', about, PERIOD, 'up', [{ key: 'length', from: 2, to: 4 }], 'The period went from 2.886 s to 4.082 s, 1.414 times as long. The period grows with the square root of the length, and the mass of the bob plays no part.'],
      ['Take it to the Moon, where gravity is 1.62 m/s².', about, PERIOD, 'up', [{ key: 'gravity', from: 9.81, to: 1.62 }], 'The period went from 2.886 s to 7.103 s. The Moon pulls with 1.62 m/s² instead of 9.81 m/s², so the bob is pulled back more gently and each swing takes longer.'],
      ['Let it go from twice the angle.', about, PERIOD, 'up', [{ key: 'startAngle', from: 30, to: 60 }], 'The period went from 2.886 s to 3.045 s, 5.5% longer. On a small swing the pull back grows in step with the angle, so every small swing takes the same time; far out it grows more slowly than the angle, so a wide swing takes longer.'],
    ],
  );
});

test('twice the angle past 90°: the explanation says the pull back even weakens there', () => {
  // L = 2 m, g = 9.81. From 85° to 170°: T = 4·√(2/9.81)·K(sin 42.5°) = 3.285 s and 4·√(2/9.81)·K(sin 85°) = 6.92 s,
  // 110.67% longer, 110% to 2 figures. The pull back g·sin θ is 9.773 m/s² at 85°, 9.81 at 90° and 1.703 at 170°.
  const small = 'On a small swing the pull back grows in step with the angle, so every small swing takes the same time';
  assert.equal(asked({ startAngle: 85 }, 'wider').explain, `The period went from 3.285 s to 6.92 s, 110% longer. ${small}; far out it grows more slowly than the angle, and past 90° it even weakens, so a wide swing takes longer.`);
  // 45° to 90° ends where the pull is strongest: 2.95 s to 3.349 s, 13.5% longer (13%).
  assert.equal(asked({ startAngle: 45 }, 'wider').explain, `The period went from 2.95 s to 3.349 s, 13% longer. ${small}; far out it grows more slowly than the angle, so a wide swing takes longer.`);
  // 45.5° to 91° just passes it: 2.953 s to 3.362 s, 13.85% longer (14%).
  assert.match(asked({ startAngle: 45.5 }, 'wider').explain, /^The period went from 2\.953 s to 3\.362 s, 14% longer\. .*, and past 90° it even weakens, so a wide swing takes longer\.$/);
});

test('the pendulum lesson answers from the physics at another setting, and holds back a change too small to see', () => {
  // L = 0.5 m, θ0 = 45°, g = 1 m/s²: T = 4·√0.5·K(sin 22.5°) = 4.620 s. Doubled, 6.534 s; the Moon's 1.62 m/s² is a
  // stronger pull here, so 4.620/√1.62 = 3.630 s, shorter; from 90° K(sin 45°)/K(sin 22.5°) = 1.135, so 5.244 s.
  const p = { length: 0.5, startAngle: 45, gravity: 1 };
  assert.deepEqual(lesson('pendulum', p).map((q) => [q.id, q.answer]), [['longer', 'up'], ['moon', 'down'], ['wider', 'up']]);
  assert.match(asked(p, 'longer').explain, /^The period went from 4\.62 s to 6\.534 s, 1\.414 times as long\./);
  assert.match(asked(p, 'moon').explain, /^The period went from 4\.62 s to 3\.63 s\. The Moon's 1\.62 m\/s² is a stronger pull than the 1 m\/s² it had/);
  assert.match(asked(p, 'wider').explain, /^The period went from 4\.62 s to 5\.244 s, 13% longer\./);
  // From 10° to 20° the period grows only 0.58% (4.451 s to 4.477 s): no clear answer, so it is not asked.
  assert.equal(asked({ ...p, startAngle: 10 }, 'wider'), undefined);
  // Doubling past the slider's 10 m, or a Moon pendulum taken to the Moon, has nothing to test.
  assert.equal(asked({ length: 6 }, 'longer'), undefined);
  assert.equal(asked({ gravity: 1.62 }, 'moon'), undefined);
});

test('the pendulum cheat sheet works its example from the physics module', () => {
  // Defaults: T = 2.886 s; the small-angle 2π·√(2/9.81) = 2.837 s is 1.7% short. K takes k = sin 15° = 0.258819:
  // by Simpson's rule ∫₀^{π/2} dφ/√(1 − k²·sin²φ) = 1.598142. A calculator that takes m = k² needs 0.0669873; given
  // 0.258819 it returns 1.690559, and T would come out 3.053 s.
  const p = withDefaults('pendulum');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A pendulum 2 m long is let go from 30° where g = 9.81 m/s². How long is one swing?',
    'T = 4·√(L/g)·K(sin(θ₀/2)) = 4 × √(2/9.81) × K(sin 15°) = 2.886 s.',
    'Here K(k) takes k = sin 15° = 0.2588 and gives 1.598. Some calculators take m = k² = 0.06699 instead of k.',
    'The small-angle formula 2π·√(L/g) gives 2.837 s, 1.7% short.',
  ]);
});

test('the pendulum cheat sheet gives each symbol its unit, and the model lists what it leaves out', () => {
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [['θ', 'rad'], ['t', 's'], ['g', 'm/s²'], ['L', 'm'], ['T', 's'], ['θ_0', 'rad'], ['K', '']]);
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'The bob is a point: all its mass sits at one spot at the end of the rod.');
});

test('the pendulum formula sets a thin space before sin and after its ⁡, so "g/L sin θ" does not run together', () => {
  // MathML gives the function application sign (U+2061) no width, so only an mspace parts the words.
  const names = formula.match(/<mi>(sin|cos|tan)<\/mi>/g);
  const spaced = formula.match(/(<mspace width="0\.17em"\/>|<mo>\(<\/mo>)<mi>(sin|cos|tan)<\/mi><mo>⁡<\/mo><mspace width="0\.17em"\/>/g);
  assert.equal(names.length, 2);
  assert.equal(spaced?.length, 2);
});
