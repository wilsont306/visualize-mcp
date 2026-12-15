// A glancing collision seen from above, as a textbook draws it: A's line passing b above B's centre, both balls
// dashed where they touch, the line of centres, the paths in and out and the angle each ball turns through. Lifted,
// the plane of motion rises off the page with the balls on it, and the printed diagram stays below as its plan.
import { formatNumber as fmt } from '../../core/format.js';
import { rad } from '../../core/quantities.js';
import { collision2dSetup } from './physics.js';

const sub = (base, s) => `<msub><mi>${base}</mi><mi>${s}</mi></msub>`;
// Vectors are the bold letters 𝐮 and 𝐯 themselves: MathML Core draws mathvariant="bold" as a plain letter.
const after = (s) => `<msubsup><mi>𝐯</mi><mi>${s}</mi><mo>′</mo></msubsup>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['m_A', 'mass of ball A, the one moving at the start', 'kg'],
    ['m_B', 'mass of ball B, at rest at the start', 'kg'],
    ['𝐮', "A's velocity before the hit: a speed and a direction", 'm/s'],
    ['u', "A's speed before the hit: the size of 𝐮", 'm/s'],
    ['𝐯′_A', "A's velocity after the hit", 'm/s'],
    ['𝐯′_B', "B's velocity after the hit", 'm/s'],
    ['J', 'impulse: the push of the hit, along the line through the centres', 'N·s'],
    ['e', 'restitution: how bouncy the hit is (1 bouncy, 0 sticky)', ''],
    ['φ', "angle between A's path and the line through the centres as they touch", '°'],
    ['b', "how far A's path passes from B's centre", 'm'],
    ['r_A', 'radius of ball A', 'm'],
    ['r_B', 'radius of ball B', 'm'],
  ],
  example(p, s) {
    return [
      `Ball A (${fmt(p.mass1)} kg) moving at ${fmt(p.velocity1)} m/s hits ball B (${fmt(p.mass2)} kg), at rest, off-centre: b = ${fmt(p.impactParameter)}·(r_A + r_B), and e = ${fmt(p.restitution)}. Where do they go?`,
      `sin φ = b / (r_A + r_B) = ${fmt(p.impactParameter)}, so φ = ${fmt(s.angleB)}°: B is pushed off along the line through the centres, at ${fmt(s.angleB)}° to A's path.`,
      `J = (1 + e)·m_A·m_B·u·cos φ / (m_A + m_B) = ${fmt(s.impulse)} N·s, so B leaves at J / m_B = ${fmt(s.speedB)} m/s.`,
      `A turns through ${fmt(s.angleA)}° and goes on at ${fmt(s.speedA)} m/s. Momentum along x is ${fmt(s.momentumBefore)} kg·m/s before and ${fmt(s.momentumAfterX)} kg·m/s after, and ${fmt(s.momentumAfterY, s.momentumBefore)} across.`,
    ];
  },
  mistakes: [
    'Adding speeds instead of momenta: momentum has a direction, so the x parts and the y parts each add up on their own.',
    "Thinking the paths always part at 90°: that happens only when A's mass is e times B's, as with equal masses in a perfectly bouncy (e = 1) hit.",
  ],
};

// What the printed diagram marks: angles big enough to see, and b unless A's line runs nearly through B's centre.
const marked = (angle) => angle !== null && angle >= 3 && angle <= 177;
const nearHeadOn = (p) => p.impactParameter < 0.25;
// A ball's velocity arrow is drawn when it is at least 5% of the fastest; shorter, it would be a blot.
const drawn = (speed, fastest) => speed >= 0.05 * fastest;

