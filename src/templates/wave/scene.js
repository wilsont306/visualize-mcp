// A string fixed at both ends, as a lab bench draws it (a sonometer): tied to a post at the left, resting on a bridge at
// the right and running on over a pulley to a hanging weight that sets its tension. The string (ink) swings in its
// n-th harmonic inside its dashed envelope, the nodes N and antinodes AN marked (A is the amplitude), λ and L
// dimensioned. Two pencil waves of half the amplitude run right (solid) and left (dotted) at the wave speed; their sum
// is the string. Lifted, they stand in front of and behind it, so the sum and its two parts separate in depth. Heights
// are drawn larger than life by a stated factor; every number stays true.
import { formatNumber as fmt } from '../../core/format.js';
import { antinodePositions, nodePositions, standingWave, stringWeight, travellingWave, waveBasics } from './physics.js';

const S = 4; // the string's drawn length, scene units

// How many times larger than life the heights are drawn: the largest of 1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 times a power
// of ten that keeps the drawn amplitude within 0.7 units and the drawn string's slope within 1.6 (so it clears the
// bridge's sides, and high harmonics are not spikes).
export function heightScale(p) {
  const { A, L, n } = waveBasics(p);
  const room = Math.min(0.7, (1.6 * S) / (n * Math.PI)) / ((A * S) / L);
  const decade = 10 ** Math.floor(Math.log10(room) + 1e-9);
  return [8, 6, 5, 4, 3, 2.5, 2, 1.5, 1].find((k) => k * decade <= room * (1 + 1e-9)) * decade;
}

// A function of a bracket, set off by a thin space as print sets it: MathML Core adds none, so "A sin" would read "Asin".
const call = (name, arg) => `<mspace width="0.17em"/><mi>${name}</mi><mo>⁡</mo><mo stretchy="false">(</mo>${arg}<mo stretchy="false">)</mo>`;
const sin = (arg) => call('sin', arg);
const half = '<mfrac><mi>A</mi><mn>2</mn></mfrac>';

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>y</mi><mo>=</mo><mi>A</mi>${sin('<mi>k</mi><mi>x</mi>')}${call('cos', '<mi>ω</mi><mi>t</mi>')}</mtd></mtr>
<mtr><mtd><mspace width="0.8em"/><mo>=</mo>${half}${sin('<mi>k</mi><mi>x</mi><mo>−</mo><mi>ω</mi><mi>t</mi>')}<mo>+</mo>${half}${sin('<mi>k</mi><mi>x</mi><mo>+</mo><mi>ω</mi><mi>t</mi>')}</mtd></mtr>
<mtr><mtd><mi>v</mi><mo>=</mo><msqrt><mfrac><mi>T</mi><mi>μ</mi></mfrac></msqrt><mo>,</mo><mspace width="0.8em"/><mi>λ</mi><mo>=</mo><mfrac><mrow><mn>2</mn><mi>L</mi></mrow><mi>n</mi></mfrac><mo>,</mo><mspace width="0.8em"/><mi>f</mi><mo>=</mo><mfrac><mi>v</mi><mi>λ</mi></mfrac></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['y', 'how far the string is from straight', 'm'],
    ['A', 'amplitude: the biggest swing, at an antinode', 'm'],
    ['k', 'wavenumber: 2π/λ', 'rad/m'],
    ['x', 'distance along the string from its left end', 'm'],
    ['ω', 'angular frequency: 2πf', 'rad/s'],
    ['t', 'time', 's'],
    ['v', 'wave speed: how fast each travelling wave runs along the string', 'm/s'],
    ['T', 'tension: how hard the string is pulled', 'N'],
    ['μ', 'linear density: the mass of each metre of string', 'kg/m'],
    ['λ', 'wavelength', 'm'],
    ['L', 'length of the string', 'm'],
    ['n', 'harmonic: how many half wavelengths fit on the string', ''],
    ['f', 'frequency: swings each second', 'Hz'],
  ],
  example(p, s) {
    return [
      `A string ${fmt(p.stringLength)} m long, of ${fmt(p.linearDensity)} g/m, is pulled with ${fmt(p.tension)} N and vibrates in harmonic ${fmt(p.harmonic)}. What is its frequency?`,
      `Wave speed: v = √(T/μ) = √(${fmt(p.tension)} N / ${fmt(p.linearDensity / 1000)} kg/m) = ${fmt(s.waveSpeed)} m/s.`,
      `Wavelength: λ = 2L/n = ${fmt(s.wavelength)} m.`,
      `Frequency: f = v/λ = ${fmt(s.frequency)} Hz, ${fmt(p.harmonic)} times the fundamental, ${fmt(s.fundamental)} Hz.`,
    ];
  },
  mistakes: [
    'Forgetting to turn g/m into kg/m before using v = √(T/μ).',
    'Thinking a bigger swing sounds higher: the frequency does not depend on the amplitude, only on v and λ.',
  ],
};

