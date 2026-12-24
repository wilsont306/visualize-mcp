// An animal cell, cut open and lying on the desk: what is at work in it, what each part does, and the way a protein takes out of it.
// It is built around its own middle, y up out of the cut, then laid on the desk as a whole. Every bag in it is cut open near the same height.
import { C, T, V, clamp, ease, mat, mix, pens, random } from '../desk.js';
import { between, glue, grain, many, tube } from '../parts.js';

const TAU = Math.PI * 2, SHADE = 0x5c83cf, TAIL = 0xe7cf86, PAPER = 0xfcfdff, INK = { thin: new T.Color(C.soft), bold: new T.Color(C.line) }, FAINT = new T.Color(.93, .95, 1);

// What the parts are called and what each does, in at most six words. The first six have a label of their own.
const PARTS = {
  nucleus: ['Nucleus', 'Keeps the cell’s DNA safe'], rough: ['Rough ER', 'Builds and folds proteins'], membrane: ['Cell membrane', 'Decides what gets in and out'],
  golgi: ['Golgi apparatus', 'Finishes, sorts and packs proteins'], mito: ['Mitochondrion', 'Turns food into usable energy'], lyso: ['Lysosome', 'Breaks down worn-out parts'],
  dna: ['DNA', 'The recipes for every protein'], nucleolus: ['Nucleolus', 'Makes the parts of ribosomes'], pore: ['Nuclear pore', 'Lets messages out of the nucleus'], ribosome: ['Ribosome', 'Builds proteins from a message'],
  smooth: ['Smooth ER', 'Makes fats and stores calcium'], vesicle: ['Vesicle', 'Carries cargo around the cell'], thread: ['Microtubule', 'A track that vesicles ride on'], hub: ['Centrioles', 'Sit where the tracks begin'],
  perox: ['Peroxisome', 'Breaks down fats and poisons'], gate: ['Channel protein', 'A gate through the membrane'],
};
// The way of a protein: when each stage begins, its most telling moment, the parts at work, the part that is named, what is said.
const STAGES = [
  { from: 0, pose: 1.35, parts: ['nucleus', 'dna'], label: 'nucleus', line: 'A recipe in the DNA is copied' },
  { from: 1.7, pose: 2.3, parts: ['nucleus', 'pore'], label: 'pore', line: 'The copy, a message, leaves by a pore' },
  { from: 3, pose: 4.2, parts: ['rough'], label: 'ribosome', line: 'A ribosome reads it and builds a protein' },
  { from: 4.75, pose: 5.6, parts: ['rough'], label: 'rough', line: 'The protein folds inside the rough ER' },
  { from: 5.95, pose: 6.75, parts: ['thread'], label: 'vesicle', line: 'A small bag, a vesicle, carries it on' },
  { from: 7.4, pose: 8.45, parts: ['golgi'], label: 'golgi', line: 'The Golgi finishes it and sorts it' },
  { from: 8.95, pose: 9.75, parts: ['thread'], label: 'vesicle', line: 'Another vesicle takes it to the membrane' },
  { from: 10.3, pose: 10.95, parts: ['membrane'], label: 'membrane', line: 'The two join, and the protein is out' },
], END = 11.7, LAST = 'This is how insulin leaves a cell', ROUTE = ['nucleus', 'rough', 'golgi', 'membrane'];
const STRAW = { golgi: .4, pore: .4, tails: .6 };   // straw is close to yellow, so these stay a little back while the way is told

