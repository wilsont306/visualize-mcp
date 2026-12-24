// Khufu's pyramid as an architect's paper model, cut from south to north and seen from the east, so north is on the right.
// Metres: n north of the middle, h above the pavement, z towards the reader from the cut, which runs along the passages 7.3 m east of the middle.
import { C, T, V, clamp, ease, mat, mix, random } from '../desk.js';
import { between, cut, many, plate, print } from '../parts.js';

const HALF = 115.17, TOP = 146.6, CUT = 7.3, ROCK = 38, LAND = [-141, 143], BACK = -178, STEPS = 48, TIMES = 5, OUT = 330;
const INK = 0x050d32, THIN = 0x1b3482, PALE = 0x7f97c9;
const wide = (h) => HALF * (1 - h / TOP);

/* ---- The section, after Petrie's survey ---- */
const box = (n0, n1, h0, h1) => [[n0, h0], [n1, h0], [n1, h1], [n0, h1]];
const lane = (n0, h0, n1, h1, tall = 1.34) => [[n1, h1], [n0, h0], [n0, h0 + tall], [n1, h1 + tall]];   // from north to south, so n1 < n0
const ROOMS = {
  down: lane(101.86, 16.97, 7.71, -30), low: box(-1.1, 7.71, -30, -28.9), unfinished: [[-9.4, -30.6], [-6.6, -30.6], [-6.6, -32.6], [-4, -32.6], [-4, -30.4], [-1.1, -30.4], [-1.1, -26.8], [-9.4, -26.8]], blind: box(-25.8, -9.4, -30.6, -29.8),
  up: lane(76.62, 4.4, 41.31, 21.67), level: box(2.61, 41.31, 21.67, 22.86), queen: [[-2.61, 21.19], [2.61, 21.19], [2.61, 25.88], [0, 27.42], [-2.61, 25.88]],
  gallery: [[-1.56, 43], [0, 43], [0, 42.08], [41.31, 21.67], [41.31, 30.2], [-1.56, 51.3]],
  door: box(-2.88, -1.56, 43, 44.1), ante: box(-5.84, -2.88, 43, 46.8), sill: box(-8.4, -5.84, 43, 44.1), king: box(-13.63, -8.4, 43, 48.84),
  relief1: box(-13.63, -8.4, 50.6, 51.6), relief2: box(-13.63, -8.4, 53.2, 54.1), relief3: box(-13.63, -8.4, 55.7, 56.9), relief4: box(-13.63, -8.4, 58.5, 59.6), relief5: [[-13.63, 61.3], [-8.4, 61.3], [-8.4, 62.4], [-11, 64.05], [-13.63, 62.4]],
};
const SHAFTS = [[-6.7, 43.9, 51.4, 81.2], [-15.3, 43.9, -51.9, 80.6], [4.5, 22.7, 53.8, 62.8], [-4.6, 22.7, -50.4, 60.6]];
// Red granite from Aswan: the walls of the King's Chamber, and the beams over it and between the relieving chambers. The roof over them is limestone.
const GRANITE = [box(-16, -5.9, 41.8, 43), box(-16, -13.63, 43, 48.84), box(-8.4, -5.84, 44.1, 48.84), ...[[48.84, 50.6], [51.6, 53.2], [54.1, 55.7], [56.9, 58.5], [59.6, 61.3]].map(([a, b], i) => box(-16.1 + i % 2 * .5, -5.7 - i % 3 * .3, a, b))];
const ROOF = [[[-11, 64.05], [-11, 66.7], [-17, 62.9], [-16.2, 60.76]], [[-11, 66.7], [-11, 64.05], [-5.8, 60.76], [-5, 62.9]]];

