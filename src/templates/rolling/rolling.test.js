import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRAVITY } from '../../core/quantities.js';
import { checkParams, lesson, liveRows, resultRows, withDefaults } from '../../registry.js';
import { SHAPES, assumptions, energy, graphs, refuse, rollingAt, rollingBody, rollingProblem, rollingSummary, spec, summary, track } from './physics.js';
import * as scene from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

// The race worked by hand below: θ = 30°, L = 3 m, g = 10 m/s², m = 2 kg. So g·sin θ = 5 m/s², each body drops
// H = L·sin θ = 1.5 m, and each arrives with m·g·H = 30 J.
const RACE = { slopeAngle: 30, slopeLength: 3, staticFriction: 0.4, mass: 2, gravity: 10 };
const race = () => withDefaults('rolling', RACE);

test('the server and the page read the rolling summary and refusal tested here', () => {
  assert.equal(summary, rollingSummary);
  assert.equal(refuse, rollingProblem);
});

test('rolling params are the ones the brief gives', () => {
  assert.deepEqual(spec.params.slopeAngle, { label: 'Slope angle', unit: '°', def: 30, min: 0, max: 60, step: 0.5 });
  assert.deepEqual(spec.params.slopeLength, { label: 'Slope length', unit: 'm', def: 3, min: 0.5, max: 10, step: 0.1 });
  assert.deepEqual(spec.params.staticFriction, { label: 'Static friction μs', unit: '', def: 0.4, min: 0, max: 1.2, step: 0.01 });
  assert.deepEqual(spec.params.mass, { label: 'Mass', unit: 'kg', def: 1, min: 0.1, max: 20, step: 0.1 });
  assert.equal(spec.params.gravity, GRAVITY);
  assert.deepEqual(Object.keys(spec.params), ['slopeAngle', 'slopeLength', 'staticFriction', 'mass', 'gravity']);
  // The tool's description gives the hoop's grip, μs ≥ tan θ/2, as the rule.
  assert.equal(spec.rules, 'rolling is also rejected when slopeAngle is 0 (nothing rolls), and when staticFriction is below tan(slopeAngle)/2, the grip the hoop needs to roll without slipping (the other shapes need less).');
});

test('each body rolls down with a = g·sin θ/(1 + k) and reaches the bottom after √(2L/a) at √(2aL)', () => {
  const s = rollingSummary(race());
  // Solid sphere, k = 2/5: a = 5/1.4 = 3.571429 m/s², t = √(6/3.571429) = √1.68 = 1.296148 s,
  // v = √(6·3.571429) = √21.428571 = 4.629100 m/s.
  close(s.accelSphere, 3.571429, 1e-6, 'solid sphere a');
  close(s.timeSphere, 1.296148, 1e-6, 'solid sphere t');
  close(s.speedSphere, 4.629100, 1e-6, 'solid sphere v');
  // Solid cylinder, k = 1/2: a = 5/1.5 = 3.333333 m/s², t = √(6/3.333333) = √1.8 = 1.341641 s, v = √20 = 4.472136 m/s.
  close(s.accelCylinder, 3.333333, 1e-6, 'solid cylinder a');
  close(s.timeCylinder, 1.341641, 1e-6, 'solid cylinder t');
  close(s.speedCylinder, 4.472136, 1e-6, 'solid cylinder v');
  // Hollow sphere, k = 2/3: a = 5/(5/3) = 3 m/s², t = √(6/3) = √2 = 1.414214 s, v = √18 = 4.242641 m/s.
  close(s.accelHollow, 3, 1e-12, 'hollow sphere a');
  close(s.timeHollow, 1.414214, 1e-6, 'hollow sphere t');
  close(s.speedHollow, 4.242641, 1e-6, 'hollow sphere v');
  // Hoop, k = 1: a = 5/2 = 2.5 m/s², t = √(6/2.5) = √2.4 = 1.549193 s, v = √15 = 3.872983 m/s.
  close(s.accelHoop, 2.5, 1e-12, 'hoop a');
  close(s.timeHoop, 1.549193, 1e-6, 'hoop t');
  close(s.speedHoop, 3.872983, 1e-6, 'hoop v');
  // The hoop needs the most grip: μs ≥ tan 30°·1/(1 + 1) = 0.577350/2 = 0.288675.
  close(s.frictionNeeded, 0.288675, 1e-6, 'least μs');
});

test('the rolling summary holds the results and the equation, nothing else', () => {
  const s = rollingSummary(race());
  assert.deepEqual(Object.keys(s).sort(), [...Object.keys(spec.results), 'equation'].sort());
  assert.equal(s.equation, 'a = g·sin θ/(1 + k),   t = √(2L/a),   v = √(2g·L·sin θ/(1 + k)),   I = k·m·r² with k = 2/5 (solid sphere), 1/2 (solid cylinder), 2/3 (hollow sphere), 1 (hoop);   rolls without slipping while μs ≥ tan θ·k/(1 + k)');
});