// Where things are: [x, z, …] from the middle of the cell. Turns are seen from the nucleus, or for the exit from the middle of the cell.
const WIDE = {
  at: V(-.25, .86, 4.42), size: .79, cell: [6.1, 3.05], nucleus: [-1.5, .02, 1.25], hub: [.26, .3],
  sheets: [[1.62, 4.4, 1.86, 1.55, .15], [2.08, 4.55, 2.28, 1.85, .1], [2.92, 4.56, 2.66, 2.11, .095], [3.05, 4.46, 3.03, 2.35, .09]],   // rough ER: first and last turn, half axes, half width
  neck: 3.62, change: [-2.2, -1.1],                                                                                                       // where the ER leaves the nucleus; from where to where the rough ER becomes the smooth one
  net: [                                                                                                                                  // smooth ER: each tube goes on from the end of a sheet, or from place to place
    [3, [-1.72, -2.28], [-1.3, -2.27], [-.88, -2.14], [-.48, -2.28], [-.06, -2.14], [.38, -2.27], [.82, -2.09], [1.22, -2.14], [1.6, -1.92], [1.98, -1.9]], [2, [-1.3, -2.07], [-.88, -2.15]],
    [1, [-1.25, -1.78], [-.86, -1.86], [-.5, -1.68], [-.06, -1.82], [.4, -1.7], [.82, -1.77], [1.2, -1.54], [1.6, -1.6], [1.86, -1.36]], [0, [-1.55, -1.5], [-1.25, -1.78]],
    [[-.06, -2.14], [-.06, -1.82]], [[.82, -2.09], [.82, -1.77]], [[1.6, -1.92], [1.6, -1.6]], [[-.48, -2.28], [-.5, -2.02], [-.86, -1.86]], [[-.5, -1.68], [-.42, -1.38], [-.02, -1.3], [.3, -1.42], [.4, -1.7]], [[1.2, -1.54], [1.1, -1.24], [.72, -1.16], [.3, -1.42]],
  ],
  golgi: [1.42, .55, .98, .3, .1],                                                                                                        // … half length, step from sac to sac, half width
  mitochondria: [[3.85, -1.2, .3, .95], [4.05, 1.17, .36, .92], [-4.4, 1.02, -.5, .88], [-.28, 2.08, -.1, .85]],
  lysosomes: [[4.86, -.42, .29], [2.52, -1.92, .21], [-4.95, -.3, .25], [2.72, 1.93, .26], [-3.05, 1.9, .21]], peroxisomes: [[1.02, -.72, .19]],
  tracks: [[[1.2, -.35], [2.2, -.95], [2.6, -1.4]], [[1.3, -.15], [2.9, -.5], [4.2, -.3]], [[1.6, .8], [2.6, 1.3], [3.2, 1.72], [3.75, 1.86]], [[.9, .95], [1.5, 1.75], [2.2, 2.2]], [[.5, 1.1], [.75, 1.8], [1, 2.4]], [[-.3, .98], [-.75, 1.5], [-1.4, 1.95], [-1.9, 2.3]]],
  rides: [[[-1.55, 1.57], [-.85, 1.42], [-.05, 1.12], [.65, .8], [1.12, .6]], [[2.95, .52], [3.5, .33], [4.2, .2], [4.9, .1], [5.44, 0]]],   // the two tracks the protein is carried along
  traffic: [[0, .1, .96, 34, .55], [1, .04, .97, 38, .42], [2, .1, 1, 30, .7], [3, .66, 1, 30, .35], [4, .64, 1, 34, .5], [5, .12, 1, 36, .62], [6, .1, .9, 32, .25], [7, 1, .12, 40, .45]],   // vesicles at rest: which track, from where to where, seconds, head start
  gates: [223, 20, 116, 141],                                                                                                             // where channels stand in the membrane, counted in lipids from the exit
  labels: { nucleus: [[-2.05, .5, -.78], [-240, -5]], rough: [[-3.86, .4, -.84], [-410, 28]], membrane: [[-4.87, .06, -1.66], [-490, 60]], golgi: [[2.66, .44, -.33], [265, -5]], mito: [[4.16, .46, -1.42], [390, 28]], lyso: [[4.9, .3, -.5], [510, 60]] }, leave: [6, -42],
  gene: [3.85, 2.75], pore: 6, seat: 3, exit: 0, out: [[.62, 0], [.52, .5], [.6, -.42], [.32, .95], [.84, .24]],                         // the gene's turns, which pore, where the ribosome sits, where the protein leaves and how far out it floats
};
// On a phone only what the way of the protein needs, and large: the screen's edge cuts off the rest.
const PHONE = {
  at: V(-.67, .86, 4.45), size: .71, cell: [3.5, 3], nucleus: [-.4, -1.25, 1.3], sheets: [[1.3, 3.5, 1.88, 1.66, .14], [1.5, 3.5, 2.3, 2, .1], [1.85, 3.5, 2.68, 2.32, .095]], neck: 3.1, change: [8, 9], net: [[0, 1], [1, 2]],
  golgi: [1.3, .35, .95, .2, .085], mitochondria: [[.65, 1.75, -.15, .95]], lysosomes: [[1.35, -1.3, .25]], peroxisomes: [], tracks: [],
  rides: [[[.2, .42], [.65, .5], [1.1, .4]], [[2.25, .35], [2.5, .34], [2.77, .3]]], traffic: [[0, .1, .96, 26, .5]], gates: [28, 149],
  labels: { nucleus: [[-.65, .5, -2], [-166, -7]], golgi: [[2.04, .44, -.5], [108, -7]], membrane: [[3.05, .06, 1.08], [203, 405]] }, gene: [3.1, 2], pore: 5, seat: 2.45, exit: .1, out: [[.5, 0], [.42, .42], [.45, -.4], [.3, .8], [.62, .2]],
};

