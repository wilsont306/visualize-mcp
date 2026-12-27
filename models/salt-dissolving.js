// A corner of a salt crystal in water, and how water takes it apart. Balls for atoms: sodium lilac, chloride green, oxygen red, hydrogen white.
// Its moments are the steps of the picture: 0 water is near and not turned yet, 1 it touches, 2 the chloride at the corner is loose, 3 it has
// its coat and drifts off, 4 a sodium has gone in its own, 5 all 18 ions are apart, 6 the water is gone and the crystal is back.
// All places here are in ångström as one sees them from the front: to the right, up, and to the viewer. An atom of a water is a whole ball that
// only goes from place to place and never turns, so that a molecule may turn as it likes and each of its balls still moves in three ways.
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THREE, V, C, paint, solid } from './kit/kit.js';
import { step, clamp } from './kit/field.js';
import { THIN } from './kit/parts.js';
const { PI, sin, cos, max, min, sqrt, floor, round, abs } = Math;
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
const Q = (...q) => new THREE.Quaternion(...q), about = (axis, a) => Q().setFromAxisAngle(axis, a);

// ---- the measures
const YAW = 0.4, PITCH = 0.25, SCALE = 0.6; // SCALE: units to an ångström
const NA = 1.02, CL = 1.81, O = 1.2, H = 0.95, BOND = 1.1, HALF = (104.5 / 2) * (PI / 180), SIDE = NA + CL;
const RIGHT = V(cos(YAW), 0, -sin(YAW)), OUT = V(sin(YAW) * cos(PITCH), sin(PITCH), cos(YAW) * cos(PITCH)), UP = OUT.clone().cross(RIGHT);
const world = (p) => V(0, 0, 0).addScaledVector(RIGHT, p.x).addScaledVector(UP, p.y).addScaledVector(OUT, p.z).multiplyScalar(SCALE);
const seenAt = (x, y, z) => { const p = V(x, y, z); return V(p.dot(RIGHT), p.dot(UP), p.dot(OUT)); };
const HOME = V(-5.7, -1.6, -1); // the middle of the crystal
const HS = [1, -1].map((s) => V(s * sin(HALF), cos(HALF), 0).multiplyScalar(BOND)); // from the oxygen to its two hydrogens, before it is turned

// Which place in the crystal each ion has: from the left, from below, and in which layer from the front.
const CELL = { na1: [1, 2, 0], cl1: [2, 2, 0], na2: [2, 1, 0], cl2: [0, 2, 0], cl3: [1, 1, 0], na3: [0, 1, 0], cl4: [2, 0, 0], na4: [1, 0, 0], cl5: [0, 0, 0], na5: [2, 2, 1], cl6: [1, 2, 1], na6: [0, 2, 1], cl7: [2, 1, 1], na7: [1, 1, 1], cl8: [0, 1, 1], na8: [2, 0, 1], cl9: [1, 0, 1], na9: [0, 0, 1] };
const IONS = Object.keys(CELL), isNa = (id) => id[0] === 'n', sizeOf = (id) => (isNa(id) ? NA : CL);
const inCrystal = (id) => { const [i, j, k] = CELL[id]; return seenAt((i - 1) * SIDE, (j - 1) * SIDE, (0.5 - k) * SIDE).add(HOME); };