test('mass, length and gravity never change the order: the hoop always takes √(10/7) as long as the solid sphere', () => {
  for (const slopeAngle of [0.5, 20, 45, 60]) {
    for (const [slopeLength, gravity] of [[0.5, 1], [3, 9.81], [10, 25]]) {
      const light = rollingSummary(withDefaults('rolling', { slopeAngle, slopeLength, gravity, mass: 0.1 }));
      const heavy = rollingSummary(withDefaults('rolling', { slopeAngle, slopeLength, gravity, mass: 20 }));
      const msg = `${slopeAngle}°, ${slopeLength} m, g = ${gravity}`;
      assert.deepEqual(light, heavy, `mass cancels out, ${msg}`);
      // t ∝ √(1 + k): hoop/sphere √(2/1.4) = 1.195229, cylinder/sphere √(1.5/1.4) = 1.035098, hollow/sphere √((5/3)/1.4) = 1.091089.
      close(light.timeHoop / light.timeSphere, 1.195229, 1e-6, `hoop/sphere times, ${msg}`);
      close(light.timeCylinder / light.timeSphere, 1.035098, 1e-6, `cylinder/sphere times, ${msg}`);
      close(light.timeHollow / light.timeSphere, 1.091089, 1e-6, `hollow/sphere times, ${msg}`);
      // v ∝ 1/√(1 + k): the solid sphere arrives 1.195229 times as fast as the hoop.
      close(light.speedSphere / light.speedHoop, 1.195229, 1e-6, `sphere/hoop speeds, ${msg}`);
    }
  }
});

test('limiting cases: with no spin (k = 0) it slides like a frictionless block; the gentlest and steepest slopes', () => {
  // k = 0: a = g·sin θ = 5 m/s², and v = √(2·5·3) = √30 = 5.477226 m/s, the speed of a fall through H = 1.5 m.
  const slide = rollingBody(race(), 0);
  close(slide.a, 5, 1e-12, 'k = 0: a');
  close(slide.speed, 5.477226, 1e-6, 'k = 0: v');
  assert.equal(slide.share, 0, 'k = 0: no spin');
  assert.equal(slide.grip, 0, 'k = 0: no grip needed');
  // 0.5°: sin 0.5° = 0.008726535, so the hoop's a = 10·0.008726535/2 = 0.04363268 m/s², t = √(6/0.04363268) = 11.72653 s
  // and it needs μs ≥ tan 0.5°/2 = 0.008726867/2 = 0.004363434.
  const gentle = rollingSummary(withDefaults('rolling', { ...RACE, slopeAngle: 0.5 }));
  close(gentle.accelHoop, 0.04363268, 1e-6, '0.5°: hoop a');
  close(gentle.timeHoop, 11.72653, 1e-6, '0.5°: hoop t');
  close(gentle.frictionNeeded, 0.004363434, 1e-6, '0.5°: least μs');
  // 60°: the hoop's a = 10·0.8660254/2 = 4.330127 m/s², t = √(6/4.330127) = 1.177132 s; μs ≥ tan 60°/2 = 1.732051/2 = 0.8660254.
  const steep = rollingSummary(withDefaults('rolling', { ...RACE, slopeAngle: 60, staticFriction: 1.2 }));
  close(steep.accelHoop, 4.330127, 1e-6, '60°: hoop a');
  close(steep.timeHoop, 1.177132, 1e-6, '60°: hoop t');
  close(steep.frictionNeeded, 0.8660254, 1e-6, '60°: least μs');
});

test('each body keeps k/(1 + k) of its kinetic energy as spin, and all four arrive with the same m·g·H', () => {
  const p = race();
  // Solid sphere (2/5)/(7/5) = 2/7, solid cylinder (1/2)/(3/2) = 1/3, hollow sphere (2/3)/(5/3) = 2/5, hoop 1/2.
  const spin = { Sphere: 2 / 7, Cylinder: 1 / 3, Hollow: 2 / 5, Hoop: 1 / 2 };
  for (const { key, k } of SHAPES) {
    const b = rollingBody(p, k);
    close(b.share, spin[key], 1e-12, `${key}: spin share`);
    // m·g·L·sin θ = 2·10·3·0.5 = 30 J, and that is ½(1 + k)·m·v² at the bottom.
    close(b.energy, 30, 1e-12, `${key}: energy at the bottom`);
    close(0.5 * (1 + k) * p.mass * b.speed ** 2, 30, 1e-12, `${key}: ½(1 + k)·m·v²`);
  }
});

