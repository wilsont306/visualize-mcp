import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECS, checkParams, lesson, withDefaults } from '../../registry.js';
import { assumptions, bodyRadiusKm, energy, orbitAt, orbitEnergy, orbitScale, orbitSummary, summary, track } from './physics.js';
import { build, describe, formula, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

// G·M from literal constants, so the orbit checks do not reuse the module's own.
const muOf = (centralMass) => 6.674e-11 * 5.972e24 * centralMass;

// Orbit states at n + 1 even steps over one period. With n even this includes t = 0 and t = T/2, the two apsides.
function orbitSamples(p, n) {
  const { period } = orbitSummary(p);
  return Array.from({ length: n + 1 }, (_, i) => orbitAt(p, (period * i) / n));
}

test('circular orbit period matches Kepler III and the radius stays constant', () => {
  const p = withDefaults('orbit', { speedRatio: 1, orbitRadius: 7000, centralMass: 1 });
  const s = orbitSummary(p);
  const r = 7000e3;
  const GM = 6.674e-11 * 5.972e24;
  close(s.period, 2 * Math.PI * Math.sqrt((r * r * r) / GM), 1e-12, 'period from Kepler III');
  for (const st of orbitSamples(p, 1000)) close(Math.hypot(st.x, st.y), r, 1e-12, 'radius stays constant');
});

// The old default: a circle 7000 km from the centre of 1 Earth mass.
const CIRCLE_7000 = { centralMass: 1, orbitRadius: 7000, speedRatio: 1 };

// One eccentric orbit: centralMass 1 Earth mass, start radius 10000 km, speed 1.2 x circular.
// The start is the perigee, so with s = speed ratio: a = r0 / (2 - s^2) = 10000 / 0.56 km,
// e = s^2 - 1 = 0.44, perigee = r0 = 10000 km, apogee = a (1 + e) = 25714.29 km.
// Period from 2*pi*sqrt(a^3 / mu) with mu = G*M = 3.98571e14 m^3/s^2 gives 23748.97 s.
const ECCENTRIC = { centralMass: 1, orbitRadius: 10000, speedRatio: 1.2 };

test('eccentric orbit has the hand-worked semi-major axis, eccentricity, perigee, apogee and period', () => {
  const s = orbitSummary(withDefaults('orbit', ECCENTRIC));
  close(s.semiMajorAxisKm, 17857.14, 1e-5, 'semi-major axis (km)');
  close(s.eccentricity, 0.44, 1e-9, 'eccentricity');
  close(s.perigeeKm, 10000, 1e-9, 'perigee (km)');
  close(s.apogeeKm, 25714.29, 1e-5, 'apogee (km)');
  close(s.period, 23748.97, 1e-5, 'period (s)');
});

// The three start cases, with the slider's most eccentric ends. A tangential start at speed ratio s is one
// apsis; the other is at r0·s² / (2 − s²). Below 1 the start is the apogee, above 1 the perigee.
const ORBITS = [
  { params: { centralMass: 1, orbitRadius: 50000, speedRatio: 0.5 }, perigeeKm: 50000 / 7, apogeeKm: 50000 },
  { params: { centralMass: 1, orbitRadius: 7000, speedRatio: 1 }, perigeeKm: 7000, apogeeKm: 7000 },
  { params: { centralMass: 1, orbitRadius: 7000, speedRatio: 1.3 }, perigeeKm: 7000, apogeeKm: (7000 * 1.69) / 0.31 },
];

test('an orbit starts at orbitRadius on +x, moving in +y at speedRatio times the circular speed', () => {
  for (const { params } of ORBITS) {
    assert.deepEqual(checkParams('orbit', params), [], 'the case is accepted');
    const r0 = params.orbitRadius * 1000;
    const v0 = params.speedRatio * Math.sqrt(muOf(params.centralMass) / r0);
    const st = orbitAt(withDefaults('orbit', params), 0);
    close(st.x, r0, 1e-12, `x at the start, speedRatio ${params.speedRatio}`);
    close(st.vy, v0, 1e-12, `vy at the start, speedRatio ${params.speedRatio}`);
    assert.ok(Math.abs(st.y) <= 1e-12 * r0 && Math.abs(st.vx) <= 1e-12 * v0, 'start is on the +x axis, moving along y');
  }
});

test('over one period the radius runs exactly from the perigee to the apogee', () => {
  for (const { params, perigeeKm, apogeeKm } of ORBITS) {
    const p = withDefaults('orbit', params);
    const radii = orbitSamples(p, 2000).map((st) => Math.hypot(st.x, st.y) / 1000);
    close(Math.min(...radii), perigeeKm, 1e-9, `minimum radius, speedRatio ${params.speedRatio}`);
    close(Math.max(...radii), apogeeKm, 1e-9, `maximum radius, speedRatio ${params.speedRatio}`);
    close(orbitSummary(p).perigeeKm, perigeeKm, 1e-9, 'reported perigee');
    close(orbitSummary(p).apogeeKm, apogeeKm, 1e-9, 'reported apogee');
  }
});

test('speed obeys vis-viva, v² = μ(2/r − 1/a), and the energy readout is −μ/2a, at several times', () => {
  for (const { params, perigeeKm, apogeeKm } of ORBITS) {
    const p = withDefaults('orbit', params);
    const mu = muOf(params.centralMass);
    const a = ((perigeeKm + apogeeKm) / 2) * 1000;
    const { period } = orbitSummary(p);
    for (const f of [0, 0.1, 0.25, 0.5, 0.77]) {
      const st = orbitAt(p, f * period);
      const r = Math.hypot(st.x, st.y);
      close(st.vx ** 2 + st.vy ** 2, mu * (2 / r - 1 / a), 1e-11, `vis-viva at t = ${f}·T, speedRatio ${params.speedRatio}`);
      close(orbitEnergy(p, st.x, st.y, st.vx, st.vy), -mu / (2 * a), 1e-11, `energy at t = ${f}·T`);
    }
  }
});

test('angular momentum x·vy − y·vx keeps its starting value r0·v0', () => {
  for (const { params } of ORBITS) {
    const p = withDefaults('orbit', params);
    const r0 = params.orbitRadius * 1000;
    const h0 = r0 * params.speedRatio * Math.sqrt(muOf(params.centralMass) / r0);
    const { period } = orbitSummary(p);
    for (const f of [0.1, 0.25, 0.5, 0.77, 1.5]) {
      const st = orbitAt(p, f * period);
      close(st.x * st.vy - st.y * st.vx, h0, 1e-12, `angular momentum at t = ${f}·T, speedRatio ${params.speedRatio}`);
    }
  }
});

test('after one period the orbit is back at its starting state', () => {
  for (const { params } of ORBITS) {
    const p = withDefaults('orbit', params);
    const start = orbitAt(p, 0);
    const end = orbitAt(p, orbitSummary(p).period);
    const msg = `speedRatio ${params.speedRatio}`;
    assert.ok(Math.hypot(end.x - start.x, end.y - start.y) <= 1e-9 * Math.hypot(start.x, start.y), `position, ${msg}`);
    assert.ok(Math.hypot(end.vx - start.vx, end.vy - start.vy) <= 1e-9 * Math.hypot(start.vx, start.vy), `velocity, ${msg}`);
  }
});

// Energy and angular momentum hold for any point on the right ellipse. This checks the timing along it.
test('the motion obeys r″ = −μ·r/|r|³ with v = r′, by finite differences', () => {
  for (const { params } of ORBITS) {
    const p = withDefaults('orbit', params);
    const mu = muOf(params.centralMass);
    const { period } = orbitSummary(p);
    const h = period * 1e-5;
    for (const f of [0, 0.01, 0.1, 0.25, 0.5, 0.77]) {
      const t = f * period;
      const [prev, cur, next] = [t - h, t, t + h].map((tt) => orbitAt(p, tt));
      const r = Math.hypot(cur.x, cur.y);
      const g = mu / r ** 2;
      const accErr = Math.hypot(
        (next.x - 2 * cur.x + prev.x) / h ** 2 + (g * cur.x) / r,
        (next.y - 2 * cur.y + prev.y) / h ** 2 + (g * cur.y) / r,
      );
      const velErr = Math.hypot((next.x - prev.x) / (2 * h) - cur.vx, (next.y - prev.y) / (2 * h) - cur.vy);
      const msg = `t = ${f}·T, speedRatio ${params.speedRatio}`;
      assert.ok(accErr <= 1e-5 * g, `acceleration off by ${accErr / g} of gravity at ${msg}`);
      assert.ok(velErr <= 1e-6 * Math.hypot(cur.vx, cur.vy), `velocity is not dr/dt at ${msg}`);
    }
  }
});

test('central body radius scales as the cube root of its mass', () => {
  close(bodyRadiusKm(1), 6371, 1e-12, 'one Earth mass');
  close(bodyRadiusKm(8), 12742, 1e-9, 'eight Earth masses is twice the radius');
});

test('an orbit whose perigee is inside the central body is rejected by checkParams', () => {
  // Reviewer's case: perigee = 1000 km, inside Earth's 6371 km radius.
  const problems = checkParams('orbit', { centralMass: 1, orbitRadius: 7000, speedRatio: 0.5 });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /perigee would be 1000 km, inside the central body \(radius 6371 km\)/);
  // The same orbit made heavier-bodied is still inside, now with a larger radius.
  assert.match(checkParams('orbit', { centralMass: 8, orbitRadius: 10000, speedRatio: 1 })[0], /inside the central body \(radius 12742 km\)/);
});

