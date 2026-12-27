// Eight water molecules: close together as liquid, in an open six-sided net as ice, close again, and flying off as steam.
// Its moments are the steps of the picture: 0 liquid, 1 frozen, 2 the four neighbours of one molecule, 3 the charges, 4 one hydrogen bond,
// 5 melted, 6 boiled. Places are in ångström and as one sees them from the front: x right, y up, z to the eye.
// Each molecule moves as one stiff piece. A ball and its letter only slide, and a stick has one mesh for each step it moves in, so that
// no part goes in more than six ways.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THREE, V, paint, solid } from './kit/kit.js';
import { step, clamp } from './kit/field.js';
import { THIN } from './kit/parts.js';
const { PI, sin, cos, max, sqrt } = Math;
const TAU = 2 * PI, range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));

// ---- the measures of water, in ångström and radians
export const OH = 0.957, HOH = (104.5 * PI) / 180;
export const SCALE = 1.5; // units of the model to one ångström
const RO = 0.62, RH = 0.47, STICK = 0.15, DOT = 0.15; // how thick things are, in units
const YAW = 0.2, PITCH = 0.14, DIST = 29.5; // from where one looks
const NS = range(8, (i) => i + 1);
/** Which hydrogen of which molecule holds on to which oxygen: [molecule, 1 for a or 2 for b, the other molecule]. */
export const BONDS = [[1, 1, 4], [1, 2, 5], [2, 1, 1], [3, 1, 1], [6, 1, 2], [7, 1, 6], [7, 2, 8], [8, 1, 3]];

