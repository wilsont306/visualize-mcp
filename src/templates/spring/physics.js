// A mass on a spring with linear damping, closed form for all three regimes. SI units. x is measured from
// the rest position, + to the right.
import { formatNumber as fmt } from '../../core/format.js';
import { trend } from '../../core/lesson.js';

export const spec = {
  title: 'Mass on a spring with damping',
  topic: 'a mass on a spring, with or without damping (springs, shock absorbers, oscillation, critical damping).',
  params: {
    mass: { label: 'Mass', unit: 'kg', def: 1, min: 0.1, max: 20, step: 0.1 },
    stiffness: { label: 'Spring constant k', unit: 'N/m', def: 4, min: 0.1, max: 200, step: 0.1 },
    damping: { label: 'Damping c', unit: 'N·s/m', def: 0.2, min: 0, max: 20, step: 0.05 },
    displacement: { label: 'Start position', unit: 'm', def: 0.5, min: -2, max: 2, step: 0.01 },
    velocity: { label: 'Start velocity', unit: 'm/s', def: 0, min: -5, max: 5, step: 0.05 },
  },
  results: {
    naturalFrequency: { label: 'Natural frequency', unit: 'rad/s' },
    dampingRatio: { label: 'Damping ratio ζ', unit: '' },
    regime: { label: 'Regime', unit: '' },
    period: { label: 'Period (one swing)', unit: 's', none: 'none (not underdamped)' },
  },
  live: {
    x: { label: 'Displacement', unit: 'm' },
    v: { label: 'Velocity', unit: 'm/s' },
    energy: { label: 'Kinetic + elastic', unit: 'J' },
  },
};

// Every value in range is a usable scene (starting at rest at x = 0 just shows it staying there).
export function refuse() {
  return null;
}

function springBasics({ mass, stiffness, damping }) {
  const wn = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  return { wn, zeta };
}

// Past critical damping, x = C1·e^(r1·t) + C2·e^(r2·t).
function overdampedModes(p, wn, zeta) {
  const q = wn * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * wn + q;
  const r2 = -zeta * wn - q;
  const C1 = (p.velocity - r2 * p.displacement) / (r1 - r2);
  return { r1, r2, C1, C2: p.displacement - C1 };
}

export function springAt(p, t) {
  const x0 = p.displacement;
  const v0 = p.velocity;
  const { wn, zeta } = springBasics(p);
  let x;
  let v;
  if (zeta < 1 - 1e-9) {
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    const a = zeta * wn;
    const B = (v0 + a * x0) / wd;
    const env = Math.exp(-a * t);
    const c = Math.cos(wd * t);
    const s = Math.sin(wd * t);
    x = env * (x0 * c + B * s);
    v = env * ((-a * x0 + wd * B) * c + (-a * B - wd * x0) * s);
  } else if (zeta > 1 + 1e-9) {
    const { r1, r2, C1, C2 } = overdampedModes(p, wn, zeta);
    x = C1 * Math.exp(r1 * t) + C2 * Math.exp(r2 * t);
    v = C1 * r1 * Math.exp(r1 * t) + C2 * r2 * Math.exp(r2 * t);
  } else {
    const D = v0 + wn * x0;
    const env = Math.exp(-wn * t);
    x = env * (x0 + D * t);
    v = env * (v0 - wn * D * t);
  }
  const kinetic = 0.5 * p.mass * v * v;
  const potential = 0.5 * p.stiffness * x * x;
  return { x, v, kinetic, potential, energy: kinetic + potential };
}

export function springSummary(p) {
  const { wn, zeta } = springBasics(p);
  const regime = zeta === 0 ? 'undamped' : zeta < 1 - 1e-9 ? 'underdamped' : zeta > 1 + 1e-9 ? 'overdamped' : 'critically damped';
  return {
    naturalFrequency: wn,
    dampingRatio: zeta,
    regime,
    period: zeta < 1 - 1e-9 ? (2 * Math.PI) / (wn * Math.sqrt(1 - zeta * zeta)) : null,
    equation: 'm·d²x/dt² + c·dx/dt + k·x = 0,   ω₀ = √(k/m),   ζ = c / (2√(k·m))',
  };
}

export const summary = springSummary;

// From critical damping up, the block passes x = 0 at most once: when it does (s), or null when it never does.
// Critical: x = (x0 + D·t)·e^(−ω0·t) is 0 at t = −x0/D. Past it: x = 0 when e^((r1 − r2)·t) = −C2/C1.
export function springCrossing(p) {
  const { wn, zeta } = springBasics(p);
  if (zeta < 1 - 1e-9) return null;
  let t;
  if (zeta > 1 + 1e-9) {
    const { r1, r2, C1, C2 } = overdampedModes(p, wn, zeta);
    t = Math.log(-C2 / C1) / (r1 - r2);
  } else {
    t = -p.displacement / (p.velocity + wn * p.displacement);
  }
  return t > 0 && Number.isFinite(t) ? t : null;
}

