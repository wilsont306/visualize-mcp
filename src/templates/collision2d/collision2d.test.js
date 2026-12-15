import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkParams, lesson, liveRows, resultRows, withDefaults } from '../../registry.js';
import { assumptions, ballRadii, collision2dAt, collision2dSetup, collision2dSummary, energy, graphs, refuse, spec, summary, track } from './physics.js';
import { describe, figureLabels, formula, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};
const at = (params) => withDefaults('collision2d', params);
// Equal masses, e = 1, sin φ = 0.6 so cos φ = 0.8: the 3-4-5 case worked through below.
const EQUAL = { mass1: 1, mass2: 1, velocity1: 5, restitution: 1, impactParameter: 0.6 };

test('collision2d defaults: the headline results worked by hand', () => {
  // m_A = 2, m_B = 1, u = 3, e = 0.8, sin φ = 0.5, cos φ = √0.75 = 0.8660254.
  // J = (1 + e)·m_A·m_B·u·cos φ/(m_A + m_B) = 1.8·2·1·3·0.8660254/3 = 3.6·0.8660254 = 3.1176915 N·s.
  // v_A′ = u·(1, 0) − (J/m_A)·n with n = (cos φ, −sin φ): (3 − 1.8·0.75, 1.8·0.8660254·0.5) = (1.65, 0.7794229).
  // v_B′ = (J/m_B)·n = (3.6·0.75, −3.6·0.8660254·0.5) = (2.7, −1.5588457).
  const s = collision2dSummary(at({}));
  close(s.impulse, 3.1176915, 1e-7, 'J');
  close(s.speedA, 1.8248288, 1e-7, '|v_A′| = √(1.65² + 0.6075) = √3.33');
  close(s.speedB, 3.1176915, 1e-7, '|v_B′| = √(2.7² + 2.43) = √9.72');
  close(s.angleA, 25.284996, 1e-7, 'θA = atan(0.7794229/1.65)');
  close(s.angleB, 30, 1e-12, 'θB = φ = asin 0.5: B goes off along the line of centres');
  close(s.angleBetween, 55.284996, 1e-7, 'θA + θB');
  close(s.momentumBefore, 6, 1e-12, 'm_A·u = 2·3');
  close(s.momentumAfterX, 6, 1e-12, '2·1.65 + 1·2.7');
  close(s.momentumAfterY, 0, 1e-12, '2·0.7794229 − 1·1.5588457');
  close(s.kineticBefore, 9, 1e-12, '½·2·3²');
  close(s.kineticAfter, 8.19, 1e-12, '½·2·3.33 + ½·1·9.72 = 3.33 + 4.86');
  close(s.kineticLost, 0.81, 1e-12, '9 − 8.19');
  assert.equal(summary, collision2dSummary);
});

test('collision2d equal masses with e = 1 leave at right angles (3-4-5 case)', () => {
  // J = 2·1·1·5·0.8/2 = 4. v_A′ = (5 − 4·0.8, 4·0.6) = (1.8, 2.4), speed 3; v_B′ = (3.2, −2.4), speed 4.
  const s = collision2dSummary(at(EQUAL));
  close(s.impulse, 4, 1e-12, 'J');
  close(s.speedA, 3, 1e-12, 'speed of A');
  close(s.speedB, 4, 1e-12, 'speed of B');
  close(s.angleA, 53.130102, 1e-7, 'θA = atan(2.4/1.8)');
  close(s.angleB, 36.869898, 1e-7, 'θB = atan(2.4/3.2)');
  close(s.angleBetween, 90, 1e-12, 'θA + θB');
  close(s.kineticLost, 0, 1e-12, 'elastic: ½·1·25 = ½·9 + ½·16');
});

test('collision2d paths part at 90° whenever m_A = e·m_B, and not otherwise', () => {
  // m_A = 0.5, m_B = 1, e = 0.5, cos φ = 0.8, u = 5: J = 1.5·0.5·1·5·0.8/1.5 = 2.
  // v_A′ = (5 − 4·0.8, 4·0.6) = (1.8, 2.4); v_B′ = (1.6, −1.2): 1.8·1.6 − 2.4·1.2 = 0.
  const s = collision2dSummary(at({ mass1: 0.5, mass2: 1, velocity1: 5, restitution: 0.5, impactParameter: 0.6 }));
  close(s.speedA, 3, 1e-12, 'speed of A');
  close(s.speedB, 2, 1e-12, 'speed of B = J/m_B');
  close(s.angleBetween, 90, 1e-12, 'right angle');
  // v_A′·v_B′ has the sign of m_A − e·m_B: heavier A (or bouncier) keeps the paths closer than 90°.
  for (const [mass1, mass2, restitution, impactParameter] of [[3, 4, 0.75, 0.3], [6, 10, 0.6, 0.8], [1, 2, 0.5, 0.45]]) {
    close(collision2dSummary(at({ mass1, mass2, restitution, impactParameter })).angleBetween, 90, 1e-9, `m_A = e·m_B: ${mass1}, ${mass2}`);
  }
  assert.ok(collision2dSummary(at({ mass1: 3, mass2: 4, restitution: 0.5, impactParameter: 0.3 })).angleBetween < 90);
  assert.ok(collision2dSummary(at({ mass1: 1, mass2: 4, restitution: 0.5, impactParameter: 0.3 })).angleBetween > 90);
});

test('collision2d head-on is the one-dimensional collision', () => {
  // b = 0: v_A′ = (m_A − e·m_B)·u/(m_A + m_B) = 1.2·3/3 = 1.2; v_B′ = (1 + e)·m_A·u/(m_A + m_B) = 1.8·2·3/3 = 3.6.
  const p = at({ impactParameter: 0 });
  const c = collision2dSetup(p);
  close(c.vA[0], 1.2, 1e-12, 'v_A′');
  close(c.vB[0], 3.6, 1e-12, 'v_B′');
  close(c.vA[1], 0, 1e-12, 'no sideways part for A');
  close(c.vB[1], 0, 1e-12, 'no sideways part for B');
  const s = collision2dSummary(p);
  assert.equal(s.angleA, 0);
  assert.equal(s.angleB, 0);
  close(s.kineticLost, 1.08, 1e-12, '9 − (½·2·1.44 + ½·1·12.96)');
  // A light ball bounces straight back: (0.1 − 100)·3/100.1 = −2.994006.
  const back = collision2dSummary(at({ mass1: 0.1, mass2: 100, restitution: 1, impactParameter: 0 }));
  close(back.speedA, 2.994006, 1e-7, 'speed back');
  assert.equal(back.angleA, 180);
  // B creeps off straight ahead, but it does move: (1 + e)·m_A·u/(m_A + m_B) = 2·0.1·3/100.1 = 0.6/100.1.
  close(back.speedB, 0.005994006, 1e-7, 'speed of B');
  assert.equal(back.angleB, 0);
  assert.equal(back.angleBetween, 180);
});

test('collision2d a slow B still has a direction (it is not called at rest)', () => {
  // m_A = 0.1, m_B = 100, u = 3, e = 0, sin φ = 0.99: cos φ = √(1 − 0.9801) = √0.0199 = 0.14106736.
  // J = μ·u·cos φ with μ = 0.1·100/100.1 = 0.0999000999: J = 0.2997003·0.14106736 = 0.04227793 N·s.
  // B moves at J/m_B = 0.0004227793 m/s (1.4e-4 of u) along n, at θB = φ = asin 0.99 = 81.890386°.
  const s = collision2dSummary(at({ mass1: 0.1, mass2: 100, restitution: 0, impactParameter: 0.99 }));
  close(s.impulse, 0.04227793, 1e-6, 'J');
  close(s.speedB, 0.0004227793, 1e-6, 'speed of B');
  close(s.angleB, 81.890386, 1e-7, 'θB');
  assert.ok(s.angleBetween > 81.890386, 'angle between: θB plus A’s small turn');
});

