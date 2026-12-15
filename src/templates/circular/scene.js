// A conical pendulum as a textbook draws it: side on, the string at θ from the vertical and the circle seen
// edge-on, with θ, L, r and h marked. On the ball: the string's pull T, the weight mg and their sum F_net, which
// points at the centre of the circle; a dashed copy of mg closes the force triangle. Lifted, the ball goes round
// its circle in 3D under a stand and its arrows turn with it.
import { formatNumber as fmt } from '../../core/format.js';

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>T</mi><mspace width="0.17em"/><mi>cos</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi><mo>=</mo><mi>m</mi><mi>g</mi><mo>,</mo><mspace width="1em"/><mi>T</mi><mspace width="0.17em"/><mi>sin</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi><mo>=</mo><mfrac><mrow><mi>m</mi><msup><mi>v</mi><mn>2</mn></msup></mrow><mi>r</mi></mfrac></mtd></mtr>
<mtr><mtd><mi>r</mi><mo>=</mo><mi>L</mi><mspace width="0.17em"/><mi>sin</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi><mo>,</mo><mspace width="1em"/><msub><mi>t</mi><mtext>lap</mtext></msub><mo>=</mo><mn>2</mn><mi>π</mi><msqrt><mfrac><mrow><mi>L</mi><mspace width="0.17em"/><mi>cos</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi></mrow><mi>g</mi></mfrac></msqrt></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['T', "string tension: the string's pull on the ball", 'N'],
    ['θ', 'angle of the string from straight down', '°'],
    ['m', 'mass of the ball', 'kg'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
    ['v', 'speed of the ball', 'm/s'],
    ['r', 'radius of the circle', 'm'],
    ['L', 'length of the string', 'm'],
    ['t_lap', 'time for one lap', 's'],
  ],
  example(p, s) {
    return [
      `A ${fmt(p.mass)} kg ball on a ${fmt(p.length)} m string goes round in a circle with the string at ${fmt(p.coneAngle)}° from straight down, where g = ${fmt(p.gravity)} m/s². How long is a lap, and how hard does the string pull?`,
      `The circle's radius is r = L·sin θ = ${fmt(s.radius)} m.`,
      `One lap: t_lap = 2π·√(L·cos θ / g) = ${fmt(s.period)} s, so the ball moves at v = 2πr / t_lap = ${fmt(s.speed)} m/s.`,
      `The string pulls with T = m·g / cos θ = ${fmt(s.tension)} N, more than the ${fmt(s.weight)} N weight.`,
    ];
  },
  mistakes: [
    'Adding a separate "centripetal force" to the string and gravity: the centripetal force is just the sideways part of the string\'s pull.',
    'Thinking a heavier ball goes round slower or faster: at the same angle the mass cancels out of the lap time.',
  ],
};

export function describe(p, s) {
  return `Side view of a conical pendulum: a ${fmt(p.mass)} kg ball on a ${fmt(p.length)} m string, going round a horizontal circle of radius ${fmt(s.radius)} m, ${fmt(s.coneHeight)} m below the pivot, with the string ${fmt(p.coneAngle)}° from the vertical. One lap takes ${fmt(s.period)} s at ${fmt(s.speed)} m/s. Arrows show the string's pull T (${fmt(s.tension)} N), the weight mg (${fmt(s.weight)} N) and their sum F_net (${fmt(s.centripetalForce)} N), which points at the centre of the circle, and the velocity v. Lifted, the ball goes round in 3D.`;
}

// Margin notes, worked from the results.
export function notes(p, s, { track }) {
  const st = track.at(0);
  return [
    `The string's ${fmt(s.tension)} N pull holds up the ${fmt(s.weight)} N weight and gives the ${fmt(s.centripetalForce)} N inward force that turns the ball.`,
    `Only h = ${fmt(s.coneHeight)} m and g set the lap, ${fmt(s.period)} s whatever the mass: quicker than the ${fmt(s.smallAnglePeriod)} s of a tiny cone on this string.`,
    `With no drag the string pulls across the motion and does no work, so the ${fmt(st.kinetic)} J kinetic and ${fmt(st.potential)} J potential stay put.`,
  ];
}

const LINE = 18; // px: the height of a label
const width = (text) => 6.6 * [...text].length + 2; // px: a little over a hand-lettered label's width

