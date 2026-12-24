// An animal cell, cut open and lying on the desk: what is at work in it, and where each part sits.
// It is built around its own middle, y up out of the cut, then laid on the desk as a whole. Every bag in it is cut open near the same height.
import { C, T, V, mat, mix, random } from '../desk.js';
import { between, glue, grain, many, tube } from '../parts.js';

const TAU = Math.PI * 2, SHADE = 0x5c83cf, TAIL = 0xe7cf86, PAPER = 0xfcfdff;

// Where things are: [x, z, …] from the middle of the cell.
const WIDE = {
  at: V(0, .86, 4.42), size: .79, cell: [6.1, 3.05], nucleus: [-1.5, -.12, 1.27],
  sheets: [[1.6, 4.5], [1.95, 4.7], [2.85, 4.72], [2.98, 4.74]],                                                      // rough ER: the turn each sheet begins and ends at, seen from the nucleus
  net: [[-1.42, -2.02, .2], [-1.36, -2.45, .2], [-.95, -1.98, .24], [-.86, -2.42, .16], [-.46, -2.2, .3], [-.02, -2.46, .18], [.02, -1.92, .2], [.42, -2.2, .32], [.46, -1.52, .18], [.9, -2.42, .18], [.95, -1.88, .3], [1.36, -2.16, .2], [.95, -1.28, .26], [1.4, -1.6, .18], [1.86, -1.84, .3], [1.86, -2.26, .2], [1.78, -1.22, .2]], // smooth ER
  ties: [[0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 6], [4, 5], [5, 7], [6, 7], [6, 8], [7, 9], [7, 10], [8, 10], [8, 12], [9, 11], [10, 11], [10, 13], [12, 13], [11, 15], [13, 14], [14, 15], [13, 16]], open: [[5, .4], [12, .42], [15, .4], [16, .4], [3, .38]],
  golgi: [1.42, .55, .98],
  mitochondria: [[3.72, -1.22, .3, .98], [4.2, 1.28, .32, .95], [-4.25, 1, -.4, .92], [-.3, 2.12, -.12, .85]],
  lysosomes: [[4.92, -.5, .3], [2.62, -2.05, .24], [-4.98, -.3, .25], [2.95, 1.98, .27], [-2.75, 1.96, .25]], peroxisomes: [[.72, -.8, .2]],
};

/* ---- Lines seen from above: places [x, z] with the way out of the line at each ---- */
const round = (x, z, r, n = 48) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a); return [x + c * r, z + s * r, c, s]; });
// A path f(u) fattened by half(u) on either side, round at both ends.
function strip(f, half, steps = 48, turns = 7) {
  const line = [], at = (u, a) => { const [x, z] = f(u), [p, q] = f(u - .004), [s, t] = f(u + .004), l = Math.hypot(s - p, t - q), dx = (s - p) / l, dz = (t - q) / l, nx = dz * Math.cos(a) + dx * Math.sin(a), nz = -dx * Math.cos(a) + dz * Math.sin(a), h = half(u); line.push([x + nx * h, z + nz * h, nx, nz]); };
  for (let i = 0; i <= steps; i++) at(i / steps, 0); for (let i = 1; i < turns; i++) at(1, i / turns * Math.PI);
  for (let i = steps; i >= 0; i--) at(i / steps, Math.PI); for (let i = 1; i < turns; i++) at(0, Math.PI + i / turns * Math.PI); return line;
}
// Any closed line through these places, walked in n even steps.
function walk(places, n) {
  const curve = new T.CatmullRomCurve3(places.map(([x, z]) => V(x, 0, z)), true, 'centripetal'); curve.arcLengthDivisions = n * 2; const all = curve.getSpacedPoints(n);
  return all.slice(0, n).map((p, i) => { const a = all[(i + n - 1) % n], b = all[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z); return [p.x, p.z, (b.z - a.z) / l, (a.x - b.x) / l]; });
}