test('collision2d A stops dead head-on when m_A = e·m_B, and B carries all the momentum', () => {
  // m_A = 0.8, m_B = 1, e = 0.8, u = 3: v_A′ = (0.8 − 0.8)·3/1.8 = 0; v_B′ = 1.8·0.8·3/1.8 = 2.4.
  const s = collision2dSummary(at({ mass1: 0.8, mass2: 1, restitution: 0.8, impactParameter: 0 }));
  assert.equal(s.angleA, null);
  assert.equal(s.angleBetween, null);
  close(s.speedA, 0, 1e-12, 'A at rest');
  close(s.speedB, 2.4, 1e-12, 'v_B′');
  close(s.momentumAfterX, 2.4, 1e-12, 'm_A·u = 0.8·3');
});

test('collision2d a graze (impactParameter 1) pushes nothing', () => {
  const s = collision2dSummary(at({ impactParameter: 1 }));
  close(s.impulse, 0, 1e-12, 'cos φ = 0, so J = 0');
  close(s.speedA, 3, 1e-12, 'A keeps its speed');
  assert.equal(s.angleA, 0);
  assert.equal(s.angleB, null);
  assert.equal(s.angleBetween, null);
  close(s.kineticLost, 0, 1e-12, 'nothing lost');
});

test('collision2d with e = 0 the balls leave together along the line of centres, and lose ½·μ·(u·cos φ)²', () => {
  // m_A = m_B = 1, u = 5, cos φ = 0.8: J = 1·1·1·5·0.8/2 = 2. v_A′ = (5 − 1.6, 1.2) = (3.4, 1.2); v_B′ = (1.6, −1.2).
  const p = at({ ...EQUAL, restitution: 0 });
  const c = collision2dSetup(p);
  close(c.vA[0], 3.4, 1e-12, 'v_A′ x');
  close(c.vA[1], 1.2, 1e-12, 'v_A′ y');
  close(c.vA[0] * c.n[0] + c.vA[1] * c.n[1], 2, 1e-12, 'A along n: 3.4·0.8 − 1.2·0.6');
  close(c.vB[0] * c.n[0] + c.vB[1] * c.n[1], 2, 1e-12, 'B along n: 1.6·0.8 + 1.2·0.6');
  // ½·μ·(u·cos φ)²·(1 − e²) = ½·0.5·4²·1 = 4 J of 12.5 J.
  close(collision2dSummary(p).kineticLost, 4, 1e-12, 'kinetic energy lost');
});

test('collision2d mirrored: A from the right gives the same angles and mirrored velocities', () => {
  const right = collision2dSetup(at({}));
  const left = collision2dSetup(at({ velocity1: -3 }));
  close(left.vA[0], -1.65, 1e-12, 'v_A′ x mirrored');
  close(left.vA[1], 0.7794229, 1e-7, 'v_A′ y kept: A still turns up the page');
  close(left.vB[0], -2.7, 1e-12, 'v_B′ x mirrored');
  close(left.vB[1], right.vB[1], 1e-12, 'v_B′ y kept');
  close(left.contactA[0], 0.155339, 1e-6, 'A touches B from the right: R·cos φ');
  const s = collision2dSummary(at({ velocity1: -3 }));
  close(s.angleA, 25.284996, 1e-7, 'θA');
  close(s.angleB, 30, 1e-12, 'θB');
  close(s.momentumBefore, -6, 1e-12, '2·(−3)');
  close(s.momentumAfterX, -6, 1e-12, 'x momentum kept');
  // The 3-4-5 case from the right (velocity1 = −5): n = (−0.8, −0.6), so A touches B with its centre at (0.16, 0.12)
  // and starts 2.5·0.2 = 0.5 m further right, at x = 0.66. v_A′ = (−5 + 4·0.8, 4·0.6) = (−1.8, 2.4); v_B′ = 4·n = (−3.2, −2.4).
  const p = at({ ...EQUAL, velocity1: -5 });
  close(collision2dAt(p, 0).xA, 0.66, 1e-12, 'A starts right of B: 0.16 + 0.5');
  close(collision2dAt(p, 0).yA, 0.12, 1e-12, 'on its line, b above B');
  close(collision2dAt(p, 0.05).xA, 0.41, 1e-12, '0.66 − 5·0.05');
  close(collision2dAt(p, 0.1).xA, 0.16, 1e-12, 'at contact, 0.1 s');
  const after = collision2dAt(p, 0.15);
  close(after.xA, 0.07, 1e-9, '0.16 − 1.8·0.05');
  close(after.yA, 0.24, 1e-9, '0.12 + 2.4·0.05');
  close(after.xB, -0.16, 1e-9, '−3.2·0.05');
  close(after.yB, -0.12, 1e-9, '−2.4·0.05');
});

test('collision2d 8 kg on 1 kg: sizes, b, positions and every graph and energy key, by hand', () => {
  // r_A = 0.1, r_B = 0.1·∛(1/8) = 0.05, R = 0.15. sin φ = 0.6, cos φ = 0.8, so b = 0.6·0.15 = 0.09 (not 0.6·2·r_B = 0.06).
  // A touches B with its centre at (−0.15·0.8, 0.09) = (−0.12, 0.09); it starts 2.5·0.15 = 0.375 m further left, at
  // x = −0.495, and gets there after 0.375/5 = 0.075 s. The run lasts 0.15 s.
  // J = 1.8·8·1·5·0.8/9 = 6.4 N·s. v_A′ = (5 − 0.8·0.8, 0.8·0.6) = (4.36, 0.48); v_B′ = 6.4·(0.8, −0.6) = (5.12, −3.84).
  const p = at({ mass1: 8, mass2: 1, velocity1: 5, restitution: 0.8, impactParameter: 0.6 });
  const c = collision2dSetup(p);
  close(c.rA, 0.1, 1e-12, 'r_A');
  close(c.rB, 0.05, 1e-12, 'r_B');
  close(c.b, 0.09, 1e-12, 'b');
  close(c.startA[0], -0.495, 1e-12, 'A starts at −0.12 − 0.375');
  close(c.contactTime, 0.075, 1e-12, 'contact time');
  close(c.horizon, 0.15, 1e-12, 'horizon');
  const closeAll = (got, want, msg) => {
    for (const [key, value] of Object.entries(want)) close(got[key], value, 1e-9, `${msg}: ${key}`);
  };
  const tr = track(p);
  // At 0.05 s only A moves: x = −0.495 + 5·0.05 = −0.245, p = 8·5 = 40 kg·m/s, kinetic ½·8·5² = 100 J.
  closeAll(tr.at(0.05), { t: 0.05, xA: -0.245, yA: 0.09, xB: 0, yB: 0, pAx: 40, pAy: 0, pBx: 0, pBy: 0, speedA: 5, speedB: 0, momentumX: 40, momentumY: 0, kineticA: 100, kineticB: 0, lost: 0 }, 'before');
  // At 0.1 s, 0.025 s after the impact: A at (−0.12 + 4.36·0.025, 0.09 + 0.48·0.025) = (−0.011, 0.102),
  // B at (5.12·0.025, −3.84·0.025) = (0.128, −0.096). Momenta 8·4.36 = 34.88, 8·0.48 = 3.84, 5.12 and −3.84.
  // |v_A′| = √(4.36² + 0.48²) = √19.24 = 4.38634244, |v_B′| = √(5.12² + 3.84²) = √40.96 = 6.4.
  // Kinetic ½·8·19.24 = 76.96 J and ½·1·40.96 = 20.48 J; lost 100 − 97.44 = 2.56 J = ½·(8/9)·(5·0.8)²·(1 − 0.64).
  closeAll(tr.at(0.1), { t: 0.1, xA: -0.011, yA: 0.102, xB: 0.128, yB: -0.096, pAx: 34.88, pAy: 3.84, pBx: 5.12, pBy: -3.84, speedA: 4.38634244, speedB: 6.4, momentumX: 40, momentumY: 0, kineticA: 76.96, kineticB: 20.48, lost: 2.56 }, 'after');
  // At the end, 0.075 s after: A at (−0.12 + 4.36·0.075, 0.09 + 0.48·0.075) = (0.207, 0.126), B at (0.384, −0.288).
  closeAll(tr.at(0.15), { t: 0.15, xA: 0.207, yA: 0.126, xB: 0.384, yB: -0.288 }, 'end');
  const s = collision2dSummary(p);
  // θA = atan(0.48/4.36) = 6.28249209°, θB = φ = atan(0.6/0.8) = 36.86989765°, together 43.15238973°.
  closeAll(s, { speedA: 4.38634244, speedB: 6.4, angleA: 6.28249209, angleB: 36.86989765, angleBetween: 43.15238973, impulse: 6.4, momentumBefore: 40, momentumAfterX: 40, momentumAfterY: 0, kineticBefore: 100, kineticAfter: 97.44, kineticLost: 2.56 }, 'summary');
  assert.equal(c.spread, -1, "8 > 0.8·1: A's mass is more than e times B's");
  assert.deepEqual(liveRows('collision2d', tr.at(0.1)), [
    ['Speed A', '4.386 m/s'],
    ['Speed B', '6.4 m/s'],
    ['Total momentum, x', '40 kg·m/s'],
    ['Total momentum, y', '0 kg·m/s'],
  ]);
});