export function describe(p, s) {
  const n = p.harmonic;
  const nodes = nodePositions(p).length;
  return `Side view of a string ${fmt(p.stringLength)} m long, tied to a post at the left and resting on a bridge at the right, from where it runs over a pulley to a hanging weight that keeps its tension at ${fmt(p.tension)} N. It vibrates in harmonic ${n} at ${fmt(s.frequency)} Hz: ${n} loop${n === 1 ? '' : 's'} between ${nodes} nodes (N), with ${n} antinode${n === 1 ? '' : 's'} (AN), wavelength ${fmt(s.wavelength)} m and wave speed ${fmt(s.waveSpeed)} m/s. Heights are drawn ${fmt(heightScale(p))} times true size (amplitude ${fmt(p.amplitude)} mm). Two pencil waves of half the amplitude add up to the string: one going right at v, drawn solid, which stands in front of the string when lifted, and one going left at v, dotted, which stands behind it. Arrows on the weight show the string's pull up on it (T) and its weight (mg), both ${fmt(p.tension)} N.`;
}

// Margin notes, worked from the results.
export function notes(p, s, { track }) {
  const n = p.harmonic;
  const nodes = nodePositions(p);
  const loop = nodes[1]; // node to node: half a wavelength
  const start = track.at(0); // at t = 0 each travelling wave peaks at the antinodes, and the string with them
  const pitch = `v = √(T/μ) = ${fmt(s.waveSpeed)} m/s, so f = v/λ = ${fmt(s.frequency)} Hz`;
  return [
    n === 1
      ? `One loop of λ/2 = L = ${fmt(loop)} m between the fixed ends makes λ = ${fmt(s.wavelength)} m, and ${pitch}, the lowest note this string can hold.`
      : `${n} loops of λ/2 = ${fmt(loop)} m between ${nodes.length} nodes make λ = ${fmt(s.wavelength)} m, and ${pitch}, ${n} times the fundamental ${fmt(s.fundamental)} Hz.`,
    `Each travelling wave is ${fmt(start.antinodePart)} mm high: at the antinodes they arrive in step and add up to ${fmt(start.antinode)} mm, at the nodes they always cancel, and at x = λ/8 (the graph) they pass a quarter period apart.`,
    `The model leaves out damping and the string's own weight, μ·g·L = ${fmt(stringWeight(p))} N, small beside the ${fmt(p.tension)} N tension.`,
  ];
}

