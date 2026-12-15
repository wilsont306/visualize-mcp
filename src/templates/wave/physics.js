// Standing waves on a string fixed at both ends, in closed form: the n-th normal mode y = A·sin(kx)·cos(ωt), and the
// two travelling waves ½A·sin(kx − ωt) and ½A·sin(kx + ωt) whose sum it is. The linear (small-slope) wave equation
// for a straight string: its own weight and damping are left out. SI inside; the params give the linear density in
// g/m and the amplitude in mm.

import { formatNumber as fmt, round } from '../../core/format.js';
import { factor, trend } from '../../core/lesson.js';

// The steepest slope k·A trusted to the small-slope wave equation: about 6°, where the angle, its sine and its
// tangent agree to 0.5%.
export const MAX_SLOPE = 0.1;
// The largest share of its tension the string's own weight may be. A heavier string sags out of line: its ends
// slope by about μ·g·L/(2T), half the slope limit at this share.
export const MAX_WEIGHT = 0.1;
const G = 9.81; // m/s², Earth's, for the string's own weight

export const spec = {
  title: 'Standing waves on a string',
  topic: "standing waves on a string fixed at both ends (harmonics, nodes and antinodes, wave speed from tension and linear density, a guitar or violin string, Melde's experiment, a standing wave as two travelling waves).",
  rules: `wave is also rejected when harmonic is not a whole number; when the string's own weight, (linearDensity/1000)·${G}·stringLength newtons, is over ${100 * MAX_WEIGHT}% of tension, as it would sag; or when its steepest slope k·A = π·harmonic·amplitude/stringLength (amplitude in metres) is over ${MAX_SLOPE}, too steep for the small-slope wave equation.`,
  params: {
    stringLength: { label: 'String length', unit: 'm', def: 1.5, min: 0.2, max: 5, step: 0.05 },
    tension: { label: 'Tension T', unit: 'N', def: 60, min: 1, max: 1000, step: 1 },
    linearDensity: { label: 'Linear density μ', unit: 'g/m', def: 6, min: 0.5, max: 100, step: 0.1 },
    harmonic: { label: 'Harmonic n', unit: '', def: 3, min: 1, max: 8, step: 1 },
    amplitude: { label: 'Amplitude A', unit: 'mm', def: 10, min: 0.5, max: 50, step: 0.5 },
  },
  results: {
    waveSpeed: { label: 'Wave speed', unit: 'm/s' },
    wavelength: { label: 'Wavelength', unit: 'm' },
    frequency: { label: 'Frequency', unit: 'Hz' },
    fundamental: { label: 'Fundamental frequency', unit: 'Hz' },
    energy: { label: 'Energy in the string', unit: 'J' },
    maxSpeed: { label: 'Top speed of the string', unit: 'm/s' },
    maxSlope: { label: 'Steepest slope k·A', unit: '' },
  },
  live: {
    antinode: { label: 'Displacement at the first antinode', unit: 'mm' },
    antinodeVelocity: { label: 'Velocity at the first antinode', unit: 'm/s' },
    kinetic: { label: 'Kinetic energy of the string', unit: 'J' },
  },
};

export function waveBasics({ stringLength: L, tension: T, linearDensity, harmonic: n, amplitude }) {
  const mu = linearDensity / 1000; // kg/m
  const A = amplitude / 1000; // m
  const v = Math.sqrt(T / mu);
  const wavelength = (2 * L) / n;
  const k = (2 * Math.PI) / wavelength;
  const frequency = v / wavelength;
  return { L, T, mu, n, A, v, wavelength, k, frequency, omega: 2 * Math.PI * frequency };
}

// The string's own weight μ·g·L (N), which the model leaves out.
export function stringWeight({ stringLength, linearDensity }) {
  return (linearDensity / 1000) * G * stringLength;
}

// v to the fewest significant figures, four or more, that still show it is over limit: a value just over a limit
// never prints as the limit itself.
function over(v, limit) {
  let digits = 4;
  while (digits < 15 && round(v, digits) <= limit) digits++;
  return String(round(v, digits));
}

