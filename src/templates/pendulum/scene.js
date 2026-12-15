// The pendulum as a textbook draws it: a bob on a rod hung from a ceiling, the swing's arc, the release angle
// θ₀ and the length L. Lifted, the drawing stands up on a gallows stand and the printed diagram stays on the
// page behind it as its shadow. Released above 90° the bob swings higher than the pivot, so the pivot stands on a
// post behind the swing instead.
import { formatNumber as fmt, round } from '../../core/format.js';

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mfrac><mrow><msup><mi>d</mi><mn>2</mn></msup><mi>θ</mi></mrow><mrow><mi>d</mi><msup><mi>t</mi><mn>2</mn></msup></mrow></mfrac><mo>=</mo><mo>−</mo><mfrac><mi>g</mi><mi>L</mi></mfrac><mspace width="0.17em"/><mi>sin</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi></mtd></mtr>
<mtr><mtd><mi>T</mi><mo>=</mo><mn>4</mn><msqrt><mfrac><mi>L</mi><mi>g</mi></mfrac></msqrt><mspace width="0.17em"/><mi>K</mi><mrow><mo>(</mo><mi>sin</mi><mo>⁡</mo><mspace width="0.17em"/><mfrac><msub><mi>θ</mi><mn>0</mn></msub><mn>2</mn></mfrac><mo>)</mo></mrow></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['θ', 'angle of the rod from straight down', 'rad'],
    ['t', 'time', 's'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
    ['L', 'length of the rod, from the pivot to the bob', 'm'],
    ['T', 'period: the time for one whole swing, there and back', 's'],
    ['θ_0', 'the angle it is let go from, at rest', 'rad'],
    ['K', 'complete elliptic integral of the first kind, taken at k = sin(θ₀/2); π/2 for a tiny swing, more for a wide one', ''],
  ],
  example(p, s) {
    const k = Math.sin((p.startAngle * Math.PI) / 360);
    return [
      `A pendulum ${fmt(p.length)} m long is let go from ${fmt(p.startAngle)}° where g = ${fmt(p.gravity)} m/s². How long is one swing?`,
      `T = 4·√(L/g)·K(sin(θ₀/2)) = 4 × √(${fmt(p.length)}/${fmt(p.gravity)}) × K(sin ${fmt(p.startAngle / 2)}°) = ${fmt(s.period)} s.`,
      // Calculators that take m = k² (WolframAlpha, SciPy) give another K if handed k.
      `Here K(k) takes k = sin ${fmt(p.startAngle / 2)}° = ${fmt(k)} and gives ${fmt(s.period / (4 * Math.sqrt(p.length / p.gravity)))}. Some calculators take m = k² = ${fmt(k * k)} instead of k.`,
      `The small-angle formula 2π·√(L/g) gives ${fmt(s.smallAnglePeriod)} s, ${fmt(round(100 * (1 - s.smallAnglePeriod / s.period), 2))}% short.`,
    ];
  },
  mistakes: [
    'Thinking a heavier bob swings faster or slower: the mass is not in the formula at all.',
    'Using T = 2π·√(L/g) for a wide swing: it is only right for small angles, and a wide swing takes longer.',
  ],
};

export function describe(p, s) {
  return `Side view of a pendulum ${fmt(p.length)} m long on a fixed pivot, released at rest ${fmt(p.startAngle)}° from the vertical. It swings with a period of ${fmt(s.period)} s. Arrows show the bob's velocity, the force of the rod (T) and its weight (mg); the bob's colour deepens with its share of kinetic energy.`;
}

// Margin notes, worked from the results.
export function notes(p, s) {
  const longer = round(100 * (s.period / s.smallAnglePeriod - 1), 2);
  return [
    longer < 0.05
      ? `At ${fmt(p.startAngle)}° the exact period, ${fmt(s.period)} s, matches the small-angle formula.`
      : `The exact period, ${fmt(s.period)} s, is ${fmt(longer)}% longer than the small-angle ${fmt(s.smallAnglePeriod)} s.`,
    `At the bottom all ${fmt(s.startEnergy)} J/kg is kinetic: v = √(2E) = ${fmt(s.maxSpeed)} m/s.`,
    ...(p.startAngle > 90 ? ['Above 90° this needs a rod: near the top the rod pushes the bob out (T points away from the pivot), where a string would go slack.'] : []),
  ];
}