test('collision2d ball sizes: one density, the lighter never under 0.4 of the heavier', () => {
  assert.deepEqual(ballRadii({ mass1: 1, mass2: 1 }), { rA: 0.1, rB: 0.1 });
  close(ballRadii({ mass1: 8, mass2: 1 }).rB, 0.05, 1e-12, '0.1·∛(1/8)');
  close(ballRadii({ mass1: 1, mass2: 27 }).rA, 0.04, 1e-12, '0.1·∛(1/27) = 0.0333, held at 0.04');
  close(ballRadii({ mass1: 15, mass2: 1 }).rB, 0.040548, 1e-5, '0.1·∛(1/15), just above the floor');
  close(ballRadii({ mass1: 15.625, mass2: 1 }).rB, 0.04, 1e-12, '0.1·∛0.064 = 0.04, on the floor');
  close(ballRadii({ mass1: 16, mass2: 1 }).rB, 0.04, 1e-12, 'below the floor');
  // Defaults: r_A = 0.1, r_B = 0.1·∛0.5 = 0.07937005, so r_A + r_B = 0.17937005 m.
  close(collision2dSetup(at({})).R, 0.17937005, 1e-7, 'r_A + r_B');
});

test('collision2d timing and positions: the 3-4-5 case at chosen times', () => {
  // R = 0.2, u = 5: contact after 2.5·0.2/5 = 0.1 s, run 0.2 s. A touches B with its centre at (−0.2·0.8, 0.2·0.6).
  const p = at(EQUAL);
  const c = collision2dSetup(p);
  close(c.contactTime, 0.1, 1e-12, 'contact time');
  close(c.horizon, 0.2, 1e-12, 'horizon');
  close(track(p).horizon, 0.2, 1e-12, 'track horizon');
  close(c.b, 0.12, 1e-12, 'b = 0.6·0.2');
  const start = collision2dAt(p, 0);
  close(start.xA, -0.66, 1e-12, 'A starts 0.5 m behind the contact: −0.16 − 0.5');
  close(start.yA, 0.12, 1e-12, 'on the line b above B');
  const half = collision2dAt(p, 0.05);
  close(half.xA, -0.41, 1e-12, '−0.66 + 5·0.05');
  close(half.yA, 0.12, 1e-12, 'still on its line');
  assert.equal(half.xB, 0);
  assert.equal(half.speedB, 0);
  // At the contact time the push has happened.
  const touch = collision2dAt(p, 0.1);
  close(touch.xA, -0.16, 1e-12, 'x at contact');
  close(touch.vAx, 1.8, 1e-12, 'v_A′ x from contact on');
  close(touch.vBy, -2.4, 1e-12, 'v_B′ y from contact on');
  const after = collision2dAt(p, 0.15);
  close(after.xA, -0.07, 1e-9, '−0.16 + 1.8·0.05');
  close(after.yA, 0.24, 1e-9, '0.12 + 2.4·0.05');
  close(after.xB, 0.16, 1e-9, '3.2·0.05');
  close(after.yB, -0.12, 1e-9, '−2.4·0.05');
  close(after.pAy, 2.4, 1e-12, 'A carries +2.4 kg·m/s up the page');
  close(after.pBy, -2.4, 1e-12, 'B carries −2.4 kg·m/s down it');
  const end = collision2dAt(p, 0.2);
  close(end.xA, 0.02, 1e-9, '−0.16 + 1.8·0.1');
  close(end.yA, 0.36, 1e-9, '0.12 + 2.4·0.1');
  close(end.xB, 0.32, 1e-9, '3.2·0.1');
  // Held at the ends outside the run.
  assert.deepEqual(collision2dAt(p, -1), collision2dAt(p, 0));
  assert.deepEqual(collision2dAt(p, 5), collision2dAt(p, 0.2));
  // Defaults: contact after 2.5·0.17937005/3 = 0.1494750 s.
  const d = collision2dSetup(at({}));
  close(d.contactTime, 0.1494750, 1e-6, 'default contact time');
  close(d.horizon, 0.2989501, 1e-6, 'default horizon');
});

test('collision2d the balls touch at the contact and never overlap', () => {
  for (const mass1 of [0.1, 2, 100]) {
    for (const mass2 of [0.1, 1, 100]) {
      for (const restitution of [0, 0.6, 1]) {
        for (const impactParameter of [0, 0.3, 0.9]) {
          for (const velocity1 of [-7, 3]) {
            const p = at({ mass1, mass2, restitution, impactParameter, velocity1 });
            const c = collision2dSetup(p);
            const gap = (t) => {
              const st = collision2dAt(p, t);
              return Math.hypot(st.xA - st.xB, st.yA - st.yB);
            };
            close(gap(c.contactTime), c.R, 1e-9, 'touching at contact');
            for (let i = 0; i <= 40; i++) assert.ok(gap((c.horizon * i) / 40) >= c.R * (1 - 1e-9), `overlap at step ${i}`);
          }
        }
      }
    }
  }
});

test('collision2d momentum is kept in both directions all the way through, on a grid', () => {
  for (const mass1 of [0.1, 2, 100]) {
    for (const mass2 of [0.1, 1, 100]) {
      for (const restitution of [0, 0.5, 1]) {
        for (const impactParameter of [0, 0.4, 0.95]) {
          for (const velocity1 of [-20, 0.1, 6]) {
            const p = at({ mass1, mass2, restitution, impactParameter, velocity1 });
            const tr = track(p);
            for (const f of [0, 0.25, 0.5, 0.75, 1]) {
              const st = tr.at(f * tr.horizon);
              close(st.momentumX, mass1 * velocity1, 1e-9, 'x momentum');
              close(st.momentumY, 0, 1e-9, 'y momentum');
              close(st.pAx + st.pBx, mass1 * velocity1, 1e-9, 'graph series add up');
              close(st.pAy, -st.pBy, 1e-9, 'y momentum graphs are mirror images');
            }
            const s = collision2dSummary(p);
            close(s.momentumAfterX, s.momentumBefore, 1e-9, 'summary x');
            close(s.momentumAfterY, 0, 1e-9, 'summary y');
          }
        }
      }
    }
  }
});

