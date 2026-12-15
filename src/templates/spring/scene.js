// A block on a spring as a textbook draws it: a wall, the spring, the block on a smooth floor, the rest
// position x = 0 and where it was let go. Lifted, the wall stands up as a slab and the spring becomes a helix.
import { formatNumber as fmt } from '../../core/format.js';
import { MIN_SWING, seenCrossing, swingRatio, swingsBack } from './physics.js';

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>m</mi><mfrac><mrow><msup><mi>d</mi><mn>2</mn></msup><mi>x</mi></mrow><mrow><mi>d</mi><msup><mi>t</mi><mn>2</mn></msup></mrow></mfrac><mo>+</mo><mi>c</mi><mfrac><mrow><mi>d</mi><mi>x</mi></mrow><mrow><mi>d</mi><mi>t</mi></mrow></mfrac><mo>+</mo><mi>k</mi><mi>x</mi><mo>=</mo><mn>0</mn></mtd></mtr>
<mtr><mtd><msub><mi>ω</mi><mn>0</mn></msub><mo>=</mo><msqrt><mfrac><mi>k</mi><mi>m</mi></mfrac></msqrt><mo>,</mo><mspace width="1em"/><mi>ζ</mi><mo>=</mo><mfrac><mi>c</mi><mrow><mn>2</mn><msqrt><mrow><mi>k</mi><mi>m</mi></mrow></msqrt></mrow></mfrac></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['m', 'mass of the block', 'kg'],
    ['x', 'how far the block is from where it rests (+ is to the right)', 'm'],
    ['dx/dt', 'its velocity: how fast x changes', 'm/s'],
    ['d²x/dt²', 'its acceleration: how fast its velocity changes', 'm/s²'],
    ['t', 'time', 's'],
    ['c', 'damping: how hard the damper pushes back for each m/s of speed', 'N·s/m'],
    ['k', 'spring constant: how hard the spring pulls for each metre of stretch', 'N/m'],
    ['ω_0', 'natural angular frequency: how fast it would swing with no damping', 'rad/s'],
    ['ζ', 'damping ratio: under 1 it swings back and forth, 1 or more it does not', ''],
  ],
  example(p, s) {
    return [
      `A ${fmt(p.mass)} kg block on a spring with k = ${fmt(p.stiffness)} N/m and damping c = ${fmt(p.damping)} N·s/m is pulled ${fmt(p.displacement)} m and let go. How long does each swing take?`,
      `ω_0 = √(k/m) = ${fmt(s.naturalFrequency)} rad/s and ζ = c / (2√(k·m)) = ${fmt(s.dampingRatio)}, under 1, so it swings.`,
      `Damped period: 2π / (ω_0·√(1 − ζ²)) = ${fmt(s.period)} s.`,
      `Each time it turns back, it is e^(−πζ/√(1 − ζ²)) = ${fmt(100 * swingRatio(p))}% as far from x = 0 as the time before, on the other side.`,
    ];
  },
  mistakes: [
    'Thinking a bigger pull makes each swing quicker or slower: the period does not depend on how far it starts.',
    'Mixing up k and c: k is how stiff the spring is (N per metre of stretch); c is how hard the damper pushes back (N per m/s of speed).',
  ],
};

const atRest = (p) => p.displacement === 0 && p.velocity === 0;

export function describe(p, s) {
  const setup = `Side view of a ${fmt(p.mass)} kg block on a spring (k = ${fmt(p.stiffness)} N/m) fixed to a wall, with damping c = ${fmt(p.damping)} N·s/m.`;
  if (atRest(p)) return `${setup} It starts at rest at x = 0, the rest position, so it stays there.`;
  const period = swingsBack(p) ? `, with a period of ${fmt(s.period)} s` : '';
  return `${setup} It starts at x = ${fmt(p.displacement)} m (x = 0 is the rest position), moving at ${fmt(p.velocity)} m/s, and the motion is ${s.regime}${period}. Arrows show its velocity, the spring's force (kx) and the damper's (cv).`;
}

// "ζ = 0.9 is under 1", or "ζ is just under 1" when ζ is not 1 but prints as 1.
const zetaIs = (zeta, side) => (fmt(zeta) === '1' ? `ζ is just ${side} 1` : `ζ = ${fmt(zeta)} is ${side} 1`);

export function notes(p, s, { track }) {
  if (atRest(p)) return ['Starting at rest at x = 0, it has no energy and stays put.'];
  const start = fmt(track.at(0).whole);
  if (s.regime === 'undamped') return [`ζ = 0: with no damping it swings for ever, once every ${fmt(s.period)} s.`, `Its ${start} J only swaps between spring and block.`];
  // From critical damping up there is no back-and-forth, but a block started towards x = 0 fast enough still passes it once.
  const cross = seenCrossing(p);
  const then = cross?.turns ? 'before it settles' : 'and the run ends before it turns back';
  const passes = cross === null ? '' : ` Started towards x = 0 this fast, it still passes x = 0 once, at t = ${fmt(cross.cross)} s, ${then}.`;
  const regime =
    s.regime === 'underdamped'
      ? underdamped(p, s.dampingRatio)
      : s.regime === 'overdamped'
        ? `${zetaIs(s.dampingRatio, 'over')}: overdamped, so it does not swing back and forth.${cross === null ? ' It creeps back to x = 0.' : passes}`
        : `ζ = 1: critically damped, the quickest return that does not swing back and forth.${passes}`;
  return [regime, `It starts with ${start} J; the damper turns it into heat, and the total stays ${start} J.`];
}

