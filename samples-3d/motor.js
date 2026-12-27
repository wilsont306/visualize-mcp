import { THREE, C, INK, V, paint, metal, box, rod, tube, sector, print, arrow, solid, along, FINE } from './kit.js';
const { PI } = Math;
export function motor() {
  const model = new THREE.Group(), turning = new THREE.Group(); model.add(turning); const FLOOR = -3.15;
  // the board, and the two stands that hold the shaft
  const board = box(9.6, 0.36, 8.2, paint(C.wood, { rough: 0.7, coat: 0.1 }), 0.14); board.position.set(0.3, FLOOR + 0.18, 0.85); model.add(board);
  for (const z of [-2.75, 2.32]) { const post = box(0.5, 2.95, 0.26, paint(C.steel), 0.1); post.position.set(0, FLOOR + 1.8, z); const cap = rod(0.42, 0.34, paint(C.steel)); cap.rotation.x = PI / 2; cap.position.set(0, 0, z); model.add(post, cap); }
  // the two magnets, bent round the coil, each on its foot
  for (const [side, color, letter] of [[-1, C.red, 'N'], [1, C.blue, 'S']]) {
    const a = side < 0 ? PI : 0, w = 0.6, m = sector(2.32, 3.5, a - w, a + w, 3.3, paint(color, { rough: 0.42, coat: 0.5 }), 0.1); model.add(m);
    const p = print(letter, 1.15, { color: '#fff', weight: 800 }); p.position.set(side * 2.93, 0, 1.67); model.add(p);
    const top = print(letter, 0.9, { color: '#fff', weight: 800 }); top.visible = false; model.add(top);
    const foot = box(1.3, 1.5, 2.7, paint('#dfe5ee'), 0.1); foot.position.set(side * 3.05, FLOOR + 1.05, 0); model.add(foot);
  }
  // the shaft
  const shaft = rod(0.2, 7.2, metal(C.steel)); shaft.rotation.x = PI / 2; shaft.position.z = 0.6; turning.add(shaft);
  // the coil: seven turns of wire, and a sleeve on each of its two sides
  const X = 1.78, Z = 1.95, r = 0.085;
  const loop = (x, z, y) => { const c = 0.34, p = new THREE.CurvePath(), at = (a, b) => V(a, y, b); const L = (a, b) => p.add(new THREE.LineCurve3(a, b)), Q = (a, b, d) => p.add(new THREE.QuadraticBezierCurve3(a, b, d)); L(at(-x + c, -z), at(x - c, -z)); Q(at(x - c, -z), at(x, -z), at(x, -z + c)); L(at(x, -z + c), at(x, z - c)); Q(at(x, z - c), at(x, z), at(x - c, z)); L(at(x - c, z), at(-x + c, z)); Q(at(-x + c, z), at(-x, z), at(-x, z - c)); L(at(-x, z - c), at(-x, -z + c)); Q(at(-x, -z + c), at(-x, -z), at(-x + c, -z)); return p; };
  const copper = metal(C.copper); for (const [i, y] of [[0, -0.17], [0, 0], [0, 0.17], [1, -0.17], [1, 0], [1, 0.17], [2, 0]]) turning.add(tube(loop(X - i * 0.17, Z - i * 0.17, y), r, copper, { closed: true, n: 220 }));
  const A = paint(C.yellow, { rough: 0.45, coat: 0.4 }), B = paint(C.violet, { rough: 0.45, coat: 0.4 });
  for (const [x, m] of [[X - 0.13, A], [-X + 0.13, B]]) { const s = box(0.62, 0.62, 2.7, m, 0.2); s.position.x = x; turning.add(s); }
  // the split ring: half for each side, a gap between, on a core that carries no current
  const ring = new THREE.Group(); ring.position.z = 3.05; turning.add(ring); const g = 0.17;
  ring.add(sector(0.5, 0.92, g, PI - g, 0.95, A, 0.05), sector(0.5, 0.92, PI + g, 2 * PI - g, 0.95, B, 0.05)); const core = rod(0.5, 1.12, paint(C.cream)); core.rotation.x = PI / 2; ring.add(core);
  const lead = (s, m) => tube([V(s * (X - 0.3), 0, Z), V(s * 1.15, 0.02 * s, 2.1), V(s * 0.78, s * 0.3, 2.42), V(s * 0.42, s * 0.62, 2.62)], 0.085, m, { n: 60 }); turning.add(lead(1, A), lead(-1, B));
  // the brushes, each pressed on the ring by a spring, in a brass sleeve
  const coal = paint(C.graphite, { rough: 0.75, coat: 0 }), brass = metal(C.brass);
  for (const s of [1, -1]) {
    const b = box(0.52, 0.72, 0.6, coal, 0.05); b.position.set(0, s * 1.3, 3.05); model.add(b);
    const pts = []; for (let i = 0; i <= 90; i++) { const a = (i / 90) * 5 * 2 * PI; pts.push(V(Math.cos(a) * 0.17, s * (1.68 + (i / 90) * 0.5), 3.05 + Math.sin(a) * 0.17)); } model.add(tube(pts, 0.035, metal(C.steel), { n: 260 }));
    const cap = box(0.72, 0.2, 0.8, brass, 0.06); cap.position.set(0, s * 2.24, 3.05); model.add(cap);
  }
  const arm = box(0.2, 5.2, 0.34, paint(C.cream), 0.08); arm.position.set(-0.52, -0.42, 3.05); model.add(arm); for (const s of [1, -1]) { const h = box(0.5, 0.2, 0.34, paint(C.cream), 0.06); h.position.set(-0.4, s * 2.24, 3.05); model.add(h); }
  // the battery and its wires
  const cell = new THREE.Group(); cell.position.set(3.0, FLOOR + 1.0, 3.7); const shell = rod(0.62, 2.1, paint('#2f3a55', { rough: 0.35, coat: 0.6 }), undefined, 0.08), end = rod(0.625, 0.62, metal(C.copper), undefined, 0.08), nib = rod(0.2, 0.2, metal(C.steel)); shell.rotation.z = end.rotation.z = nib.rotation.z = PI / 2; end.position.x = -0.78; nib.position.x = -1.18; cell.add(shell, end, nib); model.add(cell);
  const plus = print('+', 0.8, { weight: 800 }), minus = print('–', 0.8, { color: '#fff', weight: 800 }); plus.position.set(-0.78, 0.02, 0.64); minus.position.set(0.62, 0.02, 0.64); cell.add(plus, minus);
  const top = V(0.36, 2.24, 3.05), plusEnd = V(1.72, FLOOR + 1.0, 3.7), W1 = [plusEnd, V(1.45, FLOOR + 1.05, 3.8), V(1.32, -1.2, 3.75), V(1.36, 0.8, 3.6), V(1.1, 2.0, 3.25), top], W2 = [V(4.05, FLOOR + 1.0, 3.7), V(4.45, FLOOR + 0.9, 3.85), V(4.1, FLOOR + 0.47, 4.6), V(2.2, FLOOR + 0.45, 4.65), V(0.95, FLOOR + 0.55, 4.0), V(0.55, -2.5, 3.3), V(0.3, -2.24, 3.05)];
  model.add(tube(W1, 0.1, paint(C.red)), tube(W2, 0.1, paint(C.navy)));
  // what flows: arrowheads on the wire; what pushes: a green arrow on each side
  const tip = () => solid(new THREE.ConeGeometry(0.23, 0.5, 28), paint('#ffffff', { rough: 0.4 }), { crease: 0.5 }); const flow = [];
  const run = (curve, n, into) => { for (let i = 0; i < n; i++) { const m = tip(); into.add(m); flow.push({ m, curve, u: (i + 0.5) / n }); } };
  const c1 = new THREE.CatmullRomCurve3(W1, false, 'centripetal'); run(c1, 2, model); run(new THREE.CatmullRomCurve3([...W2].reverse(), false, 'centripetal'), 2, model);
  const inA = new THREE.LineCurve3(V(X - 0.13, 0.42, 1.0), V(X - 0.13, 0.42, -1.0)), inB = new THREE.LineCurve3(V(-X + 0.13, 0.42, -1.0), V(-X + 0.13, 0.42, 1.0)); const onA = tip(), onB = tip(); turning.add(onA, onB);
  const push = paint(C.green, { rough: 0.45, coat: 0.4 }), up = arrow(V(0, 0, 0), V(0, 1.75, 0), push, { r: 0.2, head: 0.46, long: 0.72 }), down = arrow(V(0, 0, 0), V(0, -1.75, 0), push, { r: 0.2, head: 0.46, long: 0.72 }); model.add(up, down);
  const put = (m, curve, u, back) => { m.position.copy(curve.getPointAt(u)); m.quaternion.setFromUnitVectors(V(0, 1, 0), curve.getTangentAt(u).multiplyScalar(back ? -1 : 1)); };
  let slide = 0; const angle = (t) => along([[0, 0], [2, 0], [4, -90], [6, -145], [8, -180]], t) * PI / 180;
  const yellow = V(0, 0, 0), violet = V(0, 0, 0);
  return { model, floor: FLOOR, view: { yaw: 0.3, pitch: 0.68, dist: 21.5, look: V(0.3, -1.15, 1.0), reach: 6.5 }, runs: (s) => (slide = (s * 0.12) % 1),
    pose(t) { const a = angle(t); turning.rotation.z = a; const on = Math.abs(Math.cos(a)) > 0.2; const live = t > 0.5; for (const f of flow) { put(f.m, f.curve, (f.u + slide) % 1); f.m.visible = on && live; }
      const swapped = Math.cos(a) < 0; for (const [m, c] of [[onA, inA], [onB, inB]]) { const u = 0.5; put(m, c, u, swapped); m.position.y = 0.44 * (swapped ? -1 : 1); m.visible = on && live; }
      const c = Math.cos(a), s = Math.sin(a); yellow.set(X * c, X * s, 0.2); violet.set(-X * c, -X * s, 0.2); const [left, right] = swapped ? [yellow, violet] : [violet, yellow]; up.position.set(left.x, left.y + 0.5, 0.35); down.position.set(right.x, right.y - 0.5, 0.35); up.visible = down.visible = on && live; },
    names(t) { const p = t < 1.9 ? 0 : t < 3.9 ? 1 : t < 5.9 ? 2 : t < 7.9 ? 3 : 4; const ringAt = V(0.55, 0.62, 3.55), brush = V(0.1, 1.35, 3.36); const a = angle(t), yl = V(X * Math.cos(a), X * Math.sin(a), 1.15), vi = V(-X * Math.cos(a), -X * Math.sin(a), 1.15);
      return [[{ at: yl, text: 'Yellow side', dx: -4, dy: -112 }, { at: vi, text: 'Violet side', dx: -96, dy: -92 }, { at: ringAt, text: 'Split ring', dx: -150, dy: 58 }], [{ at: brush, text: 'Brush', dx: 84, dy: -52, now: 1 }, { at: left(yl, 0), text: 'Pushed down', dx: 150, dy: 64 }, { at: left(vi, 1), text: 'Pushed up', dx: -100, dy: -40 }], [{ at: V(0, 0.93, 3.5), text: 'Gap: no current', dx: 130, dy: -40, now: 1 }], [{ at: brush, text: 'Brush now on the violet half', dx: 150, dy: -52, now: 1 }], [{ at: brush, text: 'Brush', dx: 84, dy: -52 }, { at: yl, text: 'Yellow side', dx: -112, dy: -60 }, { at: vi, text: 'Violet side', dx: 118, dy: -50 }]][p]; } };
}
const left = (v, up) => v.clone().add(V(0, up ? 1.3 : -1.3, -0.8));
