import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkParams, lesson, liveRows, resultRows, withDefaults } from '../../registry.js';
import { rk4Step } from '../../core/rk4.js';
import { BALL_RADIUS, PIVOT_HEIGHT, STAND_HALF_BASE, assumptions, ellipticF, energy, graphs, jacobi, seesawSetup, seesawSummary, spec, summary, track } from './physics.js';
import { build, describe, formula, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};
const params = (p) => withDefaults('seesaw', p);

// Worked cases (g = 9.81; positions from the beam's centre; D = Σ m·(x − p) − M·p, the moments per unit g):
// the defaults; B landing first; the pivot off-centre under a heavy beam; three masses; a balanced beam; and one
// tipping clockwise with a ball landing first.
const DEFAULTS = {};
const BALL_FIRST = { mass1: 1, position1: -1, mass2: 2, position2: 1.9, beamMass: 0 };
const OFF_CENTRE = { mass1: 1, position1: -1.5, mass2: 1, position2: 1.5, pivotPosition: 0.5 };
const THREE = { mass1: 3, position1: -1.2, mass2: 2, position2: 1.6, mass3: 1, position3: 0.5, beamMass: 4, pivotPosition: 0.3 };
const BALANCED = { position2: 1.8 };
const CLOCKWISE = { mass1: 3, position1: -1.2, mass2: 5, position2: 1.85, beamMass: 1, pivotPosition: 0.2 };

// Times to touch the ground, from t(ψ) = ∫₀^ψ dψ/√(2κ·sin ψ) by Simpson's rule (ψ = w² removes the end
// singularity), worked separately in plain Python with no elliptic functions (literals.py, literals-r1.py).
const TOUCH = { defaults: 1.2310409070497, ballFirst: 0.41654942230829, offCentre: 0.47461824441016, three: 0.57350320735393, clockwise: 0.60907282664158 };

test('seesaw shares the exact Mass A and Mass B specs and lists its sliders in pairs', () => {
  assert.equal(JSON.stringify(spec.params.mass1), JSON.stringify({ label: 'Mass A', unit: 'kg', def: 2, min: 0.1, max: 100, step: 0.1 }));
  assert.equal(JSON.stringify(spec.params.mass2), JSON.stringify({ label: 'Mass B', unit: 'kg', def: 1, min: 0.1, max: 100, step: 0.1 }));
  assert.deepEqual(Object.keys(spec.params), ['mass1', 'position1', 'mass2', 'position2', 'mass3', 'position3', 'beamMass', 'pivotPosition', 'beamLength']);
  // The pivot may sit anywhere on the longest beam; what it may not do is refused by the rules below.
  assert.deepEqual(spec.params.pivotPosition, { label: 'Pivot (from centre)', unit: 'm', def: 0, min: -4, max: 4, step: 0.01 });
  for (const [key, s] of Object.entries(spec.params)) {
    assert.deepEqual(Object.keys(s), ['label', 'unit', 'def', 'min', 'max', 'step'], `${key} has label, unit, default, range and step`);
  }
  // The stand and the balls as drawn: the pivot ℓ/6 above the ground on a stand reaching ℓ/16 either side, balls of radius ℓ/32.
  assert.equal(PIVOT_HEIGHT, 1 / 6);
  assert.equal(BALL_RADIUS, 1 / 32);
  assert.equal(STAND_HALF_BASE, 1 / 16);
  assert.equal(
    spec.rules,
    'seesaw positions (position1, position2, position3, pivotPosition) are measured from the beam’s centre, + to the right; mass3 = 0 means there is no mass C. The pivot stands beamLength/6 above the ground on a stand whose base reaches beamLength/16 either side, and each mass is a ball of radius beamLength/32 threaded on the beam. seesaw is also rejected when a mass or the pivot is off the beam (|position| more than beamLength/2), when two balls overlap, when the end that goes down is closer to the pivot than a fifth of the beam, or when a ball would run into the stand.',
  );
  assert.deepEqual(spec.results, {
    netTorque: { label: 'Net torque at the start (+ anticlockwise)', unit: 'N·m' },
    tips: { label: 'Which way it tips', unit: '' },
    angularAcceleration: { label: 'Angular acceleration at the start', unit: 'rad/s²' },
    touchTime: { label: 'Time to touch the ground', unit: 's', none: 'never (it balances)' },
    balancePosition: { label: 'Where B would balance it (from centre)', unit: 'm', none: 'nowhere on the beam' },
    centreOfMass: { label: 'Centre of mass (from centre)', unit: 'm' },
    inertia: { label: 'Moment of inertia about the pivot', unit: 'kg·m²' },
    pivotHeight: { label: 'Height of the pivot (beamLength/6)', unit: 'm' },
  });
  assert.deepEqual(spec.live, {
    tilt: { label: 'Tilt (+ anticlockwise)', unit: '°' },
    omega: { label: 'Angular velocity', unit: 'rad/s' },
    torque: { label: 'Net torque', unit: 'N·m' },
    pivotPush: { label: 'Push of the pivot', unit: 'N' },
    ground: { label: 'Push of the ground', unit: 'N' },
  });
});

test('the server and the page read the seesaw summary tested here', () => {
  assert.equal(summary, seesawSummary);
});

test('defaults: the moments about the pivot give the net torque, the way it tips and where B would balance it', () => {
  // 4 m beam of 2 kg on a centred pivot, A 2 kg at −0.9 m, B 1 kg at 1.5 m. D = 2·(−0.9) + 1·1.5 = −0.3 kg·m, so
  // the net torque is −9.81·(−0.3) = 2.943 N·m, anticlockwise: the left end goes down.
  // I = 2·0.81 + 1·2.25 + 2·4²/12 = 1.62 + 2.25 + 2.666667 = 6.536667 kg·m²; α = 2.943/6.536667 = 0.4502295 rad/s².
  // B balances it where 1·x = 2·0.9 = 1.8 m; the centre of mass is (−1.8 + 1.5)/5 = −0.06 m; the pivot is 4/6 m up.
  const s = seesawSummary(params(DEFAULTS));
  close(s.netTorque, 2.943, 1e-12, 'net torque');
  assert.equal(s.tips, 'left end down (anticlockwise)');
  close(s.angularAcceleration, 0.45022947476, 1e-9, 'angular acceleration');
  close(s.touchTime, TOUCH.defaults, 1e-9, 'time to touch');
  close(s.balancePosition, 1.8, 1e-12, 'B balances at');
  close(s.centreOfMass, -0.06, 1e-12, 'centre of mass');
  close(s.inertia, 6.5366666667, 1e-10, 'moment of inertia');
  close(s.pivotHeight, 0.666666666667, 1e-11, 'pivot height 4/6 m');
  assert.deepEqual(Object.keys(s), [...Object.keys(spec.results), 'equation']);
  assert.equal(s.equation, 'I·d²φ/dt² = −g·cos φ·Σ m·(x − p),   I = Σ m·(x − p)² + M·ℓ²/12   (sums over the masses and the beam, the beam at its centre)');
  // The moments the notes list: A 19.62 N × 0.9 m = 17.658 N·m anticlockwise, B 9.81 N × 1.5 m = 14.715 N·m clockwise.
  const set = seesawSetup(params(DEFAULTS));
  close(set.anticlockwise, 17.658, 1e-12, 'anticlockwise moments');
  close(set.clockwise, 14.715, 1e-12, 'clockwise moments');
  // The beam's weight acts at the pivot: listed, with no lever arm.
  assert.deepEqual(set.moments.map((m) => [m.name, m.weight, m.arm]), [['A', 19.62, 0.9], ['B', 9.81, 1.5], ['beam', 19.62, 0]]);
  // Nothing is in the way of either fix: no other ball within 0.25 m of 1.8 m, and 1.8 m is far from the stand;
  // no ball within 0.1335 m (the stand's clearance, below) of −0.06 m.
  close(set.balance.at, 1.8, 1e-12, 'B balances at');
  assert.equal(set.balance.blockedBy, null);
  close(set.pivotFix.at, -0.06, 1e-12, 'pivot under the centre of mass');
  assert.equal(set.pivotFix.blockedBy, null);
});

test('off-centre pivot, a ball landing first and three masses follow the same rules', () => {
  for (const p of [BALL_FIRST, OFF_CENTRE, THREE, CLOCKWISE]) assert.deepEqual(checkParams('seesaw', p), [], JSON.stringify(p));
  // Pivot 0.5 m right of centre: levers −2 and +1, the 2 kg beam's weight 0.5 m left of the pivot.
  // D = −2 + 1 − 2·0.5 = −2: 19.62 N·m anticlockwise. I = 4 + 1 + 2·(16/12 + 0.25) = 8.166667 kg·m².
  // B would need 1·(x − 0.5) = 3, x = 3.5 m: off the 4 m beam. Centre of mass (−1.5 + 1.5)/4 = 0.
  const off = seesawSummary(params(OFF_CENTRE));
  close(off.netTorque, 19.62, 1e-12, 'off-centre net torque');
  assert.equal(off.tips, 'left end down (anticlockwise)');
  close(off.angularAcceleration, 2.402448979592, 1e-10, 'off-centre angular acceleration: 19.62/8.166667');
  close(off.inertia, 8.1666666667, 1e-10, 'off-centre moment of inertia');
  assert.equal(off.balancePosition, null);
  close(off.centreOfMass, 0, 1e-12, 'off-centre centre of mass');
  close(off.touchTime, TOUCH.offCentre, 1e-9, 'off-centre time to touch');
  const set = seesawSetup(params(OFF_CENTRE));
  close(set.anticlockwise, 29.43, 1e-12, 'A 9.81 N × 2 m + beam 19.62 N × 0.5 m');
  close(set.clockwise, 9.81, 1e-12, 'B 9.81 N × 1 m');
  assert.deepEqual(set.moments.map((m) => [m.name, m.arm]), [['A', 2], ['B', 1], ['beam', 0.5]]);
  // A 1 kg at −1, B 2 kg at 1.9, light beam: D = −1 + 3.8 = 2.8, so −27.468 N·m: clockwise. I = 1 + 2·3.61 = 8.22.
  // B balances where 2·x = 1, x = 0.5 m; centre of mass (−1 + 3.8)/3 = 0.933333 m.
  const ball = seesawSummary(params(BALL_FIRST));
  close(ball.netTorque, -27.468, 1e-12, 'ball-first net torque');
  assert.equal(ball.tips, 'right end down (clockwise)');
  close(ball.angularAcceleration, -3.341605839416, 1e-10, 'ball-first angular acceleration: −27.468/8.22');
  close(ball.balancePosition, 0.5, 1e-12, 'ball-first balance');
  close(ball.centreOfMass, 0.93333333333, 1e-10, 'ball-first centre of mass');
  close(ball.touchTime, TOUCH.ballFirst, 1e-9, 'ball-first time to touch');
  // Pivot 0.3 m right: D = 3·(−1.5) + 2·1.3 + 1·0.2 − 4·0.3 = −2.9, so 28.449 N·m anticlockwise.
  // I = 3·2.25 + 2·1.69 + 0.04 + 4·(16/12 + 0.09) = 15.863333. B would need 2·(x − 0.3) = 5.5: x = 3.05, off the beam.
  const three = seesawSummary(params(THREE));
  close(three.netTorque, 28.449, 1e-12, 'three-mass net torque');
  close(three.inertia, 15.8633333333, 1e-10, 'three-mass moment of inertia');
  assert.equal(three.balancePosition, null);
  close(three.centreOfMass, 0.01, 1e-9, 'three-mass centre of mass: (−3.6 + 3.2 + 0.5)/10');
  close(three.touchTime, TOUCH.three, 1e-9, 'three-mass time to touch');
  // Clockwise, pivot 0.2 m right, 1 kg beam: D = 3·(−1.4) + 5·1.65 − 1·0.2 = 3.85, torque −9.81·3.85 = −37.7685 N·m.
  // I = 3·1.96 + 5·2.7225 + 1·(16/12 + 0.04) = 20.865833; α = −37.7685/20.865833 = −1.8100643 rad/s².
  // B balances where 5·(x − 0.2) = 3·1.4 + 1·0.2 = 4.4: x = 1.08 m. Centre of mass (−3.6 + 9.25)/9 = 0.627778 m.
  const cw = seesawSummary(params(CLOCKWISE));
  close(cw.netTorque, -37.7685, 1e-12, 'clockwise net torque');
  assert.equal(cw.tips, 'right end down (clockwise)');
  close(cw.angularAcceleration, -1.81006429969, 1e-10, 'clockwise angular acceleration');
  close(cw.inertia, 20.8658333333, 1e-10, 'clockwise moment of inertia');
  close(cw.balancePosition, 1.08, 1e-12, 'clockwise balance');
  close(cw.centreOfMass, 0.627777777778, 1e-10, 'clockwise centre of mass');
  close(cw.touchTime, TOUCH.clockwise, 1e-9, 'clockwise time to touch');
});

