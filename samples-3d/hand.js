// "Your right hand shows the way": a right arm in front of two magnets, its hand under the wire, then over it; last, what a dot and a cross mean.
// The hand is ONE skin: rounded bones and pads melted together in a field of distances, turned into a mesh once at the start.
// Its own axes: fingers along +x, the palm looks along +y, the thumb along +z. thumb × fingers = palm, which is a RIGHT hand.
import { THREE, C, INK, V, LINE as KIT_LINE, FINE as KIT_FINE, mats, paint, metal,  solid as kitSolid, box as kitBox, rod as kitRod, print, arrow as kitArrow, along } from './kit.js';
const { PI, min, max, abs, sqrt, sin, cos, hypot } = Math, D = PI / 180;
const SKIN = '#efbd99', ROSE = '#e39a80', FOLD = '#b8755a', NAIL = '#fbdccb', LINEN = '#fdfcf8', COAT = '#3d4a6b';

// The kit's ink line lies half a unit behind its part, so a magnet's foot swallows it. Here parts stand close: the line stays near its part.
const nearer = (m, back) => { const n = m.clone(); n.vertexShader = m.vertexShader.replace('0.0006', back.toFixed(6)); n.uniforms.size.value = new THREE.Vector2(1, 1); mats.push(n); return n; };
const LINE = nearer(KIT_LINE, 0.00006), FINE = nearer(KIT_FINE, 0.00004), ROUND = nearer(KIT_LINE, 0.00016);
const solid = (g, m, o) => kitSolid(g, m, { line: LINE, ...o }), box = (w, h, d, m, r, o) => kitBox(w, h, d, m, r, { line: LINE, ...o }), rod = (r, l, m, o, b) => kitRod(r, l, m, { line: LINE, ...o }, b), arrow = (a, b, m, o) => kitArrow(a, b, m, { line: LINE, ...o });

