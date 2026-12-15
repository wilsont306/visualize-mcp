import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lesson, withDefaults } from '../../registry.js';
import { assumptions, collisionAt, collisionSummary, summary, track } from './physics.js';
import { notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

test('collision conserves momentum for any restitution', () => {
  for (const e of [0, 0.25, 0.5, 0.8, 1]) {
    const p = withDefaults('collision', { restitution: e, mass1: 3, mass2: 1.5, velocity1: 4, velocity2: -2 });
    const s = collisionSummary(p);
    close(s.momentumAfter, s.momentumBefore, 1e-12, `momentum with e=${e}`);
    assert.equal(s.collides, true);
  }
});

test('collision conserves kinetic energy when e = 1', () => {
  const p = withDefaults('collision', { restitution: 1, mass1: 2, mass2: 5, velocity1: 6, velocity2: -1 });
  const s = collisionSummary(p);
  close(s.kineticAfter, s.kineticBefore, 1e-12, 'kinetic energy at e=1');
  // Elastic 1D collision: speeds swap in the equal-mass case.
  const equal = collisionSummary(withDefaults('collision', { restitution: 1, mass1: 1, mass2: 1, velocity1: 3, velocity2: 0 }));
  close(equal.finalVelocityA, 0, 1e-12, 'equal masses, A stops');
  close(equal.finalVelocityB, 3, 1e-12, 'equal masses, B takes the speed');
});

test('collision positions meet at the contact time and separate afterwards', () => {
  const p = withDefaults('collision', { restitution: 0.6 });
  const s = collisionSummary(p);
  const at = collisionAt(p, s.contactTime);
  close(at.x1, at.x2, 1e-12, 'bodies touch at contact');
  const later = collisionAt(p, s.contactTime + 1);
  assert.ok(later.x2 - later.x1 > 0, 'bodies separate after contact');
});

test('collision with no contact keeps the starting velocities', () => {
  const p = withDefaults('collision', { velocity1: 1, velocity2: 2 });
  const s = collisionSummary(p);
  assert.equal(s.collides, false);
  assert.equal(s.finalVelocityA, 1);
  assert.equal(s.finalVelocityB, 2);
});

test('collision separation speed is e times the approach speed, for non-unit e', () => {
  // Hand-worked: m1=2, m2=5, v1=4, v2=-1, e=0.3. Approach speed 5, so separation should be 1.5.
  const p = withDefaults('collision', { restitution: 0.3, mass1: 2, mass2: 5, velocity1: 4, velocity2: -1 });
  const s = collisionSummary(p);
  close(s.finalVelocityA, -4.5 / 7, 1e-12, 'u1 = -0.642857');
  close(s.finalVelocityB, 6 / 7, 1e-12, 'u2 = 0.857143');
  close(s.finalVelocityB - s.finalVelocityA, 0.3 * (4 - -1), 1e-12, 'u2 - u1 = e (v1 - v2)');
});

test('perfectly inelastic collision (e = 0) leaves both bodies at the common velocity', () => {
  const p = withDefaults('collision', { restitution: 0, mass1: 2, mass2: 5, velocity1: 4, velocity2: -1 });
  const s = collisionSummary(p);
  close(s.finalVelocityA, 3 / 7, 1e-12, 'common velocity (2*4 - 5)/7');
  close(s.finalVelocityB, 3 / 7, 1e-12, 'both move together');
  close(s.kineticLost, s.kineticBefore - 0.5 * 7 * (3 / 7) ** 2, 1e-12, 'energy lost in the inelastic case');
});

// ---- Values the page and the tool result show, checked against hand-worked literals ----

// Collision defaults, worked by hand: A (2 kg) leaves x = 0 at 3 m/s, B (1 kg) leaves x = 6 m at −1 m/s, e = 0.8.
// They close at 4 m/s over 6 m, so contact is at t = 1.5 s, where both faces are at x = 3·1.5 = 4.5 m.
// u_A = ((2 − 0.8·1)·3 + 1.8·1·(−1)) / 3 = 0.6 m/s and u_B = ((1 − 0.8·2)·(−1) + 1.8·2·3) / 3 = 3.8 m/s.
test('collision contact time, positions and velocities match the hand-worked default case', () => {
  const p = withDefaults('collision');
  close(collisionSummary(p).contactTime, 1.5, 1e-12, 'contact time (s)');
  const expect = [
    // [t, x1, x2, v1, v2]: A from 0 moving right, B from 6 moving left, then both from 4.5 m at u_A and u_B.
    [0, 0, 6, 3, -1],
    [1, 3, 5, 3, -1],
    [1.5, 4.5, 4.5, 0.6, 3.8],
    [2.5, 5.1, 8.3, 0.6, 3.8],
  ];
  for (const [t, x1, x2, v1, v2] of expect) {
    const st = collisionAt(p, t);
    close(st.x1, x1, 1e-12, `x1 at t = ${t}`);
    close(st.x2, x2, 1e-12, `x2 at t = ${t}`);
    close(st.v1, v1, 1e-12, `v1 at t = ${t}`);
    close(st.v2, v2, 1e-12, `v2 at t = ${t}`);
  }
});

test('collision contact time when A catches up with B moving the same way', () => {
  // A at 2 m/s gains 1.5 m/s on B (0.5 m/s) over a 10 m gap: contact at 10 / 1.5 = 6.667 s, at x = 13.33 m.
  const p = withDefaults('collision', { velocity1: 2, velocity2: 0.5, gap: 10 });
  close(collisionSummary(p).contactTime, 20 / 3, 1e-12, 'contact time (s)');
  const at = collisionAt(p, 20 / 3);
  close(at.x1, 40 / 3, 1e-12, 'A at contact');
  close(at.x2, 40 / 3, 1e-12, 'B at contact');
});

test('equal velocities never meet: no contact, no contact time, the gap stays', () => {
  const p = withDefaults('collision', { velocity1: 2, velocity2: 2 });
  const s = collisionSummary(p);
  assert.equal(s.collides, false);
  assert.equal(s.contactTime, null);
  assert.equal(s.finalVelocityA, 2);
  assert.equal(s.finalVelocityB, 2);
  const later = collisionAt(p, 10);
  close(later.x1, 20, 1e-12, 'A after 10 s');
  close(later.x2, 26, 1e-12, 'B after 10 s');
});

test('the live total momentum is m1·v1 + m2·v2, before and after contact', () => {
  const p = withDefaults('collision');
  close(collisionAt(p, 0.5).momentum, 5, 1e-12, 'before contact: 2·3 + 1·(−1)');
  close(collisionAt(p, 3).momentum, 5, 1e-12, 'after contact: 2·0.6 + 1·3.8');
  const apart = withDefaults('collision', { mass1: 3, mass2: 0.5, velocity1: 1, velocity2: 6 });
  close(collisionAt(apart, 2).momentum, 6, 1e-12, 'no contact: 3·1 + 0.5·6');
});

// ---- The track the page plays and plots ----

// The defaults, sticking, elastic, a light block hitting a heavy one, and no contact.
const CASES = [
  {},
  { restitution: 0 },
  { restitution: 1, mass1: 2, mass2: 5, velocity1: 6, velocity2: -1 },
  { restitution: 1, mass1: 0.1, mass2: 100, velocity1: 20, velocity2: -20 },
  { velocity1: 1, velocity2: 2 },
];

test('the server and the page read the collision summary tested here', () => {
  assert.equal(summary, collisionSummary);
});

test('the collision track runs two seconds past contact, or four seconds when the blocks never meet', () => {
  // Defaults: contact at 1.5 s. Catching up: contact at 20/3 s. Both worked above.
  close(track(withDefaults('collision')).horizon, 3.5, 1e-12, 'defaults');
  close(track(withDefaults('collision', { velocity1: 2, velocity2: 0.5, gap: 10 })).horizon, 20 / 3 + 2, 1e-12, 'A catches up with B');
  assert.equal(track(withDefaults('collision', { velocity1: 1, velocity2: 2 })).horizon, 4);
  assert.equal(track(withDefaults('collision', { velocity1: 2, velocity2: 2 })).horizon, 4);
});

test('the collision track gives the motion of collisionAt at every time, as finite numbers', () => {
  for (const params of CASES) {
    const p = withDefaults('collision', params);
    const tr = track(p);
    for (let i = 0; i <= 200; i++) {
      const t = (tr.horizon * i) / 200;
      const st = tr.at(t);
      for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} is ${v} at t = ${t}, ${JSON.stringify(params)}`);
      assert.equal(st.t, t);
      const { x1, x2, v1, v2, momentum } = st;
      assert.deepEqual({ x1, x2, v1, v2, momentum }, collisionAt(p, t));
    }
  }
});

test('the collision energy stores: ½·m·v² in each block, and the impact takes the kinetic energy lost', () => {
  // Defaults, worked above: before contact A (2 kg at 3 m/s) holds 9 J and B (1 kg at −1 m/s) 0.5 J, and nothing
  // is lost. After it A moves at 0.6 m/s (0.36 J) and B at 3.8 m/s (7.22 J), so the impact took 9.5 − 7.58 = 1.92 J.
  const p = withDefaults('collision');
  const before = track(p).at(1);
  close(before.kineticA, 9, 1e-12, 'A before contact (J)');
  close(before.kineticB, 0.5, 1e-12, 'B before contact (J)');
  close(before.lost, 0, 1e-12, 'nothing lost before contact (J)');
  const after = track(p).at(3);
  close(after.kineticA, 0.36, 1e-12, 'A after contact (J)');
  close(after.kineticB, 7.22, 1e-12, 'B after contact (J)');
  close(after.lost, 1.92, 1e-12, 'lost in the impact (J)');
  close(after.lost, collisionSummary(p).kineticLost, 1e-12, 'the summary’s kinetic energy lost');
});

test('kinetic energy of A + B + lost is the kinetic energy before at every time, and nothing is lost before contact', () => {
  for (const params of CASES) {
    const p = withDefaults('collision', params);
    const s = collisionSummary(p);
    const tr = track(p);
    for (let i = 0; i <= 200; i++) {
      const t = (tr.horizon * i) / 200;
      const st = tr.at(t);
      const msg = `t = ${t}, ${JSON.stringify(params)}`;
      close(st.kineticA + st.kineticB + st.lost, s.kineticBefore, 1e-12, `energy shared out, ${msg}`);
      // Zero before contact, so the tolerance is a share of the energy there is, not of the value.
      const lost = !s.collides || t < s.contactTime ? 0 : s.kineticLost;
      assert.ok(Math.abs(st.lost - lost) <= 1e-12 * s.kineticBefore, `energy lost ${st.lost}, not ${lost}, ${msg}`);
    }
  }
});

test('after a long approach the run goes on for 30% of it, so the motion after contact is seen', () => {
  // 20 m closing at 0.1 m/s: contact at 200 s, then 0.3·200 = 60 s more.
  const slow = withDefaults('collision', { gap: 20, velocity1: 0.1, velocity2: 0 });
  close(summary(slow).contactTime, 200, 1e-12, 'contact');
  close(track(slow).horizon, 260, 1e-12, 'horizon');
});

test('when B is no slower than A the note gives their velocities and says they never meet', () => {
  const p = withDefaults('collision', { velocity1: 1, velocity2: 2 });
  assert.deepEqual(notes(p, summary(p)), ["B's velocity (2 m/s) is no less than A's (1 m/s), so the gap never shrinks and they never meet."]);
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('collision', params).find((q) => q.id === id);

test('the collision lesson answers from the physics at the defaults', () => {
  // 2 kg at 3 m/s meets 1 kg at −1 m/s, e = 0.8: v′A = (1.2·3 + 1.8·(−1))/3 = 0.6 m/s, v′B = 3.8 m/s; kinetic energy
  // 9.5 J before and 0.36 + 7.22 = 7.58 J after, so 1.92 J lost. e = 1 loses none; e = 0 leaves both at 5/3 m/s,
  // losing 9.5 − 25/6 = 5.333 J. With B at 10 kg: v′A = ((2 − 8)·3 − 18)/12 = −3 m/s.
  assert.deepEqual(lesson('collision').map((q) => [q.id, q.answer]), [['elastic', 'down'], ['sticky', 'same'], ['heavierB', 'down']]);
  assert.match(asked({}, 'elastic').explain, /^The energy lost went from 1\.92 J to 0 J\./);
  assert.match(asked({}, 'sticky').explain, /^It is 5 kg·m\/s after the crash both times, just as before it\. Sticking loses more kinetic energy \(5\.333 J instead of 1\.92 J\)/);
  assert.match(asked({}, 'heavierB').explain, /^A moved off at 0\.6 m\/s with B at 1 kg, and moves off at -3 m\/s with B at 10 kg/);
  // Each question in full: what it asks, what it changes (e from 0.8 to 1 and to 0, B from 1 kg to ten times that),
  // the options and the explanation. Sticking loses ½·μ·(v_A − v_B)² = ½·(2/3)·4² = 5.333 J, μ = 2·1/3 kg; at e = 0.8
  // the crash loses 5.333·(1 − 0.64) = 1.92 J. A moved right into B, so B pushes back on it.
  const MORE = [['up', 'goes up'], ['same', 'stays the same'], ['down', 'goes down']];
  assert.deepEqual(lesson('collision').map(({ id, ask, about, options, changes }) => ({ id, ask, about, options, changes })), [
    { id: 'elastic', ask: 'Make the crash perfectly bouncy (e = 1).', about: 'The kinetic energy lost in the crash…', options: MORE, changes: [{ key: 'restitution', from: 0.8, to: 1 }] },
    { id: 'sticky', ask: 'Make them stick together (e = 0).', about: 'The total momentum after the crash…', options: MORE, changes: [{ key: 'restitution', from: 0.8, to: 0 }] },
    { id: 'heavierB', ask: 'Make block B ten times as heavy.', about: 'After the crash, block A…', options: [['up', 'moves right'], ['same', 'stops dead'], ['down', 'moves left']], changes: [{ key: 'mass2', from: 1, to: 10 }] },
  ]);
  assert.equal(asked({}, 'elastic').explain, 'The energy lost went from 1.92 J to 0 J. With e = 1 the blocks spring apart just as fast as they came together, so no kinetic energy turns into heat, sound or dents.');
  assert.equal(asked({}, 'sticky').explain, 'It is 5 kg·m/s after the crash both times, just as before it. Sticking loses more kinetic energy (5.333 J instead of 1.92 J), but each block pushes the other just as hard as it is pushed back, so the total momentum cannot change.');
  assert.equal(asked({}, 'heavierB').explain, 'A moved off at 0.6 m/s with B at 1 kg, and moves off at -3 m/s with B at 10 kg (+ is to the right). The heavier B is, the less its own velocity changes, so the harder it pushes back on A, towards the left.');
});

test('sticking: the energy each crash loses is worked from the closing speed, and the two are compared only when they print apart', () => {
  const pushes = 'block pushes the other just as hard as it is pushed back, so the total momentum cannot change.';
  // Defaults at e = 0.01: ½·(2/3)·4² = 5.3333 J stuck against 5.3333·(1 − 0.0001) = 5.3328 J, both 5.333 J. 1 kg at
  // 4 m/s on 1 kg at rest: ½·(1/2)·4² = 4 J against 3.9996 J, both 4 J. "5.333 J instead of 5.333 J" says nothing.
  assert.equal(asked({ restitution: 0.01 }, 'sticky').explain, `It is 5 kg·m/s after the crash both times, just as before it. Each ${pushes}`);
  assert.equal(asked({ mass1: 1, mass2: 1, velocity1: 4, velocity2: 0, restitution: 0.01 }, 'sticky').explain, `It is 4 kg·m/s after the crash both times, just as before it. Each ${pushes}`);
  // A slow crash between fast blocks: 2 kg at −13.1 m/s and 61.8 kg at −13.2 m/s close at 0.1 m/s. μ = 2·61.8/63.8 =
  // 1.937304 kg: ½·1.937304·0.1² = 0.009687 J stuck and ×(1 − 0.64) = 0.003487 J at e = 0.8, not 0 J, though the
  // kinetic energy is about 5556 J. Momentum 2·(−13.1) + 61.8·(−13.2) = −841.96 kg·m/s.
  const slow = { mass1: 2, mass2: 61.8, velocity1: -13.1, velocity2: -13.2, restitution: 0.8, gap: 7.3 };
  assert.equal(asked(slow, 'sticky').answer, 'same');
  assert.equal(asked(slow, 'sticky').explain, `It is -842 kg·m/s after the crash both times, just as before it. Sticking loses more kinetic energy (0.009687 J instead of 0.003487 J), but each ${pushes}`);
  // 2 kg at −18.5 m/s and 98.4 kg at −18.7 m/s: μ = 196.8/100.4 = 1.960159 kg, ½·μ·0.2² = 0.0392 J and 0.01411 J.
  assert.match(asked({ mass1: 2, mass2: 98.4, velocity1: -18.5, velocity2: -18.7 }, 'sticky').explain, /\(0\.0392 J instead of 0\.01411 J\)/);
  // No total momentum: 0.3 kg at 0.7 m/s and 0.7 kg at −0.3 m/s carry 0.21 kg·m/s each way, so it stays 0, not "up".
  // μ = 0.21 kg closing at 1 m/s: ½·0.21 = 0.105 J stuck, ×(1 − 0.09) = 0.09555 J at e = 0.3.
  const still = { mass1: 0.3, mass2: 0.7, velocity1: 0.7, velocity2: -0.3, restitution: 0.3 };
  assert.equal(asked(still, 'sticky').answer, 'same');
  assert.equal(asked(still, 'sticky').explain, `It is 0 kg·m/s after the crash both times, just as before it. Sticking loses more kinetic energy (0.105 J instead of 0.09555 J), but each ${pushes}`);
});

test('a heavier B pushes A back only when A was moving right into it; otherwise it pushes A along to the left', () => {
  // B at −5 m/s catches A at −1 m/s from behind: v′A = (1.2·(−1) + 1.8·(−5))/3 = −3.4 m/s with B at 1 kg, and
  // ((2 − 8)·(−1) + 18·(−5))/12 = −7 m/s with B at 10 kg. B's own velocity changes by 4.8 m/s, then by only 1.2 m/s.
  assert.equal(
    asked({ velocity1: -1, velocity2: -5 }, 'heavierB').explain,
    'A moved off at -3.4 m/s with B at 1 kg, and moves off at -7 m/s with B at 10 kg (+ is to the right). The heavier B is, the less its own velocity changes, so the harder it pushes A along towards the left.',
  );
  // A at rest: v′A = 1.8·(−5)/3 = −3 m/s, then 18·(−5)/12 = −7.5 m/s.
  assert.match(asked({ velocity1: 0, velocity2: -5 }, 'heavierB').explain, /^A moved off at -3 m\/s with B at 1 kg, and moves off at -7\.5 m\/s with B at 10 kg .* pushes A along towards the left\.$/);
});

test('the collision lesson answers from the physics at other settings', () => {
  // 1 kg at 4 m/s into 3 kg at rest, e = 0.5: v′A = (1 − 1.5)·4/4 = −0.5 m/s, v′B = 1.5 m/s, 8 − 3.5 = 4.5 J lost.
  // Stuck, both go 1 m/s and 6 J is lost. With B at 30 kg: v′A = (1 − 15)·4/31 = −1.806 m/s.
  const p = { mass1: 1, mass2: 3, velocity1: 4, velocity2: 0, restitution: 0.5 };
  assert.deepEqual(lesson('collision', p).map((q) => [q.id, q.answer]), [['elastic', 'down'], ['sticky', 'same'], ['heavierB', 'down']]);
  assert.match(asked(p, 'elastic').explain, /^The energy lost went from 4\.5 J to 0 J\./);
  assert.match(asked(p, 'sticky').explain, /^It is 4 kg·m\/s .*\(6 J instead of 4\.5 J\)/);
  assert.match(asked(p, 'heavierB').explain, /^A moved off at -0\.5 m\/s with B at 3 kg, and moves off at -1\.806 m\/s with B at 30 kg/);
  // 10 kg at 3 m/s into 1 kg at rest still goes right: (10 − 0.8)·3/11 = 2.509 m/s. With e = 0.2 and B at 10 kg,
  // 2 kg A gives B all its momentum: (2 − 0.2·10)·3/12 = 0.
  assert.equal(asked({ mass1: 10, mass2: 0.1, velocity2: 0 }, 'heavierB').answer, 'up');
  assert.match(asked({ mass1: 10, mass2: 0.1, velocity2: 0 }, 'heavierB').explain, /moves off at 2\.509 m\/s with B at 1 kg/);
  assert.equal(asked({ velocity2: 0, restitution: 0.2 }, 'heavierB').answer, 'same');
  // There e = 1 saves only 0.1604 J of 45 J, but the loss itself still falls from ½·(1/10.1)·(1 − 0.64)·3² = 0.1604 J to 0.
  assert.equal(asked({ mass1: 10, mass2: 0.1, velocity2: 0 }, 'elastic').answer, 'down');
  assert.match(asked({ mass1: 10, mass2: 0.1, velocity2: 0 }, 'elastic').explain, /^The energy lost went from 0\.1604 J to 0 J\./);
  // Blocks that never meet pose no question.
  assert.deepEqual(lesson('collision', { velocity1: -1 }), []);
});

test('e = 1 makes the energy lost go down, however small the loss beside the kinetic energy', () => {
  // 0.1 kg at 20 m/s catches 100 kg at 19.9 m/s, e = 0.99: μ = 0.1·100/100.1 = 0.0999 kg, so the crash loses
  // ½·0.0999·(1 − 0.9801)·0.1² = 9.94e-6 J of the ½·0.1·20² + ½·100·19.9² = 19,820.5 J. With e = 1 it loses none.
  const q = asked({ mass1: 0.1, mass2: 100, velocity1: 20, velocity2: 19.9, restitution: 0.99 }, 'elastic');
  assert.equal(q.answer, 'down');
  assert.equal(q.explain, 'The energy lost went from 9.94e-6 J to 0 J. With e = 1 the blocks spring apart just as fast as they came together, so no kinetic energy turns into heat, sound or dents.');
  // ½·0.075·(1 − 0.998001)·0.002² = 3.0e-10 J prints as 0, and "from 0 J to 0 J" could not show it go down.
  assert.equal(asked({ mass1: 0.15, mass2: 0.15, velocity1: 0.001, velocity2: -0.001, restitution: 0.999 }, 'elastic'), undefined);
});

test('the collision cheat sheet works its example from the physics module', () => {
  const p = withDefaults('collision');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'Block A (2 kg) moves at 3 m/s towards block B (1 kg), which moves at -1 m/s, and e = 0.8. How fast does each move after the crash?',
    'Momentum before: m_A·v_A + m_B·v_B = 5 kg·m/s, and the crash cannot change it.',
    'They part at e·(v_A − v_B) = 0.8 × 4 = 3.2 m/s.',
    'So v′_A = 0.6 m/s and v′_B = 3.8 m/s, and 1.92 J of the 9.5 J of kinetic energy is lost.',
  ]);
});

test('the collision cheat sheet gives each symbol its unit, and the model says what it leaves out', () => {
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [['m_A', 'kg'], ['m_B', 'kg'], ['v_A', 'm/s'], ['v_B', 'm/s'], ['v′_A', 'm/s'], ['v′_B', 'm/s'], ['e', '']]);
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'No friction and no air drag: between crashes each block keeps its speed.');
});

test('two velocities that print the same are written once, and a loss too small to print is not called 0 J', () => {
  // e = 0, A 0.1 kg at 20 m/s behind B at 19.9 m/s: A leaves at (0.1·20 + m_B·19.9)/(0.1 + m_B), 19.905 m/s with
  // B at 2 kg and 19.9005 m/s with B at 20 kg, both 19.9 to 4 figures.
  assert.equal(
    asked({ mass1: 0.1, mass2: 2, velocity1: 20, velocity2: 19.9, restitution: 0 }, 'heavierB').explain,
    'A moves off at about 19.9 m/s either way, with B at 2 kg or at 20 kg (+ is to the right). The heavier B is, the less its own velocity changes, so the harder it pushes back on A, towards the left.',
  );
  // e = 0.999 loses ½·0.075·(1 − 0.998001)·0.002² = 3.0e-10 J, under the 1e-9 that prints as 0, so no "instead of 0 J".
  assert.equal(
    asked({ mass1: 0.15, mass2: 0.15, velocity1: 0.001, velocity2: -0.001, restitution: 0.999 }, 'sticky').explain,
    'It is 0 kg·m/s after the crash both times, just as before it. Each block pushes the other just as hard as it is pushed back, so the total momentum cannot change.',
  );
  // μ = 0.2 kg and a 0.1 m/s closing speed: 0.001 J stuck, 0.0009996 J bounced. They print as 0.001 and 1.00e-3, one number.
  assert.equal(
    asked({ mass1: 0.6, mass2: 0.3, velocity1: 3, velocity2: 2.9, restitution: 0.02 }, 'sticky').explain,
    'It is 2.67 kg·m/s after the crash both times, just as before it. Each block pushes the other just as hard as it is pushed back, so the total momentum cannot change.',
  );
  // A moves off at 0.0010001 m/s, then 0.00100005 m/s with B ten times as heavy: 1.00e-3 and 0.001, one number.
  assert.match(asked({ mass1: 0.1, mass2: 0.1, velocity1: 0.0010006, velocity2: 0.0009996, restitution: 0 }, 'heavierB').explain, /^A moves off at about 1\.00e-3 m\/s either way, /);
});

test('a share in percent rounds a tie up, as the numbers beside it do', () => {
  // e = 0.1 loses ½·0.5·(1 − 0.01)·2² = 0.99 J of 2 J, 49.5%, which works out as 49.49999… on a computer.
  const p = withDefaults('collision', { mass1: 1, mass2: 1, velocity1: 2, velocity2: 0, restitution: 0.1 });
  assert.equal(notes(p, summary(p), { track: track(p) })[1], '0.99 J of 2 J (50%) goes into heat, sound and dents.');
});
