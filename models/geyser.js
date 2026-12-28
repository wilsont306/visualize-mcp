// A geyser: a block of ground cut open through its opening. Its moments are the steps of the picture: 0 full of water and still, 1 the first
// bubbles have pushed a little water out on top, 2 steam has burst out and throws the water up, 3 it is over and new water has seeped in.
import { THREE, V, INK, paint, solid } from './kit/kit.js';
import { clamp, step } from './kit/field.js';
import { lines, stroke, chain, THIN, HAIR } from './kit/parts.js';
const { PI, sin, cos, hypot, atan2, max, min, abs, sqrt, floor, exp } = Math;

const W = 6.6, DEEP = 5.2, LOW = -8.2; // half as wide as the block, how far it goes back, its foot
const RIMY = 1.45, POOL = 1.2; // the edge of the basin, and the water in it when all is full
const NECK = -4.75; // where the tube ends in the chamber
const BACK = 0.16; // so far behind the cut stands the water

// ---- chance that is the same every time
let seed = 11; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
/** Soft bumps from -1 to 1. */
const noise = (x, y, z = 0) => {
  const i = floor(x), j = floor(y), k = floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hash(i + a, j + b, k + c);
  return 2 * L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w) - 1;
};
const between = (keys, y) => { let i = 0; while (i < keys.length - 2 && y > keys[i + 1][0]) i++; const [[a, p], [b, q]] = [keys[i], keys[i + 1]]; return p + (q - p) * step(a, b, y); };
const color = (c) => new THREE.Color(c), mixed = (a, b, t) => color(a).lerp(color(b), clamp(t));

// ---- the hollow: how wide it is at each height, where its middle lies, and its rough wall. a goes from the right end of the cut round the back to the left one
const WIDE = [[-7.32, 0.02], [-7.25, 0.75], [-6.95, 1.5], [-6.35, 1.98], [-5.75, 1.8], [-5.25, 1.12], [NECK, 0.6], [-4.1, 0.56], [-3.3, 0.6], [-2.72, 0.33], [-2.45, 0.3], [-1.9, 0.56], [-1.1, 0.62], [-0.2, 0.55], [0.35, 0.56], [0.72, 0.8], [1.05, 1.2], [RIMY, 1.6]];
const MID = [[LOW, 0.25], [-6, 0.2], [NECK, 0.1], [-3.6, -0.16], [-2.5, 0.12], [-1.2, 0.1], [0, 0], [2, 0]];
const rough = (a, y) => 0.13 * noise(3 + 1.5 * cos(a), 1.7 * y, 5 + 1.5 * sin(a)) + 0.075 * noise(9 + 3 * cos(a), 4.6 * y, 2 + 3 * sin(a)) + 0.03 * noise(3 + 7 * cos(a), 11 * y, 7 * sin(a));
const hollow = (a, y) => { const r = between(WIDE, y), k = step(0, 0.4, r) * (y > 0.35 ? 1 - 0.72 * step(0.45, 1.2, y) : 1) * (r < 0.45 ? 0.6 : 1); return max(0.02, r + k * rough(a, y) * (0.7 + 0.25 * min(2, r))); };
const wall = (a, y) => V(between(MID, y) + hollow(a, y) * cos(a), y, -hollow(a, y) * sin(a) * (y < NECK ? 1 - 0.1 * step(NECK, -6, y) : 1));
const edge = (side, y) => wall(side > 0 ? 0 : PI, y).x;

// ---- the land: steps of pale sinter that run down from the edge of the basin to the ground
const STEPS = [[0, RIMY], [0.55, 1.16], [1.25, 0.86], [2.05, 0.58], [2.95, 0.32], [3.8, 0.05]];
const ground = (x, z) => 0.05 * noise(0.8 * x + 4, 0.8 * z) + 0.028 * noise(2.7 * x, 2.7 * z + 3) - 0.02;
function land(x, z) {
  const a = atan2(-z, x), rho = hypot(x, z) - hollow(clamp(a, 0, PI), RIMY), low = ground(x, z);
  if (rho <= 0) return { y: RIMY, pool: 0, top: 1 };
  const s = rho * (1 + 0.13 * sin(3 * a + 1) + 0.08 * sin(7 * a + 2)) + 0.1 * noise(1.5 * x, 1.5 * z, 2) + 0.045 * abs(sin(13 * a + rho));
  let k = 0; while (k < STEPS.length - 1 && s > STEPS[k + 1][0]) k++;
  if (k === STEPS.length - 1) return { y: max(low, STEPS[k][1] * (1 - step(0, 0.35, s - STEPS[k][0])) + low * step(0, 0.35, s - STEPS[k][0])), pool: 0, top: 0 };
  const [from, y] = STEPS[k], [to, next] = STEPS[k + 1], u = (s - from) / (to - from); // the tread, a little lip at its edge, then the fall to the next one
  const lip = 0.055 * exp(-(((u - 0.8) / 0.1) ** 2)), dish = -0.035 * sin(PI * clamp(u / 0.75)), fall = step(0.86, 1, u);
  return { y: (y + lip + dish) * (1 - fall) + next * fall + 0.012 * noise(5 * x, 5 * z), pool: sin(PI * clamp((u - 0.06) / 0.72)), top: 1 - k / STEPS.length, u };
}

