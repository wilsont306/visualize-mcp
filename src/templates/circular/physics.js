// Uniform circular motion as a conical pendulum: a bob on a string going round a horizontal circle at a steady
// speed, the string at a fixed angle θ from the vertical. Nothing changes but the direction, so every value is
// closed form. SI units. The pivot is the origin, y up, x across the page and z out of it, so the side view sees
// the circle edge-on.
import { GRAVITY, rad, deg } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { factor, trend } from '../../core/lesson.js';

export const spec = {
  title: 'Conical pendulum (circular motion)',
  topic: 'uniform circular motion: a point ball on a light string going round a horizontal circle with no air drag, a conical pendulum (a tetherball, centripetal force, string tension, the time for one lap).',
  params: {
    length: { label: 'Length', unit: 'm', def: 2, min: 0.1, max: 10, step: 0.05 },
    coneAngle: { label: 'String angle from vertical', unit: '°', def: 30, min: 5, max: 70, step: 0.5 },
    mass: { label: 'Mass', unit: 'kg', def: 1, min: 0.1, max: 20, step: 0.1 },
    gravity: GRAVITY,
  },
  results: {
    period: { label: 'Period (one lap)', unit: 's' },
    smallAnglePeriod: { label: 'Small-angle limit 2π√(L/g)', unit: 's' },
    angularSpeed: { label: 'Angular speed ω', unit: 'rad/s' },
    speed: { label: 'Speed v', unit: 'm/s' },
    radius: { label: 'Circle radius r', unit: 'm' },
    coneHeight: { label: 'Cone height h (pivot to circle)', unit: 'm' },
    tension: { label: 'String tension T', unit: 'N' },
    weight: { label: 'Weight mg', unit: 'N' },
    centripetalForce: { label: 'Net (centripetal) force', unit: 'N' },
    centripetalAcceleration: { label: 'Centripetal acceleration', unit: 'm/s²' },
  },
  live: {
    azimuth: { label: 'Angle round the circle', unit: '°' },
    x: { label: 'x (across the page)', unit: 'm' },
    z: { label: 'z (out of the page)', unit: 'm' },
    speed: { label: 'Speed', unit: 'm/s' },
  },
};

// Every length, angle, mass and gravity in range goes round a readable cone, so nothing beyond the ranges is refused.
// The angle stops at 70°: past that the cone is too flat to draw clearly, and L's label runs into the ceiling.
export function refuse() {
  return null;
}

// Vertically T·cos θ = m·g; sideways T·sin θ = m·ω²·r with r = L·sin θ; so ω² = g / (L·cos θ).
function conicalBasics({ length: L, coneAngle, mass: m, gravity: g }) {
  const theta = rad(coneAngle);
  // cos θ as sin(90° − θ): at 45° h and r then agree to the last bit, so F_net prints the same as mg.
  const h = L * Math.sin(rad(90 - coneAngle));
  const r = L * Math.sin(theta);
  const omega = Math.sqrt(g / h);
  return {
    theta,
    h,
    r,
    omega,
    period: (2 * Math.PI) / omega,
    speed: omega * r,
    tension: (m * g) / Math.cos(theta),
    weight: m * g,
    net: m * g * (r / h),
  };
}

export function conicalSummary(p) {
  const { theta, h, r, omega, period, speed, tension, weight, net } = conicalBasics(p);
  return {
    period,
    smallAnglePeriod: 2 * Math.PI * Math.sqrt(p.length / p.gravity),
    angularSpeed: omega,
    speed,
    radius: r,
    coneHeight: h,
    tension,
    weight,
    centripetalForce: net,
    centripetalAcceleration: p.gravity * (r / h), // g·tan θ = v²/r
    equation: 'T·cos θ = m·g,   T·sin θ = m·v²/r,   r = L·sin θ,   one lap = 2π·√(L·cos θ / g)',
  };
}

export const summary = conicalSummary;

