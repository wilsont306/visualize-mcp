// Khufu's pyramid as an architect's paper model. A knife goes through it and lays bare what is inside, and beside it stands the heart of it, five times larger. Metres, as in the plan; z towards the reader from the cut.
import { C, T, V, clamp, ease, mat, mix, random, rising } from '../desk.js';
import { between, cut, many, plate, print } from '../parts.js';
import { CUT, GAPS, GRANITE, HALF, LEVELS, PIECE, ROCK, ROOF, ROOMS, SHAFTS, SPACE, TIMES, TOP, box, layout, wide } from '../plans/pyramid.js';

const STONE = [0xf6f1e4, 0xfdfbf5, 0xe9e2d2], INK = 0x050d32, THIN = 0x1b3482, PALE = 0x7f97c9;   // limestone, a lighter and a darker one; the kit's pens on a flat sheet
const [P0, P1, H0, H1] = PIECE, SLOPE = .494;   // how much the gallery falls in a metre

/* ---- The ways in, as somebody walks them. In the King's Chamber two steps more to look up and two to look at the walls, in the Queen's two for its walls. ---- */
const DOOR = [101.86, 17.65], FORK = [76.62, 5.05], FOOT = [41.31, 22.35];
const WAYS = {
  king: [DOOR, FORK, FOOT, [.5, 42.7], [-.4, 43.7], [-9.2, 43.7], [-12.4, 43.7]],
  queen: [DOOR, FORK, FOOT, [2.4, 22.35], [.4, 22], [-1.4, 22]],
  pit: [DOOR, FORK, [7.71, -29.35], [-1.1, -29.35], [-3.4, -29.6]],
};
const apart = (a, b) => Math.hypot(...a.map((v, i) => b[i] - v)), along = (a, b, u) => a.map((v, i) => mix(v, b[i], u)), metres = (x) => `${Math.round(Math.abs(x))} m`;
const MILES = Object.fromEntries(Object.entries(WAYS).map(([way, p]) => [way, p.reduce((sum, q, i) => [...sum, i ? sum[i - 1] + apart(p[i - 1], q) : 0], [])]));   // metres from the entrance to each bend
const [, FORKED, FOOTED, HEAD, SILL, SEAT, KING] = MILES.king, QUEEN = MILES.queen.at(-1), PIT = MILES.pit.at(-1);
const spot = (way, s) => { const m = MILES[way], i = Math.max(1, m.findIndex((x) => x >= s - 1e-9)); return along(WAYS[way][i - 1], WAYS[way][i], clamp((s - m[i - 1]) / (m[i] - m[i - 1]))); };
// For the arrow keys all three in one row, each from where it leaves the ones before: `at` to `end` of the row.
const TOUR = [['king', 0, KING], ['queen', FOOTED, QUEEN], ['pit', FORKED, PIT]].reduce((row, [way, from, to]) => { const at = row.at(-1)?.end ?? 0; return [...row, { way, from, at, end: at + to - from }]; }, []);
const branch = (way, s) => TOUR.find((t) => t.way === way && s > t.from + .01) ?? TOUR[0];
const SHAFT = 'Shafts 20 cm wide: nobody knows why';
const PLACES = {   // for each way: how far along it a place ends, its name, what to say there
  king: [
    [2, 'Entrance', `The way in: ${metres(ROOMS.down[1][1])} up, on the north side`],
    [FORKED, '', 'A passage down: 1.2 m high, so stoop'],
    [FOOTED, '', `A passage up: ${metres(FOOTED - FORKED)} long, 1.2 m high`],
    [SILL, 'Grand Gallery', 'Grand Gallery: 8.6 m high, 47 m long'],
    [SEAT - 1.4, '', 'Antechamber: slots, likely for doors'],
    [SEAT + .5, 'King’s Chamber', 'King’s Chamber: an empty stone coffin'],
    [SEAT + 1.9, 'Relieving chambers', 'Five gaps, perhaps to spread the weight'],
    [Infinity, 'Shafts', SHAFT],
  ],
  queen: [
    [MILES.queen[3] - 1, '', `A level passage: ${metres(MILES.queen[3] - FOOTED)} long, 1.2 m high`],
    [QUEEN - 1.5, 'Queen’s Chamber', 'Queen’s Chamber: no queen buried here'],
    [Infinity, 'Shafts', SHAFT],
  ],
  pit: [[MILES.pit[3], '', `A passage down: ${metres(MILES.pit[2])}, into the rock`], [Infinity, 'Unfinished chamber', 'Unfinished chamber: begun, then left']],
};
const place = (way, s) => PLACES[branch(way, s).way].find(([end]) => s <= end);
// What can be pointed at: a line from a to b, the way and how far along it that is, and how many pixels nearer than the ways themselves it has to be.
const above = SEAT + 1.8, TARGETS = [
  ...Object.entries(WAYS).flatMap(([way, p]) => p.slice(1, way === 'pit' ? 5 : -1).map((b, i) => [p[i], b, way, MILES[way][i], MILES[way][i + 1], 0])), [[-11, 51], [-11, 64], 'king', above, above, 0],
  ...Object.entries(SHAFTS).flatMap(([way, two]) => two.map(([a, b]) => [a, b, way, MILES[way].at(-1), MILES[way].at(-1), 6])),
];

