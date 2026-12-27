// The Earth as a ball with a piece cut out from pole to pole, so that one looks at its shells, and beside it a piece of its skin, large.
// Its moments are the steps of the picture: 0 the paint is fresh, 1 rock has crept and iron has swirled, 2 hot rock rises and cold plates
// sink, 3 the continents have drifted, 4 the iron turns over and makes a magnetic field, 5 one has gone down to the middle.
// The land lies where it really does: the cuts run along two real meridians, through Africa and through Australia.
import { THREE, V, INK, paint } from './kit/kit.js';
import { step, clamp } from './kit/field.js';
import { lines, stroke, chain, THIN, RIM } from './kit/parts.js';
import { shape, sliced, creases, inked } from './kit/solids.js';
const { PI, sin, cos, hypot, abs, exp, sqrt, max, min, sign, asin, atan2, floor } = Math;
const RAD = PI / 180;

// ---- its measures. 5 units are 6371 km: the radii of the core are true, the crust is not
const R = 5, CORE = 2.73, INNER = 0.96, SEABED = 4.93, MOHO = 4.72, STIFF = 4.5, HOME = V(-1.45, 0, 0);
const PROUD = -0.45; // the iron is cut back this much deeper than the mantle, so that the inner core stands before it as a whole ball
const WEST = 42, EAST = 142, AHEAD = 60; // the two meridians of the cut, and the one that would look at us
const C = { sea: '#7ea9ee', crust: '#a596ea', land: '#c9cdd4', landCut: '#c3cad6', rose: '#f3b7a8', straw: '#eec46a', cream: '#f8edcf', green: '#3f9f7c', red: '#e2503a', stiff: '#a08796', ink: '#2b417c', field: '#2f62d9' };
const mixed = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t));

let seed = 23;
const grid = Array.from({ length: 4096 }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
/** Smooth chance from -1 to 1. */
function noise(x, y, z = 0) {
  const [i, j, k] = [x, y, z].map(floor), f = (v) => v * v * (3 - 2 * v), [u, v, w] = [f(x - i), f(y - j), f(z - k)];
  const g = (a, b, c) => grid[(((i + a) * 73 + (j + b) * 179 + (k + c) * 283) % 4096 + 4096) % 4096], l = (a, b, t) => a + (b - a) * t;
  return 2 * l(l(l(g(0, 0, 0), g(1, 0, 0), u), l(g(0, 1, 0), g(1, 1, 0), u), v), l(l(g(0, 0, 1), g(1, 0, 1), u), l(g(0, 1, 1), g(1, 1, 1), u), v), w) - 1;
}

// ---- places on the ball
const out = (lon, lat = 0) => { const a = (lon - AHEAD) * RAD, c = cos(lat * RAD); return V(sin(a) * c, sin(lat * RAD), cos(a) * c); };
/** The two cut faces: e goes out along the cut, n out of it towards us. */
const FACE = { a: { lon: WEST, e: out(WEST), n: out(WEST + 90) }, b: { lon: EAST, e: out(EAST), n: out(EAST - 90) } };
/** On a cut: at a latitude, r from the middle, o in front of it. */
const on = (f, lat, r, o = 0) => FACE[f].e.clone().multiplyScalar(r * cos(lat * RAD)).add(V(0, r * sin(lat * RAD), 0)).addScaledVector(FACE[f].n, o);

// ---- the land: outlines by longitude and latitude
const A = {
  africa: [-6, 35.8, -2, 35.2, 3, 36.9, 10, 37.3, 11, 34, 15, 32.3, 20, 31, 23, 32.6, 29, 31, 32.5, 31.2, 34.6, 31.6, 36, 36.4, 42, 37, 60, 37, 60, 12, 51, 11.5, 48, 5, 45, 2, 41.5, -1.8, 39.5, -4.5, 39, -7, 40.5, -10.5, 40.5, -15.5, 37, -17.7, 35, -20, 35.5, -23.5, 33, -25.5, 32.5, -28.5, 29, -32, 25, -34, 20, -34.8, 18.4, -34.3, 18.2, -32.5, 15.5, -28, 14.5, -23, 11.8, -18, 12.5, -14, 13.5, -9, 12, -6, 9, -1, 9.8, 1, 9, 4, 6, 4.3, 4.5, 6.3, 1, 6, -4, 5.2, -8, 4.4, -13, 8.5, -15, 11, -17.5, 14.7, -16.5, 16, -17, 21, -13, 27.7, -9.8, 31.5],
  redSea: [32.8, 29.4, 34.6, 27.6, 37.6, 22.5, 39.6, 18.5, 43.2, 13, 42.6, 16.4, 39.4, 21, 35.4, 28],
  europe: [-9, 37, -9.3, 43, -1.5, 43.4, -1.2, 46, -4.7, 48.4, 1.5, 50.5, 4, 52, 8.5, 54, 8.3, 57, 10.6, 57.5, 10.5, 54.2, 14, 54, 19, 54.5, 21.3, 57, 24, 57.5, 23.5, 59.3, 29.5, 59.9, 23, 60, 21.5, 62, 25.3, 65, 22, 65.8, 17.3, 61, 18.5, 60, 16.5, 57, 14.3, 55.5, 12.8, 55.6, 11, 59, 7, 58, 5, 61, 12, 66, 19, 70, 28, 71, 41, 67.4, 40, 66.2, 35, 64.5, 38, 64, 44, 66, 50, 68.5, 60, 69, 60, 37, 42, 37, 36, 36.4, 30.5, 36.3, 27.5, 37, 26.5, 40, 26, 40.8, 23, 40.3, 24, 38, 22.8, 36.5, 21, 38.5, 19.4, 41.5, 15, 44.5, 13.6, 45.6, 12.3, 45, 13.5, 43.5, 16, 41.8, 18.4, 40, 16.5, 39.8, 17, 38.8, 15.8, 38, 15, 40.2, 12, 42, 10, 44, 8, 44, 4.5, 43.4, 3, 42.4, -0.3, 39.5, -2, 36.8, -5.5, 36],
  blackSea: [28.2, 42, 28.8, 44, 31, 46.4, 33.5, 46, 33.6, 44.6, 36.5, 45.2, 38, 44.5, 41.4, 42.2, 41, 41, 35, 42, 31, 41.2],
  britain: [-5.5, 50.1, 1.3, 51.2, 1.5, 52.8, -0.2, 53.8, -2, 56, -2, 57.6, -4, 58.6, -6, 57.5, -5, 55, -3, 54, -4.5, 53, -5.2, 51.8, -3, 51.3], ireland: [-10, 52, -6.3, 52.2, -6, 54, -7.5, 55.3, -10, 54], iceland: [-22, 64, -14, 65, -16, 66.4, -23, 66],
  sicily: [12.4, 38.2, 15.6, 38.4, 15, 36.6], sardinia: [8.4, 39, 9.8, 39.2, 9.6, 43, 8.5, 42],
  north: [-168, 66, -156, 71, -128, 70, -115, 68, -95, 68, -82, 68, -87, 64, -94, 60, -92, 57, -82, 55, -79, 51.5, -78, 58, -73, 62, -65, 59, -56, 53, -60, 50, -66, 49, -61, 46, -66, 44, -70, 43, -70, 41.7, -74, 40.5, -76, 37, -76, 35, -81, 31.5, -80, 26.5, -81.2, 25.3, -83, 29.5, -90, 29.5, -97, 27.5, -97.7, 22, -95, 18.5, -91, 19, -90.3, 21.2, -87, 21.4, -88.3, 16, -83.3, 15, -83.5, 11, -79.5, 9.4, -77, 8.8, -72, 12, -62, 10.5, -52, 5, -50, 0, -44, -2.5, -35.2, -5.5, -35, -9, -39, -13, -39, -18, -41, -22, -48, -26, -49, -29, -53.5, -34, -58, -34.5, -57, -38, -62, -39, -65, -43, -67.5, -46, -69, -51, -65.5, -55, -72, -53.5, -75, -49, -73.5, -42, -73.5, -37, -71.5, -30, -70.3, -18.5, -76, -14, -81, -6, -80, -2, -80, 1, -77.5, 4, -78, 7.3, -80.5, 7.5, -85.5, 10.5, -88, 13, -94, 16, -102, 18, -105.5, 20.5, -109, 25.5, -113, 31, -114.7, 31.5, -110, 23.5, -112, 25, -115, 30, -117.2, 32.7, -120.6, 34.5, -124, 40, -124, 46.5, -123, 49, -131, 55, -140, 60, -150, 60.5, -158, 56.5, -163, 55, -157, 58.8, -165, 61, -161, 64.5],
  greenland: [-45, 60, -53, 66, -54, 70, -60, 75.5, -72, 78, -60, 82, -33, 83.5, -18, 80, -20, 74, -23, 70, -38, 65.5], baffin: [-65, 62, -62, 67, -78, 73.5, -88, 73.5, -75, 67, -73, 64.5], ellesmere: [-64, 82, -90, 81, -95, 76.5, -80, 76], victoria: [-105, 69, -117, 70, -115, 73, -105, 73], cuba: [-85, 22.6, -75, 20.6, -74.5, 19.6, -80, 21.4],
  siberia: [130, 52, 140.5, 52.8, 143, 53.6, 141, 55, 136, 55, 143, 59.2, 149, 59.5, 155, 59.3, 160, 61.5, 163, 62, 157, 58, 155.8, 54, 156.7, 51, 160, 53, 162, 56, 164, 60, 170, 60, 179, 62.5, 189, 66, 180, 69, 170, 70, 160, 69.7, 150, 72, 140, 72.7, 130, 71],
  australia: [113.5, -22, 114, -26, 115.5, -32, 115, -34.3, 118, -35, 124, -33, 131, -31.5, 136, -34.8, 138, -33.5, 140, -37.5, 146, -39, 150, -37.3, 153, -31, 153, -25.5, 149, -21, 146, -19, 145.3, -15, 142.5, -10.8, 141.5, -13.5, 140.5, -17.5, 136, -15, 136.5, -12, 131, -12, 129, -15, 122.5, -17.5], tasmania: [145, -41, 148.2, -41, 147, -43.5], zealandN: [173, -35, 178.5, -37.7, 175, -41.4, 174, -39], zealandS: [172.7, -40.7, 174, -42, 169, -46.5, 166.5, -46],
};
for (const k of Object.keys(A)) A[k] = Array.from({ length: A[k].length / 2 }, (_, i) => [A[k][2 * i], A[k][2 * i + 1]]);
/** How far inside an outline a place is, in degrees along the ground. */
function inside(P, lon, lat) {
  const s = cos(lat * RAD); let best = 1e9, odd = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const wrap = (l) => ((((l - lon + 180) % 360) + 360) % 360) - 180; let ax = wrap(P[j][0]), bx = wrap(P[i][0]); const ay = P[j][1] - lat, by = P[i][1] - lat;
    if (abs(ax - bx) > 180) return -99;
    if (ay > 0 !== by > 0 && ax + ((bx - ax) * -ay) / (by - ay) > 0) odd = !odd;
    ax *= s; bx *= s; const ex = bx - ax, ey = by - ay, u = clamp(-(ax * ex + ay * ey) / (ex * ex + ey * ey || 1)); best = min(best, hypot(ax + u * ex, ay + u * ey));
  }
  return odd ? best : -best;
}
// mountains: how high, how wide, and where they run
const RANGES = [[0.17, 2.2, [6, 45, 14, 47]], [0.1, 2, [18, 48, 25, 46]], [0.11, 2.2, [-8, 31, 9, 35.5]], [0.13, 3.6, [38, 13, 36, 2, 33, -8]], [0.12, 4, [29, -30, 31, -20, 34, -14]], [0.08, 4, [15, -12, 17, -24]], [0.12, 3, [6, 23, 18, 21]], [0.12, 2.6, [7, 60, 16, 67, 22, 69]], [0.2, 2.4, [30, 39, 44, 41]], [0.1, 2, [42, 20, 44, 15]], [0.07, 2, [-5, 42.6, 1, 42.6]],
  [0.24, 3.4, [-70, -52, -71, -33, -67, -21, -76, -10, -78, 2, -73, 8]], [0.22, 5, [-150, 63, -132, 60, -118, 50, -110, 40, -105, 32, -100, 20]], [0.09, 3, [-84, 35, -72, 44]], [0.09, 5, [-45, -20, -42, -10]], [0.2, 9, [-42, 74, -40, 68]], [0.13, 4, [135, 66, 150, 63, 170, 66]], [0.12, 2, [158, 56, 160, 60]], [0.11, 3, [146, -18, 151, -28, 147, -37]], [0.12, 1.2, [168, -45, 173, -42]], [0.1, 1.4, [15, 42, 12, 44]], [0.11, 2, [15, 45, 21, 41]]]
  .map(([h, w, p]) => [h, w, Array.from({ length: p.length / 2 }, (_, i) => out(p[2 * i], p[2 * i + 1]))]);
