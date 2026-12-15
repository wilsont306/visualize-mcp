// A cube lowered on a string into a tank of fluid: Archimedes' principle, in closed form. SI units.
//
// Model: a winch lowers the block at a steady 1 cm/s, slowly enough that the forces on it balance at every moment
// (quasi-static: drag, waves and the block's own kinetic energy are left out). The tank is the one drawn, 3.6 block
// sides wide and 5/3 across (a floor of 6 block faces), with the fluid 1.5 sides deep before the block goes in, so
// the level rises as the block pushes fluid aside: lowered by s, a block partly under is under by d = k·s, with
// k = A/(A − a²) for a tank floor of area A. The block starts with its bottom touching the fluid. It is lowered until the scale reads zero (it
// floats; the string goes just slack) or, if it sinks, until its bottom is 1.3 sides under the surface. Then it
// rests for a third of the time that took.
import { GRAVITY } from '../../core/quantities.js';
import { formatNumber as fmt } from '../../core/format.js';
import { trend } from '../../core/lesson.js';

// The tank in block sides: inner width, front to back, wall height, the fluid's depth before the block goes in, and
// how far under the surface a sinking block's bottom is lowered.
export const TANK = { width: 3.6, across: 5 / 3, height: 2, fluid: 1.5, sinkTo: 1.3 };
export const LOWER_SPEED = 0.01; // m/s

export const spec = {
  title: 'Buoyancy: a block lowered into a fluid',
  topic: "an object in a liquid: whether it floats or sinks, how much of it is under, buoyant force and Archimedes' principle, apparent weight on a spring scale (wood, ice or metal in water, oil or mercury).",
  params: {
    blockDensity: { label: 'Block density', unit: 'kg/m³', def: 600, min: 100, max: 20000, step: 10 },
    fluidDensity: { label: 'Fluid density', unit: 'kg/m³', def: 1000, min: 500, max: 13600, step: 10 },
    blockSize: { label: 'Block side', unit: 'm', def: 0.1, min: 0.02, max: 1, step: 0.01 },
    gravity: GRAVITY,
  },
  results: {
    outcome: { label: 'Floats or sinks', unit: '' },
    mass: { label: 'Block mass', unit: 'kg' },
    weight: { label: 'Weight mg', unit: 'N' },
    fractionUnder: { label: 'Fraction under, floating', unit: '', none: 'none: it sinks' },
    buoyancyFull: { label: 'Buoyant force fully under', unit: 'N' },
    apparentWeight: { label: 'Scale reading fully under', unit: 'N', none: 'none: it floats' },
  },
  live: {
    depth: { label: 'Depth of its bottom', unit: 'm' },
    buoyancy: { label: 'Buoyant force', unit: 'N' },
    reading: { label: 'Scale reading', unit: 'N' },
  },
};

// Every block, fluid, size and gravity in range gives a scene: the block floats, sinks or hangs neutrally.
export function refuse() {
  return null;
}

function basics({ blockDensity, fluidDensity, blockSize: a, gravity: g }) {
  const area = TANK.width * TANK.across; // the tank's floor, in block faces (a²)
  const k = area / (area - 1);
  const weight = blockDensity * g * a ** 3;
  const buoyancyFull = fluidDensity * g * a ** 3;
  const floats = blockDensity <= fluidDensity;
  const restDepth = floats ? (a * blockDensity) / fluidDensity : a; // how far under it ends up
  const full = a / k; // lowered this far, it is just under
  // How far the winch lowers it: until the buoyant force carries the whole weight, or the bottom is sinkTo under.
  const stop = floats ? restDepth / k : (TANK.sinkTo - 1 / area) * a;
  return { a, area, k, weight, buoyancyFull, floats, restDepth, full, stop };
}

// The state t seconds after the winch starts, clamped to the run. Heights are above the tank's floor; energies
// in J: the block's height above where it ends up, the work done lifting the fluid it pushes aside, and the work
// the winch's brake turns into heat holding the string back. Their sum is the weight times the distance lowered.
export function buoyancyAt(p, t) {
  const b = basics(p);
  const { a, k, weight } = b;
  const lowered = Math.min(Math.max(LOWER_SPEED * t, 0), b.stop);
  const submerged = Math.min(k * lowered, b.restDepth);
  const bottom = TANK.fluid * a - lowered;
  const level = TANK.fluid * a + submerged / b.area; // the fluid pushed aside spreads over the whole tank
  const buoyancy = p.fluidDensity * p.gravity * a * a * submerged;
  const fluidRaised = lowered <= b.full ? 0.5 * p.fluidDensity * p.gravity * a * a * k * lowered ** 2 : b.buoyancyFull * (lowered - b.full / 2);
  return {
    lowered,
    submerged,
    fraction: submerged / a,
    bottom,
    level,
    depth: level - bottom,
    buoyancy,
    reading: Math.max(0, weight - buoyancy),
    weight,
    blockHeight: weight * (b.stop - lowered),
    fluidRaised,
    heat: weight * lowered - fluidRaised,
    total: weight * b.stop,
  };
}

export function buoyancySummary(p) {
  const b = basics(p);
  const neutral = p.blockDensity === p.fluidDensity;
  return {
    outcome: neutral ? 'neutrally buoyant' : b.floats ? 'floats' : 'sinks',
    mass: p.blockDensity * p.blockSize ** 3,
    weight: b.weight,
    fractionUnder: b.floats ? p.blockDensity / p.fluidDensity : null,
    buoyancyFull: b.buoyancyFull,
    apparentWeight: b.floats && !neutral ? null : b.weight - b.buoyancyFull,
    equation: 'F_b = ρ_f·g·a²·d, the weight of the fluid pushed aside;  scale reading T = m·g − F_b;  it floats with d/a = ρ_b/ρ_f',
  };
}