test('a perigee just outside the central body is accepted', () => {
  assert.deepEqual(checkParams('orbit', { centralMass: 1, orbitRadius: 7000, speedRatio: 1 }), []);
  assert.deepEqual(checkParams('orbit', {}), []);
});

test('every accepted orbit on a grid over the sliders stays outside the central body, in km and as drawn', () => {
  const grid = {
    centralMass: [0.05, 0.2, 1, 5, 20, 80, 300],
    orbitRadius: [1000, 3000, 7000, 20000, 60000, 150000, 400000],
    speedRatio: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3],
  };
  for (const [name, values] of Object.entries(grid)) {
    const { min, max } = SPECS.orbit.params[name];
    assert.deepEqual([values[0], values.at(-1)], [min, max], `the ${name} grid spans its slider`);
  }
  let accepted = 0;
  let enlarged = 0;
  for (const centralMass of grid.centralMass) {
    for (const orbitRadius of grid.orbitRadius) {
      for (const speedRatio of grid.speedRatio) {
        const params = { centralMass, orbitRadius, speedRatio };
        if (checkParams('orbit', params).length > 0) continue;
        accepted++;
        const p = withDefaults('orbit', params);
        const scale = orbitScale(p);
        if (scale.enlarged) enlarged++;
        // 600 steps per period, as the page draws, which includes the perigee.
        const rMin = Math.min(...orbitSamples(p, 600).map((st) => Math.hypot(st.x, st.y)));
        const where = JSON.stringify(params);
        const bodyM = bodyRadiusKm(centralMass) * 1000;
        assert.ok(rMin >= bodyM * (1 - 1e-12), `${where}: path reaches ${rMin / 1000} km, inside the ${bodyM / 1000} km body`);
        assert.ok(rMin * scale.k >= scale.bodyRadius * (1 - 1e-12), `${where}: drawn path at ${rMin * scale.k} enters the drawn ball of radius ${scale.bodyRadius}`);
      }
    }
  }
  assert.ok(accepted >= 200, `only ${accepted} of the grid orbits are accepted`);
  assert.ok(enlarged >= 40, `only ${enlarged} accepted grid orbits draw an enlarged central body`);
});