/* ---- The story: the button's words, what is said (else what there is to say at the end), seconds to move and to rest, and where everything stands then ---- */
const edges = (p) => p.map(([x, y], i) => [x, y, ...p[(i + 1) % p.length]]), area = (p) => Math.abs(edges(p).reduce((sum, [x0, y0, x1, y1]) => sum + x0 * y1 - x1 * y0, 0)) / 2;
const ACROSS = { king: 10.47, queen: 5.75, gallery: 1.6, ante: 1.65, unfinished: 14 };   // how far a room goes from east to west; the passages 1.05, the gaps 10.6
const hollow = [...Object.entries(ROOMS).map(([name, p]) => area(p) * (ACROSS[name] ?? 1.05)), ...GAPS.map((p) => area(p) * 10.6)].reduce((a, b) => a + b), share = Math.ceil(1000 * hollow / (4 * HALF ** 2 * TOP / 3)) / 10;   // of the whole, in per cent
const STORY = [
  { next: 'Open it up', say: 'When new it was smooth and white', move: 1.3, rest: .6, shut: 1, way: 'king', s: 0, light: 0 },
  { next: 'Cut it in half', say: `Cut in half: rooms fill less than ${share}%`, move: 1.5, rest: .7, shut: 0 },
  { next: 'Walk in', move: .3, rest: 1.7, s: 1 },
  { next: 'Go through', say: 'Down, then up: passages 1.2 m high', move: 2.4, rest: .3, s: FOOTED },
  { next: 'Go on up', move: 1.7, rest: .4, s: HEAD },
  { next: 'Go on in', move: 1.1, s: SEAT, pause: true },
  { next: 'See the rest', move: 2, rest: 1.2, way: 'queen', s: MILES.queen[4], light: 0 },
  { next: 'Go deeper', move: 2.8, way: 'pit', s: PIT, pause: true },
  { next: 'Scan it', say: 'Cosmic rays rain in; stone stops most', move: 2.6, rest: .6, way: 'queen', s: MILES.queen[4], light: 1 },
  { next: 'See the result', say: 'More pass here: a space found in 2017', move: 1, light: 2, pause: true },
];
// The names: the part each belongs to, and where its words stand; where when the pyramid stands alone, and where on a phone (null: not there). `larger` in the larger piece, `instead` while the book covers the first one, `inTwo` lines on a phone, `found` only once the space is found, or only until then.
const NAMES = [
  { text: 'King’s Chamber', part: [-13.63, 45.4], words: [-21.4, 45.4], alone: [-60, 118], small: [-42, 128], larger: true }, { text: 'Relieving chambers', part: [-13.63, 61.9], words: [-21.4, 61.9], alone: null, larger: true },
  { text: 'King’s Chamber', part: [-13.63, 45.4], words: [-60, 118], alone: null, instead: true },
  { text: 'Grand Gallery', part: [40.4, 26.5], words: [100, 124], small: [84, 104], inTwo: true, found: false }, { text: 'Shape unknown', part: [24, 70.7], words: [100, 124], small: [80, 112], inTwo: true, found: true }, { text: 'Entrance', part: [101.9, 17.6], words: [141, 31], small: null },
  { text: 'Queen’s Chamber', part: [-2.6, 22.6], words: [-16, 9], small: null }, { text: 'Unfinished chamber', part: [-9.4, -28.6], words: [-30, -10.5], small: [-22, -18.5] },
];

