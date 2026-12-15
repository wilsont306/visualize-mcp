// The race drawn from the side: four lanes of the same slope, stepped one above the other like stadium seats so the
// four bodies never hide each other, each running out onto a level floor past a dashed finish line. Lifted, the
// lanes stand side by side across the ramp. In the free paper above the run-out, a still copy of the hoop on a
// piece of the slope carries its free-body diagram: weight, normal force and the static friction that turns it.
import { formatNumber as fmt } from '../../core/format.js';
import { rad } from '../../core/quantities.js';
import { Sketch } from '../../page/sketch/strokes.js';
import { SHAPES, rollingBody } from './physics.js';

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>a</mi><mo>=</mo><mfrac><mrow><mi>g</mi><mspace width="0.17em"/><mi>sin</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi></mrow><mrow><mn>1</mn><mo>+</mo><mi>k</mi></mrow></mfrac><mo>,</mo><mspace width="1em"/><mi>I</mi><mo>=</mo><mi>k</mi><mi>m</mi><msup><mi>r</mi><mn>2</mn></msup></mtd></mtr>
<mtr><mtd><mi>t</mi><mo>=</mo><msqrt><mfrac><mrow><mn>2</mn><mi>L</mi></mrow><mi>a</mi></mfrac></msqrt><mo>,</mo><mspace width="1em"/><mi>v</mi><mo>=</mo><msqrt><mfrac><mrow><mn>2</mn><mi>g</mi><mi>L</mi><mspace width="0.17em"/><mi>sin</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi></mrow><mrow><mn>1</mn><mo>+</mo><mi>k</mi></mrow></mfrac></msqrt></mtd></mtr>
<mtr><mtd><mfrac><msub><mi>K</mi><mtext>rot</mtext></msub><mi>K</mi></mfrac><mo>=</mo><mfrac><mi>k</mi><mrow><mn>1</mn><mo>+</mo><mi>k</mi></mrow></mfrac><mo>,</mo><mspace width="1em"/><msub><mi>μ</mi><mi>s</mi></msub><mo>≥</mo><mfrac><mi>k</mi><mrow><mn>1</mn><mo>+</mo><mi>k</mi></mrow></mfrac><mspace width="0.17em"/><mi>tan</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['a', 'acceleration down the slope', 'm/s²'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
    ['θ', 'slope angle', '°'],
    ['k', 'how far from the axle the mass sits, I/(m·r²): 2/5 solid sphere, 1/2 solid cylinder, 2/3 hollow sphere, 1 hoop', ''],
    ['I', 'moment of inertia: how hard it is to set spinning', 'kg·m²'],
    ['m', 'mass', 'kg'],
    ['r', 'radius', 'm'],
    ['t', 'time to reach the bottom', 's'],
    ['L', 'length of the slope', 'm'],
    ['v', 'speed at the bottom', 'm/s'],
    ['K_rot', 'kinetic energy in the spin', 'J'],
    ['K', 'all its kinetic energy', 'J'],
    ['μ_s', 'static friction coefficient: how hard the slope grips', ''],
  ],
  // No-break spaces keep each number with its unit and each = with its value: a line may end anywhere else.
  example(p, s) {
    return [
      `A solid sphere and a hoop, each ${fmt(p.mass)}\u00a0kg, race from rest down a ${fmt(p.slopeLength)}\u00a0m slope at ${fmt(p.slopeAngle)}°, where g\u00a0=\u00a0${fmt(p.gravity)}\u00a0m/s². Which wins, and by how much?`,
      `Solid sphere, k\u00a0=\u00a02/5: a\u00a0=\u00a0g·sin θ/(1 + k)\u00a0=\u00a0${fmt(s.accelSphere)}\u00a0m/s², so t\u00a0=\u00a0√(2L/a)\u00a0=\u00a0${fmt(s.timeSphere)}\u00a0s.`,
      `Hoop, k\u00a0=\u00a01: a\u00a0=\u00a0${fmt(s.accelHoop)}\u00a0m/s² and t\u00a0=\u00a0${fmt(s.timeHoop)}\u00a0s, so the sphere wins by ${fmt(s.timeHoop - s.timeSphere)}\u00a0s.`,
      `Both arrive with the same kinetic energy, m·g·L·sin θ\u00a0=\u00a0${fmt(rollingBody(p, 1).energy)}\u00a0J, but the hoop keeps K_rot/K\u00a0=\u00a01/2 of it in its spin, so it is slower: ${fmt(s.speedHoop)}\u00a0m/s against ${fmt(s.speedSphere)}\u00a0m/s.`,
    ];
  },
  mistakes: [
    'Thinking the heavier or bigger one wins: mass and radius cancel out; only k, how the mass is spread, decides the race.',
    'Forgetting the spin: a rolling body shares its kinetic energy between moving along and spinning, so it is slower than something sliding without friction.',
  ],
};