test('circular speed and circular-orbit period are those of a circle at the start radius', () => {
  // ECCENTRIC: r0 = 10000 km and μ = 3.985713e14 m³/s². Circular speed √(μ/r0) = 6313.250 m/s, start speed
  // 1.2 times that = 7575.900 m/s, circular period 2π·√(r0³/μ) = 9952.378 s (the orbit's own is 23748.97 s),
  // energy per kg −μ/(2a) = −μ·(2 − 1.44)/(2·r0) = −1.115999584e7 J/kg.
  const s = orbitSummary(withDefaults('orbit', ECCENTRIC));
  close(s.circularSpeed, 6313.250, 1e-6, 'circular speed (m/s)');
  close(s.startSpeed, 7575.900, 1e-6, 'start speed (m/s)');
  close(s.circularPeriod, 9952.378, 1e-6, 'circular period (s)');
  close(s.specificEnergy, -1.115999584e7, 1e-9, 'energy per kg (J/kg)');
});

test('the orbit refusal suggests only changes that can lift the perigee clear of the body', () => {
  // Starting outside the body (7000 > 6371 km) but too slow: more speed lifts the perigee, so it is offered.
  assert.match(checkParams('orbit', { centralMass: 1, orbitRadius: 7000, speedRatio: 0.5 })[0], /Raise orbitRadius or speedRatio, or lower centralMass\.$/);
  // Starting inside the body (7000 < 42650 km): the perigee can be no higher than the start, so speed cannot help.
  // At speedRatio 1 and above the start is the perigee itself.
  for (const speedRatio of [0.9, 1, 1.2]) {
    const [message] = checkParams('orbit', { centralMass: 300, orbitRadius: 7000, speedRatio });
    assert.match(message, /\(radius 42650 km\)\. Raise orbitRadius, or lower centralMass\.$/, `speedRatio ${speedRatio}`);
  }
});

// ---- The track the page plays and plots ----

test('the server and the page read the orbit summary tested here', () => {
  assert.equal(summary, orbitSummary);
});

test('the orbit track runs two periods', () => {
  // ECCENTRIC: T = 23748.97 s, worked above, so 47497.95 s. The circle at 7000 km: T = 5828.730 s.
  close(track(withDefaults('orbit', ECCENTRIC)).horizon, 47497.95, 1e-6, 'eccentric');
  close(track(withDefaults('orbit', CIRCLE_7000)).horizon, 11657.46, 1e-6, 'circle at 7000 km');
});

test('the orbit track gives the motion of orbitAt at every time, as finite numbers', () => {
  for (const { params } of ORBITS) {
    const p = withDefaults('orbit', params);
    const tr = track(p);
    for (let i = 0; i <= 400; i++) {
      const t = (tr.horizon * i) / 400;
      const st = tr.at(t);
      for (const [key, v] of Object.entries(st)) assert.ok(Number.isFinite(v), `${key} is ${v} at t = ${t}, ${JSON.stringify(params)}`);
      assert.equal(st.t, t);
      const { x, y, vx, vy } = st;
      assert.deepEqual({ x, y, vx, vy }, orbitAt(p, t));
      close(st.r, Math.hypot(x, y), 1e-12, 'distance from the centre (m)');
      close(st.radiusKm, st.r / 1000, 1e-12, 'distance from the centre (km)');
      close(st.speed, Math.hypot(vx, vy), 1e-12, 'speed (m/s)');
    }
  }
});

