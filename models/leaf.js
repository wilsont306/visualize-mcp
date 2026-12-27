// A block cut out of a green leaf, and beside it one of its pores seen from below. Its moments are the steps of the picture: 0 dawn, the pore
// shut; 1 light, the pore opens; 2 carbon dioxide drifts in; 3 water comes through the vein; 4 sugar is made; 5 sugar and oxygen leave; 6 dry, shut.
import { THREE, V, paint, solid } from './kit/kit.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, step } from './kit/field.js';
import { lines, stroke, chain, THIN, HAIR, RIM } from './kit/parts.js';
const { PI, sin, cos, hypot, max, min, abs, sign, floor, exp } = Math;

// ---- the places of the textbook page, in units of the model: the block goes from -7 to 3 and from -5 to 5, the cut is at z = 0
const K = 0.625, X = (x) => -7 + K * x, Y = (y) => K * (y - 8);
const LEFT = -7, RIGHT = 3, DEEP = 4.4;
const SKIN_UP = [Y(13.9), Y(15.7)], TOP = Y(16.1), SKIN_LOW = [Y(0), Y(1.7)], PORE = X(11);
const AIR = V(X(11), Y(4.25), 0); // an air space that lies open to the eye

let seed = 7; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = (a, b) => a + (b - a) * chance();
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
/** Soft bumps from -1 to 1. */
const noise = (x, y, z = 0) => { const i = floor(x), j = floor(y), k = floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hash(i + a, j + b, k + c); return 2 * L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w) - 1; };
const rgb = (c) => new THREE.Color(c), mixed = (a, b, t) => rgb(a).lerp(rgb(b), clamp(t)), pow = (v, e) => sign(v) * abs(v) ** e, range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const soft = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.5, side: THREE.DoubleSide, ...o });

/** What has one id and one paint, gathered into one mesh. */
class Bag {
  parts = [];
  /** A sheet of nu by nv: at(u, v) → place, tint(place, u, v) → colour. from: a place it looks away from, for its ink line. */
  sheet(nu, nv, at, tint, from = null) {
    const P = [], C = [], T = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i / nu, j / nv); P.push(p.x, p.y, p.z); C.push(...tint(p, i / nu, j / nv).toArray()); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; T.push(a, b, c, b, d, c); }
    return this.raw(P, C, T, from);
  }
  raw(P, C, T, from = null) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(T); g = mergeVertices(g, 1e-4);
    const I = g.index.array, tri = []; for (let i = 0; i < I.length; i += 3) if (I[i] !== I[i + 1] && I[i + 1] !== I[i + 2] && I[i] !== I[i + 2]) tri.push(I[i], I[i + 1], I[i + 2]);
    const Q = g.attributes.position.array; if (from) { let s = 0; const p = (k) => V(Q[3 * k], Q[3 * k + 1], Q[3 * k + 2]); for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [p(tri[i]), p(tri[i + 1]), p(tri[i + 2])]; s += b.clone().sub(a).cross(c.sub(a)).dot(a.sub(from)); } if (s < 0) for (let i = 0; i < tri.length; i += 3) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]]; }
    g.setIndex(tri); g.computeVertexNormals(); this.parts.push(g); return this;
  }
  /** A flat piece: its outline and holes as [a, b], put in place by to(a, b). */
  flat(outline, holes, to, color) { const s = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b))); s.holes = holes.map((h) => new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b)))); const g = new THREE.ShapeGeometry(s), p = g.attributes.position, P = [], C = []; for (let i = 0; i < p.count; i++) { P.push(...to(p.getX(i), p.getY(i)).toArray()); C.push(...color.toArray()); } return this.raw(P, C, [...g.index.array]); }
  mesh(id, mat, { hull = null, cast = true } = {}) {
    const P = [], C = [], N = [], T = []; for (const g of this.parts) { const o = P.length / 3; for (const v of g.attributes.position.array) P.push(v); for (const v of g.attributes.color.array) C.push(v); for (const v of g.attributes.normal.array) N.push(v); for (const i of g.index.array) T.push(i + o); }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['color', C], ['normal', N]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(T);
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.userData.id = id; if (hull) m.add(new THREE.Mesh(g, hull)); return m;
  }
}

// ---- cells. A body says where its skin is in a direction: a from right over the back (0 to π) to the left and over the front (to 2π), v from foot to top
/** A tall cell with round ends. */
const post = (c, r, h, k) => ({ c, at: (v, a, off = 0) => { const f = (v - 0.5) * PI, R = (r - off) * max(0, cos(f)) ** 0.42, y = (h - off) * pow(sin(f), 0.62), w = 1 + 0.045 * noise(2 * cos(a) + k, 1.1 * y, 2 * sin(a)); return V(c.x + R * w * cos(a) + 0.05 * noise(k, 0.7 * y + k), c.y + y, c.z - R * w * sin(a)); } });
/** A lumpy round cell, with some blunt arms. */
const lump = (c, [rx, ry, rz], k) => ({ c, at: (v, a, off = 0) => { const f = (v - 0.5) * PI, d = V(cos(f) * cos(a), sin(f), -cos(f) * sin(a)), w = 1 + 0.17 * noise(1.35 * d.x + k, 1.35 * d.y, 1.35 * d.z + k) + 0.05 * noise(2.6 * d.x, 2.6 * d.y + k, 2.6 * d.z), R = (r) => r * w - off; return V(c.x + d.x * R(rx), c.y + d.y * R(ry), c.z + d.z * R(rz)); } });
const WALL = 0.085, GREEN = '#86cda3', FAR = '#2f6f63', INSIDE = '#e3f3dc', IN_DEEP = '#a6d4b2', CUT = '#f3f9e6', GRAIN = '#2e9a5f';
const deepTint = (base = GREEN) => (p) => mixed(base, FAR, 0.08 + 0.92 * step(-0.7, -2.9, p.z)); // the farther back, the darker: that is how one sees that it is hollow there