// Where everything goes, in metres: the pivot at the origin, x across the page, y up, z out of it. Labels get
// room in CSS pixels of px metres each, the size of a pixel once the page fits the figure into the 461 × 368 px
// it has on a 1000 px wide page (the tighter of the two widths it is drawn at), found by trying. The diagram's
// labels sit where no moving part goes: θ and L just off the cone's sides, r past the circle's end, h to the left.
export function layout(p, s) {
  const L = p.length;
  const th = (p.coneAngle * Math.PI) / 180;
  const sn = Math.sin(th);
  const cs = Math.cos(th);
  const r = s.radius;
  const h = s.coneHeight;
  const rb = 0.05 * L;
  // One scale for the forces: the string's pull, the biggest, is drawn 0.42 L long, unless that leaves the weight
  // shorter than 0.2 L. The speed never changes, so the velocity arrow just gets a length that reads.
  const fScale = Math.max((0.42 * L) / s.tension, (0.2 * L) / s.weight);
  const [tLen, fLen, wLen] = [s.tension, s.centripetalForce, s.weight].map((f) => fScale * f);
  const vLen = Math.min(0.35 * L, Math.max(0.15 * L, 0.6 * r));
  const vReach = Math.hypot(r, rb + vLen); // furthest the tip of v gets from the axis
  const text = { theta: `θ = ${fmt(p.coneAngle)}°`, L: `L = ${fmt(L)} m`, r: `r = ${fmt(r)} m`, h: `h = ${fmt(h)} m` };
  const tTip = L - rb - tLen; // from the pivot to T's tip, along the string
  // Lifted, a stand holds the pivot: an upright straight behind the circle, clear of the ball, with an arm along
  // to the pivot. Behind a narrow cone it stands further back, so the labels beside the string stay clear of it.
  const thick = 0.04 * L;
  const back = Math.max(r + rb + 0.05 * L, 0.52 * L) + thick; // the upright's centre, this far behind the axis

  const place = (px) => {
    // θ's arc runs from the axis to the cone's left side, where the string only is half a lap on. Its label is
    // pushed off that side at right angles, and down it as far as it takes to clear the ceiling.
    const arc = Math.min(0.2 * L, 0.5 * h);
    const thetaReach = 6 + (cs * width(text.theta)) / 2 + (sn * LINE) / 2;
    const thetaAlong = Math.max(arc, ((sn * thetaReach + LINE / 2 + 4) * px) / cs);
    const thetaAt = [-thetaAlong * sn, -thetaAlong * cs];
    const thetaLeft = thetaAt[0] - (cs * thetaReach + width(text.theta) / 2) * px;
    // T's label goes inside the cone, past its tip, where the cone is wide enough for it, else outside the cone.
    const tInside = tTip * sn >= 30 * px;
    // v's out-of-the-page tag goes above the ball where the string leaves it low enough to clear it, else right.
    const vAbove = 14 * px * cs <= (rb + 3 * px) * sn;
    // L beside the string where it starts the lap, off the cone's right side: halfway down, or a third of the way
    // when T's label is outside the cone too, or as far down as it takes to clear the ceiling.
    const lReach = 8 + (cs * width(text.L)) / 2 + (sn * LINE) / 2;
    const lAlong = Math.max(tInside ? 0.5 * L : 0.3 * L, ((sn * lReach + LINE / 2 + 4) * px) / cs);
    const lAt = [lAlong * sn, -lAlong * cs];
    const lRight = lAt[0] + (cs * lReach + width(text.L) / 2) * px;
    // h left of the cone and of θ's label, its label further left; r along the left half of the circle,
    // labelled past its end just below the line, clear of the ball.
    const hx = Math.min(-r - 0.12 * L, thetaLeft - 10 * px);
    const rAt = [-r - rb, -h - 13 * px];
    const left = Math.min(hx - (4 + width(text.h)) * px, rAt[0] - (4 + width(text.r)) * px, -vReach - 12 * px);
    const right = Math.max(lRight, r + rb + (vAbove ? 14 : 40) * px, vReach + 12 * px);
    const low = -h - rb - wLen - (LINE / 2 + 4) * px; // below the weight arrow, its label beside the tip
    return {
      bounds: [left - 6 * px, low, right + 6 * px, 10 * px],
      arc,
      thetaAt,
      thetaAway: [thetaAt[0] + cs * L, thetaAt[1] - sn * L],
      tInside,
      vAbove,
      lAt,
      lAway: [lAt[0] - cs * L, lAt[1] - sn * L],
      hx,
      rAt,
      px,
    };
  };
  let at = place(L / 200);
  for (let i = 0; i < 6; i++) {
    const [x0, y0, x1, y1] = at.bounds;
    at = place(Math.max((x1 - x0) / 461, (y1 - y0) / 368));
  }

  const floor = at.bounds[1];
  const posts = [
    { at: [-thick, floor, -back - thick], size: [2 * thick, -floor + thick, 2 * thick] },
    { at: [-thick, 0, -back - thick], size: [2 * thick, thick, back + 2 * thick] },
  ];
  const depth = Math.max(vReach, back + thick) + 0.02 * L; // only as deep as the circle and the stand need
  return { ...at, text, rb, tLen, fLen, wLen, vLen, depth, posts };
}