/* ---- Lines seen from above: places [x, z] with the way out of the line at each ---- */
const round = (x, z, r, n = 48) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a); return [x + c * r, z + s * r, c, s]; });
// A path f(u) fattened by half(u) on either side, round at both ends.
function strip(f, half, steps = 48, turns = 7) {
  const line = [], at = (u, a) => { const [x, z] = f(u), [p, q] = f(u - .004), [s, t] = f(u + .004), l = Math.hypot(s - p, t - q), dx = (s - p) / l, dz = (t - q) / l, nx = dz * Math.cos(a) + dx * Math.sin(a), nz = -dx * Math.cos(a) + dz * Math.sin(a), h = half(u); line.push([x + nx * h, z + nz * h, nx, nz]); };
  for (let i = 0; i <= steps; i++) at(i / steps, 0); for (let i = 1; i < turns; i++) at(1, i / turns * Math.PI);
  for (let i = steps; i >= 0; i--) at(i / steps, Math.PI); for (let i = 1; i < turns; i++) at(0, Math.PI + i / turns * Math.PI); return line;
}
// A smooth line through these places, in n even steps.
const walk = (places, n, closed = false) => new T.CatmullRomCurve3(places.map(([x, z]) => V(x, 0, z)), closed, 'centripetal').getSpacedPoints(n).slice(0, closed ? n : n + 1).map((p) => [p.x, p.z]);
const outward = (line, closed = true) => line.map(([x, z], i) => { const n = line.length, a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x, z, (b[1] - a[1]) / l, (a[0] - b[0]) / l]; });
// Channels that run into each other, each [places, half its width at either end, how softly it joins the ones before it]: the outline of them all, then of the holes in it.
function channels(strands, step = .05) {
  const all = strands.flatMap(([line]) => line), low = [0, 1].map((k) => Math.min(...all.map((p) => p[k])) - .4), [w, h] = [0, 1].map((k) => Math.ceil((Math.max(...all.map((p) => p[k])) + .4 - low[k]) / step)), field = new Float32Array(w * h).fill(1);
  for (const [line, [wide, end], soft] of strands) {   // how far each point of a fine grid is from the edge of the channels
    const own = new Map();
    for (let s = 1; s < line.length; s++) {
      const [ax, az] = line[s - 1], ex = line[s][0] - ax, ez = line[s][1] - az, range = (k) => [Math.min(line[s - 1][k], line[s][k]) - .35, Math.max(line[s - 1][k], line[s][k]) + .35].map((v) => Math.round((v - low[k]) / step)), [i0, i1] = range(0), [j0, j1] = range(1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = low[0] + i * step - ax, z = low[1] + j * step - az, u = clamp((x * ex + z * ez) / (ex * ex + ez * ez)), q = Math.hypot(x - ex * u, z - ez * u) - mix(wide, end, Math.min(1, (s - 1 + u) / 12)), n = j * w + i; if (!(own.get(n) <= q)) own.set(n, q); }
    }
    for (const [n, q] of own) { const near = Math.max(0, 1 - Math.abs(field[n] - q) / soft); field[n] = Math.min(field[n], q) - near * near * soft / 4; }
  }
  const next = new Map(), side = (i, j, k) => 2 * ((j + (k === 2)) * w + i + (k === 1)) + k % 2;   // where the edge crosses the grid, square by square
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const n = j * w + i, inside = [n, n + 1, n + w + 1, n + w].map((q) => field[q] < 0);
    for (let k = 0; k < 4; k++) if (inside[k] && !inside[(k + 1) % 4]) { let m = k + 1; while (inside[m % 4] || !inside[(m + 1) % 4]) m++; next.set(side(i, j, k), side(i, j, m % 4)); }
  }
  const at = (id) => { const n = id >> 1, down = id % 2, m = n + (down ? w : 1), u = field[n] / (field[n] - field[m]); return [low[0] + (n % w + (down ? 0 : u)) * step, low[1] + (Math.floor(n / w) + (down ? u : 0)) * step]; };
  const loops = []; while (next.size) { const loop = []; let id = next.keys().next().value; while (next.has(id)) { const p = at(id), to = next.get(id), last = loop.at(-1); if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > step * .6) loop.push(p); next.delete(id); id = to; } if (Math.hypot(loop[0][0] - loop.at(-1)[0], loop[0][1] - loop.at(-1)[1]) < step * .6) loop.pop(); loops.push(outward(loop)); }
  return loops.sort((a, b) => b.length - a.length);
}

