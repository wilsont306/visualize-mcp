// One body circling a much heavier central mass, propagated exactly with Kepler's equation. SI units inside;
// the params use Earth masses and kilometres.
import { formatNumber as fmt, round } from '../../core/format.js';
import { factor, trend } from '../../core/lesson.js';

const G = 6.674e-11;
const EARTH_MASS = 5.972e24;

// Central body radius. One density for every body, so R = 6371 km × (mass / Earth mass)^(1/3):
// doubling the mass grows the radius by 2^(1/3) ≈ 1.26. Real planets differ, so large masses are a rough picture.
export const EARTH_RADIUS_KM = 6371;
export const bodyRadiusKm = (centralMass) => EARTH_RADIUS_KM * Math.cbrt(centralMass);

export const spec = {
  title: 'Two-body orbit',
  topic: "one body circling a central mass (satellites, planets, the Moon, Kepler's laws, circular vs elliptical orbits).",
  rules: `orbit is also rejected when its perigee would be inside the central body. The body radius is ${EARTH_RADIUS_KM} km times the cube root of centralMass.`,
  params: {
    centralMass: { label: 'Central mass', unit: 'Earth masses', one: 'Earth mass', def: 1, min: 0.05, max: 300, step: 0.05 },
    orbitRadius: { label: 'Start radius (from centre)', unit: 'km', def: 20000, min: 1000, max: 400000, step: 100 },
    speedRatio: { label: 'Speed / circular speed', unit: '×', def: 1.2, min: 0.5, max: 1.3, step: 0.01 },
  },
  results: {
    period: { label: 'Period', unit: 's' },
    circularPeriod: { label: 'Circular-orbit period', unit: 's' },
    semiMajorAxisKm: { label: 'Semi-major axis', unit: 'km' },
    eccentricity: { label: 'Eccentricity', unit: '' },
    perigeeKm: { label: 'Perigee', unit: 'km' },
    apogeeKm: { label: 'Apogee', unit: 'km' },
    bodyRadiusKm: { label: 'Central body radius', unit: 'km' },
    startSpeed: { label: 'Start speed', unit: 'm/s' },
    circularSpeed: { label: 'Circular speed', unit: 'm/s' },
    specificEnergy: { label: 'Energy per kg', unit: 'J/kg' },
  },
  live: {
    radiusKm: { label: 'Radius', unit: 'km' },
    speed: { label: 'Speed', unit: 'm/s' },
    energy: { label: 'Energy per kg', unit: 'J/kg' },
  },
};

// Returns a message when the perigee would be inside the central body, otherwise null. name as in checkParams.
export function orbitProblem(p, name = (key) => key) {
  const b = orbitBasics(p);
  const perigeeKm = (b.a * (1 - b.e)) / 1000;
  const radiusKm = bodyRadiusKm(p.centralMass);
  if (perigeeKm >= radiusKm) return null;
  // More speed lifts the perigee towards the start radius, so it helps only when the start is outside the body.
  // At speedRatio >= 1 the start is the perigee itself, which is then inside, so it never helps there.
  const raise = p.orbitRadius > radiusKm ? `${name('orbitRadius')} or ${name('speedRatio')}` : name('orbitRadius');
  return `orbit: perigee would be ${Math.round(perigeeKm)} km, inside the central body (radius ${Math.round(radiusKm)} km). Raise ${raise}, or lower ${name('centralMass')}.`;
}

export const refuse = orbitProblem;

function orbitBasics({ centralMass, orbitRadius, speedRatio }) {
  const mu = G * centralMass * EARTH_MASS;
  const r0 = orbitRadius * 1000;
  const circularSpeed = Math.sqrt(mu / r0);
  const v0 = speedRatio * circularSpeed;
  const energy = 0.5 * v0 * v0 - mu / r0;
  const a = -mu / (2 * energy); // bound orbit only (speedRatio < sqrt 2)
  // The start is tangential, so it is an apsis: the perigee when speedRatio > 1, the apogee when < 1,
  // any point of a circle when = 1. eps = speedRatio² − 1 is the eccentricity with that sign.
  const eps = speedRatio * speedRatio - 1;
  return { mu, r0, v0, circularSpeed, energy, a, eps, e: Math.abs(eps), period: 2 * Math.PI * Math.sqrt((a * a * a) / mu) };
}

