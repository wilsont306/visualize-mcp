// A ball dropped through air, side on, beside a dashed ghost of the same drop with no air: the ground, the drop
// height H, and both falls as a multiflash photograph (an outline every Δt), so the drag ball's outlines stop
// spreading out as it nears terminal speed. Lifted, both hang from a drop frame and fall in 3D.
import { formatNumber as fmt, round } from '../../core/format.js';
import { dragStory, flashStep } from './physics.js';

const sub = (base, s) => `<msub><mi>${base}</mi><mi>${s}</mi></msub>`;

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>m</mi><mfrac><mrow><mi>d</mi><mi>v</mi></mrow><mrow><mi>d</mi><mi>t</mi></mrow></mfrac><mo>=</mo><mi>m</mi><mi>g</mi><mo>−</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><mi>ρ</mi>${sub('C', 'd')}<mi>A</mi><msup><mi>v</mi><mn>2</mn></msup></mtd></mtr>
<mtr><mtd><mi>v</mi><mo>=</mo>${sub('v', 't')}<mspace width="0.17em"/><mi>tanh</mi><mo>⁡</mo><mrow><mo>(</mo><mfrac><mrow><mi>g</mi><mi>t</mi></mrow>${sub('v', 't')}</mfrac><mo>)</mo></mrow><mo>,</mo><mspace width="1em"/>${sub('v', 't')}<mo>=</mo><msqrt><mfrac><mrow><mn>2</mn><mi>m</mi><mi>g</mi></mrow><mrow><mi>ρ</mi>${sub('C', 'd')}<mi>A</mi></mrow></mfrac></msqrt></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['m', 'mass of the ball', 'kg'],
    ['v', 'its speed, downwards', 'm/s'],
    ['dv/dt', 'how fast the speed changes: the acceleration', 'm/s²'],
    ['t', 'time since it was dropped', 's'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
    ['ρ', 'density of the air', 'kg/m³'],
    ['C_d', 'drag coefficient: how much drag its shape makes (smaller is more streamlined)', ''],
    ['A', 'the area it shows to the air flow', 'm²'],
    ['v_t', 'terminal speed: the top speed, where the drag equals the weight', 'm/s'],
    ['tanh', 'rises from 0 and levels off at 1, so v levels off at v_t', ''],
  ],
  example(p, s) {
    return [
      `A ${fmt(p.mass)} kg ball with C_d·A = ${fmt(p.dragArea)} m² is dropped from ${fmt(p.dropHeight)} m through air of density ${fmt(p.airDensity)} kg/m³, where g = ${fmt(p.gravity)} m/s². How fast does it land?`,
      `Terminal speed: v_t = √(2·m·g / (ρ·C_d·A)) = ${fmt(s.terminalSpeed)} m/s.`,
      `It lands after ${fmt(s.fallTime)} s at ${fmt(s.landingSpeed)} m/s; with no air it would land after ${fmt(s.freeFallTime)} s at ${fmt(s.freeLandingSpeed)} m/s.`,
      `The air takes ${fmt(s.heatToAir)} J of the ${fmt(p.mass * p.gravity * p.dropHeight)} J the drop gives, as heat.`,
    ];
  },
  mistakes: [
    'Thinking heavier things fall faster in a vacuum: with no air every mass falls together; only the drag tells them apart.',
    'Thinking a falling ball keeps speeding up: through air it levels off at the terminal speed, where the drag equals its weight.',
  ],
};

export function describe(p, s) {
  return `Side view of a ${fmt(p.mass)} kg ball dropped from rest ${fmt(p.dropHeight)} m above the ground through air of density ${fmt(p.airDensity)} kg/m³ (drag area Cd·A = ${fmt(p.dragArea)} m²), beside a dashed ghost making the same drop with no air. Pencil outlines show where each was every ${fmt(flashStep(s.fallTime))} s. With drag it lands after ${fmt(s.fallTime)} s at ${fmt(s.landingSpeed)} m/s (its terminal speed is ${fmt(s.terminalSpeed)} m/s); with no air it would land after ${fmt(s.freeFallTime)} s at ${fmt(s.freeLandingSpeed)} m/s. Arrows show the ball's weight (mg), the drag of the air on it once it is big enough to draw, the ground's push once it lands (N), and each ball's velocity (v).`;
}