test('where the bodies are at set times: on the slope, then rolling on along the floor', () => {
  const tr = track(race());
  // t = 1 s, all on the slope (the solid sphere arrives at 1.296 s): s = ½·a·t², v = a·t down the slope.
  // Hoop: s = ½·2.5·1 = 1.25 m, v = 2.5 m/s, vx = 2.5·cos 30° = 2.165064 m/s, vy = −2.5·sin 30° = −1.25 m/s.
  // Solid sphere: s = ½·3.571429 = 1.785714 m, v = 3.571429 m/s, vx = 3.571429·0.8660254 = 3.092948 m/s, vy = −1.785714 m/s.
  let st = tr.at(1);
  close(st.sHoop, 1.25, 1e-12, 'hoop s at 1 s');
  close(st.vHoop, 2.5, 1e-12, 'hoop v at 1 s');
  close(st.vxHoop, 2.165064, 1e-6, 'hoop vx at 1 s');
  close(st.vyHoop, -1.25, 1e-12, 'hoop vy at 1 s');
  close(st.sSphere, 1.785714, 1e-6, 'solid sphere s at 1 s');
  close(st.vSphere, 3.571429, 1e-6, 'solid sphere v at 1 s');
  close(st.vxSphere, 3.092948, 1e-6, 'solid sphere vx at 1 s');
  close(st.vySphere, -1.785714, 1e-6, 'solid sphere vy at 1 s');
  // Solid cylinder: s = ½·3.333333 = 1.666667 m; hollow sphere: s = ½·3 = 1.5 m, v = 3 m/s.
  close(st.sCylinder, 1.666667, 1e-6, 'solid cylinder s at 1 s');
  close(st.sHollow, 1.5, 1e-12, 'hollow sphere s at 1 s');
  close(st.vHollow, 3, 1e-12, 'hollow sphere v at 1 s');
  // t = 1.5 s: the solid sphere has rolled on along the floor for 1.5 − 1.296148 = 0.203852 s at 4.629100 m/s,
  // s = 3 + 4.629100·0.203852 = 3.943651 m, moving level. Cylinder: 3 + 4.472136·(1.5 − 1.341641) = 3.708204 m.
  // Hollow sphere: 3 + 4.242641·(1.5 − 1.414214) = 3.363961 m. The hoop is still on the slope: s = ½·2.5·1.5² = 2.8125 m,
  // v = 3.75 m/s, vy = −3.75·0.5 = −1.875 m/s.
  st = tr.at(1.5);
  close(st.sSphere, 3.943651, 1e-6, 'solid sphere s at 1.5 s');
  close(st.vSphere, 4.629100, 1e-6, 'solid sphere v at 1.5 s');
  close(st.vxSphere, 4.629100, 1e-6, 'solid sphere vx at 1.5 s, level');
  assert.equal(st.vySphere, 0, 'solid sphere vy at 1.5 s, level');
  close(st.sCylinder, 3.708204, 1e-6, 'solid cylinder s at 1.5 s');
  close(st.sHollow, 3.363961, 1e-6, 'hollow sphere s at 1.5 s');
  close(st.sHoop, 2.8125, 1e-12, 'hoop s at 1.5 s');
  close(st.vHoop, 3.75, 1e-12, 'hoop v at 1.5 s');
  close(st.vyHoop, -1.875, 1e-12, 'hoop vy at 1.5 s');
});

test('the rolling track runs until the hoop has rolled on 5% of its time, and holds still outside that', () => {
  const tr = track(race());
  // 1.05·√2.4 = 1.05·1.549193 = 1.626653 s; by then the hoop has rolled on √15·0.05·√2.4 = 0.05·√36 = 0.3 m.
  close(tr.horizon, 1.626653, 1e-6, 'horizon');
  close(tr.at(tr.horizon).sHoop, 3.3, 1e-12, 'hoop at the end');
  assert.deepEqual(tr.at(-1), tr.at(0), 'before the start');
  assert.deepEqual(tr.at(tr.horizon + 5), tr.at(tr.horizon), 'after the end');
  assert.equal(tr.at(-1).t, 0);
  assert.equal(tr.at(9).t, tr.horizon);
  const start = tr.at(0);
  for (const { key } of SHAPES) assert.ok(start[`s${key}`] === 0 && start[`v${key}`] === 0, `${key} starts from rest at the top`);
});

test('the track gives the motion of rollingAt for each body, in the same order', () => {
  const p = race();
  const tr = track(p);
  for (let i = 0; i <= 100; i++) {
    const t = (tr.horizon * i) / 100;
    const st = tr.at(t);
    for (const { key, k } of SHAPES) {
      assert.deepEqual({ s: st[`s${key}`], v: st[`v${key}`], vx: st[`vx${key}`], vy: st[`vy${key}`] }, rollingAt(p, k, t), `${key} at ${t} s`);
    }
    assert.ok(st.sSphere >= st.sCylinder && st.sCylinder >= st.sHollow && st.sHollow >= st.sHoop, `race order at ${t} s`);
  }
});

test('potential energy turns into translational and rotational kinetic energy, 120 J in all', () => {
  const tr = track(race());
  // t = 0: all 4·30 = 120 J is potential.
  let st = tr.at(0);
  close(st.potential, 120, 1e-12, 'potential at the start');
  assert.equal(st.translational + st.rotational, 0, 'no kinetic energy at the start');
  // t = 1 s: translational ½·2·(3.571429² + 3.333333² + 3² + 2.5²) = 12.755102 + 11.111111 + 9 + 6.25 = 39.116213 J;
  // rotational ½·2·(2/5·12.755102 + 1/2·11.111111 + 2/3·9 + 1·6.25) = 5.102041 + 5.555556 + 6 + 6.25 = 22.907596 J;
  // potential 2·10·sin 30°·((3 − 1.785714) + (3 − 1.666667) + (3 − 1.5) + (3 − 1.25)) = 10·5.797619 = 57.976190 J.
  st = tr.at(1);
  close(st.translational, 39.116213, 1e-6, 'translational at 1 s');
  close(st.rotational, 22.907596, 1e-6, 'rotational at 1 s');
  close(st.potential, 57.976190, 1e-6, 'potential at 1 s');
  close(st.total, 120, 1e-12, 'total at 1 s');
  // t = 1.5 s: only the hoop is left on the slope, 3 − 2.8125 = 0.1875 m up: potential 2·10·0.1875·0.5 = 1.875 J.
  close(tr.at(1.5).potential, 1.875, 1e-9, 'potential at 1.5 s');
  // At the end all four are on the floor with 30 J each: rotational 30·(2/7 + 1/3 + 2/5 + 1/2) = 30·319/210 = 45.571429 J,
  // translational 30·(5/7 + 2/3 + 3/5 + 1/2) = 30·521/210 = 74.428571 J, potential 0.
  st = tr.at(tr.horizon);
  close(st.rotational, 45.571429, 1e-6, 'rotational at the end');
  close(st.translational, 74.428571, 1e-6, 'translational at the end');
  assert.equal(st.potential, 0, 'potential at the end');
});

