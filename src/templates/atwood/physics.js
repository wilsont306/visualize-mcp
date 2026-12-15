// An Atwood machine, closed form, SI units. Block A (mass1) hangs on the left and B (mass2) on the right of a light
// string over a pulley that is a solid disc (mass M, I = ½·M·R²), with no slip on the pulley and no friction at its
// axle. The heavier block starts at rest startHeight above the floor and the lighter one rests on the floor; the run
// ends when the heavier one reaches the floor. Equal masses balance, and nothing moves.
import { GRAVITY } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { trend } from '../../core/lesson.js';

export const spec = {
  title: 'Atwood machine',
  topic: 'two masses hanging on one string over a pulley, the heavier let go from a height and the lighter starting on the floor (Atwood machine, a lift and its counterweight, the string tension on each side, how a heavy pulley slows it); a light, unstretchable string over a solid-disc pulley that turns without slipping on a frictionless axle, and the run ends as the falling block lands.',
  params: {
    mass1: { label: 'Mass A', unit: 'kg', def: 2, min: 0.1, max: 100, step: 0.1 },
    mass2: { label: 'Mass B', unit: 'kg', def: 1, min: 0.1, max: 100, step: 0.1 },
    pulleyMass: { label: 'Pulley mass (solid disc)', unit: 'kg', def: 3, min: 0, max: 20, step: 0.1 },
    startHeight: { label: 'Drop height (heavier block)', unit: 'm', def: 1, min: 0.1, max: 10, step: 0.05 },
    gravity: GRAVITY,
  },
  results: {
    falls: { label: 'Falling block', unit: '' },
    acceleration: { label: 'Acceleration of each block', unit: 'm/s²' },
    tensionA: { label: 'String tension at A', unit: 'N' },
    tensionB: { label: 'String tension at B', unit: 'N' },
    hitTime: { label: 'Time to hit the floor', unit: 's', none: 'never (balanced)' },
    hitSpeed: { label: 'Speed at impact', unit: 'm/s', none: 'never (balanced)' },
    kineticA: { label: 'Kinetic energy of A at impact', unit: 'J', none: 'no impact (balanced)' },
    kineticB: { label: 'Kinetic energy of B at impact', unit: 'J', none: 'no impact (balanced)' },
    pulleySpin: { label: 'Pulley spin energy at impact', unit: 'J', none: 'no impact (balanced)' },
  },
  live: {
    speed: { label: 'Speed of the blocks', unit: 'm/s' },
    heightA: { label: 'Height of A', unit: 'm' },
    heightB: { label: 'Height of B', unit: 'm' },
  },
};

// Every combination in range is a working machine (equal masses just balance), so nothing beyond the ranges is refused.
export function refuse() {
  return null;
}

// What drives the machine and what it has to move. The weight difference (drive, N) accelerates both blocks and
// the pulley, whose spin adds I/R² = M/2 (pulleyShare, kg) to the mass being sped up (inertia, kg). a is A's
// acceleration, down positive, so B's, up positive; percentOfG is |a| as a percentage of g. spinPull is how much
// harder the string pulls on the falling side than the rising one: the net force on the pulley's rim, (M/2)·|a|.
// Masses closer than rounding noise balance.
export function atwoodBasics({ mass1: m1, mass2: m2, pulleyMass: M, startHeight: h, gravity: g }) {
  const balanced = Math.abs(m1 - m2) <= 1e-9 * (m1 + m2);
  const inertia = m1 + m2 + M / 2;
  const a = balanced ? 0 : ((m1 - m2) * g) / inertia;
  return {
    balanced,
    faller: balanced ? null : a > 0 ? 'A' : 'B',
    drive: balanced ? 0 : Math.abs(m1 - m2) * g,
    inertia,
    pulleyShare: M / 2,
    a,
    percentOfG: (100 * Math.abs(a)) / g,
    spinPull: (M / 2) * Math.abs(a),
    hitTime: balanced ? null : Math.sqrt((2 * h) / Math.abs(a)),
  };
}