function cells(model) {
  const busy = [5, 6], pals = [1, ...busy].map((copy) => ({ copy, pal: new Bag(), palIn: new Bag() })), sp = new Bag(), spIn = new Bag(), grains = new Bag(), back = new Bag(), palBack = new Bag(), under = new Bag(), underSp = new Bag(), ink = [], fine = [];
  const grain = (x, y, z, rx, ry, rz, turn = 0) => { const c = V(x, y, z), q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), turn); grains.sheet(14, 10, (u, v) => { const a = u * 2 * PI, f = (v - 0.5) * PI; return V(rx * cos(f) * cos(a), ry * sin(f), rz * cos(f) * sin(a)).applyQuaternion(q).add(c); }, (p) => mixed(GRAIN, '#59bd7f', 0.5 + (p.y - y) / (2 * max(rx, ry))), c); };
  /** A cell that the cut goes through: its back half, hollow, with a pale rim. */
  const open = (b, out, inside, nv = 40) => {
    out.sheet(28, nv, (u, v) => b.at(v, u * PI), deepTint(), b.c); inside.sheet(24, nv, (u, v) => b.at(v, u * PI, WALL), (p) => mixed(INSIDE, IN_DEEP, -1.5 * (p.z - b.c.z)));
    const loop = (off) => [...range(nv + 1, (i) => b.at(i / nv, 0, off)), ...range(nv + 1, (i) => b.at(1 - i / nv, PI, off))].map((p) => V(p.x, p.y, 0)), A = loop(0), B = loop(WALL), n = A.length;
    inside.sheet(n, 1, (u, v) => (v ? B : A)[Math.round(u * n) % n], () => rgb(CUT)); ink.push(...chain(A.map((p) => p.setZ(0.006)), true)); fine.push(...chain(B.map((p) => p.setZ(0.004)), true));
  };
  /** A whole cell in front: the grains inside show through its skin as darker spots. */
  const whole = (b, out, spots, under) => { out.sheet(40, 32, (u, v) => b.at(v, u * 2 * PI), deepTint(), b.c);
    range(spots, (i) => { const v = 0.12 + 0.76 * ((i * 0.618) % 1), a = PI + PI * ((i + 0.5) / spots), e = 0.02, p = b.at(v, a), A = b.at(v, a + e).sub(p).normalize(), n = A.clone().cross(b.at(v + e, a).sub(p)).normalize(); if (n.dot(p.clone().sub(b.c)) < 0) n.negate(); const B = n.clone().cross(A).normalize(); under.sheet(10, 6, (u, w) => { const q = u * 2 * PI, f = (w - 0.5) * PI; return p.clone().addScaledVector(A, 0.1 * cos(f) * cos(q)).addScaledVector(B, 0.17 * sin(f)).addScaledVector(n, 0.05 * cos(f) * sin(q) - 0.03); }, () => rgb('#5dbb88'), p); }); };
  const plain = (b, out, n = 14, m = 12) => out.sheet(n, m, (u, v) => b.at(v, u * 2 * PI), deepTint(), b.c);

  // the palisade: seven in front, five of them cut open, and two rows behind
  const MID = Y(10.975), H = Y(13.75) - MID, R = 0.655;
  range(7, (i) => {
    const x = X(1.19 + 2.27 * i), h = H + 0.05 * sin(5 * i), b = post(V(x, MID, i === 2 || i === 6 ? -R + 0.1 : 0), R, h, i + 0.3);
    const { pal, palIn } = pals[busy.indexOf(i + 1) + 1]; // the two in which one sees sugar being made are bodies of their own
    if (i === 2 || i === 6) return whole(b, pal, 26, under);
    open(b, pal, palIn);
    grain(x - 0.25, Y(12.2), -0.22, 0.19, 0.4, 0.2, 0.04); // the large one, in which one sees sugar being made
    for (const [dx, y, r, t, z] of [[0.4, 13.05, 0.3, -0.15, -0.16], [0.42, 10.1, 0.33, 0.1, -0.16], [-0.42, 10.35, 0.33, -0.05, -0.16], [-0.36, 9.05, 0.29, 0.5, -0.17], [0.3, 8.85, 0.27, -0.8, -0.2], [0.02, 13.2, 0.26, 1.4, -0.32], [0.02, 9.7, 0.3, 0.2, -0.5], [0.12, 11.0, 0.32, -0.2, -0.52], [0.16, 12.35, 0.3, 0.15, -0.5]]) grain(x + dx, Y(y + 0.25 * sin(3 * i + 9 * dx)), z, 0.13, r * 0.8, 0.15, t);
  });
  for (const [row, z] of [[1, -1.75], [2, -3.05], [3, -3.75]]) range(row === 3 ? 0 : 7, (i) => plain(post(V(min(RIGHT - R, X(1.19 + 2.27 * i) + (row === 1 ? 0.6 : 0)), MID, z), R, H, i + 9 * row), palBack, 18, 14));

  // the spongy cells: in front as on the page, some cut, and behind them more, wherever there is room
  const front = [[14.75, 6.65, 0.66, 0.86, 1], [14.7, 3.35, 0.7, 0.95, 0], [11.7, 6.55, 0.62, 0.92, 0], [8.0, 6.75, 0.84, 0.82, 0], [8.0, 3.45, 0.72, 0.98, 1], [4.45, 2.85, 1.02, 0.68, 0], [1.12, 6.6, 0.6, 0.86, 1], [1.2, 3.3, 0.66, 0.94, 0]], taken = [];
  front.forEach(([x, y, rx, ry, full], i) => {
    const c = V(X(x), Y(y), full ? -0.62 : 0), b = lump(c, [rx, ry, 0.75], 3.1 * i + 2); taken.push([c, (rx + ry) / 2]);
    if (full) return whole(b, sp, 16, underSp);
    open(b, sp, spIn, 30); const n = 7; range(n, (k) => { const a = (k / n) * 2 * PI + i, d = 0.64; grain(c.x + rx * d * cos(a), c.y + ry * d * sin(a), -0.3 + 0.08 * sin(7 * k), 0.12, 0.23, 0.13, a); }); grain(c.x + 0.05, c.y - 0.1, -0.56, 0.13, 0.24, 0.12, 1);
  });
  seed = 29; const veinAt = V(X(4.55), Y(6.15), 0);
  for (let i = 0; i < 6000 && taken.length < 60; i++) {
    const r = any(0.48, 0.74), p = V(any(LEFT + r, RIGHT - r), any(SKIN_LOW[1] + r * 0.85, Y(8.2) - r * 0.75), any(-DEEP + r, -1.55));
    if (hypot(p.x - veinAt.x, p.y - veinAt.y) < 1.32 + r * 0.9 || (hypot(p.x - PORE, 0.8 * (p.y - SKIN_LOW[1])) < 1.45 + r * 0.7 && p.z > -2.6) || hypot(p.x - AIR.x + 0.31 * p.z, p.y - AIR.y - 0.25 * p.z) < 0.62 + r) continue; // the vein, the hollow over the pore, and a way to look right through
    if (taken.some(([q, s]) => p.distanceTo(q) < (r + s) * 0.93)) continue;
    taken.push([p, r]); plain(lump(p, [r, r * any(0.9, 1.15), r], i), back, 18, 13);
  }
  // the dark at the back of the hollows. It shows from the front only, so that from behind one sees the cells
  const dark = new Bag(); dark.flat([[LEFT + 0.6, SKIN_LOW[1]], [RIGHT - 0.3, SKIN_LOW[1]], [RIGHT - 0.3, Y(8.6)], [LEFT + 0.6, Y(8.6)]], [], (x, y) => V(x, y, -DEEP + 0.02), rgb('#2b4757')); model.add(dark.mesh('air', soft({ side: THREE.FrontSide, clearcoat: 0, roughness: 1 }), { cast: false }));
  const row = (copy) => (m) => ((m.userData.copy = copy), m);
  model.add(row(1)(under.mesh('pal', soft(), { cast: false })), underSp.mesh('sp8', soft(), { cast: false }), ...pals.flatMap(({ copy, pal, palIn }) => [pal.mesh('pal', soft(), { hull: THIN }), palIn.mesh('pal', soft({ clearcoat: 0 }), { cast: false })].map(row(copy))), row(1)(palBack.mesh('pal', soft(), { hull: THIN })), sp.mesh('sp8', soft(), { hull: THIN }), spIn.mesh('sp8', soft({ clearcoat: 0 }), { cast: false }), back.mesh('sp8', soft({ roughness: 0.75 }), { hull: THIN }), grains.mesh('grain1', soft({ roughness: 0.45, clearcoat: 0.4 }), { hull: HAIR, cast: false }));
  const l = lines(ink, stroke(1.25)), f = lines(fine, stroke(0.8, '#3f6a5a', 0.0008)); l.userData.id = f.userData.id = 'pal'; model.add(l, f);
}