// Where each water stands as a step ends: its oxygen, and how it is turned. Found by letting the balls pull and push each other as + and − do,
// until every sodium has an oxygen as its nearest atom of water and every chloride a hydrogen, and no ball lies in another.
// <places>
const WATERS = {
  w1: { 0: [0.09, 3.82, 3.5, 0.072, 0.049, 0.412, 0.907], 1: [-1.01, 2.89, 2.54, 0.01, 0.086, 0.953, 0.289], 2: [2.36, 3.97, 4.48, -0.04, -0.077, 0.895, 0.438], 3: [9.05, -0.79, -0.75, 0.034, 0.101, 0.982, 0.157], 4: [9.05, -0.78, -0.73, 0.011, 0.08, 0.987, 0.137], 5: [9.21, -2.53, 0, 0, 0, 0.934, 0.357] },
  w2: { 0: [7.59, -3.63, 0.48, -0.231, 0.761, -0.579, -0.18], 1: [7.59, -3.63, 0.48, 0.001, 0.003, 0.897, 0.443], 2: [2.5, 0.1, 1.61, 0.09, 0.023, 0.311, 0.946], 3: [10.01, -4.45, -0.78, 0.062, 0.062, 0.72, 0.689], 4: [10.02, -4.43, -0.77, 0.072, 0.061, 0.713, 0.695], 5: [8.3, -6.82, 0, 0, 0, 0.546, 0.838] },
  w3: { 0: [-6.28, 4.68, 1.46, 0.042, 0.121, 0.839, 0.529], 1: [-6.38, 3.22, 1.13, -0.001, -0.01, 0.265, 0.964], 2: [-6.37, 3.21, 1.16, -0.031, -0.028, 0.269, 0.962], 3: [-6.36, 3.21, 1.16, -0.03, -0.03, 0.269, 0.962], 4: [2.56, 6.33, 0.47, -0.007, -0.006, 0.425, 0.905], 5: [2.15, 7.38, 0, 0, 0, 0.383, 0.924] },
  w4: { 0: [-11.64, -0.97, -2.79, 0.135, -0.203, -0.676, 0.695], 1: [-10.84, -1.32, -1.82, -0.697, 0.714, 0.061, -0.029], 2: [-10.84, -1.32, -1.82, -0.697, 0.714, 0.061, -0.029], 3: [-10.84, -1.31, -1.82, -0.696, 0.715, 0.061, -0.03], 4: [-10.85, -1.41, -1.86, -0.699, 0.713, 0.053, -0.029], 5: [-8.88, 4.27, -0.09, 0, 0, 0.699, -0.715] },
  w5: { 0: [-10.91, -5.43, 1.41, 0.101, -0.185, -0.512, 0.832], 1: [-11.29, -5.09, 0.75, -0.062, 0.046, -0.692, 0.718], 2: [-11.29, -5.09, 0.75, -0.062, 0.046, -0.692, 0.718], 3: [-11.29, -5.09, 0.75, -0.062, 0.046, -0.692, 0.718], 4: [-11.29, -5.11, 0.75, -0.059, 0.044, -0.691, 0.719], 5: [-11.25, -7.25, -3.54, 0.707, 0, 0, 0.707] },
  w6: { 0: [-2.4, -6.63, 5.27, -0.696, 0.102, 0.038, 0.71], 1: [-2.85, -6.7, 3.8, -0.572, 0.061, 0.164, 0.801], 2: [-2.85, -6.7, 3.8, -0.572, 0.062, 0.165, 0.801], 3: [-2.86, -6.7, 3.81, -0.569, 0.056, 0.16, 0.805], 4: [-2.86, -6.7, 3.81, -0.569, 0.057, 0.162, 0.804], 5: [0.86, -7.41, -0.93, 0, 0, -0.484, -0.875] },
  w7: { 0: [3.42, 6.22, 0.92, -0.06, 0.738, 0.451, -0.499], 1: [3.42, 6.22, 0.92, 0.001, 0.01, 1, -0.013], 2: [-1.05, 5.02, 0.99, 0.044, -0.141, -0.928, 0.341], 3: [5.09, -0.68, -0.78, 0.007, 0.108, 0.989, -0.098], 4: [5.15, -0.43, -0.32, -0.025, 0.085, 0.987, -0.135], 5: [5.41, -0.34, 0, 0, 0, 0.966, -0.26] },
  w8: { 0: [8.6, 1.24, -1.03, 0.133, -0.109, 0.669, 0.723], 1: [8.6, 1.24, -1.03, 0, 0.003, 0.997, -0.083], 2: [9, -3.6, -1, 0, 0, 0.996, -0.085], 3: [6.95, -6.48, -0.87, 0.085, 0.033, 0.227, 0.97], 4: [6.91, -6.46, -0.9, 0.089, 0.027, 0.207, 0.974], 5: [3.94, -7.29, 0, 0, 0, -0.051, 0.999] },
  w9: { 0: [8.23, 5.6, -1.52, -0.766, -0.414, -0.48, 0.102], 1: [8.23, 5.6, -1.52, -0.874, 0.486, -0.001, -0.002], 2: [8.4, 6.4, -1.5, -0.882, 0.472, 0, 0], 3: [7.4, 6.2, -1.5, -0.903, 0.43, 0, 0], 4: [-3.2, 6.66, -1.2, -0.427, 0.904, -0.01, 0.011], 5: [-1.39, 3.33, -0.4, 0.47, -0.883, 0, 0] },
  w10: { 4: [5.79, 6.58, 0.41, -0.013, 0.006, -0.356, 0.934], 5: [5.38, 7.38, 0, 0, 0, -0.383, 0.924] },
  w11: { 4: [5.87, 3.28, 0.44, -0.009, 0.006, -0.914, 0.405], 5: [5.38, 4.16, 0, 0, 0, -0.924, 0.383] },
  w12: { 4: [2.94, 3.12, 0.39, -0.962, 0.273, 0.002, 0.01], 5: [2.15, 4.16, 0, 0.924, -0.383, 0, 0] },
  w13: { 4: [4.35, 5.2, -1.64, -0.541, 0.417, -0.39, 0.617], 5: [3.77, 5.77, -2.28, -0.685, 0.175, -0.175, 0.685] },
  x1: { 3: [4.12, -4.41, -1.04, 0.088, -0.029, -0.336, 0.937], 4: [4.1, -4.15, -1.1, 0.092, -0.061, -0.417, 0.902], 5: [2.15, -3.28, 0, 0, 0, -0.628, 0.778] },
  x2: { 3: [7.33, -2.9, -2.64, 0.739, 0.03, 0.257, 0.622], 4: [7.3, -2.87, -2.64, 0.746, -0.016, 0.206, 0.633], 5: [6.22, -4.35, -3.5, 0.707, 0, 0, 0.707] },
  x3: { 0: [0.6, -2.89, 2.01, 0.931, -0.166, -0.221, -0.238], 1: [-1.04, -2.78, 1.55, 0.802, 0.597, 0.006, -0.012], 2: [-1.04, -2.77, 1.56, 0.8, 0.6, 0.024, -0.009], 3: [-1.02, -2.74, 1.57, 0.812, 0.583, -0.002, -0.02], 4: [-1.03, -2.75, 1.56, 0.813, 0.582, 0.001, -0.023], 5: [-6.37, 0.47, 0.01, -0.748, 0.663, 0, 0] },
  x4: { 0: [-10.99, 5.92, -0.64, 0.201, 0.48, -0.46, -0.72], 1: [-10.34, 4.38, -0.81, -0.004, -0.078, -0.997, 0.017], 2: [-10.34, 4.38, -0.81, -0.004, -0.077, -0.997, 0.016], 3: [-10.25, 4.44, -0.5, -0.007, -0.064, -0.998, 0.027], 4: [-10.32, 4.37, -0.67, 0.007, -0.1, -0.994, 0.054], 5: [-11.39, 8.11, -3.68, 0, 0.707, 0.707, 0] },
  x5: { 0: [1.94, 0.28, -2.95, -0.075, -0.403, 0.789, 0.458], 1: [0.55, -0.11, -2.21, 0, -0.026, 0.98, -0.198], 2: [0.49, -0.28, -2.55, -0.012, -0.035, 0.989, -0.145], 3: [0.5, -0.21, -2.43, -0.004, -0.033, 0.983, -0.181], 4: [0.48, -0.27, -2.52, -0.007, -0.04, 0.986, -0.159], 5: [8.77, 1.02, -0.47, 0, 0, 0.036, -0.999] },
  x6: { 0: [-7.33, 5.77, -3.71, -0.233, 0.544, 0.399, 0.7], 1: [-7.51, 3.88, -3.3, 0.025, 0.036, -0.054, 0.998], 2: [-7.59, 3.88, -3.32, 0.023, 0.036, -0.065, 0.997], 3: [-7.53, 3.9, -3.23, 0.02, 0.032, -0.061, 0.997], 4: [-7.68, 3.8, -3.56, 0.037, 0.003, -0.097, 0.995], 5: [-5.64, 7.96, -0.48, 0, 0, -0.784, 0.621] },
  x7: { 0: [-6.18, -7.61, -1.16, -0.66, -0.227, -0.21, 0.685], 1: [-6.24, -6.87, -0.92, -0.999, 0.028, -0.021, -0.035], 2: [-6.24, -6.87, -0.92, -0.999, 0.028, -0.021, -0.035], 3: [-6.27, -6.87, -0.93, -0.999, 0.031, -0.02, -0.034], 4: [-6.26, -6.87, -0.93, -0.999, 0.028, -0.02, -0.034], 5: [-6.4, -6.88, 1.1, -0.998, 0.061, 0, 0] },
  x8: { 0: [0.94, -5.03, -3.61, 0.648, -0.096, 0.754, 0.041], 1: [-0.49, -4.56, -2.79, -0.009, -0.016, -0.686, 0.727], 2: [-0.49, -4.56, -2.79, -0.008, -0.016, -0.688, 0.725], 3: [-0.55, -4.7, -2.86, -0.013, -0.012, -0.742, 0.67], 4: [-0.55, -4.7, -2.86, -0.012, -0.013, -0.742, 0.671], 5: [2.51, 0.58, -0.68, 0, 0, 0.815, -0.579] },
  x9: { 0: [-3.33, -0.1, -5.59, -0.404, 0.664, -0.557, 0.292], 1: [-4.15, -0.64, -4.18, -0.327, 0.091, -0.392, 0.855], 2: [-4.14, -0.64, -4.18, -0.343, 0.057, -0.346, 0.872], 3: [-4.14, -0.64, -4.18, -0.345, 0.039, -0.321, 0.881], 4: [-4.13, -0.63, -4.18, 0.007, 0.143, -0.408, 0.902], 5: [-0.41, -1.72, 0.59, 0, 0, 0.107, -0.994] },
  x10: { 0: [-1.51, 4.86, -1.77, -0.499, -0.417, 0.538, 0.536], 1: [-1.94, 3.27, -1.12, -0.013, -0.008, -0.083, 0.996], 2: [-1.98, 3.22, -1.28, 0.004, -0.032, -0.234, 0.972], 3: [-2.06, 3.38, -0.56, -0.055, -0.002, -0.149, 0.987], 4: [-2.12, 3.39, -0.76, -0.053, 0, 0.149, 0.987], 5: [9.16, 7.83, -0.25, 0, 0, 0.787, 0.617] },
  x11: { 0: [-9.81, -3.84, -7.23, 0.516, 0.001, 0.746, 0.42], 1: [-8.99, -3.75, -5.92, -0.228, 0.312, 0.282, 0.878], 2: [-8.99, -3.75, -5.92, -0.23, 0.31, 0.287, 0.876], 3: [-8.99, -3.75, -5.92, -0.231, 0.311, 0.288, 0.876], 4: [-8.98, -3.74, -5.93, -0.223, 0.313, 0.266, 0.884], 5: [-9.17, -3.11, -0.39, 0, 0, -0.82, 0.573] },
  x12: { 0: [-10.7, 1.85, -6.55, 0.835, 0.454, -0.199, -0.24], 1: [-9.75, 1.13, -5.4, 0.951, -0.308, 0.029, 0.017], 2: [-9.75, 1.13, -5.4, 0.95, -0.311, 0.029, 0.017], 3: [-9.75, 1.08, -5.45, 0.958, -0.285, 0.035, 0.015], 4: [-9.75, 1.04, -5.48, 0.966, -0.257, 0.033, 0.009], 5: [-11.12, 0.89, -3.54, 0.707, 0, 0, 0.707] },
  x13: { 0: [-3.26, -7.69, -6.47, 0.125, -0.329, -0.257, 0.9], 1: [-3.84, -6.55, -5.14, 0.17, 0.245, 0.399, 0.867], 2: [-3.83, -6.55, -5.15, 0.166, 0.244, 0.4, 0.868], 3: [-3.86, -6.55, -5.14, 0.175, 0.236, 0.395, 0.87], 4: [-3.84, -6.53, -5.15, 0.174, 0.244, 0.405, 0.864], 5: [-4.42, -2.63, -3.29, 0.707, 0, 0, 0.707] },
  x14: { 0: [-3.17, 4.48, -5.63, 0.489, 0.147, 0.142, -0.848], 1: [-3.83, 3.43, -4.28, 0.781, 0.104, 0.594, 0.161], 2: [-3.89, 3.4, -4.31, 0.681, 0.202, 0.629, 0.316], 3: [-3.88, 3.41, -4.3, 0.642, 0.206, 0.659, 0.333], 4: [-3.84, 3.45, -4.25, 0.616, 0.212, 0.714, 0.257], 5: [-1.98, 8.16, -3.97, 0, 0.707, 0.707, 0] },
};
const LOOSE = { cl1: { 2: [-0.24, 2.05, 2.93], 3: [7, -3.3, 0.9], 4: [7, -3.3, 0.9] }, na1: { 4: [4.3, 4.9, 0.6] } };
const APART = { na1: [3.77, 5.77, 0], cl1: [5.8, -4.05, 0], na2: [-4.11, 0.75, 0.01], cl2: [-10.61, 7.56, -0.18], cl3: [-5.06, 3.97, -0.4], na3: [-11.16, 4.22, -0.09], cl4: [-2.83, -6.89, -0.93], na4: [-6.13, -4.62, 1.1], cl5: [-10.49, -6.76, -0.04], na5: [11.37, 8.37, -0.25], cl6: [-1.84, 7.61, -0.47], na6: [-7.86, 8.48, -0.48], cl7: [10.53, 4.31, -0.47], na7: [-0.89, -3.95, 0.59], cl8: [-10.37, 0.83, -0.04], na8: [0.35, 1.33, -0.68], cl9: [-4.12, -2.45, 0.21], na9: [-11.32, -2.33, -0.39] };
// </places>
const NAMES = Object.keys(WATERS);

