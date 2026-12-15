// Two blocks colliding on a frictionless straight track, closed form. SI units. Pure JavaScript, so the same
// module runs in Node (server, tests) and in the page.
import { formatNumber as fmt } from '../../core/format.js';
import { trend } from '../../core/lesson.js';

export const spec = {
  title: 'Collision in one dimension',
  topic: 'two objects hitting in a straight line (pool balls, carts on a track, car crashes, bouncing vs sticking, restitution).',
  params: {
    mass1: { label: 'Mass A', unit: 'kg', def: 2, min: 0.1, max: 100, step: 0.1 },
    mass2: { label: 'Mass B', unit: 'kg', def: 1, min: 0.1, max: 100, step: 0.1 },
    velocity1: { label: 'Velocity A (+ is right)', unit: 'm/s', def: 3, min: -20, max: 20, step: 0.1 },
    velocity2: { label: 'Velocity B (+ is right)', unit: 'm/s', def: -1, min: -20, max: 20, step: 0.1 },
    restitution: { label: 'Restitution e', unit: '', def: 0.8, min: 0, max: 1, step: 0.01 },
    gap: { label: 'Starting gap', unit: 'm', def: 6, min: 0.5, max: 20, step: 0.1 },
  },
  results: {
    collides: { label: 'Collision happens', unit: '' },
    contactTime: { label: 'Contact at', unit: 's', none: 'no contact' },
    finalVelocityA: { label: 'Final velocity A', unit: 'm/s' },
    finalVelocityB: { label: 'Final velocity B', unit: 'm/s' },
    momentumBefore: { label: 'Momentum before', unit: 'kg·m/s' },
    momentumAfter: { label: 'Momentum after', unit: 'kg·m/s' },
    kineticBefore: { label: 'Kinetic energy before', unit: 'J' },
    kineticAfter: { label: 'Kinetic energy after', unit: 'J' },
    kineticLost: { label: 'Kinetic energy lost', unit: 'J' },
  },
  live: {
    v1: { label: 'Velocity A', unit: 'm/s' },
    v2: { label: 'Velocity B', unit: 'm/s' },
    momentum: { label: 'Total momentum', unit: 'kg·m/s' },
  },
};

// Any speeds and gap in range make a usable scene, so nothing beyond the ranges is refused.
export function refuse() {
  return null;
}

function collisionSolve({ mass1: m1, mass2: m2, velocity1: v1, velocity2: v2, restitution: e, gap }) {
  const hits = v1 - v2 > 0;
  const tc = hits ? gap / (v1 - v2) : null;
  const M = m1 + m2;
  const u1 = hits ? ((m1 - e * m2) * v1 + (1 + e) * m2 * v2) / M : v1;
  const u2 = hits ? ((m2 - e * m1) * v2 + (1 + e) * m1 * v1) / M : v2;
  return { hits, tc, u1, u2 };
}

// x1 is A's front face, starting at 0; x2 is B's front face, starting at gap. They touch when x1 = x2.
// Both move at constant speed until contact.
export function collisionAt(p, t) {
  const s = collisionSolve(p);
  let st;
  if (!s.hits || t < s.tc) {
    st = { x1: p.velocity1 * t, v1: p.velocity1, x2: p.gap + p.velocity2 * t, v2: p.velocity2 };
  } else {
    const xc = p.velocity1 * s.tc;
    st = { x1: xc + s.u1 * (t - s.tc), v1: s.u1, x2: xc + s.u2 * (t - s.tc), v2: s.u2 };
  }
  return { ...st, momentum: p.mass1 * st.v1 + p.mass2 * st.v2 };
}

export function collisionSummary(p) {
  const s = collisionSolve(p);
  const { mass1: m1, mass2: m2, velocity1: v1, velocity2: v2 } = p;
  const momentumBefore = m1 * v1 + m2 * v2;
  const momentumAfter = m1 * s.u1 + m2 * s.u2;
  const kineticBefore = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
  const kineticAfter = 0.5 * m1 * s.u1 * s.u1 + 0.5 * m2 * s.u2 * s.u2;
  return {
    collides: s.hits,
    contactTime: s.tc,
    finalVelocityA: s.u1,
    finalVelocityB: s.u2,
    momentumBefore,
    momentumAfter,
    kineticBefore,
    kineticAfter,
    kineticLost: kineticBefore - kineticAfter,
    equation: 'm_A·v_A + m_B·v_B = m_A·v′_A + m_B·v′_B,   v′_B − v′_A = e·(v_A − v_B)',
  };
}

export const summary = collisionSummary;

// What the page plays and plots: a time span, and the state at any time in it, with every value it shows.
// After contact, two seconds or 30% of the time to contact, whichever is longer, so a slow approach still leaves
// the parting on screen; four seconds when the blocks never meet.
export function track(p) {
  const s = collisionSummary(p);
  return {
    horizon: s.collides ? s.contactTime + Math.max(2, 0.3 * s.contactTime) : 4,
    at(t) {
      const st = collisionAt(p, t);
      const kineticA = (p.mass1 * st.v1 ** 2) / 2;
      const kineticB = (p.mass2 * st.v2 ** 2) / 2;
      // The kinetic energy the impact has turned into heat, sound and dents so far.
      return { t, ...st, kineticA, kineticB, lost: s.kineticBefore - kineticA - kineticB };
    },
  };
}