test('orbit energy per kg: ½·v² moving, μ/r_p − μ/r of height above the perigee, and the −μ/2a readout', () => {
  // ECCENTRIC, μ = 3.985713e14 m³/s². At the start, the perigee (10000 km), it moves at 7575.900 m/s: ½·v² = 28697132
  // J/kg, none of it height. Half a period on, at the apogee (25714.29 km), the height is μ·(1/r_p − 1/r_a) = 24357134
  // J/kg and the 4339998 J/kg left moves it at v_p·r_p/r_a = 2946.183 m/s. The readout is −μ/2a = −1.115999584e7 J/kg.
  // The bar's total counts height from the perigee, not from far away, and its legend says so.
  assert.deepEqual([energy.total, energy.stores.map((s) => s.label)], ['total from perigee', ['kinetic', 'potential above perigee']]);
  const p = withDefaults('orbit', ECCENTRIC);
  const tr = track(p);
  const expect = [
    // [t, radiusKm, speed, kinetic, potential]
    [0, 10000, 7575.900, 28697132, 0],
    [orbitSummary(p).period / 2, 25714.29, 2946.183, 4339998, 24357134],
  ];
  for (const [t, radiusKm, speed, kinetic, potential] of expect) {
    const st = tr.at(t);
    close(st.radiusKm, radiusKm, 1e-6, `radius at t = ${t} s (km)`);
    close(st.speed, speed, 1e-6, `speed at t = ${t} s`);
    close(st.kinetic, kinetic, 1e-6, `moving at t = ${t} s`);
    close(st.potential, potential, 1e-6, `height at t = ${t} s`);
    close(st.total, 28697132, 1e-6, `total at t = ${t} s`);
    close(st.energy, -1.115999584e7, 1e-9, `energy readout at t = ${t} s`);
  }
});

test('kinetic + potential energy per kg is the total, constant, and the potential is zero at the perigee and never below', () => {
  for (const { params, perigeeKm } of ORBITS) {
    const p = withDefaults('orbit', params);
    const mu = muOf(params.centralMass);
    const rp = perigeeKm * 1000;
    const tr = track(p);
    const start = tr.at(0);
    let lowest = Infinity;
    for (let i = 0; i <= 2000; i++) {
      const st = tr.at((tr.horizon * i) / 2000);
      const msg = `step ${i}, speedRatio ${params.speedRatio}`;
      close(st.kinetic, 0.5 * st.speed ** 2, 1e-12, `moving, ${msg}`);
      // An absolute tolerance on the scale of μ/r_p, since the height is a difference of two such terms.
      assert.ok(Math.abs(st.potential - (mu / rp - mu / st.r)) <= 1e-12 * (mu / rp), `height above the perigee ${st.potential}, ${msg}`);
      close(st.kinetic + st.potential, st.total, 1e-12, `total is the sum, ${msg}`);
      close(st.total, start.total, 1e-12, `total stays constant, ${msg}`);
      close(st.energy, orbitSummary(p).specificEnergy, 1e-12, `energy readout, ${msg}`);
      lowest = Math.min(lowest, st.potential);
    }
    // Zero at the perigee, which two periods of samples include, and never below. On the circle it is rounding noise.
    assert.ok(Math.abs(lowest) <= 1e-12 * (mu / rp), `lowest potential ${lowest}, speedRatio ${params.speedRatio}`);
  }
});

test('the pull of the central body is μ/r² per kg, pointing at the centre', () => {
  // The circle at 7000 km: μ/r² = 3.985713e14 / 7e6² = 8.134108 N/kg. ECCENTRIC at its apogee: 0.6027776 N/kg.
  close(track(withDefaults('orbit', CIRCLE_7000)).at(0).gravity, 8.134108, 1e-6, 'pull at 7000 km');
  const eccentric = withDefaults('orbit', ECCENTRIC);
  close(track(eccentric).at(orbitSummary(eccentric).period / 2).gravity, 0.6027776, 1e-6, 'pull at the apogee');
  for (const { params } of ORBITS) {
    const p = withDefaults('orbit', params);
    const tr = track(p);
    for (let i = 0; i <= 100; i++) {
      const st = tr.at((tr.horizon * i) / 100);
      const msg = `step ${i}, speedRatio ${params.speedRatio}`;
      close(st.gravity, muOf(params.centralMass) / st.r ** 2, 1e-12, `pull is μ/r², ${msg}`);
      close(st.gx, (-st.gravity * st.x) / st.r, 1e-12, `x part points at the centre, ${msg}`);
      close(st.gy, (-st.gravity * st.y) / st.r, 1e-12, `y part points at the centre, ${msg}`);
    }
  }
});

