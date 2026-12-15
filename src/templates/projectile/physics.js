// A projectile with no air drag, launched at x = 0 from height h above the landing ground. Closed form, SI units.
import { GRAVITY, rad } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { factor, trend } from '../../core/lesson.js';

export const spec = {
  title: 'Projectile (no air drag)',
  topic: 'an object thrown or launched under gravity, from the ground or from a height (a thrown ball, a cannon, a basketball shot, a ball rolled off a table or a cliff, range, maximum height).',
  rules: 'projectile is also rejected when launchAngle and height are both 0, since the object would never leave the ground. A horizontal launch off a table or cliff is launchAngle 0 with height above 0.',
  params: {
    speed: { label: 'Launch speed', unit: 'm/s', def: 20, min: 1, max: 100, step: 0.5 },
    launchAngle: { label: 'Launch angle', unit: '°', def: 45, min: 0, max: 90, step: 0.5 },
    height: { label: 'Launch height', unit: 'm', def: 0, min: 0, max: 100, step: 0.5 },
    gravity: GRAVITY,
  },
  results: {
    flightTime: { label: 'Flight time', unit: 's' },
    range: { label: 'Range', unit: 'm' },
    maxHeight: { label: 'Maximum height', unit: 'm' },
  },
  live: {
    y: { label: 'Height', unit: 'm' },
    x: { label: 'Distance', unit: 'm' },
    speed: { label: 'Speed', unit: 'm/s' },
  },
};

function projectileBasics({ speed, launchAngle, height: h, gravity: g }) {
  const a = rad(launchAngle);
  const vx = speed * Math.cos(a);
  const vy0 = speed * Math.sin(a);
  // The positive root of h + vy0·t − ½·g·t² = 0.
  const flightTime = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * h)) / g;
  return { vx, vy0, flightTime, range: vx * flightTime, maxHeight: h + (vy0 * vy0) / (2 * g) };
}

// Returns a message when the object can never leave the ground, otherwise null.
function projectileProblem(p, name) {
  if (p.launchAngle > 0 || p.height > 0) return null;
  return `projectile: launched flat from the ground (angle 0, height 0), the object never leaves the ground. Raise ${name('launchAngle')} or ${name('height')}.`;
}

export const refuse = projectileProblem;

export function projectileAt(p, t) {
  const { vx, vy0, flightTime } = projectileBasics(p);
  const s = Math.min(Math.max(t, 0), flightTime);
  return {
    x: vx * s,
    y: p.height + vy0 * s - 0.5 * p.gravity * s * s,
    vx,
    vy: vy0 - p.gravity * s,
    landed: t >= flightTime,
  };
}

export function projectileSummary(p) {
  const { flightTime, range, maxHeight } = projectileBasics(p);
  return {
    flightTime,
    range,
    maxHeight,
    equation: 'x = v·cos θ·t,   y = h + v·sin θ·t − ½·g·t²',
  };
}

export const summary = projectileSummary;

// What the page plays and plots: the flight and one second resting where it landed. Landed, it is at rest: the
// ½·v² it hit the ground with has gone into the ground as heat and sound (vx and vy stay those of the moment it
// touched down).
export function track(p) {
  const s = projectileSummary(p);
  return {
    horizon: s.flightTime + 1,
    at(t) {
      const st = projectileAt(p, t);
      const v = Math.hypot(st.vx, st.vy);
      // Per kilogram: ½·v² and g·y, measured from the landing ground. Gravity is the only force, g per kg.
      const kinetic = st.landed ? 0 : (v * v) / 2;
      const impact = st.landed ? (v * v) / 2 : 0;
      const potential = p.gravity * st.y;
      return { t, ...st, speed: st.landed ? 0 : v, kinetic, potential, impact, total: kinetic + potential + impact, weight: p.gravity };
    },
  };
}

export const graphs = [
  {
    title: 'Height against distance',
    x: { key: 'x', label: 'x', unit: 'm' },
    y: { label: 'y', unit: 'm' },
    series: [{ key: 'y', label: 'height', idea: 'position' }],
  },
];