test('the moments list each weight with its arm from the pivot, a light beam none, a beam left or right of the pivot its own', () => {
  const list = (p) => seesawSetup(params(p)).moments;
  const same = (got, want, msg) => {
    assert.deepEqual(got.map((m) => m.name), want.map(([name]) => name), msg);
    got.forEach((m, i) => {
      close(m.weight, want[i][1], 1e-12, `${msg}: ${m.name} weight`);
      close(m.arm, want[i][2], 1e-12, `${msg}: ${m.name} arm`);
      close(m.torque, want[i][3], 1e-12, `${msg}: ${m.name} moment (+ anticlockwise)`);
    });
  };
  // Light beam: only A 9.81 N × 1 m = +9.81 N·m and B 19.62 N × 1.9 m = −37.278 N·m; no beam entry at all.
  same(list(BALL_FIRST), [['A', 9.81, 1, 9.81], ['B', 19.62, 1.9, -37.278]], 'light beam');
  // A light beam with the pivot off-centre still has no beam entry: A 9.81 N × 1.8 m, B 9.81 N × 1 m (pivot 0.5).
  same(list({ mass1: 1, position1: -1.3, mass2: 1, position2: 1.5, beamMass: 0, pivotPosition: 0.5 }), [['A', 9.81, 1.8, 17.658], ['B', 9.81, 1, -9.81]], 'light beam, pivot 0.5');
  // 6 m beam of 3 kg, pivot 0.5 m left of centre: the beam's centre is 0.5 m right of the pivot, an arm of 0.5 m (not
  // −0.5) turning it clockwise: 29.43 N × 0.5 m = −14.715 N·m. A 98.1 N × 2.4 m = +235.44, B 39.24 N × 2.5 m = −98.1,
  // C 58.86 N × 1.5 m = −88.29 N·m.
  const left = { beamLength: 6, pivotPosition: -0.5, mass1: 10, position1: -2.9, mass2: 4, position2: 2, mass3: 6, position3: 1, beamMass: 3 };
  same(list(left), [['A', 98.1, 2.4, 235.44], ['B', 39.24, 2.5, -98.1], ['C', 58.86, 1.5, -88.29], ['beam', 29.43, 0.5, -14.715]], 'pivot left of centre');
  const set = seesawSetup(params(left));
  close(set.anticlockwise, 235.44, 1e-12, 'anticlockwise sum');
  close(set.clockwise, 201.105, 1e-12, 'clockwise sum 98.1 + 88.29 + 14.715');
});

test('B balances it anywhere on the beam up to its ends, and nowhere past them', () => {
  // A 1 kg at −1 on a light 4 m beam: B 0.5 kg needs 1/0.5 = 2 m, the very end; B 0.4 kg would need 2.5 m.
  close(seesawSummary(params({ mass1: 1, position1: -1, mass2: 0.5, position2: 1, beamMass: 0 })).balancePosition, 2, 1e-12, 'at the end');
  assert.equal(seesawSummary(params({ mass1: 1, position1: -1, mass2: 0.4, position2: 1, beamMass: 0 })).balancePosition, null);
  // B on the same side as A: A 1 kg at −1, B 0.5 kg at −1.5: B must cross to +2 m.
  close(seesawSummary(params({ mass1: 1, position1: -1, mass2: 0.5, position2: -1.5, beamMass: 0 })).balancePosition, 2, 1e-12, 'across');
  // Pivot 0.5 m right, B 4 kg: A's −2 kg·m and the beam's −2·0.5 = −1 kg·m need B's 4·(x − 0.5) = 3: x = 1.25 m.
  close(seesawSummary(params({ ...OFF_CENTRE, mass2: 4 })).balancePosition, 1.25, 1e-12, 'off-centre pivot');
  // Pivot 0.5 m right, light beam, A 1 kg at −1.3: B 1 kg needs 1·(x − 0.5) = 1.8, x = 2.3 m from the centre: past the
  // 2 m end, though only 1.8 m from the pivot.
  assert.equal(seesawSummary(params({ mass1: 1, position1: -1.3, mass2: 1, position2: 1.5, beamMass: 0, pivotPosition: 0.5 })).balancePosition, null);
});

test('each way to balance it says what would be in the way there: another ball, or the stand', () => {
  const fixes = (p) => {
    const s = seesawSetup(params(p));
    return { balance: s.balance && [Number(s.balance.at.toFixed(9)), s.balance.blockedBy], pivot: [Number(s.pivotFix.at.toFixed(9)), s.pivotFix.blockedBy] };
  };
  // Defaults plus C 0.5 kg at 1.2: D = −1.8 + 1.5 + 0.6 = 0.3. B needs 1·x = 1.8 − 0.6, x = 1.2 m: where C is.
  // The centre of mass, 0.3/5.5 = 0.054545 m, has no ball within 0.1335 m.
  assert.deepEqual(fixes({ mass3: 0.5, position3: 1.2 }), { balance: [1.2, 'ball C'], pivot: [0.054545455, null] });
  // B at 1.7: D = −0.1 and B needs 1.8 m, 0.1 m from where it is now. B does not get in its own way.
  assert.deepEqual(fixes({ position2: 1.7 }), { balance: [1.8, null], pivot: [-0.02, null] });
  // A 1 kg at 1.5 and the 2 kg beam about a pivot at 0.5: 1·1 − 2·0.5 = 0, so B must sit over the pivot, in the stand.
  assert.deepEqual(fixes({ mass1: 1, position1: 1.5, mass2: 1, position2: -1.5, pivotPosition: 0.5 }), { balance: [0.5, 'the stand'], pivot: [0, null] });
  // Pivot 0.5, C 1 kg at −0.1: the centre of mass (−1.8 + 1.5 − 0.1)/6 = −0.066667 m is 0.033 m from C. B would need
  // 1·(x − 0.5) = 3.4 + 1 = 4.4, x = 4.9 m: off the beam.
  assert.deepEqual(fixes({ pivotPosition: 0.5, mass3: 1, position3: -0.1 }), { balance: null, pivot: [-0.066666667, 'ball C'] });
  // C at −0.25 instead: the centre of mass (−1.8 + 1.5 − 0.25)/6 = −0.091667 m is 0.158 m from C, clear of 0.1335 m
  // (though within a ball's width, 0.25 m: the stand, not another ball, is what must fit there).
  assert.deepEqual(fixes({ pivotPosition: 0.5, mass3: 1, position3: -0.25 }), { balance: null, pivot: [-0.091666667, null] });
});

test('the lower end touches the ground first unless a ball near it gets there sooner', () => {
  // Defaults: pivot 4/6 m up, the left arm 2 m: sin ψ = (2/3)/2 = 1/3, ψ = 19.47122°. A, 0.9 m out, would need
  // sin ψ = (2/3 − 1/8)/0.9 = 0.6019: the end lands first, at x = −2·cos ψ = −1.885618 m.
  const d = seesawSetup(params(DEFAULTS)).touch;
  assert.equal(d.by, 'end');
  close(d.angle, 19.47122063449, 1e-11, 'defaults land at');
  close(d.x, -1.885618083164, 1e-11, 'defaults land at x');
  // B, 1.9 m out on the lower side: its bottom touches when sin ψ = 0.5416667/1.9 = 0.2850877 < 1/3, ψ = 16.56409°.
  const b = seesawSetup(params(BALL_FIRST)).touch;
  assert.equal(b.by, 'B');
  close(b.angle, 16.56409206033, 1e-11, 'B lands at');
  close(b.x, 1.82115271798447, 1e-11, 'B lands at x = 1.9·cos ψ');
  // B and the end tie at 2·(1 − (1/32)/(1/6)) = 1.625 m out: just inside the end lands, just outside B does.
  assert.equal(seesawSetup(params({ ...BALL_FIRST, position2: 1.62 })).touch.by, 'end');
  assert.equal(seesawSetup(params({ ...BALL_FIRST, position2: 1.63 })).touch.by, 'B');
  // Off-centre: left arm 2.5 m, sin ψ = (2/3)/2.5 = 0.266667 beats A's 0.5416667/2 = 0.270833.
  const o = seesawSetup(params(OFF_CENTRE)).touch;
  assert.equal(o.by, 'end');
  close(o.angle, 15.46600995342, 1e-11, 'off-centre lands at');
  // Pivot 1.2 m right: the 0.8 m right arm would land at sin ψ = (2/3)/0.8 = 0.8333, but B, 0.7 m out, lands first
  // at sin ψ = 0.5416667/0.7 = 0.7738095, ψ = 50.69722°; A, 3.1 m out on the left, goes up.
  const steep = seesawSetup(params({ mass1: 1, position1: -1.9, mass2: 20, position2: 1.9, pivotPosition: 1.2 })).touch;
  assert.equal(steep.by, 'B');
  close(steep.angle, 50.697224227, 1e-9, 'steepest landing');
  // Everything scales with the beam: on an 8 m beam the pivot is 8/6 m up and the balls 8/32 = 0.25 m in radius, so
  // A, 3.8 m out, touches at sin ψ = (4/3 − 1/4)/3.8 = 0.2850877, ψ = 16.56409° again, before the end's 1/3.
  const long = seesawSetup(params({ beamLength: 8, mass1: 100, position1: -3.8, mass2: 0.1, position2: 3.8, beamMass: 0 }));
  assert.equal(long.touch.by, 'A');
  close(long.touch.angle, 16.56409206033, 1e-11, '8 m beam: A lands at');
  close(long.rho, 0.25, 1e-12, '8 m beam: ball radius');
  close(long.H, 1.333333333333, 1e-11, '8 m beam: pivot height');
  // CLOCKWISE: the right arm is 1.8 m (sin ψ = (2/3)/1.8 = 0.37037) but B, 1.65 m out, touches at
  // sin ψ = 0.5416667/1.65 = 0.3282828, ψ = 19.16458°.
  const cw = seesawSetup(params(CLOCKWISE)).touch;
  assert.equal(cw.by, 'B');
  close(cw.angle, 19.16458325637, 1e-11, 'clockwise: B lands at');
});