// ---- the two skins: a slab of walls, and in each side of it the cells that the cut has opened
function skins(model) {
  const ink = [], fine = [], loop = (cx, cy, w, h, n = 36) => range(n, (i) => { const a = (i / n) * 2 * PI; return [cx + (w / 2) * pow(cos(a), 0.5), cy + (h / 2) * pow(sin(a), 0.55)]; });
  const slab = (id, [y0, y1], gap) => {
    const bag = new Bag(), wall = rgb('#f5e6c2'), H = y1 - y0, mid = (y0 + y1) / 2;
    /** One side: a runs along it from 0 to wide. holes: [middle, width] */
    const side = (to, wide, from, holes, isFront) => {
      const L = holes.map(([c, w], i) => loop(c, mid + 0.02 * sin(4 * i), w, H * 0.68));
      bag.flat([[from, y0], [wide, y0], [wide, y1], [from, y1]], L, (a, y) => to(a, y, 0), wall);
      L.forEach((l, i) => { const n = l.length, [c] = holes[i]; bag.sheet(n, 6, (u, v) => { const [a, y] = l[Math.round(u * n) % n], s = cos(v * PI / 2) ** 0.4; return to(c + (a - c) * s, mid + (y - mid) * s, 0.62 * sin(v * PI / 2)); }, (p, u, v) => mixed('#fffdf5', '#e4e6e2', v)); (isFront ? ink : fine).push(...chain(l.map(([a, y]) => to(a, y, -0.005)), true)); });
      ink.push(...chain([to(from, y0, 0), to(wide, y0, 0), to(wide, y1, 0), to(from, y1, 0)], true));
    };
    const W = RIGHT - LEFT, across = (n) => range(n, (i) => [((i + 0.5) * W) / n + 0.05 * sin(5 * i), W / n - 0.17]), along = range(2, (i) => [0.72 + ((i + 0.5) * (DEEP - 1.44)) / 2, (DEEP - 1.44) / 2 - 0.17]);
    const f = (a, y, d) => V(LEFT + a, y, -d);
    if (gap) { const [a, b] = [PORE - LEFT - gap[0], PORE - LEFT + gap[0]], left = range(3, (i) => [((i + 0.5) * a) / 3 - 0.05, a / 3 - 0.17]); side(f, a, 0, left, true); side(f, W, b, [[(b + W) / 2 + 0.05, W - b - 0.3]], true); } else side(f, W, 0, across(5), true);
    side((a, y, d) => V(LEFT + d, y, -a), DEEP, 0, along); side((a, y, d) => V(RIGHT - d, y, -a), DEEP, 0, along); side((a, y, d) => V(LEFT + a, y, -DEEP + d), W, 0, across(5));
    const plan = gap ? [[LEFT, 0], ...range(25, (i) => { const a = PI - (i / 24) * PI; return [PORE + gap[0] * cos(a), gap[1] * sin(a)]; }), [RIGHT, 0], [RIGHT, DEEP], [LEFT, DEEP]] : [[LEFT, 0], [RIGHT, 0], [RIGHT, DEEP], [LEFT, DEEP]];
    for (const y of [y0, y1]) bag.flat(plan, [], (x, d) => V(x, y, -d), y === y0 ? rgb('#eedcb4') : rgb('#e3d4ae')); if (gap) bag.sheet(24, 1, (u, v) => { const a = u * PI; return V(PORE + gap[0] * cos(a), v ? y1 : y0, -gap[1] * sin(a)); }, () => wall);
    model.add(bag.mesh(id, soft({ roughness: 0.7, clearcoat: 0.1 })));
  };
  slab('upper', SKIN_UP); slab('lower', SKIN_LOW, [0.98, 1.6]);
  // the wax on top: a thin shining coat, over the cells it swells a little
  const wax = new Bag(), swell = (x, z) => TOP + 0.075 * (abs(sin((PI * (x - LEFT)) / 2 + 0.25 * sin(2.1 * z))) ** 0.5 + abs(sin((PI * z) / 1.47 + 0.3 * sin(1.7 * x))) ** 0.5 - 1.5), low = SKIN_UP[1];
  wax.sheet(100, 48, (u, v) => { const x = LEFT + u * (RIGHT - LEFT), z = -v * DEEP; return V(x, swell(x, z), z); }, (p) => mixed('#dcb877', '#f3dcae', (p.y - TOP + 0.1) / 0.13));
  const edge = (n, at) => { wax.sheet(n, 1, (u, v) => { const [x, z] = at(u); return V(x, v ? swell(x, z) : low, z); }, () => rgb('#e9c487')); const run = (v) => chain(range(n + 1, (i) => { const [x, z] = at(i / n); return V(x, v ? swell(x, z) : low, z); })); ink.push(...run(1)); };
  edge(80, (u) => [LEFT + u * (RIGHT - LEFT), 0]); edge(80, (u) => [LEFT + u * (RIGHT - LEFT), -DEEP]); for (const x of [LEFT, RIGHT]) { edge(40, (u) => [x, -u * DEEP]); for (const z of [0, -DEEP]) ink.push(...chain([V(x, low, z), V(x, swell(x, z), z)])); }
  model.add(wax.mesh('upper', soft({ roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2 })));
  const a = lines(ink, stroke(1.3)), b = lines(fine, stroke(0.9, '#6d6250')); a.userData.id = b.userData.id = 'upper'; model.add(a, b);
}