export const energy = {
  unit: 'J/kg',
  stores: [
    { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
    { key: 'potential', label: 'potential', idea: 'potential' },
    { key: 'impact', label: 'heat, sound', idea: 'heat' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'No air drag: nothing slows the ball, so its sideways speed stays the same all the way.',
  'The ball is a point: it does not spin or tumble, and its size does not matter.',
  'Gravity is the same all along the flight and points straight down; the ground it lands on is flat.',
  'It stops dead where it lands: no bounce and no roll.',
];

const RANGE = 'The range (how far away it lands)…';

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'aim',
    ask: 'Aim it 15° higher.',
    change: (p) => ({ launchAngle: p.launchAngle + 15 }),
    about: RANGE,
    options: { up: 'goes up', same: 'stays the same', down: 'goes down' },
    outcome(before, after) {
      const a = projectileBasics(before);
      const b = projectileBasics(after);
      const answer = trend(a.range, b.range);
      if (!answer) return null;
      const range = answer === 'same' ? `The range stays ${fmt(a.range)} m.` : `The range went from ${fmt(a.range)} m to ${fmt(b.range)} m.`;
      const wins = {
        up: 'Here the extra time wins, so it lands further away.',
        same: before.height === 0 ? 'Here the two balance exactly: from flat ground, angles the same amount either side of 45° go equally far.' : 'Here the two balance exactly.',
        down: 'Here the slower sideways speed wins, so it lands closer.',
      }[answer];
      return { answer, explain: `${range} Aiming higher keeps it up longer (${fmt(b.flightTime)} s instead of ${fmt(a.flightTime)} s) but sends it sideways more slowly (${fmt(b.vx)} m/s instead of ${fmt(a.vx)} m/s). ${wins}` };
    },
  },
  {
    id: 'faster',
    ask: 'Launch it twice as fast.',
    change: (p) => ({ speed: 2 * p.speed }),
    about: RANGE,
    options: { up: 'more than doubles', same: 'doubles', down: 'less than doubles' },
    outcome(before, after) {
      const a = projectileBasics(before);
      // Straight up it lands where it started, at either speed: no range to compare (cos 90° is 6e-17, not 0).
      if (fmt(a.range) === '0') return null;
      const b = projectileBasics(after);
      const answer = trend(2 * a.range, b.range);
      if (!answer) return null;
      const time =
        answer === 'same'
          ? `it stays up just as long, ${fmt(a.flightTime)} s: launched flat, it has no upward speed to start with, so it falls just as a dropped ball would`
          : `it also stays up longer, ${fmt(b.flightTime)} s instead of ${fmt(a.flightTime)} s`;
      const fast = factor(after.speed / before.speed, 2, 'twice');
      return { answer, explain: `The range went from ${fmt(a.range)} m to ${fmt(b.range)} m, ${fmt(b.range / a.range)} times as far. ${fast === 'twice' ? 'Twice' : fast} as fast, it moves sideways ${fast} as fast, and ${time}.` };
    },
  },
  {
    id: 'airtime',
    ask: 'Launch it 10 m/s faster.',
    change: (p) => ({ speed: p.speed + 10 }),
    about: 'The time it spends in the air…',
    options: { up: 'gets longer', same: 'stays the same', down: 'gets shorter' },
    outcome(before, after) {
      const a = projectileBasics(before);
      const b = projectileBasics(after);
      const answer = trend(a.flightTime, b.flightTime);
      if (!answer) return null;
      if (answer === 'same') {
        return { answer, explain: `It stays up ${fmt(a.flightTime)} s both times. Launched flat, it starts with no upward speed however fast it goes sideways, so it falls just as a dropped ball would.` };
      }
      return { answer, explain: `It stayed up ${fmt(a.flightTime)} s and now stays up ${fmt(b.flightTime)} s. Only the upward part of the launch speed, v·sin θ, works against gravity, and it went from ${fmt(a.vy0)} m/s to ${fmt(b.vy0)} m/s.` };
    },
  },
];