test('collision2d each ball keeps its speed across the line of centres', () => {
  const p = at({ mass1: 3, mass2: 2, velocity1: 4, restitution: 0.7, impactParameter: 0.35 });
  const c = collision2dSetup(p);
  const across = [-c.n[1], c.n[0]];
  close(c.vA[0] * across[0] + c.vA[1] * across[1], 4 * across[0], 1e-12, 'A across n, unchanged');
  close(c.vB[0] * across[0] + c.vB[1] * across[1], 0, 1e-12, 'B never moves across n');
  // Along n they part at e times the speed they closed at: (v_B′ − v_A′)·n = e·u·cos φ.
  const along = (v) => v[0] * c.n[0] + v[1] * c.n[1];
  close(along(c.vB) - along(c.vA), 0.7 * 4 * Math.sqrt(1 - 0.35 ** 2), 1e-12, 'separation speed');
});

test('collision2d energy: the stores add up to the kinetic energy before, and the heat only grows', () => {
  for (const mass1 of [0.1, 2, 100]) {
    for (const mass2 of [0.1, 1, 100]) {
      for (const restitution of [0, 0.5, 1]) {
        for (const impactParameter of [0, 0.5, 1]) {
          const p = at({ mass1, mass2, restitution, impactParameter, velocity1: -4 });
          const tr = track(p);
          const s = collision2dSummary(p);
          close(s.kineticBefore, 8 * mass1, 1e-12, '½·m_A·4²');
          // Lost = ½·μ·(u·cos φ)²·(1 − e²), μ = m_A·m_B/(m_A + m_B).
          const mu = (mass1 * mass2) / (mass1 + mass2);
          close(s.kineticLost, 0.5 * mu * 16 * (1 - impactParameter ** 2) * (1 - restitution ** 2), 1e-9, 'lost');
          let last = 0;
          for (let i = 0; i <= 48; i++) {
            const st = tr.at((tr.horizon * i) / 48);
            const sum = energy.stores.reduce((acc, store) => acc + st[store.key], 0);
            close(sum, s.kineticBefore, 1e-9, 'stores add up');
            assert.ok(st.lost >= last - 1e-9 * s.kineticBefore, 'heat never goes down');
            assert.ok(st.lost >= -1e-9 * s.kineticBefore, 'heat never negative');
            last = st.lost;
          }
          close(tr.at(0).lost, 0, 1e-12, 'nothing lost before the impact');
          close(tr.at(tr.horizon).lost, s.kineticLost, 1e-9, 'all of it lost after');
          close(tr.at(tr.horizon).kineticA + tr.at(tr.horizon).kineticB, s.kineticAfter, 1e-9, 'kinetic after');
        }
      }
    }
  }
  // Defaults at the end: kinetic A ½·2·3.33 = 3.33 J, kinetic B ½·1·9.72 = 4.86 J, heat 0.81 J.
  const end = track(at({})).at(1);
  close(end.kineticA, 3.33, 1e-12, 'kinetic A');
  close(end.kineticB, 4.86, 1e-12, 'kinetic B');
  close(end.lost, 0.81, 1e-12, 'heat');
  assert.deepEqual(energy.stores.map((s) => s.key), ['kineticA', 'kineticB', 'lost']);
  assert.deepEqual(graphs.map((g) => g.series.map((s) => s.key)), [['pAx', 'pBx'], ['pAy', 'pBy']]);
});

test('collision2d track and summary stay finite over the sliders, before and after the run', () => {
  for (const mass1 of [0.1, 7, 100]) {
    for (const mass2 of [0.1, 7, 100]) {
      for (const velocity1 of [-20, -0.1, 0.1, 20]) {
        for (const restitution of [0, 1]) {
          for (const impactParameter of [0, 0.5, 1]) {
            const p = at({ mass1, mass2, velocity1, restitution, impactParameter });
            const tr = track(p);
            assert.ok(Number.isFinite(tr.horizon) && tr.horizon > 0, 'horizon');
            for (const t of [-1, 0, tr.horizon / 2, tr.horizon, 2 * tr.horizon + 1]) {
              for (const [k, v] of Object.entries(tr.at(t))) assert.ok(Number.isFinite(v), `${k} at t=${t}`);
            }
            for (const [k, v] of Object.entries(collision2dSummary(p))) {
              if (v !== null && typeof v !== 'string') assert.ok(Number.isFinite(v), `summary ${k}`);
            }
          }
        }
      }
    }
  }
});

test('collision2d live rows read the track with their units', () => {
  const rows = liveRows('collision2d', track(at({})).at(1));
  assert.deepEqual(rows, [
    ['Speed A', '1.825 m/s'],
    ['Speed B', '3.118 m/s'],
    ['Total momentum, x', '6 kg·m/s'],
    ['Total momentum, y', '0 kg·m/s'],
  ]);
});

test('collision2d refuses A at rest or nearly, and accepts the slider ends', () => {
  const message =
    'collision2d: with velocity1 at 0 (or within 0.01 m/s of it), A would take too long to reach B. Set velocity1 to 0.01 or more (A comes in from the left) or to -0.01 or less (from the right).';
  // Slower than 0.01 m/s, right up to it, including a denormal speed that would make the run endless.
  for (const velocity1 of [0, -0, 0.009, -0.009, 0.0099, -0.0099, 1e-310, Number.MIN_VALUE]) {
    assert.deepEqual(checkParams('collision2d', { velocity1 }), [message], `velocity1 ${velocity1}`);
  }
  assert.equal(refuse(at({ velocity1: -0 })), message);
  assert.match(refuse(at({ velocity1: 0 }), (k) => `"${k.toUpperCase()}"`), /with "VELOCITY1" at 0 .*Set "VELOCITY1" to 0\.01 or more .* or to -0\.01 or less/);
  for (const velocity1 of [-20, -0.1, -0.01, 0.01, 0.1, 20]) assert.deepEqual(checkParams('collision2d', { velocity1 }), [], `velocity1 ${velocity1}`);
  // The slowest run allowed: 2·2.5·(r_A + r_B)/0.01 = 5·0.17937005/0.01 = 89.685025 s at the defaults.
  close(track(at({ velocity1: 0.01 })).horizon, 89.685025, 1e-7, 'slowest horizon');
  close(track(at({ velocity1: -0.01 })).horizon, 89.685025, 1e-7, 'slowest horizon from the right');
  for (const params of [{ impactParameter: 0 }, { impactParameter: 1 }, { restitution: 0 }, { restitution: 1 }, { mass1: 0.1, mass2: 100 }]) {
    assert.deepEqual(checkParams('collision2d', params), [], JSON.stringify(params));
  }
  assert.deepEqual(checkParams('collision2d', { impactParameter: 1.01 }), ['impactParameter must be between 0 and 1']);
  assert.deepEqual(checkParams('collision2d', { velocity1: 20.1 }), ['velocity1 must be between -20 and 20']);
});

