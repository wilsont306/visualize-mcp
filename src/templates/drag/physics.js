// A ball dropped from rest through still air, with quadratic drag F_d = ½·ρ·C_dA·v², beside the same drop with
// no air (the ghost). Closed form, no RK4: v = v_t·tanh(g·t/v_t). SI units; heights above the ground, speeds
// and accelerations downward. Modelling choices: the air's density is the same all the way down, its buoyancy
// is left out (tiny for anything much denser than air), C_d does not change with speed, and both balls stop
// dead when they land (no bounce).
import { GRAVITY } from '../../core/quantities.js';
import { formatNumber, formatNumber as fmt } from '../../core/format.js';
import { factor, trend } from '../../core/lesson.js';

// Past this many lengths m/k the drop is almost all steady fall, and the drop with no air hits the ground over 7
// times as fast: too far apart to draw on one scale.
const MAX_DROP = 25;
// After landing the run goes on for this share of the fall time, with the ball resting on the ground.
const REST = 0.1;
// The distance fallen, in lengths m/k, by which the speed is within 5% of terminal: v² = v_t²·(1 − e^(−2·d·k/m))
// reaches 0.95²·v_t² at d = ½·ln(1/(1 − 0.95²))·m/k = 1.164·m/k.
const NEAR = 0.5 * Math.log(1 / (1 - 0.95 ** 2));
// The speed of sound in air, m/s. Near and above it a real drag coefficient changes, which this model ignores.
const SOUND = 340;

export const spec = {
  title: 'Falling with air drag',
  topic: 'an object dropped through air with air resistance (quadratic drag, terminal velocity, why light, wide things fall slowly, a fall with air compared with one in a vacuum; air density and drag coefficient held constant, buoyancy ignored).',
  rules: `drag is also rejected when airDensity·dragArea·dropHeight / (2·mass) is over ${MAX_DROP}: the ball would fall nearly all the way at its terminal speed, while the same drop with no air hits the ground over 7 times as fast, too far apart to draw on one scale.`,
  params: {
    mass: { label: 'Mass', unit: 'kg', def: 1, min: 0.1, max: 20, step: 0.1 },
    dragArea: { label: 'Drag area Cd·A', unit: 'm²', def: 0.04, min: 0.001, max: 0.4, step: 0.001 },
    airDensity: { label: 'Air density', unit: 'kg/m³', def: 1.225, min: 0.01, max: 2, step: 0.005 },
    dropHeight: { label: 'Drop height', unit: 'm', def: 100, min: 1, max: 1000, step: 1 },
    gravity: GRAVITY,
  },
  results: {
    terminalSpeed: { label: 'Terminal speed', unit: 'm/s' },
    landingSpeed: { label: 'Landing speed', unit: 'm/s' },
    fallTime: { label: 'Fall time', unit: 's' },
    freeLandingSpeed: { label: 'Landing speed with no drag', unit: 'm/s' },
    freeFallTime: { label: 'Fall time with no drag', unit: 's' },
    heatToAir: { label: 'Heat given to the air', unit: 'J' },
  },
  live: {
    y: { label: 'Height', unit: 'm' },
    v: { label: 'Speed', unit: 'm/s' },
    a: { label: 'Acceleration', unit: 'm/s²' },
    drag: { label: 'Drag force', unit: 'N' },
  },
};

// ln(cosh u) = u + ln((1 + e^(−2u)) / 2): no overflow for large u, no cancellation for small u.
const lnCosh = (u) => u + Math.log1p(Math.expm1(-2 * u) / 2);
// arccosh(e^x) = x + ln(1 + √(1 − e^(−2x))), the same way.
const acoshExp = (x) => x + Math.log1p(Math.sqrt(-Math.expm1(-2 * x)));

function dragBasics({ mass: m, dragArea, airDensity, dropHeight: H, gravity: g }) {
  const k = 0.5 * airDensity * dragArea; // drag force per speed squared, kg/m
  const vt = Math.sqrt((m * g) / k); // terminal speed: there the drag equals the weight
  const tau = vt / g; // v = vt·tanh(t/τ)
  const reach = m / k; // = vt²/g: fallen d = reach·ln cosh(t/τ), and v² = vt²·(1 − e^(−2d/reach))
  const x = H / reach;
  return { k, vt, tau, reach, x, tLand: tau * acoshExp(x), vLand: vt * Math.sqrt(-Math.expm1(-2 * x)) };
}

