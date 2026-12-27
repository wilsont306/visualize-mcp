// A pin tumbler lock, cut open along the slot for the key. The key comes in from our right.
// It is built the other way round, with the key on the left, and mirrored at the end: so x is minus the x of the picture, and its last pin is the first here. The body has lost its front
// half but for its far end. The plug, a round rod in it, has lost only the upper quarter of its front, so that one sees both the pins in it and that it is round.
// All measures are those of the picture: the plug's edge is 2.5 from its axis, a pin of length L stands on a notch that is 2.5 - L high.
// 0 no key, 1 a key whose third notch is as deep as its second, too deep for the short third pin, 2 that key out, the right one in, and the plug has turned.
import { THREE, V, LINE, FINE, paint, solid, rod, box } from './kit/kit.js';
import { lines, chain, stroke } from './kit/parts.js';
import { threads, thread } from './kit/solids.js';
const { PI, cos, sin, sqrt, asin, atan2, hypot, max, min, abs } = Math;

const S = 0.67; // the whole of it is made this much smaller
const EDGE = 2.5, BORE = 2.54, OUTER = 3.9, HOLE = 0.7, PIN = 0.6, FLOOR = -1.5, SLOT = 0.45, SLOTTOP = 1.9, SLOTLOW = -2.1;
const AT = [-4, -2, 0, 2, 4], LOWER = [1.7, 2, 1.1, 2.3, 1.5], UPPER = 3.4, LID = 8.5;
const BODY = [-6, 8.3], WHOLE = 6.7, TOWER = 2.2, HEAD = [-6.95, -6.1, 3.05], OPEN = [-5.5, 6.5], END = 8.6, SLOTEND = 6.1;
const TOP = 1.55, FLAT = 0.35, STOP = HEAD[0]; // the key: how high its back is, half of a notch's floor, and where its shoulder comes to rest
const RIGHT = LOWER.map((l) => EDGE - l), WRONG = RIGHT.map((h, i) => (i === 2 ? 0.2 : h));
const TURN = 40 * PI / 180, PLAY = asin((HOLE - PIN) / EDGE); // how far it turns, and how far it gets with one pin across its edge

/** The upper edge of a key from its shoulder to its tip: flat notches with slopes of 45 degrees between them. */
function teeth(cuts) {
  const P = [[STOP, TOP], [AT[0] - FLAT - (TOP - cuts[0]), TOP]];
  cuts.forEach((h, i) => {
    P.push([AT[i] - FLAT, h], [AT[i] + FLAT, h]);
    if (i === 4) return P.push([AT[4] + FLAT + 0.2, h + 0.2], [5.9, -1.6]);
    const g = cuts[i + 1], u = (g - h + 2) / 2, y = h + u - FLAT;
    if (y <= TOP) P.push([AT[i] + u, y]); else P.push([AT[i] + FLAT + TOP - h, TOP], [AT[i + 1] - FLAT - TOP + g, TOP]);
  });
  return P;
}
/** How high a lower pin stands with the key this far out: its blunt tip touches the edge below it. */
function lift(edge, x, out) {
  let y = FLOOR;
  for (let d = -PIN; d <= PIN + 1e-9; d += 0.05) {
    const u = x + out + d; if (u < STOP || u > 5.9) continue;
    const i = edge.findIndex((p) => p[0] >= u - 1e-9), [a, b] = [edge[max(0, i - 1)], edge[i]], h = b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]);
    y = max(y, h - max(0, abs(d) - 0.3));
  }
  return y;
}
// How far out the key is at each moment, 20 to a step, and which one. Between two moments all goes straight on.
const OUT = [23, 23, 20, 16.5, 13, 11.9, 10.8, 9.7, 8.6, 7.5, 6.4, 5.3, 4.2, 3.1, 2, 1, 0, 0, 0, 0, 0, 1, 3.2, 5.6, 8.4, 12.5, 18.5, 23, 15, 11.6, 8.4, 5.6, 3.2, 1, 0, 0, 0, 0, 0, 0, 0];
const SWAP = 27, SHARE = [0.12, 0.5, 0.88, 1]; // when one key takes the place of the other, far out, and how the plug turns at the end
const ANGLE = OUT.map((_, k) => (k === 17 || k === 19 ? PLAY : k > 36 ? TURN * SHARE[k - 37] : 0));
const first = teeth(WRONG), second = teeth(RIGHT);
/** The heights of a pin at each moment: as low as it can be so that no tooth goes through it on the way to the next moment either. */
function heights(x) {
  const known = (k, out) => (k < 1.5 ? FLOOR : lift(k <= SWAP ? first : second, x, out)), H = OUT.map((o, k) => known(k, o));
  const still = OUT.map((o, k) => o === 0 || k === SWAP);
  for (let round = 0; round < 60; round++) for (let k = 2; k < 40; k++) {
    let miss = 0; for (let j = 1; j < 12; j++) { const s = j / 12; miss = max(miss, known(k + s, OUT[k] + (OUT[k + 1] - OUT[k]) * s) - H[k] - (H[k + 1] - H[k]) * s); }
    if (miss > 1e-3) { const a = !still[k], b = !still[k + 1]; if (a) H[k] = min(TOP, H[k] + miss); if (b) H[k + 1] = min(TOP, H[k + 1] + miss); }
  }
  return H;
}
const HIGH = AT.map(heights);
const now = (list, t) => { const u = min(list.length - 1, max(0, t * 20)), i = min(list.length - 2, u | 0); return list[i] + (list[i + 1] - list[i]) * (u - i); };