// ---------- the bones ----------
const dir = (up, side) => [cos(up) * cos(side), sin(up), cos(up) * sin(side)];
const step = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
const unit = (a) => { const l = hypot(...a); return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// knuckle, three bones, how far each bends toward the palm, how far the finger leans toward the thumb, how thick
const WRIST = 10 * D; // how far the hand is bent back at the wrist
const FINGERS = [
  { at: [1.4, 0.0, 0.445], bones: [0.72, 0.43, 0.28], bend: [1.5, 3.5, 3], lean: 3.6, r: [0.172, 0.15, 0.135, 0.112] },
  { at: [1.47, -0.03, 0.13], bones: [0.79, 0.49, 0.3], bend: [1.5, 3, 3], lean: 0.9, r: [0.176, 0.154, 0.138, 0.115] },
  { at: [1.4, -0.02, -0.18], bones: [0.74, 0.46, 0.3], bend: [2, 3.5, 3], lean: -1.9, r: [0.17, 0.147, 0.132, 0.111] },
  { at: [1.26, 0.02, -0.465], bones: [0.57, 0.34, 0.26], bend: [2.5, 4, 3.5], lean: -5.2, r: [0.154, 0.131, 0.118, 0.099] },
].map((f) => { let up = 0; const j = [f.at], d = f.bones.map((l, i) => { up += f.bend[i] * D; const v = dir(up, f.lean * D); j.push(step(j[i], v, l)); return v; }); return { ...f, j, d, back: d.map((v) => unit(cross(v, [-sin(f.lean * D), 0, cos(f.lean * D)]).map((x) => x))) }; });
const THUMB = (() => { const d = [unit([0.56, 0.1, 0.82]), unit([0.24, 0.05, 0.97]), unit([0.0, -0.02, 1])], l = [0.72, 0.5, 0.36], j = [[0.24, 0.05, 0.3]]; d.forEach((v, i) => j.push(step(j[i], v, l[i]))); const out = unit([-0.55, -0.83, 0]); return { j, d, r: [0.24, 0.185, 0.166, 0.138], back: d.map((v) => unit(cross(cross(v, out), v))) }; })();

// ---------- the field: how far a point is from the skin ----------
const melt = (a, b, k) => { const h = k - abs(a - b); return (a < b ? a : b) - (h > 0 ? (h * h) / (4 * k) : 0); };
// a bone: a rounded stick, r1 thick at a and r2 at b
function bone(a, b, r1, r2) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2, [ax, ay, az] = a;
  return (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az, h = px * bx + py * by + pz * bz, q = h - l2, ux = px * l2 - bx * h, uy = py * l2 - by * h, uz = pz * l2 - bz * h, x2 = ux * ux + uy * uy + uz * uz, y2 = h * h * l2, z2 = q * q * l2, k = Math.sign(rr) * rr * rr * x2; if (Math.sign(q) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2; if (Math.sign(h) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1; return (sqrt(x2 * a2 * il2) + h * rr) * il2 - r1; };
}
// a pad: an egg with half-lengths s, turned round the palm's axis
function pad([cx, cy, cz], [sx, sy, sz], turn = 0) { const c = cos(turn), s = sin(turn); return (x, y, z) => { const px = x - cx, py = y - cy, pz = z - cz, u = c * px + s * pz, w = -s * px + c * pz, k0 = hypot3(u / sx, py / sy, w / sz), k1 = hypot3(u / (sx * sx), py / (sy * sy), w / (sz * sz)); return k1 < 1e-9 ? -min(sx, sy, sz) : (k0 * (k0 - 1)) / k1; }; }
const hypot3 = (a, b, c) => sqrt(a * a + b * b + c * c);
const mid = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u), off = (p, n, l) => step(p, n, l);
function finger(j, r, back) { // three bones, a soft pad under each, a knuckle over each joint
  const k = r[1] / 0.154, parts = [bone(j[0], j[1], r[0], r[1]), bone(j[1], j[2], r[1] * 0.97, r[2]), bone(j[2], j[3], r[2] * 0.98, r[3])];
  const soft = [[mid(j[0], j[1], 0.66), 0.125 * k, back[0], -0.044 * k], [mid(j[1], j[2], 0.5), 0.118 * k, back[1], -0.038 * k], [mid(j[2], j[3], 0.72), 0.106 * k, back[2], -0.026 * k], [j[1], 0.118 * k, back[1], 0.044 * k], [j[2], 0.1 * k, back[2], 0.038 * k]].map(([p, q, n, o]) => [...off(p, n, o), q]);
  let cx = 0, cy = 0, cz = 0; for (const p of j) { cx += p[0] / 4; cy += p[1] / 4; cz += p[2] / 4; } const R = max(...j.map((p) => hypot(p[0] - cx, p[1] - cy, p[2] - cz))) + 0.22;
  return { far: (x, y, z) => hypot3(x - cx, y - cy, z - cz) - R, at: (x, y, z) => { let d = melt(melt(parts[0](x, y, z), parts[1](x, y, z), 0.05), parts[2](x, y, z), 0.05); for (const s of soft) d = melt(d, hypot3(x - s[0], y - s[1], z - s[2]) - s[3], 0.07); return d; } };
}
const fingers = FINGERS.map((f) => finger(f.j, f.r, f.back));
const palmParts = [
  [bone([0.2, 0, 0.16], FINGERS[0].at, 0.2, 0.178), 0], [bone([0.18, -0.03, 0.05], FINGERS[1].at, 0.21, 0.182), 0.12], [bone([0.18, -0.02, -0.08], FINGERS[2].at, 0.21, 0.176), 0.12], [bone([0.2, 0.0, -0.2], FINGERS[3].at, 0.2, 0.162), 0.12],
  [bone([-0.9, -0.17, 0.15], [0.18, -0.01, 0.13], 0.265, 0.225), 0.22], [bone([-0.9, -0.17, -0.14], [0.18, -0.01, -0.13], 0.26, 0.225), 0.22], // the wrist, bent back a little
  [pad([0.56, 0.11, -0.4], [0.52, 0.17, 0.2], 0.06), 0.16], // the ball under the little finger
  [pad([1.3, 0.09, -0.02], [0.2, 0.1, 0.53], 0.12), 0.14], // the pads the fingers grow from
  ...FINGERS.map((f) => [pad([f.at[0] - 0.02, f.at[1] - 0.085, f.at[2]], [0.15, 0.12, 0.115], 0), 0.09]), // the knuckles
];
const thumbParts = [[bone(THUMB.j[0], THUMB.j[1], THUMB.r[0], THUMB.r[1]), 0], [pad([0.56, 0.12, 0.42], [0.5, 0.2, 0.25], 0.62), 0.16], [bone(THUMB.j[1], THUMB.j[2], THUMB.r[1], THUMB.r[2]), 0.07], [bone(THUMB.j[2], THUMB.j[3], THUMB.r[2], THUMB.r[3]), 0.05], [pad(off(mid(THUMB.j[2], THUMB.j[3], 0.55), THUMB.back[2], -0.03), [0.145, 0.13, 0.25], 0), 0.07]];
function field(x, y, z) {
  let d = 9; for (const [f, k] of palmParts) { const e = f(x, y, z); d = k ? melt(d, e, k) : min(d, e); }
  let t = 9; for (const [f, k] of thumbParts) { const e = f(x, y, z); t = k ? melt(t, e, k) : min(t, e); }
  d = melt(d, t, 0.2);
  let g = 9; for (const f of fingers) if (f.far(x, y, z) < min(g, d) + 0.16) g = melt(g, f.at(x, y, z), 0.025);
  return melt(d, g, 0.13);
}
const slope = (x, y, z, e = 0.004) => { const a = field(x + e, y - e, z - e), b = field(x - e, y - e, z + e), c = field(x - e, y + e, z - e), d = field(x + e, y + e, z + e), gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d, l = hypot3(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l]; };

// ---------- the skin: one point in each small cube the surface passes through, drawn onto the surface, joined to its neighbours ----------
function skin(cells = 150) {
  const lo = [-0.62, -0.42, -0.86], hi = [3.24, 0.56, 2.04], h = (hi[0] - lo[0]) / cells, n = lo.map((l, i) => Math.ceil((hi[i] - l) / h) + 1), [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k), F = new Float32Array(nx * ny * nz), B = 4;
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) { // blocks far from the skin are filled in one go
    const c = field(lo[0] + (i0 + 1.5) * h, lo[1] + (j0 + 1.5) * h, lo[2] + (k0 + 1.5) * h), far = abs(c) > h * 5;
    for (let k = k0; k < min(nz, k0 + B); k++) for (let j = j0; j < min(ny, j0 + B); j++) for (let i = i0; i < min(nx, i0 + B); i++) F[at(i, j, k)] = far ? c : field(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const pos = [], nor = [], col = [], idx = [], id = new Int32Array(nx * ny * nz).fill(-1), corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2]), edges = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b]);
  const base = new THREE.Color(SKIN), rose = new THREE.Color(ROSE), fold = new THREE.Color(FOLD), c = new THREE.Color(), v = new Float32Array(8), warm = [...FINGERS.map((f) => [f.j[3], 0.2]), [THUMB.j[3], 0.24], ...FINGERS.map((f) => [off(f.j[1], f.back[1], 0.14), 0.14]), [[0.55, 0.3, 0.45], 0.34], [[0.55, 0.28, -0.42], 0.3], ...FINGERS.map((f) => [off(f.at, [0, 1, 0], 0.18), 0.17])];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0; for (let q = 0; q < 8; q++) { const o = corners[q]; v[q] = F[at(i + o[0], j + o[1], k + o[2])]; if (v[q] < 0) inside++; } if (!inside || inside === 8) continue;
    let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of edges) if (v[a] < 0 !== v[b] < 0) { const u = v[a] / (v[a] - v[b]), p = corners[a], q = corners[b]; x += p[0] + (q[0] - p[0]) * u; y += p[1] + (q[1] - p[1]) * u; z += p[2] + (q[2] - p[2]) * u; m++; }
    x = lo[0] + (i + x / m) * h; y = lo[1] + (j + y / m) * h; z = lo[2] + (k + z / m) * h; let g = slope(x, y, z); const d = field(x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; g = slope(x, y, z);
    id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(...g);
    const open = max(0, min(1, field(x + g[0] * 0.12, y + g[1] * 0.12, z + g[2] * 0.12) / 0.12)); let w = 0; for (const [p, r] of warm) { const q = hypot3(x - p[0], y - p[1], z - p[2]) / r; if (q < 1) w = max(w, (1 - q * q) * (1 - q * q)); } // a little rosier on tips and pads, darker in the folds
    c.copy(base).lerp(rose, w * 0.42).lerp(fold, (1 - open) * 0.55); col.push(c.r, c.g, c.b);
  }
  const quad = (a, b, c2, d, flip) => (flip ? idx.push(a, c2, b, b, c2, d) : idx.push(a, b, c2, b, d, c2));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[at(i, j, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k - 1)], id[at(i, j, k)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[at(i, j, k)], !s); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); return geo;
}

