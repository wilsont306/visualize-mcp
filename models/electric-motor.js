// A simple motor from the front, at its split ring. Two magnets with hollow poles, between them a coil of many turns on a flat iron core, a
// copper ring in two halves on the same shaft, two carbon brushes with springs, a battery with two cables. The front of the coil is cut off, so
// that one sees its two sides end on: a dot is current toward us, a cross is current away. x to the right, y up, z to us. N is at the left.
// Its moments are the steps of the picture: 0 level, 1 a little on, 2 upright, 3 over the top, 4 the sides have changed places,
// 5 the battery is turned round and the motor runs backward, 6 metal in the gaps of the ring, and the coil stops.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THREE, C, FINE, V, paint, solid, box, rod, arrow, along } from './kit/kit.js';
import { step, clamp } from './kit/field.js';
import { lines, chain, stroke, bent, THIN, HAIR } from './kit/parts.js';
import { thread, threads } from './kit/solids.js';
const { PI, sin, cos, asin, max, abs, hypot, sign, sqrt } = Math;
const TURN = PI / 180, TAU = 2 * PI;
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));

// ---- the measures
const YAW = 0.04, PITCH = 0.21; // from where one looks
const BOARD = -4.4; // the top of the wood
const SIDE = { far: 3.2, r: 0.9, back: -2.1, front: 1.5 }; // how far a side is from the shaft, how thick, and from where to where
const REAR = -3.45; // how far back the turns go round
const POLE = 4.3; // the hollow of the magnets: the coil sweeps 4.1
const RING = { r0: 0.74, r: 1.4, back: 2.35, front: 3.55 };
const GAP = 0.24, TIP = 0.15; // half the gap in the ring, and half of what a brush touches it with: so narrow that it never touches both halves
const BRUSH = { z: 2.95, end: 1.82, stop: 2.1 };
const FIELD = [[3.3, 0.4], [1.1, 2.1], [-0.7, 2.1], [-2.4, 2.1]], FAR = -2.15; // the field's lines: how high, and where the head is
const CELL = { z: 6.65, half: 1.92, high: 1.5, deep: 1.2, pole: 1.3 };

// ---- how it goes: everything that shows follows from the angle, the battery and the gaps
const KEYS = [[0, 0], [1, 45], [2, 90], [2.28, 99], [3, 151], [4, 193], [4.3, 198], [4.6, 196], [5, 146], [5.42, 136], [5.8, 130]];
/** How far the coil has turned since the start, in degrees, clockwise as we see it. */
export function angle(t) {
  // Within a step it goes evenly: the page itself lets each step begin and end softly.
  for (let i = 1; i < KEYS.length; i++) if (t <= KEYS[i][0]) { const [[a, x], [b, y]] = [KEYS[i - 1], KEYS[i]]; return x + (y - x) * ((t - a) / (b - a)); }
  return KEYS.at(-1)[1];
}
const FREE = (asin(GAP / RING.r) - asin(TIP / RING.r)) / TURN; // so many degrees before and after upright a brush touches neither half
const OFF = 4.06, ONAGAIN = 4.62, SOLID = 5.42; // the clips are off the battery, they are on again, the gaps are filled
/** What runs at t. plus: the side of the battery's plus. dir1: the current in side 1, 1 toward us and -1 away, 0 for none. */
export function state(t) {
  const a = angle(t), plus = t < (OFF + ONAGAIN) / 2 ? 1 : -1, touches = abs(a - 90) > FREE, on = t <= OFF || t >= ONAGAIN, whole = t >= SOLID;
  const half1 = cos(a * TURN) > 0 ? -1 : 1; // which brush it is at
  const live = touches && on && !whole;
  return { a, plus, half1, cable: on && (touches || whole), whole, dir1: live ? (half1 === plus ? -1 : 1) : 0 };
}