test('the notes say a circle keeps its speed, and put the energy bar\'s zero at perigee beside the usual zero far away', () => {
  // 7000 km round one Earth mass: v = √(GM/r) = 7546 m/s, T = 2π·√(r³/GM) = 5829 s = 1.619 h, energy per kg
  // −GM/(2r) = −2.85e7 J/kg. The bar counts height from the perigee (here everywhere), so its total is ½v² = 2.85e7.
  assert.deepEqual(notes(CIRCLE_7000, summary(CIRCLE_7000), { track: track(CIRCLE_7000) }), [
    'A circle: it keeps the same speed, 7546 m/s, all the way round.',
    'One lap takes 5829 s, about 1.619 h. Energy per kg stays -2.85e+7 J/kg.',
    'The energy bar counts height energy from the perigee, so its total is the ½v² there, 2.85e+7 J/kg. Counted from far away, the usual zero, the energy per kg is -2.85e+7 J/kg: negative, because the orbit is bound.',
  ]);
  const p = withDefaults('orbit');
  assert.equal(notes(p, summary(p), { track: track(p) })[0], 'Fastest at perigee, slowest at apogee: the line to the centre sweeps equal areas in equal times.');
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('orbit', params).find((q) => q.id === id);

test('the orbit lesson answers from the physics at the defaults', () => {
  // Earth mass, 20000 km, 1.2 × circular speed: μ = 6.674e-11 × 5.972e24, circular speed √(μ/r) = 4464 m/s, so it
  // starts at 5357 m/s; a = r/(2 − 1.2²) = 35710 km, T = 2π√(a³/μ) = 67170 s. At 1.3: a = 20000/0.31 = 64520 km,
  // T = 163090 s, which beside 67170 s prints in full to 4 figures, 163100 s. From 40000 km: T × 2^1.5 = 189990 s
  // (190000 s), starting at 5357/√2 = 3788 m/s. Four Earth masses: T/2 = 33590 s, starting at 2 × 5357 = 10710 m/s.
  assert.deepEqual(lesson('orbit').map((q) => [q.id, q.answer]), [['faster', 'up'], ['farther', 'up'], ['heavier', 'down']]);
  assert.match(asked({}, 'faster').explain, /^The period went from 67170 s to 163100 s\. .*from 35710 km to 64520 km/);
  assert.match(asked({}, 'farther').explain, /^The period went from 67170 s to 190000 s, 2\.828 times as long\. .*: it starts at 3788 m\/s instead of 5357 m\/s\./);
  assert.match(asked({}, 'heavier').explain, /^The period went from 67170 s to 33590 s, half as long\. .*: it starts at 10710 m\/s instead of 5357 m\/s\./);
  // Each question in full. 'farther' and 'heavier' keep the 1.2 × circular speed, so the launch speed changes too.
  const PERIOD = [['up', 'gets longer'], ['same', 'stays the same'], ['down', 'gets shorter']];
  const about = 'The time for one lap (the period)…';
  assert.deepEqual(
    lesson('orbit').map((q) => [q.ask, q.about, q.options, q.answer, q.changes, q.explain]),
    [
      ['Start it a little faster.', about, PERIOD, 'up', [{ key: 'speedRatio', from: 1.2, to: 1.3 }], 'The period went from 67170 s to 163100 s. A faster start means more energy, so the orbit gets bigger (half its longest width, a, went from 35710 km to 64520 km), and a bigger orbit takes longer to go round, even though it set off faster.'],
      ['Start it twice as far from the centre.', about, PERIOD, 'up', [{ key: 'orbitRadius', from: 20000, to: 40000 }], 'The period went from 67170 s to 190000 s, 2.828 times as long. It is still launched at 1.2 times the speed for a circle, and twice as far out, where gravity pulls a quarter as hard, that speed is lower: it starts at 3788 m/s instead of 5357 m/s. So it goes more slowly round an orbit twice the size.'],
      ['Make the central body four times as heavy.', about, PERIOD, 'down', [{ key: 'centralMass', from: 1, to: 4 }], 'The period went from 67170 s to 33590 s, half as long. It is still launched at 1.2 times the speed for a circle, and four times the mass pulls four times as hard, which doubles that speed: it starts at 10710 m/s instead of 5357 m/s. So it goes twice as fast round an orbit of the same size.'],
    ],
  );
});

test('the orbit lesson answers from the physics at other settings', () => {
  // 0.1 Earth masses, 8000 km, 0.8 × circular: a = 8000/1.36 = 5882 km, T = 14200 s; at 0.9 a = 8000/1.19 =
  // 6723 km, T = 17350 s. From 16000 km: 40160 s, starting at 0.8·√(μ/16000 km) = 1263 m/s instead of 1786 m/s.
  const p = { centralMass: 0.1, orbitRadius: 8000, speedRatio: 0.8 };
  assert.deepEqual(lesson('orbit', p).map((q) => [q.id, q.answer]), [['faster', 'up'], ['farther', 'up']]);
  assert.match(asked(p, 'faster').explain, /^The period went from 14200 s to 17350 s\. .*from 5882 km to 6723 km/);
  assert.equal(asked(p, 'farther').explain, 'The period went from 14200 s to 40160 s, 2.828 times as long. It is still launched at 0.8 times the speed for a circle, and twice as far out, where gravity pulls a quarter as hard, that speed is lower: it starts at 1263 m/s instead of 1786 m/s. So it goes more slowly round an orbit twice the size.');
  // Four times as heavy, the body's radius grows to 6371·∛0.4 = 4694 km and swallows the 3765 km perigee, which is
  // refused, so that question waits.
  assert.equal(asked(p, 'heavier'), undefined);
  // 2 Earth masses, a circle at 50000 km: 78680 s at 3993 m/s; 8 Earth masses: 39340 s at 7986 m/s.
  assert.match(asked({ centralMass: 2, orbitRadius: 50000, speedRatio: 1 }, 'heavier').explain, /^The period went from 78680 s to 39340 s, half as long\. .*: it starts at 7986 m\/s instead of 3993 m\/s\./);
  // 1.35 × circular and 600000 km are off the sliders.
  assert.equal(asked({ speedRatio: 1.25 }, 'faster'), undefined);
  assert.equal(asked({ orbitRadius: 300000 }, 'farther'), undefined);
});

test('the orbit cheat sheet works its example from the physics module', () => {
  // Apogee a·(1 + 0.44) = 51430 km; 67170 s is 18.66 h.
  const p = withDefaults('orbit');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A satellite starts 20000 km from the centre of a planet of 1 Earth mass, moving sideways at 1.2 times the speed for a circle. How long is one lap?',
    'The speed for a circle there is √(μ/r) = 4464 m/s, so it starts at 5357 m/s.',
    'So it moves on an ellipse with a = 35710 km, from 20000 km to 51430 km from the centre.',
    'T = 2π·√(a³/μ) = 67170 s, about 18.66 h.',
  ]);
});

