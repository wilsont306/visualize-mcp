// Writes picture.json beside it: node make.mjs [other.json]. Lengths are about centimetres; x to the right, y up, seen from the front.
import { writeFileSync } from 'node:fs';
const r = (v) => Math.round(v * 100) / 100;
const all = (points) => points.map((p) => p.map(r));
const mixed = (a, b, t) => all(a.map((p, i) => p.map((v, d) => v + (b[i][d] - v) * t)));

// ---- The four rooms: at rest, squeezed, half filled again
const RA = [[-2.25, -0.95], [-2, 0.1], [-2.1, 1.4], [-2.6, 2.5], [-3.2, 2.85], [-3.33, 3.3], [-3.5, 3.6], [-4.5, 3.6], [-4.67, 3.3], [-4.8, 2.85], [-5.4, 2.45], [-5.85, 1.4], [-6, 0.1], [-6, -0.8], [-5.98, -1.5], [-5.6, -1.7], [-4.98, -1.65], [-4.76, -1.15], [-4.25, -1], [-3.85, -1.35], [-3.3, -1.7], [-3, -1.7], [-2.55, -1.3]];
const RA_IN = [[-2.25, -0.95], [-2.25, 0.11], [-2.33, 1.23], [-2.8, 2.2], [-3.2, 2.6], [-3.33, 3.3], [-3.5, 3.6], [-4.5, 3.6], [-4.67, 3.3], [-4.8, 2.6], [-5.15, 2.2], [-5.6, 1.23], [-5.73, 0.11], [-6, -0.8], [-5.98, -1.5], [-5.6, -1.7], [-4.98, -1.65], [-4.76, -1.15], [-4.25, -1], [-3.85, -1.35], [-3.3, -1.7], [-3, -1.7], [-2.55, -1.3]];
const LA = [[2.3, 0.2], [2.15, 0.9], [2.12, 1.8], [2.45, 2.6], [3.2, 2.95], [4.3, 2.95], [5.25, 2.6], [5.65, 1.7], [5.4, 0.7], [4.6, 0.05], [4.1, -0.25], [3.6, -0.6], [3.2, -0.6], [2.7, -0.15]];
const LA_IN = [[2.3, 0.2], [2.32, 0.86], [2.3, 1.6], [2.6, 2.26], [3.26, 2.55], [4.23, 2.55], [5.06, 2.26], [5.42, 1.52], [5.2, 0.7], [4.6, 0.05], [4.1, -0.25], [3.6, -0.6], [3.2, -0.6], [2.7, -0.15]];
const RV = [[-4.2, -1.05], [-4.25, -2.1], [-3.93, -2.61], [-3.85, -3.2], [-3.35, -3.65], [-3.05, -4.25], [-2.45, -4.55], [-2, -5.05], [-1.29, -5.26], [-0.7, -5.7], [0.04, -5.78], [0.7, -6.1], [1.05, -5.85], [0.55, -4.85], [0.15, -3.6], [-0.1, -2.3], [-0.15, -1.1], [0, 0.1], [0.35, 1.3], [0.66, 2.35], [0.8, 2.75], [0.55, 3.3], [-0.3, 3.7], [-0.68, 3.65], [-0.92, 2.9], [-1.35, 1.9], [-1.55, 0.5], [-1.75, -0.55], [-2.25, -0.95], [-2.7, -0.75], [-3.75, -0.8]];
const RV_IN = [[-4.2, -1.05], [-3.75, -1.95], [-3.41, -2.34], [-3.3, -2.85], [-2.83, -3.22], [-2.55, -3.75], [-2.02, -4], [-1.65, -4.45], [-1.06, -4.64], [-0.6, -5.05], [-0.06, -5.1], [0.4, -5.4], [0.6, -5.2], [0.2, -4.4], [-0.3, -3.3], [-0.55, -2.2], [-0.55, -1.1], [-0.2, 0.1], [0.27, 1.3], [0.66, 2.35], [0.8, 2.75], [0.55, 3.3], [-0.3, 3.7], [-0.68, 3.65], [-0.92, 2.9], [-1.25, 1.9], [-1.4, 0.5], [-1.65, -0.55], [-2.25, -0.95], [-2.95, -1.55], [-3.4, -1.55]];
const LV = [[0.85, 0.35], [0.95, -0.7], [1.05, -1.9], [1.25, -2.59], [1.3, -3.3], [1.65, -4.02], [1.85, -4.8], [2.6, -5.9], [3.05, -6], [3.6, -5.2], [4.25, -3.8], [4.65, -2.3], [4.75, -1], [4.55, 0], [4.15, 0.3], [2.7, 0.4], [2.3, 0.15], [2.1, 0.6]];
const LV_IN = [[0.85, 0.35], [1.2, -0.7], [1.6, -1.75], [1.8, -2.28], [1.85, -2.85], [2.08, -3.35], [2.15, -3.9], [2.55, -4.8], [2.87, -4.9], [3.17, -4.3], [3.45, -3.2], [3.75, -2.1], [4.1, -0.95], [4.55, 0], [3.75, -0.4], [3.1, -0.4], [2.3, 0.15], [2.1, 0.6]];
// The beginning of the aorta, as far as it lies in the cut: it bends back there, behind the way out of the right ventricle.
const ROOT = [[0.85, 0.35], [0.68, 0.85], [0.7, 1.45], [0.95, 2.05], [1.3, 2.35], [1.62, 2.2], [1.75, 1.7], [1.78, 1.2], [1.95, 0.75], [1.75, 0.35], [1.25, 0.1]];
const MUSCLE = [[-2.4, 3.2], [-3.9, 3.35], [-5.5, 2.95], [-6.25, 1.6], [-6.35, 0], [-5.85, -1.2], [-4.95, -1.6], [-4.6, -2.4], [-4.15, -3.5], [-3.3, -4.6], [-2.2, -5.45], [-0.7, -6.2], [1, -6.75], [2.2, -7.2], [3.1, -7.25], [4, -6.6], [4.95, -5], [5.6, -3.2], [5.85, -1.4], [5.75, 0], [6.05, 1.6], [5.6, 2.9], [4.3, 3.35], [3, 3.35], [1.7, 2.9], [0.3, 3.2], [-1.1, 3.4]];
const MUSCLE_IN = [[-2.4, 3.2], [-3.9, 3.35], [-5.5, 2.95], [-6.25, 1.6], [-6.35, 0], [-5.85, -1.2], [-4.95, -1.6], [-4.35, -2.37], [-3.92, -3.45], [-3.11, -4.53], [-2.06, -5.37], [-0.63, -6.11], [1, -6.65], [2.14, -7.09], [3, -7.14], [3.86, -6.5], [4.77, -4.93], [5.39, -3.15], [5.63, -1.38], [5.75, 0], [6.05, 1.6], [5.6, 2.9], [4.3, 3.35], [3, 3.35], [1.7, 2.9], [0.3, 3.2], [-1.1, 3.4]];
const FULL = 0.92; // so far the ventricles are filled before the atria push

