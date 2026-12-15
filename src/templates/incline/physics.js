// A block on a fixed slope with static and kinetic friction. While it slides its acceleration is constant, so
// the run is closed form, stretch by stretch; whenever the block is at rest, static friction decides whether it
// stays. SI units. s is how far the block has moved up the slope from the bottom and v its velocity along the
// slope; both are + up the slope, and so are the forces and the acceleration.
import { GRAVITY, rad, deg } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { factor, trend } from '../../core/lesson.js';

export const spec = {
  title: 'Block on a slope with friction',
  topic: 'a block or box on an inclined plane or ramp with friction (sliding down, being pushed up a slope, static vs kinetic friction, whether it slips or stays put, the angle of repose).',
  rules: 'incline is also rejected when kineticFriction is larger than staticFriction. The block starts at the bottom of the slope when startVelocity is above 0 (pushed up it), otherwise at the top (below 0 pushed down it, 0 let go from rest).',
  params: {
    slopeAngle: { label: 'Slope angle', unit: '°', def: 30, min: 0, max: 60, step: 0.5 },
    slopeLength: { label: 'Slope length', unit: 'm', def: 3, min: 0.5, max: 10, step: 0.1 },
    staticFriction: { label: 'Static friction μs', unit: '', def: 0.4, min: 0, max: 1.2, step: 0.01 },
    kineticFriction: { label: 'Kinetic friction μk', unit: '', def: 0.3, min: 0, max: 1.2, step: 0.01 },
    startVelocity: { label: 'Start velocity (+ is up the slope)', unit: 'm/s', def: 5, min: -10, max: 10, step: 0.1 },
    mass: { label: 'Mass', unit: 'kg', def: 1, min: 0.1, max: 20, step: 0.1 },
    gravity: GRAVITY,
  },
  results: {
    outcome: { label: 'What happens', unit: '' },
    normalForce: { label: 'Normal force N = mg cos θ', unit: 'N' },
    pull: { label: 'Pull down the slope, mg sin θ', unit: 'N' },
    staticLimit: { label: 'Most static friction, μs·N', unit: 'N' },
    accelerationUp: { label: 'Acceleration sliding up', unit: 'm/s²', none: 'does not slide up' },
    accelerationDown: { label: 'Acceleration sliding down', unit: 'm/s²', none: 'does not slide down' },
    stopTime: { label: 'v = 0 at', unit: 's', none: 'never stops' },
    endTime: { label: 'Leaves the slope at', unit: 's', none: 'stays on the slope' },
    endSpeed: { label: 'Speed leaving the slope', unit: 'm/s', none: 'stays on the slope' },
    heat: { label: 'Heat from friction', unit: 'J' },
  },
  live: {
    s: { label: 'Distance up the slope', unit: 'm' },
    v: { label: 'Velocity', unit: 'm/s' },
    a: { label: 'Acceleration', unit: 'm/s²' },
    friction: { label: 'Friction force', unit: 'N' },
  },
};

// A surface grips at least as hard at rest as when sliding, so μk above μs is refused. name as in checkParams.
export function refuse(p, name = (key) => key) {
  if (p.kineticFriction <= p.staticFriction) return null;
  return `incline: kinetic friction μk = ${fmt(p.kineticFriction)} is larger than static friction μs = ${fmt(p.staticFriction)}, but a surface grips at least as hard at rest as when sliding. Lower ${name('kineticFriction')} or raise ${name('staticFriction')}.`;
}

// What stays the same all run: forces in N, accelerations in m/s², + up the slope.
export function inclineBasics(p) {
  const th = rad(p.slopeAngle);
  const sin = Math.sin(th);
  const cos = Math.cos(th);
  const weight = p.mass * p.gravity;
  return {
    weight,
    normal: weight * cos,
    pull: weight * sin, // the weight's part along the slope, pointing down it
    sliding: p.kineticFriction * weight * cos, // kinetic friction, μk·N
    limit: p.staticFriction * weight * cos, // the most static friction can give, μs·N
    upAcc: -p.gravity * (sin + p.kineticFriction * cos), // sliding up: the pull and friction both point down the slope
    downAcc: -p.gravity * (sin - p.kineticFriction * cos), // sliding down: friction points up the slope
    freeAcc: p.gravity * sin, // down the slope with no friction at all
    holds: sin <= p.staticFriction * cos, // at rest, static friction can supply the whole pull (tan θ ≤ μs)
    repose: deg(Math.atan(p.staticFriction)), // the steepest slope static friction can hold
  };
}