// ---- the vein: a bundle of pipes that comes out of the cut a little
const PIPES = [['xy1', 3.62, 6.55, 0.37], ['xy2', 4.55, 7.2, 0.37], ['xy3', 5.48, 6.55, 0.37], ['ph1', 3.62, 5.32, 0.33], ['ph2', 4.55, 4.82, 0.33], ['ph3', 5.48, 5.32, 0.33]];
const JUT = { x: 0.62, p: 0.34 };
function vein(model) {
  const c = V(X(4.55), Y(6.1), 0), R = 1.34, around = (a, r) => r * (1 + 0.035 * sin(11 * a)), ink = [], fine = [], bag = new Bag(), N = 11;
  bag.sheet(66, 1, (u, v) => { const a = u * 2 * PI; return V(c.x + around(a, R) * cos(a), c.y + around(a, R) * sin(a), -v * DEEP); }, (p) => mixed('#f0dfb6', '#a08d6a', step(-0.2, -3, p.z)), c.clone().setZ(-2));
  const ring = (x, y, r, n = 24) => range(n, (i) => { const a = (i / n) * 2 * PI; return [x + r * cos(a), y + r * sin(a)]; }), rim = range(88, (i) => { const a = (i / 88) * 2 * PI; return [c.x + around(a, R) * cos(a), c.y + around(a, R) * sin(a)]; });
  const coat = range(N, (i) => { const a = ((i + 0.65) / N) * 2 * PI; return range(20, (k) => { const q = (k / 20) * 2 * PI, r = R - 0.16 + 0.085 * sin(q), b = a + 0.2 * pow(cos(q), 0.7); return [c.x + r * cos(b), c.y + r * sin(b)]; }); });
  bag.flat(rim, [...coat, ...PIPES.map(([, x, y, r]) => ring(X(x), Y(y), r - 0.03))], (x, y) => V(x, y, 0.01), rgb('#fbf0d2')); for (const l of coat) { const mx = l.reduce((s, p) => s + p[0], 0) / l.length, my = l.reduce((s, p) => s + p[1], 0) / l.length, n = l.length; bag.sheet(n, 3, (u, v) => { const [x, y] = l[Math.round(u * n) % n], s = cos(v * PI / 2) ** 0.5; return V(mx + (x - mx) * s, my + (y - my) * s, 0.01 - 0.3 * sin(v * PI / 2)); }, (p, u, v) => mixed('#fffaf0', '#d9caa4', v)); fine.push(...chain(l.map(([x, y]) => V(x, y, 0.014)), true)); }
  bag.flat(rim, [], (x, y) => V(x, y, -DEEP), rgb('#cdb98c')); ink.push(...chain(rim.map(([x, y]) => V(x, y, 0.014)), true)); model.add(bag.mesh('vein', soft({ roughness: 0.7 }), { hull: THIN }));
  for (const [id, x, y, r] of PIPES) {
    const water = id[0] === 'x', z1 = water ? JUT.x : JUT.p, w = water ? 0.1 : 0.075, out = water ? '#6f9cf0' : '#dfa95c', deep = water ? '#1f3f8c' : '#7a4a20', p = new Bag(), at = (r, z) => (u) => V(X(x) + r * cos(u * 2 * PI), Y(y) + r * sin(u * 2 * PI), z);
    p.sheet(32, 1, (u, v) => at(r, v ? z1 : 0)(u), () => rgb(out), V(X(x), Y(y), 0.1)); p.sheet(32, 1, (u, v) => at(r - v * w, z1)(u), () => mixed(out, '#ffffff', 0.62)); const inner = new Bag(); inner.sheet(32, 4, (u, v) => at((r - w) * (v === 1 ? 0 : 1), z1 - 1.5 * min(1, v / 0.75))(u), (q, u, v) => mixed(out, deep, v / 0.6)); model.add(inner.mesh(water ? `${id}Room` : id, soft(), { cast: false })); // the water in it stays blue when the pipe is lit
    model.add(p.mesh(id, soft({ roughness: 0.4, clearcoat: 0.4 }), { hull: THIN })); for (const [q, z, l] of [[r, z1, ink], [r - w, z1, fine], ...(water ? [[r + 0.004, 0.4, fine], [r + 0.004, 0.22, fine]] : [])]) l.push(...chain(range(32, (i) => at(q, z + 0.004)(i / 32)), true));
  }
  const a = lines(ink, stroke(1.2)), b = lines(fine, stroke(0.8, '#5c5140')); a.userData.id = b.userData.id = 'vein'; model.add(a, b);
}