// ---- the way from step to step
const CLOAK = { w1: 'cl1', w2: 'cl1', w7: 'cl1', w8: 'cl1', x1: 'cl1', x2: 'cl1', w3: 'na1', w10: 'na1', w11: 'na1', w12: 'na1', w13: 'na1' }; // whose coat a water is of
const TOGETHER = { ...CLOAK, x3: 'na2', x4: 'cl2', x5: 'cl7', x6: 'na6', x7: 'na4', x8: 'na8', x9: 'na7', x10: 'na5', x11: 'na9', x12: 'cl8', x13: 'cl9', x14: 'cl6', w4: 'na3', w5: 'cl5', w6: 'cl4', w9: 'cl3' }; // which ion it goes along with when all come loose
const LIKE = { x1: 'w8', x2: 'w8', w13: 'w12' }; // waters of a coat that light up with another one of it: the picture's own list leaves them out
const COMES = { x1: 2, x2: 2, w10: 3, w11: 3, w12: 3, w13: 3 }; // the step after which it is there at all: it waits behind the crystal, or over the picture
const WAITS = { x1: V(-3, -3, -9), x2: V(-1.5, -1, -9), w10: V(8, 15, -2), w11: V(-1.5, -0.5, -10), w12: V(-3, 1, -9), w13: V(5, 16, -4) };
const FINE = 20, MOMENTS = 6 * FINE + 1; // as many moments as the baking tool looks at
const ionAt = (id, k) => (k === 5 ? V(...APART[id]) : k >= 2 && k < 5 && id === 'cl1' ? V(...LOOSE.cl1[k]) : k === 4 && id === 'na1' ? V(...LOOSE.na1[4]) : inCrystal(id));
const waterAt = (id, k) => { const e = WATERS[id][k]; return e && { o: V(e[0], e[1], e[2]), q: Q(e[3], e[4], e[5], e[6]).normalize() }; };
const corner = (id) => { const p = inCrystal(id); return p.x + p.y + p.z; }, ORDER = [...IONS].sort((a, b) => corner(b) - corner(a)); // from the open corner on
/** From when to when each ion goes in a step. */
const goes = (id, k) => { const n = ORDER.indexOf(id) / 17; return k === 2 ? [0.3, 0.95] : k === 3 ? [0.3, 1] : k === 4 ? [0.25, 1] : k === 5 ? [0.42 * n, 0.42 * n + 0.58] : [0.36 + 0.2 * (1 - n), 0.8 + 0.2 * (1 - n)]; };
const ionOn = (id, t) => { const k = min(6, floor(t) + 1), [a, b] = goes(id, k); return ionAt(id, k - 1).lerp(ionAt(id, k), step(a, b, t - k + 1)); };
const chance = (id, n) => { const v = sin((id.charCodeAt(0) * 7 + Number(id.slice(1)) * 13.7 + n) * 12.9898) * 43758.5453; return v - floor(v); };
/** Where a water is on its way, were nothing in it, and how it is turned: it turns first, then comes, and shakes a little. */
function waterOn(id, t) {
  const k = min(6, floor(t) + 1), s = t - k + 1, c = chance(id, k), ion = (k === 5 ? TOGETHER : CLOAK)[id];
  const from = waterAt(id, k - 1) ?? { o: WAITS[id].clone(), q: (waterAt(id, k) ?? waterAt(id, COMES[id] + 1)).q }; if (k === 6) { const u = clamp((s - 0.12 * c) / 0.55); from.o.y += 24 * u * u; from.o.x += 1.2 * sin(3 * u) * (c - 0.5) * 2; from.q.premultiply(about(V(c, 1, 0.4).normalize(), 1.5 * u)); return from; }
  const to = waterAt(id, k); if (!to) return from;
  const [a, b] = k === 1 ? [0.05 + 0.22 * c, 0.72 + 0.22 * c] : k === 2 ? [0, 0.8] : k === 3 ? [0, 0.75] : k === 4 ? [0, 0.8] : ion ? goes(ion, 5) : [0.1 + 0.25 * c, 0.75 + 0.25 * c];
  const u = step(a, b, s), v = step(a, a + (b - a) * 0.6, s), near = ion && (k === 5 || t >= COMES_NEAR(id));
  const o = near ? from.o.sub(ionOn(ion, k - 1)).lerp(to.o.sub(ionAt(ion, k)), u).add(ionOn(ion, t)) : from.o.lerp(to.o, u);
  const moved = min(1, to.q.angleTo(waterAt(id, k - 1)?.q ?? to.q) + 0.4), shake = 0.3 * moved * sin(4 * PI * clamp((s - a) / (1.02 - a))) * sin(PI * clamp((s - a) / (1.0 - a))) ;
  return { o, q: from.q.slerp(to.q, v).premultiply(about(V(c - 0.5, 0.3, 1).normalize(), shake)) };
}
const COMES_NEAR = (id) => (CLOAK[id] === 'cl1' ? 2 : 3);
const ballsOf = ({ o, q }) => [o, ...HS.map((h) => h.clone().applyQuaternion(q).add(o))];

