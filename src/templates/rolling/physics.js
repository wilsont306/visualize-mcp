// Four bodies of the same mass race from rest down one slope, rolling without slipping: a solid sphere, a solid
// cylinder, a hollow sphere and a hoop. With I = k·m·r², each rolls with constant acceleration g·sin θ/(1 + k),
// whatever its mass and radius. Closed form, SI units. After the bottom each rolls on along a level floor at its
// final speed: the bend is taken as smooth, so no energy is lost there.
import { GRAVITY, rad, deg } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { trend } from '../../core/lesson.js';

// Fastest first. k = I/(m·r²) says how far from the axis the mass sits.
export const SHAPES = [
  { key: 'Sphere', name: 'solid sphere', k: 2 / 5 },
  { key: 'Cylinder', name: 'solid cylinder', k: 1 / 2 },
  { key: 'Hollow', name: 'hollow sphere', k: 2 / 3 },
  { key: 'Hoop', name: 'hoop', k: 1 },
];

export const spec = {
  title: 'Rolling race down a slope',
  topic: 'a race down a slope between a solid sphere, a solid cylinder, a hollow sphere and a hoop rolling without slipping (moment of inertia, rotational kinetic energy, why the hoop comes last).',
  rules: 'rolling is also rejected when slopeAngle is 0 (nothing rolls), and when staticFriction is below tan(slopeAngle)/2, the grip the hoop needs to roll without slipping (the other shapes need less).',
  params: {
    slopeAngle: { label: 'Slope angle', unit: '°', def: 30, min: 0, max: 60, step: 0.5 },
    slopeLength: { label: 'Slope length', unit: 'm', def: 3, min: 0.5, max: 10, step: 0.1 },
    staticFriction: { label: 'Static friction μs', unit: '', def: 0.4, min: 0, max: 1.2, step: 0.01 },
    mass: { label: 'Mass', unit: 'kg', def: 1, min: 0.1, max: 20, step: 0.1 },
    gravity: GRAVITY,
  },
  results: {
    timeSphere: { label: 'Solid sphere: time to the bottom', unit: 's' },
    timeCylinder: { label: 'Solid cylinder: time to the bottom', unit: 's' },
    timeHollow: { label: 'Hollow sphere: time to the bottom', unit: 's' },
    timeHoop: { label: 'Hoop: time to the bottom', unit: 's' },
    speedSphere: { label: 'Solid sphere: speed at the bottom', unit: 'm/s' },
    speedCylinder: { label: 'Solid cylinder: speed at the bottom', unit: 'm/s' },
    speedHollow: { label: 'Hollow sphere: speed at the bottom', unit: 'm/s' },
    speedHoop: { label: 'Hoop: speed at the bottom', unit: 'm/s' },
    accelSphere: { label: 'Solid sphere: acceleration', unit: 'm/s²' },
    accelCylinder: { label: 'Solid cylinder: acceleration', unit: 'm/s²' },
    accelHollow: { label: 'Hollow sphere: acceleration', unit: 'm/s²' },
    accelHoop: { label: 'Hoop: acceleration', unit: 'm/s²' },
    frictionNeeded: { label: 'Least μs for all four to roll', unit: '' },
  },
  live: {
    vSphere: { label: 'Solid sphere speed', unit: 'm/s' },
    vCylinder: { label: 'Solid cylinder speed', unit: 'm/s' },
    vHollow: { label: 'Hollow sphere speed', unit: 'm/s' },
    vHoop: { label: 'Hoop speed', unit: 'm/s' },
  },
};

// One body of the race, k = I/(m·r²).
export function rollingBody(p, k) {
  const th = rad(p.slopeAngle);
  const a = (p.gravity * Math.sin(th)) / (1 + k);
  return {
    a,
    time: Math.sqrt((2 * p.slopeLength) / a),
    speed: Math.sqrt(2 * a * p.slopeLength), // = √(2g·L·sin θ/(1 + k))
    // Its kinetic energy is ½(1 + k)·m·v², and ½k·m·v² of that is spin.
    share: k / (1 + k),
    // Friction f = k·m·a turns it; rolling holds while f ≤ μs·m·g·cos θ.
    grip: (Math.tan(th) * k) / (1 + k),
    // Each drops the same height, so each arrives with the same kinetic energy m·g·L·sin θ.
    energy: p.mass * p.gravity * p.slopeLength * Math.sin(th),
  };
}

const SLIPPING = ['', 'the hoop', 'the hoop and the hollow sphere', 'all but the solid sphere', 'all four'];

