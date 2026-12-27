// Surfaces put together from flat pieces and rows of points, plates with an outline, and outlines with round corners: for things of metal.
import { THREE, V, LINE } from './kit.js';
import { lines, chain, stroke } from './parts.js';
const { hypot, max, abs, atan2, tan, cos, sin, min, ceil } = Math;

/** An outline of [x, y, how round this corner is] as places [x, y]. */
export function soft(corners, closed = true) {
  const n = corners.length, out = [];
  corners.forEach(([x, y, r = 0], i) => {
    if (!r || (!closed && (i === 0 || i === n - 1))) return out.push([x, y]);
    const p = corners[(i + n - 1) % n], q = corners[(i + 1) % n], u = [x - p[0], y - p[1]], v = [q[0] - x, q[1] - y], lu = hypot(...u), lv = hypot(...v), turn = atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]);
    if (abs(turn) < 0.03) return out.push([x, y]);
    const k = tan(abs(turn) / 2), R = min(r, 0.49 * lu / k, 0.49 * lv / k), s = turn > 0 ? 1 : -1, a = [u[0] / lu, u[1] / lu], A = [x - a[0] * R * k, y - a[1] * R * k], C = [A[0] - s * R * a[1], A[1] + s * R * a[0]], m = max(2, ceil(abs(turn) / 0.2));
    for (let j = 0; j <= m; j++) { const w = turn * j / m, d = [A[0] - C[0], A[1] - C[1]]; out.push([C[0] + d[0] * cos(w) - d[1] * sin(w), C[1] + d[0] * sin(w) + d[1] * cos(w)]); }
  });
  return out;
}
const ccw = (ring, want) => (THREE.ShapeUtils.isClockWise(ring.map((p) => new THREE.Vector2(...p))) === want ? [...ring].reverse() : ring);

/** Surfaces, each point with the way it looks. */
export class Sheet {
  pos = []; nor = []; tri = [];
  /** A flat piece: an outline of [a, b] with holes, put in place by to(a, b). */
  flat(outline, to, look, holes = []) {
    const rings = [ccw(outline, true), ...holes.map((h) => ccw(h, false))].map((r) => r.map((p) => new THREE.Vector2(p[0], p[1]))), o = this.pos.length / 3;
    for (const p of rings.flat()) { this.pos.push(...to(p.x, p.y)); this.nor.push(...look); }
    return this.faces(THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1)).map((f) => f.map((i) => i + o)));
  }
  /** Rows of points: at(u, v) gives { p, n }. */
  rows(n, m, at) {
    const o = this.pos.length / 3, F = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const { p, n: w } = at(i / n, j / m); this.pos.push(...p); this.nor.push(...w); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + 1, c = a + m + 1; F.push([a, b, c], [b, c + 1, c]); }
    return this.faces(F);
  }
  /** The wall that stands on a line of [x, y], from z0 to z1. side: 1 looks to the right of the way the line goes, -1 to its left. */
  wall(line, z0, z1, side = 1, closed = false) {
    const P = closed ? [...line, line[0]] : line;
    for (let i = 0; i + 1 < P.length; i++) {
      const way = (k) => { const a = P[k], b = P[k + 1]; if (!a || !b) return null; const l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [side * (b[1] - a[1]) / l, -side * (b[0] - a[0]) / l]; }, own = way(i);
      const even = (k) => { const w = way(closed ? (k + line.length) % line.length : k); if (!w || w[0] * own[0] + w[1] * own[1] < 0.85) return own; const l = hypot(w[0] + own[0], w[1] + own[1]); return [(w[0] + own[0]) / l, (w[1] + own[1]) / l]; }, N = [even(i - 1), even(i + 1)];
      this.rows(1, 1, (u, v) => ({ p: [...P[i + u].slice(0, 2), z0 + (z1 - z0) * v], n: [...N[u], 0] }));
    }
    return this;
  }
  faces(F) { // each turned to the side it looks to
    const v = (i) => V(...this.pos.slice(3 * i, 3 * i + 3)), N = this.nor; for (const [a, b, c] of F) { const p = v(a), w = v(b).sub(p).cross(v(c).sub(p)); if (w.lengthSq() < 1e-14) continue; this.tri.push(...(w.x * N[3 * a] + w.y * N[3 * a + 1] + w.z * N[3 * a + 2] >= 0 ? [a, b, c] : [a, c, b])); } return this;
  }
  mesh(mat, line = null) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setIndex(this.tri); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; if (line) m.add(new THREE.Mesh(g, line)); return m; }
}
/** A plate with an outline of [x, y] from z0 to z1, its edges taken off a little at the front (f) and the back (b). */
export function plate(outline, holes, z0, z1, f = 0.05, b = f) {
  const wide = (ring, d) => ring.map((p, i) => { const q = ring[(i + ring.length - 1) % ring.length], r = ring[(i + 1) % ring.length], u = [p[0] - q[0], p[1] - q[1]], v = [r[0] - p[0], r[1] - p[1]], lu = hypot(...u) || 1, lv = hypot(...v) || 1, n = [-u[1] / lu - v[1] / lv, u[0] / lu + v[0] / lv], k = 2 / max(0.7, n[0] ** 2 + n[1] ** 2); return [p[0] + n[0] * k * d, p[1] + n[1] * k * d]; });
  const pos = [], rings = [ccw(outline, true), ...holes.map((h) => ccw(h, false))], put = (p, z) => pos.push(p[0], p[1], z);
  for (const r of rings) { const L = [[wide(r, b), z0], [r, z0 + b], [r, z1 - f], [wide(r, f), z1]]; for (let k = 0; k < 3; k++) { const [P, y0] = L[k], [Q, y1] = L[k + 1]; if (y1 - y0 < 1e-6) continue; r.forEach((_, i) => { const j = (i + 1) % r.length; put(P[i], y0); put(P[j], y0); put(Q[j], y1); put(P[i], y0); put(Q[j], y1); put(Q[i], y1); }); } }
  for (const [d, z, up] of [[f, z1, true], [b, z0, false]]) { const R = rings.map((r) => wide(r, d).map((p) => new THREE.Vector2(...p))), all = R.flat(); for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(R[0], R.slice(1))) for (const q of up ? [i, j, k] : [i, k, j]) pos.push(all[q].x, all[q].y, z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
/** A line of ink along places [x, y, z]. */
export const inkAt = (points, closed = true, px = 1.25, color) => lines(chain(points.map((p) => V(...p)), closed), stroke(px, color));
