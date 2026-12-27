// The hot room of a Roman bath, cut open in front: the furnace on the left, the raised floor on its stacks, the tub, and on the right the
// wall with its hollow tiles. Its moments are the steps of the picture: 0 no fire, 1 the hot smoke has gone all the way, 2 the floor is hot.
import { THREE, V, INK, paint, solid } from './kit/kit.js';
import { clamp, step } from './kit/field.js';
import { lines, stroke, chain, bent, THIN, HAIR, RIM } from './kit/parts.js';
const { PI, sin, cos, hypot, max, min, abs, sqrt, floor, exp, round } = Math;

// ---- its measures. x goes from the furnace to the wall, the cut is at z = 0 and all lies behind it
const END = [-7.1, 6.9], LOW = -0.9, BACK = -5.5, OUT = -6.15; // the ground; the inside of the back wall and its outside
const FIRE = [-6.95, -4.6], FIRETOP = 2.95, FIREBACK = -2.95; // the furnace
const LEFT = [-4.6, -3.72], LEFTTOP = 3.4; // the wall it stands against
const ROOF = 1.9, TOP = 2.6; // the floor: its lower side and its top
const FLUE = [4.92, 5.82], CLAY = 0.09, DEEP = -0.5; // the hollow tiles, how thick their clay is, and how far back the cut one goes
const FACE = 4.8, WALL = 6.75, HIGH = 6.7; // the plaster, the outside of the wall, its top
const MIDDLE = (FLUE[0] + FLUE[1]) / 2; // of the hollow in them
const ARCH = { z: -0.78, r: 1.1, y: 0.86 }; // the way of the fire: a vault, its middle, half its width, where it begins to bend
const CROWN = ARCH.y + sqrt(ARCH.r ** 2 - ARCH.z ** 2); // how high it is in the cut
const PITCH = 1.27, FIRST = -3.08, MANY = 7, ROWS = [-0.8, -2.05, -3.3, -4.55], HALF = 0.27; // the stacks
const POOL = { x0: -1.75, x1: 3.35, wall: 0.3, top: 3.97, bed: 2.77, back: -3.2, level: 3.69 };

// ---- chance that is the same every time
let seed = 11; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
/** Soft bumps from -1 to 1. */
const noise = (x, y, z = 0) => {
  const i = floor(x), j = floor(y), k = floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hash(i + a, j + b, k + c);
  return 2 * L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w) - 1;
};
const color = (c) => new THREE.Color(c), mixed = (a, b, t) => color(a).lerp(color(b), clamp(t));
const as = (id, o) => ((o.userData.id = id), o);
const tinted = (o) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.8, clearcoat: 0, envMapIntensity: 0.45, ...o });
const MAT = { stone: tinted(), clay: tinted({ roughness: 0.75 }), wet: tinted({ roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.25 }), smoke: tinted({ roughness: 0.9 }) };

/** Many small faces in one mesh, each with its colour. */
class Bag {
  pos = []; nor = []; col = []; tri = [];
  /** A face with straight sides: its corners in order, the way it looks, its colour or one for each corner. */
  face(points, n, c) {
    const at = this.pos.length / 3, a = V(0, 0, 0).crossVectors(points[1].clone().sub(points[0]), points[2].clone().sub(points[0])), flip = a.dot(n) < 0;
    points.forEach((p, i) => { const k = Array.isArray(c) ? c[i] : c; this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(k.r, k.g, k.b); });
    for (let i = 1; i < points.length - 1; i++) this.tri.push(at, at + (flip ? i + 1 : i), at + (flip ? i : i + 1));
  }
  /** A brick or a stone that stands out of a wall: its middle at the wall, the two ways along it, the way out, half its sizes. */
  brick(o, u, v, n, w, h, out, soft, c) {
    const at = (x, y, z) => o.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(n, z), ring = (x, y, z) => [at(-x, -y, z), at(x, -y, z), at(x, y, z), at(-x, y, z)];
    const a = ring(w - soft, h - soft, out), b = ring(w, h, out - soft), d = ring(w, h, 0), sides = [v.clone().negate(), u, v, u.clone().negate()];
    this.face(a, n, c);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (soft) this.face([a[i], a[j], b[j], b[i]], sides[i].clone().add(n).normalize(), c); this.face([b[i], b[j], d[j], d[i]], sides[i], c); }
  }
  mesh(id, mat = MAT.stone, line = null, cast = true) {
    const g = new THREE.BufferGeometry(); for (const [k, list] of [['position', this.pos], ['normal', this.nor], ['color', this.col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(list, 3)); g.setIndex(this.tri);
    const m = as(id, new THREE.Mesh(g, mat)); m.castShadow = cast; m.receiveShadow = true;
    if (line) { const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position); h.setAttribute('normal', g.attributes.normal); h.setIndex(this.tri); m.add(new THREE.Mesh(h, line)); }
    return m;
  }
}
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), minus = (v) => v.clone().negate();

/** Courses of bricks or stones on a wall. at(u, y) is a place on it, spans(y0, y1) from where to where a course goes. */
function courses(bag, { at, u, n, y0, y1, high, long, gap = 0.035, out = 0.05, soft = 0.02, wild = 0, tints, spans }) {
  const k = max(1, round((y1 - y0) / high)), h = (y1 - y0) / k;
  for (let i = 0; i < k; i++) {
    const a = y0 + i * h, b = a + h;
    for (const [from, to] of spans(a, b)) {
      const cuts = [from]; let x = from + long * (i % 2 ? 0.5 : 1) * (1 + wild * (chance() - 0.5)); while (x < to - 0.3 * long) { cuts.push(x); x += long * (1 + wild * (chance() - 0.5)); } cuts.push(to);
      for (let j = 0; j < cuts.length - 1; j++) { const w = (cuts[j + 1] - cuts[j] - gap) / 2; if (w < 0.03) continue; const c = mixed(tints[0], tints[1], chance()); bag.brick(at((cuts[j] + cuts[j + 1]) / 2, (a + b) / 2), u, Y, n, w, (h - gap) / 2, out * (1 + wild * (chance() - 0.5)), soft, c); }
    }
  }
}