test('the two periods in a verdict print in one notation, and only a factor that prints as 0.5 reads as half', () => {
  // 50000 km at 1.2 × circular: a = 50000/0.56 = 89290 km, T = 2π√(a³/μ) = 265500 s; at 1.3 a = 50000/0.31 = 161300 km
  // and T = 644700 s. Both periods are over 100000 s, so both stay in e-notation (2.66e+5, 6.45e+5); a goes from
  // 89290 km, under 100000, to 161300 km, so both of those print in full.
  assert.equal(asked({ orbitRadius: 50000 }, 'faster').explain, 'The period went from 2.66e+5 s to 6.45e+5 s. A faster start means more energy, so the orbit gets bigger (half its longest width, a, went from 89290 km to 161300 km), and a bigger orbit takes longer to go round, even though it set off faster.');
  // 1.01 Earth masses four times over is 4.04, which the 0.05 slider steps land on 4.05: T falls by √(1.01/4.05) =
  // 0.4994, from 66840 s to 33380 s, not quite a half.
  assert.match(asked({ centralMass: 1.01 }, 'heavier').explain, /^The period went from 66840 s to 33380 s, 0\.4994 times as long\. /);
});

test('the orbit cheat sheet gives each symbol its unit, and the model lists what it leaves out', () => {
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [['𝐫', 'm'], ['d²𝐫/dt²', 'm/s²'], ['t', 's'], ['μ', 'm³/s²'], ['G', 'N·m²/kg²'], ['M', 'kg'], ['T', 's'], ['a', 'm']]);
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'The central body is so much heavier that it stays put, and the orbiting body is a point.');
  // Gravity changes the speed all the way round an ellipse (5357 m/s at the default start, 2083 m/s at the apogee).
  assert.equal(assumptions[2], "No air drag and no engines: nothing but the central body's gravity acts on it, so only gravity can change its speed.");
});

test('the formula writes the vector as the bold letter 𝐫 itself and its acceleration as d²𝐫/dt²', () => {
  // MathML Core draws <mi mathvariant="bold">r</mi> as a plain italic r, and the two dots of r̈ were lost on the r.
  // U+1D42B is MATHEMATICAL BOLD SMALL R.
  const r = '<mi>\u{1D42B}</mi>';
  const d = '<mi mathvariant="normal">d</mi>';
  assert.ok(formula.includes(`<mtd><mfrac><mrow><msup>${d}<mn>2</mn></msup>${r}</mrow><mrow>${d}<msup><mi>t</mi><mn>2</mn></msup></mrow></mfrac><mo>=</mo><mo>−</mo><mfrac><mrow><mi>μ</mi>${r}</mrow><msup><mrow><mo>|</mo>${r}<mo>|</mo></mrow><mn>3</mn></msup></mfrac>`), formula);
  assert.ok(!/mathvariant="bold"|accent|¨/.test(formula), formula);
  assert.equal(summary(withDefaults('orbit')).equation, 'd²\u{1D42B}/dt² = −μ·\u{1D42B} / |\u{1D42B}|³,   μ = G·M,   T = 2π·√(a³/μ)');
  assert.deepEqual(sheet.symbols.slice(0, 2), [
    ['\u{1D42B}', 'where the orbiting body is: an arrow from the centre of the central body to it, so it has a direction as well as a length, r\u00a0=\u00a0|\u2060\u{1D42B}|', 'm'],
    ['d²\u{1D42B}/dt²', 'its acceleration', 'm/s²'],
  ]);
  for (const [symbol, meaning] of sheet.symbols) assert.doesNotMatch(meaning, /bold/i, `${symbol} asks the reader to spot bold type`);
  // G in words: the page drew the e-notation's ⁻¹¹ as thin ticks.
  assert.deepEqual(sheet.symbols.find(([s]) => s === 'G'), ['G', 'the gravitational constant, 6.674 × 10 to the power −11', 'N·m²/kg²']);
});

