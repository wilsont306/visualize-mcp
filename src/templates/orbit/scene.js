// An orbit seen from above: the central body, the whole path in pencil, the perigee and apogee. The body inks its
// path as it goes round. Lifted, the orbit's plane rises off the page, the central body swells into a globe and
// the printed orbit stays below as its ground plan.
import { formatNumber as fmt } from '../../core/format.js';
import { CIRCLE, launchSpeed, orbitScale, pair } from './physics.js';

// The bold letter itself (U+1D42B): MathML Core draws mathvariant="bold" as a plain r.
const r = '<mi>𝐫</mi>';
const d = '<mi mathvariant="normal">d</mi>';

// It starts moving sideways, so at one end of its orbit: the far end when slower than a circle needs, else the near
// end. The start is the slider's radius itself, and all the distances print in one notation.
function ends(p, s) {
  const slow = p.speedRatio < 1;
  const [near, far, a] = pair(slow ? s.perigeeKm : p.orbitRadius, slow ? p.orbitRadius : s.apogeeKm, s.semiMajorAxisKm);
  return { near, far, a, start: slow ? far : near };
}

// From one end to the other, or one distance when the two ends print the same.
const span = ({ near, far }, after = '') => (near === far ? `about ${near} km from the centre all the way round` : `from ${near} km to ${far} km${after}`);

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mfrac><mrow><msup>${d}<mn>2</mn></msup>${r}</mrow><mrow>${d}<msup><mi>t</mi><mn>2</mn></msup></mrow></mfrac><mo>=</mo><mo>−</mo><mfrac><mrow><mi>μ</mi>${r}</mrow><msup><mrow><mo>|</mo>${r}<mo>|</mo></mrow><mn>3</mn></msup></mfrac><mo>,</mo><mspace width="1em"/><mi>μ</mi><mo>=</mo><mi>G</mi><mi>M</mi></mtd></mtr>
<mtr><mtd><mi>T</mi><mo>=</mo><mn>2</mn><mi>π</mi><msqrt><mfrac><msup><mi>a</mi><mn>3</mn></msup><mi>μ</mi></mfrac></msqrt></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    // No-break spaces and a word joiner keep "r = |𝐫|" on one line: a line may break after a bar.
    ['𝐫', 'where the orbiting body is: an arrow from the centre of the central body to it, so it has a direction as well as a length, r\u00a0=\u00a0|\u2060𝐫|', 'm'],
    ['d²𝐫/dt²', 'its acceleration', 'm/s²'],
    ['t', 'time', 's'],
    ['μ', 'G·M: how hard the central body pulls', 'm³/s²'],
    ['G', 'the gravitational constant, 6.674 × 10 to the power −11', 'N·m²/kg²'],
    ['M', 'mass of the central body', 'kg'],
    ['T', 'period: the time for one lap', 's'],
    ['a', 'semi-major axis: half the longest width of the orbit', 'm'],
  ],
  example(p, s) {
    const end = ends(p, s);
    return [
      `A satellite starts ${end.start} km from the centre of a planet of ${fmt(p.centralMass)} Earth mass${p.centralMass === 1 ? '' : 'es'}, moving sideways at ${launchSpeed(p.speedRatio)}. How long is one lap?`,
      `The speed for a circle there is √(μ/r) = ${fmt(s.circularSpeed)} m/s, so it starts at ${fmt(s.startSpeed)} m/s.`,
      s.eccentricity < CIRCLE
        ? `So it moves on a circle, and a is its radius, ${end.start} km.`
        : `So it moves on an ellipse with a = ${end.a} km, ${span(end, ' from the centre')}.`,
      `T = 2π·√(a³/μ) = ${fmt(s.period)} s, about ${fmt(s.period / 3600)} h.`,
    ];
  },
  mistakes: [
    "Thinking the satellite's own mass matters: it cancels out, so only the central mass M is in the formula.",
    'Thinking a faster start always means a quicker lap: a faster start makes a bigger orbit, which takes longer.',
  ],
};

export function describe(p, s) {
  const end = ends(p, s);
  const shape = s.eccentricity < CIRCLE ? `a circle of radius ${end.start} km` : `an ellipse of eccentricity ${fmt(s.eccentricity)}, ${span(end)}`;
  return `Top view of a small body orbiting a central mass of ${fmt(p.centralMass)} Earth mass${p.centralMass === 1 ? '' : 'es'} (radius ${fmt(s.bodyRadiusKm)} km), starting ${end.start} km from its centre at ${launchSpeed(p.speedRatio)}. The orbit is ${shape}, once every ${fmt(s.period)} s. Arrows show its velocity and the pull of gravity.`;
}