/** Round clouds as one skin: balls [x, y, z, r] that run into each other, with smaller lumps on them. tint(how open it lies, place). */
function cloud(id, balls, h, tint, { lump = 0.03, soft = 0.022, line = THIN } = {}) {
  const lo = [0, 1, 2].map((k) => min(...balls.map((b) => b[k] - b[3])) - 3 * h), hi = [0, 1, 2].map((k) => max(...balls.map((b) => b[k] + b[3])) + 3 * h), n = lo.map((v, k) => Math.ceil((hi[k] - v) / h) + 1);
  const F = (x, y, z) => { let sum = 0; for (const [a, b, c, r] of balls) { const d = (hypot(x - a, y - b, z - c) - r) / soft; if (d < 8) sum += exp(-d); } return soft * Math.log(max(sum, 1e-9)) + lump * noise(3 * x, 3 * y, 3 * z); };
  const val = new Float32Array(n[0] * n[1] * n[2]), o = (i, j, k) => i + n[0] * (j + n[1] * k); for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[o(i, j, k)] = F(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const P = [], K = [], tri = [], at = new Map();
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const c = [0, 0, 0]; let m = 0; const cross = (a, b, p, q) => { const u = val[a], v = val[b]; if (u > 0 === v > 0) return; const t = u / (u - v); for (let s = 0; s < 3; s++) c[s] += p[s] + (q[s] - p[s]) * t; m++; };
    for (const [d, e, f] of [[0, 1, 2], [1, 0, 2], [2, 0, 1]]) for (const s of [0, 1]) for (const t of [0, 1]) { const p = [0, 0, 0], q = [0, 0, 0]; p[e] = q[e] = s; p[f] = q[f] = t; q[d] = 1; cross(o(i + p[0], j + p[1], k + p[2]), o(i + q[0], j + q[1], k + q[2]), p, q); }
    if (m) { at.set(o(i, j, k), P.length / 3); P.push(lo[0] + (i + c[0] / m) * h, lo[1] + (j + c[1] / m) * h, lo[2] + (k + c[2] / m) * h); }
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const a = val[o(i, j, k)] > 0; for (const [d, e, f] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { const b = val[o(i + d[0], j + d[1], k + d[2])] > 0; if (a === b) continue; const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => at.get(o(i - s * e[0] - t * f[0], j - s * e[1] - t * f[1], k - s * e[2] - t * f[2]))); if (q.some((x) => x == null)) continue; tri.push(...(a ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); } }
  for (let i = 0; i < P.length; i += 3) { const [x, y, z] = P.slice(i, i + 3), e = 0.04, g = V(F(x - e, y, z) - F(x + e, y, z), F(x, y - e, z) - F(x, y + e, z), F(x, y, z - e) - F(x, y, z + e)).normalize(); let open = 0; for (const s of [0.08, 0.18, 0.32]) open += clamp(-F(x + g.x * s, y + g.y * s, z + g.z * s) / s); K.push(...tint(clamp(0.7 * (open / 3) + 0.3 * (0.5 + 0.5 * g.y)), x, y, z).toArray()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(tri); g.computeVertexNormals();
  const m = as(id, new THREE.Mesh(g, MAT.smoke)); m.castShadow = m.receiveShadow = false; if (line) m.add(new THREE.Mesh(g, line)); return m;
}

export function make() {
  seed = 11;
  const model = new THREE.Group(), add = (...all) => (model.add(...all), all[0]), acts = [];
  const line = (id, points, px = 1.25, c = INK, closed = false, lift = 0.0012) => add(as(id, lines(chain(points.map((p) => (Array.isArray(p) ? V(...p) : p)), closed), stroke(px, c, lift))));
  /** A flat cut piece in the plane of the cut, with its line. */
  const cut = (id, points, c, { z = 0, ink = 1.25 } = {}) => { const b = new Bag(), s = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))), p = s.attributes.position, i = s.index.array, k = color(c); for (let q = 0; q < i.length; q += 3) b.face([0, 1, 2].map((d) => V(p.getX(i[q + d]), p.getY(i[q + d]), z)), Z, k); add(b.mesh(id, MAT.stone, null, false)); if (ink) line(id, points.map(([x, y]) => [x, y, z + 0.004]), ink, INK, true); };
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const all = (a, b) => () => [[a, b]];

  // ---- the ground, and the smooth bed the stacks stand on
  {
    const b = new Bag(), c = color('#e6cd98'), d = color('#cfb57e'), [x0, x1] = END, z1 = OUT - 0.15;
    b.face([V(x0, LOW, 0), V(x1, LOW, 0), V(x1, 0, 0), V(x0, 0, 0)], Z, color('#f0dbab')); b.face([V(x0, LOW, 0), V(x0, LOW, z1), V(x0, 0, z1), V(x0, 0, 0)], minus(X), d); b.face([V(x1, LOW, 0), V(x1, LOW, z1), V(x1, 0, z1), V(x1, 0, 0)], X, d);
    b.face([V(x0, LOW, z1), V(x1, LOW, z1), V(x1, 0, z1), V(x0, 0, z1)], minus(Z), d); b.face([V(x0, LOW, 0), V(x1, LOW, 0), V(x1, LOW, z1), V(x0, LOW, z1)], minus(Y), d); b.face([V(x0, 0, 0), V(x1, 0, 0), V(x1, 0, z1), V(x0, 0, z1)], Y, c);
    add(b.mesh('earth', MAT.stone, RIM));
    const dots = []; for (let i = 0; i < 210; i++) { const x = x0 + 0.15 + (x1 - x0 - 0.3) * chance(), y = LOW + 0.1 + (-0.35 - LOW) * chance(), w = 0.02 + 0.05 * chance() ** 3; dots.push(...chain([V(x - w, y, 0.004), V(x + w, y + 0.02 * chance(), 0.004)])); } add(as('earth', lines(dots, stroke(1.5, '#bd9a55', 0.0008))));
    cut('earth', rect(FIRE[0] + 0.02, -0.17, 5.82, 0), '#e9ddd0', { z: 0.006 });
    const f = new Bag(), xs = Array.from({ length: 25 }, (_, i) => FIRE[0] + (5.82 - FIRE[0]) * (i / 24)), dark = (x, z) => mixed('#9a7a6a', '#4a342d', step(-0.5, 3.4, -z)).lerp(color('#86614f'), x < -3.9 ? 0.5 : 0);
    for (let i = 0; i < 24; i++) for (let j = 0; j < 8; j++) { const [a, b, c, d] = [xs[i], xs[i + 1], (BACK * j) / 8, (BACK * (j + 1)) / 8]; if (b < LEFT[1] && c < -1.7) continue; f.face([V(a, 0.012, c), V(b, 0.012, c), V(b, 0.012, d), V(a, 0.012, d)], Y, [dark(a, c), dark(b, c), dark(b, d), dark(a, d)]); }
    add(f.mesh('earth', MAT.stone, null, false));
    // the dark back and right end of the hollow under the floor
    const h = new Bag(), t = ['#8d6455', '#7b5548'];
    courses(h, { at: (x, y) => V(x, y, BACK + 0.02), u: X, n: Z, y0: 0, y1: ROOF, high: 0.26, long: 0.7, tints: t, spans: all(LEFT[1], 5.82), out: 0.03, soft: 0 }); h.face(rect(LEFT[1], 0, 5.82, ROOF).map(([x, y]) => V(x, y, BACK + 0.03)), Z, color('#5e4238'));
    courses(h, { at: (z, y) => V(5.82, y, z), u: Z, n: minus(X), y0: 0, y1: ROOF, high: 0.26, long: 0.6, tints: ['#8d5f4e', '#754c40'], spans: all(BACK, 0), out: 0.03, soft: 0 }); h.face([V(5.81, 0, 0), V(5.81, 0, BACK), V(5.81, ROOF + 0.7, BACK), V(5.81, ROOF + 0.7, 0)], minus(X), color('#4a302b'));
    h.face([V(LEFT[1], 0, -1.79), V(LEFT[1], 0, BACK), V(LEFT[1], ROOF, BACK), V(LEFT[1], ROOF, -1.79)], X, color('#5d3f37'));
    add(h.mesh('wall', MAT.stone, null, false));
  }

  // ---- the stacks: flat square tiles with mortar between, a wider one below and on top
  {
    const n = 8, th = 0.15, gap = 0.028;
    ROWS.forEach((z, r) => {
      const bag = new Bag(), core = new Bag(), k = [0, 0.58, 0.78, 0.88][r];
      for (let i = 0; i < MANY; i++) {
        const x = FIRST + i * PITCH, tile = (y0, y1, w, c, bag, dx = 0, dz = 0) => { const o = (p, q) => V(x + dx + p, (y0 + y1) / 2, z + dz + q), h = (y1 - y0) / 2, s = bag === core ? 0 : 0.014; bag.brick(o(0, -w), X, Y, Z, w, h, 2 * w, s, c); if (r < 3) { bag.face([V(x + dx - w + s, y1, z + dz + w - s), V(x + dx + w - s, y1, z + dz + w - s), V(x + dx + w - s, y1, z + dz - w), V(x + dx - w + s, y1, z + dz - w)], Y, c); } };
        const own = () => mixed('#d9775c', '#b9553f', chance()).lerp(color('#3f2a28'), k);
        tile(0.012, 0.13, 0.37, own(), bag); tile(ROOF - 0.13, ROOF, 0.37, own(), bag);
        const h = (ROOF - 0.26) / n; for (let j = 0; j < n; j++) tile(0.13 + j * h + gap / 2, 0.13 + (j + 1) * h - gap / 2, HALF, own(), bag, 0.022 * (chance() - 0.5), 0.02 * (chance() - 0.5));
        tile(0.13, ROOF - 0.13, HALF - 0.035, mixed('#eadccb', '#3f2a28', k), core);
      }
      add(bag.mesh('stacks', MAT.clay, r < 3 ? HAIR : null), core.mesh('stacks', MAT.clay, null, false));
    });
  }

  // ---- the floor: large tiles from stack to stack, thick concrete, mosaic on top
  const x0 = LEFT[1], x1 = FLUE[0] + CLAY;
  {
    const tile = ROOF + 0.16, bed = TOP - 0.1, under = new Bag();
    under.face([V(x0, ROOF, 0), V(x1, ROOF, 0), V(x1, ROOF, BACK), V(x0, ROOF, BACK)], minus(Y), color('#6d463a')); under.face([V(x1, ROOF, 0), V(x1, ROOF, BACK), V(x1, TOP, BACK), V(x1, TOP, 0)], X, color('#9c6a58')); add(under.mesh('floor', MAT.stone, null));
    cut('floor', rect(x0, ROOF, x1, tile), '#efb9a4'); cut('floor', rect(x0, tile, x1, bed), '#ece6da'); cut('floor', rect(x0, bed, x1, TOP), '#fbf4e2');
    for (let i = 0; i < MANY; i++) line('floor', [[FIRST + (i + 0) * PITCH, ROOF, 0.02], [FIRST + i * PITCH, tile, 0.02]], 1);
    // stones in the concrete, small cubes in the mosaic
    const bits = [], cubes = []; for (let i = 0; i < 190; i++) { const x = x0 + 0.12 + (x1 - x0 - 0.24) * chance(), y = tile + 0.06 + (bed - tile - 0.12) * chance(), w = 0.022 + 0.035 * chance(); bits.push(...chain([V(x - w, y, 0.02), V(x + w, y + 0.03 * (chance() - 0.5), 0.02)])); } for (let x = x0 + 0.11; x < x1; x += 0.11) cubes.push(...chain([V(x, TOP - 0.055, 0.02), V(x, TOP, 0.02)])); cubes.push(...chain([V(x0, TOP - 0.055, 0.02), V(x1, TOP - 0.055, 0.02)]));
    add(as('floor', lines(bits, stroke(1.5, '#cf9a8a', 0.0008))), as('floor', lines(cubes, stroke(0.8, '#7a7f8e', 0.0008))));
    // the top: a pale field that later is seen to be hot, for the hot one comes up through it
    const top = (y, c, id = 'floor') => { const b = new Bag(), n = [26, 16], at = (i, j) => V(x0 + (FACE - x0) * (i / n[0]), 0, BACK * (j / n[1])); return { b, n, at, y, c, id }; };
    const plain = new Bag(); plain.face([V(x0, TOP, 0), V(FACE, TOP, 0), V(FACE, TOP, BACK), V(x0, TOP, BACK)], Y, color('#f7eed9')); add(plain.mesh('floor', MAT.stone, null, false));
    { const { n, at } = top(), P = [], K = [], tri = [], own = []; for (let j = 0; j <= n[1]; j++) for (let i = 0; i <= n[0]; i++) { const p = at(i, j); own.push(0.5 + 0.5 * noise(p.x * 0.9, p.z * 0.9, 3)); P.push(p.x, TOP + 0.006, p.z); K.push(...mixed('#ef9d86', '#f6b7a2', 0.5 + 0.5 * noise(p.x * 1.3, p.z * 1.3, 7)).toArray()); if (i && j) { const d = j * (n[0] + 1) + i, a = d - n[0] - 2, b = a + 1, c = d - 1; tri.push(a, b, c, b, d, c); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(tri); g.computeVertexNormals(); const m = add(as('floor', new THREE.Mesh(g, MAT.stone))); m.receiveShadow = true;
      acts.push((t) => { const s = step(1.45, 1.95, t); m.visible = t > 1.4; for (let i = 0; i < own.length; i++) g.attributes.position.setY(i, TOP + 0.008 * s - (1 - s) * 0.1 * own[i]); }); }
    // the mosaic: a dark border of two bands, and small flowers of five stones
    const m = new Bag(), s = 0.115, stone = (x, z, c, k = 1) => m.face([V(x - s * k, TOP + 0.012, z - s * k), V(x + s * k, TOP + 0.012, z - s * k), V(x + s * k, TOP + 0.012, z + s * k), V(x - s * k, TOP + 0.012, z + s * k)], Y, c), navy = () => mixed('#4c5a7c', '#64729a', chance()), red = () => mixed('#a9503f', '#c06a55', chance());
    const free = (x, z) => !(x > POOL.x0 - 0.95 && x < POOL.x1 + 0.1 && z > POOL.back - 0.1), q = 0.25;
    for (let i = 0; i * q < FACE - x0 - 0.35; i++) for (let j = 0; j * q < -BACK - 0.2; j++) { const x = x0 + 0.24 + i * q, z = -0.16 - j * q, e = min(i, round((FACE - x0 - 0.45) / q) - i, round((-BACK - 0.35) / q) - j); if (!free(x, z)) continue; if (e === 1 || (e === 2 && (i + j) % 2)) stone(x, z, navy()); else if (e > 3) { const a = (i + 2) % 5, b = (j + 3) % 5, d = abs(a - 2) + abs(b - 2); if (d === 0) stone(x, z, red()); else if (d === 1) stone(x, z, navy(), 0.8); } }
    add(m.mesh('floor', MAT.stone, null, false));
    // the heat climbs through the thick floor: a hot band in the cut whose upper edge rises
    { const n = 60, P = [], K = [], tri = [], wave = Array.from({ length: n + 1 }, (_, i) => 0.5 + 0.5 * noise(i * 0.33, 4)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * (i / n); for (const v of [0, 0.5, 1]) { P.push(x, ROOF, 0.012); K.push(...mixed('#e2503f', '#f6b3a4', v ** 0.8).toArray()); } if (i) { const a = 3 * i - 3; tri.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(tri); const m = add(as('floor', new THREE.Mesh(g, MAT.stone))); m.receiveShadow = true;
      acts.push((t) => { const s = t < 1 ? 1 : clamp((t - 1.04) / 0.6); m.visible = t > 1.02; for (let i = 0; i <= n; i++) { const y = ROOF + (TOP - ROOF) * max(0.02, s - 0.45 * wave[i] * s * (1 - s) * 2); g.attributes.position.setY(3 * i + 1, (ROOF + y) / 2); g.attributes.position.setY(3 * i + 2, y); } }); }
  }

  // ---- the wall on the right: stones, hollow tiles, plaster
  {
    const s = new Bag(), stones = ['#f6efdf', '#e3d8c0'];
    cut('wall', rect(FLUE[1], 0, WALL, HIGH), '#cfc2a8', { z: -0.01, ink: 0 }); courses(s, { at: (x, y) => V(x, y, -0.02), u: X, n: Z, y0: 0, y1: HIGH, high: 0.43, long: 0.56, wild: 0.5, tints: stones, spans: all(FLUE[1] + 0.02, WALL), out: 0.03, soft: 0, gap: 0.05 }); add(s.mesh('wall', MAT.stone, HAIR, false));
    line('wall', [[FLUE[1], 0, 0.012], [WALL, 0, 0.012], [WALL, HIGH, 0.012], [FLUE[1], HIGH, 0.012]], 1.3);
    const o = new Bag(), big = { high: 0.5, long: 0.95, wild: 0.5, out: 0.06, soft: 0.03, tints: ['#eadfc6', '#cfc0a0'] }, m = color('#a99c84');
    o.face([V(WALL, 0, 0), V(WALL, 0, OUT), V(WALL, HIGH, OUT), V(WALL, HIGH, 0)], X, m); courses(o, { ...big, at: (z, y) => V(WALL, y, z), u: Z, n: X, y0: 0, y1: HIGH, spans: all(OUT, 0) });
    o.face([V(FLUE[1], HIGH - 0.03, 0), V(WALL, HIGH - 0.03, 0), V(WALL, HIGH - 0.03, OUT), V(FLUE[1], HIGH - 0.03, OUT)], Y, m); for (let z = 0; z > OUT + 0.1; z -= 0.77) for (const [a, b] of [[FLUE[1], 6.3], [6.3, WALL]]) o.brick(V((a + b) / 2, HIGH - 0.03, z - 0.385), X, Z, Y, (b - a) / 2 - 0.02, 0.365, 0.05, 0.02, mixed(...stones, chance()));
    add(o.mesh('wall', MAT.stone, THIN));

    // hollow tiles: the first stack of them cut open, the others whole, open on top
    const [a, b] = FLUE, clay = () => mixed('#dc8468', '#c4664d', chance()), t = new Bag(), f = new Bag(), n = 5, h = (HIGH - TOP) / n, cols = 6, w = (DEEP - 0.04 - BACK) / cols;
    const soot = (y) => mixed('#4b302a', '#8a5a4a', 0.35 + 0.5 * step(ROOF, HIGH, y));
    for (let i = 0; i < n; i++) { const y0 = TOP + i * h, y1 = y0 + h; for (const [p, q] of [[a, a + CLAY], [b - CLAY, b]]) f.brick(V((p + q) / 2, (y0 + y1) / 2, -0.02), X, Y, Z, CLAY / 2, h / 2 - 0.012, 0.03, 0, color('#eda58c'));
      const dark = [soot(y0), soot(y0), soot(y1), soot(y1)]; f.face([V(a + CLAY, y0, DEEP), V(b - CLAY, y0, DEEP), V(b - CLAY, y1 - 0.02, DEEP), V(a + CLAY, y1 - 0.02, DEEP)], Z, dark); for (const [x, d] of [[b - CLAY, -1], [a + CLAY, 1]]) f.face([V(x, y0, 0), V(x, y0, DEEP), V(x, y1 - 0.02, DEEP), V(x, y1 - 0.02, 0)], V(d, 0, 0), dark.map((c) => c.clone().lerp(color('#c98a75'), 0.25)));
      line('flue', [[a + CLAY, y1, DEEP + 0.01], [b - CLAY, y1, DEEP + 0.01], [b - CLAY, y1, 0]], 0.9, '#2a1a18'); }
    f.face([V(a + CLAY, ROOF, DEEP), V(b, ROOF, DEEP), V(b, TOP, DEEP), V(a + CLAY, TOP, DEEP)], Z, soot(ROOF)); add(f.mesh('flue', MAT.clay, HAIR, false));
    line('flue', [[a, TOP, 0.014], [a, HIGH, 0.014], [a + CLAY, HIGH, 0.014], [a + CLAY, TOP, 0.014]], 1.2, INK, true); line('flue', [[b, TOP, 0.014], [b, HIGH, 0.014], [b - CLAY, HIGH, 0.014], [b - CLAY, TOP, 0.014]], 1.2, INK, true);
    const holes = [[0, DEEP], ...Array.from({ length: cols }, (_, i) => [DEEP - 0.04 - i * w, DEEP - 0.04 - (i + 1) * w])];
    holes.forEach(([z0, z1], k) => { const c = clay(), k0 = k ? CLAY : 0, inner = [a + CLAY, b - CLAY, z0 - k0, z1 + (k ? CLAY : 0)]; for (const [p, q, r, s] of [[a, a + CLAY, z0, z1], [b - CLAY, b, z0, z1], ...(k ? [[a + CLAY, b - CLAY, z0, z0 - CLAY], [a + CLAY, b - CLAY, z1 + CLAY, z1]] : [[a, b, DEEP, DEEP - 0.04]])]) t.face([V(p, HIGH, r), V(q, HIGH, r), V(q, HIGH, s), V(p, HIGH, s)], Y, c);
      if (k) { t.face([V(inner[0], HIGH - 0.25, inner[2]), V(inner[1], HIGH - 0.25, inner[2]), V(inner[1], HIGH - 0.25, inner[3]), V(inner[0], HIGH - 0.25, inner[3])], Y, color('#33211f')); for (const [x, d] of [[inner[0], 1], [inner[1], -1]]) t.face([V(x, HIGH, inner[2]), V(x, HIGH, inner[3]), V(x, HIGH - 0.25, inner[3]), V(x, HIGH - 0.25, inner[2])], V(d, 0, 0), color('#8a5a4a')); t.face([V(inner[0], HIGH, inner[3]), V(inner[1], HIGH, inner[3]), V(inner[1], HIGH - 0.25, inner[3]), V(inner[0], HIGH - 0.25, inner[3])], Z, color('#7a4c3f'));
        line('flue', [[inner[0], HIGH + 0.004, inner[2]], [inner[1], HIGH + 0.004, inner[2]], [inner[1], HIGH + 0.004, inner[3]], [inner[0], HIGH + 0.004, inner[3]]], 0.9, INK, true); }
      line('flue', [[a, HIGH + 0.004, z1], [b, HIGH + 0.004, z1]], 1);
      if (k < 4) for (let i = 2; i < n; i++) { const y0 = TOP + i * h, z = (z0 + z1) / 2, half = abs(z0 - z1) / 2; t.brick(V(a + 0.02, y0 + h / 2, z), Z, Y, minus(X), half - 0.012, h / 2 - 0.012, 0.03, 0.012, clay()); const rake = []; for (let r = 0; r < 4; r++) { const y = y0 + h * (0.2 + 0.2 * r); rake.push(...chain(Array.from({ length: 9 }, (_, m) => V(a - 0.016, y + 0.035 * sin(m * 1.57), z - half * 0.8 + (half * 1.6 * m) / 8)))); } add(as('flue', lines(rake, stroke(0.8, '#8f4a3a', 0.0006)))); } });
    add(t.mesh('flue', MAT.clay, HAIR));

    // the plaster on it, broken off above in front so that one sees the tiles
    const edge = [[0, 4.5], [-0.35, 4.68], [-0.62, 5.05], [-1.05, 5.2], [-1.3, 5.65], [-1.72, 5.85], [-1.95, 6.3], [-2.4, HIGH]], sheet = [[0, TOP], ...edge, [BACK, HIGH], [BACK, TOP]], p = new Bag(), shape = THREE.ShapeUtils.triangulateShape(sheet.map(([z, y]) => new THREE.Vector2(z, y)), []);
    for (const tri of shape) p.face(tri.map((i) => V(FACE, sheet[i][1], sheet[i][0])), minus(X), color('#f8edd3')); edge.slice(1).forEach(([z, y], i) => { const [z0, y0] = edge[i]; p.face([V(FACE, y0, z0), V(FACE, y, z), V(a, y, z), V(a, y0, z0)], V(0, 1, 1).normalize(), color('#e6d6b6')); }); p.face([V(FACE, HIGH, -2.4), V(a, HIGH, -2.4), V(a, HIGH, BACK), V(FACE, HIGH, BACK)], Y, color('#fdf8ea')); add(p.mesh('wall', MAT.stone, null)); line('wall', edge.map(([z, y]) => [FACE - 0.004, y, z]), 1.2); line('wall', [[FACE, HIGH, -2.4], [FACE, HIGH, BACK], [FACE, TOP, BACK]], 1.1);
    cut('wall', rect(FACE, TOP, a, 4.5), '#fdf6e4');
    for (const [y, c, k] of [[3.3, '#b8604c', 2.2], [3.4, '#b8604c', 0.9]]) line('wall', [[FACE - 0.004, y, 0], [FACE - 0.004, y, BACK]], k, c, false, 0.0006);
  }

  // ---- the back wall and the low wall on the left
  const profile = [[-4.6, 3.4], [-3.72, 3.55], [-3.2, 3.65], [-2.7, 4.05], [-1.9, 4.15], [-1.45, 4.55], [-0.6, 4.7], [-0.1, 5.15], [0.9, 5.25], [1.3, 5.7], [2.2, 5.8], [2.65, 6.2], [3.6, 6.3], [3.95, HIGH], [WALL, HIGH]];
  {
    const b = new Bag(), inner = profile.filter(([x]) => x >= LEFT[1] && x < FACE).concat([[FACE, HIGH]]), poly = [[LEFT[1], TOP], [FACE, TOP], ...inner.toReversed()];
    for (const tri of THREE.ShapeUtils.triangulateShape(poly.map(([x, y]) => new THREE.Vector2(x, y)), [])) b.face(tri.map((i) => V(poly[i][0], poly[i][1], BACK)), Z, color('#f6ead0'));
    b.face([V(LEFT[0], LEFTTOP - 0.03, BACK), V(LEFT[1], LEFTTOP - 0.03, BACK), V(LEFT[1], 3.55, BACK), V(LEFT[0], LEFTTOP, BACK)], Z, color('#f6ead0'));
    const topAt = (x) => { let i = 0; while (i < profile.length - 2 && x > profile[i + 1][0]) i++; const [[a, p], [c, q]] = [profile[i], profile[i + 1]]; return p + ((q - p) * (x - a)) / (c - a); };
    profile.slice(1).forEach(([x, y], i) => { const [p, q] = profile[i], n = V(q - y, x - p, 0).normalize(); b.face([V(p, q, BACK), V(x, y, BACK), V(x, y, OUT), V(p, q, OUT)], n, mixed('#efe5cf', '#dccfb2', chance())); });
    const poly2 = [[LEFT[0], 0], [WALL, 0], ...profile.toReversed()]; for (const tri of THREE.ShapeUtils.triangulateShape(poly2.map(([x, y]) => new THREE.Vector2(x, y)), [])) b.face(tri.map((i) => V(poly2[i][0], poly2[i][1], OUT)), minus(Z), color('#a99c84'));
    add(b.mesh('wall', MAT.stone, null));
    line('wall', inner.map(([x, y]) => [x, y, BACK + 0.004]), 1.3); line('wall', profile.map(([x, y]) => [x, y, OUT]), 1.2); for (const [x, y] of profile.slice(1, -2)) line('wall', [[x, y, BACK], [x, y, OUT]], 0.8);
    line('wall', [[LEFT[1], TOP, BACK + 0.004], [FACE, TOP, BACK + 0.004]], 1);
    const o = new Bag(); courses(o, { at: (x, y) => V(x, y, OUT), u: X, n: minus(Z), y0: 0, y1: HIGH, high: 0.5, long: 0.95, wild: 0.5, out: 0.06, soft: 0.03, tints: ['#eadfc6', '#cfc0a0'], spans: (_, y) => { let x = LEFT[0]; while (x < WALL && topAt(x) < y - 0.03) x += 0.1; return x < WALL - 0.3 ? [[x, WALL]] : []; } }); add(o.mesh('wall', MAT.stone, THIN));
    // painted: a red foot line and plain fields
    for (const [y, k] of [[3.3, 2.2], [3.4, 0.9]]) line('wall', [[LEFT[1], y, BACK + 0.005], [FACE, y, BACK + 0.005]], k, '#b8604c', false, 0.0006);
    for (const [p, q, y] of [[-1.15, 0.55, 4.4], [0.95, 2.45, 5.05], [2.85, 4.45, 5.6]]) for (const [d, k] of [[0, 1.8], [0.1, 0.8]]) line('wall', [[p + d, 3.6 + d, BACK + 0.005], [q - d, 3.6 + d, BACK + 0.005], [q - d, y - d, BACK + 0.005], [p + d, y - d, BACK + 0.005]], k, k > 1 ? '#b8604c' : '#5c7a9c', true, 0.0006);
  }
  {
    const [a, b] = LEFT, s = new Bag(), stones = ['#f6efdf', '#e3d8c0'];
    cut('wall', rect(a, CROWN, b, LEFTTOP - 0.03), '#cfc2a8', { z: -0.01, ink: 0 }); courses(s, { at: (x, y) => V(x, y, -0.02), u: X, n: Z, y0: CROWN, y1: LEFTTOP, high: 0.42, long: 0.5, wild: 0.4, tints: stones, spans: all(a, b), out: 0.03, soft: 0, gap: 0.05 }); add(s.mesh('wall', MAT.stone, HAIR, false));
    line('wall', rect(a, CROWN, b, LEFTTOP).map(([x, y]) => [x, y, 0.012]), 1.3, INK, true);
    const o = new Bag(), m = color('#a99c84'), z1 = BACK; o.face([V(a, 0, FIREBACK), V(a, 0, OUT), V(a, LEFTTOP, OUT), V(a, LEFTTOP, FIREBACK)], minus(X), m); o.face([V(a, FIRETOP, 0), V(a, FIRETOP, FIREBACK), V(a, LEFTTOP, FIREBACK), V(a, LEFTTOP, 0)], minus(X), color('#dccfb2'));
    courses(o, { at: (z, y) => V(a, y, z), u: Z, n: minus(X), y0: 0, y1: LEFTTOP, high: 0.5, long: 0.95, wild: 0.5, out: 0.06, soft: 0.03, tints: ['#eadfc6', '#cfc0a0'], spans: all(OUT, FIREBACK) });
    o.face([V(a, LEFTTOP - 0.03, 0), V(b, LEFTTOP - 0.03, 0), V(b, LEFTTOP - 0.03, z1), V(a, LEFTTOP - 0.03, z1)], Y, m); for (let z = 0; z > z1 + 0.1; z -= 0.6875) for (const [p, q] of [[a, -4.14], [-4.14, b]]) o.brick(V((p + q) / 2, LEFTTOP - 0.03, z - 0.344), X, Z, Y, (q - p) / 2 - 0.02, 0.32, 0.05, 0.02, mixed(...stones, chance()));
    o.face([V(b, TOP, 0), V(b, TOP, BACK), V(b, LEFTTOP, BACK), V(b, LEFTTOP, 0)], X, color('#f8edd3')); add(o.mesh('wall', MAT.stone, THIN));
  }

  // ---- the furnace: bricks, an arch in front of the fire, its way under the wall
  {
    const [a, b] = FIRE, bricks = ['#d97c62', '#bd5c46'], s = new Bag(), o = new Bag(), ring = 0.36, { z: zc, r, y: yc } = ARCH;
    cut('fire', rect(a, CROWN, b, FIRETOP), '#c98f7c', { z: -0.01, ink: 0 }); courses(s, { at: (x, y) => V(x, y, -0.02), u: X, n: Z, y0: CROWN, y1: FIRETOP, high: 0.2, long: 0.58, tints: ['#f3bba7', '#e79f88'], spans: all(a, b), out: 0.03, soft: 0, gap: 0.035 }); add(s.mesh('fire', MAT.clay, HAIR, false)); line('fire', rect(a, CROWN, b, FIRETOP).map(([x, y]) => [x, y, 0.012]), 1.3, INK, true);
    const m = color('#8a4a3b');
    // the side one feeds it from, with the arch
    const n = 24, from = Math.asin(-zc / (r + ring)), way = (R, w) => [zc + R * sin(w), yc + R * cos(w)]; // w: 0 on top, to us it is more than 0
    const back = -PI / 2, face = [[0, FIRETOP], [0, yc + sqrt((r) ** 2 - zc ** 2)], ...Array.from({ length: n + 1 }, (_, i) => way(r, Math.asin(-zc / r) + (back - Math.asin(-zc / r)) * (i / n))), [zc - r, 0], [FIREBACK, 0], [FIREBACK, FIRETOP]];
    for (const tri of THREE.ShapeUtils.triangulateShape(face.map(([z, y]) => new THREE.Vector2(z, y)), [])) o.face(tri.map((i) => V(a, face[i][1], face[i][0])), minus(X), m);
    courses(o, { at: (z, y) => V(a, y, z), u: Z, n: minus(X), y0: 0, y1: FIRETOP, high: 0.2, long: 0.52, tints: bricks, soft: 0.015, spans: (y0, y1) => { const R = r + ring, half = y0 >= yc ? (y0 > yc + R ? 0 : sqrt(R ** 2 - (y0 - yc) ** 2)) : R; const out = [[FIREBACK, zc - half]]; if (zc + half < 0) out.push([zc + half, 0]); return !half ? [[FIREBACK, 0]] : out; } });
    { const k = 17, w0 = -PI / 2, w1 = from + 0.03, d = (w1 - w0) / k; for (let i = 0; i < k; i++) { const w = w0 + (i + 0.5) * d, [z, y] = way(r + ring / 2, w), u = V(0, -sin(w), cos(w)), v = V(0, cos(w), sin(w)); o.brick(V(a, y, z), u, v, minus(X), ((r + ring / 2) * d) / 2 - 0.018, ring / 2 - 0.01, 0.1, 0.02, mixed('#e58d70', '#cf6d54', chance())); } for (let j = 0; j < 3; j++) o.brick(V(a, (j + 0.5) * (yc / 3), zc - r - ring / 2), Z, Y, minus(X), ring / 2 - 0.01, yc / 6 - 0.018, 0.1, 0.02, mixed('#e58d70', '#cf6d54', chance())); }
    // its back and its top of large flat tiles
    o.face([V(a, 0, FIREBACK), V(b, 0, FIREBACK), V(b, FIRETOP, FIREBACK), V(a, FIRETOP, FIREBACK)], minus(Z), m); courses(o, { at: (x, y) => V(x, y, FIREBACK), u: X, n: minus(Z), y0: 0, y1: FIRETOP, high: 0.2, long: 0.52, tints: bricks, soft: 0.015, spans: all(a, b) });
    o.face([V(a, FIRETOP, 0), V(b, FIRETOP, 0), V(b, FIRETOP, FIREBACK), V(a, FIRETOP, FIREBACK)], Y, m); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const w = (b - a) / 4, d = -FIREBACK / 5; o.brick(V(a + (i + 0.5) * w, FIRETOP, -(j + 0.5) * d), X, Z, Y, w / 2 - 0.02, d / 2 - 0.02, 0.07, 0.02, mixed('#dc8468', '#c4664d', chance())); }
    add(o.mesh('fire', MAT.clay, HAIR));
    // the vault from inside, black with soot
    const v = new Bag(), rows = 16, w1 = Math.asin(-zc / r), xs = [a, -6.2, -5.5, b, LEFT[1]], at = (i) => (i === 0 ? [zc - r, 0] : way(r, back + ((w1 - back) * (i - 1)) / (rows - 1))), joints = [], tone = (x, i) => mixed('#a4604c', '#4a2e29', step(-6.9, -5.6, x) * 0.6 + 0.25 * (i / rows) + 0.12 * chance());
    for (let i = 0; i < rows; i++) { const [z0, y0] = at(i), [z1, y1] = at(i + 1), N = i ? V(0, yc - (y0 + y1) / 2, zc - (z0 + z1) / 2).normalize() : Z.clone(); if (i < rows) for (let j = 0; j < 4; j++) if (y1 > y0 || i) v.face([V(xs[j], y0, z0), V(xs[j + 1], y0, z0), V(xs[j + 1], y1, z1), V(xs[j], y1, z1)], N, [tone(xs[j], i), tone(xs[j + 1], i), tone(xs[j + 1], i), tone(xs[j], i)]); joints.push(...chain([V(a, y1, z1 + 0.004), V(LEFT[1], y1, z1 + 0.004)])); for (let x = a + 0.3 + (i % 2) * 0.28; x < LEFT[1]; x += 0.56) if (i) joints.push(...chain([V(x, y0, z0 + 0.004), V(x, y1, z1 + 0.004)])); }
    for (let k = 1; k < 4; k++) { const y = (yc * k) / 4; joints.push(...chain([V(a, y, zc - r + 0.004), V(LEFT[1], y, zc - r + 0.004)])); }
    add(v.mesh('hearth', MAT.clay, null, false), as('hearth', lines(joints, stroke(0.8, '#2f1d1a', 0.0004)))); line('hearth', Array.from({ length: rows }, (_, i) => { const [z, y] = at(i + 1); return [LEFT[1], y, z]; }), 1.2);
  }

  // ---- the wood, and the fire on it
  {
    const log = (p, q, r) => { const g = new THREE.Group(), L = p.distanceTo(q), n = 18, pos = [], col = [], tri = [], end = new Bag(), T = q.clone().sub(p).normalize(), A = V(0, 1, 0).addScaledVector(T, -T.y).normalize(), B = T.clone().cross(A); for (let i = 0; i <= 8; i++) for (let j = 0; j < n; j++) { const w = (j / n) * 2 * PI, R = r * (1 + 0.1 * noise(3 * cos(w) + p.x * 3, 3 * sin(w), i * 0.4) + 0.07 * (j % 2)), c = p.clone().addScaledVector(T, (L * i) / 8).addScaledVector(A, R * cos(w)).addScaledVector(B, R * sin(w)); pos.push(...c.toArray()); col.push(...mixed('#8a5c3d', '#5f3d2a', j % 2 ? 0.1 : 0.9).toArray()); if (i) { const a = (i - 1) * n + j, b = (i - 1) * n + ((j + 1) % n); tri.push(a, b, a + n, b, b + n, a + n); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(tri); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, MAT.stone); m.castShadow = m.receiveShadow = true; m.add(new THREE.Mesh(geo, THIN)); g.add(m);
      for (const [c, s] of [[p, -1], [q, 1]]) { const o = c.clone().addScaledVector(T, s * 0.004), round = (k) => Array.from({ length: n }, (_, j) => { const w = (j / n) * 2 * PI; return o.clone().addScaledVector(A, k * r * cos(w)).addScaledVector(B, k * r * sin(w)); }); end.face(round(1.02), T.clone().multiplyScalar(s), color('#ecd0a0')); for (const k of [0.35, 0.68]) g.add(lines(chain(round(k), true), stroke(0.8, '#a9814f', 0.0008))); } g.add(end.mesh('wood', MAT.stone, null, false)); add(as('wood', g)); };
    log(V(-6.75, 0.17, -0.42), V(-5.05, 0.17, -0.5), 0.15); log(V(-6.6, 0.17, -0.84), V(-5.0, 0.17, -0.8), 0.15); log(V(-6.8, 0.17, -1.22), V(-5.15, 0.17, -1.15), 0.15); log(V(-6.5, 0.44, -0.55), V(-5.15, 0.42, -0.75), 0.13); log(V(-6.55, 0.44, -1.05), V(-5.25, 0.44, -0.95), 0.12);
    const fire = [paint('#ee5a35', { rough: 0.5, coat: 0.2 }), paint('#ffab57', { rough: 0.5, coat: 0.2 })]; for (const [m, k] of [[fire[0], 0.35], [fire[1], 0.5]]) { m.emissive = m.color.clone(); m.emissiveIntensity = k; }
    /** A tongue of fire: thick below, its tip thin and drawn to the wall, as the smoke is. */
    const tongue = (id, x, y, z, r, h, lean, k) => { const n = 22, m = 16, pos = [], tri = []; for (let i = 0; i <= n; i++) { const s = i / n, R = r * (s < 0.28 ? sqrt(max(0, 1 - ((0.28 - s) / 0.28) ** 2)) : (1 - (s - 0.28) / 0.72) ** 0.85 * (1 + 0.12 * sin(9 * s + k))) + 1e-3, cx = lean * s ** 2 + 0.07 * sin(5.5 * s + k) * s; for (let j = 0; j < m; j++) { const w = (j / m) * 2 * PI; pos.push(cx + R * cos(w), h * s, 0.72 * R * sin(w)); if (i) { const a = (i - 1) * m + j, b = (i - 1) * m + ((j + 1) % m); tri.push(a, a + m, b, b, a + m, b + m); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(tri); const f = solid(g, id === 'core' ? fire[1] : fire[0], { line: id === 'core' ? HAIR : THIN, crease: 3, cast: false }); f.receiveShadow = false; f.position.set(x, y, z); add(as(id, f)); acts.push((t) => { f.visible = t > 0.04; const up = t < 0.03 ? 1 : max(0.05, step(0.04, 0.32 + 0.08 * sin(k * 3), t)); f.scale.set(0.5 + 0.5 * up, up * (1 + 0.09 * sin(14 * t + 2 * k) * step(0.3, 0.5, t) * (1 - abs(2 * ((t % 1) - 0.5)) ** 6)), 0.5 + 0.5 * up); }); };
    for (const [i, a] of [[-6.4, 0.3, -0.5, 0.2, 0.72, 0.16], [-6.05, 0.28, -0.4, 0.24, 1.02, 0.24], [-5.68, 0.3, -0.42, 0.23, 0.92, 0.3], [-5.36, 0.32, -0.5, 0.17, 0.62, 0.26], [-6.2, 0.4, -0.95, 0.24, 1.1, 0.24], [-5.75, 0.4, -1.0, 0.24, 1.12, 0.3], [-5.4, 0.4, -1.0, 0.18, 0.8, 0.3]].entries()) tongue('flames', ...a, i);
    for (const [i, a] of [[-6.36, 0.26, -0.33, 0.1, 0.38, 0.08], [-6.0, 0.24, -0.2, 0.13, 0.6, 0.14], [-5.64, 0.26, -0.23, 0.12, 0.52, 0.16], [-5.33, 0.28, -0.36, 0.085, 0.34, 0.12]].entries()) tongue('core', ...a, i + 0.5);
  }

  // ---- the tub and its water
  {
    const { x0: a, x1: b, wall: w, top, bed, back, level } = POOL, il = a + w, ir = b - w, steps = [[il + 0.55, 3.43], [il + 1.1, 3.09]];
    const inside = [[il, top], [il, steps[0][1]], [steps[0][0], steps[0][1]], [steps[0][0], steps[1][1]], [steps[1][0], steps[1][1]], [steps[1][0], bed], [ir, bed], [ir, top]], ring = [[a, TOP], [b, TOP], [b, top], ...inside.toReversed(), [a, top]];
    const white = paint('#efece6', { rough: 0.45, coat: 0.3 }), g = (pts, d, z) => { const e = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }); e.translate(0, 0, z - d); return e; };
    add(as('tub', solid(g(ring, -back - w, 0), white, { crease: 0.3 })), as('tub', solid(g(rect(a, TOP, b, top), w, back + w), white, { crease: 0.3 })));
    // the cut: rough mortar inside, a smooth lining along the water
    const d = 0.075, lining = [[il - d, top], [il - d, steps[0][1] - d], [steps[0][0] - d, steps[0][1] - d], [steps[0][0] - d, steps[1][1] - d], [steps[1][0] - d, steps[1][1] - d], [steps[1][0] - d, bed - d], [ir + d, bed - d], [ir + d, top]]; line('tub', lining.map(([x, y]) => [x, y, 0.006]), 1);
    { const c = [...inside, ...lining.toReversed()]; cut('tub', c, '#eeb7a4', { z: 0.004, ink: 0 }); }
    const bits = [], inShape = (x, y) => (x < il - 0.12 && x > a + 0.05) || (x > ir + 0.12 && x < b - 0.05) || (y < bed - 0.1) || (x < steps[0][0] - 0.12 && y < steps[0][1] - 0.12) || (x < steps[1][0] - 0.12 && y < steps[1][1] - 0.12); for (let i = 0; i < 420; i++) { const x = a + (b - a) * chance(), y = TOP + 0.04 + (top - TOP - 0.08) * chance(); if (inShape(x, y)) bits.push(...chain([V(x - 0.02, y, 0.005), V(x + 0.02, y + 0.015, 0.005)])); } add(as('tub', lines(bits, stroke(1.6, '#b9b2a6', 0.0008))));
    // two steps up to it outside
    add(as('tub', solid(g([[a - 0.8, TOP], [a, TOP], [a, TOP + 0.92], [a - 0.4, TOP + 0.92], [a - 0.4, TOP + 0.46], [a - 0.8, TOP + 0.46]], 2.1, -0.0), white, { crease: 0.3 })));
    // the edges of the steps and of the rim, and joints between its slabs
    for (const [x, y, z] of [[a - 0.8, TOP + 0.46, -2.1], [a - 0.4, TOP + 0.46, -2.1], [a - 0.4, TOP + 0.92, -2.1], [a, TOP + 0.92, -2.1], [a - 0.8, TOP, -2.1], [a, top, back], [b, top, back], [il, top, back + w], [ir, top, back + w]]) line('tub', [[x, y, 0], [x, y, z]], 1);
    line('tub', [[il, top, back + w], [ir, top, back + w]], 1); line('tub', [[a, top, back], [b, top, back]], 1); for (const z of [-1.05, -2.1]) for (const [p, q] of [[a, il], [ir, b]]) line('tub', [[p, top, z], [q, top, z]], 0.8, '#8b8f9c');
    // the water: its front a little behind the cut, its top
    const front = [[il, level], [il, steps[0][1]], ...inside.slice(2, 7), [ir, level]], F = -0.05, f = new Bag(), nx = 40, floorAt = (x) => (x < steps[0][0] ? steps[0][1] : x < steps[1][0] ? steps[1][1] : bed), blue = (y) => mixed('#5f93ea', '#a9ccfb', step(bed, level, y));
    const xs = [il, il + 0.27, steps[0][0], steps[0][0] + 0.27, steps[1][0], ...Array.from({ length: 12 }, (_, i) => steps[1][0] + ((ir - steps[1][0]) * (i + 1)) / 12)];
    for (let i = 0; i < xs.length - 1; i++) { const y0 = floorAt((xs[i] + xs[i + 1]) / 2); for (let j = 0; j < 4; j++) { const p = y0 + ((level - y0) * j) / 4, q = y0 + ((level - y0) * (j + 1)) / 4; f.face([V(xs[i], p, F), V(xs[i + 1], p, F), V(xs[i + 1], q, F), V(xs[i], q, F)], Z, [blue(p), blue(p), blue(q), blue(q)]); } }
    const nz = 10, pale = (x, z) => mixed('#8fbbf7', '#c3dcfd', 0.5 + 0.5 * noise(x * 1.4, z * 2.6, 5)); for (let i = 0; i < 24; i++) for (let j = 0; j < nz; j++) { const X0 = il + ((ir - il) * i) / 24, X1 = il + ((ir - il) * (i + 1)) / 24, z0 = F + ((back + w - F) * j) / nz, z1 = F + ((back + w - F) * (j + 1)) / nz; f.face([V(X0, level, z0), V(X1, level, z0), V(X1, level, z1), V(X0, level, z1)], Y, [pale(X0, z0), pale(X1, z0), pale(X1, z1), pale(X0, z1)]); }
    add(f.mesh('bath', MAT.wet, null, false)); line('bath', [[il, level, F + 0.004], [ir, level, F + 0.004]], 1.2);
    for (const [x, z, l] of [[0.2, -0.7, 0.7], [1.7, -1.1, 0.9], [-0.7, -1.5, 0.6], [0.7, -2.0, 0.8], [2.2, -2.3, 0.6], [2.4, -0.5, 0.45]]) line('bath', Array.from({ length: 9 }, (_, i) => [x + (l * i) / 8, level + 0.004, z + 0.05 * sin((i / 8) * PI * 2)]), 1, '#5b8be0', false, 0.0006);
    // it takes up warmth from below: a warm band whose upper edge rises
    const n = 16, P = [], K = [], tri = [], own = []; for (let i = 0; i < xs.length - 1; i++) { const y0 = floorAt((xs[i] + xs[i + 1]) / 2), at = P.length / 3; for (const x of [xs[i], xs[i + 1]]) for (let j = 0; j < 4; j++) { P.push(x, y0 + ((level - 0.02 - y0) * j) / 3, F + 0.012); own.push([y0, j / 3]); K.push(...mixed('#ea7f86', '#93b2f2', step(bed - 0.1, level, y0 + ((level - y0) * j) / 3)).toArray()); } for (let j = 0; j < 3; j++) tri.push(at + j, at + 4 + j, at + 1 + j, at + 1 + j, at + 4 + j, at + 5 + j); }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); wg.setIndex(tri); const warm = add(as('bath', new THREE.Mesh(wg, MAT.wet)));
    acts.push((t) => { warm.visible = t > 1.5; const s = t < 1 ? 1 : max(0.02, step(1.5, 1.95, t)); own.forEach(([y0, v], i) => wg.attributes.position.setY(i, y0 + (level - 0.02 - y0) * v * s)); });
  }

  // ---- the hot smoke: clouds between the stacks, up the hollow tiles and out on top, and arrows that say which way
  {
    const tint = (open) => mixed('#4f4546', '#bdb2ae', step(0.15, 0.85, open)), pale = (open) => mixed('#6d6a72', '#d6d4d5', step(0.15, 0.8, open)), when = (x) => 0.22 + 0.4 * clamp((x + 5) / 10.4);
    const grow = (o, from, start, long = 0.12) => { o.geometry.translate(-from.x, -from.y, -from.z); o.position.copy(from); add(o); acts.push((t) => { o.visible = t > start; o.scale.setScalar(t < 0.02 ? 1 : max(0.05, step(start, start + long, t))); }); };
    seed = 71;
    { const b = []; for (let i = 0; i < 16; i++) b.push([-4.9 + i * 0.095, 1.08 + 0.3 * chance(), -0.8 + 0.5 * (chance() - 0.5), 0.14 + 0.13 * chance()]); grow(cloud('air', b, 0.08, tint), V(-4.95, 1.1, -0.8), when(-4.9)); }
    for (const [z, two, h, big] of [[-1.42, 1, 0.09, 1.3], [-2.67, 2, 0.13, 1.2], [-3.92, 2, 0.2, 1.2]]) for (let i = 0; i < MANY; i += two) { const from = FIRST - 0.55 + i * PITCH, b = []; for (let j = 0; j < 11 * two; j++) { const x = from + ((j + 0.5) * PITCH) / 11; if (x < 5.5) b.push([x, 1.2 + 0.16 * sin(2.1 * x + z) + 0.34 * (chance() - 0.5), z + 0.2 * (chance() - 0.5), (0.17 + 0.13 * chance()) * big]); } grow(cloud('air', b, h, tint), V(from, 1.3, z), when(from)); }
    // up inside the wall
    for (let i = 0; i < 5; i++) { const y0 = 1.2 + i * 1.1, b = []; for (let j = 0; j < 12; j++) b.push([MIDDLE + 0.3 * (chance() - 0.5), y0 + (j + 0.5) * 0.092, -0.42, 0.1 + 0.09 * chance()]); grow(cloud('up', b, 0.08, tint), V(MIDDLE, y0, -0.42), 0.62 + 0.045 * i, 0.08); }
    // out on top, from each stack of tiles
    for (const [k, [z, h]] of [[-0.3, 1.0], [-1.8, 0.8], [-3.4, 0.95], [-4.8, 0.7]].entries()) { const b = []; for (let j = 0; j < 26; j++) { const s = j / 25, w = 0.42 * s; b.push([MIDDLE + 0.75 * s ** 1.4 + w * 1.5 * (chance() - 0.5), HIGH + 0.02 + h * s + w * 0.6 * (chance() - 0.5), z + w * (chance() - 0.5), 0.13 + 0.17 * s * (0.5 + 0.9 * chance())]); } grow(cloud('up', b, 0.09, pale), V(MIDDLE, HIGH, z), 0.84 + 0.02 * k, 0.12); }
    const hot = paint('#ff8420', { rough: 0.45, coat: 0.3 }), sway = (x) => ROWS[0] + 0.66 * cos((PI * (x - FIRST)) / PITCH), seg = (id, points, start, o) => { const m = add(as(id, bent(points, hot, o))); m.castShadow = m.receiveShadow = false; acts.push((t) => (m.visible = t < 0.01 ? false : t > start)); };
    const big = { r: 0.12, head: 0.29, long: 0.5 }, low = 0.85;
    const run = (a, b, start) => seg('air', Array.from({ length: 19 }, (_, i) => { const x = a + ((b - a) * i) / 18; return V(x, low, sway(x)); }), start, big);
    seg('air', [V(-4.95, 0.95, -0.4), V(-4.4, 0.9, -0.35), V(-3.65, low, -0.2)], when(-4), big);
    for (const i of [0, 2]) run(FIRST + (i + 0.7) * PITCH, FIRST + (i + 2.32) * PITCH, when(FIRST + (i + 2) * PITCH));
    seg('air', [...Array.from({ length: 13 }, (_, i) => { const x = FIRST + (4.7 + (1.3 * i) / 12) * PITCH; return V(x, low, sway(x)); }), V(FIRST + 6.35 * PITCH, low + 0.1, -0.14), V(MIDDLE, 1.6, -0.14), V(MIDDLE, 2.45, -0.14)], 0.62, big);
    for (const [y, start] of [[2.8, 0.7], [4.95, 0.8]]) seg('up', [0, 0.65, 1.4].map((d) => V(MIDDLE, y + d, -0.06)), start, { r: 0.11, head: 0.26, long: 0.48 });
  }

  const names = [
    { id: 'fire', at: V(-5.8, 2.3, 0.02), dx: -90, dy: -90, near: 11 },
    { id: 'stacks', at: V(FIRST + 3 * PITCH, 0.6, -0.5), dx: -60, dy: 110, near: 9 },
    { id: 'floor', at: V(-2.9, 2.3, 0.03), dx: -190, dy: -150, near: 11 },
    { id: 'wall', at: V(FACE, 4.3, -2.6), dx: 20, dy: -190, near: 14 },
    { id: 'flue', at: V(FLUE[1] - CLAY - 0.02, 4.6, -0.22), dx: 150, dy: 0, near: 9 },
    { id: 'bath', at: V(1.6, 3.35, -0.03), dx: -150, dy: -160, near: 11 },
    { id: 'air', at: V(-4.35, 1.1, -0.4), dx: 30, dy: 130, near: 9 },
  ];
  return {
    model, steps: 2, floor: LOW, view: { yaw: -0.42, pitch: 0.25, dist: 29.3, look: V(-0.25, 3.15, -1.9), reach: 8.6 },
    lit: { flames: 0.1, core: 0.1, air: 0.06, up: 0.06, bath: 0.15, floor: 0.12 }, times: [3000, 2600],
    small: { hearth: { at: V(-4.75, 0.45, -1.3), room: 0.4 }, tub: { at: V(3.2, 3.35, 0.01), room: 0.3 } },
    simplified: 'The roof and the front wall are left out. A real bath was much wider and stood on many more stacks. A boiler over the fire heated its water. The walls on the left and at the back are cut off low so that one can look in. Red shows heat and is not the real colour of a warm floor or of warm water.',
    pose(t) { for (const act of acts) act(t); },
    names: () => names,
  };
}