const skin = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.75, clearcoat: 0.05, clearcoatRoughness: 0.4, envMapIntensity: 0.55, ...o });
const tinted = (m, colour) => { const p = m.geometry.attributes.position, K = []; for (let i = 0; i < p.count; i++) colour(p.getX(i), p.getY(i), p.getZ(i)).toArray(K, 3 * i); m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return m; };
const mixed = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t));
const quiet = (o) => { o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); return o; };
const flatShape = (P, holes = []) => { const s = new THREE.Shape(P.map(([x, y]) => new THREE.Vector2(x, y))); s.holes = holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); return s; };
/** An outline of [x, y] made as deep as from z0 to z1, its edges a little round. */
function block(P, z0, z1, mat, { bevel = 0.05, holes = [], ...o } = {}) {
  const g = new THREE.ExtrudeGeometry(flatShape(P, holes), { depth: z1 - z0 - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 12 });
  g.translate(0, 0, z0 + bevel); const m = solid(g, mat, { crease: 0.5, ...o }), p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
  // the flat faces are to be flat in the light too, up to their edge
  for (let i = 0; i < p.count; i += 3) for (const [z, d] of [[z0, -1], [z1, 1]]) if ([0, 1, 2].every((k) => abs(p.getZ(i + k) - z) < 1e-4)) for (let k = 0; k < 3; k++) n.setXYZ(i + k, 0, 0, d);
  return m;
}
/** An outline with its corners [x, y, how round] rounded. */
const rounded = (P) => P.flatMap(([x, y, r = 0], i) => {
  if (!r) return [[x, y]];
  const p = P[(i + P.length - 1) % P.length], q = P[(i + 1) % P.length], to = ([a, b]) => { const l = hypot(a - x, b - y), k = Math.min(r, 0.49 * l) / l; return [x + (a - x) * k, y + (b - y) * k]; }, A = to(p), B = to(q);
  return range(9, (k) => { const u = k / 8, v = 1 - u; return [v * v * A[0] + 2 * u * v * x + u * u * B[0], v * v * A[1] + 2 * u * v * y + u * u * B[1]]; });
});
/** A flat ribbon along points, so wide. */
const ribbon = (P, w) => { const n = P.map((p, i) => { const a = P[max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }); return [...P.map((p, i) => [p[0] + n[i][0] * w / 2, p[1] + n[i][1] * w / 2]), ...P.map((p, i) => [p[0] - n[i][0] * w / 2, p[1] - n[i][1] * w / 2]).reverse()]; };
const INKY = paint('#16203a', { rough: 0.7, coat: 0 }), WHITE = paint('#fbfbf9', { rough: 0.5, coat: 0.3 });
/** Bars that lie on a face, for + − × and the letters. */
const flatSign = (outlines, mat, thick = 0.05) => quiet(solid(mergeGeometries(outlines.map((P) => new THREE.ExtrudeGeometry(flatShape(P), { depth: thick, bevelEnabled: false }))), mat, { line: null, crease: 0.4 }));
const bar = (l, w, a) => [[-l, -w], [l, -w], [l, w], [-l, w]].map(([x, y]) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]);

