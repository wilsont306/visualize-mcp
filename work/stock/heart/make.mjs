// Writes picture.json beside it: node make.mjs [other.json]. Lengths are about centimetres; x to the right, y up, seen from the front.
import { writeFileSync } from 'node:fs';
import { curve } from '../../kit/src/scene/shape.js';
const r = (v) => Math.round(v * 100) / 100;
const all = (points) => points.map((p) => p.map(r));
const mix = (a, b, t) => a + (b - a) * t;
const mixed = (a, b, t) => all(a.map((p, i) => p.map((v, d) => v + (b[i][d] - v) * t)));

// ---- The four rooms: at rest, squeezed, half filled again
const RA = [[-2.25, -0.95], [-2, 0.1], [-2.1, 1.4], [-2.55, 2.2], [-3.25, 2.55], [-4, 2.82], [-4.75, 2.55], [-5.4, 2.2], [-5.85, 1.4], [-6, 0.1], [-5.95, -0.6], [-5.55, -0.85], [-5, -0.9], [-4.6, -1], [-4.25, -1], [-3.85, -1.55], [-3.35, -1.86], [-2.95, -1.86], [-2.5, -1.5]];
const RA_IN = [[-2.25, -0.95], [-2.25, 0.11], [-2.33, 1.23], [-2.75, 2], [-3.28, 2.5], [-4, 2.82], [-4.72, 2.5], [-5.2, 2], [-5.6, 1.23], [-5.73, 0.11], [-5.8, -0.55], [-5.5, -0.82], [-5, -0.88], [-4.6, -1], [-4.25, -1], [-3.85, -1.55], [-3.35, -1.86], [-2.95, -1.86], [-2.5, -1.5]];
const LA = [[2.3, 0.2], [2.4, 0.9], [2.44, 1.8], [2.75, 2.6], [3.4, 2.95], [4.35, 2.95], [5.1, 2.65], [5.42, 2.2], [5.46, 1.7], [5.4, 1.1], [5.22, 0.62], [4.6, 0.05], [4.1, -0.25], [3.65, -1], [3.2, -1], [2.7, -0.4]];
const LA_IN = [[2.3, 0.2], [2.52, 0.86], [2.6, 1.6], [2.88, 2.26], [3.46, 2.55], [4.28, 2.62], [4.98, 2.42], [5.28, 2.05], [5.3, 1.65], [5.26, 1.15], [5.1, 0.65], [4.6, 0.05], [4.1, -0.25], [3.65, -1], [3.2, -1], [2.7, -0.4]];
const RV = [[-4.2, -1.05], [-4.25, -2.1], [-3.93, -2.61], [-3.85, -3.2], [-3.35, -3.65], [-3.05, -4.25], [-2.45, -4.55], [-2, -5.05], [-1.29, -5.26], [-0.7, -5.7], [0.04, -5.78], [0.7, -6.1], [1.05, -5.85], [0.55, -4.85], [0.15, -3.6], [-0.1, -2.3], [-0.2, -1.1], [-0.12, 0.1], [0.12, 1.3], [0.5, 2.35], [0.45, 2.62], [-0.2, 2.86], [-0.95, 3.02], [-1.1, 2.8], [-1.42, 1.9], [-1.55, 0.5], [-1.75, -0.55], [-2.25, -0.95], [-2.7, -0.75], [-3.75, -0.8]];
const RV_IN = [[-4.2, -1.05], [-3.75, -1.95], [-3.41, -2.34], [-3.3, -2.85], [-2.83, -3.22], [-2.55, -3.75], [-2.02, -4], [-1.65, -4.45], [-1.06, -4.64], [-0.6, -5.05], [-0.06, -5.1], [0.4, -5.4], [0.6, -5.2], [0.2, -4.4], [-0.3, -3.3], [-0.55, -2.2], [-0.55, -1.1], [-0.3, 0.1], [0.05, 1.3], [0.5, 2.35], [0.45, 2.62], [-0.2, 2.86], [-0.95, 3.02], [-1.1, 2.8], [-1.32, 1.9], [-1.4, 0.5], [-1.65, -0.55], [-2.25, -0.95], [-2.95, -1.55], [-3.4, -1.55]];
const LV = [[0.85, 0.35], [0.95, -0.7], [1.05, -1.9], [1.25, -2.59], [1.3, -3.3], [1.65, -4.02], [1.85, -4.8], [2.6, -5.9], [3.05, -6], [3.6, -5.2], [4.25, -3.8], [4.65, -2.3], [4.75, -1], [4.55, 0], [4.1, 0.2], [3.2, 0.25], [2.55, 0.1], [2.3, -0.1], [2.05, 0.6]];
const LV_IN = [[0.85, 0.35], [1.2, -0.7], [1.6, -1.75], [1.8, -2.28], [1.85, -2.85], [2.08, -3.35], [2.15, -3.9], [2.55, -4.8], [2.87, -4.9], [3.17, -4.3], [3.45, -3.2], [3.75, -2.1], [4.1, -0.95], [4.55, 0], [3.75, -0.4], [3.1, -0.4], [2.3, 0.05], [2.05, 0.6]];
// The beginning of the aorta: up from the left ventricle, wider where the pockets are, and on behind the pulmonary artery, whose wall hides the rest.
// Up its left side, and down its right one.
const ROOT_L = [[0.85, 0.35], [0.56, 0.62], [0.48, 0.98], [0.54, 1.42], [0.78, 1.95], [0.98, 2.5], [1.16, 3.05]];
const ROOT_R = [[2.36, 3.1], [2.16, 2.55], [1.99, 2], [1.93, 1.45], [1.95, 0.98], [1.9, 0.65]];
// The room goes on under that wall. Its red lining ends at it.
const ROOT = [...ROOT_L, [1.4, 3.8], [1.7, 4.3], [2.2, 4.3], [2.45, 3.8], ...ROOT_R, [1.72, 0.32], [1.25, 0.1]];
const ROOT_END = [[1.22, 3.27], [1.4, 3.46], [1.85, 3.58], [2.32, 3.6], [2.42, 3.42]];
const MUSCLE = [[-2.4, 3.2], [-3.9, 3.35], [-5.5, 2.95], [-6.25, 1.6], [-6.35, 0], [-5.85, -1.2], [-4.95, -1.6], [-4.6, -2.4], [-4.15, -3.5], [-3.3, -4.6], [-2.2, -5.45], [-0.7, -6.2], [1, -6.75], [2.2, -7.2], [3.1, -7.25], [4, -6.6], [4.95, -5], [5.6, -3.2], [5.85, -1.4], [5.75, 0], [6.05, 1.6], [5.6, 2.9], [4.3, 3.35], [3, 3.35], [1.7, 2.9], [0.3, 3.2], [-1.1, 3.4]];
const MUSCLE_IN = [[-2.4, 3.2], [-3.9, 3.35], [-5.5, 2.95], [-6.25, 1.6], [-6.35, 0], [-5.85, -1.2], [-4.95, -1.6], [-4.35, -2.37], [-3.92, -3.45], [-3.11, -4.53], [-2.06, -5.37], [-0.63, -6.11], [1, -6.65], [2.14, -7.09], [3, -7.14], [3.86, -6.5], [4.77, -4.93], [5.39, -3.15], [5.63, -1.38], [5.75, 0], [6.05, 1.6], [5.6, 2.9], [4.3, 3.35], [3, 3.35], [1.7, 2.9], [0.3, 3.2], [-1.1, 3.4]];
const FULL = 0.75; // so far the ventricles are filled before the atria push: those add the last quarter