// The run as stretches of constant acceleration a, each { kind, t0, t1, s0, v0, a, path0 }: kind 'up' or 'down'
// while sliding, 'rest' while static friction holds it; path0 is how far it slid before the stretch began.
// end is 'top' or 'bottom' when it slides off that end of the slope (the run ends there), or 'rest'. Times to
// cover a distance d at speed u and acceleration α along the motion are 2d / (u + √(u² + 2αd)), which stays
// exact as α or u goes to 0.
export function inclineRun(p) {
  const b = inclineBasics(p);
  const L = p.slopeLength;
  const u = p.startVelocity;
  const stretches = [];
  let t = 0;
  let s = u > 0 ? 0 : L;
  let path = 0;
  if (u > 0) {
    const climb = b.upAcc < 0 ? (u * u) / (-2 * b.upAcc) : Infinity; // how far up it would slide
    if (climb > L) {
      const t1 = (2 * L) / (u + Math.sqrt(u * u + 2 * b.upAcc * L));
      stretches.push({ kind: 'up', t0: 0, t1, s0: 0, v0: u, a: b.upAcc, path0: 0 });
      return { stretches, end: 'top', stopTime: null, endTime: t1, endSpeed: Math.sqrt(u * u + 2 * b.upAcc * L), path: L };
    }
    t = u / -b.upAcc;
    stretches.push({ kind: 'up', t0: 0, t1: t, s0: 0, v0: u, a: b.upAcc, path0: 0 });
    s = climb;
    path = climb;
  } else if (u < 0) {
    const slide = b.downAcc > 0 ? (u * u) / (2 * b.downAcc) : Infinity; // how far down it would slide
    if (slide > L) {
      const t1 = (2 * L) / (-u + Math.sqrt(u * u - 2 * b.downAcc * L));
      stretches.push({ kind: 'down', t0: 0, t1, s0: L, v0: u, a: b.downAcc, path0: 0 });
      return { stretches, end: 'bottom', stopTime: null, endTime: t1, endSpeed: Math.sqrt(u * u - 2 * b.downAcc * L), path: L };
    }
    t = -u / b.downAcc;
    stretches.push({ kind: 'down', t0: 0, t1: t, s0: L, v0: u, a: b.downAcc, path0: 0 });
    s = L - slide;
    path = slide;
  }
  // At rest at s: it stays if static friction can hold it, otherwise it slides down from rest.
  if (b.holds) {
    stretches.push({ kind: 'rest', t0: t, t1: Infinity, s0: s, v0: 0, a: 0, path0: path });
    return { stretches, end: 'rest', stopTime: t, endTime: null, endSpeed: null, path };
  }
  const back = Math.sqrt((2 * s) / -b.downAcc);
  stretches.push({ kind: 'down', t0: t, t1: t + back, s0: s, v0: 0, a: b.downAcc, path0: path });
  return { stretches, end: 'bottom', stopTime: u > 0 ? t : null, endTime: t + back, endSpeed: -b.downAcc * back, path: path + s };
}

function outcome(p, run) {
  const kinds = run.stretches.map((q) => q.kind).join(' ');
  if (kinds === 'rest') return 'stays put';
  if (p.slopeAngle === 0) return run.end === 'rest' ? 'slides, stops and stays' : 'slides off the end'; // level: nothing pulls it back
  if (kinds === 'up') return 'slides up and off the top';
  if (kinds === 'up rest') return 'slides up, stops and stays';
  if (kinds === 'up down') return 'slides up, stops, slides back down';
  if (kinds === 'down rest') return 'slides down, stops and stays';
  return p.startVelocity < 0 ? 'slides down to the bottom' : 'slips and slides down to the bottom';
}

export function inclineSummary(p) {
  const b = inclineBasics(p);
  const run = inclineRun(p);
  const kinds = run.stretches.map((q) => q.kind);
  return {
    outcome: outcome(p, run),
    normalForce: b.normal,
    pull: b.pull,
    staticLimit: b.limit,
    accelerationUp: kinds.includes('up') ? b.upAcc : null,
    accelerationDown: kinds.includes('down') ? b.downAcc : null,
    stopTime: run.stopTime,
    endTime: run.endTime,
    endSpeed: run.endSpeed,
    heat: b.sliding * run.path,
    equation: 'N = m·g·cos θ;  sliding: m·a = −m·g·sin θ ∓ μk·N (friction against the motion);  at rest it stays while tan θ ≤ μs',
  };
}

export const summary = inclineSummary;

// What the page plays and plots: until the block slides off an end of the slope, or, when it comes to rest,
// half as long again as it took to stop (2 s when it never moves). At least 1 ns: a start speed below about
// 1e-320 m/s underflows to a run 0 s long.
export function track(p) {
  const b = inclineBasics(p);
  const run = inclineRun(p);
  const horizon = Math.max(run.end !== 'rest' ? run.endTime : run.stopTime > 0 ? 1.5 * run.stopTime : 2, 1e-9);
  return {
    horizon,
    at(t) {
      // Before t = 0 it is where it starts; after its last stretch ends it stays where the run left it.
      const time = Math.max(t, 0);
      let k = run.stretches[0];
      for (const q of run.stretches) if (time >= q.t0) k = q;
      const dt = Math.min(time, k.t1) - k.t0;
      const v = k.v0 + k.a * dt;
      const s = k.s0 + k.v0 * dt + 0.5 * k.a * dt * dt;
      const path = k.path0 + Math.abs(s - k.s0); // v keeps one sign within a stretch
      // Kinetic friction against the motion while sliding; at rest, static friction just balances the pull.
      const friction = k.kind === 'up' ? -b.sliding : k.kind === 'down' ? b.sliding : b.pull;
      const kinetic = 0.5 * p.mass * v * v;
      const potential = b.pull * s; // m·g·(s·sin θ): height above the bottom
      const heat = b.sliding * path;
      return { t, s, v, a: k.a, friction, weightAlong: -b.pull, normal: b.normal, weight: b.weight, pull: b.pull, kinetic, potential, heat, total: kinetic + potential + heat };
    },
  };
}