/* ---- The ways in, as somebody walks them, and what there is to say on the way ---- */
const FORK = [76.62, 5.05], FOOT = [41.31, 22.35], WAYS = {
  king: [[101.86, 17.65], FORK, FOOT, [.5, 42.7], [-.4, 43.7], [-9.2, 43.7]], queen: [[101.86, 17.65], FORK, FOOT, [2.4, 22.35], [.4, 22]], pit: [[101.86, 17.65], FORK, [7.71, -29.35], [-1.1, -29.35], [-3.4, -29.6]],
};
const apart = ([a, b], [c, d]) => Math.hypot(c - a, d - b);
const miles = Object.fromEntries(Object.entries(WAYS).map(([way, p]) => [way, p.reduce((out, q, i) => [...out, i ? out[i - 1] + apart(p[i - 1], q) : 0], [])]));   // metres from the entrance to each bend
const FORKED = miles.king[1], FOOTED = miles.king[2], shared = (a, b) => (a === b ? Infinity : a === 'pit' || b === 'pit' ? FORKED : FOOTED);
const spot = (way, s) => { const m = miles[way], i = Math.max(1, m.findIndex((x) => x >= s - 1e-9)), [a, b] = [WAYS[way][i - 1], WAYS[way][i]], u = clamp((s - m[i - 1]) / (m[i] - m[i - 1])); return [mix(a[0], b[0], u), mix(a[1], b[1], u)]; };
const metres = (x) => `${Math.round(x)} m`, tall = ([[, lo], , , [, hi]]) => hi - lo;
const PLACES = [   // the way, how far along it this place ends, its label, what to say
  ['king', 2, 'Entrance', `Entrance: ${metres(ROOMS.down[1][1])} up, on the north side`], ['king', FORKED, '', 'Descending passage: 1.2 m high, so stoop'], ['king', FOOTED, '', 'Ascending passage: 39 m, too low to stand'],
  ['king', miles.king[4], 'Grand Gallery', 'Grand Gallery: 8.6 m high, 47 m long'], ['king', miles.king[5] - 1.4, '', 'Antechamber: stone doors slid down here'], ['king', Infinity, 'King’s Chamber', 'King’s Chamber: an empty stone coffin'],
  ['queen', miles.queen[3] - 1, '', 'A level passage, 39 m long and 1.2 m high'], ['queen', Infinity, 'Queen’s Chamber', 'Queen’s Chamber: no queen was buried here'],
  ['pit', miles.pit[3], '', 'Descending passage: 105 m, into the rock'], ['pit', Infinity, 'Unfinished chamber', `Unfinished chamber: ${metres(-ROOMS.low[0][1])} below ground`],
];
const place = (way, s) => { const on = s <= FORKED + .01 || (way === 'queen' && s <= FOOTED + .01) ? 'king' : way; return PLACES.find(([w, end]) => w === on && s <= end); };

/* ---- The story: what the button does next, what is said, how long it takes, and where everything is at the end ---- */
const STORY = [
  { next: 'Open it up', say: 'When new it was smooth, white and shut', time: 1.9, shut: 1, way: 'king', s: 0 }, { next: 'Cut it in half', say: 'Cut in half: over 99.9% of it is stone', time: 2, shut: 0 },
  { next: 'Walk in', say: 'The way in: 17 m up, on the north side', time: 1.8, s: FORKED }, { next: 'Go up', say: 'Then up, bent double, for 39 m', time: 1.7, s: FOOTED }, { next: 'Go on up', say: 'Grand Gallery: 8.6 m high, 47 m long', time: 2.2, s: miles.king[3] }, { next: 'Go on in', say: 'King’s Chamber: an empty stone coffin', time: 1.9, s: miles.king[5] },
  { next: 'See the rooms below', part: true, say: 'Queen’s Chamber: no queen was buried here', time: 3, way: 'queen', s: miles.queen.at(-1) }, { next: 'Go below ground', say: 'Unfinished chamber: 30 m below ground', time: 3.4, way: 'pit', s: miles.pit.at(-1) },
];