// The lining goes on inside the wall of each great vein and of the pulmonary artery, so that no muscle shows where a round tube is deeper than the end of a room.
const VEINS = [[[-3.1, 2.45], [-3.33, 2.8], [-3.4, 3.4], [-4.6, 3.4], [-4.67, 2.8], [-4.9, 2.45]], [[-6, -0.8], [-5.98, -1.5], [-5.6, -1.7], [-4.98, -1.65], [-4.76, -1.15]]];
const ARTERY = [[0.55, 2.5], [0.65, 2.75], [0.4, 3.3], [-0.45, 3.7], [-0.83, 3.65], [-1.05, 2.9]];
const atrium = (ra) => [...ra.slice(0, 4), ...VEINS[0], ...ra.slice(7, 10), ...VEINS[1]];
const ventricle = (rv) => { const i = rv.findIndex(([, y]) => y > 2.5); return [...rv.slice(0, i), ...ARTERY, ...rv.slice(i + 4, -3)]; };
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
const right = (ra, rv) => lining(atrium(ra), ventricle(rv), 0.17);
// From the outer side of the mitral valve round the atrium to its inner side; then the aorta and the ventricle under it.
const left = (la, lv) => lining([...la.slice(0, 12)].reverse(), [...[...ROOT_L, ...ROOT_END, ...ROOT_R].reverse(), ...lv.slice(1, 14)], 0.17);

