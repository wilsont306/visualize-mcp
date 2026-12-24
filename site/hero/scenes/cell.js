// An animal cell, cut open and lying on the desk: what is at work in it, what each part does, and the way a protein takes out of it.
// It is built around its own middle, y up out of the cut, then laid on the desk as a whole. Every bag in it is cut open near the same height.
import { C, T, V, clamp, ease, mat, mix, pens, random } from '../desk.js';
import { between, glue, grain, many, tube } from '../parts.js';
import { FLOOR, TAU, outward, plan, ring, strip, walk } from '../plans/cell.js';

const SHADE = 0x5c83cf, TAIL = 0xe7cf86, PAPER = 0xfcfdff, INK = { thin: new T.Color(C.soft), bold: new T.Color(C.line) }, FAINT = new T.Color(.93, .95, 1);

// What the parts are called and what each does, in at most six words on two lines. The first six have a label of their own.
export const PARTS = {
  nucleus: ['Nucleus', 'Keeps the\ncell’s DNA safe'], rough: ['Rough ER', 'Builds and\nfolds proteins'], membrane: ['Cell membrane', 'Decides what\ngets in and out'],
  golgi: ['Golgi apparatus', 'Finishes, sorts\nand packs proteins'], mito: ['Mitochondrion', 'Turns food into\nusable energy'], lyso: ['Lysosome', 'Breaks down\nworn-out parts'],
  dna: ['DNA', 'The recipes for\nevery protein'], nucleolus: ['Nucleolus', 'Makes the parts\nof ribosomes'], pore: ['Nuclear pore', 'Lets messages\nout of the nucleus'], ribosome: ['Ribosome', 'Builds proteins\nfrom a message'],
  smooth: ['Smooth ER', 'Makes fats and\nstores calcium'], vesicle: ['Vesicle', 'Carries cargo\naround the cell'], thread: ['Microtubule', 'A track that\nvesicles ride on'], hub: ['Centrioles', 'Sit where\nthe tracks begin'],
  perox: ['Peroxisome', 'Breaks down fats\nand poisons'], gate: ['Channel protein', 'A gate through\nthe membrane'],
};
// How much of the cell is seen from near each part, in units around it, and the smaller parts that have a name there: where its words stand.
const NEAR = { nucleus: 1.45, rough: 1.75, smooth: 1.35, golgi: 1.35, mito: .95, lyso: .6, perox: .5, hub: .7, membrane: .9, gate: .62, ribosome: .5, vesicle: .5, thread: .8, dna: .62, nucleolus: .6, pore: .42 };
const INSIDE = { nucleus: { dna: [[-150, -96], [-104, -14]], nucleolus: [[130, -80], [66, -56]], pore: [[140, 60], [26, 74]] }, rough: { ribosome: [[-90, 70], [-50, 60]] }, membrane: { gate: [[80, -70], [50, -60]] }, hub: { thread: [[90, 50], [60, 50]] } };
// The way of a protein: when each stage begins, its most telling moment, the parts at work, the part that is named (and whose own label that name lies `over`), what is said.
const STAGES = [
  { from: 0, pose: 1.35, parts: ['nucleus', 'dna'], label: 'nucleus', line: 'A recipe in the DNA is copied' },
  { from: 1.7, pose: 2.3, parts: ['nucleus', 'pore'], label: 'pore', over: 'nucleus', line: 'The copy, a message, leaves by a pore' },
  { from: 3, pose: 4.2, parts: ['rough'], label: 'ribosome', line: 'A ribosome reads it and builds a protein' },
  { from: 4.75, pose: 5.6, parts: ['rough'], label: 'rough', line: 'The protein folds inside the rough ER' },
  { from: 5.95, pose: 6.75, parts: ['thread'], label: 'vesicle', line: 'A small bag, a vesicle, carries it on' },
  { from: 7.4, pose: 8.45, parts: ['golgi'], label: 'golgi', line: 'The Golgi finishes it and sorts it' },
  { from: 8.95, pose: 9.75, parts: ['thread'], label: 'vesicle', line: 'A new vesicle takes it to the membrane' },
  { from: 10.3, pose: 10.95, parts: ['membrane'], label: 'membrane', line: 'The two join, and the protein is out' },
], END = 11.7, LAST = ['This is how insulin leaves a cell', 'Antibodies leave cells the same way', 'So do the enzymes that digest food', 'A real cell takes half an hour or more'], ROUTE = ['nucleus', 'rough', 'golgi', 'membrane'];
const STRAW = { golgi: .4, pore: .4, tails: .6 };   // straw is close to yellow, so these stay a little back while the way is told