// The scene drawn with a kit that draws nothing but keeps each paper label: [text, where it hangs, side], and as
// `leaders` each upright paper line: [from, to].
function apsisLabels(params) {
  const p = withDefaults('orbit', params);
  const any = new Proxy(function () {}, { get: () => any, apply: () => any });
  const [labels, lines] = [[], []];
  const kept = { label: (text, at, { side }) => labels.push([text, at, side]), line: (from, to) => lines.push([from, to]) };
  const paper = new Proxy(kept, { get: (t, key) => (key in t ? t[key] : any) });
  const fig = new Proxy({ paper, extent: 10 }, { get: (t, key) => (key in t ? t[key] : any) });
  build({ figure: () => fig }, p, { track: track(p), summary: summary(p) });
  const leaders = lines.filter(([from, to]) => from[0] === to[0]);
  return Object.assign(labels.filter(([text]) => /^(perigee|apogee) /.test(text)), { leaders });
}

const sameLabel = ([text, [x, y], side], [wantText, [wantX, wantY], wantSide], msg) => {
  assert.equal(text, wantText, msg);
  assert.equal(side, wantSide, `${text}, ${msg}`);
  assert.ok(Math.abs(x - wantX) <= 1e-9 && Math.abs(y - wantY) <= 1e-9, `${text} at ${[x, y]}, not ${[wantX, wantY]}, ${msg}`);
};

test('the perigee and apogee labels hang below the start and above the far end, off the central body', () => {
  // The apogee is drawn 3 units out. Defaults: apogee 20000·1.44/0.56 = 51430 km, so the start is 20000·3/51428.57 =
  // 7/6 units out and the body's radius 6371·3/51428.57 = 0.3716. Each end is more than 3 body radii beyond the rim,
  // counting the 0.55 units of margin (7/6 − 0.3716 + 0.55 = 1.345 > 1.115), so each label hangs from its point.
  const [start, far] = apsisLabels({});
  sameLabel(start, ['perigee 20000 km', [7 / 6, 0], 'se'], 'defaults');
  sameLabel(far, ['apogee 51430 km', [-3, 0], 'nw'], 'defaults');
  // 'Start it a little faster' plays 1.3 ×: apogee 20000·1.69/0.31 = 109000 km, start 3·0.31/1.69 = 0.5503 units
  // out, body 0.1753, still clear: 0.5503 − 0.1753 + 0.55 = 0.925 > 0.526.
  sameLabel(apsisLabels({ speedRatio: 1.3 })[0], ['perigee 20000 km', [0.93 / 1.69, 0], 'se'], '1.3 × circular');
  // 7000 km: apogee 18000 km, so the start is 7/6 units out and the body 6371/6000 = 1.0618 wide. Both ends are
  // within 3 body radii, so the start label hangs from the body's bottom and the far one from its top.
  const [start7000, far7000] = apsisLabels({ orbitRadius: 7000 });
  sameLabel(start7000, ['perigee 7000 km', [7 / 6, -6371 / 6000], 'se'], '7000 km');
  sameLabel(far7000, ['apogee 18000 km', [-3, 6371 / 6000], 'nw'], '7000 km');
  // 0.7 × circular starts at the apogee, 20000 km = 3 units out; the perigee is 20000·0.49/1.51 = 6490 km, 0.9735
  // units out the other side, just past the body's rim at 6371·3/20000 = 0.95565. Both ends are near the body.
  const [apogee, perigee] = apsisLabels({ speedRatio: 0.7 });
  sameLabel(apogee, ['apogee 20000 km', [3, -0.95565], 'se'], '0.7 × circular');
  sameLabel(perigee, ['perigee 6490 km', [(-3 * 0.49) / 1.51, 0.95565], 'nw'], '0.7 × circular');
});