export function build(kit, p, { summary: s }) {
  const { L, A, wavelength, frequency } = waveBasics(p);
  const m = L / S; // metres per scene unit along the string
  const E = heightScale(p);
  const X = (x) => x / m; // metres along the string to scene units
  const H = (y) => (E * y) / m; // a displacement in metres to its drawn height
  const Ad = H(A);
  const g = 0.4; // from the bridge to the top of the pulley
  const r = 0.2; // the pulley's radius
  const xw = S + g + r; // the string hangs down here to the weight
  const top = -r - 0.5; // the weight's top
  const wh = 0.4; // the weight's height
  const F = 0.3; // force arrows: the weight hangs still, so T = mg
  // Each travelling wave's v arrow sits just outside the envelope, on the side where its wave stands when lifted:
  // the wave going left stands behind the string, which the lifted view draws higher, the wave going right in
  // front. The AN and N letters go a row further out.
  const above = Ad + 0.15;
  const below = -Ad - 0.15;
  const letters = 0.25; // how far beyond the envelope the AN and N letters hang
  // The λ dimension, and L below it on the same row in every harmonic (the fundamental leaves λ's row empty), so the
  // note and the floor below stay put as n changes, and the front wave's arrow clears the note when lifted.
  const dim = -Ad - 0.66;
  const low = dim - 0.36;
  const d = 1.5; // the travelling waves stand this far in front of and behind the string
  const bounds = [-0.34, Math.min(top - wh - F - 0.16, low - 0.66), xw + 0.6, Ad + 0.6];
  const fig = kit.figure({ mode: 'fold', bounds, depth: d + 0.15, metresPerUnit: m, seed: 'wave' });

  // The printed diagram: the post's face, λ and L dimensioned, and the note on the drawn heights.
  fig.paper.surface([0, -0.6 * Ad - 0.06], [0, 0.6 * Ad + 0.06], { side: 1 });
  const under = { label: { side: 's', gap: 3 } };
  if (p.harmonic > 1) {
    fig.paper.dim([0, dim], [X(wavelength), dim], `λ = ${fmt(s.wavelength)} m`, under);
    fig.paper.dim([0, low], [S, low], `L = ${fmt(L)} m`, under);
  } else {
    fig.paper.dim([0, low], [S, low], `L = λ/2 = ${fmt(L)} m`, under);
  }
  fig.paper.label(`amplitude ${fmt(p.amplitude)} mm, heights drawn ×${fmt(E)}`, [0.12, low - 0.5], { side: 'e', gap: 0, tone: 'pencil', small: true, stage: 0, view: 'both' });

  // The envelope the string swings inside, the nodes it never leaves, and the antinodes where it swings most.
  const samples = Math.max(120, 36 * p.harmonic);
  const xs = Array.from({ length: samples + 1 }, (_, i) => (L * i) / samples);
  const shape = xs.map((x) => [X(x), H(standingWave(p, x, 0))]);
  const envelope = fig.part();
  envelope.path(shape, { pen: 'pencil', dash: 7 });
  envelope.path(shape.map(([x, y]) => [x, -y]), { pen: 'pencil', dash: 7 });
  // Lifted, the travelling waves stand where these letters would be read, so the letters belong to the diagram;
  // the node circles stay on the string.
  for (const x of nodePositions(p)) {
    envelope.circle([X(x), 0], 0.035, { pen: 'ink', width: 1.6 });
    fig.plane.label('N', [X(x), -Ad - letters], { side: 's', gap: 5, view: 'diagram' });
  }
  for (const x of antinodePositions(p)) fig.plane.label('AN', [X(x), Ad + letters], { side: 'n', gap: 5, view: 'diagram' });

  // The string: its shape A·sin(kx), scaled by cos(ωt) as it swings; then still from the bridge, over the pulley
  // and down to the weight.
  const string = fig.part();
  string.path(shape, { pen: 'ink', width: 2.3 });
  fig.plane.line([S, 0], [S + g, 0], { pen: 'ink', width: 2, overshoot: false });
  fig.plane.arc([S + g, -r], r, Math.PI / 2, 0, { pen: 'ink', width: 2 });
  fig.plane.line([xw, -r], [xw, top], { pen: 'ink', width: 2, overshoot: false });

  // The two travelling waves: going right in front, drawn solid, and going left behind, dotted. Each is a helix seen
  // side-on: turned by ωt about the string's line, its side view is ½A·sin(kx ∓ ωt), so it slides along at v between
  // fixed ends. Its v arrow stands with it, after a short sample of its line that says which wave the arrow is for.
  const quarter = -1 / (4 * frequency); // a quarter period earlier, the wave gives the helix's depth
  const lanes = [
    { dir: 1, dash: 0, row: below, tail: 0.45 },
    { dir: -1, dash: 4, row: above, tail: S - 0.45 },
  ];
  const waves = lanes.map(({ dir, dash, row, tail }) => {
    const holder = fig.part().at(0, 0, dir * d);
    const flat = new fig.THREE.Group();
    flat.scale.z = 1e-3;
    holder.group.add(flat);
    const spin = fig.part({ parent: flat });
    spin.path(xs.map((x) => [X(x), H(travellingWave(p, x, 0, dir)), H(travellingWave(p, x, quarter, dir))]), { pen: 'pencil', width: 1.5, dash });
    const key = Array.from({ length: 17 }, (_, i) => [tail - dir * (0.05 + (0.3 * i) / 16), row + 0.05 * Math.sin((Math.PI * i) / 8)]);
    holder.path(key, { pen: 'pencil', width: 1.5, dash });
    const v = fig.arrow({ idea: 'velocity', label: 'v' });
    v.set(tail, row, dir * 0.6, 0);
    v.group.position.z = dir * d;
    return spin;
  });

  // The bridge the string rests on, a knife edge steeper than the drawn string so the string never meets its sides.
  const { THREE } = fig;
  const bridge = fig.part();
  const wedge = [[-0.07, -0.17], [0.07, -0.17], [0, 0]];
  const prism = new THREE.ExtrudeGeometry(new THREE.Shape(wedge.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.3, bevelEnabled: false });
  prism.translate(0, 0, -0.15);
  fig.solid(bridge, prism, 2);
  for (const z of [0.15, -0.15]) bridge.path([...wedge, wedge[0]].map(([x, y]) => [x, y, z]), { pen: 'ink', width: 1.6 });
  bridge.at(S, 0);

  // The pulley, a disc on an axle; the hanging weight and the forces on it.
  const pulley = fig.part();
  const disc = new THREE.CylinderGeometry(r, r, 0.1, 48);
  disc.rotateX(Math.PI / 2);
  fig.solid(pulley, disc, 2);
  pulley.circle([0, 0, 0.05], r, { pen: 'ink', width: 1.8 });
  pulley.circle([0, 0, 0.05], 0.035, { pen: 'ink', width: 1.6 });
  pulley.at(S + g, -r);
  const weight = fig.block({ w: 0.46, h: wh, d: 0.18 }).at(xw, top - wh / 2); // wide enough for "1000 N", clear of the stand behind
  fig.label(weight.group, [0, 0], `${fmt(p.tension)} N`, { side: 'c', stage: 2, small: true, view: 'diagram' });
  fig.arrow({ idea: 'force' }).set(xw, top, 0, F);
  fig.plane.label('T', [xw, top + F / 2], { idea: 'force', side: 'e', gap: 6 });
  fig.arrow({ idea: 'force' }).set(xw, top - wh, 0, -F);
  fig.plane.label('mg', [xw, top - wh - F / 2], { idea: 'force', side: 'e', gap: 6 });

  // Supports, only in 3D: the post the string is tied to, the bridge's stand and the pulley's, behind the wheel.
  const floor = bounds[1];
  fig.post({ at: [-0.16, floor, -0.25], size: [0.16, 0.6 * Ad + 0.06 - floor, 0.5] });
  fig.post({ at: [S - 0.05, floor, -0.12], size: [0.1, -0.17 - floor, 0.24] });
  fig.post({ at: [S + g - 0.05, floor, -0.3], size: [0.1, -r - floor, 0.2] });

  return {
    update(st) {
      string.group.scale.y = Math.abs(st.swing) < 1e-3 ? 1e-3 : st.swing;
      for (const w of waves) w.group.rotation.x = st.phase;
    },
  };
}