// The state t seconds after release, held at the start before it and at the impact after it. Heights are of each
// block's bottom face above the floor; velocities and accelerations are + up. travel is how far A has gone down
// (and B up), which is also how far the string has run over the pulley.
export function atwoodAt(p, t) {
  const { a, hitTime, drive } = atwoodBasics(p);
  const s = Math.min(Math.max(t, 0), hitTime ?? 0);
  const travel = 0.5 * a * s * s;
  const v = a * s; // A's velocity, down positive
  const speed = Math.abs(v);
  const aStartsUp = a >= 0; // the heavier block starts at the drop height; A does when they balance
  const kineticA = 0.5 * p.mass1 * speed * speed;
  const kineticB = 0.5 * p.mass2 * speed * speed;
  // ½·I·ω² with I = ½·M·R² and ω = v/R: a quarter of M·v², whatever the pulley's radius.
  const spin = 0.25 * p.pulleyMass * speed * speed;
  // Measured from where the blocks end: what the fall can still release, the weight difference times the drop left.
  const potential = drive * (p.startHeight - Math.abs(travel));
  return {
    heightA: (aStartsUp ? p.startHeight : 0) - travel,
    heightB: (aStartsUp ? 0 : p.startHeight) + travel,
    vA: -v,
    vB: v,
    speed,
    travel,
    kineticA,
    kineticB,
    blocks: kineticA + kineticB,
    spin,
    potential,
    total: potential + kineticA + kineticB + spin,
    tensionA: p.mass1 * (p.gravity - a),
    tensionB: p.mass2 * (p.gravity + a),
    weightA: p.mass1 * p.gravity,
    weightB: p.mass2 * p.gravity,
    accA: -a,
    accB: a,
  };
}

export function atwoodSummary(p) {
  const { faller, a, hitTime } = atwoodBasics(p);
  const start = atwoodAt(p, 0);
  const impact = faller ? atwoodAt(p, hitTime) : null;
  return {
    falls: faller === 'A' ? 'A (left)' : faller === 'B' ? 'B (right)' : 'neither (balanced)',
    acceleration: Math.abs(a),
    tensionA: start.tensionA,
    tensionB: start.tensionB,
    hitTime,
    hitSpeed: impact ? impact.speed : null,
    kineticA: impact ? impact.kineticA : null,
    kineticB: impact ? impact.kineticB : null,
    pulleySpin: impact ? impact.spin : null,
    equation: 'a = (m_A − m_B)·g / (m_A + m_B + M/2),   T_A = m_A·(g − a),   T_B = m_B·(g + a),   t = √(2h/|a|)',
  };
}

export const summary = atwoodSummary;

// What the page plays and plots: from release until the falling block reaches the floor, or two seconds of
// stillness when the blocks balance.
export function track(p) {
  const { hitTime } = atwoodBasics(p);
  return {
    horizon: hitTime ?? 2,
    at: (t) => ({ t, ...atwoodAt(p, t) }),
  };
}

export const graphs = [
  {
    title: 'Height above the floor',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'y', unit: 'm' },
    series: [
      { key: 'heightA', label: 'A', idea: 'position' },
      { key: 'heightB', label: 'B', idea: 'position', dash: true },
    ],
  },
  {
    title: 'Energy against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'E', unit: 'J' },
    series: [
      { key: 'potential', label: 'potential', idea: 'potential' },
      { key: 'blocks', label: 'kinetic A + B', idea: 'kinetic' },
      { key: 'spin', label: 'pulley spin', idea: 'kinetic', dash: true },
      { key: 'total', label: 'total', idea: 'total' },
    ],
  },
];

