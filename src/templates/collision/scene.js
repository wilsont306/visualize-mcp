// Two blocks on a straight track, side on: where they start, where they meet, and their velocities. Lifted, the
// blocks stand up on the track with the printed diagram flat beneath them.
import { formatNumber as fmt, round } from '../../core/format.js';

const sub = (base, s) => `<msub><mi>${base}</mi><mi>${s}</mi></msub>`;
const after = (s) => `<msubsup><mi>v</mi><mi>${s}</mi><mo>′</mo></msubsup>`;

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd>${sub('m', 'A')}${sub('v', 'A')}<mo>+</mo>${sub('m', 'B')}${sub('v', 'B')}<mo>=</mo>${sub('m', 'A')}${after('A')}<mo>+</mo>${sub('m', 'B')}${after('B')}</mtd></mtr>
<mtr><mtd>${after('B')}<mo>−</mo>${after('A')}<mo>=</mo><mi>e</mi><mrow><mo>(</mo>${sub('v', 'A')}<mo>−</mo>${sub('v', 'B')}<mo>)</mo></mrow></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['m_A', 'mass of block A', 'kg'],
    ['m_B', 'mass of block B', 'kg'],
    ['v_A', "A's velocity before the crash (+ is to the right)", 'm/s'],
    ['v_B', "B's velocity before the crash", 'm/s'],
    ['v′_A', "A's velocity after the crash", 'm/s'],
    ['v′_B', "B's velocity after the crash", 'm/s'],
    ['e', 'restitution: how much of the closing speed comes back as parting speed (1 bouncy, 0 sticky)', ''],
  ],
  example(p, s) {
    return [
      `Block A (${fmt(p.mass1)} kg) moves at ${fmt(p.velocity1)} m/s towards block B (${fmt(p.mass2)} kg), which moves at ${fmt(p.velocity2)} m/s, and e = ${fmt(p.restitution)}. How fast does each move after the crash?`,
      `Momentum before: m_A·v_A + m_B·v_B = ${fmt(s.momentumBefore)} kg·m/s, and the crash cannot change it.`,
      `They part at e·(v_A − v_B) = ${fmt(p.restitution)} × ${fmt(p.velocity1 - p.velocity2)} = ${fmt(s.finalVelocityB - s.finalVelocityA)} m/s.`,
      `So v′_A = ${fmt(s.finalVelocityA)} m/s and v′_B = ${fmt(s.finalVelocityB)} m/s, and ${fmt(s.kineticLost)} J of the ${fmt(s.kineticBefore)} J of kinetic energy is lost.`,
    ];
  },
  mistakes: [
    'Dropping the minus sign of a block moving left: velocity and momentum have a direction.',
    'Thinking kinetic energy is always kept: only momentum is; unless e = 1, some goes into heat, sound and dents.',
  ],
};

export function describe(p, s) {
  const meet = s.collides
    ? `They meet after ${fmt(s.contactTime)} s and move off at ${fmt(s.finalVelocityA)} m/s (A) and ${fmt(s.finalVelocityB)} m/s (B).`
    : 'They never meet.';
  return `Side view of block A (${fmt(p.mass1)} kg, ${fmt(p.velocity1)} m/s) and block B (${fmt(p.mass2)} kg, ${fmt(p.velocity2)} m/s) on a smooth straight track, ${fmt(p.gap)} m apart, with restitution e = ${fmt(p.restitution)}; positive velocity is to the right. ${meet} Arrows show each block's velocity.`;
}

export function notes(p, s) {
  if (!s.collides) return [`B's velocity (${fmt(p.velocity2)} m/s) is no less than A's (${fmt(p.velocity1)} m/s), so the gap never shrinks and they never meet.`];
  const lost = s.kineticBefore > 0 ? round((100 * s.kineticLost) / s.kineticBefore, 2) : 0;
  return [
    `Momentum is ${fmt(s.momentumBefore)} kg·m/s before and ${fmt(s.momentumAfter)} kg·m/s after: the impact cannot change it.`,
    p.restitution === 1
      ? 'e = 1: perfectly elastic, no kinetic energy is lost.'
      : `${fmt(s.kineticLost)} J of ${fmt(s.kineticBefore)} J (${fmt(lost)}%) goes into heat, sound and dents${p.restitution === 0 ? '; with e = 0 they stick' : ''}.`,
  ];
}