// ---- Valves: open and shut
const TRI = { open: [[[-4.25, -1.05], [-3.95, -1.75], [-3.75, -2.5]], [[-2.2, -0.95], [-2.45, -1.57], [-2.6, -2.25]]], shut: [[[-4.25, -1.05], [-3.6, -1.38], [-3.26, -1.82]], [[-2.2, -0.95], [-2.72, -1.33], [-3.07, -1.82]]] };
const MIT = { open: [[[2.28, 0.2], [2.45, -0.6], [2.75, -1.45]], [[4.55, 0.05], [4.35, -0.65], [4.1, -1.35]]], shut: [[[2.28, 0.2], [2.98, -0.27], [3.315, -0.72]], [[4.55, 0.05], [3.84, -0.33], [3.5, -0.72]]] };
// Those of the pulmonary valve in its own directions: across the way of the blood, and along it. That way leans to the right.
const pul = (points) => all(points.map(([s, t]) => [-0.16 + 0.95 * s + 0.31 * t, 3.03 - 0.31 * s + 0.95 * t]));
const PUL = { shut: [pul([[-0.84, 0.05], [-0.62, -0.2], [-0.27, 0.05], [-0.15, 0.55]]), pul([[0.84, 0.05], [0.62, -0.2], [0.27, 0.05], [0.15, 0.55]])], open: [pul([[-0.8, 0], [-0.67, 0.42], [-0.65, 0.85], [-0.6, 1.25]]), pul([[0.8, 0], [0.67, 0.42], [0.68, 0.8], [0.76, 1.2]])] };
const AOR = { shut: [[[0.62, 0.62], [0.83, 0.39], [1.02, 0.6], [1.08, 1.5]], [[1.88, 0.7], [1.72, 0.41], [1.46, 0.6], [1.37, 1.5]]], open: [[[0.7, 0.45], [0.68, 0.8], [0.7, 1.3], [0.82, 1.85]], [[1.84, 0.62], [1.79, 0.98], [1.77, 1.45], [1.77, 1.98]]] };
// ---- Finger muscles: [middle, top], at rest and pulled together. Each grows out of the wall: its foot is the outer edge of the lining there.
const FINGERS = { R1: [[-3, -3.45], [-2.65, -3.12]], R2: [[-1.3, -4.05], [-1.25, -3.69]], L1: [[2.1, -3.6], [2.42, -3.19]], L2: [[3.75, -3.5], [3.35, -3.09]] };
function finger([x, top], skin) {
  const wall = curve(skin, true);
  /** The first wall under the finger. */
  const floor = (at) => Math.max(...wall.flatMap(([a, b], i) => {
    const [c, d] = wall[(i + 1) % wall.length];
    if ((a - at) * (c - at) > 0 || a === c) return [];
    const y = b + ((d - b) * (at - a)) / (c - a);
    return y < top - 0.3 ? [y] : [];
  }));
  /** One side, from the wall to the top. Where the wall is steep there is less room for the foot. */
  const up = (side) => {
    const wide = [0.42, 0.38, 0.34, 0.3, 0.26, 0.22, 0.18, 0.14].find((w) => floor(x + side * w) > -Infinity);
    const y = floor(x + side * wide);
    return [[wide, y], [Math.min(wide, 0.32), mix(y, top, 0.4)], [Math.min(wide, 0.24), mix(y, top, 0.75)], [0.12, top]].map(([w, h]) => [x + side * w, h]);
  };
  const [l, r] = [up(-1), up(1)];
  const foot = [0.8, 0.6, 0.4, 0.2].map((t) => mix(l[0][0], r[0][0], t)).map((at) => [at, floor(at)]);
  return all([...curve([...l, ...r.reverse()], false, 3), ...foot]);
}
const CORDS = { A: ['R1', TRI, 0], B: ['R2', TRI, 1], C: ['L1', MIT, 0], D: ['L2', MIT, 1] };
/** Two strings from each flap, from its middle and from its edge, to the finger muscle under it. */
const cords = (state, squeezed) => Object.fromEntries(Object.entries(CORDS).flatMap(([key, [on, valve, i]]) => { const [x, top] = FINGERS[on][squeezed]; return [1, 2].map((n) => [`cord${key}${n}`, all([valve[state][i][n], [x, top - 0.05]])]); }));