// State at time t, exact, so nothing drifts. Starts on the +x axis at orbitRadius, moving in +y.
// E is the eccentric anomaly measured from the start, so r = a(1 − eps·cos E) is orbitRadius at E = 0
// for all three start cases, and the mean anomaly M = n·t obeys Kepler's equation M = E − eps·sin E.
export function orbitAt(p, t) {
  const { a, eps, period } = orbitBasics(p);
  const b = a * Math.sqrt(1 - eps * eps);
  const n = (2 * Math.PI) / period;
  const M = (n * t) % (2 * Math.PI);
  // Newton from Danby's starting guess, which converges in under 10 steps for |eps| up to 0.99.
  let E = M + 0.85 * eps * Math.sign(Math.sin(M));
  for (let i = 0; i < 50; i++) {
    const step = (E - eps * Math.sin(E) - M) / (1 - eps * Math.cos(E));
    E -= step;
    if (Math.abs(step) < 1e-12) break;
  }
  const rate = n / (1 - eps * Math.cos(E)); // dE/dt
  return {
    x: a * (Math.cos(E) - eps),
    y: b * Math.sin(E),
    vx: -a * Math.sin(E) * rate,
    vy: b * Math.cos(E) * rate,
  };
}

// Scale for the page's scene, shared with the tests: the apogee is drawn 3 scene units from the centre.
// The central body is drawn at its true radius on that scale, enlarged to 0.06 units when it would be
// smaller, so it stays visible.
export function orbitScale(p) {
  const { a, e } = orbitBasics(p);
  const k = 3 / (a * (1 + e)); // scene units per metre
  const trueRadius = bodyRadiusKm(p.centralMass) * 1000 * k;
  return { k, bodyRadius: Math.max(trueRadius, 0.06), enlarged: trueRadius < 0.06 };
}

export function orbitEnergy(p, x, y, vx, vy) {
  return 0.5 * (vx * vx + vy * vy) - orbitBasics(p).mu / Math.hypot(x, y);
}

export function orbitSummary(p) {
  const b = orbitBasics(p);
  return {
    period: b.period,
    circularPeriod: 2 * Math.PI * Math.sqrt((b.r0 ** 3) / b.mu),
    semiMajorAxisKm: b.a / 1000,
    eccentricity: b.e,
    perigeeKm: (b.a * (1 - b.e)) / 1000,
    apogeeKm: (b.a * (1 + b.e)) / 1000,
    bodyRadiusKm: bodyRadiusKm(p.centralMass),
    startSpeed: b.v0,
    circularSpeed: b.circularSpeed,
    specificEnergy: b.energy,
    equation: 'd²𝐫/dt² = −μ·𝐫 / |𝐫|³,   μ = G·M,   T = 2π·√(a³/μ)',
  };
}

export const summary = orbitSummary;

// What the page plays and plots: two periods. Positions in metres from the centre, energies and pull per kg.
export function track(p) {
  const b = orbitBasics(p);
  const perigee = b.a * (1 - b.e);
  return {
    horizon: 2 * b.period,
    at(t) {
      const st = orbitAt(p, t);
      const r = Math.hypot(st.x, st.y);
      const speed = Math.hypot(st.vx, st.vy);
      const kinetic = 0.5 * speed * speed;
      // Potential measured from the perigee, the lowest point, so both stores are positive and their sum is fixed.
      const potential = b.mu / perigee - b.mu / r;
      const pull = b.mu / (r * r);
      return {
        t,
        ...st,
        r,
        radiusKm: r / 1000,
        speed,
        kinetic,
        potential,
        total: kinetic + potential,
        energy: orbitEnergy(p, st.x, st.y, st.vx, st.vy),
        gravity: pull,
        gx: (-pull * st.x) / r,
        gy: (-pull * st.y) / r,
      };
    },
  };
}

export const graphs = [
  {
    title: 'Distance from the centre',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'r', unit: 'km' },
    series: [{ key: 'radiusKm', label: 'r', idea: 'position' }],
  },
  {
    title: 'Speed',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'v', unit: 'm/s' },
    series: [{ key: 'speed', label: 'v', idea: 'velocity' }],
  },
];