/* ---- Bags ---- */
// A bag cut open: its outline, swept with the shape of its wall, [out, up, colour] from the foot over the rim and down inside.
function bag(line, wall) {
  const n = line.length, m = wall.length, place = [], normal = [], color = [], index = [], tint = new T.Color();
  const lean = wall.map((w, j) => { let a = 0, b = 0; for (const [p, q] of [[wall[j - 1], w], [w, wall[j + 1]]]) if (p && q) { a += q[1] - p[1]; b += p[0] - q[0]; } const l = Math.hypot(a, b); return [a / l, b / l]; });
  for (let i = 0; i <= n; i++) { const [x, z, nx, nz] = line[i % n]; wall.forEach(([out, up, tone], j) => { place.push(x + nx * out, up, z + nz * out); normal.push(nx * lean[j][0], lean[j][1], nz * lean[j][0]); tint.set(tone); color.push(tint.r, tint.g, tint.b); if (i < n && j < m - 1) { const k = i * m + j; index.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); } }); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(place, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new T.Float32BufferAttribute(color, 3)); g.setIndex(index); return g;
}
// What a bag is filled with, up to this height.
const fill = (line, inset, up) => new T.ShapeGeometry(new T.Shape(line.map(([x, z, nx, nz]) => new T.Vector2(x - nx * inset, nz * inset - z)))).rotateX(-Math.PI / 2).translate(0, up, 0);
// An upright wall with a cut edge, and a belly that curves in below.
const upright = (high, thick, side, rim, inner, floor, foot = 0) => [[0, foot, side], [0, high - .014, side], [-.012, high, rim], [.012 - thick, high, rim], [-thick, high - .014, inner], [-thick, floor, inner]];
const belly = (r, high, thick, side, rim, inner, floor) => [...[-1.05, -.78, -.52, -.26, 0].map((a) => [r * (Math.cos(a) - 1), high - .014 + Math.sin(a) * r, side]).filter(([, y]) => y > -.12), [-.012, high, rim], [.012 - thick, high, rim], [-thick, high - .014, inner], [-thick, floor, inner]];

