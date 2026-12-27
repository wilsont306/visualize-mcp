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
const YAW = 0.4, PITCH = 0.25, SCALE = 0.66; // SCALE: units to an ångström
const NA = 1.02, CL = 1.81, O = 1.25, H = 0.85, BOND = 1, HALF = (104.5 / 2) * (PI / 180), SIDE = NA + CL;
const RIGHT = V(cos(YAW), 0, -sin(YAW)), OUT = V(sin(YAW) * cos(PITCH), sin(PITCH), cos(YAW) * cos(PITCH)), UP = OUT.clone().cross(RIGHT);
const world = (p) => V(0, 0, 0).addScaledVector(RIGHT, p.x).addScaledVector(UP, p.y).addScaledVector(OUT, p.z).multiplyScalar(SCALE);
const seenAt = (x, y, z) => { const p = V(x, y, z); return V(p.dot(RIGHT), p.dot(UP), p.dot(OUT)); };
const HOME = V(-4.9, -1.6, -1); // the middle of the crystal
const HS = [1, -1].map((s) => V(s * sin(HALF), cos(HALF), 0).multiplyScalar(BOND)); // from the oxygen to its two hydrogens, before it is turned

// Which place in the crystal each ion has: from the left, from below, and in which layer from the front.
const CELL = { na1: [1, 2, 0], cl1: [2, 2, 0], na2: [2, 1, 0], cl2: [0, 2, 0], cl3: [1, 1, 0], na3: [0, 1, 0], cl4: [2, 0, 0], na4: [1, 0, 0], cl5: [0, 0, 0], na5: [2, 2, 1], cl6: [1, 2, 1], na6: [0, 2, 1], cl7: [2, 1, 1], na7: [1, 1, 1], cl8: [0, 1, 1], na8: [2, 0, 1], cl9: [1, 0, 1], na9: [0, 0, 1] };
const IONS = Object.keys(CELL), isNa = (id) => id[0] === 'n', sizeOf = (id) => (isNa(id) ? NA : CL);
const inCrystal = (id) => { const [i, j, k] = CELL[id]; return seenAt((i - 1) * SIDE, (j - 1) * SIDE, (0.5 - k) * SIDE).add(HOME); };