// ---- The ways of the blood. Two through each valve that leads out, one through each from above, and one or two for what stays in a ventricle. In the arteries the two ways out change when the valves shut (back): each comes by a pocket then, and a drop falls into it.
const LANES = {
  outR1: [[-1.3, -2.4], [-1.15, -0.75], [-1.05, 0.35], [-0.75, 1.7], [-0.3, 2.9], [0, 3.7], [0.5, 4.35], [1.5, 4.85], [2.8, 5], [4.1, 4.8]],
  outR2: [[-0.7, -0.9], [-0.5, 0.75], [-0.25, 1.9], [0.02, 2.9], [0.28, 3.7], [0.95, 4.15], [2, 4.42], [4.1, 4.2]],
  stayR: [[-0.1, -4.75], [-0.6, -3.3], [-1.2, -2.6], [-0.9, -1.5], [-0.7, -0.6], [-0.75, 0.6]],
  inR: [[-4.6, 2], [-4.35, 1], [-3.7, -0.1], [-3.2, -1.3], [-3.05, -2.25], [-2.45, -3], [-2, -3.75], [-1.95, -4.1]],
  outL1: [[1.95, -2.4], [1.85, -1.9], [1.6, -1.45], [1.55, -0.95], [1.5, -0.35], [1.3, 0.4], [1.25, 1.1], [1.35, 1.8], [1.6, 2.6], [1.85, 3.3]],
  outL2: [[2, -1.6], [1.9, -0.92], [1.6, -0.1], [1.3, 0.45], [1.25, 1.2], [1.4, 1.9], [1.6, 2.6], [1.8, 3.3]],
  sideL: [[1.75, -3.2], [1.8, -2.7], [1.95, -2.1], [1.9, -1.5], [1.65, -0.8], [1.55, -0.3]],
  stayL: [[2.9, -5.2], [2.95, -4.3], [3, -2.5], [3.1, -1.8]],
  inL: [[4.7, 2.1], [4.3, 1.3], [3.75, 0.5], [3.45, -0.1], [3.4, -1.2], [3.3, -2.2], [3.05, -3.2], [2.95, -4]],
};
const BACK = {
  outR1: [...LANES.outR1.slice(0, 6), [0.1, 4.05], [-0.3, 4.05], [-0.62, 3.5], [-0.35, 4.2], [0.6, 4.55], [1.5, 4.85], [2.8, 5], [4.1, 4.8]],
  outR2: [...LANES.outR2.slice(0, 5), [0.5, 3.75], [0.47, 3.2], [0.75, 3.85], [1.3, 4.25], [2, 4.42], [4.1, 4.2]],
  outL1: [...LANES.outL1.slice(0, 7), [1.2, 1.75], [0.88, 1.6], [0.715, 1.02], [0.85, 1.75], [1.25, 2.1], [1.6, 2.6], [1.85, 3.3]],
  outL2: [...LANES.outL2.slice(0, 5), [1.4, 1.75], [1.65, 1.6], [1.725, 1.05], [1.66, 1.75], [1.65, 2.6], [1.8, 3.3]],
};
/** How far along a way the place on it is that lies nearest to a point, 0 to 1. */
function along(way, [x, y]) {
  const run = curve(way, false, 24);
  let far = 0;
  let best = [Infinity, 0];
  run.slice(1).forEach((b, i) => {
    const a = run[i];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dy);
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / long ** 2));
    const off = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
    if (off < best[0]) best = [off, far + t * long];
    far += long;
  });
  if (best[0] > 0.12) throw new Error(`(${x}, ${y}) lies ${best[0].toFixed(2)} beside its way`);
  return Math.round((best[1] / far) * 1000) / 1000;
}
// Where each drop is: its way, then the places at rest, after the squeeze, half filled, full. The last ones left out: it stays there.
// Near a part a drop goes by the name of what it is in first, also when it has moved on into the next room. So the lining, which has no name,
// comes first: for all red drops, and for dark8. For the other blue ones not: then the view of the right atrium gets too near to name the vein above it.
const DROPS = {
  dark: { room: ['ra', 'rv'], out: ['rv', 'lungArteryRoom'], tone: 'blue' },
  fresh: { room: ['skinL', 'la', 'lv'], out: ['skinL', 'lv', 'rootRoom'], tone: 'red' },
};
const PLACES = {
  dark1: ['outR1', [-1.05, 0.35], [2.7, 5], [1.1, 4.7]],
  dark2: ['outR2', [-0.5, 0.75], [1.35, 4.28], [0.47, 3.22]],
  dark3: ['outR1', [-1.15, -0.75], [0.3, 4.15], [-0.62, 3.53]],
  dark4: ['stayR', [-0.85, -1.35], [-0.72, 0.1], [-0.72, -0.95], [-0.85, -1.35]],
  dark5: ['stayR', [-1.2, -2.6], [-0.88, -1.45], [-1.15, -2.3], [-1.2, -2.6]],
  dark6: ['stayR', [-0.15, -4.55], [-0.6, -3.3], [-0.25, -4.25], [-0.15, -4.55]],
  dark7: ['inR', [-4.45, 1.3], [-4.45, 1.3], [-3.85, 0.15], [-3.05, -2.2]],
  dark8: ['inR', [-3.7, -0.1], [-3.7, -0.1], [-3.05, -2.2], [-2.45, -3]],
  dark9: ['inR', [-3.2, -1.3], [-3.2, -1.3], [-2.3, -3.25], [-2, -3.75]],
  fresh1: ['outL1', [1.5, -0.35], [1.83, 3.25], [1.45, 2.35]],
  fresh2: ['outL2', [1.9, -0.92], [1.6, 2.66], [1.735, 1.08]],
  fresh3: ['outL1', [1.6, -1.47], [1.38, 2], [0.715, 1.02]],
  fresh4: ['sideL', [1.95, -2.1], [1.65, -0.8], [1.93, -1.7], [1.95, -2.1]],
  fresh5: ['sideL', [1.8, -2.72], [1.97, -1.85], [1.86, -2.4], [1.8, -2.72]],
  fresh6: ['stayL', [2.95, -4.2], [3, -2.5], [2.95, -3.8], [2.95, -4.2]],
  fresh7: ['inL', [4.55, 1.8], [4.55, 1.8], [4, 0.85], [3.4, -1.45]],
  fresh8: ['inL', [3.9, 0.7], [3.9, 0.7], [3.37, -1.75], [3.25, -2.4]],
  fresh9: ['inL', [3.45, -0.1], [3.45, -0.1], [3.15, -2.8], [3.05, -3.2]],
};
const side = (id) => id.slice(0, -1);
const drops = Object.entries(PLACES).map(([id, [lane, rest]]) => ({ id, in: [...(id === 'dark8' ? ['skinR'] : []), ...(lane.startsWith('in') ? DROPS[side(id)].room : DROPS[side(id)].out)], shape: 'oval', along: lane, go: along(LANES[lane], rest), size: [0.42, 0.42], tone: DROPS[side(id)].tone }));
/** Where the drops go in a step, and when the valves shut the ways as well. */
const flow = (step) => ({
  ...(step === 2 && Object.fromEntries(Object.entries(BACK).map(([id, points]) => [id, { points }]))),
  ...Object.fromEntries(Object.entries(PLACES).flatMap(([id, [lane, ...places]]) => {
    const go = (n) => along((n > 1 && BACK[lane]) || LANES[lane], places[Math.min(n, places.length - 1)]);
    return go(step) === go(step - 1) ? [] : [[id, { go: go(step) }]];
  })),
});
// What moves with the valves when they shut: all that is on the ways out.
const falls = [...Object.keys(BACK), ...Object.keys(PLACES).filter((id) => BACK[PLACES[id][0]])];

