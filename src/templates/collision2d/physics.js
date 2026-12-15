// Two balls colliding off-centre in a plane (a glancing collision), closed form. SI units, seen from above: x to the
// right, y up the page. B starts at rest at the origin. A moves along x towards it on a line b above B's centre,
// b = impactParameter·(rA + rB). The balls are smooth (no friction between them, so no spin) and nothing else acts
// in the plane, so the impact is one push J along the line of centres and the velocity parts across it do not change.
import { deg } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { trend } from '../../core/lesson.js';

const HEAVY_RADIUS = 0.1; // m, the heavier ball's radius
const MIN_SPEED = 0.01; // m/s: slower, A takes minutes to reach B, and a denormal speed makes the run endless

export const spec = {
  title: 'Glancing collision in two dimensions',
  topic: 'two balls or pucks hitting off-centre on a flat surface (pool or snooker shots, air-hockey pucks, curling stones, glancing collisions, scattering angles, momentum in two directions, the 90° rule for equal masses in an elastic collision).',
  rules: "collision2d is also rejected when velocity1 is within 0.01 m/s of 0, since A would take too long to reach B; a negative velocity1 sends A in from the right. The balls are smooth (no friction between them, no spin), so the impact pushes only along the line of centres. B (mass2) starts at rest. impactParameter is how far A's line passes from B's centre as a share of the two radii added: 0 is head-on, 1 a graze.",
  params: {
    mass1: { label: 'Mass A', unit: 'kg', def: 2, min: 0.1, max: 100, step: 0.1 },
    mass2: { label: 'Mass B', unit: 'kg', def: 1, min: 0.1, max: 100, step: 0.1 },
    velocity1: { label: 'Velocity A (+ is right)', unit: 'm/s', def: 3, min: -20, max: 20, step: 0.1 },
    restitution: { label: 'Restitution e', unit: '', def: 0.8, min: 0, max: 1, step: 0.01 },
    impactParameter: { label: 'Impact parameter b/(rA + rB)', unit: '', def: 0.5, min: 0, max: 1, step: 0.01 },
  },
  results: {
    speedA: { label: 'Speed of A after', unit: 'm/s' },
    speedB: { label: 'Speed of B after', unit: 'm/s' },
    angleA: { label: 'A turned through θA', unit: 'degrees', none: 'none (A stops)' },
    angleB: { label: 'B leaves at θB', unit: 'degrees', none: 'none (B stays at rest)' },
    angleBetween: { label: 'Angle between their paths', unit: 'degrees', none: 'none (one is at rest)' },
    impulse: { label: 'Impulse along the line of centres', unit: 'N·s' },
    momentumBefore: { label: 'Momentum before, x part', unit: 'kg·m/s' },
    momentumAfterX: { label: 'Momentum after, x part', unit: 'kg·m/s' },
    momentumAfterY: { label: 'Momentum after, y part', unit: 'kg·m/s' },
    kineticBefore: { label: 'Kinetic energy before', unit: 'J' },
    kineticAfter: { label: 'Kinetic energy after', unit: 'J' },
    kineticLost: { label: 'Kinetic energy lost', unit: 'J' },
  },
  live: {
    speedA: { label: 'Speed A', unit: 'm/s' },
    speedB: { label: 'Speed B', unit: 'm/s' },
    momentumX: { label: 'Total momentum, x', unit: 'kg·m/s' },
    momentumY: { label: 'Total momentum, y', unit: 'kg·m/s' },
  },
};

// Returns a message when A is at rest or nearly, so it never reaches B in a watchable run; otherwise null. name as
// in checkParams.
export function refuse(p, name = (key) => key) {
  if (Math.abs(p.velocity1) >= MIN_SPEED) return null;
  return `collision2d: with ${name('velocity1')} at 0 (or within 0.01 m/s of it), A would take too long to reach B. Set ${name('velocity1')} to 0.01 or more (A comes in from the left) or to -0.01 or less (from the right).`;
}

// Balls of one density, so the radius grows as ∛m; one more than 15.6 times lighter stays 0.4 of the heavier's
// radius (a denser ball), so it stays visible. Only the positions and the timing depend on the radii.
export function ballRadii({ mass1, mass2 }) {
  const heavy = Math.max(mass1, mass2);
  const radius = (m) => HEAVY_RADIUS * Math.max(0.4, Math.cbrt(m / heavy));
  return { rA: radius(mass1), rB: radius(mass2) };
}