// The first swing back: the first time after the start that the block passes x = 0 (cross, s), how far from x = 0 it
// got before that (reach, m), and when (at, s) and where (turn, m) it next turns back. Null when it never passes x = 0.
export function springSwing(p) {
  const { wn, zeta } = springBasics(p);
  if (zeta < 1 - 1e-9) {
    if (still(p)) return null;
    // Measured towards the side it starts on (from x = 0, the side it moves to), x = R·e^(−ζ·ω0·t)·cos(ω_d·t − φ)
    // with φ in (−π/2, π/2]: it turns where ω_d·t − φ = −asin ζ, passes x = 0 at π/2 and turns next at π − asin ζ.
    // Started towards x = 0, that first turn came before the start, so it was furthest out at the start.
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    const out = Math.abs(p.displacement);
    const side = Math.sign(p.displacement) || Math.sign(p.velocity);
    const phi = Math.atan2((side * p.velocity + zeta * wn * out) / wd, out);
    const first = Math.max(0, (phi - Math.asin(zeta)) / wd);
    const at = (phi + Math.PI - Math.asin(zeta)) / wd;
    return { cross: (phi + Math.PI / 2) / wd, reach: Math.abs(springAt(p, first).x), at, turn: springAt(p, at).x };
  }
  const cross = springCrossing(p);
  if (cross === null) return null;
  // Only a start towards x = 0 crosses it, getting nearer all the way, so it was furthest out at the start. Critical,
  // v = (v0 − ω0·D·t)·e^(−ω0·t) is 0 a time 1/ω0 after the crossing; past it, v = 0 where e^((r1 − r2)·t) =
  // −C2·r2/(C1·r1), ln(r2/r1)/(r1 − r2) after it.
  let at = cross + 1 / wn;
  if (zeta > 1 + 1e-9) {
    const { r1, r2 } = overdampedModes(p, wn, zeta);
    at = cross + Math.log(r2 / r1) / (r1 - r2);
  }
  return { cross, reach: Math.abs(p.displacement), at, turn: springAt(p, at).x };
}

// Below critical damping, a block started towards x = 0 passes it before it first turns back: when (s) and where it
// then turns (m), as { cross, turn }; null otherwise.
export function springPass(p) {
  if (springBasics(p).zeta >= 1 - 1e-9 || p.displacement * p.velocity >= 0) return null;
  const { cross, turn } = springSwing(p);
  return { cross, turn };
}

// What the page plays and plots. The slowest part of the motion dies away at this rate (1/s); the page shows
// four of its time constants, at most 30 s and 12 undamped periods (so each period gets 20 of the graphs' 240
// samples), or two undamped periods when it dies away slowly and is not overdamped: then a swing barely dies away,
// and a critical return settles to about 5e-5 of its start.
export function track(p) {
  const s = springSummary(p);
  const w = s.naturalFrequency;
  const z = s.dampingRatio;
  // Within 1e-9 of 1 is critical damping, as the regime says.
  const under = z < 1 - 1e-9;
  const slowest = under ? z * w : w * (z - Math.sqrt(Math.max(0, z * z - 1)));
  const period = (2 * Math.PI) / w;
  const start = springAt(p, 0).energy;
  return {
    horizon: z <= 1 + 1e-9 && slowest < 0.1 ? 2 * period : Math.min(30, 4 / slowest, 12 * period),
    at(t) {
      const st = springAt(p, t);
      return {
        t,
        ...st,
        total: st.energy, // kinetic + elastic, what the block and spring still hold
        // What the damper has turned into heat so far.
        lost: start - st.energy,
        // Kinetic + elastic + heat: the start energy, at every time. The page's "total".
        whole: start,
        springForce: -p.stiffness * st.x,
        dampingForce: -p.damping * st.v,
      };
    },
  };
}