export const energy = {
  unit: 'J/kg',
  total: 'total from perigee', // not the usual zero far away: scene.js notes say so
  stores: [
    { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
    { key: 'potential', label: 'potential above perigee', idea: 'potential' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'The central body is so much heavier that it stays put, and the orbiting body is a point.',
  'Only the central body pulls: no Sun, no moons, no other planets.',
  "No air drag and no engines: nothing but the central body's gravity acts on it, so only gravity can change its speed.",
  'The central body is a perfect sphere with the same density as the Earth, whatever its mass.',
];

const PERIOD = { up: 'gets longer', same: 'stays the same', down: 'gets shorter' };
const ABOUT = 'The time for one lap (the period)…';

// Numbers in one sentence read best in one notation, so if only some would be e-notation they all print in full.
export function pair(...values) {
  const out = values.map((v) => fmt(v));
  return out.every((text) => text.includes('e') === out[0].includes('e')) ? out : values.map((v) => String(round(v, 4)));
}

// An orbit with an eccentricity under this is called a circle.
export const CIRCLE = 1e-6;

// 'The speed for a circle' reads better than '1 times the speed for a circle'. A ratio that prints as 1 but does not
// make a circle prints in full.
export function launchSpeed(ratio) {
  if (Math.abs(ratio * ratio - 1) < CIRCLE) return 'the speed for a circle';
  return `${fmt(ratio) === '1' ? ratio : fmt(ratio)} times the speed for a circle`;
}

// 'Half as long' reads better than '0.5 times as long'.
const times = (ratio) => (fmt(ratio) === '0.5' ? 'half as long' : `${fmt(ratio)} times as long`);

function lap(before, after) {
  const a = orbitSummary(before);
  const b = orbitSummary(after);
  const [from, to] = pair(a.period, b.period);
  return { a, b, answer: trend(a.period, b.period), went: `The period went from ${from} s to ${to} s` };
}

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'faster',
    ask: 'Start it a little faster.',
    change: (p) => ({ speedRatio: p.speedRatio + 0.1 }),
    about: ABOUT,
    options: PERIOD,
    outcome(before, after) {
      const { a, b, answer, went } = lap(before, after);
      const [from, to] = pair(a.semiMajorAxisKm, b.semiMajorAxisKm);
      return answer && { answer, explain: `${went}. A faster start means more energy, so the orbit gets bigger (half its longest width, a, went from ${from} km to ${to} km), and a bigger orbit takes longer to go round, even though it set off faster.` };
    },
  },
  {
    id: 'farther',
    ask: 'Start it twice as far from the centre.',
    change: (p) => ({ orbitRadius: 2 * p.orbitRadius }),
    about: ABOUT,
    options: PERIOD,
    outcome(before, after) {
      const { a, b, answer, went } = lap(before, after);
      const k = after.orbitRadius / before.orbitRadius;
      const far = factor(k, 2, 'twice');
      return answer && { answer, explain: `${went}, ${times(b.period / a.period)}. It is still launched at ${launchSpeed(after.speedRatio)}, and ${far} as far out, where gravity pulls ${factor(k ** -2, 0.25, 'a quarter')} as hard, that speed is lower: it starts at ${fmt(b.startSpeed)} m/s instead of ${fmt(a.startSpeed)} m/s. So it goes more slowly round an orbit ${far} the size.` };
    },
  },
  {
    id: 'heavier',
    ask: 'Make the central body four times as heavy.',
    change: (p) => ({ centralMass: 4 * p.centralMass }),
    about: ABOUT,
    options: PERIOD,
    outcome(before, after) {
      const { a, b, answer, went } = lap(before, after);
      const k = after.centralMass / before.centralMass;
      const mass = factor(k, 4, 'four times');
      const fast = factor(Math.sqrt(k), 2, 'twice');
      return answer && { answer, explain: `${went}, ${times(b.period / a.period)}. It is still launched at ${launchSpeed(after.speedRatio)}, and ${mass} the mass pulls ${mass} as hard, which ${fast === 'twice' ? 'doubles that speed' : `multiplies that speed by ${fmt(Math.sqrt(k))}`}: it starts at ${fmt(b.startSpeed)} m/s instead of ${fmt(a.startSpeed)} m/s. So it goes ${fast} as fast round an orbit of the same size.` };
    },
  },
];