test('the defaults tip as the elliptic solution says: tilt, turning rate, push of the pivot at given times', () => {
  // Quadrature literals (see TOUCH): at a quarter, half and nine tenths of the 1.231041 s fall.
  const tr = track(params(DEFAULTS));
  const expect = [
    // [share of tc, tilt °, ω rad/s, α rad/s², kinetic J, potential J, R_x N, R_y N]
    [0.25, 1.22164484054, 0.13855642601, 0.45012713789, 0.06274508156, 0.91825491844, 0.00863708379, 48.915115343],
    [0.5, 4.88546898229, 0.27692398946, 0.44859375825, 0.25063833823, 0.73036166177, 0.03438372909, 48.917870099],
    [0.9, 15.7926103999, 0.49504084299, 0.43323470883, 0.80095553408, 0.18004446592, 0.10611673932, 48.944944387],
  ];
  for (const [share, tilt, omega, alpha, kinetic, potential, rx, ry] of expect) {
    const st = tr.at(share * TOUCH.defaults);
    const at = `at ${share}·tc`;
    close(st.tilt, tilt, 1e-9, `tilt ${at}`);
    close(st.omega, omega, 1e-9, `ω ${at}`);
    close(st.alpha, alpha, 1e-9, `α ${at}`);
    close(st.kinetic, kinetic, 1e-8, `kinetic ${at}`);
    close(st.potential, potential, 1e-8, `potential ${at}`);
    close(st.rx, rx, 1e-8, `R_x ${at}`);
    close(st.ry, ry, 1e-10, `R_y ${at}`);
    close(st.pivotPush, Math.hypot(rx, ry), 1e-10, `pivot push ${at}`);
  }
  // Half-way the weights' torque is 2.943·cos 4.885469° = 2.932308 N·m.
  close(tr.at(0.5 * TOUCH.defaults).torque, 2.932307866, 1e-9, 'torque half-way');
  // At the start: level, at rest, α = 0.4502295; the pivot pushes 5·9.81 − 9.81·0.09/6.536667 = 48.914931 N.
  const start = tr.at(0);
  assert.equal(start.tilt, 0);
  assert.equal(start.omega, 0);
  close(start.alpha, 0.45022947476, 1e-9, 'α at the start');
  close(start.torque, 2.943, 1e-12, 'torque at the start');
  close(start.ry, 48.914931157573, 1e-12, 'pivot push at the start');
  close(start.pivotPush, 48.914931157573, 1e-12, 'pivot push at the start (no sideways part)');
  // A and B start level, 4/6 m up: x = −0.9 and 1.5.
  assert.deepEqual([start.xA, start.yA, start.xB, start.yB, start.xBeam, start.yBeam], [-0.9, 4 / 6, 1.5, 4 / 6, 0, 4 / 6]);
  // Clockwise tipping is the mirror image: B first, tilt negative. Quarter and half of 0.4165494 s.
  const ball = track(params(BALL_FIRST));
  close(ball.at(0.25 * TOUCH.ballFirst).tilt, -1.03814064712, 1e-9, 'ball-first tilt at a quarter');
  close(ball.at(0.5 * TOUCH.ballFirst).omega, -0.69560656595, 1e-9, 'ball-first ω half-way');
  close(ball.at(0.5 * TOUCH.ballFirst).alpha, -3.33283624050, 1e-9, 'ball-first α half-way');
  close(ball.at(0.5 * TOUCH.ballFirst).rx, -2.02691431426, 1e-9, 'ball-first R_x half-way');
  close(ball.at(0.5 * TOUCH.ballFirst).ry, 20.2206395884, 1e-10, 'ball-first R_y half-way');
  close(ball.at(0.9 * TOUCH.ballFirst).kinetic, 6.37954215264, 1e-9, 'ball-first kinetic at nine tenths');
  // Off-centre, nine tenths of the way: tilt 12.537945°, ω 1.0213113 rad/s.
  const off = track(params(OFF_CENTRE));
  close(off.at(0.9 * TOUCH.offCentre).tilt, 12.53794492503, 1e-9, 'off-centre tilt');
  close(off.at(0.9 * TOUCH.offCentre).omega, 1.02131127118, 1e-9, 'off-centre ω');
  close(off.at(0.9 * TOUCH.offCentre).ry, 35.1144145076, 1e-10, 'off-centre R_y');
});

test('RK4 on I·φ″ = −g·D·cos φ agrees with the closed form until it lands', () => {
  for (const [name, p] of [['defaults', DEFAULTS], ['ball first', BALL_FIRST], ['three', THREE], ['clockwise', CLOCKWISE]]) {
    const tr = track(params(p));
    const { D, inertia, touchTime } = tr.setup;
    const f = ([phi, omega]) => [omega, (-9.81 * D * Math.cos(phi)) / inertia];
    let y = [0, 0];
    const h = touchTime / 4000;
    for (let i = 1; i <= 3990; i++) {
      y = rk4Step(y, h, f);
      if (i % 399 === 0) {
        const st = tr.at(i * h);
        close(st.phi, y[0], 1e-9, `${name}: φ at step ${i}`);
        close(st.omega, y[1], 1e-9, `${name}: ω at step ${i}`);
      }
    }
  }
});

test('it lands, stops and rests: the ground takes part of the load and the energy becomes heat', () => {
  // Defaults land after 1.231041 s; the run lasts half as long again, 1.846561 s. At rest the ground pushes
  // 9.81·0.3/2 = 1.4715 N up under the left end, and the pivot the rest: 49.05 − 1.4715 = 47.5785 N.
  // All 9.81·0.3·(1/3) = 0.981 J of potential energy is heat; A rests at (−0.9·cos ψ, 2/3 − 0.9/3).
  const tr = track(params(DEFAULTS));
  close(tr.horizon, 1.84656136057, 1e-9, 'horizon');
  for (const t of [TOUCH.defaults + 1e-9, tr.horizon, tr.horizon + 5]) {
    const st = tr.at(t);
    close(st.tilt, 19.47122063449, 1e-11, `tilt at rest, t = ${t}`);
    assert.equal(st.omega, 0);
    assert.equal(st.alpha, 0);
    assert.equal(st.torque, 0);
    close(st.ground, 1.4715, 1e-12, `ground push, t = ${t}`);
    close(st.ry, 47.5785, 1e-12, `pivot push, t = ${t}`);
    assert.equal(st.rx, 0);
    close(st.heat, 0.981, 1e-12, `heat, t = ${t}`);
    assert.equal(st.kinetic, 0);
    assert.equal(st.potential, 0);
    close(st.xA, -0.848528137424, 1e-11, 'A rests at x');
    close(st.yA, 0.366666666667, 1e-11, 'A rests at y');
    close(st.xB, 1.414213562373, 1e-11, 'B rests at x');
    close(st.yB, 1.166666666667, 1e-11, 'B rests at y');
  }
  // Just before it lands it still turns, at most √(2κ/3) = 0.5478622 rad/s, with no heat yet.
  const before = tr.at(TOUCH.defaults * (1 - 1e-9));
  assert.equal(before.heat, 0);
  assert.equal(before.ground, 0);
  close(before.omega, 0.5478621936, 1e-6, 'ω just before landing');
  close(tr.setup.touchOmega, 0.5478621936, 1e-9, 'ω on landing');
  close(tr.setup.released, 0.981, 1e-12, 'energy released');
  close(tr.setup.touch.push, 1.4715, 1e-12, 'ground push on landing');
  // B landing: N = 9.81·2.8/1.9 = 14.456842 N under B, the pivot 3·9.81 − 14.456842 = 14.973158 N.
  const ball = track(params(BALL_FIRST)).at(1);
  close(ball.ground, 14.4568421053, 1e-10, 'ground push under B');
  close(ball.ry, 14.9731578947, 1e-10, 'pivot push with B on the ground');
  close(ball.heat, 7.83078947368, 1e-10, 'ball-first heat: 9.81·2.8·0.2850877');
  close(ball.tilt, -16.56409206033, 1e-11, 'ball-first tilt at rest');
  // Off-centre the beam's centre rests at (0.5 − 0.5·cos ψ, 2/3 − 0.5·0.266667) = (0.018106, 0.533333).
  const off = track(params(OFF_CENTRE)).at(5);
  close(off.xBeam, 0.0181055901733, 1e-10, 'beam centre x at rest');
  close(off.yBeam, 0.533333333333, 1e-11, 'beam centre y at rest');
  // C sits on the beam too: three masses, C 0.2 m right of the pivot, rests at (0.3 + 0.2·cos ψ, 2/3 + 0.2·0.289855).
  const c = track(params(THREE)).at(5);
  close(c.xC, 0.491414109926, 1e-10, 'C rests at x');
  close(c.yC, 0.724637681159, 1e-10, 'C rests at y');
});

test('energy bookkeeping: potential + kinetic + heat is the energy released at every time, and heat never falls', () => {
  // Released: 9.81·|D|·sin ψ at landing. Defaults 0.981 J; B first 9.81·2.8·0.2850877 = 7.830789 J;
  // off-centre 9.81·2·0.266667 = 5.232 J; three masses 9.81·2.9·(4/6)/2.3 = 8.246087 J.
  for (const [p, released] of [[DEFAULTS, 0.981], [BALL_FIRST, 7.83078947368], [OFF_CENTRE, 5.232], [THREE, 8.24608695652]]) {
    const tr = track(params(p));
    let heat = 0;
    for (let i = 0; i <= 300; i++) {
      const t = (tr.horizon * i) / 300;
      const st = tr.at(t);
      const msg = `t = ${t}, ${JSON.stringify(p)}`;
      close(st.potential + st.kinetic + st.heat, released, 1e-9, `stores add up, ${msg}`);
      close(st.total, released, 1e-9, `total, ${msg}`);
      assert.ok(st.potential >= -1e-12 && st.kinetic >= 0 && st.heat >= 0, `stores are not negative, ${msg}`);
      assert.ok(st.heat >= heat, `heat never falls, ${msg}`);
      heat = st.heat;
    }
    close(tr.at(0).potential, released, 1e-12, 'all potential at the start');
  }
});