// A message when the string cannot hold this wave, otherwise null. name as in checkParams.
export function refuse(p, name = (key) => key) {
  if (!Number.isInteger(p.harmonic)) {
    return `wave: ${name('harmonic')} must be a whole number: a string fixed at both ends holds only whole numbers of half wavelengths.`;
  }
  const weight = stringWeight(p);
  if (weight > MAX_WEIGHT * p.tension) {
    return `wave: the string's own weight, μ·g·L = ${over(weight, MAX_WEIGHT * p.tension)} N, is over ${100 * MAX_WEIGHT}% of its ${p.tension} N tension: it would sag, and this model is for a straight string. Raise ${name('tension')}, or lower ${name('linearDensity')} or ${name('stringLength')}.`;
  }
  const { k, A } = waveBasics(p);
  if (k * A <= MAX_SLOPE) return null;
  return `wave: the string's steepest slope, k·A = ${over(k * A, MAX_SLOPE)}, is over ${MAX_SLOPE}, too steep for the small-slope wave equation. Lower ${name('amplitude')} or ${name('harmonic')}, or raise ${name('stringLength')}.`;
}

// The string's displacement (m) at x (m from the left end) and time t (s).
export function standingWave(p, x, t) {
  const { A, k, omega } = waveBasics(p);
  return A * Math.sin(k * x) * Math.cos(omega * t);
}

// One of the two travelling waves that add up to the string: dir 1 goes right, ½A·sin(kx − ωt); dir −1 goes left,
// ½A·sin(kx + ωt). Each has half the amplitude and runs at the wave speed.
export function travellingWave(p, x, t, dir) {
  const { A, k, omega } = waveBasics(p);
  return (A / 2) * Math.sin(k * x - dir * omega * t);
}

// Where the string never moves (the nodes, both ends included), every half wavelength from the left end (m).
export function nodePositions(p) {
  const { wavelength, n } = waveBasics(p);
  return Array.from({ length: n + 1 }, (_, j) => (j * wavelength) / 2);
}

// Where it swings most (the antinodes), halfway between the nodes (m).
export function antinodePositions(p) {
  const { wavelength, n } = waveBasics(p);
  return Array.from({ length: n }, (_, j) => ((2 * j + 1) * wavelength) / 4);
}

export function waveSummary(p) {
  const { L, mu, A, v, wavelength, k, frequency, omega } = waveBasics(p);
  return {
    waveSpeed: v,
    wavelength,
    frequency,
    fundamental: v / (2 * L),
    // ∫ ½μ·(∂y/∂t)² + ½T·(∂y/∂x)² dx over the string: ¼·μ·L·ω²·A², the same at every moment.
    energy: 0.25 * mu * L * omega * omega * A * A,
    maxSpeed: A * omega,
    maxSlope: k * A,
    equation: 'y = A·sin(kx)·cos(ωt) = ½A·sin(kx − ωt) + ½A·sin(kx + ωt),   k = nπ/L,   v = √(T/μ),   f = n·v/(2L)',
  };
}

export const summary = waveSummary;

// What the page plays and plots: two periods. Times outside them hold the first or last state.
export function track(p) {
  const { L, T, mu, A, k, wavelength, frequency, omega } = waveBasics(p);
  const horizon = 2 / frequency;
  const first = antinodePositions(p)[0];
  const eighth = wavelength / 8; // the graph's point, a quarter of the way into the first loop
  return {
    horizon,
    at(t) {
      const tc = Math.min(horizon, Math.max(0, t));
      const phase = omega * tc;
      // Over the whole string, sin²(kx) and cos²(kx) each average ½: ¼·μ·L·ω²·A²·sin²(ωt) moving, ¼·T·k²·L·A²·cos²(ωt)
      // stretched. T·k² = μ·ω², so the two swap the same total back and forth.
      const kinetic = 0.25 * mu * L * omega * omega * A * A * Math.sin(phase) ** 2;
      const potential = 0.25 * T * k * k * L * A * A * Math.cos(phase) ** 2;
      return {
        t: tc,
        phase,
        swing: Math.cos(phase), // the string's shape is A·sin(kx) times this
        antinode: 1000 * standingWave(p, first, tc),
        antinodePart: 1000 * travellingWave(p, first, tc, 1),
        antinodeVelocity: -A * omega * Math.sin(phase),
        // At x = λ/8 the two travelling waves pass a quarter period apart: they neither add up fully, as at an
        // antinode, nor cancel, as at a node.
        rightWave: 1000 * travellingWave(p, eighth, tc, 1),
        leftWave: 1000 * travellingWave(p, eighth, tc, -1),
        kinetic,
        potential,
        total: kinetic + potential,
      };
    },
  };
}