const room = (id, skin, points, name, about) => ({ id, name, about, empty: true, in: [skin, 'muscle'], shape: 'path', smooth: true, points });
const tube = (id, points, wide, tone, more) => ({ id, shape: 'pipe', smooth: true, points, wide, tone, ...more });
const inside = (id, of, points, wide) => ({ id, empty: true, in: of, shape: 'pipe', smooth: true, points, wide });
const flap = (id, home, points, wide, deep, more) => ({ id, in: home, shape: 'pipe', smooth: true, points, wide, deep, tone: 'cream', ...more });
const arrow = (id, points) => ({ id, shape: 'arrow', smooth: true, points, hide: true });
const dashes = (id, points) => ({ id, shape: 'line', smooth: true, points, hide: true });
const sign = (id, print, at, size) => ({ id, shape: 'box', at, size, corner: 0.25, deep: 0.3, tone: 'white', print, hide: true });
const cord = cords('open', 0);

const parts = [
  // Behind the heart, from back to front
  tube('lungArteryR', [[2.2, 4.7], [1.3, 4.72], [0.3, 4.75], [-1.5, 4.75], [-4, 4.65], [-7, 4.25]], 1.45, 'blue', { back: [1.2, 2.8, 3.8, 3.8, 3.3, 2.4] }),
  tube('lungVeinR1', [[-7.3, 2.7], [-6, 2.5], [-4.6, 2.2]], 0.92, 'red', { back: [1.6, 2.6, 3.6], small: 'Right pulmonary vein', about: 'Comes from the right lung and runs behind to the left atrium.' }),
  tube('lungVeinR2', [[-7.3, 0.8], [-6, 1], [-4.6, 1.2]], 0.92, 'red', { back: [1.6, 2.6, 3.6] }),
  tube('aorta', [[1.75, 3], [1.05, 3.75], [-0.3, 4.55], [-1.05, 5.5], [-0.75, 6.4], [0.2, 6.95], [1.4, 6.9], [2.45, 6.2], [2.95, 5], [3, 2.2]], 1.75, 'red', { back: [1.5, 2, 2.1, 2, 1.9, 1.9, 2.1, 2.5, 3, 3.4], small: 'Aorta', about: 'The largest artery. Its branches reach the whole body.' }),
  tube('twig1', [[-0.45, 7.2], [-0.65, 8.4]], 0.55, 'red', { back: 1.6 }),
  tube('twig2', [[0.45, 7.65], [0.45, 8.6]], 0.5, 'red', { back: 1.6 }),
  tube('twig3', [[1.4, 7.65], [1.6, 8.6]], 0.5, 'red', { back: 1.7 }),
  // The muscle and its rooms
  { id: 'muscle', shape: 'path', smooth: true, points: MUSCLE, round: 'all', deep: 4.5, tone: 'rose' },
  { id: 'skinR', in: 'muscle', shape: 'path', smooth: true, points: right(RA, RV), tone: 'blue' },
  { id: 'skinL', in: 'muscle', shape: 'path', smooth: true, points: left(LA, LV), tone: 'red' },
  { id: 'rootRoom', empty: true, in: ['skinL', 'muscle'], shape: 'path', smooth: true, points: ROOT },
  tube('lungArtery', [[-0.37, 2.52], [-0.24, 2.9], [0.13, 3.94], [0.85, 4.5], [2.3, 4.75], [4.2, 4.5]], 2.05, 'blue', { small: 'Pulmonary artery', about: 'Takes the blood to the lungs. One of its two branches runs behind the aorta.' }),
  inside('lungArteryRoom', ['lungArtery', 'skinR', 'muscle'], [[-0.36, 2.55], [-0.24, 2.9], [0.13, 3.94], [0.85, 4.5], [2.3, 4.75], [4.6, 4.43]], 1.7),
  tube('upperVein', [[-4, 5.6], [-4, 2.6]], 1.7, 'blue', { small: 'Superior vena cava', about: 'Brings the blood back from the head and the arms.' }),
  inside('upperVeinRoom', ['upperVein', 'skinR', 'muscle'], [[-4, 6], [-4, 1.9]], 1.36),
  tube('lowerVein', [[-5.75, -3.6], [-5.38, -0.95]], 1.6, 'blue', { small: 'Inferior vena cava', about: 'Brings the blood back from the belly and the legs.' }),
  inside('lowerVeinRoom', ['lowerVein', 'skinR', 'muscle'], [[-5.8, -3.9], [-5.37, -0.85]], 1.26),
  tube('lungVein1', [[6.95, 2.47], [5.4, 2.3]], 0.92, 'red', { small: 'Left pulmonary vein', about: 'Brings blood full of oxygen from the left lung. Each lung has two such veins.' }),
  inside('lungVein1Room', ['lungVein1', 'skinL', 'muscle'], [[7.9, 2.58], [5, 2.26]], 0.64),
  tube('lungVein2', [[6.95, 0.83], [5.4, 1]], 0.92, 'red'),
  inside('lungVein2Room', ['lungVein2', 'skinL', 'muscle'], [[7.9, 0.72], [5, 1.045]], 0.64),
  room('ra', 'skinR', RA, 'Right atrium', 'The waiting room for blood that comes back from the body.'),
  room('rv', 'skinR', RV, 'Right ventricle', 'Pushes blood to the lungs. That takes only a small push, so its wall is thin.'),
  room('la', 'skinL', LA, 'Left atrium', 'The waiting room for fresh blood that comes back from the lungs.'),
  room('lv', 'skinL', LV, 'Left ventricle', 'Pushes blood through the whole body. That takes the thickest wall.'),
  ...Object.entries(FINGERS).map(([key, [rest]]) => ({ id: `finger${key}`, in: [key[0] === 'R' ? 'rv' : 'lv', key[0] === 'R' ? 'skinR' : 'skinL', 'muscle'], shape: 'path', points: finger(rest, key[0] === 'R' ? right(RA, RV) : left(LA, LV)), round: 'all', cut: true, tone: 'rose', ...(key === 'L1' && { small: 'Papillary muscle', about: 'A finger of muscle. It pulls the strings tight while the ventricle squeezes.' }) })),
  flap('tri1', ['rv', 'ra'], TRI.open[0], 0.2, 1.8, { name: 'Tricuspid valve', about: 'A one-way door with three flaps. Two of them show in this cut.' }),
  flap('tri2', ['rv', 'ra'], TRI.open[1], 0.2, 1.8),
  flap('mit1', ['lv', 'la'], MIT.open[0], 0.19, 1.8),
  flap('mit2', ['lv', 'la'], MIT.open[1], 0.19, 1.8, { name: 'Mitral valve', about: 'A one-way door with two flaps. Strings stop them from swinging too far.' }),
  ...Object.entries(cord).map(([id, points]) => ({ id, in: id[4] < 'C' ? ['rv', 'ra'] : ['lv', 'la'], shape: 'pipe', points, wide: 0.07, tone: 'cream', ...(id === 'cordC1' && { small: 'Heart strings', about: 'They hold the flaps like a leash. Books call them chordae tendineae.' }) })),
  flap('pul1', ['lungArteryRoom', 'rv'], PUL.shut[0], 0.28, 0.9, { name: 'Pulmonary valve', about: 'Three small pockets, two in this cut. Blood that falls back fills them.' }),
  flap('pul2', ['lungArteryRoom', 'rv'], PUL.shut[1], 0.28, 0.9),
  flap('aor1', ['rootRoom', 'lv'], AOR.shut[0], 0.28, 0.85, { name: 'Aortic valve', about: 'Three small pockets, two in this cut. Blood that falls back fills them.' }),
  flap('aor2', ['rootRoom', 'lv'], AOR.shut[1], 0.28, 0.85),
  ...Object.entries(LANES).map(([id, points]) => dashes(id, points)),
  ...drops,
  sign('body', 'Body', [-4, 8.3], [3.6, 1.6]),
  sign('lungs', 'Lungs', [5.9, 6.5], [3.6, 1.6]),
  sign('body2', 'Body', [-6.3, -5.8], [2.8, 1.4]),
  sign('lungs2', 'Lungs', [-6.05, 6.3], [3.4, 1.4]),
  arrow('inBody1', [[-4, 7.15], [-4, 6], [-4, 1.6]]),
  arrow('inBody2', [[-5.86, -4.72], [-5.7, -3.4], [-5.3, 0.1]]),
  arrow('toLungs', [[-1.7, -3], [-1.05, -0.6], [-0.65, 1.5], [0.05, 3.7], [0.9, 4.5], [2.4, 4.85], [4.1, 4.62], [5.15, 5.35]]),
  dashes('lungsBehind', [[1.1, 4.75], [-1.5, 4.75], [-4.95, 4.6]]),
  arrow('toLungs2', [[-5.05, 4.58], [-5.9, 4.5], [-6.28, 4.72], [-6.35, 5.3]]),
  arrow('inLungs1', [[7.15, 5.4], [7.65, 4.4], [7.7, 3.2], [7.1, 2.5], [5.1, 2.2]]),
  arrow('inLungs2', [[-7.35, 5.3], [-7.7, 4.4], [-7.75, 3.2], [-7.3, 2.72], [-6.2, 2.5]]),
  arrow('toRoot', [[2, -2.3], [1.75, -1], [1.3, 0.4], [1.25, 1.4], [1.6, 2.5], [1.78, 3.1]]),
  dashes('behind', [[1.85, 3.35], [1.35, 4.05], [0.2, 4.75], [-0.65, 5.05]]),
  arrow('toBody', [[-0.8, 5.12], [-1.05, 5.6], [-0.75, 6.4], [0.2, 6.95], [1.4, 6.9], [2.4, 6.25]]),
  arrow('toHead', [[-0.5, 7.2], [-0.65, 8.1], [-1.05, 8.62], [-1.85, 8.55]]),
];