// Label sizes in px (measured on the page, rounded up): the angle marks, the line of centres, b, an arrow's name.
const ANGLE_LABEL = [80, 22];
const LINE_LABEL = [86, 16];
const B_LABEL = [86, 19];
const ARROW_LABEL = [26, 22];

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd>${sub('m', 'A')}<mi>𝐮</mi><mo>=</mo>${sub('m', 'A')}${after('A')}<mo>+</mo>${sub('m', 'B')}${after('B')}</mtd></mtr>
<mtr><mtd><mi>J</mi><mo>=</mo><mfrac><mrow><mo>(</mo><mn>1</mn><mo>+</mo><mi>e</mi><mo>)</mo>${sub('m', 'A')}${sub('m', 'B')}</mrow><mrow>${sub('m', 'A')}<mo>+</mo>${sub('m', 'B')}</mrow></mfrac><mi>u</mi><mspace width="0.17em"/><mi>cos</mi><mo>⁡</mo><mspace width="0.17em"/><mi>φ</mi><mo>,</mo><mspace width="1em"/><mi>sin</mi><mo>⁡</mo><mspace width="0.17em"/><mi>φ</mi><mo>=</mo><mfrac><mi>b</mi><mrow>${sub('r', 'A')}<mo>+</mo>${sub('r', 'B')}</mrow></mfrac></mtd></mtr>
</mtable></math>`;

// The numbers the figure prints beside b and the angle arcs (build() runs only in a browser, so tests read them here).
export function figureLabels(p, s) {
  const c = collision2dSetup(p);
  return { b: `b = ${fmt(100 * c.b)} cm`, angleA: `θ_A = ${fmt(s.angleA)}°`, angleB: `θ_B = ${fmt(s.angleB)}°` };
}

export function describe(p, s) {
  const c = collision2dSetup(p);
  const from = c.s > 0 ? 'from the left' : 'from the right';
  const aim = p.impactParameter === 0 ? 'aimed at its centre' : `on a line b = ${fmt(100 * c.b)} cm from its centre (${fmt(p.impactParameter)} of the two radii added)`;
  let a = `A moves on at ${fmt(s.speedA)} m/s, turned ${fmt(s.angleA)}° from its first direction`;
  if (s.angleA === null) a = 'A stops';
  else if (s.angleA === 0) a = `A goes straight on at ${fmt(s.speedA)} m/s`;
  else if (s.angleA === 180) a = `A bounces straight back at ${fmt(s.speedA)} m/s`;
  let b = `B leaves at ${fmt(s.speedB)} m/s, ${fmt(s.angleB)}° to the other side`;
  if (s.angleB === null) b = 'B stays at rest';
  else if (s.angleB === 0) b = `B leaves straight ahead at ${fmt(s.speedB)} m/s`;
  const shown = ['the paths', 'both balls where they touch', 'the line of centres'];
  if (!nearHeadOn(p)) shown.push('the offset b');
  const angles = [['θA', s.angleA], ['θB', s.angleB]].filter(([, angle]) => marked(angle)).map(([name]) => name);
  if (angles.length > 0) shown.push(`the angle${angles.length > 1 ? 's' : ''} ${angles.join(' and ')}`);
  const list = `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
  const fastest = Math.max(c.U, s.speedA, s.speedB);
  const moving = [['A', s.speedA], ['B', s.speedB]].filter(([, v]) => drawn(v, fastest)).map(([name]) => `${name}'s`);
  const arrows = `Arrows show A's velocity before the impact${moving.length > 0 ? `, and ${moving.join(' and ')} after it` : ''}.`;
  return `Top view of ball A (${fmt(p.mass1)} kg) coming in ${from} at ${fmt(c.U)} m/s towards ball B (${fmt(p.mass2)} kg, at rest), ${aim}, with restitution e = ${fmt(p.restitution)}. After the impact ${a}, and ${b}. The printed diagram shows ${list}. ${arrows}`;
}

// Margin notes, worked from the results.
export function notes(p, s, { track, horizon }) {
  const c = collision2dSetup(p);
  const end = track.at(horizon);
  let momentum = `Along x the momentum stays ${fmt(s.momentumBefore)} kg·m/s; across, A's ${fmt(end.pAy)} kg·m/s and B's ${fmt(end.pBy)} kg·m/s add up to zero, as before the impact.`;
  if (s.angleB === null) momentum = `A keeps all ${fmt(s.momentumBefore)} kg·m/s of momentum and B stays at rest.`;
  else if (p.impactParameter === 0) momentum = `Head-on, nothing moves across A's line, so this is the one-dimensional collision: ${fmt(s.momentumBefore)} kg·m/s of momentum before and after.`;
  let angles;
  if (s.angleB === null) angles = 'A only grazes B: no push along the line of centres, so A goes on in a straight line.';
  else if (s.angleA === null) angles = "A stops dead and B carries all the momentum on, because A's mass is e times B's.";
  else if (p.impactParameter === 0) angles = s.angleA > 90 ? `A bounces back at ${fmt(s.speedA)} m/s.` : `A follows B along the same line at ${fmt(s.speedA)} m/s.`;
  else if (c.spread === 0) angles = "Smooth balls push only along the line of centres, and A's mass is e times B's, so they leave at right angles (θA + θB = 90°); equal masses with e = 1 is the classic case.";
  else {
    const wide = c.spread > 0;
    const part = fmt(s.angleBetween) === '90' ? 'just' : `${fmt(s.angleBetween)}°,`; // 89.9997° prints as 90
    angles = `Smooth balls push only along the line of centres, so B leaves along it at θB = ${fmt(s.angleB)}°; the paths part at ${part} ${wide ? 'over' : 'under'} 90° because A's mass is ${wide ? 'less' : 'more'} than e times B's.`;
  }
  let heat = `${fmt(s.kineticLost)} J of the ${fmt(s.kineticBefore)} J turns into heat and sound: only the motion along the line of centres loses any.`;
  if (s.angleB === null) heat = 'With no push between them, no kinetic energy is lost.';
  else if (p.restitution === 1) heat = 'e = 1: perfectly elastic, no kinetic energy is lost.';
  return [momentum, angles, heat];
}

