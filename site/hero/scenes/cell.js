// An animal cell, cut open and lying on the desk: what is at work in it, and where each part sits.
// It is built 12.2 wide and 6.1 deep around its own middle, y up out of the cut, then laid on the desk as a whole.
import { C, T, V, mat, random } from '../desk.js';
import { between, dot, many, tube } from '../parts.js';

const A = 6.1, B = 3.05, TAU = Math.PI * 2;
const NUCLEUS = { x: -1.5, y: .55, z: -.12, r: 1.27 }, HUB = V(.28, .3, .38), TAIL = 0xe7cf86, SHADE = 0x5c83cf;
const facing = (n) => new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n), ball = dot(1, 32);

function mount(d) {
  const rnd = random(5), g = new T.Group(); g.position.set(0, .86, 4.42); g.scale.setScalar(.79); g.updateMatrix(); d.root.add(g);
  const add = (geometry, material, p, to = g) => { const m = new T.Mesh(geometry, material); if (p) m.position.copy(p); to.add(m); return m; };
  const crowd = (geometry, list, to = g) => { const m = many(geometry, mat(0xffffff), list); to.add(m); return m; };
  const thin = (m) => { m.userData.fine = true; return m; };

  membrane(); nucleus(); rough(); smooth(); golgi(); threads();
  for (const [x, z, turn, size] of [[3.72, -1.22, .3, .98], [4.3, .85, -.7, .95], [-4.3, 1.02, .5, .92], [-.35, 2.08, -.15, .85]]) mitochondrion(x, z, turn, size);
  for (const [x, z, r] of [[4.95, -.42, .3], [2.62, -2.05, .24], [-3.15, 1.98, .25], [3.05, 1.78, .29], [-4.95, -.2, .25]]) sac(x, z, r, C.green, [C.red, C.straw, C.navy, C.mint]);   // lysosomes, with what they take apart
  sac(-3.75, -1.72, .2, C.sky, [C.navy, C.blue]);                                                                                                                                    // a peroxisome
  for (const [x, z, r] of [[3.2, .3, .15], [3.6, 1.12, .14], [3.75, 1.75, .13], [4.5, 1.72, .13]]) sac(x, z, r, C.straw, [C.red, C.rose]);                                              // vesicles from the Golgi
  for (const [x, z, r] of [[1.02, 1.62, .12], [.62, .98, .13], [.98, .12, .12]]) sac(x, z, r, C.sky, [C.navy, C.blue]);                                                               // vesicles from the ER

  // Two rows of lipids, heads out and tails in, with a pair of proteins here and there; below it the outside of the cell.
  function membrane() {
    const heads = [], tails = [], gates = [], skin = [], gap = .108, places = [];
    for (let i = 0, run = 0, last = V(A, 0, 0); i <= 6000; i++) { const t = i / 6000 * TAU, p = V(Math.cos(t) * A, 0, Math.sin(t) * B); run += p.distanceTo(last); last = p; if (run >= places.length * gap) places.push(t); }
    places.forEach((t, i) => {
      const out = V(Math.cos(t) * B, 0, Math.sin(t) * A).normalize(), along = V(-out.z, 0, out.x), outer = V(Math.cos(t) * A, .04, Math.sin(t) * B), inner = outer.clone().addScaledVector(out, -.4);
      const by = (p, n, s) => p.clone().addScaledVector(out, n).addScaledVector(along, s);
      if (i % 34 === 16 || i % 34 === 17) { for (const k of [-.09, .09]) gates.push({ ...between(by(outer, .13, k), by(inner, -.13, k)), s: 1, c: i % 2 ? C.green : C.straw }); return; }
      heads.push({ p: outer, c: C.navy }, { p: inner, c: C.blue });
      for (const k of [-.028, .028]) tails.push({ ...between(by(outer, 0, k), by(outer, -.185, k * 1.4), .01), c: TAIL }, { ...between(by(inner, 0, k), by(inner, .185, k * 1.4), .01), c: TAIL });
    });
    crowd(dot(.056), heads); crowd(new T.CylinderGeometry(1, 1, 1, 8), tails); crowd(new T.CapsuleGeometry(.06, .66, 6, 16), gates);
    const shell = add(new T.SphereGeometry(1, 96, 40, 0, TAU, Math.PI / 2, Math.PI / 2), mat(C.navy, { side: T.DoubleSide })); shell.scale.set(A + .02, 1.06, B + .02);
    for (let i = 0; i < 1900; i++) { const t = rnd() * 3.14, u = rnd() * .5, r = Math.cos(u); skin.push({ p: V(Math.cos(t) * (A + .03) * r, -Math.sin(u) * 1.06, Math.sin(t) * (B + .03) * r), c: 0x4667a8 }); }
    crowd(dot(.05), skin);
    const inside = add(new T.CylinderGeometry(1, 1, .06, 128), mat(0xfcfdff, { roughness: .7 }), V(0, -.05, 0)); inside.scale.set(A - .4, 1, B - .4);
  }

  // A double wall with pores through it, beaded threads of DNA, and the nucleolus.
  function nucleus() {
    const { x, y, z, r } = NUCLEUS, middle = V(x, y, z), round = (size, h) => Array.from({ length: 80 }, (_, i) => V(x + Math.cos(i / 80 * TAU) * size, h, z + Math.sin(i / 80 * TAU) * size)), pores = [], beads = [], core = [];
    add(new T.SphereGeometry(r, 64, 40, 0, TAU, Math.PI / 2, Math.PI / 2), mat(C.navy, { side: T.DoubleSide }), middle); add(new T.CylinderGeometry(r - .15, r - .15, .04, 80), mat(0xb9cff5), V(x, y - .03, z));
    for (const [size, color] of [[r, C.navy], [r - .13, SHADE]]) add(tube(round(size, y + .01), () => .042, { closed: true, steps: 180, sides: 12 }), mat(color));
    for (let i = 0; i < 70; i++) { const u = .16 + rnd() * .8, t = rnd() * 3.3 - .1, n = V(Math.cos(t) * Math.cos(u), -Math.sin(u), Math.sin(t) * Math.cos(u)); pores.push({ p: middle.clone().addScaledVector(n, r), q: facing(n), c: 0x9fc0f5 }); }
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, n = V(Math.cos(t), 0, Math.sin(t)); pores.push({ p: V(x, y + .03, z).addScaledVector(n, r - .065), q: facing(n), s: 1.15, c: C.straw }); }
    crowd(new T.TorusGeometry(.075, .026, 10, 20), pores);
    for (let k = 0; k < 20; k++) {
      let a = rnd() * TAU, at = [(rnd() - .5) * 1.5, (rnd() - .5) * 1.5];
      for (let i = 0; i < 38; i++) { a += (rnd() - .5) * 1.5; const next = [at[0] + Math.cos(a) * .066, at[1] + Math.sin(a) * .066]; if (Math.hypot(...next) > r - .27) a += 2.2; else at = next; beads.push({ p: V(x + at[0], y + .04 + (i % 2) * .015, z + at[1]), c: k % 3 ? C.navy : SHADE }); }
    }
    crowd(dot(.028), beads);
    for (let i = 0; i < 180; i++) { const h = 1 - (i + .5) / 150, w = Math.sqrt(1 - h * h) * .33, a = i * 2.39996; core.push({ p: V(x + .3 + Math.cos(a) * w, y + .05 + h * .26, z - .12 + Math.sin(a) * w), c: i % 4 ? C.red : 0xdd8674 }); }
    crowd(dot(.045), core);
  }

  // Folded sheets, each with its own inside, with ribosomes on the outside; more ribosomes float free.
  function rough() {
    const { x, z } = NUCLEUS, places = [];
    for (let k = 0; k < 4; k++) {
      const r = 1.52 + k * .34, from = 1.72 - k * .05, to = 4.62 + k * .03, at = (u, size) => { const a = from + (to - from) * u; return V(x + Math.cos(a) * size * 1.13, 0, z + Math.sin(a) * Math.min(size, 2.42 + size - r) * (.97 - k * .02)); }, wall = [];
      for (let i = 0; i <= 40; i++) wall.push(at(i / 40, r)); for (let i = 40; i >= 0; i--) wall.push(at(i / 40, r + .16));
      const sheet = add(tube(wall, () => .036, { closed: true, steps: 260, sides: 10 }), mat(k % 2 ? C.sky : C.blue), V(0, .2, 0)); sheet.scale.y = 6.4;
      for (let i = 0; i < 54; i++) for (const side of [-.06, .22]) { const p = at((i + rnd() * .5) / 54, r + side); places.push(p.setY(.16 + rnd() * .26)); }
    }
    for (let i = 0; i < 380; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * .92, p = V(Math.cos(a) * r * (A - .5), .04, Math.sin(a) * r * (B - .5)); if (Math.hypot(p.x - x, p.z - z) > 1.45) places.push(p); }
    crowd(dot(.034), places.map((p) => ({ p, c: C.navy }))); crowd(dot(.025), places.map((p) => ({ p: p.clone().add(V(.03, .04, .01)), c: 0x6f95df })));
  }

  // A net of tubes.
  function smooth() {
    const knots = Array.from({ length: 17 }, (_, i) => V(.35 + rnd() * 1.75, .14 + rnd() * .1, -2.28 + rnd() * .95 + (i % 3) * .04));
    knots.forEach((a, i) => { for (const b of knots.slice(i + 1).sort((p, q) => a.distanceTo(p) - a.distanceTo(q)).slice(0, 2)) thin(add(tube([a, a.clone().lerp(b, .5).add(V(rnd() * .1, .05, rnd() * .1)), b], () => .042, { steps: 14, sides: 10 }), mat(C.sky))); });
    crowd(dot(.052), knots.map((p) => ({ p, c: C.sky })));
  }

  // A stack that swells at its rims, where vesicles leave.
  function golgi() {
    const buds = [];
    for (let k = 0; k < 6; k++) {
      const w = 1.02 - Math.abs(k - 2.4) * .08, color = new T.Color(C.straw).lerp(new T.Color(0xfbe7b0), k / 6), line = Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return V(1.5 + k * .225 + t * t * .36, .2, .72 + t * w * .86); });
      const sheet = thin(add(tube(line, (t) => .072 + .055 * Math.abs(t * 2 - 1) ** 4, { steps: 60, sides: 14 }), mat(color), V(0, -.1, 0))); sheet.scale.y = 1.9;
      for (const [end, side] of [[line[0], -1], [line[16], 1]]) { buds.push({ p: V(end.x, .32, end.z), s: V(.13, .16, .13), c: color }); if (k % 2) buds.push({ p: V(end.x + .1, .3, end.z + side * .24), s: .085, c: color }); }
    }
    crowd(ball, buds);
  }

  // Cut open: the outer wall, the folded inner one, and small ribosomes of its own.
  function mitochondrion(x, z, turn, size) {
    const m = new T.Group(), long = .72, folds = 9, wall = [], pill = (r) => new T.CapsuleGeometry(r, .92, 16, 40).rotateZ(Math.PI / 2), edge = (p) => Math.max(.08, Math.sqrt(Math.max(0, .29 ** 2 - Math.max(0, Math.abs(p) - .46) ** 2)));
    m.position.set(x, .2, z); m.rotation.y = turn; m.scale.setScalar(size); g.add(m); add(pill(.4), mat(C.red), V(0, -.07, 0), m).scale.y = .7; add(pill(.335), mat(C.rose), V(0, .13, 0), m).scale.y = .3;
    for (let i = 0; i <= folds; i++) { const p = -long + i / folds * 2 * long, e = edge(p), q = p + long / folds; wall.push(V(p - .035, 0, -e), V(p + .035, 0, -e)); if (i < folds) wall.push(V(q - .03, 0, e * .55), V(q + .03, 0, e * .55)); }
    for (let i = folds; i >= 0; i--) { const p = -long + i / folds * 2 * long; wall.push(V(p, 0, edge(p))); }
    thin(add(tube(wall, () => .021, { closed: true, steps: 420, sides: 8 }), mat(C.deep), V(0, .24, 0), m)).scale.y = 5;
    crowd(dot(.018), Array.from({ length: 34 }, () => ({ p: V((rnd() - .5) * 1.3, .24, (rnd() - .5) * .44), c: C.navy })), m);
  }

  // A round bag, cut open at the top to show what it carries.
  function sac(x, z, r, color, inside) {
    add(new T.SphereGeometry(r, 32, 24, 0, TAU, .95, Math.PI - .95), mat(color, { side: T.DoubleSide }), V(x, r * .72, z)); add(new T.TorusGeometry(r * Math.sin(.95), .018, 10, 36), mat(color), V(x, r * .72 + r * Math.cos(.95), z)).rotation.x = Math.PI / 2;
    crowd(dot(r * .17), Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, w = Math.sqrt(i / 16) * r * .66; return { p: V(x + Math.cos(a) * w, r * .9, z + Math.sin(a) * w), c: inside[i % inside.length] }; }));
  }

  // Two centrioles, nine triplets each, and the tracks that start beside them.
  function threads() {
    const rods = (p, q) => crowd(new T.CylinderGeometry(.021, .021, .44, 8), Array.from({ length: 27 }, (_, i) => { const j = i % 3, a = Math.floor(i / 3) / 9 * TAU + j * .13, r = .15 + j * .035; return { p: V(Math.cos(a) * r, 0, Math.sin(a) * r).applyQuaternion(q).add(p), q, c: j === 1 ? 0x8fd0a8 : C.green }; }));
    rods(HUB, new T.Quaternion()); rods(HUB.clone().add(V(.06, -.04, -.42)), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2));
    for (let k = 0; k < 13; k++) { const a = -1.25 + k * .29, end = V(Math.cos(a) * (A - .75) * .98, .05, Math.sin(a) * (B - .65)), start = V(HUB.x + Math.cos(a) * .35, .07, HUB.z + Math.sin(a) * .25); add(tube([start, start.clone().lerp(end, .5).add(V(0, .02, (rnd() - .5) * .5)), end], () => .015, { steps: 40, sides: 6 }), mat(0xa4bfee)).userData.bare = true; }
  }
}

const on = new T.Matrix4().compose(V(0, .86, 4.42), new T.Quaternion(), V(.79, .79, .79)), label = (text, p, pos, phone) => ({ text, at: () => p.clone().applyMatrix4(on), pos, phone });
export default {
  question: 'What is going on inside a cell?', action: 'Send a protein out', mount, width: 11.2,
  labels: [
    label('Nucleus', V(-2, .6, -.75), [-372, 24]), label('Rough ER', V(-3.42, .3, -1), [-462, 52]), label('Cell membrane', V(-5.3, .05, -1.45), [-540, 82]),
    label('Golgi apparatus', V(1.96, .36, .02), [318, 24]), label('Mitochondrion', V(3.8, .4, -1.3), [440, 52]), label('Lysosome', V(4.95, .4, -.4), [536, 82]),
  ],
};
