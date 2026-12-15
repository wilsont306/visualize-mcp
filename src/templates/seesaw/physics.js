// A beam on a pivot (a seesaw, or a metre rule on a knife-edge) with two or three masses fixed on it. The beam is
// thin and uniform and each mass is a point on its centre line, so about the pivot the weights turn it with torque
// −g·D·cos φ, where D = Σ m·(x − p) over the masses and the beam (the beam counts as its mass at its centre). It
// balances when D = 0: the principle of moments. Otherwise it tips from rest at level until its lower end, or a
// ball near that end, touches the ground, and stops there. The tipping is exact: with κ = g·|D|/I and tilt ψ,
// I·ψ'' = g·|D|·cos ψ gives sin ψ = ½·sd²(√κ·t | ½) in Jacobi elliptic functions, and the time to tilt ψ is
// F(β | ½)/√κ with sin²β = 2·sin ψ/(1 + sin ψ). SI units; x from the beam's centre, + to the right; angles
// anticlockwise +. The seesaw has no gravity slider: g is the standard 9.81 m/s².
import { GRAVITY, deg } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { trend } from '../../core/lesson.js';

const G = GRAVITY.def;

// The stand and the balls as drawn, as fractions of the beam length: the pivot is ℓ/6 above the ground (a
// playground seesaw's proportions), each mass is a ball of radius ℓ/32 threaded on the beam's centre line, and the
// stand under the pivot is a triangle whose base reaches ℓ/16 either side of it. The balls' size only decides when
// one touches the ground and where they fit; for the turning a mass is a point, as a pendulum's bob is.
export const PIVOT_HEIGHT = 1 / 6;
export const BALL_RADIUS = 1 / 32;
export const STAND_HALF_BASE = 1 / 16;
// The stand's faces rise at atan((1/6) / (1/16)) = atan(8/3) = 69.44° from the ground.
const STAND_ANGLE = Math.atan(PIVOT_HEIGHT / STAND_HALF_BASE);
// The side that goes down reaches at least this share of the beam from the pivot, so its end touches the ground
// by asin(5/6) = 56.4°, short of the stand's faces.
const SHORTEST_SIDE = 0.2;
// The run goes on for half as long again after it lands, resting on the ground.
const REST = 0.5;
// A balanced beam has no time scale of its own; its scene runs this long (s).
const BALANCED_HORIZON = 2;

export const spec = {
  title: 'Seesaw: moments about a pivot',
  topic: 'a beam or seesaw on a pivot with two or three masses on it (moments, torque, the principle of moments, levers, where to sit to balance a seesaw, a metre rule on a knife-edge, which way and how fast it tips).',
  rules: 'seesaw positions (position1, position2, position3, pivotPosition) are measured from the beam’s centre, + to the right; mass3 = 0 means there is no mass C. The pivot stands beamLength/6 above the ground on a stand whose base reaches beamLength/16 either side, and each mass is a ball of radius beamLength/32 threaded on the beam. seesaw is also rejected when a mass or the pivot is off the beam (|position| more than beamLength/2), when two balls overlap, when the end that goes down is closer to the pivot than a fifth of the beam, or when a ball would run into the stand.',
  params: {
    mass1: { label: 'Mass A', unit: 'kg', def: 2, min: 0.1, max: 100, step: 0.1 },
    position1: { label: 'Position A (from centre)', unit: 'm', def: -0.9, min: -4, max: 4, step: 0.01 },
    mass2: { label: 'Mass B', unit: 'kg', def: 1, min: 0.1, max: 100, step: 0.1 },
    position2: { label: 'Position B (from centre)', unit: 'm', def: 1.5, min: -4, max: 4, step: 0.01 },
    mass3: { label: 'Mass C (0 = none)', unit: 'kg', def: 0, min: 0, max: 100, step: 0.1 },
    position3: { label: 'Position C (from centre)', unit: 'm', def: 0.6, min: -4, max: 4, step: 0.01 },
    beamMass: { label: 'Beam mass', unit: 'kg', def: 2, min: 0, max: 100, step: 0.1 },
    pivotPosition: { label: 'Pivot (from centre)', unit: 'm', def: 0, min: -4, max: 4, step: 0.01 },
    beamLength: { label: 'Beam length', unit: 'm', def: 4, min: 0.5, max: 8, step: 0.1 },
  },
  results: {
    netTorque: { label: 'Net torque at the start (+ anticlockwise)', unit: 'N·m' },
    tips: { label: 'Which way it tips', unit: '' },
    angularAcceleration: { label: 'Angular acceleration at the start', unit: 'rad/s²' },
    touchTime: { label: 'Time to touch the ground', unit: 's', none: 'never (it balances)' },
    balancePosition: { label: 'Where B would balance it (from centre)', unit: 'm', none: 'nowhere on the beam' },
    centreOfMass: { label: 'Centre of mass (from centre)', unit: 'm' },
    inertia: { label: 'Moment of inertia about the pivot', unit: 'kg·m²' },
    pivotHeight: { label: 'Height of the pivot (beamLength/6)', unit: 'm' },
  },
  live: {
    tilt: { label: 'Tilt (+ anticlockwise)', unit: '°' },
    omega: { label: 'Angular velocity', unit: 'rad/s' },
    torque: { label: 'Net torque', unit: 'N·m' },
    pivotPush: { label: 'Push of the pivot', unit: 'N' },
    ground: { label: 'Push of the ground', unit: 'N' },
  },
};