/** The coloured lining of the two rooms of one side, in one outline: once round the upper room from the valve to the valve, then round the lower one, and all of it a little larger. */
function lining(upper, lower, by) {
  const ring = [...upper, ...lower];
  const turn = Math.sign(ring.reduce((sum, [x, y], i) => { const [p, q] = ring[(i + 1) % ring.length]; return sum + x * q - p * y; }, 0));
  return all(ring.map(([x, y], i) => {
    const [a, b] = [ring.at(i - 1), ring[(i + 1) % ring.length]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dy);
    return [x + (turn * dy * by) / long, y - (turn * dx * by) / long];
  }));
}
// From the inner side of the tricuspid valve round the atrium to its outer side; the ventricle from there on.
const right = (ra, rv) => lining(ra.slice(0, 19), [...rv.slice(0, 28)], 0.17);
// From the outer side of the mitral valve round the atrium to its inner side; then the aorta and the ventricle under it.
const left = (la, lv) => lining([...la.slice(0, 10)].reverse(), [...[...ROOT.slice(0, 9)].reverse(), ...lv.slice(1, 14)], 0.17);

// ---- Valves: open and shut
const TRI = { open: [[[-4.25, -1.05], [-3.95, -1.75], [-3.75, -2.5]], [[-2.2, -0.95], [-2.45, -1.57], [-2.6, -2.25]]], shut: [[[-4.25, -1.05], [-3.6, -1.38], [-3.26, -1.82]], [[-2.2, -0.95], [-2.72, -1.33], [-3.07, -1.82]]] };
const MIT = { open: [[[2.28, 0.2], [2.45, -0.6], [2.75, -1.45]], [[4.55, 0.05], [4.35, -0.65], [4.1, -1.35]]], shut: [[[2.28, 0.2], [2.98, -0.27], [3.315, -0.72]], [[4.55, 0.05], [3.84, -0.33], [3.5, -0.72]]] };
const PUL = { shut: [[[-0.83, 3.3], [-0.58, 3.01], [-0.16, 3.13], [0.04, 3.46]], [[0.81, 2.77], [0.43, 2.68], [0.17, 3.03], [0.2, 3.4]]], open: [[[-0.83, 3.3], [-0.66, 3.61], [-0.53, 3.88], [-0.4, 4.16]], [[0.81, 2.77], [0.86, 3.12], [0.91, 3.42], [0.97, 3.71]]] };
const AOR = { shut: [[[0.72, 0.38], [1.01, 0.28], [1.16, 0.61], [1.08, 0.98]], [[1.87, 0.84], [1.73, 0.57], [1.39, 0.7], [1.2, 1.03]]], open: [[[0.72, 0.38], [0.63, 0.72], [0.55, 1.01], [0.46, 1.3]], [[1.87, 0.84], [1.7, 1.15], [1.56, 1.42], [1.43, 1.69]]] };
// ---- Finger muscles: [middle, top, foot], at rest and pulled together. The foot stays in the wall
const FINGERS = { R1: [[-3, -3.45, -4.5], [-2.65, -3.12, -4.4]], R2: [[-1.3, -4.05, -5.45], [-1.25, -3.69, -5.3]], L1: [[2.1, -3.6, -5.35], [2.42, -3.19, -5.1]], L2: [[3.75, -3.5, -5.15], [3.35, -3.09, -4.9]] };
const finger = ([x, top, foot]) => all([[x - 0.37, foot], [x - 0.31, top - 0.6], [x - 0.13, top], [x + 0.13, top], [x + 0.31, top - 0.6], [x + 0.37, foot]]);
const CORDS = { A: ['R1', TRI, 0], B: ['R2', TRI, 1], C: ['L1', MIT, 0], D: ['L2', MIT, 1] };
/** Two strings from each flap, from its middle and from its edge, to the finger muscle under it. */
const cords = (state, squeezed) => Object.fromEntries(Object.entries(CORDS).flatMap(([key, [on, valve, i]]) => { const [x, top] = FINGERS[on][squeezed]; return [1, 2].map((n) => [`cord${key}${n}`, all([valve[state][i][n], [x, top - 0.05]])]); }));

