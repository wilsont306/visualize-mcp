// A heart, cut open, seen from the front: its right side is on our left. Its moments are the steps of the picture: 0 filled, 1 both ventricles
// squeeze, 2 the way of the right side, 3 of the left one, 4 the ventricles rest, 5 both atria squeeze.
import { THREE, V, INK, paint } from './kit/kit.js';
import { Field, loop, pipe, smax, smin, step, clamp } from './kit/field.js';
import { squeeze, moving, vessel, Flap, cord, bent, band, twig, finger, lines, stroke, chain } from './kit/parts.js';
const { PI, sin, cos, hypot, atan2, max, min } = Math;
const mixed = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

// ---- the outlines in the plane of the cut
const OUT = [[-1.85, 1.35], [-2.3, 2.45], [-3.1, 3.2], [-4.6, 3.28], [-5.85, 2.7], [-6.42, 1.4], [-6.45, 0], [-6.05, -1.1], [-5.25, -1.55], [-4.98, -2.1], [-4.65, -3], [-3.85, -4.25], [-2.6, -5.35], [-0.95, -6.32], [0.75, -7.0], [2.1, -7.42], [3.2, -7.32], [4.35, -6.4], [5.3, -4.8], [5.95, -3], [6.15, -1.35], [5.9, -0.15], [6.12, 1], [6, 2.3], [5.15, 3.2], [3.85, 3.42], [2.85, 3], [2.2, 2.65], [1.1, 2.65], [0.62, 3], [-0.35, 3.15], [-1.35, 3], [-1.62, 2.2]];
const RA = [[-2.3, -0.85], [-2.15, 0.1], [-2.3, 1.2], [-2.75, 2.2], [-3.6, 2.8], [-4.6, 2.85], [-5.5, 2.35], [-6.05, 1.3], [-6.1, 0.1], [-5.8, -0.75], [-5.1, -1.08], [-4.35, -1.05], [-3.9, -1.25], [-3.2, -1.4], [-2.6, -1.2]];
const RV0 = [[-4.3, -1.05], [-4.52, -2], [-4.22, -2.95], [-3.5, -3.95], [-2.35, -4.95], [-0.85, -5.8], [0.5, -6.32], [0.95, -6.1], [0.62, -5], [0.15, -3.7], [-0.15, -2.4], [-0.2, -1.1], [-0.05, 0.1], [0.25, 1.3], [0.45, 2.4], [0.5, 3.4], [-1.15, 3.4], [-1.2, 2.3], [-1.32, 1.2], [-1.45, 0.2], [-1.7, -0.55], [-2.25, -0.95], [-3.2, -1.2]];
const RV1 = [[-4.3, -1.05], [-4.02, -1.9], [-3.6, -2.62], [-2.9, -3.48], [-1.87, -4.42], [-0.5, -5.2], [0.36, -5.58], [0.66, -5.38], [0.3, -4.4], [-0.2, -3.3], [-0.48, -2.2], [-0.48, -1.1], [-0.2, 0.1], [0.22, 1.3], [0.45, 2.4], [0.5, 3.4], [-1.15, 3.4], [-1.2, 2.3], [-1.32, 1.2], [-1.42, 0.2], [-1.68, -0.55], [-2.25, -0.95], [-3.2, -1.2]];
const LA = [[2.44, 0.2], [2.7, 1.15], [2.92, 2.05], [3.4, 2.78], [4.2, 3.03], [5.1, 2.78], [5.6, 2.1], [5.74, 1.2], [5.45, 0.45], [4.7, -0.05], [4.1, -0.3], [3.4, -0.4], [2.8, -0.15]];
const LV0 = [[0.78, 0.3], [0.95, -0.8], [1.15, -1.9], [1.35, -3], [1.68, -4.1], [2.18, -5.1], [2.72, -5.68], [3.25, -5.35], [3.88, -4.3], [4.36, -3], [4.62, -1.7], [4.68, -0.6], [4.6, 0], [3.6, 0.15], [2.6, 0.1], [2.25, 0.3], [2.08, 0.55], [1.45, 0.65]];
const LV1 = [[0.8, 0.3], [1.2, -0.8], [1.5, -1.9], [1.76, -2.9], [2.04, -3.75], [2.38, -4.5], [2.72, -4.88], [3.0, -4.62], [3.36, -3.75], [3.68, -2.8], [3.98, -1.7], [4.35, -0.65], [4.6, 0], [3.6, 0.15], [2.6, 0.1], [2.25, 0.3], [2.08, 0.55], [1.45, 0.65]];
// the atria squeeze too, a little: their walls come closer, but for the floor with the doors in it
const inwards = (room, x, y) => room.map(([a, b]) => { const k = 0.22 * step(-0.4, 1, b); return [a + (x - a) * k, b + (y - b) * k]; });
// in the squeeze the outside follows: the thin wall of the right ventricle stays thin, the thick one of the left grows by a third
const OUT1 = OUT.map((p, i) => ({ 8: [-5.15, -1.5], 9: [-4.6, -2.0], 10: [-4.1, -2.85], 11: [-3.3, -3.92], 12: [-2.2, -4.9], 13: [-0.72, -5.78], 14: [0.82, -6.46], 15: [2.1, -6.95], 16: [3.1, -6.92], 17: [4.15, -6.1], 18: [5.05, -4.65], 19: [5.7, -2.95], 20: [6.0, -1.35] })[i] ?? p);
// ---- the tubes: [x, y, z, outer radius, wall]
const AORTA = [[1.42, 0.35, 0, 0.92, 0.17], [1.5, 0.95, 0, 0.98, 0.17], [1.58, 1.9, -0.2, 0.9, 0.17], [1.3, 2.85, -0.95, 0.88, 0.17], [0.35, 3.8, -1.75, 0.88, 0.17], [-0.6, 4.75, -2.15, 0.9, 0.17], [-0.82, 5.7, -2.3, 0.9, 0.17], [-0.25, 6.5, -2.45, 0.9, 0.17], [0.8, 6.82, -2.75, 0.88, 0.17], [1.95, 6.4, -3.3, 0.84, 0.16], [2.65, 5.4, -4, 0.78, 0.15], [2.85, 3.8, -4.5, 0.74, 0.15], [2.9, 1.4, -4.8, 0.7, 0.14]];
const LUNG = [[-0.33, 2.2, 0, 0.95, 0.15], [-0.3, 2.95, 0.02, 1.02, 0.15], [0.02, 3.75, 0.2, 0.98, 0.15], [0.8, 4.5, 0.42, 0.96, 0.15], [1.95, 4.86, 0.35, 0.94, 0.15], [3.3, 4.92, 0.05, 0.84, 0.14], [5.0, 4.78, -0.2, 0.76, 0.13]];
const LUNG_R = [[2.1, 4.75, -0.4, 0.74, 0.13], [1.75, 4.7, -1.9, 0.74, 0.13], [0.9, 4.68, -3.2, 0.72, 0.13], [-0.8, 4.7, -3.85, 0.72, 0.13], [-3.2, 4.6, -3.45, 0.72, 0.13], [-6.5, 4.35, -2.7, 0.7, 0.13]];
const UPPER = [[-4.05, 6.3, -1.25, 0.86, 0.14], [-4.05, 4.6, -1.25, 0.86, 0.14], [-4.05, 3.1, -1.25, 0.88, 0.14]], LOWER = [[-5.62, -3.9, -1.35, 0.84, 0.14], [-5.53, -2.7, -1.35, 0.84, 0.14], [-5.42, -1.65, -1.35, 0.86, 0.14]];
const VEINS = [[[7.3, 2.75, -1.5, 0.5, 0.12], [6.2, 2.42, -1.35, 0.5, 0.12], [5.75, 2.3, -1.3, 0.52, 0.12]], [[7.3, 0.72, -1.5, 0.5, 0.12], [6.2, 0.88, -1.35, 0.5, 0.12], [5.75, 0.95, -1.3, 0.52, 0.12]]];
const BEHIND = [[[-7.1, 2.75, -2.4, 0.48, 0.12], [-4.6, 2.4, -3.6, 0.48, 0.12], [-1, 1.95, -4, 0.5, 0.12], [2.2, 2.02, -3.25, 0.5, 0.12]], [[-7.1, 0.85, -2.4, 0.48, 0.12], [-4.6, 0.95, -3.6, 0.48, 0.12], [-1, 0.95, -4, 0.5, 0.12], [2.2, 0.88, -3.25, 0.5, 0.12]]];
const grown = (t, by, from = 0, to = t.length) => t.slice(from, to).map(([x, y, z, r, w]) => [x, y, z, by === 'in' ? r - w - 0.03 : r + by]);
// ---- the fingers of muscle: from the foot in the wall to the tip, [x, y, z, radius]
const FINGERS = { R1: [[-2.78, -4.3, -1.0, 0.36], [-2.86, -3.95, -0.9, 0.42], [-2.97, -3.5, -0.7, 0.31], [-3.05, -3.06, -0.5, 0.19]], R2: [[-0.9, -5.2, -1.0, 0.38], [-1.0, -4.8, -0.9, 0.44], [-1.2, -4.25, -0.7, 0.33], [-1.37, -3.66, -0.5, 0.19]], L1: [[2.28, -4.95, -1.1, 0.4], [2.2, -4.35, -1.0, 0.44], [2.26, -3.6, -0.78, 0.32], [2.36, -2.84, -0.55, 0.2]], L2: [[3.35, -4.85, -1.05, 0.4], [3.5, -4.25, -0.96, 0.44], [3.6, -3.5, -0.78, 0.32], [3.64, -2.72, -0.55, 0.2]] };
const TIP = Object.fromEntries(Object.entries(FINGERS).map(([k, p]) => [k, V(...p[3].slice(0, 3))]));
// ---- the doors between the rooms
const TRI = { x: -3.25, y: -1.04, R: 0.98, tilt: 0.05, lean: 0.3 }, MIT = { x: 3.5, y: 0.0, R: 1.04, tilt: -0.07, lean: 0.3 }; // the ring stands a little higher at the back, so one looks down on the lid
const onRing = (D, a, r = D.R) => V(D.x + r * cos(a), D.y + D.tilt * cos(a) * D.R + D.lean * r * sin(a), -r * sin(a));