// ---- guard cells. Two of them lie round a pore. s goes along one from end to end (-90° to 90°), a round it; full: 0 limp, 1 full of water
/** g: { long, out: [limp, full], in: [limp, full], high: [limp, full] } */
const guard = (g, side) => (s, a, full, off = 0) => { const L = (p) => p[0] + (p[1] - p[0]) * full, k = max(0, cos(s)), o = L(g.out) * k ** 0.8, i = L(g.in) * k ** 1.5, h = max(0.001, (o - i) / 2 - off), d = max(0.001, L(g.high) * k ** 0.45 - off); return V(side * ((o + i) / 2 + h * pow(cos(a), 0.85)), g.long * sin(s), d * pow(sin(a), 0.85)); };
/** A mesh that pose() gives its shape: at(full) → bag. */
function living(model, id, make, mat, { hull = null, cast = true, to = (p) => p } = {}) {
  const [A, B] = [0, 1].map((f) => make(f)), n = A.nu; const tri = []; for (let j = 0; j < A.nv; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; tri.push(...(A.flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
  const P0 = A.P.flatMap((p) => to(p).toArray()), P1 = B.P.flatMap((p) => to(p).toArray()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P1, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(A.C.flatMap((c) => c.toArray()), 3)); g.setIndex(tri); g.computeVertexNormals();
  // the seam where a tube closes is no edge
  if (A.closed) { const N = g.attributes.normal.array; for (let j = 0; j <= A.nv; j++) { const a = 3 * j * (n + 1), b = a + 3 * n, v = V(N[a] + N[b], N[a + 1] + N[b + 1], N[a + 2] + N[b + 2]).normalize().toArray(); for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = v[k]; } }
  g.attributes.position.array.set(P0); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.userData.id = id; if (hull) m.add(new THREE.Mesh(g, hull)); model.add(m); return (f) => { const p = g.attributes.position.array; for (let i = 0; i < p.length; i++) p[i] = P0[i] + (P1[i] - P0[i]) * f; };
}
const weave = (nu, nv, at, tint, flip = false, closed = false) => { const P = [], C = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(at(i / nu, j / nv)); C.push(tint(i / nu, j / nv)); } return { nu, nv, P, C, flip, closed }; };

const CUTG = { long: 1.62, out: [1.02, 1.2], in: [0.03, 0.42], high: [0.36, 0.5] }, WHOLEG = { long: 2.05, out: [1.18, 1.62], in: [0.05, 0.6], high: [0.36, 0.62] };
const LEAFY = '#68bd8b', LIP = '#c9e8b8';
function pores(model) {
  const sets = [], mat = soft({ roughness: 0.45, clearcoat: 0.4 }), dull = soft({ clearcoat: 0 }), lip = soft({ roughness: 0.5 });
  // in the block: cut across, so one sees their back halves and the room for water in each
  const mid = (SKIN_LOW[0] + SKIN_LOW[1]) / 2, to = (p) => V(PORE + p.x, mid - p.z, -p.y + 0.3);
  for (const [id, side] of [['cutL', -1], ['cutR', 1]]) {
    const g = guard(CUTG, side), S = (v) => v * PI / 2 * 0.995;
    sets.push(living(model, id, (f) => weave(28, 18, (u, v) => g(S(v), u * 2 * PI, f), () => rgb(LEAFY), side < 0, true), mat, { hull: THIN, to }));
    const w = 0.115, face = (f) => weave(28, 1, (u, v) => g(0, u * 2 * PI, f, v * w), () => rgb('#dcf0c6')); sets.push(living(model, id, face, dull, { cast: false, to }));
    sets.push(living(model, `${id}Room`, (f) => weave(28, 7, (u, v) => { const p = g(0, u * 2 * PI, f, w), c = g(0, PI / 2, f, 9), k = cos(v * PI / 2) ** 0.6; c.z = 0; return V(c.x + (p.x - c.x) * k, 0.27 * sin(v * PI / 2), p.z * k); }, (u, v) => mixed('#cfe2fb', '#8db4ee', v)), dull, { cast: false, to }));
    for (const [off, px, c] of [[0, 1.25, undefined], [w, 0.8, '#3f6a5a']]) { const at = (f) => chain(range(28, (i) => to(g(0, (i / 28) * 2 * PI, f, off)).add(V(0, 0, 0.004))), true), [a, b] = [at(0), at(1)], l = lines(a, stroke(px, c)); l.userData.id = id; model.add(l); sets.push((f) => l.userData.set(a.map((v, i) => v + (b[i] - v) * f))); }
  }
  // the edge of the pore: the thick lips of the two
  const lips = (model, G, from, to, scale) => { for (const side of [-1, 1]) { const g = guard(G, side); sets.push(living(model, 'stoma', (f) => { const c = (v) => { const s = from + v * (PI / 2 * 0.93 - from), p = g(s, PI, f); return V(p.x, p.y, p.z + (scale > 1 ? 0.05 : 0)); }; return weave(10, 24, (u, v) => { const a = u * 2 * PI, r = 0.055 * scale * (1 - 0.6 * abs(v * 2 - 1) ** 4 * (from < 0 ? 1 : 0)); return c(v).add(V(side * r * cos(a), 0, r * sin(a) * 1.5)); }, () => rgb(LIP), side < 0, true); }, lip, { hull: HAIR, to })); } };
  lips(model, CUTG, 0, to, 1);

  // the patch: a piece of the lower skin, turned so that one sees its under side
  const patch = new THREE.Group(); patch.position.set(6.15, 0.55, 0.4); patch.rotation.y = -0.3; model.add(patch);
  const W = 2.15, H = 2.95, T = 0.95, own = (id, o) => { o.userData.id = id; patch.add(o); return o; };
  const seeds = [[-1.75, 2.2], [0.1, 3.0], [1.95, 2.1], [-2.1, 0.2], [2.1, -0.3], [-1.7, -2.0], [0.2, -3.0], [1.85, -2.35]], hem = (x, y) => { const bx = x + 0.13 * sin(4.2 * y + 1) + 0.05 * sin(9 * y), by = y + 0.13 * sin(4.4 * x) + 0.05 * sin(9.5 * x + 1), d = seeds.map(([a, b]) => hypot(bx - a, (by - b) * 0.9)).sort((a, b) => a - b); return (d[1] - d[0]) / 2; };
  const skin = new Bag(), round = (x, y) => { const c = 0.35, qx = max(0, abs(x) - W + c), qy = max(0, abs(y) - H + c); return c - hypot(qx, qy); }, rise = (x, y) => 0.16 * step(0, 0.3, hem(x, y)) * step(0, 0.2, round(x, y));
  { const nu = 86, nv = 118, P = [], C = [], tri = [], hole = (x, y) => (x / (WHOLEG.out[0] - 0.12)) ** 2 + (y / (WHOLEG.long - 0.1)) ** 2 < 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { let x = W * (2 * i / nu - 1), y = H * (2 * j / nv - 1); const q = round(x, y); if (q < 0) { const c = 0.35, sx = sign(x), sy = sign(y), ox = abs(x) - W + c, oy = abs(y) - H + c, l = hypot(ox, oy); x = sx * (W - c + (ox / l) * c); y = sy * (H - c + (oy / l) * c); } P.push(x, y, rise(x, y)); C.push(...mixed('#ead6a6', '#fbf0d6', step(0.02, 0.2, hem(x, y))).toArray()); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, x = W * (2 * (i + 0.5) / nu - 1), y = H * (2 * (j + 0.5) / nv - 1); if (!hole(x, y)) tri.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } skin.raw(P, C, tri); }
  const out = range(96, (i) => { const c = 0.35, k = floor(i / 24), a = ((k + (i % 24) / 23) * PI) / 2, sx = [1, -1, -1, 1][k], sy = [1, 1, -1, -1][k]; return [sx * (W - c) + c * cos(a), sy * (H - c) + c * sin(a)]; });
  skin.sheet(96, 1, (u, v) => { const [x, y] = out[Math.round(u * 96) % 96]; return V(x, y, v ? 0 : -T); }, () => rgb('#ecd8a8')); skin.flat(out, [], (x, y) => V(x, y, -T), rgb('#d9c79c'));
  own('lower', skin.mesh('lower', soft({ roughness: 0.6, clearcoat: 0.25 }))); own('lower', lines([...chain(out.map(([x, y]) => V(x, y, 0.004)), true), ...chain(out.map(([x, y]) => V(x, y, -T)), true)], stroke(1.3)));
  { const near = (x, y) => { const bx = x + 0.13 * sin(4.2 * y + 1) + 0.05 * sin(9 * y), by = y + 0.13 * sin(4.4 * x) + 0.05 * sin(9.5 * x + 1); return seeds.map(([a, b], i) => [hypot(bx - a, (by - b) * 0.9), i]); }, h = 0.08, runs = [];
    for (let i = 0; i < seeds.length; i++) for (let j = i + 1; j < seeds.length; j++) { // where two cells meet: the places as far from the one as from the other
      const f = (x, y) => { const d = near(x, y); return d[i][0] - d[j][0]; }, segs = []; for (let y = -H; y < H; y += h) for (let x = -W; x < W; x += h) { const c = [[x, y], [x + h, y], [x + h, y + h], [x, y + h]], v = c.map(([a, b]) => f(a, b)), hit = []; for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; if (v[k] > 0 !== v[m] > 0) { const t = v[k] / (v[k] - v[m]); hit.push([c[k][0] + (c[m][0] - c[k][0]) * t, c[k][1] + (c[m][1] - c[k][1]) * t]); } } if (hit.length !== 2) continue; const [mx, my] = [0, 1].map((q) => (hit[0][q] + hit[1][q]) / 2), two = near(mx, my).sort((a, b) => a[0] - b[0]).slice(0, 2).map((d) => d[1]); if (two.includes(i) && two.includes(j) && round(mx, my) > 0.02 && (mx / 1.05) ** 2 + (my / 1.95) ** 2 > 1) segs.push(hit); }
      while (segs.length) { const run = segs.pop(); for (let more = true; more;) { more = false; for (let k = 0; k < segs.length; k++) for (const [a, b] of [segs[k], [...segs[k]].reverse()]) { const same = (p, q) => hypot(p[0] - q[0], p[1] - q[1]) < 1e-6; if (same(run.at(-1), a)) run.push(b); else if (same(run[0], a)) run.unshift(b); else continue; segs.splice(k, 1); more = true; k = 1e9; break; } } runs.push(...chain(run.map(([x, y]) => V(x, y, rise(x, y) + 0.012)))); } }
    own('lower', lines(runs, stroke(1.1, '#7a6642', 0.002))); }
  // what one sees through the pore: the dark hollow over it
  const room = new Bag(); room.sheet(32, 6, (u, v) => { const a = u * 2 * PI, k = cos(v * PI / 2) ** 0.5; return V(1.02 * k * cos(a), 1.9 * k * sin(a), -0.1 - 0.7 * sin(v * PI / 2)); }, (p, u, v) => mixed('#5d7f86', '#2b3f55', v)); own('patch', room.mesh('patch', soft({ clearcoat: 0, roughness: 0.9 }), { cast: false }));
  for (const [id, side] of [['guardL', -1], ['guardR', 1]]) { const g = guard(WHOLEG, side), n = 36; sets.push(living(patch, id, (f) => weave(28, n, (u, v) => { const p = g((v - 0.5) * PI * 0.998, u * 2 * PI, f); p.z = p.z * (p.z < 0 ? 0.5 : 1) + 0.12; return p; }, () => rgb(LEAFY), side > 0, true), mat, { hull: THIN })); }
  lips(patch, WHOLEG, -PI / 2 * 0.93, (p) => V(p.x, p.y, p.z + 0.1), 1.35);
  return { set: (f) => sets.forEach((s) => s(f)), patch };
}

// ---- what moves
const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y, z = 0.12]) => V(X(x), Y(y), z)), false, 'centripetal');
const WAYS = {
  a: [[12.6, -1.5], [11, -0.6], [11, 2.2, -0.1], [12.4, 3.6, -0.1], [13.2, 5, -0.1], [13.2, 7.4, -0.05], [12.9, 8.3, 0.1], [12.95, 9.8], [12.95, 11.2], [12.9, 12.3]],
  b: [[8.6, -1.9], [9.8, -1.6], [11, -0.4], [11, 2.2, -0.1], [10.2, 4.2, -0.1], [10.0, 6, -0.1], [10.05, 7.6, 0], [10.3, 8.6], [10.65, 9.9], [10.65, 11.2], [10.62, 12.3]],
  c: [[14.2, -2.4], [12, -1.4], [11, -0.3], [11, 1.8, -0.1], [12.1, 2.9, -0.05]],
  w: [[5.48, 6.55, 0.75], [5.75, 7.7, 0.55], [6.4, 8.6, 0.3], [8, 9.0, 0.25], [10.3, 9.0, 0.25], [12.2, 9.2, 0.25], [12.8, 10, 0.2], [12.9, 11.2]],
  x: [[4.55, 7.2, 0.75], [5.1, 8.1, 0.5], [6.2, 8.75, 0.35], [8, 9.0, 0.25], [9.8, 9.15, 0.25], [10.5, 10, 0.2], [10.6, 11.2]],
  v: [[5.48, 6.55, 0.75], [6.35, 5.9, 0.5], [7.3, 4.9, 0.4], [8.05, 3.9, 0.35], [9.3, 2.75, 0.2], [10.6, 2.5, 0], [11, 1.4, -0.05], [11, -0.6], [11.4, -2.4]],
  o: [[12.9, 12.6], [12.95, 11.1], [12.95, 9.7], [12.9, 8.3, 0.1], [13.2, 7.4, -0.05], [13.2, 5, -0.1], [12.5, 3.6, -0.1], [11, 2.2, -0.1], [11, -0.6], [12.2, -1.4], [13.4, -2.3]],
  p: [[10.62, 12.6], [10.65, 11.1], [10.6, 9.7], [10.3, 8.5], [10.05, 7.5, 0], [10.0, 6, -0.1], [10.2, 4.2, -0.1], [11, 2.2, -0.1], [11, -0.6], [9.9, -1.5], [8.6, -1.9]],
  s: [[12.9, 11.3], [12.75, 10, 0.2], [12.2, 9.2, 0.25], [10.3, 9.0, 0.25], [8, 9.0, 0.3], [6.8, 8.6, 0.5], [6.5, 7.4, 0.8], [6.35, 6.2, 0.8], [5.48, 5.32, 0.42]],
  t: [[10.6, 11.3], [10.5, 10, 0.2], [9.8, 9.15, 0.25], [8, 9.0, 0.3], [6.8, 8.6, 0.5], [6.5, 7.4, 0.8], [6.45, 5.9, 0.8], [6.0, 4.9, 0.7], [4.55, 4.82, 0.42]],
};