// ---- where the oxygen of each molecule is, and how the molecule is turned (a quaternion). At 0 it lies flat, its hydrogens above it.
// Ice is a true piece of the net of common ice: every oxygen 2.76 from the next, the four round one at the corners of a tetrahedron. Its ring is
// 1 2 6 7 8 3, and 4 and 5 are the two other neighbours of 1. It is turned so that from the front none hides another.
// Liquid was found by moving and turning them at random until they lay as close as water's molecules can, the six bonds of step 5 kept.
export const LIQUID = {
  1: [[1.3294, 0.9049, -0.1942], [0.4539, -0.3515, -0.5045, 0.6448]],
  2: [[-0.3888, 1.2977, -2.394], [-0.0105, -0.3369, -0.3296, 0.8819]],
  3: [[0.5932, -1.5787, -1.6137], [-0.0585, -0.2729, 0.2368, 0.9306]],
  4: [[1.6751, -1.2605, 1.4989], [0.9736, 0.0868, -0.173, 0.1213]],
  5: [[-0.5688, 0.1605, 3.1707], [0.9404, -0.1185, -0.0447, 0.3155]],
  6: [[-1.7337, 1.2387, 0.4497], [0.2482, 0.1745, 0.2113, 0.9291]],
  7: [[-2.6569, -0.6298, -1.3878], [0.603, 0.6623, 0.3263, 0.3023]],
  8: [[-1.1719, -2.0765, 0.4704], [0.1056, 0.3464, -0.3414, 0.8673]],
};
export const ICE = {
  1: [[1.2727, 0.486, -0.4158], [0.3582, 0.3687, -0.4259, 0.7446]],
  2: [[-0.7084, 1.7892, -1.828], [-0.042, -0.2668, -0.5714, 0.775]],
  3: [[0.391, -2.0304, 0.297], [0.5372, 0.799, -0.0536, 0.2647]],
  4: [[3.5277, 0.2586, -1.9909], [-0.0478, -0.2658, -0.5544, 0.7872]],
  5: [[1.8806, 1.9264, 1.8587], [0.1726, 0.9848, 0.0101, -0.0166]],
  6: [[-2.9633, 2.0165, -0.2529], [-0.5626, 0.101, -0.1489, 0.8069]],
  7: [[-3.8451, -0.4998, 0.4599], [0.5544, 0.7872, -0.0478, 0.2658]],
  8: [[-1.864, -1.8031, 1.8721], [0.9128, 0.2754, -0.293, -0.0717]],
};
export const STEAM = {
  1: [[2.2294, 9.9049, -1.1942], [0.3088, -0.5048, 0.6708, 0.4471]],
  2: [[-0.3, 3, -3.4], [-0.0757, -0.1921, 0.5665, 0.7978]],
  3: [[-0.1068, 8.8213, -0.6137], [-0.6046, 0.611, 0.391, 0.3291]],
  4: [[2.9, -1.5, -1.2], [0.7019, -0.676, 0.0557, -0.2175]],
  5: [[3, 2.3, 1], [0.7536, 0.6039, 0.2168, -0.1427]],
  6: [[-3.1, 2.7, 0.6], [-0.0618, 0.0071, -0.9112, -0.4073]],
  7: [[-3, -1.3, -1.6], [0.0517, 0.196, 0.4798, 0.8536]],
  8: [[0.3, -2.6, 1.8], [-0.2433, -0.9334, 0.1174, -0.2363]],
};
// ---- how each goes there: from when to when in the step, and how far beside the straight way, so that they don't run into each other
const FREEZE = {
  1: [0.2, 0.68, -0.23, 0.32, -0.05],
  2: [0.26, 0.74, -0.09, 0.11, -0.14],
  3: [0.44, 0.92, -0.09, -0.2, -0.02],
  4: [0.12, 0.6, 0.66, -0.32, 0.23],
  5: [0.15, 0.63, -0.03, 0.01, 0.01],
  6: [0.32, 0.8, 0, 0.08, 0.05],
  7: [0.36, 0.84, -0.1, -0.11, -0.02],
  8: [0.4, 0.88, 0, -0.01, 0.01],
};
const MELT = {
  1: [0.32, 0.85, -0.32, 0.09, -0.11],
  2: [0.34, 0.88, -0.13, 0.22, -0.17],
  3: [0.36, 0.9, -0.02, -0.09, -0.01],
  4: [0.3, 0.85, 0.59, -0.19, 0.14],
  5: [0.3, 0.8, -0.01, -0.02, 0.02],
  6: [0.38, 0.94, 0.02, 0.01, 0],
  7: [0.4, 0.96, -0.06, -0.23, 0.01],
  8: [0.42, 0.97, 0.01, 0, -0.03],
};
const BOIL = {
  1: [0.12, 0.5, -0.01, -0.03, -0.03],
  2: [0.38, 0.82, -0.24, 0.08, -0.46],
  3: [0.42, 0.86, 0.14, -0.09, 0.41],
  4: [0.32, 0.78, 0.03, 0, 0.01],
  5: [0.28, 0.72, 0, -0.01, -0.03],
  6: [0.44, 0.88, 0, -0.01, -0.01],
  7: [0.5, 0.94, -0.01, 0, -0.03],
  8: [0.55, 0.97, -0.03, -0.03, 0.02],
};

const ARMS = [1, -1].map((s) => V(s * sin(HOH / 2), cos(HOH / 2), 0));
const read = (o) => Object.fromEntries(NS.map((n) => [n, { p: V(...o[n][0]), q: new THREE.Quaternion(...o[n][1]) }]));
const [L, I, S] = [LIQUID, ICE, STEAM].map(read);
/** One molecule on its way: its oxygen p and its turn q. */
function on(A, B, ways, n, u) {
  const [from, to, ...side] = ways[n], s = step(from, to, u);
  return { p: A[n].p.clone().lerp(B[n].p, s).addScaledVector(V(...side), 4 * s * (1 - s)), q: A[n].q.clone().slerp(B[n].q, s) };
}
const shake = (n, u, k) => V(sin(TAU * 3 * u + n), sin(TAU * 4 * u + 2.1 * n), sin(TAU * 3 * u + 4 + 1.7 * n)).multiplyScalar(k);
/** Molecule n at the moment t. */
export function molecule(n, t) {
  if (t < 1) { const m = on(L, I, FREEZE, n, t); m.p.add(shake(n, t, 0.09 * step(0, 0.06, t) * (1 - step(0.1, 0.45, t)))); return m; }
  if (t <= 4) {
    const m = { p: I[n].p.clone(), q: I[n].q.clone() };
    if (n === 4 && t > 3) m.p.add(I[1].p.clone().sub(I[4].p).normalize().multiplyScalar(0.2 * sin(PI * clamp((t - 3.1) / 0.8) * 2) ** 2)); // the pull, twice
    return m;
  }
  if (t <= 5) { const u = t - 4, m = on(I, L, MELT, n, u); m.p.add(shake(n, u, 0.09 * step(0.04, 0.25, u) * (1 - step(0.6, 0.98, u)))); return m; }
  const u = t - 5, m = on(L, S, BOIL, n, u); m.p.add(shake(n, u, 0.09 * step(0, 0.1, u) * (1 - step(0.15, 0.45, u)))); return m;
}
/** The three atoms of a molecule: oxygen, hydrogen a, hydrogen b. */
export const atoms = (n, t) => { const { p, q } = molecule(n, t); return [p, ...ARMS.map((a) => a.clone().applyQuaternion(q).multiplyScalar(OH).add(p))]; };