function flesh() {
  const T = [performance.now()], tick = () => T.push(performance.now());
  const f = new Field({ x: [-6.9, 6.7], y: [-7.8, 3.9], z: -4.6, h: 0.1 });
  const ra = f.room(RA, 2.3), rv = f.room(RV0, 1.75), la = f.room(LA, 2.3), lv = f.room(LV0, 2.15), out = f.room(OUT, 3.1), walls = [f.around(ra, 0.34), f.around(rv, 0.45), f.around(la, 0.36), f.around(lv, 1.35)];
  const tubes = { root: pipe(grown(AORTA, 0.02, 0, 7)), lung: pipe(grown(LUNG, 0.02, 0, 3).map((p, i) => (i ? p : [p[0], 2.45, p[2], p[3]]))), upper: pipe(grown(UPPER, 'in').concat([[-4.05, 2.1, -1.25, 0.7]])), lower: pipe(grown(LOWER, 'in', 1).concat([[-5.25, -0.8, -1.35, 0.7]])), lowerAll: pipe([[-5.55, -2.95, -1.35, 1.08], [-5.44, -2.0, -1.35, 1.08], [-5.25, -0.35, -1.3, 1.02]]), upperOut: pipe(grown(UPPER, 0.02).map((p, i) => (i < 2 ? p : [p[0], 3.75, p[2], p[3]]))), lowerOut: pipe([[-5.62, -3.9, -1.35, 0.86], [-5.5, -2.4, -1.35, 0.86]]), v1: pipe(grown(VEINS[0], 'in', 1).concat([[4.7, 2.0, -1.2, 0.4]])), v2: pipe(grown(VEINS[1], 'in', 1).concat([[4.7, 1.1, -1.2, 0.4]])), b1: pipe([[2.0, 2.02, -3.3, 0.38], [3.0, 2.0, -2.8, 0.38], [3.55, 1.95, -1.5, 0.36]]), b2: pipe([[2.0, 0.88, -3.3, 0.38], [3.0, 0.9, -2.8, 0.38], [3.55, 0.95, -1.5, 0.36]]) };
  { const inA = pipe(grown(AORTA, 'in', 0, 7)), inL = pipe(grown(LUNG, 'in', 0, 5)), outL = pipe(grown(LUNG, 0, 0, 5)); tubes.wall = (x, y, z) => max(min(tubes.root(x, y, z), -inA(x, y, z)), min(outL(x, y, z), -inL(x, y, z))) - 0.03; }
  const tri = pipe([[TRI.x, 0, 0, 0.98], [TRI.x, -1, 0, 0.98], [TRI.x, -1.7, 0, 0.9]]), mit = pipe([[MIT.x, 0.7, 0, 1.02], [MIT.x, 0, 0, 1.02], [MIT.x, -0.8, 0, 0.95]]), way = pipe([[1.42, 0.5, 0, 0.7], [1.45, -0.4, -0.1, 0.62]]);
  const fingers = Object.values(FINGERS).map((p) => pipe(p, 14)), both = (x, y, z) => max(...fingers.map((f) => f(x, y, z)));
  const ridge = (x, y, z, ax, ay, many, wob) => { const dx = x - ax, dy = y - ay, a = atan2(dx, dy), l = hypot(dx, dy); return 0.5 + 0.5 * cos(a * many + wob * sin(l * 1.9 + a * 5) + z * 1.2); };
  const solidAt = (q, x, y, z) => {
    const cuff = y < 0.8 && x < -3.8 ? smin(tubes.lowerAll(x, y, z), y + 1.95, 0.12) : -0.6; // the clean ring round the lower vein
    if (out.d[q] < -0.5 && cuff < -0.5) return { f: max(-0.6, out.d[q]), side: 0 };
    let r = ra.value(q, z), v = rv.value(q, z), a = la.value(q, z), l = lv.value(q, z);
    // the wall behind each room, and the whole outline: how far the muscle reaches
    const u1 = tubes.upper(x, y, z), l1 = min(tubes.lower(x, y, z), -v - 0.32), vs = max(tubes.v1(x, y, z), tubes.v2(x, y, z), tubes.b1(x, y, z), tubes.b2(x, y, z)), wall = max(walls[0].value(q, z), walls[1].value(q, z), walls[2].value(q, z), walls[3].value(q, z), u1 + 0.4, vs + 0.32, tri(x, y, z) + 0.36, mit(x, y, z) + 0.45), body = max(smax(out.value(q, z), min(wall, out.d[q]), 0.3), min(cuff, -v - 0.1));
    if (body < -0.45) return { f: body, side: 0 };
    if (v > -0.5) { const w = step(-1.4, -3, y) * step(0.05, 0.4, -z); v -= 0.26 * w * ridge(x, y, z, 1, -7.6, 17, 0.7) ** 1.3; }
    if (l > -0.5) { const w = step(-1.2, -2.8, y) * step(0.05, 0.4, -z); l -= 0.22 * w * ridge(x, y, z, 2.8, -7.4, 21, 0.6) ** 1.3; }
    if (r > -0.4) { const w = step(-3.4, -4.6, x) * step(2.4, 1.6, y) * step(-0.9, -0.1, y) * step(0.1, 0.5, -z); r -= 0.13 * w * (0.5 + 0.5 * cos(y * 9 + x * 2.2)) ** 1.6; const fx = (x + 2.95) / 0.5, fy = (y - 0.75) / 0.62, d = hypot(fx, fy); if (d < 1.7 && z < -0.4) r += 0.16 * step(1, 0.75, d) - 0.1 * step(0.3, 0, Math.abs(d - 1.12)); }
    const hallR = smax(r, v, 0.2), hallL = smax(a, l, 0.12), T = max(u1, l1);
    let right = smax(smax(r, v, 0.2), tri(x, y, z), 0.12), left = smax(smax(a, l, 0.12), mit(x, y, z), 0.12); left = smax(left, way(x, y, z), 0.15);
    right = smax(right, T, 0.15); left = smax(left, vs, 0.15);
    const holes = max(tubes.root(x, y, z), tubes.lung(x, y, z), tubes.upperOut(x, y, z), min(tubes.lowerOut(x, y, z), -v - 0.32, -y - 1.6)), air = max(right, left, holes);
    const side = body < -air ? 0 : right > left ? 1 : 2, tun = side === 1 ? T : vs, hall = side === 1 ? hallR : hallL; return { f: smin(body, -air, 0.07), side, sky: air > -0.3 ? min(max(-smin(body, -air, 0.07), -9), 0.06 - both(x, y, z)) : null, mouth: side ? min(tun - hall, tun + 0.15) : -0.6, beyond: -hall };
  };
  tick(); const skin = f.skin(solidAt), n = skin.pos.length / 3;
  tick(); // what moves when it squeezes
  const to = (a) => loop(a), flow = f.moving([{ of: rv, to: to(RV1) }, { of: lv, to: to(LV1) }, { of: out, to: to(OUT1) }], [ra, la, { d: f.plane((x, y) => y < 0.5 ? -1 : max(tubes.root(x, y, 0) + 0.05, tubes.lung(x, y, 0) + 0.05)) }]);
  // the lower vein stands still, and the flesh close to it with it
  const down = (x, y, z = 0) => { const k = x > -3 || y > 0 ? 1 : step(0.12, 0.8, hypot(x + 5.47, z + 1.35) - 0.86); return [x + k * f.sample(flow.u, x, y), y + k * f.sample(flow.v, x, y), z]; };
  const flow2 = f.moving([{ of: ra, to: to(inwards(RA, -4.1, 0.7)) }, { of: la, to: to(inwards(LA, 4.1, 1)) }], [rv, lv, { d: Float32Array.from(out.d, (v) => -v) }]), in2 = (x, y, z = 0) => [x + f.sample(flow2.u, x, y), y + f.sample(flow2.v, x, y), z];
  const pos2 = new Float32Array(3 * n), pos1 = new Float32Array(3 * n), col = new Float32Array(3 * n), col2 = new Float32Array(3 * n), fin = new Float32Array(n), foot = new Float32Array(n), ink = new Uint8Array(n), nor = new Float32Array(3 * n);
  const deep = (side, x, y, z) => { const v = side === 1 ? step(-0.9, -2.2, y) * step(-5, -3.8, x + 8) : side === 2 ? step(0.1, -1.4, y) : 0; return z * (1 - (side ? 0.24 : 0.05) * v); };
  tick(); // shade: how much of the open sky each point sees
  const rays = []; for (let i = 0; i < 34; i++) { const y = 1 - (2 * i + 1) / 34, a = i * 2.39996, r = Math.sqrt(1 - y * y); rays.push([r * cos(a), y, r * sin(a)]); }
  const tone = { out: [new THREE.Color('#ea9486'), new THREE.Color('#b9564a')], 1: [new THREE.Color('#a9c2f8'), new THREE.Color('#4166bd')], 2: [new THREE.Color('#f4a292'), new THREE.Color('#ad3f36')] }, abyss = { 1: new THREE.Color('#223f8a'), 2: new THREE.Color('#742019') }, c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = skin.pos[3 * i], y = skin.pos[3 * i + 1], z = skin.pos[3 * i + 2], e = 0.09, top = z > -e, zz = min(z, -0.001);
    const g = [skin.at(x - e, y, zz) - skin.at(x + e, y, zz), skin.at(x, y - e, zz) - skin.at(x, y + e, zz), top ? 0 : skin.at(x, y, zz - e) - skin.at(x, y, min(0, zz + e))], l = hypot(...g) || 1; nor[3 * i] = g[0] / l; nor[3 * i + 1] = g[1] / l; nor[3 * i + 2] = g[2] / l;
    let sum = 0, all = 0; const [nx, ny, nz] = [g[0] / l, g[1] / l, g[2] / l]; for (const [a, b, d] of rays) { const w = a * nx + b * ny + d * nz; if (w < 0.08) continue; all += w; let s = 0.16, open = 1; while (s < 3.6) { const pz = z + d * s; if (pz > 0) break; const v = skin.sky(x + a * s, y + b * s, pz); if (v < 0.015) { open = 0.25 * (s / 3.6); break; } s += max(0.14, v * 0.9); } sum += w * open; }
    const light = clamp(sum / max(all, 1e-3)), side = skin.side[i], [hi, lo] = tone[side || 'out'], F = side && z < -0.02 ? skin.mouth(x, y, zz) : -0.6; fin[i] = F; ink[i] = side ? 0 : 1; foot[i] = side ? both(x, y, z) + 0.03 : -1;
    c.copy(lo).lerp(hi, clamp(light * 1.15) ** 0.8); c.toArray(col, 3 * i); if (side) c.lerp(abyss[side], 0.55 + 0.45 * step(0, 0.8, skin.beyond(x, y, zz))); c.toArray(col2, 3 * i);
    const [a, b] = down(x, y, z); pos1.set([a, b, deep(side, x, y, z)], 3 * i); pos2.set(in2(x, y, z), 3 * i);
  }
  tick(); const nor1 = normals(pos1, skin.tri, nor), was = normals(skin.pos, skin.tri, nor); for (let i = 0; i < n; i++) { const o = 3 * i, a = nor[o] + nor1[o] - was[o], b = nor[o + 1] + nor1[o + 1] - was[o + 1], d = nor[o + 2] + nor1[o + 2] - was[o + 2], l = hypot(a, b, d) || 1; nor1[o] = a / l; nor1[o + 1] = b / l; nor1[o + 2] = d / l; } return { grid: { f }, skin, pos1, pos2, in2, nor, nor1, col, col2, fin, foot, ink, down, both, tubes, rooms: { ra, rv, la, lv, out } };
}
function normals(pos, tri, like) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(tri); g.computeVertexNormals(); const n = g.attributes.normal.array; let turn = 0; for (let i = 0; i < 600; i++) turn += n[i] * like[i]; if (turn < 0) for (let i = 0; i < n.length; i++) n[i] = -n[i]; return n; }

