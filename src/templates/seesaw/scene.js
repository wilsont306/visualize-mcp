// The seesaw as a textbook draws it: the ground, a plank on a triangular pivot, the masses on it with their
// weights, the pivot's height and each lever arm measured from the pivot, and where B would sit to balance it. If it
// does not balance it tips about the pivot until an end (or a ball near it) touches the ground. Lifted, the plank,
// the balls and the pivot stand up as solids on the table and the printed diagram stays on the page beneath them.
import { formatNumber as fmt, round as toFigures } from '../../core/format.js';
import { STAND_HALF_BASE, seesawSetup } from './physics.js';

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>τ</mi><mo>=</mo><mo>−</mo><mi>g</mi><mspace width="0.17em"/><mi>cos</mi><mo>⁡</mo><mspace width="0.17em"/><mi>φ</mi><munder><mo>∑</mo><mi>i</mi></munder><msub><mi>m</mi><mi>i</mi></msub><mo>(</mo><msub><mi>x</mi><mi>i</mi></msub><mo>−</mo><mi>p</mi><mo>)</mo></mtd></mtr>
<mtr><mtd><mi>I</mi><mfrac><mrow><msup><mi>d</mi><mn>2</mn></msup><mi>φ</mi></mrow><mrow><mi>d</mi><msup><mi>t</mi><mn>2</mn></msup></mrow></mfrac><mo>=</mo><mi>τ</mi><mo>,</mo><mspace width="1em"/><mi>I</mi><mo>=</mo><munder><mo>∑</mo><mi>i</mi></munder><msub><mi>m</mi><mi>i</mi></msub><msup><mrow><mo>(</mo><msub><mi>x</mi><mi>i</mi></msub><mo>−</mo><mi>p</mi><mo>)</mo></mrow><mn>2</mn></msup><mo>+</mo><mfrac><mrow><mi>M</mi><msup><mi>ℓ</mi><mn>2</mn></msup></mrow><mn>12</mn></mfrac></mtd></mtr>
<mtr><mtd><mtext>sums over A, B, C and the beam, its mass</mtext><mspace width="0.3em"/><mi>M</mi><mspace width="0.3em"/><mtext>at</mtext><mspace width="0.3em"/><mi>x</mi><mo>=</mo><mn>0</mn></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['τ', 'torque: how hard the weights turn the beam (+ anticlockwise)', 'N·m'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
    ['φ', 'tilt of the beam from level', 'rad'],
    ['m_i', "each mass: A, B, C, and the beam's own mass at its centre", 'kg'],
    ['x_i', "where each mass sits, from the beam's centre (+ to the right)", 'm'],
    ['p', "where the pivot is, from the beam's centre", 'm'],
    ['Σ', 'add up over every mass and the beam', ''],
    ['I', 'moment of inertia about the pivot: how hard the seesaw is to set turning', 'kg·m²'],
    ['d²φ/dt²', 'angular acceleration: how fast the turning speeds up', 'rad/s²'],
    ['t', 'time', 's'],
    ['M', 'mass of the beam', 'kg'],
    ['ℓ', 'length of the beam', 'm'],
  ],
  example(p, s) {
    const turns = seesawSetup(p)
      .moments.filter((m) => m.torque !== 0)
      .map((m) => `${m.name} turns it ${m.torque > 0 ? 'anticlockwise' : 'clockwise'} with ${fmt(m.weight)} N × ${fmt(m.arm)} m = ${fmt(Math.abs(m.torque))} N·m`);
    return [
      `A ${fmt(p.beamLength)} m seesaw of ${fmt(p.beamMass)} kg rests on a pivot at its middle. A (${fmt(p.mass1)} kg) sits ${fmt(-p.position1)} m left of the middle and B (${fmt(p.mass2)} kg) ${fmt(p.position2)} m right of it. Which way does it tip?`,
      `Each weight turns it by weight × distance from the pivot: ${turns.join('; ')}.`,
      `Net torque τ = ${fmt(s.netTorque)} N·m (+ is anticlockwise): ${s.tips}.`,
      `B would balance it at ${fmt(s.balancePosition)} m from the middle; as it is, it touches the ground after ${fmt(s.touchTime)} s.`,
    ];
  },
  mistakes: [
    'Comparing weights instead of moments: a light child far out can balance a heavy one near the pivot.',
    'Measuring from the end of the beam: a moment uses the distance from the pivot.',
  ],
};

const end = (side) => (side > 0 ? 'right' : 'left');