export function make() {
  const model = new THREE.Group(), turns = new THREE.Group(); model.add(turns);
  const own = (group, id, ...all) => { for (const o of all) { o.userData.id = id; group.add(o); } return all[0]; };
  const put = (id, ...all) => own(model, id, ...all), spin = (id, ...all) => own(turns, id, ...all);
  const green = paint(C.green, { rough: 0.5, coat: 0.35 }), violet = paint(C.violet, { rough: 0.5, coat: 0.35 }), copper = paint('#d98a54', { metal: 0.3, rough: 0.36, coat: 0.2 }), wire = paint('#cf7f49', { metal: 0.2, rough: 0.4, coat: 0.3 });
  const cream = paint(C.cream, { rough: 0.6, coat: 0.2 }), steel = paint('#bcc5d2', { metal: 0.45, rough: 0.34, coat: 0 }), iron = paint('#8f99a9', { metal: 0.3, rough: 0.5, coat: 0 }), brass = paint('#dcb05e', { metal: 0.45, rough: 0.35, coat: 0 }), coal = paint('#4a5264', { rough: 0.8, coat: 0 }), grey = paint('#98a2b3', { rough: 0.55, coat: 0.3 });

  const now = new THREE.MeshPhysicalMaterial({ color: '#4964ea', roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.55, emissive: '#4964ea', emissiveIntensity: 0.3 }); // the current: to be read on white and on black

  // ---- the board, and the feet of the magnets
  const grain = (x, y, z) => mixed('#ead7b4', '#d3b684', 0.5 + 0.5 * sin(8 * z + 1.2 * sin(0.7 * x)));
  const plank = box(12.6, 0.45, 13.7, skin(), 0.14); plank.position.set(0, BOARD - 0.225, 1.8); put('board', tinted(plank, grain));
  put('board', lines(range(14, (i) => { const z = -4.4 + 0.97 * i; return chain(range(30, (k) => { const x = -6.15 + (12.3 * k) / 29; return V(x, BOARD + 0.004, z + 0.08 * sin(0.8 * x + 2 * i)); })); }).flat(), stroke(0.8, '#b7955f')));
  for (const s of [-1, 1]) { const foot = box(2.9, 0.95, 3.1, skin(), 0.1); foot.position.set(s * 4.45, BOARD + 0.47, -0.4); put(s < 0 ? 'foot1' : 'foot2', tinted(foot, (x, y) => mixed('#dcc291', '#c9a873', 0.5 + 0.5 * sin(11 * y + sin(1.3 * x))))); }

  // ---- the two magnets: blocks with a hollow pole, so that the gap to the coil is the same all along
  const low = -3.62, top = 4.85, bow = (y) => sqrt(POLE * POLE - y * y), y1 = 3.35;
  for (const s of [-1, 1]) {
    const arc = range(41, (i) => { const y = low + 0.32 + ((y1 - low - 0.32) * i) / 40; return [bow(y), y]; });
    const P = rounded([[6.05, low, 0.4], [bow(low + 0.32) + 0.12, low, 0.1], ...arc, [bow(y1), top, 0.3], [6.05, top, 1.1]]).map(([x, y]) => [s * x, y]);
    put(s < 0 ? 'north' : 'south', block(s < 0 ? P.reverse() : P, -2.25, 1.4, paint(s < 0 ? C.red : C.blue, { rough: 0.45, coat: 0.4 }), { bevel: 0.09 }));
    const N = [[[-0.5, -0.7], [-0.5, 0.7], [-0.2, 0.7], [-0.2, -0.7]], [[0.2, -0.7], [0.2, 0.7], [0.5, 0.7], [0.5, -0.7]], [[-0.5, 0.7], [-0.16, 0.7], [0.5, -0.7], [0.16, -0.7]]];
    const S = [ribbon([...range(15, (i) => { const a = (28 + (i / 14) * 242) * TURN; return [0.37 * cos(a), 0.31 + 0.29 * sin(a)]; }), ...range(15, (i) => { const a = (90 - (i / 14) * 242) * TURN; return [0.37 * cos(a), -0.29 + 0.31 * sin(a)]; })], 0.27)];
    const letter = flatSign(s < 0 ? N : S, WHITE, 0.04); letter.scale.setScalar(1.05); letter.position.set(s * 4.6, 3.45, 1.395); put(s < 0 ? 'north' : 'south', letter);
  }
  // the field: thin lines from pole to pole, spread over the whole space, behind the sides of the coil. Their heights are such that no push ends at one
  const sky = paint('#a5d6f3', { rough: 0.5, coat: 0.2 });
  for (const [y, tip] of FIELD) {
    const end = bow(y) + 0.03, P = [[1e-4, -end], [0.055, -end], [0.055, tip - 0.5], [0.18, tip - 0.5], [0.055, tip], [0.055, end], [1e-4, end]].map(([a, b]) => new THREE.Vector2(a, b)), g = new THREE.LatheGeometry(P, 20); g.rotateZ(-PI / 2); g.translate(0, y, FAR); put('field', quiet(solid(g, sky, { crease: 0.5, line: THIN })));
  }

  // ---- the shaft in its two bearings
  for (const [a, b] of [[-4.8, 3.6], [3.5, 5.4]]) { const shaft = rod(0.27, b - a, steel); shaft.rotation.x = PI / 2; shaft.position.z = (a + b) / 2; spin('shaft', shaft); }
  const slot = box(0.1, 0.05, 0.4, coal, 0.02, { line: null }); slot.position.set(0, 0.26, 5.2); spin('shaft', slot);
  for (const [z, w] of [[-4.45, 1.1], [4.4, 0.3]]) {
    const eye = new THREE.LatheGeometry([[0.28, -0.2], [0.45, -0.2], [0.49, -0.16], [0.49, 0.16], [0.45, 0.2], [0.28, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 40); eye.rotateX(PI / 2); const hub = solid(eye, brass, { crease: 0.5, line: THIN }); hub.position.z = z; put('stand', hub);
    const post = box(w, -BOARD - 0.4, 0.26, steel, 0.06); post.position.set(0, (BOARD - 0.4) / 2, z); const shoe = box(max(1.1, w + 0.5), 0.2, 0.9, steel, 0.06); shoe.position.set(0, BOARD + 0.1, z); put('stand', post, shoe);
  }

  // ---- the iron core: thin sheets one behind the other, a flat bar with a round middle
  const CX = SIDE.far - SIDE.r + 0.12, bulge = range(13, (i) => { const a = (145 - (110 * i) / 12) * TURN; return [0.72 * cos(a), 0.72 * sin(a)]; }), upper = [[-CX, 0.36], ...bulge, [CX, 0.36]], outline = [...upper, ...upper.map(([x, y]) => [-x, -y])];
  spin('core', block([...outline].reverse(), SIDE.back + 0.1, SIDE.front - 0.45, iron, { bevel: 0.03 }), lines(range(11, (i) => chain(outline.map(([x, y]) => V(x * 1.002, y * 1.004, SIDE.back + 0.35 + 0.265 * i)), true)).flat(), stroke(0.7, '#5c667a')));

  // ---- the coil: two sides in coloured sleeves, their turns cut across in front, and behind them all turns go round to the other side
  const cut = paint('#f0b689', { metal: 0.15, rough: 0.5, coat: 0 }), names12 = ['side1', 'side2'], paints = [green, violet];
  const discs = [], ways = { side1: {}, side2: {} };
  for (const k of [0, 1]) {
    const s = k ? 1 : -1, id = names12[k], len = SIDE.front - SIDE.back, r = SIDE.r;
    const sleeve = new THREE.LatheGeometry([[r - 0.11, 0], [r - 0.03, 0], [r, 0.03], [r, len - 0.04], [r - 0.03, len], [r - 0.09, len], [r - 0.11, len - 0.03], [r - 0.11, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 56); sleeve.rotateX(PI / 2);
    const m = solid(sleeve, paints[k], { crease: 0.7 }); m.position.set(s * SIDE.far, 0, SIDE.back); spin(id, m);
    const tape = new THREE.LatheGeometry([[r - 0.02, 0], [r + 0.015, 0], [r + 0.03, 0.02], [r + 0.03, 0.43], [r + 0.01, 0.46], [r - 0.08, 0.46], [r - 0.11, 0.43], [r - 0.11, 0.3]].map(([a, b]) => new THREE.Vector2(a, b)), 72); tape.rotateX(PI / 2); const band = solid(tape, paints[k], { crease: 0.7, line: THIN }); band.position.set(s * SIDE.far, 0, SIDE.front - 0.44); spin(id, band);
    const bed = new THREE.Mesh(new THREE.CircleGeometry(r - 0.1, 40), coal); bed.position.set(s * SIDE.far, 0, SIDE.front - 0.09); spin(id, bed);
    const ends = mergeGeometries(range(26, (i) => { const g = new THREE.CylinderGeometry(0.082, 0.082, 0.14, 12); g.rotateX(PI / 2); g.translate(s * SIDE.far + 0.695 * cos((i / 26) * TAU), 0.695 * sin((i / 26) * TAU), SIDE.front - 0.05); return g; }));
    spin(id, solid(ends, cut, { crease: 0.6, line: HAIR }));
    // the sign goes along with its side, but it doesn't turn: a cross turned by 45 degrees would be a plus
    const face = new THREE.Group(); model.add(face); discs.push(face); const plate = rod(0.6, 0.12, WHITE, { line: THIN }, 0.03); plate.rotation.x = PI / 2; plate.position.z = SIDE.front + 0.02; own(face, `sign${k + 1}`, plate);
    const dot = quiet(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.05, 28), INKY)); dot.rotation.x = PI / 2; dot.position.z = SIDE.front + 0.105; const cross = flatSign([bar(0.4, 0.085, PI / 4), bar(0.4, 0.085, -PI / 4)], INKY); cross.position.z = SIDE.front + 0.08; own(face, `sign${k + 1}`, dot, cross);
    // and an arrow lies on top of it, wherever the side is
    const lying = (d) => { const o = [[0, 1.25], [0.34, 0.45], [0.13, 0.45], [0.13, -1.25], [-0.13, -1.25], [-0.13, 0.45], [-0.34, 0.45]].map(([x, y]) => [x, y * d]), g = new THREE.ExtrudeGeometry(flatShape(d > 0 ? o : o.reverse()), { depth: 0.05, bevelEnabled: false }), p = g.attributes.position; g.rotateX(PI / 2); for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + sqrt((r + 0.07) ** 2 - p.getX(i) ** 2)); g.translate(0, 0, -0.45); return quiet(solid(g, now, { crease: 0.6, line: null })); };
    const near = lying(1), away = lying(-1); own(face, 'flow2', near, away);
    Object.assign(ways[id], { dot, cross, near, away });
  }
  const back = { pos: [], nor: [], tri: [] }, bend = 1.15, half = [[0.7, 22, 0.1], [0.49, 15, 0.1]];
  for (const [r, n, thick] of half) for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, u = r * cos(a), v = r * sin(a), X = SIDE.far + u, Z = REAR - u + 0.0, q = bend + u, P = []; // u: outward in the plane of the coil, v: across it
    const round = [...range(4, (k) => [X, SIDE.back + 0.12 + ((Z + q - SIDE.back - 0.12) * k) / 4]), ...range(9, (k) => { const w = (k / 8) * (PI / 2); return [X - q + q * cos(w), Z + q - q * sin(w)]; }), ...range(9, (k) => [(X - q) * (1 - (k + 1) / 9), Z])];
    const all = [...round, ...round.slice(0, -1).reverse().map(([x, z]) => [-x, z])]; for (const [x, z] of all) P.push(V(x, v + sign(v) * 0.33 * step(1.75, 0.45, abs(x)) * (z < REAR + 1 ? 1 : 0), z)); // they part to let the shaft through
    thread(back, P, thick, 8);
  }
  spin('rear1', threads(back, wire, HAIR));

  // ---- the split ring: copper, with the colour of its side on its face, on a sleeve that lets no current through
  const { r0, r, back: zb, front: zf } = RING, arcAt = (R, from, to, n) => range(n, (i) => { const g = asin(GAP / R), a = from + g + ((to - from - 2 * g) * i) / (n - 1); return [R * cos(a), R * sin(a)]; });
  const halfRing = (R0, R1) => [...arcAt(R1, PI / 2, 1.5 * PI, 41), ...arcAt(R0, PI / 2, 1.5 * PI, 31).reverse()];
  for (const k of [0, 1]) {
    const P = halfRing(r0, r).map(([x, y]) => (k ? [-x, -y] : [x, y])), id = k ? 'half2' : 'half1';
    spin(id, block(P, zb, zf, copper, { bevel: 0.025 }), block(P, zf - 0.02, zf + 0.12, paints[k], { bevel: 0.03 }));
  }
  const core = rod(r0 - 0.005, zf - zb + 0.6, cream, {}, 0.05); core.rotation.x = PI / 2; core.position.z = (zf + zb) / 2; spin('sleeve', core);
  const rib = (s) => { const b = box(2 * GAP - 0.03, 0.34, zf - zb - 0.15, cream, 0.02, { line: HAIR }); b.position.set(0, s * (r0 + 0.13), (zf + zb) / 2 - 0.05); return b; }; spin('sleeve', rib(1), rib(-1));
  const tin = paint('#c3ccda', { metal: 0.4, rough: 0.3, coat: 0.2 }), plugs = [1, -1].map((s) => { const e = GAP + 0.012, P = [...range(9, (i) => { const x = e - (2 * e * i) / 8; return [x, sqrt((r + 0.02) ** 2 - x * x)]; }), ...range(5, (i) => { const x = -e + (2 * e * i) / 4; return [x, sqrt(r0 * r0 - x * x)]; })].map(([x, y]) => [s * x, s * y]); return spin(s > 0 ? 'solder1' : 'solder2', block(P, zb, zf + 0.16, tin, { bevel: 0.03, line: FINE })); });

  // ---- from each half a lead to the cut turns of its side
  const leads = [0, 1].map((k) => {
    const s = k ? 1 : -1, w = 38 * TURN, u = 62 * TURN, p = [[1.1 * cos(w), 1.1 * sin(w), zb + 0.1], [1.24 * cos(w), 1.24 * sin(w), zb - 0.14], [1.62, 0.92, 2.1], [2.35, 0.84, 1.98], [SIDE.far - 0.695 * cos(u) - 0.06, 0.695 * sin(u) + 0.03, 1.85], [SIDE.far - 0.695 * cos(u), 0.695 * sin(u), SIDE.front - 0.05]];
    const c = new THREE.CatmullRomCurve3(p.map(([x, y, z]) => V(s * x, -s * y, z)), false, 'centripetal'); // half a turn from one to the other
    spin(k ? 'lead2' : 'lead1', solid(new THREE.TubeGeometry(c, 44, 0.13, 12, false), paints[k], { crease: 3, line: THIN })); return c;
  });

  // ---- the brushes with their springs, in holders on posts
  const brushes = [-1, 1].map((s) => {
    const id = s < 0 ? 'brush1' : 'brush2', g = new THREE.Group(), bowed = range(9, (i) => { const y = TIP - (2 * TIP * i) / 8; return [sqrt((r + 0.012) ** 2 - y * y), y]; });
    const P = [...bowed, [1.54, -0.27], [BRUSH.end, -0.27], [BRUSH.end, 0.27], [1.54, 0.27]]; g.add(block((s < 0 ? P.map(([x, y]) => [-x, y]) : [...P].reverse()), BRUSH.z - 0.4, BRUSH.z + 0.4, coal, { bevel: 0.02 }));
    const coil = range(81, (i) => { const a = (i / 80) * 4 * TAU; return V(s * (BRUSH.end + ((BRUSH.stop - BRUSH.end) * i) / 80), 0.17 * cos(a), BRUSH.z + 0.17 * sin(a)); }), q = { pos: [], nor: [], tri: [] }; thread(q, coil, 0.036, 7); g.add(threads(q, steel, HAIR));
    const plate = box(0.78, 0.09, 0.86, brass, 0.03, { line: THIN }), stop = box(0.1, 0.72, 0.86, brass, 0.03, { line: THIN }); plate.position.set(s * 1.81, -0.335, BRUSH.z); stop.position.set(s * (BRUSH.stop + 0.05), 0, BRUSH.z); g.add(plate, stop); put(id, g);
    const post = box(0.26, -BOARD - 0.38, 0.5, cream, 0.05); post.position.set(s * 1.53, (BOARD - 0.38) / 2, BRUSH.z - 0.12); const shoe = box(0.75, 0.18, 0.9, cream, 0.05); shoe.position.set(s * 1.53, BOARD + 0.09, BRUSH.z - 0.12); put('hold', post, shoe); return g;
  });

  // ---- the battery, which can be turned round: its signs stand on both faces
  const cell = new THREE.Group(); cell.position.set(0, 0, CELL.z); model.add(cell); const cy = BOARD + CELL.high / 2, lid = BOARD + CELL.high;
  const can = box(2 * CELL.half, CELL.high, CELL.deep, cream, 0.14); can.position.y = cy; own(cell, 'battery', can);
  for (const y of [BOARD + 0.12, lid - 0.12]) { const b = box(2 * CELL.half + 0.05, 0.22, CELL.deep + 0.05, paint('#8a7a5c', { rough: 0.5, coat: 0.3 }), 0.08, { line: THIN }); b.position.y = y; own(cell, 'battery', b); }
  for (const s of [-1, 1]) {
    const pin = rod(0.17, 0.3, brass, { line: THIN }, 0.03); pin.position.set(s * CELL.pole, lid + 0.13, 0); own(cell, 'battery', pin);
    for (const f of [1, -1]) { const g = new THREE.Group(); g.position.set(s * CELL.pole, cy, f * (CELL.deep / 2)); if (f < 0) g.rotation.y = PI; const p = rod(0.5, 0.06, WHITE, { line: THIN, cast: false }, 0.02); p.rotation.x = PI / 2; g.add(p); const m = flatSign(s < 0 ? [bar(0.31, 0.075, 0)] : [bar(0.31, 0.075, 0), bar(0.31, 0.075, PI / 2)], INKY); m.position.z = 0.02; own(cell, s < 0 ? 'minus' : 'plus', g); own(g, 'battery', m); }
  }
  // the cables: the end on the battery can be lifted off
  const LIFT = 0.75, cables = [-1, 1].map((s) => {
    const id = s < 0 ? 'wire1' : 'wire2', on = V(s * CELL.pole, lid + 0.42, CELL.z), way = (up) => new THREE.CatmullRomCurve3([on.clone().add(V(0, up, 0)), on.clone().add(V(0, 0.45 + up, -0.08)), V(s * 1.36, -1.2 + 0.45 * up, 6.05), V(s * 1.44, -0.55 + 0.1 * up, 4.9), V(s * 1.5, -0.36, 3.4)], false, 'centripetal');
    const tube = (up) => new THREE.TubeGeometry(way(up), 60, 0.125, 12, false), m = solid(tube(0), grey, { crease: 3, line: THIN }), far = tube(LIFT).toNonIndexed().attributes.position.array, base = Float32Array.from(m.geometry.attributes.position.array);
    const boot = rod(0.23, 0.42, paint('#5b6577', { rough: 0.5, coat: 0.3 }), { line: THIN }, 0.06), lug = rod(0.17, 0.16, steel, { line: THIN }, 0.03); lug.rotation.x = PI / 2; lug.position.set(s * 1.5, -0.335, 3.42);
    put(id, m, boot, lug); const set = (up) => { const p = m.geometry.attributes.position.array, k = up / LIFT; for (let i = 0; i < p.length; i++) p[i] = base[i] + (far[i] - base[i]) * k; boot.position.copy(on).add(V(0, up - 0.02, 0)); }; return { set, way: way(0) };
  });

  // ---- arrows: the current in the cables, on the coil and round the ring, and the push
  const push = paint('#d4307f', { rough: 0.45, coat: 0.3 }), small = { r: 0.075, head: 0.21, long: 0.42, line: THIN };
  // in each cable a piece of it is the arrow
  const runs = [-1, 1].map((s, k) => [1, -1].map((up) => { const P = range(9, (i) => cables[k].way.getPoint(0.14 + 0.43 * (i / 8))); if (up < 0) P.reverse(); const m = quiet(bent(P, now, { r: 0.18, head: 0.33, long: 0.62 })); put(s < 0 ? 'flow1' : 'flow2', m); return { m, s, up }; })).flat();
  // on the coil, two sets: 1 where the current in side 1 runs toward us, -1 where it runs away
  const loop = [1, -1].map((d) => {
    const g = new THREE.Group(), add = (a, b) => own(g, 'flow2', quiet(d > 0 ? arrow(a, b, now, small) : arrow(b, a, now, small))); turns.add(g);
    for (const v of [1, -1]) add(V(1.15, v * 1.32, REAR + 0.1), V(-1.15, v * 1.32, REAR + 0.1)); // round the back
    for (const [c, way] of [[leads[0], -1], [leads[1], 1]]) { const [a, b] = way > 0 ? [0.42, 0.72] : [0.72, 0.42], p = c.getPoint(a), q = c.getPoint(b), e = V(0, 0, 0.2); add(p.add(e), q.add(e)); }
    g.userData.dir = d; return g;
  });
  const pushes = names12.flatMap((side, k) => [1, -1].map((up) => { const m = quiet(arrow(V(0, up * (SIDE.r + 0.08), SIDE.front + 0.12), V(0, up * (SIDE.r + 1.42), SIDE.front + 0.12), push, { r: 0.21, head: 0.5, long: 0.72 })); m.userData.push = { side, up }; put(k ? 'push2' : 'push1', m); return { m, k, up }; }));
  const z = zf + 0.24, short = [1, -1].map((up) => { const m = quiet(bent(range(13, (i) => { const a = (166 - (152 * i) / 12) * TURN; return V(1.07 * cos(a), up * 1.07 * sin(a), z); }), now, { r: 0.085, head: 0.23, long: 0.42 })); put('flow2', m); return m; });

  const spot = (t, k, out = 0, up = 0, dz = 0) => { const a = angle(t) * TURN, s = k ? 1 : -1; return V(s * (SIDE.far + out) * cos(a), -s * (SIDE.far + out) * sin(a) + up, SIDE.front + dz); };
  const lifted = (t) => LIFT * step(4.02, 4.16, t) * (1 - step(4.48, 4.6, t)), turnedBy = (t) => PI * step(4.16, 4.48, t), slid = (t) => 1.7 * (1 - step(5.06, 5.4, t));
  const at = (keys, t) => along(keys, t), pair = (keys, t) => [1, 2].map((k) => along(keys.map((q) => [q[0], q[k]]), t)); // to which side a name stands, step by step
  return {
    model, steps: 6, floor: BOARD - 0.45, view: { yaw: YAW, pitch: PITCH, dist: 31, look: V(0, -1.0, 0.6), reach: 8 },
    times: [2400, 2400, 3600, 3000, 6400, 4600],
    lit: { half1: 0.1, half2: 0.1, side1: 0.08, side2: 0.08, push1: 0.06, push2: 0.06, solder1: 0.12, solder2: 0.12 },
    simplified: 'The front of the coil is cut away, so you see where its many turns end. A real coil has more and thinner turns. The two gaps in the ring are too wide, and so is the space between the coil and the magnets. The green and violet paint is only there to tell the two halves apart.',
    pose(t) {
      const { a, plus, cable, whole, dir1 } = state(t); turns.rotation.z = -a * TURN;
      for (const k of [0, 1]) { const p = spot(t, k), d = k ? -dir1 : dir1, { dot, cross, near, away } = ways[names12[k]]; discs[k].position.set(p.x, p.y, 0); dot.visible = near.visible = d > 0; cross.visible = away.visible = d < 0; }
      for (const { m, k, up } of pushes) { const p = spot(t, k); m.position.x = p.x; m.position.y = p.y + up * (SIDE.r + 0.08); m.visible = (k ? -dir1 : dir1) === up; } // to us and N at the left: up
      for (const g of loop) g.visible = g.userData.dir === dir1;
      for (const { m, s, up } of runs) m.visible = cable && (s === plus) === up > 0; // out of plus, up to the brush there
      for (const m of short) m.visible = whole;
      cell.rotation.y = turnedBy(t); for (const { set } of cables) set(lifted(t));
      for (const m of plugs) { m.visible = t > 5.02; m.position.z = slid(t); }
    },
    small: {
      north: { at: V(-5.55, 2.0, 1.4), room: 0.6, beside: [-105, -25], wide: true },
      side2: { at: (t) => spot(t, 1).add(V(0.62 * cos(angle(t) * TURN), -0.42, 0.02)), room: 0.4, beside: (t) => pair([[0, 200, -60], [1, 215, 8], [2, 100, 60], [3, -230, 60], [4, -240, -30], [5, -230, 60], [6, -235, 8]], t), wide: true },
      push1: { at: (t) => spot(t, 0, 0, (angle(t) < 90 || t > 4.3 ? 1 : -1) * 1.35, 0.3), room: 0.4, beside: (t) => pair([[0, 90, -50], [1, 100, 40], [2, 100, 40], [2.3, 120, 60], [3, 140, 60], [4, 140, -5], [5, -108, 6]], t), wide: [[0.4, 1.6], [2.4, 3.4], [4.7, 5.3]] },
      shaft: { at: V(0, 0, 5.4), room: 0.3 },
    },
    names(t) {
      const w = (90 - angle(t) + (t > 3.5 && t < 4.5 ? 180 : 0)) * TURN, c = cos(angle(t) * TURN); // w: a gap of the ring, for there both halves are seen
      const a1 = pair([[0, -240, -40], [1, -240, 30], [2, -95, 30], [3, 190, 30], [4, 200, -50], [5, 190, 30], [6, 200, 30]], t), a2 = pair([[0, 126, -44], [1, 130, -60], [2, 190, 30], [3, 185, 40], [3.5, 185, 40], [3.55, 20, -90], [4.45, 20, -90], [4.5, 185, 30], [6, 185, 30]], t);
      return [
        { id: 'side1', at: spot(t, 0).add(V(-0.62 * c, 0.42, 0.02)), dx: a1[0], dy: a1[1], near: 12 },
        { id: 'half1', at: V(1.05 * cos(w), 1.05 * sin(w), zf + 0.13), dx: a2[0], dy: a2[1], near: 10 },
        { id: 'battery', at: V(-1.75, cy + 0.3, CELL.z + CELL.deep / 2), dx: -170, dy: -25, near: 13 },
        { id: 'brush1', at: V(-1.55, 0.1, BRUSH.z + 0.41), dx: -200, dy: 60, near: 9 },
        { id: 'field', at: V(at([[0, 0.9], [1, 0.9], [2, 1.7], [3, 0.9], [5, 0.9], [6, 0.8]], t), 3.3, FAR + 0.06), dx: 0, dy: -66, near: 15 },
        { id: 'flow2', at: cables[1].way.getPoint(0.34).add(V(0, 0, 0.19)), dx: 170, dy: 30, near: 13 },
      ];
    },
  };
}