function mount(d) {
  const L = WIDE, rnd = random(5), g = new T.Group(); g.position.copy(L.at); g.scale.setScalar(L.size); d.root.add(g);
  const add = (geometry, use = {}) => { const m = new T.Mesh(geometry, mat(0xffffff, { vertexColors: true })); Object.assign(m.userData, use); g.add(m); return m; };
  const crowd = (geometry, list, use = {}) => { const m = many(geometry, mat(0xffffff, { vertexColors: true }), list); Object.assign(m.userData, use); g.add(m); return m; };
  const small = (geometry, list) => crowd(geometry, list, { flat: true });                                             // grains bring their own outline and throw no shadow
  const [A, B] = L.cell, [nx, nz, nr] = L.nucleus, taken = [[nx, nz, nr]];

  membrane(); nucleus(); rough(); smooth(); golgi(); mitochondria(); sacs(); threads(); loose();

  // Two rows of lipids, heads out and tails in, one tail of each with a kink; channels through it; below it the outside of the cell.
  function membrane() {
    const heads = [], tails = [], gates = [], skin = [], places = [], step = .108;
    for (let i = 0, run = 0, last = V(A, 0, 0); i <= 6000; i++) { const t = i / 6000 * TAU, p = V(Math.cos(t) * A, 0, Math.sin(t) * B); run += p.distanceTo(last); last = p; if (run >= places.length * step) places.push(t); }
    const face = (t) => { const x = Math.cos(t) * B, z = Math.sin(t) * A, l = Math.hypot(x, z); return [x / l, z / l]; };
    places.forEach((t, i) => {
      const [ox, oz] = face(t), at = (out, along = 0) => V(Math.cos(t) * A + ox * out - oz * along, .04, Math.sin(t) * B + oz * out + ox * along);
      if (i % 34 === 16 || i % 34 === 17) { for (const k of [-.03, .06]) gates.push({ ...between(at(.12, k), at(-.52, k)), s: 1, c: i % 2 ? C.green : C.straw }); return; }
      const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(-oz, ox)), back = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(oz, -ox));
      heads.push({ p: at(0), c: C.navy }, { p: at(-.4), c: C.blue }); tails.push({ p: at(0), q: back }, { p: at(-.4), q });
    });
    for (let k = 1; k < 8; k++) places.forEach((t, i) => { const u = k * .13, a = mix(t, places[i + 1] ?? TAU, k % 2 / 2); if (Math.sin(a) > -.12) skin.push({ p: V(Math.cos(a) * A * Math.cos(u), .04 - Math.sin(u) * 1.1, Math.sin(a) * B * Math.cos(u)), c: k < 2 ? 0x86a3dd : k < 3 ? 0x6f8fd2 : SHADE }); });
    small(grain(.056), heads); small(grain(.062, { sides: 8, rings: 2 }), skin);
    small(glue([[[0, 0, .03], [.1, 0, .034], [.19, 0, .028]], [[0, 0, -.03], [.1, 0, -.024], [.185, 0, -.056]]].map((l) => [tube(l.map((p) => V(...p)), () => .0115, { sides: 4, steps: 2 }), TAIL])), tails);
    crowd(glue([[new T.CapsuleGeometry(.056, .62, 3, 10)]]), gates);
    const edge = places.map((t) => [Math.cos(t) * A, Math.sin(t) * B, ...face(t)]);
    const shell = new T.SphereGeometry(1, 64, 10, 0, TAU, Math.PI / 2, Math.PI / 2).applyMatrix4(new T.Matrix4().makeScale(A, 1.06, B)); add(glue([[shell, 0x7391d0], [fill(edge, 0, -.045), 0x9fb7e6]]), { fine: true });
    add(glue([[fill(edge, .42, -.02), PAPER]]), { flat: true });
  }

  // A double wall with pores through it, strands of DNA on their beads, and the nucleolus.
  function nucleus() {
    const line = round(nx, nz, nr, 96), high = .55, pores = [], beads = [], core = [];
    add(glue([[bag(line, [...belly(nr, high, .055, C.navy, C.navy, SHADE, .49).slice(0, -1), [-.055, .5, SHADE], [-.14, .5, SHADE], [-.14, .53, SHADE], [-.152, .545, 0x86a6e8], [-.17, .545, 0x86a6e8], [-.18, .53, 0x9fb9ee], [-.18, .46, 0x9fb9ee]])], [fill(line, .17, .47), 0xbdd1f7]]));
    const ring = (r, size) => glue([[new T.TorusGeometry(r, size, 6, 14)]]), facing = (v) => new T.Quaternion().setFromUnitVectors(V(0, 0, 1), v);
    for (let i = 0; i < 16; i++) { const a = (i + .3) / 16 * TAU, v = V(Math.cos(a), 0, Math.sin(a)); pores.push({ p: V(nx, high + .01, nz).addScaledVector(v, nr - .095), q: facing(v), s: 1.12, c: C.straw }); }
    for (let i = 0; i < 40; i++) { const u = .1 + (i % 3) * .12 + rnd() * .04, a = -.15 + i / 40 * 3.45, v = V(Math.cos(a) * Math.cos(u), -Math.sin(u), Math.sin(a) * Math.cos(u)); pores.push({ p: V(nx, high, nz).addScaledVector(v, nr), q: facing(v), c: 0x9fc0f5 }); }
    crowd(ring(.075, .022), pores, { fine: true });
    // Each strand goes on as straight as it can while it keeps clear of the others, of the wall and of the nucleolus.
    const free = (x, z, k, i) => Math.hypot(x, z) < nr - .26 && Math.hypot(x - .3, z + .12) > .43 && beads.every((b) => (b.k === k && i - b.i < 7) || Math.hypot(b.x - x, b.z - z) > .1);
    for (let k = 0; k < 90; k++) {
      let x = (rnd() - .5) * 2, z = (rnd() - .5) * 2, a = rnd() * TAU, bend = 0; const from = beads.length; if (!free(x, z, -1, 0)) continue;
      for (let i = 0; i < 90; i++) {
        beads.push({ x, z, k, i, p: V(nx + x, .5, nz + z), c: [C.navy, SHADE, 0x86a6e8][from % 3] }); bend = bend * .92 + (rnd() - .5) * .16;
        const turn = [0, .18, -.18, .36, -.36, .5, -.5].find((q) => [.052, .13, .2].every((far, n) => free(x + Math.cos(a + bend + q * (1 + n * .7)) * far, z + Math.sin(a + bend + q * (1 + n * .7)) * far, k, i + 1 + n))); if (turn === undefined) break;
        a += bend + turn; if (turn) bend *= .5; x += Math.cos(a) * .052; z += Math.sin(a) * .052;
      }
      if (beads.length - from < 12) beads.length = from;
    }
    small(grain(.03, { sides: 8, rings: 2, line: .008 }), beads);
    for (let i = 0; i < 120; i++) { const h = 1 - (i + .5) / 100, w = Math.sqrt(Math.max(0, 1 - h * h)) * .33, a = i * 2.39996; if (h > -.1) core.push({ p: V(nx + .3 + Math.cos(a) * w, .5 + h * .24, nz - .12 + Math.sin(a) * w), c: i % 4 ? C.red : 0xdd8674 }); }
    small(grain(.056, { line: .008 }), core);
  }

  // Folded sheets, each with an inside of its own and ribosomes on its outside.
  function rough() {
    const all = [], studs = [];
    L.sheets.forEach(([from, to], k) => {
      const rx = 1.8 + k * .38, rz = 1.56 + k * .29, half = k ? .1 : .13, f = (u) => { const a = mix(from, to, u); return [nx + Math.cos(a) * rx, nz + Math.sin(a) * rz]; }, line = strip(f, () => half, 64), tone = k % 2 ? C.sky : C.blue;
      all.push([bag(line, upright(.4, .042, tone, C.pale, C.navy, .24))], [fill(line, .04, .25), C.navy]);
      const long = Math.round((to - from) * rz / .125); for (let i = 1; i < long; i++) for (const side of [-1, 1]) { const u = (i + rnd() * .4) / long, [x, z] = f(u), [p, q] = f(u + .01), l = Math.hypot(p - x, q - z), out = side * (half + .02); studs.push({ p: V(x + (q - z) / l * out, .1 + rnd() * .24, z - (p - x) / l * out), c: 0xffffff }); }
      for (let i = 0; i <= 12; i++) taken.push([...f(i / 12), .2]);
    });
    add(glue(all)); small(ribosome(), studs);
  }

  // A net of tubes that goes on from the rough ER; where one rises past the cut it stands open.
  function smooth() {
    const knots = L.net.map(([x, z, y]) => V(x, y, z)), pipes = [];
    for (const [a, b] of L.ties) { const p = knots[a], q = knots[b], side = V(p.z - q.z, 0, q.x - p.x).multiplyScalar(.12 * (a % 2 ? 1 : -1)); pipes.push([tube([p, p.clone().lerp(q, .5).add(side).setY((p.y + q.y) / 2 + .03), q], (t) => .056 + .016 * Math.abs(t * 2 - 1) ** 3, { sides: 9, steps: 9 }), C.sky]); taken.push([(p.x + q.x) / 2, (p.z + q.z) / 2, .14]); }
    for (const p of knots) { pipes.push([new T.SphereGeometry(.073, 12, 8).translate(p.x, p.y, p.z), C.sky]); taken.push([p.x, p.z, .16]); }
    for (const [i, h] of L.open) { const { x, z, y } = knots[i], line = round(x, z, .066, 16); pipes.push([bag(line, upright(h, .02, C.sky, C.card, C.navy, h - .1, y))], [fill(line, .018, h - .09), SHADE]); }
    add(glue(pipes));
  }

  // A stack of flat bags, wider at their rims, bowed towards the nucleus.
  function golgi() {
    const [gx, gz, long] = L.golgi, all = [];
    for (let k = 0; k < 5; k++) {
      const w = long - Math.abs(k - 1.8) * .07, line = strip((u) => { const t = u * 2 - 1; return [gx + k * .27 + t * t * .36, gz + t * w]; }, (u) => .092 + .05 * Math.abs(u * 2 - 1) ** 4, 40, 9), tone = new T.Color(C.straw).lerp(new T.Color(0xfbe7b0), k / 5);
      all.push([bag(line, upright(.44, .038, tone, C.cream, tone, .3))], [fill(line, .035, .31), 0xfdf6dd]); for (let i = 0; i < line.length; i += 6) taken.push([line[i][0], line[i][1], .1]);
    }
    add(glue(all));
  }

  // Cut open: the outer wall, the inner one in deep folds, and small ribosomes of its own.
  function mitochondria() {
    const half = .46, r = .4, outer = strip((u) => [mix(-half, half, u), 0], () => r, 12, 12), edge = (p) => Math.sqrt(Math.max(0, (r - .085) ** 2 - Math.max(0, Math.abs(p) - half) ** 2)), folds = [], w = .034, n = 9, gap = .148;
    const fold = (p, side, way) => { const e = edge(p) * side; for (const [a, b] of [[-w, 1], [-w, -.2], [-w * .6, -.5], [w * .6, -.5], [w, -.2], [w, 1]]) folds.push([p + a * way, e * b]); };
    for (let i = 0; i < n; i += 2) fold((i - (n - 1) / 2) * gap, -1, 1); folds.push([half + r - .1, -.06], [half + r - .1, .06]); for (let i = n - 2; i > 0; i -= 2) fold((i - (n - 1) / 2) * gap, 1, -1); folds.push([-half - r + .1, .06], [-half - r + .1, -.06]);
    const inner = walk(folds, 260), dots = Array.from({ length: 22 }, () => [grain(.016, { sides: 6, rings: 1, line: .006, x: (rnd() - .5) * 1.2, y: .4, z: (rnd() - .5) * .3 })]);
    const all = [[bag(outer, belly(.36, .46, .05, C.red, C.rose, C.red, .3))], [fill(outer, .045, .3), C.rose], [bag(inner, upright(.47, .03, C.deep, 0xf0a795, C.deep, .33, .3))], [fill(inner, .028, .34), 0xfbe3da]];
    crowd(glue(all), L.mitochondria.map(([x, z, turn, size]) => { for (const p of [-.5, 0, .5]) taken.push([x + Math.cos(turn) * p, z - Math.sin(turn) * p, .42]); return { p: V(x, 0, z), q: new T.Quaternion().setFromAxisAngle(V(0, 1, 0), turn), s: size }; }));
  }

  // Round bags with what they carry: lysosomes with what they take apart, a peroxisome.
  function sacs() {
    const ball = (side, rim, inner) => { const line = round(0, 0, 1, 28); return glue([[bag(line, belly(1, 1.02, .15, side, rim, inner, .6)), 0], [fill(line, .14, .62), inner]]); }, bits = [];
    const load = ([x, z, r], tones) => { taken.push([x, z, r + .05]); for (let i = 0; i < 13; i++) { const a = i * 2.4, q = Math.sqrt((i + .4) / 13) * r * .68; bits.push({ p: V(x + Math.cos(a) * q, r * .74, z + Math.sin(a) * q), s: r * .19, c: tones[i % tones.length] }); } return { p: V(x, 0, z), s: r }; };
    crowd(ball(C.green, C.mint, C.mint), L.lysosomes.map((s) => load(s, [C.red, C.straw, C.navy, C.mint, C.white]))); crowd(ball(C.sky, C.pale, C.pale), L.peroxisomes.map((s) => load(s, [C.navy, C.blue])));
    small(grain(1, { sides: 8, rings: 2, line: .2 }), bits);
  }

  // Two centrioles, nine rows of three tubes each, and the tracks that start beside them.
  function threads() {
    const hub = V(.28, .3, .38), rods = [], rails = []; taken.push([hub.x, hub.z, .35]);
    for (const [p, q] of [[hub, new T.Quaternion()], [hub.clone().add(V(.06, -.04, -.42)), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2)]]) for (let i = 0; i < 27; i++) { const j = i % 3, a = Math.floor(i / 3) / 9 * TAU + j * .13, r = .15 + j * .035; rods.push([new T.CylinderGeometry(.021, .021, .44, 7), j === 1 ? 0x8fd0a8 : C.green, new T.Matrix4().compose(V(Math.cos(a) * r, 0, Math.sin(a) * r).applyQuaternion(q).add(p), q, V(1, 1, 1))]); }
    add(glue(rods), { fine: true });
    for (let k = 0; k < 13; k++) { const a = -1.25 + k * .29, end = V(Math.cos(a) * (A - .75) * .98, .02, Math.sin(a) * (B - .65)), start = V(hub.x + Math.cos(a) * .35, .02, hub.z + Math.sin(a) * .25); rails.push([tube([start, start.clone().lerp(end, .5).add(V(0, .02, (rnd() - .5) * .5)), end], () => .015, { steps: 24, sides: 5 }), 0xa4bfee]); }
    add(glue(rails), { flat: true });
  }

  // Ribosomes that float free, spread evenly where there is room.
  function loose() {
    const spots = []; for (let i = 0; i < 4000 && spots.length < 210; i++) { const x = (rnd() * 2 - 1) * A, z = (rnd() * 2 - 1) * B; if ((x / (A - .6)) ** 2 + (z / (B - .6)) ** 2 < 1 && taken.every(([p, q, r]) => Math.hypot(p - x, q - z) > r + .08) && spots.every((s) => Math.hypot(s.p.x - x, s.p.z - z) > .24)) spots.push({ p: V(x, .04, z), c: 0xffffff }); }
    small(ribosome(), spots);
  }
}
const ribosome = () => glue([[grain(.042, { sides: 8, rings: 2, line: .009, tone: C.navy })], [grain(.03, { sides: 7, rings: 2, line: .009, x: .034, y: .036, tone: 0x6f95df })]]);

const on = new T.Matrix4().compose(WIDE.at, new T.Quaternion(), V(WIDE.size, WIDE.size, WIDE.size)), label = (text, p, pos, phone) => ({ text, at: () => p.clone().applyMatrix4(on), pos, phone });
export default {
  ground: WIDE.at.y - .02 * WIDE.size,
  question: 'What is going on inside a cell?', action: 'Send a protein out', mount, width: 13.2, deep: 4.2, phone: 9.4, head: .3,
  labels: [
    label('Nucleus', V(-2, .6, -.75), [-372, 24]), label('Rough ER', V(-3.42, .3, -1), [-462, 52]), label('Cell membrane', V(-5.3, .05, -1.45), [-540, 82]),
    label('Golgi apparatus', V(1.96, .36, .02), [318, 24], { pos: [226, 36] }), label('Mitochondrion', V(3.8, .4, -1.3), [440, 52], false), label('Lysosome', V(4.95, .4, -.4), [536, 82], false),
  ],
};