// ---- surfaces from flat pieces and rows of points, each with the way it looks
class Sheet {
  pos = []; nor = []; tri = [];
  /** A flat piece: an outline of [a, b] with holes, put in place by to(a, b). */
  flat(outline, to, look, holes = []) {
    const rings = [outline, ...holes].map((r) => r.map(([a, b]) => new THREE.Vector2(a, b))), all = rings.flat(), o = this.pos.length / 3, P = all.map((p) => V(...to(p.x, p.y)));
    if (THREE.ShapeUtils.isClockWise(rings[0])) rings[0].reverse(); // the triangles tell the points by their order
    const flat = rings.flat(), Q = flat.map((p) => V(...to(p.x, p.y))); P.splice(0, P.length, ...Q);
    for (const p of P) { this.pos.push(...p.toArray()); this.nor.push(...(typeof look === 'function' ? look(p) : look)); }
    this.faces(THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1)).map((f) => f.map((i) => i + o)));
    return this;
  }
  /** Rows of points: at(i, j) gives { p, n }. */
  rows(n, m, at) {
    const o = this.pos.length / 3, F = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const { p, n: w } = at(i / n, j / m); this.pos.push(...p); this.nor.push(...w); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + 1, c = a + m + 1; F.push([a, b, c], [b, c + 1, c]); }
    return this.faces(F);
  }
  faces(F) { // each turned to the side it looks to
    const v = (i) => V(...this.pos.slice(3 * i, 3 * i + 3)); for (const [a, b, c] of F) { const p = v(a), w = v(b).sub(p).cross(v(c).sub(p)); if (w.lengthSq() < 1e-14) continue; const N = this.nor; this.tri.push(...(w.x * N[3 * a] + w.y * N[3 * a + 1] + w.z * N[3 * a + 2] >= 0 ? [a, b, c] : [a, c, b])); } return this;
  }
  mesh(mat, line = null) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setIndex(this.tri); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; if (line) m.add(new THREE.Mesh(g, line)); return m; }
}
const arc = (r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const w = a + (b - a) * i / n; return [r * sin(w), r * cos(w)]; }); // [y, z], 0 looks at us and a quarter is up
/** Round the axis from angle a to b, x from x0 to x1. */
const round = (s, r, x0, x1, a, b, inside = false) => s.rows(Math.ceil((b - a) / 0.07), 1, (u, v) => { const w = a + (b - a) * u, k = inside ? -1 : 1; return { p: [x0 + (x1 - x0) * v, r * sin(w), r * cos(w)], n: [0, k * sin(w), k * cos(w)] }; });
/** The wall of an upright hole, over the angles a to b, 0 being the deepest place. */
const wall = (s, x, y0, y1, a, b) => s.rows(Math.max(3, Math.ceil((b - a) / 0.16)), 1, (u, v) => { const w = a + (b - a) * u; return { p: [x + HOLE * sin(w), y0 + (y1 - y0) * v, -HOLE * cos(w)], n: [-sin(w), 0, cos(w)] }; });
/** A plate with an outline of [x, y] from z0 to z1, its edges taken off a little at the front (f) and the back (b). */
function plate(outline, holes, z0, z1, f, b) {
  const wide = (ring, d) => ring.map((p, i) => { const q = ring[(i + ring.length - 1) % ring.length], r = ring[(i + 1) % ring.length], u = [p[0] - q[0], p[1] - q[1]], v = [r[0] - p[0], r[1] - p[1]], lu = hypot(...u), lv = hypot(...v), n = [-u[1] / lu - v[1] / lv, u[0] / lu + v[0] / lv], k = 2 / max(0.7, n[0] ** 2 + n[1] ** 2); return [p[0] + n[0] * k * d, p[1] + n[1] * k * d]; });
  const pos = [], turned = (r, ccw) => (THREE.ShapeUtils.isClockWise(r.map((p) => new THREE.Vector2(...p))) === ccw ? [...r].reverse() : r), rings = [turned(outline, true), ...holes.map((h) => turned(h, false))], put = (p, z) => pos.push(p[0], p[1], z);
  for (const r of rings) { const F = wide(r, f), B = wide(r, b), L = [[B, z0], [r, z0 + b], [r, z1 - f], [F, z1]]; for (let k = 0; k < 3; k++) { const [P, y0] = L[k], [Q, y1] = L[k + 1]; if (y1 - y0 < 1e-6) continue; r.forEach((_, i) => { const j = (i + 1) % r.length; put(P[i], y0); put(P[j], y0); put(Q[j], y1); put(P[i], y0); put(Q[j], y1); put(Q[i], y1); }); } }
  for (const [d, z, up] of [[f, z1, true], [b, z0, false]]) { const R = rings.map((r) => wide(r, d).map((p) => new THREE.Vector2(...p))), all = R.flat(); for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(R[0], R.slice(1))) for (const q of up ? [i, j, k] : [i, k, j]) pos.push(all[q].x, all[q].y, z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
const ink = (px = 1.25, color) => stroke(px, color);
const inkAt = (points, closed = true, px) => lines(chain(points.map((p) => V(...p)), closed), ink(px));

export function make() {
  const model = new THREE.Group(), all = new THREE.Group(), turns = new THREE.Group(); model.add(all); all.add(turns); all.scale.setScalar(S);
  const as = (id, o) => { o.userData.id = id; return o; }, stay = (id, ...m) => m.forEach((o) => all.add(as(id, o))), goes = (id, ...m) => m.forEach((o) => turns.add(as(id, o)));
  const face = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, envMapIntensity: 0.55 });
  const steel = paint('#aeb8c8', { metal: 0.25, rough: 0.42, coat: 0.15 }), steelCut = face('#d3dae6'), deep = face('#7f8ba1');
  const brass = paint('#d29a4a', { metal: 0.25, rough: 0.38, coat: 0.2 }), brassCut = face('#ecc27f'), brassDeep = face('#a87438'), dark = face('#6d4a26');
  const red = paint('#de5b4c', { rough: 0.4, coat: 0.35 }), blue = paint('#4f7fe0', { rough: 0.4, coat: 0.35 }), nickel = paint('#eef1f6', { metal: 0.05, rough: 0.4, coat: 0.3 }), wire = paint('#8a93a5', { metal: 0.35, rough: 0.35, coat: 0.2 }), sky = paint('#a9cdf0', { rough: 0.5, coat: 0.2 });
  const Q = PI / 2;

  // ---- the body: a round case with a tower for the springs, its front half cut away
  {
    const P = arc(OUTER, -Q, -PI - asin(sqrt(1 - (TOWER / OUTER) ** 2)), 40), c = 1.1; // [y, z] from the bottom round behind to the tower
    for (let i = 0; i <= 10; i++) { const w = i / 10 * Q; P.push([10 - c + c * sin(w), c - TOWER - c * cos(w)]); } P.push([10, 0]);
    const n = P.length, N = P.map((p, i) => { const u = P[max(0, i - 1)], v = P[min(n - 1, i + 1)], l = hypot(v[0] - u[0], v[1] - u[1]); return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l]; }); if (N[3][0] > 0) N.forEach((v) => { v[0] *= -1; v[1] *= -1; }); N[0] = [-1, 0]; N[n - 1] = [1, 0];
    const b = 0.12, s = new Sheet(), skin = (x0, side, bevel) => { const row = [[x0, bevel, -0.7], [x0 + bevel, 0, 0], [BODY[1] - b, 0, 0], [BODY[1], b, 0.7]]; for (let k = bevel ? 0 : 1; k < 3; k++) s.rows(n - 1, 1, (u, v) => { const i = Math.round(u * (n - 1)), [x, d] = row[k + v], tilt = k === 1 ? 0 : row[k && 3][2], q = sqrt(1 - tilt * tilt); return { p: [x, P[i][0] - N[i][0] * d, side * (P[i][1] - N[i][1] * d)], n: [tilt, N[i][0] * q, side * N[i][1] * q] }; }); };
    const half = (side, d) => [...P.map((p, i) => [p[0] - N[i][0] * d, side * min(0, p[1] - N[i][1] * d)]), ...arc(BORE, Q, 3 * Q, 40).map(([y, z]) => [y, side * min(0, z)])];
    skin(BODY[0], 1, b); skin(WHOLE, -1, 0); s.flat(half(1, b), (y, z) => [BODY[0], y, z], [-1, 0, 0]); for (const k of [1, -1]) s.flat(half(k, b), (y, z) => [BODY[1], y, z], [1, 0, 0]);
    const inner = new Sheet(); round(inner, BORE, ...BODY, Q, 3 * Q, true); round(inner, BORE, WHOLE, BODY[1], -Q, Q, true); for (const x of AT) wall(inner, x, BORE - 0.1, LID, -Q, Q);
    const cut = new Sheet(), flat = (ring) => { cut.flat(ring, (x, y) => [x, y, 0], [0, 0, 1]); stay('body', inkAt(ring.map(([x, y]) => [x, y, 0]))); }, l = BODY[0], r = WHOLE, w = 5.2;
    flat([[l, -OUTER + b], [l + b, -OUTER], [r, -OUTER], [r, -BORE], [l, -BORE]]);
    flat([[l, BORE], [AT[0] - HOLE, BORE], [AT[0] - HOLE, LID], [-w, LID], [-w, LID + 0.8], [w, LID + 0.8], [w, LID], [AT[4] + HOLE, LID], [AT[4] + HOLE, BORE], [r, BORE], [r, 10], [l + b, 10], [l, 10 - b]]);
    for (let i = 0; i < 4; i++) flat([[AT[i] + HOLE, BORE], [AT[i + 1] - HOLE, BORE], [AT[i + 1] - HOLE, LID], [AT[i] + HOLE, LID]]);
    cut.flat(half(-1, 0), (y, z) => [r, y, z], [-1, 0, 0]); stay('body', inkAt(half(-1, 0).map(([y, z]) => [r, y, z])));
    stay('body', s.mesh(steel, LINE), cut.mesh(steelCut)); stay('shaft', inner.mesh(deep));
    const lid = box(2 * w - 0.02, 0.78, 1.1, sky, 0.05, { line: FINE }); lid.position.set(0, LID + 0.4, -0.5); stay('cap', lid);
  }

  // ---- the plug, which turns: a round rod with a wider head, a slot along it and five holes down to the slot
  {
    const low = asin(FLOOR / EDGE), z = -0.8, s = new Sheet(), a0 = atan2(sqrt(EDGE ** 2 - z * z), z), foot = (x, r = HOLE) => Array.from({ length: 13 }, (_, i) => { const w = -Q + i / 12 * PI; return [x + r * sin(w), -r * cos(w)]; });
    round(s, EDGE, ...OPEN, a0, 2 * PI + low); // from beside the holes round behind and below to the front of the cut
    const fine = (a, b, n) => Array.from({ length: n - 1 }, (_, i) => [a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n]);
    // on top, round the mouths of the holes
    { const up = (x, q) => [x, sqrt(EDGE ** 2 - q * q), q], look = (p) => [0, p.y / EDGE, p.z / EDGE];
      const strip = (x0, x1, hole) => s.flat([[x0, z], ...fine([x0, z], [x1, z], 4), [x1, z], ...fine([x1, z], [x1, 0], 4), [x1, 0], ...(hole === null ? [] : foot(hole).reverse()), [x0, 0], ...fine([x0, 0], [x0, z], 4)], up, look);
      strip(OPEN[0], -5, null); for (const x of AT) strip(x - 1, x + 1, x); strip(5, OPEN[1], null); }
    round(s, EDGE, HEAD[1], OPEN[0], 0, 2 * PI); round(s, EDGE, OPEN[1], END - 0.1, 0, 2 * PI);
    s.rows(90, 1, (u, v) => { const w = u * 2 * PI, r = EDGE - 0.1 * v; return { p: [END - 0.1 + 0.1 * v, r * sin(w), r * cos(w)], n: [0.7, 0.7 * sin(w), 0.7 * cos(w)] }; });
    s.flat(arc(EDGE - 0.1, 0, 2 * PI, 60).slice(1), (y, q) => [END, y, q], [1, 0, 0]);
    // the head, with the keyhole: a bump in its side goes into the groove along the key
    const [x0, x1, R] = HEAD, e = 0.16, hole = [[SLOTLOW, -SLOT], [SLOTTOP, -SLOT], [SLOTTOP, SLOT], [-0.8, SLOT], [-0.8, 0.27], [-1.3, 0.27], [-1.3, SLOT], [SLOTLOW, SLOT]];
    round(s, R, x0 + e, x1, 0, 2 * PI); s.rows(90, 4, (u, v) => { const w = u * 2 * PI, q = v * Q, r = R - e + e * cos(q); return { p: [x0 + e - e * sin(q), r * sin(w), r * cos(w)], n: [-sin(q), cos(q) * sin(w), cos(q) * cos(w)] }; });
    s.flat(arc(R - e, 0, 2 * PI, 80).slice(1), (y, q) => [x0, y, q], [-1, 0, 0], [hole]);
    s.rows(90, 1, (u, v) => { const w = u * 2 * PI, r = EDGE + (R - EDGE) * v; return { p: [x1, r * sin(w), r * cos(w)], n: [1, 0, 0] }; });
    goes('plug', s.mesh(brass, LINE), inkAt(hole.map(([y, q]) => [x0 - 0.004, y, q])));
    goes('plug', lines(chain(arc(2.55, 0, 2 * PI, 80).map(([y, q]) => V(x0 - 0.004, y, q))), ink(0.8, '#8a6230')));
    const tunnel = new Sheet(); hole.forEach((p, i) => { const q = hole[(i + 1) % hole.length], v = [q[1] - p[1], -(q[0] - p[0])], l = hypot(...v); const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], k = v[0] * -(m[0] || 0.1) + v[1] * -m[1] >= 0 ? 1 : -1; tunnel.rows(1, 1, (u, t) => ({ p: [x0 + (OPEN[0] - x0) * t, p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u], n: [0, k * v[0] / l, k * v[1] / l] })); });
    // the cut faces: along the middle, the floor of the cut, and its two ends
    const cut = new Sheet(), flat = (ring, to, look) => { cut.flat(ring, to, look); goes('plug', inkAt(ring.map(([a, b]) => to(a, b)))); }, mid = (x, y) => [x, y, 0], [l, r] = OPEN;
    flat([[l, SLOTTOP], [AT[0] - HOLE, SLOTTOP], [AT[0] - HOLE, EDGE], [l, EDGE]], mid, [0, 0, 1]);
    for (let i = 0; i < 4; i++) flat([[AT[i] + HOLE, SLOTTOP], [AT[i + 1] - HOLE, SLOTTOP], [AT[i + 1] - HOLE, EDGE], [AT[i] + HOLE, EDGE]], mid, [0, 0, 1]);
    flat([[AT[4] + HOLE, SLOTTOP], [SLOTEND, SLOTTOP], [SLOTEND, FLOOR], [r, FLOOR], [r, EDGE], [AT[4] + HOLE, EDGE]], mid, [0, 0, 1]);
    const out = sqrt(EDGE ** 2 - FLOOR ** 2);
    flat([[l, SLOT], [SLOTEND, SLOT], [SLOTEND, 0], [r, 0], [r, out], [l, out]], (x, q) => [x, FLOOR, q], [0, 1, 0]);
    const bow = arc(EDGE, low, Q, 30);
    flat([[FLOOR, 0], ...bow], (y, q) => [r, y, q], [-1, 0, 0]);
    flat([...bow, [SLOTTOP, 0], [SLOTTOP, SLOT], [-0.8, SLOT], [-0.8, 0.27], [-1.3, 0.27], [-1.3, SLOT], [FLOOR, SLOT]], (y, q) => [l, y, q], [1, 0, 0]);
    // the edge, where a pin may not stand across: a stronger line
    { const x = [l, ...AT.flatMap((q) => [q - HOLE, q + HOLE]), r]; for (let i = 0; i < x.length; i += 2) goes('plug', lines(chain([V(x[i], EDGE, 0.02), V(x[i + 1], EDGE, 0.02)]), ink(2.4))); }
    // the slot and the holes, darker
    const slot = new Sheet(), half = sqrt(HOLE ** 2 - SLOT ** 2), comb = [[l, SLOTLOW], [l, SLOTTOP]]; for (const x of AT) comb.push([x - half, SLOTTOP], [x - half, FLOOR], [x + half, FLOOR], [x + half, SLOTTOP]); comb.push([SLOTEND, SLOTTOP], [SLOTEND, SLOTLOW]);
    slot.flat(comb, (x, y) => [x, y, -SLOT], [0, 0, 1]); slot.rows(1, 1, (u, v) => ({ p: [l + (SLOTEND - l) * u, SLOTLOW, -SLOT + 2 * SLOT * v], n: [0, 1, 0] })); slot.rows(1, 1, (u, v) => ({ p: [l + (SLOTEND - l) * u, SLOTLOW + (FLOOR - SLOTLOW) * v, SLOT], n: [0, 0, -1] })); slot.rows(1, 1, (u, v) => ({ p: [SLOTEND, SLOTLOW + (SLOTTOP - SLOTLOW) * u, -SLOT + SLOT * v], n: [-1, 0, 0] })); slot.rows(1, 1, (u, v) => ({ p: [SLOTEND, SLOTLOW + (FLOOR - SLOTLOW) * u, SLOT * v], n: [-1, 0, 0] }));
    const holes = new Sheet(), deepest = asin(half / HOLE); for (const x of AT) { wall(holes, x, FLOOR, EDGE, -deepest, deepest); holes.flat(Array.from({ length: 9 }, (_, i) => { const w = deepest * (i / 4 - 1); return [x + HOLE * sin(w), -HOLE * cos(w)]; }), (u, q) => [u, FLOOR, q], [0, 1, 0]); wall(holes, x, SLOTTOP, EDGE, -Q, -deepest); wall(holes, x, SLOTTOP, EDGE, deepest, Q); goes('plug', lines([...chain([V(x - half, SLOTTOP, -SLOT), V(x - half, FLOOR, -SLOT), V(x + half, FLOOR, -SLOT), V(x + half, SLOTTOP, -SLOT)])], ink(0.8))); }
    goes('plug', cut.mesh(brassCut)); goes('slot', slot.mesh(brassDeep), tunnel.mesh(dark)); goes('shaft', holes.mesh(brassDeep));
    // the arm behind, which would pull the bolt
    const ring = [];
    for (let i = 0; i <= 12; i++) { const w = i / 12 * PI; ring.push([0.8 * cos(w), 4.4 + 0.8 * sin(w)]); } const h = asin(0.8 / 1.7); for (let i = 0; i <= 30; i++) { const w = Q + h + (2 * PI - 2 * h) * i / 30; ring.push([1.7 * cos(w), 1.7 * sin(w)]); }
    const cam = solid(plate(ring, [], 0, 0.6, 0.08, 0.08), brass, { crease: 0.5 }); cam.rotation.y = Q; cam.position.x = END; goes('plug', cam);
    const screw = rod(0.8, 0.3, brass, { line: FINE }); screw.rotation.z = Q; screw.position.x = END + 0.7; goes('plug', screw);
  }

  // ---- the pins and the springs
  const tip = (l) => solid(new THREE.LatheGeometry([[1e-4, 0], [0.3, 0], [PIN, 0.3], [PIN, l - 0.08], [PIN - 0.05, l - 0.03], [0.3, l - 0.004], [1e-4, l]].map((p) => new THREE.Vector2(...p)), 40), red, { crease: 0.5 });
  const pins = AT.map((x, i) => {
    const lower = tip(LOWER[i]), upper = solid(new THREE.LatheGeometry([[1e-4, 0], [PIN - 0.07, 0], [PIN, 0.07], [PIN, UPPER - 0.1], [PIN - 0.1, UPPER], [1e-4, UPPER]].map((p) => new THREE.Vector2(...p)), 40), blue, { crease: 0.5 });
    lower.position.x = upper.position.x = x; lower.userData.copy = upper.userData.copy = i + 1; goes('lower', lower); stay('upper', upper); lower.userData.copy = upper.userData.copy = 5 - i;
    // a spring: its turns come nearer to each other when it is pushed together
    const n = 150, laps = 7, off = [], P = (L) => Array.from({ length: n + 1 }, (_, j) => { const u = j / n, w = u * laps * 2 * PI + 0.6; return V(0.37 * sin(w), 0.08 + (L - 0.16) * (0.06 * min(1, u * laps) + 0.88 * min(1, max(0, (u * laps - 1) / (laps - 2))) + 0.06 * max(0, u * laps - laps + 1)), 0.37 * cos(w)); });
    const into = thread({ pos: [], nor: [], tri: [] }, P(4), 0.085, 7), spring = threads(into, wire, FINE), base = P(4); spring.position.x = x; stay('spring', spring); spring.userData.copy = 5 - i;
    for (let j = 0; j < into.pos.length / 3; j++) off.push(into.pos[3 * j + 1] - base[(j / 7) | 0].y);
    const long = (L) => { const a = spring.geometry.attributes.position, Y = P(L); for (let j = 0; j < off.length; j++) a.array[3 * j + 1] = Y[(j / 7) | 0].y + off[j]; a.needsUpdate = true; };
    return { lower, upper, spring, long };
  });

  // ---- the two keys: the same but for the third notch
  const keys = [first, second].map((edge, which) => {
    const bow = [], [cx, cy, rx, ry] = [-10.2, -0.2, 2.2, 2.6]; for (let i = 0; i <= 44; i++) { const w = 0.62 + (2 * PI - 1.24) * i / 44; bow.push([cx + rx * cos(w), cy + ry * sin(w)]); }
    const neck = [[STOP - 0.75, 1.31], [STOP - 0.6, 2.15], [STOP, 2.15]], under = [[STOP, -2.55], [STOP - 0.6, -2.55], [STOP - 0.75, -1.71]], tipEnd = [[5.9, -1.6], [5.9, -1.85], [5.75, -2], [STOP, -2]];
    const ramp = edge.at(-2), on = (y) => ramp[0] + (5.9 - ramp[0]) * (ramp[1] - y) / (ramp[1] + 1.6), body = edge.slice(0, -1), slit = [[on(-0.85), -0.85], [STOP + 0.02, -0.85], [STOP + 0.02, -1.25], [on(-1.25), -1.25]];
    const ring = (more) => [...neck, ...body, ...more, ...tipEnd, ...under, ...[...bow].reverse()], eye = Array.from({ length: 28 }, (_, i) => { const w = i / 28 * 2 * PI; return [cx - 0.95 + 0.62 * cos(w), cy + 0.62 * sin(w)]; });
    const g = new THREE.Group(); g.add(solid(plate(ring([]), [eye], -0.4, 0.22, 0, 0.05), nickel, { crease: 0.45 }), solid(plate(ring(slit), [eye], 0.22, 0.4, 0.05, 0), nickel, { crease: 0.45 }));
    for (const z of [-0.405, 0.405]) g.add(lines(chain(bow.map(([x, y]) => V(cx + (x - cx) * 0.85, cy + (y - cy) * 0.85, z))), ink(0.8, '#8c95a6')));
    goes(['key', 'key2'][which], g); return g;
  });

  // ---- mirrored, so that the key comes in from the right
  { const done = new Set(), flip = (list, k = 3) => { if (done.has(list)) return; done.add(list); for (let i = 0; i < list.length; i += k) list[i] *= -1; };
    model.traverse((o) => {
      o.position.x *= -1; o.rotation.y *= -1; o.rotation.z *= -1; if (!o.isMesh) return; const g = o.geometry, A = g.attributes;
      if (g.isInstancedBufferGeometry) { for (const n of ['a', 'a1']) flip(A[n].data.array); return; }
      flip(A.position.array); if (A.normal) flip(A.normal.array); if (done.has(g)) return; done.add(g);
      if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; }
      else for (const a of [A.position, A.normal]) if (a) for (let i = 0; i < a.array.length; i += 9) for (let k = 0; k < 3; k++) [a.array[i + k], a.array[i + 3 + k]] = [a.array[i + 3 + k], a.array[i + k]];
    }); }

  // places are said as the model was built, and mirrored too
  const p = (x, y, z) => V(-x, y, z).multiplyScalar(S), swung = (t, x, y, z) => { const a = now(ANGLE, t); return p(x, y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)); };
  const high = (t, i) => now(HIGH[i], t);
  return {
    model, steps: 2, floor: -4.3 * S - 0.55, view: { yaw: 0.5, pitch: 0.27, dist: 29.5, look: V(1.5 * S, 2.7 * S, 0), reach: 7.6 }, times: [3400, 8000],
    lit: { upper: 0.1, lower: 0.12, key: 0.12, key2: 0.12 },
    small: {
      cap: { at: p(-3, LID + 0.4, 0.06), room: 0.4 }, shaft: { at: p(-3.35, 6.9, -0.1), room: 0.3 },
      // its mouth while no key is in it, then its far end, which no key fills
      slot: { at: (t) => (t < 0.15 ? p(HEAD[0], 0.4, 0) : swung(t, 5.6, 1.3, -SLOT)), room: 0.4, beside: [150, 128], whole: [[0, 0.02]] },
    },
    simplified: 'The front half of the body and a quarter of the plug are cut away. The pins, the springs and the keys are left whole. The gaps are drawn wider than they are. The bolt is left out. Only the arm that pulls it shows, at the back end of the plug. A real plug turns farther than this one.',
    pose(t) {
      const k = t * 20; turns.rotation.x = now(ANGLE, t);
      keys[0].visible = k > 1.9 && k < SWAP - 0.6; keys[1].visible = k > SWAP + 0.4;
      const out = now(OUT, t); keys[0].position.x = k < 0.5 || k > SWAP + 0.5 ? 0 : out; keys[1].position.x = k < SWAP - 0.5 ? 0 : out; // unseen, a key waits in its place
      pins.forEach((q, i) => { const y = high(t, i); q.lower.position.y = y; q.upper.position.y = y + LOWER[i]; q.spring.position.y = y + LOWER[i] + UPPER; q.long(LID - y - LOWER[i] - UPPER); });
    },
    names(t) {
      const out = now(OUT, t), i = t < 1.02 ? 1 : 2; // the second step is about the third pin
      const bow = swung(t, -9.2 - out, -0.2, 0.4);
      return [
        { id: 'body', at: p(5.9, 6.2, 0), dx: -130, dy: -70, near: 15 },
        { id: 'plug', at: swung(t, OPEN[1], 0.2, 1.3), dx: -170, dy: 30, near: 14 },
        { id: 'key', at: bow, dx: 60, dy: 110, near: 15 },
        { id: 'key2', at: bow, dx: 60, dy: 110, near: 15 },
        { id: 'lower', at: swung(t, AT[i], high(t, i) + (i === 2 ? 0.65 : 1.3), PIN), dx: -60, dy: 175, near: 9 },
        { id: 'upper', at: p(0, high(t, 2) + LOWER[2] + 2.2, PIN), dx: 200, dy: -60, near: 10 },
        { id: 'spring', at: p(-4.15, 7.6, 0.35), dx: 150, dy: -60, near: 10 },
      ];
    },
  };
}
