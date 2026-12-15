// An Atwood machine as a textbook draws it: a pulley hung from the ceiling, one string over it with block A on the
// left and B on the right, the floor, where each block started (dashed) and the drop height h. Each block carries
// the string's pull T and its weight mg, with its acceleration a beside it. Lifted, the pulley turns on its axle in
// a fork hung from a stand, the blocks are solids, and the printed diagram stays on the page.
import { formatNumber as fmt } from '../../core/format.js';
import { atwoodAt, atwoodBasics } from './physics.js';

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>a</mi><mo>=</mo><mfrac><mrow><mo>(</mo><msub><mi>m</mi><mi>A</mi></msub><mo>−</mo><msub><mi>m</mi><mi>B</mi></msub><mo>)</mo><mspace width="0.17em"/><mi>g</mi></mrow><mrow><msub><mi>m</mi><mi>A</mi></msub><mo>+</mo><msub><mi>m</mi><mi>B</mi></msub><mo>+</mo><mfrac><mi>M</mi><mn>2</mn></mfrac></mrow></mfrac></mtd></mtr>
<mtr><mtd><msub><mi>T</mi><mi>A</mi></msub><mo>=</mo><msub><mi>m</mi><mi>A</mi></msub><mo>(</mo><mi>g</mi><mo>−</mo><mi>a</mi><mo>)</mo><mo>,</mo><mspace width="1em"/><msub><mi>T</mi><mi>B</mi></msub><mo>=</mo><msub><mi>m</mi><mi>B</mi></msub><mo>(</mo><mi>g</mi><mo>+</mo><mi>a</mi><mo>)</mo></mtd></mtr>
</mtable></math>`;

// Scene units: the drop height is 1.
const DISC = 0.34; // the pulley's radius
const ROPE = DISC + 0.03; // the string runs just outside the disc's rim, so it reads over the wheel
const SIDE = 0.36; // the heavier block's side
const AXLE = 1 + SIDE + 0.14 + DISC; // the pulley's centre: the lighter block, risen by 1, stops clear below it
const CEILING = AXLE + DISC + 0.18;
const THICK = 0.1; // the pulley's thickness, lifted
const FORCE = 0.3; // the heavier block's weight, the largest force in the machine; under SIDE, so it fits the block
const ACC = 0.7; // the a arrow, were a to equal g
const SHORTEST = 0.02; // a shorter arrow would be little more than its head, so the figure leaves it out
// Equal forces that land right on SHORTEST (both pulls at exactly 29 to 1) differ in their last bits: keep them together.
const drawn = (len) => len >= SHORTEST * (1 - 1e-9);
const CLEAR = 0.02; // how far above the floor a low block's weight arrow and a arrow stop

const other = (block) => (block === 'A' ? 'B' : 'A');
const qty = (v, unit) => `${fmt(v)}\u00a0${unit}`; // a number and its unit, never split across lines
const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

// The arrows' lengths in scene units, the same all through the run: one scale for every force and one for a.
function arrowLengths(p) {
  const st = atwoodAt(p, 0);
  const fScale = FORCE / Math.max(st.weightA, st.weightB, st.tensionA, st.tensionB);
  const aScale = ACC / p.gravity;
  return {
    fScale,
    aScale,
    weightA: st.weightA * fScale,
    weightB: st.weightB * fScale,
    tensionA: st.tensionA * fScale,
    tensionB: st.tensionB * fScale,
    acc: Math.abs(st.accA) * aScale,
  };
}

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['a', "A's acceleration downwards (B's upwards); negative when B is the heavier", 'm/s²'],
    ['m_A', 'mass of block A, on the left', 'kg'],
    ['m_B', 'mass of block B, on the right', 'kg'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
    ['M', 'mass of the pulley, a solid disc', 'kg'],
    ['T_A', "the string's pull on block A", 'N'],
    ['T_B', "the string's pull on block B", 'N'],
    ['h', 'drop height of the heavier block', 'm'],
    ['t', 'time for it to reach the floor', 's'],
  ],
  example(p, s) {
    return [
      `Block A (${fmt(p.mass1)} kg) and block B (${fmt(p.mass2)} kg) hang either side of a ${fmt(p.pulleyMass)} kg pulley. The heavier one is let go ${fmt(p.startHeight)} m above the floor, where g = ${fmt(p.gravity)} m/s². How fast do they speed up, and how hard does the string pull?`,
      `a = (m_A − m_B)·g / (m_A + m_B + M/2) = ${fmt(s.acceleration)} m/s².`,
      `T_A = m_A·(g − a) = ${fmt(s.tensionA)} N and T_B = m_B·(g + a) = ${fmt(s.tensionB)} N: the string pulls harder on the falling side, and the difference turns the pulley.`,
      `It reaches the floor after t = √(2h/|a|) = ${fmt(s.hitTime)} s.`,
    ];
  },
  mistakes: [
    'Thinking the string pulls each block with that block\'s weight: then neither block would speed up.',
    'Forgetting the pulley: a heavy pulley has to be set spinning too, which adds M/2 to the mass being sped up.',
  ],
};

export function describe(p, s) {
  const { faller } = atwoodBasics(p);
  const pulley = p.pulleyMass > 0 ? `a ${qty(p.pulleyMass, 'kg')} pulley (a solid disc)` : 'a light pulley';
  const machine = `Side view of an Atwood machine: block A (${qty(p.mass1, 'kg')}) on the left and block B (${qty(p.mass2, 'kg')}) on the right hang from one string over ${pulley}.`;
  if (!faller) {
    return `${machine} A is held ${qty(p.startHeight, 'm')} above the floor and B rests on it. They weigh the same, so let go they stay at rest: the string pulls each up with ${qty(s.tensionA, 'N')}, its weight. Arrows show each block's weight (mg) and the string's pull (T).`;
  }
  const riser = other(faller);
  const len = arrowLengths(p);
  const names = [["A's weight", len.weightA], ["B's weight", len.weightB], ["the string's pull on A", len.tensionA], ["the string's pull on B", len.tensionB], ['the acceleration', len.acc]];
  const small = names.filter(([, l]) => !drawn(l)).map(([name]) => name);
  const missing = small.length > 0 ? `, but ${list(small)} ${small.length > 1 ? 'are' : 'is'} too small to draw to scale` : '';
  const tinted = p.pulleyMass > 0 ? 'the blocks and the pulley colour' : 'the blocks colour';
  return `${machine} ${faller}, the heavier, starts ${qty(p.startHeight, 'm')} above the floor and ${riser} rests on the floor. Let go, ${faller} falls and ${riser} rises at ${qty(s.acceleration, 'm/s²')}, and ${faller} hits the floor after ${qty(s.hitTime, 's')} at ${qty(s.hitSpeed, 'm/s')}. The string pulls up on A with ${qty(s.tensionA, 'N')} and on B with ${qty(s.tensionB, 'N')}. Arrows show each block's weight (mg), the string's pull (T) and the acceleration (a)${missing}; ${tinted} with their share of the kinetic energy.`;
}

// Margin notes, worked from the results.
export function notes(p, s, { track }) {
  const { a, faller, drive, inertia, pulleyShare, percentOfG, spinPull } = atwoodBasics(p);
  if (!faller) {
    return [
      `A and B weigh the same, ${qty(s.tensionA, 'N')} each, so nothing drives the machine: let go, both stay at rest.`,
      'The string holds each block up with exactly its weight. Make one mass larger to set them moving.',
    ];
  }
  const riser = other(faller);
  const moved = p.pulleyMass > 0 ? `both blocks and half the ${qty(p.pulleyMass, 'kg')} pulley` : 'both blocks, as the pulley is light';
  const [pullFaller, pullRiser] = faller === 'A' ? [s.tensionA, s.tensionB] : [s.tensionB, s.tensionA];
  const pulls =
    fmt(pullFaller) === fmt(pullRiser)
      ? `The string pulls ${faller} and ${riser} up with all but the same ${qty(pullFaller, 'N')}`
      : `The string pulls ${faller} up with ${qty(pullFaller, 'N')} but ${riser} with only ${qty(pullRiser, 'N')}`;
  const released = qty(track.at(0).total, 'J');
  const ratio = (...parts) => parts.map(fmt).join('\u00a0:\u00a0');
  return [
    `Only the ${qty(drive, 'N')} difference in weight drives the machine, and it has to speed up ${qty(inertia, 'kg')} (${moved}): a\u00a0=\u00a0${qty(a, 'm/s²')}, ${fmt(percentOfG)}% of g.`,
    p.pulleyMass > 0
      ? `${pulls}: the ${qty(spinPull, 'N')} difference is what spins the pulley up.`
      : `With a light pulley the string pulls both blocks with the same ${qty(pullFaller, 'N')}: less than ${faller}'s weight, more than ${riser}'s.`,
    p.pulleyMass > 0
      ? `At impact the ${released} released is split ${ratio(p.mass1, p.mass2, pulleyShare)}, in proportion to the masses sped up: ${qty(s.kineticA, 'J')} in A, ${qty(s.kineticB, 'J')} in B and ${qty(s.pulleySpin, 'J')} in the pulley.`
      : `At impact the ${released} released is split ${ratio(p.mass1, p.mass2)}, in proportion to the masses sped up: ${qty(s.kineticA, 'J')} in A and ${qty(s.kineticB, 'J')} in B; a light pulley takes none.`,
  ];
}

export function build(kit, p, { track }) {
  const h = p.startHeight;
  const start = track.at(0);
  // Sides follow the cube root of the mass (one density), but the lighter block keeps at least 65% of the side.
  const heavier = Math.max(p.mass1, p.mass2);
  const sideOf = (m) => SIDE * Math.max(0.65, Math.cbrt(m / heavier));
  const blocks = [
    { name: 'A', x: -ROPE, s: sideOf(p.mass1), out: -1 },
    { name: 'B', x: ROPE, s: sideOf(p.mass2), out: 1 },
  ];
  const fig = kit.figure({ mode: 'fold', bounds: [-1, -0.16, 1, CEILING + 0.08], foldAt: 0, depth: 0.3, metresPerUnit: h, seed: 'atwood' });
  const { THREE } = fig;

  // The printed diagram: ceiling, the pulley's hanger, the floor, where each block started, and the drop h.
  fig.paper.surface([-0.55, CEILING], [0.55, CEILING], { side: 1 });
  fig.paper.line([0, CEILING], [0, AXLE]);
  fig.paper.surface([-0.95, 0], [0.95, 0], { side: -1 });
  for (const b of blocks) {
    const y = start[`height${b.name}`] / h;
    const [l, r, top] = [b.x - b.s / 2, b.x + b.s / 2, y + b.s];
    fig.paper.dashed([l, y], [l, top]).dashed([l, top], [r, top]).dashed([r, top], [r, y]);
    if (y > 0) fig.paper.dashed([r, y], [l, y]);
  }
  const up = start.heightA >= start.heightB ? blocks[0] : blocks[1];
  const xd = up.x + up.out * (up.s / 2 + 0.3);
  fig.paper.dim([xd, 0], [xd, 1], `h = ${fmt(h)} m`);

  // The stand, only in 3D: an upright, a beam over the pulley, and a fork either side of the wheel for its axle.
  fig.post({ at: [-0.99, 0, -0.06], size: [0.07, CEILING + 0.07, 0.12] });
  fig.post({ at: [-0.99, CEILING, -0.09], size: [1.12, 0.07, 0.18] });
  for (const z of [-0.08, 0.06]) fig.post({ at: [-0.035, AXLE - 0.035, z], size: [0.07, CEILING - AXLE + 0.035, 0.02] });

  // The string: over the top of the wheel, then down each side to a block, cut to length each frame.
  fig.part().arc([0, AXLE], ROPE, 0, Math.PI, { pen: 'ink', width: 1.6 });
  for (const b of blocks) {
    b.rope = fig.part().line([0, 0], [0, -AXLE], { pen: 'ink', width: 1.6, overshoot: false });
    b.rope.at(b.x, AXLE);
  }

  // The pulley: a hatched disc with spokes that turn as the string runs over it, on an axle pin that does not.
  const wheel = fig.part();
  const disc = new THREE.CylinderGeometry(DISC, DISC, THICK, 48);
  disc.rotateX(Math.PI / 2);
  fig.washable(wheel, fig.solid(wheel, disc, 2));
  const face = THICK / 2;
  wheel.circle([0, 0, face], DISC, { pen: 'ink' }).circle([0, 0, face], 0.3 * DISC, { pen: 'fine' });
  for (let k = 0; k < 3; k++) {
    const [c, s] = [Math.cos(0.5 + (2 * Math.PI * k) / 3), Math.sin(0.5 + (2 * Math.PI * k) / 3)];
    wheel.line([0.3 * DISC * c, 0.3 * DISC * s, face], [0.88 * DISC * c, 0.88 * DISC * s, face], { pen: 'fine' });
  }
  wheel.at(0, AXLE);
  const pin = fig.part();
  const axle = new THREE.CylinderGeometry(0.03, 0.03, 0.2, 16);
  axle.rotateX(Math.PI / 2);
  fig.solid(pin, axle, 2);
  pin.circle([0, 0, 0.1], 0.03, { pen: 'ink' }).at(0, AXLE);
  fig.label(pin.group, [0.72 * DISC, 0.72 * DISC], p.pulleyMass > 0 ? `M = ${fmt(p.pulleyMass)} kg` : 'light pulley', { side: 'ne', gap: 4 });

  // The blocks with their free-body arrows. Every block stands on the floor at one end of the run, so the names
  // sit where the floor cannot reach them: T past its tip on the outer side (the inner side runs into the wheel),
  // mg beside the block's foot between the strings, and a beside the middle of its arrow. An arrow too short to
  // read is left out, as describe() says.
  const { fScale, aScale, ...len } = arrowLengths(p);
  const put = (arrow, x, y, vy) => arrow.set(x, y, 0, vy).show(drawn(Math.abs(vy)));
  const tint = (energy) => (start.total > 0 ? (0.8 * energy) / start.total : 0);
  for (const b of blocks) {
    const [inner, outer] = b.out < 0 ? ['e', 'w'] : ['w', 'e'];
    b.shadow = fig.footprint({ half: [b.s / 2, b.s / 2] });
    b.body = fig.block({ w: b.s, h: b.s, d: b.s });
    // On the front face, to the right of the weight arrow down the block's middle, which the lifted view's
    // camera, from the left, sees to the left of the face's middle.
    fig.label(b.body.group, [0.2 * b.s, 0.2 * b.s, b.s / 2], b.name, { side: 'c', stage: 2 });
    b.T = fig.arrow({ idea: 'force' });
    fig.label(b.T.group, [len[`tension${b.name}`], 0], `T_${b.name}`, { idea: 'force', side: `n${outer}`, gap: 4 });
    b.W = fig.arrow({ idea: 'force' });
    // On the weight arrow, so it hides with it, which points down: its x runs down the block (update() keeps the
    // label at the block's foot), its y to the inner side, and its z to the block's outline as the lifted view's
    // camera sees it (the front edge on the right, the back edge on the left).
    b.tag = fig.label(b.W.group, [0, (-b.out * b.s) / 2, (-b.out * b.s) / 2], `m_${b.name}g`, { idea: 'force', side: inner, gap: 5 });
    b.a = fig.arrow({ idea: 'position' });
    fig.label(b.a.group, [len.acc / 2, 0], 'a', { idea: 'position', side: outer, gap: 4 });
  }

  return {
    update(st) {
      wheel.turn(st.travel / h / ROPE).wash('kinetic', tint(st.spin));
      for (const b of blocks) {
        const y = st[`height${b.name}`] / h;
        const mid = y + b.s / 2;
        b.body.at(b.x, mid).wash('kinetic', tint(st[`kinetic${b.name}`]));
        b.shadow.at(b.x, 0);
        b.rope.group.scale.y = Math.max(1e-3, (AXLE - y - b.s) / AXLE);
        put(b.T, b.x, y + b.s, st[`tension${b.name}`] * fScale);
        // The weight acts down the block's middle. Low down it slides up that line, its line of action, so its tip
        // stops just above the floor; FORCE < SIDE keeps its tail below the string's pull.
        const w = st[`weight${b.name}`] * fScale;
        const tail = Math.max(mid, w + CLEAR);
        put(b.W, b.x, tail, -w);
        b.tag.local.x = tail - y - 0.07;
        const ay = st[`acc${b.name}`] * aScale;
        const centre = Math.max(mid, Math.abs(ay) / 2 + CLEAR); // a long a beside a block on the floor rides up, off it
        put(b.a, b.x + b.out * (b.s / 2 + 0.09), centre - ay / 2, ay);
        b.a.group.position.z = (b.out * b.s) / 2; // lifted, beside the block's outline (back edge left, front edge right)
      }
    },
  };
}
