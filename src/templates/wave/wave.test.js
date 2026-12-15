import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkParams, lesson, liveRows, resultRows, withDefaults } from '../../registry.js';
import {
  MAX_SLOPE,
  MAX_WEIGHT,
  antinodePositions,
  assumptions,
  energy,
  graphs,
  nodePositions,
  refuse,
  spec,
  standingWave,
  stringWeight,
  summary,
  track,
  travellingWave,
  waveSummary,
} from './physics.js';
import { describe, formula, heightScale, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

const wave = (params = {}) => withDefaults('wave', params);

// Energy check used in the comments below: E = ¼·μ·L·ω²·A² with ω = n·π·v/L and μ·v² = T gives E = π²·n²·T·A²/(4L).
// π² = 9.8696044.

test('defaults: a 1.5 m string at 60 N and 6 g/m, in its third harmonic, sounds 100 Hz', () => {
  const s = waveSummary(wave());
  // v = √(T/μ) = √(60 / 0.006) = √10000 = 100 m/s
  close(s.waveSpeed, 100, 1e-12, 'wave speed');
  // λ = 2L/n = 2·1.5/3 = 1 m
  close(s.wavelength, 1, 1e-12, 'wavelength');
  // f = v/λ = 100/1 = 100 Hz; the fundamental v/(2L) = 100/3 = 33.333333 Hz
  close(s.frequency, 100, 1e-12, 'frequency');
  close(s.fundamental, 33.333333, 1e-7, 'fundamental');
  // E = π²·9·60·0.01²/(4·1.5) = 0.009·π² = 0.088826440 J
  close(s.energy, 0.08882644, 1e-7, 'energy');
  // A·ω = 0.01 m · 2π·100 /s = 2π = 6.2831853 m/s
  close(s.maxSpeed, 6.2831853, 1e-7, 'top speed');
  // k·A = (2π/λ)·A = 2π·0.01 = 0.062831853
  close(s.maxSlope, 0.062831853, 1e-7, 'steepest slope');
  assert.equal(s.equation, 'y = A·sin(kx)·cos(ωt) = ½A·sin(kx − ωt) + ½A·sin(kx + ωt),   k = nπ/L,   v = √(T/μ),   f = n·v/(2L)');
  assert.deepEqual(Object.keys(s).sort(), [...Object.keys(spec.results), 'equation'].sort());
  assert.equal(summary, waveSummary);
  assert.deepEqual(checkParams('wave', {}), [], 'the defaults are accepted');
});

test('speed, wavelength, frequencies, energy and top speed in four hand-worked cases', () => {
  const cases = [
    // L 2 m, T 40 N, μ 1 g/m, n 1, A 20 mm: v = √(40/0.001) = 200 m/s; λ = 2·2/1 = 4 m; f = 200/4 = 50 Hz, the
    // fundamental itself; E = π²·1·40·0.02²/(4·2) = 0.002·π² = 0.019739209 J; A·ω = 0.02·2π·50 = 2π = 6.2831853 m/s;
    // k·A = (2π/4)·0.02 = 0.031415927.
    {
      params: { stringLength: 2, tension: 40, linearDensity: 1, harmonic: 1, amplitude: 20 },
      v: 200, wavelength: 4, f: 50, f1: 50, E: 0.019739209, top: 6.2831853, slope: 0.031415927,
    },
    // L 0.5 m, T 80 N, μ 0.5 g/m, n 2, A 5 mm: v = √(80/0.0005) = √160000 = 400 m/s; λ = 2·0.5/2 = 0.5 m;
    // f = 400/0.5 = 800 Hz; f1 = 400/(2·0.5) = 400 Hz; E = π²·4·80·0.005²/(4·0.5) = 0.004·π² = 0.039478418 J;
    // A·ω = 0.005·2π·800 = 8π = 25.132741 m/s; k·A = (2π/0.5)·0.005 = 0.062831853.
    {
      params: { stringLength: 0.5, tension: 80, linearDensity: 0.5, harmonic: 2, amplitude: 5 },
      v: 400, wavelength: 0.5, f: 800, f1: 400, E: 0.039478418, top: 25.132741, slope: 0.062831853,
    },
    // The fastest corner. L 0.2 m, T 1000 N, μ 0.5 g/m, n 8, A 0.5 mm: v = √(1000/0.0005) = √2000000 = 1414.2136 m/s;
    // λ = 0.4/8 = 0.05 m; f = 1414.2136/0.05 = 28284.271 Hz; f1 = 1414.2136/0.4 = 3535.5339 Hz;
    // E = π²·64·1000·0.0005²/(4·0.2) = 0.02·π² = 0.19739209 J; A·ω = 0.0005·2π·28284.271 = π·28.284271 = 88.857659 m/s;
    // k·A = (2π/0.05)·0.0005 = 0.062831853.
    {
      params: { stringLength: 0.2, tension: 1000, linearDensity: 0.5, harmonic: 8, amplitude: 0.5 },
      v: 1414.2136, wavelength: 0.05, f: 28284.271, f1: 3535.5339, E: 0.19739209, top: 88.857659, slope: 0.062831853,
    },
    // The slowest string kept: the longest and heaviest, at the least tension that holds its weight (49 N is refused,
    // see the weight test). L 5 m, T 50 N, μ 100 g/m, n 1, A 50 mm: v = √(50/0.1) = √500 = 22.360680 m/s; λ = 10 m;
    // f = f1 = 22.360680/10 = 2.2360680 Hz; E = π²·1·50·0.05²/(4·5) = 0.00625·π² = 0.061685028 J;
    // A·ω = 0.05·2π·2.2360680 = 0.1π·2.2360680 = 0.70248147 m/s; k·A = (2π/10)·0.05 = 0.031415927.
    {
      params: { stringLength: 5, tension: 50, linearDensity: 100, harmonic: 1, amplitude: 50 },
      v: 22.36068, wavelength: 10, f: 2.236068, f1: 2.236068, E: 0.061685028, top: 0.70248147, slope: 0.031415927,
    },
  ];
  for (const { params, v, wavelength, f, f1, E, top, slope } of cases) {
    const msg = JSON.stringify(params);
    assert.deepEqual(checkParams('wave', params), [], `${msg} is accepted`);
    const s = waveSummary(wave(params));
    close(s.waveSpeed, v, 1e-7, `wave speed, ${msg}`);
    close(s.wavelength, wavelength, 1e-12, `wavelength, ${msg}`);
    close(s.frequency, f, 1e-7, `frequency, ${msg}`);
    close(s.fundamental, f1, 1e-7, `fundamental, ${msg}`);
    close(s.energy, E, 1e-7, `energy, ${msg}`);
    close(s.maxSpeed, top, 1e-7, `top speed, ${msg}`);
    close(s.maxSlope, slope, 1e-7, `steepest slope, ${msg}`);
    // Two periods: 2/f.
    close(track(wave(params)).horizon, 2 / f, 1e-7, `horizon, ${msg}`);
  }
});

test('limits: a heavier string is slower and lower but holds the same energy; energy goes as n² and A²', () => {
  const base = waveSummary(wave());
  // Four times the linear density (24 g/m): v = √(60/0.024) = √2500 = 50 m/s, half; f = 50 Hz; the top speed
  // A·ω = 0.01·2π·50 = π = 3.1415927 m/s, half; the energy π²·n²·T·A²/(4L) has no μ in it: 0.088826440 J again.
  const heavy = waveSummary(wave({ linearDensity: 24 }));
  close(heavy.waveSpeed, 50, 1e-12, 'heavier string: half the speed');
  close(heavy.frequency, 50, 1e-12, 'heavier string: half the frequency');
  close(heavy.maxSpeed, 3.1415927, 1e-7, 'heavier string: half the top speed');
  close(heavy.energy, base.energy, 1e-12, 'heavier string: the same energy');
  // Harmonic 1 at 5 mm: E = π²·1·60·0.005²/(4·1.5) = 0.00025·π² = 0.0024674011 J, 1/36 of the default (n 3, A 10 mm).
  const low = waveSummary(wave({ harmonic: 1, amplitude: 5 }));
  close(low.energy, 0.0024674011, 1e-7, 'n 1, A 5 mm');
  // The fundamental: one loop, λ = 2L = 3 m, f = f1 = 100/3 = 33.333333 Hz; nodes only at the ends, one antinode mid-way.
  close(low.wavelength, 3, 1e-12, 'fundamental wavelength');
  close(low.frequency, 33.333333, 1e-7, 'fundamental frequency');
  close(low.frequency, low.fundamental, 1e-12, 'n 1 is the fundamental');
  assert.deepEqual(nodePositions(wave({ harmonic: 1 })), [0, 1.5]);
  assert.deepEqual(antinodePositions(wave({ harmonic: 1 })), [0.75]);
});

test('nodes every half wavelength stay still; antinodes between them swing the full amplitude', () => {
  const p = wave();
  // λ/2 = 0.5 m: nodes at 0, 0.5, 1, 1.5 m; antinodes at λ/4, 3λ/4, 5λ/4 = 0.25, 0.75, 1.25 m.
  const nodes = nodePositions(p);
  const antinodes = antinodePositions(p);
  assert.equal(nodes.length, 4);
  assert.equal(antinodes.length, 3);
  [0, 0.5, 1, 1.5].forEach((x, j) => close(nodes[j], x, 1e-12, `node ${j}`));
  [0.25, 0.75, 1.25].forEach((x, j) => close(antinodes[j], x, 1e-12, `antinode ${j}`));
  for (const t of [0, 0.0013, 0.0042, 0.0177]) {
    for (const x of nodes) assert.ok(Math.abs(standingWave(p, x, t)) < 1e-15, `still at the node x = ${x}, t = ${t}`);
  }
  // At t = 0 the loops alternate: +A, −A, +A (sin(π/2), sin(3π/2), sin(5π/2)), A = 0.01 m.
  [0.01, -0.01, 0.01].forEach((y, j) => close(standingWave(p, antinodes[j], 0), y, 1e-12, `antinode ${j} at t = 0`));
  // Harmonic 8 on 0.2 m: λ/2 = 0.025 m, 9 nodes, the last at 0.2 m.
  const high = nodePositions(wave({ stringLength: 0.2, harmonic: 8, amplitude: 0.5 }));
  assert.equal(high.length, 9);
  close(high[1], 0.025, 1e-12, 'λ/2 at n 8');
  close(high[8], 0.2, 1e-12, 'the far end is a node');
});

// Checks one state of a track against a hand-worked row; the graph's two waves (right, left) only where given.
function checkRow(st, row, E) {
  const msg = `t = ${row.t}`;
  close(st.t, row.t, 1e-12, `time, ${msg}`);
  if ('phase' in row) close(st.phase, row.phase, 1e-7, `phase, ${msg}`);
  if ('swing' in row) close(st.swing, row.swing, 1e-7, `swing, ${msg}`);
  close(st.antinode, row.antinode, 1e-7, `displacement, ${msg}`);
  close(st.antinodePart, row.part, 1e-7, `travelling wave, ${msg}`);
  close(st.antinodeVelocity, row.velocity, 1e-7, `velocity, ${msg}`);
  close(st.kinetic, row.kinetic, 1e-6, `kinetic, ${msg}`);
  close(st.potential, row.potential, 1e-6, `elastic, ${msg}`);
  close(st.total, E, 1e-7, `total, ${msg}`);
  close(st.rightWave, row.right, 1e-7, `wave going right at λ/8, ${msg}`);
  close(st.leftWave, row.left, 1e-7, `wave going left at λ/8, ${msg}`);
}

test('the default track at chosen times: the first antinode, its velocity, the energy split and the two waves at λ/8', () => {
  const tr = track(wave());
  // Period 1/f = 0.01 s, ω = 200π /s; at the first antinode y = 10 mm·cos(ωt), each travelling wave 5 mm·cos(ωt),
  // velocity −A·ω·sin(ωt) = −2π·sin(ωt) m/s; kinetic E·sin²(ωt), elastic E·cos²(ωt), E = 0.088826440 J.
  // At x = λ/8 = 0.125 m, kx = 2π·0.125 = π/4 (45°): going right 5 mm·sin(45° − ωt), going left 5 mm·sin(45° + ωt).
  close(tr.horizon, 0.02, 1e-12, 'two periods');
  const rows = [
    // t = 0: phase 0. All the energy is elastic. Both waves 5·sin 45° = 3.5355339 mm.
    { t: 0, phase: 0, swing: 1, antinode: 10, part: 5, velocity: 0, kinetic: 0, potential: 0.08882644, right: 3.5355339, left: 3.5355339 },
    // t = P/8 = 0.00125 s: phase π/4 = 0.78539816; 10·cos 45° = 7.0710678 mm; −2π·sin 45° = −4.4428829 m/s; half and half.
    // Right 5·sin 0° = 0; left 5·sin 90° = 5 mm.
    { t: 0.00125, phase: 0.78539816, swing: 0.70710678, antinode: 7.0710678, part: 3.5355339, velocity: -4.4428829, kinetic: 0.04441322, potential: 0.04441322, right: 0, left: 5 },
    // t = P/4 = 0.0025 s: phase π/2; the string is flat and fastest, all the energy kinetic.
    // Right 5·sin(−45°) = −3.5355339; left 5·sin 135° = 3.5355339 mm: they cancel, as the flat string says.
    { t: 0.0025, phase: 1.5707963, swing: 0, antinode: 0, part: 0, velocity: -6.2831853, kinetic: 0.08882644, potential: 0, right: -3.5355339, left: 3.5355339 },
    // t = P/3 = 1/300 s: phase 120°; 10·cos 120° = −5 mm; −2π·sin 120° = −2π·0.8660254 = −5.4413981 m/s;
    // kinetic ¾·E = 0.066619830 J, elastic ¼·E = 0.022206610 J.
    // Right 5·sin(−75°) = −5·0.96592583 = −4.8296291; left 5·sin 165° = 5·sin 15° = 5·0.25881905 = 1.2940952 mm.
    { t: 1 / 300, phase: 2.0943951, swing: -0.5, antinode: -5, part: -2.5, velocity: -5.4413981, kinetic: 0.06661983, potential: 0.02220661, right: -4.8296291, left: 1.2940952 },
    // t = P/2 = 0.005 s: phase π; the string upside down and still. Right 5·sin(−135°) = left 5·sin 225° = −3.5355339 mm.
    { t: 0.005, phase: 3.1415927, swing: -1, antinode: -10, part: -5, velocity: 0, kinetic: 0, potential: 0.08882644, right: -3.5355339, left: -3.5355339 },
    // t = 0.006 s, where the screenshots stop (30% of the horizon): phase 216°; 10·cos 216° = −10·cos 36° = −8.0901699 mm;
    // −2π·sin 216° = 2π·sin 36° = 2π·0.58778525 = 3.6931636 m/s; sin² 36° = (10 − 2√5)/16 = 0.34549150, so kinetic
    // 0.08882644·0.34549150 = 0.030688780 J and elastic 0.08882644·0.65450850 = 0.058137660 J.
    // Right 5·sin(45° − 216°) = 5·sin(−171°) = −5·sin 9° = −5·0.15643447 = −0.78217233 mm;
    // left 5·sin 261° = −5·sin 81° = −5·0.98768834 = −4.9384417 mm.
    { t: 0.006, phase: 3.7699112, swing: -0.80901699, antinode: -8.0901699, part: -4.045085, velocity: 3.6931636, kinetic: 0.03068878, potential: 0.05813766, right: -0.78217233, left: -4.9384417 },
  ];
  for (const row of rows) checkRow(tr.at(row.t), row, 0.08882644);
});

test('an even harmonic at chosen times: the first antinode is the one nearest the tied end', () => {
  // L 0.5 m, T 80 N, μ 0.5 g/m, n 2, A 5 mm (worked above): v = 400 m/s, λ = 0.5 m, f = 800 Hz, so P = 0.00125 s and
  // ω = 1600π /s; E = 0.039478418 J; A·ω = 8π = 25.132741 m/s. The first antinode is at λ/4 = 0.125 m, where
  // sin(kx) = sin(π/2) = 1 (the second, at 0.375 m, swings the other way: sin(3π/2) = −1). λ/8 = 0.0625 m, kx = π/4.
  const tr = track(wave({ stringLength: 0.5, tension: 80, linearDensity: 0.5, harmonic: 2, amplitude: 5 }));
  close(tr.horizon, 0.0025, 1e-12, 'two periods');
  const rows = [
    // t = P/8 = 0.00015625 s, ωt = 45°: 5·cos 45° = 3.5355339 mm; each wave 2.5·cos 45° = 1.7677670 mm;
    // −8π·sin 45° = −25.132741·0.70710678 = −17.771532 m/s; kinetic E·½ = 0.019739209 J, elastic the same.
    // Right 2.5·sin(45° − 45°) = 0; left 2.5·sin 90° = 2.5 mm.
    { t: 0.00015625, antinode: 3.5355339, part: 1.767767, velocity: -17.771532, kinetic: 0.019739209, potential: 0.019739209, right: 0, left: 2.5 },
    // t = P/3 = 1/2400 s, ωt = 120°: 5·cos 120° = −2.5 mm; each wave 2.5·cos 120° = −1.25 mm;
    // −8π·sin 120° = −25.132741·0.8660254 = −21.765592 m/s; kinetic E·¾ = 0.029608813 J, elastic E·¼ = 0.0098696045 J.
    // Right 2.5·sin(−75°) = −2.5·0.96592583 = −2.4148146; left 2.5·sin 165° = 2.5·0.25881905 = 0.64704761 mm.
    { t: 1 / 2400, antinode: -2.5, part: -1.25, velocity: -21.765592, kinetic: 0.029608813, potential: 0.0098696045, right: -2.4148146, left: 0.64704761 },
  ];
  for (const row of rows) checkRow(tr.at(row.t), row, 0.039478418);
});

test('the string is the sum of two half-height waves running right and left at v', () => {
  const p = wave();
  const v = 100; // m/s, worked out above
  const L = 1.5;
  for (const x of [0, 0.1, 0.37, 0.8, 1.21, L]) {
    for (const t of [0, 0.0013, 0.0071, 0.0193]) {
      const right = travellingWave(p, x, t, 1);
      const left = travellingWave(p, x, t, -1);
      assert.ok(Math.abs(right + left - standingWave(p, x, t)) < 1e-15, `sum at x = ${x}, t = ${t}`);
      // Each keeps its shape while it moves v·Δt: the right one to larger x, the left one to smaller x.
      const dt = 0.0003;
      assert.ok(Math.abs(travellingWave(p, x + v * dt, t + dt, 1) - right) < 1e-15, `right wave moves at v, x = ${x}, t = ${t}`);
      assert.ok(Math.abs(travellingWave(p, x - v * dt, t + dt, -1) - left) < 1e-15, `left wave moves at v, x = ${x}, t = ${t}`);
    }
  }
  // Each has half the amplitude: its crest is 5 mm.
  close(travellingWave(p, 0.25, 0, 1), 0.005, 1e-12, 'right crest');
  close(travellingWave(p, 0.25, 0, -1), 0.005, 1e-12, 'left crest');
});

test('what the scene draws from a state: the string scaled by swing, each wave a helix turned by phase', () => {
  const p = wave();
  const tr = track(p);
  const quarter = -0.0025; // a quarter period before t = 0
  for (const t of [0.0007, 0.0049, 0.0131]) {
    const st = tr.at(t);
    for (const x of [0.1, 0.62, 1.4]) {
      close(standingWave(p, x, 0) * st.swing, standingWave(p, x, t), 1e-9, `string shape, x = ${x}, t = ${t}`);
      for (const dir of [1, -1]) {
        // The helix point (½A·sin kx, depth ½A·sin(kx + dir·π/2)) turned by φ about the string: seen from the side,
        // y·cos φ − depth·sin φ.
        const y = travellingWave(p, x, 0, dir);
        const depth = travellingWave(p, x, quarter, dir);
        const side = y * Math.cos(st.phase) - depth * Math.sin(st.phase);
        assert.ok(Math.abs(side - travellingWave(p, x, t, dir)) < 1e-15, `helix side view, dir ${dir}, x = ${x}, t = ${t}`);
      }
    }
  }
});

test('the closed form solves the wave equation y_tt = v²·y_xx and holds both ends still', () => {
  for (const params of [{}, { stringLength: 0.5, tension: 80, linearDensity: 0.5, harmonic: 2, amplitude: 5 }]) {
    const p = wave(params);
    // Speeds worked out above: 100 m/s for the defaults, 400 m/s for the second case.
    const v = params.tension ? 400 : 100;
    const L = p.stringLength;
    const ht = 1e-6;
    const hx = 1e-4;
    const scale = (2 * Math.PI * waveSummary(p).frequency) ** 2 * (p.amplitude / 1000); // ω²·A, the size of y_tt
    for (const [x, t] of [[0.13 * L, 0.0011], [0.5 * L, 0.0037], [0.91 * L, 0.0002]]) {
      const y = (a, b) => standingWave(p, a, b);
      const ytt = (y(x, t + ht) - 2 * y(x, t) + y(x, t - ht)) / ht ** 2;
      const yxx = (y(x + hx, t) - 2 * y(x, t) + y(x - hx, t)) / hx ** 2;
      assert.ok(Math.abs(ytt - v * v * yxx) < 1e-5 * scale, `residual ${ytt - v * v * yxx} at x = ${x}, t = ${t}`);
    }
    for (const t of [0, 0.00041, 0.0029]) {
      assert.equal(Math.abs(standingWave(p, 0, t)), 0, 'the tied end');
      assert.ok(Math.abs(standingWave(p, L, t)) < 1e-15, 'the end on the bridge');
    }
  }
});

test('the live velocity is the time derivative of the live displacement', () => {
  const tr = track(wave());
  const h = 1e-7;
  for (const t of [0.0004, 0.0031, 0.0088, 0.0159]) {
    // mm per s to m/s: divide by 1000.
    const slope = (tr.at(t + h).antinode - tr.at(t - h).antinode) / (2 * h) / 1000;
    close(tr.at(t).antinodeVelocity, slope, 1e-6, `velocity at t = ${t}`);
  }
});

test('kinetic and elastic energy are the integrals of ½μ·y_t² and ½T·y_x² along the string', () => {
  const cases = [
    // μ = 6 g/m = 0.006 kg/m, T = 60 N
    { params: {}, mu: 0.006, T: 60 },
    // μ = 0.5 g/m = 0.0005 kg/m, T = 80 N
    { params: { stringLength: 0.5, tension: 80, linearDensity: 0.5, harmonic: 2, amplitude: 5 }, mu: 0.0005, T: 80 },
  ];
  for (const { params, mu, T } of cases) {
    const p = wave(params);
    const tr = track(p);
    const L = p.stringLength;
    const N = 600;
    const h = L / N;
    const dt = 1e-5 / waveSummary(p).frequency;
    const dx = 1e-6 * L;
    for (const t of [0.1, 0.37, 0.8].map((f) => f * tr.horizon)) {
      let kinetic = 0;
      let elastic = 0;
      for (let i = 0; i <= N; i++) {
        const x = i * h;
        const w = i === 0 || i === N ? 1 : i % 2 ? 4 : 2; // Simpson's rule
        const yt = (standingWave(p, x, t + dt) - standingWave(p, x, t - dt)) / (2 * dt);
        const yx = (standingWave(p, x + dx, t) - standingWave(p, x - dx, t)) / (2 * dx);
        kinetic += w * 0.5 * mu * yt * yt;
        elastic += w * 0.5 * T * yx * yx;
      }
      const st = tr.at(t);
      const E = waveSummary(p).energy;
      assert.ok(Math.abs((kinetic * h) / 3 - st.kinetic) < 1e-6 * E, `kinetic ${(kinetic * h) / 3} vs ${st.kinetic}, t = ${t}`);
      assert.ok(Math.abs((elastic * h) / 3 - st.potential) < 1e-6 * E, `elastic ${(elastic * h) / 3} vs ${st.potential}, t = ${t}`);
    }
  }
});

test('energy is conserved: the two stores always add up to the summary energy, and the graphs read real keys', () => {
  const p = wave();
  const tr = track(p);
  const keys = new Set(Object.keys(tr.at(0)));
  for (const g of graphs) {
    assert.ok(keys.has(g.x.key), `graph x ${g.x.key}`);
    for (const s of g.series) assert.ok(keys.has(s.key), `graph series ${s.key}`);
  }
  assert.deepEqual(energy, {
    unit: 'J',
    stores: [
      { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
      { key: 'potential', label: 'elastic', idea: 'potential' },
    ],
  });
  // The graphs as the page draws them: displacements in mm (the track's waves are in mm), energies in J, the wave
  // going left dashed so the two can be told apart.
  assert.deepEqual(graphs, [
    {
      title: 'The two travelling waves at x = λ/8',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'y', unit: 'mm' },
      series: [
        { key: 'rightWave', label: 'going right', idea: 'position' },
        { key: 'leftWave', label: 'going left', idea: 'position', dash: true },
      ],
    },
    {
      title: 'Energy in the string against time',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'E', unit: 'J' },
      series: [
        { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
        { key: 'potential', label: 'elastic', idea: 'potential' },
        { key: 'total', label: 'total', idea: 'total' },
      ],
    },
  ]);
  for (let i = 0; i <= 240; i++) {
    const st = tr.at((tr.horizon * i) / 240);
    const stored = energy.stores.reduce((sum, s) => sum + st[s.key], 0);
    close(stored, 0.08882644, 1e-7, `stores at sample ${i}`);
    close(st.total, stored, 1e-12, `total at sample ${i}`);
  }
});

test('refuses slopes k·A over 0.1: one slider step either side of the line, for each param that moves it', () => {
  const steep = (kA) =>
    `wave: the string's steepest slope, k·A = ${kA}, is over 0.1, too steep for the small-slope wave equation. Lower amplitude or harmonic, or raise stringLength.`;
  assert.equal(MAX_SLOPE, 0.1);
  const cases = [
    // L 1.5 m, n 3: k = nπ/L = 2π /m. A 15.5 mm: k·A = 2π·0.0155 = 0.097389372, kept; 16 mm: 2π·0.016 = 0.10053096.
    [{ amplitude: 15.5 }, { amplitude: 16 }, '0.1005'],
    // L 0.2 m, n 8: k = 40π /m. A 0.5 mm: 0.02π = 0.062831853, kept; 1 mm: 0.04π = 0.12566371.
    [{ stringLength: 0.2, harmonic: 8, amplitude: 0.5 }, { stringLength: 0.2, harmonic: 8, amplitude: 1 }, '0.1257'],
    // L 0.2 m, n 1: k = 5π /m. A 6 mm: 0.03π = 0.094247780, kept; 6.5 mm: 0.0325π = 0.10210176.
    [{ stringLength: 0.2, harmonic: 1, amplitude: 6 }, { stringLength: 0.2, harmonic: 1, amplitude: 6.5 }, '0.1021'],
    // L 5 m, n 8: k = 1.6π /m. A 19.5 mm: 0.0312π = 0.098017690, kept; 20 mm: 0.032π = 0.10053096.
    [{ stringLength: 5, harmonic: 8, amplitude: 19.5 }, { stringLength: 5, harmonic: 8, amplitude: 20 }, '0.1005'],
    // L 1.5 m, A 15.5 mm: n 3 kept (above); n 4: k = 8π/3 = 8.3775804 /m, k·A = 0.12985250.
    [{ amplitude: 15.5, harmonic: 3 }, { amplitude: 15.5, harmonic: 4 }, '0.1299'],
    // n 3, A 10 mm: k·A = 0.03π/L, over 0.1 below L = 0.3π = 0.94247780 m. L 0.95 m: 0.099208189, kept; 0.9 m: 0.10471976.
    [{ stringLength: 0.95 }, { stringLength: 0.9 }, '0.1047'],
    // The closest kept: L 4.1 m, n 3: k = 3π/4.1 = 2.2987263 /m. A 43.5 mm: 0.099994595, kept; 44 mm: 0.10114396.
    [{ stringLength: 4.1, amplitude: 43.5 }, { stringLength: 4.1, amplitude: 44 }, '0.1011'],
    // The closest refused: L 2.45 m, n 2: k = 2π/2.45 = 2.5645654 /m. A 38.5 mm: 0.098735769, kept; 39 mm: 0.10001805,
    // which to four figures would print as the limit itself, so it gets a fifth.
    [{ stringLength: 2.45, harmonic: 2, amplitude: 38.5 }, { stringLength: 2.45, harmonic: 2, amplitude: 39 }, '0.10002'],
  ];
  for (const [kept, refused, kA] of cases) {
    assert.deepEqual(checkParams('wave', kept), [], `${JSON.stringify(kept)} is kept`);
    assert.deepEqual(checkParams('wave', refused), [steep(kA)], `${JSON.stringify(refused)} is refused`);
  }
  // The longest string in its fundamental takes the largest amplitude: L 5 m, n 1, A 50 mm, k·A = 0.01π = 0.031415927.
  assert.deepEqual(checkParams('wave', { stringLength: 5, harmonic: 1, amplitude: 50 }), []);
  // The page names params by their slider labels.
  const [message] = checkParams('wave', { amplitude: 16 }, (key) => `<${key}>`);
  assert.match(message, /^wave: .*Lower <amplitude> or <harmonic>, or raise <stringLength>\.$/);
  assert.equal(refuse(wave()), null);
});

test("refuses a string whose own weight μ·g·L is over 10% of its tension: one slider step either side, for each param", () => {
  const heavy = (W, T) =>
    `wave: the string's own weight, μ·g·L = ${W} N, is over 10% of its ${T} N tension: it would sag, and this model is for a straight string. Raise tension, or lower linearDensity or stringLength.`;
  assert.equal(MAX_WEIGHT, 0.1);
  // Defaults: 0.006 kg/m · 9.81 m/s² · 1.5 m = 0.08829 N, against 10% of 60 N = 6 N.
  close(stringWeight(wave()), 0.08829, 1e-12, 'default weight');
  // L 5 m, μ 100 g/m: 0.1 · 9.81 · 5 = 4.905 N.
  close(stringWeight(wave({ stringLength: 5, linearDensity: 100 })), 4.905, 1e-12, 'heaviest weight');
  const cases = [
    // L 5 m, μ 100 g/m, 4.905 N: T 50 N allows 5 N, kept; 49 N allows 4.9 N, refused.
    [{ stringLength: 5, linearDensity: 100, tension: 50 }, { stringLength: 5, linearDensity: 100, tension: 49 }, '4.905', '49'],
    // L 5 m, T 10 N (1 N allowed): μ 20.3 g/m weighs 0.0203·9.81·5 = 0.995715 N, kept; 20.4 g/m 0.0204·9.81·5 = 1.00062 N.
    [{ stringLength: 5, tension: 10, linearDensity: 20.3 }, { stringLength: 5, tension: 10, linearDensity: 20.4 }, '1.001', '10'],
    // T 10 N, μ 24 g/m: L 4.2 m weighs 0.024·9.81·4.2 = 0.988848 N, kept; 4.25 m 0.024·9.81·4.25 = 1.00062 N.
    [{ tension: 10, linearDensity: 24, stringLength: 4.2 }, { tension: 10, linearDensity: 24, stringLength: 4.25 }, '1.001', '10'],
    // The closest kept: L 2.65 m, T 15 N (1.5 N allowed): 9.81·2.65 = 25.9965 N per kg/m. μ 57.7 g/m:
    // 25.9965·0.0577 = 1.49999805 N, kept; 57.8 g/m: 1.49999805 + 0.00259965 = 1.5025977 N.
    [{ stringLength: 2.65, tension: 15, linearDensity: 57.7 }, { stringLength: 2.65, tension: 15, linearDensity: 57.8 }, '1.503', '15'],
    // The closest refused: L 2.4 m, T 19 N (1.9 N allowed): 9.81·2.4 = 23.544 N per kg/m. μ 80.6 g/m:
    // 23.544·0.0806 = 1.8976464 N, kept; 80.7 g/m: 23.544·0.0807 = 1.9000008 N, which shows it is over 1.9 only at seven figures.
    [{ stringLength: 2.4, tension: 19, linearDensity: 80.6 }, { stringLength: 2.4, tension: 19, linearDensity: 80.7 }, '1.900001', '19'],
  ];
  for (const [kept, refused, W, T] of cases) {
    assert.deepEqual(checkParams('wave', kept), [], `${JSON.stringify(kept)} is kept`);
    assert.deepEqual(checkParams('wave', refused), [heavy(W, T)], `${JSON.stringify(refused)} is refused`);
  }
  // The page names params by their slider labels.
  const [message] = checkParams('wave', { stringLength: 5, linearDensity: 100, tension: 49 }, (key) => `<${key}>`);
  assert.match(message, /^wave: .*Raise <tension>, or lower <linearDensity> or <stringLength>\.$/);
  // Too heavy and too steep (k·A = 8π·0.05/5 = 0.25133): the weight is named, as it rules out any wave at all.
  assert.deepEqual(checkParams('wave', { stringLength: 5, tension: 10, linearDensity: 100, harmonic: 8, amplitude: 50 }), [heavy('4.905', '10')]);
  // The model may send values off the slider steps. L 5 m, μ 25.17 g/m weighs 0.02517·9.81·5 = 1.2345885 N, over the
  // 1.2345 N allowed by 12.345 N: printed as given, 1.235 N against 12.345 N reads as over, where 12.35 N would not.
  assert.deepEqual(checkParams('wave', { stringLength: 5, linearDensity: 25.17, tension: 12.345 }), [heavy('1.235', '12.345')]);
  // L 5 m, μ 9 g/m weighs 0.009·9.81·5 = 0.44145 N, a tie, which rounds up as on paper (the computer has 0.44144999…).
  assert.deepEqual(checkParams('wave', { stringLength: 5, linearDensity: 9, tension: 1 }), [heavy('0.4415', '1')]);
});

test('the rules the model reads name every refusal and its limit', () => {
  assert.equal(
    spec.rules,
    "wave is also rejected when harmonic is not a whole number; when the string's own weight, (linearDensity/1000)·9.81·stringLength newtons, is over 10% of tension, as it would sag; or when its steepest slope k·A = π·harmonic·amplitude/stringLength (amplitude in metres) is over 0.1, too steep for the small-slope wave equation.",
  );
});

test('refuses a harmonic that is not a whole number, and values off the sliders', () => {
  const whole = 'wave: harmonic must be a whole number: a string fixed at both ends holds only whole numbers of half wavelengths.';
  assert.deepEqual(checkParams('wave', { harmonic: 2.5 }), [whole]);
  assert.deepEqual(checkParams('wave', { harmonic: 1.0000001 }), [whole]);
  assert.deepEqual(checkParams('wave', { harmonic: 2 }), []);
  assert.match(refuse(wave({ harmonic: 2.5 }), (key) => `<${key}>`), /^wave: <harmonic> must be a whole number/);
  // The ends of each slider are kept (with a light enough string and a small enough slope), one step past them is not.
  for (const params of [{ tension: 1 }, { tension: 1000 }, { linearDensity: 0.5 }, { linearDensity: 100 }, { harmonic: 1 }, { amplitude: 0.5 }, { stringLength: 5 }]) {
    assert.deepEqual(checkParams('wave', params), [], `${JSON.stringify(params)} is kept`);
  }
  assert.deepEqual(checkParams('wave', { tension: 0 }), ['tension must be between 1 and 1000']);
  assert.deepEqual(checkParams('wave', { linearDensity: 100.1 }), ['linearDensity must be between 0.5 and 100']);
  assert.deepEqual(checkParams('wave', { harmonic: 9 }), ['harmonic must be between 1 and 8']);
  assert.deepEqual(checkParams('wave', { amplitude: 0 }), ['amplitude must be between 0.5 and 50']);
  assert.deepEqual(checkParams('wave', { stringLength: 0.15 }), ['stringLength must be between 0.2 and 5']);
});

test('the track is finite over the slider ranges, before 0 and after the horizon, which it clamps to', () => {
  const grid = {
    stringLength: [0.2, 2.6, 5],
    tension: [1, 500, 1000],
    linearDensity: [0.5, 50, 100],
    harmonic: [1, 4, 8],
    amplitude: [0.5, 25, 50],
  };
  let combos = [{}];
  for (const [key, values] of Object.entries(grid)) combos = combos.flatMap((c) => values.map((v) => ({ ...c, [key]: v })));
  assert.equal(combos.length, 243);
  for (const params of combos) {
    const p = wave(params);
    const s = waveSummary(p);
    for (const key of Object.keys(spec.results)) assert.ok(Number.isFinite(s[key]), `${key} for ${JSON.stringify(params)}`);
    const tr = track(p);
    assert.ok(Number.isFinite(tr.horizon) && tr.horizon > 0, `horizon for ${JSON.stringify(params)}`);
    for (const t of [-1, 0, tr.horizon / 2, tr.horizon, 3 * tr.horizon + 1]) {
      for (const [key, value] of Object.entries(tr.at(t))) {
        assert.ok(Number.isFinite(value), `${key} at t = ${t} for ${JSON.stringify(params)}`);
      }
    }
    // A quarter period before 0 the string would be flat, a quarter period after the horizon too: the track holds
    // the first and last states instead.
    assert.deepEqual(tr.at(-tr.horizon / 8), tr.at(0));
    assert.deepEqual(tr.at(tr.horizon * 1.125), tr.at(tr.horizon));
    // The last state is the horizon's, not the start's: the graph's last sample and the cursor stay at the end.
    assert.equal(tr.at(tr.horizon).t, tr.horizon);
    assert.equal(tr.at(2 * tr.horizon).t, tr.horizon);
    assert.equal(tr.at(-1).t, 0);
  }
});

test('the sliders: labels, units, defaults, ranges and steps', () => {
  assert.deepEqual(spec.params, {
    stringLength: { label: 'String length', unit: 'm', def: 1.5, min: 0.2, max: 5, step: 0.05 },
    tension: { label: 'Tension T', unit: 'N', def: 60, min: 1, max: 1000, step: 1 },
    linearDensity: { label: 'Linear density μ', unit: 'g/m', def: 6, min: 0.5, max: 100, step: 0.1 },
    harmonic: { label: 'Harmonic n', unit: '', def: 3, min: 1, max: 8, step: 1 },
    amplitude: { label: 'Amplitude A', unit: 'mm', def: 10, min: 0.5, max: 50, step: 0.5 },
  });
});

test('result and live rows print with their units', () => {
  // 100 m/s, 1 m, 100 Hz, 100/3 Hz, 0.009π² J, 2π m/s and 0.02π, to four figures.
  assert.deepEqual(resultRows('wave', waveSummary(wave())), [
    ['Wave speed', '100 m/s'],
    ['Wavelength', '1 m'],
    ['Frequency', '100 Hz'],
    ['Fundamental frequency', '33.33 Hz'],
    ['Energy in the string', '0.08883 J'],
    ['Top speed of the string', '6.283 m/s'],
    ['Steepest slope k·A', '0.06283'],
  ]);
  assert.deepEqual(liveRows('wave', track(wave()).at(0)), [
    ['Displacement at the first antinode', '10 mm'],
    ['Velocity at the first antinode', '0 m/s'],
    ['Kinetic energy of the string', '0 J'],
  ]);
});

test('heights are drawn a round number of times true size, within 0.7 units high and a slope of 1.6', () => {
  // The drawn string is 4 units long. Defaults: true amplitude 0.01·4/1.5 = 0.026667 units; room = min(0.7, 1.6·4/(3π)
  // = 0.67906)/0.026667 = 25.465, so ×25.
  assert.equal(heightScale(wave()), 25);
  // n 1, L 5 m, A 50 mm: 0.05·4/5 = 0.04 units; room = min(0.7, 6.4/π = 2.0372)/0.04 = 17.5, so ×15.
  assert.equal(heightScale(wave({ stringLength: 5, harmonic: 1, amplitude: 50 })), 15);
  // n 1, L 0.2 m, A 6 mm: 0.006·4/0.2 = 0.12 units; room = 0.7/0.12 = 5.8333, so ×5.
  assert.equal(heightScale(wave({ stringLength: 0.2, harmonic: 1, amplitude: 6 })), 5);
  // n 1, L 5 m, A 0.5 mm: 0.0005·4/5 = 0.0004 units; room = 0.7/0.0004 = 1750, so ×1500.
  assert.equal(heightScale(wave({ stringLength: 5, harmonic: 1, amplitude: 0.5 })), 1500);
  // n 8, L 0.2 m, A 0.5 mm: 0.0005·4/0.2 = 0.01 units; room = min(0.7, 6.4/(8π) = 0.25465)/0.01 = 25.465, so ×25.
  assert.equal(heightScale(wave({ stringLength: 0.2, harmonic: 8, amplitude: 0.5 })), 25);
  for (const stringLength of [0.2, 1.5, 5]) {
    for (const harmonic of [1, 3, 8]) {
      for (const amplitude of [0.5, 3, 10, 50]) {
        const p = wave({ stringLength, harmonic, amplitude });
        if (refuse(p)) continue;
        const E = heightScale(p);
        const drawnA = (E * amplitude * 4) / (1000 * stringLength);
        assert.ok(E >= 1 && drawnA <= 0.7 + 1e-9, `drawn amplitude ${drawnA} at ×${E}`);
        assert.ok(E * waveSummary(p).maxSlope <= 1.6 + 1e-9, `drawn slope at ×${E}`);
      }
    }
  }
});

test('the lab notes and the description, worked from the results', () => {
  const p = wave();
  // Defaults (worked above): 3 loops of 0.5 m, 4 nodes, λ 1 m, v 100 m/s, f 100 Hz, f1 33.33 Hz; each travelling wave
  // 10/2 = 5 mm at t = 0; the weight 0.006·9.81·1.5 = 0.08829 N.
  assert.deepEqual(notes(p, waveSummary(p), { track: track(p) }), [
    '3 loops of λ/2 = 0.5 m between 4 nodes make λ = 1 m, and v = √(T/μ) = 100 m/s, so f = v/λ = 100 Hz, 3 times the fundamental 33.33 Hz.',
    'Each travelling wave is 5 mm high: at the antinodes they arrive in step and add up to 10 mm, at the nodes they always cancel, and at x = λ/8 (the graph) they pass a quarter period apart.',
    "The model leaves out damping and the string's own weight, μ·g·L = 0.08829 N, small beside the 60 N tension.",
  ]);
  // L 2 m, T 40 N, μ 1 g/m, n 1, A 20 mm (worked above): one loop of 2 m, λ 4 m, v 200 m/s, f 50 Hz; each wave 10 mm;
  // the weight 0.001·9.81·2 = 0.01962 N.
  const q = wave({ stringLength: 2, tension: 40, linearDensity: 1, harmonic: 1, amplitude: 20 });
  assert.deepEqual(notes(q, waveSummary(q), { track: track(q) }), [
    'One loop of λ/2 = L = 2 m between the fixed ends makes λ = 4 m, and v = √(T/μ) = 200 m/s, so f = v/λ = 50 Hz, the lowest note this string can hold.',
    'Each travelling wave is 10 mm high: at the antinodes they arrive in step and add up to 20 mm, at the nodes they always cancel, and at x = λ/8 (the graph) they pass a quarter period apart.',
    "The model leaves out damping and the string's own weight, μ·g·L = 0.01962 N, small beside the 40 N tension.",
  ]);
  // L 0.5 m, T 80 N, μ 0.5 g/m, n 2, A 5 mm (worked above): 2 loops of 0.25 m, 3 nodes, λ 0.5 m, v 400 m/s, f 800 Hz,
  // f1 400 Hz; at t = 0 the first antinode (λ/4) is at +5 mm and each wave at +2.5 mm (the second antinode is at −5 mm).
  const r = wave({ stringLength: 0.5, tension: 80, linearDensity: 0.5, harmonic: 2, amplitude: 5 });
  assert.deepEqual(notes(r, waveSummary(r), { track: track(r) }).slice(0, 2), [
    '2 loops of λ/2 = 0.25 m between 3 nodes make λ = 0.5 m, and v = √(T/μ) = 400 m/s, so f = v/λ = 800 Hz, 2 times the fundamental 400 Hz.',
    'Each travelling wave is 2.5 mm high: at the antinodes they arrive in step and add up to 5 mm, at the nodes they always cancel, and at x = λ/8 (the graph) they pass a quarter period apart.',
  ]);
  // Defaults, drawn ×25 (see heightScale).
  assert.equal(
    describe(p, waveSummary(p)),
    "Side view of a string 1.5 m long, tied to a post at the left and resting on a bridge at the right, from where it runs over a pulley to a hanging weight that keeps its tension at 60 N. It vibrates in harmonic 3 at 100 Hz: 3 loops between 4 nodes (N), with 3 antinodes (AN), wavelength 1 m and wave speed 100 m/s. Heights are drawn 25 times true size (amplitude 10 mm). Two pencil waves of half the amplitude add up to the string: one going right at v, drawn solid, which stands in front of the string when lifted, and one going left at v, dotted, which stands behind it. Arrows on the weight show the string's pull up on it (T) and its weight (mg), both 60 N.",
  );
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('wave', params).find((q) => q.id === id);

test('the wave lesson answers from the physics at the defaults', () => {
  // 1.5 m, 60 N, 6 g/m, n = 3: v = √(60/0.006) = 100 m/s, λ = 2·1.5/3 = 1 m, f = 100 Hz. At 240 N, v = 200 m/s and
  // f = 200 Hz. n = 4: λ = 0.75 m, f = 133.3 Hz, v still 100 m/s.
  assert.deepEqual(lesson('wave').map((q) => [q.id, q.answer]), [['tighter', 'up'], ['bigger', 'same'], ['harmonic', 'same']]);
  assert.match(asked({}, 'tighter').explain, /^The frequency went from 100 Hz to 200 Hz\. .*from 100 m\/s to 200 m\/s\), and the wavelength stays 1 m/);
  assert.match(asked({}, 'bigger').explain, /^It swings 100 times a second both times\./);
  assert.match(asked({}, 'harmonic').explain, /^The waves run at 100 m\/s both times: .*\(λ = 0\.75 m instead of 1 m\), .*133\.3 Hz instead of 100 Hz\.$/);
  // Twice the swing would slope k·A = 2π·0.02 = 0.126, over the 0.1 limit, so the question asks for one and a half.
  assert.deepEqual(asked({}, 'bigger').changes, [{ key: 'amplitude', from: 10, to: 15 }]);
  const more = [['up', 'goes up'], ['same', 'stays the same'], ['down', 'goes down']];
  const frequency = 'The frequency (how many times a second it swings)…';
  const pin = (q) => ({ id: q.id, ask: q.ask, about: q.about, options: q.options, answer: q.answer, changes: q.changes, explain: q.explain });
  assert.deepEqual(lesson('wave').map(pin), [
    {
      id: 'tighter',
      ask: 'Pull the string four times as hard.',
      about: frequency,
      options: more,
      answer: 'up',
      changes: [{ key: 'tension', from: 60, to: 240 }],
      explain: 'The frequency went from 100 Hz to 200 Hz. Four times the tension makes waves run along the string twice as fast (v = √(T/μ) went from 100 m/s to 200 m/s), and the wavelength stays 1 m, so it swings twice as often.',
    },
    {
      id: 'bigger',
      ask: 'Pluck it harder: one and a half times the swing.',
      about: frequency,
      options: more,
      answer: 'same',
      changes: [{ key: 'amplitude', from: 10, to: 15 }],
      explain: 'It swings 100 times a second both times. A bigger swing is pulled back harder, in step, so each swing takes just as long: the frequency, f = v/λ, depends on the wave speed and the wavelength, not on the amplitude.',
    },
    {
      id: 'harmonic',
      ask: 'Go up to the next harmonic.',
      about: 'How fast the waves run along the string (the wave speed)…',
      options: more,
      answer: 'same',
      changes: [{ key: 'harmonic', from: 3, to: 4 }],
      explain: 'The waves run at 100 m/s both times: the speed is set by the string alone, v = √(T/μ). The next harmonic fits one more half wavelength on the string (λ = 0.75 m instead of 1 m), so it swings more often instead: 133.3 Hz instead of 100 Hz.',
    },
  ]);
});

test('the wave lesson answers from the physics at other settings', () => {
  // A 0.65 m guitar-like string, 70 N, 1.2 g/m, n = 1: v = √(70/0.0012) = 241.5 m/s, λ = 1.3 m, f = 185.8 Hz; at
  // 280 N, 483 m/s and 371.6 Hz. n = 2: λ = 0.65 m, 371.6 Hz.
  const p = { stringLength: 0.65, tension: 70, linearDensity: 1.2, harmonic: 1, amplitude: 2 };
  assert.deepEqual(lesson('wave', p).map((q) => [q.id, q.answer]), [['tighter', 'up'], ['bigger', 'same'], ['harmonic', 'same']]);
  assert.match(asked(p, 'tighter').explain, /^The frequency went from 185\.8 Hz to 371\.6 Hz\. .*from 241\.5 m\/s to 483 m\/s\), and the wavelength stays 1\.3 m/);
  assert.match(asked(p, 'bigger').explain, /^It swings 185\.8 times a second both times\./);
  assert.match(asked(p, 'harmonic').explain, /\(λ = 0\.65 m instead of 1\.3 m\), .*371\.6 Hz instead of 185\.8 Hz\.$/);
  // At n = 8 with a 5 mm swing: no ninth harmonic on the slider, and 7.5 mm would slope π·8·0.0075/1.5 = 0.126.
  assert.equal(asked({ harmonic: 8, amplitude: 5 }, 'harmonic'), undefined);
  assert.equal(asked({ harmonic: 8, amplitude: 5 }, 'bigger'), undefined);
});

test('the wave cheat sheet works its example from the physics module', () => {
  const p = withDefaults('wave');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A string 1.5 m long, of 6 g/m, is pulled with 60 N and vibrates in harmonic 3. What is its frequency?',
    'Wave speed: v = √(T/μ) = √(60 N / 0.006 kg/m) = 100 m/s.',
    'Wavelength: λ = 2L/n = 1 m.',
    'Frequency: f = v/λ = 100 Hz, 3 times the fundamental, 33.33 Hz.',
  ]);
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [
    ['y', 'm'],
    ['A', 'm'],
    ['k', 'rad/m'],
    ['x', 'm'],
    ['ω', 'rad/s'],
    ['t', 's'],
    ['v', 'm/s'],
    ['T', 'N'],
    ['μ', 'kg/m'],
    ['λ', 'm'],
    ['L', 'm'],
    ['n', ''],
    ['f', 'Hz'],
  ]);
  assert.equal(assumptions[0], "The string's own weight is left out, so it lies straight between its ends.");
});