// ---- The ways of the blood: two lanes through each ventricle, one through each valve from above
const LANES = {
  outR1: [[-0.35, -4.7], [-1.35, -3.1], [-1.15, -1.2], [-0.85, 0.6], [-0.5, 2], [-0.2, 3.2], [0.1, 4.05], [0.9, 4.75], [2.3, 5.05], [4.1, 4.8]],
  outR2: [[0.3, -5.5], [-0.35, -3.9], [-0.75, -2.2], [-0.6, -0.8], [-0.25, 0.7], [0.1, 2], [0.4, 3], [0.65, 3.75], [1.15, 4.2], [2.3, 4.42], [4.1, 4.15]],
  outL1: [[2.75, -5], [1.95, -3.05], [1.75, -1.7], [1.5, -0.4], [1.27, 0.5], [1.18, 1.1], [1.25, 1.7], [1.35, 2.2]],
  outL2: [[3, -5.4], [3.05, -3.6], [2.95, -2.3], [2.3, -1.2], [1.6, -0.2], [1.27, 0.5], [1.18, 1.1], [1.25, 1.7], [1.35, 2.2]],
  inR: [[-4.6, 2.3], [-4.3, 0.9], [-3.6, -0.4], [-3.15, -1.5], [-3.1, -2.4], [-2.2, -3.4], [-1.6, -4.2]],
  inL: [[4.7, 2.1], [4, 1.1], [3.5, 0], [3.4, -1], [3.2, -2.2], [2.9, -3.4], [2.9, -4.6]],
};
// Where each drop is on its lane: at rest, after the squeeze, half filled, full.
// Near a part a drop goes by the name of what it is in first, also when it has moved on into the next room. So the lining, which has no name,
// comes first: for all red drops, and for dark8. For the other blue ones not: then the view of the right atrium gets too near to name the vein above it.
const DROPS = {
  dark: { room: ['ra', 'rv'], out: ['rv', 'lungArteryRoom'], tone: 'blue', lanes: ['outR1', 'outR2', 'inR'] },
  fresh: { room: ['skinL', 'la', 'lv'], out: ['skinL', 'lv', 'rootRoom'], tone: 'red', lanes: ['outL1', 'outL2', 'inL'] },
};
const GO = {
  dark: { 1: [0, [0.38, 0.863]], 2: [1, [0.457, 0.74]], 3: [0, [0.319, 0.651]], 4: [1, [0.328, 0.47]], 5: [0, [0.162, 0.323], 0.218], 6: [1, [0.091, 0.186], 0.135], 7: [2, [0.143, 0.143, 0.411, 0.578]], 8: [2, [0.348, 0.348, 0.529, 0.746]], 9: [2, [0.531, 0.531, 0.83, 0.84]] },
  fresh: { 1: [0, [0.495, 0.96]], 2: [1, [0.544, 0.891]], 3: [0, [0.428, 0.801]], 4: [1, [0.2, 0.482]], 5: [0, [0.307, 0.395], 0.342], 6: [1, [0.027, 0.32], 0.105], 7: [2, [0.039, 0.039, 0.233, 0.49]], 8: [2, [0.3, 0.3, 0.464, 0.663]], 9: [2, [0.389, 0.389, 0.676, 0.818]] },
};
const drops = Object.entries(GO).flatMap(([side, set]) => Object.entries(set).map(([i, [lane, go]]) => ({ id: `${side}${i}`, in: [...(`${side}${i}` === 'dark8' ? ['skinR'] : []), ...(lane === 2 ? DROPS[side].room : DROPS[side].out)], shape: 'oval', along: DROPS[side].lanes[lane], go: go[0], size: [0.42, 0.42], tone: DROPS[side].tone })));
const flow = (step) => Object.fromEntries(Object.entries(GO).flatMap(([side, set]) => Object.entries(set).flatMap(([i, [lane, go, back]]) => {
  const at = lane === 2 ? go : [go[0], go[1], back ?? go[1], go[0]];
  return at[step] === at[step - 1] || (lane !== 2 && back === undefined && step > 1) ? [] : [[`${side}${i}`, { go: at[step] }]];
})));