// Returns a message when the drop is too long to draw beside the drop with no air, otherwise null.
export function refuse(p, name = (key) => key) {
  const b = dragBasics(p);
  if (b.x <= MAX_DROP) return null;
  const free = Math.sqrt(2 * p.gravity * p.dropHeight);
  return `drag: it would fall nearly all the way at its terminal speed, ${formatNumber(b.vt)} m/s, while with no air it would land at ${formatNumber(free)} m/s: too far apart to draw on one scale. Lower ${name('dropHeight')}, ${name('dragArea')} or ${name('airDensity')}, or raise ${name('mass')}.`;
}

export function dragSummary(p) {
  const { mass: m, dropHeight: H, gravity: g } = p;
  const b = dragBasics(p);
  return {
    terminalSpeed: b.vt,
    landingSpeed: b.vLand,
    fallTime: b.tLand,
    freeLandingSpeed: Math.sqrt(2 * g * H),
    freeFallTime: Math.sqrt((2 * H) / g),
    heatToAir: m * g * H - 0.5 * m * b.vLand ** 2,
    equation: 'm·dv/dt = m·g − ½·ρ·C_dA·v²,   v = v_t·tanh(g·t/v_t),   v_t = √(2·m·g/(ρ·C_dA))',
  };
}

export const summary = dragSummary;

// The time between the printed outlines: 1, 2, 2.5 or 5 times a power of ten, at least an eighth of the fall.
export function flashStep(fallTime) {
  const want = fallTime / 8;
  const p = 10 ** Math.floor(Math.log10(want));
  return [1, 2, 2.5, 5, 10].find((k) => k * p >= want * (1 - 1e-9)) * p;
}

// What the notes say, worked out here so the tests reach it. regime: 'terminal' when the ball is within 5% of its
// terminal speed for at least the last half of the drop, 'hardly' when it lands within 3% of the speed it would
// have with no air, else 'speeding'. near: the length of the drop it falls within 5% of terminal speed (negative
// if it never gets there). The shares are of the terminal speed and of the m·g·H the drop releases.
export function dragStory(p) {
  const s = dragSummary(p);
  const near = p.dropHeight - NEAR * dragBasics(p).reach;
  const regime = near >= p.dropHeight / 2 ? 'terminal' : s.landingSpeed >= 0.97 * s.freeLandingSpeed ? 'hardly' : 'speeding';
  return {
    regime,
    near,
    landShare: s.landingSpeed / s.terminalSpeed,
    heatShare: s.heatToAir / (p.mass * p.gravity * p.dropHeight),
    supersonic: s.terminalSpeed > SOUND,
  };
}

// The state at time t (held at t = 0 before the start): the ball with drag, and the ghost with none (yFree,
// vFree). Forces in N, energies in J: potential from the ground, heat what the drag has given the air, impact
// what the ground takes when the ball stops dead. normal is the ground's push, the weight once the ball is down;
// landed is 1 once the ball is down, else 0.
export function dragAt(p, t) {
  const { mass: m, dropHeight: H, gravity: g } = p;
  const b = dragBasics(p);
  const s = Math.max(0, t);
  const weight = m * g;
  const total = weight * H;
  const tFree = Math.sqrt((2 * H) / g);
  const free = s < tFree ? { yFree: H - 0.5 * g * s * s, vFree: g * s } : { yFree: 0, vFree: 0 };
  if (s >= b.tLand) {
    const impact = 0.5 * m * b.vLand ** 2;
    return { t, y: 0, v: 0, a: 0, drag: 0, weight, normal: weight, kinetic: 0, potential: 0, heat: total - impact, impact, total, landed: 1, ...free };
  }
  const u = s / b.tau;
  const fallen = b.reach * lnCosh(u);
  const v = b.vt * Math.tanh(u);
  const kinetic = 0.5 * m * v * v;
  return {
    t,
    y: H - fallen,
    v,
    a: g / Math.cosh(u) ** 2,
    drag: b.k * v * v,
    weight,
    normal: 0,
    kinetic,
    potential: weight * (H - fallen),
    heat: weight * fallen - kinetic,
    impact: 0,
    total,
    landed: 0,
    ...free,
  };
}