// Under 1 it swings back and forth, but the run may not show it. Close to 1 each swing back is too small to see: then
// only a fast start towards x = 0 carries it visibly past x = 0, once. Further from 1 the run can end first.
function underdamped(p, zeta) {
  const ratio = swingRatio(p);
  if (swingsBack(p)) return `${zetaIs(zeta, 'under')}, so it overshoots and rings down: underdamped.`;
  if (ratio >= MIN_SWING) return `${zetaIs(zeta, 'under')}, so it swings back and forth, but the run ends before it turns back on the other side of x = 0.`;
  const share = 100 * ratio < 1e-3 ? 'less than 0.001%' : `only ${fmt(100 * ratio)}%`;
  const cross = seenCrossing(p);
  const seen =
    cross !== null
      ? ` Started towards x = 0 this fast, it passes x = 0 at t = ${fmt(cross.cross)} s, ${cross.turns ? 'then turns and seems to creep back to x = 0' : 'and the run ends before it turns back'}.`
      : ' It seems to creep back to x = 0 without swinging.';
  return `${zetaIs(zeta, 'under')}, so in theory it swings back and forth, but each time it turns back it is ${share} as far from x = 0 as the time before, too little to see.${seen}`;
}

export function build(kit, p, { track, horizon }) {
  // Scene units: the block is 1 wide; the motion is scaled to reach 1.6 either side of x = 0.
  let reach = 0.05;
  let vmax = 1e-9;
  let fmax = 1e-9;
  for (let i = 0; i <= 240; i++) {
    const st = track.at((horizon * i) / 240);
    reach = Math.max(reach, Math.abs(st.x));
    vmax = Math.max(vmax, Math.abs(st.v));
    fmax = Math.max(fmax, Math.abs(st.springForce), Math.abs(st.dampingForce));
  }
  const k = 1.6 / reach;
  const w = 1;
  const wall = -3.4;
  const right = 2.7;
  const fig = kit.figure({ mode: 'fold', bounds: [wall - 0.4, -0.34, right, 1.95], foldAt: 0, depth: 0.75, metresPerUnit: 1 / k, seed: 'spring' });

  // The printed diagram: floor, wall, the rest line and where the block was let go.
  fig.paper.surface([wall, 0], [right - 0.1, 0], { side: -1 });
  fig.paper.surface([wall, 0], [wall, 1.55], { side: 1 });
  fig.paper.dashed([0, -0.12], [0, 1.4]);
  fig.paper.label('x = 0', [0, 1.4], { side: 'n', gap: 3, tone: 'pencil', small: true });
  const x0 = p.displacement * k;
  if (Math.abs(x0) > 0.04) {
    const [a, b] = [x0 - w / 2, x0 + w / 2];
    for (const [u, v] of [[[a, 0], [a, w]], [[a, w], [b, w]], [[b, w], [b, 0]]]) fig.paper.dashed(u, v);
    fig.paper.dim([0, 1.62], [x0, 1.62], `x_0 = ${fmt(p.displacement)} m`, { label: { side: 'n', gap: 4 } });
  }

  // The wall as a slab, only in 3D.
  fig.post({ at: [wall - 0.18, 0, -0.75], size: [0.18, 1.55, 1.5] });

  const coil = fig.coil({ y: 0.74, radius: 0.13, turns: 9 });
  const shadow = fig.footprint({ half: [w / 2, 0.42] });
  const block = fig.block({ w, h: w, d: 0.84 });
  fig.label(block.group, [0, 0], `${fmt(p.mass)} kg`, { side: 'c', stage: 2 });
  const vScale = 1.15 / vmax;
  const fScale = 1.05 / fmax;
  const v = fig.arrow({ idea: 'velocity', label: 'v' });
  const fs = fig.arrow({ idea: 'force', label: 'kx', from: w / 2 });
  const fd = fig.arrow({ idea: 'force', label: 'cv', from: w / 2 });
  const start = Math.max(track.at(0).total, 1e-12);

  return {
    update(st) {
      const x = st.x * k;
      block.at(x, w / 2);
      coil.span(wall, x - w / 2);
      shadow.at(x, 0);
      v.set(x, w + 0.16, st.v * vScale, 0);
      fs.set(x, 0.44, st.springForce * fScale, 0);
      fd.set(x, 0.2, st.dampingForce * fScale, 0);
      block.wash('kinetic', (0.8 * st.kinetic) / start);
    },
  };
}
