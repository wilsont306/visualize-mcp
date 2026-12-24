// Khufu's pyramid as an architect's paper model, cut from south to north and seen from the east, so north is on the right.
// Metres: n north of the middle, h above the pavement, and towards the reader from the cut, which follows the passages 7.3 m east of the middle.
import { C, T, V, clamp, ease, mat, mix, random } from '../desk.js';
import { between, cut, many, plate, print } from '../parts.js';

const HALF = 115.17, TOP = 146.6, CUT = 7.3, ROCK = 38, COURT = 27, STEPS = 48, TIMES = 5;
const STONE = [0xf6f1e4, 0xfdfbf5, 0xe9e2d2], INK = 0x050d32, THIN = 0x1b3482, PALE = 0x7f97c9;   // limestone, a lighter and a darker one; the kit's pens on a flat sheet
const wide = (h) => HALF * (1 - h / TOP);

/* ---- The section, after Petrie's survey ---- */
const box = (n0, n1, h0, h1) => [[n0, h0], [n1, h0], [n1, h1], [n0, h1]];
const lane = (n0, h0, n1, h1, tall = 1.34) => [[n1, h1], [n0, h0], [n0, h0 + tall], [n1, h1 + tall]];   // a sloping passage, from north to south
const ROOMS = {
  down: lane(101.86, 16.97, 7.71, -30), low: box(-1.1, 7.71, -30, -28.9), unfinished: [[-9.4, -30.6], [-6.6, -30.6], [-6.6, -32.6], [-4, -32.6], [-4, -30.4], [-1.1, -30.4], [-1.1, -26.8], [-9.4, -26.8]], blind: box(-25.8, -9.4, -30.6, -29.8),
  up: lane(76.62, 4.4, 41.31, 21.67), level: box(2.61, 41.31, 21.67, 22.86), queen: [[-2.61, 21.19], [2.61, 21.19], [2.61, 25.88], [0, 27.42], [-2.61, 25.88]],
  gallery: [[-1.56, 43], [0, 43], [0, 42.08], [41.31, 21.67], [41.31, 30.2], [-1.56, 51.3]],
  door: box(-2.88, -1.56, 43, 44.1), ante: box(-5.84, -2.88, 43, 46.8), sill: box(-8.4, -5.84, 43, 44.1), king: box(-13.63, -8.4, 43, 48.84),
  relief1: box(-13.63, -8.4, 50.6, 51.6), relief2: box(-13.63, -8.4, 53.2, 54.1), relief3: box(-13.63, -8.4, 55.7, 56.9), relief4: box(-13.63, -8.4, 58.5, 59.6), relief5: [[-13.63, 61.3], [-8.4, 61.3], [-8.4, 62.4], [-11, 64.05], [-13.63, 62.4]],
};
const ACROSS = { king: 10.47, relief: 10.6, queen: 5.75, gallery: 1.6, ante: 1.65, unfinished: 14 };   // how far a room goes from east to west; the passages 1.05
const SHAFTS = [[-6.7, 43.9, 51.4, 81.2], [-15.3, 43.9, -51.9, 80.6], [4.5, 22.7, 53.8, 62.8], [-4.6, 22.7, -50.4, 60.6]];
// Granite from Aswan: the walls of the King's Chamber and the beams over it. The roof over them all is limestone.
const GRANITE = [box(-16, -5.9, 41.8, 43), box(-16, -13.63, 43, 48.84), box(-8.4, -5.84, 44.1, 48.84), ...[[48.84, 50.6], [51.6, 53.2], [54.1, 55.7], [56.9, 58.5], [59.6, 61.3]].map(([a, b], i) => box(-16.1 + i % 2 * .5, -5.7 - i % 3 * .3, a, b))];
const ROOF = [[[-11, 64.05], [-11, 66.7], [-17, 62.9], [-16.2, 60.76]], [[-11, 66.7], [-11, 64.05], [-5.8, 60.76], [-5, 62.9]]];
const PIECE = [-20.2, 13, 40.4, 67.8];   // the part shown five times larger
const VOID = [18, 66, 17, 5];   // the space found in 2017, about here: its middle and half its length and height; the true outline is not known