test('the hoop\'s free-body diagram: weight m·g, normal force m·g·cos θ and the friction m·a that turns it', () => {
  const p = race();
  const tr = track(p);
  // On the slope (1 s, and 1.5 s when the others are already on the floor): N = 20·cos 30° = 17.320508 N, drawn as
  // (N·sin θ, N·cos θ) = (8.660254, 15); f = k·m·a = 1·2·2.5 = 5 N up the slope, (−5·cos 30°, 5·sin 30°) = (−4.330127, 2.5).
  for (const t of [1, 1.5]) {
    const st = tr.at(t);
    const msg = `at ${t} s`;
    close(st.weight, 20, 1e-12, `weight ${msg}`);
    close(st.normal, 17.320508, 1e-6, `normal force ${msg}`);
    close(st.normalX, 8.660254, 1e-6, `normal x ${msg}`);
    close(st.normalY, 15, 1e-12, `normal y ${msg}`);
    close(st.friction, 5, 1e-12, `friction ${msg}`);
    close(st.frictionX, -4.330127, 1e-6, `friction x ${msg}`);
    close(st.frictionY, 2.5, 1e-12, `friction y ${msg}`);
    // Net force (8.660254 − 4.330127, 15 + 2.5 − 20) = (4.330127, −2.5) = m·a = 5 N down the slope.
    close(st.normalX + st.frictionX, 4.330127, 1e-6, `net force x ${msg}`);
    close(st.normalY + st.frictionY - st.weight, -2.5, 1e-9, `net force y ${msg}`);
    // f/N = 5/17.320508 = 0.288675: just the least μs of the summary.
    close(st.friction / st.normal, rollingSummary(p).frictionNeeded, 1e-12, `f/N ${msg}`);
  }
  // On the floor it rolls on at a steady speed: N = m·g = 20 N straight up, and no friction.
  const end = tr.at(tr.horizon);
  close(end.normal, 20, 1e-12, 'normal force on the floor');
  close(end.normalX, 0, 1e-12, 'normal x on the floor');
  close(end.normalY, 20, 1e-12, 'normal y on the floor');
  close(end.friction, 0, 1e-12, 'no friction on the floor');
  close(end.frictionX, 0, 1e-12, 'friction x on the floor');
  close(end.frictionY, 0, 1e-12, 'friction y on the floor');
});

test('rolling is refused on a level slope and where the hoop would slip, with plain messages', () => {
  const problems = (params) => checkParams('rolling', params);
  assert.deepEqual(problems({ slopeAngle: 0 }), ['rolling: on a level slope (0°) nothing rolls. Raise slopeAngle.']);
  assert.deepEqual(problems({ slopeAngle: 0.5 }), [], 'the gentlest slope on the slider rolls');
  // Default μs = 0.4 lets the hoop roll while tan θ/2 ≤ 0.4, up to atan 0.8 = 38.66°: 38.5° on the slider.
  assert.deepEqual(problems({ slopeAngle: 38.5 }), []);
  // 39°: tan 39°/2 = 0.809784/2 = 0.4049, so raise μs to 0.41.
  assert.deepEqual(problems({ slopeAngle: 39 }), ['rolling: at 39° the hoop needs μs ≥ 0.4049 to roll without slipping, but μs is 0.4, so the hoop would slip. Lower slopeAngle to 38.5° or less, or raise staticFriction to 0.41 or more.']);
  // 45°: tan 45° = 1, so the hoop needs exactly 0.5; 0.49 would let it roll up to atan 0.98 = 44.43°, 44° on the slider.
  assert.deepEqual(problems({ slopeAngle: 45, staticFriction: 0.5 }), [], 'μs exactly enough');
  assert.deepEqual(problems({ slopeAngle: 45, staticFriction: 0.49 }), ['rolling: at 45° the hoop needs μs ≥ 0.5 to roll without slipping, but μs is 0.49, so the hoop would slip. Lower slopeAngle to 44° or less, or raise staticFriction to 0.5 or more.']);
  // Both ends of both sliders: 60° needs tan 60°/2 = 0.8660254, so μs 0.86 slips (atan 1.72 = 59.83°) and 0.87 rolls.
  assert.deepEqual(problems({ slopeAngle: 60, staticFriction: 1.2 }), []);
  assert.deepEqual(problems({ slopeAngle: 60, staticFriction: 0.87 }), []);
  assert.match(problems({ slopeAngle: 60, staticFriction: 0.86 })[0], /needs μs ≥ 0\.866 .* Lower slopeAngle to 59\.5° or less, or raise staticFriction to 0\.87 or more\.$/);
  // With no grip at all no angle would do: 30° needs 0.288675, 0.29 on the slider.
  assert.deepEqual(problems({ staticFriction: 0 }), ['rolling: at 30° the hoop needs μs ≥ 0.2887 to roll without slipping, but μs is 0, so all four would slip. Raise staticFriction to 0.29 or more.']);
  assert.deepEqual(problems({ slopeAngle: 60.5 }), ['slopeAngle must be between 0 and 60']);
});