/** The closed lines on a skin where a value goes through 0, made smooth, in the first and in the second shape. */
function rings(tri, value, pos, pos1) {
  const next = new Map(), at = new Map(), cross = (a, b) => { const key = a < b ? `${a} ${b}` : `${b} ${a}`; if (!at.has(key)) { const t = value[a] / (value[a] - value[b]), p = (P) => V(P[3 * a] + (P[3 * b] - P[3 * a]) * t, P[3 * a + 1] + (P[3 * b + 1] - P[3 * a + 1]) * t, P[3 * a + 2] + (P[3 * b + 2] - P[3 * a + 2]) * t); at.set(key, [p(pos), p(pos1)]); } return key; };
  for (let i = 0; i < tri.length; i += 3) { const v = [tri[i], tri[i + 1], tri[i + 2]], ends = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (value[a] > 0 !== value[b] > 0) ends.push(cross(a, b)); } if (ends.length === 2) for (const [a, b] of [ends, [ends[1], ends[0]]]) next.set(a, [...(next.get(a) ?? []), b]); }
  const seen = new Set(), out = []; for (const first of next.keys()) { if (seen.has(first)) continue; const line = [first]; seen.add(first); for (let k = first; ;) { const n = next.get(k).find((m) => !seen.has(m)); if (!n) break; seen.add(n); line.push(n); k = n; } if (line.length < 16) continue;
    out.push([0, 1].map((s) => { let P = line.map((k) => at.get(k)[s]); const n = P.length; for (let r = 0; r < 14; r++) P = P.map((p, i) => p.clone().multiplyScalar(2).add(P[(i + 1) % n]).add(P[(i + n - 1) % n]).multiplyScalar(0.25)); return P; })); }
  return out;
}