/* ---- The ways in, as somebody walks them ---- */
const DOOR = [101.86, 17.65], FORK = [76.62, 5.05], FOOT = [41.31, 22.35], WAYS = { king: [DOOR, FORK, FOOT, [.5, 42.7], [-.4, 43.7], [-9.2, 43.7]], queen: [DOOR, FORK, FOOT, [2.4, 22.35], [.4, 22]], pit: [DOOR, FORK, [7.71, -29.35], [-1.1, -29.35], [-3.4, -29.6]] };
const apart = ([a, b], [c, d]) => Math.hypot(c - a, d - b), metres = (x) => `${Math.round(Math.abs(x))} m`;
const MILES = Object.fromEntries(Object.entries(WAYS).map(([way, p]) => [way, p.reduce((sum, q, i) => [...sum, i ? sum[i - 1] + apart(p[i - 1], q) : 0], [])]));   // metres from the entrance to each bend
const END = Object.fromEntries(Object.entries(MILES).map(([way, m]) => [way, m.at(-1)])), [, FORKED, FOOTED, HEAD, SILL] = MILES.king;
const shared = (a, b) => (a === b ? Infinity : a === 'pit' || b === 'pit' ? FORKED : FOOTED);
const spot = (way, s) => { const m = MILES[way], i = Math.max(1, m.findIndex((x) => x >= s - 1e-9)), u = clamp((s - m[i - 1]) / (m[i] - m[i - 1])); return [0, 1].map((k) => mix(WAYS[way][i - 1][k], WAYS[way][i][k], u)); };
const PLACES = [   // the way, how far along it a place ends, its label, what to say there
  ['king', 2, 'Entrance', `Entrance: ${metres(ROOMS.down[1][1])} up, on the north side`], ['king', FORKED, '', 'Descending passage: 1.2 m high, so stoop'], ['king', FOOTED, '', `Ascending passage: ${metres(FOOTED - FORKED)}, too low to stand`],
  ['king', SILL, 'Grand Gallery', 'Grand Gallery: 8.6 m high, 47 m long'], ['king', END.king - 1.4, '', 'Antechamber: stone doors slid down here'], ['king', Infinity, 'King’s Chamber', 'King’s Chamber: an empty stone coffin'],
  ['queen', MILES.queen[3] - 1, '', `A level passage, ${metres(MILES.queen[3] - FOOTED)} long and 1.2 m high`], ['queen', Infinity, 'Queen’s Chamber', 'Queen’s Chamber: no queen was buried here'],
  ['pit', MILES.pit[3], '', `Descending passage: ${metres(MILES.pit[2])}, into the rock`], ['pit', Infinity, 'Unfinished chamber', `Unfinished chamber: ${metres(ROOMS.low[0][1])} below ground`],
];
const place = (way, s) => { const on = s <= FORKED + .01 || (way === 'queen' && s <= FOOTED + .01) ? 'king' : way; return PLACES.find(([w, end]) => w === on && s <= end); };

/* ---- The story: the button's words, what is said, seconds to move and to rest, and where everything stands at the end ---- */
const round = (p) => p.map(([x, y], i) => [x, y, ...p[(i + 1) % p.length]]), area = (p) => Math.abs(round(p).reduce((sum, [x0, y0, x1, y1]) => sum + x0 * y1 - x1 * y0, 0)) / 2;
const hollow = Object.entries(ROOMS).reduce((sum, [name, p]) => sum + area(p) * (ACROSS[name.replace(/\d/, '')] ?? 1.05), 0), solid = Math.floor(1000 - 1000 * hollow / (4 * HALF ** 2 * TOP / 3)) / 10;
const STORY = [
  { next: 'Open it up', say: 'When new it was smooth, white and shut', move: 1.3, rest: 1, shut: 1, way: 'king', s: 0, rays: 0 }, { next: 'Cut it in half', say: `Cut in half: over ${solid}% of it is stone`, move: 1.6, rest: .7, shut: 0 },
  { next: 'Walk in', say: `The way in: ${metres(ROOMS.down[1][1])} up, on the north side`, move: 1.3, rest: .5, s: FORKED }, { next: 'Go up', say: `Then up, bent double, for ${metres(FOOTED - FORKED)}`, move: 1.4, rest: .4, s: FOOTED },
  { next: 'Go on up', say: 'Grand Gallery: 8.6 m high, 47 m long', move: 1.8, rest: .4, s: HEAD }, { next: 'Go on in', say: 'King’s Chamber: an empty stone coffin', move: 1.3, s: END.king, pause: true },
  { next: 'See the rooms below', say: 'Queen’s Chamber: no queen was buried here', move: 2, rest: 1.2, way: 'queen', s: END.queen, rays: 0 }, { next: 'Go below ground', say: `Unfinished chamber: ${metres(ROOMS.low[0][1])} below ground`, move: 2.8, way: 'pit', s: END.pit, pause: true },
  { next: 'Find what is hidden', say: 'Cosmic rays rain down; stone stops most', move: 2.6, rest: .6, way: 'queen', s: END.queen, rays: 1 }, { next: 'See what they show', say: 'More get through: a space, found in 2017', move: 1, rays: 2, pause: true },
];