// ---- the layers under it, from above: the height of the lower edge of each at a place
const bend = (x, z, k) => 0.16 * sin(0.42 * x + 0.9 * k + 0.3 * z) + 0.09 * noise(0.55 * x + 3 * k, 0.55 * z, k) + 0.03 * noise(2.2 * x, 2.2 * z, k + 9);
const LAYERS = [[-0.62, '#e9e3da'], [-1.75, '#dedfe4'], [-2.95, '#cfd4de'], [-4.35, '#dedbdd'], [-5.65, '#c4c9d6'], [-6.75, '#b9b8c6'], [-7.35, '#c96f62'], [LOW, '#e25a42']];
const under = (k, x, z) => (k < 0 ? null : k === LAYERS.length - 1 ? LOW : LAYERS[k][0] + bend(x, z, k) * (k === 0 ? 0.7 : 1) + (k === 0 ? 0.35 * exp(-((x / 3.4) ** 2) - (z / 3.4) ** 2) : 0));
const HOT = 6; // from this layer on it is hot

const as = (id, ...all) => all.map((o) => { o.userData.id = id; return o; });
const stone = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.85, envMapIntensity: 0.5, side: THREE.DoubleSide });
const glowing = (c, k) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.75, envMapIntensity: 0.4, emissive: c, emissiveIntensity: k, side: THREE.DoubleSide });
const tinted = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.5, ...o });
/** A sheet of nu by nv: at(u, v) → place, tint(u, v, place) → colour. */
function sheet(nu, nv, at, mat, { tint, flip = false, hull = null, cast = true, us = (i) => i / nu, vs = (j) => j / nv } = {}) {
  const P = [], K = [], tri = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(us(i), vs(j)); P.push(p.x, p.y, p.z); if (tint) K.push(...tint(us(i), vs(j), p).toArray()); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; tri.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
  return skin(P, tri, mat, { K: tint && K, hull, cast });
}
function skin(P, tri, mat, { K, hull, cast = true } = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (K) g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(tri); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; if (hull) m.add(new THREE.Mesh(g, hull)); return m;
}
/** A flat piece in the plane of the cut. */
function flat(outline, mat, z = 0) { const g = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))); g.translate(0, 0, z); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m; }
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

