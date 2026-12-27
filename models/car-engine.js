// One cylinder of a petrol engine, cut open through its middle: the front half of the block, the head and the pan is gone. The valves, the
// plug, the piston and the rod are whole, but for the front of the piston's skirt, so that one sees the rod swing on its pin. The front half
// of the crankshaft is gone too, cut through the crank pin. y is up, the crankshaft lies along z, its axis at 0. All turns clockwise.
// 0 the piston goes down and draws in, 1 bottom, 2 halfway up, 3 top and fire, 4 halfway down, 5 bottom, 6 halfway up again.
import { THREE, V, LINE, FINE, paint, solid, box, arrow, along } from './kit/kit.js';
import { bent } from './kit/parts.js';
import { thread, threads } from './kit/solids.js';
import { Sheet, plate, soft, inkAt } from './kit/sheet.js';
const { PI, cos, sin, sqrt, asin, atan2, hypot, max, min, abs, round } = Math;

const THROW = 1.75, ROD = 5.2, CROWN = 1.02; // crank, rod, and from the wrist pin up to the top of the piston
const BORE = 1.95, LINER = 2.27, DECK = 8.25, ROOF = 0.9, PEAK = 8.98; // the cylinder, and the room over it: two slopes and a flat bit for the plug
const TILT = atan2(ROOF, BORE), S = sin(TILT), C = cos(TILT), SEAT = [1.043, DECK + (BORE - 1.043) * ROOF / BORE]; // the valves stand square to the slopes
const LIFT = 0.5, PORT = 9.6, MOUTH = 4.3, GAP = V(0, 8.86, 0);
const top = (x) => min(PEAK, DECK + (BORE - abs(x)) * ROOF / BORE);

// ---- how it moves: the crank's angle from the top, the valves, the fire
const turned = (t) => along([[0, 90], [0.8, 180], [1, 180]], t) + (t <= 1 ? 0 : t < 2 ? 90 * (t - 1) : 90) + (t <= 2 ? 0 : t < 2.5 ? 180 * (t - 2) : 90) + (t <= 3 ? 0 : 90 * (t - 3));
export const angle = (t) => turned(t) * PI / 180;
export const wristAt = (t) => { const a = angle(t); return THROW * cos(a) + sqrt(ROD ** 2 - (THROW * sin(a)) ** 2); };
export const crownAt = (t) => wristAt(t) + CROWN;
export const lifts = { intake: (t) => LIFT * along([[0, 1], [0.62, 1], [0.95, 0]], t), exhaust: (t) => LIFT * along([[4.15, 0], [4.55, 1]], t) };
export const SHAPES = { SEAT, S, C, top, LIFT, PEAK };

const ring = (cx, cy, r, a = 0, b = 2 * PI, n = 40) => Array.from({ length: n + (b - a > 6.28 ? 0 : 1) }, (_, i) => { const w = a + (b - a) * i / n; return [cx + r * cos(w), cy + r * sin(w)]; });
/** An outline as three.js turns it with its skin outward: the way round it that keeps the axis on its left. */
const upward = (P) => (P.reduce((s, [r, y], i) => { const [q, z] = P[(i + 1) % P.length]; return s + r * z - q * y; }, 0) < 0 ? [...P].reverse() : P);
const noise = (x, y) => (sin(2.1 * x + 1.7 * sin(1.3 * y + 0.4)) + sin(2.6 * y + 1.9 * sin(1.1 * x + 2)) + 0.6 * sin(4.3 * x - 3.1 * y + 1)) / 2.6;
const Q = PI / 2;
const turnY = (points, mat, o = {}, n = 48) => solid(new THREE.LatheGeometry(upward(points).map(([r, y]) => new THREE.Vector2(max(r, 1e-4), y)), n), mat, { crease: 0.5, ...o });

