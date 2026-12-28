// A loudspeaker without its frame, a wedge taken out of it. Its axis is x: the sound goes out to our right. The magnet and the paper cone are
// open from the top round to below the front, the coil only a little, so that one sees its cut and still that it is a ring. The post is whole.
// 0 at rest, 1 the current pushes the coil out, 2 the current goes round the other way and pulls it in.
import { THREE, V, FINE, paint, solid, arrow, along } from './kit/kit.js';
import { stroke } from './kit/parts.js';
import { TURN, on, lathe, hoop, wind, around } from './kit/round.js';
const { PI, cos, sin, max, min } = Math;

const TOP = 90 * TURN, LOW = 325 * TURN; // the magnet, the plates and the cone stand from the top round behind to here
const NOTCH = 392 * TURN; // and the coil to here
const POST = 1.75, BORE = 2.86, MAG = [3.15, 4.75], PLATE = 4.45, X = [-6.3, -5.25, -3.05, -2.0]; // back plate, magnet, front plate
const WIRE = 0.1, TUBE = [1.95, 2.06], FROM = -3.55, TURNS = 10; // the coil at rest
const OUT = 1.15, IN = -0.95; // how far it goes

export function make() {
  const model = new THREE.Group(), goes = new THREE.Group(); model.add(goes);
  const as = (id, ...all) => { for (const o of all) o.userData.id = id; return all; };
  const face = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, envMapIntensity: 0.55 });
  const iron = paint('#b2bac6', { metal: 0.25, rough: 0.42, coat: 0.15 }), ironCut = face('#dde1e8'), red = paint('#e4695a', { rough: 0.5, coat: 0.3 }), redCut = face('#f6b9ad'), deep = paint('#8d99ad', { metal: 0.2, rough: 0.55, coat: 0 });
  const pale = (color, glow) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.85, envMapIntensity: 0.55, emissive: color, emissiveIntensity: glow }), paper = pale('#fbf5e8', 0.16), paperCut = face('#fffdf6'), cap = pale('#ddd5c4', 0.12), copper = paint('#c9824a', { metal: 0.2, rough: 0.36, coat: 0.3 }), copperCut = face('#f5cfa9'), blue = paint('#5180df', { rough: 0.5, coat: 0.3 }), card = paint('#b99b72', { rough: 0.7, coat: 0.1 }), cardCut = face('#f3e6cf');

  // ---- what stays: iron, magnet, iron, and the post in the middle
  const e = 0.12, ring = (x0, x1, r0, r1, mat, cut, o) => lathe([[x0, r0, e], [x1, r0, e], [x1, r1, e], [x0, r1, e]], TOP, LOW, mat, { face: cut, ...o });
  model.add(...as('yoke', ring(X[0], X[1], POST - 0.03, PLATE, iron, ironCut)), ...as('magnet', ring(X[1], X[2], MAG[0], MAG[1], red, redCut)));
  model.add(...as('plate', ring(X[2], X[3], BORE, PLATE, iron, ironCut)));
  model.add(...as('slot', lathe([[X[2] + e, BORE - 0.006], [X[2] + 0.75, BORE - 0.006]], TOP, 160 * TURN, deep, { closed: false, line: null })));
  model.add(...as('post', lathe([[X[0], 0.001], [X[3] + 0.02, 0.001], [X[3] + 0.02, POST, 0.14], [X[0], POST, 0.1]], 0, 2 * PI, iron)));

  // ---- what moves: the tube with its wire, the paper cone on the tube, and the cap over the middle
  const end = FROM + 2 * WIRE * TURNS, neck = -0.75, tube = lathe([[FROM - 0.12, TUBE[0], 0.03], [neck + 0.12, TUBE[0], 0.03], [neck + 0.12, TUBE[1], 0.03], [FROM - 0.12, TUBE[1], 0.03]], TOP, NOTCH, card, { face: cardCut, line: FINE, ink: 0.9 });
  goes.add(...as('coil', tube));
  for (let i = 0; i < TURNS; i++) { const x = FROM + WIRE * (2 * i + 1), turn = (NOTCH - TOP) / (2 * PI) * 2 * WIRE, r = TUBE[1] + WIRE; goes.add(...as('coil', wind(x, x + turn, r + 1.74 * WIRE, WIRE, TOP, NOTCH, copper, copperCut, { line: FINE }))); for (const [a, b] of [[TOP, TOP + 0.1], [NOTCH - 0.1, NOTCH]]) goes.add(...as('coil', wind(x - WIRE * 0.5, x - WIRE * 0.5, r, WIRE, a, b, copper, copperCut))); }
  // the cone: steep at the neck, flatter towards its rim
  const M = 26, way = (s) => [neck + 4.15 * s ** 1.12, TUBE[1] + 0.02 + 4.35 * s ** 0.9], thick = 0.15, line = Array.from({ length: M + 1 }, (_, i) => way(i / M)), off = line.map(([x, r], i) => { const p = line[max(0, i - 1)], q = line[min(M, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [x + thick * (q[1] - p[1]) / l, r - thick * (q[0] - p[0]) / l]; });
  goes.add(...as('cone', lathe([...line, [line[M][0] + 0.02, line[M][1] + 0.12, 0.03], [line[M][0] + 0.2, line[M][1] + 0.1, 0.03], ...off.slice(1).reverse(), [neck + 0.13, TUBE[1] + 0.02]], TOP, LOW, paper, { face: paperCut })));
  const rib = stroke(0.8, '#c4bba8', 0.0012); for (const i of [11, 14, 17, 20, 23]) goes.add(...as('cone', hoop(off[i][0] + 0.004, off[i][1], TOP, LOW, rib), hoop(line[i][0] - 0.004, line[i][1], TOP, LOW, rib)));
  const dome = Array.from({ length: 15 }, (_, i) => { const a = i / 14 * 1.12, R = 3.05; return [off[5][0] + R * (cos(a) - cos(1.12)), max(0.001, R * sin(a))]; }), under = dome.map(([x, r]) => [x - 0.1, max(0.001, r - 0.02)]).reverse();
  goes.add(...as('cone', lathe([...dome, ...under], 0, 2 * PI, cap)));

  // ---- the two ends of the wire: soft, from the tube out through the cut, round under the magnet and off to our left; one end goes with the coil
  const WAY = { wire2: { x: -1.3, a: -24, y: -4.35, z: 3.0 }, wire1: { x: -0.98, a: -29, y: -5.75, z: 2.6 } };
  const ends = Object.entries(WAY).map(([id, { x, a, y, z }]) => {
    const p = [on(x, TUBE[1] + 0.02, a * TURN), on(x + 0.02, 2.9, a * TURN), on(x - 0.35, 4.2, (a - 3) * TURN), V(x - 1.0, 0.68 * y, z + 0.9), V(x - 1.75, 0.92 * y, z + 0.2), V(x - 2.9, y, z), V(x - 4.2, y, z), V(-8.9, y, z)];
    const m = solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'centripetal'), 90, 0.11, 10, false), id === 'wire1' ? red : blue, { crease: 3, line: FINE }), q = m.geometry.attributes.position, base = Float32Array.from(q.array), row = 11, share = (i) => { const s = Math.floor(i / row) / 90, w = max(0, 1 - s / 0.5); return w * w * (3 - 2 * w); };
    model.add(...as(id, m)); return (d) => { for (let i = 0; i < q.count; i++) q.array[3 * i] = base[3 * i] + d * share(i); q.needsUpdate = true; };
  });

  // ---- arrows: the current round the coil, the push on it, and the sound
  const wire = paint('#6a4fd0', { rough: 0.45, coat: 0.3 }), push = paint('#2f9670', { rough: 0.45, coat: 0.3 }), air = paint('#8e98a8', { rough: 0.6, coat: 0 }), x = (FROM + end) / 2;
  const circle = (id, a, b) => { const it = around(x, 2.78, a, b, wire, { thick: 0.15, head: 0.44, long: 0.85 }); const m = solid(it.geometry, it.mat, { crease: 0.7, line: it.line, cast: false }); goes.add(...as(id, m)); return m; };
  // on the wires too: in through one and out through the other
  const along2 = (id, { y, z }, from, to) => { const m = arrow(V(from, y, z), V(to, y, z), wire, { r: 0.23, head: 0.62, long: 1.05 }); m.children[0].castShadow = false; model.add(...as(id, m)); return m; };
  const one = [circle('flow1', 80 * TURN, -18 * TURN), along2('flow1', WAY.wire2, -8.4, -5.2), along2('flow1', WAY.wire1, -5.2, -8.4)];
  const other = [circle('flow2', -34 * TURN, 60 * TURN), along2('flow2', WAY.wire2, -5.2, -8.4), along2('flow2', WAY.wire1, -8.4, -5.2)];
  const thrust = (from, to) => { const y = 3.75 * sin(0.2), z = 3.75 * cos(0.2), m = arrow(V(from, y, z), V(to, y, z), push, { r: 0.23, head: 0.58, long: 0.95 }); m.children[0].castShadow = false; goes.add(...as('flow', m)); return m; };
  const outward = thrust(-1.2, 1.9), inward = thrust(2.5, -0.6);
  const waves = [0, 1, 2].map((k) => { const p = Array.from({ length: 25 }, (_, i) => { const a = (i / 24 - 0.5) * 1.05; return V(cos(a), sin(a), 0); }), m = solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, 0.016, 10, false), air, { crease: 3, line: FINE, cast: false }); m.position.x = -1; model.add(...as('flow', m)); return { m, k }; });
  const far = (t, k) => 10.4 + 0.5 * (t - 2) - 1.1 * k; // each starts beyond the rim of the cone, or it would look like a scratch on it: two in the first step, three in the second

  const shift = (t) => along([[0.2, 0], [0.9, OUT], [1.3, OUT], [1.95, IN]], t);
  model.traverse((o) => { if (o.isMesh && !o.castShadow) o.receiveShadow = false; }); // signs
  return { model, steps: 2, floor: -7.1, view: { yaw: 0.42, pitch: 0.26, dist: 36, look: V(0.75, -0.1, 0), reach: 8.8 },
    lit: { coil: 0.4 },
    small: { slot: { at: V((X[2] + X[3]) / 2, (BORE + TUBE[1] + 4 * WIRE) / 2, 0.02), room: 0.4 } }, // between the iron and the wire, on the cut
    simplified: 'Here a wedge is cut out, and a piece of the coil too, which is a full ring. The frame and the soft rings that hold the paper cone are left out. The wire is thicker, the gap is much wider and the coil moves much farther than in a real one. The violet arrows are the current, and the green one is the push. The curved lines in front stand for the sound.',
    pose(t) {
      goes.position.x = shift(t); for (const go of ends) go(shift(t)); for (const m of [...one, outward]) m.visible = t > 0.08 && t < 1.15; for (const m of [...other, inward]) m.visible = t > 1.2;
      for (const { m, k } of waves) { const R = far(t, k); m.visible = R > 7.95 && t > 0.6; m.scale.setScalar(max(5, R)); }
    },
    names(t) {
      const d = shift(t), move = (p) => p.add(V(d, 0, 0));
      return [{ id: 'magnet', at: on(-4.15, 3.95, TOP), spots: [on(-4.15, 3.95, LOW), on(-4.15, 4.75, 300 * TURN)], dx: -150, dy: -60, near: 15 },
        { id: 'plate', at: on(-2.5, 3.75, TOP), spots: [on(-2.5, 3.75, LOW), on(-2.5, PLATE, 300 * TURN)], dx: -40, dy: -130, near: 13 },
        { id: 'post', at: on(-2.45, POST, 60 * TURN), spots: [on(-4.9, POST, 20 * TURN), on(-2.0, 1, 40 * TURN)], dx: -190, dy: 8, near: 12 },
        { id: 'coil', at: move(on(-1.75, 2.42, -17 * TURN)), spots: [move(on(-1.8, 2.5, 25 * TURN)), move(on(-1.8, 2.5, 90 * TURN))], dx: -235, dy: 10, near: 11 },
        { id: 'cone', at: move(V(2.0, 4.55, -0.25)), spots: [move(on(1.6, 4.6, 200 * TURN)), move(on(1.6, 4.6, 300 * TURN))], dx: 170, dy: -40, near: 17 },
        { id: 'wire1', at: V(-4.1, WAY.wire1.y, WAY.wire1.z), dx: 90, dy: 40, near: 14 }];
    } };
}