/* ---- The plan: the parts seen from above. The scene raises them from these lines, and the page of the book prints them flat ---- */
const MITO = (() => {
  const half = .46, r = .4, folds = [], w = .034, n = 9, gap = .148, edge = (p) => Math.sqrt(Math.max(0, (r - .085) ** 2 - Math.max(0, Math.abs(p) - half) ** 2));
  const fold = (p, side, way) => { const e = edge(p) * side; for (const [a, b] of [[-w, 1], [-w, -.2], [-w * .6, -.5], [w * .6, -.5], [w, -.2], [w, 1]]) folds.push([p + a * way, e * b]); };
  for (let i = 0; i < n; i += 2) fold((i - (n - 1) / 2) * gap, -1, 1); folds.push([half + r - .1, -.06], [half + r - .1, .06]); for (let i = n - 2; i > 0; i -= 2) fold((i - (n - 1) / 2) * gap, 1, -1); folds.push([-half - r + .1, .06], [-half - r + .1, -.06]);
  return { outer: strip((u) => [mix(-half, half, u), 0], () => r, 12, 12), inner: outward(walk(folds, 260, true)) };
})();
const plans = {};
export const plan = (phone) => (plans[phone] ??= (() => {
  const L = phone ? PHONE : WIDE, [A, B] = L.cell, [nx, nz, nr] = L.nucleus, [gx, gz, long, step, half] = L.golgi, flat = ({ x, z }) => [x, z];
  const face = (t) => { const x = Math.cos(t) * B, z = Math.sin(t) * A, l = Math.hypot(x, z); return [x / l, z / l]; }, rim = Array.from({ length: 160 }, (_, i) => { const t = i / 160 * TAU; return [Math.cos(t) * A, Math.sin(t) * B, ...face(t)]; });   // which way is out of the cell, and its edge
  const polar = (a, r, y = 0) => V(nx + Math.cos(a) * r, y, nz + Math.sin(a) * r), sheet = (k, a, y = 0, off = 0) => V(nx + Math.cos(a) * (L.sheets[k][2] - off), y, nz + Math.sin(a) * (L.sheets[k][3] - off));
  // The sheets of the rough ER, the neck that joins them to the nucleus, and the tubes of the smooth ER, which go on from the ends of the sheets: all of it is one inside.
  const sheets = L.sheets.map(([from, to,,, wide], k) => [Array.from({ length: 41 }, (_, i) => flat(sheet(k, mix(from, to, i / 40)))), [wide, wide], .001]), neck = [[polar(L.neck, nr - .04), sheet(0, L.neck)].map(flat), [.07, .07], .16];
  const net = L.net.map((p) => [walk(p.map((q) => (Array.isArray(q) ? q : flat(sheet(q, L.sheets[q][1])))), (p.length - 1) * 8), [L.sheets[p[0]]?.[4] ?? .085, .085], .14]);
  // The stack of the Golgi: wider at the rims, bowed towards the nucleus.
  const golgi = Array.from({ length: 5 }, (_, k) => strip((u) => { const t = u * 2 - 1; return [gx + k * step + t * t * .36, gz + t * (long - Math.abs(k - 1.8) * .07)]; }, (u) => half + .035 * Math.abs(u * 2 - 1) ** 4, 40, 9));
  return { L, face, rim, polar, sheet, strands: [...sheets, ...net], er: channels([...sheets, neck, ...net]), golgi, mito: MITO };
})());
// Where the cell lies on the desk. A wide phone shows more of the desk but not more of the cell, which keeps to the left edge that cuts it.
const beside = (d) => (d.phone ? Math.max(0, d.W / d.k - 5.8) / 2 : 0);
export const place = (d) => { const { at, size } = plan(d.phone).L; return new T.Matrix4().compose(V(at.x - beside(d), at.y, at.z), new T.Quaternion(), V(size, size, size)); };
export const shoulder = (d, [x, y]) => [x - beside(d) * 118, y];   // where a name stands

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
const ball = (side, rim, inner) => { const line = round(0, 0, 1, 32); return glue([[bag(line, belly(1, 1.02, .15, side, rim, inner, .6))], [fill(line, .14, .62), inner]]); };
// Paint that turns to plain paper: by veil.x, and at the back, where the rough ER becomes the smooth one between veil.z and veil.w, by veil.y.
const paper = (veil) => {
  const m = mat(0xffffff, { vertexColors: true }), kit = m.onBeforeCompile; m.onBeforeCompile = (s) => {
    kit(s); s.uniforms.veil = { value: veil }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float across;').replace('#include <begin_vertex>', '#include <begin_vertex>\nacross = position.z < 0. ? position.x : -99.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 veil; varying float across;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, 1.), mix(veil.x, veil.y, smoothstep(veil.z, veil.w, across)));');
  }; return m;
};
const ribosome = (k = 1) => glue([[grain(.042 * k, { sides: 12, line: .009, tone: C.navy })], [grain(.03 * k, { sides: 10, line: .009, x: .034 * k, y: .036 * k, tone: 0x6f95df })]]);

