// Archimedes' experiment as a textbook draws it, side on: a winch under a beam pays out a cord to a dial scale, and
// a cube hangs on a string below it, lowered into a tank of fluid. The printed diagram shows the tank cut through
// and where the block comes to rest; the fluid's surface rises as the block pushes fluid aside. Lifted, the tank
// stands up as a glass box drawn by its edges, on a solid floor, beside a stand that holds the winch.
import { formatNumber as fmt } from '../../core/format.js';
import { TANK, LOWER_SPEED } from './physics.js';

const sub = (base, s) => `<msub><mi>${base}</mi><mi>${s}</mi></msub>`;

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd>${sub('F', 'b')}<mo>=</mo>${sub('ρ', 'f')}<mi>g</mi><msup><mi>a</mi><mn>2</mn></msup><mi>d</mi><mo>,</mo><mspace width="1em"/><mi>T</mi><mo>=</mo><mi>m</mi><mi>g</mi><mo>−</mo>${sub('F', 'b')}</mtd></mtr>
<mtr><mtd><mtext>floats when</mtext><mspace width="0.4em"/><mfrac><mi>d</mi><mi>a</mi></mfrac><mo>=</mo><mfrac>${sub('ρ', 'b')}${sub('ρ', 'f')}</mfrac></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['F_b', 'buoyant force: the push up from the fluid', 'N'],
    ['ρ_f', 'density of the fluid', 'kg/m³'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
    ['a', 'side of the cube', 'm'],
    ['d', "how much of the block's height is under the surface (at most a)", 'm'],
    ['T', 'the scale reading: the pull in the string', 'N'],
    ['m', 'mass of the block', 'kg'],
    ['ρ_b', 'density of the block', 'kg/m³'],
  ],
  example(p, s) {
    return [
      `A cube ${fmt(p.blockSize)} m on a side, of density ${fmt(p.blockDensity)} kg/m³, is lowered into fluid of density ${fmt(p.fluidDensity)} kg/m³, where g = ${fmt(p.gravity)} m/s². Does it float, and how much of it ends up under?`,
      `Its mass is m = ρ_b·a³ = ${fmt(s.mass)} kg, so it weighs m·g = ${fmt(s.weight)} N.`,
      `Fully under, it would push aside fluid weighing F_b = ρ_f·g·a³ = ${fmt(s.buoyancyFull)} N, more than its weight, so it floats.`,
      `It floats with d/a = ρ_b/ρ_f = ${fmt(s.fractionUnder)} of its side under: d = ${fmt(s.fractionUnder * p.blockSize)} m, and the scale reads 0.`,
    ];
  },
  mistakes: [
    'Thinking heavy things sink: density decides, so a huge log floats and a small pebble sinks.',
    'Thinking a block fully under is pushed up harder the deeper it goes: the push is the weight of the fluid it pushes aside, the same at any depth.',
  ],
};

export function describe(p, s) {
  const end =
    s.outcome === 'floats'
      ? `It floats with ${fmt(s.fractionUnder)} of its height under, where the buoyant force equals its weight, ${fmt(s.weight)} N, and the scale reads zero.`
      : s.outcome === 'sinks'
        ? `It sinks: fully under, the buoyant force is ${fmt(s.buoyancyFull)} N, so the scale reads ${fmt(s.apparentWeight)} N instead of its weight, ${fmt(s.weight)} N.`
        : `Its density equals the fluid's: fully under, the buoyant force equals its weight, ${fmt(s.weight)} N, and the scale reads zero.`;
  return `A ${fmt(p.blockSize)} m cube of ${fmt(p.blockDensity)} kg/m³ (${fmt(s.mass)} kg) hangs on a string from a dial scale and is lowered by a winch, at a steady ${fmt(LOWER_SPEED)} m/s, into a tank of fluid of ${fmt(p.fluidDensity)} kg/m³: drawn side on with the tank cut through, or lifted into 3D as a glass tank. It goes down slowly, so the forces on it balance at every moment (drag and waves are left out), and it is held upright. ${end} Arrows show its weight (mg), the buoyant force (F_b) and the string's pull (T), which the scale's needle shows too.`;
}