// What the page plays and plots: the fall, then a short rest on the ground.
export function track(p) {
  const { tLand } = dragBasics(p);
  return { horizon: (1 + REST) * tLand, at: (t) => dragAt(p, t) };
}

export const graphs = [
  {
    title: 'Speed against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'v', unit: 'm/s' },
    series: [
      { key: 'v', label: 'with drag', idea: 'velocity' },
      { key: 'vFree', label: 'no drag', idea: 'velocity', dash: true },
    ],
  },
  {
    title: 'Forces against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'F', unit: 'N' },
    series: [
      { key: 'weight', label: 'weight', idea: 'force' },
      { key: 'drag', label: 'air drag', idea: 'force', dash: true },
    ],
  },
];

export const energy = {
  unit: 'J',
  stores: [
    { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
    { key: 'potential', label: 'potential', idea: 'potential' },
    { key: 'heat', label: 'heat in the air', idea: 'heat' },
    { key: 'impact', label: 'impact', idea: 'heat', hatch: true },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'The air has the same density all the way down, and it is still: no wind.',
  'Drag grows with the square of the speed, and Cd·A stays the same at every speed.',
  "The air's buoyancy is left out: tiny for anything much denser than air.",
  'The ball does not spin, and it stops dead when it lands: no bounce.',
];

const MORE = { up: 'goes up', same: 'stays the same', down: 'goes down' };

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'heavier',
    ask: 'Make the ball four times as heavy.',
    change: (p) => ({ mass: 4 * p.mass }),
    about: 'Its terminal speed (the top speed it can reach)…',
    options: MORE,
    outcome(before, after) {
      const a = dragSummary(before);
      const b = dragSummary(after);
      const answer = trend(a.terminalSpeed, b.terminalSpeed);
      // Past the speed of sound the after scene's note says real drag stops growing as v².
      const model = dragStory(after).supersonic ? ' in this model, which keeps Cd·A fixed' : '';
      const k = after.mass / before.mass;
      const weight = factor(k, 4, 'four times');
      return answer && { answer, explain: `Its terminal speed went from ${fmt(a.terminalSpeed)} m/s to ${fmt(b.terminalSpeed)} m/s. It stops speeding up when the drag equals its weight; ${weight} the weight needs ${weight} the drag, and drag grows with the square of the speed${model}, so that takes ${factor(Math.sqrt(k), 2, 'twice')} the speed.` };
    },
  },
  {
    id: 'vacuum',
    ask: 'Make the ball four times as heavy.',
    change: (p) => ({ mass: 4 * p.mass }),
    about: 'With no air at all, the time it takes to fall…',
    options: { up: 'gets longer', same: 'stays the same', down: 'gets shorter' },
    outcome(before, after) {
      const a = dragSummary(before);
      const b = dragSummary(after);
      const answer = trend(a.freeFallTime, b.freeFallTime);
      const air =
        fmt(b.fallTime) === fmt(a.fallTime)
          ? `Through air the heavier ball lands sooner, but over this drop the drag is so weak that both times are ${fmt(a.fallTime)} s to 4 figures.`
          : `Through air the heavier ball does land sooner (${fmt(b.fallTime)} s instead of ${fmt(a.fallTime)} s), because the drag slows it less for its weight.`;
      return answer && { answer, explain: `With no air it falls the ${fmt(before.dropHeight)} m in ${fmt(a.freeFallTime)} s both times: gravity speeds up every kilogram alike, so with nothing else acting every mass falls together. ${air}` };
    },
  },
  {
    id: 'thinner',
    ask: 'Make the air half as dense.',
    change: (p) => ({ airDensity: 0.5 * p.airDensity }),
    about: 'The speed it hits the ground at…',
    options: MORE,
    outcome(before, after) {
      const a = dragSummary(before);
      const b = dragSummary(after);
      const answer = trend(a.landingSpeed, b.landingSpeed);
      return answer && { answer, explain: `It lands at ${fmt(b.landingSpeed)} m/s instead of ${fmt(a.landingSpeed)} m/s. Thinner air pushes back less at any speed, so it has to fall faster before the drag balances its weight: its terminal speed went from ${fmt(a.terminalSpeed)} m/s to ${fmt(b.terminalSpeed)} m/s.` };
    },
  },
];