// Where each water stands as a step ends: its oxygen, and how it is turned. Found by letting the balls pull and push each other as + and − do,
// until every sodium has an oxygen as its nearest atom of water and every chloride a hydrogen, and no ball lies in another.
// <places>
const WATERS = {
  w1: { 0: [-0.78, 4.02, 5.47, -0.638, 0.768, -0.027, -0.045], 1: [-1.48, 3.08, 3.9, -0.998, 0.027, -0.052, -0.01], 2: [2.09, 3.45, 4.36, -0.924, 0.369, -0.046, 0.083], 3: [8.08, -0.76, -1.13, -0.913, 0.389, 0.035, -0.116], 4: [8.14, -0.81, -1.14, -0.975, 0.191, 0.039, -0.109], 5: [9.83, -2.36, 0.39, -0.958, 0.27, 0.094, 0.014] },
  w2: { 0: [7.61, -3.65, 0.48, -0.135, 0.681, 0.38, 0.611], 1: [7.61, -3.65, 0.48, 0.003, 0.005, 0.875, 0.483], 2: [1.95, -0.78, 2.01, 0.066, 0.022, 0.277, 0.958], 3: [9.16, -4.25, -1.17, 0.099, 0.078, 0.693, 0.71], 4: [9.16, -4.22, -1.19, 0.099, 0.079, 0.698, 0.705], 5: [10.58, -7.15, -3.14, -0.183, -0.005, -0.358, -0.916] },
  w3: { 0: [-5.6, 4.73, 1.2, 0.051, 0.104, 0.864, 0.49], 1: [-5.7, 3.27, 0.87, -0.009, -0.024, 0.311, 0.95], 2: [-5.71, 3.27, 0.88, -0.037, -0.034, 0.314, 0.948], 3: [-5.64, 3.26, 0.92, -0.036, -0.035, 0.308, 0.95], 4: [2.94, 5.99, 0.45, -0.011, -0.001, 0.401, 0.916], 5: [2.5, 6.75, -1.63, 0.026, 0.039, 0.813, 0.58] },
  w4: { 0: [-10.64, -0.99, -2.69, 0.269, -0.446, -0.577, 0.629], 1: [-9.98, -1.24, -1.96, -0.698, 0.715, 0.036, -0.013], 2: [-9.98, -1.24, -1.96, -0.698, 0.715, 0.036, -0.013], 3: [-9.99, -1.24, -1.96, -0.699, 0.714, 0.036, -0.012], 4: [-9.99, -1.36, -2, -0.698, 0.714, 0.049, -0.019], 5: [-4.48, -3.07, -0.29, 0.991, -0.127, 0.033, 0.02] },
  w5: { 0: [-9.85, -5.15, 1.7, -0.009, -0.232, -0.478, 0.847], 1: [-10.24, -4.8, 0.82, -0.146, 0.064, -0.659, 0.735], 2: [-10.24, -4.8, 0.83, -0.146, 0.064, -0.659, 0.735], 3: [-10.24, -4.8, 0.82, -0.146, 0.064, -0.659, 0.735], 4: [-10.24, -4.8, 0.82, -0.146, 0.064, -0.659, 0.735], 5: [-9.8, -6.57, -1.57, -0.022, 0.007, 0.999, -0.048] },
  w6: { 0: [-0.5, -6.12, 4.71, -0.758, 0.179, 0.129, 0.614], 1: [-0.94, -6.17, 3.29, -0.312, -0.154, 0.388, 0.853], 2: [-0.93, -6.16, 3.28, -0.306, -0.163, 0.386, 0.855], 3: [-0.98, -6.19, 3.32, -0.326, -0.149, 0.384, 0.851], 4: [-0.98, -6.19, 3.31, -0.326, -0.148, 0.384, 0.851], 5: [4.08, -1.89, -0.82, 0.007, -0.011, 0.445, -0.895] },
  w7: { 0: [3.38, 6.19, 0.97, -0.005, 0.019, 0.649, -0.76], 1: [3.38, 6.19, 0.97, 0.001, 0.012, 0.998, -0.063], 2: [-1.97, 3.99, 1.1, 0.094, -0.081, -0.522, 0.844], 3: [4.52, -0.73, -0.96, -0.006, 0.105, 0.987, -0.118], 4: [4.51, -0.55, -0.55, -0.008, 0.054, 0.989, -0.137], 5: [7.13, -2.57, -0.69, 0.07, -0.024, 0.701, -0.71] },
  w8: { 0: [8.6, 1.24, -1.03, -0.499, -0.632, 0.588, 0.078], 1: [8.6, 1.24, -1.03, 0, 0.003, 1, 0.009], 2: [9, -3.6, -1, 0, 0, 1, 0.004], 3: [6.3, -6.18, -1.16, 0.119, 0.023, 0.186, 0.975], 4: [6.26, -6.13, -1.22, 0.127, 0.011, 0.16, 0.979], 5: [7.14, -7.19, -2.8, 0.135, -0.203, -0.37, 0.896] },
  w9: { 0: [8.23, 5.6, -1.52, 0.454, -0.563, -0.649, 0.235], 1: [8.23, 5.6, -1.52, -0.86, 0.511, -0.001, -0.002], 2: [8.4, 6.4, -1.5, -0.868, 0.497, 0, 0], 3: [7.4, 6.24, -1.5, -0.831, 0.556, 0, 0.001], 4: [-3.11, 6.87, -1.29, -0.95, 0.313, 0.014, 0.012], 5: [-4.27, 7.36, -0.5, -0.833, 0.549, 0.005, 0.064] },
  w10: { 4: [6.22, 6.22, 0.39, -0.016, 0.005, -0.352, 0.936], 5: [7.19, 7.27, -1.47, 0.069, -0.055, -0.752, 0.653] },
  w11: { 4: [6.26, 2.8, 0.41, -0.007, 0.014, -0.924, 0.382], 5: [6.43, 4.71, -1.88, 0.05, -0.131, -0.944, 0.297] },
  w12: { 4: [3.62, 2.46, 0.36, -0.987, 0.16, 0.001, 0.019], 5: [3.72, 4.29, -1.59, -0.969, 0.194, 0.059, -0.14] },
  w13: { 4: [4.69, 4.65, -1.7, -0.709, -0.084, 0.108, 0.692], 5: [4.87, 7.9, -2.77, -0.435, -0.108, -0.077, 0.89] },
  x1: { 3: [3.6, -4.17, -1.19, 0.098, -0.053, -0.397, 0.911], 4: [3.59, -3.96, -1.24, 0.096, -0.073, -0.454, 0.883], 5: [5.59, -4.82, -0.79, -0.013, -0.029, -0.915, 0.403] },
  x2: { 3: [6.67, -2.71, -2.75, 0.502, 0.47, 0.638, 0.345], 4: [6.59, -2.6, -2.74, 0.405, 0.528, 0.705, 0.245], 5: [9.22, -5.01, -3.72, 0.764, 0.119, 0.337, 0.538] },
  x3: { 0: [1.46, -2.95, 1.86, 0.72, -0.37, 0.136, 0.571], 1: [-0.24, -2.83, 1.39, 0.831, 0.557, 0.002, 0], 2: [-0.26, -2.84, 1.37, 0.822, 0.57, 0.007, 0.022], 3: [-0.22, -2.81, 1.4, 0.85, 0.523, 0.006, -0.059], 4: [-0.22, -2.8, 1.4, 0.851, 0.522, 0.007, -0.059], 5: [1.89, 0.28, -0.48, 0.06, 0.997, 0.046, -0.004] },
  x4: { 0: [-9.97, 5.64, -0.67, 0.57, 0.247, -0.578, -0.53], 1: [-9.54, 4.19, -0.83, -0.005, -0.094, -0.995, 0.02], 2: [-9.54, 4.19, -0.83, -0.005, -0.094, -0.995, 0.019], 3: [-9.51, 4.23, -0.44, -0.009, -0.074, -0.996, 0.046], 4: [-9.55, 4.19, -0.53, 0, -0.102, -0.992, 0.069], 5: [-1.12, 2.13, -4.26, -0.176, -0.16, -0.743, -0.626] },
  x5: { 0: [3.05, 0.3, -1.62, -0.314, 0.568, -0.738, -0.184], 1: [1.4, -0.25, -1.4, -0.044, -0.001, 0.892, 0.45], 2: [1.43, -0.15, -1.52, -0.064, -0.023, 0.93, 0.362], 3: [1.36, -0.25, -0.89, -0.011, -0.04, 0.971, -0.234], 4: [1.36, -0.21, -0.81, -0.002, -0.046, 0.974, -0.221], 5: [10.35, 3.22, -2.93, -0.066, -0.014, -0.264, -0.962] },
  x6: { 0: [-6.57, 5.8, -3.71, -0.668, 0.135, 0.484, 0.548], 1: [-6.74, 3.93, -3.31, 0.031, 0.035, -0.069, 0.997], 2: [-6.74, 3.94, -3.28, 0.029, 0.025, -0.07, 0.997], 3: [-6.77, 3.95, -3.25, 0.025, 0.028, -0.077, 0.996], 4: [-6.83, 3.86, -3.56, 0.046, 0.003, -0.119, 0.992], 5: [-8.86, 4.2, -1.64, 0.014, -0.041, -0.967, 0.249] },
  x7: { 0: [-6.04, -6.98, 1.18, -0.365, 0.76, 0.095, 0.53], 1: [-5.77, -6.72, 0.49, -0.893, -0.035, -0.066, 0.443], 2: [-5.75, -6.72, 0.5, -0.892, -0.039, -0.067, 0.446], 3: [-5.78, -6.72, 0.48, -0.894, -0.032, -0.064, 0.441], 4: [-5.79, -6.72, 0.48, -0.895, -0.032, -0.064, 0.441], 5: [-0.67, -1.21, -0.28, -0.03, 0.014, -0.223, -0.974] },
  x8: { 0: [2.13, -4.95, -2.51, -0.588, -0.025, -0.807, 0.04], 1: [0.51, -4.56, -2.3, -0.006, -0.034, -0.702, 0.712], 2: [0.51, -4.56, -2.32, 0.002, -0.034, -0.703, 0.711], 3: [0.51, -4.6, -2.27, 0, -0.043, -0.695, 0.718], 4: [0.5, -4.62, -2.28, 0.001, -0.039, -0.694, 0.719], 5: [3.08, -6.33, -1.51, -0.042, -0.046, -0.998, -0.012] },
  x9: { 0: [-2.46, 0.05, -5.52, -0.233, 0.156, 0.713, 0.642], 1: [-3.27, -0.49, -4.11, -0.029, 0.152, -0.351, 0.923], 2: [-3.27, -0.48, -4.11, -0.033, 0.159, -0.369, 0.915], 3: [-3.29, -0.5, -4.13, -0.019, 0.15, -0.357, 0.922], 4: [-3.29, -0.57, -4.17, -0.009, 0.141, -0.358, 0.923], 5: [-2.09, 5.07, -0.87, 0.002, -0.159, -0.987, 0] },
  x10: { 0: [-0.44, 5.02, -1.3, 0.186, 0.517, 0.544, 0.634], 1: [-1.08, 3.35, -0.97, 0.001, -0.007, -0.034, 0.999], 2: [-1.08, 3.26, -1.23, 0.021, -0.03, -0.169, 0.985], 3: [-1.25, 3.43, -0.33, -0.047, -0.016, -0.081, 0.996], 4: [-1.35, 3.47, -0.55, -0.042, 0.002, 0.212, 0.976], 5: [8.42, 0.35, -0.96, 0.026, 0.02, -0.508, -0.861] },
  x11: { 0: [-9.1, -3.82, -7.38, 0.014, 0.076, -0.494, 0.866], 1: [-8.21, -3.72, -5.97, -0.192, 0.362, 0.236, 0.881], 2: [-8.21, -3.72, -5.97, -0.193, 0.363, 0.236, 0.881], 3: [-8.21, -3.72, -5.97, -0.194, 0.363, 0.236, 0.88], 4: [-8.21, -3.72, -5.97, -0.193, 0.363, 0.236, 0.881], 5: [-7.63, -4.51, -2.37, -0.65, -0.151, -0.587, 0.458] },
  x12: { 0: [-9.85, 1.53, -6.47, 0.278, -0.866, -0.394, -0.131], 1: [-8.94, 0.84, -5.37, 0.964, -0.265, 0.03, 0.017], 2: [-8.94, 0.84, -5.37, 0.964, -0.264, 0.03, 0.017], 3: [-8.95, 0.84, -5.36, 0.965, -0.26, 0.034, 0.01], 4: [-8.88, 0.82, -5.44, 0.967, -0.252, 0.034, 0.014], 5: [-9.71, -2.11, -1.37, -0.021, -1, -0.023, 0.001] },
  x13: { 0: [-2.08, -7.09, -6.66, -0.713, -0.013, 0.324, 0.622], 1: [-2.69, -5.87, -5.25, -0.038, -0.285, 0.577, 0.765], 2: [-2.69, -5.89, -5.23, -0.05, -0.315, 0.568, 0.759], 3: [-2.74, -5.89, -5.25, -0.069, -0.371, 0.545, 0.749], 4: [-2.76, -5.92, -5.25, -0.078, -0.39, 0.546, 0.737], 5: [1.18, -3.87, -1.59, -0.618, -0.211, 0.664, 0.365] },
};
const LOOSE = { cl1: { 2: [-0.34, 1.55, 2.93], 3: [6.4, -3.2, 0.6], 4: [6.4, -3.2, 0.6] }, na1: { 4: [4.7, 4.5, 0.6] } };
const APART = { na1: [4.89, 6.36, -1.05], cl1: [9.05, -5.67, -0.36], na2: [1.84, -2.02, -0.3], cl2: [-5.22, 4.14, 0.65], cl3: [-1.65, 1.95, 0.26], na3: [-5.33, -0.94, 0.07], cl4: [5.38, 1.4, -0.12], na4: [-0.76, -3.51, -0.1], cl5: [-5.88, -6.02, 0.38], na5: [9.96, -0.09, 0.66], cl6: [1.03, 4.81, 0.66], na6: [-9.46, 6.02, -0.4], cl7: [9.09, 5.59, 0.76], na7: [-2.17, 7, 0.35], cl8: [-8.93, 0.95, -0.24], na8: [3.4, -4.17, -0.72], cl9: [0.92, -5.96, 1.02], na9: [-9.49, -4.38, -1] };
// </places>
const NAMES = Object.keys(WATERS);

