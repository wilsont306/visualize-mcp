// A block of land, cut open in front and at its sides, with a slanting fault through it. Its moments are the steps of the picture:
// 0 at rest, 1 pushed and bent, 2 it has slipped, 3 two waves are on their way, 4 the first one is at the ground, 5 surface waves run over the
// land, 6 stuck and bent again.
// Everything is built at rest. `goes` says where any point of one side of the fault is at a moment.
import { THREE, V, INK, paint, solid, arrow } from './kit/kit.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { step, clamp } from './kit/field.js';
import { lines, stroke, chain, RIM, THIN } from './kit/parts.js';
const { PI, sin, cos, hypot, abs, exp, max, min, sqrt, floor, ceil, round } = Math;

// ---- its measures. The cut is at z = 0 and the block goes back from there. The ground is at y = 0
const W = 6.75, DEEP = 5.4, LOW = -7.7;
const OUT = -2.75; // here the fault comes out of the ground
const FOCUS = [0.75, -3.5]; // on the fault, for it goes down at 45 degrees
const SLIP = 0.45, MORE = 0.34; // how far each side has gone with the first push, and how much farther with the second
const over = (s) => FOCUS[0] + s * SLIP, NEW = over(1); // where the ground over the focus was before the slip
const C = { frame: '#6e4a3c', grass: '#74b08c', soil: '#c99f73', straw: '#dcbf9f', cream: '#f7efe0', mark: '#a4acba', rose: '#efb9ac', gouge: '#eba596', red: '#e2503a', blue: '#2f78e6', violet: '#9a4fd6', ring: '#cf1470', road: '#8a8c93' };
const col = (c) => new THREE.Color(c), mixed = (a, b, t) => col(a).lerp(col(b), clamp(t)), range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

let seed = 23;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = (a, b) => a + (b - a) * chance();
const grid = range(4096, chance);
/** Smooth chance from -1 to 1. */
function noise(x, y, z = 0) {
  const [i, j, k] = [x, y, z].map(floor), f = (v) => v * v * (3 - 2 * v), [u, v, w] = [f(x - i), f(y - j), f(z - k)];
  const g = (a, b, c) => grid[(((i + a) * 73 + (j + b) * 179 + (k + c) * 283) % 4096 + 4096) % 4096], l = (a, b, t) => a + (b - a) * t;
  return 2 * l(l(l(g(0, 0, 0), g(1, 0, 0), u), l(g(0, 1, 0), g(1, 1, 0), u), v), l(l(g(0, 0, 1), g(1, 0, 1), u), l(g(0, 1, 1), g(1, 1, 1), u), v), w) - 1;
}

/** The fault: where it is at a height, and how far back. */
const fault = (y, z = 0) => OUT - y + 0.16 * noise(z * 0.7, 3.3) * step(0, -1, z) + 0.035 * noise(y * 2.6, z * 2, 8) * step(0, -0.4, y);
const thick = (y) => 0.05 + 0.15 * step(0, -0.7, y); // of the crushed rock on each side of it
const rough = (y, z, s) => 0.035 * noise(y * 4.4, z * 3 + 40 * s, 2);
const edge = (s, y, z = 0) => fault(y, z) + s * (thick(y) + rough(y, z, s)); // s: -1 the footwall, on our left, 1 the hanging wall

// ---- the beds of rock: their upper line, what they are made of
const BEDS = [[0, 'turf', C.grass, 'none'], [-0.1, 'turf', C.soil, 'roots'], [-0.42, 'foot', C.straw, 'sand'], [-1.1, 'bed1', C.cream, 'lime'], [-1.75, 'foot', C.straw, 'sand'], [-2.45, 'mark', C.mark, 'slate'], [-3.2, 'foot', C.straw, 'sand'], [-4.0, 'bed3', C.cream, 'stones'], [-4.8, 'foot', C.straw, 'sand'], [-5.6, 'bed4', C.rose, 'grit'], [-6.3, 'foot', C.straw, 'cracks'], [LOW]];
const own = (name, s) => (name === 'foot' ? (s < 0 ? 'foot' : 'hang') : name + (s < 0 ? 'f' : 'h'));
const LAST = BEDS.at(-2)[0];
const line = (k, x, z = 0) => (k === 0 || k === BEDS.length - 1 ? BEDS[k][0] : k === 1 ? BEDS[k][0] + 0.02 * noise(x * 5, z * 5) : BEDS[k][0] + 0.035 * sin(1.3 * x + 2.1 * k + 0.8 * z) + 0.02 * sin(3.1 * x + k));

// ---- what happens when
const out = (a, b, t) => { const s = clamp((t - a) / (b - a)); return s * s * (3 - 2 * s); };
const pushed = (t) => SLIP * out(0.05, 0.95, t) + MORE * out(5.2, 5.97, t);
const slipped = (t) => { const s = clamp((t - 1.42) / 0.5); return SLIP * (s <= 0 ? 0 : s >= 1 ? 1 : 1 - exp(-6.5 * s) * cos(11 * s) * (1 - s)); }; // the bent rock springs, and shakes a little
const RUN = 6.9, FIRST = 5.32, NEXT = 1.8;
const ringAt = (i, t) => FIRST - NEXT * i - (t < 4 ? 0 : RUN * (4.97 - min(t, 4.97))); // how wide a ring of surface waves is
const heave = (t) => 0.135 * out(4.25, 4.5, t) * (1 - out(5.02, 5.2, t));
const swell = (r, t) => (heave(t) ? heave(t) * (0.75 + 0.25 * step(0, 0.8, r)) * (1 - step(5.4, 6.6, r)) * cos((2 * PI * (r - ringAt(0, t))) / NEXT) : 0);
/** Where a point of the block is. s: which side of the fault it is on. What stands on the ground goes with the ground. */
function goes(s, [x, y, z], t) {
  const h = min(y, 0), far = 1 - exp(-abs(x - fault(h, z)) / 1.2), a = slipped(t), all = a + (pushed(t) - a) * far;
  const w = clamp((h - LOW) / (LAST - LOW)); // the block ends below at one height: what has slid lower isn't shown
  return [x - s * all * (w + (1 - w) * far), y + s * all * w + swell(hypot(x - over(s), z), t) * exp(h / 0.8), z];
}