// The free-body diagram's sizes, in px: the weight's arrow is FBD_WEIGHT long where the paper has room (never
// under FBD_LEAST) and the heads FBD_HEAD long. The friction's arrow is drawn to scale only while that makes it
// FBD_FRICTION or more with the weight at full length: enough that, with the weight a little shorter for room, its
// shaft still shows longer than its head (which reaches back 7.3 px).
const FBD_WEIGHT = 80;
const FBD_LEAST = 36;
const FBD_HEAD = 8;
const FBD_FRICTION = 19;

// How many times longer than to scale the free-body diagram draws the friction on the hoop, a share f/(m·g) =
// sin θ/2 of its weight, when the weight is drawn weightPx long: to scale while that is at least FBD_FRICTION px
// with the weight at full length, else 2, 5, 10... times longer, as its label says.
export function frictionStretch(share, weightPx = FBD_WEIGHT) {
  if (share * FBD_WEIGHT >= FBD_FRICTION) return 1;
  return [2, 5, 10, 20, 50, 100].find((k) => share * weightPx * k >= FBD_FRICTION) ?? 100;
}

export function describe(p, s) {
  // The hoop's friction is m·a: a share a/g of its weight.
  const small = frictionStretch(s.accelHoop / p.gravity) > 1 ? '; here f is too short to draw to scale, so it is drawn longer, as its label says' : '';
  return `Side view of a race down a ${fmt(p.slopeLength)} m slope at ${fmt(p.slopeAngle)}°, in four lanes stepped one above the other: a solid sphere, a solid cylinder, a hollow sphere and a hoop, each ${fmt(p.mass)} kg, start from rest and roll without slipping onto a level floor. They reach the bottom in that order, after ${fmt(s.timeSphere)} s, ${fmt(s.timeCylinder)} s, ${fmt(s.timeHollow)} s and ${fmt(s.timeHoop)} s. Arrows show each body's velocity. Beside the race, a free-body diagram of the hoop on the slope shows its weight (mg) and the normal force (N), and the friction (f) where it touches the slope, which turns it${small}.`;
}

// Margin notes, worked from the results, with numbers kept to their units as in the worked example.
export function notes(p, s) {
  const { energy } = rollingBody(p, 1);
  const grip = p.staticFriction < 1.1 * s.frictionNeeded ? 'only just enough' : 'enough for all four';
  return [
    `The solid sphere wins in ${fmt(s.timeSphere)}\u00a0s and the hoop comes last in ${fmt(s.timeHoop)}\u00a0s. Mass and radius cancel out: only how far the mass sits from the axis (k) counts.`,
    `Each arrives with the same ${fmt(energy)}\u00a0J, but the hoop keeps half of it as spin and the solid sphere only 2/7, so the hoop is slower at the bottom: ${fmt(s.speedHoop)}\u00a0m/s against ${fmt(s.speedSphere)}\u00a0m/s. Past the finish each rolls on at that speed (the bend taken as smooth, with no rolling resistance).`,
    `Rolling without slipping at ${fmt(p.slopeAngle)}° takes μs\u00a0≥\u00a0${fmt(s.frictionNeeded)} for the hoop, less for the others; μs\u00a0=\u00a0${fmt(p.staticFriction)} is ${grip}.`,
  ];
}