// One scale for every force: the heaviest single weight gets an arrow of 0.07 L, which with its label fits under
// the level beam. A weight or ground push that would come out shorter than SHORTEST·L (little more than its head)
// is drawn that long instead and starred, as not to scale. The pivot's push is always to scale: it changes as it tips.
const SHORTEST = 0.03;
const forceScale = (set) => (0.07 * set.L) / Math.max(set.beamWeight, ...set.bodies.map((b) => b.weight));
const drawn = (force, scale, L) => (force > 0 && force * scale < SHORTEST * L ? { len: SHORTEST * L, star: true } : { len: force * scale, star: false });
const starred = (set) => [set.beamWeight, ...set.bodies.map((b) => b.weight), set.touch ? set.touch.push : 0].some((f) => drawn(f, forceScale(set), set.L).star);

export function describe(p, s) {
  const set = seesawSetup(p);
  const beam = p.beamMass > 0 ? `a ${fmt(p.beamLength)} m beam of mass ${fmt(p.beamMass)} kg` : `a light ${fmt(p.beamLength)} m beam`;
  const pivot = p.pivotPosition === 0 ? 'at its centre' : `${fmt(Math.abs(p.pivotPosition))} m ${p.pivotPosition < 0 ? 'left' : 'right'} of its centre`;
  const masses = set.bodies.map((b) => `${b.name} (${fmt(b.mass)} kg) at ${fmt(b.x)} m`).join(', ');
  const motion = set.balanced
    ? 'The moments about the pivot cancel, so it stays level.'
    : `The net torque at the start is ${fmt(s.netTorque)} N·m (+ anticlockwise), so the ${end(set.side)} end goes down; ${set.touch.by === 'end' ? 'that end touches the ground' : `ball ${set.touch.by} touches the ground first`} after ${fmt(s.touchTime)} s, tilted ${fmt(set.touch.angle)}°.`;
  const forces = set.balanced ? "Arrows show each weight and the pivot's push R" : "Arrows show each weight, the pivot's push R and, once it lands, the ground's push N";
  const star = starred(set) ? ' Arrows marked * are drawn longer than to scale.' : '';
  const ghost = !set.balanced && s.balancePosition !== null ? ` A dashed ball on the beam marks where B would balance it, ${fmt(s.balancePosition)} m from the centre.` : '';
  const glow = set.balanced ? '' : ' The balls darken with kinetic energy.';
  return `Side view of ${beam} on a pivot ${pivot}, ${fmt(set.H)} m above the ground, with ${masses} (positions from the beam's centre, + to the right; each mass is a ball ${fmt(2 * set.rho)} m across). ${motion} ${forces}; dimension lines give the pivot's height and, under the ground, each lever arm from the pivot.${star}${ghost}${glow}`;
}

// The two sides' moment sums and their difference, rounded alike to the place of the net torque's last printed digit
// (a place finer when that leaves the difference a digit off), so the sums subtract to the difference shown:
// 17.658 − 14.715 = 2.943, where four figures each (17.66 − 14.72) would not; 11772 N·m against none shows as 11770.
// One place finer too when that alone gives the smaller sum its four figures: 1.962 N × 1.5 m = 2.943 N·m, not 2.94.
function sums(anticlockwise, clockwise, net) {
  const fit = (d) => {
    // A tie rounds up, as on paper, though the computer may hold 4.4145 as 4.41449999….
    const round = (v) => {
      const up = v * (1 + 1e-12);
      return d >= 0 ? Math.round(up * 10 ** d) / 10 ** d : Math.round(up / 10 ** -d) * 10 ** -d;
    };
    const [a, c] = [round(anticlockwise), round(clockwise)];
    return { ok: fmt(Math.abs(a - c)) === fmt(net), text: [a, c, Math.abs(a - c)].map((v) => String(Number(v.toFixed(Math.max(d, 0))))) };
  };
  const place = (v) => 3 - Math.floor(Math.log10(v));
  const first = place(net);
  const small = Math.min(anticlockwise, clockwise);
  if (place(small) === first + 1 && toFigures(small, 4) !== toFigures(small, 3) && fit(first + 1).ok) return fit(first + 1).text;
  for (let d = first; ; d++) if (fit(d).ok || d === first + 4) return fit(d).text;
}

