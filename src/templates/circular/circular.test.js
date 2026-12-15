import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkParams, lesson, liveRows, resultRows, SPECS, withDefaults } from '../../registry.js';
import { GRAVITY } from '../../core/quantities.js';
import { assumptions, conicalSummary, energy, graphs, refuse, spec, summary, track } from './physics.js';
import { describe as describeScene, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

// Two 3-vectors agree to within rel of `size`.
const same = (a, b, size, rel, msg) => {
  const gap = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  assert.ok(gap <= rel * size, `${msg}: [${a}] vs [${b}] (gap ${gap}, size ${size})`);
};

// The worked cases below: a 5 m string at 60° (g = 10, 2 kg) and the 3-4-5 cone (cos θ = 0.8).
const SIXTY = { length: 5, coneAngle: 60, mass: 2, gravity: 10 };
const ACOS_08 = 36.86989764584402; // acos(0.8) in degrees: sin θ = 0.6, cos θ = 0.8, tan θ = 0.75
const THREE_FOUR_FIVE = { length: 2.5, coneAngle: ACOS_08, mass: 1, gravity: 10 };

// ---- The results ----

test('a 5 m string at 60° under g = 10 with a 2 kg ball', () => {
  const s = conicalSummary(SIXTY);
  close(s.radius, 4.330127019, 1e-9, 'r = 5·sin 60° (m)');
  close(s.coneHeight, 2.5, 1e-12, 'h = 5·cos 60° (m)');
  close(s.angularSpeed, 2, 1e-12, 'ω = √(10 / 2.5) (rad/s)');
  close(s.period, 3.141592654, 1e-9, 'one lap 2π / 2 = π (s)');
  close(s.speed, 8.660254038, 1e-9, 'v = 2 · 4.330127 (m/s)');
  close(s.tension, 40, 1e-12, 'T = 2·10 / cos 60° (N)');
  close(s.weight, 20, 1e-12, 'mg = 2·10 (N)');
  close(s.centripetalForce, 34.64101615, 1e-9, 'F = 20·tan 60° (N)');
  close(s.centripetalAcceleration, 17.32050808, 1e-9, 'a = 10·tan 60° = v²/r = 75 / 4.330127 (m/s²)');
  close(s.smallAnglePeriod, 4.442882938, 1e-9, '2π·√(5 / 10) (s)');
});

test('the 3-4-5 cone: a 2.5 m string with cos θ = 0.8 under g = 10', () => {
  const s = conicalSummary(THREE_FOUR_FIVE);
  close(s.radius, 1.5, 1e-12, 'r = 2.5·0.6 (m)');
  close(s.coneHeight, 2, 1e-12, 'h = 2.5·0.8 (m)');
  close(s.angularSpeed, 2.236067977, 1e-9, 'ω = √(10 / 2) = √5 (rad/s)');
  close(s.period, 2.809925892, 1e-9, '2π / √5 (s)');
  close(s.speed, 3.354101966, 1e-9, 'v = 1.5·√5 (m/s)');
  close(s.tension, 12.5, 1e-12, 'T = 10 / 0.8 (N)');
  close(s.weight, 10, 1e-12, 'mg (N)');
  close(s.centripetalForce, 7.5, 1e-12, 'F = 10·0.75 (N)');
  close(s.centripetalAcceleration, 7.5, 1e-12, 'a = 10·0.75 = v²/r = 11.25 / 1.5 (m/s²)');
  close(s.smallAnglePeriod, 3.141592654, 1e-9, '2π·√(2.5 / 10) = π (s)');
});

test('the forces add up: T·cos θ = mg, T·sin θ = m·v²/r = F, and T² = (mg)² + F²', () => {
  for (const p of [SIXTY, THREE_FOUR_FIVE, withDefaults('circular'), withDefaults('circular', { coneAngle: 70, mass: 20, gravity: 25 })]) {
    const s = conicalSummary(p);
    const cos = s.coneHeight / p.length;
    const sin = s.radius / p.length;
    close(s.tension * cos, s.weight, 1e-12, `T·cos θ = mg, ${JSON.stringify(p)}`);
    close(s.tension * sin, s.centripetalForce, 1e-12, `T·sin θ = F, ${JSON.stringify(p)}`);
    close(s.centripetalForce, (p.mass * s.speed ** 2) / s.radius, 1e-12, `F = m·v²/r, ${JSON.stringify(p)}`);
    close(s.centripetalAcceleration, s.speed ** 2 / s.radius, 1e-12, `a = v²/r, ${JSON.stringify(p)}`);
    close(s.tension ** 2, s.weight ** 2 + s.centripetalForce ** 2, 1e-12, `T² = (mg)² + F², ${JSON.stringify(p)}`);
    close(s.angularSpeed * s.period, 2 * Math.PI, 1e-12, `ω·lap = 2π, ${JSON.stringify(p)}`);
    close(s.radius ** 2 + s.coneHeight ** 2, p.length ** 2, 1e-12, `r² + h² = L², ${JSON.stringify(p)}`);
  }
});

test('as the cone closes the lap tends to the small-angle 2π·√(L/g); at 5° it is π·√(cos 5°)', () => {
  // L = 2.5 m, g = 10: the small-angle lap is 2π·√0.25 = π. At 5° the lap is π·√(cos 5°) = π·0.9980955356 = 3.135609602 s.
  const at5 = conicalSummary({ length: 2.5, coneAngle: 5, mass: 1, gravity: 10 });
  close(at5.period, 3.135609602, 1e-9, 'lap at 5°');
  close(at5.smallAnglePeriod, 3.141592654, 1e-9, 'small-angle lap');
  // At 10⁻⁴ degree, √(cos θ) = 1 − 8·10⁻¹³.
  const tiny = conicalSummary({ length: 2.5, coneAngle: 1e-4, mass: 1, gravity: 10 });
  close(tiny.period, tiny.smallAnglePeriod, 1e-11, 'lap at 10⁻⁴ degree');
  // Straight down (0°) the ball hangs still under its weight: no circle, no speed, no net force.
  const hanging = conicalSummary({ length: 2.5, coneAngle: 0, mass: 1, gravity: 10 });
  assert.equal(hanging.radius, 0);
  assert.equal(hanging.speed, 0);
  assert.equal(hanging.centripetalForce, 0);
  assert.equal(hanging.tension, 10);
  close(hanging.period, Math.PI, 1e-12, 'the lap at 0° is the small-angle lap');
});

test('the mass changes only the forces and the energies, in proportion', () => {
  // 0.1 kg and 20 kg on the defaults' 2 m string at 30°: forces and energies 200 times as big, the motion the same.
  const light = withDefaults('circular', { mass: 0.1 });
  const heavy = withDefaults('circular', { mass: 20 });
  const a = conicalSummary(light);
  const b = conicalSummary(heavy);
  for (const key of ['period', 'smallAnglePeriod', 'angularSpeed', 'speed', 'radius', 'coneHeight', 'centripetalAcceleration']) {
    assert.equal(b[key], a[key], key);
  }
  for (const key of ['tension', 'weight', 'centripetalForce']) close(b[key], 200 * a[key], 1e-12, key);
  const ea = track(light).at(0);
  const eb = track(heavy).at(0);
  for (const key of ['kinetic', 'potential', 'total']) close(eb[key], 200 * ea[key], 1e-12, key);
});

test('the server and the page read the conical-pendulum summary tested here', () => {
  assert.equal(summary, conicalSummary);
  assert.equal(SPECS.circular, spec);
  assert.equal(refuse(withDefaults('circular')), null);
});

test('the summary gives exactly the results and the equation', () => {
  const s = summary(withDefaults('circular'));
  assert.deepEqual(Object.keys(s), [...Object.keys(spec.results), 'equation']);
  assert.equal(s.equation, 'T·cos θ = m·g,   T·sin θ = m·v²/r,   r = L·sin θ,   one lap = 2π·√(L·cos θ / g)');
  assert.equal(spec.rules, undefined, 'no rules: every in-range cone is drawn');
});

test('the results print as the page and the tool show them (defaults: 2 m at 30°, 1 kg, g = 9.81)', () => {
  // h = √3 = 1.732051 m, ω = √(9.81 / 1.732051) = 2.379875 rad/s, lap 2π / ω = 2.640132 s, v = ω·1 m,
  // T = 9.81 / cos 30° = 11.32761 N, F = 9.81·tan 30° = 5.663806 N, small-angle lap 2π·√(2 / 9.81) = 2.837007 s.
  assert.deepEqual(resultRows('circular', summary(withDefaults('circular'))), [
    ['Period (one lap)', '2.64 s'],
    ['Small-angle limit 2π√(L/g)', '2.837 s'],
    ['Angular speed ω', '2.38 rad/s'],
    ['Speed v', '2.38 m/s'],
    ['Circle radius r', '1 m'],
    ['Cone height h (pivot to circle)', '1.732 m'],
    ['String tension T', '11.33 N'],
    ['Weight mg', '9.81 N'],
    ['Net (centripetal) force', '5.664 N'],
    ['Centripetal acceleration', '5.664 m/s²'],
  ]);
});

test('at 45° the net force is the weight, and both print the same (3 m, 2.5 kg, g = 9.81)', () => {
  // r = h = 3 / √2 = 2.121320 m, so F = mg·tan 45° = 2.5·9.81 = 24.525 N and a = g·tan 45° = 9.81 m/s².
  // T = 24.525·√2 = 34.68359 N, ω = √(9.81 / 2.121320) = 2.150460 rad/s, lap 2π / ω = 2.921787 s,
  // v = 2.150460·2.121320 = 4.561815 m/s, small-angle lap 2π·√(3 / 9.81) = 3.474609 s.
  const s = summary({ length: 3, coneAngle: 45, mass: 2.5, gravity: 9.81 });
  assert.equal(s.centripetalForce, s.weight, 'F = mg exactly');
  assert.equal(s.centripetalAcceleration, 9.81, 'a = g exactly');
  assert.deepEqual(resultRows('circular', s), [
    ['Period (one lap)', '2.922 s'],
    ['Small-angle limit 2π√(L/g)', '3.475 s'],
    ['Angular speed ω', '2.15 rad/s'],
    ['Speed v', '4.562 m/s'],
    ['Circle radius r', '2.121 m'],
    ['Cone height h (pivot to circle)', '2.121 m'],
    ['String tension T', '34.68 N'],
    ['Weight mg', '24.53 N'],
    ['Net (centripetal) force', '24.53 N'],
    ['Centripetal acceleration', '9.81 m/s²'],
  ]);
});

test('the notes and the description, for the defaults (2 m at 30°, 1 kg, g = 9.81)', () => {
  // From the rows above: T 11.33 N, mg 9.81 N, F 5.664 N, h 1.732 m, lap 2.64 s, small-angle lap 2.837 s,
  // r = 2·sin 30° = 1 m, v = 2.38 m/s. Kinetic ½·1·2.379875² = 2.831903 J; potential 9.81·(2 − 1.732051) = 2.628582 J.
  const p = withDefaults('circular');
  const s = summary(p);
  assert.deepEqual(notes(p, s, { track: track(p) }), [
    "The string's 11.33 N pull holds up the 9.81 N weight and gives the 5.664 N inward force that turns the ball.",
    'Only h = 1.732 m and g set the lap, 2.64 s whatever the mass: quicker than the 2.837 s of a tiny cone on this string.',
    'With no drag the string pulls across the motion and does no work, so the 2.832 J kinetic and 2.629 J potential stay put.',
  ]);
  assert.equal(
    describeScene(p, s),
    "Side view of a conical pendulum: a 1 kg ball on a 2 m string, going round a horizontal circle of radius 1 m, 1.732 m below the pivot, with the string 30° from the vertical. One lap takes 2.64 s at 2.38 m/s. Arrows show the string's pull T (11.33 N), the weight mg (9.81 N) and their sum F_net (5.664 N), which points at the centre of the circle, and the velocity v. Lifted, the ball goes round in 3D.",
  );
});

// ---- The params ----

test('length, mass and gravity are the shared params, in order', () => {
  assert.deepEqual(Object.keys(spec.params), ['length', 'coneAngle', 'mass', 'gravity']);
  assert.equal(JSON.stringify(spec.params.length), JSON.stringify({ label: 'Length', unit: 'm', def: 2, min: 0.1, max: 10, step: 0.05 }));
  assert.equal(JSON.stringify(spec.params.mass), JSON.stringify({ label: 'Mass', unit: 'kg', def: 1, min: 0.1, max: 20, step: 0.1 }));
  assert.equal(spec.params.gravity, GRAVITY);
});

test('every in-range cone is accepted and nothing else is refused; outside the ranges the message names the param', () => {
  assert.deepEqual(checkParams('circular', {}), []);
  for (const params of [{ coneAngle: 5 }, { coneAngle: 70 }, { length: 0.1 }, { length: 10 }, { mass: 0.1 }, { mass: 20 }, { gravity: 1 }, { gravity: 25 }]) {
    assert.deepEqual(checkParams('circular', params), [], JSON.stringify(params));
  }
  assert.deepEqual(checkParams('circular', { coneAngle: 4.9 }), ['coneAngle must be between 5 and 70']);
  assert.deepEqual(checkParams('circular', { coneAngle: 70.5 }), ['coneAngle must be between 5 and 70']);
  assert.deepEqual(checkParams('circular', { length: 0.05 }), ['length must be between 0.1 and 10']);
  assert.deepEqual(checkParams('circular', { length: 10.05 }), ['length must be between 0.1 and 10']);
  assert.deepEqual(checkParams('circular', { mass: 0 }), ['mass must be between 0.1 and 20']);
  assert.deepEqual(checkParams('circular', { gravity: 25.01 }), ['gravity must be between 1 and 25']);
  for (const coneAngle of [5, 70]) {
    for (const length of [0.1, 10]) {
      assert.equal(refuse(withDefaults('circular', { coneAngle, length, mass: 20, gravity: 1 })), null);
    }
  }
});

// ---- The track the page plays and plots ----

test('the track runs three laps', () => {
  close(track(SIXTY).horizon, 9.424777961, 1e-9, '3·π s at 60°');
  close(track(THREE_FOUR_FIVE).horizon, 8.429777677, 1e-9, '3·2.809925892 s for the 3-4-5 cone');
});

test('the ball at the start, a twelfth, a quarter and half a lap, and at 1¾ laps, on the 60° cone', () => {
  // r = 4.330127019 m, h = 2.5 m, ω = 2 rad/s (lap π s), v = 8.660254038 m/s, T = 40 N, F = 34.64101615 N.
  const tr = track(SIXTY);
  const check = (t, want, msg) => {
    const st = tr.at(t);
    for (const [key, v] of Object.entries(want)) close(st[key], v, 1e-9, `${key} ${msg}`);
  };
  // Start: at x = r, coming out of the page. The string pulls in by T·sin 60° = F and up by T·cos 60° = mg.
  check(0, { azimuth: 0, x: 4.330127019, y: -2.5, z: 0, vx: 0, vz: 8.660254038, speed: 8.660254038, tension: 40, tx: -34.64101615, ty: 20, tz: 0, weight: 20, net: 34.64101615, fx: -34.64101615, fz: 0 }, 'at the start');
  // t = π/12: 30° round. x = r·cos 30° = 3.75, z = r·sin 30° = 2.165063509, v = (−v·sin 30°, v·cos 30°) = (−4.330127019, 7.5),
  // F = −34.64101615·(cos 30°, sin 30°) = (−30, −17.32050808), the string's pull the same across.
  check(Math.PI / 12, { azimuth: 30, x: 3.75, y: -2.5, z: 2.165063509, vx: -4.330127019, vz: 7.5, tx: -30, ty: 20, tz: -17.32050808, fx: -30, fz: -17.32050808 }, 'a twelfth of a lap on');
  // t = π/4: 90° round, at the front (z = r), moving left.
  check(Math.PI / 4, { azimuth: 90, x: 0, z: 4.330127019, vx: -8.660254038, vz: 0, tx: 0, tz: -34.64101615, fx: 0, fz: -34.64101615 }, 'a quarter lap on');
  // t = π/2: 180° round, at x = −r, going into the page.
  check(Math.PI / 2, { azimuth: 180, x: -4.330127019, z: 0, vx: 0, vz: -8.660254038, tx: 34.64101615, fx: 34.64101615, fz: 0 }, 'half a lap on');
  // t = 1.75π: 630° round, which reads 270°: at the back (z = −r), moving right.
  check(1.75 * Math.PI, { azimuth: 270, x: 0, z: -4.330127019, vx: 8.660254038, vz: 0, fz: 34.64101615 }, '1¾ laps on');
});

test('the energies: kinetic ½·m·v² and potential m·g·(L − h) above hanging at rest', () => {
  // 60° cone: ½·2·8.660254² = 75 J and 2·10·(5 − 2.5) = 50 J. 3-4-5 cone: ½·1·3.354102² = 5.625 J and 1·10·0.5 = 5 J.
  const a = track(SIXTY).at(1);
  close(a.kinetic, 75, 1e-12, 'kinetic at 60°');
  close(a.potential, 50, 1e-12, 'potential at 60°');
  close(a.total, 125, 1e-12, 'total at 60°');
  const b = track(THREE_FOUR_FIVE).at(1);
  close(b.kinetic, 5.625, 1e-12, 'kinetic, 3-4-5');
  close(b.potential, 5, 1e-12, 'potential, 3-4-5');
  close(b.total, 10.625, 1e-12, 'total, 3-4-5');
});

test('before the start the track holds the start, and after three laps it holds the end, back at the start', () => {
  for (const p of [SIXTY, THREE_FOUR_FIVE]) {
    const tr = track(p);
    const first = tr.at(0);
    const last = tr.at(tr.horizon);
    const before = tr.at(-1);
    const after = tr.at(tr.horizon + 1);
    assert.equal(before.t, -1);
    assert.equal(after.t, tr.horizon + 1);
    for (const key of Object.keys(first)) {
      if (key === 't') continue;
      assert.equal(before[key], first[key], `${key} before the start`);
      assert.equal(after[key], last[key], `${key} after the end`);
    }
    const r = conicalSummary(p).radius;
    close(last.x, r, 1e-12, 'three laps end at x = r');
    close(last.z, 0, 1e-12, 'three laps end at z = 0');
  }
});

test('the graphs plot x and z against time and the path from above; the energy bar shows kinetic and potential', () => {
  // The 60° cone at t = π/12 = 0.2617993878 s, 30° round: x = 4.330127·cos 30° = 3.75 m, z = 4.330127·sin 30° =
  // 2.165063509 m. Kinetic ½·2·8.660254² = 75 J, potential 2·10·(5 − 2.5) = 50 J.
  const st = track(SIXTY).at(Math.PI / 12);
  const [time, top] = graphs;
  close(st[time.x.key], 0.2617993878, 1e-9, 'time axis');
  assert.deepEqual(time.series.map((se) => st[se.key].toFixed(9)), ['3.750000000', '2.165063509']);
  close(st[top.x.key], 3.75, 1e-9, 'top view, across');
  assert.deepEqual(top.series.map((se) => st[se.key].toFixed(9)), ['2.165063509']);
  assert.deepEqual(energy.stores.map((e) => st[e.key].toFixed(9)), ['75.000000000', '50.000000000']);
  // Their titles, labels, units and pens: z dashed against x, and the top view in metres both ways so the circle is round.
  assert.deepEqual(graphs, [
    {
      title: 'Position against time',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'x, z', unit: 'm' },
      series: [
        { key: 'x', label: 'x (across)', idea: 'position' },
        { key: 'z', label: 'z (out of page)', idea: 'position', dash: true },
      ],
    },
    {
      title: 'The path seen from above',
      x: { key: 'x', label: 'x', unit: 'm' },
      y: { label: 'z', unit: 'm' },
      series: [{ key: 'z', label: 'z', idea: 'position' }],
    },
  ]);
  assert.deepEqual(energy, {
    unit: 'J',
    stores: [
      { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
      { key: 'potential', label: 'potential above rest', idea: 'potential' },
    ],
  });
});

// Defaults, the worked cones, the narrowest and the widest cone, and the corners of the ranges.
const CASES = [
  {},
  SIXTY,
  THREE_FOUR_FIVE,
  { coneAngle: 5 },
  { coneAngle: 70 },
  { length: 0.1, coneAngle: 70, mass: 0.1, gravity: 25 },
  { length: 10, coneAngle: 5, mass: 20, gravity: 1 },
];

test('at every time the ball keeps to its circle at a steady speed, and Newton’s second law holds', () => {
  for (const params of CASES) {
    const p = withDefaults('circular', params);
    const s = conicalSummary(p);
    const tr = track(p);
    const { length: L, mass: m, gravity: g } = p;
    const start = tr.at(0);
    const dt = s.period * 1e-3;
    const pos = (st) => [st.x, st.y, st.z];
    const msg = JSON.stringify(params);
    for (let i = 1; i < 150; i++) {
      const t = (tr.horizon * i) / 150;
      const st = tr.at(t);
      const [a, b] = [tr.at(t - dt), tr.at(t + dt)];
      // On the string, level and on the circle, with the velocity along the circle at the steady speed.
      close(Math.hypot(st.x, st.y, st.z), L, 1e-12, `|position| = L, ${msg}`);
      close(st.y, -s.coneHeight, 1e-12, `y = −h, ${msg}`);
      close(Math.hypot(st.x, st.z), s.radius, 1e-12, `on the circle, ${msg}`);
      close(Math.hypot(st.vx, st.vz), s.speed, 1e-12, `|v|, ${msg}`);
      close(st.speed, s.speed, 1e-12, `speed reading, ${msg}`);
      close((st.x * st.vx + st.z * st.vz) / (s.radius * s.speed), 0, 1e-12, `v across the radius, ${msg}`);
      same([(b.x - a.x) / (2 * dt), (b.y - a.y) / (2 * dt), (b.z - a.z) / (2 * dt)], [st.vx, 0, st.vz], s.speed, 1e-5, `v = d(position)/dt, ${msg}`);
      // The string pulls towards the pivot with the tension; with the weight it makes the net force, which points
      // at the centre of the circle and is m times the acceleration.
      same([st.tx, st.ty, st.tz], pos(st).map((k) => (-s.tension * k) / L), s.tension, 1e-12, `T along the string, ${msg}`);
      close(st.tension, s.tension, 1e-12, `T reading, ${msg}`);
      close(st.weight, m * g, 1e-12, `weight, ${msg}`);
      close(st.net, s.centripetalForce, 1e-12, `net reading, ${msg}`);
      same([st.tx, st.ty - st.weight, st.tz], [st.fx, 0, st.fz], s.tension, 1e-12, `T + mg = F, ${msg}`);
      same([st.fx, 0, st.fz], [(-st.net * st.x) / s.radius, 0, (-st.net * st.z) / s.radius], st.net, 1e-12, `F to the centre, ${msg}`);
      const acc = [0, 1, 2].map((k) => (pos(b)[k] - 2 * pos(st)[k] + pos(a)[k]) / dt ** 2);
      same(acc.map((k) => m * k), [st.fx, 0, st.fz], st.net, 1e-5, `m·a = F, ${msg}`);
      // Energy: ½·m·v² and m·g·(y + L), the same at every time; so is the angular momentum m·(x·vz − z·vx) = m·r·v.
      close(st.kinetic, 0.5 * m * (st.vx ** 2 + st.vz ** 2), 1e-12, `kinetic, ${msg}`);
      close(st.potential, m * g * (st.y + L), 1e-9, `potential, ${msg}`);
      close(st.total, st.kinetic + st.potential, 1e-12, `total, ${msg}`);
      close(st.total, start.total, 1e-12, `energy kept, ${msg}`);
      close(m * (st.x * st.vz - st.z * st.vx), m * s.radius * s.speed, 1e-12, `angular momentum, ${msg}`);
      // The angle round reads 0° to 360°, from x towards z.
      assert.ok(st.azimuth >= 0 && st.azimuth < 360, `azimuth ${st.azimuth}, ${msg}`);
      close(Math.cos((st.azimuth * Math.PI) / 180) * s.radius, st.x, 1e-9, `azimuth matches x, ${msg}`);
      close(Math.sin((st.azimuth * Math.PI) / 180) * s.radius, st.z, 1e-9, `azimuth matches z, ${msg}`);
    }
  }
});

test('over the corners and middles of every range, at every time and past both ends, all values are finite', () => {
  const values = Object.fromEntries(Object.entries(spec.params).map(([k, s]) => [k, [s.min, (s.min + s.max) / 2, s.max]]));
  const plotted = new Set([
    ...Object.keys(spec.live),
    ...graphs.flatMap((gr) => [gr.x.key, ...gr.series.map((se) => se.key)]),
    ...energy.stores.map((e) => e.key),
  ]);
  let combos = 0;
  for (const length of values.length) {
    for (const coneAngle of values.coneAngle) {
      for (const mass of values.mass) {
        for (const gravity of values.gravity) {
          const p = { length, coneAngle, mass, gravity };
          const msg = JSON.stringify(p);
          combos++;
          const s = summary(p);
          for (const key of Object.keys(spec.results)) assert.ok(Number.isFinite(s[key]) && s[key] > 0, `${key} = ${s[key]}, ${msg}`);
          const tr = track(p);
          assert.ok(Number.isFinite(tr.horizon) && tr.horizon > 0, `horizon ${tr.horizon}, ${msg}`);
          for (const t of [-5, -1e-9, 0, tr.horizon / 7, tr.horizon / 3, tr.horizon / 2, tr.horizon, tr.horizon + 1e-9, tr.horizon * 2 + 3]) {
            const st = tr.at(t);
            for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} = ${v} at t = ${t}, ${msg}`);
            for (const key of plotted) assert.equal(typeof st[key], 'number', `${key} at t = ${t}, ${msg}`);
            for (const [, text] of liveRows('circular', st)) assert.ok(!text.includes('—'), `live row ${text}, ${msg}`);
          }
        }
      }
    }
  }
  assert.equal(combos, 81);
});

test('the live rows print as the page shows them, the angle with its degree sign and no space', () => {
  const p = withDefaults('circular');
  const tr = track(p);
  const period = conicalSummary(p).period;
  assert.deepEqual(liveRows('circular', tr.at(0)), [
    ['Angle round the circle', '0°'],
    ['x (across the page)', '1 m'],
    ['z (out of the page)', '0 m'],
    ['Speed', '2.38 m/s'],
  ]);
  // A quarter lap on: x = r·cos 90° prints as 0 and z = r = 1 m.
  assert.deepEqual(liveRows('circular', tr.at(period / 4)), [
    ['Angle round the circle', '90°'],
    ['x (across the page)', '0 m'],
    ['z (out of the page)', '1 m'],
    ['Speed', '2.38 m/s'],
  ]);
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('circular', params).find((q) => q.id === id);

test('the circular-motion lesson answers from the physics at the defaults', () => {
  // 2 m at 30°: a lap is 2π·√(2·cos 30°/9.81) = 2.64 s, and the string pulls 9.81/cos 30° = 11.33 N (22.66 N at
  // 2 kg). At 60°: 2π·√(1/9.81) = 2.006 s, on a circle of 2·sin 60° = 1.732 m at 1.732·√(9.81/1) = 5.425 m/s,
  // against 1 m at 2.38 m/s.
  assert.deepEqual(lesson('circular').map((q) => [q.id, q.answer]), [['heavier', 'same'], ['wider', 'down'], ['longer', 'same']]);
  assert.match(asked({}, 'heavier').explain, /^One lap takes 2\.64 s both times\. The string pulls twice as hard \(22\.66 N instead of 11\.33 N\)/);
  assert.match(asked({}, 'wider').explain, /^One lap took 2\.64 s and now takes 2\.006 s\. .*\(r = 1\.732 m instead of 1 m\).*\(5\.425 m\/s instead of 2\.38 m\/s\)/);
  assert.match(asked({}, 'longer').explain, /^The string pulls with 11\.33 N both times\./);
  // Each question in full: what it asks, what to watch, the choices, the right one, the change and the explanation.
  // A 4 m string at 30° still pulls 9.81/cos 30° = 11.33 N.
  const LAP = [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']];
  assert.deepEqual(
    lesson('circular').map((q) => [q.ask, q.about, q.options, q.answer, q.changes, q.explain]),
    [
      ['Use a ball twice as heavy, at the same angle.', 'The time for one lap…', LAP, 'same', [{ key: 'mass', from: 1, to: 2 }], 'One lap takes 2.64 s both times. The string pulls twice as hard (22.66 N instead of 11.33 N), but it has twice the mass to swing round, so the ball goes round just as fast.'],
      ['Swing it round at twice the angle.', 'The time for one lap…', LAP, 'down', [{ key: 'coneAngle', from: 30, to: 60 }], 'One lap took 2.64 s and now takes 2.006 s. At the wider angle the circle is bigger (r = 1.732 m instead of 1 m), but the string leans over further and pulls inwards much harder, so the ball goes fast enough (5.425 m/s instead of 2.38 m/s) to get round sooner.'],
      ['Use a string twice as long, at the same angle.', 'The pull of the string…', [['up', 'gets stronger'], ['same', 'stays the same'], ['down', 'gets weaker']], 'same', [{ key: 'length', from: 2, to: 4 }], "The string pulls with 11.33 N both times. Straight up, its pull has to hold up the ball's weight, and at the same angle that takes the same pull, T = m·g / cos θ, however long the string is."],
    ],
  );
});

test('the circular-motion lesson answers from the physics at other settings', () => {
  // 0.5 m at 20°, 3 kg, g = 1.62: a lap is 2π·√(0.5·cos 20°/1.62) = 3.384 s; the pull 3·1.62/cos 20° = 5.172 N.
  // At 40°: 3.055 s, r = 0.5·sin 40° = 0.3214 m against 0.171 m, at 0.661 m/s against 0.3175 m/s.
  const p = { length: 0.5, coneAngle: 20, mass: 3, gravity: 1.62 };
  assert.deepEqual(lesson('circular', p).map((q) => [q.id, q.answer]), [['heavier', 'same'], ['wider', 'down'], ['longer', 'same']]);
  assert.match(asked(p, 'heavier').explain, /^One lap takes 3\.384 s both times\. .*\(10\.34 N instead of 5\.172 N\)/);
  assert.match(asked(p, 'wider').explain, /^One lap took 3\.384 s and now takes 3\.055 s\. .*\(r = 0\.3214 m instead of 0\.171 m\).*\(0\.661 m\/s instead of 0\.3175 m\/s\)/);
  assert.match(asked(p, 'longer').explain, /^The string pulls with 5\.172 N both times\./);
  // 5° to 10° shortens the lap by √(cos 10°/cos 5°): 0.57%, too little to call. 40° doubled and 6 m doubled are
  // off the sliders.
  assert.equal(asked({ coneAngle: 5 }, 'wider'), undefined);
  assert.equal(asked({ coneAngle: 40 }, 'wider'), undefined);
  assert.equal(asked({ length: 6 }, 'longer'), undefined);
});

test('the circular-motion cheat sheet works its example from the physics module', () => {
  const p = withDefaults('circular');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A 1 kg ball on a 2 m string goes round in a circle with the string at 30° from straight down, where g = 9.81 m/s². How long is a lap, and how hard does the string pull?',
    "The circle's radius is r = L·sin θ = 1 m.",
    'One lap: t_lap = 2π·√(L·cos θ / g) = 2.64 s, so the ball moves at v = 2πr / t_lap = 2.38 m/s.',
    'The string pulls with T = m·g / cos θ = 11.33 N, more than the 9.81 N weight.',
  ]);
});

test('the circular-motion cheat sheet gives each symbol its unit, and the model lists what it leaves out', () => {
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [['T', 'N'], ['θ', '°'], ['m', 'kg'], ['g', 'm/s²'], ['v', 'm/s'], ['r', 'm'], ['L', 'm'], ['t_lap', 's']]);
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'The ball is a point, and the string has no mass and does not stretch.');
});

test("'heavier' names the factor played when the mass played is a step a little off twice", () => {
  // 5.01 kg asked twice as heavy plays the step 10 kg, 1.996 times. At 30°, T = m·g/cos 30°: 56.75 N and 113.3 N.
  const q = asked({ mass: 5.01 }, 'heavier');
  assert.deepEqual(q.changes, [{ key: 'mass', from: 5.01, to: 10 }]);
  assert.equal(q.explain, 'One lap takes 2.64 s both times. The string pulls 1.996 times as hard (113.3 N instead of 56.75 N), but it has 1.996 times the mass to swing round, so the ball goes round just as fast.');
});