test('at the speed for a circle the words say so, not "1 times" it, and a perigee and apogee read in one notation', () => {
  const circle = withDefaults('orbit', { speedRatio: 1 });
  for (const id of ['farther', 'heavier']) {
    assert.match(asked(circle, id).explain, /\. It is still launched at the speed for a circle, and /, id);
    assert.doesNotMatch(asked(circle, id).explain, /1 times/, id);
  }
  assert.match(describe(circle, orbitSummary(circle)), /km from its centre at the speed for a circle\. The orbit is a circle of radius 20000 km, once every /);
  // 1.00003 prints as 1 but makes an ellipse of e = 1.00003² − 1 = 6.0e-5, so the ratio prints in full. Its ends,
  // 20000 km and 20000·1.00006/0.99994 = 20002.4 km, both print as 20000 km, so the words give one distance.
  const nearly = withDefaults('orbit', { speedRatio: 1.00003 });
  assert.equal(
    describe(nearly, orbitSummary(nearly)),
    'Top view of a small body orbiting a central mass of 1 Earth mass (radius 6371 km), starting 20000 km from its centre at 1.00003 times the speed for a circle. The orbit is an ellipse of eccentricity 6.00e-5, about 20000 km from the centre all the way round, once every 28150 s. Arrows show its velocity and the pull of gravity.',
  );
  assert.equal(sheet.example(nearly, orbitSummary(nearly))[2], 'So it moves on an ellipse with a = 20000 km, about 20000 km from the centre all the way round.');
  assert.match(describe(withDefaults('orbit'), orbitSummary(withDefaults('orbit'))), / at 1\.2 times the speed for a circle\. /);
  // At 1.3 times, e = 1.3² − 1 = 0.69, so the apogee is 20000·1.69/0.31 = 109032 km: printed in full beside 20000 km.
  const fast = withDefaults('orbit', { speedRatio: 1.3 });
  assert.match(describe(fast, orbitSummary(fast)), /, from 20000 km to 109000 km, once every /);
  // The cheat sheet's worked example says the same.
  assert.equal(sheet.example(fast, orbitSummary(fast))[2], 'So it moves on an ellipse with a = 64520 km, from 20000 km to 109000 km from the centre.');
  assert.equal(sheet.example(circle, orbitSummary(circle))[2], 'So it moves on a circle, and a is its radius, 20000 km.');
  // It starts at one end, the slider's 18345 km itself, which rounds up to 18350 km as the slider's label does.
  const tie = withDefaults('orbit', { orbitRadius: 18345, speedRatio: 1.3 });
  assert.match(describe(tie, orbitSummary(tie)), /starting 18350 km from .*, from 18350 km to 100000 km, once every /);
  // 0.9999999 times gives e = 2e-7, a circle: its far end is the start, 18345 km, though its near end works out as
  // 18344.993 km. The radius is the start, as on the slider.
  const tieSlow = withDefaults('orbit', { orbitRadius: 18345, speedRatio: 0.9999999 });
  assert.match(describe(tieSlow, orbitSummary(tieSlow)), /starting 18350 km from its centre at the speed for a circle\. The orbit is a circle of radius 18350 km, /);
  assert.equal(sheet.example(tieSlow, orbitSummary(tieSlow))[2], 'So it moves on a circle, and a is its radius, 18350 km.');
  // 100000 km would print as 1.00e+5 km, but the far end works out as 99999.99… km, which prints in full: so all do.
  const wide = withDefaults('orbit', { centralMass: 0.3, orbitRadius: 100000, speedRatio: 1 });
  assert.match(describe(wide, orbitSummary(wide)), /starting 100000 km from its centre at the speed for a circle\. The orbit is a circle of radius 100000 km, /);
  assert.match(sheet.example(wide, orbitSummary(wide))[0], /^A satellite starts 100000 km from the centre /);
  // 123500 km alone would print as 1.24e+5 km, beside a near end of 17640 km: both print in full.
  const slow = withDefaults('orbit', { orbitRadius: 123500, speedRatio: 0.5 });
  assert.match(describe(slow, orbitSummary(slow)), /starting 123500 km from its centre at 0\.5 times the speed for a circle\. The orbit is an ellipse of eccentricity 0\.75, from 17640 km to 123500 km, /);
  // a = 161290 km would print as 1.61e+5 km beside 50000 km and 272600 km: it prints in full too.
  const big = withDefaults('orbit', { orbitRadius: 50000, speedRatio: 1.3 });
  assert.equal(sheet.example(big, orbitSummary(big))[2], 'So it moves on an ellipse with a = 161300 km, from 50000 km to 272600 km from the centre.');
});

test('an apsis label that hangs from the body\'s rim has a pencil line up to its point, and one that hangs from its point has none', () => {
  // 7000 km: the start (7/6, 0) hangs from the rim below it and the far end (−3, 0) from the rim above, as above.
  const want = [[[7 / 6, 0], [7 / 6, -6371 / 6000]], [[-3, 0], [-3, 6371 / 6000]]];
  const leaders = apsisLabels({ orbitRadius: 7000 }).leaders;
  assert.equal(leaders.length, 2);
  leaders.forEach((line, i) => line.flat().forEach((v, j) => assert.ok(Math.abs(v - want[i].flat()[j]) <= 1e-9, `${line} is not ${want[i]}`)));
  assert.equal(apsisLabels({}).leaders.length, 0);
});

test("'farther' and 'heavier' name the factors played when the value played is a step a little off the one asked", () => {
  // 6375 km asked twice as far plays the step 12800 km, 2.008 times, where gravity pulls 1/2.008² = 0.2481 times as hard.
  assert.equal(asked({ orbitRadius: 6375 }, 'farther').explain, 'The period went from 12090 s to 34390 s, 2.845 times as long. It is still launched at 1.2 times the speed for a circle, and 2.008 times as far out, where gravity pulls 0.2481 times as hard, that speed is lower: it starts at 6696 m/s instead of 9488 m/s. So it goes more slowly round an orbit 2.008 times the size.');
  // 1.01 Earth masses asked four times as heavy plays 4.05, 4.01 times; the launch speed goes as √M, 2.002 times.
  assert.equal(asked({ centralMass: 1.01 }, 'heavier').explain, 'The period went from 66840 s to 33380 s, 0.4994 times as long. It is still launched at 1.2 times the speed for a circle, and 4.01 times the mass pulls 4.01 times as hard, which multiplies that speed by 2.002: it starts at 10780 m/s instead of 5384 m/s. So it goes 2.002 times as fast round an orbit of the same size.');
});