test('each graph curve and energy-bar store is exactly the one its label names, read from the right state value', () => {
  assert.deepEqual(graphs, [
    {
      title: 'Tilt against time',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'tilt', unit: '°' },
      series: [{ key: 'tilt', label: 'tilt', idea: 'position' }],
    },
    {
      title: 'Energy against time',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'E', unit: 'J' },
      series: [
        { key: 'potential', label: 'potential', idea: 'potential' },
        { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
        { key: 'heat', label: 'heat, sound', idea: 'heat' },
        { key: 'total', label: 'total', idea: 'total' },
      ],
    },
  ]);
  // No dashes or hatching: the tilt graph has one curve, and the four energy curves and three bar stores each have
  // their own idea, so their colours tell them apart.
  assert.deepEqual(energy, {
    unit: 'J',
    stores: [
      { key: 'potential', label: 'potential', idea: 'potential' },
      { key: 'kinetic', label: 'kinetic (turning)', idea: 'kinetic' },
      { key: 'heat', label: 'heat, sound', idea: 'heat' },
    ],
  });
  const read = (list, st) => Object.fromEntries(list.map((s) => [s.label, st[s.key]]));
  const [tilts, energies] = graphs;
  const expect = [
    // [case, t, time shown (−1: t itself), tilt curve (°), energy curves (J), bar stores (J)], worked above. Defaults:
    // all 0.981 J potential at the start; half-way through the 1.231041 s fall tilted 4.885469° with 0.730362 J
    // potential and 0.250638 J kinetic; at rest tilted 19.471221° with all 0.981 J as heat. Between them the three
    // moments tell every curve from every other. BALL_FIRST at rest: tilted −16.564092°, 7.830789 J of heat.
    [DEFAULTS, 0, -1, { tilt: 0 }, { potential: 0.981, kinetic: 0, 'heat, sound': 0, total: 0.981 }, { potential: 0.981, 'kinetic (turning)': 0, 'heat, sound': 0 }],
    [DEFAULTS, 0.5 * TOUCH.defaults, -1, { tilt: 4.88546898229 }, { potential: 0.73036166177, kinetic: 0.25063833823, 'heat, sound': 0, total: 0.981 }, { potential: 0.73036166177, 'kinetic (turning)': 0.25063833823, 'heat, sound': 0 }],
    [DEFAULTS, 10, 1.84656136057, { tilt: 19.47122063449 }, { potential: 0, kinetic: 0, 'heat, sound': 0.981, total: 0.981 }, { potential: 0, 'kinetic (turning)': 0, 'heat, sound': 0.981 }],
    [BALL_FIRST, 10, 0.624824133462, { tilt: -16.56409206033 }, { potential: 0, kinetic: 0, 'heat, sound': 7.83078947368, total: 7.83078947368 }, { potential: 0, 'kinetic (turning)': 0, 'heat, sound': 7.83078947368 }],
  ];
  for (const [o, t, shown, y, e, bar] of expect) {
    const st = track(params(o)).at(t);
    const msg = `t = ${t}, ${JSON.stringify(o)}`;
    // The time axis reads t, held at the end of the run (1.5 × the fall: 1.5·1.231041, 1.5·0.416549) past it.
    close(st[tilts.x.key], shown < 0 ? t : shown, 1e-9, `tilt graph x, ${msg}`);
    close(st[energies.x.key], shown < 0 ? t : shown, 1e-9, `energy graph x, ${msg}`);
    for (const [label, v] of Object.entries(read(tilts.series, st))) close(v, y[label], 1e-8, `tilt curve ${label}, ${msg}`);
    for (const [label, v] of Object.entries(read(energies.series, st))) close(v, e[label], 1e-8, `energy curve ${label}, ${msg}`);
    for (const [label, v] of Object.entries(read(energy.stores, st))) close(v, bar[label], 1e-8, `bar store ${label}, ${msg}`);
  }
});

test('the result rows carry their units and the none texts', () => {
  // Defaults, worked above: 2.943 N·m, 0.4502295 rad/s², 1.231041 s, 1.8 m, −0.06 m, 6.536667 kg·m², 4/6 m.
  assert.deepEqual(Object.fromEntries(resultRows('seesaw', seesawSummary(params(DEFAULTS)))), {
    'Net torque at the start (+ anticlockwise)': '2.943 N·m',
    'Which way it tips': 'left end down (anticlockwise)',
    'Angular acceleration at the start': '0.4502 rad/s²',
    'Time to touch the ground': '1.231 s',
    'Where B would balance it (from centre)': '1.8 m',
    'Centre of mass (from centre)': '-0.06 m',
    'Moment of inertia about the pivot': '6.537 kg·m²',
    'Height of the pivot (beamLength/6)': '0.6667 m',
  });
  // Balanced, B at 1.8: I = 1.62 + 1·3.24 + 2.666667 = 7.526667 kg·m², centre of mass (−1.8 + 1.8)/5 = 0.
  assert.deepEqual(Object.fromEntries(resultRows('seesaw', seesawSummary(params(BALANCED)))), {
    'Net torque at the start (+ anticlockwise)': '0 N·m',
    'Which way it tips': 'no: it balances',
    'Angular acceleration at the start': '0 rad/s²',
    'Time to touch the ground': 'never (it balances)',
    'Where B would balance it (from centre)': '1.8 m',
    'Centre of mass (from centre)': '0 m',
    'Moment of inertia about the pivot': '7.527 kg·m²',
    'Height of the pivot (beamLength/6)': '0.6667 m',
  });
  // CLOCKWISE, worked above: −37.7685 N·m, −1.8100643 rad/s², 0.6090728 s, 1.08 m, 0.627778 m, 20.865833 kg·m².
  assert.deepEqual(Object.fromEntries(resultRows('seesaw', seesawSummary(params(CLOCKWISE)))), {
    'Net torque at the start (+ anticlockwise)': '-37.77 N·m',
    'Which way it tips': 'right end down (clockwise)',
    'Angular acceleration at the start': '-1.81 rad/s²',
    'Time to touch the ground': '0.6091 s',
    'Where B would balance it (from centre)': '1.08 m',
    'Centre of mass (from centre)': '0.6278 m',
    'Moment of inertia about the pivot': '20.87 kg·m²',
    'Height of the pivot (beamLength/6)': '0.6667 m',
  });
  // On a 6 m beam the pivot is 6/6 = 1 m up; where B cannot balance it the row says so.
  const rows = Object.fromEntries(resultRows('seesaw', seesawSummary(params({ beamLength: 6, pivotPosition: -0.5, mass1: 10, position1: -2.9, mass2: 4, position2: 2, mass3: 6, position3: 1, beamMass: 3 }))));
  assert.equal(rows['Height of the pivot (beamLength/6)'], '1 m');
  assert.equal(Object.fromEntries(resultRows('seesaw', seesawSummary(params(OFF_CENTRE))))['Where B would balance it (from centre)'], 'nowhere on the beam');
});

test('a balanced beam stays level, also when its moments cancel only up to rounding', () => {
  // A 2·0.9 = 1.8 kg·m one way, B 1·1.8 = 1.8 kg·m the other: balanced. The pivot holds all 5·9.81 = 49.05 N.
  const s = seesawSummary(params(BALANCED));
  assert.equal(s.netTorque, 0);
  assert.equal(s.tips, 'no: it balances');
  assert.equal(s.angularAcceleration, 0);
  assert.equal(s.touchTime, null);
  close(s.balancePosition, 1.8, 1e-12, 'B already balances it');
  close(s.centreOfMass, 0, 1e-12, 'centre of mass over the pivot');
  const tr = track(params(BALANCED));
  assert.equal(tr.horizon, 2);
  for (const t of [0, 1, 2, 3]) {
    const st = tr.at(t);
    assert.equal(st.tilt, 0);
    assert.equal(st.omega, 0);
    assert.equal(st.torque, 0);
    assert.equal(st.ground, 0);
    close(st.ry, 49.05, 1e-12, `pivot push at t = ${t}`);
    assert.equal(st.kinetic + st.potential + st.heat + st.total, 0);
    assert.deepEqual([st.xA, st.yA, st.xB, st.yB], [-0.9, 4 / 6, 1.8, 4 / 6]);
  }
  // 3·0.7 = 2.0999999999999996 against 2.1·1: rounding noise, still balanced. 2.1·1.01 = 2.121 is a real
  // imbalance of 0.021 kg·m: it tips right.
  const noise = { mass1: 3, position1: -0.7, mass2: 2.1, position2: 1, beamMass: 0 };
  assert.equal(seesawSummary(params(noise)).tips, 'no: it balances');
  assert.equal(seesawSummary(params(noise)).netTorque, 0);
  assert.equal(seesawSummary(params({ ...noise, position2: 1.01 })).tips, 'right end down (clockwise)');
  close(seesawSummary(params({ ...noise, position2: 1.01 })).netTorque, -0.20601, 1e-9, '−9.81·0.021');
  // A small imbalance between big moments still tips: A and B 100 kg at ∓1.9 cancel (190 kg·m each way), and C
  // 0.1 kg at 0.2 m leaves D = 0.02 kg·m, 1 part in 19000 of them: −9.81·0.02 = −0.1962 N·m, right end down.
  const tiny = { mass1: 100, position1: -1.9, mass2: 100, position2: 1.9, mass3: 0.1, position3: 0.2, beamMass: 0 };
  assert.deepEqual(checkParams('seesaw', tiny), []);
  assert.equal(seesawSummary(params(tiny)).tips, 'right end down (clockwise)');
  close(seesawSummary(params(tiny)).netTorque, -0.1962, 1e-9, '−9.81·0.02');
});

test('a light beam with equal arms is an Atwood machine on a lever: α = (g/r)·(mA − mB)/(mA + mB)', () => {
  // A 100 kg at −1.9 m and B 0.1 kg at 1.9 m on a light beam: D = −1.9·99.9 = −189.81 kg·m, I = 3.61·100.1 = 361.361
  // kg·m², so α = 9.81·189.81/361.361 = (9.81/1.9)·(99.9/100.1) = 5.1528419 rad/s², just under g/r = 5.163158.
  const p = params({ mass1: 100, position1: -1.9, mass2: 0.1, position2: 1.9, beamMass: 0 });
  assert.deepEqual(checkParams('seesaw', p), []);
  close(seesawSummary(p).angularAcceleration, 5.15284189495, 1e-10, 'α = (g/r)·(mA − mB)/(mA + mB)');
  // A lands first, its centre dropped h = 2/3 − 1/8 = 0.5416667 m: ω²r² = 2gh·(99.9/100.1), ω = 1.7140665 rad/s.
  const set = seesawSetup(p);
  assert.equal(set.touch.by, 'A');
  close(set.touchOmega, 1.71406647697, 1e-10, 'ω when A lands');
  // At the start the pivot carries 4·g·mA·mB/(mA + mB) = 4·9.81·10/100.1 = 3.9200799 N, as an Atwood pulley does.
  close(track(p).at(0).ry, 3.92007992008, 1e-9, 'pivot push at the start');
});