// ---------- what is drawn on the skin ----------
// from a point inside, straight out to the skin
const out = (p, d) => { let t = 0; for (let i = 0; i < 60; i++) { const f = field(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t); if (abs(f) < 1e-4) break; t -= f * 0.8; } return [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]; };
const smooth = (pts, n) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal').getPoints(n).map((p) => [p.x, p.y, p.z]);
// a line on the skin that swells in its middle and thins out at its ends
function stroke(points, r, { closed = false, lift = 0.25 } = {}) {
  const n = points.length, pos = [], idx = [], S = 7; points.forEach((p, i) => { const a = points[closed ? (i + n - 1) % n : max(0, i - 1)], b = points[closed ? (i + 1) % n : min(n - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), g = slope(...p), s = unit(cross(t, g)), w = closed ? r : r * max(0.12, sin((i / (n - 1)) * PI) ** 0.6); for (let q = 0; q < S; q++) { const u = (q / S) * 2 * PI, x = cos(u) * w, y = sin(u) * w * 0.7 + w * lift; pos.push(p[0] + s[0] * x + g[0] * y, p[1] + s[1] * x + g[1] * y, p[2] + s[2] * x + g[2] * y); } });
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let q = 0; q < S; q++) { const a = i * S + q, b = i * S + ((q + 1) % S), c = ((i + 1) % n) * S + q, d = ((i + 1) % n) * S + ((q + 1) % S); idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const flat = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false });
function drawnOn(group) {
  const fold = flat('#bd7a5e'), edge = flat('#a4664e'), plate = new THREE.MeshPhysicalMaterial({ color: NAIL, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.6 }), add = (pts, r, m, o) => group.add(new THREE.Mesh(stroke(pts, r, o), m));
  // the lines of the palm: round the ball of the thumb, across the middle, under the fingers
  for (const [pts, r] of [[[[1.1, 0.5], [0.98, 0.3], [0.8, 0.12], [0.56, 0.03], [0.32, 0.04], [0.14, 0.1]], 0.0115], [[[1.11, 0.5], [1.04, 0.24], [0.94, 0.0], [0.82, -0.22], [0.7, -0.38]], 0.01], [[[1.02, -0.52], [1.05, -0.38], [1.12, -0.18], [1.22, 0.02], [1.37, 0.2]], 0.0105]]) add(smooth(pts.map(([x, z]) => [x, 0, z]), 60).filter((p) => field(...p) < -0.05).map((p) => out(p, [0, 1, 0])), r, fold);
  // round a finger, a part of the way: u along the bone, a from–to in degrees from the back of the finger
  const round = (o, d, back, from, to, n = 14, bow = 0) => { const s = cross(d, back), p = []; for (let i = 0; i <= n; i++) { const a = (from + ((to - from) * i) / n) * D, c = bow * (1 - (2 * i / n - 1) ** 2); p.push(out(step(o, d, c), [0, 1, 2].map((q) => back[q] * cos(a) + s[q] * sin(a)))); } return p; };
  for (const f of [...FINGERS, THUMB]) {
    const thumb = f === THUMB, k = f.r[1] / 0.154;
    for (const i of thumb ? [2] : [1, 2]) { const o = f.j[i], d = f.d[i], b = f.back[i]; add(round(o, d, b, 122, 238, 14), 0.0095, fold); for (const [s, a] of i === 1 || thumb ? [[-0.035, 34], [0.012, 42], [0.056, 32]] : [[0, 32]]) add(round(step(o, d, s * k), d, b, -a, a, 12, s < 0 ? -0.012 : 0.012), 0.0068, fold); }
    if (!thumb) add(round(mid(f.j[0], f.j[1], 0.52), f.d[0], f.back[0], 128, 232, 14), 0.0095, fold);
    // the nail: a small shield that follows the finger's round back
    const d = f.d[2], b = f.back[2], s = cross(d, b), tip = f.j[3], half = thumb ? 56 : 52, L = (thumb ? 0.13 : 0.104) * k, mid0 = step(tip, d, (thumb ? -0.045 : -0.03) * k), rim = [], pos = [], idx = [], R = 8, S = 40;
    const spot = (q, a, lift) => { const e = 0.62, x = Math.sign(cos(a)) * abs(cos(a)) ** e * q, w = Math.sign(sin(a)) * abs(sin(a)) ** e * q * half * D * (x > 0 ? 1 : 1 - 0.08 * x * x), n = [0, 1, 2].map((i) => b[i] * cos(w) + s[i] * sin(w)), p = out(step(mid0, d, x * L), n); return step(p, n, lift); };
    for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) { const q = i / R; pos.push(...spot(q, (j / S) * 2 * PI, 0.016 * k * (1 - q ** 5) + 0.002)); if (i < R) { const a = i * S + j, c = i * S + ((j + 1) % S); idx.push(a, a + S, c, c, a + S, c + S); } }
    for (let j = 0; j < 56; j++) rim.push(spot(1, (j / 56) * 2 * PI, 0.002)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); plate.side = THREE.DoubleSide; const m = new THREE.Mesh(g, plate); m.receiveShadow = true; group.add(m); add(rim, 0.0065, edge, { closed: true });
  }
}
// a part that thins out to nothing: x (or y, z) of its own shape from `gone` to `full`
function fade(m, axis, gone, full) {
  const G = gone.toFixed(3), F = full.toFixed(3), put = (sh, last) => { sh.vertexShader = sh.vertexShader.replace('void main() {', `varying float vF;\nvoid main() {\nvF = position.${axis};`).replace('void main(){', `varying float vF;\nvoid main(){ vF = position.${axis};`); sh.fragmentShader = sh.fragmentShader.replace(/void main\(\) ?\{/, `varying float vF;\n$&`).replace(/\}\s*$/, `${last}\n}`); };
  const body = m.material.clone(); body.transparent = true; body.onBeforeCompile = (sh) => put(sh, `gl_FragColor.a *= smoothstep(${G}, ${F}, vF);`); body.customProgramCacheKey = () => `fade ${axis} ${G} ${F}`; m.material = body; m.renderOrder = 2;
  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); shade.onBeforeCompile = (sh) => put(sh, `if (smoothstep(${G}, ${F}, vF) < fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23))) * 43758.5)) discard;`); shade.customProgramCacheKey = () => `fade-shade ${axis} ${G} ${F}`; m.customDepthMaterial = shade;
  for (const l of m.children) { const n = l.material.clone(); n.transparent = true; put(n, `gl_FragColor.a *= smoothstep(${G}, ${F}, vF);`); n.uniforms.size.value = new THREE.Vector2(1, 1); mats.push(n); l.material = n; l.renderOrder = 3; }
  return m;
}
// the arm: a white shirt cuff, and a sleeve that runs on to the elbow and fades out there
function sleeve(hand) {
  const group = new THREE.Group(); group.position.set(-0.1, -0.03, 0); group.rotation.z = WRIST; hand.add(group); const over = (m) => ((m.position.x += 0.1), m);
  const shape = (pts, wide, high, mat, { soft = 0, ...o } = {}) => { const g = new THREE.LatheGeometry([...pts].reverse().map(([x, r]) => new THREE.Vector2(r, x)), 72); g.applyMatrix4(new THREE.Matrix4().makeRotationZ(-PI / 2)); g.scale(1, high, wide); if (soft) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, z), u = max(0, min(1, (-0.62 - x) / 0.5)), f = 1 + soft * u * (sin(2 * a + 5.2 * x) + 0.8 * sin(3 * a - 7.1 * x + 1) + 0.6 * sin(a + 10.5 * x + 2)); p.setY(i, y * f); p.setZ(i, z * f); } } const m = solid(g, mat, { crease: 0.7, ...o }); group.add(over(m)); return m; };
  const linen = paint(LINEN, { rough: 0.8, coat: 0 }), coat = paint(COAT, { rough: 0.85, coat: 0 }), long = []; for (let i = 0; i <= 40; i++) { const u = i / 40; long.push([-0.62 - 3.5 * u, 1.15 + 0.14 * u ** 0.7]); }
  shape([[-0.75, 0.9], [-0.31, 0.93], [-0.27, 0.955], [-0.25, 1.0], [-0.27, 1.045], [-0.31, 1.06], [-0.75, 1.08]], 0.5, 0.4, linen);
  fade(shape([[-0.95, 0.96], [-0.56, 0.98], [-0.52, 1.0], [-0.495, 1.06], [-0.52, 1.13], [-0.56, 1.15], ...long], 0.52, 0.42, coat, { soft: 0.013 }), 'x', -3.7, -2.1);
  shape([[-0.66, 1.155], [-0.655, 1.175], [-0.64, 1.175], [-0.635, 1.15]], 0.52, 0.42, paint('#5d6b91', { rough: 0.9, coat: 0 }), { line: null, cast: false });
  const dark = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: '#2e3957', side: THREE.DoubleSide, toneMapped: false })); dark.scale.set(0.58, 0.47, 1); dark.rotation.y = PI / 2; dark.position.x = -1.5; group.add(dark); // looking along the arm one sees the dark of the sleeve, not the inside of the hand
  const horn = metal(C.brass); for (const x of [-0.76, -0.92]) { const a = 52 * D, b = rod(0.042, 0.035, horn, { line: FINE }, 0.012), n = unit([0, -cos(a) / 0.42, -sin(a) / 0.52]); b.position.set(x + 0.1, -1.165 * 0.42 * cos(a), -1.165 * 0.52 * sin(a)); b.quaternion.setFromUnitVectors(V(0, 1, 0), V(...n)); group.add(b); }
}
export function rightHand() {
  const g = new THREE.Group(), t0 = performance.now(), geo = skin(), m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.5 })); m.castShadow = m.receiveShadow = true; m.add(new THREE.Mesh(geo, ROUND)); g.add(m); drawnOn(g); sleeve(g); g.userData.ms = Math.round(performance.now() - t0); g.userData.points = geo.attributes.position.count; return g;
}