/* ---- Drawing on board. The line between book and desk makes things rise point by point: what is long is made of short pieces, so that it bends with what is drawn on it. ---- */
const flat = (m) => { m.userData.flat = true; return m; }, bare = (m) => { m.userData.bare = true; return m; };
// Pieces with four corners, cut where they are long from the first corner to the second. The two sides of a `thin` one rise together.
function quads(list, material, long = 3, thin = false) {
  const points = [], pivots = [], g = new T.BufferGeometry();
  for (const [a, b, c, d] of list) for (let i = 0, n = Math.max(1, Math.ceil(Math.max(apart(a, b), apart(d, c)) / long)); i < n; i++) {
    const [p, q, r, s] = [along(a, b, i / n), along(a, b, (i + 1) / n), along(d, c, (i + 1) / n), along(d, c, i / n)], u = [...along(p, s, .5), 2], v = [...along(q, r, .5), 2]; points.push(p, q, r, p, r, s); pivots.push(u, v, v, u, v, u);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3)); if (thin) g.setAttribute('pivot', new T.Float32BufferAttribute(pivots.flat(), 4)); g.computeVertexNormals(); return new T.Mesh(g, material);
}
// Pen lines on a flat sheet a little in front of the cut, or wherever `lay` puts them; a line may carry something for it.
function pen(lines, width, color, lay = .1) {
  const on = typeof lay === 'number' ? (x, y) => [x, y, lay] : lay, strokes = lines.map(([x0, y0, x1, y1, more]) => {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = (y0 - y1) / l * width / 2, b = (x1 - x0) / l * width / 2;
    return [on(x0 - a, y0 - b, more), on(x1 - a, y1 - b, more), on(x1 + a, y1 + b, more), on(x0 + a, y0 + b, more)];
  });
  const m = quads(strokes, rising(new T.MeshBasicMaterial({ color, toneMapped: false, side: T.DoubleSide })), width * 20, true); m.userData.quiet = true; return m;
}
// Sheets cut to outlines, perhaps with holes in them: upright strips from corner to corner, each from one side to the next above it.
function sheet(outlines, material, z = 0, holes = []) {
  const m = flat(quads(outlines.flatMap((outline) => {
    const all = [outline, ...holes], corners = [...new Set(all.flat().map(([x]) => x))].sort((a, b) => a - b), high = ([x0, y0, x1, y1], x) => mix(y0, y1, (x - x0) / (x1 - x0));
    const sides = all.flatMap(edges).map((l) => (l[0] < l[2] ? l : [l[2], l[3], l[0], l[1]]));
    return corners.slice(1).flatMap((b, i) => {
      const a = corners[i], over = sides.filter(([x0, , x1]) => x0 <= a && x1 >= b).sort((p, q) => high(p, (a + b) / 2) - high(q, (a + b) / 2));
      return over.flatMap((low, j) => (j % 2 ? [] : [[[a, high(low, a), 0], [b, high(low, b), 0], [b, high(over[j + 1], b), 0], [a, high(over[j + 1], a), 0]]]));
    });
  }), material)); m.position.z = z; return m;
}
// Walls going back from outlines, seen from inside them; from outside if they are turned round.
const walls = (outlines, deep, material) => quads(outlines.flatMap(edges).map(([x0, y0, x1, y1]) => [[x0, y0, 0], [x1, y1, 0], [x1, y1, -deep], [x0, y0, -deep]]), material);
// What an outline keeps on one side of a line: where side(point) is not below 0.
const trim = (p, side) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length], u = side(a), v = side(b); return [...(u < 0 ? [] : [a]), ...(u * v < 0 ? [along(a, b, u / (u - v))] : [])]; });
const RIGHT = [[0, .72], [.05, 0], [.2, 0], [.19, .9], [.27, .8], [.3, .9], [.24, 1.34], [.08, 1.42], [.13, 1.52], [.12, 1.63], [0, 1.72]], PERSON = [...RIGHT, ...RIGHT.slice(1, -1).reverse().map(([x, y]) => [-x, y])];