// The masses on the beam (C only when mass3 > 0), each with its lever arm from the pivot (m, + to the right), its
// moment about the pivot per unit g (kg·m) and its weight (N).
export function seesawBodies(p) {
  return [
    { name: 'A', key: 'position1', mass: p.mass1, x: p.position1 },
    { name: 'B', key: 'position2', mass: p.mass2, x: p.position2 },
    { name: 'C', key: 'position3', mass: p.mass3, x: p.position3 },
  ]
    .filter((b) => b.mass > 0)
    .map((b) => ({ ...b, lever: b.x - p.pivotPosition, moment: b.mass * (b.x - p.pivotPosition), weight: b.mass * G }));
}

// How near the pivot a ball's centre may come without touching the stand, when its side of the beam tilts down by
// `tilt` (0 on a level beam, or on the side that goes up: that side is nearest the stand at the start).
const standClearance = (rho, tilt) => rho / Math.sin(STAND_ANGLE - tilt);

// A message when the seesaw cannot be drawn as asked, otherwise null: a mass or the pivot off the beam, two balls
// overlapping, the end that goes down too near the pivot to reach the ground at a readable tilt, or a ball that
// would run into the stand. name as in checkParams.
export function seesawProblem(p, name = (key) => key) {
  const L = p.beamLength;
  const half = L / 2;
  const slack = 1e-9 * L;
  const off = [...seesawBodies(p), { key: 'pivotPosition', x: p.pivotPosition }].filter((b) => Math.abs(b.x) > half + slack);
  if (off.length > 0) {
    const which = off.map((b) => `${name(b.key)} (${fmt(b.x)} m)`).join(' and ');
    return `seesaw: ${which} ${off.length > 1 ? 'are' : 'is'} off the ${fmt(L)} m beam, which reaches ${fmt(half)} m either side of its centre. Move ${off.length > 1 ? 'them' : 'it'} to between ${fmt(-half)} and ${fmt(half)} m, or raise ${name('beamLength')}.`;
  }
  const s = seesawSetup(p);
  const across = 2 * s.rho;
  for (const [i, a] of s.bodies.entries()) {
    const b = s.bodies.slice(i + 1).find((o) => Math.abs(o.x - a.x) < across - slack);
    if (b) return `seesaw: balls ${a.name} (${name(a.key)} = ${fmt(a.x)} m) and ${b.name} (${name(b.key)} = ${fmt(b.x)} m) are ${fmt(Math.abs(b.x - a.x))} m apart, but each is ${fmt(across)} m across (a sixteenth of ${name('beamLength')}). Move them at least ${fmt(across)} m apart.`;
  }
  if (!s.balanced && half - s.side * s.pivot < SHORTEST_SIDE * L - slack) {
    const [down, up] = s.side > 0 ? ['right', 'left'] : ['left', 'right'];
    return `seesaw: the ${down} end goes down but is only ${fmt(half - s.side * s.pivot)} m from the pivot (${name('pivotPosition')} = ${fmt(s.pivot)} m), too close to reach the ground at a readable tilt. Keep ${name('pivotPosition')} ${s.side > 0 ? 'at most' : 'at least'} ${fmt(s.side * (half - SHORTEST_SIDE * L))} m, so that end is at least a fifth of the beam away, or move weight so the ${up} end goes down.`;
  }
  for (const b of s.bodies) {
    const tilt = !s.balanced && Math.sign(b.lever) === s.side ? s.touch.psi : 0;
    const need = standClearance(s.rho, tilt);
    if (Math.abs(b.lever) < need - slack) {
      return `seesaw: ball ${b.name} (${name(b.key)} = ${fmt(b.x)} m) is ${fmt(Math.abs(b.lever))} m from the pivot and would ${tilt > 0 ? 'run into the stand as the beam tips' : 'overlap the stand'}. Keep it at least ${fmt(need)} m from the pivot (${name('pivotPosition')} = ${fmt(s.pivot)} m).`;
    }
  }
  return null;
}

