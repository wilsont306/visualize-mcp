// A cart on a frictionless roller-coaster track. It is let go from rest at the top of a straight 60° drop, curves
// through a valley onto the ground, runs into a vertical circular loop whose bottom is on the ground, and runs out
// along the ground. Nothing takes energy away, so its speed anywhere comes from its height alone,
// v = √(2g(h − y)), and so does the track's push, N = m(g·cos θ + v²/r) (θ how far the direction of travel has
// turned from level, so π at the top of the loop; r the radius of the bend). Where the cart is at each moment has
// no closed form on the curves, so the clock is RK4 on s'' = −g·sin θ (s along the track); every speed and force
// shown comes from the height. Below 2.5R the cart leaves the loop where N reaches 0 and flies on the exact
// projectile parabola until it meets the loop again, where the run stops. SI units; y is the height above the
// ground, which is the bottom of the loop.
import { rk4Step } from '../../core/rk4.js';
import { GRAVITY, deg } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { factor, trend } from '../../core/lesson.js';

const DROP = Math.PI / 3; // the drop slopes 60° down
const RUN_IN = 1.25; // the run from the valley to the loop's bottom, in loop radii: it clears the loop by a quarter radius
const RUN_OUT = 1.5; // the run out past the loop's bottom to where the scene ends, in loop radii
const LOW = 0.5; // release height over loop radius: below this the hill is too small to see beside the loop,
const HIGH = 8; // and above this the loop is too small to see beside the hill
const STEPS = 400; // RK4 steps in √(r/g) on a curve of radius r

export const LOOPS = 'goes round the loop';
export const LEAVES = 'leaves the track';
export const ROLLS_BACK = 'rolls back';

export const spec = {
  title: 'Roller-coaster loop',
  topic: 'a cart on a frictionless roller-coaster track with a drop and a vertical loop (energy conservation, speed from height, the normal force in a loop, the least height 2.5R to loop the loop, leaving the track).',
  rules: `energytrack is also rejected when releaseHeight is less than ${LOW} or more than ${HIGH} times loopRadius, since the hill or the loop would be too small to see.`,
  params: {
    releaseHeight: { label: 'Release height', unit: 'm', def: 6, min: 0.1, max: 60, step: 0.1 },
    loopRadius: { label: 'Loop radius', unit: 'm', def: 2, min: 0.1, max: 20, step: 0.05 },
    mass: { label: 'Mass', unit: 'kg', def: 1, min: 0.1, max: 20, step: 0.1 },
    gravity: GRAVITY,
  },
  results: {
    regime: { label: 'What happens', unit: '' },
    minHeight: { label: 'Least release height to loop (2.5R)', unit: 'm' },
    bottomSpeed: { label: 'Speed at the bottom', unit: 'm/s' },
    topSpeed: { label: 'Speed at the top of the loop', unit: 'm/s', none: 'never gets there' },
    bottomNormal: { label: 'Normal force at the bottom of the loop', unit: 'N' },
    bottomRatio: { label: 'Normal force at the bottom ÷ weight', unit: '' },
    topNormal: { label: 'Normal force at the top of the loop', unit: 'N', none: 'never gets there' },
    leaveAngle: { label: 'Leaves the track at (from the bottom)', unit: '°', none: 'stays on the track' },
    leaveHeight: { label: 'Height where it leaves', unit: 'm', none: 'stays on the track' },
    highest: { label: 'Highest point in the loop', unit: 'm' },
  },
  live: {
    y: { label: 'Height', unit: 'm' },
    speed: { label: 'Speed', unit: 'm/s' },
    normal: { label: 'Normal force N', unit: 'N' },
  },
};

// Returns a message when the hill or the loop would be too small to see, otherwise null. name as in checkParams.
export function refuse(p, name = (key) => key) {
  const ratio = p.releaseHeight / p.loopRadius;
  const sizes = `a release height of ${fmt(p.releaseHeight)} m and a loop radius of ${fmt(p.loopRadius)} m`;
  if (ratio < LOW * (1 - 1e-9)) {
    return `energytrack: with ${sizes}, the hill is under half the loop's radius and too small to see beside the loop. Raise ${name('releaseHeight')} or lower ${name('loopRadius')}.`;
  }
  if (ratio > HIGH * (1 + 1e-9)) {
    return `energytrack: with ${sizes}, the hill is over ${HIGH} times the loop's radius and the loop too small to see beside it. Lower ${name('releaseHeight')} or raise ${name('loopRadius')}.`;
  }
  return null;
}