const room = (id, skin, points, name, about) => ({ id, name, about, empty: true, in: [skin, 'muscle'], shape: 'path', smooth: true, points });
const tube = (id, points, wide, tone, more) => ({ id, shape: 'pipe', smooth: true, points, wide, tone, ...more });
const inside = (id, of, points, wide) => ({ id, empty: true, in: of, shape: 'pipe', smooth: true, points, wide });
const flap = (id, home, points, wide, deep, more) => ({ id, in: home, shape: 'pipe', smooth: true, points, wide, deep, tone: 'cream', ...more });
const arrow = (id, points) => ({ id, shape: 'arrow', smooth: true, points, hide: true });
const cord = cords('open', 0);

const parts = [
  // Behind the heart, from back to front
  tube('lungArteryR', [[0.6, 4.6], [-1.5, 4.7], [-4, 4.65], [-7.1, 4.25]], 1.45, 'blue', { back: [1.6, 3.6, 3.3, 2.4] }),
  tube('lungVeinR1', [[-7.7, 2.75], [-6, 2.5], [-4.6, 2.2]], 0.92, 'red', { back: [1.6, 2.6, 3.6], small: 'Right pulmonary vein', about: 'Comes from the right lung and runs behind to the left atrium.' }),
  tube('lungVeinR2', [[-7.7, 0.75], [-6, 1], [-4.6, 1.2]], 0.92, 'red', { back: [1.6, 2.6, 3.6] }),
  tube('aorta', [[1.2, 1.9], [0.3, 2.9], [-1.1, 3.75], [-1.75, 4.9], [-1.3, 6.1], [-0.15, 6.85], [1.2, 6.9], [2.4, 6.2], [2.95, 5], [3, 2.2]], 1.75, 'red', { back: [1.5, 1.8, 2.1, 2, 1.9, 1.9, 2.1, 2.5, 3, 3.4], small: 'Aorta', about: 'The largest artery. Its branches reach the whole body.' }),
  tube('twig1', [[-0.95, 7.1], [-1.1, 8.4]], 0.55, 'red', { back: 1.6 }),
  tube('twig2', [[0.1, 7.6], [0.1, 8.6]], 0.5, 'red', { back: 1.6 }),
  tube('twig3', [[1.15, 7.7], [1.35, 8.6]], 0.5, 'red', { back: 1.7 }),
  // The muscle and its rooms
  { id: 'muscle', shape: 'path', smooth: true, points: MUSCLE, round: 'all', deep: 4.5, tone: 'rose' },
  { id: 'skinR', in: 'muscle', shape: 'path', smooth: true, points: right(RA, RV), tone: 'blue' },
  { id: 'skinL', in: 'muscle', shape: 'path', smooth: true, points: left(LA, LV), tone: 'red' },
  { id: 'rootRoom', empty: true, in: ['skinL', 'muscle'], shape: 'path', smooth: true, points: ROOT },
  tube('lungArtery', [[-0.09, 2.8], [0.28, 3.94], [0.95, 4.5], [2.3, 4.75], [4.2, 4.5]], 2.05, 'blue', { small: 'Pulmonary artery', about: 'Takes the blood to the lungs. One of its two branches runs behind the aorta.' }),
  inside('lungArteryRoom', ['lungArtery', 'skinR', 'muscle'], [[-0.17, 2.56], [0.28, 3.94], [0.95, 4.5], [2.3, 4.75], [4.6, 4.43]], 1.7),
  tube('upperVein', [[-4, 5.6], [-4, 2.6]], 1.7, 'blue', { small: 'Superior vena cava', about: 'Brings the blood back from the head and the arms.' }),
  inside('upperVeinRoom', ['upperVein', 'skinR', 'muscle'], [[-4, 6], [-4, 2.6]], 1.36),
  tube('lowerVein', [[-5.75, -3.6], [-5.38, -0.95]], 1.6, 'blue', { small: 'Inferior vena cava', about: 'Brings the blood back from the belly and the legs.' }),
  inside('lowerVeinRoom', ['lowerVein', 'skinR', 'muscle'], [[-5.8, -3.9], [-5.38, -0.95]], 1.26),
  tube('lungVein1', [[7.2, 2.5], [5.4, 2.3]], 0.92, 'red', { small: 'Left pulmonary vein', about: 'Brings blood full of oxygen from the left lung. Each lung has two such veins.' }),
  inside('lungVein1Room', ['lungVein1', 'skinL', 'muscle'], [[7.9, 2.58], [4.4, 2.18]], 0.64),
  tube('lungVein2', [[7.2, 0.8], [5.4, 1]], 0.92, 'red'),
  inside('lungVein2Room', ['lungVein2', 'skinL', 'muscle'], [[7.9, 0.72], [4.4, 1.11]], 0.64),
  room('ra', 'skinR', RA, 'Right atrium', 'The waiting room for blood that comes back from the body.'),
  room('rv', 'skinR', RV, 'Right ventricle', 'Pushes blood to the lungs. That takes only a small push, so its wall is thin.'),
  room('la', 'skinL', LA, 'Left atrium', 'The waiting room for fresh blood that comes back from the lungs.'),
  room('lv', 'skinL', LV, 'Left ventricle', 'Pushes blood through the whole body. That takes the thickest wall.'),
  ...Object.entries(FINGERS).map(([key, [rest]]) => ({ id: `finger${key}`, in: [key[0] === 'R' ? 'rv' : 'lv', key[0] === 'R' ? 'skinR' : 'skinL', 'muscle'], shape: 'path', points: finger(rest), round: 'standing', tone: 'rose', ...(key === 'L1' && { small: 'Papillary muscle', about: 'A finger of muscle. It pulls the strings tight while the ventricle squeezes.' }) })),
  flap('tri1', ['rv', 'ra'], TRI.open[0], 0.2, 1.8, { name: 'Tricuspid valve', about: 'A one-way door with three flaps. Two of them show in this cut.' }),
  flap('tri2', ['rv', 'ra'], TRI.open[1], 0.2, 1.8),
  flap('mit1', ['lv', 'la'], MIT.open[0], 0.19, 1.8),
  flap('mit2', ['lv', 'la'], MIT.open[1], 0.19, 1.8, { name: 'Mitral valve', about: 'A one-way door with two flaps. Strings stop them from swinging too far.' }),
  ...Object.entries(cord).map(([id, points]) => ({ id, in: id[4] < 'C' ? ['rv', 'ra'] : ['lv', 'la'], shape: 'pipe', points, wide: 0.07, tone: 'cream', ...(id === 'cordC1' && { small: 'Heart strings', about: 'They hold the flaps like a leash. Books call them chordae tendineae.' }) })),
  flap('pul1', ['lungArteryRoom', 'rv'], PUL.shut[0], 0.18, 0.9, { name: 'Pulmonary valve', about: 'Three small pockets, two in this cut. Blood that falls back fills them.' }),
  flap('pul2', ['lungArteryRoom', 'rv'], PUL.shut[1], 0.18, 0.9),
  flap('aor1', ['rootRoom', 'lv'], AOR.shut[0], 0.19, 0.85, { name: 'Aortic valve', about: 'Three small pockets, two in this cut. Blood that falls back fills them.' }),
  flap('aor2', ['rootRoom', 'lv'], AOR.shut[1], 0.19, 0.85),
  ...Object.entries(LANES).map(([id, points]) => ({ id, shape: 'line', smooth: true, points, hide: true })),
  ...drops,
  { id: 'body', shape: 'box', at: [-4.4, 8.4], size: [4.2, 1.6], corner: 0.25, deep: 0.3, tone: 'white', print: 'Body', hide: true },
  { id: 'lungs', shape: 'box', at: [6.1, 6.5], size: [4.2, 1.6], corner: 0.25, deep: 0.3, tone: 'white', print: 'Lungs', hide: true },
  arrow('inBody1', [[-4, 7.3], [-4, 6], [-4, 1.9]]),
  arrow('inBody2', [[-5.8, -4.6], [-5.2, 0.2]]),
  arrow('toLungs', [[-2, -3], [-1, -0.6], [-0.4, 1.6], [0.4, 4], [2, 4.7], [4, 4.6], [5.1, 5.4]]),
  arrow('toLungs2', [[-5.2, 4.8], [-6.5, 4.75], [-8.2, 4.6]]),
  arrow('inLungs1', [[7.4, 5.4], [7.6, 3.7], [6.7, 2.55], [4.9, 1.75]]),
  arrow('toRoot', [[2.9, -3.3], [2, -1.2], [1.25, 0.6], [1.2, 1.5]]),
  { id: 'behind', shape: 'line', smooth: true, points: [[1.15, 1.9], [0.3, 2.9], [-1.1, 3.75], [-1.7, 4.6]], hide: true },
  arrow('toBody', [[-1.72, 4.6], [-1.72, 5.1], [-1.3, 6.1], [-0.15, 6.85], [1.2, 6.9], [2.3, 6.25]]),
  arrow('toHead', [[-0.95, 7], [-1.1, 8.2], [-1.45, 8.8], [-2.1, 8.6]]),
];