// Margin notes, worked from the results and the end of the run. Floating at rest, the energy splits exactly in half.
export function notes(p, s, { track, horizon }) {
  const end = track.at(horizon);
  const split = s.outcome === 'sinks' ? `: ${fmt(end.fluidRaised)} J lifts the fluid and ${fmt(end.heat)} J heats the winch's brake` : ", half lifting the fluid and half heating the winch's brake";
  const energy = `Lowered ${fmt(end.lowered)} m, its bottom ends ${fmt(end.depth)} m deep, as the fluid it pushes aside lifts the surface; it gives up ${fmt(end.total)} J${split}.`;
  if (s.outcome === 'sinks') {
    return [
      `Fully under it pushes aside fluid weighing ${fmt(s.buoyancyFull)} N, less than its own ${fmt(s.weight)} N, so it sinks.`,
      `The scale reads ${fmt(s.apparentWeight)} N, and lowering it deeper does not change that: under the surface it always pushes aside the same fluid.`,
      energy,
    ];
  }
  if (s.outcome === 'floats') {
    return [
      `It floats once the buoyant force, the weight of the fluid it pushes aside, reaches its own weight, ${fmt(s.weight)} N.`,
      `Then ${fmt(s.fractionUnder)} of its height is under: ${fmt(p.blockDensity)} ÷ ${fmt(p.fluidDensity)}, its density over the fluid's, whatever the gravity.`,
      energy,
    ];
  }
  return [
    `Its density equals the fluid's, so fully under it pushes aside fluid weighing exactly its own ${fmt(s.weight)} N: the scale reads zero.`,
    'It floats with its top at the surface and, pushed deeper, would stay wherever it is left.',
    energy,
  ];
}