// ---- the way from step to step
const CLOAK = { w1: 'cl1', w2: 'cl1', w7: 'cl1', w8: 'cl1', x1: 'cl1', x2: 'cl1', w3: 'na1', w10: 'na1', w11: 'na1', w12: 'na1', w13: 'na1' }; // whose coat a water is of
const TOGETHER = { ...CLOAK, x3: 'na2', x4: 'cl2', x5: 'cl7', x6: 'na6', x7: 'na4', x8: 'na8', x9: 'na7', x10: 'na5', x11: 'na9', x12: 'cl8', x13: 'cl9', w4: 'na3', w5: 'cl5', w6: 'cl4' }; // which ion it goes along with when all come loose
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
  const waters = Object.fromEntries(NAMES.map((id) => [id, [put(id, shapes.O, paints.O), put(`${id}h1`, shapes.H, paints.H), put(`${id}h2`, shapes.H, paints.H)]]));
  // The ions at the back get their sign as soon as nothing stands before them.
  const signed = { na5: 1.5, cl7: 1.6, cl6: 3.4 }, sign = (id, t) => CELL[id][2] === 0 || (t >= (signed[id] ?? 4.35) && t <= 5.75);
  const now = (t) => { const m = clamp(t, 0, 6) * FINE, a = min(MOMENTS - 1, floor(m)), b = min(MOMENTS - 1, a + 1); return [all[a], all[b], m - a]; };
  const ion = (id, t) => { const [a, b, s] = now(t); return a.ions[id].clone().lerp(b.ions[id], s); };
  const water = (id, t) => { const [a, b, s] = now(t), x = a.waters[id] ?? b.waters[id], y = b.waters[id] ?? x; if (!x) return ballsOf({ o: WAITS[id], q: Q() }); const p = ballsOf(x), q = ballsOf(y); return p.map((v, i) => v.lerp(q[i], s)); };
  const there = (id, t) => !(COMES[id] >= t - 0.02) && t < 5.8;
  const lowest = min(...all.flatMap(({ ions: i }) => IONS.map((id) => world(i[id]).y - sizeOf(id) * SCALE)), ...all.flatMap(({ waters: w }) => Object.values(w).flatMap((x) => ballsOf(x).map((p, i) => world(p).y - (i ? H : O) * SCALE))));
  const on = (p, r, x, y) => world(p.clone().add(V(x, y, sqrt(1 - x * x - y * y)).multiplyScalar(r))); // a place on a ball, as seen from the front
  return {
    model, steps: 6, floor: lowest - 0.12, view: { yaw: YAW, pitch: PITCH, dist: 29, look: world(V(0, 0.4, 0)), reach: 8 },
    times: [3400, 3200, 4000, 4400, 5400, 4800],
    lit: Object.fromEntries([...IONS.map((id) => [id, 0.06]), ...NAMES.flatMap((id) => [[id, 0.06], [`${id}h1`, 0.12], [`${id}h2`, 0.12]])]),
    simplified: 'Hugely enlarged. This is a tiny crystal of only 18 ions. A real grain of salt has far more. Most of the water is left out, and its balls are drawn a little too small. Each coat is left open in front so that you can see the ion. Ions and water never really stand still. The colours are only there to tell them apart.',
    pose(t) {
      for (const id of IONS) { const p = world(ion(id, t)); ions[id].b.position.copy(p); ions[id].s.position.copy(p); ions[id].s.visible = sign(id, t); }
      for (const id of NAMES) { const at = water(id, t); waters[id].forEach((m, i) => { m.position.copy(world(at[i])); m.visible = there(id, t); }); }
    },
    names(t) {
      // At the fourth step the sodium's name stands to the right of its coat, and at the fifth the names keep off all ions, so that one can count them.
      const gone = step(3.3, 4, t) * (1 - step(4.3, 5, t)), apart = step(4.3, 5, t) * (1 - step(5, 5.7, t)), beside = (a, b, c) => ({ dx: a[0] + (b[0] - a[0]) * gone + (c[0] - a[0]) * apart, dy: a[1] + (b[1] - a[1]) * gone + (c[1] - a[1]) * apart });
      const [o, h] = water('w1', min(t, 5)), side = h.clone().sub(o).setZ(0.2); // the hydrogen's dot lies on the side away from its oxygen
      return [
        { id: 'na1', at: on(ion('na1', t), NA, -0.62 + 1.24 * gone, 0.42), ...beside([-150, -60], [190, 10], [40, -90]), near: 11 },
        { id: 'cl1', at: on(ion('cl1', t), CL, 0.6, -0.3), ...beside([170, 20], [170, 20], [170, 20]), near: 13 },
        { id: 'w3', at: on(water('w3', min(t, 5))[0], O, -0.2, 0.2), ...beside([-140, -50], [-140, -50], [-60, -80]), near: 10 },
        { id: 'w1h1', at: on(h, H, (0.5 * side.x) / side.length(), (0.5 * side.y) / side.length()), ...beside([150, -50], [150, -50], [150, 0]), near: 10 },
      ];
    },
  };
}