// The bar runs in the machine's order, A, the pulley, B. Turning is hatched, so the pulley's share stands apart
// from the two blocks' moving energy, which lie either side of it.
export const energy = {
  unit: 'J',
  stores: [
    { key: 'potential', label: 'potential', idea: 'potential' },
    { key: 'kineticA', label: 'kinetic A', idea: 'kinetic' },
    { key: 'spin', label: 'pulley spin', idea: 'kinetic', hatch: true },
    { key: 'kineticB', label: 'kinetic B', idea: 'kinetic' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'The string has no mass, does not stretch and does not slip on the pulley.',
  'The pulley is a solid disc that turns with no friction at its axle.',
  'No air drag.',
  'The run ends as the falling block reaches the floor; the bump is left out.',
];

const MORE = { up: 'goes up', same: 'stays the same', down: 'goes down' };

// Prediction questions: what to change, what to watch, and how the physics decides the answer. The pulley question
// waits while the blocks balance, since then nothing falls.
export const lesson = [
  {
    id: 'pulley',
    ask: 'Use a pulley twice as heavy.',
    change: (p) => ({ pulleyMass: 2 * p.pulleyMass }),
    about: 'The time until the falling block hits the floor…',
    options: { up: 'gets longer', same: 'stays the same', down: 'gets shorter' },
    outcome(before, after) {
      const a = atwoodBasics(before);
      const b = atwoodBasics(after);
      // An acceleration under 1e-9 m/s² prints as 0, which the sentence would give as the change.
      if (fmt(Math.abs(a.a)) === '0' || fmt(Math.abs(b.a)) === '0') return null;
      const answer = trend(a.hitTime, b.hitTime);
      return answer && { answer, explain: `The fall took ${fmt(a.hitTime)} s and now takes ${fmt(b.hitTime)} s. A heavier pulley is harder to set spinning, so the same weight difference speeds everything up more slowly: the acceleration went from ${fmt(Math.abs(a.a))} m/s² to ${fmt(Math.abs(b.a))} m/s².` };
    },
  },
  {
    id: 'both',
    ask: 'Make both blocks twice as heavy.',
    change: (p) => ({ mass1: 2 * p.mass1, mass2: 2 * p.mass2 }),
    about: 'How fast the blocks speed up (their acceleration)…',
    options: MORE,
    outcome(before, after) {
      const [x, y] = [atwoodBasics(before), atwoodBasics(after)];
      // Off the slider's steps the two doubled masses round apart, which can upset a small weight difference.
      if (Math.abs(y.drive - 2 * x.drive) > 0.02 * x.drive) return null;
      const a = Math.abs(x.a);
      const b = Math.abs(y.a);
      const answer = trend(a, b);
      // The answer must hold for the doubling asked, not only for the masses rounded to the sliders' steps.
      if (!answer || trend(a, Math.abs(atwoodBasics({ ...before, mass1: 2 * before.mass1, mass2: 2 * before.mass2 }).a)) !== answer) return null;
      // Played as the sliders' steps, each mass can be a little off twice as heavy: then the text names the factors.
      const [ka, kb, kd] = [after.mass1 / before.mass1, after.mass2 / before.mass2, y.drive / x.drive].map(fmt);
      const doubled = ka === '2' && kb === '2';
      const blocks = doubled ? 'Doubling both blocks' : `Making A ${ka} times and B ${kb} times as heavy`;
      // The acceleration stays the same only when everything it speeds up grows as the drive does, by kd.
      const grows = (what) => (doubled && kd === '2' ? `doubles ${what}` : `makes ${what} ${kd} times as big`);
      const explain =
        a === 0
          ? `The acceleration stays 0 m/s²: equal weights ${doubled ? 'doubled' : `made ${ka} times as heavy`} are still equal, so nothing drives the machine and the blocks stay at rest.`
          : answer === 'same'
            ? `The acceleration stays ${fmt(a)} m/s². ${blocks} ${grows('the weight difference that drives the machine')} and ${grows('everything it has to speed up')}, so the two cancel.`
            : `The acceleration went from ${fmt(a)} m/s² to ${fmt(b)} m/s². ${blocks} ${grows('the weight difference that drives the machine')}, but not the pulley it also has to spin, so the pulley holds it back less.`;
      return { answer, explain };
    },
  },
  {
    id: 'heavyA',
    ask: 'Make block A ten times as heavy.',
    change: (p) => ({ mass1: 10 * p.mass1 }),
    about: 'The pull of the string on block B…',
    options: MORE,
    outcome(before, after) {
      const a = atwoodAt(before, 0);
      const b = atwoodAt(after, 0);
      const answer = trend(a.tensionB, b.tensionB);
      if (!answer) return null;
      const pull = `The string's pull on B went from ${fmt(a.tensionB)} N to ${fmt(b.tensionB)} N`;
      // Ten times A can still be lighter than B, or weigh just as much.
      const faller = atwoodBasics(after).faller;
      if (faller === 'B') {
        const share = fmt(b.tensionB) === fmt(b.weightB) ? 'nearly all' : 'more';
        return { answer, explain: `${pull}. B still outweighs A, so B still falls, but A now holds it back more: B speeds up at only ${fmt(-b.accB)} m/s² instead of ${fmt(-a.accB)} m/s², so the string holds up ${share} of B's ${fmt(b.weightB)} N weight.` };
      }
      if (!faller) return { answer, explain: `${pull}, B's whole weight. A now weighs as much as B, so the blocks balance and stay at rest, and the string holds each up with exactly its weight.` };
      const under = fmt(b.tensionB) === fmt(b.weightA) ? "the same to 4 figures as A's new weight, as A is only just the heavier" : `still under A's new weight of ${fmt(b.weightA)} N`;
      return { answer, explain: `${pull}, ${under}. The string pulls B only as hard as it takes to lift B at the machine's acceleration (now ${fmt(b.accB)} m/s²), and that can never reach g, so the pull stays under twice B's weight, ${fmt(2 * b.weightB)} N.` };
    },
  },
];