// an arrow that flies along +z. From the front: a white round with a dark tip in its middle, a dot. From behind: four dark feathers, a cross
const HEAD = 0.34;
function dart(len = 1.9) {
  const g = new THREE.Group(), turn = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), white = paint('#ffffff', { rough: 0.45, coat: 0.2 }), dark = paint(C.navy, { rough: 0.5 }), z = len / 2, on = (m, at = 0) => { m.rotation.x = PI / 2; m.position.z = at; g.add(m); return m; };
  on(rod(0.05, len - 0.4, white, { line: FINE }, 0.02), -0.1); on(solid(turn([[1e-4, -0.62], [HEAD - 0.03, -0.62], [HEAD, -0.59], [0.07, -0.1], [1e-4, -0.1]]), white, { crease: 0.5 }), z); on(solid(turn([[1e-4, -0.13], [0.088, -0.13], [0.085, -0.1], [0.012, 0], [1e-4, 0]]), paint(INK, { rough: 0.4 }), { crease: 0.5, line: null }), z);
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.13, -0.09); s.quadraticCurveTo(0.225, -0.16, 0.235, -0.28); s.lineTo(0.235, -0.66); s.lineTo(0, -0.56); s.closePath(); const v = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1, curveSegments: 10 }); v.translate(0.02, 0, -0.02); v.applyMatrix4(new THREE.Matrix4().makeRotationX(PI / 2));
  for (let i = 0; i < 4; i++) { const f = solid(v, dark, { line: FINE, crease: 0.4 }); f.position.z = -z + 0.66; f.rotation.z = PI / 4 + (i * PI) / 2; g.add(f); } return g;
}
// a sheet of squared paper that stands on the floor, with the two signs as a book prints them, `gap` apart
function sheet(gap) {
  const g = new THREE.Group(), W = 2.9, H = 1.36, page = box(W, H, 0.05, paint('#ffffff', { rough: 0.9, coat: 0 }), 0.02), c = document.createElement('canvas'), k = 420; c.width = W * k; c.height = H * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W * k, H * k); x.strokeStyle = '#dce6f7'; x.lineWidth = 3; for (let a = 0.12; a < W - 0.02; a += 0.17) { x.beginPath(); x.moveTo(a * k, 0); x.lineTo(a * k, H * k); x.stroke(); } for (let a = 0.17; a < H; a += 0.17) { x.beginPath(); x.moveTo(0, a * k); x.lineTo(W * k, a * k); x.stroke(); }
  x.strokeStyle = x.fillStyle = INK; x.lineWidth = 0.036 * k; x.lineCap = 'round'; const r = 0.3 * k, y = 0.47 * k; x.font = `700 ${0.235 * k}px Figtree, Inter, sans-serif`; x.textAlign = 'center';
  [[W / 2 - gap / 2, 'toward you'], [W / 2 + gap / 2, 'away']].forEach(([cx, word], i) => { cx *= k; x.beginPath(); x.arc(cx, y, r, 0, 2 * PI); x.fillStyle = '#fff'; x.fill(); x.fillStyle = INK; x.stroke(); x.beginPath(); if (!i) { x.arc(cx, y, 0.075 * k, 0, 2 * PI); x.fill(); } else { const a = r * Math.SQRT1_2; x.moveTo(cx - a, y - a); x.lineTo(cx + a, y + a); x.moveTo(cx + a, y - a); x.lineTo(cx - a, y + a); x.stroke(); } x.fillText(word, cx, 1.13 * k); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.03, H - 0.03), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.z = 0.027; g.add(page, m); return g;
}
// the sign on the wire's end: a dot, or a cross
function sign(kind, r) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = INK; x.lineWidth = 36; x.lineCap = 'round'; x.beginPath(); if (kind === 'dot') { x.arc(128, 128, 48, 0, 2 * PI); x.fill(); } else { const a = 74; x.moveTo(128 - a, 128 - a); x.lineTo(128 + a, 128 + a); x.moveTo(128 + a, 128 - a); x.lineTo(128 - a, 128 + a); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false })); }