// h ≥ 2.5R: N stays ≥ 0 all the way round. h ≤ R: the cart stops on the loop's lower half, where N is still ≥ 0,
// and rolls back. Between them N reaches 0 on the upper half and it leaves. The margin only absorbs rounding in h/R:
// within it the push where the cart stops, −mg(h/R − 1), is under 1e-9 N and prints as 0.
export function regimeOf(h, R) {
  if (h >= 2.5 * R) return LOOPS;
  if (h <= R * (1 + 1e-12)) return ROLLS_BACK;
  return LEAVES;
}

// The track as five pieces laid end to end from the release point: the drop, the valley (an arc of radius
// min(h, 1.5R), which ends level on the ground), the run in, the loop (a whole circle of radius R) and the run out.
// Each piece starts at (x, y) heading at angle heading (radians, anticlockwise from +x) and bends anticlockwise
// with curvature 1/r (0 when straight). s0 is where it starts along the track.
export function trackShape({ releaseHeight: h, loopRadius: R }) {
  const valley = Math.min(h, 1.5 * R);
  const drop = (h - valley * (1 - Math.cos(DROP))) / Math.sin(DROP);
  const dropEnd = [drop * Math.cos(DROP), h - drop * Math.sin(DROP)];
  const valleyX = dropEnd[0] + valley * Math.sin(DROP);
  const loopX = valleyX + RUN_IN * R;
  const pieces = [];
  let s0 = 0;
  for (const [length, x, y, heading, curvature] of [
    [drop, 0, h, -DROP, 0],
    [valley * DROP, dropEnd[0], dropEnd[1], -DROP, 1 / valley],
    [RUN_IN * R, valleyX, 0, 0, 0],
    [2 * Math.PI * R, loopX, 0, 0, 1 / R],
    [RUN_OUT * R, loopX, 0, 0, 0],
  ]) {
    pieces.push({ s0, length, x, y, heading, curvature });
    s0 += length;
  }
  return { pieces, length: s0, valley, valleyX, loopX, loopStart: pieces[3].s0, loopEnd: pieces[4].s0, endX: loopX + RUN_OUT * R };
}

// Where the track is at distance s along it: the point, its heading and its curvature. Before the start and past the
// end it runs on straight.
export function trackPoint(shape, s) {
  const { pieces } = shape;
  let i = 0;
  while (i < pieces.length - 1 && s >= pieces[i + 1].s0) i++;
  const q = pieces[i];
  const d = s - q.s0;
  const k = q.curvature;
  if (k === 0) return { x: q.x + d * Math.cos(q.heading), y: q.y + d * Math.sin(q.heading), heading: q.heading, curvature: 0 };
  const heading = q.heading + k * d;
  return {
    x: q.x + (Math.sin(heading) - Math.sin(q.heading)) / k,
    y: q.y + (Math.cos(q.heading) - Math.cos(heading)) / k,
    heading,
    curvature: k,
  };
}