export const summary = buoyancySummary;

// What the page plays and plots: the lowering, then a rest a third as long. stopTime is when the winch stops.
export function track(p) {
  const stopTime = basics(p).stop / LOWER_SPEED;
  return {
    horizon: (4 / 3) * stopTime,
    stopTime,
    at: (t) => ({ t, ...buoyancyAt(p, t) }),
  };
}

export const graphs = [
  {
    title: 'Forces on the block against depth',
    x: { key: 'depth', label: 'depth', unit: 'm' },
    y: { label: 'F', unit: 'N' },
    series: [
      { key: 'buoyancy', label: 'buoyant force', idea: 'force' },
      { key: 'reading', label: 'scale reading', idea: 'force', dash: true },
      { key: 'weight', label: 'weight', idea: 'total' },
    ],
  },
];

export const energy = {
  unit: 'J',
  stores: [
    { key: 'blockHeight', label: 'block height', idea: 'potential' },
    { key: 'fluidRaised', label: 'fluid raised', idea: 'potential', hatch: true },
    { key: 'heat', label: 'brake heat', idea: 'heat' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  'The block is lowered so slowly that the forces on it always balance: no splashes, waves or drag.',
  'The fluid has the same density all the way down and cannot be squashed.',
  'The block has the same density all through and stays level.',
  'The string has no mass and does not stretch.',
];

// The share of the block under the surface once it settles: ρ_b/ρ_f when it floats, all of it when it sinks.
const share = (p) => Math.min(1, p.blockDensity / p.fluidDensity);
const floats = (p) => p.blockDensity <= p.fluidDensity;
const pct = (x) => fmt(100 * x);
const ABOUT = 'Once it settles, the share of the block under the surface…';
const MORE = { up: 'goes up', same: 'stays the same', down: 'goes down' };

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'bigger',
    ask: 'Use a block with twice the side.',
    change: (p) => ({ blockSize: 2 * p.blockSize }),
    about: ABOUT,
    options: MORE,
    outcome(before, after) {
      const answer = trend(share(before), share(after));
      const m1 = buoyancySummary(before).mass;
      const m2 = buoyancySummary(after).mass;
      // A side played as its slider's step can be a little off twice: then the masses say how much heavier it is.
      const heavier = `${fmt(m2 / m1) === '8' ? 'Twice the side makes it' : 'The bigger block is'} ${fmt(m2 / m1)} times as heavy (${fmt(m2)} kg instead of ${fmt(m1)} kg)`;
      return answer && { answer, explain: floats(before)
        ? `${pct(share(before))}% of it is under both times: the share under is its density over the fluid's, ${fmt(before.blockDensity)} ÷ ${fmt(before.fluidDensity)}. ${heavier}, but at the same share under it also pushes aside ${fmt(m2 / m1)} times as much fluid.`
        : `It sinks both times. ${heavier}, but fully under it also pushes aside ${fmt(m2 / m1)} times as much fluid, so it is still heavier than the fluid it pushes aside.` };
    },
  },
  {
    id: 'denser',
    ask: 'Use a fluid one and a half times as dense.',
    change: (p) => ({ fluidDensity: 1.5 * p.fluidDensity }),
    about: ABOUT,
    options: MORE,
    outcome(before, after) {
      const a = share(before);
      const b = share(after);
      const answer = trend(a, b);
      if (!answer) return null;
      const block = `the block's ${fmt(before.blockDensity)} kg/m³`;
      let explain;
      if (floats(before)) explain = `The share under went from ${pct(a)}% to ${pct(b)}%. A denser fluid holds the block up with less of it under: it only has to push aside its own weight of fluid.`;
      else if (b === 1 && floats(after)) explain = `It sank before: fluid of ${fmt(before.fluidDensity)} kg/m³ is less dense than ${block}. Fluid of ${fmt(after.fluidDensity)} kg/m³ is just as dense, so fully under it hangs where it is, neither rising nor sinking.`;
      else if (floats(after)) explain = `It sank before: fluid of ${fmt(before.fluidDensity)} kg/m³ is less dense than ${block}. In fluid of ${fmt(after.fluidDensity)} kg/m³ it floats with ${pct(b)}% under.`;
      else explain = `It sinks both times: even fluid of ${fmt(after.fluidDensity)} kg/m³ is less dense than ${block}, so the fluid it pushes aside always weighs less than the block.`;
      return { answer, explain };
    },
  },
  {
    id: 'moon',
    ask: 'Take it to the Moon, where gravity is 1.62 m/s².',
    change: () => ({ gravity: 1.62 }),
    about: ABOUT,
    options: MORE,
    outcome(before, after) {
      const answer = trend(share(before), share(after));
      const w1 = buoyancySummary(before).weight;
      const w2 = buoyancySummary(after).weight;
      const weighs = `On the Moon the block weighs ${w2 < w1 ? 'less' : 'more'} (${fmt(w2)} N instead of ${fmt(w1)} N), but so does the fluid it pushes aside`;
      return answer && { answer, explain: floats(before)
        ? `${pct(share(before))}% of it is under both times. ${weighs}, in the same proportion, so it floats at the same share.`
        : `It sinks both times. ${weighs}, so the block is still the heavier.` };
    },
  },
];