/* ---- Drawing on board ---- */
const within = (p, x, y) => { let odd = false; for (const [x0, y0, x1, y1] of round(p)) if ((y0 > y) !== (y1 > y) && x < x0 + (y - y0) / (y1 - y0) * (x1 - x0)) odd = !odd; return odd; };
// A line broken where it meets these outlines: the pieces outside all of them, or the pieces inside.
function broken([x0, y0, x1, y1], outlines, keep = false) {
  const t = [0, 1], dx = x1 - x0, dy = y1 - y0, at = (u) => [x0 + dx * u, y0 + dy * u];
  for (const [a, b, c, e] of outlines.flatMap(round)) { const q = dx * (e - b) - dy * (c - a); if (!q) continue; const u = ((a - x0) * (e - b) - (b - y0) * (c - a)) / q, v = ((a - x0) * dy - (b - y0) * dx) / q; if (u > 0 && u < 1 && v >= 0 && v <= 1) t.push(u); }
  t.sort((a, b) => a - b); return t.slice(1).flatMap((u, i) => (u - t[i] > 1e-4 && outlines.some((p) => within(p, ...at((t[i] + u) / 2))) === keep ? [[...at(t[i]), ...at(u)]] : []));
}
const quads = (list, material) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]).flat(), 3)); g.computeVertexNormals(); return new T.Mesh(g, material); };
// Pen lines on a flat sheet a little in front of the cut, or wherever `lay` puts them.
function pen(lines, width, color, lay = .05) {
  const on = typeof lay === 'number' ? (x, y) => [x, y, lay] : lay, m = quads(lines.map(([x0, y0, x1, y1]) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = (y0 - y1) / l * width / 2, b = (x1 - x0) / l * width / 2; return [on(x0 - a, y0 - b), on(x1 - a, y1 - b), on(x1 + a, y1 + b), on(x0 + a, y0 + b)]; }), new T.MeshBasicMaterial({ color, toneMapped: false, side: T.DoubleSide }));
  m.userData.quiet = true; return m;
}
const flat = (m) => { m.userData.flat = true; return m; }, path = (points, Kind) => new Kind(points.map(([x, y]) => new T.Vector2(x, y)));
function sheet(outlines, material, z = 0, holes = []) { const shapes = outlines.map((p) => path(p, T.Shape)); shapes[0].holes = holes.map((p) => path(p, T.Path)); const m = flat(new T.Mesh(new T.ShapeGeometry(shapes), material)); m.position.z = z; return m; }
// Walls going back from outlines, seen from inside them; from outside if they are turned round.
const walls = (outlines, deep, material) => quads(outlines.flatMap(round).map(([x0, y0, x1, y1]) => [[x0, y0, 0], [x1, y1, 0], [x1, y1, -deep], [x0, y0, -deep]]), material);
// An outline that goes up in steps, one for each course.
const stepped = (levels, left, right) => { const side = (n) => levels.slice(1).flatMap((h, i) => [[n(i), levels[i]], [n(i), h]]); return [...side(right), ...side(left).reverse()]; };

// The courses: thick at the foot, thinner upwards. One drawn here stands for about four real ones.
const LEVELS = (() => { const raw = Array.from({ length: STEPS }, (_, i) => 1.75 + 2.1 * Math.exp(-i / 9) + ((i * 7) % 5) * .09), sum = raw.reduce((a, b) => a + b), out = [0]; for (const r of raw) out.push(out.at(-1) + r / sum * (TOP - 6.4)); return out; })().filter((h) => wide(h) - .8 > CUT);
const reach = (k) => wide(LEVELS[k + 1]) - .8;
const PERSON = [[-.2, 0], [-.05, 0], [0, .72], [.05, 0], [.2, 0], [.19, .9], [.27, .8], [.3, .9], [.24, 1.34], [.08, 1.42], [.13, 1.52], [.12, 1.63], [0, 1.72], [-.12, 1.63], [-.13, 1.52], [-.08, 1.42], [-.24, 1.34], [-.3, .9], [-.27, .8], [-.19, .9]];