const inlets = ['tri1', 'tri2', 'mit1', 'mit2'];
const outlets = ['pul1', 'pul2', 'aor1', 'aor2'];
const valves = (set, state) => Object.fromEntries(Object.entries(set).flatMap(([id, valve]) => [1, 2].map((n) => [id + n, { points: valve[state][n - 1] }])));
const pts = (set) => Object.fromEntries(Object.entries(set).map(([id, points]) => [id, { points }]));
const pull = (n, rv, lv) => pts(Object.fromEntries(Object.entries(FINGERS).map(([key, both]) => [`finger${key}`, finger(both[n], key[0] === 'R' ? right(RA, rv) : left(LA, lv))])));
const RV_HALF = mixed(RV_IN, RV, FULL);
const LV_HALF = mixed(LV_IN, LV, FULL);
const right2 = ['inBody1', 'inBody2', 'toLungs', 'lungsBehind', 'toLungs2'];
const left2 = ['inLungs1', 'inLungs2', 'toRoot', 'behind', 'toBody', 'toHead'];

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
  simplified: 'Blood fills every room; a few drops stand for it. The blue blood is really dark red. Flaps and strings are too thick, and one papillary muscle isn’t shown.',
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
      first: [...inlets, ...Object.keys(cord), ...Object.keys(FINGERS).map((key) => `finger${key}`), 'fresh6'],
      lit: [...inlets, ...outlets],
      change: { muscle: { points: MUSCLE_IN }, skinR: { points: right(RA, RV_IN) }, skinL: { points: left(LA, LV_IN) }, rv: { points: RV_IN }, lv: { points: LV_IN }, ...pull(1, RV_IN, LV_IN), ...valves({ tri: TRI, mit: MIT }, 'shut'), ...pts(cords('shut', 1)), ...valves({ pul: PUL, aor: AOR }, 'open'), ...flow(1) },
    },
    { do: 'Follow the right side', then: 'Used blood goes from the body to the lungs', say: 'Blood is like a delivery van. The body has unloaded some of its oxygen. In the lungs it fills up again. The doors to the atria are shut now, so new blood waits. Dashes: this branch runs behind.', show: ['body', 'body2', 'lungs', 'lungs2', ...right2], lit: ['rv', ...right2] },
    { do: 'Follow the left side', then: 'Fresh blood goes from the lungs to the whole body', say: 'The full van drives to the whole body. This side has to push much harder, so its wall is thicker. Both sides pump the same amount. Dashes: here the aorta runs behind.', hide: ['body2', ...right2], show: left2, lit: ['lv', ...left2] },
    {
      do: 'Let the ventricles rest',
      then: 'First the ways out shut, then new blood runs in from above',
      say: 'Blood in the arteries starts to fall back. It fills the small pockets at the way out, as rain fills an umbrella held upside down. Full pockets shut the way.',
      first: [...outlets, ...falls],
      hide: ['body', 'lungs', 'lungs2', ...left2],
      lit: [...inlets, ...outlets],
      change: { muscle: { points: mixed(MUSCLE_IN, MUSCLE, FULL) }, skinR: { points: right(RA, RV_HALF) }, skinL: { points: left(LA, LV_HALF) }, rv: { points: RV_HALF }, lv: { points: LV_HALF }, ...pull(0, RV_HALF, LV_HALF), ...valves({ tri: TRI, mit: MIT }, 'open'), ...pts(cord), ...valves({ pul: PUL, aor: AOR }, 'shut'), ...flow(2) },
    },
    {
      do: 'Squeeze both atria',
      then: 'The last of the blood goes down',
      say: 'Most of the blood has run down by itself. This small push adds the last quarter or so. Then the ventricles squeeze again. All of this together is one heartbeat.',
      lit: ['ra', 'la'],
      change: { muscle: { points: MUSCLE }, skinR: { points: right(RA_IN, RV) }, skinL: { points: left(LA_IN, LV) }, ra: { points: RA_IN }, la: { points: LA_IN }, rv: { points: RV }, lv: { points: LV }, ...pull(0, RV, LV), ...flow(3) },
    },
  ],
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), `${JSON.stringify(picture)}\n`);