/* ---- Drawing on board ---- */
const within = (p, x, y) => { let odd = false; p.forEach(([x0, y0], i) => { const [x1, y1] = p[(i + 1) % p.length]; if ((y0 > y) !== (y1 > y) && x < x0 + (y - y0) / (y1 - y0) * (x1 - x0)) odd = !odd; }); return odd; };
// A line broken where it meets these outlines: the pieces outside all of them, or the pieces in one of them.
function broken([x0, y0, x1, y1], outlines, keep) {
  const t = [0, 1], dx = x1 - x0, dy = y1 - y0, at = (u) => [x0 + dx * u, y0 + dy * u];
  for (const p of outlines) p.forEach(([a, b], i) => { const [c, d] = p[(i + 1) % p.length], q = dx * (d - b) - dy * (c - a); if (!q) return; const u = ((a - x0) * (d - b) - (b - y0) * (c - a)) / q, v = ((a - x0) * dy - (b - y0) * dx) / q; if (u > 0 && u < 1 && v >= 0 && v <= 1) t.push(u); });
  t.sort((a, b) => a - b); return t.slice(1).flatMap((u, i) => (u - t[i] > 1e-4 && outlines.some((p) => within(p, ...at((t[i] + u) / 2))) === keep ? [[...at(t[i]), ...at(u)]] : []));
}
const clear = (line, outlines) => broken(line, outlines, false), among = (line, outlines) => broken(line, outlines, true);
// What is left of an outline above (or, with side -1, below) a height.
const slice = (p, h, side = 1) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length], u = (h - a[1]) / (b[1] - a[1]); return [...((a[1] - h) * side >= 0 ? [a] : []), ...((a[1] - h) * (b[1] - h) < 0 ? [[a[0] + (b[0] - a[0]) * u, h]] : [])]; });
const round = (p) => p.map(([x, y], i) => [x, y, ...p[(i + 1) % p.length]]);
const quads = (list, material) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]).flat(), 3)); g.computeVertexNormals(); return new T.Mesh(g, material); };
// Pen lines on a flat sheet; `lay` puts the sheet somewhere else.
function pen(lines, width, color, z = .05, lay = (x, y) => [x, y, z]) {
  const m = quads(lines.map(([x0, y0, x1, y1]) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = -(y1 - y0) / l * width / 2, b = (x1 - x0) / l * width / 2; return [lay(x0 - a, y0 - b), lay(x1 - a, y1 - b), lay(x1 + a, y1 + b), lay(x0 + a, y0 + b)]; }), new T.MeshBasicMaterial({ color, toneMapped: false, side: T.DoubleSide }));
  m.userData.quiet = true; return m;
}
const dashes = ([x0, y0, x1, y1], on, off) => { const l = Math.hypot(x1 - x0, y1 - y0), at = (s) => [mix(x0, x1, s / l), mix(y0, y1, s / l)]; return Array.from({ length: Math.ceil(l / (on + off)) }, (_, i) => [...at(i * (on + off)), ...at(Math.min(l, i * (on + off) + on))]); };
function sheet(points, holes, material, z = 0) { const path = (list, Kind) => { const s = new Kind(); list.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }, s = path(points, T.Shape); s.holes = holes.map((h) => path(h, T.Path)); const m = new T.Mesh(new T.ShapeGeometry(s), material); m.position.z = z; m.userData.flat = true; return m; }
// Walls going back from an outline: seen from inside it, or from outside if it is turned round.
const walls = (points, deep, material) => quads(round(points).map(([x0, y0, x1, y1]) => [[x0, y0, 0], [x1, y1, 0], [x1, y1, -deep], [x0, y0, -deep]]), material);
function well(points, deep, wall, back) { const o = new T.Group(), sides = walls(points, deep, wall); sides.userData.flat = true; o.add(sides, sheet(points, [], back, -deep)); return o; }
// An outline that goes up in steps, one for each course.
const stepped = (levels, left, right) => { const side = (n) => levels.slice(1).flatMap((h, i) => [[n(i), levels[i]], [n(i), h]]); return [...side(right), ...side(left).reverse()]; };