export function make() {
  const model = new THREE.Group(); cells(model); skins(model); vein(model); const { set: fill, patch } = pores(model);
  const put = (id, m, parent = model) => { m.userData.id = id; parent.add(m); return m; };
  const bead = paint('#8b95a7', { rough: 0.4, coat: 0.4 }), blue = paint('#3f7be6', { rough: 0.25, coat: 0.6 }), red = paint('#e2584a', { rough: 0.35, coat: 0.5 }), white = paint('#ffffff', { rough: 0.5, coat: 0.3 }), sunny = paint('#f2a531', { rough: 0.5, coat: 0.2 });
  const make = { bead: () => solid(new THREE.CapsuleGeometry(0.17, 0.26, 6, 16), bead, { line: THIN, crease: 3 }), drop: (r = 0.19) => solid(new THREE.SphereGeometry(r, 18, 12), blue, { line: THIN, crease: 3 }), gas: () => solid(new THREE.SphereGeometry(0.29, 20, 14), red, { line: THIN, crease: 3 }), cube: () => { const g = solid(new THREE.BoxGeometry(0.42, 0.42, 0.42), white, { line: THIN, crease: 0.5 }), o = new THREE.Group(); g.rotation.set(0.35, 0.5, 0); o.add(g); return o; } };
  const curves = Object.fromEntries(Object.entries(WAYS).map(([k, p]) => [k, curve(p)]));
  const movers = []; // [thing, its way, keys [t, share of the way], from, to: when it is there]
  const go = (id, m, way, keys, from = -1, to = 9) => movers.push([put(id, m), curves[way], keys, from, to]);
  go('ca', make.bead(), 'a', [[1.05, 0], [1.95, 1]], -1, 3.45); go('cb', make.bead(), 'b', [[1.05, 0], [1.9, 1]], -1, 3.45); go('cb', make.bead(), 'c', [[1.15, 0], [1.95, 1]], -1, 3.45);
  go('wa', make.drop(), 'w', [[2.05, 0], [2.95, 1]], 2.02, 3.45); go('wb', make.drop(), 'x', [[2.05, 0], [2.9, 1]], 2.02, 3.45);
  go('va1', make.drop(), 'v', [[2.1, 0], [2.95, 0.42], [4.05, 0.42], [4.95, 1]], 2.02, 5.3); go('va2', make.drop(), 'v', [[2.3, 0], [2.95, 0.3], [4.05, 0.3], [4.95, 0.86]], 2.02, 5.3);
  go('ox1', make.gas(), 'o', [[4.05, 0], [4.95, 1]], 3.5, 5.3); go('ox2', make.gas(), 'p', [[4.05, 0], [4.95, 1]], 3.5, 5.3);
  go('su1', make.cube(), 's', [[4.05, 0], [4.95, 1]], 3.5, 5.3); go('su2', make.cube(), 't', [[4.05, 0], [4.95, 1]], 3.5, 5.3);
  const stay = [[6.4, -1.4, 10.3, -0.9], [15.4, -1.4, 11.8, -1.1]].map(([x, y, x1, y1]) => ({ m: put('stay', make.bead()), a: V(X(x), Y(y), 0.1), b: V(X(x1), Y(y1), 0.1) }));
  // the way each of them takes, as dashes with a head
  const trails = []; const trail = (way, color, from, to, till, [u0, u1] = [0.03, 0.9]) => { const c = curves[way], mat = paint(color, { rough: 0.6, coat: 0 }), long = c.getLength() * (u1 - u0), n = Math.round(long / 0.42); range(n, (i) => { const u = u0 + ((u1 - u0) * (i + 0.5)) / n, p = c.getPointAt(u), d = c.getTangentAt(u), last = i === n - 1, m = solid(last ? new THREE.ConeGeometry(0.17, 0.36, 14) : new THREE.CapsuleGeometry(0.055, 0.15, 3, 8), mat, { line: THIN, crease: last ? 0.6 : 3, cast: false }); m.receiveShadow = false; m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 1, 0), d); put('flow', m); trails.push([m, from + ((to - from) * (u - u0)) / (u1 - u0) + 0.04, till]); }); };
  trail('a', '#7a8498', 1.05, 1.95, 2.15); trail('b', '#7a8498', 1.05, 1.9, 2.15);
  trail('w', '#5b8ff0', 2.05, 2.95, 3.15); trail('x', '#5b8ff0', 2.05, 2.9, 3.15); trail('v', '#5b8ff0', 2.1, 2.95, 3.15, [0.03, 0.36]);
  trail('o', '#e98074', 4.05, 4.95, 5.15); trail('p', '#e98074', 4.05, 4.95, 5.15); trail('s', '#fffdf6', 4.05, 4.95, 5.15, [0.03, 0.94]);
  // sunlight
  const rays = range(4, (i) => { const x = X(5.73 + 2.27 * i) - 0.24, g = new THREE.Group(), shaft = solid(new THREE.CylinderGeometry(0.075, 0.075, 1, 14), sunny, { line: THIN, cast: false }), head = solid(new THREE.ConeGeometry(0.21, 0.46, 20), sunny, { line: THIN, crease: 0.6, cast: false }); head.rotation.x = PI; g.add(shaft, head); shaft.receiveShadow = head.receiveShadow = false; g.position.set(x, 0, 0.42); put('ray', g); return { g, shaft, head }; });
  // the water beside the guard cells
  const sips = [-1, 1].flatMap((side) => [0.5, -0.5].map((y) => ({ side, y, m: put('sip1', make.drop(0.23), patch) })));
  const share = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [[a, x], [b, y]] = [keys[i - 1], keys[i]]; return x + (y - x) * step(a, b, t); } return keys.at(-1)[1]; };
  const spot = (id) => (t) => { const [, way, keys] = movers.find(([m]) => m.userData.id === id); return way.getPointAt(share(keys, t)); };
  return {
    model, steps: 6, floor: -7.2, view: { yaw: -0.3, pitch: 0.24, dist: 31, look: V(0.7, -0.1, -0.8), reach: 9 },
    lit: { pal: 0.5, vein: 0.5 }, times: [1800, 2600, 2400, 1600, 2800, 1800],
    simplified: 'Most cells, tubes and grains are left out, and so is what else is in a cell, such as its nucleus. Pores and grains are too big. Each ball or cube stands for very many. All green cells make sugar, and two show it here. Water and gases really spread between and through all the cells, not along one line. Blue, red, grey and orange only tell things apart.',
    pose(t) {
      const full = step(0.25, 0.95, t) * (1 - step(5.25, 5.95, t)); fill(full);
      for (const { side, y, m } of sips) { const s = step(0.05, 0.45, t) * (1 - step(5.1, 5.5, t)); m.position.set(side * (1.72 + (1.1 - 1.72) * s), y, 0.36 + 0.34 * s); }
      const down = step(3.05, 3.5, t), up = step(0.02, 0.35, t), tip = 6.3 + (5.35 - 6.3) * up + (Y(12.95) - 5.35) * down; for (const { g, shaft, head } of rays) { g.visible = t > 0.02; const top = 7.0; shaft.scale.y = max(0.01, top - tip - 0.4); shaft.position.y = (top + tip + 0.4) / 2; head.position.y = tip + 0.23; }
      for (const [m, c, keys, from, to] of movers) { m.position.copy(c.getPointAt(share(keys, t))); m.visible = t > from && t < to; if (from === 3.5) m.scale.setScalar(t < 1 ? 1 : max(0.05, step(3.45, 3.85, t))); }
      stay.forEach(({ m, a, b }) => m.position.lerpVectors(a, b, step(5.2, 5.9, t)));
      for (const [m, from, till] of trails) m.visible = t >= from && t < till;
    },
    small: {
      xy1: { at: V(X(3.62), Y(6.55), JUT.x - 0.2), room: 0.3 },
      // the same cells as in the piece on the right: their name says so on the whole picture too
      cutL: { at: V(X(9.62), Y(0.5), 0.02), room: 0.4, beside: [-150, 95], wide: true },
      // what moves takes its name along
      ca: { at: spot('ca'), room: 0.3, during: [[1.05, 3.3]], beside: [150, -60], wide: true },
      va1: { at: spot('va1'), room: 0.3, during: [[2.3, 5.2]], beside: [60, 120], wide: true },
      ox1: { at: spot('ox1'), room: 0.3, during: [[3.9, 5.2]], beside: [110, -100], wide: true },
      su1: { at: spot('su1'), room: 0.3, during: [[3.9, 5.2]], beside: (t) => (t < 4.5 ? [235, -78] : [-140, 105]), wide: true },
    },
    names() {
      return [
        { id: 'air', at: AIR.clone().setZ(-0.3), dx: 190, dy: 100, near: 13 },
        { id: 'upper', at: V(X(5), Y(14.8), -0.2), dx: -190, dy: -72, near: 14 },
        { id: 'pal', at: V(X(5.73), Y(10.2), 0.1), dx: -240, dy: -20, near: 15 },
        { id: 'grain1', at: V(X(3.46) - 0.28, Y(12.2), 0.02), dx: -190, dy: -10, near: 9 },
        { id: 'sp8', at: V(X(1.12), Y(6.6), 0.08), dx: -140, dy: -14, near: 11 },
        { id: 'vein', at: V(X(4.55), Y(5.95), 0.02), dx: -245, dy: 40, near: 9 },
        { id: 'stoma', at: V(0, 0, 0.1).applyEuler(patch.rotation).add(patch.position), dx: 150, dy: -110, near: 13 },
        { id: 'guardL', at: V(-0.7, -1.0, 0.5).applyEuler(patch.rotation).add(patch.position), dx: 200, dy: 90, near: 13 },
      ];
    },
  };
}