// ---- from what one sees to the model
const FACE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PITCH, YAW, 0, 'YXZ'));
const world = (v) => v.clone().multiplyScalar(SCALE).applyQuaternion(FACE);
const EYE = V(0, 0, DIST).applyQuaternion(FACE);

// ---- letters made of round strokes, laid on the front of a ball
const arc = (x, y, rx, ry, a, b, n = 24) => range(n + 1, (i) => { const w = a + ((b - a) * i) / n; return V(x + rx * cos(w), y + ry * sin(w), 0); });
const curve = (list) => new THREE.CatmullRomCurve3(list.map(([x, y]) => V(x, y, 0)), false, 'centripetal').getPoints(30);
const bar = (x0, y0, x1, y1) => range(9, (i) => V(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8, 0));
const DELTA = curve([[0.03, 0.42], [-0.13, 0.5], [-0.28, 0.44], [-0.31, 0.29], [-0.15, 0.12], [0.02, -0.06], [0.07, -0.26], [-0.04, -0.44], [-0.21, -0.5], [-0.39, -0.42], [-0.48, -0.23], [-0.42, -0.03], [-0.27, 0.08], [-0.11, 0.07]]);
const LETTERS = {
  O: [arc(0, 0, 0.38, 0.45, 0, TAU, 36)],
  H: [bar(-0.29, -0.45, -0.29, 0.45), bar(0.29, -0.45, 0.29, 0.45), bar(-0.29, 0, 0.29, 0)],
  'δ−': [DELTA, bar(0.17, 0.27, 0.53, 0.27)],
  'δ+': [DELTA, bar(0.17, 0.27, 0.53, 0.27), bar(0.35, 0.09, 0.35, 0.45)],
};
const known = new Map();
function letter(text, h, r) {
  const key = `${text} ${h} ${r}`;
  if (!known.has(key)) {
    const w = 0.085, g = mergeGeometries(LETTERS[text].map((run) => {
      const ring = text === 'O', path = new THREE.CurvePath(); for (let i = 1; i < run.length; i++) path.add(new THREE.LineCurve3(run[i - 1], run[i]));
      const all = [new THREE.TubeGeometry(path, run.length - 1, w, 6, false)]; if (!ring) for (const p of [run[0], run.at(-1)]) { const e = new THREE.SphereGeometry(w, 6, 4); e.translate(p.x, p.y, 0); all.push(e); }
      return mergeGeometries(all);
    }));
    g.scale(h, h, h * 0.5); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + sqrt(max(0, r * r - p.getX(i) ** 2 - p.getY(i) ** 2)));
    known.set(key, g);
  }
  return known.get(key);
}
/** A stick along y from the ball at 0 to the one at far, wider where it meets them. */
function stick(far) {
  const [a, b] = [RO - 0.07, far - RH + 0.06], n = 14;
  return new THREE.LatheGeometry(range(n + 1, (i) => { const u = (2 * i) / n - 1; return new THREE.Vector2(STICK + 0.07 * u ** 6, a + ((b - a) * i) / n); }), 20);
}