/* ---- Bags ---- */
// A bag cut open: its outline, swept with the shape of its wall, [out, up, colour] from the foot over the rim and down inside; `wall` may be a function of x and z.
function bag(line, wall, closed = true) {
  const n = line.length, place = [], normal = [], color = [], index = [], tint = new T.Color(); let shape, lean;
  for (let i = 0; i < n + closed; i++) {
    const [x, z, nx, nz] = line[i % n], now = typeof wall === 'function' ? wall(x, z) : wall, m = now.length;
    if (now !== shape) { shape = now; lean = now.map((w, j) => { let a = 0, b = 0; for (const [p, q] of [[now[j - 1], w], [w, now[j + 1]]]) if (p && q) { a += q[1] - p[1]; b += p[0] - q[0]; } const l = Math.hypot(a, b); return [a / l, b / l]; }); }
    now.forEach(([out, up, tone], j) => { place.push(x + nx * out, up, z + nz * out); normal.push(nx * lean[j][0], lean[j][1], nz * lean[j][0]); tint.set(tone); color.push(tint.r, tint.g, tint.b); if (i < n + closed - 1 && j < m - 1) { const k = i * m + j; index.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); } });
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(place, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new T.Float32BufferAttribute(color, 3)); g.setIndex(index); return g;
}
// What a bag is filled with, up to this height, maybe a function of x and z.
function fill(line, inset, up, holes = []) {
  const flat = (l) => l.map(([x, z, nx, nz]) => new T.Vector2(x - nx * inset, nz * inset - z)), s = new T.Shape(flat(line)); s.holes = holes.map((hole) => new T.Path(flat(hole)));
  const g = new T.ShapeGeometry(s).rotateX(-Math.PI / 2), place = g.attributes.position; for (let i = 0; i < place.count; i++) place.setY(i, typeof up === 'function' ? up(place.getX(i), place.getZ(i)) : up); return g;
}
// An upright wall with a cut edge, and a belly that curves in below.
const upright = (high, thick, side, rim, inner, floor, foot = 0) => [[0, foot, side], [0, high - .014, side], [-.012, high, rim], [.012 - thick, high, rim], [-thick, high - .014, inner], [-thick, floor, inner]];
const belly = (r, high, thick, side, rim, inner, floor) => [...[-1.05, -.78, -.52, -.26, 0].map((a) => [r * (Math.cos(a) - 1), high - .014 + Math.sin(a) * r, side]).filter(([, y]) => y > -.12), [-.012, high, rim], [.012 - thick, high, rim], [-thick, high - .014, inner], [-thick, floor, inner]];
const ball = (side, rim, inner) => { const line = ring(0, 0, 1, 32); return glue([[bag(line, belly(1, 1.02, .15, side, rim, inner, .6))], [fill(line, .14, .62), inner]]); };
// Paint that turns to plain paper: by veil.x, and at the back, where the rough ER becomes the smooth one between veil.z and veil.w, by veil.y.
const paper = (veil) => {
  const m = mat(0xffffff, { vertexColors: true }), kit = m.onBeforeCompile; m.onBeforeCompile = (s) => {
    kit(s); s.uniforms.veil = { value: veil }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float across;').replace('#include <begin_vertex>', '#include <begin_vertex>\nacross = position.z < 0. ? position.x : -99.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 veil; varying float across;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, 1.), mix(veil.x, veil.y, smoothstep(veil.z, veil.w, across)));');
  }; return m;
};
const ribosome = () => glue([[grain(.042, { sides: 12, line: .009, tone: C.navy })], [grain(.03, { sides: 10, line: .009, x: .034, y: .036, tone: 0x6f95df })]]);