test('collision2d the words the page and the model read, exactly', () => {
  assert.equal(spec.title, 'Glancing collision in two dimensions');
  assert.equal(
    spec.topic,
    'two balls or pucks hitting off-centre on a flat surface (pool or snooker shots, air-hockey pucks, curling stones, glancing collisions, scattering angles, momentum in two directions, the 90° rule for equal masses in an elastic collision).',
  );
  assert.equal(
    spec.rules,
    "collision2d is also rejected when velocity1 is within 0.01 m/s of 0, since A would take too long to reach B; a negative velocity1 sends A in from the right. The balls are smooth (no friction between them, no spin), so the impact pushes only along the line of centres. B (mass2) starts at rest. impactParameter is how far A's line passes from B's centre as a share of the two radii added: 0 is head-on, 1 a graze.",
  );
  assert.deepEqual(spec.params, {
    mass1: { label: 'Mass A', unit: 'kg', def: 2, min: 0.1, max: 100, step: 0.1 },
    mass2: { label: 'Mass B', unit: 'kg', def: 1, min: 0.1, max: 100, step: 0.1 },
    velocity1: { label: 'Velocity A (+ is right)', unit: 'm/s', def: 3, min: -20, max: 20, step: 0.1 },
    restitution: { label: 'Restitution e', unit: '', def: 0.8, min: 0, max: 1, step: 0.01 },
    impactParameter: { label: 'Impact parameter b/(rA + rB)', unit: '', def: 0.5, min: 0, max: 1, step: 0.01 },
  });
  // The vectors in bold letters, as in the symbol rows the text cheat sheet lists under it; u in J is the speed.
  assert.equal(
    collision2dSummary(at({})).equation,
    'm_A·𝐮 = m_A·𝐯′_A + m_B·𝐯′_B (x and y),   J = (1 + e)·m_A·m_B·u·cos φ / (m_A + m_B) along the line of centres,   sin φ = b / (r_A + r_B)',
  );
  // The graphs and the energy bar: which state key each line or store reads, its idea (colour), and how B is told apart.
  assert.deepEqual(graphs, [
    {
      title: 'Momentum along x',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'px', unit: 'kg·m/s' },
      series: [
        { key: 'pAx', label: 'A', idea: 'momentum' },
        { key: 'pBx', label: 'B', idea: 'momentum', dash: true },
      ],
    },
    {
      title: 'Momentum along y',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'py', unit: 'kg·m/s' },
      series: [
        { key: 'pAy', label: 'A', idea: 'momentum' },
        { key: 'pBy', label: 'B', idea: 'momentum', dash: true },
      ],
    },
  ]);
  assert.deepEqual(energy, {
    unit: 'J',
    stores: [
      { key: 'kineticA', label: 'kinetic A', idea: 'kinetic' },
      { key: 'kineticB', label: 'kinetic B', idea: 'kinetic', hatch: true },
      { key: 'lost', label: 'heat, sound', idea: 'heat' },
    ],
  });
});

test('collision2d result rows: values, units and the words for a ball with no direction', () => {
  // Defaults, worked in the first test: 1.8248288 m/s, 3.1176915 m/s, 25.284996°, 30°, 55.284996°, J = 3.1176915 N·s.
  assert.deepEqual(resultRows('collision2d', collision2dSummary(at({}))), [
    ['Speed of A after', '1.825 m/s'],
    ['Speed of B after', '3.118 m/s'],
    ['A turned through θA', '25.28 degrees'],
    ['B leaves at θB', '30 degrees'],
    ['Angle between their paths', '55.28 degrees'],
    ['Impulse along the line of centres', '3.118 N·s'],
    ['Momentum before, x part', '6 kg·m/s'],
    ['Momentum after, x part', '6 kg·m/s'],
    ['Momentum after, y part', '0 kg·m/s'],
    ['Kinetic energy before', '9 J'],
    ['Kinetic energy after', '8.19 J'],
    ['Kinetic energy lost', '0.81 J'],
  ]);
  const row = (params, label) => resultRows('collision2d', collision2dSummary(at(params))).find(([l]) => l === label)[1];
  // A stops head-on when m_A = e·m_B (0.8 = 0.8·1); a graze (sin φ = 1) leaves B at rest.
  const stops = { mass1: 0.8, mass2: 1, restitution: 0.8, impactParameter: 0 };
  assert.equal(row(stops, 'A turned through θA'), 'none (A stops)');
  assert.equal(row(stops, 'Angle between their paths'), 'none (one is at rest)');
  assert.equal(row({ impactParameter: 1 }, 'B leaves at θB'), 'none (B stays at rest)');
  assert.equal(row({ impactParameter: 1 }, 'Angle between their paths'), 'none (one is at rest)');
});

test('collision2d spread: 90° exactly when m_A = e·m_B, wider when A is lighter than that, narrower when heavier', () => {
  const spread = (mass1, mass2, restitution) => collision2dSetup(at({ mass1, mass2, restitution })).spread;
  assert.equal(spread(3, 5, 0.6), 0, '3 = 0.6·5');
  assert.equal(spread(0.7, 10, 0.07), 0, '0.07·10 is 0.7000000000000001 in floating point, still equal');
  assert.equal(spread(2, 1, 0.8), -1, 'defaults: 2 > 0.8·1');
  assert.equal(spread(50.001, 100, 0.5), -1, '50.001 > 0.5·100, by 0.001');
  assert.equal(spread(1, 4, 0.9), 1, '1 < 0.9·4');
  assert.equal(spread(49.999, 100, 0.5), 1, '49.999 < 0.5·100, by 0.001');
});

