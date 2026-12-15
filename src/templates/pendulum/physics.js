// A simple pendulum at any amplitude: the full nonlinear equation stepped with RK4, and the exact period.
// SI units, energies per kilogram of bob.
import { rk4Step } from '../../core/rk4.js';
import { GRAVITY, rad, deg } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { trend, percent } from '../../core/lesson.js';

export const spec = {
  title: 'Simple pendulum',
  topic: 'a mass swinging on a rod (a clock pendulum, a swing, how period depends on length; up to 90° a string swings the same).',
  params: {
    length: { label: 'Length', unit: 'm', def: 2, min: 0.1, max: 10, step: 0.05 },
    startAngle: { label: 'Start angle', unit: '°', def: 30, min: 1, max: 170, step: 0.5 },
    gravity: GRAVITY,
  },
  results: {
    period: { label: 'Period (exact, any angle)', unit: 's' },
    smallAnglePeriod: { label: 'Small-angle period', unit: 's' },
    startEnergy: { label: 'Energy per kg (start)', unit: 'J/kg' },
    maxSpeed: { label: 'Speed at the bottom', unit: 'm/s' },
  },
  live: {
    angle: { label: 'Angle', unit: '°' },
    omega: { label: 'Angular velocity', unit: 'rad/s' },
    drift: { label: 'Energy drift', unit: '%' },
  },
};

// Every length, angle and gravity in range swings, so nothing beyond the ranges is refused.
export function refuse() {
  return null;
}