// Lane i (0 in front, at the bottom) holds SHAPES[3 - i]: the hoop in front, the solid sphere at the back and top.
export function build(kit, p, { track, summary: s, horizon }) {
  const th = rad(p.slopeAngle);
  const c = Math.cos(th);
  const sn = Math.sin(th);
  const L = p.slopeLength;
  const W = L * c; // the slope's run
  const H = L * sn; // and its drop
  const r = 0.08 * L; // the race does not depend on the radius; this one reads well
  const half = Math.tan(th / 2);
  const rise = (3.1 * r) / c; // lanes 3.1r apart across the slope: the bodies and the hoop's labels never touch
  const w = 2.8 * r; // a lane's width, across the ramp
  const lip = 0.9 * r; // the slope runs on this far above the start
  const xl = -lip * c;
  const end = track.at(horizon);
  const reach = W + r * half + (end.sSphere - L); // the furthest centre: the solid sphere's, at the end
  const xr = reach + 1.3 * r; // where the lanes' floors end
  const vLen = 3 * r; // the arrow for the fastest speed
  const vScale = vLen / s.speedSphere;
  const top = H + 3 * rise; // the back lane's start
  const lengthText = `L = ${fmt(L)} m`;
  // How far, in px, the slope's length dimension stands off above the back lane's body: clear of its label's corner.
  const lengthGap = 8 + (4.2 * lengthText.length + 4) * sn + 10 * c;

  // The hoop's free-body diagram, in px about the centre of its still copy (radius R), with the weight drawn F px
  // long. Its arrows come from the track's forces while the hoop rolls down the slope: the weight and the normal
  // force from the rim, along their lines through the centre, and the friction where it touches the slope. With
  // them, the piece of slope under it, the copy's name, and the box round it all, labels included (handwriting
  // about 7 px a letter and 20 px high). The weight's and the normal force's labels sit level with their tips
  // (dy, px), so the diagram is no taller than its arrows; the friction's goes beyond its tip.
  const forces = track.at(0);
  const share = s.accelHoop / p.gravity; // the friction m·a as a share of the weight
  const R = 14;
  const fbd = (F) => {
    const k = F / forces.weight;
    const stretch = frictionStretch(share, F);
    const contact = [-R * sn, -R * c];
    const arrow = (tail, vx, vy, text, label) => ({ ends: [tail, [tail[0] + vx, tail[1] + vy]], text, label });
    const arrows = [
      arrow([0, -R], 0, -forces.weight * k, 'mg', { side: 'w', gap: 7, dy: 9 }),
      arrow([R * sn, R * c], forces.normalX * k, forces.normalY * k, 'N', { side: 'e', gap: 7, dy: -9 }),
      arrow(contact, stretch * forces.frictionX * k, stretch * forces.frictionY * k, stretch > 1 ? `f ×${stretch}` : 'f', { gap: 5 }),
    ];
    // The slope from below the copy up to the friction's tip, short of its label.
    const tip = arrows[2].ends[1];
    const up = Math.hypot(tip[0] - contact[0], tip[1] - contact[1]);
    const down = R + 20;
    const slope = [[contact[0] + down * c, contact[1] - down * sn], [contact[0] - up * c, contact[1] + up * sn]];
    // The copy's name beside it, lower as the slope steepens and N leans over it.
    const name = { text: 'hoop', at: [R, (-R * sn) / 2], side: 'e', gap: 8 };
    const box = [-R, -R, R, R];
    const take = (x0, y0, x1, y1) => {
      box[0] = Math.min(box[0], x0);
      box[1] = Math.min(box[1], y0);
      box[2] = Math.max(box[2], x1);
      box[3] = Math.max(box[3], y1);
    };
    // A label's box where the labeller puts it: beside its anchor (side 'w' or 'e'), or beyond an arrow's tip.
    const place = (text, [x, y], { side, gap, dy = 0 }, from) => {
      const [lw, lh] = [7 * text.length + 10, 20];
      let [cx, cy] = [x + (side === 'e' ? 1 : -1) * (gap + lw / 2), y + dy];
      if (!side) {
        const len = Math.hypot(x - from[0], y - from[1]);
        const [ux, uy] = [(x - from[0]) / len, (y - from[1]) / len];
        const reach = gap + (Math.abs(ux) * lw + Math.abs(uy) * lh) / 2;
        [cx, cy] = [x + ux * reach, y + uy * reach];
      }
      take(cx - lw / 2, cy - lh / 2, cx + lw / 2, cy + lh / 2);
    };
    for (const { ends: [a, b], text, label } of arrows) {
      take(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
      place(text, b, label, a);
    }
    for (const [x, y] of slope) take(x, y, x, y);
    place(name.text, name.at, name);
    return { arrows, slope, name, box };
  };

  // Bounds: the lanes, the run-out's last arrow, the length dimension, room in px for labels, and the free-body
  // diagram in the free paper above the run-out: right of the dimension's lower end, 14 px above the solid sphere
  // on its floor, so the weight's arrow does not seem to point at it. One px is extent/540 scene units, and the
  // extent depends on that room. The diagram may make the figure up to 0.79 as tall as it is wide, as the page's
  // stage grows to 0.82 of its width and so keeps the figure's size; where even that is too little, its weight's
  // arrow shortens, to FBD_LEAST px at least.
  const right = reach + r + vLen;
  const high = (unit) => top + Math.max(lip * sn, (2 * r + lengthGap * unit) * c + 6 * unit);
  let px = L / 540;
  let inset;
  let at;
  let bounds;
  for (let i = 0; i < 12; i++) {
    const [x0, y0] = [xl - 130 * px, -34 * px];
    const left = W + (2 * r + lengthGap * px) * sn + 12 * px;
    const floor = 3 * rise + 2 * r + 14 * px;
    const plainTop = high(px) + 14 * px;
    const room = (Math.max(plainTop, y0 + 0.79 * (right + 20 * px - x0)) - 6 * px - floor) / px;
    inset = fbd(FBD_WEIGHT);
    for (let F = FBD_WEIGHT - 1; F >= FBD_LEAST && inset.box[3] - inset.box[1] > room; F--) inset = fbd(F);
    const [bx0, by0, bx1, by1] = inset.box;
    const spareX = Math.max(0, right + 14 * px - left - (bx1 - bx0) * px);
    const spareY = Math.max(0, plainTop - 6 * px - floor - (by1 - by0) * px);
    at = [left + spareX / 2 - bx0 * px, floor + spareY / 2 - by0 * px];
    bounds = [x0, y0, Math.max(right + 20 * px, at[0] + (bx1 + 6) * px), Math.max(plainTop, at[1] + (by1 + 6) * px)];
    px = Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1]) / 540;
  }
  const dimOff = 2 * r + lengthGap * px;
  const fig = kit.figure({ mode: 'fold', bounds, foldAt: 0, depth: 2 * w, metresPerUnit: 1, seed: 'rolling' });
  const { THREE } = fig;

  // A line drawn at two depths with the same hand, so while the figure is flat the two are one line.
  let twins = 0;
  const twin = (part, a, b, z1, z2) => {
    const seed = (fig.seed + 977 * ++twins) >>> 0;
    for (const z of [z1, z2]) {
      const sk = new Sketch(seed, fig.unit, fig.colours);
      sk.line([a[0], a[1], z], [b[0], b[1], z], part.style({ pen: 'ink' }));
      part.sketch.strokes.push(...sk.strokes);
    }
  };

  // The centre of a body that has gone s along its lane (floor at y0), and how far it has rolled in the drawing.
  // The physics bend is smooth; the drawn one is a corner, where the centre meets the floor's line at r·tan(θ/2).
  const run = L - r * half;
  const centre = (s, y0) => {
    if (s < L) {
      const d = (s * run) / L;
      return [d * c + r * sn, H + y0 - d * sn + r * c, d];
    }
    return [W + r * half + s - L, y0 + r, run + s - L];
  };

  // The printed page: the floor and the slope's length above the back lane.
  fig.paper.surface([bounds[0] + 40 * px, 0], [bounds[2] - 6 * px, 0], { side: -1 });
  fig.paper.dim([0, top], [W, 3 * rise], lengthText, { offset: dimOff, label: { side: 'c' } });

  const lanes = SHAPES.map((shape, j) => {
    const i = SHAPES.length - 1 - j;
    const y0 = i * rise;
    const z = (1.5 - i) * w;
    const zf = z + w / 2;
    const zb = z - w / 2;
    const apex = [xl, H + y0 + lip * sn];
    const below = i === 0 ? 0 : H + (i - 1) * rise + lip * sn; // the apex of the lane in front
    const foot = [W, y0];
    const part = fig.part();
    const outline = i === 0 ? [[xl, 0], foot, apex] : [[xl, 0], [xr, 0], [xr, y0], foot, apex];
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: w, bevelEnabled: false });
    geometry.translate(0, 0, zb);
    fig.solid(part, geometry, 2);
    // Outlines: the lane's top at its front and back, the left edge where it shows above the lane in front (and the
    // back of the stack), the edges across the lane, and its front face down to the lane in front.
    twin(part, apex, foot, zf, zb);
    twin(part, [xl, below], apex, zf, -2 * w);
    part.line([xl, apex[1], zf], [xl, apex[1], zb]);
    part.line([W, y0, zf], [W, y0, zb]);
    if (i === 0) part.line([xl, 0, zf], [W, 0, zf]);
    if (i === 1) part.line([W, 0, zf], [xr, 0, zf]);
    if (i > 0) {
      twin(part, foot, [xr, y0], zf, zb);
      part.line([xr, y0, zf], [xr, y0, zb]);
      part.line([xr, y0 - rise, zf], [xr, y0, zf]);
      part.dashed([W, y0 - rise, zf], [W, y0, zf], { dash: 6 }); // the finish line, down this lane's riser
    }
    // Its name beside its start in the diagram; lifted, the stack's side would be behind it, so at its far end (for
    // the front lane, which has no raised floor, under the middle of its run-out).
    fig.label(part.group, [xl, H + y0 + r, z], shape.name, { side: 'w', gap: 8, stage: 2, view: 'diagram' });
    if (i > 0) fig.label(part.group, [xr, y0, zf], shape.name, { side: 'e', gap: 8, stage: 2, view: 'lift' });
    else fig.label(part.group, [(W + xr) / 2, 0, zf], shape.name, { side: 's', gap: 8, stage: 2, view: 'lift' });
    return { key: shape.key, i, y0, z, zf, part, ...body(fig, shape.key, r), v: fig.arrow({ idea: 'velocity', label: 'v', from: r }) };
  });

  // The slope's angle on the front lane's face, and the finish line's name under the floor.
  const front = lanes[lanes.length - 1];
  const arc = 60 * px;
  front.part.arc([W, 0, front.zf], arc, Math.PI - th, Math.PI, { pen: 'fine' });
  const angle = `θ = ${fmt(p.slopeAngle)}°`;
  // Its label goes on the wedge's middle line, as near the foot as it can while clear of the arc, the slope and the
  // floor (half-size hw by hh, roughly) and inside the face; under the floor when that is too far or does not fit,
  // and then the finish line's name steps aside to the right, so the two do not read as one phrase.
  const hw = (4.2 * angle.length + 4) * px;
  const hh = 10 * px;
  const [hs, hc] = [Math.sin(th / 2), Math.cos(th / 2)];
  const d = Math.max((hh * c + hw * sn) / hs, (hh + 2 * px) / hs, arc + hw * hc + hh * hs + 4 * px);
  const inside = d < 2.2 * arc && d * hc + hw < W - xl - 4 * px;
  if (inside) fig.label(front.part.group, [W - d * hc, d * hs, front.zf], angle, { side: 'c', stage: 2 });
  else fig.label(front.part.group, [W - arc, 0, front.zf], angle, { side: 's', gap: 12, stage: 2 });
  fig.label(front.part.group, [W, 0, front.zf], 'finish', { side: inside ? 's' : 'se', gap: 12, tone: 'pencil', small: true, stage: 2 });

  // The free-body diagram, still, on the printed page: the hoop's copy (outlined inside and out, with its mark) on
  // its piece of slope, its name, and the three forces.
  const P = ([x, y]) => [at[0] + x * px, at[1] + y * px];
  const ink = { pen: 'ink', stage: 2 };
  fig.paper.circle(P([0, 0]), R * px, ink);
  fig.paper.circle(P([0, 0]), (R - 4) * px, ink);
  fig.paper.arc(P([0, 0]), (R - 2) * px, 0.75 * Math.PI - 0.3, 0.75 * Math.PI + 0.3, { pen: 'felt', width: 3, stage: 2 });
  fig.paper.surface(P(inset.slope[0]), P(inset.slope[1]), { ...ink, side: 1 });
  fig.paper.label(inset.name.text, P(inset.name.at), { side: 'e', gap: inset.name.gap, stage: 2 });
  for (const { ends, text, label } of inset.arrows) {
    const [a, b] = ends.map(P);
    const pen = { pen: 'felt', idea: 'force', width: 2.6, stage: 3 };
    fig.paper.line(a, b, { ...pen, overshoot: false });
    fig.paper.head(b, Math.atan2(b[1] - a[1], b[0] - a[0]), { ...pen, size: FBD_HEAD });
    const anchor = P([ends[1][0], ends[1][1] + (label.dy ?? 0)]);
    fig.paper.label(text, anchor, { idea: 'force', stage: 3, gap: label.gap, ...(label.side ? { side: label.side } : { away: a, side: 'n' }) });
  }

  return {
    update(st) {
      for (const lane of lanes) {
        const along = st[`s${lane.key}`];
        const [x, y, rolled] = centre(along, lane.y0);
        lane.body.at(x, y, lane.z);
        lane.spin.turn(-rolled / r);
        lane.body.wash('kinetic', 0.8 * Math.min(1, along / L));
        lane.v.set(x, y, st[`vx${lane.key}`] * vScale, st[`vy${lane.key}`] * vScale);
        lane.v.group.position.z = lane.z; // set() leaves the arrow at z = 0
      }
    },
  };
}

