// Khufu's pyramid as an architect's paper model, cut from south to north and seen from the east, so north is on the right.
// Metres: n north of the middle, h above the pavement, e east of the middle. The cut runs through the passages, 7.3 m east of the middle.
import { C, T, V, mat, random } from '../desk.js';

const HALF = 115.17, TOP = 146.6, CUT = 7.3, ROCK = 38, LAND = [-140, 140], BACK = 140, STEPS = 48, TIMES = 5;
const INK = 0x050d32, THIN = 0x1b3482, PALE = 0x7f97c9;
const wide = (h) => HALF * (1 - h / TOP);

/* ---- The section, after Petrie's survey: each opening as an outline, and how far it goes in behind the cut ---- */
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
const HEART = [-19, 13, 40.4, 66.6];   // the piece shown five times larger: n from, to, h from, to

/* ---- Drawing on board ---- */
const within = (p, x, y) => { let odd = false; p.forEach(([x0, y0], i) => { const [x1, y1] = p[(i + 1) % p.length]; if ((y0 > y) !== (y1 > y) && x < x0 + (y - y0) / (y1 - y0) * (x1 - x0)) odd = !odd; }); return odd; };
// The parts of a line that do not run across one of these openings.
function open([x0, y0, x1, y1], holes) {
  const t = [0, 1], dx = x1 - x0, dy = y1 - y0;
  for (const p of holes) p.forEach(([a, b], i) => { const [c, d] = p[(i + 1) % p.length], q = dx * (d - b) - dy * (c - a); if (!q) return; const u = ((a - x0) * (d - b) - (b - y0) * (c - a)) / q, v = ((a - x0) * dy - (b - y0) * dx) / q; if (u > 0 && u < 1 && v >= 0 && v <= 1) t.push(u); });
  t.sort((a, b) => a - b); const at = (u) => [x0 + dx * u, y0 + dy * u];
  return t.slice(1).map((u, i) => [t[i], u]).filter(([a, b]) => b - a > 1e-4 && !holes.some((p) => within(p, ...at((a + b) / 2)))).map(([a, b]) => [...at(a), ...at(b)]);
}
// What is left of an outline above (or, with side -1, below) a height.
const slice = (p, h, side = 1) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length], u = (h - a[1]) / (b[1] - a[1]); return [...((a[1] - h) * side >= 0 ? [a] : []), ...((a[1] - h) * (b[1] - h) < 0 ? [[a[0] + (b[0] - a[0]) * u, h]] : [])]; });
// Pen lines, all in one plane.
function pen(list, width, color, z = .05) {
  const p = []; for (const [x0, y0, x1, y1] of list) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = -(y1 - y0) / l * width / 2, b = (x1 - x0) / l * width / 2; p.push(x0 - a, y0 - b, z, x1 - a, y1 - b, z, x1 + a, y1 + b, z, x0 - a, y0 - b, z, x1 + a, y1 + b, z, x0 + a, y0 + b, z); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, toneMapped: false, side: T.DoubleSide })); m.userData.quiet = true; return m;
}
const round = (p) => p.map(([x, y], i) => [x, y, ...p[(i + 1) % p.length]]);
const shape = (points, holes = []) => { const path = (list, Kind) => { const s = new Kind(); list.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }, s = path(points, T.Shape); s.holes = holes.map((h) => path(h, T.Path)); return s; };
const sheet = (points, holes, material) => { const m = new T.Mesh(new T.ShapeGeometry(shape(points, holes)), material); m.userData.flat = true; return m; };
const triangles = (list, material) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flat(2), 3)); g.computeVertexNormals(); return new T.Mesh(g, material); };
// The walls and the back of an opening, seen from the front.
function well(points, deep, wall, back) {
  const quads = points.flatMap(([x0, y0], i) => { const [x1, y1] = points[(i + 1) % points.length], a = [x0, y0, 0], b = [x1, y1, 0], c = [x1, y1, -deep], e = [x0, y0, -deep]; return [[a, b, c], [a, c, e]]; });
  const o = new T.Group(), sides = triangles(quads, wall), end = sheet(points, [], back); sides.userData.flat = true; end.position.z = -deep; o.add(sides, end); return o;
}