// Margin notes, one idea each: the terminal speed, how close the fall gets to it, and where the energy goes.
export function notes(p, s, { track }) {
  const story = dragStory(p);
  const start = track.at(0);
  const percent = (share, digits) => round(100 * share, digits);
  const terminal = story.supersonic
    ? `Drag would equal the ${fmt(start.weight)} N weight only at ${fmt(s.terminalSpeed)} m/s, faster than sound, where real drag no longer grows as v².`
    : `Drag grows as v², and at ${fmt(s.terminalSpeed)} m/s it would equal the ${fmt(start.weight)} N weight: the terminal speed.`;
  const [landing, free] = [fmt(s.landingSpeed), fmt(s.freeLandingSpeed)];
  const how = {
    terminal: `It is within 5% of terminal speed for the last ${fmt(story.near)} m of the ${fmt(p.dropHeight)} m drop.`,
    hardly: `Over ${fmt(p.dropHeight)} m drag hardly matters: it lands at ${landing} m/s, ${landing === free ? 'the same to 4 figures as' : `against ${free} m/s`} with no air.`,
    // Three figures: just short of the 'terminal' regime the share is 99.5%, which two figures would make 100.
    speeding: `It is still speeding up when it lands, at ${percent(story.landShare, 3)}% of terminal speed.`,
  }[story.regime];
  return [
    terminal,
    how,
    `The air takes ${fmt(s.heatToAir)} J of the ${fmt(start.total)} J (${percent(story.heatShare, 2)}%) as heat; the ground takes the rest in the impact.`,
  ];
}