test('Jacobi sn, cn, dn and the elliptic integral F agree with quadrature and known values', () => {
  // F(π/2 | ½) = K(1/√2) = Γ(¼)²/(4√π) = 1.8540746773013719. Others by Simpson's rule on ∫ dθ/√(1 − m·sin²θ).
  close(ellipticF(Math.PI / 2, 0.5), 1.8540746773013719, 1e-14, 'K(1/√2)');
  close(ellipticF(0.7, 0.5), 0.72877030571819, 1e-12, 'F(0.7 | 0.5)');
  close(ellipticF(1.2, 0.3), 1.27483276038661, 1e-12, 'F(1.2 | 0.3)');
  close(ellipticF(1, 0.9), 1.18850089946816, 1e-12, 'F(1 | 0.9)');
  close(ellipticF(0.6, 0), 0.6, 1e-14, 'F(φ | 0) = φ');
  // am(u | ½) found by bisection on the quadrature F, then sn = sin am, cn = cos am, dn = √(1 − ½ sn²).
  for (const [u, sn, cn, dn] of [[0.4, 0.384672195845939, 0.923053249679055, 0.96229603078862], [1.3, 0.920446474210017, 0.390868632809476, 0.759202966312155]]) {
    const j = jacobi(u, 0.5);
    close(j.sn, sn, 1e-12, `sn(${u})`);
    close(j.cn, cn, 1e-12, `cn(${u})`);
    close(j.dn, dn, 1e-12, `dn(${u})`);
  }
  // At the quarter period sn = 1, cn = 0, dn = √(1 − ½) = 0.7071068; with m = 0 they are sin, cos and 1.
  const quarter = jacobi(1.8540746773013719, 0.5);
  close(quarter.sn, 1, 1e-14, 'sn(K)');
  assert.ok(Math.abs(quarter.cn) < 1e-12, `cn(K) = ${quarter.cn}`);
  close(quarter.dn, Math.SQRT1_2, 1e-14, 'dn(K)');
  const plain = jacobi(0.8, 0);
  close(plain.sn, Math.sin(0.8), 1e-14, 'sn(u | 0)');
  close(plain.cn, Math.cos(0.8), 1e-14, 'cn(u | 0)');
  assert.equal(plain.dn, 1);
});

test('a mass or the pivot off the beam is refused, naming each one; C at 0 kg may sit anywhere', () => {
  // The 4 m beam reaches 2 m either side of its centre: 2 m is on it, 2.01 m is not.
  assert.deepEqual(checkParams('seesaw', { position1: -2 }), []);
  assert.deepEqual(checkParams('seesaw', { position2: 2 }), []);
  assert.deepEqual(checkParams('seesaw', { position1: 2.01 }), [
    'seesaw: position1 (2.01 m) is off the 4 m beam, which reaches 2 m either side of its centre. Move it to between -2 and 2 m, or raise beamLength.',
  ]);
  assert.deepEqual(checkParams('seesaw', { position1: -2.5, position2: 2.5 }), [
    'seesaw: position1 (-2.5 m) and position2 (2.5 m) are off the 4 m beam, which reaches 2 m either side of its centre. Move them to between -2 and 2 m, or raise beamLength.',
  ]);
  assert.deepEqual(checkParams('seesaw', { mass3: 0, position3: 3.9 }), []);
  const c = checkParams('seesaw', { mass3: 0.1, position3: 3.9 });
  assert.equal(c.length, 1);
  assert.match(c[0], /^seesaw: position3 \(3\.9 m\) is off the 4 m beam/);
  assert.deepEqual(checkParams('seesaw', { mass3: 0.1, position3: -2 }), []);
  // A shorter beam takes the default positions (−0.9 and 1.5 m) off it: 3 m keeps them, 2.9 m loses B.
  assert.deepEqual(checkParams('seesaw', { beamLength: 3 }), []);
  assert.match(checkParams('seesaw', { beamLength: 2.9 })[0], /^seesaw: position2 \(1\.5 m\) is off the 2\.9 m beam, which reaches 1\.45 m either side/);
  // The pivot too, and it is reported with the masses, before any other rule.
  assert.deepEqual(checkParams('seesaw', { pivotPosition: 2.01 }), [
    'seesaw: pivotPosition (2.01 m) is off the 4 m beam, which reaches 2 m either side of its centre. Move it to between -2 and 2 m, or raise beamLength.',
  ]);
  assert.deepEqual(checkParams('seesaw', { position1: 3, pivotPosition: 2.5 }), [
    'seesaw: position1 (3 m) and pivotPosition (2.5 m) are off the 4 m beam, which reaches 2 m either side of its centre. Move them to between -2 and 2 m, or raise beamLength.',
  ]);
});

test('the pivot may sit anywhere on the beam unless the end that goes down is nearer to it than a fifth of the beam', () => {
  // Defaults with the pivot 1.21 m either way: the long side goes down (D = 2·0.31 + 2.71 + 2·1.21 = 5.75 at −1.21;
  // −2·2.11 + 0.29 − 2·1.21 = −6.35 at 1.21), and that end reaches the ground: both are fine.
  assert.deepEqual(checkParams('seesaw', { pivotPosition: -1.21 }), []);
  assert.deepEqual(checkParams('seesaw', { pivotPosition: 1.21 }), []);
  // A lever with the pivot 0.4 m from B at the end: 3·0.4 = 1.2 = 1·1.2, balanced, so no end goes down.
  assert.deepEqual(checkParams('seesaw', { mass1: 1, position1: 0.3, mass2: 3, position2: 1.9, beamMass: 0, pivotPosition: 1.5 }), []);
  // B 20 kg at 1.9 pulls the right end down: D = 1·(−3.11) + 20·0.69 − 2·1.21 = 8.27 with the pivot at 1.21, leaving
  // that end 2 − 1.21 = 0.79 m from the pivot, under 4/5 = 0.8 m; at 1.2 it is 0.8 m, allowed.
  const right = { mass1: 1, position1: -1.9, mass2: 20, position2: 1.9 };
  assert.deepEqual(checkParams('seesaw', { ...right, pivotPosition: 1.2 }), []);
  assert.deepEqual(checkParams('seesaw', { ...right, pivotPosition: 1.21 }), [
    'seesaw: the right end goes down but is only 0.79 m from the pivot (pivotPosition = 1.21 m), too close to reach the ground at a readable tilt. Keep pivotPosition at most 1.2 m, so that end is at least a fifth of the beam away, or move weight so the left end goes down.',
  ]);
  // Mirrored: A 20 kg at −1.9, pivot −1.21: D = 20·(−0.69) + 1·3.11 + 2·1.21 = −8.27, the left end 0.79 m away.
  const left = { mass1: 20, position1: -1.9, mass2: 1, position2: 1.9 };
  assert.deepEqual(checkParams('seesaw', { ...left, pivotPosition: -1.2 }), []);
  assert.deepEqual(checkParams('seesaw', { ...left, pivotPosition: -1.21 }), [
    'seesaw: the left end goes down but is only 0.79 m from the pivot (pivotPosition = -1.21 m), too close to reach the ground at a readable tilt. Keep pivotPosition at least -1.2 m, so that end is at least a fifth of the beam away, or move weight so the right end goes down.',
  ]);
  // 3 m beam, B 20 kg at 1.4: 0.2·3 is 0.6000000000000001 in floating point, but a pivot at 0.9 m leaves the right
  // end 1.5 − 0.9 = 0.6 m = 3/5 m away, on the limit, not past it; 0.91 m leaves 0.59 m.
  const short = { beamLength: 3, mass1: 1, position1: -1.4, mass2: 20, position2: 1.4 };
  assert.deepEqual(checkParams('seesaw', { ...short, pivotPosition: 0.9 }), []);
  assert.match(checkParams('seesaw', { ...short, pivotPosition: 0.91 })[0], /^seesaw: the right end goes down but is only 0\.59 m from the pivot \(pivotPosition = 0\.91 m\).* Keep pivotPosition at most 0\.9 m,/);
});

test('two balls closer than a ball is wide are refused, naming both and how far apart they must be', () => {
  // Balls are 2·4/32 = 0.25 m across on the 4 m beam. A at −0.9 and B at −1: 0.1 m apart.
  assert.deepEqual(checkParams('seesaw', { position2: -1 }), [
    'seesaw: balls A (position1 = -0.9 m) and B (position2 = -1 m) are 0.1 m apart, but each is 0.25 m across (a sixteenth of beamLength). Move them at least 0.25 m apart.',
  ]);
  // 0.25 m apart they just touch, allowed; 0.24 m is refused.
  assert.deepEqual(checkParams('seesaw', { position2: -0.65 }), []);
  assert.equal(checkParams('seesaw', { position2: -0.66 }).length, 1);
  // C counts only when it is there; on an 8 m beam the balls are 0.5 m across.
  assert.deepEqual(checkParams('seesaw', { mass3: 0, position3: 1.5 }), []);
  assert.match(checkParams('seesaw', { mass3: 1, position3: 1.6 })[0], /^seesaw: balls B \(position2 = 1\.5 m\) and C \(position3 = 1\.6 m\) are 0\.1 m apart/);
  assert.match(checkParams('seesaw', { beamLength: 8, position2: -0.5 })[0], /are 0\.4 m apart, but each is 0\.5 m across/);
});

test('a ball too near the pivot is refused: it would sit in the stand, or run into it as its side goes down', () => {
  // The stand's faces rise at atan((ℓ/6)/(ℓ/16)) = atan(8/3) = 69.444° (sine 8/√73 = 0.936329). A ball of radius
  // 0.125 m clears a face while its centre is 0.125/0.936329 = √73/64 = 0.1335 m from the pivot on a level beam. On
  // the side that goes down, the gap to the face shrinks to d·sin(69.444° − ψ), least at the landing: for ψ =
  // asin(1/3) = 19.471° that needs d ≥ 0.125/sin(49.973°) = 0.125·√73/(16√2/3 − 1) = 0.16324 m.
  // C 1 kg at 0.1 m with the defaults: D = −1.8 + 1.5 + 0.1 = −0.2, the left end goes down and C rises: 0.1 < 0.1335.
  assert.deepEqual(checkParams('seesaw', { mass3: 1, position3: 0.1 }), [
    'seesaw: ball C (position3 = 0.1 m) is 0.1 m from the pivot and would overlap the stand. Keep it at least 0.1335 m from the pivot (pivotPosition = 0 m).',
  ]);
  // C at 0.15 m rises (D = −0.15): clear. C at −0.15 m goes down with the left side (D = −0.45): 0.15 < 0.16324.
  assert.deepEqual(checkParams('seesaw', { mass3: 1, position3: 0.15 }), []);
  assert.deepEqual(checkParams('seesaw', { mass3: 1, position3: -0.15 }), [
    'seesaw: ball C (position3 = -0.15 m) is 0.15 m from the pivot and would run into the stand as the beam tips. Keep it at least 0.1632 m from the pivot (pivotPosition = 0 m).',
  ]);
  assert.deepEqual(checkParams('seesaw', { mass3: 1, position3: -0.17 }), []);
  // Pivot 0.5: the left end, 2.5 m out, lands at asin(0.266667) = 15.466°, so C at 0.4 (0.1 m left of the pivot,
  // D = −2.8 + 1 − 0.1 − 1 = −2.9) needs 0.125/sin(53.978°) = 0.15455 m.
  assert.deepEqual(checkParams('seesaw', { pivotPosition: 0.5, mass3: 1, position3: 0.4 }), [
    'seesaw: ball C (position3 = 0.4 m) is 0.1 m from the pivot and would run into the stand as the beam tips. Keep it at least 0.1546 m from the pivot (pivotPosition = 0.5 m).',
  ]);
  // A balanced beam stays level, so a ball 0.14 m out is clear on either side: 1·0.14 = 0.1·1.4.
  assert.deepEqual(checkParams('seesaw', { mass1: 1, position1: -0.14, mass2: 0.1, position2: 1.4, beamMass: 0 }), []);
});