export const graphs = [
  {
    title: 'Position of the facing sides',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'x', unit: 'm' },
    series: [
      { key: 'x1', label: 'A', idea: 'position' },
      { key: 'x2', label: 'B', idea: 'position', dash: true },
    ],
  },
  {
    title: 'Velocity',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'v', unit: 'm/s' },
    series: [
      { key: 'v1', label: 'A', idea: 'velocity' },
      { key: 'v2', label: 'B', idea: 'velocity', dash: true },
    ],
  },
];

// Where the kinetic energy is: in each block, and what the impact took.
export const energy = {
  unit: 'J',
  stores: [
    { key: 'kineticA', label: 'kinetic A', idea: 'kinetic' },
    { key: 'kineticB', label: 'kinetic B', idea: 'kinetic', hatch: true }, // hatched: same idea as A, told apart
    { key: 'lost', label: 'heat, sound', idea: 'heat' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'No friction and no air drag: between crashes each block keeps its speed.',
  'The crash takes no time, and the blocks are solid: they meet face to face and do not spin.',
  'One number, e, says how bouncy the crash is, whatever the speeds.',
  'Everything moves along one straight line.',
];

const MORE = { up: 'goes up', same: 'stays the same', down: 'goes down' };

// ½·μ·(1 − e²)·(v_A − v_B)², worked from the closing speed: a small loss beside a large kinetic energy is not noise.
const lost = (p) => (0.5 * p.mass1 * p.mass2 * (1 - p.restitution ** 2) * (p.velocity1 - p.velocity2) ** 2) / (p.mass1 + p.mass2);

// Prediction questions: what to change, what to watch, and how the physics decides the answer. They wait while the
// blocks never meet, since then nothing about the crash can change.
export const lesson = [
  {
    id: 'elastic',
    ask: 'Make the crash perfectly bouncy (e = 1).',
    change: () => ({ restitution: 1 }),
    about: 'The kinetic energy lost in the crash…',
    options: MORE,
    outcome(before, after) {
      // With e under 1 a crash loses some energy, however little beside the kinetic energy, and with e = 1 none. A loss
      // under 1e-9 J prints as 0, and the text could not show it go down.
      const was = fmt(lost(before));
      const answer = collisionSummary(before).collides && was !== '0' && 'down';
      return answer && { answer, explain: `The energy lost went from ${was} J to ${fmt(lost(after))} J. With e = 1 the blocks spring apart just as fast as they came together, so no kinetic energy turns into heat, sound or dents.` };
    },
  },
  {
    id: 'sticky',
    ask: 'Make them stick together (e = 0).',
    change: () => ({ restitution: 0 }),
    about: 'The total momentum after the crash…',
    options: MORE,
    outcome(before, after) {
      const a = collisionSummary(before);
      const b = collisionSummary(after);
      const scale = before.mass1 * Math.abs(before.velocity1) + before.mass2 * Math.abs(before.velocity2);
      const answer = a.collides && trend(a.momentumAfter, b.momentumAfter, { scale });
      const [stuck, bounced] = [fmt(lost(after)), fmt(lost(before))];
      const push = 'block pushes the other just as hard as it is pushed back, so the total momentum cannot change.';
      // Under 1e-9 J a loss prints as 0, which is not true of a bounce with e under 1.
      const same = Number(stuck) === Number(bounced) || (bounced === '0' && before.restitution < 1);
      const why = same ? `Each ${push}` : `Sticking loses more kinetic energy (${stuck} J instead of ${bounced} J), but each ${push}`;
      return answer && { answer, explain: `It is ${fmt(a.momentumAfter, scale)} kg·m/s after the crash both times, just as before it. ${why}` };
    },
  },
  {
    id: 'heavierB',
    ask: 'Make block B ten times as heavy.',
    change: (p) => ({ mass2: 10 * p.mass2 }),
    about: 'After the crash, block A…',
    options: { up: 'moves right', same: 'stops dead', down: 'moves left' },
    outcome(before, after) {
      const a = collisionSummary(before);
      const b = collisionSummary(after);
      const scale = Math.abs(before.velocity1) + Math.abs(before.velocity2);
      const answer = a.collides && trend(0, b.finalVelocityA, { scale });
      // The push on A is always to the left; it is "back" only when A was moving right into B.
      const push = before.velocity1 > 0 ? 'pushes back on A, towards the left' : 'pushes A along towards the left';
      const [was, now] = [fmt(a.finalVelocityA, scale), fmt(b.finalVelocityA, scale)];
      const moves =
        Number(was) === Number(now)
          ? `A moves off at about ${now} m/s either way, with B at ${fmt(before.mass2)} kg or at ${fmt(after.mass2)} kg (+ is to the right).`
          : `A moved off at ${was} m/s with B at ${fmt(before.mass2)} kg, and moves off at ${now} m/s with B at ${fmt(after.mass2)} kg (+ is to the right).`;
      return answer && { answer, explain: `${moves} The heavier B is, the less its own velocity changes, so the harder it ${push}.` };
    },
  },
];
