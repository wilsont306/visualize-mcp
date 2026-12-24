// Khufu's pyramid as an architect's paper model, cut from south to north and seen from the east, so north is on the right.
// Metres: n north of the middle, h above the pavement, z towards the reader from the cut, which follows the passages 7.3 m east of the middle.
import { C, T, V, clamp, ease, mat, mix, random } from '../desk.js';
import { between, cut, many, plate, print } from '../parts.js';

const HALF = 115.17, TOP = 146.6, CUT = 7.3, ROCK = 38, TIMES = 5;
const STONE = [0xf6f1e4, 0xfdfbf5, 0xe9e2d2], INK = 0x050d32, THIN = 0x1b3482, PALE = 0x7f97c9;   // limestone, a lighter and a darker one; the kit's pens on a flat sheet
const wide = (h) => HALF * (1 - h / TOP);

/* ---- The section, after Petrie's survey ---- */
const box = (n0, n1, h0, h1) => [[n0, h0], [n1, h0], [n1, h1], [n0, h1]];
const lane = (n0, h0, n1, h1, tall = 1.34) => [[n1, h1], [n0, h0], [n0, h0 + tall], [n1, h1 + tall]];   // a sloping passage, from north to south
const ROOMS = {
  down: lane(101.86, 16.97, 7.71, -30), low: box(-1.1, 7.71, -30, -28.9), blind: box(-25.8, -9.4, -30.6, -29.8),
  unfinished: [[-9.4, -30.6], [-6.6, -30.6], [-6.6, -32.6], [-4, -32.6], [-4, -30.4], [-1.1, -30.4], [-1.1, -26.8], [-9.4, -26.8]],
  up: lane(76.62, 4.4, 41.31, 21.67), level: box(2.61, 41.31, 21.67, 22.86), queen: [[-2.61, 21.19], [2.61, 21.19], [2.61, 25.88], [0, 27.42], [-2.61, 25.88]],
  gallery: [[-1.56, 43], [0, 43], [0, 42.08], [41.31, 21.67], [41.31, 30.2], [-1.56, 51.3]],
  door: box(-2.88, -1.56, 43, 44.1), ante: box(-5.84, -2.88, 43, 46.8), sill: box(-8.4, -5.84, 43, 44.1), king: box(-13.63, -8.4, 43, 48.84),
  relief1: box(-13.63, -8.4, 50.6, 51.6), relief2: box(-13.63, -8.4, 53.2, 54.1), relief3: box(-13.63, -8.4, 55.7, 56.9), relief4: box(-13.63, -8.4, 58.5, 59.6),
  relief5: [[-13.63, 61.3], [-8.4, 61.3], [-8.4, 62.4], [-11, 64.05], [-13.63, 62.4]],
};
const ACROSS = { king: 10.47, relief: 10.6, queen: 5.75, gallery: 1.6, ante: 1.65, unfinished: 14 };   // how far a room goes from east to west; the passages 1.05
const SHAFTS = [[-6.7, 43.9, 51.4, 81.2], [-15.3, 43.9, -51.9, 80.6], [4.5, 22.7, 53.8, 62.8], [-4.6, 22.7, -50.4, 60.6]];
// Granite from Aswan: the walls of the King's Chamber and the beams over it. The roof over them all is limestone.
const BEAMS = [[48.84, 50.6], [51.6, 53.2], [54.1, 55.7], [56.9, 58.5], [59.6, 61.3]].map(([a, b], i) => box(-16.1 + i % 2 * .5, -5.7 - i % 3 * .3, a, b));
const GRANITE = [box(-16, -5.9, 41.8, 43), box(-16, -13.63, 43, 48.84), box(-8.4, -5.84, 44.1, 48.84), ...BEAMS];
const ROOF = [[[-11, 64.05], [-11, 66.7], [-17, 62.9], [-16.2, 60.76]], [[-11, 66.7], [-11, 64.05], [-5.8, 60.76], [-5, 62.9]]];
const PIECE = [-20.2, 13, 40.4, 67.8];   // the part shown five times larger
const SPACE = [18, 66, 17, 5];   // the space found in 2017, about here: its middle, half its length, half its height