export const graphs = [
  {
    title: 'The two travelling waves at x = λ/8',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'y', unit: 'mm' },
    series: [
      { key: 'rightWave', label: 'going right', idea: 'position' },
      { key: 'leftWave', label: 'going left', idea: 'position', dash: true },
    ],
  },
  {
    title: 'Energy in the string against time',
    x: { key: 't', label: 't', unit: 's' },
    y: { label: 'E', unit: 'J' },
    series: [
      { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
      { key: 'potential', label: 'elastic', idea: 'potential' },
      { key: 'total', label: 'total', idea: 'total' },
    ],
  },
];

export const energy = {
  unit: 'J',
  stores: [
    { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
    { key: 'potential', label: 'elastic', idea: 'potential' },
  ],
};

// What the model leaves out, shown under Lab notes and returned by the experiment tool.
export const assumptions = [
  "The string's own weight is left out, so it lies straight between its ends.",
  'No damping: once going, it vibrates for ever.',
  'Small swings: the string never slopes more than about 6°, so the simple wave equation holds.',
  'The ends are held perfectly still, and the string is the same all along.',
  'It vibrates in one harmonic only, as when it is driven at that frequency; a real pluck sets several going at once.',
];

const MORE = { up: 'goes up', same: 'stays the same', down: 'goes down' };
const FREQUENCY = 'The frequency (how many times a second it swings)…';

// Prediction questions: what to change, what to watch, and how the physics decides the answer.
export const lesson = [
  {
    id: 'tighter',
    ask: 'Pull the string four times as hard.',
    change: (p) => ({ tension: 4 * p.tension }),
    about: FREQUENCY,
    options: MORE,
    outcome(before, after) {
      const a = waveBasics(before);
      const b = waveBasics(after);
      const answer = trend(a.frequency, b.frequency);
      const k = after.tension / before.tension;
      const fast = factor(Math.sqrt(k), 2, 'twice');
      return answer && { answer, explain: `The frequency went from ${fmt(a.frequency)} Hz to ${fmt(b.frequency)} Hz. ${factor(k, 4, 'Four times')} the tension makes waves run along the string ${fast} as fast (v = √(T/μ) went from ${fmt(a.v)} m/s to ${fmt(b.v)} m/s), and the wavelength stays ${fmt(a.wavelength)} m, so it swings ${fast} as often.` };
    },
  },
  {
    id: 'bigger',
    ask: 'Pluck it harder: one and a half times the swing.',
    change: (p) => ({ amplitude: 1.5 * p.amplitude }),
    about: FREQUENCY,
    options: MORE,
    outcome(before, after) {
      const a = waveBasics(before);
      const answer = trend(a.frequency, waveBasics(after).frequency);
      return answer && { answer, explain: `It swings ${fmt(a.frequency)} times a second both times. A bigger swing is pulled back harder, in step, so each swing takes just as long: the frequency, f = v/λ, depends on the wave speed and the wavelength, not on the amplitude.` };
    },
  },
  {
    id: 'harmonic',
    ask: 'Go up to the next harmonic.',
    change: (p) => ({ harmonic: p.harmonic + 1 }),
    about: 'How fast the waves run along the string (the wave speed)…',
    options: MORE,
    outcome(before, after) {
      const a = waveBasics(before);
      const b = waveBasics(after);
      const answer = trend(a.v, b.v);
      return answer && { answer, explain: `The waves run at ${fmt(a.v)} m/s both times: the speed is set by the string alone, v = √(T/μ). The next harmonic fits one more half wavelength on the string (λ = ${fmt(b.wavelength)} m instead of ${fmt(a.wavelength)} m), so it swings more often instead: ${fmt(b.frequency)} Hz instead of ${fmt(a.frequency)} Hz.` };
    },
  },
];