export function build(kit, p, { track, summary: s }) {
  const H = p.dropHeight;
  const rb = 0.042 * H; // the balls are drawn this big, not to scale
  const gap = 0.6 * H; // from the drag ball's column to the ghost's
  const top = H + 2 * rb; // the top of either ball at the start
  const start = track.at(0);
  const fScale = (0.12 * H) / start.weight; // one scale for the three forces
  // One scale for both velocities, set by the no-drag landing speed, unless that leaves the ball's arrow at its
  // terminal speed under 1.2 ball radii (a long drop, where the ghost lands up to 7 times as fast). Then the
  // ghost's last arrows reach further below the ground. The frame holds the longest one and the v beyond its tip,
  // clear of the grid note in the corner below; that also holds mg, 0.12 H below the landed ball.
  const vScale = Math.max((0.15 * H) / s.freeLandingSpeed, (1.2 * rb) / s.terminalSpeed);
  const low = rb - vScale * s.freeLandingSpeed - 0.1 * H;
  // Near terminal speed early in a short drop, the drag arrow reaches above the start.
  let high = top;
  for (let i = 0; i <= 200; i++) {
    const st = track.at((s.fallTime * i) / 200);
    high = Math.max(high, 2 * rb + st.y + st.drag * fScale);
  }
  const left = -0.32 * H;
  const right = gap + 0.18 * H;
  const fig = kit.figure({ mode: 'fold', bounds: [left, low, right, high + 0.1 * H], foldAt: 0, depth: 0.12 * H, seed: 'drag' });

  // The printed diagram: the ground, the release level and H, and an outline of each ball every Δt.
  fig.paper.surface([left + 0.02 * H, 0], [right - 0.02 * H, 0], { side: -1 });
  fig.paper.dashed([-0.24 * H, H], [gap + 0.1 * H, H]);
  fig.paper.dim([-0.17 * H, 0], [-0.17 * H, H], `H = ${fmt(H)} m`, { label: { side: 'w', gap: 4 } });
  const step = flashStep(s.fallTime);
  const flashes = []; // [x, y, ghost?] of each outline
  for (let k = 0; k * step < s.fallTime; k++) flashes.push([0, rb + track.at(k * step).y, false]);
  for (let k = 0; k * step < s.freeFallTime; k++) flashes.push([gap, rb + track.at(k * step).yFree, true]);
  for (const [x, y, ghost] of flashes) fig.paper.circle([x, y], rb, { pen: 'pencil', dash: ghost ? 5 : 0 });
  // Above the drag arrow's highest tip, so the F_d beside that tip never reads as part of this line.
  fig.paper.label(`outlines every ${fmt(step)} s`, [gap / 2, high], { side: 'n', gap: 12, tone: 'pencil', small: true });

  // The drop frame, only in 3D: an upright and a beam over both release points.
  const th = 0.025 * H;
  fig.post({ at: [-0.3 * H, 0, -th], size: [th, top + th, 2 * th] });
  fig.post({ at: [-0.3 * H, top, -th], size: [gap + 0.42 * H, th, 2 * th] });

  // The outlines again in ink, each shown once its ball has fallen clear of it: a multiflash photograph that
  // stands up when lifted.
  const stamps = flashes.map(([x, y, ghost]) => {
    const part = fig.part().at(x, y);
    part.sketch.ring(rb, { pen: 'fine', stage: 2, dash: ghost ? 5 : 0 });
    return { part, y, ghost };
  });

  // The moving parts: the ball, its shadow on the table once lifted, and the ghost as a dashed outline. Their
  // names sit a little above centre, so the release line passes under them at the start.
  const shadow = fig.footprint({ half: [rb, rb] });
  const ball = fig.ball({ r: rb });
  const ghost = fig.part();
  ghost.sketch.ring(rb, { pen: 'ink', dash: 7, width: 2.2, stage: 2 });
  fig.label(ball.group, [rb, 0.5 * rb], 'with drag', { side: 'e', gap: 6, small: true });
  fig.label(ghost.group, [-rb, 0.5 * rb], 'no drag', { side: 'w', gap: 6, small: true, tone: 'pencil' });
  // An arrow shorter than this is little more than its 11 px head, so it waits until it has grown.
  const tiny = 16 * fig.unit;
  const grown = (len) => (len >= tiny ? len : 0);
  // The forces on the ball, from its edge: weight down, drag and the ground's push up. Each is named beside its
  // tip, right of the drop line and clear of the outlines along it. An arrow's x runs along it and its y to its
  // left, so the right of an upward arrow is its −y and of a downward one its +y.
  const forces = [
    ['weight', 'mg', -1],
    ['drag', 'F_d', 1],
    ['normal', 'N', 1],
  ].map(([key, text, up]) => {
    const arrow = fig.arrow({ idea: 'force', from: rb });
    const tag = fig.label(arrow.group, [0, 0], text, { idea: 'force', side: 'e', gap: 4 });
    return { key, up, arrow, tag };
  });
  const v = fig.arrow({ idea: 'velocity', label: 'v' });
  const vFree = fig.arrow({ idea: 'velocity', label: 'v' });

  return {
    update(st) {
      const y = rb + st.y;
      const yFree = rb + st.yFree;
      for (const k of stamps) k.part.show(k.y - (k.ghost ? yFree : y) >= 2 * rb);
      ball.at(0, y).wash('kinetic', (0.8 * st.kinetic) / st.total);
      shadow.at(0, 0).set(Math.max(0.35, 1 - (0.7 * st.y) / H)); // under the ball, fainter the higher it is
      ghost.at(gap, yFree);
      for (const f of forces) {
        const len = grown(st[f.key] * fScale);
        f.arrow.set(0, y, 0, f.up * len);
        f.tag.local.set(len, -f.up * 1.3 * rb, 0);
      }
      v.set(-2.2 * rb, y, 0, -grown(st.v * vScale));
      vFree.set(gap + 2.2 * rb, yFree, 0, -grown(st.vFree * vScale));
    },
  };
}