// Margin notes, worked from the results: the moments each way, which way it goes and how to balance it, the landing.
export function notes(p, s, { track }) {
  const set = track.setup;
  const terms = (sense) => set.moments.filter((m) => sense * m.torque > 0).map((m) => `${m.name} ${fmt(m.weight)} N × ${fmt(m.arm)} m`);
  const list = (sense) => terms(sense).join(' + ') || 'none';
  if (set.balanced) {
    return [
      `Moments about the pivot: anticlockwise ${list(1)}, clockwise ${list(-1)}, each side ${fmt(set.anticlockwise)} N·m.`,
      `They cancel, so it stays level, and the pivot holds up all ${fmt(set.totalWeight)} N.`,
    ];
  }
  const [anti, clock, by] = sums(set.anticlockwise, set.clockwise, Math.abs(s.netTorque));
  const total = (sense, sum) => (terms(sense).length > 0 ? `${list(sense)} = ${sum} N·m` : 'none');
  const where = (fix) => `${fmt(fix.at)} m${fix.blockedBy ? ` (${fix.blockedBy} is in the way there)` : ''}`;
  const fix = set.balance
    ? `B at ${where(set.balance)}, or the pivot under the centre of mass at ${where(set.pivotFix)}, would balance it.`
    : `B cannot balance it anywhere on the beam, but the pivot under the centre of mass, at ${where(set.pivotFix)}, would.`;
  const what = set.touch.by === 'end' ? `The ${end(set.side)} end` : `Ball ${set.touch.by} (radius ${fmt(set.rho)} m)`;
  return [
    `Moments about the pivot: anticlockwise ${total(1, anti)}; clockwise ${total(-1, clock)}.`,
    `${set.side > 0 ? 'Clockwise' : 'Anticlockwise'} wins by ${by} N·m, so the ${end(set.side)} end goes down. ${fix}`,
    `${what} hits the ground, ${fmt(set.H)} m below the pivot, after ${fmt(s.touchTime)} s; its ${fmt(set.released)} J becomes heat and sound.`,
  ];
}