/* ---- The courses: thick at the foot, thinner upwards; one drawn step stands for about four real ones ---- */
const LEVELS = (() => { const raw = Array.from({ length: STEPS }, (_, i) => 1.75 + 2.1 * Math.exp(-i / 9) + ((i * 7) % 5) * .09), sum = raw.reduce((a, b) => a + b), out = [0]; for (const r of raw) out.push(out.at(-1) + r / sum * (TOP - 6.4)); return out; })();
const reach = (k) => wide(LEVELS[k + 1]) - .8;

function mount(d) {
  const rnd = random(11), big = new T.Group(), near = new T.Group(); d.root.add(big, near);
  const stone = mat(C.cream), white = mat(C.white), red = mat(C.red), deep = mat(C.deep), rose = mat(C.rose), holes = Object.values(ROOMS), add = (o, to = big) => { to.add(o); return o; };

  /* The pyramid */
  const edge = [], top = LEVELS.findLastIndex((h, k) => k < STEPS && reach(k) > CUT); for (let k = 0; k <= top; k++) edge.push([reach(k), LEVELS[k]], [reach(k), LEVELS[k + 1]]);
  const core = [...edge, ...edge.map(([n, h]) => [-n, h]).reverse()], tip = TOP * (1 - CUT / HALF), smooth = [[-HALF, 0], [HALF, 0], [CUT, tip], [-CUT, tip]];
  const upper = holes.map((p) => slice(p, 0)).filter((p) => p.length > 2 && p.every(([n, h]) => h > .01 && Math.abs(n) < wide(h) - 3)), lower = holes.map((p) => slice(p, 0, -1)).filter((p) => p.length > 2 && p.every(([, h]) => h < -.01));
  add(sheet(core, upper, stone)); add(sheet(smooth, [core], white)); for (const p of holes) add(well(p, 1.5, red, deep));
  const a = [HALF, 0, 0], b = [HALF, 0, -CUT - HALF], c = [-HALF, 0, -CUT - HALF], e = [-HALF, 0, 0], apex = [0, TOP, -CUT], f = [CUT, tip, 0], g = [-CUT, tip, 0];
  add(triangles([[a, b, apex], [a, apex, f], [b, c, apex], [c, e, g], [c, g, apex], [f, apex, g]], white));

  /* The rock */
  const ground = [[LAND[0], -ROCK], [LAND[1], -ROCK], [LAND[1], 0], [LAND[0], 0]]; add(sheet(ground, lower, mat(C.sky)));
  const [w, x] = LAND, r = -ROCK; add(triangles([[[w, 0, 0], [x, 0, 0], [x, 0, -BACK]], [[w, 0, 0], [x, 0, -BACK], [w, 0, -BACK]], [[x, 0, 0], [x, r, 0], [x, r, -BACK]], [[x, 0, 0], [x, r, -BACK], [x, 0, -BACK]], [[w, r, 0], [w, 0, 0], [w, 0, -BACK]], [[w, r, 0], [w, 0, -BACK], [w, r, -BACK]], [[x, 0, -BACK], [x, r, -BACK], [w, r, -BACK]], [[x, 0, -BACK], [w, r, -BACK], [w, 0, -BACK]]], mat(C.pale)));

  /* The pen */
  const lines = [], joints = [];
  for (let k = 0; k <= top; k++) { const s = reach(k), [lo, hi] = [LEVELS[k], LEVELS[k + 1]]; if (k) lines.push(...open([-s, lo, s, lo], holes)); for (let n = -s + 3 + rnd() * 3; n < s - 3; n += 3 + rnd() * 3.4) joints.push(...open([n, lo, n, hi], holes)); }
  add(pen(lines, .3, THIN)); add(pen(joints, .22, PALE)); add(pen(round(core), .28, THIN, .06)); add(pen([...round(smooth), ...round(ground), ...holes.flatMap(round)], .5, INK, .08)); add(pen(SHAFTS, .3, INK, .08));
  add(pen([-9, -18, -28].flatMap((h) => open([LAND[0], h, LAND[1], h], holes)), .3, THIN));
  const [n0, n1, h0, h1] = HEART; add(pen(round(box(n0, n1, h0, h1)), .4, INK, .1));

  /* The heart of it, five times larger */
  const inside = holes.map((p) => slice(slice(p, h0), h1, -1)).map((p) => p.map(([n, h]) => [Math.min(n, n1), h])).filter((p) => p.length > 2 && p.some(([n]) => n < n1 && n > n0)), frame = box(n0, n1, h0, h1);
  const rooms = Object.entries(ROOMS).filter(([name]) => /king|relief|ante|door|sill/.test(name)).map(([, p]) => p), hall = [[-1.56, 43], [0, 43], [0, 42.08], [3.4, 40.4], [n1, 40.4], [n1, 44.14], [-1.56, 51.3]];
  add(sheet(frame, [...rooms, hall], stone), near); for (const p of rooms) add(well(p, p[1][0] - p[0][0] > 5 ? 10 : .85, red, deep), near); add(well(hall, 1.05, red, deep), near);
  const D = -12; add(triangles([[[n0, h1, 0], [n1, h1, 0], [n1, h1, D]], [[n0, h1, 0], [n1, h1, D], [n0, h1, D]], [[n1, h1, 0], [n1, h0, 0], [n1, h0, D]], [[n1, h1, 0], [n1, h0, D], [n1, h1, D]], [[n0, h0, 0], [n0, h1, 0], [n0, h1, D]], [[n0, h0, 0], [n0, h1, D], [n0, h0, D]], [[n1, h1, D], [n1, h0, D], [n0, h0, D]], [[n1, h1, D], [n0, h0, D], [n0, h1, D]]], stone), near);
  const fine = [], cracks = []; for (let h = h0 + .8; h < h1 - .3; h += .62 + rnd() * .2) { fine.push(...open([n0, h, n1, h], [...rooms, hall])); }
  add(pen(fine, .06, THIN, .01), near); add(pen([...round(frame), ...[...rooms, hall].flatMap(round)], .1, INK, .02), near);

  const place = () => {
    const across = d.W / d.k, high = (d.H - d.bar.offsetHeight - d.F) / d.k + .04, s = 1 + high / 12.5, u = Math.min((high - .02) / (TOP + ROCK) / s, across * (d.phone ? .85 : .36) / s / HALF / 2);
    big.scale.setScalar(u); big.position.set((d.phone ? 0 : 1.75) / s, ROCK * u, 23 - 23 / s); near.visible = !d.phone;
    const t = 1 + (high - .5) / 12.5, v = u * TIMES; near.scale.setScalar(v); near.position.set(-3.65 / t - (n0 + n1) / 2 * v, -h0 * v, 23 - 23 / t); d.root.updateMatrixWorld(true); d.shade();
  };
  mount.at = (n, h) => big.localToWorld(V(n, h, 0));
  return { size: place };
}

const label = (text, n, h, pos, phone) => ({ text, at: () => mount.at(n, h), pos, phone });
export default {
  question: 'What is inside the Great Pyramid?', action: 'Open it up', mount, width: 11.2, phone: 4,
  labels: [
    label('Grand Gallery', 26, 33, [470, 40], { pos: [70, 30] }), label('Entrance', 102, 17.6, [540, 150], false), label('King’s Chamber', -11, 46, [-60, 60], { pos: [-60, 30] }),
    label('Queen’s Chamber', 2.6, 25, [500, 95], false), label('Unfinished chamber', -9.4, -28.7, [-60, 326], { pos: [-60, 250] }),
  ],
};