// Each body as its own shape: body is the part that moves, spin the part that turns as it rolls, with a mark on
// it to show the turning.
function body(fig, key, r) {
  const { THREE } = fig;
  if (key === 'Sphere') {
    const ball = fig.ball({ r });
    // A stripe from the front pole to the rim: flat it is a spoke, lifted it curves over the front of the ball.
    ball.path(meridian(r, 0), { pen: 'ink', width: 1.6 });
    return { body: ball, spin: ball };
  }
  if (key === 'Hollow') {
    // A thin shell with a round window cut in its front: lifted, the window shows the hollow inside; flat, its rim
    // is a circle inside the outline.
    const shell = fig.part();
    const cap = 0.62;
    const geometry = new THREE.SphereGeometry(r, 48, 24, 0, 2 * Math.PI, cap, Math.PI - cap);
    geometry.rotateX(Math.PI / 2); // the window, cut round the +y pole, now faces the front
    const material = fig.solid(shell, geometry, 2);
    material.side = THREE.DoubleSide;
    fig.washable(shell, material);
    shell.sketch.ring(r, { pen: 'ink', width: 2.2, stage: 2 });
    shell.circle([0, 0, r * Math.cos(cap)], r * Math.sin(cap), { pen: 'ink', width: 1.6 });
    shell.path(meridian(r, cap), { pen: 'ink', width: 1.6 });
    return { body: shell, spin: shell };
  }
  const outer = fig.part();
  const spin = fig.part({ parent: outer.group });
  if (key === 'Cylinder') {
    // A short drum, its axis across the lane, outlined at both rims, with an axle and a spoke on its front face.
    const len = 1.3 * r;
    const geometry = new THREE.CylinderGeometry(r, r, len, 48, 1);
    geometry.rotateX(Math.PI / 2);
    fig.washable(outer, fig.solid(spin, geometry, 2));
    const seed = (fig.seed + 4111) >>> 0;
    for (const z of [len / 2, -len / 2]) {
      const sk = new Sketch(seed, fig.unit, fig.colours);
      sk.circle([0, 0, z], r, spin.style({ pen: 'ink' }));
      spin.sketch.strokes.push(...sk.strokes);
    }
    spin.circle([0, 0, len / 2], 0.13 * r, { pen: 'ink' });
    spin.line([0.13 * r, 0, len / 2], [r, 0, len / 2], { pen: 'ink', width: 1.6 });
    // The side's outline from rim to rim, where it turns away from the lifted view (the camera's pitch 0.5 and
    // yaw -0.36 in camera.js). Flat, these lines shrink to points.
    const side = Math.atan2(Math.cos(0.5) * Math.sin(0.36), Math.sin(0.5));
    for (const a of [side, side + Math.PI]) {
      outer.line([r * Math.cos(a), r * Math.sin(a), len / 2], [r * Math.cos(a), r * Math.sin(a), -len / 2], { pen: 'ink' });
    }
    return { body: outer, spin };
  }
  // The hoop: a thin ring, outlined inside and out, with a painted mark on its front.
  const tube = 0.1 * r;
  fig.washable(outer, fig.solid(spin, new THREE.TorusGeometry(r - tube, tube, 10, 64), 2));
  spin.circle([0, 0, 0], r, { pen: 'ink' });
  spin.circle([0, 0, 0], r - 2 * tube, { pen: 'ink' });
  spin.arc([0, 0, tube], r - tube, -0.3, 0.3, { pen: 'felt', width: 3 });
  return { body: outer, spin };
}

// Points along a sphere's meridian in the xz plane, from angle a0 off the front pole down to the rim.
function meridian(r, a0) {
  const points = [];
  for (let n = 0; n <= 8; n++) {
    const a = a0 + ((Math.PI / 2 - a0) * n) / 8;
    points.push([r * Math.sin(a), 0, r * Math.cos(a)]);
  }
  return points;
}