// An arrow for a vector that keeps its size but turns in 3D: drawn once along +x at its length, then turned with
// aim() to point along the vector. Its label goes beyond the tip, or beside it (away from `away`) for an arrow
// that runs along a line.
function arrow3(fig, { idea, label, length, dash = 0, away = [0, 0], side = 'n', view = 'both' }) {
  const part = fig.part({ stage: 3 });
  part.line([0, 0], [length, 0], { pen: 'felt', idea, width: 2.6, overshoot: false, dash });
  part.head([length, 0], 0, { pen: 'felt', idea, width: 2.6, size: 11 });
  part.onTop = true; // drawn over the solids, as annotations are
  fig.label(part.group, [length, 0], label, { idea, stage: 3, away, side, gap: 5, view });
  return part;
}

// Seen flat, a sideways arrow shrinks to a dot when it points nearly straight out of the page or into it. Then
// the diagram names it beside the ball instead, with ⊙ or ⊗ as textbooks do, on a side of the ball that the other
// arrows and the dimensions leave free; otherwise above its tip, off the circle's line, on the side away from its
// tail when `lean` is set. Its own label serves the 3D view.
const RIM = { n: [0, 1], e: [1, 0], ne: [Math.SQRT1_2, Math.SQRT1_2], nw: [-Math.SQRT1_2, Math.SQRT1_2], sw: [-Math.SQRT1_2, -Math.SQRT1_2] };
function flatTags(fig, ball, arrow, { idea, label, length, out, into, lean = false }) {
  const tag = (parent, at, text, o) => {
    const part = fig.part({ parent, stage: 3 });
    return { part, label: fig.label(part.group, at, text, { idea, stage: 3, view: 'diagram', ...o }) };
  };
  const rim = (side) => RIM[side].map((k) => k * ball.radius);
  const tip = tag(arrow.group, [length, 0], label, { side: 'n', gap: lean ? 12 : 5 });
  const outOf = tag(ball.group, rim(out), `${label} ⊙`, { side: out, gap: 6 });
  const inTo = tag(ball.group, rim(into), `${label} ⊗`, { side: into, gap: 6 });
  return (d) => {
    tip.part.show(Math.abs(d[2]) <= 0.9);
    if (lean) tip.label.side = d[0] < 0 ? 'nw' : 'ne';
    outOf.part.show(d[2] > 0.9);
    inTo.part.show(d[2] < -0.9);
  };
}