export const refuse = seesawProblem;

// Jacobi sn, cn and dn of u for the parameter m (0 ≤ m < 1), by the arithmetic-geometric mean (Abramowitz &
// Stegun 16.4).
export function jacobi(u, m) {
  const a = [1];
  const c = [Math.sqrt(m)];
  let b = Math.sqrt(1 - m);
  for (let n = 0; n < 30 && Math.abs(c[n]) > 1e-16; n++) {
    c.push((a[n] - b) / 2);
    const next = (a[n] + b) / 2;
    b = Math.sqrt(a[n] * b);
    a.push(next);
  }
  const top = a.length - 1;
  let phi = 2 ** top * a[top] * u;
  for (let n = top; n > 0; n--) phi = (phi + Math.asin((c[n] / a[n]) * Math.sin(phi))) / 2;
  const sn = Math.sin(phi);
  return { sn, cn: Math.cos(phi), dn: Math.sqrt(1 - m * sn * sn) };
}

// Carlson's symmetric elliptic integral R_F(x, y, z), by duplication.
function carlsonRF(x, y, z) {
  for (let i = 0; i < 60; i++) {
    const mean = (x + y + z) / 3;
    const dx = 1 - x / mean;
    const dy = 1 - y / mean;
    const dz = 1 - z / mean;
    if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) < 1e-3) {
      const e2 = dx * dy - dz * dz;
      const e3 = dx * dy * dz;
      return (1 + (e2 / 24 - 0.1 - (3 * e3) / 44) * e2 + e3 / 14) / Math.sqrt(mean);
    }
    const [sx, sy, sz] = [Math.sqrt(x), Math.sqrt(y), Math.sqrt(z)];
    const lambda = sx * (sy + sz) + sy * sz;
    x = (x + lambda) / 4;
    y = (y + lambda) / 4;
    z = (z + lambda) / 4;
  }
  return Number.NaN;
}

// The incomplete elliptic integral of the first kind, F(phi | m) = ∫₀^phi dθ / √(1 − m·sin²θ), for 0 ≤ phi ≤ π/2.
export function ellipticF(phi, m) {
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  return s * carlsonRF(c * c, 1 - m * s * s, 1);
}