// ---- meshes
const acts = [], shown = []; // what moves, and what is there only for a while
const as = (id, o) => ((o.userData.id = id), o);
const during = (o, ...spans) => (shown.push((t) => (o.visible = spans.some(([a, b]) => t >= a - 1e-6 && t <= b + 1e-6))), o);
const MAT = { rock: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.5 }), thing: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.4, envMapIntensity: 0.5 }), both: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.5, side: THREE.DoubleSide }) };
const sheet = (n, m, flip = false) => { const tri = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; tri.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); } return tri; };
/** A skin of points: at(t) says where they all are. */
function skin(id, at, tri, tint, { mat = MAT.rock, ink = null, pale = false, bare = false, face = null } = {}) {
  const g = new THREE.BufferGeometry(), p = Float32Array.from(at(0).flat());
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(tri); g.computeVertexNormals();
  if (face) { const n = g.attributes.normal.array; let to = 0; for (let i = 0; i < n.length; i++) to += n[i] * face[i % 3]; if (to < 0) { g.setIndex(range(tri.length, (i) => tri[i - (i % 3) + 2 - (i % 3)])); g.computeVertexNormals(); } } // face: which way it is to look
  if (mat.vertexColors) g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(range(p.length / 3, (i) => tint(i, p[3 * i], p[3 * i + 1], p[3 * i + 2]).toArray()).flat()), 3));
  const m = as(id, new THREE.Mesh(g, mat)); m.castShadow = !pale && !bare; m.receiveShadow = !bare;
  if (ink) m.add(new THREE.Mesh(g, ink));
  acts.push((t) => { if (m.visible) p.set(at(t).flat()); });
  return m;
}
const onSide = (s, P) => (t) => P.map((p) => goes(s, p, t));
const drawn = (id, at, px = 1.25, color = INK, lift = 0.0014) => { const o = as(id, lines(at(0), stroke(px, color, lift))); acts.push((t) => o.userData.set(at(t))); return o; };
const path = (id, s, P, px, color) => drawn(id, (t) => chain(P.map((p) => V(...goes(s, p, t)))), px, color);
const strokesOn = (id, s, list, px, color) => drawn(id, (t) => list.flatMap((P) => chain(P.map((p) => V(...goes(s, p, t))))), px, color);
/** Several shapes, each of one colour, as one. */
function joined(id, parts, { ink = THIN, mat = MAT.thing, crease = 0.5 } = {}) {
  const g = mergeGeometries(parts.map(([geo, c]) => { const one = geo.index ? geo.toNonIndexed() : geo.clone(); for (const a of Object.keys(one.attributes)) if (a !== 'position') one.deleteAttribute(a); const n = one.attributes.position.count, k = col(c).toArray(); one.setAttribute('color', new THREE.Float32BufferAttribute(range(n, () => k).flat(), 3)); return one; }));
  const m = as(id, solid(g, mat, { line: null, crease })); if (ink) m.add(new THREE.Mesh(m.geometry, ink)); return m;
}
const cube = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const pillar = (pts, d, z) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }).translate(0, 0, z);

const spread = (u) => 1 - (1 - u) ** 1.35; // more points near the fault
const alongBed = (s, y, z, n) => range(n + 1, (i) => { const e = edge(s, y, z), far = s * W; return far + (e - far) * spread(i / n); });