// Where the cart leaves the loop and its flight, for R < h < 2.5R. On the loop at angle φ from the bottom,
// v² = 2g(h − R + R·cos φ) and N = mg(2h/R − 2 + 3·cos φ), so N = 0 where cos φ = (2 − 2h/R)/3, at height
// (R + 2h)/3. There gravity alone bends the path as tightly as the loop, so the parabola touches the circle to
// second order, and |P(τ) − C|² = R² leaves τ³·g·(g·τ/4 − v_y) = 0: it meets the loop again after 4·v_y/g, at the
// angle −3φ (mod 360°).
export function leavePoint({ releaseHeight: h, loopRadius: R, gravity: g }) {
  const c = (2 - (2 * h) / R) / 3;
  const phi = Math.acos(c);
  const y = R * (1 - c);
  const speed = Math.sqrt(2 * g * (h - y));
  const vx = speed * Math.cos(phi);
  const vy = speed * Math.sin(phi);
  const landPhi = (((-3 * phi) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return { phi, y, speed, vx, vy, time: (4 * vy) / g, apex: y + (vy * vy) / (2 * g), landPhi };
}

export function energytrackSummary(p) {
  const { releaseHeight: h, loopRadius: R, mass: m, gravity: g } = p;
  const regime = regimeOf(h, R);
  const leave = regime === LEAVES ? leavePoint(p) : null;
  return {
    regime,
    minHeight: 2.5 * R,
    bottomSpeed: Math.sqrt(2 * g * h),
    topSpeed: regime === LOOPS ? Math.sqrt(2 * g * (h - 2 * R)) : null,
    bottomNormal: m * g * ((2 * h) / R + 1),
    bottomRatio: (2 * h) / R + 1,
    topNormal: regime === LOOPS ? m * g * ((2 * h) / R - 5) : null,
    leaveAngle: leave ? deg(leave.phi) : null,
    leaveHeight: leave ? leave.y : null,
    highest: regime === LOOPS ? 2 * R : leave ? leave.apex : h,
    equation: 'v = √(2g(h − y)),   N = m(g·cos θ + v²/r),   round the loop when h ≥ 2.5R',
  };
}

export const summary = energytrackSummary;

// One leg of the run on a straight piece: the acceleration along it is the constant −g·sin θ, so s and v are closed
// form. τ is the time since the leg began.
function straightLeg(t0, s0, v0, a, span) {
  return { t0, span, at: (tau) => ({ s: s0 + v0 * tau + 0.5 * a * tau * tau, v: v0 + a * tau }) };
}

// One leg of the run on an arc q, which has no elementary closed form: RK4 on s'' = −g·sin θ(s), sampled every
// √(r/g)/STEPS, until done(s, v). The step that crosses the event is halved down to the moment it happens.
function curveLeg(t0, s0, v0, q, g, done) {
  const f = ([s, v]) => [v, -g * Math.sin(q.heading + q.curvature * (s - q.s0))];
  const dt = Math.sqrt(1 / (q.curvature * g)) / STEPS;
  const S = [s0];
  const V = [v0];
  let y = [s0, v0];
  for (;;) {
    const next = rk4Step(y, dt, f);
    if (done(next)) break;
    y = next;
    S.push(y[0]);
    V.push(y[1]);
    if (S.length > 1e6) throw new Error('energytrack: the cart never reached the end of a curve');
  }
  let lo = 0;
  let hi = dt;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (done(rk4Step(y, mid, f))) hi = mid;
    else lo = mid;
  }
  return {
    t0,
    span: (S.length - 1) * dt + hi,
    at(tau) {
      const i = Math.min(S.length - 1, Math.floor(tau / dt));
      const [s, v] = rk4Step([S[i], V[i]], tau - i * dt, f);
      return { s, v };
    },
  };
}

// The clock, leg by leg from rest at the release point: down the drop, through the valley, along the run in and
// into the loop, until the loop's end (then along the run out), the point where it leaves, or the moment it stops.
// Just above h = R the cart reaches the leave point almost at rest: within one step it can pass it and turn back, or
// by rounding turn a hair short of it. Stopping when it turns catches both, and the halving finds the moment it passed
// the leave point, or turned. A cart that rolls back retraces its way exactly, time reversed, and is back at rest
// where it started at twice the stopping time. Returns the time it stops or leaves (event), the run's end and s and v
// at any time in [0, end].
function runClock(p, shape, regime) {
  const { gravity: g, loopRadius: R } = p;
  const [drop, valley, runIn, loop, runOut] = shape.pieces;
  const legs = [];
  let t = 0;
  const add = (leg) => {
    legs.push(leg);
    t += leg.span;
    return leg.at(leg.span);
  };
  const a = -g * Math.sin(drop.heading);
  let end = add(straightLeg(0, 0, 0, a, Math.sqrt((2 * drop.length) / a)));
  end = add(curveLeg(t, end.s, end.v, valley, g, ([s]) => s >= runIn.s0));
  end = add(straightLeg(t, end.s, end.v, 0, runIn.length / end.v));
  const sLeave = regime === LEAVES ? loop.s0 + R * leavePoint(p).phi : Infinity;
  const done = regime === LOOPS ? ([s]) => s >= runOut.s0 : regime === LEAVES ? ([s, v]) => s >= sLeave || v < 0 : ([, v]) => v < 0;
  end = add(curveLeg(t, end.s, end.v, loop, g, done));
  const event = t;
  if (regime === LOOPS) add(straightLeg(t, end.s, end.v, 0, runOut.length / end.v));
  const last = regime === ROLLS_BACK ? 2 * event : t;
  return {
    event,
    end: last,
    at(time) {
      let tc = Math.min(Math.max(time, 0), last);
      const back = regime === ROLLS_BACK && tc > event;
      if (back) tc = 2 * event - tc;
      const leg = legs.find((l) => tc <= l.t0 + l.span) ?? legs[legs.length - 1];
      const { s, v } = leg.at(tc - leg.t0);
      return { s, v: back ? -v : v };
    },
  };
}

// What the page plays and plots, from release to the end of the run. Forces in newtons, energies in joules,
// potential measured from the ground. The cart faces along the track (in flight, along its velocity); N pushes
// along (nx, ny), square to the track on the side the cart rides.
export function track(p) {
  const { releaseHeight: h, mass: m, gravity: g } = p;
  const shape = trackShape(p);
  const regime = regimeOf(h, p.loopRadius);
  const clock = runClock(p, shape, regime);
  const leave = regime === LEAVES ? leavePoint(p) : null;
  const horizon = leave ? clock.event + leave.time : clock.end;
  const leaveAt = leave ? trackPoint(shape, shape.loopStart + p.loopRadius * leave.phi) : null;
  const sLeave = leave ? shape.loopStart + p.loopRadius * leave.phi : 0;
  const state = (t, x, y, heading, vx, vy, speed, normal, s, ds, flying) => {
    const kinetic = 0.5 * m * speed * speed;
    const potential = m * g * y;
    return {
      t,
      x,
      y,
      heading,
      vx,
      vy,
      speed,
      normal,
      nx: -Math.sin(heading),
      ny: Math.cos(heading),
      weight: m * g,
      kinetic,
      potential,
      total: kinetic + potential,
      s,
      ds,
      flying,
    };
  };
  return {
    horizon,
    at(t) {
      const tc = Math.min(Math.max(t, 0), horizon);
      if (leave && tc >= clock.event) {
        const tau = tc - clock.event;
        const x = leaveAt.x + leave.vx * tau;
        const y = leaveAt.y + leave.vy * tau - 0.5 * g * tau * tau;
        const vx = leave.vx;
        const vy = leave.vy - g * tau;
        const speed = Math.sqrt(2 * g * Math.max(0, h - y));
        return state(t, x, y, Math.atan2(vy, vx), vx, vy, speed, 0, sLeave, leave.speed, 1);
      }
      const { s, v } = clock.at(tc);
      const pt = trackPoint(shape, s);
      const speed = Math.sqrt(2 * g * Math.max(0, h - pt.y));
      const way = v < 0 ? -1 : 1;
      const normal = m * (g * Math.cos(pt.heading) + pt.curvature * speed * speed);
      return state(t, pt.x, pt.y, pt.heading, way * speed * Math.cos(pt.heading), way * speed * Math.sin(pt.heading), speed, normal, s, v, 0);
    },
  };
}

export const graphs = [
  {
    title: 'Normal force against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'F', unit: 'N' },
    series: [
      { key: 'normal', label: 'N', idea: 'force' },
      { key: 'weight', label: 'mg', idea: 'force', dash: true },
    ],
  },
  {
    title: 'Energy against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'E', unit: 'J' },
    series: [
      { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
      { key: 'potential', label: 'potential', idea: 'potential' },
      { key: 'total', label: 'total', idea: 'total' },
    ],
  },
];

export const energy = {
  unit: 'J',
  stores: [
    { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
    { key: 'potential', label: 'potential', idea: 'potential' },
  ],
};

// What the model leaves out.
export const assumptions = [
  'The cart is a point: its size and its wheels are left out.',
  'No friction and no air drag, so it never loses energy.',
  "Nothing locks the cart to the rail: only the track's push holds it on, so it can fall off. The run stops where a falling cart meets the loop again.",
  'The track is rigid and the loop is a perfect circle.',
];

// The lesson's names for the three regimes.
const ROUND = { [LOOPS]: 'loops', [LEAVES]: 'leaves', [ROLLS_BACK]: 'rolls' };

export const lesson = [
  {
    id: 'heavier',
    ask: 'Use a cart twice as heavy.',
    change: (p) => ({ mass: 2 * p.mass }),
    about: 'Its speed at the bottom, on the ground…',
    options: { up: 'goes up', same: 'stays the same', down: 'goes down' },
    outcome(before, after) {
      const a = energytrackSummary(before).bottomSpeed;
      const b = energytrackSummary(after).bottomSpeed;
      const answer = trend(a, b);
      const twice = factor(after.mass / before.mass, 2, 'twice');
      return answer && { answer, explain: `It reaches the ground at ${fmt(a)} m/s before and ${fmt(b)} m/s after. ${twice === 'twice' ? 'Twice' : twice} the mass gets ${twice} the energy from falling the same height but has ${twice} the mass to speed up, so v = √(2gh) has no mass in it.` };
    },
  },
  {
    id: 'lower',
    ask: 'Let it go from three quarters of the height.',
    change: (p) => ({ releaseHeight: 0.75 * p.releaseHeight }),
    about: 'Going round the loop, the cart…',
    options: { loops: 'makes it all the way round', leaves: 'falls off the track', rolls: 'rolls back down' },
    outcome(before, after) {
      const s = energytrackSummary(after);
      const R = after.loopRadius;
      // The slider's step can land across 2.5R or R from exactly three quarters, which is what the student works from.
      if (regimeOf(0.75 * before.releaseHeight, R) !== s.regime) return null;
      const from = `Let go from ${fmt(after.releaseHeight)} m instead of ${fmt(before.releaseHeight)} m`;
      const enough = fmt(s.topNormal) === '0' ? "only just fast enough: the track's push falls to zero there" : 'fast enough for the track to push on it all the way round';
      const explain = {
        [LOOPS]: `${from}, it is still at least 2.5R = ${fmt(s.minHeight)} m up, so it is going ${fmt(s.topSpeed)} m/s at the top, ${enough}.`,
        [LEAVES]: `${from}, it is below 2.5R = ${fmt(s.minHeight)} m${after.releaseHeight > 2 * R ? `, even though that is higher than the top of the loop (${fmt(2 * R)} m)` : ''}. On its way up the loop it gets too slow for the track to keep pushing: the push falls to zero ${fmt(s.leaveAngle)}° round, ${fmt(s.leaveHeight)} m up, and it falls off.`,
        [ROLLS_BACK]: `${from}, it is no higher than the middle of the loop (R = ${fmt(R)} m). It climbs the lower half of the loop to ${fmt(after.releaseHeight)} m, stops, and rolls back down.`,
      }[s.regime];
      return { answer: ROUND[s.regime], explain };
    },
  },
  {
    id: 'bigger',
    ask: 'Make the loop twice as big.',
    change: (p) => ({ loopRadius: 2 * p.loopRadius }),
    about: "At the bottom of the loop, the track's push on the cart…",
    options: { up: 'gets bigger', same: 'stays the same', down: 'gets smaller' },
    outcome(before, after) {
      const a = energytrackSummary(before).bottomNormal;
      const b = energytrackSummary(after).bottomNormal;
      const answer = trend(a, b);
      return answer && { answer, explain: `The push at the bottom went from ${fmt(a)} N to ${fmt(b)} N. The cart still arrives at ${fmt(energytrackSummary(after).bottomSpeed)} m/s, but a wider loop bends its path less sharply, so the track has less turning to do: N = m·(g + v²/R).` };
    },
  },
];