export function build(kit, p, { summary: s }) {
  const L = p.length;
  const th0 = (p.startAngle * Math.PI) / 180;
  const reach = L * (th0 < Math.PI / 2 ? Math.sin(th0) : 1); // furthest the bob gets from the vertical
  const top = Math.max(0, -L * Math.cos(th0)); // highest the bob gets above the pivot
  const rb = 0.055 * L;
  const pole = -(Math.max(reach, 0.3 * L) + 0.2 * L); // the stand's upright, clear of the swing
  const half = Math.max(reach + 0.22 * L, 0.55 * L);
  const floor = -1.34 * L; // the table the stand is on
  const fig = kit.figure({
    mode: 'fold',
    bounds: [Math.min(-half, pole - 0.08 * L), floor, half, top + 0.2 * L],
    depth: 0.18 * L,
    seed: 'pendulum',
  });

  // The printed diagram: ceiling (or, above 90°, the post and the table), plumb line, the arc of the swing, where it
  // was let go, θ₀ and L.
  const start = [L * Math.sin(th0), -L * Math.cos(th0)];
  const t = 0.045 * L;
  const over = th0 > Math.PI / 2;
  if (over) {
    fig.paper.surface([-half, floor], [half, floor], { side: -1 });
    fig.paper.line([-t, floor], [-t, t], { pen: 'pencil' }).line([-t, t], [t, t], { pen: 'pencil' }).line([t, t], [t, floor], { pen: 'pencil' });
  } else {
    const ceiling = Math.max(0.2 * L, 0.6 * reach);
    fig.paper.surface([-ceiling, 0], [ceiling, 0], { side: 1 });
  }
  fig.paper.dashed([0, 0], [0, -1.12 * L]);
  fig.paper.arc([0, 0], L, -Math.PI / 2 - th0, -Math.PI / 2 + th0, { pen: 'pencil' });
  fig.paper.dashed([0, 0], [start[0] - rb * Math.sin(th0), start[1] + rb * Math.cos(th0)]);
  fig.paper.circle(start, rb, { pen: 'pencil' });
  fig.paper.label('start', [start[0] + rb, start[1]], { side: 'e', gap: 4, tone: 'pencil', small: true, view: 'diagram' });
  fig.paper.angle([0, 0], 0.28 * L, -Math.PI / 2, -Math.PI / 2 + th0, `θ_0 = ${fmt(p.startAngle)}°`);
  fig.paper.dim([0, 0], start, `L = ${fmt(L)} m`, { offset: 0.09 * L, label: { side: 'c' } });
  fig.paper.circle([0, 0], 0.014 * L, { pen: 'ink' });

  // The stand, only in 3D: an upright from the table and a beam out over the pivot; above 90°, a post behind the
  // swing, clear of the bob, with an axle out to the rod.
  if (over) {
    const back = rb + 0.5 * t;
    fig.post({ at: [-t, floor, -back - 2 * t], size: [2 * t, -floor + t, 2 * t] });
    fig.post({ at: [-t / 3, -t / 3, -back], size: [(2 * t) / 3, (2 * t) / 3, back] });
  } else {
    fig.post({ at: [pole - t, floor, -t], size: [t, -floor + t, 2 * t] });
    fig.post({ at: [pole - t, 0, -t], size: [-pole + 2 * t, t, 2 * t] });
  }

  // The moving parts.
  const rod = fig.part();
  rod.line([0, 0], [0, -L + rb], { pen: 'ink', width: 2.1 });
  const shadow = fig.footprint({ half: [rb, rb] });
  const bob = fig.ball({ r: rb });
  const tMax = p.gravity * (3 - 2 * Math.cos(th0)); // the rod's pull at the bottom, per kg
  const vScale = (0.42 * L) / Math.max(s.maxSpeed, 1e-9);
  const fScale = (0.3 * L) / Math.max(p.gravity, tMax);
  const v = fig.arrow({ idea: 'velocity', label: 'v', from: rb });
  const T = fig.arrow({ idea: 'force', label: 'T', from: rb, place: 'beside' });
  const W = fig.arrow({ idea: 'force', label: 'mg', from: rb });
  // A force arrow shorter than this past the bob shows its direction at this length, so it never shrinks to a blob.
  const least = rb + 0.08 * L;
  const readable = (fx, fy) => {
    const len = Math.hypot(fx, fy);
    return len > 0 && len < least ? [(fx * least) / len, (fy * least) / len] : [fx, fy];
  };

  return {
    update(st) {
      rod.turn(st.theta);
      bob.at(st.x, st.y).wash('kinetic', (0.8 * st.kinetic) / st.total);
      shadow.at(st.x, floor); // on the table under the bob once the drawing stands up
      v.set(st.x, st.y, st.vx * vScale, st.vy * vScale);
      T.set(st.x, st.y, ...readable(-Math.sin(st.theta) * st.tension * fScale, Math.cos(st.theta) * st.tension * fScale));
      W.set(st.x, st.y, ...readable(0, -st.weight * fScale));
    },
  };
}