function mount(d) {
  const { L, on, face, rim, polar, sheet, strands, er: [outer, ...holes], golgi: stack, mito } = plan(d.phone), rnd = random(5), g = new T.Group(), [A, B] = L.cell, [nx, nz, nr] = L.nucleus, taken = L.hub ? [[...L.hub, .35]] : []; g.applyMatrix4(on); g.updateMatrixWorld(true); d.root.add(g);
  // Every part has paint and pens of its own, so that it can turn to plain paper while another one is looked at.
  const skins = {}, solid = [], pale = (pen, full, v) => pen.uniforms.color.value.copy(full).lerp(FAINT, v);
  const skin = (name) => {
    if (skins[name]) return skins[name];
    const veil = new T.Vector4(), own = pens();
    return (skins[name] = { veil: 0, paint: paper(veil), pens: own, show(v) { veil.x = veil.y = v; for (const k in own) pale(own[k], INK[k], v); } });
  };
  const put = (part, m, use) => { Object.assign(m.userData, { part, pens: skin(part).pens }, use); g.add(m); solid.push(m); return m; };   // `part` in `use`: what it belongs to, if only its paint is its own
  const add = (part, geometry, use) => put(part, new T.Mesh(geometry, skin(part).paint), use), crowd = (part, geometry, list, use) => put(part, many(geometry, skin(part).paint, list), use);
  const small = (part, geometry, list, use) => crowd(part, geometry, list, { flat: true, ...use });                                 // grains bring their own outline and throw no shadow
  const aloft = (m) => { d.dress(m); m.castShadow = false; return m; };                                                            // outlined by the kit, but throws no shadow either
  // What the way of the protein is played with: all in highlighter yellow, and seen only while it is told. What moves throws no shadow of its own.
  const gold = mat(0xffffff, { vertexColors: true }), players = new T.Group(), cast = (m, use) => { Object.assign(m.userData, use); players.add(m); return aloft(m); }; players.visible = false; g.add(players);
  const facing = (v) => new T.Quaternion().setFromUnitVectors(V(0, 0, 1), v), turned = (a) => new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
  const rails = [...L.rides, ...L.tracks.map((p) => [L.hub, ...p])].map((p, i) => new T.CatmullRomCurve3(walk(p, 24).slice(i < 2 ? 0 : 4).map(([x, z]) => V(x, .02, z)))); for (const r of rails) for (const p of r.points) taken.push([p.x, p.z, rails.indexOf(r) < 2 ? .22 : .03]);
  const HIGH = .55, open = membrane(); nucleus(); reticulum(); golgi(); mitochondria(); sacs(); threads(); const floating = loose();

  // Two rows of lipids, heads out and tails in, one tail of each with a kink; channels through it; below it the outside of the cell.
  function membrane() {
    const gates = [], hull = [], places = [], step = .108;
    const at = (t, out, along = 0, y = .04) => { const [ox, oz] = face(t); return V(Math.cos(t) * A + ox * out - oz * along, y, Math.sin(t) * B + oz * out + ox * along); };
    for (let i = 0, run = 0, last = at(L.exit, 0); i <= 6000; i++) { const t = L.exit + i / 6000 * TAU, p = at(t, 0); run += p.distanceTo(last); last = p; if (run >= (places.length + .5) * step) places.push(t); }
    const n = places.length, lipids = places.map((t, i) => { const [ox, oz] = face(t); return { t, from: i < n / 2 ? i + .5 : i - n + .5, gate: L.gates.some((k) => Math.abs(i - k) < 3), q: turned(Math.atan2(-oz, ox)), back: turned(Math.atan2(oz, -ox)) }; });   // `from`: how many places from the exit
    for (const i of L.gates) for (const k of [-.186, -.062, .062, .186]) gates.push({ ...between(at(places[i], .12, k), at(places[i], -.52, k)), s: 1, c: Math.abs(k) > .1 ? C.green : C.mint });
    const bare = lipids.filter((l) => !l.gate), push = (gap, i) => Math.sign(i) * gap * Math.exp(-Math.abs(i) / 9), lay = (gap) => [bare.flatMap(({ t, from }) => [{ p: at(t, 0, push(gap, from)), c: C.navy }, { p: at(t, -.4, push(gap, from)), c: C.blue }]), bare.flatMap(({ t, from, q, back }) => [{ p: at(t, 0, push(gap, from)), q: back }, { p: at(t, -.4, push(gap, from)), q }])];
    for (let k = 1; k < 8; k++) places.forEach((t, i) => { const u = k * .13, a = mix(t, places[i + 1] ?? L.exit + TAU, k % 2 / 2); if (Math.sin(a) > -.12) hull.push({ p: V(Math.cos(a) * A * Math.cos(u), .04 - Math.sin(u) * 1.1, Math.sin(a) * B * Math.cos(u)), c: k < 2 ? 0x86a3dd : k < 3 ? 0x6f8fd2 : SHADE }); });
    // a lipid: a head and two tails, one of them with a kink
    const legs = [[[0, 0, .028], [.1, 0, .03], [.19, 0, .026]], [[0, 0, -.028], [.1, 0, -.024], [.188, 0, -.046]]], tail = glue(legs.map((l) => [tube(l.map((p) => V(...p)), () => .0105, { sides: 4, steps: 2 }), TAIL]));
    const [h, s] = lay(0), heads = small('membrane', grain(.056, { sides: 14 }), h), tails = small('tails', tail, s, { part: 'membrane' });
    small('membrane', grain(.062, { sides: 10, rings: 2 }), hull);
    aloft(crowd('gate', glue([[new T.CapsuleGeometry(.056, .62, 3, 12)]]), gates));
    add('membrane', glue([[new T.SphereGeometry(1, 64, 10, 0, TAU, Math.PI / 2, Math.PI / 2).applyMatrix4(new T.Matrix4().makeScale(A, 1.06, B)), 0x7391d0], [fill(rim, 0, -.045), 0x9fb7e6]]), { fine: true });
    add('inside', glue([[fill(rim, .42, -.02), PAPER]]), { flat: true, part: null });
    // The exit: the lipids part by `gap` on either side of it, and the skin of a vesicle fills in.
    const patch = [grain(.056, { sides: 14, tone: C.yellow }), tail].map((shape) => cast(many(shape, gold, Array.from({ length: 10 }, () => ({ p: V(), s: 1e-4 }))), { flat: true }));
    return { at: (out, along, y) => at(L.exit, out, along, y), part(gap, grown) { const [h, s] = lay(gap); heads.set(h); tails.set(s); const five = [-2, -1, 0, 1, 2].flatMap((i) => [0, -.4].map((out) => ({ out, p: at(L.exit, out, i * step), s: Math.max(1e-4, grown) }))); patch[0].set(five); patch[1].set(five.map((e) => ({ ...e, q: e.out ? lipids[0].q : lipids[0].back }))); } };
  }

  // A double wall with pores through it, strands of DNA on their beads, and the nucleolus.
  function nucleus() {
    const line = ring(nx, nz, nr, 96), pores = [], beads = [], core = [];
    add('nucleus', glue([[bag(line, [...belly(nr, HIGH, .055, C.navy, C.navy, SHADE, .49).slice(0, -1), [-.055, .5, SHADE], [-.14, .5, SHADE], [-.14, .53, SHADE], [-.152, .545, 0x86a6e8], [-.17, .545, 0x86a6e8], [-.18, .53, 0x9fb9ee], [-.18, .46, 0x9fb9ee]])], [fill(line, .17, .47), 0xbdd1f7]]));
    for (let i = 0; i < 16; i++) { const a = (i + .3) / 16 * TAU; pores.push({ p: polar(a, nr - .095, HIGH + .01), q: facing(polar(a, 1).sub(polar(0, 0))), s: 1.12, c: C.straw }); }
    for (let i = 0; i < 40; i++) { const u = .1 + (i % 3) * .12 + rnd() * .04, a = -.15 + i / 40 * 3.45, v = V(Math.cos(a) * Math.cos(u), -Math.sin(u), Math.sin(a) * Math.cos(u)); pores.push({ p: V(nx, HIGH, nz).addScaledVector(v, nr), q: facing(v), c: 0x9fc0f5 }); }
    crowd('pore', glue([[new T.TorusGeometry(.075, .022, 6, 16)]]), pores, { fine: true });
    // The gene that will be read lies along the wall. Every other strand goes on as straight as it can while it keeps clear of the others, of the wall and of the nucleolus.
    const long = Math.abs(L.gene[0] - L.gene[1]) * nr * .75, free = (x, z, k, i) => Math.hypot(x, z) < nr - .26 && Math.hypot(x - .3, z + .12) > .43 && beads.every((b) => (b.k === k && i - b.i < 7) || Math.hypot(b.x - x, b.z - z) > (b.k < 0 ? .3 : .1));
    for (let i = 0; i <= long / .052; i++) { const a = mix(...L.gene, i * .052 / long), x = Math.cos(a) * nr * .75, z = Math.sin(a) * nr * .75; beads.push({ x, z, k: -1, i, p: V(nx + x, .5, nz + z), c: SHADE }); }
    for (let k = 0; k < 90; k++) {
      let x = (rnd() - .5) * 2, z = (rnd() - .5) * 2, a = rnd() * TAU, bend = 0; const from = beads.length; if (!free(x, z, -2, 0)) continue;
      for (let i = 0; i < 90; i++) {
        beads.push({ x, z, k, i, p: V(nx + x, .5, nz + z), c: [C.navy, SHADE, 0x86a6e8][from % 3] }); bend = bend * .92 + (rnd() - .5) * .16;
        const turn = [0, .18, -.18, .36, -.36, .5, -.5].find((q) => [.052, .13, .2].every((far, n) => free(x + Math.cos(a + bend + q * (1 + n * .7)) * far, z + Math.sin(a + bend + q * (1 + n * .7)) * far, k, i + 1 + n))); if (turn === undefined) break;
        a += bend + turn; if (turn) bend *= .5; x += Math.cos(a) * .052; z += Math.sin(a) * .052;
      }
      if (beads.length - from < 12) beads.length = from;
    }
    small('dna', grain(.03, { sides: 10, rings: 2, line: .008 }), beads);
    for (let i = 0; i < 120; i++) { const h = 1 - (i + .5) / 100, w = Math.sqrt(Math.max(0, 1 - h * h)) * .33, a = i * 2.39996; if (h > -.1) core.push({ p: V(nx + .3 + Math.cos(a) * w, .5 + h * .24, nz - .12 + Math.sin(a) * w), c: i % 4 ? C.red : 0xdd8674 }); }
    small('nucleolus', grain(.056, { sides: 12, line: .008 }), core);
  }

  // The rough ER, folded sheets with ribosomes on their outside, and the smooth ER, a net of tubes.
  function reticulum() {
    const studs = [], smooth = (x, z) => ease((x - L.change[0]) / (L.change[1] - L.change[0])) * (z < 0), tone = (x, z) => new T.Color(C.blue).lerp(new T.Color(0xeaf0fc), smooth(x, z)), wall = (x, z) => upright(mix(.4, .27, smooth(x, z)), .042, tone(x, z), C.pale, C.navy, mix(.24, .13, smooth(x, z)));
    // One thing with two names: its paint and its ink change over from the one to the other in small steps.
    const both = new T.Vector4(0, 0, ...L.change), inks = Array.from({ length: 6 }, () => pens().bold), ink = () => inks.forEach((pen, k) => pale(pen, INK.bold, mix(both.x, both.y, k / 5))), coat = paper(both), lay = (geometry, use) => { const m = new T.Mesh(geometry, coat); Object.assign(m.userData, { part: 'rough' }, use); g.add(m); solid.push(m); };
    skins.rough = { veil: 0, show(v) { both.x = v; ink(); } }; skins.smooth = { veil: 0, show(v) { both.y = v; ink(); } };
    const walls = glue([outer, ...holes].map((line) => [bag(line, wall)])), steps = inks.map(() => []), { array } = walls.index, { position } = walls.attributes;
    for (let i = 0; i < array.length; i += 3) steps[Math.round(5 * smooth(position.getX(array[i]), position.getZ(array[i])))].push(...array.slice(i, i + 3)); walls.setIndex(steps.flat()); steps.reduce((from, list, k) => { walls.addGroup(from, list.length, k); return from + list.length; }, 0);
    lay(walls, { pens: { bold: inks } }); lay(glue([[fill(outer, .04, (x, z) => mix(.25, .14, smooth(x, z)), holes), C.navy]]), { flat: true });
    L.sheets.forEach(([from, to, rx, rz, half], k) => {
      const long = Math.round((to - from) * rz / .125);
      for (let i = 1; i < long; i++) for (const side of [-1, 1]) {
        const a = mix(from, to, (i + rnd() * .4) / long), p = sheet(k, a), out = V(Math.cos(a) * rz, 0, Math.sin(a) * rx).normalize();
        if (k || side > 0 || Math.abs(a - L.neck) > .1) studs.push({ p: p.addScaledVector(out, side * (half + .02)).setY(.1 + rnd() * .24), c: 0xffffff });
      }
    });
    for (const [line, [half]] of strands) line.forEach(([x, z], i) => { if (i % 4 === 0) taken.push([x, z, half + .06]); }); small('ribosome', ribosome(), studs);
  }

  // A stack of flat bags.
  function golgi() {
    add('golgi', glue(stack.flatMap((line, k) => { const tone = new T.Color(C.straw).lerp(new T.Color(0xfbe7b0), k / 5); for (let i = 0; i < line.length; i += 6) taken.push([line[i][0], line[i][1], .1]); return [[bag(line, upright(.44, .038, tone, C.cream, tone, .3))], [fill(line, .035, .31), 0xfdf6dd]]; })));
  }

  // Cut open: the outer wall, and the inner one in deep folds.
  function mitochondria() {
    const { outer, inner } = mito, all = [[bag(outer, belly(.36, .46, .05, C.red, C.rose, C.red, .3))], [fill(outer, .045, .3), C.rose], [bag(inner, upright(.47, .03, C.deep, 0xf0a795, C.deep, .33, .3))], [fill(inner, .028, .34), 0xfbe3da]];
    crowd('mito', glue(all), L.mitochondria.map(([x, z, turn, size]) => { for (const p of [-.5, 0, .5]) taken.push([x + Math.cos(turn) * p, z - Math.sin(turn) * p, .42]); return { p: V(x, 0, z), q: turned(turn), s: size }; }));
  }

  // Round bags: lysosomes, each with a worn-out mitochondrion and crumbs of other things in it, and a peroxisome.
  function sacs() {
    for (const [part, list, coat, tones, first] of [['lyso', L.lysosomes, [C.green, C.mint, C.mint], [C.navy, C.red, C.white, C.green], 6], ['perox', L.peroxisomes, [C.sky, C.pale, C.pale], [C.navy, C.blue], 0]]) {
      const bits = []; crowd(part, ball(...coat), list.map(([x, z, r]) => { taken.push([x, z, r + .05]); for (let i = first; i < 15; i++) { const a = i * 2.4 + x, q = Math.sqrt((i + .4) / 15) * r * .76; bits.push({ p: V(x + Math.cos(a) * q, r * .66, z + Math.sin(a) * q), s: r * (.075 + rnd() * .075), c: tones[i % tones.length] }); } return { p: V(x, 0, z), s: r }; }));
      small(part, grain(1, { sides: 12, line: .2 }), bits);
    }
    // the worn-out mitochondrion
    const old = strip((u) => [mix(-.2, .2, u), 0], () => .24, 6, 8), folds = [-.24, -.02, .2].map((x, k) => [new T.BoxGeometry(.035, .06, .26).translate(x, .7, k % 2 ? .07 : -.07), C.deep]);
    crowd('lyso', glue([[bag(old, upright(.7, .05, C.red, C.rose, C.red, .6, .55))], [fill(old, .04, .66), C.rose], ...folds]), L.lysosomes.map(([x, z, r], i) => ({ p: V(x, 0, z), q: turned(.5 + i), s: r })), { flat: true });
  }

  // Two centrioles, nine rows of three tubes each, and the tracks that start beside them.
  function threads() {
    add('thread', glue(rails.map((r) => [tube(r.points, () => .017, { steps: 30, sides: 5 }), 0x9dbaf0])), { flat: true }); if (!L.hub) return;
    const rods = [], hub = V(L.hub[0], .3, L.hub[1]), pair = [[hub, new T.Quaternion()], [hub.clone().add(V(.06, -.04, -.42)), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2)]];
    for (const [p, q] of pair) for (let i = 0; i < 27; i++) {
      const j = i % 3, a = Math.floor(i / 3) / 9 * TAU + j * .13, r = .15 + j * .035;
      rods.push([new T.CylinderGeometry(.021, .021, .44, 7), j === 1 ? 0x8fd0a8 : C.green, new T.Matrix4().compose(V(Math.cos(a) * r, 0, Math.sin(a) * r).applyQuaternion(q).add(p), q, V(1, 1, 1))]);
    }
    add('hub', glue(rods), { fine: true });
  }

  // Ribosomes that float free, spread evenly where there is room.
  function loose() {
    const spots = []; for (let i = 0; i < 5000 && spots.length < 200; i++) { const x = (rnd() * 2 - 1) * A, z = (rnd() * 2 - 1) * B; if ((x / (A - .6)) ** 2 + (z / (B - .6)) ** 2 < 1 && taken.every(([p, q, r]) => Math.hypot(p - x, q - z) > r + .08) && spots.every((s) => Math.hypot(s.p.x - x, s.p.z - z) > .24)) spots.push({ p: V(x, .04, z), c: 0xffffff }); }
    return { spots, all: small('ribosome', ribosome(), spots) };
  }

  /* ---- The way of the protein: one line from the gene to the outside, and all that happens on it as a function of the time since it began ---- */
  const soft = (t, a, b) => ease((t - a) / (b - a)), even = (t, a, b) => clamp((t - a) / (b - a));
  // A smooth line and its length: `mark` tells how far along it the i-th of its points lies, `at` the place that far along.
  const course = (points) => {
    const c = new T.CatmullRomCurve3(points, false, 'centripetal'); c.arcLengthDivisions = (points.length - 1) * 16;
    const far = c.getLengths(), long = far.at(-1); return { points, long, mark: (i) => far[i * 16], at: (s) => c.getPointAt(clamp(s / long)) };
  };
  const doorway = (L.pore + .3) / 16 * TAU, seat = (y, off) => sheet(0, L.seat, y, off), [gx, gz,, pitch] = L.golgi, at = {}, places = [], go = (name, ...more) => { places.push(...more); at[name] = places.length - 1; };
  go('copied', ...[0, .25, .5, .75, 1].map((u) => polar(mix(...L.gene, u), nr * .6, .53))); go('read', polar(doorway + .14, nr * .74, .53), polar(doorway, nr - .095, HIGH + .01), polar(doorway + .03, nr + .1, .5), polar(mix(doorway, L.seat, .5), nr + .2, .45), seat(.42, .27));
  const message = course([...places, polar(L.seat + .16, nr + .24, .4), polar(L.seat + .34, nr + .26, .36)]);
  go('end', ...[.97, .8, .6, .4, .2, 0].map((u) => sheet(0, mix(L.sheets[0][0], L.seat, u), .42))); go('ride', ...rails[0].points.filter((_, i) => i % 4 === 2).map((p) => p.clone().setY(.32)));
  for (let k = 0; k < 5; k++) go(`sac${k}`, V(gx + k * pitch, .48, gz)); go('bud', rails[1].points[0].clone().setY(.34)); go('near', ...rails[1].points.filter((_, i) => i % 6 === 5).map((p) => p.clone().setY(.32)), open.at(-.71, 0, .22)); go('door', open.at(.08, 0, .2));
  const way = course(places); for (const k in at) at[k] = way.mark(at[k]); at.fold = at.read + .75;
  const trip = [['fold', 'end', 4.8, 5.85], ['end', 'sac0', 6, 7.4], ['sac0', 'sac1', 7.55, 7.78], ['sac1', 'sac2', 7.88, 8.11], ['sac2', 'sac3', 8.21, 8.44], ['sac3', 'sac4', 8.54, 8.77], ['sac4', 'bud', 8.85, 9.1], ['bud', 'near', 9.1, 10.35], ['near', 'door', 10.7, 11.35]], where = (t) => trip.reduce((s, [a, b, from, to]) => s + (at[b] - at[a]) * soft(t, from, to), at.fold);
  const N = 14, K = 12, gap = at.copied / N, slide = (t) => (at.read - at.copied) * soft(t, 1.7, 2.95) + (at.copied + .42) * even(t, 3.05, 4.7), nowhere = { p: V(0, -9, 0), s: 1e-4 }, shut = 1e-4;
  const berry = Array.from({ length: K }, (_, i) => { const h = 1 - (i + .5) / K * 2, r = Math.sqrt(1 - h * h), a = i * 2.39996; return V(Math.cos(a) * r, h * .9, Math.sin(a) * r).multiplyScalar(.1); });   // the protein, folded
  // The skin of a vesicle beside the membrane, x pointing out of the cell: a closed ring, then a mouth in the opening, then flat, as u runs from 0 to 1.
  const pouch = (u) => {
    const m = ease(u / .4), flat = ease((u - .35) / .65), deep = .46 * (1 - flat), wide = .25 * ease(u / .3);
    const l = outward(Array.from({ length: 41 }, (_, i) => {
      const v = i / 40, a = v * TAU, side = v < .5 ? 1 : -1, w = Math.min(v, 1 - v), f = clamp((v - .15) / .7) * Math.PI;
      const [x, z] = w < .15 ? [mix(.72, .28, w / .15), side * wide] : [.28 - deep * Math.sin(f), Math.cos(f) * (wide + .1 * (1 - flat) * Math.sin(f))];
      return [mix(Math.cos(a) * .24, x, m), mix(Math.sin(a) * .24, z, m)];
    }), false);
    return glue([[bag(l, belly(.23, .25, .034, C.yellow, C.yellow, C.cream, .1), false)], [fill(l, .03, mix(.14, .19, m)), C.cream]]);
  };
  const thread = (points, r, steps, sides = 6) => { const m = cast(new T.Mesh(tube(points, () => r, { steps, sides }), mat(C.yellow)), { fine: true }); m.grow = (u) => { m.visible = u > 0; m.geometry.setDrawRange(0, (5 + Math.round(u * steps)) * sides * 6); }; return m; };
  const trail = thread(way.points.map((p) => p.clone().setY(p.y - .05)), .021, 260), marker = cast(new T.Mesh(tube([0, .25, .5, .75, 1].map((u) => polar(mix(L.gene[1], L.gene[0], u), nr * .75)), () => .07, { steps: 40, sides: 8 }).scale(1, .06, 1).translate(0, .482, 0), mat(C.yellow, { roughness: 1 })), { flat: true });
  const string = (r, n, tone) => cast(many(grain(r, { sides: 14, tone }), gold, Array(n).fill(nowhere)), { flat: true });
  const copy = string(.042, N, C.yellow), chain = string(.058, K, C.yellow), gone = string(.058, K * L.out.length, C.cream), sugar = string(.032, 3);
  const body = (...list) => cast(new T.Mesh(glue(list.map(([r, x, y, tone]) => [grain(r, { sides: 20, rings: 4, line: .012, x, y, tone })])), gold), { flat: true }), copier = body([.115, 0, 0, C.yellow], [.07, .1, .05, C.cream]), reader = body([.15, 0, 0, C.yellow], [.105, .12, .12, C.cream]), [carrier, last] = [0, 1].map(() => cast(new T.Mesh(pouch(0), gold), { fine: true }));
  const shape = (m, geometry) => { m.geometry.dispose(); m.geometry = geometry; for (const o of m.children) o.geometry = geometry; }, exit = L.exit, touch = open.at(-.71), p = V(); let opened = 0;

  function tell(t) {
    const s = Math.min(1, t / END) && where(t), c = way.at(s), out = open.at(...L.out[sent % L.out.length], .16); c.lerp(out, soft(t, 11.05, 11.65)); for (const [a, b] of [[7.55, 7.78], [7.88, 8.11], [8.21, 8.44], [8.54, 8.77]]) c.y += .1 * Math.sin(Math.PI * even(t, a, b));
    const done = even(t, .25, 1.5); copier.position.copy(polar(mix(L.gene[1], L.gene[0], done), nr * .72, .57)); copier.scale.setScalar(Math.max(shut, soft(t, 0, .25) - soft(t, 1.55, 1.85))); marker.visible = done > 0; marker.geometry.setDrawRange(0, (5 + Math.round(done * 40)) * 48);
    copy.set(Array.from({ length: N }, (_, k) => { const from = at.copied - k * gap + slide(t); return { p: message.at(from), s: Math.max(shut, clamp(done * N - k) * (1 - even(from, at.read + .16, at.read + .34))) }; }));
    reader.position.copy(seat(.42, .27)); reader.scale.setScalar(Math.max(shut, mix(.3, 1, soft(t, 2.45, 2.95)) * (1 - soft(t, 4.65, 5.1))) * (t > 2.4)); const fold = soft(t, 4.8, 5.45), lead = at.read + .8 * (Math.min(t, 4.8) - 3.2);
    chain.set(berry.map((b, k) => { const from = lead - k * .085; return { p: way.at(Math.max(at.read, from)).lerp(p.copy(b).add(c), fold), s: Math.max(shut, clamp((from - at.read) / .06)) }; }));
    sugar.set([[-.1, .06, .07], [.02, .13, .05], [.12, .05, .06]].map((b, k) => ({ p: V(...b).add(c), s: Math.max(shut, soft(t, 7.8 + k * .33, 7.98 + k * .33)) })));
    const one = soft(t, 5.75, 6.05) - soft(t, 7.3, 7.5), two = soft(t, 8.95, 9.2) * (t < 11.6); for (const [m, size] of [[carrier, one], [last, two]]) { m.visible = size > 0; m.scale.setScalar(Math.max(shut, size)); m.position.set(c.x, c.y - .19, c.z); }
    const u = even(t, 10.35, 11.55); if (u > 0) { last.position.copy(touch).setY(.03 - .18 * ease(u / .4) - .16 * even(u, .8, 1)); last.rotation.y = -exit; } if (u !== opened) { opened = u; shape(last, pouch(u)); open.part(.3 * ease(u / .3), even(u, .7, 1)); }
    const tail = t < 4.6 ? Math.min(at.read, slide(t)) : mix(at.read, s - .1, soft(t, 4.6, 5.3)); trail.grow(tail / way.long);
    return t < 3 ? polar(doorway, nr - .095, HIGH + .1) : (t < 4.75 ? reader.position.clone() : c).add(V(0, .2, 0));   // where the line of its label ends
  }

  /* ---- At rest: vesicles creep along the tracks, a few ribosomes drift ---- */
  const bubbles = aloft(crowd('vesicle', ball(C.sky, C.pale, C.card), L.traffic.map(() => nowhere))), loads = small('vesicle', glue([0, 1, 2, 3, 4].map((i) => [grain(.2, { sides: 10, rings: 2, line: .07, x: Math.cos(i * 2.4) * .16 * i, y: .68, z: Math.sin(i * 2.4) * .16 * i, tone: i % 2 ? C.blue : C.navy })])), L.traffic.map(() => nowhere));
  function rest(t, quiet) {
    const list = L.traffic.map(([rail, a, b, time, shift]) => { const u = (t / time + shift) % 1; return { p: rails[rail].getPointAt(mix(a, b, u)).setY(.08), s: Math.max(shut, .135 * ease(u / .06) * ease((1 - u) / .06) * (rail < 2 ? quiet : 1)) }; }); bubbles.set(list); loads.set(list); bubbles.boundingSphere = loads.boundingSphere = null;
    if (t) floating.all.set(floating.spots.map((e, i) => (i % 5 ? e : { ...e, p: p.clone().set(Math.sin(t * .23 + i) * .06, 0, Math.cos(t * .19 + i * 2) * .06).add(e.p) })));
  }

  /* ---- The hand and the labels: what is pointed at keeps its colour while the rest steps back, and its label says what it does ---- */
  let now = null, playing = false, stage = -1, sent = 0;                    // the story's clock (null: not begun), the stage it is at, how many went out before
  let held = null, beside = false, aim = null, other = null; const tip = V();   // the part that is lit, whether it is named beside `tip`, where the hand points, the part that the free label names
  const extra = document.createElement('div'), tags = {}, page = (v) => g.localToWorld(v), fine = solid.filter((m) => ['ribosome', 'thread', 'gate', 'vesicle', 'dna', 'pore'].includes(m.userData.part));
  const names = Object.keys(PARTS).filter((part) => solid.some((m) => m.userData.part === part && m.count !== 0) || (part === 'smooth' && !d.phone));
  // A place on a part that has no label of its own: of all its copies, the one nearest to the middle of them.
  const somewhere = (part) => {
    const m = solid.find((o) => o.userData.part === part), all = { smooth: () => [V(L.net[0][5][0], .4, L.net[0][5][1])], hub: () => [V(L.hub[0], .52, L.hub[1])], thread: () => [rails[5].getPointAt(.55)] }[part]?.() ?? Array.from({ length: m.count }, (_, i) => V().fromArray(m.instanceMatrix.array, i * 16 + 12));
    const middle = all.reduce((sum, v) => sum.add(v), V()).divideScalar(all.length).add(V(0, 0, -.3)); return page(all.reduce((a, v) => (v.distanceToSquared(middle) < a.distanceToSquared(middle) ? v : a)));
  };
  // A part without a label of its own, or whose label is still under the page of the book, is named beside the place that is pointed at.
  const light = (part, place) => {
    if (playing || close || (part === held && !place)) return; held = part; d.stage.classList.toggle('aim', !!part);
    beside = !!part && (!tags[part] || tags[part].tag.classList.contains('waits')); if (beside) tip.copy(place ?? somewhere(part)); mark(); d.wake();
  };
  // Goes up to a part: `place` for one of many copies. The same one again, or nothing, is the way back.
  let close = null;
  const visit = (part, place) => {
    if (playing) return; if (!part || (part === close && !place) || !NEAR[part]) { d.zoom(); return; }
    close = held = part; beside = false; mark(); const [name, line] = PARTS[part]; d.zoom(middle(part, place), NEAR[part] * L.size, { id: part, name, line: line.replace('\n', ' ') });
  };
  const middle = (part, place) => ({ nucleus: () => page(V(nx, .2, nz)), golgi: () => page(V(L.golgi[0] + 2 * L.golgi[3] + .15, .2, L.golgi[1])), rough: () => page(V(nx - 1.5, .2, nz + .5)), smooth: () => somewhere('smooth'), membrane: () => place ?? somewhere('gate').add(V(.35, 0, .12)) })[part]?.() ?? place ?? tags[part]?.at() ?? somewhere(part);
  const words = (part) => `<b>${PARTS[part][0]}</b><span>${PARTS[part][1]}</span>`;
  const button = (part, name) => {
    const b = document.createElement('button'), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }; b.type = 'button'; b.className = name; b.innerHTML = words(part); b.setAttribute('aria-label', PARTS[part].join(': ').replace('\n', ' '));
    for (const on of ['pointerenter', 'focus']) b.addEventListener(on, () => light(part)); b.addEventListener('click', () => visit(part)); for (const off of ['pointerleave', 'blur']) b.addEventListener(off, () => light(null));
    b.addEventListener('pointermove', (e) => e.stopPropagation()); b.addEventListener('keydown', (e) => { if (e.key === 'Escape') light(null); if (!step[e.key]) return; e.preventDefault(); buttons[(names.indexOf(part) + step[e.key] + names.length) % names.length].focus(); }); return b;
  };
  // The standing labels. The membrane's own goes to the exit when the protein does.
  const away = (part) => L.leave && part === 'membrane' && now !== null && stage > 6;
  for (const [part, [place, pos]] of Object.entries(L.labels)) tags[part] = { tag: button(part, `name part${pos[0] < 0 ? ' left' : ''}`), to: L.leave, get pos() { return away(part) ? null : d.phone && part === held ? row(this.at()) : pos; }, at: () => page(away(part) ? open.at(-.2, -.5) : V(...place)) };
  // The parts without a label of their own are reached with the arrow keys from the ones that have one.
  const buttons = names.map((part) => { if (tags[part]) return tags[part].tag; const b = d.names.appendChild(button(part, 'peek')); b.tabIndex = -1; return b; }); extra.className = 'name part'; extra.setAttribute('aria-hidden', 'true');
  // An open slip is one line of words on a phone. It stands in the free row above the cell or below it, straight over its part.
  const row = (place) => { const [x, y] = d.spot(place); return [(x - d.W / 2) * 100 / d.k, ((y < d.H * .55 ? 30 : d.H - 31) - d.F) * 100 / d.k]; };
  // How far an open slip has to move to stay on the page.
  const inside = (tag, [x]) => { const w = tag.offsetWidth, left = d.W / 2 + x * d.k / 100 - w * (d.phone ? .5 : x < 0 ? 1 : 0); return Math.max(0, 6 - left) + Math.min(0, d.W - 6 - left - w); };
  const meet = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  function mark() {
    const doing = now === null ? null : STAGES[stage], over = now !== null && !doing, front = held ?? doing?.label ?? null;
    for (const [part, { tag, pos }] of Object.entries(tags)) {
      const n = over && !d.phone && !held ? ROUTE.indexOf(part) + 1 : 0; if (n) tag.dataset.n = n; else delete tag.dataset.n;   // the stations of the way are numbered when it has been told
      tag.classList.toggle('open', part === held); tag.style.translate = part === held && pos ? `${inside(tag, pos)}px ${d.phone ? 0 : 'calc(50% - 13px)'}` : '';
    }
    // The others step back, and are gone where the open slip or the name of what is at work lies over them. A phone shows one name at a time.
    const slip = tags[held]?.tag.getBoundingClientRect(), under = (part) => (d.phone ? front : part === doing?.over || (slip && meet(slip, tags[part].tag.getBoundingClientRect())));
    for (const [part, own] of Object.entries(tags)) {
      own.look = part === front ? 'on' : (now !== null && !ROUTE.includes(part)) || under(part) ? 'gone' : front ? 'dim' : ''; for (const look of ['on', 'dim', 'gone']) own.tag.classList.toggle(look, look === own.look);
    }
    other = (held ? beside : front && !tags[front]) ? front : null; extra.className = `name part on${held ? ' open' : ''}`; if (!other) return;
    extra.innerHTML = words(front); extra.hidden = false; extra.style.translate = held && d.phone ? `${inside(extra, row(tip))}px 0` : '';
  }
  // What lies under the pointer. Small things are found a few pixels beside them, too.
  function find(x, y) {
    let hit = d.hit(x, y, solid); if (!hit?.object.userData.part) hit = [[5, 0], [-5, 0], [0, 5], [0, -5]].map(([a, b]) => d.hit(x + a, y + b, fine)).find(Boolean) ?? hit;
    let part = hit?.object.userData.part ?? null; if (!part) return [null];
    if (part === 'rough') { const { x: across, z } = g.worldToLocal(hit.point.clone()); if (z < 0 && across > (L.change[0] + L.change[1]) / 2) part = 'smooth'; }
    if (hit.instanceId !== undefined && part !== 'pore') page(hit.point.fromArray(hit.object.instanceMatrix.array, hit.instanceId * 16 + 12));   // one of many: the label's line ends on its middle
    return [part, hit.point];
  }
  function fade(dt) {
    const doing = now === null ? null : STAGES[stage]?.parts;
    for (const [name, s] of Object.entries(skins)) {
      const part = name === 'tails' ? 'membrane' : name, to = held ? (part === held || INSIDE[close]?.[part] ? 0 : .6) : now === null ? 0 : Math.max(STRAW[name] ?? 0, (doing ?? ROUTE).includes(part) ? 0 : doing ? .8 : .6);
      const v = d.still || Math.abs(to - s.veil) < .004 ? to : mix(s.veil, to, 1 - Math.exp(-dt * 5)); if (v !== s.veil) s.show(s.veil = v);
    }
  }
  // The next one: those sent before stay outside, in a paler tone.
  const send = () => {
    sent++; const full = L.out.length, there = (k) => (k < sent || sent >= full) && k !== sent % full;
    gone.set(L.out.flatMap(([x, z], k) => berry.map((b) => (there(k) ? { p: open.at(x, z, .16).add(b) } : nowhere))));
  };
  const inner = Object.entries(INSIDE).flatMap(([part, own]) => (names.includes(part) ? Object.entries(own).filter(([small]) => names.includes(small)).map(([small, to]) => { const b = document.createElement('button'), at = somewhere(small); b.type = 'button'; b.className = 'name inner'; b.textContent = PARTS[small][0]; b.addEventListener('click', () => visit(small)); return { near: part, tag: b, to: to[+d.phone], at: () => at }; }) : []));
  const labels = [...Object.values(tags), ...inner, { tag: extra, get pos() { return held && d.phone ? row(tip) : null; }, at: () => (other ? tip : null) }], floats = labels.at(-1); mark();
  return {
    labels,
    act() {
      held = null; players.visible = true;
      const anew = now === null || now === END; if (now === END) send();
      if (d.still) { now = STAGES[anew ? 0 : stage + 1]?.pose ?? END; d.button(now === END ? 'Send another' : 'Next'); return; }
      if (anew) now = 0; playing = !playing; d.button(playing ? 'Pause' : 'Go on'); mark();
    },
    tick(t, dt) {
      if (playing && (now = Math.min(END, now + dt)) === END) { playing = false; d.button('Send another'); }
      if (now !== null) {
        const i = now === END ? STAGES.length : STAGES.findLastIndex((x) => now >= x.from), who = tell(now);
        if (i !== stage) { stage = i; d.say(STAGES[i]?.line ?? LAST[sent % LAST.length]); mark(); } if (other && !held) page(tip.copy(who));
      }
      if (aim) { light(...find(...aim)); aim = null; }
      if (other) {   // its words stand above the place where there is room for them, below it otherwise
        const [x, y] = d.spot(tip), room = y - extra.offsetHeight - 3, k = 100 / d.k; floats.to = [(x < 130 ? 14 : x > d.W - 130 ? -14 : 0) * k, (room > 26 ? -Math.min(36, room) : 40) * k];
      }
      rest(d.still ? 0 : t, now === null ? 1 : 1 - soft(now, 0, .5)); fade(dt);
    },
    move(x, y) { aim = [x, y]; }, tap(x, y) { aim = null; visit(...find(x, y)); }, far() { close = null; light(null); }, leave() { aim = null; light(null); },
  };
}

export default { question: 'What is going on inside a cell?', action: 'Send a protein out', mount, width: 13, deep: 4.6, head: .4, phone: 6.41, ground: FLOOR };