function rock(model) {
  const add = (id, ...m) => model.add(...as(id, ...m)), ink = [], fine = [];
  // the land on top
  const reach = (a) => min(W / max(1e-6, abs(cos(a))), DEEP / max(1e-6, sin(a))), corner = atan2(DEEP, W);
  const angles = [...span(0, corner, 70), ...span(corner, PI - corner, 130).slice(1), ...span(PI - corner, PI, 70).slice(1)], NA = angles.length - 1;
  const spot = (a, v) => { const r = hollow(a, RIMY), d = r + (reach(a) - r) * v, x = d * cos(a), z = -d * sin(a); return V(x, land(x, z).y, z); };
  const light = color('#eae0d0'), shade = color('#b9a48d'), damp = color('#a3c0dc'), soil = color('#a9a196'), dust = color('#bdb5a9');
  add('rock', sheet(NA, 150, (u, v) => spot(u, v), tinted({ roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.4 }), { flip: true, us: (i) => angles[i], tint: (a, v, p) => {
    const l = land(p.x, p.z), c = light.clone(); if (l.u == null) return v < 0.02 ? c : soil.clone().lerp(dust, 0.5 + 0.5 * noise(1.3 * p.x, 1.3 * p.z));
    c.lerp(damp, 0.95 * l.pool).lerp(shade, step(0.86, 0.93, l.u)); return c.lerp(soil, 0.55 * (1 - l.top) ** 3); } }));
  const lips = []; for (let k = 0; k < STEPS.length - 1; k++) for (const at of [0.87, 0.99]) { let run = []; for (let i = 0; i <= 300; i++) { const a = (PI * i) / 300; let v = 0; const r = hollow(a, RIMY), far = reach(a) - 0.02; const s = (d) => { const l = land(d * cos(a), -d * sin(a)); return l.u == null ? 99 : (1 - l.top) * STEPS.length + l.u; }; for (let d = r + 0.02; d < far; d += 0.02) if (s(d) >= k + at) { v = d; break; } if (v) run.push(V(v * cos(a), land(v * cos(a), -v * sin(a)).y + 0.03, -v * sin(a))); if ((!v || i === 300) && run.length) { if (run.length > 4) (at < 0.9 ? lips : fine).push(...chain(run)); run = []; } } }
  lips.push(...chain(span(0, PI, 160).map((a) => V(0, 0.012, 0).add(wall(a, RIMY)))));
  // the hollow's wall, darker the deeper one looks, and red from the heat at its foot
  const dark = color('#a3a9bb'), deep = color('#838ba0'), pale = color('#d9d6d0'), hot = color('#a5452f'), sinter = color('#f3ece0');
  const heights = [...span(-7.31, NECK, 60), ...span(NECK, RIMY, 130).slice(1)];
  const inside = (y0, y1) => { const ys = heights.filter((y) => y >= y0 - 1e-9 && y <= y1 + 1e-9); return sheet(80, ys.length - 1, (u, v) => wall(u * PI, v), tinted({ side: THREE.DoubleSide }), { vs: (j) => ys[j], tint: (u, y) => {
    const in2 = sin(u * PI), c = pale.clone().lerp(dark, 0.35 + 0.65 * in2).lerp(deep, 0.5 * in2 * (0.5 + 0.5 * noise(4 * u * PI, 3 * y))); c.lerp(hot, 0.85 * step(-5.6, -7.1, y)); return c.lerp(sinter, 0.8 * step(-2.4, -0.6, y) + 0.2 * step(0.15, 0.85, y)); } }); };
  add('tube', inside(NECK, RIMY)); add('room', inside(-7.31, NECK));
  // the cut, layer by layer, on both sides of the hollow
  const paints = LAYERS.map(([, c], k) => (k < HOT ? stone(c) : glowing(c, k === HOT ? 0.12 : 0.42))), top = (x) => (abs(x) < 1.5 ? RIMY : land(x, 0).y);
  for (const side of [-1, 1]) {
    const inner = heights.map((y) => [edge(side, y), y]), meet = (k) => { if (k < 0) return RIMY; const y = inner.find(([x, y]) => y >= under(k, x, 0)); return y ? y[1] : LOW; }; // where a layer's edge meets the hollow
    LAYERS.forEach((_, k) => {
      const y1 = meet(k - 1), y0 = meet(k), x1 = k ? edge(side, y1) : edge(side, RIMY), open = y0 > -7.31, x0 = open ? edge(side, y0) : 0, closed = y1 <= -7.31;
      const upper = span(closed ? 0 : x1, side * W, 150).map((x) => [x, k ? under(k - 1, x, 0) : top(x)]), lower = span(side * W, x0, 150).map((x) => [x, under(k, x, 0)]), rim = closed ? [] : inner.filter(([, y]) => y > y0 && y < y1);
      add(k < HOT ? 'rock' : 'heat', flat([...upper, ...lower, ...rim], paints[k]));
      const run = (p) => chain(p.map(([x, y]) => V(x, y, 0.004))); if (!k) ink.push(...run(upper)); if (k === LAYERS.length - 1) ink.push(...run(lower)); else fine.push(...run(lower));
    });
    ink.push(...chain(inner.map(([x, y]) => V(x, y, 0.004)))); ink.push(...chain([V(side * W, top(side * W), 0), V(side * W, LOW, 0)]));
    // the crust that the hot water has left along its way
    const thick = (y) => (0.13 + 0.045 * noise(2.4 * y, side * 3)) * step(-7.32, -7.0, y) + 0.05 * step(0, 0.8, y) + (side < 0 ? 0.13 * exp(-(((y + 6.35) / 0.4) ** 2)) : 0);
    const crust = (id, y0, y1, c) => { const ys = heights.filter((y) => y >= y0 && y <= y1), at = (y) => { const d = 0.04, n = V(edge(side, y - d) - edge(side, y + d), 2 * d, 0); return [edge(side, y), y, n.x, n.y]; }; const out = ys.map((y) => { const [x] = at(y), slope = clamp((edge(side, y + 0.12) - edge(side, y - 0.12)) / 0.24 * side, -2.5, 2.5), l = hypot(1, slope); return [x + (side * thick(y)) / l, y - (thick(y) * slope) / l]; });
      const P = [], tri = []; ys.forEach((y, i) => { P.push(edge(side, y), y, 0.012, out[i][0], out[i][1], 0.012); if (i) { const a = 2 * i - 2; tri.push(...(side > 0 ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); } }); add(id, skin(P, tri, stone(c), { cast: false })); fine.push(...chain(out.map(([x, y]) => V(x, y, 0.014)))); };
    crust('tube', NECK, 0.7, '#f4ece1'); crust('room', -7.2, NECK, '#f0ddd2');
  }
  // the other sides of the block
  for (const [id, at, n, flip] of [[1, (u) => [W, -DEEP * u], 60], [-1, (u) => [-W, -DEEP * u], 60, true], [0, (u) => [W - 2 * W * u, -DEEP], 90]]) {
    LAYERS.forEach((_, k) => { const y = (u, v) => { const [x, z] = at(u), a = k ? under(k - 1, x, z) : land(x, z).y, b = under(k, x, z); return V(x, b + (a - b) * v, z); }; add(k < HOT ? 'rock' : 'heat', sheet(n, 1, y, paints[k], { flip })); const run = (v) => chain(span(0, 1, n).map((u) => y(u, v))); if (!k) ink.push(...run(1)); if (k === LAYERS.length - 1) ink.push(...run(0)); else fine.push(...run(0)); });
    if (id) ink.push(...chain([V(id * W, land(id * W, -DEEP).y, -DEEP), V(id * W, LOW, -DEEP)]));
  }
  add('heat', skin([-W, LOW, 0, W, LOW, 0, W, LOW, -DEEP, -W, LOW, -DEEP], [0, 2, 1, 0, 3, 2], paints.at(-1)));
  // brighter veins in the hot rock
  const vein = glowing('#ff7a45', 0.75), ribbon = (p, w, mat, z) => { const c = new THREE.CatmullRomCurve3(p.map(([x, y]) => V(x, y, 0)), false, 'centripetal'), n = 26, L = [], R = []; for (let i = 0; i <= n; i++) { const q = c.getPoint(i / n), t = c.getTangent(i / n), h = w(i / n); L.push([q.x - t.y * h, q.y + t.x * h]); R.unshift([q.x + t.y * h, q.y - t.x * h]); } return [flat([...L, ...R], mat, z), [...L, ...R]]; };
  for (const [x, y, l, r] of [[-5.6, -7.75, 1.5, 0.1], [-3.6, -7.92, 1.9, -0.1], [-2.7, -7.55, 1.1, 0.2], [-0.9, -7.85, 1.7, 0.05], [1.6, -7.6, 1.4, -0.2], [2.6, -7.95, 1.8, 0.1], [4.5, -7.65, 1.5, -0.1]]) add('heat', ribbon([[x, y], [x + l * 0.3, y + 0.1 + r / 2], [x + l * 0.65, y - 0.04], [x + l, y + r]], (u) => 0.012 + 0.065 * sin(PI * u), vein, 0.01)[0]);
  // the cracks that rain sinks through: wide at the top, down to the chamber
  const gap = stone('#717a8e');
  const crack = (id, points, w0, w1) => { let was = null; const p = []; for (const q of points) { if (was) for (const k of [0.33, 0.67]) p.push([was[0] + (q[0] - was[0]) * k + 0.12 * (chance() - 0.5), was[1] + (q[1] - was[1]) * k + 0.1 * (chance() - 0.5)]); p.push(q); was = q; }
    const [g, line] = ribbon(p, (u) => w0 + (w1 - w0) * u + 0.012 * sin(17 * u), gap, 0.018); model.add(...as(id, g)); fine.push(...chain(line.map(([x, y]) => V(x, y, 0.022)), true)); return p; };
  const from = (x) => [x, top(x) + 0.01];
  const left = crack('crack1', [from(-5.35), [-5.1, -0.9], [-4.6, -1.7], [-4.45, -2.9], [-3.7, -3.7], [-3.3, -4.75], [-2.4, -5.45], [edge(-1, -5.9), -5.9]], 0.1, 0.06);
  crack('crack3', [[-4.52, -2.2], [-5.2, -3.1], [-5.35, -4.1], [-5.85, -4.7]], 0.05, 0.012); crack('crack3', [[-3.6, -3.9], [-2.6, -4.05], [-1.9, -3.7]], 0.045, 0.01);
  const right = crack('crack2', [from(4.75), [4.85, -0.8], [4.2, -1.8], [4.3, -2.7], [3.55, -3.6], [3.4, -4.6], [2.75, -5.3], [edge(1, -5.95), -5.95]], 0.1, 0.06);
  crack('crack4', [[4.22, -2.0], [5.1, -2.7], [5.3, -3.7]], 0.05, 0.012); crack('rock', [from(3.05), [2.95, -0.5], [2.45, -1.2], [2.5, -2.0]], 0.055, 0.012); crack('rock', [from(-3.0), [-3.05, -0.55], [-2.6, -1.35]], 0.05, 0.012);
  // small marks in the stone: joints and grains
  const free = (x, y) => abs(x - between(MID, y)) > between(WIDE, y) + 0.45, marks = []; seed = 77;
  for (let i = 0; i < 170; i++) { const x = (2 * chance() - 1) * (W - 0.4), y = -0.8 - 5.6 * chance(), l = 0.12 + 0.3 * chance(), up = chance() < 0.3; if (free(x, y)) marks.push(...chain(up ? [V(x, y, 0.004), V(x + 0.06, y - l * 0.7, 0.004)] : [V(x, y, 0.004), V(x + l, y + 0.05 * (chance() - 0.5), 0.004)])); }
  // loose stones on the ground
  seed = 5; const pebble = paint('#b8b0a6', { rough: 0.8, coat: 0 });
  for (let i = 0, n = 0; i < 400 && n < 22; i++) { const x = (2 * chance() - 1) * (W - 0.3), z = -0.35 - (DEEP - 0.6) * chance(); if (hypot(x, z) < 5.55) continue; n++; const r = 0.08 + 0.13 * chance() ** 2, g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const k = 1 + 0.25 * noise(p.getX(q) / r + i, p.getY(q) / r, p.getZ(q) / r); p.setXYZ(q, p.getX(q) * k * 1.25, p.getY(q) * k * 0.75, p.getZ(q) * k); } g.translate(x, land(x, z).y + r * 0.35, z); g.computeVertexNormals(); add('rock', solid(g, pebble, { line: HAIR, crease: 3 })); }
  model.add(...as('rock', lines(lips, stroke(1, '#8b7c6c')), lines(ink, stroke(1.35)), lines(fine, stroke(0.8, '#5a6072', 0.0008)), lines(marks, stroke(0.9, '#8d93a3', 0.0006))));
  return { left, right, ribbon };
}