/* ---- The courses: thick at the foot, thinner upwards; one drawn step stands for about four real ones ---- */
const LEVELS = (() => { const raw = Array.from({ length: STEPS }, (_, i) => 1.75 + 2.1 * Math.exp(-i / 9) + ((i * 7) % 5) * .09), sum = raw.reduce((a, b) => a + b), out = [0]; for (const r of raw) out.push(out.at(-1) + r / sum * (TOP - 6.4)); return out; })().filter((h) => wide(h) - .8 > CUT);
const reach = (k) => wide(LEVELS[k + 1]) - .8;
const PIECE = [-20.2, 13, 40.4, 67.8];   // the part shown five times larger: n from, to, h from, to
const PERSON = [[-.2, 0], [-.05, 0], [0, .72], [.05, 0], [.2, 0], [.19, .9], [.27, .8], [.3, .9], [.24, 1.34], [.08, 1.42], [.13, 1.52], [.12, 1.63], [0, 1.72], [-.12, 1.63], [-.13, 1.52], [-.08, 1.42], [-.24, 1.34], [-.3, .9], [-.27, .8], [-.19, .9]];

function mount(d) {
  const rnd = random(11), big = new T.Group(), heart = new T.Group(), front = new T.Group(); d.root.add(big, heart); big.add(front);
  const stone = mat(C.cream), white = mat(C.white), shade = mat(C.pale), red = mat(C.red), deep = mat(C.deep), granite = mat(C.rose), yellow = mat(C.yellow), tints = [mat(0xfdf6df), mat(C.straw)], holes = Object.values(ROOMS), add = (o, to = big) => { to.add(o); return o; };
  // The stones of a cut face: course lines, joints, and here and there a lighter or a darker one.
  const masonry = (to, levels, left, right, avoid, [short, long], pens) => {
    const beds = [], joints = [], some = [[], []];
    for (let k = 0; k < levels.length - 1; k++) {
      const [lo, hi] = [levels[k], levels[k + 1]]; if (k) beds.push(...clear([Math.max(left(k), left(k - 1)), lo, Math.min(right(k), right(k - 1)), lo], avoid));
      for (let n = left(k), next; n < right(k); n = next) { next = n + short + rnd() * (long - short); if (right(k) - next < short) next = right(k); else joints.push(...clear([next, lo, next, hi], avoid)); const pick = rnd(); if (pick < .24 && ![0, .25, .5, .75, 1].some((u) => [.05, .5, .95].some((v) => avoid.some((p) => within(p, n + (next - n) * u, lo + (hi - lo) * v))))) some[pick < .13 ? 0 : 1].push([[n, lo, 0], [next, lo, 0], [next, hi, 0], [n, hi, 0]]); }
    }
    some.forEach((list, i) => { const m = add(quads(list, tints[i]), to); m.position.z = pens / 60; m.userData.flat = true; }); add(pen(beds, pens * .6, THIN, pens / 10), to); add(pen(joints, pens * .44, PALE, pens / 10), to);
  };

  /* The pyramid: a stepped core under a smooth white casing. The half towards us comes off. */
  const core = stepped(LEVELS, (k) => -reach(k), reach), tip = TOP * (1 - CUT / HALF), smooth = [[-HALF, 0], [HALF, 0], [CUT, tip], [-CUT, tip]], up = (n, h, e) => [n, h, e - CUT];
  const upper = holes.map((p) => slice(p, 0)).filter((p) => p.length > 2 && p.every(([n, h]) => h > .01 && Math.abs(n) < wide(h) - 3)), lower = holes.map((p) => slice(p, 0, -1)).filter((p) => p.length > 2 && p.every(([, h]) => h < -.01));
  add(sheet(core, upper, stone)); add(sheet(smooth, [core], white)); for (const p of holes) add(well(p, 1.5, red, deep)); for (const p of GRANITE) add(sheet(p, [], granite, .02));
  masonry(big, LEVELS, (k) => -reach(k), reach, [...holes, ...GRANITE], [3, 6.4], .5); add(pen(round(core), .28, THIN, .06)); add(pen(SHAFTS, .3, INK, .08));
  const apex = up(0, TOP, 0), ne = up(HALF, 0, CUT), nw = up(HALF, 0, -HALF), sw = up(-HALF, 0, -HALF), se = up(-HALF, 0, CUT), tn = up(CUT, tip, CUT), ts = up(-CUT, tip, CUT), fn = up(HALF, 0, HALF), fs = up(-HALF, 0, HALF);
  add(quads([[nw, sw, apex, apex], [sw, se, ts, apex], [tn, apex, ts, ts]], white)); add(quads([[ne, nw, apex, tn]], shade)); add(quads([[fs, fn, tn, ts], [se, fs, ts, ts]], white), front); add(quads([[fn, ne, tn, tn]], shade), front);
  const rows = LEVELS.filter((h, k) => k && k % 2 === 0), onNorth = (e, h) => [wide(h) + .1, h + .05, e - CUT], onSouth = (e, h) => [-wide(h) - .1, h + .05, e - CUT], onEast = (n, h) => [n, h + .1, wide(h) - CUT + .1];
  for (const lay of [onNorth, onSouth]) { add(pen(rows.map((h) => [-wide(h), h, CUT, h]), .3, PALE, 0, lay)); add(pen(rows.map((h) => [CUT, h, wide(h), h]), .3, PALE, 0, lay), front); }
  add(pen(LEVELS.slice(1).flatMap((h, k) => [[-wide(h), h, wide(h), h], ...Array.from({ length: Math.floor(wide(h) / 3.6) }, (_, i) => [(i * 7.2 + rnd() * 3 - wide(h) + 4), h, 0, LEVELS[k]]).filter(([n]) => n < wide(h) - 3).map(([n, a, , b]) => [n, a, n, b])]), .26, PALE, 0, onEast), front);

  /* The rock it stands on, in boards, with the plan of the court drawn on it */
  const [w, x] = LAND, r = -ROCK, ground = box(w, x, r, 0), over = (a, b) => [a, .08, b]; add(sheet(ground, lower, mat(C.sky)));
  const slab = (z0, z1) => quads([[[w, 0, z1], [x, 0, z1], [x, 0, z0], [w, 0, z0]], [[x, 0, z1], [x, r, z1], [x, r, z0], [x, 0, z0]], [[w, r, z1], [w, 0, z1], [w, 0, z0], [w, r, z0]], [[x, 0, z0], [x, r, z0], [w, r, z0], [w, 0, z0]]], mat(C.card)); add(slab(BACK, 0)); add(slab(0, HALF + 26), front);
  add(pen([-9, -18.5, -28.5].flatMap((h) => clear([w, h, x, h], holes)), .3, THIN)); add(pen([...round(smooth), ...round(ground), ...holes.flatMap(round)], .5, INK, .08));
  add(pen([[-HALF, 0, -HALF, nw[2]], [HALF, 0, HALF, nw[2]]], .45, INK, 0, over)); for (const off of [10.2, 13.4]) { const a = HALF + off, b = nw[2] - off; add(pen([[-a, 0, -a, b], [a, 0, a, b], [-a, b, a, b]], .3, PALE, 0, over)); }
  const [n0, n1, h0, h1] = PIECE; add(pen(round(box(n0, n1, h0, h1)), .4, INK, .1));
  add(pen([[62, -31, 112, -31], ...Array.from({ length: 6 }, (_, i) => [62 + i * 10, -31, 62 + i * 10, i % 5 ? -29.6 : -28])], .4, INK, .1)); const note = (text, n, h, size) => { const m = print(text, size); m.position.set(n, h, .1); return add(m); }; note('50 m', 114.5, -29.6, 6); note('north', 122, -4.6, 6); add(pen([[122, -11, 136, -11], [136, -11, 132.6, -9.2], [136, -11, 132.6, -12.8]], .45, INK, .1));

  /* The heart of it, five times larger: a piece of masonry broken out, each room cut where it shows most */
  const small = [h0]; while (small.at(-1) < h1 - .5) small.push(small.at(-1) + .6 + rnd() * .2);
  const rag = small.map(() => rnd()), left = (k) => n0 + .3 + rag[k >> 1] * 1.5, right = (k) => Math.min(n1, -2.6 + (h1 - small[(k >> 1 << 1) + 1]) * 1.06 + rag[(k >> 1) + 9] * .9), chunk = stepped(small, left, right);
  const rooms = Object.entries(ROOMS).filter(([name]) => /king|relief|ante|door|sill/.test(name)).map(([, p]) => p), hall = [[-1.56, 43], [0, 43], [0, 42.08], [3.4, 40.4], [n1, 40.4], [n1, 44.14], [-1.56, 51.3]];
  add(sheet(chunk, [...rooms, hall], stone), heart); add(walls([...chunk].reverse(), 6, stone), heart); for (const p of rooms) add(well(p, p[1][0] - p[0][0] > 5 ? 3.2 : .85, red, deep), heart); add(well(hall, 1.05, red, deep), heart);
  masonry(heart, small, left, right, [...rooms, hall, ...GRANITE, ...ROOF], [.9, 1.9], .1); for (const p of GRANITE) add(sheet(p, [], granite, .004), heart); for (const p of ROOF) add(sheet(p, [], tints[0], .004), heart);
  add(pen([...GRANITE, ...ROOF].flatMap(round), .06, THIN, .012), heart); add(pen([...round(chunk), ...[...rooms, hall].flatMap(round)], .1, INK, .02), heart);
  // Inside: five courses of granite and the stone coffin; the grooves for the stone doors; the gallery's walls, each course a hand further in.
  const back = (p, deep, lines) => add(pen(lines.flatMap((l) => among(l, [p])), .05, 0x9c4a37, -deep + .02), heart);
  back(ROOMS.king, 3.2, [1, 2, 3, 4].map((i) => [-14, 43 + i * 1.168, -8, 43 + i * 1.168])); back(hall, 1.05, [.55, 2.3, 3.15, 4, 4.85, 5.7, 6.55, 7.4].map((rise) => [-1.56, 42.85 + rise, n1, 42.85 + rise - (n1 + 1.56) * .494])); back(ROOMS.ante, .85, [-5.5, -5, -4.8, -4.3, -4.1, -3.6].map((n) => [n, 43, n, 45.2]));
  const coffin = add(new T.Mesh(cut(2.28, 1.05, .98, .05), granite), heart); coffin.position.set(-11.3, 43.525, -2.3); const bowl = add(new T.Mesh(new T.PlaneGeometry(1.94, .66), deep), heart); bowl.rotation.x = -Math.PI / 2; bowl.position.set(-11.3, 44.06, -2.3); bowl.userData.flat = true;
  const figure = new T.MeshStandardMaterial({ color: C.white, roughness: .78 }), person = (to, material) => { const m = new T.Mesh(plate(PERSON, .18, .02), material); return add(m, to); }, walker = person(heart, figure); person(big, white).position.set(128, 0, -1);
  const words = print('five times larger', .15); words.rotation.x = -Math.PI / 2; d.root.add(words);

  /* The way in, in yellow, in both */
  const none = { p: V(), s: 0 }, trail = (to, thick, z) => { const rods = add(many(new T.BoxGeometry(1, 1, .7), yellow, Array(6).fill(none)), to), bends = add(many(new T.CylinderGeometry(.5, .5, .7, 20).rotateX(Math.PI / 2), yellow, Array(6).fill(none)), to), at = ([n, h]) => V(n, h, z); return (p) => { rods.set(rods.list = Array.from({ length: 6 }, (_, i) => (p[i + 1] ? between(at(p[i]), at(p[i + 1]), thick) : none))); bends.set(Array.from({ length: 6 }, (_, i) => (p[i] ? { p: at(p[i]), s: thick } : none))); }; };
  const far = trail(big, 2.1, .9), close = trail(heart, .5, .3), dot = add(new T.Mesh(new T.CylinderGeometry(2.7, 2.7, 1, 28).rotateX(Math.PI / 2), yellow));
  const slider = d.names.appendChild(document.createElement('input')); Object.assign(slider, { type: 'range', className: 'walk', min: 0, step: 1, dir: 'rtl' }); slider.setAttribute('aria-label', 'Where you are inside the pyramid');
  const ends = [miles.king.at(-1), miles.queen.at(-1) - FOOTED, miles.pit.at(-1) - FORKED]; slider.max = Math.floor(ends[0] + ends[1] + ends[2]);
  const height = d.names.appendChild(document.createElement('b')); height.className = 'name level';

  let way = 'king', s = 0, aim = { way, s }, shut = 0, beat = 0, playing = false, spent = 0, from = null, told, tags;
  const settle = () => {
    const p = WAYS[way].slice(0, miles[way].findLastIndex((m) => m < s - 1e-6) + 1), here = spot(way, s), all = [...p, here], room = place(way, s); far(all); dot.position.set(here[0], here[1], 1.1);
    const seen = []; all.slice(1).forEach((b, i) => { const a = all[i]; if (b[1] < h0 + .2 || b[0] > n1 || way !== 'king') return; if (!seen.length) { const u = clamp((h0 + .2 - a[1]) / (b[1] - a[1])); seen.push([mix(a[0], b[0], u), mix(a[1], b[1], u)]); } seen.push(b); }); close(seen);
    walker.position.set(seen.length ? here[0] : -9.2, seen.length ? here[1] - .7 : 43, .45 - 1.5 * (seen.length ? clamp((-8.4 - here[0]) / .8) : 1)); figure.color.set(seen.length ? C.yellow : C.white);
    front.position.z = (1 - shut) * OUT; front.visible = shut > .001; d.shade(); return [here, room];
  };
  const say = (text) => { if (told !== text) d.say(told = text); }, start = (i) => { beat = i; spent = 0; from = { way, s, shut }; const b = STORY[i]; aim = { way: b.way ?? way, s: b.s ?? s, shut: b.shut ?? shut }; if (b.shut === 1) from.s = 0; say(b.say); };
  // Along the passages from one place to another, never through the stone.
  const go = (a, b, u) => { const meet = Math.min(shared(a.way, b.way), a.s, b.s), long = a.way === b.way ? Math.abs(a.s - b.s) : a.s - meet + b.s - meet, done = long * u; if (a.way === b.way) [way, s] = [a.way, mix(a.s, b.s, u)]; else [way, s] = done < a.s - meet ? [a.way, a.s - done] : [b.way, meet + done - (a.s - meet)]; };
  const rest = () => { playing = false; const next = STORY[(beat + 1) % STORY.length]; d.button(next.next); };
  const finish = () => { [way, s, shut] = [aim.way, aim.s, aim.shut]; };
  // The nearest place on any of the ways, in the pyramid or in the larger piece.
  const nearest = (x, y) => {
    let best = null; for (const [g, names, near] of [[heart, ['king'], 60], [big, ['king', 'queen', 'pit'], 26]]) {
      if (!g.visible) continue; const [ox, oy, k] = d.spot(g.position), q = k * d.k * g.scale.x, n = (x - ox) / q, h = (oy - y) / q; if (g === heart && (n < n0 || n > n1 || h < h0 || h > h1)) continue;
      for (const name of names) WAYS[name].slice(1).forEach((b, i) => { const a = WAYS[name][i], u = clamp(((n - a[0]) * (b[0] - a[0]) + (h - a[1]) * (b[1] - a[1])) / apart(a, b) ** 2), off = apart([n, h], [mix(a[0], b[0], u), mix(a[1], b[1], u)]) * q + (name === way ? 0 : .5); if (off < near * Math.max(1, d.k / 100) && off < (best?.off ?? Infinity)) best = { off, way: name, s: mix(miles[name][i], miles[name][i + 1], u) }; });
      if (best) break;
    } return best;
  };
  const lead = (to) => { playing = false; aim = { way: to.way, s: to.s, shut: 0 }; if (d.still) finish(); };
  slider.addEventListener('input', () => { const v = +slider.value; lead(v <= ends[0] ? { way: 'king', s: v } : v <= ends[0] + ends[1] ? { way: 'queen', s: FOOTED + v - ends[0] } : { way: 'pit', s: FORKED + v - ends[0] - ends[1] }); d.wake(); });

  settle();
  return {
    act() { if (playing && !d.still) finish(); const i = playing || beat || told ? (beat + 1) % STORY.length : 0; start(i); playing = true; if (d.still) { finish(); d.button(STORY[(i + 1) % STORY.length].next); } else d.button('Skip ahead'); },
    size() {
      const across = d.W / d.k, high = (d.H - d.bar.offsetHeight - d.F) / d.k + .04, sc = 1 + high / 12.5, u = Math.min((high - .02) / (TOP + ROCK) / sc, across * (d.phone ? .85 : .36) / sc / HALF / 2);
      big.scale.setScalar(u); big.position.set((d.phone ? 0 : 1.92) / sc, ROCK * u, 23 - 23 / sc); heart.visible = words.visible = !d.phone;
      const t = 1 + (high - .42) / 12.5, v = u * TIMES; heart.scale.setScalar(v); heart.position.set(-5.6 / t - n0 * v, -h0 * v, 23 - 23 / t); words.position.set(-5.45 / t, .004, 23 - 23 / t + .17); d.root.updateMatrixWorld(true); d.shade();
    },
    tick(t, dt) {
      if (playing && !d.still) { const b = STORY[beat]; spent += dt; const u = ease(spent / b.time); if (b.s !== undefined) go(from, aim, u); shut = mix(from.shut, aim.shut, u); if (spent >= b.time) { finish(); if (STORY[beat + 1] && !STORY[beat + 1].part) start(beat + 1); else rest(); } }
      else if (!d.still && dt) { go({ way, s }, aim, 1 - Math.exp(-dt * 14)); shut = mix(shut, 0, 1 - Math.exp(-dt * 5)); }
      const [here, room] = settle(); mount.shut = shut > .02;
      tags ??= [...d.names.querySelectorAll('.name:not(.level)')]; tags.forEach((tag) => tag.classList.toggle('now', !!told && tag.textContent === room[2]));
      const [px, py] = d.spot(big.localToWorld(V(here[0], here[1], 0))); slider.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`; slider.setAttribute('aria-valuetext', `${room[3]}. ${metres(Math.abs(here[1]))} ${here[1] < 0 ? 'below the ground' : 'above the ground'}`);
      height.hidden = !told || shut > .02 || s < 1; height.textContent = `${metres(Math.abs(here[1] - .65))} ${here[1] < .65 ? 'down' : 'up'}`; const side = room[2] === 'King’s Chamber' ? [-64, -4] : [0, room[2] === 'Grand Gallery' ? -38 : -28]; height.style.transform = `translate(${px + side[0] * d.k / 100}px, ${py + side[1] * d.k / 100}px) translate(-50%, -50%)`;
    },
    move(px, py) { const to = !playing && nearest(px, py); d.stage.style.cursor = to ? 'grab' : ''; if (to) { lead(to); say(place(to.way, to.s)[3]); } },
    press(px, py) { const to = nearest(px, py); if (!to) return false; lead(to); say(place(to.way, to.s)[3]); d.stage.style.cursor = 'grabbing'; return true; },
    drag(px, py) { const to = nearest(px, py); if (to) { lead(to); say(place(to.way, to.s)[3]); } },
    drop() { d.stage.style.cursor = 'grab'; }, leave() { d.stage.style.cursor = ''; }, off() { d.stage.style.cursor = ''; },
  };
}

const label = (text, n, h, pos, phone, piece) => ({ text, at: (d) => (!piece && mount.shut ? null : d.root.children[piece ? 1 : 0].localToWorld(V(n, h, 0))), pos, phone });
export default {
  question: 'What is inside the Great Pyramid?', action: STORY[0].next, mount, width: 11.2, phone: 4,
  labels: [
    label('King’s Chamber', -13.63, 45, [-568, 262], false, true), label('Relieving chambers', -13.63, 56.3, [-568, 150], false, true),
    label('Grand Gallery', 30, 31, [500, 40], { pos: [70, 30] }), label('Entrance', 102, 17.6, [530, 150], false),
    label('Queen’s Chamber', -2.6, 23.5, [-104, 296], { pos: [-60, 90] }), label('Unfinished chamber', -9.4, -28.7, [-84, 330], { pos: [-60, 250] }),
  ],
};