test('the track is finite and in range everywhere on the slider ranges, before, during and after the run', () => {
  const keys = Object.keys(spec.params);
  const levels = keys.map((k) => {
    const { min, max } = spec.params[k];
    return [min, (min + max) / 2, max];
  });
  const combos = [];
  // Every corner and middle of the grid (3⁹ = 19683 combinations; most put a mass off a short beam and are refused),
  // then a deterministic scatter of in-range values on the sliders' steps, the positions and the pivot on the beam.
  for (let n = 0; n < 3 ** keys.length; n++) {
    let rest = n;
    combos.push(
      Object.fromEntries(
        keys.map((k, i) => {
          const v = levels[i][rest % 3];
          rest = Math.floor(rest / 3);
          return [k, v];
        }),
      ),
    );
  }
  let seed = 12345;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let n = 0; n < 3000; n++) {
    const c = Object.fromEntries(
      keys.map((k) => {
        const { min, max, step } = spec.params[k];
        return [k, Number((min + Math.round((rand() * (max - min)) / step) * step).toFixed(2))];
      }),
    );
    for (const k of ['position1', 'position2', 'position3', 'pivotPosition']) c[k] = Number(((rand() - 0.5) * c.beamLength).toFixed(2));
    combos.push(c);
  }
  // A point's distance from the segment a–b.
  const apart = ([px, py], [ax, ay], [bx, by]) => {
    const [dx, dy] = [bx - ax, by - ay];
    const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - ax - u * dx, py - ay - u * dy);
  };
  let accepted = 0;
  let tipping = 0;
  for (const c of combos) {
    if (checkParams('seesaw', c).length > 0) continue;
    accepted++;
    const p = params(c);
    const tr = track(p);
    if (!tr.setup.balanced) tipping++;
    const msg = JSON.stringify(c);
    assert.ok(Number.isFinite(tr.horizon) && tr.horizon > 0, `horizon ${tr.horizon} for ${msg}`);
    for (const t of [-1, 0, 0.13 * tr.horizon, 0.5 * tr.horizon, 0.66 * tr.horizon, 0.999 * tr.horizon, tr.horizon, tr.horizon + 1]) {
      const st = tr.at(t);
      for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} is ${v} at t = ${t}, ${msg}`);
      // at(t) clamps the time to the run, so the graphs' time axis never leaves [0, horizon].
      assert.ok(st.t >= 0 && st.t <= tr.horizon, `t ${st.t} for t = ${t}, horizon ${tr.horizon}`);
      // It never tips past the steepest landing, asin(5/6) = 56.44°, and the pivot only ever pushes up.
      assert.ok(Math.abs(st.tilt) <= 56.45, `tilt ${st.tilt} at t = ${t}, ${msg}`);
      assert.ok(st.ry >= -1e-9 * tr.setup.totalWeight, `pivot push ${st.ry} at t = ${t}, ${msg}`);
    }
    // What the refusals promise, checked as plain geometry at the start and at rest (the tilt only grows in between):
    // each ball (radius L/32) keeps clear of the others, of the stand's faces (from the pivot, L/6 up, to the ground
    // L/16 either side) and of the ground, and neither end of the beam goes below the ground.
    const L = p.beamLength;
    const [H, rho, foot, slack] = [L / 6, L / 32, L / 16, 1e-9 * L];
    for (const t of [0, tr.horizon]) {
      const st = tr.at(t);
      const balls = ['A', 'B', 'C'].filter((name, i) => p[`mass${i + 1}`] > 0).map((name) => [st[`x${name}`], st[`y${name}`]]);
      for (const [i, P] of balls.entries()) {
        for (const side of [-1, 1]) assert.ok(apart(P, [p.pivotPosition, H], [p.pivotPosition + side * foot, 0]) >= rho - slack, `ball ${i} in the stand at t = ${t}, ${msg}`);
        assert.ok(P[1] >= rho - slack, `ball ${i} below the ground at t = ${t}, ${msg}`);
        for (const Q of balls.slice(i + 1)) assert.ok(Math.hypot(P[0] - Q[0], P[1] - Q[1]) >= 2 * rho - slack, `balls overlap, ${msg}`);
      }
      for (const e of [-1, 1]) assert.ok(st.yBeam + e * (L / 2) * Math.sin(st.phi) >= -slack, `an end below the ground at t = ${t}, ${msg}`);
    }
    const s = seesawSummary(p);
    for (const key of ['netTorque', 'angularAcceleration', 'centreOfMass', 'inertia', 'pivotHeight']) assert.ok(Number.isFinite(s[key]), `${key} for ${msg}`);
    assert.ok(s.touchTime === null || (Number.isFinite(s.touchTime) && s.touchTime > 0), `touch time for ${msg}`);
    // The notes' two sums subtract to the margin they print, and that rounds to the net torque's four figures (17.66 −
    // 14.72 would not give 2.943; 241.95 for 241.9538 rounds to 242).
    if (!tr.setup.balanced) {
      const [first, second] = notes(p, s, { track: tr });
      const [anti, clock = 0] = [...first.matchAll(/= (-?[\d.]+) N·m/g)].map((m) => Number(m[1]));
      const by = Number(second.match(/wins by ([\d.]+) N·m/)[1]);
      assert.ok(Math.abs(Math.abs(anti - clock) - by) <= 1e-9 * by, `sums ${anti} and ${clock} do not differ by ${by}: ${first} ${msg}`);
      const half = 0.5 * 10 ** (Math.floor(Math.log10(Math.abs(s.netTorque))) - 3);
      assert.ok(Math.abs(by - Math.abs(s.netTorque)) <= half * (1 + 1e-9), `margin ${by} for net torque ${s.netTorque}, ${msg}`);
    }
  }
  assert.ok(accepted > 1500 && tipping > 1000, `only ${accepted} accepted, ${tipping} tipping`);
});

test('the live rows carry units, the tilt in degrees; at rest the pivot and the ground share the weight', () => {
  const rows = liveRows('seesaw', track(params(DEFAULTS)).at(0.5 * TOUCH.defaults));
  assert.deepEqual(
    rows.map(([, value]) => value),
    ['4.885°', '0.2769 rad/s', '2.932 N·m', '48.92 N', '0 N'],
  );
  // Resting: 47.5785 N on the pivot and 1.4715 N on the ground, together the 49.05 N weight.
  const rest = liveRows('seesaw', track(params(DEFAULTS)).at(10));
  assert.deepEqual(rest.map(([, value]) => value), ['19.47°', '0 rad/s', '0 N·m', '47.58 N', '1.472 N']);
  // Tipping clockwise the torque is negative: −9.81·3.85 = −37.7685 N·m at the start, when the pivot pushes
  // 9·9.81 − 9.81·3.85²/20.865833 = 88.29 − 6.968748 = 81.321252 N. At rest B is on the ground, tilted
  // −asin(0.3282828) = −19.164583°: the ground takes 9.81·3.85/1.65 = 22.89 N and the pivot 88.29 − 22.89 = 65.4 N.
  const cw = track(params(CLOCKWISE));
  assert.deepEqual(liveRows('seesaw', cw.at(0)).map(([, value]) => value), ['0°', '0 rad/s', '-37.77 N·m', '81.32 N', '0 N']);
  assert.deepEqual(liveRows('seesaw', cw.at(10)).map(([, value]) => value), ['-19.16°', '0 rad/s', '0 N·m', '65.4 N', '22.89 N']);
});

const page = (o) => {
  const p = params(o);
  const s = seesawSummary(p);
  return { notes: notes(p, s, { track: track(p) }), describe: describe(p, s) };
};

test('the notes give each side’s moments, which way it goes, how to balance it and where it lands, worked from the numbers', () => {
  // Defaults: A 2·9.81 = 19.62 N × 0.9 m = 17.658 N·m one way, B 9.81 N × 1.5 m = 14.715 N·m the other (the beam
  // acts at the pivot). The difference, 2.943 N·m, is the net torque, so both sums show three decimals.
  assert.deepEqual(page(DEFAULTS).notes, [
    'Moments about the pivot: anticlockwise A 19.62 N × 0.9 m = 17.658 N·m; clockwise B 9.81 N × 1.5 m = 14.715 N·m.',
    'Anticlockwise wins by 2.943 N·m, so the left end goes down. B at 1.8 m, or the pivot under the centre of mass at -0.06 m, would balance it.',
    'The left end hits the ground, 0.6667 m below the pivot, after 1.231 s; its 0.981 J becomes heat and sound.',
  ]);
  // CLOCKWISE: A 29.43 N × 1.4 m = 41.202 and the beam 9.81 N × 0.2 m = 1.962 (its centre 0.2 m left of the pivot)
  // make 43.164 N·m; B 49.05 N × 1.65 m = 80.9325 N·m. To two decimals 80.93 − 43.16 = 37.77, the net torque.
  // B lands: 9.81·3.85·0.3282828 = 12.39875 J.
  assert.deepEqual(page(CLOCKWISE).notes, [
    'Moments about the pivot: anticlockwise A 29.43 N × 1.4 m + beam 9.81 N × 0.2 m = 43.16 N·m; clockwise B 49.05 N × 1.65 m = 80.93 N·m.',
    'Clockwise wins by 37.77 N·m, so the right end goes down. B at 1.08 m, or the pivot under the centre of mass at 0.6278 m, would balance it.',
    'Ball B (radius 0.125 m) hits the ground, 0.6667 m below the pivot, after 0.6091 s; its 12.4 J becomes heat and sound.',
  ]);
  // Balanced: one sum for both sides. A 19.62 N × 0.9 m = B 9.81 N × 1.8 m = 17.658 N·m; 5 kg weighs 49.05 N.
  assert.deepEqual(page(BALANCED).notes, [
    'Moments about the pivot: anticlockwise A 19.62 N × 0.9 m, clockwise B 9.81 N × 1.8 m, each side 17.66 N·m.',
    'They cancel, so it stays level, and the pivot holds up all 49.05 N.',
  ]);
  // Balanced off-centre, pivot 0.5: A 2 kg at −1 and the 2 kg beam, 19.62 N × 1.5 m + 19.62 N × 0.5 m = 39.24 N·m,
  // against B 4 kg at 1.5, 39.24 N × 1 m. 8 kg weighs 78.48 N.
  assert.deepEqual(page({ pivotPosition: 0.5, mass1: 2, position1: -1, mass2: 4, position2: 1.5 }).notes, [
    'Moments about the pivot: anticlockwise A 19.62 N × 1.5 m + beam 19.62 N × 0.5 m, clockwise B 39.24 N × 1 m, each side 39.24 N·m.',
    'They cancel, so it stays level, and the pivot holds up all 78.48 N.',
  ]);
  // Pivot 0.5, light beam, A 1 kg at −1.3, B 1 kg at 1.5: 9.81 N × 1.8 m = 17.658 against 9.81 N × 1 m = 9.81, net
  // 7.848 N·m. B would need 2.3 m (off the beam); the centre of mass is (−1.3 + 1.5)/2 = 0.1 m. The end, 2.5 m out,
  // lands after 0.5407231 s, releasing 7.848·(2/3)/2.5 = 2.0928 J.
  assert.deepEqual(page({ mass1: 1, position1: -1.3, mass2: 1, position2: 1.5, beamMass: 0, pivotPosition: 0.5 }).notes, [
    'Moments about the pivot: anticlockwise A 9.81 N × 1.8 m = 17.658 N·m; clockwise B 9.81 N × 1 m = 9.81 N·m.',
    'Anticlockwise wins by 7.848 N·m, so the left end goes down. B cannot balance it anywhere on the beam, but the pivot under the centre of mass, at 0.1 m, would.',
    'The left end hits the ground, 0.6667 m below the pivot, after 0.5407 s; its 2.093 J becomes heat and sound.',
  ]);
  // B 1.5 kg at 0.3 m: 14.715 N × 0.3 m = 4.4145 N·m, which the computer holds as 4.41449999…. Rounded to three
  // decimals like A's 17.658, the tie goes up as on paper: 4.415 N·m.
  assert.equal(
    page({ mass1: 4, position1: -0.45, mass2: 1.5, position2: 0.3, beamMass: 0, beamLength: 4.9 }).notes[0],
    'Moments about the pivot: anticlockwise A 39.24 N × 0.45 m = 17.658 N·m; clockwise B 14.72 N × 0.3 m = 4.415 N·m.',
  );
  // What is in the way, from the fixes test: ball C where B would go (C 0.5 kg at 1.2: 4.905 N × 1.2 m = 5.886 N·m,
  // so clockwise 14.715 + 5.886 = 20.601 N·m; centre of mass 0.3/5.5 = 0.054545 m; lands after 1.297068 s) …
  assert.deepEqual(page({ mass3: 0.5, position3: 1.2 }).notes, [
    'Moments about the pivot: anticlockwise A 19.62 N × 0.9 m = 17.658 N·m; clockwise B 9.81 N × 1.5 m + C 4.905 N × 1.2 m = 20.601 N·m.',
    'Clockwise wins by 2.943 N·m, so the right end goes down. B at 1.2 m (ball C is in the way there), or the pivot under the centre of mass at 0.05455 m, would balance it.',
    'The right end hits the ground, 0.6667 m below the pivot, after 1.297 s; its 0.981 J becomes heat and sound.',
  ]);
  // … the stand where B would go (B 9.81 N × 2 m + beam 19.62 N × 0.5 m = 29.43 against A 9.81 N × 1 m) …
  assert.equal(page({ mass1: 1, position1: 1.5, mass2: 1, position2: -1.5, pivotPosition: 0.5 }).notes[1], 'Anticlockwise wins by 19.62 N·m, so the left end goes down. B at 0.5 m (the stand is in the way there), or the pivot under the centre of mass at 0 m, would balance it.');
  // … and ball C where the pivot would go (19.62 N × 1.4 m + 9.81 N × 0.6 m + 19.62 N × 0.5 m = 27.468 + 5.886 + 9.81
  // = 43.164 N·m against 9.81 N·m: 43.16 − 9.81 = 33.35, the net torque 33.354 to four figures).
  assert.deepEqual(page({ pivotPosition: 0.5, mass3: 1, position3: -0.1 }).notes.slice(0, 2), [
    'Moments about the pivot: anticlockwise A 19.62 N × 1.4 m + C 9.81 N × 0.6 m + beam 19.62 N × 0.5 m = 43.16 N·m; clockwise B 9.81 N × 1 m = 9.81 N·m.',
    'Anticlockwise wins by 33.35 N·m, so the left end goes down. B cannot balance it anywhere on the beam, but the pivot under the centre of mass, at -0.06667 m (ball C is in the way there), would.',
  ]);
});

test('the description names the beam, the pivot and its height, the masses and what happens', () => {
  // The defaults' ground push, 1.4715 N, would be 1.4715·(0.07·4/19.62) = 0.021 m long beside 19.62 N's 0.28 m, so it
  // is drawn 0.03·4 = 0.12 m long and starred.
  assert.equal(
    page(DEFAULTS).describe,
    "Side view of a 4 m beam of mass 2 kg on a pivot at its centre, 0.6667 m above the ground, with A (2 kg) at -0.9 m, B (1 kg) at 1.5 m (positions from the beam's centre, + to the right; each mass is a ball 0.25 m across). The net torque at the start is 2.943 N·m (+ anticlockwise), so the left end goes down; that end touches the ground after 1.231 s, tilted 19.47°. Arrows show each weight, the pivot's push R and, once it lands, the ground's push N; dimension lines give the pivot's height and, under the ground, each lever arm from the pivot. Arrows marked * are drawn longer than to scale. A dashed ball on the beam marks where B would balance it, 1.8 m from the centre. The balls darken with kinetic energy.",
  );
  // 6 m beam, pivot 0.5 m left of centre and 6/6 = 1 m up; A lands first (sin ψ = (1 − 0.1875)/2.4 = 0.3385417).
  const left = page({ beamLength: 6, pivotPosition: -0.5, mass1: 10, position1: -2.9, mass2: 4, position2: 2, mass3: 6, position3: 1, beamMass: 3 }).describe;
  assert.ok(left.startsWith('Side view of a 6 m beam of mass 3 kg on a pivot 0.5 m left of its centre, 1 m above the ground, with A (10 kg) at -2.9 m, B (4 kg) at 2 m, C (6 kg) at 1 m'), left);
  assert.ok(left.includes('so the left end goes down; ball A touches the ground first after 1.462 s, tilted 19.79°.'), left);
  // Balanced: no ghost ball, no ground push, no glow.
  assert.ok(page(BALANCED).describe.endsWith("The moments about the pivot cancel, so it stays level. Arrows show each weight and the pivot's push R; dimension lines give the pivot's height and, under the ground, each lever arm from the pivot."), page(BALANCED).describe);
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('seesaw', params).find((q) => q.id === id);

test('the seesaw lesson answers from the physics at the defaults', () => {
  // A: 2 kg at −0.9 m turns it anticlockwise with 2·9.81·0.9 = 17.66 N·m; B: 1 kg at 1.5 m clockwise with 14.72 N·m.
  // At 1.8 m B gives 17.66 N·m too, so it balances. The beam's weight acts over the pivot. Doubled, the net torque
  // 2.943 N·m doubles, and so does I = 2·0.81 + 2.25 + 2·16/12: the touch-down time stays 1.231 s (found by stepping
  // I·ψ'' = g·|D|·cos ψ to sin ψ = (4/6)/2).
  assert.deepEqual(lesson('seesaw').map((q) => [q.id, q.answer]), [['moveB', 'level'], ['heavierBeam', 'left'], ['allHeavier', 'same']]);
  assert.match(asked({}, 'moveB').explain, /With B at 1\.8 m, the anticlockwise moments add up to 17\.66 N·m and the clockwise ones to 17\.66 N·m, so they cancel and it stays level\.$/);
  assert.match(asked({}, 'heavierBeam').explain, /^The beam's weight acts at its middle, right over the pivot, so it turns nothing\. .*so the left end goes down\.$/);
  assert.match(asked({}, 'allHeavier').explain, /^It touches the ground after 1\.231 s both times\. .*\(5\.886 N·m instead of 2\.943 N·m\)/);
  // Each question in full. C is 0 kg, so doubling every mass changes A, B and the beam only. B's 9.81·1.5 = 14.715
  // N·m is a tie at four figures, stored just under it, and prints as 14.72, as on paper.
  const ENDS = [['left', 'tips left'], ['level', 'stays level'], ['right', 'tips right']];
  const ABOUT = 'Let go from level, the seesaw…';
  assert.deepEqual(lesson('seesaw').map(({ id, ask, about, options, changes }) => ({ id, ask, about, options, changes })), [
    { id: 'moveB', ask: 'Move B 0.3 m to the right.', about: ABOUT, options: ENDS, changes: [{ key: 'position2', from: 1.5, to: 1.8 }] },
    { id: 'heavierBeam', ask: 'Make the beam twice as heavy.', about: ABOUT, options: ENDS, changes: [{ key: 'beamMass', from: 2, to: 4 }] },
    {
      id: 'allHeavier',
      ask: 'Make every mass twice as heavy, the beam too.',
      about: 'The time it takes to touch the ground…',
      options: [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']],
      changes: [{ key: 'mass1', from: 2, to: 4 }, { key: 'mass2', from: 1, to: 2 }, { key: 'beamMass', from: 2, to: 4 }],
    },
  ]);
  assert.equal(asked({}, 'moveB').explain, 'Each weight turns the beam by its weight times its distance from the pivot. With B at 1.8 m, the anticlockwise moments add up to 17.66 N·m and the clockwise ones to 17.66 N·m, so they cancel and it stays level.');
  assert.match(asked({}, 'heavierBeam').explain, /^The beam's weight acts at its middle, right over the pivot, so it turns nothing\. The anticlockwise moments add up to 17\.66 N·m and the clockwise ones to 14\.72 N·m, so the left end goes down\.$/);
  assert.equal(asked({}, 'allHeavier').explain, 'It touches the ground after 1.231 s both times. Doubling every mass doubles the net torque that tips it (5.886 N·m instead of 2.943 N·m), but it also doubles how hard the seesaw is to set turning, so it tips just as fast.');
  // The verdict the page writes, the question's start and the answer: one plain sentence.
  const verdict = (q) => `${q.about.replace(/…$/, '')} ${Object.fromEntries(q.options)[q.answer]}.`;
  assert.equal(verdict(asked({}, 'moveB')), 'Let go from level, the seesaw stays level.');
  assert.equal(verdict(asked({}, 'heavierBeam')), 'Let go from level, the seesaw tips left.');
});

test('a move that leaves the moments within 2% of their sum is too close to call, so it is not asked', () => {
  // Defaults: A turns it anticlockwise with 2·9.81·0.9 = 17.658 N·m. B (1 kg) moved 0.3 m to 1.75 m turns it the
  // other way with 9.81·1.75 = 17.1675 N·m: 0.4905 less, 1.41% of their 34.8255 N·m sum, so moveB is not asked.
  // To 1.73 m: 16.9713 N·m, 0.6867/34.6293 = 1.98%, still not; to 1.72 m: 16.8732 N·m, 0.7848/34.5312 = 2.27%, asked.
  assert.equal(asked({ position2: 1.45 }, 'moveB'), undefined);
  assert.equal(asked({ position2: 1.43 }, 'moveB'), undefined);
  const q = asked({ position2: 1.42 }, 'moveB');
  assert.equal(q.answer, 'left');
  assert.match(q.explain, /With B at 1\.72 m, the anticlockwise moments add up to 17\.66 N·m and the clockwise ones to 16\.87 N·m, so the left end goes down\.$/);
});

test('the seesaw lesson answers from the physics at other settings', () => {
  // 5 m beam of 1.5 kg on a pivot 0.3 m right of centre; A 3 kg at −1, B 2 kg at 0.8, C 1 kg at 1.6. Anticlockwise:
  // A 3·9.81·1.3 = 38.26 plus the beam 1.5·9.81·0.3 = 4.415, 42.67 N·m; clockwise: C 1·9.81·1.3 = 12.75 plus B at
  // 1.1 m 2·9.81·0.8 = 15.7: 28.45 N·m. A 3 kg beam: 47.09 N·m against 22.56 N·m. All doubled: 0.5631 s both times.
  const p = { mass1: 3, position1: -1, mass2: 2, position2: 0.8, mass3: 1, position3: 1.6, beamMass: 1.5, pivotPosition: 0.3, beamLength: 5 };
  assert.deepEqual(lesson('seesaw', p).map((q) => [q.id, q.answer]), [['moveB', 'left'], ['heavierBeam', 'left'], ['allHeavier', 'same']]);
  // B's 1.1 m is from the centre; its arm is 1.1 − 0.3 = 0.8 m, the distance the sentence before speaks of.
  assert.match(asked(p, 'moveB').explain, /With B at 1\.1 m from the centre \(0\.8 m from the pivot\), the anticlockwise moments add up to 42\.67 N·m and the clockwise ones to 28\.45 N·m, so the left end goes down\.$/);
  assert.match(asked(p, 'heavierBeam').explain, /0\.3 m to the left of the pivot, .*add up to 47\.09 N·m and the clockwise ones to 22\.56 N·m/);
  assert.match(asked(p, 'allHeavier').explain, /^It touches the ground after 0\.5631 s both times\. .*\(40\.22 N·m instead of 20\.11 N·m\)/);
  // A at −0.8 m: 15.7 N·m anticlockwise, and B at 1.8 m 17.66 N·m clockwise, so the right end goes down.
  assert.equal(asked({ position1: -0.8 }, 'moveB').answer, 'right');
  // No beam mass to double; a balanced seesaw never touches down, so there is nothing to time.
  assert.equal(asked({ beamMass: 0 }, 'heavierBeam'), undefined);
  assert.equal(asked({ position2: 1.8 }, 'allHeavier'), undefined);
});

test('twice every mass is asked only while the masses played are all twice as heavy, which keeps the time', () => {
  // A tool call off the 0.1 kg steps: 5.13, 3.56 and 6.57 kg land on 10.3, 7.1 and 13.1 kg, each within 1% of twice.
  // The net moment goes from 5.13·(−1.05) + 3.56·1.34 = −0.6161 kg·m to 10.3·(−1.05) + 7.1·1.34 = −1.301 kg·m (2.112
  // times), the moment of inertia from 5.13·1.05² + 3.56·1.34² + 6.57·5.2²/12 = 26.85 kg·m² to 53.62 kg·m² (1.997
  // times), so it touches down after 1.693 s, not 1.741 s both times.
  assert.equal(asked({ mass1: 5.13, position1: -1.05, mass2: 3.56, position2: 1.34, mass3: 0, beamMass: 6.57, pivotPosition: 0, beamLength: 5.2 }, 'allHeavier'), undefined);
  // −2.45 + 2.04·1.2 = −0.002 kg·m. B lands on 4.1 kg, not 4.08: −4.9 + 4.1·1.2 = +0.02 kg·m, so it even tips the other
  // way, after 7.491 s instead of 16.74 s.
  assert.equal(asked({ mass1: 2.45, position1: -1, mass2: 2.04, position2: 1.2 }, 'allHeavier'), undefined);
});

test('the seesaw cheat sheet works its example from the physics module', () => {
  const p = withDefaults('seesaw');
  const lines = sheet.example(p, summary(p));
  assert.equal(lines[0], 'A 4 m seesaw of 2 kg rests on a pivot at its middle. A (2 kg) sits 0.9 m left of the middle and B (1 kg) 1.5 m right of it. Which way does it tip?');
  assert.match(lines[1], /^Each weight turns it by weight × distance from the pivot: A turns it anticlockwise with 19\.62 N × 0\.9 m = 17\.66 N·m; B turns it clockwise with 9\.81 N × 1\.5 m = 14\.72 N·m\.$/);
  assert.equal(lines[2], 'Net torque τ = 2.943 N·m (+ is anticlockwise): left end down (anticlockwise).');
  assert.equal(lines[3], 'B would balance it at 1.8 m from the middle; as it is, it touches the ground after 1.231 s.');
  // The unit of every symbol; the angular acceleration is written d²φ/dt², as in the formula.
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [
    ['τ', 'N·m'], ['g', 'm/s²'], ['φ', 'rad'], ['m_i', 'kg'], ['x_i', 'm'], ['p', 'm'], ['Σ', ''], ['I', 'kg·m²'], ['d²φ/dt²', 'rad/s²'], ['t', 's'], ['M', 'kg'], ['ℓ', 'm'],
  ]);
});

test('the formula writes the angular acceleration as d²φ/dt², with no dots to sink into the φ', () => {
  // Chromium draws an accent's two dots into the top of the φ, so Iφ̈ = τ printed like Iφ = τ.
  assert.ok(!formula.includes('<mover'), formula);
  assert.ok(formula.includes('<mi>I</mi><mfrac><mrow><msup><mi>d</mi><mn>2</mn></msup><mi>φ</mi></mrow><mrow><mi>d</mi><msup><mi>t</mi><mn>2</mn></msup></mrow></mfrac><mo>=</mo><mi>τ</mi>'), formula);
});

test('the seesaw assumptions say the masses are fixed to the beam', () => {
  // The balls stay put on a beam tilted up to 56°; a free bead would slide off at g·sin φ.
  assert.equal(assumptions.length, 5);
  assert.equal(assumptions[0], 'The beam is thin, stiff and even, and each mass is a point on its centre line.');
  assert.ok(assumptions.includes('The masses are fixed to the beam: they do not slide or roll as it tips.'));
});

// A stand-in for the page's drawing kit: it draws nothing, but keeps each label with the object it hangs on, so a
// test can tell which labels show. As on the page, a label shows while its object and all its parents are visible.
function sketchKit() {
  const any = new Proxy(function () {}, { get: () => any, set: () => true, apply: () => any, construct: () => any });
  const labels = [];
  const node = (parent = null) => ({ visible: true, parent });
  const layer = (group) => {
    const own = { object: group, group, label: (text) => labels.push({ text, object: group }), show: (on) => (group.visible = on) };
    return new Proxy(own, { get: (t, key) => (key in t ? t[key] : any) });
  };
  const plane = node();
  const own = {
    paper: layer(node()),
    part: ({ parent = plane } = {}) => layer(node(parent)),
    label: (object, at, text) => (labels.push({ text, object }), any),
    arrow: ({ label } = {}) => {
      const arrow = layer(node(plane));
      if (label) labels.push({ text: label, object: arrow.group });
      arrow.set = (ox, oy, vx, vy) => (arrow.group.visible = Math.hypot(vx, vy) > 0);
      return arrow;
    },
  };
  const fig = new Proxy(own, { get: (t, key) => (key in t ? t[key] : any) });
  const shows = (o) => {
    for (; o && o !== any; o = o.parent) if (!o.visible) return false;
    return true;
  };
  return { kit: { figure: () => fig }, shown: () => labels.filter((l) => shows(l.object)).map((l) => l.text) };
}

test('the note on starred arrows shows only while a starred arrow does', () => {
  const NOTE = '* drawn longer than to scale';
  const run = (o) => {
    const p = params(o);
    const tr = track(p);
    const { kit, shown } = sketchKit();
    const scene = build(kit, p, { track: tr, summary: seesawSummary(p), horizon: tr.horizon });
    return (t) => {
      scene.update(tr.at(t));
      return shown();
    };
  };
  // Defaults: only the ground's push is starred, N*. Its 1.4715 N would be 1.4715·0.28/19.62 = 0.021 m long beside
  // the 19.62 N weights' 0.28 m, so it is drawn 0.03·4 = 0.12 m. It shows once the left end lands, after 1.231041 s of
  // the 1.846561 s run; before then no starred arrow shows.
  const defaults = run(DEFAULTS);
  for (const t of [0, 0.3, 0.6, 1.1, 1.23, 1.232, 1.5, 1.846]) {
    const labels = defaults(t);
    const landed = t >= TOUCH.defaults;
    assert.equal(labels.includes('N*'), landed, `N* at ${t} s: ${labels}`);
    assert.equal(labels.includes(NOTE), landed, `the note at ${t} s: ${labels}`);
  }
  // A 0.1 kg B against a 100 kg A: B's 0.981 N would be 0.981·0.28/981 = 0.00028 m long, so it is drawn 0.12 m and
  // starred, and the note shows from the start.
  const light = run({ mass1: 100, position1: -1.9, mass2: 0.1, position2: 1.9, beamMass: 0 });
  for (const t of [0, 0.2]) {
    const labels = light(t);
    assert.ok(labels.includes('m_Bg*') && labels.includes(NOTE), `at ${t} s: ${labels}`);
  }
});

test("'allHeavier' names the factor played when every mass played is a step a little off twice", () => {
  // 2.002, 1.001 and 2.002 kg asked twice as heavy play the steps 4, 2 and 4 kg, each 1.998 times. The net torque
  // g·|Σm·x| goes 9.81·|2.002·(−0.9) + 1.001·1.5| = 2.946 N·m to 9.81·|4·(−0.9) + 2·1.5| = 5.886 N·m.
  const q = asked({ mass1: 2.002, mass2: 1.001, beamMass: 2.002 }, 'allHeavier');
  assert.equal(q.answer, 'same');
  assert.equal(q.explain, 'It touches the ground after 1.231 s both times. Making every mass 1.998 times as heavy makes the net torque that tips it 1.998 times as big (5.886 N·m instead of 2.946 N·m), but it also makes the seesaw 1.998 times as hard to set turning, so it tips just as fast.');
});

test('the moments line gives the smaller sum its four figures when one place finer does that alone', () => {
  // The review's input: A 2·9.81 = 19.62 N × 0.9 m = 17.658 N·m against B 0.2·9.81 = 1.962 N × 1.5 m = 2.943 N·m.
  // The net, 14.715 N·m, prints 14.72; to its place B's 2.943 would print 2.94, so both sums go a place finer.
  assert.equal(page({ mass2: 0.2 }).notes[0], 'Moments about the pivot: anticlockwise A 19.62 N × 0.9 m = 17.658 N·m; clockwise B 1.962 N × 1.5 m = 2.943 N·m.');
  assert.match(page({ mass2: 0.2 }).notes[1], /^Anticlockwise wins by 14\.715 N·m,/);
  // A 0.2·9.81 = 1.962 N × 0.9 m = 1.7658 N·m, 1.766 to four figures; B 14.715 N·m; 14.715 − 1.766 = 12.949.
  assert.match(page({ mass1: 0.2 }).notes[0], /A 1\.962 N × 0\.9 m = 1\.766 N·m; clockwise B 9\.81 N × 1\.5 m = 14\.715 N·m\.$/);
  assert.match(page({ mass1: 0.2 }).notes[1], /^Clockwise wins by 12\.949 N·m,/);
  // A fourth figure of 0 adds nothing: the notes test above keeps 9.81 N·m beside 43.16 N·m and 33.35 N·m.
});