/** All ways, moment by moment. Where two would run into each other they go aside, and a water whose wrong end is about to touch an ion turns away. */
function film() {
  const all = range(MOMENTS, (m) => { const t = m / FINE; return { ions: Object.fromEntries(IONS.map((i) => [i, ionOn(i, t)])), waters: Object.fromEntries(NAMES.filter((w) => !(COMES[w] >= t)).map((w) => [w, waterOn(w, t)])) }; });
  const none = () => range(MOMENTS, () => Object.fromEntries([...IONS, ...NAMES].map((b) => [b, V(0, 0, 0)]))), aside = none(), twist = none(), ends = (m) => m % FINE === 0, d = V(0, 0, 0);
  const at = (m, w) => { const { o, q } = all[m].waters[w], a = twist[m][w].length(); return { o: o.clone().add(aside[m][w]), q: a > 1e-6 ? q.clone().premultiply(about(twist[m][w].clone().divideScalar(a), a)) : q }; };
  const LAST = 24;
  for (let turn = 0; turn <= LAST; turn++) {
    for (let m = 1; m < MOMENTS; m++) {
      if (ends(m)) continue;
      const L = [...IONS.map((b) => ({ b, p: all[m].ions[b].clone().add(aside[m][b]), r: sizeOf(b), k: isNa(b) ? 'N' : 'C', w: 0.35 })), ...Object.keys(all[m].waters).flatMap((b) => { const x = at(m, b); return ballsOf(x).map((p, i) => ({ b, p, o: x.o, r: i ? H : O, k: i ? 'H' : 'O', w: 1 })); })];
      const shift = (a, by) => { aside[m][a.b].add(by); for (const c of L) if (c.b === a.b && c !== a) c.p.add(by); a.p.add(by); };
      if (turn < LAST - 3) for (const i of L.slice(0, IONS.length)) {
        const good = i.k === 'N' ? 'O' : 'H', by = L.slice(IONS.length).map((a) => ({ a, l: a.p.distanceTo(i.p) })).filter(({ a, l }) => l < i.r + a.r + 0.9), first = min(i.r + (i.k === 'N' ? O : H) + 0.9, ...by.filter(({ a }) => a.k === good).map(({ l }) => l));
        for (const { a, l } of by) if (a.k !== good && l < first + 0.15) { const f = a.p.clone().sub(i.p).multiplyScalar((first + 0.15 - l) / l); twist[m][a.b].addScaledVector(a.p.clone().sub(a.o).cross(f), 0.35); aside[m][a.b].addScaledVector(f, 0.12); }
      }
      for (let round = 0; round < (turn === LAST ? 40 : 6); round++) { let hit = false; for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) {
        const a = L[x], b = L[y]; if (a.b === b.b) continue; d.copy(b.p).sub(a.p); const far = a.k + b.k === 'NH' ? 0.35 : a.k + b.k === 'CO' ? 0.15 : 0, s = a.r + b.r + far * (turn < LAST ? 1 : 0.3) - 0.005, l = d.length();
        if (l >= s) continue; hit = true; d.multiplyScalar((s - l) / l / (a.w + b.w)); shift(a, d.clone().multiplyScalar(-a.w)); shift(b, d.clone().multiplyScalar(b.w)); } if (!hit) break; }
    }
    // Then all of it is smoothed along the time, so that nothing jumps.
    if (turn < LAST) for (const list of [aside, twist]) for (const b of [...IONS, ...NAMES]) { const was = list.map((x) => x[b].clone()); for (let m = 1; m < MOMENTS - 1; m++) if (!ends(m)) list[m][b].copy(was[m]).multiplyScalar(2).add(was[m - 1]).add(was[m + 1]).multiplyScalar(0.25); }
  }
  return all.map(({ ions, waters }, m) => ({ ions: Object.fromEntries(IONS.map((b) => [b, ions[b].add(aside[m][b])])), waters: Object.fromEntries(Object.keys(waters).map((w) => [w, at(m, w)])) }));
}