const as = (id, ...things) => things.map((o) => { o.userData.id = id; return o; }); // which part of the picture a thing is
// How far the doors to the ventricles are shut, how far these have squeezed and how far the ways out are open, at each moment.
const beat = (t) => ({ close: step(0, 0.35, t) * (1 - step(3.45, 3.85, t)), go: step(0.12, 1, t) * (1 - 0.82 * step(3.25, 4, t) - 0.18 * step(4, 5, t)), open: step(0.4, 0.8, t) * (1 - step(3, 3.35, t)) });

export function make() {
  const model = new THREE.Group(), t0 = performance.now(), { skin, pos1, pos2, in2, nor, nor1, col, col2, fin, foot, ink, down, both, tubes, rooms, grid } = flesh(), atria = { value: 0 };
  // the second place it goes to, when the atria squeeze
  const also = (mesh, list) => ((mesh.userData.also = new Float32Array(list)), mesh);
  let tri = skin.tri; { const [a, b, c] = tri, p = (i) => V(...skin.pos.slice(3 * i, 3 * i + 3)), n = p(b).sub(p(a)).cross(p(c).sub(p(a))); if (n.dot(V(...nor.slice(3 * a, 3 * a + 3))) < 0) { tri = tri.slice(); for (let i = 0; i < tri.length; i += 3) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]]; } }
  const meat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.5 }); const inked = []; for (let i = 0; i < tri.length; i += 3) if (ink[tri[i]] && ink[tri[i + 1]] && ink[tri[i + 2]]) inked.push(tri[i], tri[i + 1], tri[i + 2]);
  meat.onBeforeCompile = (p) => { p.vertexShader = `attribute vec3 col2; attribute float fin; varying vec3 vCol2; varying float vFin;\n${p.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol2 = col2; vFin = fin;'); p.fragmentShader = `varying vec3 vCol2; varying float vFin;\n${p.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\nfloat fe = max(fwidth(vFin), 1e-5), fi = smoothstep(-fe, fe, vFin); diffuseColor.rgb = mix(diffuseColor.rgb, vCol2, fi);'); };
  const skinMesh = moving({ pos: skin.pos, nor, pos1, nor1, col, tri }, meat, { inked }); skinMesh.geometry.setAttribute('col2', new THREE.BufferAttribute(col2, 3)); skinMesh.geometry.setAttribute('fin', new THREE.BufferAttribute(fin, 1)); model.add(...as('muscle', also(skinMesh, pos2)));
  // the ink line round the mouth of each vein, and round the foot of each finger of muscle
  for (const value of [fin, foot]) { const [at, px, to] = rings(skin.tri, value, skin.pos, pos1).reduce((o, [a, b]) => (o[0].push(...chain(a, true)), o[2].push(...chain(b, true)), o), [[], stroke(1.15, INK, 0.0012), []]); model.add(also(lines(at, px, to), at.flatMap((v, i) => (i % 3 ? [] : in2(...at.slice(i, i + 3)))))); }
  // the cut face
  const P = skin.face.pos, m = P.length / 3, P1 = new Float32Array(P.length), P2 = new Float32Array(P.length), N = new Float32Array(P.length), K = new Float32Array(P.length), base = new THREE.Color('#ffe4d8'); for (let i = 0; i < m; i++) { const [a, b] = down(P[3 * i], P[3 * i + 1], 0); P1.set([a, b, 0], 3 * i); P2.set(in2(P[3 * i], P[3 * i + 1]), 3 * i); N[3 * i + 2] = 1; base.toArray(K, 3 * i); }
  const cut = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.5 }); model.add(...as('muscle', also(moving({ pos: P, nor: N, pos1: P1, nor1: N, col: K, tri: skin.face.tri }, cut, { line: false }), P2)));
  const pairs = (p) => skin.face.lines.flatMap((i) => [p[3 * i], p[3 * i + 1], 0]); model.add(also(lines(pairs(P), stroke(1.35), pairs(P1)), pairs(P2)));
  // the fibres in the thick muscle: short thin lines that run round the rooms
  const { f } = grid, wall = new Float32Array(f.n2), thick = new Float32Array(f.n2); for (let q = 0; q < f.n2; q++) { const i = -max(rooms.ra.d[q], rooms.rv.d[q], rooms.la.d[q], rooms.lv.d[q]), o = rooms.out.d[q]; wall[q] = i / max(0.05, i + o); thick[q] = min(i, o) < 0.13 ? 0 : i + o; }
  const taken = [], fibre = [], fibre1 = []; let seed = 7; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4000; i++) { const x = -6 + 12 * chance(), y = -7.2 + 8.5 * chance(); if (f.sample(thick, x, y) < 0.95 || skin.at(x, y, -0.01) < 0.12) continue; const half = 0.3 + 0.55 * chance(), run = [[x, y]]; for (const s of [1, -1]) { let [a, b] = [x, y]; for (let l = 0; l < half; l += 0.07) { const e = 0.12, gx = f.sample(wall, a + e, b) - f.sample(wall, a - e, b), gy = f.sample(wall, a, b + e) - f.sample(wall, a, b - e), g = hypot(gx, gy) || 1; a -= (s * 0.07 * gy) / g; b += (s * 0.07 * gx) / g; if (f.sample(thick, a, b) < 0.8 || skin.at(a, b, -0.01) < 0.12) break; s > 0 ? run.push([a, b]) : run.unshift([a, b]); } }
    if (run.length < 6 || hypot(run.at(-1)[0] - run[0][0], run.at(-1)[1] - run[0][1]) < 0.066 * (run.length - 1) || run.some((q, k) => k > 1 && (q[0] - run[k - 1][0]) * (run[k - 1][0] - run[k - 2][0]) + (q[1] - run[k - 1][1]) * (run[k - 1][1] - run[k - 2][1]) < 0.0043) || run.some(([a, b]) => taken.some(([c, d]) => (a - c) ** 2 + (b - d) ** 2 < 0.036))) continue; taken.push(...run); const at = run.map(([a, b]) => V(a, b, 0.002)), to = run.map(([a, b]) => { const [c, d] = down(a, b, 0); return V(c, d, 0.002); }); fibre.push(...chain(at)); fibre1.push(...chain(to)); }
  model.add(lines(fibre, stroke(1, '#e6b0a1', 0.0006), fibre1));
  const back0 = (x, y) => { let z = -0.05; while (z > -4 && skin.at(x, y, z) < 0) z -= 0.03; return [x, y, z]; };
  const back = (x, y, t) => { let z = -4.55; while (z < -0.05 && skin.at(x, y, z) < 0) z += 0.03; const [a, b] = down(x, y, 0); return t ? [a, b, z] : [x, y, z]; };
  // the great vessels: round tubes with a wall, whose inside gets darker the deeper one looks
  const two = (c, o) => paint(c, { rough: 0.45, coat: 0.35, ...o }), red = two('#e27364'), blue = two('#7ea2ef'), hollow = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.5 }), face = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.55 }), pale = face('#fcd3c9'), paleB = face('#d6e2fd');
  const deeper = (...stops) => (s) => { let i = 0; while (i < stops.length - 2 && s > stops[i + 1][0]) i++; const [[a, x], [b, y]] = [stops[i], stops[i + 1]]; return mixed(x, y, clamp((s - a) / (b - a))); }, fromEnds = (rim, inner, way) => (s) => mixed(rim, inner, step(0, way, min(s, 1 - s)));
  const R = { out: red, inside: hollow, rim: pale, slant: 0.55, tint: fromEnds('#d8685a', '#8f3028', 0.16) }, B = { out: blue, inside: hollow, rim: paleB, slant: 0.55, tint: fromEnds('#6a8fe6', '#2c4b9c', 0.2) };
  // the window in the front of the two ways out: at the foot it lies in the plane of the cut, higher up it leaves the front ends of the flaps their hold
  model.add(...as('aorta', vessel(AORTA, { ...R, cut: (s, p, N, r) => (s > 0.33 ? null : s < 0.12 ? 1.5 * s : p.z + r * N.z * cos(1.3 * Math.sqrt(1 - ((s - 0.12) / 0.21) ** 2))), n: 120, ends: [false, true], tint: deeper([0, '#f0a092'], [0.1, '#e07b6c'], [0.22, '#c2554a'], [0.36, '#7f2720'], [1, '#d8685a']) })),
    ...as('lungArtery', vessel(LUNG, { ...B, cut: (s) => (s < 0.62 ? 0.2 * sin(Math.min(1, s / 0.3) * PI / 2) + 1.4 * step(0.24, 0.6, s) ** 1.6 : null), n: 90, ends: [false, true], tint: deeper([0, '#a4bdf6'], [0.14, '#7b9fee'], [0.34, '#4a70cc'], [0.55, '#2c4b9c'], [0.85, '#2c4b9c'], [1, '#6a8fe6']) }), vessel(LUNG_R, { ...B, ends: [false, true] })), ...as('upperVein', vessel(UPPER, { ...B, ends: [true, false], n: 20 })), ...as('lowerVein', vessel(LOWER, { ...B, ends: [true, false], n: 20 })));
  for (const v of VEINS) model.add(...as('lungVein1', vessel(v, { ...R, ends: [true, false], n: 16, round: 32 }))); for (const v of BEHIND) model.add(...as('lungVeinR1', vessel(v, { ...R, ends: [true, false], n: 40, round: 28 })));
  for (const [x, y, z, r, dx, l] of [[-0.42, 7.05, -2.5, 0.36, -0.3, 1.35], [0.62, 7.45, -2.7, 0.27, 0.02, 1.0], [1.5, 7.25, -3.05, 0.3, 0.32, 1.1]]) model.add(...as('aorta', vessel([[x, y - 0.25, z, r + 0.3, 0.1], [x + dx * 0.25, y + 0.22, z, r + 0.02, 0.1], [x + dx * 0.6, y + l * 0.6, z, r, 0.09], [x + dx, y + l, z, r, 0.09]], { ...R, ends: [false, true], n: 18, round: 24 })));
  // the heart's own small vessels on the back: the vein in the groove under the atria, two arteries and a vein that run down to the tip
  const vein = two('#6f97ec'); for (const [p, r, m] of [[[[-3.0, -1.0], [-1.9, -0.98], [-0.4, -0.82], [1.2, -0.7], [3.0, -0.62], [4.6, -0.48], [5.6, -0.2]], 0.21, vein], [[[-0.3, -0.85], [0.1, -1.6], [0.5, -2.7], [1.2, -4.3], [2.0, -5.9]], 0.13, vein], [[[-4.4, -1.6], [-3.0, -1.42], [-1.5, -1.3], [-0.55, -1.45], [-0.1, -2.3], [0.5, -3.8], [1.2, -5.3]], 0.14, red], [[[2.9, -0.65], [3.0, -1.8], [2.9, -3.2], [2.95, -4.6]], 0.11, vein], [[[5.6, -0.55], [4.8, -0.95], [4.35, -1.9], [4.15, -3.2], [3.7, -4.7]], 0.13, red]]) model.add(...as('muscle', twig(p, r, m, back)));
  // the fingers of muscle that hold the strings
  const bare = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.5 }), sink = (x, y, z) => { const [a, b] = down(x, y, z); return [a, b, z * 0.76]; }; for (const [k, p] of Object.entries(FINGERS)) model.add(...as('fingerL1', finger(p, '#e2917f', '#f3ab98', bare, sink)));
  // ---- the valves
  const cream = new THREE.MeshPhysicalMaterial({ color: '#fbf0d2', roughness: 0.5, clearcoat: 0.3, side: THREE.DoubleSide, envMapIntensity: 0.55, emissive: '#fbf0d2', emissiveIntensity: 0.14 }), creamCut = face('#fff6df'), string = paint('#fff4da', { rough: 0.6, coat: 0 }), doors = [], ways = [], cords = [];
  const bez = (a, b, c, d, v) => { const w = 1 - v; return a.clone().multiplyScalar(w * w * w).addScaledVector(b, 3 * w * w * v).addScaledVector(c, 3 * w * v * v).addScaledVector(d, v * v * v); };
  for (const [id, D] of [['tri1', TRI], ['mit2', MIT]]) model.add(...as(id, band((a) => onRing(D, a), 0.1, cream, creamCut)));
  // a flap between an atrium and a ventricle, side -1 on our left, 1 on our right. u runs along the ring from the cut to the back, v from the ring
  // to the free edge. Open it hangs down at its side; shut the two lie across the ring, a little domed towards the atrium, and touch along one line.
  const flap = (D, side, L) => (u, v, t) => {
    const at = (a, r) => onRing(D, side > 0 ? a : PI - a, r), a = u * PI / 2 * (0.88 + 0.12 * t), A = at(a), long = L * (0.04 + 0.96 * (1 - step(0.04, 0.92, u))) * (1 - 0.05 * (1 - cos(u * 15)) * v), low = V(0, -long, 0);
    const open = bez(A, at(a, D.R * 0.97).addScaledVector(low, 0.34), at(a, D.R * 0.8).addScaledVector(low, 0.7), at(a, D.R * 0.78).add(low), v);
    const w = cos(a), z = D.R * sin(a), seam = V(D.x + side * 0.036, D.y + D.lean * z - 0.13, -z), s = v / 0.74, shut = v < 0.74 ? bez(A, A.clone().lerp(seam, 0.34).add(V(0, 0.3 * w + 0.02, 0)), A.clone().lerp(seam, 0.84).add(V(0, 0.25 * w + 0.02, 0)), seam, s) : seam.clone().add(V(0, -0.19 * (v - 0.74) / 0.26 * (1 - 0.5 * u * u), 0));
    return open.lerp(shut, t);
  };
  for (const [D, side, L] of [[TRI, -1, 1.5], [TRI, 1, 1.42], [MIT, -1, 1.62], [MIT, 1, 1.42]]) { const d = new Flap(flap(D, side, L), cream, { thick: 0.12 }); doors.push(d); model.add(...as(D === TRI ? 'tri1' : 'mit2', d.mesh)); }
  // the strings fan out from each tip to several places on its flap: along the free edge and on the underside
  for (const [d, tip] of [[0, 'R1'], [1, 'R2'], [2, 'L1'], [3, 'L2']]) for (const [u, v] of [[0.02, 0.99], [0.34, 0.99], [0.06, 0.68], [0.2, 0.46], [0.5, 0.8]]) { const c = cord(string, 0.028); model.add(...as('cordC1', c)); cords.push({ c, at: doors[d].at, u, v, tip: TIP[tip] }); }
  // a pocket at a way out: two of the three stand in this half, whole; the third was in the half that is cut away
  const frame = (tube, s) => { const p = tube[0], q = tube[1], c = V(p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, 0), T = V(q[0] - p[0], q[1] - p[1], 0).normalize(); return { c, T, B: V(T.y, -T.x, 0) }; };
  const pocket = ({ c, T, B }, side, r, H) => (u, v, t) => {
    const put = (rad, a, h) => c.clone().addScaledVector(B, side * rad * cos(a)).add(V(0, 0, -rad * sin(a))).addScaledVector(T, h), a0 = -0.3, a1 = 1.55 - 0.2 * t, spot = (k) => a0 + (a1 - a0) * k, a = spot(u), w = Math.abs(2 * u - 1), full = 1 - w * w;
    const ends = H * (u < 0.5 ? 0.92 : 0.7), foot = ends * w ** 1.9, P = put(r, a, foot); // how high the crescent stands by which it is held to the wall
    // shut: the free edge runs from its hold in front to the middle and on to its hold at the back; the belly hangs full below it
    const mid = c.clone().addScaledVector(B, side * 0.03).addScaledVector(T, H * 0.6), hold = put(r, spot(u < 0.5 ? 0 : 1), ends), E = mid.clone().lerp(hold, w ** 1.12).addScaledVector(T, -0.1 * H * sin(PI * w) + 0.02 * H * w);
    const shut = bez(P, P.clone().lerp(E, 0.16).addScaledVector(T, -0.5 * H * full), P.clone().lerp(E, 0.8).addScaledVector(T, -0.74 * H * full).addScaledVector(B, side * 0.1 * full), E, v);
    // open: folded up against the side of the tube, a little off the wall
    const top = ends * w ** 3 + H * (1.2 * (1 - w ** 3) + 0.06), off = r * (1 - 0.2 * full), open = bez(P, put(r * (1 - 0.03 * full), a, foot + 0.3 * (top - foot)), put(r * (1 - 0.14 * full), a, foot + 0.7 * (top - foot)), put(off, a, top), v); return shut.lerp(open, t);
  };
  const FA = frame(AORTA, 0.3), FP = frame([[-0.35, 2.55], [-0.28, 3.1]], 0.05);
  for (const [F, r, H] of [[FP, 0.83, 0.9], [FA, 0.77, 0.88]]) for (const side of [-1, 1]) { const w = new Flap(pocket(F, side, r, H), cream, { thick: 0.08, nu: 32, nv: 18, foot: true, taper: true }); ways.push(w); model.add(...as(F === FP ? 'pul1' : 'aor1', w.mesh)); }
  // ---- the blood on its way: one arrow through each open door
  const SLIM = { r: 0.095, head: 0.26, long: 0.5 }, dark = two('#2f58c4'), fresh = two('#c63a2c');
  const inR = bent([V(-3.75, 1.35, -0.5), V(-3.45, 0.4, -0.4), V(-3.25, -0.9, -0.35), V(-3.1, -2.45, -0.35)], dark, SLIM), inL = bent([V(4.1, 1.05, -0.5), V(3.72, 0.35, -0.4), V(3.5, -0.6, -0.35), V(3.3, -2.05, -0.35)], fresh, SLIM);
  const outR = bent([V(-1.3, -1.9, -0.45), V(-0.98, -0.6, -0.4), V(-0.72, 0.8, -0.3), V(-0.42, 2.3, -0.1), V(-0.2, 3.35, 0.0), V(0.22, 4.2, 0.15)], dark, SLIM), outL = bent([V(2.05, -1.75, -0.4), V(1.75, -0.8, -0.35), V(1.5, 0.2, -0.25), V(1.5, 1.2, -0.2), V(1.5, 2.35, -0.45)], fresh, SLIM); model.add(...as('flow', inR, inL, outR, outL));
  // the way of each side from end to end. An arrow lies where one can see it: in a room, at the open end of a vessel, or in front of one
  const WIDE = { r: 0.13, head: 0.34, long: 0.62 }, along = (points, mat, o = WIDE) => { const b = bent(points.map((p) => V(...p)), mat, o); model.add(...as('flow', b)); return b; };
  const way = {
    right: [along([[-4.05, 8.55, -1.25], [-4.05, 7.6, -1.25], [-4.05, 6.35, -1.25]], dark), along([[-5.7, -5.9, -1.35], [-5.68, -5.0, -1.35], [-5.63, -4.1, -1.35]], dark), along([[-4.05, 2.45, -1.0], [-4.1, 1.5, -0.7], [-4.0, 0.45, -0.55]], dark, SLIM), along([[-5.35, -0.55, -1.0], [-5.25, 0.2, -0.75], [-4.75, 0.9, -0.6]], dark, SLIM), along([[4.95, 4.78, -0.2], [5.9, 4.74, -0.25], [7.0, 4.72, -0.3]], dark), along([[-6.4, 4.36, -2.7], [-7.2, 4.28, -2.55], [-8.2, 4.24, -2.4]], dark), outR],
    left: [along([[8.9, 3.0, -1.6], [8.2, 2.92, -1.6], [7.35, 2.77, -1.5]], fresh), along([[-8.8, 2.95, -2.2], [-8.0, 2.88, -2.3], [-7.15, 2.76, -2.4]], fresh), along([[5.35, 2.1, -0.95], [4.75, 1.85, -0.7], [4.15, 1.35, -0.55]], fresh, SLIM), along([[-0.95, 5.1, -1.2], [-0.72, 6.15, -1.35], [0.2, 6.9, -1.5], [1.1, 6.8, -1.75], [2.15, 6.1, -2.4]], fresh), along([[-0.72, 8.25, -2.5], [-0.95, 8.75, -2.4], [-1.6, 9.0, -2.2], [-2.35, 8.9, -2.1]], fresh, { ...WIDE, r: 0.11, head: 0.28 }), outL],
  };
  // where a vessel runs behind another one its way is dashes that show through, as in a book
  const dashes = (points, mat) => { const c = new THREE.CatmullRomCurve3(points.map((p) => V(...p)), false, 'centripetal'), n = Math.round(c.getLength() / 0.52); return Array.from({ length: n }, (_, i) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.3, 0.6].map((k) => c.getPointAt((i + k) / n))), 4, 0.085, 8, false), m = new THREE.Mesh(g, mat); m.userData.over = true; model.add(...as('flow', m)); return m; }); };
  const flat = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.8, envMapIntensity: 0.5 });
  way.right.push(...dashes([[0.85, 4.75, -2.5], [-1, 4.75, -3.1], [-3.2, 4.62, -2.75], [-6.0, 4.4, -2.1]], flat('#17337f')));
  way.left.push(...dashes([[1.5, 2.6, -0.45], [1.25, 3.0, -0.95], [0.4, 3.85, -1.5], [-0.5, 4.75, -1.45]], flat('#7d1d13')));
  const places = { A: [-4.75, 0.75], A1: [-5.45, 0.3], A2: [-3.7, 1.7], B: [-2.3, -4.3], B1: [-2.35, -4.3], B2: [-3.55, -2.4], B3: [-0.6, -3.4], C: [4.75, 2.05], C1: [3.3, 1.9], C2: [5.2, 1.3], D: [4.3, -2.3], D1: [4.25, -1.9], D2: [1.7, -2.3], D3: [2.9, -4.2] }; for (const k in places) places[k] = V(...back0(...places[k]));
  return { model, steps: 5, also: atria, squeeze, floor: -8.1,
    // what the arrows come from and go to: the words of the picture, where each stands and from when to when
    simplified: 'Blood fills every room. The arrows only show where it goes. The blue blood is really dark red. Flaps and strings are too thick, and one papillary muscle isn’t shown.',
    signs: [{ id: 'body', at: [-4.7, 7.9, -1.25], arrow: [[-4.05, 8.55, -1.25], [-4.05, 6.35, -1.25]], from: 1.5, to: 2.45 }, { id: 'body2', at: [-6.2, -5.3, -1.35], arrow: [[-5.7, -5.9, -1.35], [-5.63, -4.1, -1.35]], from: 1.5, to: 2.45 }, { id: 'lungs', at: [7.25, 4.72, -0.3], arrow: [[4.95, 4.78, -0.2], [7.0, 4.72, -0.3]], from: 1.5, to: 2.45 }, { id: 'lungs2', at: [-8.4, 4.24, -2.4], arrow: [[-6.4, 4.36, -2.7], [-8.2, 4.24, -2.4]], from: 1.5, to: 2.45 }, { id: 'lungs', at: [9.1, 3.02, -1.6], arrow: [[8.9, 3, -1.6], [7.35, 2.77, -1.5]], from: 2.55, to: 3.15 }, { id: 'lungs2', at: [-9.0, 2.97, -2.2], arrow: [[-8.8, 2.95, -2.2], [-7.15, 2.76, -2.4]], from: 2.55, to: 3.15 }, { id: 'body', at: [-2.5, 8.88, -2.1], arrow: [[-0.72, 8.25, -2.5], [-2.3, 8.95, -2.2]], from: 2.55, to: 3.15 }], view: { yaw: 0.2, pitch: 0.17, dist: 38.6, look: V(0, 0.75, -1), reach: 7.4 },
    pose(t) {
      const { close, go, open } = beat(t); squeeze.value = go; atria.value = step(4.05, 5, t);
      for (const d of doors) d.set(close); for (const w of ways) w.set(open);
      for (const { c, at, u, v, tip } of cords) { const a = at(u, v, close), b = tip.clone().lerp(V(...sink(tip.x, tip.y, tip.z)), go); b.x += 0.09 * (u - 0.25); c.userData.set(a, b, V((a.x < b.x ? -1 : 1) * 0.1 * (1 - close), 0, 0)); }
      inR.visible = inL.visible = t < 0.2 || t > 3.75; for (const it of way.right) it.visible = t > 1.5 && t < 2.45; for (const it of way.left) it.visible = t > 2.55 && t < 3.15; outR.visible = t > 0.6 && t < 2.45; outL.visible = (t > 0.6 && t < 1.35) || way.left[0].visible;
    },
    names(t) {
      const { close, open: wide } = beat(t), shut = close > 0.95, open = wide > 0.9, w = (x) => (t < 0.3 ? '' : x === 'open' ? (open ? 'open' : t > 0.75 && wide < 0.1 ? 'shut' : '') : shut ? 'shut' : t > 1 && close < 0.1 ? 'open' : ''), k = beat(t).go, at = (l, m, ...more) => ({ at: wall(l, m), spots: more.map((n) => wall(n)) }), wall = (l, m = l) => { const p = places[l], q = places[m]; return p.clone().lerp(V(...sink(q.x, q.y, q.z)), k); };
      return [{ id: 'pul1', at: ways[0].at(0.3, 0.45 + 0.1 * wide, wide), spots: [ways[1].at(0.4, 0.5, wide)], state: w('open'), dx: t > 1.5 && t < 2.45 ? 8 : -92 - 20 * k, dy: t > 1.5 && t < 2.45 ? -170 : -132, near: 10 }, { id: 'ra', ...at('A', 'A', 'A1', 'A2'), dx: -132, dy: -22, near: 15 }, { id: 'tri1', at: doors[0].at(0.03, 0.5 - 0.15 * close, close), state: w('shut'), dx: -150 - 12 * k, dy: 40, near: 11 }, { id: 'rv', ...at('B', 'B1', 'B2', 'B3'), dx: -150, dy: 34, near: 16 },
        { id: 'aor1', at: ways[3].at(0.3 + 0.16 * wide, 0.5, wide), spots: [ways[2].at(0.4, 0.5, wide)], state: w('open'), dx: 190, dy: -140, near: 10 }, { id: 'la', ...at('C', 'C', 'C1', 'C2'), dx: 156, dy: -20, near: 14 }, { id: 'mit2', at: doors[3].at(0.03, 0.5 - 0.15 * close, close), state: w('shut'), dx: 156, dy: 12, near: 11 }, { id: 'lv', ...at('D', 'D1', 'D2', 'D3'), dx: 142, dy: 22, near: 16 }];
    } };
}