export function notes(p, s, { track }) {
  const hours = s.period / 3600;
  return [
    s.eccentricity < CIRCLE
      ? `A circle: it keeps the same speed, ${fmt(s.startSpeed)} m/s, all the way round.`
      : 'Fastest at perigee, slowest at apogee: the line to the centre sweeps equal areas in equal times.',
    `One lap takes ${fmt(s.period)} s, about ${fmt(hours)} h. Energy per kg stays ${fmt(s.specificEnergy)} J/kg.`,
    `The energy bar counts height energy from the perigee, so its total is the ½v² there, ${fmt(track.at(0).total)} J/kg. Counted from far away, the usual zero, the energy per kg is ${fmt(s.specificEnergy)} J/kg: negative, because the orbit is bound.`,
  ];
}

export function build(kit, p, { track, summary: s }) {
  const { k, bodyRadius, enlarged } = orbitScale(p); // scene units per metre; the apogee is 3 units out
  const n = 240;
  const pts = [];
  const along = [];
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  let vmax = 1e-9;
  let gmax = 1e-12;
  for (let i = 0; i <= n; i++) {
    const st = track.at((s.period * i) / n);
    const x = st.x * k;
    const y = st.y * k;
    pts.push([x, y]);
    along.push(i / n);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
    vmax = Math.max(vmax, st.speed);
    gmax = Math.max(gmax, st.gravity);
  }
  const pad = 0.55;
  const fig = kit.figure({
    mode: 'rise',
    bounds: [Math.min(x0, -bodyRadius) - pad, Math.min(y0, -bodyRadius) - pad, Math.max(x1, bodyRadius) + pad, Math.max(y1, bodyRadius) + pad],
    depth: Math.max(0.3, bodyRadius * 1.05),
    rise: Math.max(1.1, bodyRadius + 0.5),
    metresPerUnit: 1 / k,
    seed: 'orbit',
  });

  // The ground plan: the central body, the orbit and its two ends.
  fig.paper.circle([0, 0], bodyRadius, { pen: 'ink' });
  const name = enlarged ? 'central body (drawn larger)' : 'central body';
  if (bodyRadius > 0.16 * fig.extent) fig.paper.label(name, [0, 0], { side: 'c', tone: 'pencil', small: true });
  else fig.paper.label(name, [0, -bodyRadius], { side: 's', gap: 5, tone: 'pencil', small: true });
  fig.paper.path(pts, { pen: 'pencil', dash: 9 });
  if (s.eccentricity >= 0.01) {
    const startIsPerigee = p.speedRatio > 1;
    const far = track.at(s.period / 2);
    // Below the start and above the far end, where the v and F_g arrows are not.
    const ends = [
      [pts[0], startIsPerigee ? 'perigee' : 'apogee', startIsPerigee ? s.perigeeKm : s.apogeeKm, 'se', -1],
      [[far.x * k, far.y * k], startIsPerigee ? 'apogee' : 'perigee', startIsPerigee ? s.apogeeKm : s.perigeeKm, 'nw', 1],
    ];
    for (const [[x, y], name, km, side, up] of ends) {
      fig.paper.line([x - 0.06, y], [x + 0.06, y], { pen: 'pencil' });
      // The stage edge can push a label back by up to 3 times its drop, so near the body it hangs from the body's rim.
      const near = Math.abs(x) - bodyRadius + pad < 3 * bodyRadius;
      if (near) fig.paper.line([x, y], [x, up * bodyRadius], { pen: 'pencil' });
      fig.paper.label(`${name} ${fmt(km)} km`, [x, near ? up * bodyRadius : y], { side, gap: 12, tone: 'pencil', small: true });
    }
    fig.paper.dashed(pts[0], [far.x * k, far.y * k]);
  }

  fig.ball({ r: bodyRadius });
  const planetShadow = fig.footprint({ half: [bodyRadius, bodyRadius] });
  planetShadow.at(0, 0);
  const trail = fig.trail(pts, { along, pen: 'ink', width: 1.7 });
  const rb = 0.07;
  const shadow = fig.footprint({ half: [rb, rb] });
  const body = fig.ball({ r: rb });
  const v = fig.arrow({ idea: 'velocity', label: 'v', from: rb });
  const g = fig.arrow({ idea: 'force', label: 'F_g', from: rb });
  const vScale = 0.95 / vmax;
  const gScale = 0.7 / gmax;

  return {
    update(st) {
      const x = st.x * k;
      const y = st.y * k;
      trail.reveal(Math.min(1, st.t / s.period));
      body.at(x, y).wash('kinetic', (0.8 * st.kinetic) / Math.max(st.total, 1e-12));
      shadow.at(x, y);
      v.set(x, y, st.vx * vScale, st.vy * vScale);
      g.set(x, y, st.gx * gScale, st.gy * gScale);
    },
  };
}