export function build(kit, p, { track, summary: s }) {
  const L = p.length;
  const r = s.radius;
  const h = s.coneHeight;
  const th = (p.coneAngle * Math.PI) / 180;
  const at = layout(p, s);
  const { rb, tLen, fLen, wLen, vLen, text } = at;
  const floor = at.bounds[1];
  const fig = kit.figure({ mode: 'fold', bounds: at.bounds, depth: at.depth, seed: 'circular' });
  // The scale note goes just under the bottom left corner: lifted, that is in front of the table, clear of the circle.
  fig.gridNote.local.set(at.bounds[0] + (width(fig.gridNote.text) / 2) * at.px, floor, 0);
  fig.gridNote.side = 's';

  // The printed diagram: ceiling and pivot, θ at the pivot, L beside the string, r along the circle seen edge-on
  // and h, the height of the cone, out to the left.
  fig.paper.surface([at.hx - 8 * at.px, 0], [0.12 * L + 0.4 * r, 0], { side: 1 });
  fig.paper.circle([0, 0], 0.014 * L, { pen: 'ink' });
  fig.paper.arc([0, 0], at.arc, -Math.PI / 2 - th, -Math.PI / 2, { pen: 'fine' });
  fig.paper.label(text.theta, at.thetaAt, { away: at.thetaAway, gap: 6 });
  fig.paper.label(text.L, at.lAt, { away: at.lAway, gap: 8, tone: 'pencil' });
  fig.paper.dim([-r, -h], [0, -h], '');
  fig.paper.label(text.r, at.rAt, { side: 'w', gap: 4, tone: 'pencil' });
  fig.paper.dashed([-r, -h], [at.hx - 3 * at.px, -h]);
  fig.paper.dim([at.hx, 0], [at.hx, -h], text.h, { label: { side: 'w', gap: 4 } });

  // The cone in 3D: its axis, its two sides that face the page, and the circle the ball goes round, from the track.
  const ring = [];
  const along = [];
  for (let i = 0; i <= 96; i++) {
    const st = track.at((s.period * i) / 96);
    ring.push([st.x, st.y, st.z]);
    along.push(i / 96);
  }
  fig.plane.dashed([0, 0], [0, -h]);
  fig.plane.dashed([0, 0, 0], ring[0]);
  fig.plane.dashed([0, 0, 0], ring[48]);
  fig.plane.path(ring, { pen: 'pencil', dash: 9 });
  const trail = fig.trail(ring, { along, pen: 'ink', width: 1.7 });
  for (const post of at.posts) fig.post(post);

  // The moving parts. T's label sits past its tip, off the string's line and above F_net's, or outside the cone
  // where that is too narrow.
  const string = fig.part();
  string.line([0, 0], [L - rb, 0], { pen: 'ink', width: 2.1 });
  const shadow = fig.footprint({ half: [rb, rb] });
  const ball = fig.ball({ r: rb });
  const T = arrow3(fig, { idea: 'force', label: 'T', length: tLen, away: at.tInside ? [0.6 * tLen, -0.48 * tLen] : [0.88 * tLen, 0.4 * tLen] });
  const F = arrow3(fig, { idea: 'force', label: 'F_{net}', length: fLen, dash: 7, view: 'lift' });
  const W = arrow3(fig, { idea: 'force', label: 'mg', length: wLen, away: null, side: 'e' });
  const v = arrow3(fig, { idea: 'velocity', label: 'v', length: vLen, view: 'lift' });
  // v comes out of the page with the ball at the right (its tag beside the ball, or above it when the string is
  // low) and goes in at the left (clear of h, below it), where F_net points across the page; F_net goes in with
  // the ball at the front and comes out at the back, where the circle runs across the page and v points left or
  // right, so its tag sits above, away from v. Across the page, F_net's tag leans off the closing line, outside
  // the force triangle.
  const faceV = flatTags(fig, ball, v, { idea: 'velocity', label: 'v', length: vLen, out: at.vAbove ? 'n' : 'e', into: 'sw' });
  const faceF = flatTags(fig, ball, F, { idea: 'force', label: 'F_{net}', length: fLen, out: 'nw', into: 'ne', lean: true });
  const closing = fig.part(); // mg again, from the tip of T down to the tip of F_net: T + mg = F_net
  closing.dashed([0, 0], [0, wLen]);

  // Turns a part so that its +x runs from `from` along the direction d, with its y across the page so that
  // arrowheads open where both views see them.
  const { THREE } = fig;
  const basis = new THREE.Matrix4();
  const ux = new THREE.Vector3();
  const uy = new THREE.Vector3();
  const uz = new THREE.Vector3();
  const aim = (part, from, d) => {
    ux.set(d[0], d[1], d[2]).normalize();
    uy.set(-ux.y, ux.x, 0);
    if (uy.lengthSq() < 1e-12) uy.set(0, 1, 0);
    uy.normalize();
    uz.crossVectors(ux, uy);
    basis.makeBasis(ux, uy, uz);
    part.group.quaternion.setFromRotationMatrix(basis);
    part.group.position.set(from[0], from[1], from[2]);
  };

  return {
    update(st) {
      const dT = [st.tx / st.tension, st.ty / st.tension, st.tz / st.tension];
      const dF = [st.fx / st.net, 0, st.fz / st.net];
      const dv = [st.vx / st.speed, 0, st.vz / st.speed];
      const go = (d, k) => [st.x + k * d[0], st.y + k * d[1], st.z + k * d[2]];
      const grip = go(dT, rb); // where the string meets the ball
      aim(string, [0, 0, 0], [st.x, st.y, st.z]);
      ball.at(st.x, st.y, st.z).wash('kinetic', (0.8 * st.kinetic) / st.total);
      shadow.at(st.x, floor - st.z); // on the table under the ball once the drawing stands up
      aim(T, grip, dT);
      aim(F, grip, dF);
      aim(W, [st.x, st.y - rb, st.z], [0, -1, 0]);
      aim(v, go(dv, rb), dv);
      closing.at(grip[0] + fLen * dF[0], grip[1], grip[2] + fLen * dF[2]);
      faceV(dv);
      faceF(dF);
      trail.reveal(Math.min(1, st.t / s.period));
    },
  };
}