// The box [x0, y0, x1, y1] (scene units) of a label of size [w, h] px that the labeller sets gap px beyond the
// point at along the unit vector dir; unit is scene units per px.
function labelBox(at, dir, [w, h], gap, unit) {
  const reach = (gap + (Math.abs(dir[0]) * w) / 2 + (Math.abs(dir[1]) * h) / 2) * unit;
  const [x, y] = [at[0] + dir[0] * reach, at[1] + dir[1] * reach];
  return [x - (w / 2) * unit, y - (h / 2) * unit, x + (w / 2) * unit, y + (h / 2) * unit];
}

// Whether a label box keeps at least pad clear of every capsule [from, to, radius] (checked at 41 points along it).
function clearOf(box, capsules, pad) {
  return capsules.every(([a, b, r]) => {
    for (let i = 0; i <= 40; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / 40;
      const y = a[1] + ((b[1] - a[1]) * i) / 40;
      if (Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3])) < r + pad) return false;
    }
    return true;
  });
}

const overlap = (p, q) => Boolean(p && q) && p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];

export function build(kit, p, { track, summary: s, horizon }) {
  const c = collision2dSetup(p);
  const { rA, rB, R, U } = c;
  const hit = c.contactA; // A's centre at contact; B's is the origin
  const end = track.at(horizon);
  const endA = [end.xA, end.yA];
  const endB = [end.xB, end.yB];
  const fastest = Math.max(U, s.speedA, s.speedB);
  const vScale = (1.1 * R) / fastest; // the fastest velocity is drawn 1.1·(rA + rB) long
  const showA = drawn(s.speedA, fastest);
  const showB = drawn(s.speedB, fastest);
  const ahead = c.s > 0 ? 0 : Math.PI; // A's first direction; the angles turn from it, A's up the page, B's down
  const along = (P, a, r) => [P[0] + r * Math.cos(a), P[1] + r * Math.sin(a)];
  const xd = c.startA[0] - c.s * (rA + 0.3 * R); // the b dimension, behind A's start
  const headOn = nearHeadOn(p);
  const words = figureLabels(p, s);
  const tipOf = (P, v, r) => {
    const speed = Math.hypot(v[0], v[1]);
    return [P[0] + (v[0] / speed) * (r + speed * vScale), P[1] + (v[1] / speed) * (r + speed * vScale), Math.atan2(v[1], v[0])];
  };
  const tips = [];
  if (showA) tips.push(tipOf(endA, c.vA, rA));
  if (showB) tips.push(tipOf(endB, c.vB, rB));

  // The frame and the fixed labels, laid out for unit scene units per px. Each fixed label is set where no ball, and
  // no arrow's label riding along with it, ever passes over it: an arc grows, the line of centres runs further back.
  const layout = (unit) => {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    const take = (x, y, pad = 0) => {
      box[0] = Math.min(box[0], x - pad);
      box[1] = Math.min(box[1], y - pad);
      box[2] = Math.max(box[2], x + pad);
      box[3] = Math.max(box[3], y + pad);
    };
    take(...c.startA, rA);
    take(...hit, rA);
    take(...endA, rA);
    take(0, 0, rB);
    take(...endB, rB);
    for (const [x, y] of [...tips, tipOf(c.startA, [p.velocity1, 0], rA)]) take(x, y, 0.2 * R);
    take(xd, 0);
    // What crosses the page: each ball's path, and the label of each arrow it carries (u over the middle of the
    // incoming arrow, the others beyond the tips), as capsules [from, to, radius].
    const [w, h] = ARROW_LABEL;
    const sweeps = [[c.startA, hit, rA], [hit, endA, rA], [[0, 0], endB, rB]];
    const mid = rA + (U * vScale) / 2;
    // The line of centres rises back over A's way in at the angle φ, so u is lifted just enough to start above it,
    // and so stays above it all the way in; if that takes more than 1.25 label heights, u crosses it on the way.
    const k = p.impactParameter;
    const need = (c.s * (hit[0] - c.startA[0]) - mid + (w / 2) * unit) * (k / Math.sqrt(1 - k * k));
    const lift = need <= 1.25 * h * unit ? need : 0;
    const up = lift + (5 + h / 2) * unit;
    sweeps.push([[c.startA[0] + c.s * mid, c.startA[1] + up], [hit[0] + c.s * mid, hit[1] + up], (Math.hypot(w, h) / 2) * unit]);
    const ride = (from, to, r, v) => {
      const speed = Math.hypot(v[0], v[1]);
      const d = [v[0] / speed, v[1] / speed];
      const off = r + speed * vScale + (5 + (Math.abs(d[0]) * w) / 2 + (Math.abs(d[1]) * h) / 2) * unit;
      sweeps.push([[from[0] + d[0] * off, from[1] + d[1] * off], [to[0] + d[0] * off, to[1] + d[1] * off], (Math.hypot(w, h) / 2) * unit]);
    };
    if (showA) ride(hit, endA, rA, c.vA);
    if (showB) ride([0, 0], endB, rB, c.vB);
    const pad = 0.06 * R + 3 * unit;

    // The angle marks: an arc about the ball's position at contact, from just outside the ball, out until clear.
    // A's arc goes round B when A's line passes close to B's centre, so B at rest never covers it.
    const arc = (centre, angle, turn, r0, text) => {
      if (!marked(angle)) return null;
      const a1 = ahead + turn * rad(angle);
      const mid = ahead + (turn * rad(angle)) / 2;
      const dir = [Math.cos(mid), Math.sin(mid)];
      let r = r0;
      let lb = labelBox(along(centre, mid, r + 3 * unit), dir, ANGLE_LABEL, 4, unit);
      while (!clearOf(lb, sweeps, pad) && r < r0 + 8 * R) {
        r += 0.05 * R;
        lb = labelBox(along(centre, mid, r + 3 * unit), dir, ANGLE_LABEL, 4, unit);
      }
      return { centre, r, a1, text, lb };
    };
    const arcA = arc(hit, s.angleA, c.s, c.b < rB + 0.15 * R ? R + rB + 0.15 * R : rA + 0.35 * R, words.angleA);
    const arcB = arc([0, 0], s.angleB, -c.s, rB + 0.35 * R, words.angleB);
    const bBox = headOn ? null : labelBox([xd, c.b / 2], [-c.s, 0], B_LABEL, 4, unit);

    // The line of centres, from B's centre through A's at contact and on, until its label is clear.
    const outward = [-c.n[0], -c.n[1]];
    let d = rA + 0.6 * R;
    const lineAt = () => [hit[0] + d * outward[0], hit[1] + d * outward[1]];
    let lineBox = labelBox(lineAt(), outward, LINE_LABEL, 4, unit);
    const busy = (lb) => !clearOf(lb, sweeps, pad) || [arcA?.lb, arcB?.lb, bBox].some((q) => overlap(lb, q));
    while (busy(lineBox) && d < 12 * R) {
      d += 0.1 * R;
      lineBox = labelBox(lineAt(), outward, LINE_LABEL, 4, unit);
    }

    const names = tips.map(([x, y, a]) => labelBox([x, y], [Math.cos(a), Math.sin(a)], ARROW_LABEL, 5, unit)); // at the end
    names.push(labelBox([c.startA[0] + c.s * mid, c.startA[1] + lift], [0, 1], ARROW_LABEL, 5, unit)); // u, at the start
    for (const lb of [arcA?.lb, arcB?.lb, bBox, lineBox, ...names]) {
      if (!lb) continue;
      take(lb[0], lb[1]);
      take(lb[2], lb[3]);
    }
    // The lines the angles are measured from run on past the arcs.
    const zeroA = hit[0] + c.s * ((arcA?.r ?? rA + 0.35 * R) + 0.5 * R);
    const zeroB = c.s * ((arcB?.r ?? rB + 0.35 * R) + 0.5 * R);
    take(zeroA, c.b);
    take(zeroB, 0);
    return { box, arcA, arcB, back: lineAt(), zeroA, zeroB, lift };
  };
  // The labels' size in scene units depends on the frame, so the layout runs again on the frame it made, twice.
  // The scale is the tightest stage's: a 1000 px page's 513 px column gives the figure 460 px across, 368 down.
  const scale = (b) => Math.max((b[2] - b[0]) / 460, (b[3] - b[1]) / 368);
  let laid = layout((5 * R) / 460);
  for (let i = 0; i < 2; i++) laid = layout(scale(laid.box));
  const { box, arcA, arcB, back, zeroA, zeroB, lift } = laid;
  const pad = 0.1 * R;
  const bounds = [box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad];
  const big = Math.max(rA, rB);
  const fig = kit.figure({ mode: 'rise', bounds, depth: 1.05 * big, rise: 1.4 * big, seed: 'collision2d' });

  // The printed diagram: A's line and B's centre line run on past the contact (the angles' zero lines), the paths
  // out (run on to the arcs if they end short of them), both balls dashed where they touch, the line of centres.
  fig.paper.dashed([xd, 0], [zeroB, 0]);
  if (c.b > 0) fig.paper.dashed([xd, c.b], [zeroA, c.b]);
  const out = (from, last, a) => {
    const reach = Math.max(Math.hypot(last[0] - from[0], last[1] - from[1]), a ? a.r + 0.3 * R : 0);
    if (reach > 0) fig.paper.dashed(from, a ? along(from, a.a1, reach) : last);
  };
  out(hit, endA, arcA);
  if (s.speedB > 0) out([0, 0], endB, arcB);
  fig.paper.circle(hit, rA, { pen: 'pencil', dash: 6 });
  fig.paper.circle([0, 0], rB, { pen: 'pencil', dash: 6 });
  fig.paper.line(back, [0, 0], { pen: 'fine' }); // the impact pushes only along it
  fig.paper.label('line of centres', back, { away: [0, 0], gap: 4, tone: 'pencil', small: true });
  for (const a of [arcA, arcB]) {
    if (a) fig.paper.angle(a.centre, a.r, ahead, a.a1, a.text, { labelGap: 3, label: { away: a.centre, gap: 4 } });
  }
  if (!headOn) fig.paper.dim([xd, 0], [xd, c.b], words.b, { label: { side: c.s > 0 ? 'w' : 'e', gap: 4 } });

  // The paths each ball inks as it goes, its shadow, the ball and its velocity.
  const share = c.contactTime / horizon;
  const trailA = fig.trail([c.startA, hit, endA], { along: [0, share, 1], pen: 'ink', width: 1.7 });
  const trailB = fig.trail([[0, 0], endB], { along: [share, 1], pen: 'ink', width: 1.7 });
  const shadowA = fig.footprint({ half: [rA, rA] });
  const shadowB = fig.footprint({ half: [rB, rB] });
  const A = fig.ball({ r: rA });
  const B = fig.ball({ r: rB });
  fig.label(A.group, [0, 0], 'A', { side: 'c', stage: 2 });
  fig.label(B.group, [0, 0], 'B', { side: 'c', stage: 2 });
  // Before the impact A's arrow runs along its path, so its name u sits over its middle (lifted as laid out, and
  // turned with the arrow, so c.s keeps it up the page); after, the names go beyond the tips.
  const vIn = fig.arrow({ idea: 'velocity', from: rA });
  fig.label(vIn.group, [(U * vScale) / 2, c.s * lift], 'u', { idea: 'velocity', stage: 3, side: 'n', gap: 5 });
  const vA = fig.arrow({ idea: 'velocity', label: 'v′_A', from: rA });
  const vB = fig.arrow({ idea: 'velocity', label: 'v′_B', from: rB });
  const before = Math.max(track.at(0).kineticA, 1e-12);

  return {
    update(st) {
      trailA.reveal(st.t / horizon);
      trailB.reveal(st.t / horizon);
      A.at(st.xA, st.yA).wash('kinetic', (0.8 * st.kineticA) / before);
      B.at(st.xB, st.yB).wash('kinetic', (0.8 * st.kineticB) / before);
      shadowA.at(st.xA, st.yA);
      shadowB.at(st.xB, st.yB);
      const hitYet = st.t >= c.contactTime;
      const a = hitYet && showA ? vScale : 0;
      vIn.set(st.xA, st.yA, hitYet ? 0 : st.vAx * vScale, 0);
      vA.set(st.xA, st.yA, st.vAx * a, st.vAy * a);
      vB.set(st.xB, st.yB, showB ? st.vBx * vScale : 0, showB ? st.vBy * vScale : 0);
    },
  };
}