function mount(d) {
  const { L, face, rim, polar, sheet, strands, er: [outer, ...holes], golgi: stack, mito } = plan(d.phone), rnd = random(5), g = new T.Group(), [A, B] = L.cell, [nx, nz, nr] = L.nucleus, taken = L.hub ? [[...L.hub, .35]] : []; d.root.add(g);
  // Every part has paint and pens of its own, so that it can turn to plain paper while another one is looked at.
  const skins = {}, solid = [], pale = (pen, full, v) => pen.uniforms.color.value.copy(full).lerp(FAINT, v), skin = (name) => (skins[name] ??= (() => { const veil = new T.Vector4(), own = pens(); return { veil: 0, paint: paper(veil), pens: own, show(v) { veil.x = veil.y = v; for (const k in own) pale(own[k], INK[k], v); } }; })());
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
    const gates = [], skins = [], places = [], step = .108;
    const at = (t, out, along = 0, y = .04) => { const [ox, oz] = face(t); return V(Math.cos(t) * A + ox * out - oz * along, y, Math.sin(t) * B + oz * out + ox * along); };
    for (let i = 0, run = 0, last = at(L.exit, 0); i <= 6000; i++) { const t = L.exit + i / 6000 * TAU, p = at(t, 0); run += p.distanceTo(last); last = p; if (run >= (places.length + .5) * step) places.push(t); }
    const n = places.length, lipids = places.map((t, i) => { const [ox, oz] = face(t); return { t, from: i < n / 2 ? i + .5 : i - n + .5, gate: L.gates.some((k) => Math.abs(i - k) < 3), q: turned(Math.atan2(-oz, ox)), back: turned(Math.atan2(oz, -ox)) }; });   // `from`: how many places from the exit
    for (const i of L.gates) for (const k of [-.186, -.062, .062, .186]) gates.push({ ...between(at(places[i], .12, k), at(places[i], -.52, k)), s: 1, c: Math.abs(k) > .1 ? C.green : C.mint });
    const row = lipids.filter((l) => !l.gate), push = (gap, i) => Math.sign(i) * gap * Math.exp(-Math.abs(i) / 9), lay = (gap) => [row.flatMap(({ t, from }) => [{ p: at(t, 0, push(gap, from)), c: C.navy }, { p: at(t, -.4, push(gap, from)), c: C.blue }]), row.flatMap(({ t, from, q, back }) => [{ p: at(t, 0, push(gap, from)), q: back }, { p: at(t, -.4, push(gap, from)), q }])];
    for (let k = 1; k < 8; k++) places.forEach((t, i) => { const u = k * .13, a = mix(t, places[i + 1] ?? L.exit + TAU, k % 2 / 2); if (Math.sin(a) > -.12) skins.push({ p: V(Math.cos(a) * A * Math.cos(u), .04 - Math.sin(u) * 1.1, Math.sin(a) * B * Math.cos(u)), c: k < 2 ? 0x86a3dd : k < 3 ? 0x6f8fd2 : SHADE }); });
    const tail = glue([[[0, 0, .028], [.1, 0, .03], [.19, 0, .026]], [[0, 0, -.028], [.1, 0, -.024], [.188, 0, -.046]]].map((l) => [tube(l.map((p) => V(...p)), () => .0105, { sides: 4, steps: 2 }), TAIL])), [h, s] = lay(0), heads = small('membrane', grain(.056, { sides: 14 }), h), tails = small('tails', tail, s, { part: 'membrane' }); small('membrane', grain(.062, { sides: 10, rings: 2 }), skins);
    aloft(crowd('gate', glue([[new T.CapsuleGeometry(.056, .62, 3, 12)]]), gates));
    add('membrane', glue([[new T.SphereGeometry(1, 64, 10, 0, TAU, Math.PI / 2, Math.PI / 2).applyMatrix4(new T.Matrix4().makeScale(A, 1.06, B)), 0x7391d0], [fill(rim, 0, -.045), 0x9fb7e6]]), { fine: true });
    add('inside', glue([[fill(rim, .42, -.02), PAPER]]), { flat: true, part: null });
    // The exit: the lipids part by `gap` on either side of it, and the skin of a vesicle fills in.
    const patch = [grain(.056, { sides: 14, tone: C.yellow }), tail].map((shape) => cast(many(shape, gold, Array.from({ length: 10 }, () => ({ p: V(), s: 1e-4 }))), { flat: true }));
    return { at: (out, along, y) => at(L.exit, out, along, y), part(gap, grown) { const [h, s] = lay(gap); heads.set(h); tails.set(s); const five = [-2, -1, 0, 1, 2].flatMap((i) => [0, -.4].map((out) => ({ out, p: at(L.exit, out, i * step), s: Math.max(1e-4, grown) }))); patch[0].set(five); patch[1].set(five.map((e) => ({ ...e, q: e.out ? lipids[0].q : lipids[0].back }))); } };
  }

  // A double wall with pores through it, strands of DNA on their beads, and the nucleolus.
  function nucleus() {
    const line = round(nx, nz, nr, 96), pores = [], beads = [], core = [];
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
      const long = Math.round((to - from) * rz / .125); for (let i = 1; i < long; i++) for (const side of [-1, 1]) { const a = mix(from, to, (i + rnd() * .4) / long), p = sheet(k, a), w = V(Math.cos(a) * rz, 0, Math.sin(a) * rx).normalize(); if (k || side > 0 || Math.abs(a - L.neck) > .1) studs.push({ p: p.addScaledVector(w, side * (half + .02)).setY(.1 + rnd() * .24), c: 0xffffff }); }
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
    const old = strip((u) => [mix(-.2, .2, u), 0], () => .24, 6, 8), fold = [-.24, -.02, .2].map((x, k) => [new T.BoxGeometry(.035, .06, .26).translate(x, .7, k % 2 ? .07 : -.07), C.deep]); crowd('lyso', glue([[bag(old, upright(.7, .05, C.red, C.rose, C.red, .6, .55))], [fill(old, .04, .66), C.rose], ...fold]), L.lysosomes.map(([x, z, r], i) => ({ p: V(x, 0, z), q: turned(.5 + i), s: r })), { flat: true });
  }

  // Two centrioles, nine rows of three tubes each, and the tracks that start beside them.
  function threads() {
    add('thread', glue(rails.map((r) => [tube(r.points, () => .017, { steps: 30, sides: 5 }), 0x9dbaf0])), { flat: true }); if (!L.hub) return;
    const hub = V(L.hub[0], .3, L.hub[1]), rods = [];
    for (const [p, q] of [[hub, new T.Quaternion()], [hub.clone().add(V(.06, -.04, -.42)), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2)]]) for (let i = 0; i < 27; i++) { const j = i % 3, a = Math.floor(i / 3) / 9 * TAU + j * .13, r = .15 + j * .035; rods.push([new T.CylinderGeometry(.021, .021, .44, 7), j === 1 ? 0x8fd0a8 : C.green, new T.Matrix4().compose(V(Math.cos(a) * r, 0, Math.sin(a) * r).applyQuaternion(q).add(p), q, V(1, 1, 1))]); }
    add('hub', glue(rods), { fine: true });
  }

  // Ribosomes that float free, spread evenly where there is room.
  function loose() {
    const spots = []; for (let i = 0; i < 5000 && spots.length < 200; i++) { const x = (rnd() * 2 - 1) * A, z = (rnd() * 2 - 1) * B; if ((x / (A - .6)) ** 2 + (z / (B - .6)) ** 2 < 1 && taken.every(([p, q, r]) => Math.hypot(p - x, q - z) > r + .08) && spots.every((s) => Math.hypot(s.p.x - x, s.p.z - z) > .24)) spots.push({ p: V(x, .04, z), c: 0xffffff }); }
    return { spots, all: small('ribosome', ribosome(), spots) };
  }

  /* ---- The way of the protein: one line from the gene to the outside, and all that happens on it as a function of the time since it began ---- */
  const soft = (t, a, b) => ease((t - a) / (b - a)), even = (t, a, b) => clamp((t - a) / (b - a)), line = (points) => { const c = new T.CatmullRomCurve3(points, false, 'centripetal'); c.arcLengthDivisions = (points.length - 1) * 16; const long = c.getLengths(); return { points, long: long.at(-1), mark: (i) => long[i * 16], at: (s, to) => c.getPointAt(clamp(s / long.at(-1)), to) }; };
  const doorway = (L.pore + .3) / 16 * TAU, seat = (y, off) => sheet(0, L.seat, y, off), [gx, gz,, pitch] = L.golgi, at = {}, places = [], go = (name, ...more) => { places.push(...more); at[name] = places.length - 1; };
  go('copied', ...[0, .25, .5, .75, 1].map((u) => polar(mix(...L.gene, u), nr * .6, .53))); go('read', polar(doorway + .14, nr * .74, .53), polar(doorway, nr - .095, HIGH + .01), polar(doorway + .03, nr + .1, .5), polar(mix(doorway, L.seat, .5), nr + .2, .45), seat(.42, .27));
  const message = line([...places, polar(L.seat + .16, nr + .24, .4), polar(L.seat + .34, nr + .26, .36)]);
  go('end', ...[.97, .8, .6, .4, .2, 0].map((u) => sheet(0, mix(L.sheets[0][0], L.seat, u), .42))); go('ride', ...rails[0].points.filter((_, i) => i % 4 === 2).map((p) => p.clone().setY(.32)));
  for (let k = 0; k < 5; k++) go(`sac${k}`, V(gx + k * pitch, .48, gz)); go('bud', rails[1].points[0].clone().setY(.34)); go('near', ...rails[1].points.filter((_, i) => i % 6 === 5).map((p) => p.clone().setY(.32)), open.at(-.71, 0, .22)); go('door', open.at(.08, 0, .2));
  const way = line(places); for (const k in at) at[k] = way.mark(at[k]); at.fold = at.read + .75;
  const trip = [['fold', 'end', 4.8, 5.85], ['end', 'sac0', 6, 7.4], ['sac0', 'sac1', 7.55, 7.78], ['sac1', 'sac2', 7.88, 8.11], ['sac2', 'sac3', 8.21, 8.44], ['sac3', 'sac4', 8.54, 8.77], ['sac4', 'bud', 8.85, 9.1], ['bud', 'near', 9.1, 10.35], ['near', 'door', 10.7, 11.35]], where = (t) => trip.reduce((s, [a, b, from, to]) => s + (at[b] - at[a]) * soft(t, from, to), at.fold);
  const N = 14, K = 12, gap = at.copied / N, slide = (t) => (at.read - at.copied) * soft(t, 1.7, 2.95) + (at.copied + .42) * even(t, 3.05, 4.7), nowhere = { p: V(0, -9, 0), s: 1e-4 }, shut = 1e-4;
  const berry = Array.from({ length: K }, (_, i) => { const h = 1 - (i + .5) / K * 2, r = Math.sqrt(1 - h * h), a = i * 2.39996; return V(Math.cos(a) * r, h * .9, Math.sin(a) * r).multiplyScalar(.1); });   // the protein, folded
  // The skin of a vesicle beside the membrane, x pointing out of the cell: a closed ring, then a mouth in the opening, then flat, as u runs from 0 to 1.
  const pouch = (u) => {
    const m = ease(u / .4), flat = ease((u - .35) / .65), deep = .46 * (1 - flat), wide = .25 * ease(u / .3);
    const l = outward(Array.from({ length: 41 }, (_, i) => { const v = i / 40, q = v * TAU, side = v < .5 ? 1 : -1, w = Math.min(v, 1 - v), f = clamp((v - .15) / .7) * Math.PI, x = w < .15 ? mix(.72, .28, w / .15) : .28 - deep * Math.sin(f), z = w < .15 ? side * wide : Math.cos(f) * (wide + .1 * (1 - flat) * Math.sin(f)); return [mix(Math.cos(q) * .24, x, m), mix(Math.sin(q) * .24, z, m)]; }), false);
    return glue([[bag(l, belly(.23, .25, .034, C.yellow, C.yellow, C.cream, .1), false)], [fill(l, .03, mix(.14, .19, m)), C.cream]]);
  };
  const thread = (points, r, steps, sides = 6) => { const m = cast(new T.Mesh(tube(points, () => r, { steps, sides }), mat(C.yellow)), { fine: true }); m.grow = (u) => { m.visible = u > 0; m.geometry.setDrawRange(0, (5 + Math.round(u * steps)) * sides * 6); }; return m; };
  const trail = thread(way.points.map((p) => p.clone().setY(p.y - .05)), .021, 260), marker = cast(new T.Mesh(tube([0, .25, .5, .75, 1].map((u) => polar(mix(L.gene[1], L.gene[0], u), nr * .75)), () => .07, { steps: 40, sides: 8 }).scale(1, .06, 1).translate(0, .482, 0), mat(C.yellow, { roughness: 1 })), { flat: true });
  const copy = cast(many(grain(.042, { sides: 12, tone: C.yellow }), gold, Array.from({ length: N }, () => nowhere)), { flat: true }), chain = cast(many(grain(.058, { sides: 14, tone: C.yellow }), gold, Array(K).fill(nowhere)), { flat: true }), gone = cast(many(grain(.058, { sides: 14, tone: C.cream }), gold, Array(K * L.out.length).fill(nowhere)), { flat: true }), sugar = cast(many(grain(.032, { sides: 10 }), gold, Array(3).fill(nowhere)), { flat: true });
  const body = (...list) => cast(new T.Mesh(glue(list.map(([r, x, y, tone]) => [grain(r, { sides: 20, rings: 4, line: .012, x, y, tone })])), gold), { flat: true }), copier = body([.115, 0, 0, C.yellow], [.07, .1, .05, C.cream]), reader = body([.15, 0, 0, C.yellow], [.105, .12, .12, C.cream]), [carrier, last] = [0, 1].map(() => cast(new T.Mesh(pouch(0), gold), { fine: true }));
  const shape = (m, geometry) => { m.geometry.dispose(); m.geometry = geometry; for (const o of m.children) o.geometry = geometry; }, exit = L.exit, touch = open.at(-.71), p = V(); let opened = 0;

  function tell(t) {
    const s = Math.min(1, t / END) && where(t), c = way.at(s), out = open.at(...L.out[sent % L.out.length], .16); c.lerp(out, soft(t, 11.05, 11.65)); for (const [a, b] of [[7.55, 7.78], [7.88, 8.11], [8.21, 8.44], [8.54, 8.77]]) c.y += .1 * Math.sin(Math.PI * even(t, a, b));
    const done = even(t, .25, 1.5), i = 1 - done; copier.position.copy(polar(mix(L.gene[1], L.gene[0], done), nr * .72, .57)); copier.scale.setScalar(Math.max(shut, soft(t, 0, .25) - soft(t, 1.55, 1.85))); marker.visible = done > 0; marker.geometry.setDrawRange(0, (5 + Math.round(done * 40)) * 48);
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
  let now = null, playing = false, sent = 0, stage = -1, held = null, aim = null, other = null; const tip = V(), extra = document.createElement('div'), tags = {}, names = Object.keys(PARTS).filter((part) => solid.some((m) => m.userData.part === part && m.count !== 0) || part === 'smooth' && !d.phone), page = (v) => g.localToWorld(v), fine = solid.filter((m) => ['ribosome', 'thread', 'gate', 'vesicle', 'dna', 'pore'].includes(m.userData.part));
  // A place on a part that has no label of its own: of all its copies, the one nearest to the middle of them.
  const somewhere = (part) => {
    const m = solid.find((o) => o.userData.part === part), all = { smooth: [V(L.net[0][5][0], .4, L.net[0][5][1])], hub: [V(L.hub[0], .52, L.hub[1])], thread: [rails[5].getPointAt(.55)] }[part] ?? Array.from({ length: m.count }, (_, i) => V().fromArray(m.instanceMatrix.array, i * 16 + 12));
    const middle = all.reduce((sum, v) => sum.add(v), V()).divideScalar(all.length).add(V(0, 0, -.3)); return page(all.reduce((a, v) => (v.distanceToSquared(middle) < a.distanceToSquared(middle) ? v : a)));
  };
  const light = (part, place) => { if (playing || (part === held && !place)) return; held = part; if (part && !tags[part]) tip.copy(place ?? somewhere(part)); mark(); d.wake(); };
  const button = (part, name) => {
    const b = document.createElement('button'), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }; b.type = 'button'; b.className = name; b.innerHTML = `<b>${PARTS[part][0]}</b><span>${PARTS[part][1]}</span>`; b.setAttribute('aria-label', PARTS[part].join(': '));
    b.addEventListener('pointerenter', () => light(part)); b.addEventListener('pointerleave', () => light(null)); b.addEventListener('focus', () => light(part)); b.addEventListener('blur', () => light(null)); b.addEventListener('click', () => light(part)); b.addEventListener('pointermove', (e) => e.stopPropagation());
    b.addEventListener('keydown', (e) => { if (e.key === 'Escape') light(null); if (!step[e.key]) return; e.preventDefault(); buttons[(names.indexOf(part) + step[e.key] + names.length) % names.length].focus(); }); return b;
  };
  // The standing labels. The membrane's own goes to the exit when the protein does.
  const away = (part) => L.leave && part === 'membrane' && now !== null && stage > 6;
  for (const [part, [place, pos]] of Object.entries(L.labels)) tags[part] = { tag: button(part, `name part${pos[0] < 0 ? ' left' : ''}`), to: L.leave, get pos() { return away(part) ? null : shoulder(d, pos); }, at: () => page(away(part) ? open.at(-.2, -.5) : V(...place)) };
  // The parts without a label of their own are reached with the arrow keys from the ones that have one.
  const buttons = names.map((part) => { if (tags[part]) return tags[part].tag; const b = d.names.appendChild(button(part, 'peek')); b.tabIndex = -1; return b; }); extra.className = 'name part'; extra.setAttribute('aria-hidden', 'true');
  // How far an open slip has to move to stay on the page.
  const aside = ({ tag, pos }) => { const x = d.W / 2 + pos[0] * d.k / 100, w = tag.offsetWidth + 6; return pos[0] < 0 ? Math.max(0, w - x) : Math.min(0, d.W - w - x); };
  function mark() {
    const doing = now === null ? null : STAGES[stage], over = now !== null && !doing, front = held ?? doing?.label ?? null;
    for (const [part, own] of Object.entries(tags)) { const n = over && !d.phone ? ROUTE.indexOf(part) + 1 : 0; own.look = part === front ? 'on' : now !== null && !ROUTE.includes(part) ? 'gone' : front ? 'dim' : ''; for (const look of ['on', 'dim', 'gone']) own.tag.classList.toggle(look, look === own.look); own.tag.classList.toggle('open', part === held); own.tag.style.translate = part === held ? `${aside(own)}px calc(50% - 13px)` : ''; if (n && !held) own.tag.dataset.n = n; else delete own.tag.dataset.n; }
    other = front && !tags[front] ? front : null; extra.className = `name part on${held ? ' open' : ''}`; if (other) extra.innerHTML = `<b>${PARTS[front][0]}</b><span>${PARTS[front][1]}</span>`;
  }
  // What lies under the pointer. Small things are found a few pixels beside them, too.
  const find = (x, y) => { let hit = d.hit(x, y, solid); if (!hit?.object.userData.part) for (const [a, b] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) { const near = d.hit(x + a, y + b, fine); if (near) { hit = near; break; } } let part = hit?.object.userData.part ?? null; if (part === 'rough') { const { x, z } = g.worldToLocal(hit.point.clone()); if (z < 0 && x > (L.change[0] + L.change[1]) / 2) part = 'smooth'; } if (part && hit.instanceId !== undefined && part !== 'pore') page(hit.point.fromArray(hit.object.instanceMatrix.array, hit.instanceId * 16 + 12)); return [part, hit?.point]; };
  function fade(dt) {
    const doing = now === null ? null : STAGES[stage]?.parts;
    for (const [name, s] of Object.entries(skins)) {
      const part = name === 'tails' ? 'membrane' : name, to = held ? (part === held ? 0 : .6) : now === null ? 0 : Math.max(STRAW[name] ?? 0, (doing ?? ROUTE).includes(part) ? 0 : doing ? .8 : .6);
      const v = d.still || Math.abs(to - s.veil) < .004 ? to : mix(s.veil, to, 1 - Math.exp(-dt * 5)); if (v !== s.veil) s.show(s.veil = v);
    }
  }
  // The next one: those sent before stay outside, in a paler tone.
  const send = () => { sent++; gone.set(L.out.flatMap(([x, z], k) => berry.map((b) => ((k < sent || sent >= L.out.length) && k !== sent % L.out.length ? { p: open.at(x, z, .16).add(b) } : nowhere)))); };
  const labels = [...Object.values(tags), { tag: extra, at: () => (other ? tip : null) }], floats = labels.at(-1); mark();
  return {
    labels,
    act() {
      held = null; players.visible = true;
      if (d.still) { const next = now === null || now === END ? 0 : stage + 1; if (now === END) send(); now = STAGES[next]?.pose ?? END; d.button(now === END ? 'Send another' : 'Next'); return; }
      if (now === null || now === END) { if (now === END) send(); now = 0; playing = false; } playing = !playing; d.button(playing ? 'Pause' : 'Go on'); mark();
    },
    tick(t, dt) {
      if (playing && (now = Math.min(END, now + dt)) === END) { playing = false; d.button('Send another'); }
      if (now !== null) { const i = now === END ? STAGES.length : STAGES.findLastIndex((x) => now >= x.from), who = tell(now); if (i !== stage) { stage = i; d.say(STAGES[i]?.line ?? LAST); mark(); } if (other && !held) page(tip.copy(who)); }
      if (aim) { light(...find(...aim)); aim = null; }
      if (other) { const [x, y] = d.spot(tip), k = 100 / d.k; floats.to = [(x < 130 ? 14 : x > d.W - 130 ? -14 : 0) * k, (y > 100 ? -36 : 40) * k]; }
      rest(d.still ? 0 : t, now === null ? 1 : 1 - soft(now, 0, .5)); fade(dt);
    },
    size() { place(d).decompose(g.position, g.quaternion, g.scale); g.updateMatrixWorld(true); }, move(x, y) { aim = [x, y]; }, tap(x, y) { aim = [x, y]; }, leave() { aim = null; light(null); },
  };
}

// `ground` is the floor of the cell, which everything in it stands up from.
export default { question: 'What is going on inside a cell?', action: 'Send a protein out', mount, width: 13, deep: 4.45, head: .3, phone: 4.9, ground: WIDE.at.y - .02 * WIDE.size };