test('the wave assumptions say the string holds one harmonic only, unlike a real pluck', () => {
  // The model is the single mode y = A·sin(kx)·cos(ωt); the lesson says "Pluck it harder".
  assert.equal(assumptions.length, 5);
  assert.equal(assumptions[4], 'It vibrates in one harmonic only, as when it is driven at that frequency; a real pluck sets several going at once.');
});

test('the wave formula sets each function name off with a thin space, so A sin(kx) does not read Asin(kx)', () => {
  assert.equal(formula.match(/<mi>(?:sin|cos)<\/mi>/g).length, 4);
  assert.equal(formula.match(/<mspace width="0\.17em"\/><mi>(?:sin|cos)<\/mi><mo>⁡<\/mo>/g)?.length, 4);
});

test("'tighter' names the factors played when the tension played is a step a little off four times", () => {
  // 13.4 N asked four times as hard plays the step 54 N, 4.03 times; v = √(T/μ) with μ = 0.006 kg/m goes
  // √(13.4/0.006) = 47.26 m/s to √(54/0.006) = 94.87 m/s, 2.007 times.
  const q = asked({ tension: 13.4 }, 'tighter');
  assert.deepEqual(q.changes, [{ key: 'tension', from: 13.4, to: 54 }]);
  assert.equal(q.explain, 'The frequency went from 47.26 Hz to 94.87 Hz. 4.03 times the tension makes waves run along the string 2.007 times as fast (v = √(T/μ) went from 47.26 m/s to 94.87 m/s), and the wavelength stays 1 m, so it swings 2.007 times as often.');
});