// What the page plays and plots: three laps, starting at the right of the circle (x = r, z = 0) and coming out of
// the page. Positions in metres from the pivot, forces in newtons, energies in joules with the potential measured
// from where the bob would hang at rest, L below the pivot.
export function track(p) {
  const b = conicalBasics(p);
  const horizon = 3 * b.period;
  const kinetic = 0.5 * p.mass * b.speed * b.speed;
  const potential = p.mass * p.gravity * (p.length - b.h);
  const inward = b.tension * Math.sin(b.theta); // the string's pull towards the axis, which is the net force
  return {
    horizon,
    at(t) {
      const phi = b.omega * Math.min(Math.max(t, 0), horizon);
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      return {
        t,
        azimuth: deg(phi) % 360,
        x: b.r * c,
        y: -b.h,
        z: b.r * s,
        vx: -b.speed * s,
        vz: b.speed * c,
        speed: b.speed,
        // The string pulls the bob towards the pivot; with the weight it adds up to the net force, which points
        // at the centre of the circle.
        tension: b.tension,
        tx: -inward * c,
        ty: b.tension * Math.cos(b.theta),
        tz: -inward * s,
        weight: b.weight,
        net: b.net,
        fx: -b.net * c,
        fz: -b.net * s,
        kinetic,
        potential,
        total: kinetic + potential,
      };
    },
  };
}

export const graphs = [
  {
    title: 'Position against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'x, z', unit: 'm' },
    series: [
      { key: 'x', label: 'x (across)', idea: 'position' },
      { key: 'z', label: 'z (out of page)', idea: 'position', dash: true },
    ],
  },
  {
    title: 'The path seen from above',
    x: { key: 'x', label: 'x', unit: 'm' },
    y: { label: 'z', unit: 'm' },
    series: [{ key: 'z', label: 'z', idea: 'position' }],
  },
];

export const energy = {
  unit: 'J',
  stores: [
    { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
    { key: 'potential', label: 'potential above rest', idea: 'potential' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'The ball is a point, and the string has no mass and does not stretch.',
  'No air drag: once going, it goes round at the same speed for ever.',
  'It is already going round steadily; how it got started is left out.',
  'Gravity is the same everywhere, and the pivot does not move.',
];

const LAP = { up: 'gets longer', same: 'stays the same', down: 'gets shorter' };

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'heavier',
    ask: 'Use a ball twice as heavy, at the same angle.',
    change: (p) => ({ mass: 2 * p.mass }),
    about: 'The time for one lap…',
    options: LAP,
    outcome(before, after) {
      const a = conicalBasics(before);
      const b = conicalBasics(after);
      const answer = trend(a.period, b.period);
      const twice = factor(after.mass / before.mass, 2, 'twice');
      return answer && { answer, explain: `One lap takes ${fmt(a.period)} s both times. The string pulls ${twice} as hard (${fmt(b.tension)} N instead of ${fmt(a.tension)} N), but it has ${twice} the mass to swing round, so the ball goes round just as fast.` };
    },
  },
  {
    id: 'wider',
    ask: 'Swing it round at twice the angle.',
    change: (p) => ({ coneAngle: 2 * p.coneAngle }),
    about: 'The time for one lap…',
    options: LAP,
    outcome(before, after) {
      const a = conicalBasics(before);
      const b = conicalBasics(after);
      const answer = trend(a.period, b.period);
      return answer && { answer, explain: `One lap took ${fmt(a.period)} s and now takes ${fmt(b.period)} s. At the wider angle the circle is bigger (r = ${fmt(b.r)} m instead of ${fmt(a.r)} m), but the string leans over further and pulls inwards much harder, so the ball goes fast enough (${fmt(b.speed)} m/s instead of ${fmt(a.speed)} m/s) to get round sooner.` };
    },
  },
  {
    id: 'longer',
    ask: 'Use a string twice as long, at the same angle.',
    change: (p) => ({ length: 2 * p.length }),
    about: 'The pull of the string…',
    options: { up: 'gets stronger', same: 'stays the same', down: 'gets weaker' },
    outcome(before, after) {
      const a = conicalBasics(before);
      const answer = trend(a.tension, conicalBasics(after).tension);
      return answer && { answer, explain: `The string pulls with ${fmt(a.tension)} N both times. Straight up, its pull has to hold up the ball's weight, and at the same angle that takes the same pull, T = m·g / cos θ, however long the string is.` };
    },
  },
];
