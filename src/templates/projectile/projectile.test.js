import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkParams, lesson, withDefaults } from '../../registry.js';
import { assumptions, projectileAt, projectileSummary, summary, track } from './physics.js';
import { build, formula, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

test('projectile range equals v^2 sin(2 theta) / g', () => {
  for (const [speed, launchAngle, gravity] of [[20, 30, 9.81], [30, 60, 9.81], [15, 45, 1.62], [50, 15, 24]]) {
    const p = withDefaults('projectile', { speed, launchAngle, gravity });
    const s = projectileSummary(p);
    const closed = (speed * speed * Math.sin((2 * launchAngle * Math.PI) / 180)) / gravity;
    close(s.range, closed, 1e-12, `range for v=${speed}, theta=${launchAngle}`);
    // The trajectory agrees: height is zero at landing and horizontal distance equals the range.
    const landing = projectileAt(p, s.flightTime);
    close(landing.y, 0, 1e-9, 'lands at zero height');
    close(landing.x, closed, 1e-9, 'lands at the closed-form range');
  }
});

test('projectile max height is v^2 sin^2(theta) / (2g) and flight time is 2 v sin(theta) / g', () => {
  // Literal values, worked by hand: v=20, theta=30, g=9.81 gives vy0=10, H=100/19.62, T=20/9.81.
  const a = withDefaults('projectile', { speed: 20, launchAngle: 30, gravity: 9.81 });
  const s = projectileSummary(a);
  close(s.maxHeight, 5.0968, 1e-4, 'max height, v=20 theta=30');
  close(s.flightTime, 2.0387, 1e-4, 'flight time, v=20 theta=30');
  // Second case with a different angle, so a wrong sin(theta) power or missing factor shows up.
  const b = withDefaults('projectile', { speed: 30, launchAngle: 60, gravity: 9.81 });
  close(projectileSummary(b).maxHeight, 34.4037, 1e-4, 'max height, v=30 theta=60');
  // The apex is reached at half the flight time.
  close(projectileAt(a, s.flightTime / 2).vy, 0, 1e-12, 'vertical speed is zero at the apex');
});

test('a projectile stays where it landed: x stays at the range and y at 0', () => {
  // v = 20 m/s at 30°, g = 9.81, from the ground: T = 2·10/9.81 = 2.038736 s, range = 20·cos 30°·T = 35.31194 m.
  const p = withDefaults('projectile', { speed: 20, launchAngle: 30, gravity: 9.81 });
  for (const t of [2.6, 10]) {
    const st = projectileAt(p, t);
    close(st.x, 35.31194, 1e-6, `x at t = ${t} s`);
    assert.ok(Math.abs(st.y) < 1e-9, `y at t = ${t} s is ${st.y}`);
    assert.equal(st.landed, true);
  }
});

test('from height 0 the projectile results are the ground-launch formulas', () => {
  // v = 20 m/s at 30°, g = 9.81: T = 2·v·sin θ/g = 2.038736 s, max height (v·sin θ)²/(2g) = 5.096840 m,
  // range v²·sin 2θ/g = 35.31194 m.
  const s = projectileSummary(withDefaults('projectile', { speed: 20, launchAngle: 30, height: 0, gravity: 9.81 }));
  close(s.flightTime, 2.038736, 1e-6, 'flight time (s)');
  close(s.maxHeight, 5.096840, 1e-6, 'max height (m)');
  close(s.range, 35.31194, 1e-6, 'range (m)');
});

test('a horizontal launch off a cliff: T = √(2h/g), range v·T, max height h', () => {
  // v = 20 m/s at 0° from h = 45 m, g = 10: T = √(2·45/10) = 3 s, range 60 m, max height 45 m.
  const p = withDefaults('projectile', { speed: 20, launchAngle: 0, height: 45, gravity: 10 });
  const s = projectileSummary(p);
  close(s.flightTime, 3, 1e-12, 'flight time (s)');
  close(s.range, 60, 1e-12, 'range (m)');
  close(s.maxHeight, 45, 1e-12, 'max height (m)');
  // One second in: 20 m out, 5 m down, falling at 10 m/s.
  const st = projectileAt(p, 1);
  close(st.x, 20, 1e-12, 'x at 1 s');
  close(st.y, 40, 1e-12, 'y at 1 s');
  close(st.vy, -10, 1e-12, 'vy at 1 s');
  const end = projectileAt(p, 5);
  close(end.x, 60, 1e-12, 'x after landing');
  assert.ok(Math.abs(end.y) < 1e-9, `y after landing is ${end.y}`);
  close(end.vy, -30, 1e-12, 'vy at landing');
});

test('an angled launch from a height: T = (vy0 + √(vy0² + 2gh)) / g', () => {
  // v = 20 m/s at 30° from 15 m, g = 10: vy0 = 10, T = (10 + √(100 + 300)) / 10 = 3 s,
  // range = 20·cos 30°·3 = 51.96152 m, max height = 15 + 10²/(2·10) = 20 m.
  const s = projectileSummary(withDefaults('projectile', { speed: 20, launchAngle: 30, height: 15, gravity: 10 }));
  close(s.flightTime, 3, 1e-12, 'flight time (s)');
  close(s.range, 51.96152, 1e-6, 'range (m)');
  close(s.maxHeight, 20, 1e-12, 'max height (m)');
});

test('a launch straight up at 90°: no sideways motion, T = 2v/g from the ground, or from a height', () => {
  // v = 20 m/s, g = 10, from the ground: T = 4 s, max height 20 m, and it is 20 m up after 2 s.
  const up = withDefaults('projectile', { speed: 20, launchAngle: 90, gravity: 10 });
  const s = projectileSummary(up);
  close(s.flightTime, 4, 1e-12, 'flight time (s)');
  close(s.maxHeight, 20, 1e-12, 'max height (m)');
  assert.ok(Math.abs(s.range) < 1e-9, `range is ${s.range}`);
  close(projectileAt(up, 2).y, 20, 1e-12, 'height at the top');
  // v = 10 m/s from 15 m: T = (10 + √(100 + 300)) / 10 = 3 s and max height 15 + 5 = 20 m.
  const raised = projectileSummary(withDefaults('projectile', { speed: 10, launchAngle: 90, height: 15, gravity: 10 }));
  close(raised.flightTime, 3, 1e-12, 'flight time from 15 m (s)');
  close(raised.maxHeight, 20, 1e-12, 'max height from 15 m (m)');
});

test('a flat launch from the ground is refused; flat from a height and straight up are accepted', () => {
  const flat = checkParams('projectile', { launchAngle: 0 });
  assert.equal(flat.length, 1);
  assert.match(flat[0], /never leaves the ground\. Raise launchAngle or height\.$/);
  assert.deepEqual(checkParams('projectile', { launchAngle: 0, height: 0.5 }), []);
  assert.deepEqual(checkParams('projectile', { launchAngle: 90 }), []);
  assert.deepEqual(checkParams('projectile', { launchAngle: 90.5 }), ['launchAngle must be between 0 and 90']);
  assert.deepEqual(checkParams('projectile', { height: -0.5 }), ['height must be between 0 and 100']);
});

// ---- The track the page plays and plots ----

// The defaults, the cliff and the angled launch from a height worked above, straight up, and a long low throw.
const CASES = [
  {},
  { speed: 20, launchAngle: 0, height: 45, gravity: 10 },
  { speed: 20, launchAngle: 30, height: 15, gravity: 10 },
  { speed: 20, launchAngle: 90, gravity: 10 },
  { speed: 100, launchAngle: 0.5, height: 0, gravity: 1 },
];

test('the server and the page read the projectile summary tested here', () => {
  assert.equal(summary, projectileSummary);
});

test('the projectile track runs one second past landing', () => {
  // From the ground, v = 20 m/s at 30°, g = 9.81: T = 2.038736 s. Off the 45 m cliff: T = 3 s. Both worked above.
  close(track(withDefaults('projectile', { speed: 20, launchAngle: 30, gravity: 9.81 })).horizon, 3.038736, 1e-6, 'from the ground');
  close(track(withDefaults('projectile', { speed: 20, launchAngle: 0, height: 45, gravity: 10 })).horizon, 4, 1e-12, 'off the cliff');
});

test('the projectile track gives the motion of projectileAt at every time, as finite numbers', () => {
  for (const params of CASES) {
    const p = withDefaults('projectile', params);
    const tr = track(p);
    for (let i = 0; i <= 200; i++) {
      const t = (tr.horizon * i) / 200;
      const st = tr.at(t);
      for (const [key, v] of Object.entries(st)) {
        if (key !== 'landed') assert.ok(Number.isFinite(v), `${key} is ${v} at t = ${t}, ${JSON.stringify(params)}`);
      }
      assert.equal(st.t, t);
      const { x, y, vx, vy, landed } = st;
      assert.deepEqual({ x, y, vx, vy, landed }, projectileAt(p, t));
    }
  }
});

test('projectile energy per kg: ½·v² moving and g·y of height above the landing ground, and gravity g per kg', () => {
  // v = 20 m/s at 30° from 15 m, g = 10. At the start: ½·20² = 200 J/kg moving and 10·15 = 150 J/kg of height.
  // At the top, 1 s in: 20 m up (200 J/kg), moving at 20·cos 30° = 17.32 m/s (150 J/kg). It lands at 3 s, at
  // √700 = 26.46 m/s, so half a second later it rests on the ground: speed 0, and the 350 J/kg it touched down with
  // has gone into the ground.
  const p = withDefaults('projectile', { speed: 20, launchAngle: 30, height: 15, gravity: 10 });
  const expect = [
    // [t, speed, kinetic, potential, impact]
    [0, 20, 200, 150, 0],
    [1, 17.32051, 150, 200, 0],
    [3.5, 0, 0, 0, 350],
  ];
  for (const [t, speed, kinetic, potential, impact] of expect) {
    const st = track(p).at(t);
    close(st.speed, speed, 1e-6, `speed at t = ${t} s`);
    close(st.kinetic, kinetic, 1e-12, `moving at t = ${t} s`);
    close(st.potential, potential, 1e-12, `height at t = ${t} s`);
    close(st.impact, impact, 1e-12, `into the ground by t = ${t} s`);
    close(st.total, 350, 1e-12, `total at t = ${t} s`);
    assert.equal(st.weight, 10, `gravity per kg at t = ${t} s`);
  }
});

test('kinetic + potential + what went into the ground is the total, and stays ½·v² + g·h at every time', () => {
  for (const params of CASES) {
    const p = withDefaults('projectile', params);
    const start = 0.5 * p.speed ** 2 + p.gravity * p.height;
    const tr = track(p);
    for (let i = 0; i <= 200; i++) {
      const t = (tr.horizon * i) / 200;
      const st = tr.at(t);
      const msg = `t = ${t}, ${JSON.stringify(params)}`;
      close(st.kinetic + st.potential + st.impact, st.total, 1e-12, `total is the sum, ${msg}`);
      close(st.total, start, 1e-12, `total stays ½·v² + g·h, ${msg}`);
    }
  }
});

test('the notes say it stops when it lands, its energy going into the ground', () => {
  // Thrown flat at 10 m/s from 5 m with g = 10: it falls for √(2·5/10) = 1 s, lands 10 m out and hits with
  // ½·(10² + 2·10·5) = 100 J/kg.
  const p = { speed: 10, launchAngle: 0, height: 5, gravity: 10 };
  assert.deepEqual(notes(p, summary(p), { track: track(p) }), [
    'The sideways speed stays 10 m/s all the way; gravity only changes the upward part.',
    'From 5 m up it stays in the air 1 s and lands 10 m out.',
    'When it lands it stops: the 100 J/kg it hits with goes into the ground as heat and sound.',
  ]);
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('projectile', params).find((q) => q.id === id);

test('the projectile lesson answers from the physics at the defaults', () => {
  // 20 m/s at 45° from the ground: range v²/g = 400/9.81 = 40.77 m in 2·20·sin 45°/9.81 = 2.883 s. At 60°:
  // 400·sin 120°/9.81 = 35.31 m in 3.531 s, sideways at 20·cos 60° = 10 m/s. At 40 m/s: 1600/9.81 = 163.1 m,
  // 4 times as far, in 5.766 s. At 30 m/s: up 2·21.21/9.81 = 4.325 s.
  assert.deepEqual(lesson('projectile').map((q) => [q.id, q.answer]), [['aim', 'down'], ['faster', 'up'], ['airtime', 'up']]);
  assert.match(asked({}, 'aim').explain, /^The range went from 40\.77 m to 35\.31 m\. .*\(3\.531 s instead of 2\.883 s\).*\(10 m\/s instead of 14\.14 m\/s\)\. Here the slower sideways speed wins/);
  assert.match(asked({}, 'faster').explain, /^The range went from 40\.77 m to 163\.1 m, 4 times as far\..* 5\.766 s instead of 2\.883 s\.$/);
  assert.match(asked({}, 'airtime').explain, /^It stayed up 2\.883 s and now stays up 4\.325 s\..* from 14\.14 m\/s to 21\.21 m\/s\.$/);
  // Each question in full: what it asks, what to watch, the choices, the right one, the change and the explanation.
  // Sideways 20·cos 45° = 14.14 m/s, and 20·cos 60° = 10 m/s; the 40 m/s range is exactly 4 times the 20 m/s one.
  const RANGE = 'The range (how far away it lands)…';
  assert.deepEqual(
    lesson('projectile').map((q) => [q.ask, q.about, q.options, q.answer, q.changes, q.explain]),
    [
      ['Aim it 15° higher.', RANGE, [['up', 'goes up'], ['same', 'stays the same'], ['down', 'goes down']], 'down', [{ key: 'launchAngle', from: 45, to: 60 }], 'The range went from 40.77 m to 35.31 m. Aiming higher keeps it up longer (3.531 s instead of 2.883 s) but sends it sideways more slowly (10 m/s instead of 14.14 m/s). Here the slower sideways speed wins, so it lands closer.'],
      ['Launch it twice as fast.', RANGE, [['up', 'more than doubles'], ['same', 'doubles'], ['down', 'less than doubles']], 'up', [{ key: 'speed', from: 20, to: 40 }], 'The range went from 40.77 m to 163.1 m, 4 times as far. Twice as fast, it moves sideways twice as fast, and it also stays up longer, 5.766 s instead of 2.883 s.'],
      ['Launch it 10 m/s faster.', 'The time it spends in the air…', [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']], 'up', [{ key: 'speed', from: 20, to: 30 }], 'It stayed up 2.883 s and now stays up 4.325 s. Only the upward part of the launch speed, v·sin θ, works against gravity, and it went from 14.14 m/s to 21.21 m/s.'],
    ],
  );
});

test('launched straight up it lands where it started at any speed, so "twice as fast" has no range to compare', () => {
  // At 90° there is no sideways speed: the range is 0 m at 20 m/s and at 40 m/s, from the ground or from 10 m up. The
  // question said "0 m to 0 m, 4 times as far". Aiming 15° higher is off the slider; 10 m/s faster still asks, as
  // 2·20/9.81 = 4.077 s goes to 2·30/9.81 = 6.116 s.
  assert.deepEqual(lesson('projectile', { speed: 20, launchAngle: 90 }).map((q) => q.id), ['airtime']);
  assert.equal(asked({ speed: 20, launchAngle: 90, height: 10 }, 'faster'), undefined);
  assert.match(asked({ speed: 20, launchAngle: 90 }, 'airtime').explain, /^It stayed up 4\.077 s and now stays up 6\.116 s\./);
  // Half a degree off vertical it goes sideways: 400·sin 179°/9.81 = 0.7116 m, and 4 times that at 40 m/s, 2.846 m.
  assert.match(asked({ speed: 20, launchAngle: 89.5 }, 'faster').explain, /^The range went from 0\.7116 m to 2\.846 m, 4 times as far\./);
});

test('the projectile lesson answers from the physics at other settings', () => {
  // Flat off a 20 m cliff at 15 m/s: it falls for √(2·20/9.81) = 2.019 s and lands 30.29 m out. Aimed 15° up it is
  // up (3.882 + √(3.882² + 392.4))/9.81 = 2.453 s at 14.49 m/s sideways: 35.55 m. Twice as fast: exactly 60.58 m.
  const p = { speed: 15, launchAngle: 0, height: 20 };
  assert.deepEqual(lesson('projectile', p).map((q) => [q.id, q.answer]), [['aim', 'up'], ['faster', 'same'], ['airtime', 'same']]);
  assert.match(asked(p, 'aim').explain, /^The range went from 30\.29 m to 35\.55 m\. .*\(2\.453 s instead of 2\.019 s\).*\(14\.49 m\/s instead of 15 m\/s\)\. Here the extra time wins/);
  assert.match(asked(p, 'faster').explain, /^The range went from 30\.29 m to 60\.58 m, 2 times as far\..* just as long, 2\.019 s/);
  assert.match(asked(p, 'airtime').explain, /^It stays up 2\.019 s both times\./);
  // 37.5° and 52.5° from flat ground go equally far: 400·sin 75°/9.81 = 39.39 m.
  assert.equal(asked({ launchAngle: 37.5 }, 'aim').answer, 'same');
  assert.match(asked({ launchAngle: 37.5 }, 'aim').explain, /^The range stays 39\.39 m\..*either side of 45°/);
  // 37° to 52°: 400·sin 74°/9.81 = 39.2 m against 400·sin 104°/9.81 = 39.57 m, under 1% apart: no clear answer.
  assert.equal(asked({ launchAngle: 37 }, 'aim'), undefined);
  // Twice 60 m/s and 15° past 80° are off the sliders.
  assert.equal(asked({ speed: 60 }, 'faster'), undefined);
  assert.equal(asked({ launchAngle: 80 }, 'aim'), undefined);
});

test('the projectile cheat sheet works its example from the physics module', () => {
  const p = withDefaults('projectile');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A ball is launched at 20 m/s, 45° above the horizontal, from the ground, where g = 9.81 m/s². How far away does it land?',
    'Sideways speed v·cos θ = 14.14 m/s; upward speed v·sin θ = 14.14 m/s.',
    'It lands when y = 0: t = (v·sin θ + √((v·sin θ)² + 2gh)) / g = 2.883 s.',
    'Range: x = v·cos θ·t = 14.14 m/s × 2.883 s = 40.77 m.',
  ]);
});

test('the projectile cheat sheet gives each symbol its unit, and the model lists what it leaves out', () => {
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [['x', 'm'], ['y', 'm'], ['v', 'm/s'], ['θ', '°'], ['t', 's'], ['h', 'm'], ['g', 'm/s²']]);
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'No air drag: nothing slows the ball, so its sideways speed stays the same all the way.');
});

test('the projectile formula sets a thin space before cos and sin and after their ⁡, so "v cos θ t" does not run together', () => {
  // MathML gives the function application sign (U+2061) no width, so only an mspace parts the words.
  const names = formula.match(/<mi>(sin|cos|tan)<\/mi>/g);
  const spaced = formula.match(/<mi>v<\/mi><mspace width="0\.17em"\/><mi>(sin|cos)<\/mi><mo>⁡<\/mo><mspace width="0\.17em"\/><mi>θ<\/mi><mspace width="0\.17em"\/><mi>t<\/mi>/g);
  assert.equal(names.length, 2);
  assert.equal(spaced?.length, 2);
});

// A drawing kit that draws nothing: every call gives it back, and each arrow keeps the vector it was last set to.
function stubKit() {
  const arrows = {};
  const kit = new Proxy(() => {}, {
    get: (_, key) => (key === 'arrow' ? ({ label }) => (arrows[label] = { set: (...v) => (arrows[label].last = v) }) : kit),
    apply: () => kit,
  });
  return { kit, arrows };
}

test('once the ball has landed its weight arrow stays, pointing down, balanced by the ground’s push N; only the velocity arrow goes', () => {
  // Defaults: it lands 400/9.81 = 40.77472 m out at 2.883 s; the review saw no mg at 2.912 s, three quarters of the
  // 3.883 s run. The figure is as wide as the range, more than the 10.19 m high point, so mg is drawn
  // 0.1 × 40.77472 = 4.077472 m long, in flight and at rest on the ground.
  const p = withDefaults('projectile');
  const run = { track: track(p), summary: summary(p) };
  const { kit, arrows } = stubKit();
  const scene = build(kit, p, run);
  for (const t of [1, 2.912]) {
    scene.update(run.track.at(t));
    const [, , wx, wy] = arrows.mg.last;
    assert.equal(wx, 0, `mg is upright at t = ${t} s`);
    close(wy, -4.077472, 1e-6, `mg at t = ${t} s`);
    // In flight nothing but gravity acts; at rest the ground pushes up just as hard as the weight pulls down.
    assert.deepEqual(arrows.N.last.slice(2), t < 2.883 ? [0, 0] : [0, -wy], `N at t = ${t} s`);
  }
  const [x, y] = arrows.mg.last;
  close(x, 40.77472, 1e-6, 'on the landed ball, 40.77 m out');
  assert.ok(Math.abs(y) < 1e-9, `on the ground, y = ${y}`);
  assert.deepEqual(arrows.v.last.slice(2), [0, 0], 'at rest it has no velocity arrow');
});

test("'faster' names the factor played when the speed played is a step a little off twice", () => {
  // 30.1 m/s asked twice as fast plays the step 60 m/s, 60/30.1 = 1.993 times. At 45°, R = v²/g: 30.1²/9.81 = 92.36 m
  // and 60²/9.81 = 367 m; T = 2v·sin 45°/g: 4.339 s and 8.65 s.
  const q = asked({ speed: 30.1 }, 'faster');
  assert.deepEqual(q.changes, [{ key: 'speed', from: 30.1, to: 60 }]);
  assert.equal(q.explain, 'The range went from 92.36 m to 367 m, 3.973 times as far. 1.993 times as fast, it moves sideways 1.993 times as fast, and it also stays up longer, 8.65 s instead of 4.339 s.');
});