export function make() {
  const model = new THREE.Group(), put = (id, o) => { o.userData.id = id; model.add(o); return o; };
  const red = paint('#d9604a', { rough: 0.42, coat: 0.45 }), white = paint('#f6f7fa', { rough: 0.42, coat: 0.45 }), grey = paint('#8f9bb0', { rough: 0.45, coat: 0.3 }), blue = paint('#4a78dc', { rough: 0.45, coat: 0.3 }), dark = paint('#141d33', { rough: 0.8, coat: 0 });
  const moves = []; // each: a function of t and of where the atoms are then, in the model
  const balls = [new THREE.SphereGeometry(RO, 36, 24), new THREE.SphereGeometry(RH, 32, 20)];
  const up = V(0, 1, 0), rod = stick(OH * SCALE);

  // ---- the balls and their letters. A letter looks to where one stands, each from its own place. It is of no part (flow), so that it stays dark
  // when its ball lights up
  for (const n of NS) for (const i of [0, 1, 2]) {
    const id = i ? `hydrogen${n}${' ab'[i]}` : `oxygen${n}`, r = i ? RH : RO, gone = n === 1 || n === 3 ? 5.97 : 9;
    const b = put(id, solid(balls[i ? 1 : 0], i ? white : red, { line: THIN, crease: 3 })); moves.push((t, at) => { b.position.copy(at[n][i]); b.visible = t < gone; });
    const middle = (...ts) => ts.reduce((s, t) => s.add(world(atoms(n, t)[i])), V(0, 0, 0)).multiplyScalar(1 / ts.length);
    for (const [text, from, to, where] of [[i ? 'H' : 'O', -1, 2.5, middle(0, 1)], [i ? 'δ+' : 'δ−', 2.5, 4.08, middle(2)], [i ? 'H' : 'O', 4.08, gone, n === 1 || n === 3 ? middle(5) : middle(5, 6)]]) {
      const m = put('flow', new THREE.Mesh(letter(text, text.length > 1 ? (i ? 0.62 : 0.78) : i ? 0.5 : 0.62, r), dark)); m.castShadow = m.receiveShadow = false;
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(EYE, where, up));
      moves.push((t, at) => { m.position.copy(at[n][i]); m.visible = t >= from && t < to; });
    }
  }
  // ---- the sticks
  for (const n of NS) for (const i of [1, 2]) for (const [from, to] of [[0, 1], [1, 4], [4, 5], [5, 6]]) {
    const m = put(`covalent${n}${' ab'[i]}`, solid(rod, grey, { line: THIN, crease: 0.9 })), lean = new THREE.Quaternion().setFromUnitVectors(up, ARMS[i - 1]);
    moves.push((t) => { const { p, q } = molecule(n, clamp(t, from, to - (to < 6 ? 1e-6 : 0))); m.position.copy(world(p)); m.quaternion.copy(FACE).multiply(q).multiply(lean); m.visible = (t >= from || !from) && (t < to || to === 6) && !((n === 1 || n === 3) && t >= 5.97); });
  }
  // ---- the dots of the hydrogen bonds: three on the way from a hydrogen to the next oxygen. In ice they stand still and swell when a step counts
  // them, afterwards they go along until they let go
  const WAY = 2.71, [first, last] = [RH + 0.33, WAY - RO - 0.33], share = [first, (first + last) / 2, last].map((d) => d / WAY);
  const dot = new THREE.SphereGeometry(DOT, 16, 12), four = [[1, 2], [1, 1], [3, 1], [2, 1]]; // the bonds of molecule 1, in the order they are counted
  const starts = { '1 1': 0.7, '1 2': 0.7, '2 1': 0.75, '6 1': 0.8, '7 1': 0.84, '7 2': 0.88, '8 1': 0.92, '3 1': 0.92 };
  const ends = { '1 2': 4.55, '6 1': 4.65, '1 1': 5.18, '2 1': 5.24, '3 1': 5.18, '7 1': 5.63, '7 2': 5.65, '8 1': 5.53 }; // when it is stretched by a third
  const between = (at, [n, h, m], k) => at[n][h].clone().lerp(at[m][0], share[k]);
  for (const bond of BONDS) {
    const [n, h] = bond, key = `${n} ${h}`, id = `hbond${n}${' ab'[h]}`, turn = four.findIndex(([a, b]) => a === n && b === h);
    for (const moving of [false, true]) for (const k of [0, 1, 2]) {
      const m = put(id, solid(dot, blue, { line: THIN, crease: 3 })), begin = starts[key] + 0.02 * k, end = ends[key];
      moves.push((t, at) => {
        if (moving) { const u = clamp(t, 4, end); m.position.copy(between(u === t ? at : placesAt(u), bond, k)); m.scale.setScalar(t > end + 0.06 ? 1 : max(0.05, 1 - step(end - 0.12, end, t))); m.visible = t >= 4 && t < end; return; }
        const pulse = (a, b) => step(a, (a + b) / 2, t) * (1 - step((a + b) / 2, b, t));
        const counted = turn < 0 ? 0 : 0.45 * pulse(1.08 + 0.2 * turn, 1.38 + 0.2 * turn) + 0.18 * step(1.2 + 0.2 * turn, 1.4 + 0.2 * turn, t) * (1 - step(2, 2.2, t));
        const run = key === '1 1' ? 0.18 * step(3, 3.2, t) * (1 - step(3.97, 4, t)) + 0.4 * (pulse(3.1 + 0.08 * k, 3.4 + 0.08 * k) + pulse(3.5 + 0.08 * k, 3.8 + 0.08 * k)) : 0;
        m.position.copy(between(key === '1 1' && t > 3 && t < 4 ? at : ICEAT, bond, k)); m.scale.setScalar((t < begin - 0.06 ? 1 : max(0.05, step(begin - 0.01, begin + 0.06, t))) + counted + run); m.visible = t >= begin && t < 4;
      });
    }
  }
  const placesAt = (t) => Object.fromEntries(NS.map((n) => [n, atoms(n, t).map(world)])), ICEAT = placesAt(1);

  const seen = (v) => v.applyQuaternion(FACE); // a little way in the picture: right, up, to the eye
  return {
    model, steps: 6, floor: -7.2, view: { yaw: YAW, pitch: PITCH, dist: DIST, look: V(0, 0, 0), reach: 8 },
    times: [6000, 4800, 1800, 3600, 5600, 5600],
    lit: { ...Object.fromEntries(NS.flatMap((n) => [[`oxygen${n}`, 0.1], [`hydrogen${n}a`, 0.12], [`hydrogen${n}b`, 0.12], [`covalent${n}a`, 0.9], [`covalent${n}b`, 0.9]])), ...Object.fromEntries(BONDS.map(([n, h]) => [`hbond${n}${' ab'[h]}`, 0.9])) },
    simplified: 'Real atoms are soft clouds that touch. Here the balls are drawn smaller, so that one sees the bonds. Sticks and dots only stand for bonds. The first page leaves out the dots. These eight spread out more than real water does when it freezes. Ice takes up just a tenth more room than water. Steam is much thinner than here.',
    pose(t) { const at = placesAt(t); for (const m of moves) m(t, at); },
    names(t) {
      const net = t >= 0.8 && t < 4.3, now = (ice, other) => (net ? ice : other), at = placesAt(t), half = at[7][0].clone().lerp(at[7][1], 0.53);
      return [
        { id: 'hbond1a', at: between(at, BONDS[0], 1).add(seen(V(0, 0, DOT))), dx: now(32, 150), dy: now(130, 30), near: 13 },
        { id: 'hydrogen4a', at: at[4][1].clone().add(seen(V(0.26, -0.2, 0.32))), dx: 130, dy: now(100, t > 5.5 ? -70 : 90), near: 13 },
        { id: 'oxygen7', at: at[7][0].clone().add(seen(t > 5.5 ? V(0.12, -0.45, 0.4) : V(-0.42, -0.2, 0.4))), dx: t > 5.5 ? -40 : -130, dy: t > 5.5 ? 100 : 40, near: 13 },
        { id: 'covalent7a', at: half.add(seen(V(0, 0, STICK))), dx: -130, dy: now(-120, -60), near: 13 },
      ];
    },
  };
}
