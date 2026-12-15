import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECS, checkParams, lesson, liveRows, resultRows, withDefaults } from '../../registry.js';
import { assumptions, dragAt, dragStory, dragSummary, energy, flashStep, graphs, spec, summary, track } from './physics.js';
import { describe, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

// The worked drop: m = 1 kg, ρ = 1 kg/m³, Cd·A = 0.2 m², g = 10 m/s², H = 20 m. Then k = ½·ρ·Cd·A = 0.1 kg/m,
// v_t = √(m·g/k) = √100 = 10 m/s, τ = v_t/g = 1 s, and H is 2 lengths m/k = 10 m (H·k/m = 2).
const WORKED = { mass: 1, airDensity: 1, dragArea: 0.2, gravity: 10, dropHeight: 20 };
// Heavy: k = ½·1.25·0.04 = 0.025 kg/m, H·k/m = 10·0.025/8 = 0.03125. Light: k = ½·2·0.01 = 0.01 kg/m,
// H·k/m = 10·0.01/0.5 = 0.2.
const HEAVY = { mass: 8, airDensity: 1.25, dragArea: 0.04, gravity: 10, dropHeight: 10 };
const LIGHT = { mass: 0.5, airDensity: 2, dragArea: 0.01, gravity: 20, dropHeight: 10 };
// Almost no air: k = ½·0.01·0.001 = 5e-6 kg/m, m/k = 4e6 m, H·k/m = 1.25e-6.
const THIN = { mass: 20, airDensity: 0.01, dragArea: 0.001, gravity: 10, dropHeight: 5 };
// The worked drop from 200 m: H·k/m = 20, nearly all of it at terminal speed.
const LONG = { ...WORKED, dropHeight: 200 };
const CASES = [{}, WORKED, HEAVY, LIGHT, THIN, LONG];
// For the notes. SLOW: k = ½·1·0.2 = 0.1 kg/m, m/k = 10/0.1 = 100 m, v_t = √(10·10/0.1) = √1000 = 31.622777 m/s.
const SLOW = { mass: 10, airDensity: 1, dragArea: 0.2, gravity: 10 };
// FAST: k = ½·1·0.002 = 0.001 kg/m, v_t = √(20·10/0.001) = √200000 = 447.2136 m/s, faster than sound; from 10 m.
const FAST = { mass: 20, airDensity: 1, dragArea: 0.002, gravity: 10, dropHeight: 10 };
// SLIVER: k = ½·2·0.33 = 0.33 kg/m, m/k = 1/0.33 = 3.030303 m; from 7 m, H·k/m = 7·0.33 = 2.31.
const SLIVER = { mass: 1, airDensity: 2, dragArea: 0.33, gravity: 10, dropHeight: 7 };

// ---- Results ----

test('drag results for the worked drop: v_t = 10 m/s, it lands after 2.688536 s at 9.907999 m/s', () => {
  // Fall time τ·arccosh(e^(H·k/m)) = arccosh(e²) = ln(e² + √(e⁴ − 1)) = ln(7.389056 + 7.321076) = ln 14.710132
  // = 2.688536 s. Landing speed v_t·√(1 − e^(−2·H·k/m)) = 10·√(1 − e⁻⁴) = 10·√(1 − 0.01831564) = 9.907999 m/s.
  // With no air: √(2·g·H) = √400 = 20 m/s after √(2·H/g) = √4 = 2 s. The air takes m·g·H − ½·m·v² =
  // 200 − 50·(1 − e⁻⁴) = 150 + 50·0.01831564 = 150.915782 J.
  const s = dragSummary(withDefaults('drag', WORKED));
  close(s.terminalSpeed, 10, 1e-12, 'terminal speed (m/s)');
  close(s.fallTime, 2.688536, 1e-6, 'fall time (s)');
  close(s.landingSpeed, 9.907999, 1e-7, 'landing speed (m/s)');
  close(s.freeLandingSpeed, 20, 1e-12, 'landing speed with no drag (m/s)');
  close(s.freeFallTime, 2, 1e-12, 'fall time with no drag (s)');
  close(s.heatToAir, 150.915782, 1e-8, 'heat given to the air (J)');
});

test('drag results for the defaults: 1 kg dropped 100 m, Cd·A = 0.04 m², ρ = 1.225 kg/m³, g = 9.81 m/s²', () => {
  // k = ½·1.225·0.04 = 0.0245 kg/m, v_t = √(9.81/0.0245) = √400.40816 = 20.010201 m/s, τ = v_t/g = 2.039776 s,
  // H·k/m = 100·0.0245 = 2.45. Fall time 2.039776·arccosh(e^2.45) = 2.039776·ln(11.588347 + √133.289780)
  // = 2.039776·ln(11.588347 + 11.545119) = 2.039776·3.141280 = 6.407508 s. Landing speed
  // 20.010201·√(1 − e^−4.9) = 20.010201·√(1 − 0.007446583) = 20.010201·0.99626975 = 19.935558 m/s.
  // With no air: √(2·9.81·100) = √1962 = 44.294469 m/s after √(200/9.81) = √20.387360 = 4.515236 s.
  // Heat: 981 − ½·19.935558² = 981 − 198.713245 = 782.286755 J.
  const s = dragSummary(withDefaults('drag'));
  close(s.terminalSpeed, 20.010201, 1e-7, 'terminal speed (m/s)');
  close(s.fallTime, 6.407508, 1e-7, 'fall time (s)');
  close(s.landingSpeed, 19.935558, 1e-7, 'landing speed (m/s)');
  close(s.freeLandingSpeed, 44.294469, 1e-7, 'landing speed with no drag (m/s)');
  close(s.freeFallTime, 4.515236, 1e-7, 'fall time with no drag (s)');
  close(s.heatToAir, 782.286755, 1e-8, 'heat given to the air (J)');
});

test('the terminal speed is √(2·m·g/(ρ·Cd·A)), and mass and gravity change the whole fall', () => {
  // Heavy: v_t = √(8·10/0.025) = √3200 = 56.568542 m/s, τ = 5.656854 s. Fall time
  // 5.656854·arccosh(e^0.03125) = 5.656854·ln(1.031743 + √0.06449446) = 5.656854·ln(1.031743 + 0.253958)
  // = 5.656854·0.251304 = 1.421591 s. Landing speed 56.568542·√(1 − e^−0.0625) = 56.568542·√0.06058694
  // = 56.568542·0.2461441 = 13.924015 m/s. Heat 8·10·10 − ½·8·13.924015² = 800 − 775.512796 = 24.487204 J.
  // No air: √(2·10·10) = 14.142136 m/s after √(2·10/10) = 1.414214 s.
  const heavy = dragSummary(withDefaults('drag', HEAVY));
  close(heavy.terminalSpeed, 56.568542, 1e-7, 'heavy: terminal speed (m/s)');
  close(heavy.fallTime, 1.421591, 1e-6, 'heavy: fall time (s)');
  close(heavy.landingSpeed, 13.924015, 1e-7, 'heavy: landing speed (m/s)');
  close(heavy.heatToAir, 24.487204, 1e-7, 'heavy: heat (J)');
  close(heavy.freeLandingSpeed, 14.142136, 1e-7, 'heavy: landing speed with no drag (m/s)');
  close(heavy.freeFallTime, 1.414214, 1e-6, 'heavy: fall time with no drag (s)');
  // Light: v_t = √(0.5·20/0.01) = √1000 = 31.622777 m/s, τ = 1.581139 s. Fall time
  // 1.581139·arccosh(e^0.2) = 1.581139·ln(1.221403 + √0.4918247) = 1.581139·ln(1.221403 + 0.701302)
  // = 1.581139·0.653733 = 1.033643 s. Landing speed 31.622777·√(1 − e^−0.4) = 31.622777·√0.3296800
  // = 31.622777·0.5741776 = 18.157091 m/s. Heat 0.5·20·10 − ½·0.5·18.157091² = 100 − 82.419988 = 17.580012 J.
  // No air: √(2·20·10) = 20 m/s after √(2·10/20) = 1 s.
  const light = dragSummary(withDefaults('drag', LIGHT));
  close(light.terminalSpeed, 31.622777, 1e-7, 'light: terminal speed (m/s)');
  close(light.fallTime, 1.033643, 1e-6, 'light: fall time (s)');
  close(light.landingSpeed, 18.157091, 1e-7, 'light: landing speed (m/s)');
  close(light.heatToAir, 17.580012, 1e-7, 'light: heat (J)');
  close(light.freeLandingSpeed, 20, 1e-12, 'light: landing speed with no drag (m/s)');
  close(light.freeFallTime, 1, 1e-12, 'light: fall time with no drag (s)');
});

// ---- The state at given times ----

test('the worked drop at t = ln 2 and ln 3 s: v = 6 and 8 m/s, and m·a plus the drag is the weight', () => {
  // τ = 1 s, so u = t/τ = t. At t = ln 2: tanh = (2 − ½)/(2 + ½) = 0.6 and cosh = (2 + ½)/2 = 1.25, so
  // v = 10·0.6 = 6 m/s, a = g/cosh² = 10/1.5625 = 6.4 m/s², drag k·v² = 0.1·36 = 3.6 N, fallen
  // (m/k)·ln cosh = 10·ln 1.25 = 2.231436 m so y = 17.768564 m. Kinetic ½·1·36 = 18 J, potential
  // 10·17.768564 = 177.685645 J, heat m·g·fallen − kinetic = 22.314355 − 18 = 4.314355 J.
  // At t = ln 3: tanh = (3 − ⅓)/(3 + ⅓) = 0.8 and cosh = 5/3: v = 8 m/s, a = 10·9/25 = 3.6 m/s², drag 6.4 N,
  // fallen 10·ln(5/3) = 5.108256 m so y = 14.891744 m, kinetic 32 J, potential 148.917438 J, heat 51.082562 − 32
  // = 19.082562 J. The ghost: y = 20 − 5·t² = 20 − 5·0.480453 = 17.597735 m at 10·ln 2 = 6.931472 m/s, and
  // 20 − 5·1.206949 = 13.965255 m at 10·ln 3 = 10.986123 m/s.
  const p = withDefaults('drag', WORKED);
  const expect = [
    // [t, y, v, a, drag, kinetic, potential, heat, yFree, vFree]
    [Math.LN2, 17.768564, 6, 6.4, 3.6, 18, 177.685645, 4.314355, 17.597735, 6.931472],
    [Math.log(3), 14.891744, 8, 3.6, 6.4, 32, 148.917438, 19.082562, 13.965255, 10.986123],
  ];
  for (const [t, y, v, a, drag, kinetic, potential, heat, yFree, vFree] of expect) {
    const st = dragAt(p, t);
    const at = `at t = ${t} s`;
    close(st.y, y, 1e-7, `height ${at}`);
    close(st.v, v, 1e-12, `speed ${at}`);
    close(st.a, a, 1e-12, `acceleration ${at}`);
    close(st.drag, drag, 1e-12, `drag ${at}`);
    close(st.kinetic, kinetic, 1e-12, `kinetic ${at}`);
    close(st.potential, potential, 1e-8, `potential ${at}`);
    close(st.heat, heat, 1e-7, `heat ${at}`);
    close(st.yFree, yFree, 1e-7, `ghost height ${at}`);
    close(st.vFree, vFree, 1e-7, `ghost speed ${at}`);
    close(st.weight, 10, 1e-12, `weight ${at}`);
    close(st.total, 200, 1e-12, `total ${at}`);
    assert.equal(st.impact, 0, `impact ${at}`);
    assert.equal(st.landed, 0, `landed ${at}`);
    assert.equal(st.normal, 0, `the ground's push while falling ${at}`);
    assert.equal(st.t, t);
  }
});

test('the default drop 2 s in: 15.07 m/s, and the drag (5.57 N) and m·a (4.24 N) add up to the 9.81 N weight', () => {
  // u = t/τ = 2/2.039776 = 0.980500, cosh u = 1.520456, tanh u = 0.7532822. v = 20.010201·0.7532822 = 15.073329 m/s,
  // a = 9.81/1.520456² = 4.2434715 m/s², drag 0.0245·15.073329² = 5.5665285 N, fallen 40.816327·ln 1.520456
  // = 40.816327·0.4190103 = 17.102461 m so y = 82.897539 m. The ghost: 100 − ½·9.81·4 = 80.38 m at 19.62 m/s.
  const st = dragAt(withDefaults('drag'), 2);
  close(st.y, 82.897539, 1e-7, 'height (m)');
  close(st.v, 15.073329, 1e-7, 'speed (m/s)');
  close(st.a, 4.2434715, 1e-7, 'acceleration (m/s²)');
  close(st.drag, 5.5665285, 1e-7, 'drag (N)');
  close(st.yFree, 80.38, 1e-12, 'ghost height (m)');
  close(st.vFree, 19.62, 1e-12, 'ghost speed (m/s)');
});

test('the ghost falls freely: ½·g·t², down at √(2H/g) = 2 s, then it rests on the ground', () => {
  // Worked drop, no air: at 1.9 s it is 20 − 5·1.9² = 1.95 m up at 19 m/s; from 2 s on it rests at 0.
  const p = withDefaults('drag', WORKED);
  const st = dragAt(p, 1.9);
  close(st.yFree, 1.95, 1e-12, 'ghost height at 1.9 s');
  close(st.vFree, 19, 1e-12, 'ghost speed at 1.9 s');
  for (const t of [2, 2.5, 30]) {
    const rest = dragAt(p, t);
    assert.equal(rest.yFree, 0, `ghost height at ${t} s`);
    assert.equal(rest.vFree, 0, `ghost speed at ${t} s`);
  }
});

test('the ball lands at the fall time and stays down, held up by the ground; before t = 0 it waits at the top', () => {
  // Worked drop. At 2.6 s, just before landing: y = 20 − 10·ln cosh 2.6 = 20 − 10·1.9123542 = 0.8764578 m at
  // 10·tanh 2.6 = 9.890274 m/s, and nothing holds it up. From the fall time (2.688536 s) on it rests: the ground
  // pushes up with N = m·g = 10 N against the 10 N weight, took ½·1·9.907999² = 49.084218 J in the impact, and
  // the air has the other 200 − 49.084218 = 150.915782 J.
  const p = withDefaults('drag', WORKED);
  const before = dragAt(p, 2.6);
  close(before.y, 0.8764578, 1e-7, 'height at 2.6 s');
  close(before.v, 9.890274, 1e-7, 'speed at 2.6 s');
  assert.equal(before.landed, 0);
  assert.equal(before.normal, 0, "the ground's push at 2.6 s");
  for (const t of [dragSummary(p).fallTime, 2.9, 30]) {
    const st = dragAt(p, t);
    const at = `at t = ${t} s`;
    assert.equal(st.landed, 1, `landed ${at}`);
    for (const key of ['y', 'v', 'a', 'drag', 'kinetic', 'potential']) assert.equal(st[key], 0, `${key} ${at}`);
    close(st.impact, 49.084218, 1e-8, `impact ${at}`);
    close(st.heat, 150.915782, 1e-8, `heat ${at}`);
    close(st.weight, 10, 1e-12, `weight ${at}`);
    close(st.normal, 10, 1e-12, `the ground's push ${at}`);
  }
  // At t = −1 s it is still the start: 20 m up and at rest, the ghost too, all 200 J stored as height.
  const early = dragAt(p, -1);
  assert.equal(early.t, -1);
  close(early.y, 20, 1e-12, 'height before the start');
  close(early.a, 10, 1e-12, 'acceleration before the start (g)');
  close(early.potential, 200, 1e-12, 'potential before the start');
  close(early.yFree, 20, 1e-12, 'ghost height before the start');
  for (const key of ['v', 'drag', 'normal', 'kinetic', 'heat', 'impact', 'vFree', 'landed']) assert.equal(early[key], 0, `${key} before the start`);
});

// ---- Limiting cases ----

test('with almost no air the drop is free fall, and the air takes k·g·H²', () => {
  // THIN: x = H·k/m = 1.25e-6. To first order in x the fall time is √(2H/g)·(1 + x/6) = 1.000000208 s and the
  // landing speed √(2·g·H)·(1 − x/2) = 10·(1 − 6.25e-7) = 9.99999375 m/s. The air takes m·g·H·x = 1000·1.25e-6
  // = 1.25e-3 J, which is k·g·H² = 5e-6·10·25: the drag k·v² with the free-fall v² = 2·g·(H − y), worked over H.
  const p = withDefaults('drag', THIN);
  const s = dragSummary(p);
  close(s.fallTime, 1.000000208, 1e-9, 'fall time (s)');
  close(s.landingSpeed, 9.99999375, 1e-9, 'landing speed (m/s)');
  close(s.heatToAir, 1.25e-3, 1e-5, 'heat (J)');
  // At 0.5 s it is where free fall puts it: 5 − ½·10·0.25 = 3.75 m up at 5 m/s, with ½·20·25 = 250 J moving and
  // 20·10·3.75 = 750 J of height. The air has taken ∫k·v³ dt with v = g·t: k·g³·t⁴/4 = 5e-6·1000·0.0625/4
  // = 7.8125e-5 J.
  const st = dragAt(p, 0.5);
  close(st.y, 3.75, 1e-6, 'height at 0.5 s');
  close(st.v, 5, 1e-6, 'speed at 0.5 s');
  close(st.kinetic, 250, 1e-6, 'kinetic at 0.5 s');
  close(st.potential, 750, 1e-6, 'potential at 0.5 s');
  close(st.heat, 7.8125e-5, 1e-5, 'heat at 0.5 s');
  close(st.weight, 200, 1e-12, 'weight');
});

test('a long drop: it lands at terminal speed, after H/v_t plus τ·ln 2 for getting up to speed', () => {
  // LONG: H·k/m = 20. Landing speed 10·√(1 − e⁻⁴⁰) = 10 m/s (e⁻⁴⁰ = 4e-18). Fall time
  // arccosh(e²⁰) = ln(e²⁰ + √(e⁴⁰ − 1)) = ln(2·e²⁰) = 20 + ln 2 = 20.693147 s. Heat 2000 − ½·1·100 = 1950 J.
  const p = withDefaults('drag', LONG);
  const s = dragSummary(p);
  close(s.landingSpeed, 10, 1e-12, 'landing speed (m/s)');
  close(s.fallTime, 20.693147, 1e-7, 'fall time (s)');
  close(s.heatToAir, 1950, 1e-12, 'heat (J)');
  // At 15 s it falls at a steady 10 m/s, the drag is the whole 10 N weight and a = 10/cosh² 15 ≈ 4e-12 m/s².
  // y = 200 − 10·ln cosh 15 = 200 − 10·(15 − ln 2) = 56.931472 m.
  const st = dragAt(p, 15);
  close(st.v, 10, 1e-12, 'speed at 15 s');
  close(st.drag, 10, 1e-12, 'drag at 15 s');
  assert.ok(st.a < 1e-11, `acceleration at 15 s is ${st.a}`);
  close(st.y, 56.931472, 1e-8, 'height at 15 s');
});

// ---- Laws along the track ----

test("Newton's second law and the kinematics hold all the way down", () => {
  // m·a = m·g − F_d exactly, a = dv/dt and v = −dy/dt by central differences.
  for (const params of CASES) {
    const p = withDefaults('drag', params);
    const s = dragSummary(p);
    const h = 1e-5 * s.fallTime;
    for (let i = 1; i < 20; i++) {
      const t = (s.fallTime * i) / 20;
      const [st, lo, hi] = [dragAt(p, t), dragAt(p, t - h), dragAt(p, t + h)];
      const msg = `t = ${t}, ${JSON.stringify(params)}`;
      close(p.mass * st.a + st.drag, st.weight, 1e-12, `m·a + drag is the weight, ${msg}`);
      assert.ok(Math.abs((hi.v - lo.v) / (2 * h) - st.a) <= 1e-6 * p.gravity, `a = dv/dt, ${msg}`);
      assert.ok(Math.abs((lo.y - hi.y) / (2 * h) - st.v) <= 1e-6 * s.freeLandingSpeed, `v = −dy/dt, ${msg}`);
      if (t + h < s.freeFallTime) {
        assert.ok(Math.abs((lo.yFree - hi.yFree) / (2 * h) - st.vFree) <= 1e-6 * s.freeLandingSpeed, `ghost v = −dy/dt, ${msg}`);
      }
    }
  }
});

test('the heat is the work done against the drag, ∫F_d·v dt', () => {
  // Worked drop at 1.5 s: heat = m·v_t²·(ln cosh 1.5 − ½·tanh² 1.5) = 100·(0.8554402 − ½·0.8192934) = 44.579349 J.
  const p = withDefaults('drag', WORKED);
  close(dragAt(p, 1.5).heat, 44.579349, 1e-7, 'heat at 1.5 s');
  // Simpson's rule on the drag power, at half the fall time, for every case.
  for (const params of CASES) {
    const q = withDefaults('drag', params);
    const t = dragSummary(q).fallTime / 2;
    const n = 400;
    const power = (i) => {
      const st = dragAt(q, (t * i) / n);
      return st.drag * st.v;
    };
    let sum = power(0) + power(n);
    for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * power(i);
    const work = (sum * t) / (3 * n);
    const st = dragAt(q, t);
    assert.ok(Math.abs(work - st.heat) <= 1e-9 * st.total, `heat ${st.heat} vs work ${work}, ${JSON.stringify(params)}`);
  }
});

test('energy: the stores add up to m·g·H at every sample; heat and impact never go down', () => {
  // Totals m·g·H: defaults 1·9.81·100 = 981 J, worked 1·10·20 = 200 J, heavy 8·10·10 = 800 J, light 0.5·20·10
  // = 100 J, thin 20·10·5 = 1000 J, long 1·10·200 = 2000 J.
  const totals = [981, 200, 800, 100, 1000, 2000];
  CASES.forEach((params, c) => {
    const p = withDefaults('drag', params);
    const tr = track(p);
    const s = dragSummary(p);
    let last = { heat: 0, impact: 0 };
    for (let i = 0; i <= 400; i++) {
      const t = (tr.horizon * i) / 400;
      const st = tr.at(t);
      const msg = `t = ${t}, ${JSON.stringify(params)}`;
      close(st.total, totals[c], 1e-12, `total, ${msg}`);
      close(st.kinetic + st.potential + st.heat + st.impact, st.total, 1e-12, `the stores add up, ${msg}`);
      close(energy.stores.reduce((sum, store) => sum + st[store.key], 0), st.total, 1e-12, `the bar's stores add up, ${msg}`);
      close(st.potential, st.weight * st.y, 1e-12, `potential is m·g·y, ${msg}`);
      close(st.kinetic, 0.5 * p.mass * st.v ** 2, 1e-12, `kinetic is ½·m·v², ${msg}`);
      // Rounding can take 1e-15 of the total off the heat when there is almost no drag.
      assert.ok(st.heat >= last.heat - 1e-12 * st.total, `heat went down, ${msg}`);
      assert.ok(st.impact >= last.impact, `impact went down, ${msg}`);
      close(st.impact, t < s.fallTime ? 0 : 0.5 * p.mass * s.landingSpeed ** 2, 1e-12, `impact, ${msg}`);
      last = st;
    }
    close(last.heat, s.heatToAir, 1e-12, `the heat at the end is the result, ${JSON.stringify(params)}`);
  });
});

// ---- Refusals ----

test('refused just past ρ·Cd·A·H/(2m) = 25, with a message that says what to change', () => {
  // m = 2 kg, ρ = 1, Cd·A = 0.25 m²: k = 0.125 kg/m and H·k/m = H/16. H = 400 m gives exactly 25: accepted.
  const edge = { mass: 2, airDensity: 1, dragArea: 0.25, gravity: 9.81 };
  assert.deepEqual(checkParams('drag', { ...edge, dropHeight: 400 }), []);
  // H = 401 m gives 25.0625: refused. v_t = √(2·9.81/0.125) = √156.96 = 12.53 m/s; no air √(2·9.81·401)
  // = √7867.62 = 88.70 m/s.
  assert.deepEqual(checkParams('drag', { ...edge, dropHeight: 401 }), [
    'drag: it would fall nearly all the way at its terminal speed, 12.53 m/s, while with no air it would land at 88.7 m/s: too far apart to draw on one scale. Lower dropHeight, dragArea or airDensity, or raise mass.',
  ]);
  // On the page the message names the sliders. 0.1 kg from 200 m: x = 200·0.0245/0.1 = 49, v_t = √(0.981/0.0245)
  // = 6.328 m/s, no air √(2·9.81·200) = 62.64 m/s.
  const label = (key) => `"${SPECS.drag.params[key].label}"`;
  assert.deepEqual(checkParams('drag', { mass: 0.1, dropHeight: 200 }, label), [
    'drag: it would fall nearly all the way at its terminal speed, 6.328 m/s, while with no air it would land at 62.64 m/s: too far apart to draw on one scale. Lower "Drop height", "Drag area Cd·A" or "Air density", or raise "Mass".',
  ]);
});

test('every slider can go to either end from the defaults; past an end the range check refuses', () => {
  // From the defaults (H·k/m = 2.45) the lightest mass, the largest Cd·A and the tallest drop each give 24.5.
  for (const key of Object.keys(SPECS.drag.params)) {
    const { min, max } = SPECS.drag.params[key];
    assert.deepEqual(checkParams('drag', { [key]: min }), [], `${key} at its min`);
    assert.deepEqual(checkParams('drag', { [key]: max }), [], `${key} at its max`);
    assert.deepEqual(checkParams('drag', { [key]: max * 1.01 }), [`${key} must be between ${min} and ${max}`]);
    assert.deepEqual(checkParams('drag', { [key]: min * 0.99 }), [`${key} must be between ${min} and ${max}`]);
  }
});

// ---- What the server and the page read ----

test('the server and the page read the drag summary tested here, with units on every row', () => {
  assert.equal(summary, dragSummary);
  // The worked drop, as the result card prints it (4 significant figures).
  assert.deepEqual(resultRows('drag', summary(withDefaults('drag', WORKED))), [
    ['Terminal speed', '10 m/s'],
    ['Landing speed', '9.908 m/s'],
    ['Fall time', '2.689 s'],
    ['Landing speed with no drag', '20 m/s'],
    ['Fall time with no drag', '2 s'],
    ['Heat given to the air', '150.9 J'],
  ]);
});

test('the live rows show height, speed, acceleration and drag force with units', () => {
  // Worked drop at t = ln 3 s, from the test above.
  assert.deepEqual(liveRows('drag', dragAt(withDefaults('drag', WORKED), Math.log(3))), [
    ['Height', '14.89 m'],
    ['Speed', '8 m/s'],
    ['Acceleration', '3.6 m/s²'],
    ['Drag force', '6.4 N'],
  ]);
});

test('the track runs 10% past landing', () => {
  // Worked: 1.1·2.688536 = 2.957390 s. Defaults: 1.1·6.407508 = 7.048259 s.
  close(track(withDefaults('drag', WORKED)).horizon, 2.957390, 1e-6, 'worked');
  close(track(withDefaults('drag')).horizon, 7.048259, 1e-7, 'defaults');
});

test('the track is finite and in range over a grid of the slider ranges, before, during and after the drop', () => {
  let grid = [{}];
  for (const [key, { min, max }] of Object.entries(SPECS.drag.params)) {
    grid = grid.flatMap((point) => [min, (min + max) / 2, max].map((v) => ({ ...point, [key]: v })));
  }
  let accepted = 0;
  for (const point of grid) {
    if (checkParams('drag', point).length) continue;
    accepted++;
    const p = withDefaults('drag', point);
    const vt = dragSummary(p).terminalSpeed;
    const tr = track(p);
    assert.ok(Number.isFinite(tr.horizon) && tr.horizon > 0, `horizon ${tr.horizon}, ${JSON.stringify(point)}`);
    const times = [-1, 0, tr.horizon, 2 * tr.horizon, 1e6];
    for (let i = 1; i < 60; i++) times.push((tr.horizon * i) / 60);
    for (const t of times) {
      const st = tr.at(t);
      const msg = `t = ${t}, ${JSON.stringify(point)}`;
      for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} is ${v}, ${msg}`);
      const top = p.dropHeight * (1 + 1e-12);
      assert.ok(st.y >= 0 && st.y <= top && st.yFree >= 0 && st.yFree <= top, `heights, ${msg}`);
      assert.ok(st.v >= 0 && st.v <= vt * (1 + 1e-12), `speed between 0 and v_t, ${msg}`);
      assert.ok(st.drag >= 0 && st.drag <= st.weight * (1 + 1e-12), `drag between 0 and the weight, ${msg}`);
      assert.ok(st.a >= 0 && st.a <= p.gravity * (1 + 1e-12), `acceleration between 0 and g, ${msg}`);
    }
  }
  // 3⁵ = 243 points; the refused ones (a long drop of a light, wide ball through dense air) are skipped.
  assert.ok(accepted > 200 && accepted < grid.length, `${accepted} of ${grid.length} accepted`);
});

// ---- What the graphs, the energy bar, the notes and the tool's text show ----

test('the graphs and the energy bar plot the keys their labels name, in m/s, N and J', () => {
  // As the page reads them: each graph's title, x key and unit, y label and unit, and each series' key, label,
  // idea and dash; each store's key, label, idea and hatch.
  assert.deepEqual(
    graphs.map((g) => [g.title, g.x.key, g.x.unit, g.y.label, g.y.unit, g.series.map((s) => [s.key, s.label, s.idea, Boolean(s.dash)])]),
    [
      ['Speed against time', 't', 's', 'v', 'm/s', [['v', 'with drag', 'velocity', false], ['vFree', 'no drag', 'velocity', true]]],
      ['Forces against time', 't', 's', 'F', 'N', [['weight', 'weight', 'force', false], ['drag', 'air drag', 'force', true]]],
    ],
  );
  assert.equal(energy.unit, 'J');
  assert.deepEqual(
    energy.stores.map((s) => [s.key, s.label, s.idea, Boolean(s.hatch)]),
    [
      ['kinetic', 'kinetic', 'kinetic', false],
      ['potential', 'potential', 'potential', false],
      ['heat', 'heat in the air', 'heat', false],
      ['impact', 'impact', 'heat', true],
    ],
  );
  // The worked drop read through the definitions, by label, as the page plots it (values worked above).
  const p = withDefaults('drag', WORKED);
  const curves = (t) => Object.fromEntries(graphs.flatMap((g) => g.series.map((s) => [s.label, dragAt(p, t)[s.key]])));
  const bar = (t) => Object.fromEntries(energy.stores.map((s) => [s.label, dragAt(p, t)[s.key]]));
  // t = ln 2: v = 10·0.6 = 6 m/s, the ghost 10·ln 2 = 6.931472 m/s, the weight 1·10 = 10 N, the drag 0.1·6² = 3.6 N.
  const c = curves(Math.LN2);
  close(c['with drag'], 6, 1e-12, 'speed graph, with drag');
  close(c['no drag'], 6.931472, 1e-7, 'speed graph, no drag');
  close(c.weight, 10, 1e-12, 'forces graph, weight');
  close(c['air drag'], 3.6, 1e-12, 'forces graph, air drag');
  // t = ln 3: kinetic ½·1·8² = 32 J, potential 10·14.891744 = 148.917438 J, heat 10·5.108256 − 32 = 19.082562 J,
  // no impact yet. At 2.9 s it is down: nothing moving or high up, heat 150.915782 J, impact 49.084218 J.
  const falling = bar(Math.log(3));
  close(falling.kinetic, 32, 1e-12, 'bar, kinetic at ln 3 s');
  close(falling.potential, 148.917438, 1e-8, 'bar, potential at ln 3 s');
  close(falling['heat in the air'], 19.082562, 1e-7, 'bar, heat at ln 3 s');
  assert.equal(falling.impact, 0, 'bar, impact at ln 3 s');
  const down = bar(2.9);
  assert.deepEqual([down.kinetic, down.potential], [0, 0], 'bar, kinetic and potential once down');
  close(down['heat in the air'], 150.915782, 1e-8, 'bar, heat once down');
  close(down.impact, 49.084218, 1e-8, 'bar, impact once down');
});

test("the tool's text: the topic, the refusal rule and the equation line, word for word", () => {
  assert.equal(
    spec.topic,
    'an object dropped through air with air resistance (quadratic drag, terminal velocity, why light, wide things fall slowly, a fall with air compared with one in a vacuum; air density and drag coefficient held constant, buoyancy ignored).',
  );
  // "Over 7 times as fast": at the limit H·k/m = 25 the ball lands at v_t·√(1 − e⁻⁵⁰) = v_t, and the drop with no
  // air at √(2·g·H) = √(2·H·k/m)·v_t = √50·v_t = 7.07·v_t.
  assert.equal(
    spec.rules,
    'drag is also rejected when airDensity·dragArea·dropHeight / (2·mass) is over 25: the ball would fall nearly all the way at its terminal speed, while the same drop with no air hits the ground over 7 times as fast, too far apart to draw on one scale.',
  );
  assert.equal(summary(withDefaults('drag')).equation, 'm·dv/dt = m·g − ½·ρ·C_dA·v²,   v = v_t·tanh(g·t/v_t),   v_t = √(2·m·g/(ρ·C_dA))');
});

test('the outlines are printed every 1, 2, 2.5 or 5 times a power of ten seconds, at least an eighth of the fall', () => {
  // [fall time (s), step (s)]: an eighth of 6.407508 s (the defaults) is 0.80 s, so 1 s; of 1.427916 s, 0.18 s, so
  // 0.2 s; of 0.469306 s, 0.059 s, so 0.1 s; of 20 s, exactly 2.5 s; of 32.81276 s, 4.1 s, so 5 s; of 8 s, exactly
  // 1 s; of 79 s, 9.9 s, so 10 s; of 146.3 s, 18.3 s, so 20 s.
  const cases = [[6.407508, 1], [1.427916, 0.2], [0.469306, 0.1], [20, 2.5], [32.81276, 5], [8, 1], [79, 10], [146.3, 20]];
  for (const [fall, step] of cases) close(flashStep(fall), step, 1e-12, `outlines for a ${fall} s fall`);
});

test('how the fall ends: near terminal speed, hardly slowed, or still speeding up, either side of each line', () => {
  const story = (o) => dragStory(withDefaults('drag', o));
  // The speed is within 5% of v_t once v² = v_t²·(1 − e^(−2·d·k/m)) reaches 0.95²·v_t², at
  // d = ½·ln(1/(1 − 0.9025))·m/k = ½·ln 10.25641·m/k = ½·2.3279029·m/k = 1.1639515·m/k. 'terminal' needs that for at
  // least the last half of the drop. The defaults (m/k = 1/0.0245 = 40.816327 m): 100 − 1.1639515·40.816327
  // = 100 − 47.508222 = 52.491778 m ≥ 50. It lands at √(1 − e^−4.9) = 0.99626975 of v_t, and the air takes
  // 782.286755 of the 981 J: 0.79743808.
  const defaults = story({});
  assert.equal(defaults.regime, 'terminal');
  close(defaults.near, 52.491778, 1e-7, 'defaults: the last metres within 5% of v_t');
  close(defaults.landShare, 0.99626975, 1e-7, 'defaults: landing speed over v_t');
  close(defaults.heatShare, 0.79743808, 1e-7, 'defaults: heat over m·g·H');
  assert.equal(defaults.supersonic, false);
  // The worked drop (m/k = 10 m) from 24 m: 24 − 11.639515 = 12.360485 m ≥ 12, terminal. From 23 m: 11.360485 m
  // < 11.5, not; it lands at √(1 − e^−4.6) = √0.98994816 = 0.99496139 of v_t, 9.95 m/s, far below the √460
  // = 21.45 m/s with no air: still speeding up.
  const tall = story({ ...WORKED, dropHeight: 24 });
  assert.equal(tall.regime, 'terminal');
  close(tall.near, 12.360485, 1e-7, 'from 24 m: the last metres within 5% of v_t');
  // Close above the line: 1 kg, air 1 kg/m³, Cd·A 0.05 m² give k = 0.025 kg/m, m/k = 40 m. From 94 m the last
  // 94 − 1.1639515·40 = 94 − 46.55806 = 47.44194 m are within 5%: at least half of 94, though under 0.505 of it.
  const edge = story({ mass: 1, airDensity: 1, dragArea: 0.05, dropHeight: 94 });
  assert.equal(edge.regime, 'terminal');
  close(edge.near, 47.44194, 1e-7, 'from 94 m at m/k 40 m: the last metres within 5% of v_t');
  const short = story({ ...WORKED, dropHeight: 23 });
  assert.equal(short.regime, 'speeding');
  close(short.near, 11.360485, 1e-7, 'from 23 m: the last metres within 5% of v_t');
  close(short.landShare, 0.99496139, 1e-7, 'from 23 m: landing speed over v_t');
  // SLOW from 6 m (H·k/m = 0.06) lands at √(1000·(1 − e^−0.12)) = √113.07956 = 10.633887 m/s, 0.33627305 of v_t,
  // against √120 = 10.954451 m/s with no air: 0.97073668 of it, so drag hardly matters. The air takes
  // 600 − ½·10·113.07956 = 34.602184 J of the 600 J: 0.05767031. From 7 m: √(1000·(1 − e^−0.14)) = √130.64177
  // = 11.429863 m/s against √140 = 11.832160 m/s, 0.96599972: still speeding up, at 0.36144400 of v_t.
  const six = story({ ...SLOW, dropHeight: 6 });
  assert.equal(six.regime, 'hardly');
  close(six.landShare, 0.33627305, 1e-7, 'from 6 m: landing speed over v_t');
  close(six.heatShare, 0.05767031, 1e-6, 'from 6 m: heat over m·g·H');
  const seven = story({ ...SLOW, dropHeight: 7 });
  assert.equal(seven.regime, 'speeding');
  close(seven.landShare, 0.361444, 1e-6, 'from 7 m: landing speed over v_t');
  // FAST: v_t = 447.2 m/s, above the 340 m/s of sound. Cd·A = 0.004 m² instead gives k = 0.002 kg/m and
  // v_t = √(200/0.002) = √100000 = 316.2 m/s, below it.
  assert.equal(story(FAST).supersonic, true);
  assert.equal(story({ ...FAST, dragArea: 0.004 }).supersonic, false);
  // Either side of 340 m/s on the slider steps: 10 kg, Cd·A 0.001 m², g 9.81, so m·g = 98.1 N. Air of 1.695 kg/m³
  // gives k = 0.0008475 kg/m and v_t = √(98.1/0.0008475) = √115752.21 = 340.22 m/s, just faster than sound; air of
  // 1.7 kg/m³ gives k = 0.00085 kg/m and v_t = √115411.76 = 339.72 m/s, just slower.
  const EDGE = { mass: 10, dragArea: 0.001, gravity: 9.81, dropHeight: 100 };
  assert.equal(story({ ...EDGE, airDensity: 1.695 }).supersonic, true);
  assert.equal(story({ ...EDGE, airDensity: 1.7 }).supersonic, false);
});

test('the notes, one idea each, carry the numbers worked above in every regime; describe() says what is drawn', () => {
  const page = (o) => {
    const p = withDefaults('drag', o);
    const s = dragSummary(p);
    return { notes: notes(p, s, { track: track(p) }), describe: describe(p, s) };
  };
  // The defaults: v_t 20.01 m/s against the 1·9.81 N weight; within 5% of it for the last 52.49 m; the air takes
  // 782.3 J of the 981 J, 79.7%, two figures 80%.
  assert.deepEqual(page({}).notes, [
    'Drag grows as v², and at 20.01 m/s it would equal the 9.81 N weight: the terminal speed.',
    'It is within 5% of terminal speed for the last 52.49 m of the 100 m drop.',
    'The air takes 782.3 J of the 981 J (80%) as heat; the ground takes the rest in the impact.',
  ]);
  // The worked drop from 5 m (H·k/m = 0.5) lands at 10·√(1 − e⁻¹) = 10·√0.63212056 = 7.950601 m/s, 79.5% of v_t
  // (three figures), and the air takes 50 − ½·63.212056 = 18.393972 J of the 50 J: a share of 1 − (1 − e⁻¹) = e⁻¹
  // = 36.8%, two figures 37%.
  assert.deepEqual(page({ ...WORKED, dropHeight: 5 }).notes, [
    'Drag grows as v², and at 10 m/s it would equal the 10 N weight: the terminal speed.',
    'It is still speeding up when it lands, at 79.5% of terminal speed.',
    'The air takes 18.39 J of the 50 J (37%) as heat; the ground takes the rest in the impact.',
  ]);
  // Just short of 'terminal' (SLIVER): 7 − 1.1639515·3.030303 = 7 − 3.527126 = 3.472874 m < 3.5, and it lands at
  // √(1 − e^−4.62) = √0.99014720 = 0.99506141 of v_t: 99.5%, which two figures would print as 100%.
  assert.equal(page(SLIVER).notes[1], 'It is still speeding up when it lands, at 99.5% of terminal speed.');
  // SLOW from 6 m (worked above): v_t 31.62 m/s against the 10·10 = 100 N weight; it lands at 10.63 m/s against
  // 10.95 m/s with no air; the air takes 34.6 J of the 600 J, 5.77%, two figures 5.8%.
  assert.deepEqual(page({ ...SLOW, dropHeight: 6 }).notes, [
    'Drag grows as v², and at 31.62 m/s it would equal the 100 N weight: the terminal speed.',
    'Over 6 m drag hardly matters: it lands at 10.63 m/s, against 10.95 m/s with no air.',
    'The air takes 34.6 J of the 600 J (5.8%) as heat; the ground takes the rest in the impact.',
  ]);
  // FAST: v_t 447.2 m/s against the 20·10 = 200 N weight, faster than sound. From 10 m (H·k/m = 0.0005) it lands at
  // √(200000·(1 − e^−0.001)) = √199.90003 = 14.13860 m/s, which prints as 14.14 like the √200 = 14.14214 m/s with
  // no air. The air takes 2000 − ½·20·199.90003 = 0.99967 J of the 2000 J: 0.050%.
  assert.deepEqual(page(FAST).notes, [
    'Drag would equal the 200 N weight only at 447.2 m/s, faster than sound, where real drag no longer grows as v².',
    'Over 10 m drag hardly matters: it lands at 14.14 m/s, the same to 4 figures as with no air.',
    'The air takes 0.9997 J of the 2000 J (0.05%) as heat; the ground takes the rest in the impact.',
  ]);
  // The worked drop: an eighth of its 2.688536 s fall is 0.336 s, so outlines every 0.5 s; the rest from the
  // results test.
  assert.equal(
    page(WORKED).describe,
    "Side view of a 1 kg ball dropped from rest 20 m above the ground through air of density 1 kg/m³ (drag area Cd·A = 0.2 m²), beside a dashed ghost making the same drop with no air. Pencil outlines show where each was every 0.5 s. With drag it lands after 2.689 s at 9.908 m/s (its terminal speed is 10 m/s); with no air it would land after 2 s at 20 m/s. Arrows show the ball's weight (mg), the drag of the air on it once it is big enough to draw, the ground's push once it lands (N), and each ball's velocity (v).",
  );
  // The defaults: outlines every 1 s, and the results worked in the second test.
  assert.ok(
    page({}).describe.includes('every 1 s. With drag it lands after 6.408 s at 19.94 m/s (its terminal speed is 20.01 m/s); with no air it would land after 4.515 s at 44.29 m/s.'),
  );
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('drag', params).find((q) => q.id === id);

test('the drag lesson answers from the physics at the defaults', () => {
  // k = ½·1.225·0.04 = 0.0245 kg/m: v_t = √(9.81/0.0245) = 20.01 m/s, 40.02 m/s at 4 kg. With no air, 100 m takes
  // √(200/9.81) = 4.515 s at any mass; through air t = (v_t/g)·arccosh(e^(H·k/m)): 6.408 s at 1 kg, 4.987 s at 4 kg.
  // Half as dense air (1.225/2 snaps to 0.615): v_t = 28.24 m/s, landing at 28.24·√(1 − e^(−2.46)) = 27.01 m/s
  // instead of 20.01·√(1 − e^(−4.9)) = 19.94 m/s.
  assert.deepEqual(lesson('drag').map((q) => [q.id, q.answer]), [['heavier', 'up'], ['vacuum', 'same'], ['thinner', 'up']]);
  assert.match(asked({}, 'heavier').explain, /^Its terminal speed went from 20\.01 m\/s to 40\.02 m\/s\./);
  assert.match(asked({}, 'vacuum').explain, /^With no air it falls the 100 m in 4\.515 s both times: .*\(4\.987 s instead of 6\.408 s\)/);
  assert.match(asked({}, 'thinner').explain, /^It lands at 27\.01 m\/s instead of 19\.94 m\/s\. .*from 20\.01 m\/s to 28\.24 m\/s\.$/);
  assert.deepEqual(asked({}, 'thinner').changes, [{ key: 'airDensity', from: 1.225, to: 0.615 }]);
  // Each question as the page poses it: the 1 kg ball goes to 4 kg twice, and the air from 1.225 to 0.615 kg/m³.
  const more = [['up', 'goes up'], ['same', 'stays the same'], ['down', 'goes down']];
  assert.deepEqual(lesson('drag').map((q) => [q.id, q.ask, q.about, q.options, q.answer, q.changes]), [
    ['heavier', 'Make the ball four times as heavy.', 'Its terminal speed (the top speed it can reach)…', more, 'up', [{ key: 'mass', from: 1, to: 4 }]],
    ['vacuum', 'Make the ball four times as heavy.', 'With no air at all, the time it takes to fall…', [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']], 'same', [{ key: 'mass', from: 1, to: 4 }]],
    ['thinner', 'Make the air half as dense.', 'The speed it hits the ground at…', more, 'up', [{ key: 'airDensity', from: 1.225, to: 0.615 }]],
  ]);
  // 40.02 m/s is far below the 340 m/s of sound, so the v² rule needs no note.
  assert.equal(
    asked({}, 'heavier').explain,
    'Its terminal speed went from 20.01 m/s to 40.02 m/s. It stops speeding up when the drag equals its weight; four times the weight needs four times the drag, and drag grows with the square of the speed, so that takes twice the speed.',
  );
  assert.equal(
    asked({}, 'vacuum').explain,
    'With no air it falls the 100 m in 4.515 s both times: gravity speeds up every kilogram alike, so with nothing else acting every mass falls together. Through air the heavier ball does land sooner (4.987 s instead of 6.408 s), because the drag slows it less for its weight.',
  );
});

test('when drag hardly matters the vacuum question says both times print alike, instead of "0.4515 s instead of 0.4515 s"', () => {
  // The review's drop: 1 m through air of 0.01 kg/m³, so k = ½·0.01·0.04 = 0.0002 kg/m and H·k/m = 0.0002 at 1 kg,
  // 0.00005 at 4 kg. My closed form (v_t/g)·arccosh(e^(H·k/m)) and an RK4 run both give 0.4515387 s and 0.4515274 s:
  // 0.4515 s either way, like the √(2/9.81) = 0.4515 s with no air.
  assert.equal(
    asked({ dropHeight: 1, airDensity: 0.01 }, 'vacuum').explain,
    'With no air it falls the 1 m in 0.4515 s both times: gravity speeds up every kilogram alike, so with nothing else acting every mass falls together. Through air the heavier ball lands sooner, but over this drop the drag is so weak that both times are 0.4515 s to 4 figures.',
  );
  // C_d·A = 0.005 m², air of 0.05 kg/m³, 5 m: 1.009743 s at 1 kg and 1.009664 s at 4 kg, both 1.01 s, as is
  // √(10/9.81) = 1.009638 s with no air.
  assert.equal(
    asked({ dragArea: 0.005, airDensity: 0.05, dropHeight: 5 }, 'vacuum').explain,
    'With no air it falls the 5 m in 1.01 s both times: gravity speeds up every kilogram alike, so with nothing else acting every mass falls together. Through air the heavier ball lands sooner, but over this drop the drag is so weak that both times are 1.01 s to 4 figures.',
  );
});

test('past the speed of sound the heavier question keeps v² to the model, as the scene note does', () => {
  // Air of 0.01 kg/m³: k = 0.0002 kg/m, v_t = √(9.81/0.0002) = √49050 = 221.5 m/s, and at 4 kg √196200 = 442.9 m/s,
  // faster than sound. The note beside the 4 kg drop says real drag stops growing as v² there.
  const q = asked({ airDensity: 0.01 }, 'heavier');
  assert.equal(
    q.explain,
    'Its terminal speed went from 221.5 m/s to 442.9 m/s. It stops speeding up when the drag equals its weight; four times the weight needs four times the drag, and drag grows with the square of the speed in this model, which keeps Cd·A fixed, so that takes twice the speed.',
  );
  const s = dragSummary(q.after);
  assert.equal(notes(q.after, s, { track: track(q.after) })[0], 'Drag would equal the 39.24 N weight only at 442.9 m/s, faster than sound, where real drag no longer grows as v².');
});

test('the drag lesson answers from the physics at other settings', () => {
  // 0.5 kg, C_d·A = 0.1 m², ρ = 1.2, 50 m, g = 3.71 (Mars): k = 0.06, v_t = √(0.5·3.71/0.06) = 5.56 m/s, 11.12 m/s
  // at 2 kg. With no air: √(100/3.71) = 5.192 s; through air 10.03 s at 0.5 kg, 6.536 s at 2 kg. At ρ = 0.6: v_t =
  // 7.863 m/s, landing at 7.854 m/s instead of 5.56 m/s.
  const p = { mass: 0.5, dragArea: 0.1, airDensity: 1.2, dropHeight: 50, gravity: 3.71 };
  assert.deepEqual(lesson('drag', p).map((q) => [q.id, q.answer]), [['heavier', 'up'], ['vacuum', 'same'], ['thinner', 'up']]);
  assert.match(asked(p, 'heavier').explain, /^Its terminal speed went from 5\.56 m\/s to 11\.12 m\/s\./);
  assert.match(asked(p, 'vacuum').explain, /^With no air it falls the 50 m in 5\.192 s both times: .*\(6\.536 s instead of 10\.03 s\)/);
  assert.match(asked(p, 'thinner').explain, /^It lands at 7\.854 m\/s instead of 5\.56 m\/s\. .*to 7\.863 m\/s\.$/);
  // 4 × 6 kg is off the slider, so both mass questions wait.
  assert.deepEqual(lesson('drag', { mass: 6 }).map((q) => q.id), ['thinner']);
});

test('the drag cheat sheet works its example from the physics module', () => {
  // The drop gives 1·9.81·100 = 981 J; the ball keeps ½·19.94² = 198.7 J, so the air takes 782.3 J.
  const p = withDefaults('drag');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A 1 kg ball with C_d·A = 0.04 m² is dropped from 100 m through air of density 1.225 kg/m³, where g = 9.81 m/s². How fast does it land?',
    'Terminal speed: v_t = √(2·m·g / (ρ·C_d·A)) = 20.01 m/s.',
    'It lands after 6.408 s at 19.94 m/s; with no air it would land after 4.515 s at 44.29 m/s.',
    'The air takes 782.3 J of the 981 J the drop gives, as heat.',
  ]);
});

test('the drag cheat sheet gives every symbol with its unit, C_d the right way round, and the assumptions', () => {
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [['m', 'kg'], ['v', 'm/s'], ['dv/dt', 'm/s²'], ['t', 's'], ['g', 'm/s²'], ['ρ', 'kg/m³'], ['C_d', ''], ['A', 'm²'], ['v_t', 'm/s'], ['tanh', '']]);
  // A bigger C_d means more drag, ½·ρ·C_d·A·v², so a less streamlined shape.
  assert.deepEqual(sheet.symbols[6], ['C_d', 'drag coefficient: how much drag its shape makes (smaller is more streamlined)', '']);
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'The air has the same density all the way down, and it is still: no wind.');
});

test("'heavier' names the factors played when the mass played is a step a little off four times", () => {
  // 0.67 kg asked four times as heavy plays the step 2.7 kg, 4.03 times; v_t = √(2mg/(ρ·Cd·A)) goes
  // √(2·0.67·9.81/(1.225·0.04)) = 16.38 m/s to √(2·2.7·9.81/0.049) = 32.88 m/s, √4.03 = 2.007 times.
  const q = asked({ mass: 0.67 }, 'heavier');
  assert.deepEqual(q.changes, [{ key: 'mass', from: 0.67, to: 2.7 }]);
  assert.equal(q.explain, 'Its terminal speed went from 16.38 m/s to 32.88 m/s. It stops speeding up when the drag equals its weight; 4.03 times the weight needs 4.03 times the drag, and drag grows with the square of the speed, so that takes 2.007 times the speed.');
});