test('collision2d notes and description are worked from the numbers', () => {
  const words = (params) => {
    const p = at(params);
    const s = collision2dSummary(p);
    const tr = track(p);
    return { notes: notes(p, s, { track: tr, horizon: tr.horizon }), describe: describe(p, s) };
  };
  // Defaults (first test): A carries 2·0.7794229 = 1.5588457 kg·m/s up the page and B as much down it.
  // b = 0.5·0.17937005 m = 8.9685 cm.
  const d = words({});
  assert.deepEqual(d.notes, [
    "Along x the momentum stays 6 kg·m/s; across, A's 1.559 kg·m/s and B's -1.559 kg·m/s add up to zero, as before the impact.",
    "Smooth balls push only along the line of centres, so B leaves along it at θB = 30°; the paths part at 55.28°, under 90° because A's mass is more than e times B's.",
    '0.81 J of the 9 J turns into heat and sound: only the motion along the line of centres loses any.',
  ]);
  assert.equal(
    d.describe,
    "Top view of ball A (2 kg) coming in from the left at 3 m/s towards ball B (1 kg, at rest), on a line b = 8.969 cm from its centre (0.5 of the two radii added), with restitution e = 0.8. After the impact A moves on at 1.825 m/s, turned 25.28° from its first direction, and B leaves at 3.118 m/s, 30° to the other side. The printed diagram shows the paths, both balls where they touch, the line of centres, the offset b and the angles θA and θB. Arrows show A's velocity before the impact, and A's and B's after it.",
  );
  // 3 kg from the right at 4 m/s on 5 kg, e = 0.6 (3 = 0.6·5), sin φ = 0.8, cos φ = 0.6. r_A = 0.1·∛0.6 = 0.0843433,
  // R = 0.1843433, b = 0.8·R = 14.7475 cm. J = 1.6·3·5·4·0.6/8 = 7.2: v_A′ = (−4 + 2.4·0.6, 2.4·0.8) = (−2.56, 1.92),
  // speed 3.2, θA = atan(1.92/2.56) = 36.87°; v_B′ = 1.44·(−0.6, −0.8), speed 1.44, θB = 53.13°.
  // Momenta across: 3·1.92 = 5.76 and 5·(−1.152) = −5.76. Kinetic 24 J before, 15.36 + 5.184 = 20.544 J after.
  const right = words({ mass1: 3, mass2: 5, velocity1: -4, restitution: 0.6, impactParameter: 0.8 });
  assert.deepEqual(right.notes, [
    "Along x the momentum stays -12 kg·m/s; across, A's 5.76 kg·m/s and B's -5.76 kg·m/s add up to zero, as before the impact.",
    "Smooth balls push only along the line of centres, and A's mass is e times B's, so they leave at right angles (θA + θB = 90°); equal masses with e = 1 is the classic case.",
    '3.456 J of the 24 J turns into heat and sound: only the motion along the line of centres loses any.',
  ]);
  assert.equal(
    right.describe,
    "Top view of ball A (3 kg) coming in from the right at 4 m/s towards ball B (5 kg, at rest), on a line b = 14.75 cm from its centre (0.8 of the two radii added), with restitution e = 0.6. After the impact A moves on at 3.2 m/s, turned 36.87° from its first direction, and B leaves at 1.44 m/s, 53.13° to the other side. The printed diagram shows the paths, both balls where they touch, the line of centres, the offset b and the angles θA and θB. Arrows show A's velocity before the impact, and A's and B's after it.",
  );
  // 50.1 kg on 100 kg, e = 0.5, cos φ = 0.6: J/m_A = 1.5·100·3·0.6/150.1 = 1.7988008, v_A′ = (3 − 1.0792805, 1.4390406),
  // θA = atan(1.4390406/1.9207195) = 36.841269°, θB = atan(0.8/0.6) = 53.130102°: 89.971371°, just under 90°.
  assert.equal(
    words({ mass1: 50.1, mass2: 100, restitution: 0.5, impactParameter: 0.8 }).notes[1],
    "Smooth balls push only along the line of centres, so B leaves along it at θB = 53.13°; the paths part at 89.97°, under 90° because A's mass is more than e times B's.",
  );
  // With 50.001 kg the same sum is 89.99971° and prints as 90, so the note says how it misses.
  assert.equal(
    words({ mass1: 50.001, mass2: 100, restitution: 0.5, impactParameter: 0.8 }).notes[1],
    "Smooth balls push only along the line of centres, so B leaves along it at θB = 53.13°; the paths part at just under 90° because A's mass is more than e times B's.",
  );
  // 1 kg on 4 kg at 6 m/s, e = 0.9, sin φ = 0.2, cos φ = √0.96 = 0.9797959: J = 1.9·4·6·0.9797959/5 = 8.9357386,
  // v_A′ = (6 − 8.9357386·0.9797959, 8.9357386·0.2) = (−2.7552, 1.7871477): θA = 180° − atan(1.7871477/2.7552) = 147.03073°,
  // θB = asin 0.2 = 11.536959°, together 158.56769°.
  assert.equal(
    words({ mass1: 1, mass2: 4, velocity1: 6, restitution: 0.9, impactParameter: 0.2 }).notes[1],
    "Smooth balls push only along the line of centres, so B leaves along it at θB = 11.54°; the paths part at 158.6°, over 90° because A's mass is less than e times B's.",
  );
  // Head-on, 0.5 kg on 50 kg at 10 m/s, e = 0.5: v_A′ = (0.5 − 25)·10/50.5 = −4.8514851, v_B′ = 1.5·0.5·10/50.5 = 0.1485149.
  // Lost ½·μ·u²·(1 − e²) = ½·(25/50.5)·100·0.75 = 18.564356 J of ½·0.5·100 = 25 J. B's arrow, 0.1485 < 5% of 10 m/s, is not drawn.
  const bounce = words({ mass1: 0.5, mass2: 50, velocity1: 10, restitution: 0.5, impactParameter: 0 });
  assert.deepEqual(bounce.notes, [
    "Head-on, nothing moves across A's line, so this is the one-dimensional collision: 5 kg·m/s of momentum before and after.",
    'A bounces back at 4.851 m/s.',
    '18.56 J of the 25 J turns into heat and sound: only the motion along the line of centres loses any.',
  ]);
  assert.equal(
    bounce.describe,
    "Top view of ball A (0.5 kg) coming in from the left at 10 m/s towards ball B (50 kg, at rest), aimed at its centre, with restitution e = 0.5. After the impact A bounces straight back at 4.851 m/s, and B leaves straight ahead at 0.1485 m/s. The printed diagram shows the paths, both balls where they touch and the line of centres. Arrows show A's velocity before the impact, and A's after it.",
  );
  // Head-on with m_A = e·m_B (0.1 = 0.01·10): A stops; B leaves at 1.01·0.1·3/10.1 = 0.03 m/s, under 5% of 3 m/s.
  // Lost ½·(1/10.1)·9·(1 − 0.0001) = 0.4455 J of ½·0.1·9 = 0.45 J.
  const stops = words({ mass1: 0.1, mass2: 10, velocity1: 3, restitution: 0.01, impactParameter: 0 });
  assert.deepEqual(stops.notes, [
    "Head-on, nothing moves across A's line, so this is the one-dimensional collision: 0.3 kg·m/s of momentum before and after.",
    "A stops dead and B carries all the momentum on, because A's mass is e times B's.",
    '0.4455 J of the 0.45 J turns into heat and sound: only the motion along the line of centres loses any.',
  ]);
  assert.equal(
    stops.describe,
    "Top view of ball A (0.1 kg) coming in from the left at 3 m/s towards ball B (10 kg, at rest), aimed at its centre, with restitution e = 0.01. After the impact A stops, and B leaves straight ahead at 0.03 m/s. The printed diagram shows the paths, both balls where they touch and the line of centres. Arrows show A's velocity before the impact.",
  );
  // A graze: b = 1·0.17937005 m = 17.94 cm, no push.
  const graze = words({ impactParameter: 1 });
  assert.deepEqual(graze.notes, [
    'A keeps all 6 kg·m/s of momentum and B stays at rest.',
    'A only grazes B: no push along the line of centres, so A goes on in a straight line.',
    'With no push between them, no kinetic energy is lost.',
  ]);
  assert.equal(
    graze.describe,
    "Top view of ball A (2 kg) coming in from the left at 3 m/s towards ball B (1 kg, at rest), on a line b = 17.94 cm from its centre (1 of the two radii added), with restitution e = 0.8. After the impact A goes straight on at 3 m/s, and B stays at rest. The printed diagram shows the paths, both balls where they touch, the line of centres and the offset b. Arrows show A's velocity before the impact, and A's after it.",
  );
  // Head-on defaults: A follows B at (2 − 0.8)·3/3 = 1.2 m/s. Elastic 3-4-5: nothing lost.
  assert.equal(words({ impactParameter: 0 }).notes[1], 'A follows B along the same line at 1.2 m/s.');
  assert.equal(words(EQUAL).notes[2], 'e = 1: perfectly elastic, no kinetic energy is lost.');

  // The neighbours of each special case get the general words.
  // 1 kg on 4 kg (worked above): v_A′ = (−2.7552, 1.7871477), speed √10.785024 = 3.284 m/s, turned 147.03°, not
  // straight back; B leaves at J/m_B = 8.9357386/4 = 2.234 m/s.
  assert.match(
    words({ mass1: 1, mass2: 4, velocity1: 6, restitution: 0.9, impactParameter: 0.2 }).describe,
    /After the impact A moves on at 3\.284 m\/s, turned 147° from its first direction, and B leaves at 2\.234 m\/s, 11\.54° to the other side\./,
  );
  // 20 kg on 1 kg: J = 1.8·20·3·0.8660254/21 = 4.4538449, J/m_A = 0.22269225: v_A′ = (3 − 0.1928572, 0.1113461),
  // speed 2.809 m/s, turned atan(0.1113461/2.8071428) = 2.271°, not straight on.
  assert.match(
    words({ mass1: 20, mass2: 1, velocity1: 3, restitution: 0.8, impactParameter: 0.5 }).describe,
    /After the impact A moves on at 2\.809 m\/s, turned 2\.271° from its first direction, and B leaves at 4\.454 m\/s, 30° to the other side\./,
  );
  // k = 0.03: B leaves along the line of centres, asin 0.03 = 1.719° off A's line, not straight ahead, at
  // J/m_B = 3.6·√(1 − 0.0009) = 3.598 m/s.
  assert.match(words({ impactParameter: 0.03 }).describe, /B leaves at 3\.598 m\/s, 1\.719° to the other side\./);
  // k = 0.02, not head-on: A carries J·sin φ = 3.6·√(1 − 0.0004)·0.02 = 0.07199 kg·m/s across, B as much the other way.
  assert.equal(
    words({ impactParameter: 0.02 }).notes[0],
    "Along x the momentum stays 6 kg·m/s; across, A's 0.07199 kg·m/s and B's -0.07199 kg·m/s add up to zero, as before the impact.",
  );
  // e = 0.98, not elastic: ½·(2/3)·(3·0.8660254)²·(1 − 0.9604) = (1/3)·6.75·0.0396 = 0.0891 J lost.
  assert.equal(
    words({ restitution: 0.98 }).notes[2],
    '0.0891 J of the 9 J turns into heat and sound: only the motion along the line of centres loses any.',
  );
});