export function build(kit, p, { track, summary: s, horizon }) {
  // The faces move in straight lines between t = 0, contact and the end, so those three times bound the motion.
  const ends = [0, s.contactTime ?? 0, horizon].map((t) => track.at(t));
  const lo = Math.min(...ends.map((e) => e.x1));
  const hi = Math.max(...ends.map((e) => e.x2));
  const span = Math.max(hi - lo, 0.5);
  const heavy = Math.max(p.mass1, p.mass2);
  const side = (m) => 0.14 * span * Math.max(0.35, Math.cbrt(m / heavy)); // same density: size grows as ∛m
  const a = side(p.mass1);
  const b = side(p.mass2);
  const tall = Math.max(a, b);
  const x0 = lo - a - 0.06 * span;
  const x1 = hi + b + 0.06 * span;
  const fig = kit.figure({ mode: 'fold', bounds: [x0, -0.13 * span, x1, tall + 0.24 * span], foldAt: 0, depth: 0.6 * tall, seed: 'collision' });

  // The printed diagram: the track, both blocks where they start, and where they meet.
  fig.paper.surface([x0 + 0.02 * span, 0], [x1 - 0.02 * span, 0], { side: -1 });
  const start = track.at(0);
  for (const [l, r, h] of [[start.x1 - a, start.x1, a], [start.x2, start.x2 + b, b]]) {
    fig.paper.dashed([l, 0], [l, h]).dashed([l, h], [r, h]).dashed([r, h], [r, 0]);
  }
  if (s.collides) {
    const xc = track.at(s.contactTime).x1;
    fig.paper.line([xc, -0.035 * span], [xc, 0.035 * span], { pen: 'pencil' });
    fig.paper.label(`meet at t = ${fmt(s.contactTime)} s`, [xc, -0.035 * span], { side: 's', gap: 4, tone: 'pencil', small: true });
  }

  // Lifted, the track becomes a channel: a rail either side of the blocks and a buffer at each end.
  const rail = [0.025 * span, 0.06 * tall];
  for (const z of [0.5 * tall, -0.5 * tall - rail[1]]) fig.post({ at: [x0 + 0.02 * span, 0, z], size: [x1 - x0 - 0.04 * span, rail[0], rail[1]] });
  for (const x of [x0 + 0.01 * span, x1 - 0.04 * span]) fig.post({ at: [x, 0, -0.56 * tall], size: [0.03 * span, 0.5 * tall, 1.12 * tall] });

  const shadowA = fig.footprint({ half: [a / 2, 0.3 * a] });
  const shadowB = fig.footprint({ half: [b / 2, 0.3 * b] });
  const A = fig.block({ w: a, h: a, d: 0.9 * a });
  const B = fig.block({ w: b, h: b, d: 0.9 * b });
  fig.label(A.group, [0, 0], 'A', { side: 'c', stage: 2 });
  fig.label(B.group, [0, 0], 'B', { side: 'c', stage: 2 });
  const vmax = Math.max(1e-9, ...ends.flatMap((e) => [Math.abs(e.v1), Math.abs(e.v2)]));
  const vScale = (0.2 * span) / vmax;
  const vA = fig.arrow({ idea: 'velocity', label: 'v_A', place: 'over' });
  const vB = fig.arrow({ idea: 'velocity', label: 'v_B', place: 'over' });
  const before = Math.max(s.kineticBefore, 1e-12);

  return {
    update(st) {
      A.at(st.x1 - a / 2, a / 2).wash('kinetic', (0.8 * st.kineticA) / before);
      B.at(st.x2 + b / 2, b / 2).wash('kinetic', (0.8 * st.kineticB) / before);
      shadowA.at(st.x1 - a / 2, 0);
      shadowB.at(st.x2 + b / 2, 0);
      vA.set(st.x1 - a / 2, a + 0.07 * span, st.v1 * vScale, 0);
      vB.set(st.x2 + b / 2, b + 0.07 * span, st.v2 * vScale, 0);
    },
  };
}