// Everything the run needs: the stand, D and I, which way it tips, what touches the ground first and when.
export function seesawSetup(p) {
  const L = p.beamLength;
  const pivot = p.pivotPosition;
  const H = PIVOT_HEIGHT * L;
  const rho = BALL_RADIUS * L;
  const bodies = seesawBodies(p);
  const totalMass = p.beamMass + bodies.reduce((sum, b) => sum + b.mass, 0);
  // Moment of all the weights about the pivot per unit g (kg·m), the beam's at its centre: + turns it clockwise.
  const D = bodies.reduce((sum, b) => sum + b.moment, 0) - p.beamMass * pivot;
  const spread = bodies.reduce((sum, b) => sum + Math.abs(b.moment), 0) + Math.abs(p.beamMass * pivot);
  const inertia = bodies.reduce((sum, b) => sum + b.mass * b.lever * b.lever, 0) + p.beamMass * ((L * L) / 12 + pivot * pivot);
  const centreOfMass = bodies.reduce((sum, b) => sum + b.mass * b.x, 0) / totalMass;
  // Each weight's moment about the pivot at the start (N·m, + anticlockwise): weight × lever arm, the beam's at its centre.
  const beamWeight = p.beamMass * G;
  const moments = bodies.map((b) => ({ name: b.name, weight: b.weight, arm: Math.abs(b.lever), torque: -b.weight * b.lever }));
  if (p.beamMass > 0) moments.push({ name: 'beam', weight: beamWeight, arm: Math.abs(pivot), torque: beamWeight * pivot });
  const anticlockwise = moments.reduce((sum, m) => sum + Math.max(m.torque, 0), 0);
  const clockwise = moments.reduce((sum, m) => sum + Math.max(-m.torque, 0), 0);
  // Two ways to balance it: B moved to where its moment cancels everyone else's, b.mass·(x − p) = −(D − B's
  // moment), if that is on the beam; or the pivot moved under the centre of mass. Each notes what would be in the
  // way there on the level beam: another ball, or the stand.
  const slack = 1e-9 * L;
  const level = standClearance(rho, 0);
  const ballNear = (x, reach, self) => bodies.find((o) => o.name !== self && Math.abs(o.x - x) < reach - slack);
  const ballB = bodies.find((o) => o.name === 'B');
  const balanceAt = pivot - (D - ballB.moment) / ballB.mass;
  const blocksB = ballNear(balanceAt, 2 * rho, 'B');
  const balance = Math.abs(balanceAt) <= L / 2 + slack ? { at: balanceAt, blockedBy: blocksB ? `ball ${blocksB.name}` : Math.abs(balanceAt - pivot) < level - slack ? 'the stand' : null } : null;
  const blocksPivot = ballNear(centreOfMass, level, null);
  const pivotFix = { at: centreOfMass, blockedBy: blocksPivot ? `ball ${blocksPivot.name}` : null };
  const setup = { L, pivot, H, rho, bodies, totalMass, D, inertia, centreOfMass, beamWeight, totalWeight: totalMass * G, moments, anticlockwise, clockwise, balance, pivotFix };
  // D is a sum of products of slider values, so a true balance can leave rounding noise; real imbalances are far bigger.
  if (Math.abs(D) <= 1e-9 * spread) return { ...setup, balanced: true, side: 0, kappa: 0, touch: null, touchTime: null, released: 0, touchOmega: 0 };

  // side +1: the right side goes down (clockwise); −1: the left side goes down.
  const side = Math.sign(D);
  const arm = L / 2 - side * pivot;
  // The first thing to reach the ground: the lower end, or a ball near it (its bottom is rho below the beam).
  let touch = { by: 'end', lever: side * arm, sin: H / arm };
  for (const b of bodies) {
    const out = side * b.lever;
    if (out > H - rho && (H - rho) / out < touch.sin) touch = { by: b.name, lever: b.lever, sin: (H - rho) / out };
  }
  const psi = Math.asin(touch.sin);
  const kappa = (G * Math.abs(D)) / inertia;
  const beta = Math.asin(Math.sqrt((2 * touch.sin) / (1 + touch.sin)));
  return {
    ...setup,
    balanced: false,
    side,
    kappa,
    touch: { ...touch, psi, angle: deg(psi), x: pivot + touch.lever * Math.cos(psi), push: (G * Math.abs(D)) / Math.abs(touch.lever) },
    touchTime: ellipticF(beta, 0.5) / Math.sqrt(kappa),
    // All the potential energy it gives up, which it has as kinetic energy just before it lands.
    released: G * Math.abs(D) * touch.sin,
    touchOmega: Math.sqrt(2 * kappa * touch.sin),
  };
}

// The tilt ψ (towards the lower side, ≥ 0), its rate and its acceleration at time t, from the Jacobi solution.
function tipping(s, t) {
  if (s.balanced) return { sin: 0, cos: 1, psi: 0, rate: 0, accel: 0 };
  if (t >= s.touchTime) return { sin: s.touch.sin, cos: Math.cos(s.touch.psi), psi: s.touch.psi, rate: 0, accel: 0 };
  const root = Math.sqrt(s.kappa);
  const { sn, cn, dn } = jacobi(root * Math.max(t, 0), 0.5);
  const cos = cn / (dn * dn);
  return { sin: (sn * sn) / (2 * dn * dn), cos, psi: Math.atan2(sn * sn, 2 * cn), rate: (root * sn) / dn, accel: s.kappa * cos };
}