export function make() {
  acts.length = shown.length = 0; seed = 23;
  const model = new THREE.Group(), add = (...all) => model.add(...all.filter(Boolean));

  for (const s of [-1, 1]) {
    // ---- the cut faces: in front, at the side and at the back
    for (let k = 0; k < BEDS.length - 1; k++) {
      const [, name, plain] = BEDS[k], colour = s < 0 && k > 1 ? mixed(plain, '#75605a', 0.2) : plain, id = own(name, s), n = s > 0 && k < 6 ? 84 : 46;
      for (const z of [0, -DEEP]) {
        const h = BEDS[k][0] - BEDS[k + 1][0], m = z ? 3 : max(3, ceil(h / 0.1)), P = [];
        for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const y0 = BEDS[k][0] - (h * j) / m, x = s * W + (edge(s, y0, z) - s * W) * spread(i / n), y = line(k, x, z) + (line(k + 1, x, z) - line(k, x, z)) * (j / m); P.push([s * W + (edge(s, y, z) - s * W) * spread(i / n), y, z]); }
        const tint = (_, x, y) => mixed(colour, '#8b7a5c', k ? 0.05 + 0.07 * noise(x * 0.8, y * 5, k) : 0);
        add(skin(id, onSide(s, P), sheet(n, m, (s < 0) === !z ? false : true), tint, { pale: true, face: [0, 0, z ? -1 : 1] }));
        if (k && (z === 0 || k > 0)) add(path(id, s, range(n + 1, (i) => { const x0 = s * W + (edge(s, BEDS[k][0], z) - s * W) * spread(i / n); return [x0, line(k, x0, z), z + (z ? -0.004 : 0.004)]; }), z ? 0.9 : 1.15));
      }
      // the side
      const m = 14, P = [], x = s * W; for (let i = 0; i <= m; i++) for (const j of [0, 0.5, 1]) { const z = (-DEEP * i) / m; P.push([x, line(k, x, z) + (line(k + 1, x, z) - line(k, x, z)) * j, z]); }
      add(skin(id, onSide(s, P), sheet(m, 2, s > 0), () => mixed(colour, '#8b7a5c', k ? 0.1 : 0), { face: [s, 0, 0] }));
      if (k) add(path(id, s, range(m + 1, (i) => [x + s * 0.004, line(k, x, (-DEEP * i) / m), (-DEEP * i) / m]), 1));
    }
    const id = s < 0 ? 'foot' : 'hang', ys = range(30, (i) => (LOW * i) / 29);
    for (const z of [0.004, -DEEP - 0.004]) { add(path(id, s, ys.map((y) => [s * (W + 0.002), y, z]), 1.3)); add(path(id, s, alongBed(s, LOW, 0, 30).map((x) => [x, LOW, z]), 1.3)); }
    add(path(id, s, [0, -0.5, -1].map((u) => [s * W, LOW, u * DEEP]), 1.3));

    // ---- what each rock is made of, drawn as in a book
    const marks = { sand: [], lime: [], slate: [], grit: [], cracks: [], roots: [], stones: [], none: [] };
    // on the cut in front, and on the one at the side, where x runs along its depth
    for (const side of [false, true]) { const [from, to] = side ? [-DEEP, 0] : [-W, W], near = side ? (x) => x > from + 0.12 && x < to - 0.12 : (x, y) => s * (x - edge(s, y)) > 0.14 && abs(x) < W - 0.12, much = side ? 0.2 : 1, layer = side ? (k, x) => line(k, s * W, x) : (k, x) => line(k, x), on = side ? ([x, y, o]) => [s * (W + o), y, x] : (p) => p;
    for (let k = 0; k < BEDS.length - 1; k++) {
      const kind = BEDS[k][3] ?? 'none', up = BEDS[k][0], h = up - BEDS[k + 1][0], put = { push: (P) => marks[kind].push(P.map(on)) };
      if (kind === 'sand') for (let i = 0; i < 120 * h * (side ? 0.7 : 1); i++) { const x = any(from, to), y = up - any(0.13, h - 0.1); if (near(x, y)) put.push([[x - 0.02, y, 0.005], [x + 0.025, y + 0.008, 0.005]]); }
      if (kind === 'slate') for (let i = 0; i < 46 * much; i++) { const x = any(from, to), y = up - 0.12 - floor(any(0, 5)) * 0.125, w = any(0.15, 0.4); if (near(x - w, y) && near(x + w, y)) put.push(range(5, (j) => [x - w + (j * w) / 2, y + 0.012 * sin(5 * x + j), 0.005])); }
      if (kind === 'lime') for (const [j, y0, y1] of [[0, 0, 0.5], [1, 0.5, 1]]) { for (let x = from + (j ? 0.35 : 0.8); x < to; x += any(0.8, 1.05)) if (near(x, up - 0.12) && near(x, up - h)) put.push([[x, layer(k, x) - h * y0 - 0.02, 0.005], [x + 0.03, layer(k, x) - h * (y0 + y1) / 2, 0.005], [x - 0.01, layer(k, x) - h * y1 + 0.02, 0.005]]); if (j) { const xs = side ? range(20, (i) => from + ((to - from) * i) / 19) : alongBed(s, up - h / 2, 0, 40); put.push(xs.map((x) => [x, layer(k, x) - h / 2 + 0.012 * sin(6 * x), 0.005])); } }
      if (kind === 'grit') for (let i = 0; i < 70 * much; i++) { const x = any(from, to), y = up - any(0.13, h - 0.13), a = any(0, PI), w = 0.05; if (near(x, y)) for (const b of [0, PI / 2]) put.push([[x - w * cos(a + b), y - w * sin(a + b), 0.005], [x + w * cos(a + b), y + w * sin(a + b), 0.005]]); }
      if (kind === 'cracks') for (let i = 0; i < 26 * much; i++) { let x = any(from, to), y = up - any(0.15, h - 0.45); const P = [[x, y, 0.005]]; for (let j = 0; j < 4; j++) { x += any(-0.08, 0.2); y -= any(0.05, 0.13); P.push([x, y, 0.005]); } if (P.every(([a, b]) => near(a, b) && b > LOW + 0.08)) put.push(P); }
      if (kind === 'roots') for (let i = 0; i < 50 * much; i++) { let x = any(from, to), y = -0.1; const P = [[x, y, 0.005]]; for (let j = 0; j < 3; j++) { x += any(-0.05, 0.05); y -= any(0.03, 0.09); P.push([x, y, 0.005]); } if (near(x, y - 0.1)) put.push(P); }
      if (kind === 'stones') { // round pebbles in finer stuff
        const all = []; for (let i = 0; i < 700 * much && all.length < 120; i++) { const r = any(0.05, 0.17), x = any(from, to), y = up - any(r + 0.09, h - r - 0.07); if (!near(side ? x : x - s * r, y) || x < from + 0.2 || x > to - 0.2 || all.some(([a, b, q]) => hypot(a - x, b - y) < q + r + 0.04)) continue; all.push([x, y, r, any(0.6, 0.95), any(-0.5, 0.5)]); }
        const P = [], tri = [], hue = [], m = 10; for (const [x, y, r, flat, a] of all) { const o = P.length, c = [C.straw, '#d9dfea', '#eec2b4', '#e6dcc6'][floor(any(0, 4))]; P.push([x, y, 0.006]); hue.push(c); const ring = range(m, (j) => { const b = (2 * PI * j) / m, u = r * cos(b) * (1 + 0.08 * sin(3 * b + x)), v = r * flat * sin(b); return [x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), 0.006]; }); P.push(...ring); hue.push(...ring.map(() => c)); for (let j = 0; j < m; j++) tri.push(o, o + 1 + j, o + 1 + ((j + 1) % m)); put.push([...ring, ring[0]].map(([a, b]) => [a, b, 0.008])); }
        add(skin(own('bed3', s), onSide(s, P.map(on)), tri, (i) => col(hue[i]), { pale: true, face: side ? [s, 0, 0] : [0, 0, 1] }));
      }
    } }
    const inks = { none: ['turf', 1, INK], sand: ['foot', 1.7, '#a07a52'], lime: ['bed1', 0.9, '#b7a67e'], slate: ['mark', 0.9, '#69738a'], grit: ['bed4', 1, '#b96f60'], cracks: ['foot', 0.95, '#94704a'], roots: ['turf', 0.9, '#7c5431'], stones: ['bed3', 0.8, '#7d715a'] };
    for (const [kind, list] of Object.entries(marks)) if (list.length) add(strokesOn(own(inks[kind][0], s), s, list, inks[kind][1], inks[kind][2]));

    // ---- a line round the whole block, for its name stands for all its layers
    { const i = 0.24, slant = 0.42, corners = [[s * (W - i), -i - 0.12], [edge(s, -i - 0.12) + s * slant, -i - 0.12], [edge(s, LOW + i) + s * (s > 0 ? slant : slant), LOW + i], [s * (W - i), LOW + i]], round = 0.2, P = [];
      corners.forEach((c, k) => { const to = (q) => { const d = [q[0] - c[0], q[1] - c[1]], l = hypot(...d); return [c[0] + (d[0] * round) / l, c[1] + (d[1] * round) / l]; }, a = to(corners[(k + 3) % 4]), b = to(corners[(k + 1) % 4]); for (let j = 0; j <= 5; j++) { const u = j / 5; P.push([0, 1].map((q) => (1 - u) ** 2 * a[q] + 2 * u * (1 - u) * c[q] + u * u * b[q])); } const next = corners[(k + 1) % 4], end = [0, 1].map((q) => next[q] + ((c[q] - next[q]) * round) / hypot(next[0] - c[0], next[1] - c[1])), n = 26; for (let j = 1; j < n; j++) P.push([0, 1].map((q) => b[q] + ((end[q] - b[q]) * j) / n)); });
      const m = P.length, Q = P.flatMap(([x, y], k) => { const a = P[(k + m - 1) % m], b = P[(k + 1) % m], l = hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; return [-1, 1].map((e) => [x + e * 0.06 * nx, y + e * 0.06 * ny, 0.01]); }), tri = range(m, (k) => { const a = 2 * k, b = 2 * ((k + 1) % m); return [a, a + 1, b, a + 1, b + 1, b]; }).flat();
      add(skin(id, onSide(s, Q), tri, null, { mat: paint(C.frame, { rough: 0.7, coat: 0 }), pale: true, face: [0, 0, 1] })); }

    // ---- the land
    { const n = s > 0 ? 84 : 54, m = s > 0 ? 44 : 30, P = [], id = own('turf', s); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const z = (-DEEP * j) / m; P.push([s * W + (edge(s, 0, z) - s * W) * spread(i / n) ** 0.9, 0, z]); }
      add(skin(id, onSide(s, P), sheet(n, m, s > 0), (i, x, y, z) => mixed(C.grass, '#3f7f5c', 0.18 + 0.42 * noise(x * 0.8, z * 0.8, 5) + 0.2 * noise(x * 2.6, z * 2.6, 2)).lerp(col('#a9b878'), 0.35 * step(0.7, 0.05, s * (x - fault(0, z)))), { face: [0, 1, 0], mat: MAT.both }));
      const xs = alongBed(s, 0, 0, 84); add(path(id, s, xs.map((x) => [x, 0.002, 0.004]), 1.3), path(id, s, alongBed(s, 0, -DEEP, 60).map((x) => [x, 0.002, -DEEP]), 1.3), path(id, s, range(20, (i) => [s * W, 0.002, (-DEEP * i) / 19]), 1.3), path(id, s, range(40, (i) => [edge(s, 0, (-DEEP * i) / 39), 0.003, (-DEEP * i) / 39]), 1.3));
      const tufts = []; for (let i = 0; i < 260; i++) { const x = any(-W + 0.1, W - 0.1), z = -any(0.1, DEEP - 0.1); if (s * (x - edge(s, 0, z)) < 0.1 || abs(z + 2.75) < 0.62) continue; for (const d of [-0.035, 0.005, 0.04]) tufts.push([[x + d * 0.4, 0.005, z], [x + d, 0.09 - abs(d), z]]); }
      add(strokesOn(id, s, tufts, 0.9, '#3d7a58')); }

    // ---- the road, and a fence beside it: both go right across the fault
    { const id = s < 0 ? 'roadf' : 'roadh', mid = (x) => -2.75 + 0.18 * sin(0.55 * x + 0.6), n = 80, half = 0.42, rows = [[-half - 0.03, -0.01], [-half, 0.045], [-half + 0.09, 0.05], [0, 0.065], [half - 0.09, 0.05], [half, 0.045], [half + 0.03, -0.01]];
      const X = (i, o) => { const z = mid(OUT) + o; return s * W + (fault(0, z) - s * W) * spread(i / n); }, P = []; for (let i = 0; i <= n; i++) for (const [o, y] of rows) { const x = X(i, o); P.push([x, y, mid(x) - o]); }
      add(skin(id, onSide(s, P), sheet(n, rows.length - 1, s > 0), (i, x) => mixed(C.road, '#5f6168', 0.15 + 0.2 * noise(x * 3, i % 7)), { face: [0, 1, 0] }));
      for (const o of [-half, half]) add(path(id, s, range(n + 1, (i) => { const x = X(i, o); return [x, 0.05, mid(x) - o]; }), 1.1));
      const Q = [], tri = []; for (let i = 0; i < 12; i++) { const a = -W + 0.3 + i * 1.13, b = a + 0.55; if (s * (a - edge(s, 0, mid(a))) < 0.08 || s * (b - edge(s, 0, mid(b))) < 0.08) continue; const q = Q.length; for (let j = 0; j <= 3; j++) for (const w of [-0.045, 0.045]) { const x = a + ((b - a) * j) / 3; Q.push([x, 0.074, mid(x) - w]); } for (let j = 0; j < 3; j++) tri.push(q + 2 * j, q + 2 * j + 2, q + 2 * j + 1, q + 2 * j + 1, q + 2 * j + 2, q + 2 * j + 3); }
      add(skin(id, onSide(s, Q), tri, () => col('#ffffff'), { pale: true, face: [0, 1, 0] }));
      // the fence
      const F = [], T = [], bar = (a, b, w, d) => { const q = F.length, up = a[0] === b[0]; for (const e of [a, b]) for (const [u, v] of [[-w, -d], [w, -d], [w, d], [-w, d]]) F.push(up ? [e[0] + u, e[1], e[2] + v] : [e[0], e[1] + u, e[2] + v]); for (let j = 0; j < 4; j++) { const c = q + j, g = q + ((j + 1) % 4); T.push(...(up ? [c, c + 4, g, g, c + 4, g + 4] : [c, g, c + 4, g, g + 4, c + 4])); } T.push(...(up ? [q + 4, q + 7, q + 6, q + 4, q + 6, q + 5] : [])); };
      const fz = -3.45, xs = range(26, (i) => -W + 0.22 + i * 0.52).filter((x) => s * (x - edge(s, 0, fz)) > 0.05);
      for (const x of xs) bar([x, -0.02, fz], [x, 0.4, fz], 0.038, 0.035);
      const last = s < 0 ? fault(0, fz) : null, first = s > 0 ? fault(0, fz) : null;
      for (const y of [0.17, 0.31]) { const all = [...(first ? [first] : []), ...xs, ...(last ? [last] : [])]; for (let i = 0; i < all.length - 1; i++) if (all[i + 1] - all[i] < 0.7) for (let j = 0; j < 2; j++) bar([all[i] + (j * (all[i + 1] - all[i])) / 2, y, fz + 0.045], [all[i] + ((j + 1) * (all[i + 1] - all[i])) / 2, y, fz + 0.045], 0.026, 0.018); }
      add(skin(id, onSide(s, F), T, () => col('#b98a58'), { ink: THIN, mat: MAT.both })); }

    // ---- the crushed rock of the fault: a band on each side of it, in front, behind and on the land, and its rough face
    { const n = 90, ys = range(n + 1, (i) => (LOW * i) / n), tint = (_, x, y) => mixed(C.gouge, '#c0675a', 0.12 + 0.35 * noise(x * 6, y * 6, 3));
      for (const z of [0, -DEEP]) { const P = ys.flatMap((y) => [0, 1].map((u) => [u ? edge(s, y, z) : fault(y, z), y, z])); add(skin('fault', onSide(s, P), sheet(n, 1, (s > 0) === !z ? false : true), tint, { pale: true, face: [0, 0, z ? -1 : 1] })); if (!z) { add(path('fault', s, ys.map((y) => [edge(s, y), y, 0.004]), 0.9, '#8a3d31')); add(path('fault', s, ys.map((y) => [fault(y), y, 0.006]), 0.9, '#8a3d31')); } }
      const m = 40, L = []; for (let i = 0; i <= m; i++) for (const u of [0, 1]) { const z = (-DEEP * i) / m; L.push([u ? edge(s, 0, z) : fault(0, z), 0.001, z]); } add(skin('fault', onSide(s, L), sheet(m, 1, s < 0), tint, { pale: true, face: [0, 1, 0] }));
      if (s > 0) { const k = 34, F = []; for (let i = 0; i <= 16; i++) for (let j = 0; j <= k; j++) { const y = (-2.2 * i) / 16, z = (-DEEP * j) / k, b = j && j < k && i ? 0.09 * max(0, noise(y * 2.4, z * 1.7, 6)) : 0; F.push([fault(y, z) - b, y - b, z]); } add(skin('fault', onSide(s, F), sheet(16, k, true), tint, { face: [-1, -1, 0] })); }
      // broken bits in it
      const bits = []; for (let i = 0; i < 60; i++) { const y = -any(0.3, -LOW - 0.15), u = any(0.25, 0.8), x = fault(y) + (edge(s, y) - fault(y)) * u, a = any(0, PI), w = any(0.02, 0.045); bits.push([[x - w * cos(a), y - w * sin(a), 0.006], [x + w * cos(a), y + w * sin(a), 0.006]]); }
      add(strokesOn('fault', s, bits, 1.2, '#a9503f')); }
  }

  // ---- the bumps that hold: teeth of hard rock which reach from one side into the other
  const BUMPS = [-1.25, -2.3, FOCUS[1], -4.65, -5.7], gaveWay = (y) => 1.13 + (0.24 * abs(y - FOCUS[1])) / 3;
  BUMPS.forEach((y, k) => {
    const x = fault(y), n = 26, m = 5, cells = [[0, 0]]; for (let i = 1; i <= m; i++) for (let j = 0; j < n; j++) cells.push([i / m, (2 * PI * j) / n]);
    const P = cells.map(([u, a]) => { const e = 1 + 0.13 * sin(5 * a + 2 * k) + 0.08 * sin(9 * a + k), p = 0.36 * u * e * cos(a), q = 0.235 * u * e * sin(a) + 0.05 * sin(5 * p + k); return [(p + q) * 0.7071, (q - p) * 0.7071, 0.004 + 0.12 * sqrt(1 - 0.98 * u * u)]; });
    const tri = []; for (let j = 0; j < n; j++) { tri.push(0, 1 + j, 1 + ((j + 1) % n)); for (let i = 0; i < m - 1; i++) { const a = 1 + i * n + j, b = 1 + i * n + ((j + 1) % n); tri.push(a, a + n, b, b, a + n, b + n); } }
    const size = (t) => (t < 3 ? 1 - 0.9 * out(gaveWay(y), gaveWay(y) + 0.1, t) : out(5.05, 5.25, t));
    add(during(skin(`bump${k + 1}`, (t) => P.map(([a, b, c]) => [x + a * size(t), y + b * size(t), c * max(0.05, size(t))]), tri, null, { mat: paint(C.red, { rough: 0.6, coat: 0.1 }), ink: THIN, pale: true, face: [0, 0, 1] }), [0, gaveWay(y) + 0.1], [5.06, 6]));
  });

  // ---- the crack that runs along the fault from the focus, and the focus
  { const n = 110, ragged = range(n + 1, (i) => [0.03 * noise(i * 0.55, 1) + 0.03 * noise(i * 0.21, 4), 0.03 * noise(i * 0.55, 7) + 0.03 * noise(i * 0.21, 4)]), at = (t) => { const g = t < 1 ? 1 : out(1.1, 1.45, t); return range(n + 1, (i) => { const y = FOCUS[1] + (i / n - 0.5) * 2 * (i > n / 2 ? 3.35 : 3.85) * g, u = abs(i / n - 0.5) * 2, w = (0.075 * (1 - u ** 3) + 0.012) * (0.4 + 0.6 * g), [e, f] = ragged[i].map((v) => v * (1 - u * u) * g); return [[OUT - y - w + e, y - w + e, 0.012], [OUT - y + w + f, y + w + f, 0.012]]; }).flat(); };
    add(during(skin('break', at, sheet(n, 1, true), null, { mat: paint(C.red, { rough: 0.5, coat: 0 }), pale: true, face: [0, 0, 1] }), [1.1, 5.06]));
    const star = new THREE.Shape(range(20, (i) => { const r = i % 2 ? 0.23 : 0.48 + 0.04 * sin(i * 2), a = (PI * i) / 10 + 0.1; return new THREE.Vector2(r * cos(a), r * sin(a)); }));
    const f = as('focus', solid(new THREE.ExtrudeGeometry(star, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: 2 }), paint(C.red, { rough: 0.45 }), { line: RIM, cast: false })); f.position.set(...FOCUS, 0.05);
    const dot = as('focus', solid(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 24).rotateX(PI / 2), paint('#ffffff'), { line: THIN, cast: false })); dot.position.set(...FOCUS, 0.165);
    acts.push((t) => { const s = max(0.05, out(1.05, 1.25, t)) * (1 + 0.35 * sin(PI * clamp((t - 1.35) / 0.3))); f.scale.setScalar(t < 1 ? 1 : s); dot.scale.setScalar(t < 1 ? 1 : s); });
    add(during(f, [1.05, 5.06]), during(dot, [1.05, 5.06])); }

  // ---- the two waves through the rock: bands on the cut, and behind it their shells as dashes
  const P1 = (t) => (t < 2 ? 2.5 : t < 3 ? 2.5 * clamp((t - 2.02) / 0.93) : 2.5 + 1.42 * clamp((t - 3.03) / 0.87)), S1 = (t) => (t < 4 ? 0.58 * P1(t) : 0.58 * 3.92 + 1.65 * clamp((t - 4.0) / 0.18));
  const WAVES = [['p1', P1, 0, 0.25, C.blue, 4.05], ['p2', P1, 0.52, 0.16, C.blue, 4.05], ['s1', S1, 0, 0.25, C.violet, 4.26], ['s2', S1, 0.5, 0.16, C.violet, 4.26]];
  for (const [id, R, behind, wide, colour, end] of WAVES) for (const [side, a0] of [['h', -PI / 4], ['f', (3 * PI) / 4]]) {
    const n = 48, r1 = (t) => max(0.03, R(t) - behind), r0 = (t) => max(0.02, r1(t) - wide), z = id[0] === 's' ? 0.03 : 0.02, A = range(n + 1, (i) => a0 + (PI * i) / n), from = R === P1 ? 2.02 : 2.02, start = range(41, (i) => 2.02 + i / 40).find((t) => R(t) - behind > 0.1) ?? from;
    const at = (t) => A.flatMap((a) => [r0(t), (r0(t) + r1(t)) / 2, r1(t)].map((r, j) => [FOCUS[0] + r * cos(a), FOCUS[1] + r * sin(a), z + (j === 1 ? 0.03 : 0)]));
    add(during(skin(id + side, at, sheet(n, 2, true), null, { mat: paint(colour, { rough: 0.5, coat: 0.1 }), pale: true, face: [0, 0, 1] }), [start, end]));
    for (const r of [r0, r1]) add(during(drawn(id + side, (t) => chain(A.map((a) => V(FOCUS[0] + r(t) * cos(a), FOCUS[1] + r(t) * sin(a), z + 0.004))), 1, id[0] === 'p' ? '#1a4699' : '#5f2791'), [start, end]));
  }
  const thinTube = (P, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 5, r, 5, false);
  for (const [id, R, colour, end] of [['p1h', P1, C.blue, 4.05], ['s1f', S1, C.violet, 4.26]]) { // one half hoop level and one upright, at radius 1, that grow
    const rings = [(a) => [cos(a), 0, -sin(a)], (a) => [0, cos(a), -sin(a)]], n = 15, unit = rings.flatMap((f) => range(n, (i) => range(4, (j) => f((PI * (i + 0.2 + (0.6 * j) / 3)) / n))));
    const geo = unit.map((P) => thinTube(P.map((p) => V(...p)), 0.014)), g = mergeGeometries(geo), m = as(id, new THREE.Mesh(g, paint(colour, { rough: 0.6, coat: 0 }))); m.userData.over = true; m.castShadow = m.receiveShadow = false; m.position.set(...FOCUS, 0);
    acts.push((t) => m.scale.setScalar(t < 2 ? 2 : max(0.05, R(t) - 0.12))); add(during(m, [2.25, end]));
  }
  // which way the rock moves in each: to and fro along its way, or across it
  const both = (len, w = 0.075, h = 0.2) => new THREE.Shape([[-len, 0], [-len + 0.28, h], [-len + 0.28, w], [len - 0.28, w], [len - 0.28, h], [len, 0], [len - 0.28, -h], [len - 0.28, -w], [-len + 0.28, -w], [-len + 0.28, -h]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [id, R, angles, across, colour, end] of [['p1h', P1, [0.3 * PI], 0, '#0b2357', 4.05], ['p1f', P1, [PI], 0, '#0b2357', 4.05], ['s1f', S1, [1.25 * PI + 0.0], 1, '#340a57', 4.26], ['s1h', S1, [0.25 * PI], 1, '#340a57', 4.26]]) for (const a of angles) {
    const m = as(id, solid(new THREE.ExtrudeGeometry(both(0.56), { depth: 0.05, bevelEnabled: false }), paint(colour, { rough: 0.5, coat: 0 }), { line: null, cast: false })); m.receiveShadow = false; m.rotation.z = a + (across ? PI / 2 : 0);
    acts.push((t) => { const r = max(0.1, R(t) - 0.125); m.position.set(FOCUS[0] + r * cos(a), FOCUS[1] + r * sin(a), 0.075); }); add(during(m, [2.55, end]));
  }

  // ---- the ground over the focus: a dashed line up to it, a pin, and the first wave's ring on the land
  { const top = SLIP - FOCUS[1], n = 11, dash = range(n, (i) => { const y = FOCUS[1] + 0.45 + ((top - 0.45) * i) / n; return [y, y + 0.19]; });
    dash.forEach(([a, b], i) => add(during(as('plumb', solid(new THREE.BoxGeometry(0.07, b - a, 0.03).translate(FOCUS[0], (a + b) / 2, 0.09), paint('#2a3246', { rough: 0.6, coat: 0 }), { line: null, cast: false })), [3.05 + 0.04 * i, 5.06])));
    const prof = [[0.001, 0], [0.05, 0.12], [0.15, 0.42], [0.3, 0.72], [0.36, 0.95], [0.33, 1.13], [0.22, 1.27], [0.1, 1.33], [0.001, 1.345]], c = new THREE.CatmullRomCurve3(prof.map(([x, y]) => V(x, y, 0)), false, 'centripetal');
    const pin = new THREE.Group(); pin.add(as('epi', solid(new THREE.LatheGeometry(range(41, (i) => { const p = c.getPoint(i / 40); return new THREE.Vector2(max(1e-4, p.x), p.y); }), 40), paint(C.red, { rough: 0.35, coat: 0.6 }), { line: RIM, crease: 1.2 })));
    const eye = as('epi', solid(new THREE.SphereGeometry(0.15, 24, 16), paint('#ffffff'), { line: THIN })); eye.position.set(-0.07, 0.95, 0.27); pin.add(eye);
    acts.push((t) => { const s = t < 3 ? 1 : max(0.05, out(3.5, 3.75, t)); pin.position.set(...goes(1, [NEW, 0.01, 0], t < 3 ? 2 : t)); pin.position.z = -0.03; pin.scale.setScalar(s); });
    add(during(pin, [3.5, 5.06])); }
  /** A round ridge on the land about the place over the focus. */
  function ridge(id, R, spans, colour, wide, high, { from = 0, to = PI, s = 1, n = 48 } = {}) {
    const rows = 4, a0 = (i) => from + ((to - from) * i) / n, at = (t) => range(n + 1, a0).flatMap((a) => range(rows + 1, (j) => { const u = (2 * j) / rows - 1, r = max(0.02, R(t) + u * wide); return goes(s, [over(s) + r * cos(a), 0.015 + high * (1 - u * u), -r * sin(a) + (sin(a) < 1e-6 ? 0.006 : 0)], t); }));
    add(during(skin(id, at, sheet(n, rows, false), null, { mat: paint(colour, { rough: 0.6, coat: 0 }), pale: true, face: [0, 1, 0] }), ...spans));
  }
  ridge('gp', (t) => 0.25 + 0.7 * clamp((t - 3.8) / 0.18), [[3.8, 4.1]], C.blue, 0.13, 0.07);
  ridge('s1h', (t) => 0.25 + 0.7 * clamp((t - 4.13) / 0.12), [[4.14, 4.26]], C.violet, 0.13, 0.07);
  const begins = (i, r) => range(200, (k) => 4.2 + k / 200).find((t) => ringAt(i, t) > r) ?? 5, WIDE = 0.1, STEP = FOCUS[0] - (OUT - SLIP); // how far it is to the step in the ground
  for (const i of [1, 2]) ridge(`roll${i + 1}`, (t) => ringAt(i, t), [[begins(i, 0.2), 5.06]], C.ring, WIDE, 0.06);
  // The first ring runs over the step on to the other block: there in short pieces, each of which changes over when it comes to the step.
  const last = Math.acos(-STEP / (FIRST + 0.1)), parts = 8; ridge('roll1', (t) => ringAt(0, t), [[begins(0, 0.2), 5.06]], C.ring, WIDE, 0.06, { to: last });
  for (let k = 0; k < parts; k++) { const from = last + ((PI - last) * k) / parts, to = last + ((PI - last) * (k + 1)) / parts, there = begins(0, -STEP / cos((from + to) / 2)); ridge('roll1', (t) => ringAt(0, t), [[begins(0, 0.2), there - 0.026]], C.ring, WIDE, 0.06, { from, to, n: 4 }); if (there < 4.97) ridge('roll1', (t) => ringAt(0, t), [[there, 5.06]], C.ring, WIDE, 0.06, { from, to, n: 4, s: -1 }); }
  for (const a of [0.08, 0.36, 0.66, 0.92]) { // which way they run
    const m = as('roll3', arrow(V(0, 0, 0), V(0.95, 0, 0), paint(C.ring, { rough: 0.6, coat: 0 }), { r: 0.075, head: 0.22, long: 0.4, line: THIN })), g = new THREE.Group(); m.traverse((o) => (o.castShadow = o.receiveShadow = false)); g.add(m); g.rotation.y = a * PI;
    acts.push((t) => { const r = ringAt(2, t) + 0.14, p = goes(1, [NEW + r * cos(a * PI), 0, -r * sin(a * PI)], t); g.position.set(p[0], p[1] + 0.16, p[2]); }); add(during(g, [begins(2, 0.3), 5.06])); }

  // ---- which way each side has slipped: two half arrows along the fault
  for (const [id, s] of [['hang', 1], ['foot', -1]]) {
    const half = new THREE.Shape([[-1.05, 0], [1.05, 0], [0.3, -0.56], [0.3, -0.21], [-1.05, -0.21]].map(([x, y]) => new THREE.Vector2(x, y))), m = as(id, solid(new THREE.ExtrudeGeometry(half, { depth: 0.07, bevelEnabled: false }), paint('#2a3246', { rough: 0.6, coat: 0 }), { line: THIN, cast: false })); m.receiveShadow = false;
    m.rotation.z = s > 0 ? 0.75 * PI : -0.25 * PI;
    const y = -5.05, off = 0.3; acts.push((t) => { const go = 0.9 * (clamp((t - 1.42) / 0.3) - 0.5); m.position.set(OUT - y + s * (off - go * 0.7071), y + s * (off + go * 0.7071), 0.06); }); add(during(m, [1.45, 2.1]));
  }

  // ---- the push from both sides
  for (const [id, s] of [['pushL', -1], ['pushR', 1]]) { const y = -4.6, z = s < 0 ? -1.2 : -0.1, a = as(id, arrow(V(s * 1.55, 0, 0), V(0, 0, 0), paint('#f08c3a', { rough: 0.45 }), { r: 0.2, head: 0.44, long: 0.62 })); a.traverse((o) => (o.castShadow = o.receiveShadow = false));
    const g = new THREE.Group(); g.add(a); acts.push((t) => g.position.set(s * (W + 0.06) - s * pushed(t) + s * 0.35 * (1 - out(0.03, 0.4, t) * (t < 3 ? 1 : 0) - (t > 3 ? out(5.15, 5.5, t) : 0)), y, z)); add(during(g, [0.04, 1.35], [5.15, 6])); }

  // ---- houses and trees. Each stands on the ground and leans with it
  const stands = (o, s, x, z, tilt = () => 0) => { o.rotation.order = 'ZXY'; acts.push((t) => { const p = goes(s, [x, 0, z], t), a = goes(s, [x - 0.6, 0, z], t), b = goes(s, [x + 0.6, 0, z], t), c = goes(s, [x, 0, z - 0.35], t), d = goes(s, [x, 0, z + 0.35], t); o.position.set(p[0], p[1] - 0.02, p[2]); o.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]) + tilt(t); o.rotation.x = Math.atan2(c[1] - d[1], 0.7) * 1; }); add(o); return o; };
  const STACK = { w: 0.25, d: 0.25, x: 0.33, z: 0.1 };
  const chimney = (h = 0.62) => { const { w, d } = STACK, rows = 6, one = h / rows; return [...range(rows, (i) => [cube(w - (i % 2) * 0.014, one, d - (i % 2) * 0.014, 0, one * (i + 0.5), 0), i % 2 ? '#c0604a' : '#d27860']), [cube(w + 0.08, 0.07, d + 0.08, 0, h + 0.035, 0), '#8f98aa'], [new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12).translate(0, h + 0.12, 0), '#b4553f']]; };
  function house(n, turn, wall = '#fdf8ea') {
    const g = new THREE.Group(), w = 0.56, d = 0.48, h = 0.62, top = 1.12, body = pillar([[-w, 0], [w, 0], [w, h], [-w, h]], 2 * d, -d), gables = [-w, w - 0.02].map((x) => new THREE.ExtrudeGeometry(new THREE.Shape([[-d, 0], [d, 0], [0, top - h]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.02, bevelEnabled: false }).rotateY(PI / 2).translate(x, h, 0));
    const win = (x, y, z, side) => (side ? [[cube(0.03, 0.22, 0.2, x, y, z), '#ffffff'], [cube(0.045, 0.16, 0.14, x, y, z), '#5f7fb0']] : [[cube(0.2, 0.22, 0.03, x, y, z), '#ffffff'], [cube(0.14, 0.16, 0.045, x, y, z), '#5f7fb0']]);
    g.add(joined(`h${n}body`, [[body, wall], ...gables.map((k) => [k, wall]), [cube(2 * w + 0.04, 0.08, 2 * d + 0.04, 0, 0.04, 0), '#aab1c0'], [cube(0.22, 0.4, 0.04, -0.02, 0.24, d), '#9a5f3a'], ...win(-0.33, 0.36, d), ...win(0.33, 0.36, d), ...win(-w, 0.36, 0.18, 1), ...win(-w, 0.36, -0.18, 1), ...win(w, 0.36, 0, 1), ...win(-w, 0.78, 0, 1)]));
    const slope = Math.atan2(top - h, d), long = hypot(top - h, d) + 0.16, tiles = [1, -1].flatMap((q) => range(5, (i) => [cube(2 * w + 0.22, 0.055, long / 5 + 0.03, 0, 0, 0).rotateX(0.09).translate(0, 0, (i + 0.5) * (long / 5)).rotateX(slope).translate(0, top + 0.03, 0).rotateY(q > 0 ? 0 : PI), i % 2 ? '#d9583f' : '#e36f55']));
    g.add(joined(`h${n}roof`, [...tiles, [cube(2 * w + 0.24, 0.07, 0.1, 0, top + 0.05, 0), '#c44a34']]));
    g.rotation.y = turn; return g;
  }
  const put = (n, s, x, z, turn, stack = true, tilt) => { const o = new THREE.Group(), h = house(n, turn); if (stack) { const c = joined(`h${n}stack`, chimney()); c.position.set(STACK.x, 0.84, STACK.z); h.add(c); } o.add(h); stands(o, s, x, z, tilt); return o; };
  put(1, -1, -5.0, -1.55, 0.2); put(3, 1, 4.0, -4.3, -0.15);
  const H2 = [4.6, -1.5], leans = (t) => -0.05 * out(4.6, 4.8, t) * (t < 5.3 ? 1 : 0); put(2, 1, ...H2, 0.12, false, leans);
  { // the chimney that falls: whole while it stands, then in three pieces that tumble over the edge of the roof
    const cuts = [[0, 0.2], [0.2, 0.42], [0.42, 0.62]], rows = 6, at = [STACK.x + 0.02, 0.84, STACK.z + 0.02], land = [[0.52, 0.12, 0.75, 1.9], [0.98, 0.12, 0.62, 1.45], [1.42, 0.13, 0.78, 2.9]];
    cuts.forEach(([a, b], k) => {
      const one = 0.62 / rows, parts = range(rows, (i) => i).filter((i) => (i + 0.5) * one > a && (i + 0.5) * one < b).map((i) => [cube(STACK.w - (i % 2) * 0.014, one, STACK.d - (i % 2) * 0.014, 0, one * (i + 0.5) - (a + b) / 2, 0), i % 2 ? '#c0604a' : '#d27860']);
      if (k === 2) parts.push([cube(STACK.w + 0.08, 0.07, STACK.d + 0.08, 0, 0.655 - (a + b) / 2, 0), '#8f98aa'], [new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12).translate(0, 0.74 - (a + b) / 2, 0), '#b4553f']);
      const m = joined('h2stack', parts), mid = [at[0], at[1] + (a + b) / 2, at[2]], [lx, ly, lz, turn] = land[k];
      acts.push((t) => {
        const go = t > 5.3 ? 0 : clamp((t - 4.58 - 0.015 * (2 - k)) / 0.26), base = goes(1, [H2[0], 0, H2[1]], t), rest = goes(1, [H2[0] + lx, 0, H2[1] + lz], t), p = goes(1, [H2[0] - 0.6, 0, H2[1]], t), q = goes(1, [H2[0] + 0.6, 0, H2[1]], t), lean = Math.atan2(q[1] - p[1], q[0] - p[0]) + leans(t);
        const stand = [base[0] + mid[0] * cos(lean) - mid[1] * sin(lean), base[1] + mid[0] * sin(lean) + mid[1] * cos(lean) - 0.02, base[2] + mid[2]], f = go * go;
        m.position.set(stand[0] + (rest[0] - stand[0]) * go, stand[1] + (rest[1] + ly - stand[1]) * f + 0.5 * go * (1 - go), stand[2] + (rest[2] - stand[2]) * go); m.rotation.z = lean * (1 - go) - turn * go;
      }); add(during(m, [0, 5.2], [5.45, 6])); // a hundred years later it is mended
    }); }
  function fir(n, s, x, z, h) { // a fir in four tiers, each with a ragged edge
    const g = new THREE.Group(); g.add(as(`t${n}trunk`, solid(new THREE.CylinderGeometry(0.06, 0.09, 0.5, 10).translate(0, 0.22, 0), paint('#a5713f', { rough: 0.8, coat: 0 }), { line: THIN })));
    const P = [], tri = [], tint = [], m = 18; for (let k = 0; k < 4; k++) { const y0 = 0.36 + k * 0.33, r = 0.5 - 0.105 * k, o = P.length; P.push([0, y0 + 0.62 - 0.03 * k, 0], [0, y0 + 0.1, 0]); tint.push(mixed('#5fa67f', '#ffffff', 0.05), col('#2f6248')); for (let j = 0; j < m; j++) { const a = (2 * PI * j) / m + k, q = r * (j % 2 ? 1 : 0.74) * (1 + 0.1 * noise(j * 1.3, k * 2, n)); P.push([q * cos(a), y0 + (j % 2 ? -0.03 : 0.05), q * sin(a)]); tint.push(j % 2 ? col('#4b9070') : col('#3b7a5c')); } for (let j = 0; j < m; j++) { const a = o + 2 + j, b = o + 2 + ((j + 1) % m); tri.push(o, b, a, o + 1, a, b); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(tint.flatMap((c) => c.toArray()), 3)); geo.setIndex(tri); geo.computeVertexNormals();
    const crown = as(`t${n}crown`, new THREE.Mesh(geo, MAT.thing)); crown.castShadow = crown.receiveShadow = true; crown.add(new THREE.Mesh(geo, RIM)); g.add(crown); g.scale.setScalar(h); stands(g, s, x, z);
  }
  fir(1, -1, -6.2, -0.75, 0.75); fir(3, -1, -6.15, -4.5, 0.95); fir(3, -1, -5.1, -4.7, 0.8); fir(1, -1, -3.75, -4.5, 0.9); fir(2, 1, 6.3, -1.9, 0.85); fir(2, 1, 1.9, -4.5, 0.95); fir(2, 1, 0.9, -4.8, 0.75); fir(2, 1, -1.5, -4.3, 0.85);

  // ---- clods that break off the new step
  { const list = range(16, (i) => ({ z: -0.12 - (i / 16) * (DEEP - 0.3) + any(-0.08, 0.08), x: any(0.1, 0.5), r: any(0.07, 0.15), k: i })), unit = new THREE.IcosahedronGeometry(1, 1), U = range(unit.attributes.position.count, (i) => new THREE.Vector3().fromBufferAttribute(unit.attributes.position, i).toArray());
    const at = (t) => list.flatMap(({ z, x, r, k }) => { const f = t < 1 ? 1 : clamp((t - 1.56) / 0.2), end = goes(-1, [fault(0, z) - 2 * SLIP - x * 0.9 + 0.2, r * 0.5, z], t); return U.map(([a, b, c]) => { const j = 1 + 0.3 * noise(a * 1.5 + k * 3, b * 1.5, c * 1.5); return [end[0] + 0.25 * (1 - f) + a * r * j * 1.2, end[1] + 0.8 * (1 - f * f) + b * r * j * 0.8, end[2] + c * r * j]; }); });
    add(during(skin('turff', at, range(U.length * list.length, (i) => i), (i) => mixed(C.soil, '#7d5533', 0.25 + 0.3 * noise(i * 0.1, 2)), { ink: THIN, mat: MAT.thing }), [1.56, 5.2])); }

  const here = (s, p, t) => V(...goes(s, p, t)), wave = (R, a, off = 0.125) => (t) => { const r = max(0.12, R(t) - off); return V(FOCUS[0] + r * cos(a), FOCUS[1] + r * sin(a), 0.08); };
  const pAt = wave(P1, -0.42), sAt = wave(S1, 1.42 * PI);
  return {
    model, steps: 6, floor: LOW, view: { yaw: -0.32, pitch: 0.42, dist: 27, look: V(0, -3.05, -1.5), reach: 8 },
    times: [2000, 2400, 2200, 2000, 3200, 2200],
    lit: { focus: 0.1, epi: 0.08, gp: 0.1, roll1: 0.03, roll2: 0.03, roll3: 0.03, markf: 0.85, markh: 0.85 },
    small: { bump3: { at: V(FOCUS[0], FOCUS[1], 0.13), room: 0.4, beside: [10, 175], during: [[0, 1.1], [5.3, 6]], wide: [[0, 1], [5.45, 6]] },
      roll1: { at: (t) => { const r = clamp(ringAt(1, t), 0.25, FIRST), a = 0.9 * PI; return V(...goes(1, [NEW + r * cos(a), 0.12, -r * sin(a)], t)); }, room: 0.6, beside: [-150, -130], during: [[4.4, 5.06]] } },
    simplified: 'Not to scale. Bends, slip, waves, houses and trees are far too big. The layers begin unbroken. Real slips take only a piece of a fault, and the step in the ground wears away. Only the first two rings of each wave are drawn, with small arrows for the way the rock shakes. The thin dashed curves are the same waves deeper in the rock, for they spread as balls. Real waves can’t be seen in the rock.',
    pose(t) { for (const act of shown) act(t); for (const act of acts) act(t); },
    names(t) {
      return [
        { id: 'foot', at: here(-1, [-W + 0.24, -5.2, 0.02], t), dx: -190, dy: 20, near: 15 }, { id: 'markf', at: here(-1, [-5.3, -2.85, 0.02], t), dx: -170, dy: -10, near: 13 },
        { id: 'hang', at: here(1, [W - 0.24, -2.1, 0.02], t), dx: 160, dy: -10, near: 15 }, { id: 'fault', at: V(fault(-6.75), -6.75, 0.03), dx: 210, dy: 20, near: 11 },
        { id: 'p1h', at: pAt(t), dx: 260, dy: 40, near: 13 }, { id: 's1f', at: sAt(t), dx: -20, dy: 120, near: 11 },
        { id: 'focus', at: V(...FOCUS, 0.2), dx: 330, dy: -60, near: 10 }, { id: 'epi', at: here(1, [NEW, 0.05, 0.02], max(t, 2)), dx: -65, dy: -135, near: 11 },
      ];
    },
  };
}