function mount(d) {
  const rnd = random(11), [big, heart, front, rim] = Array.from({ length: 4 }, () => new T.Group()), add = (o, to = big) => { to.add(o); return o; }; d.root.add(big, heart); big.add(front, rim);
  const stone = mat(STONE[0]), white = mat(C.white), shade = mat(C.pale), red = mat(C.red), deep = mat(C.deep), granite = mat(C.rose), yellow = mat(C.yellow), all = Object.values(ROOMS);
  // The stones of a cut face: beds, joints, and here and there a lighter or a darker stone.
  const masonry = (to, levels, left, right, avoid, [short, long], width) => {
    const beds = [], joints = [], odd = [[], []], whole = (n0, n1, h0, h1) => ![0, .25, .5, .75, 1].some((u) => [.05, .5, .95].some((v) => avoid.some((p) => within(p, mix(n0, n1, u), mix(h0, h1, v)))));
    levels.slice(1).forEach((hi, k) => {
      const lo = levels[k]; if (k) beds.push(...broken([Math.max(left(k), left(k - 1)), lo, Math.min(right(k), right(k - 1)), lo], avoid));
      for (let n = left(k), next; n < right(k); n = next) { next = n + short + rnd() * (long - short); if (right(k) - next < short) next = right(k); else joints.push(...broken([next, lo, next, hi], avoid)); const pick = Math.floor(rnd() * 8); if (pick < 2 && whole(n, next, lo, hi)) odd[pick].push([[n, lo, 0], [next, lo, 0], [next, hi, 0], [n, hi, 0]]); }
    });
    odd.forEach((list, i) => { flat(add(quads(list, mat(STONE[i + 1])), to)).position.z = width / 60; }); add(pen(beds, width, THIN, width / 6), to); add(pen(joints, width * .75, PALE, width / 6), to);
  };

  /* The pyramid: a stepped core under a smooth white casing. The half towards the reader comes off. */
  const tip = TOP * (1 - CUT / HALF), core = stepped(LEVELS, (k) => -reach(k), reach), smooth = [[-HALF, 0], [HALF, 0], [CUT, tip], [-CUT, tip]];
  add(sheet([core], stone)); add(sheet([smooth], white, 0, [core])); add(sheet(GRANITE, granite, .02)); add(sheet(all, deep, .04)); masonry(big, LEVELS, (k) => -reach(k), reach, [...all, ...GRANITE], [3, 6.4], .3);
  const [w, e] = [-HALF - CUT, HALF - CUT], apex = [0, TOP, -CUT], tn = [CUT, tip, 0], ts = [-CUT, tip, 0], n0 = [HALF, 0, 0], s0 = [-HALF, 0, 0], nw = [HALF, 0, w], sw = [-HALF, 0, w], ne = [HALF, 0, e], se = [-HALF, 0, e];
  add(quads([[nw, sw, apex, apex], [sw, s0, ts, apex], [ts, tn, apex, apex]], white)); add(quads([[n0, nw, apex, tn]], shade)); add(quads([[se, ne, tn, ts], [s0, se, ts, ts]], white), front); add(quads([[ne, n0, tn, tn]], shade), front);
  const rows = LEVELS.filter((_, k) => k && k % 2 === 0), onEast = (n, h) => [n, h, wide(h) - CUT + .1];
  for (const side of [1, -1]) { const lay = (z, h) => [side * (wide(h) + .1), h, z - CUT]; add(pen(rows.map((h) => [-wide(h), h, CUT, h]), .3, PALE, lay)); add(pen(rows.map((h) => [CUT, h, wide(h), h]), .3, PALE, lay), front); }
  add(pen(LEVELS.slice(1).map((h) => [-wide(h), h, wide(h), h]), .28, PALE, onEast), front); add(pen([[CUT, tip, HALF, 0], [-CUT, tip, -HALF, 0], [-HALF, 0, HALF, 0]], .5, INK, onEast), front);

  /* The rock it stands on, in three boards, with the plan of the court drawn on it. The desk hides what is under it. */
  const side = HALF + (d.phone ? 11 : COURT), ground = box(-side, side, -ROCK, 0), slab = (z0, z1) => quads([[[-side, 0, z1], [side, 0, z1], [side, 0, z0], [-side, 0, z0]], [[side, 0, z1], [side, -ROCK, z1], [side, -ROCK, z0], [side, 0, z0]], [[-side, -ROCK, z1], [-side, 0, z1], [-side, 0, z0], [-side, -ROCK, z0]]], mat(C.card)), over = (x, z) => [x, .08, z];
  add(sheet([ground], mat(C.sky))); add(slab(w - COURT, 0)); add(slab(0, e + COURT), front); add(pen([-ROCK / 3, -ROCK / 1.5].flatMap((h) => broken([-side, h, side, h], all)), .3, THIN), rim);
  add(pen([[-HALF, 0, -HALF, w], [HALF, 0, HALF, w]], .45, INK, over)); for (const off of d.phone ? [6] : [10.2, 13.4]) { const a = HALF + off; add(pen([[-a, 0, -a, w - off], [a, 0, a, w - off], [-a, w - off, a, w - off]], .3, PALE, over)); add(pen([[-a, 0, -a, e + off], [a, 0, a, e + off], [-a, e + off, a, e + off]], .3, PALE, over), front); }
  const desk = add(new T.Mesh(new T.PlaneGeometry(60, 12), new T.MeshBasicMaterial({ colorWrite: false })), d.root); desk.rotation.x = -Math.PI / 2; desk.position.set(0, -.012, 6); desk.renderOrder = -1; desk.userData.quiet = true;

  /* What is drawn on the cut: outlines, shafts, the part shown larger, a scale, north, and somebody 1.7 m tall */
  add(pen([...round(core), ...round(smooth)], .3, THIN, .06), rim); add(pen([...round(smooth), ...round(ground), ...all.flatMap(round), ...round(box(...PIECE))], .45, INK, .1), rim); add(pen(SHAFTS, .3, INK, .08), rim);
  const size = d.phone ? 9 : 7.2, note = (text, n, h) => { const m = add(print(text, size), rim); m.position.set(n, h, .1); return m; }, foot = -33.5, S = d.phone ? 30 : 38;
  add(pen([[S, foot, S + 50, foot], ...Array.from({ length: 6 }, (_, i) => [S + i * 10, foot, S + i * 10, foot + (i % 5 ? 1.6 : 3)])], .45, INK, .1), rim); note('50 m', S + 52, foot + 1.6);
  if (!d.phone) { note('north', 109, foot + 1.6); add(pen([[129, foot + 1.4, 138, foot + 1.4], [138, foot + 1.4, 135, foot + 3], [138, foot + 1.4, 135, foot - .2]], .45, INK, .1), rim); const word = note('a person', 0, -6); word.position.x = 124 - word.geometry.parameters.width / 2; add(sheet([PERSON.map(([x, y]) => [124 + x, y])], new T.MeshBasicMaterial({ color: INK, toneMapped: false }), .2), rim); }

  /* The heart of it, five times larger: a piece of masonry broken out, each room cut where it shows most */
  const [p0, p1, h0, h1] = PIECE, low = [h0]; while (low.at(-1) < h1 - .5) low.push(low.at(-1) + .6 + rnd() * .2);
  const rag = low.map(() => rnd()), left = (k) => p0 + .3 + rag[k >> 1] * 1.5, right = (k) => Math.min(p1, -2.6 + (h1 - low[(k >> 1 << 1) + 1]) * 1.06 + rag[(k >> 1) + 9] * .9), chunk = stepped(low, left, right);
  const { king, ante, door, sill, relief1, relief2, relief3, relief4, relief5 } = ROOMS, hall = [[-1.56, 43], [0, 43], [0, 42.08], [3.4, h0], [p1, h0], [p1, 44.14], [-1.56, 51.3]], high = [king, relief1, relief2, relief3, relief4, relief5], rooms = [...high, ante, door, sill, hall];
  add(sheet([chunk], stone, 0, rooms), heart); add(walls([[...chunk].reverse()], 6, stone), heart); for (const [list, back] of [[high, 3.2], [[ante, door, sill], .85], [[hall], 1.05]]) { flat(add(walls(list, back, red), heart)); add(sheet(list, deep, -back), heart); }
  masonry(heart, low, left, right, [...rooms, ...GRANITE, ...ROOF], [.9, 1.9], .06); add(sheet(GRANITE, granite, .004), heart); add(sheet(ROOF, mat(STONE[1]), .004), heart); add(pen([...GRANITE, ...ROOF].flatMap(round), .06, THIN, .012), heart); add(pen([chunk, ...rooms].flatMap(round), .1, INK, .02), heart);
  // Inside: five courses of granite; the gallery's walls, each course a hand further in; the grooves for the stone doors; the coffin.
  const inside = (p, back, lines) => add(pen(lines.flatMap((l) => broken(l, [p], true)), .05, 0x9c4a37, .02 - back), heart);
  inside(king, 3.2, [1, 2, 3, 4].map((i) => [-14, 43 + i * 1.168, -8, 43 + i * 1.168])); inside(hall, 1.05, [.55, 2.3, 3.15, 4, 4.85, 5.7, 6.55, 7.4].map((up) => [-1.56, 42.85 + up, p1, 42.85 + up - (p1 + 1.56) * .494])); inside(ante, .85, [-5.5, -5, -4.8, -4.3, -4.1, -3.6].map((n) => [n, 43, n, 45.2]));
  const coffin = add(new T.Mesh(cut(2.28, 1.05, .98, .05), granite), heart), bowl = flat(add(new T.Mesh(new T.PlaneGeometry(1.94, .66), deep), heart)); coffin.position.set(-11.3, 43.525, -2.3); bowl.rotation.x = -Math.PI / 2; bowl.position.set(-11.3, 44.06, -2.3);

  /* The way in and whoever walks it, in both */
  const none = { p: V(), s: 0 }, trail = (to, thick, z) => { const rods = add(many(new T.BoxGeometry(1, 1, .5), yellow, Array(6).fill(none)), to), bends = add(many(new T.CylinderGeometry(.5, .5, .5, 20).rotateX(Math.PI / 2), yellow, Array(7).fill(none)), to), at = (p) => V(p[0], p[1], z); return (p) => { rods.set(Array.from({ length: 6 }, (_, i) => (p[i + 1] ? between(at(p[i]), at(p[i + 1]), thick) : none))); bends.set(Array.from({ length: 7 }, (_, i) => (p[i] ? { p: at(p[i]), s: thick } : none))); }; };
  const far = trail(big, 2.1, .9), close = trail(heart, .5, .3), dot = add(new T.Mesh(new T.CylinderGeometry(2.8, 2.8, 1, 28).rotateX(Math.PI / 2), yellow)), figure = mat(C.white), walker = add(new T.Mesh(plate(PERSON, .18, .02), figure), heart);

  /* Rays that fall through it: most stop in the stone, and more than anyone expected get through one place */
  const [vn, vh, va, vb] = VOID, fall = Array.from({ length: 27 }, (_, i) => { const a = -.86 + i * .066, [x, y] = [Math.sin(a), Math.cos(a)], t = HALF * (1 - 23 / TOP) / (Math.abs(x) + HALF / TOP * y) + 5, b = (x * vn / va ** 2 + y * (vh - 23) / vb ** 2), k = x * x / va ** 2 + y * y / vb ** 2, through = b * b - k * ((vn / va) ** 2 + ((vh - 23) / vb) ** 2 - 1) > 0; return { from: V(x * t, 23 + y * t, .7), to: V(x * t, 23 + y * t, .7).lerp(V(0, 23, .7), through ? 1 : .22 + rnd() * .5), late: rnd() * .5, through }; });
  const rays = add(many(new T.BoxGeometry(1, 1, .5), mat(C.white), fall.map(() => none))); rays.userData.bare = true; const ring = add(pen(Array.from({ length: 26 }, (_, i) => [i, i + .55].flatMap((k) => [vn + va * Math.cos(k / 26 * Math.PI * 2), vh + vb * Math.sin(k / 26 * Math.PI * 2)])), .8, INK, 1), rim);

  const slider = d.names.appendChild(document.createElement('input')); Object.assign(slider, { type: 'range', className: 'walk', min: 0, step: 1, dir: 'rtl', max: Math.floor(END.king + END.queen - FOOTED + END.pit - FORKED), value: 0 }); slider.setAttribute('aria-label', 'Where you are inside the pyramid');
  const level = d.names.appendChild(document.createElement('b')); level.className = 'name level'; const tie = d.names.appendChild(document.createElement('div')); tie.className = 'tie'; tie.innerHTML = '<b class="name">five times larger</b>';

  let way = 'king', s = 0, shut = 0, light = 0, aim = { way, s, shut, light }, from = aim, beat = -1, spent = 0, playing = false, told = false, drawn = '', poses, tags;
  const where = (n, h, larger) => (larger && heart.visible ? heart : big).localToWorld(V(n, h, 0)), next = () => STORY[(beat + 1) % STORY.length];
  // Draw the way as far as somebody has walked it, and the pyramid as far as it is shut.
  const settle = () => {
    const now = [way, s, shut, light].join(); if (now === drawn) return; drawn = now;
    const p = [...WAYS[way].slice(0, MILES[way].findLastIndex((m) => m < s - 1e-6) + 1), spot(way, s)], here = p.at(-1), i = p.findIndex(([, h]) => h > h0 + .7), inside = way === 'king' && i > 0 && here[0] < p1;
    far(p); close(inside ? [[0, 1].map((k) => mix(p[i - 1][k], p[i][k], (h0 + .7 - p[i - 1][1]) / (p[i][1] - p[i - 1][1]))), ...p.slice(i)] : []); dot.position.set(here[0], here[1], 1.2); dot.visible = shut < .02;
    walker.position.set(inside ? here[0] : -9.2, inside ? here[1] - .7 : 43, .45 - 1.5 * (inside ? clamp((-8.4 - here[0]) / .8) : 1)); figure.color.set(inside ? C.yellow : C.white);
    rays.set(fall.map((f) => { const u = ease((light - f.late) / .5); return u ? { ...between(f.from, f.from.clone().lerp(f.to, u), f.through ? .7 : .35), c: f.through ? C.yellow : C.navy } : { ...none, c: C.navy }; })); ring.visible = light > 1;
    front.position.z = (1 - shut) * 265; front.visible = shut > 0; rim.visible = shut < .98; const [open, whole] = poses; big.scale.setScalar(mix(open.size, whole.size, shut)); big.position.set(mix(open.x, whole.x, shut), ROCK * big.scale.x * (1 - shut), mix(open.z, whole.z, shut)); big.updateWorldMatrix(true, true); d.shade();
  };
  const say = (text) => { told = true; d.say(text); }, finish = () => { ({ way, s, shut, light } = aim); };
  const start = (i) => { beat = i; spent = 0; const b = STORY[i]; if (b.shut) s = 0; from = { way, s, shut, light }; aim = { way: b.way ?? way, s: b.s ?? s, shut: b.shut ?? shut, light: b.rays ?? light }; say(b.say); };
  // Along the passages from one place to another, never through the stone.
  const go = (a, b, u) => { const meet = Math.min(shared(a.way, b.way), a.s, b.s), done = (a.s - meet + b.s - meet) * u; if (a.way === b.way) [way, s] = [b.way, mix(a.s, b.s, u)]; else [way, s] = done < a.s - meet ? [a.way, a.s - done] : [b.way, meet + done - (a.s - meet)]; };
  // The nearest place on any of the ways to a pixel, in the pyramid or in the larger piece.
  const nearest = (x, y) => {
    for (const [group, names, near] of [[heart, ['king'], 60], [big, ['king', 'queen', 'pit'], 30]]) {
      const [ox, oy, k] = d.spot(group.position), q = k * d.k * group.scale.x, at = [(x - ox) / q, (oy - y) / q]; let best = null; if (!group.visible || (group === heart && !within(box(...PIECE), ...at))) continue;
      for (const name of names) WAYS[name].slice(1).forEach((b, i) => { const a = WAYS[name][i], u = clamp(((at[0] - a[0]) * (b[0] - a[0]) + (at[1] - a[1]) * (b[1] - a[1])) / apart(a, b) ** 2), off = apart(at, [mix(a[0], b[0], u), mix(a[1], b[1], u)]) * q + (name === way ? 0 : .5); if (off < near * Math.max(1, d.k / 100) && off < (best?.off ?? Infinity)) best = { off, way: name, s: mix(MILES[name][i], MILES[name][i + 1], u) }; });
      if (best) return best;
    }
  };
  const lead = (to) => { if (playing) { playing = false; d.button(next().next); } aim = { way: to.way, s: to.s, shut: 0, light: 0 }; if (d.still) finish(); say(place(to.way, to.s)[3]); }, follow = (x, y) => { const to = nearest(x, y); if (to) lead(to); return !!to; }, hand = (cursor) => { d.stage.style.cursor = cursor; };
  slider.addEventListener('input', () => { const v = +slider.value, below = END.king + END.queen - FOOTED; lead(v <= END.king ? { way: 'king', s: v } : v <= below ? { way: 'queen', s: FOOTED + v - END.king } : { way: 'pit', s: FORKED + v - below }); d.wake(); });
  d.root.userData.where = (...p) => (shut > .02 ? null : where(...p));

  return {
    act() { if (playing) finish(); start((beat + 1) % STORY.length); playing = !d.still; if (d.still) { finish(); d.button(next().next); } else d.button('Skip ahead'); },
    // Side by side on a wide page, the larger piece behind on a tall one, the pyramid alone on a phone.
    size() {
      const across = d.W / d.k, strip = (d.H - d.bar.offsetHeight - d.F) / d.k + .04, tall = TOP + ROCK, piece = (h1 - h0) * TIMES, beside = Math.min(strip / tall, across * (d.phone ? .85 : .32) / HALF / 2), stacked = d.phone ? 0 : Math.min((strip - .7) / (tall + piece), across * .78 / side / 2), size = Math.max(beside, stacked), over = stacked > beside, x = d.phone ? 0 : (over ? 5.7 : 4.95) - side * size, top = over ? strip - tall * size : 0;
      const depth = (y) => 23 - 23 / (1 + y / 12.5), stand = (g, left, y, m) => { const s = 1 + y / 12.5; g.scale.setScalar(m / s); g.position.set(left / s - p0 * m / s, -h0 * m / s, depth(y)); }, z = depth(strip), near = depth(strip - .07), all = e + COURT + CUT, m = (12.5 * near - (top + .1) * (23 - near)) / (23 * TOP + (12.6 + top) * all), back = near - (all - CUT) * m, s = 23 / (23 - z);
      poses = [{ size: size / s, x: x / s, z }, { size: m, x: x * (23 - back) / 23, z: back }]; heart.visible = !d.phone; stand(heart, over ? -4.9 : -5.15, over ? .5 + piece * size : strip - .12, size * TIMES); d.root.updateMatrixWorld(true); drawn = ''; settle();
      for (const l of labels) { const [n, h] = (d.phone && l.small) || l.words, m = l.larger && heart.visible ? size * TIMES : size; l.to = [(n - l.part[0]) * m * 100, (l.part[1] - h) * m * 100]; }
      tie.hidden = d.phone; if (!d.phone) { const b = d.spot(where(p0, 44.6)), [ax, y0] = d.spot(where(p1, 57, true)), [, y1] = d.spot(where(p1, 42, true)), a = [ax, clamp(b[1], y0, y1)], long = Math.hypot(b[0] - ax, b[1] - a[1]), slabs = d.spot(where(-side, 0))[0]; tie.style.width = `${long}px`; tie.style.transform = `translate(${ax}px, ${a[1]}px) rotate(${Math.atan2(b[1] - a[1], b[0] - ax)}rad)`; tie.firstChild.style.left = `${slabs > ax ? (slabs - ax) / 2 : long * .4}px`; }
    },
    tick(t, dt) {
      if (playing) { const b = STORY[beat], u = ease((spent += dt) / b.move); if (b.s !== undefined) go(from, aim, u); shut = mix(from.shut, aim.shut, u); light = mix(from.light, aim.light, u); if (spent >= b.move + (b.rest ?? 0)) { finish(); if (b.pause) { playing = false; d.button(next().next); } else start(beat + 1); } }
      else if (dt) { const u = 1 - Math.exp(-dt * 14); if (way !== aim.way || Math.abs(s - aim.s) > .02) go({ way, s }, aim, u); else [way, s] = [aim.way, aim.s]; shut = shut < .004 && !aim.shut ? 0 : mix(shut, aim.shut, u / 3); light = aim.light; }
      settle(); const [n, h] = spot(way, s), room = place(way, s), [x, y] = d.spot(where(n, h)), up = Math.round(h - .65), q = d.k / 100;
      tags ??= [...d.names.querySelectorAll(':scope > .name:not(.level)')]; for (const tag of tags) tag.classList.toggle('now', told && s > 0 && tag.textContent === room[2]); tie.style.visibility = shut > .02 ? 'hidden' : '';
      if (document.activeElement !== slider) slider.value = way === 'king' ? s : way === 'queen' ? END.king + s - FOOTED : END.king + END.queen - FOOTED + s - FORKED; slider.setAttribute('aria-valuetext', `${room[3]}. ${metres(up)} ${up < 0 ? 'below' : 'above'} the ground`); slider.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      level.hidden = shut > .02 || s < 1 || light > 0; level.textContent = `${metres(up)} ${up < 0 ? 'down' : 'up'}`; const [dx, dy] = room[2] === 'King’s Chamber' ? [-64, -4] : [0, room[2] === 'Grand Gallery' ? -38 : -28]; level.style.transform = `translate(${x + dx * q}px, ${y + dy * q}px) translate(-50%, -50%)`;
    },
    move(x, y) { hand(!playing && follow(x, y) ? 'grab' : ''); }, press(x, y) { const on = follow(x, y); if (on) hand('grabbing'); return on; }, drag: follow, drop() { hand('grab'); }, leave() { hand(''); }, off() { hand(''); },
  };
}

// The part a label belongs to and where its words stand, both in metres of the cut; `small` for a phone, `larger` for the piece.
const label = (text, part, words, { small, larger } = {}) => ({ text, part, words, small, larger, phone: small ? undefined : false, at: (d) => d.root.userData.where(...part, larger) });
const labels = [
  label('King’s Chamber', [-13.63, 45.4], [-21.4, 45.4], { small: [-62, 108], larger: true }), label('Relieving chambers', [-13.63, 56.3], [-21.4, 56.3], { larger: true }),
  label('Grand Gallery', [36, 27.6], [98, 112], { small: [58, 112] }), label('Entrance', [101.9, 17.6], [145, 31]), label('Queen’s Chamber', [-2.6, 22.6], [-31, -6.4]), label('Unfinished chamber', [-9.4, -28.6], [-31, -19], { small: [-31, -19] }),
];
export default { question: 'What is inside the Great Pyramid?', action: STORY[0].next, mount, labels, width: 11.2, phone: 4 };