export function build(kit, p, { track, summary: s, horizon }) {
  const set = track.setup;
  const { L, pivot, H, rho } = set;
  const thick = L / 56; // the plank, drawn on the beam's centre line
  const plank = L / 20; // its width, into the page
  const foot = STAND_HALF_BASE * L; // the stand's base reaches this far either side of the pivot
  const standDepth = 0.75 * plank;
  const fScale = forceScale(set);
  // A ball's weight is drawn from just under its centre, clear of its letter.
  const drop = 0.3 * rho;
  const weights = [
    ...set.bodies.map((b) => ({ x0: b.x, force: b.weight, label: `m_${b.name}g`, from: (st) => [st[`x${b.name}`], st[`y${b.name}`] - drop] })),
    { x0: 0, force: set.beamWeight, label: 'Mg', from: (st) => [st.xBeam, st.yBeam - thick / 2] },
  ].map((w) => ({ ...w, ...drawn(w.force, fScale, L) }));
  const ground = set.touch ? drawn(set.touch.push, fScale, L) : { len: 0, star: false };

  // How high things get: the raised end and its balls, and the pivot's push.
  let top = H + rho;
  let push = 0;
  for (let i = 0; i <= 40; i++) {
    const st = track.at((horizon * i) / 40);
    const rise = (x) => H + (x - pivot) * Math.sin(st.phi);
    top = Math.max(top, rise(-L / 2), rise(L / 2), ...set.bodies.map((b) => rise(b.x) + rho));
    push = Math.max(push, st.ry);
  }
  top = Math.max(top + 0.09 * L, H + push * fScale + 0.07 * L);

  // A weight's label sits beside its tip, unless the tip comes to rest on the ground line: then it moves up the shaft
  // as far as the shaft allows, or just past a tip that ends under the line.
  const rest = track.at(horizon);
  const band = 0.03 * L;
  for (const w of weights) {
    const tip = w.from(rest)[1] - w.len;
    w.lift = Math.abs(tip) >= band ? 0 : tip < 0 ? -band - tip : Math.min(band - tip, Math.max(0, w.len - 0.035 * L));
  }

  // Lever arms, measured from the pivot under the ground and below the lowest weight arrow or label once it has
  // landed; items on one side stack outwards from the nearest.
  const lowest = Math.min(0, ...weights.map((w) => w.from(rest)[1] - w.len + Math.min(w.lift, 0)));
  const rowTop = Math.min(-0.07 * L, lowest - 0.05 * L);
  const arms = set.moments
    .map((m) => ({ ...m, x: m.name === 'beam' ? 0 : set.bodies.find((b) => b.name === m.name).x }))
    .filter((m) => m.arm > 1e-9 * L);
  const level = new Map();
  for (const sense of [-1, 1]) {
    arms
      .filter((m) => Math.sign(m.x - pivot) === sense)
      .sort((a, b) => a.arm - b.arm)
      .forEach((m, i) => level.set(m, i));
  }
  const rows = Math.max(1, ...[...level.values()].map((v) => v + 1));
  const rowY = (i) => rowTop - 0.055 * L * i;
  const bottom = rowY(rows - 1) - 0.06 * L;
  // The ground's push at the contact; under a ball it is drawn beside the ball, its tail on the ground a little out.
  const nx = !set.touch ? pivot : set.touch.by === 'end' ? set.touch.x : set.touch.x + Math.sign(set.touch.lever) * 1.4 * rho;
  // The pivot's height is measured at the end that goes down (the right end when it balances), past N when a ball
  // lands there, and written outside it, where nothing moves: the figure reaches further on that side to make room.
  const out = set.balanced ? 1 : set.side;
  const dimX = out * Math.max(L / 2, set.touch && set.touch.by !== 'end' ? out * nx + 0.05 * L : 0);
  const wide = Math.abs(dimX) + 0.15 * L;
  const [left, right] = out > 0 ? [-0.57 * L, wide] : [-wide, 0.57 * L];
  const fig = kit.figure({ mode: 'fold', bounds: [left, bottom, right, top], foldAt: 0, depth: 0.12 * L, seed: 'seesaw' });

  // The printed diagram: the ground, the level start, the pivot's height at the end that goes down, that end's (or
  // its ball's) path down to the ground, the lever arms and where B would balance it.
  fig.paper.surface([-0.55 * L, 0], [0.55 * L, 0], { side: -1 });
  fig.paper.dashed([Math.min(-L / 2, dimX), H], [Math.max(L / 2, dimX), H]);
  fig.paper.dim([dimX, 0], [dimX, H], `${fmt(H)} m`, { label: { side: out > 0 ? 'e' : 'w', gap: 4 } });
  if (!set.balanced) {
    const a0 = set.side > 0 ? 0 : Math.PI;
    const a1 = a0 - set.side * set.touch.psi;
    const reach = Math.abs(set.touch.lever);
    const mid = (a0 + a1) / 2;
    const on = (r) => [pivot + r * Math.cos(mid), H + r * Math.sin(mid)];
    fig.paper.arc([pivot, H], reach, Math.min(a0, a1), Math.max(a0, a1), { pen: 'pencil' });
    // Its label sits just inside the arc, clear of the weights, which hang outside it, and of a ball on that path.
    const inside = set.touch.by === 'end' ? reach : reach - rho;
    fig.paper.label(`${fmt(set.touch.angle)}°`, on(inside), { away: on(2 * reach), gap: 4, tone: 'pencil', small: true });
  }
  for (const m of arms) {
    const y = rowY(level.get(m));
    fig.paper.dashed([m.x, -0.02 * L], [m.x, y - 0.012 * L]);
    fig.paper.dim([pivot, y], [m.x, y], `${fmt(m.arm)} m`, { label: { side: 'c' } });
  }
  if (arms.length > 0) fig.paper.dashed([pivot, -0.02 * L], [pivot, rowY(rows - 1) - 0.012 * L]);
  // The note shows while a starred arrow does: a starred weight all along, the ground's N* only once it has landed.
  const weightStar = weights.some((w) => w.star);
  const starNote = fig.part({ parent: fig.paper.object, stage: 1 }); // a paper label that can hide
  if (weightStar || ground.star) starNote.label('* drawn longer than to scale', [left, bottom], { side: 'e', gap: 2, tone: 'pencil', small: true, view: 'both' });

  // The pivot: a triangular prism under the plank, standing on the ground, its sides steeper than the steepest tilt.
  const stand = fig.part();
  const r = H / 1.5; // the prism's corners lie on a circle this big: apex at the pivot, base on the ground
  const prism = new fig.THREE.CylinderGeometry(r, r, standDepth, 3).toNonIndexed();
  prism.rotateX(-Math.PI / 2);
  prism.scale(foot / ((r * Math.sqrt(3)) / 2), 1, 1);
  prism.computeVertexNormals();
  fig.solid(stand, prism, 2);
  const corner = [[0, r], [-foot, -r / 2], [foot, -r / 2]];
  for (const z of [standDepth / 2, -standDepth / 2]) for (let i = 0; i < 3; i++) stand.line([...corner[i], z], [...corner[(i + 1) % 3], z], { pen: 'ink' });
  for (const [x, y] of corner) stand.line([x, y, -standDepth / 2], [x, y, standDepth / 2], { pen: 'ink' });
  stand.at(pivot, r / 2);
  fig.footprint({ half: [foot, standDepth / 2] }).at(pivot, 0);

  // The moving parts: the plank, a pin at the pivot, and the balls. Each ball's mass is written above it, square to
  // the beam so it never sits on it; where B would balance it is marked on the plank, its note below the plank on the
  // side that rises and above it on the side that goes down, away from the ground and the stand.
  const beamShadow = fig.footprint({ half: [L / 2, plank / 2] });
  const beam = fig.block({ w: L, h: thick, d: plank });
  if (!set.balanced && s.balancePosition !== null) {
    const x = s.balancePosition;
    beam.circle([x, 0, plank / 2], rho, { pen: 'pencil', dash: 6 });
    fig.label(beam.group, [x, 0], 'B', { side: 'c', tone: 'pencil', stage: 2 });
    const under = Math.sign(x - pivot) === set.side ? 1 : -1;
    fig.label(beam.group, [x, under * rho], 'balances here', { away: [x, 0], gap: 3, tone: 'pencil', small: true, stage: 2 });
  }
  const pin = fig.part();
  pin.circle([0, 0, plank / 2], 0.32 * thick, { pen: 'ink', width: 1.6 });
  pin.at(pivot, H);
  const balls = set.bodies.map((b) => {
    const shadow = fig.footprint({ half: [rho, rho] });
    const ball = fig.ball({ r: rho });
    fig.label(ball.group, [0, 0.4 * rho], b.name, { side: 'c', stage: 2 });
    fig.label(beam.group, [b.x, rho], `${fmt(b.mass)} kg`, { away: [b.x, 0], gap: 3, stage: 2 });
    return { b, ball, shadow };
  });

  // Weights hang straight down, labelled beside the tip, on the side with more room (away from the pivot when
  // close to it, and from the pivot's height line) and pushed clear of the stand. An arrow's frame turns by −90° to
  // point down: its local (a, b) is (b, −a) on the page from its tail.
  const xs = [...set.bodies.map((b) => b.x), ...(set.beamWeight > 0 ? [0] : []), pivot, dimX];
  const room = (x, dir) => Math.min(0.57 * L, ...xs.filter((o) => dir * (o - x) > 1e-9 * L).map((o) => dir * (o - x)));
  for (const w of weights) {
    w.dir = Math.abs(w.x0 - pivot) > 1e-9 * L && Math.abs(w.x0 - pivot) < 0.15 * L ? Math.sign(w.x0 - pivot) : room(w.x0, 1) > room(w.x0, -1) ? 1 : -1;
    w.arrow = fig.arrow({ idea: 'force' });
    w.tag = fig.label(w.arrow.group, [0, 0], w.star ? `${w.label}*` : w.label, { idea: 'force', stage: 3, away: [0, 0], gap: 4 });
  }
  const R = fig.arrow({ idea: 'force' });
  const rTag = fig.label(R.group, [0, 0], 'R', { idea: 'force', stage: 3, side: 'n', gap: 5 });
  const N = fig.arrow({ idea: 'force', label: ground.star ? 'N*' : 'N' });
  const full = Math.max(set.released, 1e-12);

  return {
    update(st) {
      beam.at(st.xBeam, st.yBeam).turn(st.phi);
      beamShadow.at(st.xBeam, 0).mesh.scale.x = Math.cos(st.phi);
      const glow = (0.8 * st.kinetic) / full;
      beam.wash('kinetic', glow);
      for (const { b, ball, shadow } of balls) {
        const [x, y] = [st[`x${b.name}`], st[`y${b.name}`]];
        ball.at(x, y).wash('kinetic', glow);
        shadow.at(x, 0);
      }
      for (const w of weights) {
        const [x, y] = w.from(st);
        w.arrow.set(x, y, 0, -w.len);
        // The stand's half-width at the label's height, and how far the label must move out to clear it.
        const at = y - w.len + w.lift;
        const half = at < H ? (foot * (H - Math.max(at, 0))) / H : 0;
        const shift = Math.abs(x - pivot) < half + 0.15 * L ? Math.max(0, half + 0.012 * L - w.dir * (x - pivot)) : 0;
        w.tag.local.set(w.len - w.lift, w.dir * shift, 0);
        w.tag.away.set(w.len - w.lift, w.dir * (shift - 1), 0);
      }
      R.set(pivot, H, st.rx * fScale, st.ry * fScale);
      rTag.local.set(Math.hypot(st.rx, st.ry) * fScale, 0, 0);
      N.set(nx, 0, 0, st.ground > 0 ? ground.len : 0);
      starNote.show(weightStar || st.ground > 0);
    },
  };
}