// the small arrow in a name: the same colour and shape as the arrow it speaks of
const icon = (d, fill, turn = 0) => `<svg viewBox="-8 -8 16 16" width="15" height="15" style="position:static;display:inline-block;width:15px;height:15px;vertical-align:-2px;margin:0 6px 0 -2px"><path transform="rotate(${turn})" d="${d}" style="fill:${fill};stroke:${INK};stroke-width:1.3;stroke-linejoin:round"/></svg>`;
const FIELD = '#5b7fd0', FAT = 'M-2-7V0H-6L0 7L6 0H2V-7Z', THIN = 'M-7-1H1V-4.5L7 0L1 4.5V1H-7Z', TIP = 'M0 7.5L5-6L0-3L-5-6Z';
const A_FIELD = icon(THIN, FIELD), A_UP = icon(FAT, '#5fc79f', 180), A_DOWN = icon(FAT, '#5fc79f'), A_NEAR = icon(TIP, '#fff', 25), A_FAR = icon(TIP, '#fff', 205);
const wrap = (a) => Math.atan2(sin(a), cos(a));

export function hand() {
  const model = new THREE.Group(), FLOOR = -2.1, FACE = 2.7, FRONT = 1.95, BACK = 10, R = 0.165, S = 1.1, HX = -1.3, HZ = 0.5, POLE = { front: -0.5, deep: 2.2, high: 2.2 }; const show = (o, on) => (o.visible = on);
  // the two magnets, N on the left, S on the right, far enough back for the arm to pass in front of N
  const poles = [], stands = []; for (const [side, color, letter] of [[-1, C.red, 'N'], [1, C.blue, 'S']]) {
    const x = side * (FACE + 0.5), z = POLE.front - POLE.deep / 2, y = FLOOR + 0.5 + POLE.high / 2, m = box(1.0, POLE.high, POLE.deep, paint(color, { rough: 0.42, coat: 0.5 }), 0.1); const stand = new THREE.Group(); model.add(stand); stands.push(stand); m.position.set(x, y, z); stand.add(m); poles.push([x, y, z, 0.5, POLE.high / 2, POLE.deep / 2]); const foot = box(1.22, 0.52, POLE.deep + 0.2, paint('#dfe5ee'), 0.08); foot.position.set(x, FLOOR + 0.26, z); stand.add(foot);
    for (const front of [1, 0]) { const p = print(letter, 0.92, { color: '#fff', weight: 800 }); p.position.set(x, -0.56, front ? POLE.front + 0.015 : POLE.front - POLE.deep - 0.015); p.rotation.y = front ? 0 : PI; stand.add(p); }
  }
  // the field, from N to S: thin arrows from face to face, close behind the fingers
  const blue = paint(FIELD, { rough: 0.6, coat: 0 }), lines = new THREE.Group(); model.add(lines); const low = [], high = []; for (const [y, z, into] of [[-0.62, -0.74, low], [-0.62, -1.7, low], [0.5, -0.74, high], [0.5, -1.7, high]]) { const a = arrow(V(-FACE - 0.02, y, z), V(FACE, y, z), blue, { r: 0.034, head: 0.12, long: 0.34, line: FINE }); into.push(a); lines.add(a); } lines.traverse((o) => (o.castShadow = false));
  // the wire: it comes from far behind, and is cut off in front, so that one sees its end
  const wire = fade(rod(R, FRONT + BACK, paint('#ee9560', { metal: 0.8, rough: 0.24, coat: 0.3 }), undefined, 0.025), 'y', 2.2 - (FRONT + BACK) / 2, 6.2 - (FRONT + BACK) / 2); wire.rotation.x = PI / 2; wire.position.z = (FRONT - BACK) / 2; model.add(wire);
  const plate = new THREE.Mesh(new THREE.CircleGeometry(R - 0.022, 48), new THREE.MeshBasicMaterial({ color: '#ffd2ae', toneMapped: false })); plate.position.z = FRONT + 0.002; model.add(plate); const dot = sign('dot', R), crossed = sign('cross', R); dot.position.z = crossed.position.z = FRONT + 0.006; model.add(dot, crossed);
  // the current: white arrowheads that run along the wire, flat on the side the eye sees
  const wedge = (() => { const p = new THREE.Shape(); p.moveTo(0, 0.62); p.lineTo(0.3, -0.5); p.lineTo(0, -0.27); p.lineTo(-0.3, -0.5); p.closePath(); const g = new THREE.ExtrudeGeometry(p, { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); g.translate(0, 0, R + 0.035); return g; })();
  const heads = [0, 1].map(() => { const m = solid(wedge, paint('#ffffff', { rough: 0.5 }), { crease: 0.5 }); model.add(m); return m; }), flat3 = new THREE.Matrix4(), ax = V(0, 0, 0), ay = V(0, 0, 0), az = V(0, 0, 0);
  // the hand and its arm
  const h = rightHand(); console.info('hand', h.userData.ms, 'ms', h.userData.points); h.scale.setScalar(S); model.add(h);
  // the push
  const green = paint(C.green, { rough: 0.45, coat: 0.4 }), up = arrow(V(0, 0, 0), V(0, 1.25, 0), green, { r: 0.15, head: 0.34, long: 0.6 }), down = arrow(V(0, 0, 0), V(0, -1.5, 0), green, { r: 0.15, head: 0.34, long: 0.6 }); up.position.set(0, R + 0.02, -0.1); down.position.set(0, -R - 0.02, 0.05); model.add(up, down);
  // the last pose: an arrow that comes and one that goes, each over its sign on paper, beside the end of the wire
  const GAP = 1.36, MID = -2.04, ROW = 0, TOP = 0.98, near = dart(), far = dart(), whole = dart(2.0); model.add(near, far, whole); const page = sheet(GAP); page.rotation.x = -0.12; model.add(page);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), facing = (o, to) => { const x = V(0, 1, 0).cross(to).normalize(); return o.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, to.clone().cross(x), to)); }, aimed = (o, side, to, u) => { facing(qa, side); facing(qb, to.normalize()); o.quaternion.slerpQuaternions(qa, qb, u); };

  // is anything solid between the eye and this point? the same field of distances answers it
  const v = V(0, 0, 0), brick = (x, y, z, [cx, cy, cz, a, b, c]) => { const u = abs(x - cx) - a, w = abs(y - cy) - b, q = abs(z - cz) - c; return hypot3(max(u, 0), max(w, 0), max(q, 0)) + min(0, max(u, w, q)); };
  function solidAt(x, y, z) { let d = max(hypot(x, y) - R, z - FRONT); for (const p of poles) d = min(d, brick(x, y, z, p)); if (h.visible) { v.set(x, y, z); h.worldToLocal(v); const a = max(-3, min(-0.35, v.x)); d = min(d, field(v.x, v.y, v.z) * S, (hypot3(v.x - a, (v.y - (a + 0.1) * sin(WRIST)) * 1.24, v.z) - 0.6) * 0.8 * S); } if (page.visible) d = min(d, brick(x, y, z, [page.position.x, page.position.y, page.position.z, 1.45, 0.68, 0.09])); return d; }
  let eye = null; const dir = V(0, 0, 0), clear = (p) => { if (!eye) return true; dir.copy(eye.position).sub(p); const l = dir.length(); dir.divideScalar(l); for (let s = 0.1, i = 0; s < l - 1 && s < 9 && i < 70; i++) { const d = solidAt(p.x + dir.x * s, p.y + dir.y * s, p.z + dir.z * s); if (d < 0.012) return false; s += max(d * 0.9, 0.03); } return true; };
  // places on the skin that names point at: from inside a part straight out, on one side and the other
  const on = (p, ...ways) => ways.map((d) => step(out(p, d), d, 0.02)), P = [0, 1, 0], B = [0, -1, 0], L = [0, 0, -1], T = [0, 0, 1], IN = FINGERS[0], LI = FINGERS[3];
  const at = { palm: [...on([0.52, 0, 0.02], P), ...on([1.0, 0, -0.15], P), ...on([0.52, 0, 0.02], B)], heel: [...on([0.66, 0.1, -0.35], unit([0, 0.5, -1])), ...on([0.6, 0, 0], P)], thumb: on(mid(THUMB.j[2], THUMB.j[3], 0.12), P, B, [1, 0, 0], [-1, 0, 0]), tips: [...on(mid(IN.j[1], IN.j[2], 0.75), P, T, B), ...on(mid(LI.j[1], LI.j[2], 0.6), L, B)] }, spots = (k) => at[k].map((p) => h.localToWorld(V(...p)));
  // names that would lie on each other move apart; a name whose part is hidden leaves
  function tidy(list) {
    const { x: w, y: H } = LINE.uniforms.size.value, fit = min(1, w / 560), kept = []; for (const { at, ...n } of list) { const p = (Array.isArray(at) ? at : [at]).find(clear); if (!p) continue; const q = p.clone().project(eye), x = ((q.x + 1) / 2) * w, y = ((1 - q.y) / 2) * H; if (x < 4 || x > w - 4 || y < 4 || y > H - 4) continue; const half = (n.text.replace(/<svg.*?<\/svg>/, '').length * 8.3 + 24 + (n.text[0] === '<' ? 20 : 0)) / 2, cx = max(half + 5, min(w - half - 5, x + n.dx * fit)); let cy = max(20, min(H - 20, y + n.dy * fit));
      for (const o of kept) if (abs(o.cx - cx) < o.half + half + 6 && abs(o.cy - cy) < 36) cy = o.cy + (cy >= o.cy && o.cy + 36 < H - 20 ? 36 : -36); kept.push({ cx, cy, half, n: { ...n, at: p, dx: (cx - x) / fit, dy: (cy - y) / fit } }); }
    return kept.map((k) => k.n);
  }

  const LOOK = V(-0.12, -0.42, 0.1), AIM = V(-1.3, -0.34, 1.5), VIEW = { yaw: 0.3, pitch: 0.62 }, LAST = { yaw: -0.06, pitch: 0.17 }, q = V(0, 0, 0), from = V(0, 0, 0); let slim = 0, slide = 0, was = { ...VIEW }; // slim: 0 on a wide stage, 1 on a phone's
  const round = (yaw, pitch, o) => o.set(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
  return { model, floor: FLOOR, view: { ...VIEW, dist: 12.6, look: LOOK, reach: 4.8 }, runs: (s) => (slide = (s * 0.16) % 1),
    pose(t, cam) {
      eye = cam; slim = max(0, min(1, (1.6 - cam.aspect) / 0.5));
      // to turn over, the hand comes out in front of the wire's end, thumb over the top, and goes back in above it. At the end the arm is drawn back to the left
      const away = along([[2, 0], [2.6, 1], [3.4, 1], [4, 0]], t), roll = along([[2.2, 0], [3.8, -180]], t), gone = along([[4.05, 0], [5.1, 1]], t); h.rotation.x = roll * D; h.position.set(HX - 5.5 * gone, along([[2.45, -0.84], [3.55, 0.84]], t), HZ + away * 2.15); show(h, gone < 0.99); for (const o of stands) show(o, gone < 0.99); stands[0].position.x = -3.6 * gone; stands[1].position.x = 3.2 * gone; poles[0][0] = -FACE - 0.5 - 3.6 * gone; poles[1][0] = FACE + 0.5 + 3.2 * gone; h.updateMatrixWorld(true);
      const live = t > 1.3, toYou = t > 1.3 && t < 2.2, off = t > 3.8; show(dot, toYou); show(crossed, off); show(up, toYou); show(down, off && t < 4.25); show(lines, (toYou || off) && t < 4.1); show(low[1], toYou); show(high[0], off); show(high[1], false);
      // the view: a little lower for the palm that faces down, and for the last pose always to the same place in front of the wire's end; the student turns on from there
      q.copy(cam.position).sub(LOOK); const d0 = q.length(); let yaw = Math.atan2(q.x, q.z), pitch = Math.asin(q.y / d0); const k = along([[4, 0], [6, 1]], t), low3 = along([[2.4, 0], [4, 1]], t); if (t <= 4) was = { yaw, pitch }; const at = max(0.05, was.pitch - 0.15 * low3), wide = 1 + 0.12 * slim, D4 = d0 * (0.705 + 0.07 * slim);
      if (k) { yaw += wrap(LAST.yaw - was.yaw) * k; } pitch = max(0.05, min(1.4, pitch - 0.15 * low3 * (1 - k) + (LAST.pitch - was.pitch) * k)); const aim = LOOK.clone().add(V(0.12 * slim, 0, 0)).lerp(AIM, k); round(yaw, pitch, cam.position).multiplyScalar(d0 * wide * (1 - k) + D4 * k).add(aim); cam.lookAt(aim);
      cam.updateMatrixWorld(true);
      heads.forEach((m, i) => { const u = ((off ? 0.965 - slide : 0.905 + slide) + i * (off ? 0.44 : 0.5)) % 1, z = -5.1 + 6.6 * u; m.position.set(0, 0, z); ay.set(0, 0, off ? -1 : 1); az.set(cam.position.x, cam.position.y, 0).normalize(); ax.crossVectors(ay, az); m.quaternion.setFromRotationMatrix(flat3.makeBasis(ax, ay, az)); m.scale.setScalar(max(0.01, min(1, (z + 5.1) * 1.6, (1.52 - z) * 6))); show(m, (toYou || off) && t < 4.8); });
      const u = along([[4.75, 0], [5.2, 1]], t), fall = along([[5.1, 0], [5.6, 1]], t), face = along([[5.3, 0], [6, 1]], t); for (const o of [near, far, whole, page]) show(o, u > 0.02 && (fall > 0.01 || o === whole || o === page)); for (const o of [near, far, whole]) o.scale.setScalar(max(0.01, u)); page.position.set(MID, FLOOR + 0.69 - 1.6 * (1 - u), 1.75);
      round(LAST.yaw, LAST.pitch, from).multiplyScalar(D4).add(AIM); if (u) { // one arrow, seen from its side; two more leave it and turn, one to face you and one to fly from you
        whole.position.set(MID, TOP, 1.2); whole.rotation.set(0, -PI / 2, 0); near.position.set(MID - (GAP / 2) * face, TOP + (ROW - TOP) * fall, 1.2); far.position.set(MID + (GAP / 2) * face, TOP + (ROW - TOP) * fall, 1.2); aimed(near, V(-1, 0, 0.02).normalize(), from.clone().sub(near.position), face); aimed(far, V(-1, 0, -0.02).normalize(), far.position.clone().sub(from), face); }
    },
    names(t) {
      const p = t < 1.3 ? 0 : t < 2.3 ? 1 : t < 3.7 ? 2 : t < 4.1 ? 3 : t < 5.6 ? 2 : 4, s = slim > 0.5, say = (wide, short) => (s ? short : wide); if (p === 2) return [];
      if (p === 0) return tidy([{ at: spots('palm'), text: 'Palm up', dx: -30, dy: -96 }, { at: [V(0, R, 1.3), V(0, -R, 1.3)], text: 'Wire', dx: 104, dy: -58 }]);
      if (p === 1) return tidy([{ at: V(0, 1.02, -0.1), text: A_UP + say('Palm shows the push', 'Palm'), dx: -150, dy: -12 }, { at: spots('tips'), text: A_FIELD + say('Fingers show the field', 'Fingers'), dx: 40, dy: 84 }, { at: spots('thumb'), text: A_NEAR + say('Thumb shows the current', 'Thumb'), dx: -156, dy: 40 }]);
      if (p === 3) return tidy([{ at: spots('heel'), text: say('Palm faces down', 'Palm down'), dx: -100, dy: 96 }, { at: spots('thumb'), text: A_FAR + say('Thumb points away', 'Thumb'), dx: 60, dy: -60 }, { at: V(0, -1.32, 0.05), text: A_DOWN + 'Pushed down', dx: 124 - 70 * slim, dy: 14 + 84 * slim }]);
      return tidy([{ at: V(MID - 0.86, TOP, 1.2), text: 'Tip', dx: -30, dy: -46 }, { at: V(MID + 0.68, TOP + 0.1, 1.2), text: 'Feathers', dx: 24, dy: -46 }, { at: V(R * 0.6, -R * 0.75, FRONT), text: say('Current goes away', 'Goes away'), dx: 34 - 14 * slim, dy: 92 - 40 * slim }]);
    } };
}