test('a rolling refusal says which bodies would slip, and the page names the sliders', () => {
  // At 45° (tan 45° = 1) the bodies need μs ≥ k/(1 + k): solid sphere 2/7 = 0.2857, solid cylinder 1/3, hollow sphere
  // 2/5 = 0.4, hoop 1/2. μs = 0.4 is just enough for the hollow sphere.
  const slipping = (staticFriction) => refuse(withDefaults('rolling', { slopeAngle: 45, staticFriction })).match(/so (.*) would slip/)[1];
  assert.equal(slipping(0.4), 'the hoop');
  assert.equal(slipping(0.39), 'the hoop and the hollow sphere');
  assert.equal(slipping(0.34), 'the hoop and the hollow sphere');
  assert.equal(slipping(0.33), 'all but the solid sphere');
  assert.equal(slipping(0.29), 'all but the solid sphere');
  assert.equal(slipping(0.28), 'all four');
  // μs = 0.3 lets the hoop roll up to atan 0.6 = 30.96°, 30.5° on the slider; 0.25 up to atan 0.5 = 26.57°, 26.5°.
  assert.match(refuse(withDefaults('rolling', { slopeAngle: 45, staticFriction: 0.3 })), /Lower slopeAngle to 30\.5° or less/);
  assert.match(refuse(withDefaults('rolling', { slopeAngle: 45, staticFriction: 0.25 })), /Lower slopeAngle to 26\.5° or less/);
  const label = (key) => `"${spec.params[key].label}"`;
  assert.equal(refuse(withDefaults('rolling', { slopeAngle: 0 }), label), 'rolling: on a level slope (0°) nothing rolls. Raise "Slope angle".');
  assert.match(refuse(withDefaults('rolling', { slopeAngle: 45 }), label), /Lower "Slope angle" to 38\.5° or less, or raise "Static friction μs" to 0\.5 or more\.$/);
});