export function make() {
  const model = new THREE.Group(), stay = (id, ...m) => { for (const o of m) { o.userData.id = id; model.add(o); } };
  const group = (...more) => { const g = new THREE.Group(); model.add(g); return Object.assign(g, { own: (id, ...m) => { for (const o of m) { o.userData.id = id; g.add(o); } return g; } }); };
  const face = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, envMapIntensity: 0.55 });
  const iron = paint('#a3aec0', { metal: 0.2, rough: 0.5, coat: 0.1 }), ironCut = face('#d5dce7'), ironIn = face('#b9c2d0'), alloy = paint('#e6d3a8', { metal: 0.05, rough: 0.5, coat: 0.15 }), alloyCut = face('#f8eed6'), sleeve = face('#eef2f8'), sleeveCut = face('#ffffff');
  const cream = paint('#ecdcb8', { metal: 0.05, rough: 0.4, coat: 0.3 }), creamCut = face('#fbf3df'), creamIn = face('#d3c096'), steelBlue = paint('#7690aa', { metal: 0.15, rough: 0.4, coat: 0.25 }), violet = paint('#9284de', { metal: 0.12, rough: 0.4, coat: 0.25 }), violetCut = face('#cfc7f6');
  const green = paint('#43a680', { metal: 0.1, rough: 0.35, coat: 0.35 }), steel = paint('#c3ccd9', { metal: 0.35, rough: 0.35, coat: 0.2 }), dark = paint('#66718a', { metal: 0.3, rough: 0.4, coat: 0.2 }), china = paint('#fbfbf9', { rough: 0.25, coat: 0.6 }), soot = face('#a99a86');
  const flat = (s, line, look = [0, 0, 1], z = 0) => { s.flat(line, (x, y) => [x, y, z], look); return inkAt(line.map(([x, y]) => [x, y, z + 0.004])); };
  const both = (line) => [line, line.map(([x, y]) => [-x, y]).reverse()];

  // ---- the block: two walls with water between, the smooth tube in the middle, and the room for the crank below
  const J = [2.98, 3.3, 7.72], WALL = 3.32, SPLIT = -1.15; // the water's outer side, its bottom and its top; the wall's; where the pan begins
  const hull = [[WALL, DECK], [WALL, 5.6], [WALL - 0.04, 3], [WALL + 0.1, 1.2, 1], [WALL + 0.1, SPLIT + 0.2, 0.05], [WALL + 0.42, SPLIT + 0.2, 0.05], [WALL + 0.42, SPLIT]];
  const room = [[2.95, SPLIT], [2.95, 1.55, 0.9], [LINER, 2.6, 0.25], [LINER, 2.7]];
  const cut = new Sheet(), inside = new Sheet(), outside = new Sheet(), tubeCut = new Sheet(), tubeIn = new Sheet(), wet = new Sheet(), back = -3.1, deep = -2.35;
  for (const side of [1, -1]) {
    const m = (l) => l.map(([x, y, r]) => [side * x, y, r]);
    stay('block', flat(cut, soft(m([...hull, ...room.slice(0, -1), [LINER, J[1]], [J[0], J[1], 0.3], [J[0], J[2], 0.3], [LINER, J[2]], [LINER, DECK]]))));
    stay('liner', flat(tubeCut, m([[BORE, DECK], [LINER, DECK], [LINER, 2.5], [BORE + 0.08, 2.5], [BORE, 2.6]])));
    const pond = soft(m([[LINER, J[1]], [J[0], J[1], 0.3], [J[0], J[2], 0.3], [LINER, J[2]]])); stay('water', flat(wet, pond, [0, 0, 1], -0.02));
    for (const [x, y, l] of [[2.5, 6.9, 0.3], [2.7, 6.2, 0.26], [2.45, 5.5, 0.3], [2.68, 4.8, 0.28], [2.5, 4.1, 0.26]]) stay('water', inkAt(Array.from({ length: 9 }, (_, i) => [side * (x + l * (i / 8 - 0.5)), y + 0.05 * sin(i / 8 * 2 * PI), 0]), false, 1.1, '#e6f1ff'));
    inside.wall(soft(m(room), false), 0, deep, -side);
    outside.wall(soft(m(hull), false), 0, back, -side);
    outside.flat(m([[WALL + 0.42, SPLIT], [WALL + 0.42, SPLIT + 0.2], [WALL, SPLIT + 0.2], [WALL, SPLIT]]), (x, y) => [x, y, back], [0, 0, -1]);
  }
  const whole = soft([...hull, ...[...hull].reverse().map(([x, y, r]) => [-x, y, r])]);
  outside.flat(whole, (x, y) => [x, y, back], [0, 0, -1]);
  outside.flat([[-WALL, 0], [-WALL, back], [WALL, back], [WALL, 0], ...ring(0, 0, LINER, 0, PI).map(([x, z]) => [x, -z])], (x, z) => [x, DECK, z], [0, 1, 0]);
  tubeIn.rows(44, 1, (u, v) => { const w = u * PI; return { p: [BORE * cos(w), 2.5 + (DECK - 2.5) * v, -BORE * sin(w)], n: [-cos(w), 0, sin(w)] }; });
  tubeIn.rows(44, 1, (u, v) => { const w = u * PI, r = LINER; return { p: [r * cos(w), 2.5 + 0.6 * v, -r * sin(w)], n: [cos(w), 0, -sin(w)] }; });
  const rear = new Sheet(); rear.flat(soft([[-2.95, SPLIT - 2.2], [2.95, SPLIT - 2.2], ...room.slice(1), ...room.slice(1).reverse().map(([x, y, r]) => [-x, y, r])]), (x, y) => [x, y, deep], [0, 0, 1]);
  stay('block', outside.mesh(iron, LINE), cut.mesh(ironCut), inside.mesh(ironIn)); stay('wall', rear.mesh(ironIn)); stay('water', wet.mesh(face('#5a95ea'))); stay('liner', tubeIn.mesh(sleeve), tubeCut.mesh(sleeveCut));
  // on its back: plugs that close the water's room, ribs, and the bearing the crankshaft comes out of
  const plug = (x, y, r, mat, z = back) => { const o = turnY([[0, 0.04], [r - 0.12, 0.04], [r - 0.08, 0.1], [r, 0.1], [r, 0], [0, 0]], mat, { line: FINE }); o.rotation.x = -PI / 2; o.position.set(x, y, z); return o; };
  stay('block', plug(-1.3, 5.6, 0.62, steel), plug(1.3, 5.6, 0.62, steel));
  for (const x of [-2.6, 0, 2.6]) { const o = box(0.16, 4.2, 0.2, iron, 0.05, { line: FINE }); o.position.set(x, 5.2, back); stay('block', o); }
  for (const x of [-1, 1]) for (const z of [-0.5, -1.5, -2.6]) { const o = solid(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 6), steel, { line: FINE }); o.position.set(x * (WALL + 0.27), SPLIT + 0.26, z); stay('block', o); }
  { const o = turnY([[0.66, 0], [1.02, 0], [1.02, 0.22], [0.96, 0.28], [0.66, 0.28]], iron, {}); o.rotation.x = PI / 2; o.position.z = deep; const p = turnY([[0.66, 0], [1.1, 0], [1.1, 0.2], [0.66, 0.2]], iron, {}); p.rotation.x = -PI / 2; p.position.z = back; stay('block', o, p); }

  // ---- the pan under it
  { const out = [[WALL + 0.42, SPLIT], [WALL + 0.42, SPLIT - 0.18, 0.04], [WALL - 0.05, SPLIT - 0.18, 0.1], [WALL - 0.25, -3.3, 0.55]], inn = [[2.95, SPLIT], [2.9, -3.08, 0.4]], mir = (l) => [...l].reverse().map(([x, y, r]) => [-x, y, r]);
    const c = new Sheet(), i = new Sheet(), o = new Sheet(); stay('pan', flat(c, soft([...out, ...mir(out), ...inn.map(([x, y, r]) => [-x, y, r]), ...mir(inn).map(([x, y, r]) => [-x, y, r])])));
    i.wall(soft([...inn, ...mir(inn)], false), 0, deep, 1); const w = soft([...out, ...mir(out)]); o.wall(w, 0, back, -1); o.flat(w, (x, y) => [x, y, back], [0, 0, -1]);
    stay('pan', c.mesh(creamCut), i.mesh(face('#d8c79f')), o.mesh(alloy, LINE)); }

  // ---- the head: two curved ports, each from its valve's seat to the side
  const way = (r) => { // the middle of a port and the way it goes: up along the valve, round, and out to the side
    const P = [], R = 1.02, a0 = PI / 2 - TILT, l = 0.36; for (let i = 0; i < 4; i++) P.push([SEAT[0] + S * l * i / 4, SEAT[1] + C * l * i / 4, S, C, i === 0 ? r + 0.1 : i === 1 ? r + 0.03 : r]);
    const c = [SEAT[0] + S * l + R * C, SEAT[1] + C * l - R * S]; for (let i = 0; i <= 12; i++) { const a = a0 * (1 - i / 12); P.push([c[0] - R * sin(a), c[1] + R * cos(a), cos(a), sin(a), r]); } for (let i = 1; i <= 8; i++) P.push([P[15][0] + (MOUTH - P[15][0]) * i / 8, P[15][1], 1, 0, r + 0.02 * i / 8]); return P; };
  const PATH = { intake: way(0.58), exhaust: way(0.53) }, up = (P) => P.map(([x, y, dx, dy, r]) => [x - dy * r, y + dx * r]), low = (P) => P.map(([x, y, dx, dy, r]) => [x + dy * r, y - dx * r]), left = (l) => l.map(([x, y, r]) => [-x, y, r]);
  const at2 = SEAT[0] + 2.45 * S, at3 = SEAT[1] + 2.45 * C, skyline = [[MOUTH, 10.7, 0.22], [at2 + 0.55 * C, at3 - 0.55 * S, 0.06], [at2 - 0.55 * C, at3 + 0.55 * S, 0.06], [0.62, 11.14, 0.08], [0.62, 10.34]], foot = [[MOUTH, DECK + 0.32], [WALL + 0.15, DECK + 0.32, 0.12], [WALL + 0.1, DECK]];
  { const c = new Sheet(), o = new Sheet(), z = -3.3;
    for (const [P, m] of [[PATH.intake, (l) => l], [PATH.exhaust, left]]) stay('head', flat(c, soft(m([...low(P), ...foot, [BORE, DECK]]))));
    const [a, b] = [PATH.intake, PATH.exhaust]; stay('head', flat(c, soft([...up(a), ...skyline, ...left([...skyline].reverse()), ...left(up(b).reverse()), [-0.31, PEAK], [0.31, PEAK]])));
    const line = soft([...foot.slice().reverse(), ...skyline, ...left([...skyline].reverse()), ...left(foot)]); for (const part of [line.slice(line.findLastIndex(([x, y]) => x === MOUTH && y < 9.5) + 1, line.findIndex(([x]) => x < -MOUTH + 1e-6) + 1), line.slice(0, line.findIndex(([x, y]) => x === MOUTH && y < 9.5) + 1), line.slice(line.findLastIndex(([x, y]) => x === -MOUTH && y < 9.5))]) o.wall(part, 0, z, 1);
    for (const [m, r] of [[1, PATH.intake.at(-1)[4]], [-1, PATH.exhaust.at(-1)[4]]]) o.flat([[0, DECK + 0.32], [z, DECK + 0.32], [z, 10.48], [0, 10.48], ...ring(0, PORT, r, -Q, Q, 24).reverse().map(([q, y]) => [-q, y])], (q, y) => [m * MOUTH, y, q], [m, 0, 0]); o.flat(line, (x, y) => [x, y, z], [0, 0, -1]);
    stay('head', c.mesh(alloyCut), o.mesh(alloy, LINE));
    for (const [P, m, mat, id] of [[PATH.intake, 1, face('#c9d3e4'), 'head'], [PATH.exhaust, -1, soot, 'head']]) {
      const s = new Sheet(); s.rows(P.length - 1, 16, (u, v) => { const [x, y, dx, dy, r] = P[round(u * (P.length - 1))], w = v * PI, n = [-dy * cos(w), dx * cos(w), -sin(w)]; return { p: [m * (x + r * n[0]), y + r * n[1], r * n[2]], n: [-m * n[0], -n[1], -n[2]] }; }); stay(id, s.mesh(mat));
      // the mouth: a flange round it, with two bolts
      const r = P.at(-1)[4], f = new Sheet(), arc = (q, k) => ring(0, PORT, q, -PI / 2, PI / 2, 24).map(([a1, b1]) => [k * a1, b1]), rim = [...arc(r, 1), ...arc(r + 0.24, 1).reverse()];
      f.flat(rim, (q, y) => [m * (MOUTH + 0.12), y, -q], [m, 0, 0]); for (const [q, k] of [[r, -1], [r + 0.24, 1]]) f.rows(24, 1, (u, v) => { const w = -PI / 2 + u * PI; return { p: [m * (MOUTH + 0.12 * v), PORT + q * sin(w), -q * cos(w)], n: [0, k * sin(w), -k * cos(w)] }; }); stay('head', f.mesh(alloy, LINE));
      const e = new Sheet(); for (const k of [1, -1]) stay('head', flat(e, [[MOUTH, r], [MOUTH + 0.12, r], [MOUTH + 0.12, r + 0.24], [MOUTH, r + 0.24]].map(([x, y]) => [m * x, PORT + k * y]))); stay('head', e.mesh(alloyCut));
    }
    // the thin sheet between the head and the block, and the bolts that hold them together
    for (const s of [1, -1]) stay('head', inkAt([[s * (BORE + 0.02), DECK, 0.006], [s * (WALL + 0.08), DECK, 0.006]], false, 2.6));
    for (const s of [1, -1]) for (const q of [-1.0, -2.6]) { const b1 = solid(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 6), steel, { line: FINE }); b1.position.set(s * 3.45, 10.82, q); stay('head', b1); } }

  // ---- the valves, with their springs
  const valve = (id, m, r) => {
    const g = group(), cap = `cap${id === 'intake' ? 'in' : 'out'}`; g.rotation.z = -m * TILT; const goes = new THREE.Group(), own = (name, o) => { o.userData.id = name; goes.add(o); }; g.add(goes); g.position.set(m * SEAT[0], SEAT[1], 0);
    own(id, turnY([[0, -0.07], [r - 0.03, -0.07], [r, -0.03], [r, 0.03], [r - 0.12, 0.13], [r * 0.6, 0.2], [r * 0.36, 0.34], [0.17, 0.56], [0.115, 0.86], [0.115, 3.8], [0.09, 3.84], [0, 3.84]], green, { crease: 0.7 }));
    own(cap, turnY([[0.12, 3.44], [0.42, 3.44], [0.47, 3.49], [0.47, 3.56], [0.3, 3.62], [0.24, 3.7], [0.12, 3.7]], steel, { line: FINE }));
    const o = m * 1; g.own('head', turnY([[0.12, 1.12], [0.21, 1.12], [0.21, 2.62], [0.17, 2.68], [0.12, 2.68]], dark, { line: FINE }));
    const coil = (L) => Array.from({ length: 111 }, (_, i) => { const u = i / 110, w = u * 4.4 * 2 * PI; return V(0.35 * sin(w) * o, 2.51 + (L - 0.1) * u, 0.35 * cos(w)); }), into = thread({ pos: [], nor: [], tri: [] }, coil(0.95), 0.05, 7), spring = threads(into, steel, FINE), base = coil(0.95), off = Array.from({ length: into.pos.length / 3 }, (_, j) => into.pos[3 * j + 1] - base[(j / 7) | 0].y); g.own(cap, spring);
    return (d) => { goes.position.y = -d; const a = spring.geometry.attributes.position, Y = coil(0.95 - d); off.forEach((q, j) => (a.array[3 * j + 1] = Y[(j / 7) | 0].y + q)); a.needsUpdate = true; };
  };
  const open = { intake: valve('intake', 1, 0.72), exhaust: valve('exhaust', -1, 0.66) };

  // ---- the plug: white china, a metal shell with a thread, and two electrodes with a gap
  stay('plug', turnY([[0, 10.8], [0.33, 10.8], [0.33, 11.1], ...[0, 1, 2, 3].flatMap((i) => [[0.25, 11.16 + 0.2 * i], [0.31, 11.22 + 0.2 * i], [0.31, 11.28 + 0.2 * i], [0.25, 11.34 + 0.2 * i]]), [0.23, 12.05], [0.2, 12.1], [0, 12.1]], china, { crease: 0.6 }));
  stay('shell', turnY([[0, 12.1], [0.13, 12.1], [0.13, 12.18], [0.09, 12.24], [0.09, 12.3], [0.14, 12.36], [0.14, 12.46], [0.1, 12.5], [0, 12.5]], steel, { line: FINE }), turnY([[0, 10.34], [0.4, 10.34], [0.4, 10.42], [0.36, 10.44], [0, 10.44]], dark, { line: FINE }), turnY([[0, 10.72], [0.4, 10.72], [0.36, 10.84], [0, 10.86]], steel, { line: FINE }));
  { const hex = solid(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 6), steel, { crease: 0.3 }); hex.position.y = 10.6; hex.rotation.y = PI / 6; const body = turnY([[0, PEAK + 0.02], [0.2, PEAK + 0.02], [0.26, PEAK + 0.07], [0.26, 10.36], [0, 10.36]], steel);
    const wind = Array.from({ length: 261 }, (_, i) => { const w = i / 260 * 10 * 2 * PI; return V(0.265 * cos(w), PEAK + 0.12 + 1.14 * i / 260, 0.265 * sin(w)); }); stay('shell', hex, body, threads(thread({ pos: [], nor: [], tri: [] }, wind, 0.036, 6), steel, FINE)); }
  stay('core', turnY([[0, PEAK - 0.07], [0.07, PEAK - 0.07], [0.07, PEAK + 0.1], [0, PEAK + 0.1]], china, { line: FINE }));
  stay('hook', solid(plate(soft([[-0.24, PEAK + 0.06], [-0.24, PEAK - 0.27, 0.09], [0.1, PEAK - 0.27], [0.1, PEAK - 0.19], [-0.16, PEAK - 0.19, 0.04], [-0.16, PEAK + 0.06]]), [], -0.09, 0.09, 0.015), dark, { line: FINE, crease: 0.4 }));

  // ---- the crankshaft: a web with the pin on one side and a weight on the other, and the shaft it turns on
  const crank = group();
  { const fan = [[2.0, -Q - 1.12], [2.16, -Q - 1.11], [2.26, -Q - 1.07]].map(([q, w]) => [q * cos(w), q * sin(w)]).concat(ring(0, 0, 2.3, -Q - 1.02, -Q + 1.02, 28), [[2.26, -Q + 1.07], [2.16, -Q + 1.11], [2.0, -Q + 1.12]].map(([q, w]) => [q * cos(w), q * sin(w)])), pinEnd = ring(0, THROW, 0.76, 0.05, PI - 0.05, 20), web = soft([...fan, [0.95, -0.72, 0.3], [0.86, 0.3, 0.6], ...pinEnd, [-0.86, 0.3, 0.6], [-0.95, -0.72, 0.3]]);
    crank.own('web', solid(plate(web, [], -0.98, -0.42, 0.08), violet, { crease: 0.4 }));
    const shaft = turnY([[0, -4.0], [0.5, -4.0], [0.58, -3.92], [0.58, -1.08], [0.72, -1.04], [0.72, -0.9], [0, -0.9]], violet), pin = turnY([[0, -0.5], [0.66, -0.5], [0.66, -0.38], [0.5, -0.37], [0.5, 0.42], [0, 0.42]], violet); for (const o of [shaft, pin]) o.rotation.x = Q; pin.position.y = THROW;
    const mark = turnY([[0, 0.05], [0.6, 0.05], [0.66, 0], [0.66, -0.1], [0, -0.1]], paint('#2a3044', { rough: 0.4 }), { line: FINE }), dot = turnY([[0, 0.02], [0.15, 0.02], [0.15, 0], [0, 0]], paint('#f4f6fa'), { line: null }); mark.rotation.x = dot.rotation.x = Q; mark.position.z = -0.4; dot.position.z = -0.345; stay('axle', mark, dot); // the middle it turns round: this stays where it is
    crank.own('web', shaft); crank.own('pin', pin);
    const s = new Sheet(); s.flat(ring(0, THROW, 0.49), (x, y) => [x, y, 0.424], [0, 0, 1], [ring(0, THROW, 0.13)]); const hole = new Sheet(); hole.flat(ring(0, THROW, 0.13), (x, y) => [x, y, 0.423], [0, 0, 1]); crank.own('pin', s.mesh(violetCut), hole.mesh(dark), inkAt(ring(0, THROW, 0.49).map((p) => [...p, 0.43]), true, 1), inkAt(ring(0, THROW, 0.13).map((p) => [...p, 0.43]), true, 0.8)); }

  // ---- the rod: an eye at both ends, a shank with a hollow in its face, and a cap held by two bolts
  const rod = group();
  { const big = 0.84, small = 0.5; // it lies from the crank pin at 0 up to the wrist pin at ROD
    const shank = soft([[0.62, 0.3], [0.35, 1.0, 0.8], [0.27, ROD - 0.35], [-0.27, ROD - 0.35], [-0.35, 1.0, 0.8], [-0.62, 0.3]]), inner = soft([[0.18, 1.12, 0.1], [0.14, ROD - 0.78, 0.1], [-0.14, ROD - 0.78, 0.1], [-0.18, 1.12, 0.1]]);
    const a = asin(0.13 / big), head = soft([...ring(0, 0, big, 0.5, PI - 0.5, 24), [-0.98, 0.34, 0.08], [-0.98, 0.02], [0.98, 0.02], [0.98, 0.34, 0.08]]), cap = soft([...ring(0, 0, big, PI + 0.5, 2 * PI - 0.5, 24), [0.98, -0.34, 0.08], [0.98, -0.02], [-0.98, -0.02], [-0.98, -0.34, 0.08]]);
    const open1 = (line, s) => { const h = ring(0, 0, 0.56, s > 0 ? 0.03 : PI + 0.03, s > 0 ? PI - 0.03 : 2 * PI - 0.03, 24), i = line.findIndex(([x, y]) => x * s < -0.97 && abs(y) < 0.03); return [...line.slice(0, i + 1), ...[...h].reverse(), ...line.slice(i + 1)]; };
    rod.own('rod', solid(plate(shank, [inner], -0.24, 0.24, 0.04), steelBlue, { crease: 0.4 }), solid(plate(shank, [], -0.1, 0.1, 0.02), steelBlue, { crease: 0.4, line: null }));
    rod.own('rod', solid(plate(open1(head, 1), [], -0.33, 0.33, 0.05), steelBlue, { crease: 0.4 }), solid(plate(open1(cap, -1), [], -0.33, 0.33, 0.05), steelBlue, { crease: 0.4 }), solid(plate(ring(0, ROD, small), [ring(0, ROD, 0.3)], -0.33, 0.33, 0.05), steelBlue, { crease: 0.4 }));
    rod.own('rod', solid(plate(ring(0, 0, 0.575), [ring(0, 0, 0.51)], -0.31, 0.31, 0.01), steel, { crease: 0.4, line: null }));
    for (const s of [1, -1]) { const b = solid(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 12), steel, { line: FINE }), h = solid(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 6), steel, { line: FINE }); b.position.set(s * 0.86, 0, 0); h.position.set(s * 0.86, -0.48, 0); rod.own('rod', b, h); } }

  // ---- the piston: its top with the rings is whole, its skirt has lost the front
  const piston = group();
  { const r = 1.93, groove = 1.8, rings = [[0.76, 0.13], [0.55, 0.13], [0.33, 0.16]], low1 = 0.12, line = [[0, CROWN], [r - 0.05, CROWN], [r, CROWN - 0.05]]; for (const [y, h] of rings) line.push([r, y + h / 2], [groove, y + h / 2], [groove, y - h / 2], [r, y - h / 2]); line.push([r, low1], [1.62, low1], [1.62, 0.5]);
    piston.own('piston', turnY(line, cream, { crease: 0.4 }, 72)); rings.forEach(([y, h], i) => piston.own(`ring${min(2, i + 1)}`, turnY([[groove, y + h / 2 - 0.02], [1.915, y + h / 2 - 0.02], [1.945, y + h / 2 - 0.04], [1.945, y - h / 2 + 0.04], [1.915, y - h / 2 + 0.02], [groove, y - h / 2 + 0.02]], dark, { line: null }, 72)));
    const s = new Sheet(), i = new Sheet(), c = new Sheet(), end = -0.86; s.rows(40, 1, (u, v) => { const w = u * PI; return { p: [r * cos(w), end + (low1 + 0.02 - end) * v, -r * sin(w)], n: [cos(w), 0, -sin(w)] }; }); i.rows(40, 1, (u, v) => { const w = u * PI; return { p: [1.64 * cos(w), end + (low1 + 0.2 - end) * v, -1.64 * sin(w)], n: [-cos(w), 0, sin(w)] }; });
    s.flat([...ring(0, 0, r, 0, PI), ...ring(0, 0, 1.64, 0, PI).reverse()], (x, z) => [x, end, -z], [0, -1, 0]); piston.own('piston', s.mesh(cream, LINE), i.mesh(creamIn)); for (const m of [1, -1]) piston.own('piston', flat(c, [[m * 1.64, end], [m * r, end], [m * r, low1], [m * 1.64, low1]])); piston.own('piston', c.mesh(creamCut));
    const boss = turnY([[0.3, 0], [0.56, 0], [0.56, 1.3], [0.3, 1.3]], creamIn, { line: FINE }); boss.rotation.x = -Q; boss.position.z = -0.4; piston.own('piston', boss);
    const pin = turnY([[0, -1.7], [0.29, -1.7], [0.29, 0.46], [0.26, 0.5], [0.15, 0.5], [0.15, 0.3], [0, 0.3]], steel); pin.rotation.x = Q; piston.own('wrist', pin); }

  // ---- what fills the room: a sheet with soft swells, cut where all is cut, from the piston up to the roof. All of it goes with the piston
  const N = [46, 26], tinted = (list) => { const c = list.map((q) => new THREE.Color(q)); return (u) => { const k = min(0.9999, max(0, u)) * (c.length - 1), i = k | 0; return c[i].clone().lerp(c[i + 1], k - i); }; }, vapour = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.6 });
  const wide = BORE - 0.012, cells = [];
  const sheet = (n, m, at, colours) => { const pos = [], col = [], tri = [], tint = tinted(colours); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const { p, k } = at(i / n, j / m); pos.push(...p); tint(k).toArray(col, col.length); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; tri.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(tri); g.computeVertexNormals(); const o = new THREE.Mesh(g, vapour); o.receiveShadow = true; o.castShadow = false; return o; };
  const cell = (id, colours, from, to, seed = 0) => { const put = (y0) => (u, v) => { const x = wide * (2 * u - 1), n = noise(1.5 * x + seed, 4.5 * v + seed); return { p: [x, y0 + (top(x) - y0) * v, -0.09 + 0.075 * n], k: 0.5 + 0.55 * n }; }; const o = sheet(...N, put(6), colours); stay(id, o);
    const pos = o.geometry.attributes.position; cells.push({ o, go: (t) => { o.visible = t >= from && t < to; const y0 = crownAt(t); for (let i = 0, q = 0; i <= N[0]; i++) for (let j = 0; j <= N[1]; j++, q++) pos.array[3 * q + 1] = y0 + (top(wide * (2 * i / N[0] - 1)) - y0) * j / N[1]; pos.needsUpdate = true; } }); };
  const AIR = [['#eef3f6', '#d6e0e6', '#bfcdd6'], ['#e0e8ec', '#c4d1d9', '#adbec9'], ['#d0dbe1', '#b1c1cb', '#9aadb9'], ['#bdcad2', '#9dafbb', '#869ba9']], T = [-1, 1.45, 1.8, 2.2, 9], LIGHT = 2.72, BURNT = 4.24;
  AIR.forEach((c, i) => cell('gas', c, T[i], min(T[i + 1], i === 3 ? 3.25 : 9), 0)); cell('spent', ['#e2a59b', '#d98f86', '#c97f86'], 4.05, BURNT, 3); cell('spent', ['#e3c9d6', '#cfacc4', '#b793b8'], BURNT, 99, 3);
  // the gas in a port, in pieces along its way
  const inPort = (id, P, m, colours, from, to) => { const n = to - from; const o = sheet(n * 2, 10, (u, v) => { const k = from + u * n, i = min(P.length - 2, k | 0), f = k - i, q = P[i].map((a, j) => a + (P[i + 1][j] - a) * f), w = (v - 0.5) * 2 * (q[4] - 0.012), x = q[0] + q[3] * w, y = q[1] - q[2] * w, e = noise(2 * x + 1, 2 * y); return { p: [m * x, y, -0.09 + 0.06 * e], k: 0.5 + 0.55 * e }; }, colours); if (m > 0) { const i = o.geometry.index.array; for (let j = 0; j < i.length; j += 3) [i[j], i[j + 1]] = [i[j + 1], i[j]]; o.geometry.computeVertexNormals(); } stay(id, o); return o; };
  inPort('gas', PATH.intake, 1, AIR[0], 0, PATH.intake.length - 1); const n1 = PATH.exhaust.length - 1, blown = [0, 1, 2, 3].map((i) => inPort('spent', PATH.exhaust, -1, ['#e3c9d6', '#cfacc4', '#b793b8'], round(i * n1 / 4), round((i + 1) * n1 / 4)));
  { const c = new Sheet(), r = PATH.intake.at(-1)[4]; c.flat(ring(0, PORT, r, -Q, Q, 24), (q, y) => [MOUTH + 0.02, y, -q], [1, 0, 0]); stay('gas', c.mesh(face('#d6e0e6'))); }

  // the fire: it grows from the spark until it fills the room, and then goes down with the piston
  const rim = []; let edge = null; { const y = crownAt(3), P = [[wide, y], [wide, DECK], [0.31, PEAK], [-0.31, PEAK], [-wide, DECK], [-wide, y]], out = (w) => { let best = 9; const d = [cos(w), sin(w)]; P.forEach((a, i) => { const b = P[(i + 1) % 6], e = [b[0] - a[0], b[1] - a[1]], q = d[0] * e[1] - d[1] * e[0]; if (abs(q) < 1e-9) return; const f = [a[0] - GAP.x, a[1] - GAP.y], s = (f[0] * e[1] - f[1] * e[0]) / q, k = (f[0] * d[1] - f[1] * d[0]) / q; if (s > 0 && k > -1e-6 && k < 1 + 1e-6) best = min(best, s); }); return best; }; edge = out;
    const angles = [...Array.from({ length: 120 }, (_, i) => i / 120 * 2 * PI), ...P.map(([x, y1]) => (atan2(y1 - GAP.y, x - GAP.x) + 2 * PI) % (2 * PI))].sort((a, b) => a - b); for (const w of angles) rim.push([cos(w) * out(w), sin(w) * out(w), w]); }
  const M = rim.length, L = 14, hot = tinted(['#fff1dc', '#ffd0a0', '#ffae68', '#fb8b48', '#ea5f34']), flame = (() => {
    const o = sheet(M, L, (u, v) => ({ p: [0, 0, 0], k: 0 }), ['#fff', '#fff']), p = o.geometry.attributes.position.array, c = o.geometry.attributes.color.array, rest = [];
    for (let i = 0, q = 0; i <= M; i++) for (let j = 0; j <= L; j++, q++) { const [x, y, w] = rim[(M - i) % M], v = j / L, lick = sin(9 * w + 2 * sin(3 * w)) + 0.5 * sin(17 * w + 1), n = noise(3 * x * v, 4 * y * v); rest.push([x * v, y * v, -0.02 - 0.05 * v + 0.05 * n * v]); hot(0.95 * v ** 0.8 + 0.09 * lick * v + 0.08 * n * v).toArray(c, 3 * q); p.set([x * v, y * v, 0], 3 * q); }
    o.geometry.computeVertexNormals(); stay('fire', o); const y0 = crownAt(3), a = o.geometry.attributes.position; return (t) => { const s = along([[LIGHT, 0.12], [3, 0.74], [3.25, 1]], t), y1 = crownAt(t); o.visible = t >= LIGHT && t < 4.05; rest.forEach(([x, y, z], q) => { let Y = GAP.y + y * s; if (t > 3 && Y < DECK) Y = DECK - (DECK - Y) * (DECK - y1) / (DECK - y0); a.array[3 * q] = x * s; a.array[3 * q + 1] = Y; a.array[3 * q + 2] = z + 0.03; }); a.needsUpdate = true; };
  })();
  // the spark: a small star of light
  const star = (() => { const P = Array.from({ length: 16 }, (_, i) => { const w = i / 16 * 2 * PI + 0.2, r = i % 2 ? 0.15 : [0.5, 0.36, 0.44, 0.34][(i >> 1) % 4]; return [r * cos(w), r * sin(w)]; }), glow = new THREE.MeshPhysicalMaterial({ color: '#f4f8ff', roughness: 0.6, emissive: '#f4f8ff', emissiveIntensity: 0.5 }), o = solid(plate(P, [], 0.1, 0.24, 0.04), glow, { crease: 0.3, cast: false }); o.receiveShadow = false; o.position.copy(GAP); o.position.z = 0.02; stay('spark', o); return o; })();

  // ---- the drops of petrol: in through the port with the air, then packed closer and closer
  const petrol = paint('#e08a2e', { rough: 0.3, coat: 0.5 }), smoke = paint('#8f78b8', { rough: 0.8, coat: 0 }), line3 = (P) => { const c = new THREE.CatmullRomCurve3(P.map((p) => V(...p)), false, 'centripetal'); c.arcLengthDivisions = 120; return c; };
  const inn = PATH.intake.filter((_, i) => i > 4 && i % 3 === 0).reverse(), drops = Array.from({ length: 22 }, (_, i) => {
    const row = i % 5, x = -1.62 + 3.24 * (i + 0.5) / 22, u = 0.08 + 0.82 * ((i * 0.382 + 0.1) % 1), end = [x, crownAt(1) + u * (top(x) - crownAt(1)), 0.06], side = (row - 2) * 0.17;
    const p = line3([[MOUTH + 0.4, PORT + side, 0.1], ...inn.map(([a, b, dx, dy]) => [a - dy * side, b + dx * side, 0.08]), ...(row > 2 ? [[0.62, 8.86, 0.12], [0.34, 8.62, 0.12], [0.05 + 0.1 * (row - 3), 8.2, 0.12], [x * 0.6 - 0.1, 7.3, 0.1]] : [[1.42 + 0.07 * row, 8.4, 0.12], [1.56 + 0.07 * row, 7.95, 0.12], [x * 0.5 + 0.7, 7.1, 0.1]]), end]);
    const o = solid(new THREE.IcosahedronGeometry(0.115 + 0.02 * (i % 3), 2), petrol, { crease: 3, line: FINE }); stay(`drop${i % 8 + 1}`, o); return { o, p, x, u, start: (i * 0.618 + 0.05) % 1 };
  });
  const dropAt = (d, t) => { if (t < 1) { const g0 = 0.95 * d.start, g = min(1, g0 + (1 - g0) * t / (0.9 - 0.42 * d.start)); const q = d.p.getPointAt(min(1, g)); q.y = max(q.y, crownAt(t) + 0.12); return q; } const y = crownAt(t); return V(d.x, y + 0.08 + (d.u - 0.02) * (top(d.x) - y - 0.1), 0.06); };
  // ---- and the burnt gas: small clouds, drawn to the open valve and out
  const out = PATH.exhaust.filter((_, i) => i > 4 && i % 3 === 0), puffs = Array.from({ length: 24 }, (_, i) => {
    const x = -1.55 + 3.1 * ((i * 0.7549 + 0.3) % 1), u = 0.08 + 0.8 * ((i * 0.5698 + 0.2) % 1), row = (i % 5 - 2) * 0.13, near = hypot(x + 1.6, (u - 1) * 3), parts = [0, 1, 2].map((k) => { const g = new THREE.IcosahedronGeometry(0.12 + 0.02 * k, 2); g.translate(0.11 * (k - 1), 0.05 * (k % 2), 0.02 * k); return g; });
    const g = new THREE.Group(); for (const q of parts) { const o = solid(q, smoke, { crease: 3, line: FINE }); g.add(o); } g.rotation.z = i; return { g, x, u, row, near };
  }).sort((a, b) => a.near - b.near);
  puffs.forEach(({ g }, k) => stay(`smoke${k % 8 + 1}`, g));
  const puffAt = (d, k, t) => { // each waits its turn, then goes by the edge of the valve, through the port and away
    const y = crownAt(t), home = V(d.x, y + 0.12 + d.u * (top(d.x) - y - 0.2), 0.1), go = 4.45 + k * 0.074, s = (t - go) / 0.62; if (s <= 0) return home;
    const y0 = crownAt(go), from = V(d.x, y0 + 0.12 + d.u * (top(d.x) - y0 - 0.2), 0.1); d.p ??= line3([from.toArray(), [-1.68, 7.85, 0.14], [-1.6, 8.4, 0.12], ...out.map(([a, b, dx, dy]) => [-(a - dy * d.row), b + dx * d.row, 0.1]), [-MOUTH - 0.6, PORT + d.row, 0.1], [-MOUTH - 2.6, PORT + 0.35 + 2 * d.row, 0.1]]); const q = d.p.getPointAt(min(1, s)); if (s < 0.3) q.y = max(q.y, y + 0.14); return q; };

  // ---- arrows: the way in, the way out, the push, and the turning
  const sign = (id, o) => { o.traverse((m) => (m.castShadow = m.receiveShadow = false)); stay(id, o); return o; }, blue = paint('#5b9dc6', { rough: 0.45, coat: 0.3 }), mauve = paint('#7d4a94', { rough: 0.45, coat: 0.3 }), navy = paint('#2b3a66', { rough: 0.45, coat: 0.3 }), crimson = paint('#9c1326', { rough: 0.45, coat: 0.3 });
  const enter = sign('gas', arrow(V(MOUTH + 2.7, PORT, 0.2), V(MOUTH + 0.75, PORT, 0.2), blue, { r: 0.17, head: 0.42, long: 0.7 })), leave = sign('spent', arrow(V(-MOUTH - 0.5, PORT + 1.0, 0.2), V(-MOUTH - 2.5, PORT + 1.0, 0.2), mauve, { r: 0.17, head: 0.42, long: 0.7 }));
  const push = [-1.15, 0, 1.15].map((x, i) => ({ x, o: sign(`push${i + 1}`, arrow(V(0, 0, 0), V(0, -1.35, 0), crimson, { r: 0.15, head: 0.38, long: 0.6 })) }));
  const wheel = new THREE.Group(); wheel.position.set(0.18, 0, 0.75); model.add(wheel); // it goes round the crank pin's outer side, along with it
  { const o = bent(Array.from({ length: 17 }, (_, i) => { const w = (-62 + 88 * i / 16) * PI / 180; return V(2.62 * sin(w), 2.62 * cos(w), 0); }), navy, { r: 0.15, head: 0.4, long: 0.8 }); o.userData.id = 'turn1'; wheel.add(o); o.traverse((m) => (m.castShadow = m.receiveShadow = false)); }
  const stroke1 = (id, up) => sign(id, arrow(V(0, 0, 0), V(0, up ? 1.4 : -1.4, 0), navy, { r: 0.13, head: 0.35, long: 0.55 })), down = stroke1('turn2', false), rise = stroke1('turn3', true); // which way the piston goes

  const SPOT = [[0, -1.75], [-1.15, -1.5], [0.1, -1.2], [0, -1.75], [0, -1.6], [-1.15, -1.5], [0.1, -1.2]], spot = (t) => { const i = min(5, t | 0), f = t - i; return [0, 1].map((k) => SPOT[i][k] * (1 - f) + SPOT[i + 1][k] * f); };
  const wrist = (t) => V(0, wristAt(t), 0.5), pinAt = (t) => V(THROW * sin(angle(t)), THROW * cos(angle(t)), 0.44);
  return {
    model, steps: 6, floor: -3.36, view: { yaw: 0.3, pitch: 0.16, dist: 38.5, look: V(-0.75, 4.25, 0), reach: 8.6 }, times: [2600, 2200, 3200, 2200, 2800, 2600],
    lit: { gas: 0.06, spent: 0.05, fire: 0.04, spark: 0.05, piston: 0.2, intake: 0.12, exhaust: 0.12, capin: 0.12, capout: 0.12, ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`smoke${i + 1}`, 0.05])) },
    simplified: 'The front half of the engine, of its crankshaft and of the lower part of the piston is cut away. The cams that push the valves open are left out, and so is the oil. The drops, the clouds of burnt gas and the spark are drawn far too big. Real air and burnt gas are nearly clear. The room left at the top is higher than in a real engine, and the valves open wider. Real valves and sparks are a little early or late. In many newer cars the petrol is sprayed straight into the cylinder.',
    small: {
      water: { at: (t) => V(t < 0.3 ? -2.64 : 2.62, t < 0.3 ? 7.45 : 5.0, 0), room: 0.3, beside: (t) => [t < 0.3 ? -170 : 150, 0], wide: [[0, 0]] }, outport: { at: V(-3.3, PORT, 0.02), room: 0.5 }, gas: { at: (t) => V(-1.35, (crownAt(t) + 2 * DECK) / 3 - 0.15, 0), room: 0.4, beside: [-200, 14], wide: [[0.4, 2.3]], during: [[0, 2.5]] },
      pin: { at: pinAt, room: 0.4 }, wrist: { at: wrist, room: 0.25 }, drop1: { at: (t) => dropAt(drops[0], t), room: 0.2 }, smoke1: { at: (t) => (t > 4.4 ? V(-0.95, (crownAt(t) + DECK) / 2 + 0.2, 0) : puffAt(puffs[16], 16, t)), room: 0.3, beside: [-200, 10], wide: [[4.5, 6]], during: [[4.5, 6]] }, spark: { at: V(0, GAP.y, 0.3), room: 0.3, beside: [300, -6], wide: [[2.5, 3.1]], during: [[2.5, 3.1]] },
    },
    pose(t) {
      const a = angle(t), y = crownAt(t); crank.rotation.z = -a; rod.position.set(THROW * sin(a), THROW * cos(a), 0); rod.rotation.z = asin(THROW * sin(a) / ROD); piston.position.y = wristAt(t);
      open.intake(lifts.intake(t)); open.exhaust(lifts.exhaust(t)); for (const c of cells) c.go(t); flame(t); star.visible = t > 2.52 && t < 3.12; star.scale.setScalar(t < 2.6 ? 0.8 : t < 2.7 ? 1.5 : 1.3);
      blown.forEach((o, i) => (o.visible = t > 4.4 + 0.08 * i));
      const s = along([[LIGHT, 0.12], [3, 0.74], [3.25, 1]], t); for (const d of drops) { d.o.position.copy(dropAt(d, t)); const p = d.o.position; d.o.visible = t < LIGHT || (t < 3.2 && hypot(p.x, p.y - GAP.y) > s * edge((atan2(p.y - GAP.y, p.x) + 2 * PI) % (2 * PI)) + 0.04); }
      puffs.forEach((d, k) => { d.g.position.copy(puffAt(d, k, t)); d.g.visible = t > BURNT && t < 4.45 + k * 0.074 + 0.6; });
      enter.visible = t < 0.85; leave.visible = t > 4.6; for (const { x, o } of push) { o.visible = t > 3.12 && t < 4.05; const k = max(0.3, min(1, (DECK - y) / 1.5)); o.scale.setScalar(k); o.position.set(x, y + 0.15 + 1.35 * k, 0.45); }
      wheel.rotation.z = -a; wheel.visible = (t > 0.04 && t < 2.5) || t > 3.04;
      down.position.set(-1.02, wristAt(t) - 0.75, 0.4); down.visible = t < 0.8; rise.position.set(1.02, wristAt(t) - 2.15, 0.4); rise.visible = (t > 1.04 && t < 2.45) || t > 5.04;
    },
    names(t) {
      const m = (s, id, h, z) => { const l = h - lifts[id](t); return V(s * (SEAT[0] + S * l), SEAT[1] + C * l, z); }, a = angle(t), on = (x, y, z) => V(x * cos(a) + y * sin(a), y * cos(a) - x * sin(a), z), rodAt = (k) => V(THROW * sin(a) * (1 - k), THROW * cos(a) + (wristAt(t) - THROW * cos(a)) * k, 0.12);
      const right = (t > 0.6 && t < 2.6) || t > 4.6, low = (t > 0.6 && t < 1.6) || (t > 4.6 && t < 5.6); // the crankshaft's name: on its weight, but off the rod and the arrow
      return [
        { id: 'liner', at: V(-2.11, 3.15, 0.01), dx: -170, dy: 0, near: 16 },
        { id: 'intake', at: m(1, 'intake', 0.02, 0.72), spots: [m(1, 'intake', 3.78, 0.1)], dx: 200, dy: 40, near: 11 },
        { id: 'exhaust', at: m(-1, 'exhaust', 0.02, 0.66), spots: [m(-1, 'exhaust', 3.78, 0.1)], dx: -200, dy: abs(t - 3) < 0.4 || t < 0.3 ? -34 : 34, near: 11 },
        { id: 'plug', at: V(0, 12.27, 0.1), spots: [V(0, 11.05, 0.33)], dx: 250, dy: -4, near: 11 },
        { id: 'piston', at: V(-1.0, crownAt(t) - 0.12, 1.66), dx: -190, dy: 0, near: 17 },
        { id: 'web', at: on(...spot(t), -0.41), spots: [on(-1.1, -1.5, -0.41), on(1.1, -1.5, -0.41)], dx: right ? 170 : -190, dy: low ? -14 : right ? 50 : 30, near: 14 },
        { id: 'rod', at: rodAt(low ? 0.34 : 0.5), dx: 190, dy: low ? 24 : -14, near: 14 },
      ];
    },
  };
}