// Complete elliptic integral K(k), by the arithmetic-geometric mean.
function ellipticK(k) {
  let a = 1;
  let b = Math.sqrt(1 - k * k);
  for (let i = 0; i < 40 && Math.abs(a - b) > 1e-15; i++) {
    [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  }
  return Math.PI / (2 * a);
}

// Samples at t = i * dt for i = 0..n, and f, the equation of motion they step. Angles in radians.
export function pendulumSim(p, { tEnd, dt }) {
  const n = Math.ceil(tEnd / dt);
  const k = p.gravity / p.length;
  const f = ([th, w]) => [w, -k * Math.sin(th)];
  const theta = new Float64Array(n + 1);
  const omega = new Float64Array(n + 1);
  let y = [rad(p.startAngle), 0];
  for (let i = 0; i <= n; i++) {
    theta[i] = y[0];
    omega[i] = y[1];
    y = rk4Step(y, dt, f);
  }
  return { dt, n, theta, omega, f };
}

// Energy per kilogram in its two stores, potential measured from the lowest point.
export function pendulumEnergyParts(p, theta, omega) {
  return {
    kinetic: 0.5 * p.length * p.length * omega * omega,
    potential: p.gravity * p.length * (1 - Math.cos(theta)),
  };
}

// Energy per kilogram, relative to the lowest point.
export function pendulumEnergy(p, theta, omega) {
  const { kinetic, potential } = pendulumEnergyParts(p, theta, omega);
  return kinetic + potential;
}

export function pendulumSummary(p) {
  const { length: L, gravity: g, startAngle } = p;
  const startEnergy = pendulumEnergy(p, rad(startAngle), 0);
  return {
    period: 4 * Math.sqrt(L / g) * ellipticK(Math.sin(rad(startAngle) / 2)),
    smallAnglePeriod: 2 * Math.PI * Math.sqrt(L / g),
    startEnergy,
    maxSpeed: Math.sqrt(2 * startEnergy), // at the lowest point all the energy is kinetic, ½·v² = E
    equation: 'd²θ/dt² = −(g/L)·sin θ   (exact period: 4·√(L/g)·K(sin(θ₀/2)))',
  };
}

export const summary = pendulumSummary;

// What the page plays and plots: two periods, 400 RK4 steps a period. Between steps one more RK4 step from the
// step before gives the swing at the time asked. The bob is at (x, y) from the pivot, y up; forces are per kilogram
// of bob.
export function track(p) {
  const s = pendulumSummary(p);
  const horizon = 2 * s.period;
  const sim = pendulumSim(p, { tEnd: horizon, dt: s.period / 400 });
  return {
    horizon,
    at(t) {
      // Before the start and after the end it holds the first and last states.
      const u = Math.min(Math.max(t, 0), horizon);
      const i = Math.min(sim.n, Math.floor(u / sim.dt));
      const [theta, omega] = rk4Step([sim.theta[i], sim.omega[i]], u - i * sim.dt, sim.f);
      const { kinetic, potential } = pendulumEnergyParts(p, theta, omega);
      const total = kinetic + potential;
      return {
        t,
        theta,
        omega,
        angle: deg(theta),
        x: p.length * Math.sin(theta),
        y: -p.length * Math.cos(theta),
        vx: p.length * omega * Math.cos(theta),
        vy: p.length * omega * Math.sin(theta),
        speed: p.length * Math.abs(omega),
        kinetic,
        potential,
        total,
        drift: (100 * (total - s.startEnergy)) / s.startEnergy,
        weight: p.gravity,
        // Along the string the tension and the weight's component give the centripetal pull: T − g·cos θ = L·ω².
        tension: p.gravity * Math.cos(theta) + p.length * omega * omega,
      };
    },
  };
}

export const graphs = [
  {
    title: 'Energy per kg against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'E', unit: 'J/kg' },
    series: [
      { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
      { key: 'potential', label: 'potential', idea: 'potential' },
      { key: 'total', label: 'total', idea: 'total' },
    ],
  },
];

export const energy = {
  unit: 'J/kg',
  stores: [
    { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
    { key: 'potential', label: 'potential', idea: 'potential' },
  ],
};

// What the model leaves out.
export const assumptions = [
  'The bob is a point: all its mass sits at one spot at the end of the rod.',
  'The rod is rigid and weighs nothing.',
  'No air drag and no friction at the pivot, so it swings for ever.',
  'The pivot stays still, and gravity pulls the same everywhere along the swing.',
];

const PERIOD = { up: 'gets longer', same: 'stays the same', down: 'gets shorter' };

// The period before and after a change, and whether it went up, down or stayed (null: too little to see).
function periods(before, after) {
  const a = pendulumSummary(before).period;
  const b = pendulumSummary(after).period;
  return { a, b, answer: trend(a, b), went: `The period went from ${fmt(a)} s to ${fmt(b)} s` };
}

export const lesson = [
  {
    id: 'longer',
    ask: 'Make the rod twice as long.',
    change: (p) => ({ length: 2 * p.length }),
    about: 'The time for one swing (the period)…',
    options: PERIOD,
    outcome(before, after) {
      const { a, b, answer, went } = periods(before, after);
      return answer && { answer, explain: `${went}, ${fmt(b / a)} times as long. The period grows with the square root of the length, and the mass of the bob plays no part.` };
    },
  },
  {
    id: 'moon',
    ask: 'Take it to the Moon, where gravity is 1.62 m/s².',
    change: () => ({ gravity: 1.62 }),
    about: 'The time for one swing (the period)…',
    options: PERIOD,
    outcome(before, after) {
      const { answer, went } = periods(before, after);
      const why =
        answer === 'up'
          ? `The Moon pulls with ${fmt(after.gravity)} m/s² instead of ${fmt(before.gravity)} m/s², so the bob is pulled back more gently and each swing takes longer.`
          : `The Moon's ${fmt(after.gravity)} m/s² is a stronger pull than the ${fmt(before.gravity)} m/s² it had, so the bob is pulled back harder and each swing is quicker.`;
      return answer && { answer, explain: `${went}. ${why}` };
    },
  },
  {
    id: 'wider',
    ask: 'Let it go from twice the angle.',
    change: (p) => ({ startAngle: 2 * p.startAngle }),
    about: 'The time for one swing (the period)…',
    options: PERIOD,
    outcome(before, after) {
      // Under about 20° a doubled swing changes the period by under 2%: no clear answer, so the question waits.
      const { a, b, answer, went } = periods(before, after);
      // The pull back, g·sin θ, is strongest at 90° and weaker beyond it.
      const far = after.startAngle > 90 ? 'far out it grows more slowly than the angle, and past 90° it even weakens' : 'far out it grows more slowly than the angle';
      return answer && { answer, explain: `${went}, ${percent(a, b)}% longer. On a small swing the pull back grows in step with the angle, so every small swing takes the same time; ${far}, so a wide swing takes longer.` };
    },
  },
];