test('every value of the track is finite over a grid of the sliders, and the energy total holds', () => {
  // Each slider at min, a middle value and max, crossed. 0° is refused (tested above), so the gentlest is 0.5°.
  let accepted = 0;
  for (const slopeAngle of [0.5, 10, 30, 45, 60]) {
    for (const slopeLength of [0.5, 3, 10]) {
      for (const staticFriction of [0, 0.6, 1.2]) {
        for (const mass of [0.1, 1, 20]) {
          for (const gravity of [GRAVITY.min, 9.81, GRAVITY.max]) {
            const p = withDefaults('rolling', { slopeAngle, slopeLength, staticFriction, mass, gravity });
            const msg = JSON.stringify(p);
            const problems = checkParams('rolling', p);
            // μs ≥ tan θ/2 rolls: μs = 0 never does, 0.6 up to atan 1.2 = 50.19°, 1.2 always.
            const rolls = staticFriction === 1.2 || (staticFriction === 0.6 && slopeAngle <= 45);
            assert.equal(problems.length === 0, rolls, `${problems}, ${msg}`);
            if (!rolls) {
              assert.match(problems[0], /^rolling: at .* [Rr]aise staticFriction to [\d.]+ or more\.$/, msg);
              continue;
            }
            accepted++;
            const tr = track(p);
            close(tr.horizon, 1.05 * rollingSummary(p).timeHoop, 1e-12, `horizon, ${msg}`);
            const whole = 4 * mass * gravity * slopeLength * Math.sin((slopeAngle * Math.PI) / 180);
            let last = null;
            for (let i = -5; i <= 105; i++) {
              const t = (tr.horizon * i) / 100;
              const st = tr.at(t);
              for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} is ${v} at t = ${t}, ${msg}`);
              assert.equal(st.t, Math.min(tr.horizon, Math.max(0, t)));
              close(st.total, whole, 1e-12, `total at t = ${t}, ${msg}`);
              close(st.potential + st.translational + st.rotational, st.total, 1e-12, `stores add up at t = ${t}, ${msg}`);
              if (last) for (const { key } of SHAPES) assert.ok(st[`s${key}`] >= last[`s${key}`] && st[`v${key}`] >= last[`v${key}`], `${key} never slows or turns back, t = ${t}, ${msg}`);
              last = st;
            }
            const end = tr.at(tr.horizon);
            for (const { key } of SHAPES) assert.ok(end[`s${key}`] > slopeLength, `${key} is on the floor at the end, ${msg}`);
          }
        }
      }
    }
  }
  // 5·3·3·3 = 135 accepted at μs = 1.2, and 4·3·3·3 = 108 at μs = 0.6.
  assert.equal(accepted, 243);
});

test('the graphs pair a body with a slower one, and the energy bar holds the whole scene', () => {
  // Each graph: the faster body solid, the slower dashed, both velocity green; spin hatched in the energy bar.
  assert.deepEqual(graphs, [
    {
      title: 'Speed: solid vs hollow sphere',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'v', unit: 'm/s' },
      series: [
        { key: 'vSphere', label: 'solid sphere', idea: 'velocity' },
        { key: 'vHollow', label: 'hollow sphere', idea: 'velocity', dash: true },
      ],
    },
    {
      title: 'Speed: solid cylinder vs hoop',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'v', unit: 'm/s' },
      series: [
        { key: 'vCylinder', label: 'solid cylinder', idea: 'velocity' },
        { key: 'vHoop', label: 'hoop', idea: 'velocity', dash: true },
      ],
    },
  ]);
  // The bar adds up all four bodies (the track's energies), so every row says so.
  assert.deepEqual(energy, {
    unit: 'J',
    total: 'total (all four)',
    stores: [
      { key: 'translational', label: 'translational (all four)', idea: 'kinetic' },
      { key: 'rotational', label: 'rotational (all four)', idea: 'kinetic', hatch: true },
      { key: 'potential', label: 'potential (all four)', idea: 'potential' },
    ],
  });
});

test('the energy bar names its stores as all four bodies together, four times what each one arrives with', () => {
  // Defaults, 30% of the run: t = 0.3·1.05·√(6/2.4525) = 0.492699 s, all four still on the slope at v = a·t = 1.726206,
  // 1.611126, 1.450013 and 1.208344 m/s. Translational ½·1·Σv² = 4.569074 J, rotational ½·Σk·v² = 2.675783 J, potential
  // 9.81·0.5·Σ(3 − ½·a·t²) = 51.615143 J: in all 58.86 J = 4 × 14.715 J, where the notes say each arrives with 14.715 J.
  const p = withDefaults('rolling');
  const tr = track(p);
  const st = tr.at(0.3 * tr.horizon);
  const bar = [...energy.stores.map((s) => [s.label, st[s.key]]), [energy.total, st.total]];
  const want = [['translational (all four)', 4.569074], ['rotational (all four)', 2.675783], ['potential (all four)', 51.615143], ['total (all four)', 58.86]];
  assert.deepEqual(bar.map(([label]) => label), want.map(([label]) => label));
  bar.forEach(([label, v], i) => close(v, want[i][1], 1e-6, label));
  assert.match(scene.notes(p, rollingSummary(p))[1], /^Each arrives with the same 14\.72\u00a0J,/);
});

test('the page prints the rolling results and live speeds at the defaults', () => {
  const p = withDefaults('rolling');
  // g = 9.81, L = 3 m: g·sin 30° = 4.905 m/s², a = 4.905/(1 + k), t = √(2·3/a), v = √(2·a·3).
  // Solid sphere: a = 4.905/1.4 = 3.503571, t = √(6/3.503571) = √1.712538 = 1.308640, v = √21.021429 = 4.584913.
  // Solid cylinder: a = 4.905/1.5 = 3.27, t = √(6/3.27) = √1.834862 = 1.354571, v = √19.62 = 4.429447.
  // Hollow sphere: a = 4.905/(5/3) = 2.943, t = √(6/2.943) = √2.038736 = 1.427843, v = √17.658 = 4.202142.
  // Hoop: a = 4.905/2 = 2.4525, t = √(6/2.4525) = √2.446483 = 1.564124, v = √14.715 = 3.836013.
  // Least μs: tan 30°/2 = 0.577350/2 = 0.288675. Four significant figures each.
  assert.deepEqual(resultRows('rolling', rollingSummary(p)), [
    ['Solid sphere: time to the bottom', '1.309 s'],
    ['Solid cylinder: time to the bottom', '1.355 s'],
    ['Hollow sphere: time to the bottom', '1.428 s'],
    ['Hoop: time to the bottom', '1.564 s'],
    ['Solid sphere: speed at the bottom', '4.585 m/s'],
    ['Solid cylinder: speed at the bottom', '4.429 m/s'],
    ['Hollow sphere: speed at the bottom', '4.202 m/s'],
    ['Hoop: speed at the bottom', '3.836 m/s'],
    ['Solid sphere: acceleration', '3.504 m/s²'],
    ['Solid cylinder: acceleration', '3.27 m/s²'],
    ['Hollow sphere: acceleration', '2.943 m/s²'],
    ['Hoop: acceleration', '2.453 m/s²'],
    ['Least μs for all four to roll', '0.2887'],
  ]);
  const live = Object.fromEntries(liveRows('rolling', track(p).at(1)));
  // At 1 s: v = a·1 s, 3.503571 m/s for the solid sphere and 4.905/(5/3) = 2.943 m/s for the hollow sphere.
  assert.deepEqual(live, { 'Solid sphere speed': '3.504 m/s', 'Solid cylinder speed': '3.27 m/s', 'Hollow sphere speed': '2.943 m/s', 'Hoop speed': '2.453 m/s' });
});

test('the notes and the description are worked from the numbers', () => {
  const p = withDefaults('rolling');
  const s = rollingSummary(p);
  // Each arrives with m·g·L·sin θ = 1·9.81·3·0.5 = 14.715 J; the hoop keeps 1/2 as spin and the solid sphere 2/7 (tested above).
  assert.deepEqual(scene.notes(p, s), [
    'The solid sphere wins in 1.309\u00a0s and the hoop comes last in 1.564\u00a0s. Mass and radius cancel out: only how far the mass sits from the axis (k) counts.',
    'Each arrives with the same 14.72\u00a0J, but the hoop keeps half of it as spin and the solid sphere only 2/7, so the hoop is slower at the bottom: 3.836\u00a0m/s against 4.585\u00a0m/s. Past the finish each rolls on at that speed (the bend taken as smooth, with no rolling resistance).',
    'Rolling without slipping at 30° takes μs\u00a0≥\u00a00.2887 for the hoop, less for the others; μs\u00a0=\u00a00.4 is enough for all four.',
  ]);
  // Within 10% of the least μs the note warns: 0.3 < 1.1·0.288675 = 0.3175.
  const tight = withDefaults('rolling', { staticFriction: 0.3 });
  assert.match(scene.notes(tight, rollingSummary(tight))[2], /μs\u00a0=\u00a00\.3 is only just enough\.$/);
  // At 30° the hoop's friction, m·g·sin 30°/2, is a quarter of its weight, long enough to draw to scale (below).
  assert.equal(scene.describe(p, s), "Side view of a race down a 3 m slope at 30°, in four lanes stepped one above the other: a solid sphere, a solid cylinder, a hollow sphere and a hoop, each 1 kg, start from rest and roll without slipping onto a level floor. They reach the bottom in that order, after 1.309 s, 1.355 s, 1.428 s and 1.564 s. Arrows show each body's velocity. Beside the race, a free-body diagram of the hoop on the slope shows its weight (mg) and the normal force (N), and the friction (f) where it touches the slope, which turns it.");
  // At 28° it is sin 28°/2 = 0.469472/2 = 0.234736 of the weight, too short, so the description says it is drawn longer.
  const g28 = withDefaults('rolling', { slopeAngle: 28 });
  assert.match(scene.describe(g28, rollingSummary(g28)), /which turns it; here f is too short to draw to scale, so it is drawn longer, as its label says\.$/);
});

test('the free-body diagram draws the hoop\'s friction to scale when long enough, else 2, 5, 10... times longer', () => {
  const { frictionStretch } = scene;
  // To scale while share·80 px (the weight at full length) is 19 px or more: 30°, 0.25·80 = 20; 0.24·80 = 19.2.
  assert.equal(frictionStretch(0.25), 1);
  assert.equal(frictionStretch(0.24), 1);
  // Decided at full length, so it agrees with the description when the weight is drawn shorter for room.
  assert.equal(frictionStretch(0.24, 40), 1);
  // 28°: 0.234736·80 = 18.78 px, under 19, so ×2 (37.56 px).
  assert.equal(frictionStretch(0.234736), 2);
  // 16° with the weight 77 px: sin 16°/2 = 0.137819, ·77 = 10.61 px; ×2 = 21.22.
  assert.equal(frictionStretch(0.137819, 77), 2);
  // 10°: sin 10°/2 = 0.086824, ·80 = 6.946 px; ×2 = 13.89, ×5 = 34.73.
  assert.equal(frictionStretch(0.086824), 5);
  // 5°: sin 5°/2 = 0.043578, ·80 = 3.486 px; ×5 = 17.43, ×10 = 34.86.
  assert.equal(frictionStretch(0.043578), 10);
  // 2°: sin 2°/2 = 0.017450, ·80 = 1.396 px; ×10 = 13.96, ×20 = 27.92.
  assert.equal(frictionStretch(0.01745), 20);
  // 0.5°: sin 0.5°/2 = 0.004363, ·80 = 0.3490 px; ×50 = 17.45, ×100 = 34.90.
  assert.equal(frictionStretch(0.004363), 100);
  // Never more than ×100, even when that is short: 0.004363·36·100 = 15.71 px with the weight at its least, 36 px.
  assert.equal(frictionStretch(0.004363, 36), 100);
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('rolling', params).find((q) => q.id === id);

test('the rolling lesson answers from the physics at the defaults', () => {
  // 3 m at 30°: the hoop rolls at 9.81·0.5/2 = 2.4525 m/s² and takes √(6/2.4525) = 1.564 s at any mass and grip;
  // friction turns it with m·a = 2.4525 N of the 0.4·9.81·cos 30° = 3.398 N it could give (6.797 N at μs 0.8). The
  // sphere rolls at 4.905/1.4 = 3.504 m/s², taking 1.309 s: 0.2555 s ahead, and √2 times that, 0.3613 s, on 6 m.
  assert.deepEqual(lesson('rolling').map((q) => [q.id, q.answer]), [['heavier', 'same'], ['grippier', 'same'], ['longer', 'up']]);
  assert.match(asked({}, 'heavier').explain, /^The hoop takes 1\.564 s both times\./);
  assert.match(asked({}, 'grippier').explain, /^The hoop takes 1\.564 s both times\. .*from 3\.398 N to 6\.797 N, so nothing changes\.$/);
  assert.match(asked({}, 'longer').explain, /^The sphere wins by 0\.3613 s instead of 0\.2555 s\. .*the sphere at 3\.504 m\/s²/);
  // Each question in full. Twice 1 kg, twice μs 0.4 and twice 3 m are on the sliders' steps. The hoop's k·m·a and a,
  // 1·1·4.905/2 = 2.4525, is a tie at four figures, which prints rounded up, as on paper: 2.453.
  const TIME = [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']];
  const HOOP_TIME = 'The time the hoop takes to reach the bottom…';
  assert.deepEqual(lesson('rolling').map(({ id, ask, about, options, changes }) => ({ id, ask, about, options, changes })), [
    { id: 'heavier', ask: 'Make every shape twice as heavy.', about: HOOP_TIME, options: TIME, changes: [{ key: 'mass', from: 1, to: 2 }] },
    { id: 'grippier', ask: 'Make the slope twice as grippy.', about: HOOP_TIME, options: TIME, changes: [{ key: 'staticFriction', from: 0.4, to: 0.8 }] },
    { id: 'longer', ask: 'Use a slope twice as long, at the same angle.', about: 'The time between the solid sphere and the hoop reaching the bottom…', options: TIME, changes: [{ key: 'slopeLength', from: 3, to: 6 }] },
  ]);
  assert.match(asked({}, 'grippier').explain, /^The hoop takes 1\.564 s both times\. Rolling without slipping, friction gives only the push that turns it, k·m·a = 2\.453 N; more grip just raises the most friction could give, from 3\.398 N to 6\.797 N, so nothing changes\.$/);
  assert.match(asked({}, 'longer').explain, /^The sphere wins by 0\.3613 s instead of 0\.2555 s\. Each still speeds up steadily at its own rate, the sphere at 3\.504 m\/s² and the hoop at 2\.453 m\/s², so on a longer slope the faster one pulls further ahead\.$/);
});

test('the heavier answer says what the time depends on: the slope, gravity and k, not the mass', () => {
  // t = √(2L·(1 + k)/(g·sin θ)): the length, the angle, g and k set it; mass is not in it. The hoop at the defaults:
  // √(6·2/4.905) = 1.564124 s. (A 6 m slope gives 2.212005 s, so "only k changes the time" would be false.)
  assert.equal(
    asked({}, 'heavier').explain,
    "The hoop takes 1.564 s both times. A heavier hoop is pulled down the slope harder, but it is just as much harder to speed up and to spin, so it rolls down just as fast. The time depends on the slope's length and angle, on gravity and on how the mass is spread out (k), not on how much mass there is.",
  );
});

test('the rolling assumptions say the hollow sphere and the hoop are thin, as k = 2/3 and k = 1 need', () => {
  // k = I/(m·r²) is 2/3 for a sphere and 1 for a ring only with all the mass r from the centre: a thick ring or a
  // thick-walled ball has a smaller k and would beat the time given.
  assert.equal(assumptions.length, 5);
  assert.equal(assumptions[0], 'Every shape rolls without slipping, so friction takes no energy.');
  assert.ok(assumptions.includes('The hollow sphere has a thin wall and the hoop is a thin ring: all their mass sits one radius from the centre, which gives k\u00a0=\u00a02/3 and k\u00a0=\u00a01.'));
});

test('rolling text keeps each number with its unit, and each = or ≥ with both sides, so print cannot break a line there', () => {
  // The review's breaks: '4.585' / 'm/s.' and 'μs =' / '0.4' in the notes at 600 px, '3.836' / 'm/s' in the example and
  // 'k' / '= 1.' in the assumptions on Letter.
  const loose = /\d (?:kg|m|s|J)(?![\p{L}])|\d m\/s| [=≥]|[=≥] /u;
  for (const params of [{}, { staticFriction: 0.3 }, { slopeAngle: 12.5, slopeLength: 0.5, mass: 20, gravity: 1.62 }]) {
    const p = withDefaults('rolling', params);
    const s = rollingSummary(p);
    for (const line of [...scene.notes(p, s), ...scene.sheet.example(p, s), ...assumptions]) assert.doesNotMatch(line, loose, line);
  }
});

test('the rolling lesson answers from the physics at other settings', () => {
  // 4 m at 15°, g = 1.62, μs 0.2, 3 kg: hoop a = 1.62·sin 15°/2 = 0.2096 m/s², t = √(8/0.2096) = 6.177 s; friction
  // 3·0.2096 = 0.6289 N of 0.2·3·1.62·cos 15° = 0.9389 N (1.878 N at μs 0.4). Sphere a = 0.2995 m/s², t = 5.168 s:
  // 1.009 s ahead, and 1.427 s on 8 m.
  const p = { slopeAngle: 15, slopeLength: 4, staticFriction: 0.2, mass: 3, gravity: 1.62 };
  assert.deepEqual(lesson('rolling', p).map((q) => [q.id, q.answer]), [['heavier', 'same'], ['grippier', 'same'], ['longer', 'up']]);
  assert.match(asked(p, 'heavier').explain, /^The hoop takes 6\.177 s both times\./);
  assert.match(asked(p, 'grippier').explain, /k·m·a = 0\.6289 N; .*from 0\.9389 N to 1\.878 N/);
  assert.match(asked(p, 'longer').explain, /^The sphere wins by 1\.427 s instead of 1\.009 s\. .*the hoop at 0\.2096 m\/s²/);
  // Twice 6 m and twice 0.7 are off the sliders.
  assert.equal(asked({ slopeLength: 6 }, 'longer'), undefined);
  assert.equal(asked({ staticFriction: 0.7 }, 'grippier'), undefined);
});

test('the rolling cheat sheet works its example from the physics module', () => {
  // Both arrive with 1·9.81·3·0.5 = 14.715 J (printed 14.72, as on paper, though sin 30° is a hair under 0.5 in floating point): the sphere at √(2·3.504·3) = 4.585 m/s, the hoop at √(2·2.4525·3) = 3.836 m/s.
  const p = withDefaults('rolling');
  assert.deepEqual(scene.sheet.example(p, summary(p)), [
    'A solid sphere and a hoop, each 1\u00a0kg, race from rest down a 3\u00a0m slope at 30°, where g\u00a0=\u00a09.81\u00a0m/s². Which wins, and by how much?',
    'Solid sphere, k\u00a0=\u00a02/5: a\u00a0=\u00a0g·sin θ/(1 + k)\u00a0=\u00a03.504\u00a0m/s², so t\u00a0=\u00a0√(2L/a)\u00a0=\u00a01.309\u00a0s.',
    'Hoop, k\u00a0=\u00a01: a\u00a0=\u00a02.453\u00a0m/s² and t\u00a0=\u00a01.564\u00a0s, so the sphere wins by 0.2555\u00a0s.',
    'Both arrive with the same kinetic energy, m·g·L·sin θ\u00a0=\u00a014.72\u00a0J, but the hoop keeps K_rot/K\u00a0=\u00a01/2 of it in its spin, so it is slower: 3.836\u00a0m/s against 4.585\u00a0m/s.',
  ]);
  // The unit of every symbol: k, I/(m·r²), and μs are ratios with none.
  assert.deepEqual(scene.sheet.symbols.map(([s, , u]) => [s, u]), [
    ['a', 'm/s²'], ['g', 'm/s²'], ['θ', '°'], ['k', ''], ['I', 'kg·m²'], ['m', 'kg'], ['r', 'm'], ['t', 's'], ['L', 'm'], ['v', 'm/s'], ['K_rot', 'J'], ['K', 'J'], ['μ_s', ''],
  ]);
});