function mount(d) {
  // big: the pyramid. The knife keeps only what of its `shell` is behind it, `face` is what it has laid bare, and `open` shows once it stands in the middle. heart: the larger piece.
  const rnd = random(11), [big, heart, shell, face, open] = Array.from({ length: 5 }, () => new T.Group()), add = (o, to) => { to.add(o); return o; }; d.root.add(big, heart); big.add(shell, face, open);
  const red = mat(C.red), deep = mat(C.deep), granite = mat(C.rose), yellow = mat(C.yellow), ink = rising(new T.MeshBasicMaterial({ color: INK, toneMapped: false }));
  let at = layout(d); const { court, side } = at;

  // A cut face of stones, one step for each course, and its outline: beds, joints, here and there a lighter or a darker stone. They hide nothing, so the rooms, drawn later, cover them.
  const masonry = (to, levels, left, right, [short, long], width, holes) => {
    const beds = [], joints = [], odd = [[], []], up = (end) => levels.slice(1).flatMap((h, k) => [[end(k), levels[k]], [end(k), h]]), outline = [...up(right), ...up(left).reverse()];
    levels.slice(1).forEach((hi, k) => {
      const lo = levels[k]; if (k) beds.push([Math.max(left(k), left(k - 1)), lo, Math.min(right(k), right(k - 1)), lo]);
      for (let n = left(k), next; n < right(k); n = next) {
        next = n + short + rnd() * (long - short); if (right(k) - next < short) next = right(k); else joints.push([next, lo, next, hi]);
        odd[Math.floor(rnd() * 8)]?.push([[n, lo, 0], [next, lo, 0], [next, hi, 0], [n, hi, 0]]);
      }
    });
    add(sheet([outline], mat(STONE[0]), 0, holes), to).renderOrder = -.6;
    for (const m of [...odd.map((list, i) => flat(quads(list, mat(STONE[i + 1])))), pen(beds, width, THIN, width / 6), pen(joints, width * .75, PALE, width / 6)]) { m.material.depthWrite = false; m.renderOrder = -.5; add(m, to); }
    return outline;
  };

  /* The pyramid when it was new: smooth and white, on the rock it stands on. Lines are drawn on its three faces, a along the foot and h up, and on the court round it. */
  const [sw, se, ne, nw] = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, z]) => [x * HALF, 0, z * HALF - CUT]), tip = [0, TOP, -CUT], [z0, z1] = [-side - CUT, side - CUT];
  add(bare(quads([[se, tip, tip, sw], [ne, tip, tip, se]], mat(C.white))), shell); add(bare(quads([[nw, tip, tip, ne]], mat(C.pale))), shell);
  add(bare(quads([[[-side, 0, z1], [side, 0, z1], [side, 0, z0], [-side, 0, z0]], [[side, 0, z1], [side, -ROCK, z1], [side, -ROCK, z0], [side, 0, z0]], [[-side, 0, z0], [-side, -ROCK, z0], [-side, -ROCK, z1], [-side, 0, z1]]], mat(C.card))), shell);
  const faces = [(a, h) => [a, h, wide(h) - CUT + .1], (a, h) => [wide(h) + .1, h, a - CUT], (a, h) => [-wide(h) - .1, h, a - CUT]], onFace = (a, h, one) => one(a, h), onCourt = (n, z) => [n, .08, z - CUT], rings = (list) => list.flatMap((r) => edges(box(-r, r, -r, r)));
  add(pen(faces.flatMap((one) => LEVELS.filter((_, k) => k && k % 2 === 0).map((h) => [-wide(h), h, wide(h), h, one])), .4, PALE, onFace), shell); add(pen(faces.flatMap((one) => [[-HALF, 0, 0, TOP, one], [HALF, 0, 0, TOP, one]]), .5, INK, onFace), shell);
  add(pen(rings([HALF, side]), .45, INK, onCourt), shell); add(pen(rings(d.phone ? [HALF + 6] : [HALF + 10.2, HALF + 13.4]), .3, PALE, onCourt), shell);

  /* What the knife lays bare: a stepped core of limestone under the casing, and the rock in two beds. The line between them runs where nothing is written. */
  const reach = (k) => wide(LEVELS[k + 1]) - .8, core = masonry(face, LEVELS, (k) => -reach(k), reach, [3, 6.4], .3), smooth = [[-HALF, 0], [HALF, 0], [0, TOP]], ground = box(-side, side, -ROCK, 0), bed = d.phone ? -11 : -17;
  add(sheet([smooth], mat(C.white), 0, [core]), face); add(sheet([ground], mat(C.sky)), face); add(pen([[-side, bed, side, bed]], .3, THIN, .03), face);
  add(pen(edges(core), .3, THIN, .07), face); add(pen([smooth, ground].flatMap(edges), .45, INK), face); const brow = add(pen([[-1, 0, 1, 0]], .45, INK, .12), big);   // brow: the upper edge of the cut
  const knife = new T.Plane(V(0, 0, -1)), lid = new T.Plane(V(0, -1, 0)); for (const [group, plane] of [[shell, knife], [face, lid]]) group.traverse(({ material }) => { if (material) Object.assign(material, { clippingPlanes: [plane], clipShadows: true }); });

  /* What it shows in the middle: rooms, the shafts behind them, the part shown larger, a scale, north, and somebody 1.7 m tall */
  const S = d.phone ? 60 : 48, foot = -32.6, words = [], note = (text, n, h, before = 1) => { const m = add(print(text, 1), open); m.geometry.translate(-m.geometry.parameters.width * before, 0, 0); m.position.set(n, h, .1); words.push(m); }, all = [...Object.values(ROOMS), ...GAPS], shafts = (two, width, color, z) => add(pen(two.map((l) => l.flat()), width, color, z), open);
  add(sheet(GRANITE, granite, .06), open); add(sheet(all, deep, .08), open); add(pen(all.flatMap(edges), .45, INK), open); shafts(Object.values(SHAFTS).flat(), .4, INK, .07); const lit = Object.entries(SHAFTS).map(([room, two]) => [room, shafts(two, 1.8, C.yellow, .065)]);
  add(pen([[S, foot, S + 50, foot], ...Array.from({ length: 6 }, (_, i) => [S + i * 10, foot, S + i * 10, foot + (i % 5 ? 1.6 : 3)])], .45, INK), open); note('50 m', S + 25, foot + 8, .5);
  const frame = add(pen(edges(box(...PIECE)), .45, INK), open); if (!d.phone) { note('north →', side - 2, foot + 2.4); note('a person ↑', side - 8, -5.6); add(sheet([PERSON.map(([x, y]) => [side - 11.2 + x, y])], ink, .2), open); }

  /* The heart of it, larger: a piece of masonry broken out, each room cut where it shows most */
  const low = [H0]; while (low.at(-1) < H1 - .5) low.push(low.at(-1) + .6 + rnd() * .2);
  const rag = low.map(() => rnd()), left = (k) => P0 + .3 + rag[k >> 1] * 1.5, right = (k) => Math.min(P1, -2.6 + (H1 - low[(k >> 1 << 1) + 1]) * 1.06 + rag[(k >> 1) + 9] * .9), last = low.length - 2;
  const { king, ante, door, sill, gallery } = ROOMS, hall = trim(trim(gallery, ([n]) => P1 - n), ([, h]) => h - H0), high = [king, ...GAPS], rooms = [...high, ante, door, sill, hall];
  const chunk = masonry(heart, low, left, right, [.9, 1.9], .06, rooms); add(walls([[...chunk].reverse()], 6, mat(STONE[0])), heart); add(pen(edges(chunk), .16, INK, -6), heart);
  for (const [list, back] of [[high, 3.2], [[ante, door, sill], .85], [[hall], 1.05]]) { flat(add(walls(list, back, red), heart)); add(sheet(list, deep, -back), heart); }
  add(sheet(GRANITE, granite, .012), heart); add(sheet(ROOF, mat(STONE[1]), .012), heart); add(pen([...GRANITE, ...ROOF].flatMap(edges), .06, THIN, .02), heart); add(pen([chunk, ...rooms].flatMap(edges), .1, INK, .03), heart);
  // Joints on the tops of its steps, and on its top
  const steps = low.slice(1, -1).flatMap((h, k) => (right(k) - right(k + 1) > .3 ? [[right(k + 1), -2 - rnd() * 2, right(k), -2 - rnd() * 2, h]] : [])), top = Array.from({ length: 11 }, (_, i) => { const n = left(last) + 1.4 + i * 1.6; return [n, 0, n, -6, low.at(-1)]; });
  add(pen([...steps, ...top], .06, PALE, (x, z, h) => [x, h + .02, z]), heart);
  // Inside: five courses of granite; the gallery's walls, each course a hand further in; the grooves for the stone doors; the coffin, a hand above the floor, which would hide the outline of its foot
  const inside = (back, lines) => add(pen(lines, .05, 0x9c4a37, .02 - back), heart);
  inside(3.2, [1, 2, 3, 4].map((i) => [-13.63, 43 + i * 1.168, -8.4, 43 + i * 1.168])); inside(.85, [-5.5, -5, -4.8, -4.3, -4.1, -3.6].map((n) => [n, 43, n, 45.2]));
  inside(1.05, [.55, 2.3, 3.15, 4, 4.85, 5.7, 6.55, 7.4].map((up) => { const h = 42.85 + up, long = Math.min(P1 + 1.56, (h - H0) / SLOPE); return [-1.56, h, long - 1.56, h - long * SLOPE]; }));
  const coffin = add(new T.Mesh(cut(2.28, 1.05, .98, .05), granite), heart), bowl = flat(add(new T.Mesh(new T.PlaneGeometry(1.94, .66), deep), heart)); coffin.position.set(-11.3, 43.665, -2.3); bowl.rotation.x = -Math.PI / 2; bowl.position.set(-11.3, 44.2, -2.3);

  /* The way in and whoever walks it, in both. They throw no shadow, so that a walk costs little to draw. */
  const none = { p: V(), s: 0 }, seven = (one) => Array.from({ length: 7 }, (_, i) => one(i) ?? none), light1 = (m, to) => { add(m, to); d.dress(m); m.castShadow = false; return m; };
  const trail = (to, thick, z, sunk = 0) => {
    const [rods, bends] = [new T.BoxGeometry(1, 1, .5, 1, 12), new T.CylinderGeometry(.5, .5, .5, 20).rotateX(Math.PI / 2)].map((g) => light1(many(g, yellow, seven(() => none)), to)), on = ([n, h]) => V(n, h - sunk, z);
    return (p) => { rods.set(seven((i) => p[i + 1] && between(on(p[i]), on(p[i + 1]), thick))); bends.set(seven((i) => p[i] && { p: on(p[i]), s: thick })); };
  };
  const far = trail(open, 2.1, .9), close = trail(heart, .4, -.5, .45), dot = light1(new T.Mesh(new T.CylinderGeometry(2.8, 2.8, 1, 28).rotateX(Math.PI / 2), yellow), open), figure = mat(C.white), walker = light1(bare(new T.Mesh(plate(PERSON, .05, .01), figure)), heart); add(pen(edges(PERSON), .1, INK, .1), walker);

  /* Rays that fall towards the Queen's Chamber: most stop in the stone, one gets through, and more than anyone expected come through one place */
  const [vn, vh, va, vb] = SPACE, eye = V(0, 23, .7), fall = Array.from({ length: 19 }, (_, i) => {
    const lean = -.81 + i * .09, through = i === 3 || Math.abs(lean - Math.atan2(vn, vh - eye.y)) < .33, long = wide(eye.y) / (Math.abs(Math.sin(lean)) + HALF / TOP * Math.cos(lean)) + 4;
    const from = V(Math.sin(lean), Math.cos(lean)).multiplyScalar(long).add(eye); return { from, to: from.clone().lerp(eye, through ? 1 : .25 + rnd() * .45), late: rnd() * .5, through };
  });
  const rays = flat(add(many(new T.BoxGeometry(1, 1, .5), mat(C.white), fall.map(() => none)), open)), dash = (i) => [i, i + .55].flatMap((k) => [vn + va * Math.cos(k / 13 * Math.PI), vh + vb * Math.sin(k / 13 * Math.PI)]);
  const ring = add(pen(Array.from({ length: 26 }, (_, i) => dash(i)), .8, INK, 1), open);

  /* On the page: the link between the two models, how high somebody stands, and the slider that walks them by keyboard */
  const put = (tag, className) => { const el = d.names.appendChild(document.createElement(tag)); el.className = className; return el; }, tie = put('div', 'tie'), level = put('b', 'name level'), slider = put('input', 'walk'); tie.innerHTML = '<b class="name in-two">five times\nlarger</b>';
  Object.assign(slider, { type: 'range', min: 0, step: 1, dir: 'rtl', max: Math.floor(TOUR.at(-1).end) }); slider.setAttribute('aria-label', 'Where you are inside the pyramid');

  // Where somebody is, how far it is shut and how far the rays have come; where all that is going; the step of the story; what was said last; what a mouse that only looks will leave behind; where a finger came down.
  let way = 'king', s = 0, shut = 0, light = 0, aim = { way, s, shut, light }, from = aim, beat = -1, spent = 0, playing = false, told = null, kept = null, finger = null, drawn = '', sliced = -1;
  const closed = () => shut > .01, where = (n, h, larger) => (larger && at.both ? heart : big).localToWorld(V(n, h, 0)), next = () => STORY[(beat + 1) % STORY.length];
  const labels = NAMES.map((one) => { const two = d.phone && one.inTwo, l = { ...one, tag: put('b', two ? 'name in-two' : 'name'), at: () => (closed() || !l.to || (l.found ?? light > 1) !== light > 1 || (l.instead && !labels[0].tag.classList.contains('waits')) ? null : where(...l.part, l.larger)) }; l.tag.textContent = two ? l.text.replace(' ', '\n') : l.text; return l; });

  // The cut stays at one place while the knife goes through, and so do the foot and the tip of what is left on the page: the model is always as large as the picture allows.
  function slice() {
    if (shut === sliced) return; sliced = shut; const { whole, over } = at, c = shut * (side - CUT), h = TOP * (1 - (CUT + c) / HALF), back = d.under(0, over).z, m = Math.min(whole.size, (whole.z - back) / ((TOP + ROCK) * (d.under(0, over, 1).z - back) + CUT + c));
    big.scale.setScalar(m); big.position.set(whole.x, ROCK * m, whole.z - c * m); face.position.z = open.position.z = c; open.visible = !closed();
    brow.visible = h > 0; brow.position.set(0, h, c); brow.scale.x = CUT + c; knife.constant = whole.z + .001; lid.constant = (ROCK + Math.max(0, h)) * m + .001; big.updateWorldMatrix(true, true); d.shade();
  }
  // Where the height of somebody at n, h stands, clear of the rooms and of the names' lines. In a room it keeps one place: over the gallery's roof, left of the King's Chamber, under the way to the Queen's. Over the passages it goes along.
  const beside = ([n, h]) => {
    const on = branch(way, s).way; if (on === 'pit') return [clamp(1.2 * n + 3, 15, 71), .9 * h + 6.5, '-50%, -100%']; if (on === 'queen') return [21, 17, '-50%, 0'];
    return s > SILL ? [-17, 40.7, '-100%, 0'] : s > FOOTED + .01 ? [27, 52, '-50%, -100%'] : [73 + 11 * clamp((h - 8) / 13), h + 9, '-50%, -100%'];
  };
  // Draw the way as far as somebody has walked it, the pyramid as far as it is cut, and what there is to read about it.
  function settle() {
    const now = [way, s, shut, light, told, ...Object.values(aim)].join(); if (now === drawn) return; drawn = now; slice();
    const p = [...WAYS[way].slice(0, MILES[way].findLastIndex((m) => m < s - 1e-6) + 1), spot(way, s)], here = p.at(-1), i = p.findIndex(([, h]) => h > H0 + .7), near = i > 0 && here[0] < P1 && !closed();
    far(s < .1 ? [] : p); close(near ? [along(p[i - 1], p[i], (H0 + .7 - p[i - 1][1]) / (p[i][1] - p[i - 1][1])), ...p.slice(i)] : []); dot.position.set(...here, 1.2); dot.scale.setScalar(told ? 1 : 1.5);
    const stoop = Math.max(...[door, sill].map(([[a], [b]]) => ease(1.5 + Math.min(here[0] - a, b - here[0]) * 2)));   // in the low passages before and after the antechamber
    walker.position.set(near ? here[0] : -9.2, near ? here[1] - .7 : 43, near ? -.5 - .55 * clamp((-8.4 - here[0]) / .8) : -1.05); walker.scale.y = near ? 1 - .4 * stoop : 1; figure.color.set(near ? C.yellow : C.white);
    rays.set(fall.map((f) => { const u = ease((light - f.late) / .5), c = f.through ? C.yellow : C.soft; return u ? { ...between(f.from, f.from.clone().lerp(f.to, u), f.through ? .9 : .6), c } : { ...none, c }; })); ring.visible = light > 1;

    // The yellow name and the lit shafts are those of the place he is going to, which is what is being said; the height is where he is by now. The gaps are higher up than whoever looks at them.
    const [, name, line] = place(aim.way, aim.s), gaps = name === 'Relieving chambers', title = aim.light > 1 ? 'Shape unknown' : aim.s > 0 && name;
    for (const { tag, text } of labels) tag.classList.toggle('now', !!told && text === title); for (const [room, two] of lit) two.visible = name === 'Shafts' && room === aim.way;
    const high = ([, h], up, down) => { const m = Math.round(h - .65); return gaps ? `${Math.round(GAPS[0][0][1])} to ${metres(GAPS[4][3][1])} ${up}` : `${metres(m)} ${m < 0 ? down : up}`; };
    const [n, h, hang] = gaps ? [-24, 69, '0, -100%'] : beside(here), [lx, ly] = d.spot(where(n, h)); level.hidden = closed() || s < 1 || light > 0; level.textContent = high(here, 'up', 'down'); level.style.transform = `translate(${lx}px, ${ly}px) translate(${hang})`;
    const { from, at: start } = branch(aim.way, aim.s), [x, y] = d.spot(where(...here)); slider.value = start + aim.s - from; slider.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    slider.setAttribute('aria-valuetext', `${line}. ${gaps ? 'They' : 'You'} are ${high(spot(aim.way, aim.s), 'above', 'below')} the ground`);
  }

  const say = (text) => { told = text; d.say(text?.replace(/ m\b/g, '\u00a0m')); }, finish = () => { ({ way, s, shut, light } = aim); }, rest = () => { playing = false; d.button(next().next); };
  const start = (i) => { const { next, say: words, move, rest, pause, ...to } = STORY[i]; beat = i; spent = 0; if (to.shut) s = 0; from = { way, s, shut, light }; aim = { ...from, ...to }; say(words ?? place(aim.way, aim.s)[2]); };
  // Along the passages from one place to another, never through the stone.
  const go = (a, b, u) => {
    const meet = Math.min(a.s, b.s, a.way === b.way ? Infinity : a.way === 'pit' || b.way === 'pit' ? FORKED : FOOTED), back = a.s - meet, done = (back + b.s - meet) * u;
    [way, s] = done < back ? [a.way, a.s - done] : [b.way, meet + done - back];
  };

  const hand = (cursor) => { d.stage.style.cursor = cursor; };
  /* The hand: whoever walks follows it to the nearest place on any of the ways, first in the larger piece, then in the pyramid. Nobody can point at a room that is shut. */
  const nearest = (x, y) => {
    if (aim.shut || shut) return;
    for (const [group, reach] of [[heart, 60], [big, 30]]) {
      const larger = group === heart, [ox, oy, k] = d.spot(group.position, 1), q = k * d.k * group.scale.x, hand = [(x - ox) / q, (oy - y) / q], [n, h] = hand; if (larger && !(at.both && n > P0 && n < P1)) continue;
      const [best] = TARGETS.filter((t) => !(larger && t[5])).map(([a, b, name, s0, s1, less]) => {
        const u = clamp(((n - a[0]) * (b[0] - a[0]) + (h - a[1]) * (b[1] - a[1])) / apart(a, b) ** 2), off = apart(hand, along(a, b, u)) * q; return { off, so: off + less + (name === way ? 0 : .5), way: name, s: mix(s0, s1, u) };
      }).sort((a, b) => a.so - b.so);
      // The space found in 2017 is no place to walk to: who points at it, sees it as the story has left it.
      if (!larger && (kept?.aim ?? aim).light > 1 && Math.max(0, apart(hand, [clamp(n, vn - va + vb, vn + va - vb), vh]) - vb) * q < best.so) return;
      if (best.off < reach) return best;
    }
  };
  const send = (to, text) => { aim = to; if (d.still) finish(); say(text); }, lead = ({ way, s }) => { if (aim.shut) beat = 1; if (playing || aim.shut) rest(); send({ way, s, shut: 0, light: 0 }, place(way, s)[2]); };
  // A mouse that passes over only looks: when it points at nothing any more, all is again as the story or the hand had left it.
  const back = () => { if (kept) { send(kept.aim, kept.told); kept = null; } hand(''); };
  const follow = (x, y) => { const to = nearest(x, y); kept = null; hand('grabbing'); if (to) lead(to); };
  slider.addEventListener('input', () => { const v = +slider.value, { way, from, at } = TOUR.find(({ end }) => v <= end); kept = null; lead({ way, s: from + v - at }); d.wake(); });

  return {
    labels,
    act() { kept = null; if (playing) { finish(); if (STORY[beat].pause) return rest(); } start((beat + 1) % STORY.length); if (d.still) { finish(); rest(); } else { playing = true; d.button('Skip ahead'); } },
    size() {
      at = layout(d); const { both, q, piece } = at; heart.visible = frame.visible = both; heart.scale.setScalar(piece.size); heart.position.set(piece.x, -H0 * piece.size, piece.z);
      for (const m of words) m.scale.setScalar(12.5 / q); d.root.updateMatrixWorld(true); sliced = -1; drawn = ''; settle();
      for (const l of labels) { const { part, words, alone = words, small = alone } = l, on = both ? words : d.phone ? small : alone, m = (l.larger && both ? TIMES : 1) * q * 100 / d.k; l.to = on && [(on[0] - part[0]) * m, (part[1] - on[1]) * m]; }
      if (!both) return;   // the link: from the step of the larger piece at the frame's height to the frame, its words on the open desk between the two
      const page = (...of) => d.spot(where(...of), 1), [to, y] = page(P0, 44.6), [end, base] = page(P1, H0, true), [desk] = page(-side, 0), h = H0 + (base - y) / TIMES / q, [from] = page(right(low.findIndex((bed) => bed > h) - 1), h, true);
      tie.style.width = `${to - from}px`; tie.style.transform = `translate(${from}px, ${y}px)`; tie.firstChild.style.left = `${(end + desk) / 2 - from}px`;
    },
    tick(t, dt) {
      if (playing) {
        const b = STORY[beat], u = ease((spent += dt) / b.move); if (b.s !== undefined) go(from, aim, u); shut = mix(from.shut, aim.shut, u); light = mix(from.light, aim.light, u);
        if (spent >= b.move + (b.rest ?? 0)) { finish(); if (b.pause) rest(); else start(beat + 1); }
      } else if (dt) {
        const u = 1 - Math.exp(-dt * 14); if (way !== aim.way || Math.abs(s - aim.s) > .02) go({ way, s }, aim, u); else ({ way, s } = aim);
        shut = Math.abs(shut - aim.shut) < .004 ? aim.shut : mix(shut, aim.shut, u / 3); light = aim.light;
      }
      settle(); if (!told && dt) dot.scale.setScalar(1.5 + .3 * Math.max(0, Math.sin(t * 2)));   // until somebody touches it, a slow beat at the entrance: begin here
      tie.hidden = !at.both || closed();
    },
    move(x, y) { const to = !playing && nearest(x, y); if (!to) return back(); kept ??= { aim, told }; lead(to); hand('grab'); }, leave: back,
    // A finger may only want to scroll the page: it counts once it has gone sideways, or when it is let go where it came down.
    press(x, y, e) { const on = !!nearest(x, y); finger = on && e.pointerType === 'touch' ? [x, y] : null; if (on && !finger) follow(x, y); return on; },
    drag(x, y) { if (finger && Math.abs(x - finger[0]) < 8) return; finger = null; follow(x, y); },
    drop(e) { if (finger && e.type === 'pointerup') follow(...finger); finger = null; hand('grab'); }, off() { hand(''); },
  };
}

export default { question: 'What is inside the Great Pyramid?', action: STORY[0].next, mount, width: 11.2, phone: 4, deep: 2.95, head: .2 };