// Everything about the impact. s is the way A moves (+1 right, −1 left); the left-moving case is the right-moving
// one mirrored. n is the unit vector from A's centre to B's at contact, and A's centre is then at contactA.
// A starts 2.5·(rA + rB) before the contact, and the run lasts twice as long as the approach.
export function collision2dSetup(p) {
  const { mass1: m1, mass2: m2, velocity1: v1, restitution: e, impactParameter: k } = p;
  const s = Math.sign(v1);
  const U = Math.abs(v1);
  const { rA, rB } = ballRadii(p);
  const R = rA + rB;
  const cos = Math.sqrt(1 - k * k);
  const n = [s * cos, -k];
  const J = ((1 + e) * m1 * m2 * U * cos) / (m1 + m2); // U·cos φ is how fast they close along n
  const contactA = [-s * R * cos, k * R];
  const contactTime = (2.5 * R) / U;
  return {
    s,
    U,
    rA,
    rB,
    R,
    b: k * R,
    n,
    J,
    vA: [v1 - (J / m1) * n[0], -(J / m1) * n[1]],
    vB: [(J / m2) * n[0], (J / m2) * n[1]],
    startA: [contactA[0] - s * 2.5 * R, contactA[1]],
    contactA,
    contactTime,
    horizon: 2 * contactTime,
    // In a glancing impact v_A′·v_B′ has the sign of m_A − e·m_B, so the paths part at exactly 90° when m_A = e·m_B
    // (0 here; float noise such as 0.07·10 = 0.7000000000000001 still counts), wider (+1) when m_A < e·m_B, else −1.
    spread: Math.abs(m1 - e * m2) <= 1e-9 * (m1 + m2) ? 0 : Math.sign(e * m2 - m1),
  };
}

// Where the balls are and how they move at time t (held at the ends outside 0 to the horizon). B is at rest at the
// origin until contact; then each moves in a straight line from where it was at contact.
export function collision2dAt(p, t) {
  const c = collision2dSetup(p);
  const time = Math.min(Math.max(t, 0), c.horizon);
  const before = time < c.contactTime;
  const since = time - c.contactTime;
  const [vAx, vAy] = before ? [p.velocity1, 0] : c.vA;
  const [vBx, vBy] = before ? [0, 0] : c.vB;
  const xA = before ? c.startA[0] + p.velocity1 * time : c.contactA[0] + vAx * since;
  const yA = before ? c.startA[1] : c.contactA[1] + vAy * since;
  const xB = before ? 0 : vBx * since;
  const yB = before ? 0 : vBy * since;
  const pAx = p.mass1 * vAx;
  const pAy = p.mass1 * vAy;
  const pBx = p.mass2 * vBx;
  const pBy = p.mass2 * vBy;
  return {
    xA,
    yA,
    xB,
    yB,
    vAx,
    vAy,
    vBx,
    vBy,
    speedA: Math.hypot(vAx, vAy),
    speedB: Math.hypot(vBx, vBy),
    pAx,
    pAy,
    pBx,
    pBy,
    momentumX: pAx + pBx,
    momentumY: pAy + pBy,
  };
}

export function collision2dSummary(p) {
  const c = collision2dSetup(p);
  const { mass1: m1, mass2: m2, velocity1: v1 } = p;
  const speedA = Math.hypot(c.vA[0], c.vA[1]);
  const speedB = Math.hypot(c.vB[0], c.vB[1]);
  // Each angle is from A's first direction (s, 0), to the ball's own side: A turns up the page, B down. A ball
  // left at rest has no direction.
  const turn = (v, speed) => (speed > 1e-9 * c.U ? deg(Math.atan2(Math.abs(v[1]), c.s * v[0])) : null);
  const angleA = turn(c.vA, speedA);
  const angleB = turn(c.vB, speedB);
  const kineticBefore = 0.5 * m1 * v1 * v1;
  const kineticAfter = 0.5 * m1 * speedA * speedA + 0.5 * m2 * speedB * speedB;
  return {
    speedA,
    speedB,
    angleA,
    angleB,
    angleBetween: angleA === null || angleB === null ? null : angleA + angleB,
    impulse: c.J,
    momentumBefore: m1 * v1,
    momentumAfterX: m1 * c.vA[0] + m2 * c.vB[0],
    momentumAfterY: m1 * c.vA[1] + m2 * c.vB[1],
    kineticBefore,
    kineticAfter,
    kineticLost: kineticBefore - kineticAfter,
    equation: 'm_A·𝐮 = m_A·𝐯′_A + m_B·𝐯′_B (x and y),   J = (1 + e)·m_A·m_B·u·cos φ / (m_A + m_B) along the line of centres,   sin φ = b / (r_A + r_B)',
  };
}

export const summary = collision2dSummary;

// What the page plays and plots: the approach and as long again after the impact.
export function track(p) {
  const c = collision2dSetup(p);
  const kineticBefore = 0.5 * p.mass1 * p.velocity1 * p.velocity1;
  return {
    horizon: c.horizon,
    at(t) {
      const st = collision2dAt(p, t);
      const kineticA = 0.5 * p.mass1 * (st.vAx * st.vAx + st.vAy * st.vAy);
      const kineticB = 0.5 * p.mass2 * (st.vBx * st.vBx + st.vBy * st.vBy);
      // The kinetic energy the impact has turned into heat and sound so far.
      return { t, ...st, kineticA, kineticB, lost: kineticBefore - kineticA - kineticB };
    },
  };
}

