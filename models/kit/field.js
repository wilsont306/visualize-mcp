// The muscle of the heart as one solid: rooms drawn as outlines in the plane of the cut and rounded off behind it, tubes, fingers of
// muscle and ridges added, and the skin of all that found on a grid. Each point has a second place, where it goes when the heart squeezes.
import { THREE, V } from './kit.js';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
const { abs, sqrt, max, min, hypot } = Math;
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
export const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
const smin = (a, b, k) => -smax(-a, -b, k);
/** A closed line through the points, n steps from each to the next. */
export const loop = (pts, n = 7) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), true, 'centripetal'); return Array.from({ length: pts.length * n }, (_, i) => c.getPoint(i / (pts.length * n))).map((p) => [p.x, p.y]); };

export class Field {
  constructor({ x, y, z, h }) { Object.assign(this, { x0: x[0], y0: y[0], h, nx: Math.round((x[1] - x[0]) / h) + 1, ny: Math.round((y[1] - y[0]) / h) + 1, nz: Math.round(-z / h) + 1 }); this.z0 = -(this.nz - 1) * h; this.n2 = this.nx * this.ny; }
  /** How far each point of the plane is from a closed line (inside is more than 0), and which piece of the line is nearest. */
  reach(line) {
    const { nx, ny, x0, y0, h } = this, d = new Float32Array(this.n2), near = new Int32Array(this.n2), at = new Float32Array(this.n2), n = line.length;
    for (let j = 0, q = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) {
      const px = x0 + i * h, py = y0 + j * h; let best = 1e9, inside = false;
      for (let k = 0; k < n; k++) { const [ax, ay] = line[k], [bx, by] = line[(k + 1) % n], ex = bx - ax, ey = by - ay, wx = px - ax, wy = py - ay, u = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), dx = wx - u * ex, dy = wy - u * ey, q2 = dx * dx + dy * dy; if (q2 < best) { best = q2; near[q] = k; at[q] = u; } if (ay > py !== by > py && px < (ex * (py - ay)) / ey + ax) inside = !inside; }
      d[q] = inside ? sqrt(best) : -sqrt(best);
    }
    return { line, d, near, at };
  }
  sample(a, x, y) { const { nx, ny } = this, u = clamp((x - this.x0) / this.h, 0, nx - 1.001), v = clamp((y - this.y0) / this.h, 0, ny - 1.001), i = u | 0, j = v | 0, s = u - i, t = v - j, q = i + nx * j; return (a[q] * (1 - s) + a[q + 1] * s) * (1 - t) + (a[q + nx] * (1 - s) + a[q + nx + 1] * s) * t; }
  /** A room: the outline in the cut, rounded off behind it so that it is `deep` at its deepest. value(q, z) is about the distance to its wall. */
  room(points, deep) { return this.round(this.reach(loop(points)), deep); }
  /** The same, larger all round by w. */
  around(r, w) { const d = new Float32Array(this.n2); for (let q = 0; q < d.length; q++) d[q] = r.d[q] + w; return this.round({ ...r, d, wide: w }, r.deep + w); }
  round(r, deep) {
    const { nx, n2, h } = this, { d } = r, S = new Float32Array(n2), num = []; for (let q = nx; q < n2 - nx; q++) if (d[q] > 0) num.push(q);
    const n = num.length, list = Int32Array.from(num), sum = new Float32Array(n), sides = new Int32Array(4 * n), D = [-1, 1, -nx, nx]; for (let c = 0; c < n; c++) { const q = list[c]; sum[c] = 4; for (let k = 0; k < 4; k++) { const m = q + D[k]; if (d[m] > 0) sides[4 * c + k] = m; else { sides[4 * c + k] = 0; sum[c] += min(9, (d[q] - d[m]) / max(d[q], 1e-3) - 1); } } }
    for (let it = 0; it < 170; it++) for (let c = 0; c < n; c++) { const o = 4 * c, q = list[c]; S[q] += 1.88 * ((h * h + S[sides[o]] + S[sides[o + 1]] + S[sides[o + 2]] + S[sides[o + 3]]) / sum[c] - S[q]); }
    let top = 0, slope = 0, many = 0; for (const q of num) top = max(top, S[q]); const k = (deep * deep) / top; for (const q of num) { S[q] *= k; if (d[q] < 0.2 && d[q] > 0.05) { slope += S[q] / d[q]; many++; } } slope /= many || 1; for (let q = 0; q < n2; q++) if (d[q] <= 0) S[q] = d[q] * slope;
    const g = new Float32Array(n2); for (let q = nx + 1; q < n2 - nx - 1; q++) g[q] = ((S[q + 1] - S[q - 1]) ** 2 + (S[q + nx] - S[q - nx]) ** 2) / (4 * h * h);
    return { ...r, S, g, deep, value: (q, z) => { const zz = z * z, t = zz / (zz + 0.03); return d[q] * (1 - t) + (t * (S[q] - zz)) / sqrt(g[q] + 4 * zz + 0.02); } };
  }
  /** A value at each point of the plane. */
  plane(value) { const d = new Float32Array(this.n2); for (let q = 0; q < this.n2; q++) d[q] = value(this.x0 + (q % this.nx) * this.h, this.y0 + ((q / this.nx) | 0) * this.h); return d; }
  /** Where the points of the plane go when lines in it move: each line on to its second one, and all between them in proportion. */
  moving(pairs, still) {
    const { nx, n2 } = this, u = new Float32Array(n2), v = new Float32Array(n2), fixed = new Uint8Array(n2), edge = this.h * 0.75;
    for (const s of still) for (let q = 0; q < n2; q++) if (s.d[q] > -edge) fixed[q] = 1;
    for (const { of, to } of pairs) for (let q = 0; q < n2; q++) if (abs(of.d[q]) < 2 * edge && !fixed[q]) { const k = of.near[q], m = (k + 1) % of.line.length, t = of.at[q]; fixed[q] = 1; u[q] = (to[k][0] - of.line[k][0]) * (1 - t) + (to[m][0] - of.line[m][0]) * t; v[q] = (to[k][1] - of.line[k][1]) * (1 - t) + (to[m][1] - of.line[m][1]) * t; }
    for (let it = 0; it < 220; it++) for (let q = nx + 1; q < n2 - nx - 1; q++) if (!fixed[q] && q % nx && q % nx !== nx - 1) { u[q] += 1.85 * ((u[q - 1] + u[q + 1] + u[q - nx] + u[q + nx]) / 4 - u[q]); v[q] += 1.85 * ((v[q - 1] + v[q + 1] + v[q - nx] + v[q + nx]) / 4 - v[q]); }
    return { u, v };
  }
  /** solid(q, x, y, z) → { f: more than 0 in the muscle, side: which room the air there belongs to }. Gives the skin, the cut face and the line round it. */
  skin(solid) {
    const { nx, ny, nz, n2, x0, y0, z0, h } = this, N = n2 * nz, F = new Float32Array(N), side = new Uint8Array(N), mouth = new Float32Array(N).fill(-0.6), beyond = new Float32Array(N), sky = new Float32Array(N);
    const B = 3, put = (i, j, k) => { const o = i + nx * j + n2 * k, edge = i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1, s = solid(i + nx * j, x0 + i * h, y0 + j * h, z0 + k * h); F[o] = edge ? -0.2 : s.f === 0 ? 1e-5 : s.f; side[o] = s.side; sky[o] = s.sky ?? -F[o]; if (s.mouth != null) { mouth[o] = s.mouth; beyond[o] = s.beyond; } return F[o]; };
    const top3 = (n) => { const a = []; for (let i = 0; i < n; i += B) a.push(i); if (a.at(-1) !== n - 1) a.push(n - 1); return a; }, X = top3(nx), Y = top3(ny), Z = top3(nz), G = new Float32Array(X.length * Y.length * Z.length); let c = 0; for (const k of Z) for (const j of Y) for (const i of X) G[c++] = put(i, j, k);
    for (let c = 0; c < Z.length - 1; c++) for (let b = 0; b < Y.length - 1; b++) for (let a = 0; a < X.length - 1; a++) { const o = a + X.length * (b + Y.length * c), x = X.length, xy = x * Y.length; let near = 9; for (const m of [o, o + 1, o + x, o + x + 1, o + xy, o + xy + 1, o + xy + x, o + xy + x + 1]) near = min(near, abs(G[m])); const far = near > 0.42; for (let k = Z[c]; k <= Z[c + 1]; k++) for (let j = Y[b]; j <= Y[b + 1]; j++) for (let i = X[a]; i <= X[a + 1]; i++) { const m = i + nx * j + n2 * k; if (F[m] === 0) { if (far) { F[m] = G[o]; sky[m] = sky[X[a] + nx * Y[b] + n2 * Z[c]]; side[m] = side[X[a] + nx * Y[b] + n2 * Z[c]]; } else put(i, j, k); } } }
    const id = new Int32Array(3 * N).fill(-1), pos = [], of = [], D = [1, nx, n2];
    const vertex = (o, axis) => { const e = 3 * o + axis; if (id[e] < 0) { const p = o + D[axis], t = F[o] / (F[o] - F[p]), i = o % nx, j = ((o / nx) | 0) % ny, k = (o / n2) | 0; const c = [x0 + i * h, y0 + j * h, z0 + k * h]; c[axis] += t * h; id[e] = pos.length / 3; pos.push(...c); of.push(side[F[o] < 0 ? o : p]); } return id[e]; };
    const E = [[0, 0], [1, 1], [nx, 0], [0, 1], [n2, 0], [n2 + 1, 1], [n2 + nx, 0], [n2, 1], [0, 2], [1, 2], [nx + 1, 2], [nx, 2]], C = [0, 1, nx + 1, nx, n2, n2 + 1, n2 + nx + 1, n2 + nx], tri = [];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const o = i + nx * j + n2 * k; let c = 0; for (let b = 0; b < 8; b++) if (F[o + C[b]] < 0) c |= 1 << b; if (!edgeTable[c]) continue; for (let t = c * 16; triTable[t] !== -1; t += 3) { const [a, b, d] = [0, 1, 2].map((s) => { const [add, axis] = E[triTable[t + s]]; return vertex(o + add, axis); }); if (a !== b && b !== d && a !== d) tri.push(a, b, d); } }
    const from = (F) => (x, y, z) => { const u = clamp((x - x0) / h, 0, nx - 1.001), v = clamp((y - y0) / h, 0, ny - 1.001), w = clamp((z - z0) / h, 0, nz - 1.001), i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k, o = i + nx * j + n2 * k, L = (m) => (F[m] * (1 - a) + F[m + 1] * a) * (1 - b) + (F[m + nx] * (1 - a) + F[m + nx + 1] * a) * b; return L(o) * (1 - c) + L(o + n2) * c; }, at = from(F);
    // the cut face: the same grid's last layer, filled where there is muscle
    const face = { pos: [], tri: [], node: new Map() }, top = n2 * (nz - 1), lines = [];
    const corner = (q) => { const key = 'n' + q; if (!face.node.has(key)) { face.node.set(key, face.pos.length / 3); face.pos.push(x0 + (q % nx) * h, y0 + ((q / nx) | 0) * h, 0); } return face.node.get(key); };
    const cross = (q, axis) => { const key = axis + ' ' + q; if (!face.node.has(key)) { const m = vertex(top + q, axis); face.node.set(key, face.pos.length / 3); face.pos.push(pos[3 * m], pos[3 * m + 1], 0); } return face.node.get(key); };
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const q = i + nx * j, c = [q, q + 1, q + nx + 1, q + nx], on = c.map((m) => F[top + m] > 0); if (!on.some(Boolean)) continue; const e = [[q, 0], [q + 1, 1], [q + nx, 0], [q, 1]], ring = []; for (let s = 0; s < 4; s++) { if (on[s]) ring.push(corner(c[s])); if (on[s] !== on[(s + 1) % 4]) ring.push(-1 - cross(...e[s])); }
      const real = ring.map((m) => (m < 0 ? -1 - m : m)); for (let s = 1; s < real.length - 1; s++) face.tri.push(real[0], real[s], real[s + 1]); const cut = ring.map((m, s) => [m, s]).filter(([m]) => m < 0); for (let s = 0; s < ring.length; s++) { const n = (s + 1) % ring.length; if (ring[s] < 0 && ring[n] < 0 && ring.length > 2 && cut.length === 2) lines.push(real[s], real[n]); } }
    return { pos: new Float32Array(pos), side: of, tri, at, sky: from(sky), mouth: from(mouth), beyond: from(beyond), face: { pos: new Float32Array(face.pos), tri: face.tri, lines } };
  }
}
/** The distance to a tube along a line: points [x, y, z, radius]. More than 0 inside. */
export function pipe(points, n = 40) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => V(p[0], p[1], p[2])), false, 'centripetal'), r = (t) => { const u = t * (points.length - 1), i = min(points.length - 2, u | 0); return points[i][3] + (points[i + 1][3] - points[i][3]) * (u - i); };
  const s = Array.from({ length: n + 1 }, (_, i) => { const p = c.getPoint(i / n); return [p.x, p.y, p.z, r(i / n)]; }), lo = [0, 1, 2].map((k) => min(...s.map((p) => p[k] - p[3])) - 0.6), hi = [0, 1, 2].map((k) => max(...s.map((p) => p[k] + p[3])) + 0.6);
  return (x, y, z) => { if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) return -0.6; let best = -9; for (let i = 0; i < n; i++) { const a = s[i], b = s[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], u = clamp(((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez)); best = max(best, a[3] + (b[3] - a[3]) * u - hypot(x - a[0] - ex * u, y - a[1] - ey * u, z - a[2] - ez * u)); } return best; };
}
export { smax, smin };