test('collision2d the numbers printed in the figure: b in cm and each angle on its own arc', () => {
  const labels = (params) => {
    const p = at(params);
    return figureLabels(p, collision2dSummary(p));
  };
  // Defaults: b = 0.5·0.17937005 m = 8.969 cm; θA = atan(0.7794229/1.65) = 25.28°, θB = asin 0.5 = 30°.
  assert.deepEqual(labels({}), { b: 'b = 8.969 cm', angleA: 'θ_A = 25.28°', angleB: 'θ_B = 30°' });
  // 3 kg from the right on 5 kg (worked above): b = 14.75 cm, θA = 36.87°, θB = 53.13°.
  assert.deepEqual(labels({ mass1: 3, mass2: 5, velocity1: -4, restitution: 0.6, impactParameter: 0.8 }), {
    b: 'b = 14.75 cm',
    angleA: 'θ_A = 36.87°',
    angleB: 'θ_B = 53.13°',
  });
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('collision2d', params).find((q) => q.id === id);

test('the glancing-collision lesson answers from the physics at the defaults', () => {
  // 2 kg at 3 m/s, b = 0.5: sin φ = 0.5, φ = 30°. With e = 1, J = 2·2·1·3·cos 30°/3 = 3.464 N·s: A goes on at
  // (3 − 1.5, 0.866), 30° up; B at (3, −1.732), 30° down: 60° apart. At b = 0.75 B leaves at asin 0.75 = 48.59°.
  // Lost at e = 0.8: ½·(2/3)·(1 − 0.64)·(3·cos φ)² = 0.81 J, and 0.4725 J at cos φ = √(1 − 0.75²) = 0.6614, closing
  // at 3·0.6614 = 1.984 m/s instead of 2.598 m/s.
  assert.deepEqual(lesson('collision2d').map((q) => [q.id, q.answer]), [['elastic', 'down'], ['sideways', 'same'], ['glancing', 'down']]);
  assert.match(asked({}, 'elastic').explain, /^The paths now part at 60° \(A turns through 30°, B leaves at 30°\)\. A is heavier than B \(2 kg against 1 kg\)/);
  assert.match(asked({}, 'sideways').explain, /^It is 0 kg·m\/s both times, .*\(48\.59° instead of 30°\)/);
  assert.match(asked({}, 'glancing').explain, /^The energy lost went from 0\.81 J to 0\.4725 J\. .*\(1\.984 m\/s instead of 2\.598 m\/s\)/);
  // Each question in full: e from 0.8 to 1, and b from 0.5 to 0.75 of r_A + r_B; the options and the explanation.
  // With e = 1, v_A′ = (3 − 1.5, 0.866): atan(0.866/1.5) = 30°, and B leaves along the line of centres at φ = 30°.
  const MORE = [['up', 'goes up'], ['same', 'stays the same'], ['down', 'goes down']];
  const further = [{ key: 'impactParameter', from: 0.5, to: 0.75 }];
  assert.deepEqual(lesson('collision2d').map(({ id, ask, about, options, changes }) => ({ id, ask, about, options, changes })), [
    { id: 'elastic', ask: 'Make the hit perfectly bouncy (e = 1).', about: 'The angle between their paths after the hit…', options: [['down', 'is less than 90°'], ['same', 'is exactly 90°'], ['up', 'is more than 90°']], changes: [{ key: 'restitution', from: 0.8, to: 1 }] },
    { id: 'sideways', ask: 'Hit B further off-centre.', about: 'The total momentum across the table (its y part) after the hit…', options: MORE, changes: further },
    { id: 'glancing', ask: 'Make it a more glancing hit.', about: 'The kinetic energy lost in the hit…', options: MORE, changes: further },
  ]);
  assert.equal(
    asked({}, 'elastic').explain,
    'The paths now part at 60° (A turns through 30°, B leaves at 30°). A is heavier than B (2 kg against 1 kg), so it keeps some of its motion along the line through the centres and follows B round: the paths close up to less than 90°.',
  );
  assert.equal(
    asked({}, 'sideways').explain,
    'It is 0 kg·m/s both times, just as before the hit, when only A moved, straight along x. Hit further off-centre, B shoots off at a steeper angle (48.59° instead of 30°), but B pushes A the other way just as hard, so the y parts still cancel.',
  );
  assert.equal(
    asked({}, 'glancing').explain,
    'The energy lost went from 0.81 J to 0.4725 J. Only the push along the line through the centres takes energy, and in a more glancing hit the balls close in along that line more slowly (1.984 m/s instead of 2.598 m/s), so the hit is gentler.',
  );
});

test('the glancing-collision lesson at a graze: no push, so not a gentler hit, and no y momentum question', () => {
  // From b = 0.75 to 1 of r_A + r_B: cos φ = √(1 − 1) = 0, so J = 0, nothing is lost and B is never pushed (no angle
  // to compare). Before: ½·(2/3)·(1 − 0.64)·(3·0.6614)² = 0.4725 J lost, closing at 3·√(1 − 0.5625) = 1.984 m/s.
  assert.equal(
    asked({ impactParameter: 0.75 }, 'glancing').explain,
    'The energy lost went from 0.4725 J to 0 J. Only the push along the line through the centres takes energy, and in a more glancing hit the balls close in along that line more slowly (0 m/s instead of 1.984 m/s). Now A only grazes B, so there is no push and nothing is lost.',
  );
  assert.equal(asked({ impactParameter: 0.75 }, 'sideways'), undefined);
});

test('the glancing-collision lesson leaves out paths within 1.8° of 90°: too close to call', () => {
  // 0.9 kg on 1 kg with e = 1, sin φ = 0.9: J/(m_A·u) = 2·cos φ/1.9 = 0.4588315 with cos φ = √0.19 = 0.4358899, so
  // v_A′ = u·(1 − 0.2, 0.4129483): A turns atan(0.4129483/0.8) = 27.30°, B leaves at asin 0.9 = 64.16°: 91.46°.
  assert.equal(asked({ mass1: 0.9, mass2: 1, restitution: 0.5, impactParameter: 0.9 }, 'elastic'), undefined);
  // At sin φ = 0.85, cos φ = √0.2775 = 0.5267827: v_A′ = u·(1 − 0.2921053, 0.4713319), A turns 33.66° and B 58.21°:
  // 91.87°, just past the cut-off, so it is asked.
  const wide = asked({ mass1: 0.9, mass2: 1, restitution: 0.5, impactParameter: 0.85 }, 'elastic');
  assert.equal(wide.answer, 'up');
  assert.match(wide.explain, /^The paths now part at 91\.87° \(A turns through 33\.66°, B leaves at 58\.21°\)\. A is lighter than B/);
});

test('the glancing-collision lesson answers from the physics at other settings', () => {
  // 1 kg at −4 m/s into 3 kg, b = 0.3, e = 0.5: with e = 1, J = 2·3·4·√0.91/4 = 5.724 N·s; A turns through 130.4°,
  // B leaves at 17.46°: 147.8° apart. At b = 0.55 B leaves at 33.37°. Lost: ½·(3/4)·0.75·16·0.91 = 4.095 J, then
  // 16·(1 − 0.3025) instead of 16·0.91 gives 3.139 J, closing at 3.341 m/s instead of 3.816 m/s.
  const p = { mass1: 1, mass2: 3, velocity1: -4, restitution: 0.5, impactParameter: 0.3 };
  assert.deepEqual(lesson('collision2d', p).map((q) => [q.id, q.answer]), [['elastic', 'up'], ['sideways', 'same'], ['glancing', 'down']]);
  assert.match(asked(p, 'elastic').explain, /^The paths now part at 147\.8° \(A turns through 130\.4°, B leaves at 17\.46°\)\. A is lighter than B/);
  assert.match(asked(p, 'sideways').explain, /\(33\.37° instead of 17\.46°\)/);
  assert.match(asked(p, 'glancing').explain, /^The energy lost went from 4\.095 J to 3\.139 J\. .*\(3\.341 m\/s instead of 3\.816 m\/s\)/);
  // Equal masses part at exactly 90° when e = 1: here 60° + 30°.
  assert.equal(asked({ mass1: 1, mass2: 1 }, 'elastic').answer, 'same');
  assert.match(asked({ mass1: 1, mass2: 1 }, 'elastic').explain, /^The paths now part at 90° \(A turns through 60°, B leaves at 30°\)/);
  // Head-on there is no angle between the paths; with e = 1 nothing is lost however glancing; 0.8 + 0.25 is off
  // the slider.
  assert.equal(asked({ impactParameter: 0 }, 'elastic'), undefined);
  // At a graze B is never pushed, so it never moves: there is no angle between paths either.
  assert.equal(asked({ impactParameter: 1 }, 'elastic'), undefined);
  assert.equal(asked({ restitution: 1 }, 'glancing').answer, 'same');
  assert.equal(asked({ impactParameter: 0.8 }, 'sideways'), undefined);
});

test('the glancing-collision cheat sheet works its example from the physics module', () => {
  // e = 0.8: J = 1.8·2·1·3·cos 30°/3 = 3.118 N·s; A goes on at (3 − 1.35, 0.7794): 1.825 m/s, atan(0.7794/1.65) =
  // 25.2849° up.
  const p = withDefaults('collision2d');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'Ball A (2 kg) moving at 3 m/s hits ball B (1 kg), at rest, off-centre: b = 0.5·(r_A + r_B), and e = 0.8. Where do they go?',
    "sin φ = b / (r_A + r_B) = 0.5, so φ = 30°: B is pushed off along the line through the centres, at 30° to A's path.",
    'J = (1 + e)·m_A·m_B·u·cos φ / (m_A + m_B) = 3.118 N·s, so B leaves at J / m_B = 3.118 m/s.',
    'A turns through 25.28° and goes on at 1.825 m/s. Momentum along x is 6 kg·m/s before and 6 kg·m/s after, and 0 across.',
  ]);
});