export const graphs = [
  {
    title: 'Position against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'x', unit: 'm' },
    series: [{ key: 'x', label: 'x', idea: 'position' }],
  },
  {
    title: 'Energy against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'E', unit: 'J' },
    series: [
      { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
      { key: 'potential', label: 'elastic', idea: 'potential' },
      { key: 'lost', label: 'heat', idea: 'heat' },
      { key: 'whole', label: 'total', idea: 'total' },
    ],
  },
];

export const energy = {
  unit: 'J',
  stores: [
    { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
    { key: 'potential', label: 'elastic', idea: 'potential' },
    { key: 'lost', label: 'heat', idea: 'heat' },
  ],
};

// How far from x = 0 the block is each time it turns back, next to the time before (half a period earlier, on the
// other side): e^(−πζ/√(1 − ζ²)). Null when the block does not swing back and forth.
export function swingRatio(p) {
  const { zeta } = springBasics(p);
  return zeta < 1 - 1e-9 ? Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) : null;
}

// A swing back under 2% of the turn before is too small to see (ζ above 0.78).
export const MIN_SWING = 0.02;

// Seen to swing back and forth: each swing back is at least MIN_SWING of the turn before, and the run shows the first
// one (springSwing), turn and all. That first turn is then also at least MIN_SWING of how far out it got before
// passing x = 0, which was the turn before it or, started towards x = 0, nearer than that turn.
export function swingsBack(p) {
  const swing = springSwing(p);
  return (swingRatio(p) ?? 0) >= MIN_SWING && swing !== null && swing.at <= track(p).horizon;
}

// When a start towards x = 0 carries the block past it inside the run, and at least MIN_SWING of how far out it got
// before by the time it turns back or, if the run ends first, by the run's end: { cross, turns }, the time it passes
// x = 0 (s) and whether the run shows it turn back. Null otherwise.
export function seenCrossing(p) {
  const swing = p.displacement * p.velocity < 0 ? springSwing(p) : null;
  if (swing === null) return null;
  const { horizon } = track(p);
  const turns = swing.at <= horizon;
  const past = Math.abs(turns ? swing.turn : springAt(p, horizon).x);
  return swing.cross <= horizon && past >= MIN_SWING * swing.reach ? { cross: swing.cross, turns } : null;
}

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  "The spring has no mass and obeys Hooke's law: its pull is k times the stretch, however far it is stretched.",
  'The damper pushes back in step with the speed (c·v); there is no other friction.',
  'The block slides in a straight line on a smooth floor, and the wall does not move.',
];

const still = (p) => p.displacement === 0 && p.velocity === 0;
const PERIOD = { up: 'gets longer', same: 'stays the same', down: 'gets shorter' };
const ABOUT = 'The time for one swing (the period)…';

// Prediction questions: what to change, what to watch, and how the physics decides the answer. The period
// questions wait while the block is not seen to swing back and forth, before or after the change.
export const lesson = [
  {
    id: 'heavier',
    ask: 'Use a block four times as heavy.',
    change: (p) => ({ mass: 4 * p.mass }),
    about: ABOUT,
    options: PERIOD,
    outcome(before, after) {
      if (!swingsBack(before) || !swingsBack(after)) return null;
      const a = springSummary(before);
      const b = springSummary(after);
      // Four times the mass keeps or shortens the period only when ζ² ≥ 0.8, where the swing back is at most 0.19%: never seen.
      if (trend(a.period, b.period) !== 'up') return null;
      return { answer: 'up', explain: `The period went from ${fmt(a.period)} s to ${fmt(b.period)} s. A heavier block is harder to speed up and slow down, so the same spring swings it more slowly.` };
    },
  },
  {
    id: 'wider',
    ask: 'Start it twice as far from the middle.',
    change: (p) => ({ displacement: 2 * p.displacement }),
    about: ABOUT,
    options: PERIOD,
    outcome(before, after) {
      if (!swingsBack(before) || !swingsBack(after)) return null;
      const a = springSummary(before);
      const answer = trend(a.period, springSummary(after).period);
      return answer && { answer, explain: `The period is ${fmt(a.period)} s both times. The spring's pull grows in step with the stretch: twice as far out it pulls twice as hard, so a bigger swing is also a faster one, and every swing takes the same time.` };
    },
  },
  {
    id: 'damped',
    ask: 'Make the damping ten times as strong.',
    change: (p) => ({ damping: 10 * p.damping }),
    about: 'Once it starts moving, the block…',
    options: { swings: 'swings back and forth', settles: 'settles without swinging back and forth' },
    outcome(before, after) {
      if (still(before)) return null;
      const ratio = swingRatio(after);
      const now = `With c = ${fmt(after.damping)} N·s/m, ζ = c / (2√(k·m)) = ${fmt(springSummary(after).dampingRatio)}`;
      if (ratio === null) {
        const cross = seenCrossing(after);
        const then = cross?.turns ? 'and then creeps back' : 'and the run ends before it turns back';
        const passes = cross === null ? '' : ` Started towards x = 0 this fast, it still passes x = 0 once, at t = ${fmt(cross.cross)} s, ${then}.`;
        return { answer: 'settles', explain: `${now}, 1 or more, so the damper soaks up the motion before the block can swing back and forth.${passes}` };
      }
      // A swing back the run does not show (too small, or after the run ends) cannot be called either way.
      if (!swingsBack(after)) return null;
      return { answer: 'swings', explain: `${now}, still under 1, so it overshoots: each time it turns back, it is ${fmt(100 * ratio)}% as far from x = 0 as the time before, on the other side.` };
    },
  },
];