export const graphs = [
  {
    title: 'Velocity along the slope (+ is up)',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'v', unit: 'm/s' },
    series: [{ key: 'v', label: 'v', idea: 'velocity' }],
  },
  {
    title: 'Forces along the slope (+ is up)',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'F', unit: 'N' },
    series: [
      { key: 'friction', label: 'friction f', idea: 'force' },
      { key: 'weightAlong', label: 'weight along slope', idea: 'force', dash: true },
    ],
  },
];

export const energy = {
  unit: 'J',
  stores: [
    { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
    { key: 'potential', label: 'potential', idea: 'potential' },
    { key: 'heat', label: 'heat', idea: 'heat' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'The block slides without tipping or rolling, and the slope does not move.',
  'Sliding friction is μk times the push between block and slope, the same at every speed; at rest, friction gives just what holds the block, up to μs times that push.',
  'No air drag.',
  'The run ends if the block slides off either end of the slope.',
];

// How long the run lasts: until the block slides off an end, or until it stops for good.
const lasts = (s) => s.endTime ?? s.stopTime;

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'heavier',
    ask: 'Use a block twice as heavy.',
    change: (p) => ({ mass: 2 * p.mass }),
    about: 'The time until it stops for good or leaves the slope…',
    options: { up: 'gets longer', same: 'stays the same', down: 'gets shorter' },
    outcome(before, after) {
      const a = inclineSummary(before);
      const b = inclineSummary(after);
      // A block that never moves has no run to time.
      const answer = a.outcome !== 'stays put' && trend(lasts(a), lasts(b));
      // Only the forces along its way: on level ground nothing pulls it, and with μk = 0 nothing rubs.
      const { pull, sliding } = inclineBasics(before);
      const twice = factor(after.mass / before.mass, 2, 'twice');
      const forces = [pull > 0 && `is pulled down the slope ${twice} as hard`, sliding > 0 && `rubs on ${pull > 0 ? 'it' : 'the floor'} ${twice} as hard`].filter(Boolean);
      const why = forces.length > 0 ? `${twice === 'twice' ? 'Twice' : twice} the mass ${forces.join(' and ')}, but it is also ${twice} as hard to speed up or slow down, so every acceleration stays the same.` : 'With no friction on a level floor, nothing changes its speed, whatever its mass.';
      return answer && { answer, explain: `It takes ${fmt(lasts(a))} s both times: it ${a.outcome}. ${why}` };
    },
  },
  {
    id: 'grippier',
    ask: 'Make the surface grip harder at rest: μs up by 0.2.',
    change: (p) => ({ staticFriction: p.staticFriction + 0.2 }),
    about: 'Once it is at rest on the slope, the block…',
    options: { slides: 'slides down the slope', stays: 'stays put' },
    outcome(before, after) {
      // Asked only of a run in which the block is at rest somewhere on a slope: on level ground nothing pulls it.
      if (before.slopeAngle === 0 || (before.startVelocity !== 0 && inclineSummary(before).stopTime === null)) return null;
      const b = inclineBasics(after);
      const tan = fmt(Math.tan(rad(after.slopeAngle)));
      const grip = `Static friction can hold up to μs·N = ${fmt(b.limit)} N`;
      return b.holds
        ? { answer: 'stays', explain: `${grip}, and the pull down the slope, m·g·sin θ, is only ${fmt(b.pull)} N, so it stays put: tan θ = ${tan} is no more than μs = ${fmt(after.staticFriction)}.` }
        : { answer: 'slides', explain: `${grip}, but the pull down the slope, m·g·sin θ, is ${fmt(b.pull)} N, so it slides down: tan θ = ${tan} is more than μs = ${fmt(after.staticFriction)}.` };
    },
  },
  {
    id: 'steeper',
    ask: 'Make the slope 15° steeper.',
    change: (p) => ({ slopeAngle: p.slopeAngle + 15 }),
    about: 'The push of the slope on the block (the normal force)…',
    options: { up: 'goes up', same: 'stays the same', down: 'goes down' },
    outcome(before, after) {
      const a = inclineBasics(before);
      const b = inclineBasics(after);
      const answer = trend(a.normal, b.normal);
      return answer && { answer, explain: `The slope's push went from ${fmt(a.normal)} N to ${fmt(b.normal)} N. On a steeper slope less of the block's weight presses into the slope (N = m·g·cos θ), so the slope pushes back less.` };
    },
  },
];