const known = new Map();
/** How high the land stands over the sea, too high by far. d: how far it is to the coast. */
function height(p, d) {
  let h = 0.05 * (1 - exp(-d / 0.9)) + 0.012;
  const rough = noise(p.x * 9, p.y * 9, p.z * 9), fine = noise(p.x * 21, p.y * 21, p.z * 21);
  for (const [top, wide, line] of RANGES) { let far = 99; for (let i = 0; i + 1 < line.length; i++) { const e = line[i + 1].clone().sub(line[i]), u = clamp(p.clone().sub(line[i]).dot(e) / e.lengthSq()); far = min(far, p.distanceTo(line[i].clone().addScaledVector(e, u)) / RAD); } if (far < 3 * wide) h += top * exp(-((far / wide) ** 2)) * (0.7 + 0.6 * rough + 0.8 * fine); }
  return h + (1 - exp(-d / 2)) * (0.03 * rough + 0.016 * fine);
}
const lonLat = (p) => [atan2(p.x, p.z) / RAD + AHEAD, asin(clamp(p.y / p.length(), -1, 1)) / RAD];
const plate = (list, holes = []) => { const f = (p) => { const [lon, lat] = lonLat(p); let d = -99; for (const k of list) d = max(d, inside(A[k], lon, lat)); for (const k of holes) if (d > 0) d = min(d, -inside(A[k], lon, lat)); return d; }; return f; };
const icy = (p) => { const [lon, lat] = lonLat(p), rim = -69 + 4 * noise(p.x * 3 + 7, p.z * 3) + 1.5 * noise(p.x * 9, p.z * 9) + 7 * exp(-((((((lon + 60 + 540) % 360) - 180) / 7) ** 2))) - 6 * exp(-((((((lon + 170 + 540) % 360) - 180) / 18) ** 2))); return rim - lat; };

// a ball of small faces, the ground for all land
const GROUND = (() => { const raw = new THREE.IcosahedronGeometry(1, 104).attributes.position.array, at = new Map(), pos = [], tri = []; for (let i = 0; i < raw.length; i += 3) { const key = `${Math.round(raw[i] * 2e4)} ${Math.round(raw[i + 1] * 2e4)} ${Math.round(raw[i + 2] * 2e4)}`; if (!at.has(key)) { at.set(key, pos.length / 3); pos.push(raw[i], raw[i + 1], raw[i + 2]); } tri.push(at.get(key)); } return { pos, tri }; })();
const pick = ({ pos, tri }, keep) => { const t = []; for (let i = 0; i < tri.length; i += 3) if (keep(tri[i]) || keep(tri[i + 1]) || keep(tri[i + 2])) t.push(tri[i], tri[i + 1], tri[i + 2]); const m = new Map(), P = []; for (const i of t) if (!m.has(i)) { m.set(i, P.length / 3); P.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); } return { pos: P, tri: t.map((i) => m.get(i)) }; };