export function build(kit, p, { track, summary: s, horizon }) {
  const a = p.blockSize;
  const start = track.at(0);
  const end = track.at(horizon);
  // Scene units: the block's side is 1. The tank's floor is at y = 0, its middle at x = 0 and the fluid's front at z = D2.
  const W2 = TANK.width / 2;
  const D2 = TANK.across / 2;
  const WALL = 0.07;
  const GROUND = -WALL;
  const RIM = TANK.height;
  // What hangs above the block, measured up from its top: the string with the scale's hook, the dial, the ring.
  const STRING = 0.6;
  const DIAL_R = 0.2;
  const DIAL_T = 0.12;
  const RING_R = 0.05;
  const dialY = STRING + DIAL_R;
  const ringTop = STRING + 2 * DIAL_R + 2 * RING_R;
  const DRUM_R = 0.13;
  const DRUM_L = 0.3;
  const drumY = start.bottom / a + 1 + ringTop + 0.12; // the cord leaves the drum's right side here
  const ceil = drumY + DRUM_R + 0.12;
  const POST = 0.12;
  const standX = W2 + WALL + 0.18;
  const x0 = -W2 - WALL - 0.28;
  const x1 = standX + POST + 0.1;
  const fig = kit.figure({ mode: 'fold', bounds: [x0, GROUND - 0.3, x1, ceil + POST + 0.05], foldAt: GROUND, depth: D2 + WALL, metresPerUnit: a, seed: 'buoyancy' });

  // The printed diagram: the table, the tank cut through, the beam, and where the block comes to rest.
  fig.paper.surface([x0 + 0.04, GROUND], [x1 - 0.04, GROUND], { side: -1 });
  for (const side of [-1, 1]) {
    const inner = side * W2;
    const outer = side * (W2 + WALL);
    fig.paper.line([outer, GROUND], [outer, RIM]).line([inner, 0], [inner, RIM]).line([inner, RIM], [outer, RIM]);
  }
  fig.paper.line([-W2, 0], [W2, 0]);
  fig.paper.surface([-0.62, ceil], [0.5, ceil], { side: 1 });
  fig.paper.label('winch', [-2 * DRUM_R - 0.03, drumY], { side: 'w', gap: 4, tone: 'pencil', small: true });
  fig.paper.label(`ρ_f = ${fmt(p.fluidDensity)} kg/m³`, [-W2 + 0.06, 0.4], { side: 'e', gap: 2, tone: 'pencil', small: true });
  const zEnd = end.bottom / a;
  const corners = [[-0.5, zEnd], [0.5, zEnd], [0.5, zEnd + 1], [-0.5, zEnd + 1]];
  corners.forEach((c, i) => fig.paper.dashed(c, corners[(i + 1) % 4]));
  fig.paper.dim([-0.5, zEnd], [0.5, zEnd], `a = ${fmt(a)} m`, { offset: -0.12, label: { side: 's', gap: 3 } });
  if (s.outcome === 'sinks') fig.paper.label('hangs fully under', [0.5, zEnd + 0.5], { side: 'e', gap: 8, tone: 'pencil', small: true });
  else if (end.fraction > 0.06) fig.paper.dim([0.5, zEnd], [0.5, end.level / a], `d = ${fmt(end.submerged)} m`, { offset: -0.16, label: { side: 'e', gap: 4 } });

  // Only in 3D: the tank's floor, and a stand holding the winch over it. Parts hung from the floor (a post) show
  // only in 3D too; set at(W2 + WALL, y - GROUND, D2 + WALL) they draw in the plane's own coordinates.
  const floor = fig.post({ at: [-W2 - WALL, GROUND, -D2 - WALL], size: [2 * (W2 + WALL), WALL, 2 * (D2 + WALL)] });
  const inFloor = (y) => [W2 + WALL, y - GROUND, D2 + WALL];
  fig.post({ at: [standX, GROUND, -POST / 2], size: [POST, ceil + POST - GROUND, POST] });
  fig.post({ at: [-0.62, ceil, -POST / 2], size: [standX + 0.62, POST, POST] });
  fig.plane.line([-DRUM_R, drumY], [-DRUM_R, ceil], { pen: 'ink', width: 1.6 });
  // The tank's glass, by its edges: the outer box and the inner rim.
  const glass = fig.part({ parent: floor.group });
  for (const [w, d, pen] of [[W2 + WALL, D2 + WALL, 'ink'], [W2, D2, 'fine']]) {
    const rim = [[-w, RIM, -d], [w, RIM, -d], [w, RIM, d], [-w, RIM, d]];
    rim.forEach((c, i) => glass.line(c, rim[(i + 1) % 4], { pen }));
    if (pen === 'ink') for (const [x, , z] of rim) glass.line([x, 0, z], [x, RIM, z], { pen });
  }
  // Water lines across the fluid's front face, clear of the block and below the lowest surface, so that lifted the
  // fluid reads as a body of water and not only as one more outline.
  for (const [from, to, y] of [[0.72, 1.12, 1.25], [1.05, 1.55, 1], [0.8, 1.25, 0.75], [1.15, 1.6, 0.5], [-1.55, -1.12, 0.5], [-1.05, -0.68, 0.25]]) {
    glass.line([from, y, D2], [to, y, D2], { pen: 'fine', overshoot: false });
  }
  glass.at(...inFloor(0));

  // The fluid's surface on its front face, with the textbook mark for a liquid (▽ and two short strokes) and a few
  // strokes under the surface, away from the block. Flat, the drawing is a section through the tank, so while the
  // block cuts the surface the surface stops at its sides: the piece across the block shows only while it does not.
  const water = fig.part();
  for (const x of [-W2, W2]) water.line([x, 0, D2], [Math.sign(x) * 0.5, 0, D2], { pen: 'ink', width: 1.6, overshoot: false });
  const across = fig.part({ parent: water.group });
  across.line([-0.5, 0, D2], [0.5, 0, D2], { pen: 'ink', width: 1.6, overshoot: false });
  const mark = -1; // left of the block: on the right the "d = … m" label runs to x 1.45 at a 1000 px page
  water.path([[mark - 0.08, 0.14, D2], [mark + 0.08, 0.14, D2], [mark, 0.01, D2], [mark - 0.08, 0.14, D2]], { pen: 'fine' });
  water.line([mark - 0.07, -0.07, D2], [mark + 0.07, -0.07, D2], { pen: 'fine', overshoot: false });
  water.line([mark - 0.035, -0.14, D2], [mark + 0.035, -0.14, D2], { pen: 'fine', overshoot: false });
  for (const [from, to, y] of [[-1.6, -1.32, -0.3], [-1.42, -1.16, -0.55], [-1.66, -1.44, -0.8]]) water.line([from, y, D2], [to, y, D2], { pen: 'fine', overshoot: false });
  // The rest of its outline, along the walls and round the block, only in 3D.
  const surface = fig.part({ parent: floor.group });
  surface.line([-W2, 0, -D2], [W2, 0, -D2], { pen: 'ink', width: 1.6 });
  for (const x of [-W2, W2]) surface.line([x, 0, -D2], [x, 0, D2], { pen: 'ink', width: 1.6 });
  // Round the block while it cuts the surface, with the front edge's piece in front of it, which lifted always shows.
  const waterline = fig.part({ parent: floor.group });
  waterline.path([[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [-0.5, 0, -0.5]], { pen: 'fine' });
  waterline.line([-0.5, 0, D2], [0.5, 0, D2], { pen: 'ink', width: 1.6, overshoot: false });

  const block = fig.block({ w: 1, h: 1, d: 1 });
  // The mass sits outside the block, on its right: inside, a long number such as 26.73 kg would run into its edge and
  // the arrows on its centre line. Flat it sits by the top right corner, above the top's level, and below it once a
  // sinking block is fully under, so never on the surface's line; a block that floats with its top at the surface
  // keeps it above, clear of the depth's dimension. Lifted it sits beside the front face's upper right, on the
  // block's outline, where by the back corner it would stand under the dial's name.
  const massText = `${fmt(s.mass)} kg`;
  const mass = fig.label(block.group, [0.5, 0.64, 0.5], massText, { side: 'e', gap: 4, stage: 2, small: true, view: 'diagram' });
  fig.label(block.group, [0.5, 0.3, 0.5], massText, { side: 'e', gap: 4, stage: 2, small: true, view: 'lift' });

  // The string, the dial scale (its needle in the colour of the force it reads) and its ring.
  const hang = fig.part();
  hang.line([0, 0], [0, STRING], { pen: 'ink', width: 1.4 });
  const dial = new fig.THREE.CylinderGeometry(DIAL_R, DIAL_R, DIAL_T, 40);
  dial.rotateX(Math.PI / 2);
  dial.translate(0, dialY, 0);
  fig.solid(hang, dial, 2);
  hang.circle([0, dialY, DIAL_T / 2], DIAL_R, { pen: 'ink' });
  for (let i = 0; i <= 4; i++) {
    const turn = Math.PI / 2 - (i * 3 * Math.PI) / 8; // zero at the top, the full weight three quarters round
    const [c, sn] = [Math.cos(turn), Math.sin(turn)];
    hang.line([0.68 * DIAL_R * c, dialY + 0.68 * DIAL_R * sn, DIAL_T / 2], [0.9 * DIAL_R * c, dialY + 0.9 * DIAL_R * sn, DIAL_T / 2], { pen: 'fine', overshoot: false });
  }
  hang.circle([0, STRING + 2 * DIAL_R + RING_R], RING_R, { pen: 'ink', width: 1.6 });
  const needle = fig.part({ parent: hang.group });
  needle.line([0, 0, DIAL_T / 2 + 0.01], [0.78 * DIAL_R, 0, DIAL_T / 2 + 0.01], { pen: 'felt', idea: 'force', width: 2.2, overshoot: false });
  needle.at(0, dialY);
  fig.label(hang.group, [DIAL_R, dialY], 'scale', { side: 'e', gap: 5, tone: 'pencil', small: true });

  // The cord from the winch, and the winch's drum, which turns as it pays out and warms with its brake's heat.
  const cord = fig.part();
  cord.line([0, 0], [0, -1], { pen: 'ink', width: 1.4, overshoot: false });
  cord.at(0, drumY);
  const drum = fig.part();
  const barrel = new fig.THREE.CylinderGeometry(DRUM_R, DRUM_R, DRUM_L, 40);
  barrel.rotateX(Math.PI / 2);
  fig.washable(drum, fig.solid(drum, barrel, 2));
  drum.circle([0, 0, DRUM_L / 2], DRUM_R, { pen: 'ink' });
  for (const y of [-DRUM_R, DRUM_R]) drum.line([0, y, -DRUM_L / 2], [0, y, DRUM_L / 2], { pen: 'ink' });
  drum.at(-DRUM_R, drumY);
  const spoke = fig.part({ parent: drum.group });
  spoke.line([0, 0, DRUM_L / 2 + 0.01], [0.85 * DRUM_R, 0, DRUM_L / 2 + 0.01], { pen: 'ink', width: 1.6, overshoot: false });

  // One scale for the forces: the weight is MG of the block's side, so the weight and the buoyant force, drawn from
  // the block's centre, stay inside it and the string's pull starts at its top. Each force is named beside the middle
  // of its arrow, so mg and F_b stay inside the block and T clear of the dial: at the tips the names would sit on the
  // block's edges and the dial. mg and F_b go on the right, as lifted the centre line sits left of the front face's
  // middle; T goes on the left, clear of the mass, and its name keeps clear of the block's top while T is short.
  // While F_b acts it is drawn at least 0.006 of the figure long, above the 0.004 under which the kit hides an arrow,
  // so it shows even beside the weight of a block 40 times denser than the fluid.
  const MG = 0.45;
  const fScale = MG / start.weight;
  const least = 0.006 * fig.extent;
  const named = (text, side) => {
    const arrow = fig.arrow({ idea: 'force' });
    arrow.tag = fig.label(arrow.group, [0, 0], text, { idea: 'force', side, gap: 4 });
    return arrow;
  };
  const mg = named('mg', 'e');
  mg.tag.local.set(MG / 2, 0, 0);
  const Fb = named('F_b', 'e');
  const T = named('T', 'w');

  return {
    update(st) {
      const zb = st.bottom / a;
      const h = st.level / a;
      block.at(0, zb + 0.5);
      mass.local.y = s.outcome === 'sinks' && st.fraction === 1 ? 0.36 : 0.64;
      water.at(0, h);
      surface.at(...inFloor(h));
      const cuts = st.fraction > 0 && st.fraction < 1;
      across.show(!cuts);
      waterline.at(...inFloor(h)).show(cuts);
      hang.at(0, zb + 1);
      needle.turn(Math.PI / 2 - (1.5 * Math.PI * st.reading) / st.weight);
      cord.group.scale.y = Math.max(1e-3, drumY - (zb + 1 + ringTop));
      spoke.turn(-st.lowered / a / DRUM_R);
      drum.wash('heat', (0.8 * st.heat) / Math.max(st.total, 1e-12));
      mg.set(0, zb + 0.5, 0, -st.weight * fScale);
      const fb = st.buoyancy > 0 ? Math.max(st.buoyancy * fScale, least) : 0;
      Fb.set(0, zb + 0.5, 0, fb);
      Fb.tag.local.set(fb / 2, 0, 0);
      const pull = st.reading * fScale;
      T.set(0, zb + 1, 0, pull);
      // T's name, beside the middle of its arrow, rides at least 0.1 above the surface once the block is under it, so
      // the surface line never runs through it.
      const top = zb + 1;
      const tagAt = Math.max(pull / 2, 0.15);
      T.tag.local.set(top < h && top + tagAt < h + 0.1 ? h + 0.1 - top : tagAt, 0, 0);
    },
  };
}