// The hoop needs the most grip (k/(1 + k) is largest for k = 1), so if it rolls, all four roll.
export function rollingProblem(p, name = (key) => key) {
  if (!(p.slopeAngle > 0)) return `rolling: on a level slope (0°) nothing rolls. Raise ${name('slopeAngle')}.`;
  const need = rollingBody(p, 1).grip;
  if (p.staticFriction >= need - 1e-12) return null;
  const slip = SHAPES.filter(({ k }) => rollingBody(p, k).grip > p.staticFriction + 1e-12).length;
  const enough = Math.ceil(need * 100 - 1e-9) / 100; // on the slider's 0.01 steps
  const steepest = Math.floor(2 * deg(Math.atan(2 * p.staticFriction))) / 2; // on the slider's 0.5° steps
  const raise = `${name('staticFriction')} to ${fmt(enough)} or more`;
  const fix = steepest > 0 ? `Lower ${name('slopeAngle')} to ${fmt(steepest)}° or less, or raise ${raise}` : `Raise ${raise}`;
  return `rolling: at ${fmt(p.slopeAngle)}° the hoop needs μs ≥ ${fmt(need)} to roll without slipping, but μs is ${fmt(p.staticFriction)}, so ${SLIPPING[slip]} would slip. ${fix}.`;
}

export const refuse = rollingProblem;

export function rollingSummary(p) {
  const [sphere, cylinder, hollow, hoop] = SHAPES.map(({ k }) => rollingBody(p, k));
  return {
    timeSphere: sphere.time,
    timeCylinder: cylinder.time,
    timeHollow: hollow.time,
    timeHoop: hoop.time,
    speedSphere: sphere.speed,
    speedCylinder: cylinder.speed,
    speedHollow: hollow.speed,
    speedHoop: hoop.speed,
    accelSphere: sphere.a,
    accelCylinder: cylinder.a,
    accelHollow: hollow.a,
    accelHoop: hoop.a,
    frictionNeeded: hoop.grip,
    equation: 'a = g·sin θ/(1 + k),   t = √(2L/a),   v = √(2g·L·sin θ/(1 + k)),   I = k·m·r² with k = 2/5 (solid sphere), 1/2 (solid cylinder), 2/3 (hollow sphere), 1 (hoop);   rolls without slipping while μs ≥ tan θ·k/(1 + k)',
  };
}

export const summary = rollingSummary;

// Where a body (k) is at time t from the start: the distance s along its path (down the slope, then on along the
// floor), its speed v and its velocity (vx, vy), x along the floor and y up.
export function rollingAt(p, k, t) {
  const b = rollingBody(p, k);
  const th = rad(p.slopeAngle);
  if (t <= b.time) {
    const v = b.a * t;
    return { s: 0.5 * b.a * t * t, v, vx: v * Math.cos(th), vy: -v * Math.sin(th) };
  }
  return { s: p.slopeLength + b.speed * (t - b.time), v: b.speed, vx: b.speed, vy: 0 };
}

// What the page plays and plots: until the hoop, last, has reached the bottom and rolled on a little. Energies are
// the four bodies' together, potential measured from the floor at the bottom of each lane.
export function track(p) {
  const horizon = 1.05 * rollingBody(p, 1).time;
  const th = rad(p.slopeAngle);
  const mg = p.mass * p.gravity;
  return {
    horizon,
    at(time) {
      const t = Math.min(horizon, Math.max(0, time));
      const st = { t };
      let potential = 0;
      let translational = 0;
      let rotational = 0;
      for (const { key, k } of SHAPES) {
        const b = rollingAt(p, k, t);
        st[`s${key}`] = b.s;
        st[`v${key}`] = b.v;
        st[`vx${key}`] = b.vx;
        st[`vy${key}`] = b.vy;
        potential += mg * Math.max(0, p.slopeLength - b.s) * Math.sin(th);
        translational += 0.5 * p.mass * b.v * b.v;
        rotational += 0.5 * k * p.mass * b.v * b.v;
      }
      // The forces on the hoop, for its free-body diagram. On the slope friction f = k·m·a (k = 1) acts up the
      // slope and turns it; on the level floor it rolls on at a steady speed and needs none.
      const onSlope = st.sHoop < p.slopeLength;
      const normal = onSlope ? mg * Math.cos(th) : mg;
      const friction = onSlope ? mg * Math.sin(th) * rollingBody(p, 1).share : 0;
      return {
        ...st,
        potential,
        translational,
        rotational,
        total: potential + translational + rotational,
        weight: mg,
        normal,
        normalX: onSlope ? normal * Math.sin(th) : 0,
        normalY: onSlope ? normal * Math.cos(th) : normal,
        friction,
        frictionX: -friction * Math.cos(th),
        frictionY: friction * Math.sin(th),
      };
    },
  };
}