/* ---- The ways in, as somebody walks them. In the King's Chamber two steps more, to look up. ---- */
const DOOR = [101.86, 17.65], FORK = [76.62, 5.05], FOOT = [41.31, 22.35];
const WAYS = {
  king: [DOOR, FORK, FOOT, [.5, 42.7], [-.4, 43.7], [-9.2, 43.7], [-11, 43.7]],
  queen: [DOOR, FORK, FOOT, [2.4, 22.35], [.4, 22]],
  pit: [DOOR, FORK, [7.71, -29.35], [-1.1, -29.35], [-3.4, -29.6]],
};
const apart = ([a, b], [c, d]) => Math.hypot(c - a, d - b), along = ([a, b], [c, d], u) => [mix(a, c, u), mix(b, d, u)], metres = (x) => `${Math.round(Math.abs(x))} m`;
const MILES = Object.fromEntries(Object.entries(WAYS).map(([way, p]) => [way, p.reduce((sum, q, i) => [...sum, i ? sum[i - 1] + apart(p[i - 1], q) : 0], [])]));   // metres from the entrance to each bend
const END = Object.fromEntries(Object.entries(MILES).map(([way, m]) => [way, m.at(-1)])), [, FORKED, FOOTED, HEAD, SILL, SEAT] = MILES.king;
const TOUR = [['king', 0], ['queen', FOOTED], ['pit', FORKED]];   // each way from where it leaves the ones before, for the arrow keys
const spot = (way, s) => { const m = MILES[way], i = Math.max(1, m.findIndex((x) => x >= s - 1e-9)); return along(WAYS[way][i - 1], WAYS[way][i], clamp((s - m[i - 1]) / (m[i] - m[i - 1]))); };
const PLACES = [   // the way, how far along it a place ends, its label, what to say there
  ['king', 2, 'Entrance', `The way in: ${metres(ROOMS.down[1][1])} up, on the north side`],
  ['king', FORKED, '', 'Descending passage: 1.2 m high, so stoop'],
  ['king', FOOTED, '', `Ascending passage: ${metres(FOOTED - FORKED)}, bent double`],
  ['king', SILL, 'Grand Gallery', 'Grand Gallery: 8.6 m high, 47 m long'],
  ['king', SEAT - 1.4, '', 'Antechamber: slots, likely for stone doors'],
  ['king', SEAT + .5, 'King’s Chamber', 'King’s Chamber: an empty stone coffin'],
  ['king', Infinity, 'Relieving chambers', 'Five gaps above, perhaps to spread weight'],
  ['queen', MILES.queen[3] - 1, '', `A level passage, ${metres(MILES.queen[3] - FOOTED)} long and 1.2 m high`],
  ['queen', Infinity, 'Queen’s Chamber', 'Queen’s Chamber: no queen was buried here'],
  ['pit', MILES.pit[3], '', `Descending passage: ${metres(MILES.pit[2])}, into the rock`],
  ['pit', Infinity, 'Unfinished chamber', `Unfinished chamber: ${metres(ROOMS.low[0][1])} below ground`],
];
const place = (way, s) => { const on = s <= FORKED + .01 || (way === 'queen' && s <= FOOTED + .01) ? 'king' : way; return PLACES.find(([w, end]) => w === on && s <= end); };

/* ---- The story: the button's words, what is said (else what there is to say at the end), seconds to move and to rest, and where everything stands then ---- */
const edges = (p) => p.map(([x, y], i) => [x, y, ...p[(i + 1) % p.length]]), area = (p) => Math.abs(edges(p).reduce((sum, [x0, y0, x1, y1]) => sum + x0 * y1 - x1 * y0, 0)) / 2;
const hollow = Object.entries(ROOMS).reduce((sum, [name, p]) => sum + area(p) * (ACROSS[name.replace(/\d/, '')] ?? 1.05), 0), share = Math.ceil(1000 * hollow / (4 * HALF ** 2 * TOP / 3)) / 10;   // of the whole, in per cent
const STORY = [
  { next: 'Open it up', say: 'When new it was smooth, white and shut', move: 1.3, rest: .9, shut: 1, way: 'king', s: 0, rays: 0 },
  { next: 'Cut it in half', say: `Cut in half: rooms fill less than ${share}%`, move: 1.5, rest: .7, shut: 0 },
  { next: 'Walk in', say: PLACES[0][3], move: 1.3, rest: .4, s: FORKED },
  { next: 'Go up', move: 1.3, rest: .4, s: FOOTED },
  { next: 'Go on up', move: 1.7, rest: .4, s: HEAD },
  { next: 'Go on in', move: 1.3, s: SEAT, pause: true },
  { next: 'See the rooms below', move: 2, rest: 1.2, way: 'queen', s: END.queen, rays: 0 },
  { next: 'Go below ground', move: 2.8, way: 'pit', s: END.pit, pause: true },
  { next: 'Find what is hidden', say: 'Cosmic rays rain down; stone stops most', move: 2.6, rest: .6, way: 'queen', s: END.queen, rays: 1 },
  { next: 'See what they show', say: 'More get through: a space, found in 2017', move: 1, rays: 2, pause: true },
];