const inlets = ['tri1', 'tri2', 'mit1', 'mit2'];
const outlets = ['pul1', 'pul2', 'aor1', 'aor2'];
const valves = (set, state) => Object.fromEntries(Object.entries(set).flatMap(([id, valve]) => [1, 2].map((n) => [id + n, { points: valve[state][n - 1] }])));
const pts = (set) => Object.fromEntries(Object.entries(set).map(([id, points]) => [id, { points }]));
const pull = (n) => pts(Object.fromEntries(Object.entries(FINGERS).map(([key, both]) => [`finger${key}`, finger(both[n])])));
const RV_HALF = mixed(RV_IN, RV, FULL);
const LV_HALF = mixed(LV_IN, LV, FULL);
const right2 = ['inBody1', 'inBody2', 'toLungs', 'toLungs2'];
const left2 = ['inLungs1', 'toRoot', 'behind', 'toBody', 'toHead'];

const picture = {
  v: 1,
  id: 'heart',
  checked: {
    on: '2026-12-25',
    sources: [
      { title: 'OpenStax, Anatomy and Physiology 2e: 19.1 Heart Anatomy, 19.3 Cardiac Cycle', url: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy' },
      { title: 'OpenStax, Biology 2e: 40.3 Mammalian Heart and Blood Vessels', url: 'https://openstax.org/books/biology-2e/pages/40-3-mammalian-heart-and-blood-vessels' },
    ],
  },
  caption: 'A resting heart, cut open, seen from the front. Its right side is on your left, as when someone faces you.',
  simplified: 'Blood fills every room; a few drops stand for it. The blue blood is really dark red. Flaps and strings are drawn too thick.',
  guess: {
    q: '{rv} and {lv} contract (systole). Which valves are open while they eject blood?',
    options: ['{tri1} and {mit2}', '{pul1} and {aor1}', '{mit2} and {aor1}', 'All four'],
    answer: 1,
    because: 'A valve is a door that opens one way only. The squeezed blood pushes {tri1} and {mit2} shut, so it can’t go back. Then it pushes {pul1} and {aor1} open.',
    after: 1,
  },
  parts,
  stages: [
    {
      do: 'Squeeze both ventricles',
      then: 'First the doors to the atria shut, then the ways out open',
      first: [...inlets, ...Object.keys(cord), ...Object.keys(FINGERS).map((key) => `finger${key}`)],
      lit: [...inlets, ...outlets],
      change: { muscle: { points: MUSCLE_IN }, skinR: { points: right(RA, RV_IN) }, skinL: { points: left(LA, LV_IN) }, rv: { points: RV_IN }, lv: { points: LV_IN }, ...pull(1), ...valves({ tri: TRI, mit: MIT }, 'shut'), ...pts(cords('shut', 1)), ...valves({ pul: PUL, aor: AOR }, 'open'), ...flow(1) },
    },
    { do: 'Follow the right side', then: 'Used blood goes from the body to the lungs', say: 'Blood is like a delivery van full of oxygen. The body has unloaded some of it. So the van drives to the lungs and fills up again.', show: ['body', 'lungs', ...right2], lit: ['rv', ...right2] },
    { do: 'Follow the left side', then: 'Fresh blood goes from the lungs to the whole body', say: 'The full van drives to the whole body. This side has to push about five times as hard, so its wall is thicker. Both sides pump the same amount. Dashes: here the aorta runs behind.', hide: right2, show: left2, lit: ['lv', ...left2] },
    {
      do: 'Let the ventricles rest',
      then: 'First the ways out shut, then new blood runs in from above',
      say: 'Blood in the arteries starts to fall back. It fills the small pockets at the way out, as rain fills an umbrella held upside down. Full pockets shut the way.',
      first: outlets,
      hide: ['body', 'lungs', ...left2, ...['dark', 'fresh'].flatMap((id) => [1, 2, 3].map((i) => id + i))],
      lit: [...inlets, ...outlets],
      change: { muscle: { points: mixed(MUSCLE_IN, MUSCLE, FULL) }, skinR: { points: right(RA, RV_HALF) }, skinL: { points: left(LA, LV_HALF) }, rv: { points: RV_HALF }, lv: { points: LV_HALF }, ...pull(0), ...valves({ tri: TRI, mit: MIT }, 'open'), ...pts(cord), ...valves({ pul: PUL, aor: AOR }, 'shut'), ...flow(2) },
    },
    {
      do: 'Squeeze both atria',
      then: 'The last of the blood goes down',
      say: 'Most of the blood has run down by itself. This small push adds the last quarter or so. Then the ventricles squeeze again. All of this together is one heartbeat.',
      lit: ['ra', 'la'],
      change: { muscle: { points: MUSCLE }, skinR: { points: right(RA_IN, RV) }, skinL: { points: left(LA_IN, LV) }, ra: { points: RA_IN }, la: { points: LA_IN }, rv: { points: RV }, lv: { points: LV }, ...flow(3) },
    },
  ],
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), `${JSON.stringify(picture)}\n`);