// The state at time t: the tilt φ, where the masses and the beam's centre are, the forces and the energies.
function seesawAt(s, t) {
  const m = tipping(s, t);
  const landed = !s.balanced && t >= s.touchTime;
  // Tipping clockwise (the right side down) makes φ negative.
  const turn = s.side > 0 ? -1 : 1;
  const phi = turn * m.psi;
  const omega = turn * m.rate;
  const alpha = turn * m.accel;
  const sinPhi = turn * m.sin;
  const at = (x) => [s.pivot + (x - s.pivot) * m.cos, s.H + (x - s.pivot) * sinPhi];
  const ground = landed ? s.touch.push : 0;
  // The pivot's push: the total weight plus what accelerates the centre of mass (which is D/totalMass along the
  // beam from the pivot), less what the ground takes once it has landed.
  const rx = s.D * (-alpha * sinPhi - omega * omega * m.cos);
  const ry = s.totalWeight + s.D * (alpha * m.cos - omega * omega * sinPhi) - ground;
  const kinetic = 0.5 * s.inertia * omega * omega;
  const potential = s.balanced || landed ? 0 : G * Math.abs(s.D) * (s.touch.sin - m.sin);
  const [xA, yA] = at(s.bodies.find((b) => b.name === 'A').x);
  const [xB, yB] = at(s.bodies.find((b) => b.name === 'B').x);
  const c = s.bodies.find((b) => b.name === 'C');
  const [xC, yC] = c ? at(c.x) : [s.pivot, s.H];
  const [xBeam, yBeam] = at(0);
  return {
    t,
    phi,
    tilt: deg(phi),
    omega,
    alpha,
    // The weights' torque about the pivot; once it has landed the ground's push cancels it.
    torque: s.balanced || landed ? 0 : -G * s.D * m.cos,
    rx,
    ry,
    pivotPush: Math.hypot(rx, ry),
    ground,
    xA,
    yA,
    xB,
    yB,
    xC,
    yC,
    xBeam,
    yBeam,
    kinetic,
    potential,
    heat: landed ? s.released : 0,
    total: kinetic + potential + (landed ? s.released : 0),
  };
}

export function seesawSummary(p) {
  const s = seesawSetup(p);
  return {
    netTorque: s.balanced ? 0 : -G * s.D,
    tips: s.balanced ? 'no: it balances' : s.side > 0 ? 'right end down (clockwise)' : 'left end down (anticlockwise)',
    angularAcceleration: s.balanced ? 0 : (-G * s.D) / s.inertia,
    touchTime: s.touchTime,
    balancePosition: s.balance?.at ?? null,
    centreOfMass: s.centreOfMass,
    inertia: s.inertia,
    pivotHeight: s.H,
    equation: 'I·d²φ/dt² = −g·cos φ·Σ m·(x − p),   I = Σ m·(x − p)² + M·ℓ²/12   (sums over the masses and the beam, the beam at its centre)',
  };
}

export const summary = seesawSummary;

// What the page plays and plots: the tipping and half as long again resting on the ground, or two seconds of a
// beam that balances.
export function track(p) {
  const s = seesawSetup(p);
  const horizon = s.balanced ? BALANCED_HORIZON : (1 + REST) * s.touchTime;
  return {
    horizon,
    setup: s,
    at: (t) => seesawAt(s, Math.min(Math.max(t, 0), horizon)),
  };
}