/* ---- Drawing on board ---- */
const flat = (m) => { m.userData.flat = true; return m; }, path = (points, Kind) => new Kind(points.map(([x, y]) => new T.Vector2(x, y)));
function quads(list, material) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]).flat(), 3));
  g.computeVertexNormals(); return new T.Mesh(g, material);
}
// Pen lines on a flat sheet a little in front of the cut, or wherever `lay` puts them; a line may carry its own height.
function pen(lines, width, color, lay = .1) {
  const on = typeof lay === 'number' ? (x, y) => [x, y, lay] : lay, strokes = lines.map(([x0, y0, x1, y1, h]) => {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = (y0 - y1) / l * width / 2, b = (x1 - x0) / l * width / 2;
    return [on(x0 - a, y0 - b, h), on(x1 - a, y1 - b, h), on(x1 + a, y1 + b, h), on(x0 + a, y0 + b, h)];
  });
  const m = quads(strokes, new T.MeshBasicMaterial({ color, toneMapped: false, side: T.DoubleSide })); m.userData.quiet = true; return m;
}
function sheet(outlines, material, z = 0, holes = []) {
  const shapes = outlines.map((p) => path(p, T.Shape)); shapes[0].holes = holes.map((p) => path(p, T.Path));
  const m = flat(new T.Mesh(new T.ShapeGeometry(shapes), material)); m.position.z = z; return m;
}
// Walls going back from outlines, seen from inside them; from outside if they are turned round.
const walls = (outlines, deep, material) => quads(outlines.flatMap(edges).map(([x0, y0, x1, y1]) => [[x0, y0, 0], [x1, y1, 0], [x1, y1, -deep], [x0, y0, -deep]]), material);
// The courses, thick at the foot and thinner upwards. One drawn here stands for about four real ones.
const LEVELS = Array.from({ length: 48 }, (_, k) => 136 * k / 47 * (1.36 - .36 * k / 47) + (k * 7 % 5) * .12), reach = (k) => wide(LEVELS[k + 1]) - .8;
const RIGHT = [[0, .72], [.05, 0], [.2, 0], [.19, .9], [.27, .8], [.3, .9], [.24, 1.34], [.08, 1.42], [.13, 1.52], [.12, 1.63], [0, 1.72]], PERSON = [...RIGHT, ...RIGHT.slice(1, -1).reverse().map(([x, y]) => [-x, y])];