test('the glancing-collision cheat sheet: vectors in bold letters a browser draws, and the speed u as its own symbol', () => {
  // MathML Core draws mathvariant="bold" as a plain letter, so the formula holds the bold letters 𝐮 and 𝐯 themselves.
  assert.doesNotMatch(formula, /mathvariant/);
  assert.equal(formula.match(/<mi>𝐮<\/mi>/g).length, 1, '𝐮 in m_A·𝐮');
  assert.equal(formula.match(/<mi>𝐯<\/mi>/g).length, 2, '𝐯′_A and 𝐯′_B');
  // J uses the plain u, A's speed, with a thin space on each side of cos and after sin.
  assert.ok(formula.includes('<mi>u</mi><mspace width="0.17em"/><mi>cos</mi><mo>⁡</mo><mspace width="0.17em"/><mi>φ</mi>'), 'u, a space, cos, a space, φ');
  assert.ok(formula.includes('<mi>sin</mi><mo>⁡</mo><mspace width="0.17em"/><mi>φ</mi>'), 'sin, a space, φ');
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [
    ['m_A', 'kg'],
    ['m_B', 'kg'],
    ['𝐮', 'm/s'],
    ['u', 'm/s'],
    ['𝐯′_A', 'm/s'],
    ['𝐯′_B', 'm/s'],
    ['J', 'N·s'],
    ['e', ''],
    ['φ', '°'],
    ['b', 'm'],
    ['r_A', 'm'],
    ['r_B', 'm'],
  ]);
  assert.deepEqual(sheet.symbols.filter(([, meaning]) => /bold/i.test(meaning)), [], 'no row asks the reader to spot bold type');
  assert.deepEqual(sheet.symbols[3], ['u', "A's speed before the hit: the size of 𝐮", 'm/s']);
  // u is a speed, so J comes out positive from the right too: 1.8·2·1·3·cos 30°/3 = 3.118 N·s at velocity1 −3.
  close(collision2dSummary(at({ velocity1: -3 })).impulse, 3.1176915, 1e-7, 'J from the speed 3 m/s');
});

test('the glancing-collision cheat sheet: the paths part at 90° only when A has e times B’s mass, not only for equal masses', () => {
  // 1 kg on 2 kg, e = 0.5, sin φ = 0.5: J = 1.5·1·2·3·0.8660254/3 = 2.5980762 N·s, so v_A′ = (3 − 2.25, 1.2990381) =
  // (0.75, 1.2990381) and v_B′ = 1.2990381·(0.8660254, −0.5) = (1.125, −0.6495191). Their dot product is
  // 0.84375 − 0.84375 = 0: A turns atan(1.2990381/0.75) = 60°, B leaves at 30°, and 1 = 0.5·2.
  const row = (params) => Object.fromEntries(resultRows('collision2d', collision2dSummary(at(params))))['Angle between their paths'];
  assert.equal(row({ mass1: 1, mass2: 2, restitution: 0.5, impactParameter: 0.5 }), '90 degrees');
  assert.equal(sheet.mistakes[1], "Thinking the paths always part at 90°: that happens only when A's mass is e times B's, as with equal masses in a perfectly bouncy (e = 1) hit.");
});

test('the glancing-collision model says what it leaves out, real pool balls rolling included', () => {
  assert.equal(assumptions.length, 5);
  assert.equal(assumptions[0], 'The balls are smooth: they push each other only along the line through their centres, so neither starts to spin.');
  assert.equal(assumptions[4], 'The balls slide on the table without rolling. A real pool ball rolls into the hit, and its spin then curves its path forward, away from the path worked out here.');
});