export const graphs = [
  {
    title: 'Speed: solid vs hollow sphere',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'v', unit: 'm/s' },
    series: [
      { key: 'vSphere', label: 'solid sphere', idea: 'velocity' },
      { key: 'vHollow', label: 'hollow sphere', idea: 'velocity', dash: true },
    ],
  },
  {
    title: 'Speed: solid cylinder vs hoop',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'v', unit: 'm/s' },
    series: [
      { key: 'vCylinder', label: 'solid cylinder', idea: 'velocity' },
      { key: 'vHoop', label: 'hoop', idea: 'velocity', dash: true },
    ],
  },
];

// The bar adds up all four bodies (the track's energies), while the notes give what each one arrives with.
export const energy = {
  unit: 'J',
  total: 'total (all four)',
  stores: [
    { key: 'translational', label: 'translational (all four)', idea: 'kinetic' },
    { key: 'rotational', label: 'rotational (all four)', idea: 'kinetic', hatch: true },
    { key: 'potential', label: 'potential (all four)', idea: 'potential' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'Every shape rolls without slipping, so friction takes no energy.',
  'No air drag and no rolling resistance: the shapes and the slope are perfectly hard.',
  'Each shape is perfectly round and even; k (2/5, 1/2, 2/3 or 1) says how far from its axle its mass sits.',
  'The hollow sphere has a thin wall and the hoop is a thin ring: all their mass sits one radius from the centre, which gives k\u00a0=\u00a02/3 and k\u00a0=\u00a01.',
  'The bend at the bottom is smooth, so each rolls on along the floor at its final speed.',
];

const [SPHERE, , , HOOP] = SHAPES;
const TIME = { up: 'gets longer', same: 'stays the same', down: 'gets shorter' };
const HOOP_TIME = 'The time the hoop takes to reach the bottom…';

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'heavier',
    ask: 'Make every shape twice as heavy.',
    change: (p) => ({ mass: 2 * p.mass }),
    about: HOOP_TIME,
    options: TIME,
    outcome(before, after) {
      const a = rollingBody(before, HOOP.k).time;
      const answer = trend(a, rollingBody(after, HOOP.k).time);
      return answer && { answer, explain: `The hoop takes ${fmt(a)} s both times. A heavier hoop is pulled down the slope harder, but it is just as much harder to speed up and to spin, so it rolls down just as fast. The time depends on the slope's length and angle, on gravity and on how the mass is spread out (k), not on how much mass there is.` };
    },
  },
  {
    id: 'grippier',
    ask: 'Make the slope twice as grippy.',
    change: (p) => ({ staticFriction: 2 * p.staticFriction }),
    about: HOOP_TIME,
    options: TIME,
    outcome(before, after) {
      const hoop = rollingBody(before, HOOP.k);
      const answer = trend(hoop.time, rollingBody(after, HOOP.k).time);
      const most = (p) => p.staticFriction * p.mass * p.gravity * Math.cos(rad(p.slopeAngle));
      return answer && { answer, explain: `The hoop takes ${fmt(hoop.time)} s both times. Rolling without slipping, friction gives only the push that turns it, k·m·a = ${fmt(HOOP.k * before.mass * hoop.a)} N; more grip just raises the most friction could give, from ${fmt(most(before))} N to ${fmt(most(after))} N, so nothing changes.` };
    },
  },
  {
    id: 'longer',
    ask: 'Use a slope twice as long, at the same angle.',
    change: (p) => ({ slopeLength: 2 * p.slopeLength }),
    about: 'The time between the solid sphere and the hoop reaching the bottom…',
    options: { up: 'gets longer', same: 'stays the same', down: 'gets shorter' },
    outcome(before, after) {
      const gap = (p) => rollingBody(p, HOOP.k).time - rollingBody(p, SPHERE.k).time;
      const answer = trend(gap(before), gap(after));
      return answer && { answer, explain: `The sphere wins by ${fmt(gap(after))} s instead of ${fmt(gap(before))} s. Each still speeds up steadily at its own rate, the sphere at ${fmt(rollingBody(before, SPHERE.k).a)} m/s² and the hoop at ${fmt(rollingBody(before, HOOP.k).a)} m/s², so on a longer slope the faster one pulls further ahead.` };
    },
  },
];