function mount(d) {
  const rnd = random(11), [big, heart, front, open] = Array.from({ length: 4 }, () => new T.Group()), add = (o, to = big) => { to.add(o); return o; }; d.root.add(big, heart); big.add(front, open);
  const white = mat(C.white), shade = mat(C.pale), red = mat(C.red), deep = mat(C.deep), granite = mat(C.rose), yellow = mat(C.yellow), ink = new T.MeshBasicMaterial({ color: INK, toneMapped: false });
  const all = Object.values(ROOMS), court = d.phone ? 11 : 27, side = HALF + court;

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

  /* The pyramid: a stepped core under a smooth white casing. The half towards the reader comes off. */
  const tip = TOP * (1 - CUT / HALF), smooth = [[-HALF, 0], [HALF, 0], [CUT, tip], [-CUT, tip]], core = masonry(big, LEVELS, (k) => -reach(k), reach, [3, 6.4], .3), [w, e] = [-HALF - CUT, HALF - CUT];
  add(sheet([smooth], white, 0, [core])); add(sheet(GRANITE, granite, .06)); add(sheet(all, deep, .08));
  const apex = [0, TOP, -CUT], tn = [CUT, tip, 0], ts = [-CUT, tip, 0], n0 = [HALF, 0, 0], s0 = [-HALF, 0, 0], nw = [HALF, 0, w], sw = [-HALF, 0, w], ne = [HALF, 0, e], se = [-HALF, 0, e];
  add(quads([[nw, sw, apex, apex], [sw, s0, ts, apex], [ts, tn, apex, apex]], white)); add(quads([[n0, nw, apex, tn]], shade));
  add(quads([[se, ne, tn, ts], [s0, se, ts, ts]], white), front); add(quads([[ne, n0, tn, tn]], shade), front);
  const rows = LEVELS.filter((_, k) => k && k % 2 === 0), onEast = (n, h) => [n, h, wide(h) - CUT + .1], onCourt = (x, z) => [x, .08, z]; add(pen(rows.map((h) => [-wide(h), h, wide(h), h]), .3, PALE, onEast), front);
  for (const x of [1, -1]) {
    const lay = (z, h) => [x * (wide(h) + .1), h, z - CUT]; add(pen(rows.map((h) => [-wide(h), h, CUT, h]), .5, PALE, lay)); add(pen(rows.map((h) => [CUT, h, wide(h), h]), .5, PALE, lay), front);
    add(pen([[0, TOP, x * CUT, tip]], .5, INK, onEast)); add(pen([[x * CUT, tip, x * HALF, 0]], .5, INK, onEast), front);
  }

  /* The rock it stands on, in three boards, with the plan of the court drawn on top. The desk hides what is under it. */
  const ground = box(-side, side, -ROCK, 0), slab = (z0, z1) => quads([
    [[-side, 0, z1], [side, 0, z1], [side, 0, z0], [-side, 0, z0]], [[-side, -ROCK, z1], [side, -ROCK, z1], [side, 0, z1], [-side, 0, z1]],
    [[side, 0, z1], [side, -ROCK, z1], [side, -ROCK, z0], [side, 0, z0]], [[-side, 0, z0], [-side, -ROCK, z0], [-side, -ROCK, z1], [-side, 0, z1]],
  ], mat(C.card));
  add(slab(w - court, -.1)); add(slab(0, e + court), front); add(sheet([ground], mat(C.sky)));
  for (const [off, width, color] of [[0, .45, INK], [d.phone ? 6 : 10.2, .3, PALE], ...(d.phone ? [] : [[13.4, .3, PALE]]), [court, .45, INK]]) {
    const a = HALF + off; for (const [to, z] of [[big, w - off], [front, e + off]]) add(pen([[-a, 0, -a, z], [a, 0, a, z], [-a, z, a, z]], width, color, onCourt), to);
  }
  const desk = add(new T.Mesh(new T.PlaneGeometry(60, 12), new T.MeshBasicMaterial({ colorWrite: false })), d.root); desk.rotation.x = -Math.PI / 2; desk.position.set(0, -.012, 6); desk.renderOrder = -1; desk.userData.quiet = true;

  /* What is drawn on the cut: outlines, shafts, the part shown larger, a scale, north, and somebody 1.7 m tall */
  const S = 18, foot = -32.6, words = [], note = (text, n, h, end) => { const m = add(print(text, 1), open); if (end) m.geometry.translate(-m.geometry.parameters.width, 0, 0); m.position.set(n, h, .1); words.push(m); };
  add(pen([-ROCK / 3, -ROCK / 1.5].map((h) => [-side, h, side, h]), .3, THIN, .03), open); add(pen(edges(core), .3, THIN, .07), open); add(pen([smooth, ground, ...all].flatMap(edges), .45, INK), open);
  add(pen([[S, foot, S + 50, foot], ...Array.from({ length: 6 }, (_, i) => [S + i * 10, foot, S + i * 10, foot + (i % 5 ? 1.6 : 3)])], .45, INK), open); note('50 m', S + 52, foot + 2.4);
  const seam = add(pen(edges(smooth), .4, INK), front), frame = add(pen(edges(box(...PIECE)), .45, INK), open);
  if (!d.phone) { add(pen(SHAFTS, .3, INK), open); note('north →', side - 2, foot + 2.4, true); note('a person ↑', side - 8, -6.6, true); add(sheet([PERSON.map(([x, y]) => [side - 11.2 + x, y])], ink, .2), open); }

  /* The heart of it, five times larger: a piece of masonry broken out, each room cut where it shows most */
  const [p0, p1, h0, h1] = PIECE, low = [h0]; while (low.at(-1) < h1 - .5) low.push(low.at(-1) + .6 + rnd() * .2);
  const rag = low.map(() => rnd()), left = (k) => p0 + .3 + rag[k >> 1] * 1.5, right = (k) => Math.min(p1, -2.6 + (h1 - low[(k >> 1 << 1) + 1]) * 1.06 + rag[(k >> 1) + 9] * .9), last = low.length - 2;
  const { king, ante, door, sill } = ROOMS, hall = [[-1.56, 43], [0, 43], [0, 42.08], [3.4, h0], [p1, h0], [p1, 44.14], [-1.56, 51.3]], high = [king, ...[1, 2, 3, 4, 5].map((i) => ROOMS[`relief${i}`])], rooms = [...high, ante, door, sill, hall];
  const chunk = masonry(heart, low, left, right, [.9, 1.9], .06, rooms); add(walls([[...chunk].reverse()], 6, mat(STONE[0])), heart);
  for (const [list, back] of [[high, 3.2], [[ante, door, sill], .85], [[hall], 1.05]]) { flat(add(walls(list, back, red), heart)); add(sheet(list, deep, -back), heart); }
  add(sheet(GRANITE, granite, .012), heart); add(sheet(ROOF, mat(STONE[1]), .012), heart); add(pen([...GRANITE, ...ROOF].flatMap(edges), .06, THIN, .02), heart); add(pen([chunk, ...rooms].flatMap(edges), .1, INK, .03), heart);
  // Joints on the tops of its steps, and on its top
  const steps = low.slice(1, -1).flatMap((h, k) => (right(k) - right(k + 1) > .3 ? [[right(k + 1), -2 - rnd() * 2, right(k), -2 - rnd() * 2, h]] : [])), top = Array.from({ length: 11 }, (_, i) => { const n = left(last) + 1.4 + i * 1.6; return [n, 0, n, -6, low.at(-1)]; });
  add(pen([...steps, ...top], .06, PALE, (x, z, h) => [x, h + .02, z]), heart);
  // Inside: five courses of granite; the gallery's walls, each course a hand further in; the grooves for the stone doors; the coffin
  const inside = (back, lines) => add(pen(lines, .05, 0x9c4a37, .02 - back), heart);
  inside(3.2, [1, 2, 3, 4].map((i) => [-13.63, 43 + i * 1.168, -8.4, 43 + i * 1.168])); inside(1.05, [.55, 2.3, 3.15, 4, 4.85, 5.7, 6.55, 7.4].map((up) => [-1.56, 42.85 + up, p1, 42.85 + up - (p1 + 1.56) * .494]));
  inside(.85, [-5.5, -5, -4.8, -4.3, -4.1, -3.6].map((n) => [n, 43, n, 45.2]));
  const coffin = add(new T.Mesh(cut(2.28, 1.05, .98, .05), granite), heart), bowl = flat(add(new T.Mesh(new T.PlaneGeometry(1.94, .66), deep), heart)); coffin.position.set(-11.3, 43.525, -2.3); bowl.rotation.x = -Math.PI / 2; bowl.position.set(-11.3, 44.06, -2.3);

  /* The way in and whoever walks it, in both */
  const none = { p: V(), s: 0 }, seven = (one) => Array.from({ length: 7 }, (_, i) => one(i) ?? none), strip = (geometry, to) => add(many(geometry, yellow, seven(() => none)), to);
  const trail = (to, thick, z) => {
    const rods = strip(new T.BoxGeometry(1, 1, .5), to), bends = strip(new T.CylinderGeometry(.5, .5, .5, 20).rotateX(Math.PI / 2), to), at = ([n, h]) => V(n, h, z);
    return (p) => { rods.set(seven((i) => p[i + 1] && between(at(p[i]), at(p[i + 1]), thick))); bends.set(seven((i) => p[i] && { p: at(p[i]), s: thick })); };
  };
  const far = trail(big, 2.1, .9), close = trail(heart, .5, .3), dot = add(new T.Mesh(new T.CylinderGeometry(2.8, 2.8, 1, 28).rotateX(Math.PI / 2), yellow)), figure = mat(C.white), walker = add(new T.Mesh(plate(PERSON, .18, .02), figure), heart);

  /* Rays that fall towards the Queen's Chamber: most stop in the stone, one gets through, and more than anyone expected come through one place */
  const [vn, vh, va, vb] = SPACE, eye = V(0, 23, .7), fall = Array.from({ length: 19 }, (_, i) => {
    const lean = -.81 + i * .09, through = i === 3 || Math.abs(lean - Math.atan2(vn, vh - eye.y)) < .33, long = wide(eye.y) / (Math.abs(Math.sin(lean)) + HALF / TOP * Math.cos(lean)) + 4;
    const from = V(Math.sin(lean), Math.cos(lean)).multiplyScalar(long).add(eye); return { from, to: from.clone().lerp(eye, through ? 1 : .25 + rnd() * .45), late: rnd() * .5, through };
  });
  const rays = flat(add(many(new T.BoxGeometry(1, 1, .5), mat(C.white), fall.map(() => none)))), dash = (i) => [i, i + .55].flatMap((k) => [vn + va * Math.cos(k / 13 * Math.PI), vh + vb * Math.sin(k / 13 * Math.PI)]);
  const ring = add(pen(Array.from({ length: 26 }, (_, i) => dash(i)), .8, INK, 1), open);

  /* On the page: the link between the two models, how high somebody stands, and the slider that walks them by keyboard */
  const put = (tag, className) => { const el = d.names.appendChild(document.createElement(tag)); el.className = className; return el; }, tie = put('div', 'tie'), level = put('b', 'name level'), slider = put('input', 'walk'); tie.innerHTML = '<b class="name">five times larger</b>';
  Object.assign(slider, { type: 'range', min: 0, step: 1, dir: 'rtl', max: Math.floor(TOUR.reduce((sum, [name, from]) => sum + END[name] - from, 0)) }); slider.setAttribute('aria-label', 'Where you are inside the pyramid');

  // Where somebody is, how far it is shut and how far the rays have come; where all that is going; the step of the story; what was said last.
  let way = 'king', s = 0, shut = 0, light = 0, aim = { way, s, shut, light }, from = aim, beat = -1, spent = 0, playing = false, told = '', drawn = '', poses;
  const where = (n, h, larger) => (larger && heart.visible ? heart : big).localToWorld(V(n, h, 0)), next = () => STORY[(beat + 1) % STORY.length];
  d.root.userData.where = (l) => (shut > .02 || !l.shown || (l.found ?? light > 1) !== light > 1 ? null : where(...l.part, l.larger));

  // Draw the way as far as somebody has walked it, the pyramid as far as it is shut, and what there is to read about it.
  function settle() {
    const now = [way, s, shut, light, told].join(); if (now === drawn) return; drawn = now;
    const p = [...WAYS[way].slice(0, MILES[way].findLastIndex((m) => m < s - 1e-6) + 1), spot(way, s)], here = p.at(-1), closed = shut > .02, i = p.findIndex(([, h]) => h > h0 + .7), near = way === 'king' && i > 0 && here[0] < p1;
    far(closed || s < .1 ? [] : p); close(near ? [along(p[i - 1], p[i], (h0 + .7 - p[i - 1][1]) / (p[i][1] - p[i - 1][1])), ...p.slice(i)] : []);
    dot.position.set(...here, 1.2); dot.scale.setScalar(1); dot.visible = !closed;
    walker.position.set(near ? here[0] : -9.2, near ? here[1] - .7 : 43, near ? .45 - 1.5 * clamp((-8.4 - here[0]) / .8) : -1.05); figure.color.set(near ? C.yellow : C.white);
    rays.set(fall.map((f) => { const u = ease((light - f.late) / .5), c = f.through ? C.yellow : C.soft; return u ? { ...between(f.from, f.from.clone().lerp(f.to, u), f.through ? .7 : .45), c } : { ...none, c }; })); ring.visible = light > 1;

    const [out, whole] = poses, size = mix(out.size, whole.size, shut); big.scale.setScalar(size); big.position.set(mix(out.x, whole.x, shut), size * mix(ROCK, 2, shut), mix(out.z, whole.z, shut));
    front.position.z = (1 - shut) * 265; front.visible = shut > 0; open.visible = seam.visible = shut < .98; big.updateWorldMatrix(true, true); d.shade();

    const room = place(way, s), up = Math.round(here[1] - .65), title = light > 1 ? 'Shape unknown' : s > 0 && room[2]; tie.style.visibility = closed ? 'hidden' : '';
    for (const tag of d.names.querySelectorAll(':scope > .name:not(.level)')) tag.classList.toggle('now', !!told && tag.textContent === title);
    const [dn, dh, hang] = way === 'king' && s > SEAT - 1.4 ? [-9, 0, '-100%, -50%'] : way === 'queen' && s > FOOTED ? [0, -5, '-50%, 0'] : [0, 9, '-50%, -100%'], [lx, ly] = d.spot(where(here[0] + dn, here[1] + dh));
    level.hidden = closed || s < 1 || light > 0; level.textContent = `${metres(up)} ${up < 0 ? 'down' : 'up'}`; level.style.transform = `translate(${lx}px, ${ly}px) translate(${hang})`;
    let v = aim.s; for (const [name, start] of TOUR) { if (name === aim.way) { v -= start; break; } v += END[name] - start; }
    const [x, y] = d.spot(where(...here)); slider.value = v; slider.setAttribute('aria-valuetext', `${room[3]}. ${metres(up)} ${up < 0 ? 'below' : 'above'} the ground`); slider.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  }

  const say = (text) => { told = text; d.say(text.replace(/ m\b/g, '\u00a0m')); }, finish = () => { ({ way, s, shut, light } = aim); }, rest = () => { playing = false; d.button(next().next); };
  const start = (i) => {
    beat = i; spent = 0; const b = STORY[i]; if (b.shut) s = 0;
    from = { way, s, shut, light }; aim = { way: b.way ?? way, s: b.s ?? s, shut: b.shut ?? shut, light: b.rays ?? light }; say(b.say ?? place(aim.way, aim.s)[3]);
  };
  // Along the passages from one place to another, never through the stone.
  const go = (a, b, u) => {
    const meet = Math.min(a.s, b.s, a.way === b.way ? Infinity : a.way === 'pit' || b.way === 'pit' ? FORKED : FOOTED), back = a.s - meet, done = (back + b.s - meet) * u;
    [way, s] = done < back ? [a.way, a.s - done] : [b.way, meet + done - back];
  };

  /* The hand: whoever walks follows it to the nearest place on any of the ways, first in the larger piece, then in the pyramid */
  const nearest = (x, y) => {
    for (const [group, names, near] of [[heart, ['king'], 60], [big, ['king', 'queen', 'pit'], 30]]) {
      const [ox, oy, k] = d.spot(group.position), q = k * d.k * group.scale.x, at = [(x - ox) / q, (oy - y) / q], [n, h] = at; let best = null;
      if (!group.visible || (group === heart && (n > p1 || n < p0))) continue;
      if (group === heart && n < -5 && n > -17 && h > 49.5 && h < 67) return { way: 'king', s: END.king };   // the five gaps: from the room below, looking up
      for (const name of names) WAYS[name].slice(1, 6).forEach((b, i) => {
        const a = WAYS[name][i], u = clamp(((n - a[0]) * (b[0] - a[0]) + (h - a[1]) * (b[1] - a[1])) / apart(a, b) ** 2), off = apart(at, along(a, b, u)) * q + (name === way ? 0 : .5);
        if (off < near * Math.max(1, d.k / 100) && off < (best?.off ?? Infinity)) best = { off, way: name, s: mix(MILES[name][i], MILES[name][i + 1], u) };
      });
      if (best) return best;
    }
  };
  const lead = (to) => { if (playing) rest(); aim = { way: to.way, s: to.s, shut: 0, light: 0 }; if (d.still) finish(); say(place(to.way, to.s)[3]); };
  const follow = (x, y) => { const to = nearest(x, y); if (to) lead(to); return !!to; }, hand = (cursor) => { d.stage.style.cursor = cursor; };
  slider.addEventListener('input', () => { let v = +slider.value; for (const [name, start] of TOUR) { const long = END[name] - start; if (v <= long || name === 'pit') { lead({ way: name, s: start + v }); break; } v -= long; } d.wake(); });

  return {
    act() { if (playing) { finish(); if (STORY[beat].pause) return rest(); } start((beat + 1) % STORY.length); if (d.still) { finish(); rest(); } else { playing = true; d.button('Skip ahead'); } },
    // The larger piece stands beside the pyramid on a wide page and behind it on a tall one. On a phone, or where both would be too small to read, the pyramid stands alone.
    size() {
      // In pixels: q for a metre, and room for the words at both sides
      const { W, k } = d, high = d.H - d.F - 12, tall = TOP + ROCK, [pw, ph] = [(p1 - p0) * TIMES, (h1 - h0) * TIMES];
      const beside = Math.min((high - 4) / tall, (W - 383) / (2 * side + pw)), behind = Math.min((high - 60) / (tall + ph), (W - 112) / 2 / side), both = !d.phone && Math.max(beside, behind) > 1.15, stacked = both && behind > beside;
      const q = both ? Math.max(beside, behind) : Math.min((high - 4) / tall, W * .85 / HALF / 2), free = W - 218 - (2 * side + pw) * q, edge = stacked ? 20 : (free - Math.min(160, free * .76)) / 2, x = both ? W / 2 - edge - 72 - side * q : 0;
      const lean = (y) => 1 + y / k / 12.5, z = (y) => 23 - 23 / lean(y);   // y pixels below the fold: how much larger things look there, and where on the desk that is
      // Open, it fills the height; shut, it moves back until the whole of it is in sight.
      const top = (stacked ? high - tall * q : 0) / k + .1, near = z(high - 7), deep = HALF + court, size = q / k / lean(high), m = Math.min(size, (12.5 * near - top * (23 - near)) / (23 * TOP + (12.5 + top) * deep)), back = near - (deep - CUT) * m;
      poses = [{ size, x: x / k / lean(high), z: z(high) }, { size: m, x: x / k * (23 - back) / 23, z: back }];
      const y = stacked ? 35 + ph * q : high - 10, v = TIMES * q / k / lean(y); heart.visible = frame.visible = both; tie.hidden = !both;
      heart.scale.setScalar(v); heart.position.set((edge + 146 - W / 2) / k / lean(y) - p0 * v, -h0 * v, z(y)); for (const m of words) m.scale.setScalar(clamp(7.6 * q, 12.5, 16) / q); d.root.updateMatrixWorld(true); drawn = ''; settle();
      for (const l of labels) {
        const [n, h] = (!both && l.small) || l.words, m = (l.larger && both ? TIMES : 1) * q * 100 / k; l.shown = (both || !!l.small) && !(l.under && q < .95);
        l.to = [(n - l.part[0]) * m, (l.part[1] - (l.under ? Math.min(h, -l.under / q) : h)) * m];
      }
      if (!both) return; const b = d.spot(where(p0, 44.6)), a = stacked ? d.spot(where(-6, h0, true)) : [d.spot(where(p1, 44, true))[0], b[1]], turn = Math.atan2(b[1] - a[1], b[0] - a[0]), long = apart(a, b);
      tie.style.width = `${long}px`; tie.style.transform = `translate(${a[0]}px, ${a[1]}px) rotate(${turn}rad)`;
      const gap = stacked ? (d.spot(big.localToWorld(V(0, 0, w - court)))[1] - a[1]) / Math.sin(turn) : d.spot(where(-side, 0))[0] - a[0];   // its words stand in the middle of the open desk between the two
      Object.assign(tie.firstChild.style, { left: `${gap / 2}px`, transform: `translate(-50%, -50%) rotate(${-turn}rad)` });
    },
    tick(t, dt) {
      if (playing) {
        const b = STORY[beat], u = ease((spent += dt) / b.move); if (b.s !== undefined) go(from, aim, u); shut = mix(from.shut, aim.shut, u); light = mix(from.light, aim.light, u);
        if (spent >= b.move + (b.rest ?? 0)) { finish(); if (b.pause) rest(); else start(beat + 1); }
      } else if (dt) {
        const u = 1 - Math.exp(-dt * 14); if (way !== aim.way || Math.abs(s - aim.s) > .02) go({ way, s }, aim, u); else ({ way, s } = aim);
        shut = Math.abs(shut - aim.shut) < .004 ? aim.shut : mix(shut, aim.shut, u / 3); light = aim.light;
      }
      settle(); if (!told && dt) dot.scale.setScalar(1 + .2 * Math.max(0, Math.sin(t * 2)));   // until somebody touches it, a slow beat at the entrance: begin here
    },
    move(x, y) { hand(!playing && follow(x, y) ? 'grab' : ''); }, press(x, y) { const on = follow(x, y); if (on) hand('grabbing'); return on; }, drag: follow, drop() { hand('grab'); }, leave() { hand(''); }, off() { hand(''); },
  };
}

// The part a label belongs to and where its words stand, in metres of the cut: `small` where the pyramid stands alone, `under` pixels below the ground at least, `larger` in the larger piece, `found` only once the space is found, or only until then.
const label = (text, part, words, more) => { const l = { text, part, words, ...more, at: (d) => d.root.userData.where(l) }; return l; };
const labels = [
  label('King’s Chamber', [-13.63, 45.4], [-21.4, 45.4], { small: [-62, 108], larger: true }), label('Relieving chambers', [-13.63, 56.3], [-21.4, 56.3], { larger: true }),
  label('Grand Gallery', [36, 27.6], [92, 128], { small: [58, 112], found: false }), label('Shape unknown', [35, 66], [92, 128], { small: [58, 112], found: true }), label('Entrance', [101.9, 17.6], [147, 31]),
  label('Queen’s Chamber', [-2.6, 22.6], [-31, -6.4], { under: 12 }), label('Unfinished chamber', [-9.4, -28.6], [-31, -19], { small: [-31, -19], under: 36 }),
];
export default { question: 'What is inside the Great Pyramid?', action: STORY[0].next, mount, labels, width: 11.2, phone: 4, deep: 2.95, head: .2 };