/** Turns faces so that most of them look one way. */
function facing(P, tri, look) {
  const [a, b, c] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]; let sum = 0;
  for (let i = 0; i < tri.length; i += 3) { a.fromArray(P, 3 * tri[i]); b.fromArray(P, 3 * tri[i + 1]).sub(a); c.fromArray(P, 3 * tri[i + 2]).sub(a); sum += b.cross(c).dot(typeof look === 'function' ? look(a) : look); }
  if (sum < 0) for (let i = 0; i < tri.length; i += 3) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]];
}

export function make() {
  const model = new THREE.Group(), ball = new THREE.Group(), acts = []; ball.position.copy(HOME); model.add(ball);
  const add = (id, o, to = ball) => { o.userData.id = id; to.add(o); return o; };
  const during = (o, ...spans) => (acts.push((t) => (o.visible = spans.some(([a, b]) => t >= a - 1e-6 && t <= b + 1e-6))), o);
  const bare = (o) => ((o.castShadow = o.receiveShadow = false), o);
  const tinted = (rough = 0.8, coat = 0) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.4, envMapIntensity: 0.5 });
  const MAT = { land: tinted(0.85), sea: tinted(0.35, 0.5), cut: tinted(0.85), iron: tinted(0.16, 1), inner: paint(C.cream, { rough: 0.35, coat: 0.6 }), hot: paint(C.red, { rough: 0.5, coat: 0.3 }), slab: paint(C.crust, { rough: 0.7, coat: 0 }), stiff: paint(C.stiff, { rough: 0.8, coat: 0 }), green: paint(C.green, { rough: 0.4, coat: 0.5 }), arrow: paint(C.ink, { rough: 0.5, coat: 0.2 }), field: paint(C.field, { rough: 0.5, coat: 0.2 }), faint: paint('#8fb2f6', { rough: 0.6, coat: 0 }) };
  const ink = (id, P, { closed = false, px = 1.25, to = ball, color } = {}) => add(id, lines(chain(P, closed), stroke(px, color)), to);
  /** A sheet of (n + 1) by (m + 1) points. look: the side it is seen from. */
  function sheet(id, n, m, at, look, mat, colour, { line = null, to = ball, keep = true } = {}) {
    const P = [], K = [], tri = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const p = at(i / n, j / m); P.push(p.x, p.y, p.z); if (colour) K.push(...colour(p, i / n, j / m).toArray()); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; tri.push(a, b, c, b, d, c); }
    facing(P, tri, look);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (colour) g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(tri); g.computeVertexNormals();
    const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; if (line) o.add(new THREE.Mesh(g, line)); return keep ? add(id, o, to) : o;
  }
  const arc = (f, r, a = -90, b = 90, o = 0, n = 120) => Array.from({ length: n + 1 }, (_, i) => on(f, a + ((b - a) * i) / n, r, o));

  // ---- the sea: the ball without its wedge
  const seaTint = (p) => mixed(C.sea, '#5f8fe0', 0.45 + 0.5 * noise(p.x * 0.7, p.y * 0.9, p.z * 0.7) + 0.2 * noise(p.x * 2, p.y * 2, p.z * 2));
  sheet('sea', 150, 110, (u, v) => out(EAST + 260 * u, -90 + 180 * v).multiplyScalar(R), (p) => p, MAT.sea, seaTint, { line: RIM });

  // ---- the shells in the cut: sea, crust, mantle
  for (const f of ['a', 'b']) {
    const n = FACE[f].n, flat = (id, r0, r1, m, mat, colour) => sheet(id, 120, m, (u, v) => on(f, -90 + 180 * u, r0 + (r1 - r0) * v), n, mat, colour);
    flat('sea', SEABED, R, 1, MAT.cut, () => new THREE.Color('#7ea9ee'));
    flat('crust', MOHO, SEABED, 1, MAT.cut, () => new THREE.Color(C.crust));
    // rock that is redder, for hotter, towards the core
    flat('mantle', CORE - 0.02, MOHO, 26, MAT.cut, (p) => { const r = p.length(), k = (r - CORE) / (MOHO - CORE), a = asin(p.y / r); return mixed('#ea9583', '#f6c6b8', k * 1.15 + 0.22 * noise(a * 5 + 0.7 * noise(a * 3, r * 2, 4), r * 3.4, f === 'a' ? 3 : 9)); });
    // its stiff top, which sticks to the crust
    sheet('mantle', 120, 1, (u, v) => on(f, -90 + 180 * u, STIFF + (MOHO - STIFF) * v, 0.004), n, MAT.cut, () => new THREE.Color(C.stiff));
    ink('mantle', arc(f, STIFF, -90, 90, 0.007), { px: 0.7 });
    for (const [id, r, px] of [['sea', R, 1.3], ['crust', SEABED, 0.9], ['crust', MOHO, 1.1]]) ink(id, arc(f, r, -90, 90, 0.008), { px });
  }

  // ---- the core: the iron lies in the mantle as in a bowl, and the inner core is a whole ball
  { const { a, b } = FACE, lean = a.n.dot(b.e), edge = a.e.clone().multiplyScalar(PROUD / b.n.dot(a.e)).add(b.e.clone().multiplyScalar(PROUD / lean));
    // liquid: bands that run round the swirls, and low waves on it that shine
    const flow = (x, y, f) => { const eyes = f === 'a' ? [[1.2, 1.3, 1], [1.2, -1.3, -1]] : [[1.14, 1.47, 1], [1.9, 0, -1], [1.14, -1.47, 1]]; let w = 0.35 * noise(x * 0.9, y * 0.9, 2); for (const [a, b, s] of eyes) w += s * exp(-((x - a) ** 2 + (y - b) ** 2) / 0.75); return sin(w * 5 + 0.9 * x + 0.5 * y); };
    for (const f of ['a', 'b']) { const { e, n } = FACE[f], s0 = edge.dot(e), r = sqrt(CORE ** 2 - PROUD ** 2), top = sqrt(CORE ** 2 - edge.dot(edge));
      const at = (u, v) => { const y = top * sin((v - 0.5) * PI), s = s0 + (sqrt(max(0, r * r - y * y)) - s0) * u; return e.clone().multiplyScalar(s).add(V(0, y, 0)).addScaledVector(n, PROUD + 0.028 * flow(s, y, f) * min(1, 5 * (1 - u))); };
      sheet('iron', 80, 140, at, n, MAT.iron, (p) => mixed('#f7d68a', '#e2a443', 0.5 + 0.5 * flow(p.dot(e), p.y, f)));
      ink('iron', Array.from({ length: 81 }, (_, i) => at(1, i / 80).addScaledVector(n, 0.004)), { px: 1.25 }); ink('mantle', arc(f, CORE - 0.02, -90, 90, 0.006), { px: 1.1 }); }
    sheet('mantle', 80, 60, (u, v) => out(EAST + 260 * u, -90 + 180 * v).multiplyScalar(CORE), (p) => p.clone().negate(), MAT.cut, () => new THREE.Color('#d97f6e')); // the wall of the bowl
    ink('iron', [-1, -0.36, 0.36, 1].map((k) => edge.clone().add(V(0, k * CORE * 0.985, 0))).slice(0, 2), { px: 1 }); ink('iron', [0.36, 1].map((k) => edge.clone().add(V(0, k * CORE * 0.985, 0))), { px: 1 });
    const inner = new THREE.Mesh(new THREE.SphereGeometry(INNER, 64, 44), MAT.inner); inner.castShadow = inner.receiveShadow = true; inner.add(new THREE.Mesh(inner.geometry, RIM)); add('inner', inner); }

  // ---- the plates. Each goes round an axis: those at a cut round the one that keeps them in it
  const drift = (t) => step(2.15, 2.95, t);
  const turning = (axis, by) => { const g = new THREE.Group(); ball.add(g); acts.push((t) => g.quaternion.setFromAxisAngle(axis, by * RAD * drift(t))); return g; };
  const north = (f, by) => turning(on(f, 0, 1).cross(V(0, 1, 0)), by); // so many degrees to the north along the cut
  const AFRICA = 8, AUSTRALIA = 9, EUROPE = 3.5, SIBERIA = -4, SOUTH = 5;
  const tintLand = (p, h) => { const g = mixed('#a5aab1', '#80868f', (h - 0.05) * 9 + 0.35 * noise(p.x * 5, p.y * 5, p.z * 5)); return h > 0.2 ? g.lerp(new THREE.Color('#f1f3f6'), clamp((h - 0.21) * 9)) : g; };
  function land(id, value, group, cut, white = 0, seam = null) {
    const n = GROUND.pos.length / 3, all = new Float32Array(n), p = V(0, 0, 0); for (let i = 0; i < n; i++) all[i] = value(p.fromArray(GROUND.pos, 3 * i));
    let s = pick(GROUND, (i) => all[i] > 0); const coast = (x, y, z) => value(V(x, y, z).normalize());
    { const [P, over] = sliced({ pos: s.pos, tri: s.tri }, coast); s = pick({ pos: P, tri: over }, () => true); }
    const rim = creasesOf(s), lift = (q, up = 0) => { const u = q.clone().normalize(), h = height(u, max(0, value(u))); return u.multiplyScalar(R + h + up); };
    for (const own of [...cut.map((f) => FACE[f]), ...(seam ? [{ n: seam }] : [])]) { const [P, over] = sliced(s, (x, y, z) => -(x * own.n.x + y * own.n.y + z * own.n.z) + 1e-5); s = pick({ pos: P, tri: over }, () => true); }
    const P = [], H = []; for (let i = 0; i < s.pos.length; i += 3) { p.fromArray(s.pos, i).normalize(); const h = height(p, max(0, value(p))); H.push(h); P.push(p.x * (R + h), p.y * (R + h), p.z * (R + h)); }
    let k = 0; const m = shape(P, s.tri, MAT.land, { looks: null, line: THIN, colour: (x, y, z) => { const q = V(x, y, z), h = q.length() - R; k++; return tintLand(q.normalize(), h).lerp(new THREE.Color('#f7f8fa'), white); } });
    // its faces must look outwards
    { const g = m.geometry, ix = g.index.array, a = g.attributes.position.array, [u, v, w] = [0, 1, 2].map((q) => V(0, 0, 0).fromArray(a, 3 * ix[q])); if (v.clone().sub(u).cross(w.clone().sub(u)).dot(u) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); } }
    m.castShadow = false; add(id, m, group);
    const show = (q) => cut.every((f) => q.dot(FACE[f].n) < 1e-3) && !(seam && q.dot(seam) > 1e-3);
    const pairs = rim.flatMap(({ P: line, closed }) => { const l = line.map((q) => [show(q), q.clone().normalize().multiplyScalar(R + 0.02)]), o = []; for (let i = 0; i < l.length - (closed ? 0 : 1); i++) { const [x, y] = [l[i], l[(i + 1) % l.length]]; if (x[0] && y[0]) o.push(...x[1].toArray(), ...y[1].toArray()); } return o; });
    add(id, lines(pairs, stroke(0.9)), group);
    // where the cut goes through it: a thick root of pale rock
    for (const f of cut) { const D = 0.25, d = Array.from({ length: 721 }, (_, i) => value(on(f, -90 + i * D, 1))); for (let i = 0; i < 721; i++) { if (d[i] <= 0 || (i && d[i - 1] > 0)) continue; let j = i; while (j < 720 && d[j + 1] > 0) j++; if (j - i < 34) continue;
      const [a, b] = [-90 + i * D, -90 + j * D], lats = (u) => a + (b - a) * u, top = (l) => { const q = on(f, l, 1); return R + height(q, max(0, value(q))); }, root = (l) => { const e = min(l - a, b - l) / 4.5; return MOHO + 0.1 - 0.4 * sqrt(1 - (1 - clamp(e)) ** 2) - 0.03 * noise(l * 0.2, 3) * clamp(e); }, n = max(20, Math.round(b - a) * 2);
      const at = (u, v, o = 0.022) => { const l = lats(u), lo = root(l), hi = top(l); return on(f, l, lo + (hi - lo) * v, o); };
      sheet(id, n, 3, at, FACE[f].n, MAT.cut, (q, u, v) => mixed('#a3adbd', '#bcc4cf', v + 0.3 * noise(u * (b - a) * 0.5, v * 4, 7)), { to: group });
      ink(id, [...Array.from({ length: n + 1 }, (_, i) => at(i / n, 1, 0.028)), ...Array.from({ length: n + 1 }, (_, i) => at(1 - i / n, 0, 0.028))], { closed: true, px: 1.15, to: group }); } }
  }
  const creasesOf = (s) => { const many = new Map(); for (let i = 0; i < s.tri.length; i += 3) for (let k = 0; k < 3; k++) { const [a, b] = [s.tri[i + k], s.tri[i + ((k + 1) % 3)]], key = a < b ? `${a} ${b}` : `${b} ${a}`; many.set(key, (many.get(key) ?? 0) + 1); }
    const next = new Map(); for (const [key, c] of many) if (c === 1) { const [a, b] = key.split(' ').map(Number); for (const [x, y] of [[a, b], [b, a]]) next.set(x, [...(next.get(x) ?? []), y]); }
    const seen = new Set(), found = []; for (const first of next.keys()) { if (seen.has(first)) continue; const run = [first]; seen.add(first); for (let k = first; ;) { const q = next.get(k).find((m) => !seen.has(m)); if (q === undefined) break; seen.add(q); run.push(q); k = q; } if (run.length > 7) found.push({ closed: next.get(first).includes(run.at(-1)), P: run.map((i) => V(0, 0, 0).fromArray(s.pos, 3 * i)) }); } return found; };
  land('land1', plate(['africa'], ['redSea']), north('a', AFRICA), ['a']);
  land('land2', plate(['europe', 'britain', 'ireland', 'sicily', 'sardinia'], ['blackSea']), north('a', EUROPE), ['a']);
  land('land3', plate(['north', 'greenland', 'baffin', 'ellesmere', 'victoria', 'cuba']), turning(V(0, 1, 0), -8), []);
  land('land5', plate(['australia', 'tasmania', 'zealandN', 'zealandS']), north('b', AUSTRALIA), ['b']);
  land('land5', plate(['siberia']), north('b', SIBERIA), ['b']);
  // the ice in the south goes the other way, away from the land north of it: in two halves, each along its own cut
  land('land4', icy, north('b', -SOUTH), ['b'], 0.65, out(2)); land('land4', icy, north('a', -SOUTH), ['a'], 0.65, out(182));

  // ---- things that lie on a cut: their points are given by latitude, height and how far they stand out
  function body(id, f, mat, at, n, m, { line = THIN, group = ball } = {}) {
    const g = new THREE.BufferGeometry(), all = (t) => { const P = new Float32Array(3 * (n + 1) * (m + 1)); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) at(i / n, j / m, t).toArray(P, 3 * (i * (m + 1) + j)); return P; }, tri = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; tri.push(a, b, c, b, d, c); }
    g.setAttribute('position', new THREE.BufferAttribute(all(9), 3)); facing(g.attributes.position.array, tri, FACE[f].n); g.setIndex(tri); g.computeVertexNormals();
    const o = new THREE.Mesh(g, mat); o.castShadow = false; o.receiveShadow = true; o.add(new THREE.Mesh(g, line)); add(id, o, group); return [o, (t) => g.attributes.position.array.set(all(t))];
  }
  const RISE = 78; // where it rises up the page
  // hot rock that climbs from the core to under the crust and spreads there
  function plume(id, f, lat, from, to, k = 1) {
    const top = MOHO - 0.06, wide = (u) => 0.2 + k * (0.5 * exp(-u / 0.07) + 0.62 * step(0.72, 0.95, u)), turn = FACE[f].n.clone().cross(on(f, lat, 1)).normalize();
    const [o, set] = body(id, f, MAT.hot, (u, v, t) => { const full = (g) => { const w = PI * v, end = u > 0.93 ? sqrt(max(0, 1 - ((u - 0.93) / 0.07) ** 2)) : 1, sway = 0.13 * sin(u * 5) * u, side = (wide(u) * end * (0.25 + 0.75 * g)) * -cos(w) + sway, r = CORE + (top - CORE) * u * g - 0.5 * side * side * step(0.7, 0.95, u) * g * 0.35; return on(f, lat, r, 0.012 + 0.22 * sin(w) * min(1, wide(u) * 2) * (0.3 + 0.7 * end)).addScaledVector(turn, side); }; return full(0.04).lerp(full(1), step(from, to, t)); }, 44, 14);
    during(o, [from + 0.02, 4]); acts.push((t) => set(t < from ? 9 : t));
  }
  plume('hot2', 'b', RISE, 1.02, 1.55, 0.7); plume('hot3', 'b', -49, 1.02, 1.55); plume('hot1', 'a', -45, 1.02, 1.55);
  // a cold plate: crust above, stiff mantle under it. It bends down at the trench and sinks on
  function slab(id, f, path, from, to) {
    const c = new THREE.CatmullRomCurve3(path.map(([l, r]) => V(l / 13, r, 0)), false, 'centripetal'), at = (s) => { const p = c.getPointAt(clamp(s)); return on(f, 13 * p.x, p.y, 0); }; // 13 degrees are about a unit here
    const across = (s) => at(min(1, s + 0.01)).sub(at(max(0, s - 0.01))).normalize().cross(FACE[f].n);
    for (const [mat, lo, hi, high] of [[MAT.stiff, STIFF - MOHO, 0, 0.1], [MAT.slab, 0, SEABED - MOHO, 0.12]]) { const [o, set] = body(id, f, mat, (u, v, t) => { const full = (reach) => { const tip = u > 0.94 ? sqrt(max(0, 1 - ((u - 0.94) / 0.06) ** 2)) : 1, s = u < 0.4 ? u : 0.4 + ((u - 0.4) / 0.6) * (reach - 0.4), q = v * 4, edge = [lo, lo, hi, hi, hi][floor(q)] + (q < 2 && q >= 1 ? (hi - lo) * (q - 1) : 0), out3 = [0.01, high, high, high, 0.01], k = floor(min(3.999, q)); return at(s).addScaledVector(across(s), -(edge) * (path[1][0] > path[0][0] ? 1 : -1) * (f === 'b' ? -1 : 1) * tip).addScaledVector(FACE[f].n, 0.01 + (out3[k] - 0.01 + (out3[min(4, k + 1)] - out3[k]) * (q - k)) * step(4.71, 4.5, c.getPointAt(clamp(s)).y)); }; return full(0.58).lerp(full(0.87), step(from, to, t)).lerp(full(1), drift(t)); }, 50, 4);
      during(o, [from, 4]); acts.push((t) => set(t < from ? 9 : t)); }
  }
  slab('slab1', 'b', [[14, 4.72], [24, 4.72], [32, 4.72], [37, 4.68], [40.5, 4.45], [43, 4.0], [44.5, 3.5], [45.5, 3.02]], 1.45, 1.95);
  slab('slab2', 'a', [[8, 4.72], [18, 4.72], [27, 4.72], [32, 4.66], [35, 4.42], [37.5, 4.0], [39, 3.5], [40, 3.02]], 1.45, 1.95);
  // new sea floor where two plates part
  for (const [f, lat, north, south] of [['b', -49, AUSTRALIA, SOUTH], ['a', -45, AFRICA, SOUTH], ['b', RISE + 1, 2.5, -SIBERIA + 1]]) {
    const [o, set] = body('crust', f, paint('#efeaff', { rough: 0.8, coat: 0 }), (u, v, t) => { const d = max(0.03, drift(t)); return on(f, lat - south * d + (north + south) * d * u, MOHO + 0.005 + (SEABED - MOHO - 0.01) * v, 0.014); }, 14, 1); during(o, [2.15, 5]); acts.push((t) => set(t < 2.1 ? 9 : t)); }

  // ---- arrows
  /** A round arrow along points; way(t) from 0 to 1 is how thick it is. */
  function arrow(id, P, mat, spans, { r = 0.075, head = 0.2, long = 0.42, group = ball, tail = true } = {}) {
    const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'), L = c.getLength(), n = max(4, min(40, Math.round(L / 0.16))), k = 12, pos = [], mid = [], tri = [], prof = [[0, 1e-3], ...Array.from({ length: n + 1 }, (_, i) => [((i / n) * (L - long)) / L, r * (tail ? 0.45 + 0.55 * step(0, 0.4, i / n) : 1)]), [(L - long) / L, head], [(L - long + 0.03) / L, head], [(L - long * 0.5) / L, head * 0.53], [1, 0.004]];
    let X = V(0, 0, 1); for (const [s, q] of prof) { const p = c.getPointAt(min(1, s)), T = c.getTangentAt(min(1, s)); X = X.clone().addScaledVector(T, -X.dot(T)).normalize(); const Y = T.clone().cross(X); for (let j = 0; j < k; j++) { const a = (j / k) * 2 * PI; mid.push(...p.toArray()); pos.push(...p.clone().addScaledVector(X, q * cos(a)).addScaledVector(Y, q * sin(a)).toArray()); } }
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); tri.push(a, b, a + k, b, b + k, a + k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(tri); g.computeVertexNormals(); const o = bare(new THREE.Mesh(g, mat)); o.add(new THREE.Mesh(g, THIN)); add(id, o, group);
    if (spans) { during(o, ...spans.map(([a, b]) => [a + 0.02, b])); acts.push((t) => { const [a, b] = spans.find(([, z]) => t <= z) ?? spans.at(-1), w = t < a ? 1 : 0.03 + 0.97 * step(a, a + 0.25, t) * (b === floor(b) ? 1 : 1 - step(b - 0.12, b, t)); const q = g.attributes.position.array; for (let i = 0; i < pos.length; i++) q[i] = mid[i] + (pos[i] - mid[i]) * w; }); }
    return o;
  }

  // ---- the paint. The rock's lie on the round way that the rock of the mantle goes, the iron's on the swirls of the core
  const flat = (x, k) => sign(x) * abs(x) ** k;
  function round(f, up, down, r0 = 3.05, r1 = 4.22) { // where it rises and sinks. 0 to 1 is once round, from the middle of the rise
    const half = (down - up) / 2, P = Array.from({ length: 241 }, (_, i) => { const a = (i / 240) * 2 * PI; return on(f, (up + down) / 2 - half * flat(cos(a), 0.55), (r0 + r1) / 2 + ((r1 - r0) / 2) * flat(sin(a), 0.6), 0); }), c = new THREE.CatmullRomCurve3(P.slice(0, 240), true);
    return { at: (u) => c.getPointAt(((u % 1) + 1) % 1), turn: (deg) => c.getPoint((((deg / 360) % 1) + 1) % 1), long: c.getLength(), f }; }
  const CELL = [round('b', -49, 35), round('b', -55, -80), round('b', RISE, 52), round('a', -40, 26), round('a', -52, -80)];
  const dot = (id, f, way, o, size, spans) => { const g = new THREE.IcosahedronGeometry(size, 5), m = new THREE.Mesh(g, MAT.green); m.castShadow = false; m.receiveShadow = true; m.add(new THREE.Mesh(g, THIN)); add(id, m); acts.push((t) => m.position.copy(way(step(0.05, 0.95, t))).addScaledVector(FACE[f].n, o)); during(m, spans);
    const from = way(0), [X, Y] = [FACE[f].e, V(0, 1, 0)]; for (let i = 0; i < 9; i++) { const P = [0, 0.3, 0.6].map((k) => { const a = ((i + k) / 9) * 2 * PI; return from.clone().addScaledVector(X, size * cos(a)).addScaledVector(Y, size * sin(a)).addScaledVector(FACE[f].n, o + 0.02); }); during(ink(id, P, { px: 1.5, color: '#1f6b50' }), [0.1, 1.02]); } return m; };
  const ROCKS = [[2, 0.12], [0, 0.23], [0, 0.45], [0, 0.7], [1, 0.12], [3, 0.24]];
  ROCKS.forEach(([k, u], i) => { const cell = CELL[k], by = 1.25 / cell.long, id = `rock${i + 1}`; dot(id, cell.f, (g) => cell.at(u + by * g), 0.04, 0.25, [0, 1.02]);
    const lead = 0.36 / cell.long, n = FACE[cell.f].n, inward = 0; arrow(`crept${i + 1}`, Array.from({ length: 9 }, (_, j) => cell.at(u + lead * 0.75 + ((by - lead * 1.6) * j) / 8).addScaledVector(n, 0.12 + inward)), MAT.arrow, [[0.62, 1.05]], { r: 0.055, head: 0.15, long: 0.28 }); });
  const SWIRL = [[-52, 1.86, 1], [0, 1.9, -1], [52, 1.86, 1]].map(([lat, r, way]) => ({ way, mid: on('b', lat, r, PROUD) }));
  const swirl = ({ way, mid }, a, q = 0.56) => mid.clone().addScaledVector(FACE.b.e, q * cos(a * way)).addScaledVector(V(0, 1, 0), q * sin(a * way));
  const START = [2.6, 0.6, -2.2];
  SWIRL.forEach((s, i) => { dot(`drop${i + 1}`, 'b', (g) => swirl(s, START[i] + 1.35 * PI * g), 0.04, 0.25, [0, 1.02]); arrow(`ran${i + 1}`, Array.from({ length: 21 }, (_, j) => swirl(s, START[i] + 0.6 + (1.35 * PI - 1.15) * (j / 20)).addScaledVector(FACE.b.n, 0.12)), MAT.arrow, [[0.62, 1.05]], { r: 0.055, head: 0.15, long: 0.28 }); });

  // ---- the ways of rock, step 2: once round, like soup in a pot. Out with the hot rock, along under the crust, down beside the cold plate, back along the core
  const [LOW, HIGH] = [2.98, 4.22];
  for (const [up, down, ids] of [[RISE, 53, [1, 2, 3, 4]], [-49, 35, [5, 6, 3, 4]]]) { const s = sign(down - up), ways = [[up, up, LOW, HIGH + 0.05, 0.36], [up + 6.5 * s, down - 5 * s, HIGH, HIGH, 0.16], [down, down, HIGH, LOW, 0.2], [down - 4 * s, up + 6 * s, LOW, LOW, 0.3]];
    ways.forEach(([a, b, p, q, o], i) => arrow(`flow${ids[i]}`, Array.from({ length: 13 }, (_, j) => on('b', a + ((b - a) * j) / 12, p + ((q - p) * j) / 12, o)), MAT.arrow, [[1.5 + 0.1 * i, 2.12]], { r: 0.075, head: 0.21, long: 0.36 })); }
  // the ways of the plates, step 3
  arrow('drift5', arc('b', 5.62, -36, -12, 0, 10), MAT.arrow, [[2.1, 3.1]], { r: 0.1, head: 0.27, long: 0.5 }); arrow('drift1', arc('b', 5.62, 74, 57, 0, 10), MAT.arrow, [[2.1, 3.1]], { r: 0.1, head: 0.27, long: 0.5 });
  arrow('drift4', arc('b', 5.45, -58, -78, 0, 10), MAT.arrow, [[2.1, 3.1]], { r: 0.1, head: 0.27, long: 0.5 });
  const over = (lon, a, b) => Array.from({ length: 9 }, (_, i) => out(lon, a + ((b - a) * i) / 8).multiplyScalar(5.5));
  arrow('drift2', over(20, -20, 6), MAT.arrow, [[2.1, 3.1]], { r: 0.1, head: 0.27, long: 0.5 }); arrow('drift3', Array.from({ length: 9 }, (_, i) => out(-52 - 2.4 * i, -8).multiplyScalar(5.5)), MAT.arrow, [[2.1, 3.1]], { r: 0.1, head: 0.27, long: 0.5 });

  // ---- step 4: the iron goes round, its arrows with it, and the lines of the magnet grow
  SWIRL.forEach((s, i) => { for (const half of [0, PI]) { const g = new THREE.Group(); ball.add(g); const mid = s.mid.clone().addScaledVector(FACE.b.n, 0.14); g.position.copy(mid); const o = arrow(`flowing${2 * i + (half ? 2 : 1)}`, Array.from({ length: 15 }, (_, j) => swirl(s, half + (0.72 * PI * j) / 14, 0.58).sub(s.mid)), MAT.arrow, [[3.02, 4.12]], { r: 0.075, head: 0.19, long: 0.34, group: g }); void o; acts.push((t) => g.quaternion.setFromAxisAngle(FACE.b.n, -s.way * 1.7 * PI * step(3.1, 3.9, t))); } });
  const FIELD = V(0, 0, 0); // where the name of the magnet's lines points
  { const tilt = 10 * RAD, plane = (x, y, z = 0) => V(x * cos(tilt) + y * sin(tilt), y * cos(tilt) - x * sin(tilt), z);
    // a line of a bar magnet: r = L sin² of the angle from its axis. Out in the south, in again in the north, and faint through the rock to the iron.
    // On the right it lies on the cut. On the left the ball is before it: there it is dashed
    const soft = (x) => x / (1 + (x / 6.3) ** 6) ** (1 / 6); // a little flatter on the left, where the room ends
    const spot = (side, L, w) => { const r = L * sin(w) ** 2, p = plane(side < 0 ? -soft(r * sin(w)) : r * sin(w), r * cos(w)); return side > 0 ? FACE.b.e.clone().multiplyScalar(p.x).add(V(0, p.y, 0)).addScaledVector(FACE.b.n, 0.2) : p.add(V(0, 0, -0.5)); };
    const run = (side, L, a, b, n = 28) => Array.from({ length: n + 1 }, (_, i) => spot(side, L, a + ((b - a) * i) / n)), at = (L, r) => asin(sqrt(r / L)), BOLD = { r: 0.06, head: 0.2, long: 0.45, tail: false }, THREAD = { r: 0.035, head: 0.035, long: 0.02, tail: false };
    const inside = (id, s, L, a, b, when) => { if (s > 0) return arrow(id, run(s, L, a, b), MAT.faint, [[when, 4.12]], THREAD); const n = 7; for (let i = 0; i < n; i++) { const m = arrow(id, run(s, L, a + ((b - a) * i) / n, a + ((b - a) * (i + 0.55)) / n, 4), MAT.faint, [[when, 4.12]], THREAD); m.userData.over = true; m.children.length = 0; } return null; };
    const deep = CORE - 0.08, skin = 5.04; FIELD.copy(spot(-1, 6.5, 1.3)).add(HOME);
    for (const [id, s, L, when] of [['field1r', 1, 6.3, 3.45], ['field2r', 1, 8.8, 3.6], ['field1l', -1, 6.5, 3.45]]) { arrow(id, run(s, L, PI - at(L, skin), at(L, 5.2), 40), MAT.field, [[when, 4.12]], BOLD); inside(id, s, L, PI - at(L, deep), PI - at(L, skin), when - 0.15); inside(id, s, L, at(L, skin), at(L, deep), when - 0.15); }
    // the outermost ones come back only far away: of these one sees the two ends
    for (const [s, top, low] of [[1, 7.9, 7], [-1, 7.7, 6.9]]) { const L = 17; arrow('field2l', run(s, L, at(L, top), at(L, 5.2)), MAT.field, [[3.7, 4.12]], BOLD); arrow('field2l', run(s, L, PI - at(L, skin), PI - at(L, low)), MAT.field, [[3.7, 4.12]], BOLD); inside('field2l', s, L, PI - at(L, deep), PI - at(L, skin), 3.55); inside('field2l', s, L, at(L, skin), at(L, deep), 3.55); } }

  // ---- step 5: down to the middle at an even speed, so that each part takes as long as it is thick
  const LAT = -15, pathAt = (r, o) => on('b', LAT, r, o), HOURS = (r) => 4.08 + 0.84 * (1 - r / R); // when one is so far from the middle
  function down(id, r0, r1, o, dashes) {
    const T = [HOURS(r0), HOURS(r1)], dir = pathAt(1, 0), len = r0 - r1;
    if (dashes) { const n = 4; for (let i = 0; i < n; i++) { const a = r0 - (len * i) / n, b = a - (len / n) * 0.62; const m = arrow(id, [pathAt(a, o), pathAt((a + b) / 2, o), pathAt(b, o)], MAT.arrow, null, i === n - 1 ? { r: 0.085, head: 0.21, long: 0.13 } : { r: 0.085, head: 0.085, long: 0.02, tail: false }); m.userData.over = true; m.children.length = 0; during(m, [HOURS(b), 5]); } return; }
    const m = arrow(id, [pathAt(r0, o), pathAt((r0 + r1) / 2, o), pathAt(r1, o)], MAT.arrow, null, { r: 0.1, head: 0.27, long: 0.46, tail: false }), g = m.geometry.attributes.position.array, rest = g.slice(), v = V(0, 0, 0); during(m, [T[0] + 0.03, 5]);
    acts.push((t) => { const far = t < T[0] ? r1 : r1 + len * (1 - clamp((t - T[0]) / (T[1] - T[0]))); for (let i = 0; i < rest.length; i += 3) { v.fromArray(rest, i); const s = v.dot(dir), up = clamp((s - r1) / len); v.addScaledVector(dir, max(0, far - r1) * (s < r1 + 0.47 ? 1 : (1 - up) / (1 - 0.46 / len))); v.toArray(g, i); } });
  }
  down('down1', 5.0, CORE + 0.02, 0.16); down('down2', CORE - 0.05, INNER + 0.02, 0.05); down('down3', INNER, 0, 0, true);

  // ---- the piece of skin, 100 times larger: here 1 unit is 12.7 km, both ways
  const W = 3.3, D = 2.1, block = new THREE.Group(); block.position.set(5.45, 1.75, -0.6); block.rotation.y = -0.3; model.add(block);
  { const X0 = -W / 2, coast = 0.12, seaTop = 3.8, sl = (x, z) => x + 0.14 * sin(z * 2.6 + 1) + 0.06 * sin(z * 7), ramp = (x, z) => step(coast - 0.1, coast + 0.85, sl(x, z));
    const hills = (x, z) => (0.05 + 0.3 * step(0.1, -1.3, x) * (0.65 + 0.5 * noise(x * 2.1, z * 2.1, 3)) + 0.07 * noise(x * 5, z * 5, 8)) * step(coast + 0.12, coast - 0.35, sl(x, z));
    const top = (x, z) => seaTop + 0.02 + hills(x, z) - 0.36 * ramp(x, z), bed = (x, z) => top(x, z), sea = (x, z) => max(seaTop, top(x, z) - 0.002);
    const moho = (x) => 1.08 + 1.82 * step(coast - 0.5, coast + 0.95, x) - 0.06 * sin(x * 3 + 1), meet = (x) => seaTop - 0.36 + 0.02 - 1.35 * (coast + 1.02 - x) ** 1; // where land rock ends against sea rock
    const landLow = (x) => max(moho(x), min(bed(x, D / 2), meet(x) + (x < coast + 0.1 ? -9 : 0) > 0 ? moho(x) : moho(x)));
    void landLow; const X1 = W / 2, edge = coast + 0.98, foot = coast + 0.42; // the slanting border between the two crusts: from edge at the top to foot below
    const border = (y) => foot + (edge - foot) * clamp((y - moho(foot)) / (top(edge, D / 2) - moho(foot)));
    const tintIn = (a, b, s) => (p) => mixed(a, b, 0.5 + 0.7 * noise(p.x * s, p.y * s * 1.6, p.z * s));
    /** Between two heights: its front, back, both ends and, if asked, its top. */
    const slabOf = (id, x0, x1, lo, hi, tint, { mat = MAT.cut, upper = null, n = 40 } = {}) => {
      const x = (u) => x0 + (x1 - x0) * u; for (const s of [1, -1]) sheet(id, n, 6, (u, v) => { const a = lo(x(u), (s * D) / 2), b = hi(x(u), (s * D) / 2); return V(x(u), a + (b - a) * v, (s * D) / 2); }, V(0, 0, s), mat, tint, { to: block });
      for (const [q, s] of [[x0, -1], [x1, 1]]) { if (hi(q, 0) - lo(q, 0) < 0.03) continue; sheet(id, 12, 6, (u, v) => { const z = -D / 2 + D * u, a = lo(q, z), b = hi(q, z); return V(q, a + (b - a) * v, z); }, V(s, 0, 0), mat, tint, { to: block }); }
      if (upper) sheet(id, n, 26, (u, v) => { const z = -D / 2 + D * v; return V(x(u), hi(x(u), z), z); }, V(0, 1, 0), upper[0], upper[1], { to: block });
    };
    slabOf('block', X0, X1, () => 0, (x) => moho(x), tintIn('#ab93a1', '#957b8b', 1.3));
    const landUp = (x, z) => (x <= foot ? top(x, z) : top(x, z)), landDown = (x) => (x <= foot ? moho(x) : moho(foot) + ((x - foot) / (edge - foot)) * (top(edge, D / 2) - moho(foot)));
    slabOf('land', X0, edge, (x) => landDown(x), landUp, tintIn('#c0c8d3', '#a5afbf', 1.5), { upper: [MAT.land, (p) => tintLand(p, (p.y - seaTop) * 0.75 + 0.03)], n: 60 });
    slabOf('floor', foot, X1, (x) => min(moho(x), landDown(x)), (x, z) => (x < edge ? landDown(x) : top(x, z)), tintIn('#b3a6f0', '#9786e2', 2));
    slabOf('water', coast - 0.12, X1, (x, z) => min(top(x, z), seaTop), () => seaTop, () => new THREE.Color('#7ea9ee'), { mat: MAT.sea, upper: [MAT.sea, (p) => mixed('#8fb6f2', '#5f8fe0', 0.5 + 0.6 * noise(p.x * 2, p.z * 4))] });
    const z = D / 2 + 0.006, front = (f, a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return V(x, f(x, D / 2), z); }), I = (id, P, px = 1.2) => ink(id, P, { to: block, px });
    I('block', front(moho, X0, X1)); I('land', front(landDown, foot, edge)); I('land', front(top, X0, X1, 90)); I('water', front(() => seaTop + 0.004, coast + 0.02, X1, 2));
    I('block', [V(X0, moho(X0), z), V(X0, 0, z), V(X1, 0, z), V(X1, moho(X1), z)], 1.4); I('land', [V(X0, moho(X0), z), V(X0, top(X0, D / 2), z)], 1.4); I('floor', [V(X1, moho(X1), z), V(X1, top(X1, D / 2), z)], 1.4); I('water', [V(X1, top(X1, D / 2), z), V(X1, seaTop, z)], 1.4);
    const zs = Array.from({ length: 31 }, (_, i) => D / 2 - (D * i) / 30), side = (x, f) => zs.map((q) => V(x + sign(x) * 0.006, f(x, q), q)); for (const x of [X0, X1]) { I('block', side(x, () => 0), 1.3); I('block', side(x, moho), 1); I('land', side(x, top), 1.2); I('block', [V(x, 0, -D / 2), V(x, x < 0 ? top(x, -D / 2) : seaTop, -D / 2)], 1.3); } I('water', side(X1, () => seaTop), 1.2); I('water', front(() => seaTop, 0.3, X1, 2).map((p) => p.setZ(-D / 2)), 1.2); I('land', Array.from({ length: 61 }, (_, i) => { const x = X0 + (W * i) / 60; return V(x, max(seaTop, top(x, -D / 2)), -D / 2); }), 1.2);
    // one goes down here too, through the land: it takes no time at all
    const m = arrow('down1', [V(-1.05, 4.2, D / 2 + 0.12), V(-1.05, 2.4, D / 2 + 0.12), V(-1.05, 0.62, D / 2 + 0.12)], MAT.arrow, null, { r: 0.1, head: 0.27, long: 0.46, tail: false, group: block }); during(m, [4.1, 5]);
    during(block, [0, 3.02], [4.02, 5]); }

  // ---- the link: a small frame on the skin of the ball, and from there two lines to the piece
  { const lat0 = 52.5, corner = (x, y) => V(x, y, D / 2).applyEuler(block.rotation).add(block.position).sub(HOME), ends = [corner(-W / 2, 4.05), corner(-W / 2, 0)], q = 0.36, pose = (t) => { const c = on('b', lat0 + SIBERIA * drift(t), 4.9, 0.1); return c; };
    const n = 40, ringAt = (t) => { const c = pose(t); return Array.from({ length: n }, (_, i) => c.clone().add(V(q * cos((i / n) * 2 * PI), q * sin((i / n) * 2 * PI), 0))); }, fan = (t) => { const c = pose(t); return ends.map((e, i) => { const d = e.clone().sub(c), a = atan2(d.y, d.x) + (i ? -1 : 1) * Math.acos(q / hypot(d.x, d.y)); return [c.clone().add(V(q * cos(a), q * sin(a), 0)), e]; }); };
    const o = during(add('zoom', lines(chain(ringAt(0), true), stroke(2.2, INK, 0.04))), [0, 3.02], [4.02, 5]); const l = during(add('zoom', lines(fan(0).flatMap((p) => chain(p)), stroke(1.5, INK, 0.04))), [0, 3.02], [4.02, 5]);
    acts.push((t) => { o.userData.set(chain(ringAt(t), true)); l.userData.set(fan(t).flatMap((p) => chain(p))); }); }

  const at = (f, lat, r, o = 0.03) => on(f, lat, r, o).add(HOME), sideOf = (x, y) => V(x, y, D / 2 + 0.02).applyEuler(block.rotation).add(block.position), africa = (t) => out(22, 17 + AFRICA * drift(t)).multiplyScalar(5.12).add(HOME);
  return { model, steps: 5, floor: -5.4, view: { yaw: 0, pitch: 0.2, dist: 29, look: V(0, 0.35, 0), reach: 8 },
    times: [2200, 2600, 1900, 2800, 4200], lit: { iron: 0.25, hot1: 0.02, hot2: 0.02, slab1: 0.02, slab2: 0.02, ...Object.fromEntries([1, 2, 3, 4, 5, 6].flatMap((k) => [[`rock${k}`, 0.06], [`drop${k}`, 0.06], [`crept${k}`, 0.05], [`ran${k}`, 0.05]])), hot3: 0.02, land1: 0.2, land2: 0.2, land3: 0.2, land4: 0.1, land5: 0.2 },
    small: { land1: { at: africa, room: 0.8, beside: [-150, -40], wide: [[2.95, 3.05]] }, hot2: { at: at('b', RISE - 5, 4.5, 0.16), room: 0.35, beside: [-190, -90], during: [[1.5, 3.05]], wide: [[1.9, 2.05]] }, slab1: { at: at('b', 41.4, 4.42, 0.14), room: 0.3, beside: [-130, -210], during: [[1.8, 3.05]], wide: [[1.9, 2.05]] },
      rock1: { at: (t) => CELL[2].at(ROCKS[0][1] + (1.25 / CELL[2].long) * step(0.05, 0.95, t)).addScaledVector(FACE.b.n, 0.28).add(HOME), room: 0.4, beside: [-150, -90], wide: true, during: [[0, 1.02]] }, drop1: { at: (t) => swirl(SWIRL[0], START[0] + 1.35 * PI * step(0.05, 0.95, t)).addScaledVector(FACE.b.n, 0.28).add(HOME), room: 0.4, beside: [190, 150], wide: true, during: [[0, 1.02]] }, water: { at: sideOf(1.35, 3.66), room: 0.3 } },
    simplified: 'The ball’s crust, sea and mountains are drawn far too thick. A piece is cut out from pole to pole, and the iron is cut back a little more than the mantle. The inner core is shown whole. Real flow is less tidy. Most hot rock under the gaps between plates comes from much less deep than here. The iron’s way is not to scale. Blue lines show the magnetic field, which nobody can see.',
    pose(t) { for (const act of acts) act(t); },
    names(t) {
      const free = step(4, 4.4, t); // clear of the way down
      return [{ id: 'crust', at: at('b', 9, (MOHO + SEABED) / 2), spots: [at('b', 14, (MOHO + SEABED) / 2)], dx: 90, dy: 0, near: 12 }, { id: 'mantle', at: at('b', 5, 3.6), spots: [at('a', 0, 3.8)], dx: 260, dy: 60, near: 18 },
        { id: 'outer', at: at('b', -23 - 27 * free, 2.3 - 0.25 * free, PROUD + 0.03), spots: [], dx: 260, dy: 90, near: 13 }, { id: 'inner', at: V(0, 0.25, 0.94).add(HOME), spots: [V(-0.4, 0.2, 0.86).add(HOME)], dx: -270, dy: 110, near: 9 },
        { id: 'block', at: sideOf(-0.2, 0.5), dx: 140, dy: 60, near: 14 }, { id: 'floor', at: sideOf(1.3, 3.15), dx: 130, dy: -110, near: 11 }, { id: 'land', at: sideOf(-0.2, 2.2), dx: -75, dy: -160, near: 13 },
        { id: 'field1l', at: FIELD, dx: -90, dy: -40, near: 18 }];
    } };
}