// ---- what they look like
const ball = (r) => { const g = new THREE.IcosahedronGeometry(r, r > 1 ? 7 : r > 0.6 ? 6 : 5); for (const a of ['uv', 'normal']) g.deleteAttribute(a); return mergeVertices(g, 1e-4); };
/** + or − as bars that lie on a ball of size r, on the side that one looks at. */
function mark(plus, r) {
  const half = plus ? 0.56 : 0.44, thick = plus ? 0.125 : 0.085, bar = (up) => { const at = range(13, (i) => { const x = r * half * (i / 6 - 1), z = sqrt(r * r - x * x); return up ? V(0, x, z) : V(x, 0, z); }), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 12, r * thick, 8, false); return mergeGeometries([g, ...[at[0], at.at(-1)].map((p) => new THREE.SphereGeometry(r * thick, 8, 6).translate(p.x, p.y, p.z))]); };
  const g = mergeGeometries(plus ? [bar(false), bar(true)] : [bar(false)]), p = g.attributes.position; for (let i = 0; i < p.count; i++) world(V(p.getX(i), p.getY(i), p.getZ(i))).toArray(p.array, 3 * i); g.computeVertexNormals(); return g;
}

export function make() {
  const model = new THREE.Group(), all = film(), looks = { rough: 0.42, coat: 0.35 };
  const paints = { na: paint(C.violet, looks), cl: paint(C.green, looks), O: paint('#e4604f', looks), H: paint('#fbfbf9', looks) }, dark = paint('#16203a', { rough: 0.7, coat: 0 });
  const shapes = { na: ball(NA * SCALE), cl: ball(CL * SCALE), O: ball(O * SCALE), H: ball(H * SCALE) }, marks = { na: mark(true, NA), cl: mark(false, CL) };
  const put = (id, geo, mat, line = THIN) => { const m = solid(geo, mat, { line, crease: 3 }); m.userData.id = id; model.add(m); return m; };
  const ions = Object.fromEntries(IONS.map((id) => { const kind = id.slice(0, 2), b = put(id, shapes[kind], paints[kind]), s = put('flow', marks[kind], dark, null); s.castShadow = s.receiveShadow = false; return [id, { b, s }]; }));
  const waters = Object.fromEntries(NAMES.map((id) => [id, ['', 'h1', 'h2'].map((x) => put(`${LIKE[id] ?? id}${x}`, x ? shapes.H : shapes.O, x ? paints.H : paints.O))]));
  // The three sodiums that hold the ion at the corner: a ring round the sign of each, in the yellow that the page uses for what a step is about.
  const HOLD = ['na1', 'na2', 'na5'], hoop = new THREE.TorusGeometry(NA * 0.86 * SCALE, 0.12 * SCALE, 8, 40), gold = paint('#ffd23c', { rough: 0.5, coat: 0.2 });
  const rings = HOLD.map((id) => { const m = put('flow', hoop, gold); m.rotation.order = 'YXZ'; m.rotation.set(-PITCH, YAW, 0); m.castShadow = m.receiveShadow = false; return { id, m }; });
  // The ions at the back get their sign as soon as nothing stands before them.
  const signed = { na5: 1.5, cl7: 1.6, cl6: 3.4 }, sign = (id, t) => CELL[id][2] === 0 || (t >= (signed[id] ?? 4.35) && t <= 5.75);
  const now = (t) => { const m = clamp(t, 0, 6) * FINE, a = min(MOMENTS - 1, floor(m)), b = min(MOMENTS - 1, a + 1); return [all[a], all[b], m - a]; };
  const ion = (id, t) => { const [a, b, s] = now(t); return a.ions[id].clone().lerp(b.ions[id], s); };
  const water = (id, t) => { const [a, b, s] = now(t), x = a.waters[id] ?? b.waters[id], y = b.waters[id] ?? x; if (!x) return ballsOf({ o: WAITS[id], q: Q() }); const p = ballsOf(x), q = ballsOf(y); return p.map((v, i) => v.lerp(q[i], s)); };
  const there = (id, t) => !(COMES[id] >= t - 0.02) && t < 5.8;
  const lowest = min(...all.flatMap(({ ions: i }) => IONS.map((id) => world(i[id]).y - sizeOf(id) * SCALE)), ...all.flatMap(({ waters: w }) => Object.values(w).flatMap((x) => ballsOf(x).map((p, i) => world(p).y - (i ? H : O) * SCALE))));
  const on = (p, r, x, y) => world(p.clone().add(V(x, y, sqrt(1 - x * x - y * y)).multiplyScalar(r))); // a place on a ball, as seen from the front
  return {
    model, steps: 6, floor: lowest - 0.12, view: { yaw: YAW, pitch: PITCH, dist: 28, look: world(V(0, 0.4, 0)), reach: 8 },
    times: [3400, 3200, 4000, 4400, 5400, 4800],
    lit: Object.fromEntries([...IONS.map((id) => [id, 0.06]), ...NAMES.flatMap((id) => [[id, 0.06], [`${id}h1`, 0.12], [`${id}h2`, 0.12]])]),
    simplified: 'Hugely enlarged. This is a tiny crystal of only 18 ions. Most of the water is left out. In real salt water every ion has a whole coat. The two coats here are open in front so that you can see the ion. Real salt already grows back while the water dries up. The colours are only there to tell them apart.',
    pose(t) {
      for (const id of IONS) { const p = world(ion(id, t)); ions[id].b.position.copy(p); ions[id].s.position.copy(p); ions[id].s.visible = sign(id, t); }
      for (const { id, m } of rings) { m.position.copy(world(ion(id, t).add(V(0, 0, NA * 0.52)))); m.visible = t >= 1.2 && t <= 2.3; }
      for (const id of NAMES) { const at = water(id, t); waters[id].forEach((m, i) => { m.position.copy(world(at[i])); m.visible = there(id, t); }); }
    },
    names(t) {
      // At the fourth step the sodium's name stands to the right of its coat, and at the fifth the names keep off all ions, so that one can count them.
      const out = step(2.2, 3, t) * (1 - step(5, 5.7, t)), gone = step(3.3, 4, t) * (1 - step(4.3, 5, t)), apart = step(4.3, 5, t) * (1 - step(5, 5.7, t)), beside = (a, b, c) => ({ dx: a[0] + (b[0] - a[0]) * gone + (c[0] - a[0]) * apart, dy: a[1] + (b[1] - a[1]) * gone + (c[1] - a[1]) * apart });
      const [o, h] = water('w1', min(t, 5)), side = h.clone().sub(o).setZ(0.2); // the hydrogen's dot lies on the side away from its oxygen
      return [
        { id: 'na1', at: on(ion('na1', t), NA, -0.62 + 1.24 * gone, 0.42), ...beside([-175, -55], [190, 10], [130, -150]), near: 11 },
        { id: 'cl1', at: on(ion('cl1', t), CL, 0.6, -0.3), ...beside([170, 20], [170, 20], [170, 38]), near: 13 },
        { id: 'w3', at: on(water('w3', min(t, 5))[0], O, -0.2, 0.2), ...beside([-150, -62], [-140, -50], [-60, -105]), near: 10 },
        { id: 'w1h1', at: on(h, H, (0.5 * side.x) / side.length(), (0.5 * side.y) / side.length()), ...beside([150 * out, -105 + 55 * out], [150 * out, -105 + 55 * out], [150, -8]), near: 10 },
      ];
    },
  };
}