/** Round clouds as one skin: balls [x, y, z, r] that run into each other, with smaller lumps on them. */
function cloud(balls, h, tint, mat, { lump = 0.13, soft = 0.22, streak = 0, hull = THIN } = {}) {
  const lo = [0, 1, 2].map((k) => min(...balls.map((b) => b[k] - b[3])) - 0.6), hi = [0, 1, 2].map((k) => max(...balls.map((b) => b[k] + b[3])) + 0.6), n = lo.map((v, k) => Math.ceil((hi[k] - v) / h) + 1);
  const F = (x, y, z) => { let sum = 0; for (const [a, b, c, r] of balls) { const d = (hypot(x - a, y - b, z - c) - r) / soft; if (d < 8) sum += exp(-d); } return soft * Math.log(max(sum, 1e-9)) + lump * (1 - 2 * abs(noise(1.7 * x, 1.7 * y, 1.7 * z))) + lump * 0.45 * (1 - 2 * abs(noise(3.9 * x, 3.9 * y, 3.9 * z))) + (streak && streak * (1 - 3 * abs(noise(5.5 * x, 0.55 * y, 5.5 * z)))); };
  // a skin of even cells: one point in each cell that the edge goes through
  const val = new Float32Array(n[0] * n[1] * n[2]), o = (i, j, k) => i + n[0] * (j + n[1] * k); for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[o(i, j, k)] = F(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const P = [], K = [], tri = [], id = new Map();
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const c = [0, 0, 0]; let m = 0; const cross = (a, b, p, q) => { const u = val[a], v = val[b]; if (u > 0 === v > 0) return; const t = u / (u - v); for (let s = 0; s < 3; s++) c[s] += p[s] + (q[s] - p[s]) * t; m++; };
    for (const [d, e, f] of [[0, 1, 2], [1, 0, 2], [2, 0, 1]]) for (const s of [0, 1]) for (const t of [0, 1]) { const p = [0, 0, 0], q = [0, 0, 0]; p[e] = q[e] = s; p[f] = q[f] = t; q[d] = 1; cross(o(i + p[0], j + p[1], k + p[2]), o(i + q[0], j + q[1], k + q[2]), p, q); }
    if (m) { id.set(o(i, j, k), P.length / 3); P.push(lo[0] + (i + c[0] / m) * h, lo[1] + (j + c[1] / m) * h, lo[2] + (k + c[2] / m) * h); }
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const a = val[o(i, j, k)] > 0; for (const [d, e, f] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { const b = val[o(i + d[0], j + d[1], k + d[2])] > 0; if (a === b) continue; const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => id.get(o(i - s * e[0] - t * f[0], j - s * e[1] - t * f[1], k - s * e[2] - t * f[2]))); if (q.some((x) => x == null)) continue; tri.push(...(a ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); } }
  // in the hollows between the lumps it is darker, and lighter on top
  for (let i = 0; i < P.length; i += 3) { const [x, y, z] = P.slice(i, i + 3), e = 0.05, g = V(F(x - e, y, z) - F(x + e, y, z), F(x, y - e, z) - F(x, y + e, z), F(x, y, z - e) - F(x, y, z + e)).normalize(); let open = 0; for (const s of [0.18, 0.4, 0.75]) open += clamp(-F(x + g.x * s, y + g.y * s, z + g.z * s) / s); K.push(...tint(clamp(0.72 * (open / 3) + 0.28 * (0.5 + 0.5 * g.y)), y).toArray()); }
  return skin(P, tri, mat, { K, hull });
}

export function make() {
  const model = new THREE.Group(), { left, right, ribbon } = rock(model);
  const add = (id, ...m) => (model.add(...as(id, ...m)), m[0]);
  // ---- the water. Its front stands a little behind the cut and goes on into the rock at both sides, so that it always reaches the wall.
  const wet = () => tinted({ roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide }), shine = color('#a9ccfb'), cool = color('#5f93ea'), warm = color('#9a8fdd'), rose = color('#e58fa0'), burning = color('#e0626a');
  /** A body of water between two heights: its front, its surface on top, and the line along the surface. half(y) is how wide it goes. */
  const water = (id, y0, y1, half, tint, face, line = true) => {
    const g = new THREE.Group(), n = 30, m = 44, mid = (y) => between(MID, y);
    g.add(sheet(n, m, (u, v) => { const y = y0 + (y1 - y0) * v; return V(mid(y) + (2 * u - 1) * half(y), y, -BACK); }, wet(), { tint: (u, v, p) => tint(p.y, abs(2 * u - 1)), cast: false }));
    const h = half(y1); g.add(sheet(24, 10, (u, v) => V(mid(y1) + (2 * u - 1) * h, y1, -BACK - v * h), wet(), { tint: (u, v) => face.clone().lerp(color('#ffffff'), 0.25 * v), cast: false }));
    if (line) g.add(lines(chain([V(mid(y1) - h, y1, -BACK + 0.004), V(mid(y1) + h, y1, -BACK + 0.004)]), stroke(1.2))); model.add(...as(id, g)); return g;
  };
  const pipe = () => 1.45;
  const high = water('high', NECK, POOL, pipe, (y) => warm.clone().lerp(cool, step(NECK, -2.6, y)).lerp(shine, 0.55 * step(-0.8, POOL, y)), color('#9cc4fa'));
  const low = water('low', -7.3, NECK, () => 2.35, (y) => burning.clone().lerp(rose, step(-7.1, -5.9, y)).lerp(warm, 0.8 * step(-5.6, NECK, y)), color('#f3b3bd'));
  // ---- the bubbles: they grow as they rise, half in front of the water
  const gas = paint('#eef6ff', { rough: 0.22, coat: 0.7 }), bubbles = []; seed = 21;
  for (let i = 0; i < 15; i++) { const b = solid(new THREE.SphereGeometry(1, 20, 14), gas, { line: THIN, crease: 3, cast: false }); add(i ? `bub${1 + (i % 4)}` : 'bub5', b); bubbles.push({ b, x: 2 * chance() - 1, from: -7 + 0.35 * chance(), wait: 0.42 * (i / 15), end: i, r: i ? 0.1 + 0.07 * chance() : 0.17 }); }
  // ---- what runs over the edge: water over the steps, in tongues that go down to the ground
  const flood = (id, thick, tongues, c0, c1) => add(id, sheet(150, 110, (u, v) => { const a = u * PI, r = hollow(a, RIMY) - 0.12, l = 0.75 + 2.5 * tongues(a), d = r + l * v, x = d * cos(a), z = -d * sin(a) - 0.0, side = 0.06 * v; return V(x, (v < 0.02 ? RIMY - 0.02 : land(x, z).y) + thick * (1 - v ** 2) + 0.02 * noise(4 * x, 4 * z) - side - 0.03 * step(0.93, 1, v) * 3, z); }, wet(), { tint: (u, v) => color(c0).lerp(color(c1), 0.5 + 0.5 * noise(26 * u, 7 * v)), cast: false }));
  const fingers = (a) => 0.5 * max(0, sin(5.0 * a + 0.35)) ** 0.7 + 0.42 * max(0, noise(3.1 * a, 2)), spill = flood('spill', 0.12, fingers, '#6fa3f0', '#a7cbfb');
  // the first splash: a low crown of water over the opening, and drops
  const drop = (id, all, mat) => { // drops in one piece: [place, way, pull, size]. All go at the same time.
    const ball = new THREE.IcosahedronGeometry(1, 1), n = ball.attributes.position.count, P = new Float32Array(3 * n * all.length), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const N = new Float32Array(P.length); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.add(new THREE.Mesh(g, HAIR)); const from = ball.attributes.position.array;
    m.userData.set = (s, size) => all.forEach(({ p, v, r, long }, k) => { const d = v.clone().add(V(0, -2 * G, 0)).normalize(); for (let i = 0; i < n; i++) { const q = V(from[3 * i], from[3 * i + 1], from[3 * i + 2]), o = 3 * (n * k + i), along = q.dot(d); N.set([q.x, q.y, q.z], o); q.addScaledVector(d, along * long).multiplyScalar(r * size); P[o] = p.x + v.x * s + q.x; P[o + 1] = p.y + v.y * s - G * s * s + q.y; P[o + 2] = p.z + v.z * s + q.z; } });
    m.userData.set(1, 1); return add(id, m);
  };
  const G = 3.2, clear = paint('#8fbdf4', { rough: 0.2, coat: 0.7 }); seed = 91;
  const splash = drop('drop1', Array.from({ length: 9 }, (_, i) => { const a = PI * ((i + 0.3 + 0.4 * chance()) / 9), k = 1.0 + 0.9 * chance(); return { p: V(0.8 * cos(a), POOL, -0.35 - 0.6 * sin(a)), v: V(k * cos(a), 2.6 + 1.3 * chance(), -0.8 * k * sin(a) + 0.15), r: 0.09 + 0.05 * chance(), long: 0.5 }; }), clear);
  // ---- the new water: it runs down the two long cracks, drop after drop, and leaves them full
  const seep = paint('#4f8cf2', { rough: 0.35 }), bead = paint('#6ea6fa', { rough: 0.2, coat: 0.7 }), seeps = [[left, 'drops1'], [right, 'drops2']].map(([p, id]) => {
    const c = new THREE.CatmullRomCurve3(p.map(([x, y]) => V(x, y, 0)), false, 'centripetal'), n = 16, at = (u) => c.getPointAt(clamp(u));
    const wet = Array.from({ length: n }, (_, i) => { const pts = span(i / n, min(1, (i + 1.12) / n), 5).map((u) => { const q = at(u); return [q.x, q.y]; }); return add(id, ribbon(pts, (u) => 0.078 - 0.03 * ((i + u) / n), seep, 0.03)[0]); });
    const beads = Array.from({ length: 5 }, () => { const g = new THREE.SphereGeometry(0.17, 18, 12); g.scale(1, 1.2, 1); return add(id, solid(g, bead, { line: THIN, crease: 3, cast: false })); });
    return { at, wet, beads, n };
  });
  // ---- the outbreak: a column of water and steam in the tube, and what it throws high above the ground
  const white = color('#ffffff'), grey = color('#bccbe2'), sky = color('#7fb4ee'), foam = tinted({ roughness: 0.6, clearcoat: 0.1, envMapIntensity: 0.55 }), mist = (o) => grey.clone().lerp(white, step(0.1, 0.72, o));
  seed = 31; const upTube = []; for (let i = 0; i < 46; i++) { const y = -4.9 + (5.7 * i) / 45, w = between(WIDE, y); upTube.push([between(MID, y) + (2 * chance() - 1) * 0.55 * w, y, -0.42 - 0.1 * chance(), max(0.2, w * (0.42 + 0.25 * chance()))]); }
  const fill = water('rise', NECK, 0.95, pipe, (y, x) => sky.clone().lerp(color('#b9dafb'), 0.5 + 0.5 * noise(3 * y, 4 * x)), color('#cfe4fb'), false), froth = add('rise', cloud(upTube, 0.085, (o) => sky.clone().lerp(white, step(0.05, 0.6, o)), foam, { lump: 0.05, soft: 0.07, hull: THIN }));
  seed = 53; const burst = []; for (let i = 0; i < 26; i++) { const x = 2 * chance() - 1; burst.push([0.2 + 1.35 * x, -5.95 + 0.75 * chance() * (1 - 0.6 * abs(x)) + 0.12, -0.55 - 0.2 * chance(), 0.24 + 0.2 * chance()]); } for (const y of [-5.2, -4.95, -4.7]) burst.push([0.12, y, -0.45, 0.36]);
  const boil = add('rise', cloud(burst, 0.09, (o) => color('#e7b9c6').lerp(white, step(0.05, 0.6, o)), foam, { lump: 0.07, soft: 0.09, hull: THIN }));
  seed = 41; const jets = []; for (let i = 0; i < 30; i++) { const a = 2.4 * i, far = sqrt((i + 0.4) / 30), H = 7.3 * (1 - 0.42 * far ** 1.6 + 0.34 * (chance() - 0.5)), out = 1.15 * far; for (let k = 0; k <= 26; k++) { const s = k / 26, w = out * s ** 2.1; jets.push([(0.2 * far + w) * cos(a) + 0.12 * s + 0.05 * (chance() - 0.5), H * (s - 0.12 * far * s ** 6), (0.2 * far + 0.65 * w) * sin(a), (0.24 - 0.19 * s ** 1.1) * (0.8 + 0.45 * chance())]); } }
  const column = add('jet', cloud(jets, 0.075, (o, y) => cool.clone().lerp(shine, step(0, 0.35, o)).lerp(white, step(0.3, 0.85, o) * (0.35 + 0.55 * step(1, 6.5, y))), foam, { lump: 0.03, soft: 0.04, streak: 0.05, hull: THIN })); column.position.set(0, 0.35, -0.75);
  const puffs = [ // steam: each heap [balls], where it grows from
    [[0.4, 2.1, -1.4, 0.65], [0.75, 3.0, -1.5, 0.85], [-0.35, 3.5, -1.5, 0.75], [-0.75, 4.5, -1.6, 0.8], [0.1, 4.6, -1.6, 0.9]], [[1.35, 4.0, -1.6, 0.95], [1.95, 4.95, -1.7, 1.1], [1.0, 5.2, -1.6, 0.95], [2.85, 5.6, -1.8, 1.0]],
    [[2.2, 6.4, -1.7, 1.0], [3.45, 6.6, -1.8, 0.9], [0.95, 6.5, -1.7, 0.9], [-0.35, 5.9, -1.7, 0.85], [4.35, 7.05, -1.8, 0.55]],
  ].map((b) => add('jet', cloud(b.flatMap(([x, y, z, r]) => [[x, y, z, r * 0.86], ...Array.from({ length: 9 }, () => { const a = 2 * PI * chance(), c = 1.7 * chance() - 0.6; return [x + r * 0.62 * cos(a), y + r * 0.6 * c, z + r * 0.55 * sin(a), r * (0.34 + 0.2 * chance())]; })]), 0.13, mist, foam, { lump: 0.05, soft: 0.1, hull: THIN })));
  seed = 63; const spray = drop('jet', Array.from({ length: 46 }, () => { const a = 2 * PI * chance(), k = 0.7 + 1.7 * chance() ** 0.8, up = 5.4 + 3.6 * chance(); return { p: V(0, 1.1, -0.75), v: V(k * cos(a), up, 0.45 * k * sin(a)), r: 0.04 + 0.06 * chance(), long: 1.3 }; }), clear);

  const LESS = NECK + 0.85 * (POOL - NECK), THIRD = -7.3 + 0.35 * (NECK + 7.3); // the cooler water after the bubbles, the hot water after the outbreak
  const shoot = (t) => step(1.18, 1.95, t) * (1 - step(2, 2.24, t));
  /** Where a bubble is, how large, and whether it is there. */
  const bubble = (i, t) => { const { x, from, wait, r } = bubbles[i], s = clamp((t - 0.06 - wait) / 0.62), stop = -6.6 + 6.0 * (1 - i / 15) ** 0.9, y = from + (stop - from) * step(0, 1, s), size = r * (0.55 + 0.95 * clamp((y + 7) / 5.5)) * step(0, 0.12, s); return { x: between(MID, y) + x * max(0, between(WIDE, y) - size - 0.12) * 0.85, y, size, on: t > 0.05 && t < 1.3 && s > 0 }; };
  const spilt = (() => { const a = 0.244, d = hollow(a, RIMY) - 0.12 + 0.5 * (0.75 + 2.5 * fingers(a)), x = d * cos(a), z = -d * sin(a); return V(x, land(x, z).y + 0.12, z); })(), slit = seeps[0].at(0.3).setZ(0.05);
  /** Between two heights y0 and y1 as built and y1 as built, a thing now goes from a to b. */
  const stretch = (o, y0, y1, a, b) => { const s = max(1e-3, (b - a) / (y1 - y0)); o.scale.y = s; o.position.y = a - y0 * s; };
  return {
    model, steps: 3, floor: LOW, view: { yaw: 0.24, pitch: 0.38, dist: 40.5, look: V(0, -0.2, -1.6), reach: 8.4 },
    lit: { jet: 0.12, high: 0.12, low: 0.12, rise: 0.12, drops1: 0.1, drops2: 0.1 }, times: [1700, 2200, 3600],
    simplified: 'Real tubes are crooked and can be more than 20 m deep. Real cracks are much thinner and hold water too. The chamber can also lie to the side. The jet and the tube are not to one scale. Red and pink only show heat. Steam is really clear, and the white is tiny drops of water.',
    pose(t) {
      const out = step(0.45, 0.85, t) * (1 - step(2.1, 2.5, t)), go = step(1.05, 1.4, t), over = step(2, 2.3, t), first = t < 0.9; // what shows later stands whole at first, for so it is baked
      // the cooler water: up to the brim, a little lower, all of it thrown out, and in the end full again
      const level = t > 2 ? NECK + 0.02 + (POOL - NECK - 0.02) * step(2.68, 2.98, t) : POOL + 0.22 * step(0.2, 0.45, t) + (LESS - POOL - 0.22) * step(0.55, 0.95, t), bottom = t > 2 ? NECK : NECK + (0.2 - NECK) * go;
      stretch(high, NECK, POOL, bottom, max(t > 2 ? level : level + (1.0 - level) * go, bottom + 0.02)); high.visible = t < 1.4 || t > 2.7;
      stretch(low, -7.3, NECK, -7.3, NECK + (THIRD - NECK) * step(1.05, 1.7, t) * (1 - step(2.42, 2.75, t)));
      bubbles.forEach(({ b }, i) => { const { x, y, size, on } = bubble(i, t); b.position.set(x, y, -BACK + 0.02); b.scale.setScalar(t < 0.01 ? bubbles[i].r : max(1e-3, size)); b.visible = on; });
      spill.position.y = -0.34 * (1 - out); spill.visible = t > 0.4 && t < 2.5;
      splash.visible = t > 0.45 && t < 1.32; splash.userData.set(t < 0.4 ? 0.5 : clamp((t - 0.45) / 0.55) * 0.5 + clamp(t - 1, 0, 0.35) * 1.6, 1);
      // the outbreak, and how it dies down
      const up = first ? 1 : go * (1 - over); fill.visible = froth.visible = t > 1.08 && t < 2.3; stretch(fill, NECK, 0.95, NECK - 0.3, NECK + (0.95 - NECK) * up); stretch(froth, NECK, 0.9, NECK, NECK + 0.05 + (0.85 - NECK) * up);
      boil.visible = t > 1.06 && t < 2.4; const b = first ? 1 : max(0.05, step(1.04, 1.55, t) * (1 - step(2.1, 2.4, t))); stretch(boil, THIRD, NECK, NECK + (THIRD - NECK) * b, NECK);
      const h = first ? 1 : max(0.03, shoot(t)), wide = first ? 1 : 0.55 + 0.45 * step(1.3, 2, t) * (1 - over); column.visible = t > 1.17 && t < 2.24; column.scale.set(wide, h, wide);
      puffs.forEach((p, i) => { const s = first ? 1 : max(0.04, step(1.28 + 0.06 * i, 2, t) * (1 - step(2.02 + 0.04 * i, 2.36 + 0.04 * i, t))), off = step(2, 2.4, t); p.visible = t > 1.3 + 0.06 * i && t < 2.32 + 0.04 * i; p.scale.setScalar(s); p.position.set(3.4 * off, 0.8 * (1 - s) + 5.6 * off * (1 - s), -0.9 * (1 - s)); }); // the last steam drifts off
      spray.visible = t > 1.52 && t < 2.16; spray.userData.set(first ? 1.6 : 0.25 + 1.35 * clamp((t - 1.35) / 0.65) + 1.6 * clamp(t - 2, 0, 0.2), 1);
      // new water in the cracks: the first drop comes down to the chamber before that begins to fill
      for (const { at, wet, beads, n } of seeps) { wet.forEach((w, i) => (w.visible = t > 2.12 + (0.36 * (i + 0.5)) / n)); beads.forEach((d, i) => { const from = 2.1 + 0.11 * i, q = at(min(0.96 - 0.19 * i, max(0, t - from) / 0.36)); d.position.set(q.x, q.y, 0.04); d.visible = t > from + 0.02; }); }
    },
    names(t) {
      return [
        { id: 'jet', at: V(0.42, 4.7, -0.5), dx: -190, dy: -30, near: 21 },
        { id: 'tube', at: V(edge(-1, -3.4) - 0.05, -3.4, 0.02), dx: -210, dy: 6, near: 11 },
        { id: 'low', at: V(-0.5, -6.85, -BACK), dx: -190, dy: 14, near: 13 },
        { id: 'high', at: V(between(MID, -1.3), -1.3, -BACK), dx: 235, dy: -62, near: 12 },
        { id: 'rock', at: V(3.5, -3.0, 0), spots: [V(W, -3, -2.5)], dx: 150, dy: 0, near: 20 },
        { id: 'heat', at: V(3.1, -7.15, 0.01), spots: [V(W, -7.8, -2.5)], dx: 160, dy: -30, near: 16 },
      ];
    },
    small: {
      room: { at: V(edge(-1, -6.3) - 0.12, -6.3, 0.02), room: 0.3 },
      crack1: { at: slit, room: 0.3, beside: [-150, -26], whole: [[0, 0.3], [2.2, 3]], wide: [[2.4, 3]] },
      bub5: { at: (t) => { const { x, y } = bubble(0, clamp(t, 0.1, 1.3)); return V(x, y, 0.05); }, room: 0.25, beside: [-190, -34], whole: [[0.5, 1.2]], wide: [[0.8, 1.2]] },
      spill: { at: spilt, room: 0.4, beside: [150, -74], whole: [[0.7, 1.3]], wide: [[0.8, 1.2]] },
    },
  };
}