export const graphs = [
  {
    title: 'Tilt against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'tilt', unit: '°' },
    series: [{ key: 'tilt', label: 'tilt', idea: 'position' }],
  },
  {
    title: 'Energy against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'E', unit: 'J' },
    series: [
      { key: 'potential', label: 'potential', idea: 'potential' },
      { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
      { key: 'heat', label: 'heat, sound', idea: 'heat' },
      { key: 'total', label: 'total', idea: 'total' },
    ],
  },
];

// Potential energy is measured from where it comes to rest, so it all ends up as heat and sound when it lands.
export const energy = {
  unit: 'J',
  stores: [
    { key: 'potential', label: 'potential', idea: 'potential' },
    { key: 'kinetic', label: 'kinetic (turning)', idea: 'kinetic' },
    { key: 'heat', label: 'heat, sound', idea: 'heat' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'The beam is thin, stiff and even, and each mass is a point on its centre line.',
  'The masses are fixed to the beam: they do not slide or roll as it tips.',
  'The pivot turns with no friction, and there is no air drag.',
  'It starts level and at rest, and stops dead when it touches the ground.',
  'Gravity is 9.81 m/s².',
];

// Which end goes down: 'left', 'right', or 'level' when it balances; null when the moments differ by under 2% of
// their sum, too slight to call.
function endDown(p) {
  const s = seesawSetup(p);
  if (s.balanced) return 'level';
  const spread = s.anticlockwise + s.clockwise;
  return Math.abs(s.anticlockwise - s.clockwise) < 0.02 * spread ? null : s.side > 0 ? 'right' : 'left';
}

function momentSums(p) {
  const s = seesawSetup(p);
  const verdict = s.balanced ? 'so they cancel and it stays level' : `so the ${s.side > 0 ? 'right' : 'left'} end goes down`;
  return `The anticlockwise moments add up to ${fmt(s.anticlockwise)} N·m and the clockwise ones to ${fmt(s.clockwise)} N·m, ${verdict}.`;
}

const ENDS = { left: 'tips left', level: 'stays level', right: 'tips right' };
const ABOUT = 'Let go from level, the seesaw…';

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'moveB',
    ask: 'Move B 0.3 m to the right.',
    change: (p) => ({ position2: p.position2 + 0.3 }),
    about: ABOUT,
    options: ENDS,
    outcome(before, after) {
      const answer = endDown(after);
      // B's position is from the beam's centre; with the pivot elsewhere its arm differs, so give both.
      const arm = after.pivotPosition === 0 ? '' : ` from the centre (${fmt(Math.abs(after.position2 - after.pivotPosition))} m from the pivot)`;
      return answer && { answer, explain: `Each weight turns the beam by its weight times its distance from the pivot. With B at ${fmt(after.position2)} m${arm}, ${momentSums(after).replace(/^The/, 'the')}` };
    },
  },
  {
    id: 'heavierBeam',
    ask: 'Make the beam twice as heavy.',
    change: (p) => ({ beamMass: 2 * p.beamMass }),
    about: ABOUT,
    options: ENDS,
    outcome(before, after) {
      const answer = endDown(after);
      const arm = Math.abs(after.pivotPosition);
      const beam =
        arm === 0
          ? "The beam's weight acts at its middle, right over the pivot, so it turns nothing."
          : `The beam's weight acts at its middle, ${fmt(arm)} m to the ${after.pivotPosition > 0 ? 'left' : 'right'} of the pivot, so a heavier beam turns it harder that way.`;
      return answer && { answer, explain: `${beam} ${momentSums(after)}` };
    },
  },
  {
    id: 'allHeavier',
    ask: 'Make every mass twice as heavy, the beam too.',
    change: (p) => ({ mass1: 2 * p.mass1, mass2: 2 * p.mass2, mass3: 2 * p.mass3, beamMass: 2 * p.beamMass }),
    about: 'The time it takes to touch the ground…',
    options: { up: 'gets longer', same: 'stays the same', down: 'gets shorter' },
    outcome(before, after) {
      const a = seesawSetup(before);
      const b = seesawSetup(after);
      const answer = trend(a.touchTime, b.touchTime);
      // Twice every mass never changes the time. Masses off the sliders' steps can land on steps that are not all twice
      // as heavy, and then the time moves and this text is not true.
      if (answer !== 'same') return null;
      // Played as the sliders' steps, the masses can all be a little off twice as heavy: then the text names the factor.
      const ks = new Set(['mass1', 'mass2', 'mass3', 'beamMass'].filter((key) => before[key] > 0).map((key) => fmt(after[key] / before[key])));
      if (ks.size > 1) return null;
      const [k] = ks;
      const torque = k === '2' ? 'Doubling every mass doubles the net torque that tips it' : `Making every mass ${k} times as heavy makes the net torque that tips it ${k} times as big`;
      const turning = k === '2' ? 'doubles how hard the seesaw is to set turning' : `makes the seesaw ${k} times as hard to set turning`;
      return { answer, explain: `It touches the ground after ${fmt(a.touchTime)} s both times. ${torque} (${fmt(G * Math.abs(b.D))} N·m instead of ${fmt(G * Math.abs(a.D))} N·m), but it also ${turning}, so it tips just as fast.` };
    },
  },
];