export const graphs = [
  {
    title: 'Momentum along x',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'px', unit: 'kg·m/s' },
    series: [
      { key: 'pAx', label: 'A', idea: 'momentum' },
      { key: 'pBx', label: 'B', idea: 'momentum', dash: true },
    ],
  },
  {
    title: 'Momentum along y',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'py', unit: 'kg·m/s' },
    series: [
      { key: 'pAy', label: 'A', idea: 'momentum' },
      { key: 'pBy', label: 'B', idea: 'momentum', dash: true },
    ],
  },
];

// Where the kinetic energy is: in each ball, and what the impact took.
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
  'The balls are smooth: they push each other only along the line through their centres, so neither starts to spin.',
  'No friction with the table and no air drag: between hits each ball keeps its velocity.',
  'The hit takes no time, and one number, e, says how bouncy it is.',
  'B starts at rest.',
  'The balls slide on the table without rolling. A real pool ball rolls into the hit, and its spin then curves its path forward, away from the path worked out here.',
];

const MORE = { up: 'goes up', same: 'stays the same', down: 'goes down' };
// How fast the balls close in along the line through their centres: u·cos φ.
const closing = (p) => {
  const c = collision2dSetup(p);
  return c.U * Math.abs(c.n[0]);
};

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'elastic',
    ask: 'Make the hit perfectly bouncy (e = 1).',
    change: () => ({ restitution: 1 }),
    about: 'The angle between their paths after the hit…',
    options: { down: 'is less than 90°', same: 'is exactly 90°', up: 'is more than 90°' },
    outcome(before, after) {
      const s = collision2dSummary(after);
      // Head-on the paths lie along one line, and at a graze B is never pushed: no angle between paths to ask about.
      if (before.impactParameter === 0 || s.angleBetween === null) return null;
      const spread = collision2dSetup(after).spread;
      // Within 2% of 90°, but not exactly 90°, is too close to call.
      const answer = spread === 0 ? 'same' : Math.abs(s.angleBetween - 90) < 1.8 ? null : spread > 0 ? 'up' : 'down';
      if (!answer) return null;
      const why = {
        same: `With e = 1, balls of equal mass (${fmt(after.mass1)} kg each) part at exactly 90°: A hands B all its motion along the line through the centres and keeps only the part across it.`,
        down: `A is heavier than B (${fmt(after.mass1)} kg against ${fmt(after.mass2)} kg), so it keeps some of its motion along the line through the centres and follows B round: the paths close up to less than 90°.`,
        up: `A is lighter than B (${fmt(after.mass1)} kg against ${fmt(after.mass2)} kg), so it bounces back along the line through the centres: the paths open out to more than 90°.`,
      }[answer];
      return { answer, explain: `The paths now part at ${fmt(s.angleBetween)}° (A turns through ${fmt(s.angleA)}°, B leaves at ${fmt(s.angleB)}°). ${why}` };
    },
  },
  {
    id: 'sideways',
    ask: 'Hit B further off-centre.',
    change: (p) => ({ impactParameter: p.impactParameter + 0.25 }),
    about: 'The total momentum across the table (its y part) after the hit…',
    options: MORE,
    outcome(before, after) {
      const a = collision2dSummary(before);
      const b = collision2dSummary(after);
      if (a.angleB === null || b.angleB === null) return null;
      const scale = before.mass1 * Math.abs(before.velocity1);
      const answer = trend(a.momentumAfterY, b.momentumAfterY, { scale });
      return answer && { answer, explain: `It is ${fmt(a.momentumAfterY, scale)} kg·m/s both times, just as before the hit, when only A moved, straight along x. Hit further off-centre, B shoots off at a steeper angle (${fmt(b.angleB)}° instead of ${fmt(a.angleB)}°), but B pushes A the other way just as hard, so the y parts still cancel.` };
    },
  },
  {
    id: 'glancing',
    ask: 'Make it a more glancing hit.',
    change: (p) => ({ impactParameter: p.impactParameter + 0.25 }),
    about: 'The kinetic energy lost in the hit…',
    options: MORE,
    outcome(before, after) {
      const a = collision2dSummary(before);
      const b = collision2dSummary(after);
      const answer = trend(a.kineticLost, b.kineticLost, { scale: a.kineticBefore });
      if (!answer) return null;
      if (answer === 'same') return { answer, explain: 'No kinetic energy is lost either way: with e = 1 the hit is perfectly bouncy, however glancing.' };
      const gentler = b.angleB === null ? '. Now A only grazes B, so there is no push and nothing is lost.' : ', so the hit is gentler.';
      return { answer, explain: `The energy lost went from ${fmt(a.kineticLost)} J to ${fmt(b.kineticLost)} J. Only the push along the line through the centres takes energy, and in a more glancing hit the balls close in along that line more slowly (${fmt(closing(after))} m/s instead of ${fmt(closing(before))} m/s)${gentler}` };
    },
  },
];
