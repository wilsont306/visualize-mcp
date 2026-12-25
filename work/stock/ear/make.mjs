// make.mjs: works out the outlines of the ear and writes picture.json.  node make.mjs picture.json
import { writeFileSync } from 'node:fs';
const r = (v) => Math.round(v * 100) / 100, pt = ([x, y]) => [r(x), r(y)];
// a smooth line through points, n pieces between two
const through = (p, n = 4) => p.slice(0, -1).flatMap((b, i) => { const a = p[i - 1] ?? b, c = p[i + 1], d = p[i + 2] ?? c;
  return Array.from({ length: n }, (_, k) => { const t = k / n; return [0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)); }); }).concat([p.at(-1)]);
// ---- the snail: a line in its middle, wall on both sides
const C = [25.4, -0.6], R0 = 8.3, Q = 0.57, K = 0.43, TURNS = 2.5;
const spiral = (t, side) => { const R = R0 * Q ** t * (1 + (side * K) / 2), a = -Math.PI / 2 + 2 * Math.PI * t; return [C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]; };
const WALL = 11.2, IN = 11.9; // the inner wall of the middle ear ends, the snail begins; its inside begins
const RW = [-6.2, 1.95], OW = [0.7, 2.1]; // middle and half width of the round and the oval window
const T = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
// state s: 1 pushed in, -1 pulled out, 0 at rest
const PLATE = 11.6, GO = 0.8;
const lumen = (() => {
  const up = through([[IN, 3.2], [13.3, 4.2], [15.4, 3.6], [16.4, 1.2], [16.7, -1.6], [18.4, -4.4], [21.2, -6.1], spiral(0, -1), spiral(0.05, -1)], 3).slice(0, -3); // one point more, so that it runs into the spiral without a corner
  const low = through([spiral(0.05, 1), spiral(0, 1), [21.6, -10.3], [17.8, -9.8], [14.2, -8.9], [IN, RW[0] - RW[1] - 0.1]], 3).slice(3);
  const inner = T(0.03, TURNS, 80).map((t) => spiral(t, -1)), outer = T(TURNS, 0.03, 100).map((t) => spiral(t, 1));
  const tip = [-0.6, 0, 0.6].map((v) => { const e = spiral(TURNS, v), g = 0.35 * (1 - Math.abs(v)); return [e[0] - g, e[1]]; });
  return [...up, ...inner, ...tip, ...outer, ...low].map(pt);
})();
const V = [-1, -0.85, -0.6, -0.3, 0, 0.3, 0.6, 0.85, 1], skin = (s) => (k) => 10.9 - s * 1.2 * (1 - k * k);
const window = (s) => [...V.map((k) => [skin(s)(k) - 1.0, RW[0] + k * RW[1]]), ...V.slice().reverse().map((k) => [skin(s)(k), RW[0] + k * RW[1]])].map(pt);
const behind = (s) => [...V.map((k) => [skin(s)(k), RW[0] + k * RW[1]]), [12.5, RW[0] + RW[1]], ...[[], [0], [-0.6, 0.6]][s + 1].map((k) => [12.52, RW[0] - k * RW[1]]), [12.5, RW[0] - RW[1]]].map(pt); // the liquid at its back. Each state has another number of points: only then the corners find each other on the way
const foot = (s) => [[PLATE + s * GO - 0.3, OW[0] - OW[1]], [12.9, OW[0] - OW[1]], [12.9, OW[0] + OW[1]], [PLATE + s * GO - 0.3, OW[0] + OW[1]]].map(pt); // and behind the foot of the stirrup
// the soft strip: from the wall between the windows to just before the tip; a bump of height h at t, w wide
const strip = (h = 0, at = 0, w = 0.2) => {
  const pre = through([[IN - 0.1, -2.8], [14.2, -4], [17.2, -6.6], [21, -8.3], spiral(0, 0), spiral(0.05, 0)], 5).slice(0, -5);
  const mid = [...pre.map((p, i) => [p, -0.42 + (0.42 * i) / (pre.length - 1)]), ...T(0.02, TURNS - 0.14, 110).map((t) => [spiral(t, 0), t])];
  const lane = (t) => (R0 * Q ** Math.max(t, 0) * K) / 2;
  const line = mid.map(([p, t], i) => { const a = mid[Math.max(0, i - 1)][0], b = mid[Math.min(mid.length - 1, i + 1)][0], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = h * lane(t) * Math.exp(-(((t - at) / w) ** 2)) * Math.min(1, i / 4); return pt([p[0] + ((b[1] - a[1]) / L) * d, p[1] - ((b[0] - a[0]) / L) * d]); });
  return Object.assign(line, { places: mid.map((m) => m[1]) });
};
// the shell round it
const shell = (() => { const g = 0.85, off = (t) => { const R = R0 * Q ** t * (1 + K / 2) + g, a = -Math.PI / 2 + 2 * Math.PI * t; return [C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]; };
  return [[WALL, -9.1], ...through([[12.6, -9.3], [14.6, -9.9], [18, -10.7], [21.8, -11.2], off(0), off(0.05)], 3).slice(0, -3), ...T(0.03, 0.72, 44).map(off), ...through([[18, 2.6], [16.8, 4.2], [14.8, 5.2], [12.8, 5], [WALL, 4.4]], 3)].map(pt); })();
// ---- the eardrum: a round skin that leans, a little like a funnel. x: how far beside it, k: -1 its lower end, 1 its upper
const LEAN = 0.42, H = 4.9, skinAt = (s, k, x = 0) => { const f = (1 - k * k) * (0.9 + s * 0.85) + x; return [f * Math.cos(LEAN) - k * H * Math.sin(LEAN), f * Math.sin(LEAN) + k * H * Math.cos(LEAN)]; };
const thick = (k) => 0.4 * (0.12 + 0.88 * Math.sqrt(Math.max(0, 1 - k * k))); // half of it: thinner to its ends, so that it goes back as a round one
const drum = (s) => { const e = T(-1, 1, 24); return [...e.map((k) => skinAt(s, k, 0.2 - thick(k))), ...e.reverse().map((k) => skinAt(s, k, 0.2 + thick(k)))].map(pt); };
// ---- the bones: hammer and anvil turn together about one place, the stirrup goes straight
const PIVOT = [2.9, 7.6], ANGLE = 0.115;
const turn = (p, s) => p.map(([x, y]) => { const a = s * ANGLE, c = Math.cos(a), d = Math.sin(a), X = x - PIVOT[0], Y = y - PIVOT[1]; return pt([PIVOT[0] + X * c - Y * d, PIVOT[1] + X * d + Y * c]); });
const hammer = (s) => turn(through([skinAt(0, -0.08, 0.55), skinAt(0, -0.04, 1.2), skinAt(0, 0.3, 1.5), skinAt(0, 0.65, 1.75), [1.3, 5.2], [2.7, 6.3], [3.3, 7.8], [2.9, 9.5], [1.4, 10.3], [-0.2, 9.6], [-0.8, 8], [-0.3, 6.4], [-0.6, 5.4], skinAt(0, 0.86, 0.5), skinAt(0, 0.6, 0.55), skinAt(0, 0.3, 0.55), skinAt(0, -0.08, 0.55)], 3).slice(0, -1), s);
const anvil = (s) => turn(through([[3.45, 7.9], [3, 6.3], [3.8, 5.3], [4.6, 3.9], [4.8, 2], [5.1, 0.6], [5.9, 0], [6.5, 0.6], [6.2, 1.5], [5.9, 2.6], [5.9, 4.3], [6.4, 5.7], [7.8, 6.8], [8.8, 7.4], [8.9, 8.2], [7.4, 8.9], [5.4, 9.9], [3.8, 9.9], [3.1, 9.4], [3.45, 7.9]], 3).slice(0, -1), s);
const slide = (p, s) => p.map(([x, y]) => pt([x + s * GO, y]));
const stirrup = (s) => slide([[6.55, 0], [7.5, -0.15], [8.7, -1.25], [10.6, -1.38], [PLATE, -1.38], [PLATE, 2.78], [10.6, 2.78], [8.7, 2.65], [7.5, 1.55], [6.55, 1.35], [6.3, 0.7]], s);
const stirrupHole = (s) => slide([[8.2, 0.7], [9.2, -0.05], [10.6, -0.3], [10.6, 1.7], [9.2, 1.45]], s);
const arc = (h, x = 0) => T(-1, 1, 8).map((k) => pt([x + 1.1 * (1 - k * k), k * h]));
// ---- the picture
const E = (process.env.E ?? '').split(','), D = 5; // D: how deep the snail is cut out
const auricle = [[-10, 13], [-10.6, 16.2], [-12.8, 18.7], [-16.2, 19.4], [-19.6, 17.8], [-21.8, 14], [-22.6, 9], [-22, 4], [-20.4, -1], [-19, -5.5], [-18.4, -10], [-17.4, -14], [-14.8, -16.4], [-12, -15.6], [-10.4, -12.6], [-10, -10]];
const roofL = [[-10, 13], [-8.6, 14.8], [-6.6, 15.4], [-4.5, 15]], roofR = [[-4.5, 15], [-1, 14.6], [3, 15.4], [7, 15], [9.8, 13], [WALL, 10.4]];
const floorL = [[-4.5, -13.8], [-6.6, -14.2], [-8.8, -12.8], [-10, -10]], floorR = [[WALL, -9.1], [11.4, -12], [12.4, -14.4], [13.4, -16.2], [10, -16.8], [5, -15.4], [0, -14.8], [-4.5, -13.8]];
const seam = [[-4.5, 15], [-4.1, 11], [-4.4, 6], [-4.4, -6], [-4.1, -10], [-4.5, -13.8]];
const flesh = [...through(roofL), ...seam.slice(1), ...through(floorL).slice(1)].map(pt);
const bone = [...through(roofR), [WALL, 4.4], ...through(floorR), ...seam.slice(1, -1).reverse()].map(pt);
const cavity = [[-2.05, 4.75], ...through([[-1.7, 6.2], [-1.6, 9], [-0.2, 11.4], [3, 12.3], [6.4, 12], [9, 10.2], [10, 7]]), ...through([[10, -8.6], [8, -9.4], [5, -8.8], [3, -7], [2.35, -4.75]])].map(pt);
const push = (id, x) => ({ id, in: ['auricle', 'canal', 'cavity'], shape: 'pipe', points: arc(3, x), wide: 0.55, tone: 'green' });
const spots = (id, home, tone, d, places) => places.map((at, i) => ({ id: id + i, in: home, shape: 'oval', at, size: [d * [1, 1.35, 0.8][i % 3], d * [0.8, 0.7, 1][i % 3]], tone }));
const band = (s) => [[1.9, 12.1], ...turn([[1.5, 10]], s)];
// a line in the lane before the strip (v: 0 on the strip, 1 at the wall), and the places of cells on the strip
const lane = (from, to, n, v) => T(from, to, n).map((t) => { const R = R0 * Q ** t * (1 - (v * K) / 2), a = -Math.PI / 2 + 2 * Math.PI * t; return pt([C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]); });
// Hair cells: they sit on the strip, on the side of the stirrup, and go wherever it goes.
const seat = (line, t, d) => { const i = line.places.findIndex((p) => p > t), k = (t - line.places[i - 1]) / (line.places[i] - line.places[i - 1]), [a, b] = [line[i - 1], line[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return pt([a[0] + (b[0] - a[0]) * k - ((b[1] - a[1]) / L) * d * 0.4, a[1] + (b[1] - a[1]) * k + ((b[0] - a[0]) / L) * d * 0.4]); };
const HIGH = [0.8, 0.02, 0.13], LOW = [0.68, 1.72, 0.17];
// Each five sit on a line of their own that nobody sees. It lies on the strip and goes where the strip goes.
const seats = (bump) => { const line = strip(...bump); return Object.fromEntries([['seatHigh', HIGH[1], 0.8, 0.028], ['seatLow', LOW[1], 0.55, 0.045]].map(([id, t0, d, step]) => [id, { points: T(-2.5, 2.5, 20).map((i) => seat(line, t0 + i * step, d)) }])); };
const cells = [
  ...Object.entries(seats([])).map(([id, { points }]) => ({ id, shape: 'line', points, hide: true })),
  { id: 'cellsHigh', small: 'Hair cells', about: 'They sit all along the strip. Only ten are drawn, much too big.', shape: 'oval', size: [0.8, 0.8], along: 'seatHigh', row: { n: 5 }, tone: 'violet' },
  { id: 'cellsLow', shape: 'oval', size: [0.55, 0.55], along: 'seatLow', row: { n: 5 }, tone: 'violet' }];
const ride = (bump) => ({ strip: { points: strip(...bump) }, ...seats(bump) });
const HIGHS = [1, 2, 3, 4].map((i) => `high${i}`);
const parts = [
  { id: 'auricle', shape: 'path', points: auricle, smooth: true, deep: 7, tone: 'rose' },
  { id: 'fold', empty: true, in: 'auricle', shape: 'pipe', smooth: true, points: [[-11.6, 14], [-13, 16.4], [-16, 17], [-18.8, 15.2], [-20.4, 11.4], [-20.6, 7], [-19.2, 1.8], [-18, -3], [-17, -7.4]], wide: 1.5 },
  { id: 'dip', empty: true, in: 'auricle', shape: 'path', smooth: true, points: [[-12, 11.6], [-14, 13.6], [-16.2, 13.4], [-17, 11.4], [-15, 9.8], [-12.6, 9.6]], deep: 1.4 },
  { id: 'bowl', empty: true, in: 'auricle', shape: 'path', smooth: true, points: [[-10, 4], [-11.4, 6.6], [-14, 7.8], [-16.6, 6.2], [-17.4, 2], [-16, -3.4], [-13.4, -5.8], [-11, -5.4], [-10, -4]], deep: 4.4 },
  { id: 'flesh', shape: 'path', points: flesh, deep: 11, tone: 'cream' },
  { id: 'bone', shape: 'path', points: bone, deep: 11, tone: 'straw' },
  { id: 'gristle1', in: 'flesh', shape: 'path', smooth: true, points: [[-9.2, 5.6], [-8.4, 7], [-6.6, 6.8], [-4.9, 6], [-5.2, 5.2], [-7, 5.2]], tone: 'grey' },
  { id: 'gristle2', in: 'flesh', shape: 'path', smooth: true, points: [[-9.2, -5.6], [-8.4, -7], [-6.6, -6.8], [-4.9, -6], [-5.2, -5.2], [-7, -5.2]], tone: 'grey' },
  { id: 'cavity', small: 'Middle ear', about: 'A small room full of air.', empty: true, in: 'bone', shape: 'path', points: cavity, deep: 8 },
  { id: 'canal', name: 'Ear canal', about: 'This tunnel leads sound from the outer ear to the eardrum.', empty: true, in: ['auricle', 'flesh', 'bone', 'cavity'], shape: 'pipe', points: [[-13, 0], [1.6, 0]], wide: 8 },
  { id: 'tube', small: 'Tube to the throat', about: 'It lets air in when you swallow. Books call it the Eustachian tube.', empty: true, in: ['bone', 'cavity'], shape: 'pipe', smooth: true, points: [[5.4, -8], [6.4, -11.5], [9, -18]], wide: 2.4 },
  { id: 'shell', name: 'Cochlea', about: 'A tube of bone, wound up like a snail shell and full of liquid.', shape: 'path', points: shell, deep: D + 2, tone: 'white' },
  { id: 'ovalHole', empty: true, in: ['bone', 'shell'], shape: 'path', points: [[9.9, OW[0] - OW[1]], [12, OW[0] - OW[1]], [12, OW[0] + OW[1]], [9.9, OW[0] + OW[1]]], deep: 1.8 },
  { id: 'roundHole', empty: true, in: ['bone', 'shell'], shape: 'pipe', points: [[9.9, RW[0]], [12, RW[0]]], wide: 2 * RW[1] },
  { id: 'lumen', empty: true, in: 'shell', shape: 'path', points: lumen, deep: D },
  { id: 'footRoom', empty: true, in: ['bone', 'shell'], shape: 'path', points: foot(0), deep: 1.8 },
  { id: 'skinRoom', empty: true, in: ['bone', 'shell'], shape: 'path', points: behind(0), round: 'lying' },
  { id: 'liquid', small: 'Liquid', about: 'It fills the whole snail and carries the push.', in: 'lumen', shape: 'fill', level: 1, tone: 'blue' },
  { id: 'footLiquid', in: 'footRoom', shape: 'fill', level: 1, tone: 'blue' },
  { id: 'skinLiquid', in: 'skinRoom', shape: 'fill', level: 1, tone: 'blue' },
  { id: 'strip', small: 'The soft strip', about: 'Thousands of hair cells sit on it. Books say basilar membrane.', in: 'lumen', shape: 'pipe', points: strip(), wide: 0.36, deep: D, tone: 'red' },
  { id: 'drum', name: 'Eardrum', about: 'A thin round skin, stretched like the skin of a drum.', in: ['cavity', 'canal'], shape: 'path', points: drum(0), round: 'all', deep: 4.6, cut: true, tone: 'rose' },
  { id: 'hammer', name: 'Hammer', about: 'Its handle is stuck to the eardrum. Books say malleus.', in: 'cavity', shape: 'path', points: hammer(0), deep: 1.8, tone: 'white' },
  { id: 'anvil', name: 'Anvil', about: 'It passes the push on to the stirrup. Books say incus.', in: 'cavity', shape: 'path', points: anvil(0), deep: 1.8, tone: 'cream' },
  { id: 'stirrup', name: 'Stirrup', about: 'Its foot closes a hole, the oval window. Books say stapes.', in: ['cavity', 'ovalHole', 'footRoom', 'lumen'], shape: 'path', points: stirrup(0), deep: 1.6, tone: 'white' },
  { id: 'stirrupHole', empty: true, in: 'stirrup', shape: 'path', points: stirrupHole(0) },
  { id: 'round', name: 'Round window', about: 'A hole in the bone with a thin skin over it.', in: ['roundHole', 'cavity', 'skinRoom'], shape: 'path', points: window(0), round: 'lying', cut: true, tone: 'rose' },
  ...[1.3, 0, -1.3].map((y, i) => ({ id: ['nerveA', 'nerve', 'nerveB'][i], ...(i === 1 ? { name: 'Hearing nerve', about: 'A bundle of thin fibres. It carries signals to the brain.' } : {}), shape: 'pipe', points: [C, [33.6, -1.7], [42.6, -3.8]].map(([x, z]) => pt([x, z + y])), back: [D + 5, D + 3.4, 1.6], wide: 1.4, tone: 'straw' })),
  { id: 'signal', shape: 'oval', size: [2.3, 2.3], along: 'nerveA', go: 0.05, tone: 'red' },
  { id: 'signal2', shape: 'oval', size: [2.3, 2.3], along: 'nerveB', go: 0.2, tone: 'red' },
  { id: 'loop1', small: 'Balance loops', about: 'They feel your head turn, not sound. There are three: one is not drawn.', shape: 'pipe', smooth: true, points: [[12.8, 5], [12.3, 9], [14, 13], [17, 13.4], [18.2, 10], [15.8, 4.7]], wide: 1.5, tone: 'white' },
  { id: 'loop2', shape: 'pipe', smooth: true, points: [[14.6, 4.4], [15.4, 8.4], [18.6, 10.8], [21, 9], [19.6, 5.8], [16.9, 2.6]], back: [2.6, 3.4, 4, 4, 3.8, 3.4], wide: 1.5, tone: 'white' },
  { id: 'core', small: 'Start of the nerve', about: 'Thin fibres from the hair cells meet here.', in: 'shell', shape: 'oval', at: C, size: [2.1, 2.1], tone: 'straw' },
  { id: 'band', in: 'cavity', shape: 'pipe', points: band(0), wide: 0.55, tone: 'rose' },
  ...spots('marrow', 'bone', 'cream', 0.95, [[-2.8, 13], [-0.4, 13.2], [-2.9, 9.4], [-3, 6.6], [2.4, 13.9], [5.4, 13.7], [8, 12.7], [10, 11], [-2.6, -6], [-0.6, -8.2], [-2.9, -8.8], [-1.2, -11.2], [1.6, -10.4], [0.8, -13], [3.8, -12.6], [-2.8, -12.4], [9.9, -11.6]]),
  ...spots('fat', 'flesh', 'straw', 1.05, [[-8.6, 9], [-6.6, 10.2], [-8.4, 11.8], [-5.8, 12.6], [-7.4, 13.8], [-5.8, 8.4], [-7.6, -9.6], [-7.4, -11], [-5.6, -11.8], [-7.2, -13]]),
  ...[-13.4, -14.4, -15.4, -15.4].map((x, i) => ({ ...push(`push${i + 1}`, x), hide: true })),
  ...[-11.7, -9.8, -6, -2.2].map((x, i) => ({ ...push(`high${i + 1}`, x), hide: true })), // between those that are there already
  ...cells,
  { id: 'wayHigh', shape: 'arrow', points: [[13.2, 0.6], [14.6, -2.2], [17.4, -5.6], [20.6, -7.4], lane(-0.02, 0, 1, 0.25)[0]].map(pt), smooth: true, hide: true },
  { id: 'wayLow', shape: 'arrow', points: [[13.2, 0.6], [14.6, -2.2], [17.4, -5.4], [21, -7.2], ...lane(0.06, 0.5, 10, 0.5)].map(pt), smooth: true, hide: true },
  { id: 'way', shape: 'arrow', points: [[13.2, 0.6], [15, -1.6], [16.5, -4.4], [16.4, -6.6], [14.8, -7.5], [11.8, -7.3]], smooth: true, hide: true },
];
const go = (s, bump) => ({ drum: { points: drum(s) }, hammer: { points: hammer(s) }, anvil: { points: anvil(s) }, stirrup: { points: stirrup(s) }, stirrupHole: { points: stirrupHole(s) }, footRoom: { points: foot(s) }, round: { points: window(s) }, skinRoom: { points: behind(s) }, ...ride(bump), band: { points: band(s) } });
const at = (o) => Object.fromEntries(Object.entries(o).map(([id, x]) => [id, { points: arc(3, x) }]));
const book = (title, url) => ({ title: `OpenStax, ${title}`, url: `https://openstax.org/books/${url}` });
const picture = {
  v: 1, id: 'ear',
  checked: { on: '2026-12-25', sources: [
    book('Anatomy and Physiology 2e: 14.1 Sensory Perception', 'anatomy-and-physiology-2e/pages/14-1-sensory-perception'),
    book('College Physics 2e: 17.6 Hearing', 'college-physics-2e/pages/17-6-hearing'),
    book('Biology 2e: 36.4 Hearing and Vestibular Sensation', 'biology-2e/pages/36-4-hearing-and-vestibular-sensation')] },
  caption: 'An ear, cut open. Sound comes in from the left. On the right, a snail shell full of liquid.',
  simplified: 'Too big: inner parts, movements. Real waves are far longer. Not drawn: a third loop, bone round the cochlea. Its strip lies flat, with liquid above and below.',
  guess: { q: 'Sound pushes {drum} in. The bones pass the push on, and {stirrup} presses on the liquid in {shell}. What does {round} do at that moment?',
    options: ['It bulges out, into the air', 'It is pulled in, to the liquid', 'It stays flat, as it is'], answer: 0,
    because: "Liquid can't be squeezed, and bone doesn't give. So when {stirrup} pushes in, the soft strip gives way and passes the push on. Only {round} can make room: just a thin skin closes it.", after: 2 },
  parts: parts.map((p) => JSON.parse(JSON.stringify(p))),
  stages: [
    { do: 'Send a sound in', then: 'Pushes of air run down the ear canal', say: 'A bang shoves the air. Each bit of air shoves the next, like people in a queue.', show: ['push1', 'push2', 'push3'], change: at({ push1: -5.6, push2: -10, push3: -14.4 }) },
    { do: 'Let the push arrive', then: 'The round window bulges out', first: ['push1', 'push2', 'push3', 'push4'], show: ['push4', 'way'], change: { ...go(1, [0.8, -0.24, 0.12]), ...at({ push1: -2.2, push2: -6.6, push3: -11 }) } },
    { do: 'Let the push pass', then: 'All swings back. The round window goes in', say: 'Behind each push the air is thinner, so the eardrum comes back out. In and out, many times a second: that is sound.', first: ['push1', 'way'], hide: ['push1', 'way'], change: { ...go(-1, [-0.8, -0.24, 0.12]), ...at({ push2: -4.4, push3: -8.8, push4: -13.2 }) } },
    { do: 'Play a high note', then: 'A soft strip in the cochlea shakes near its start', say: 'A high note is quick pushes, close together. The strip is tight at its start, so quick pushes shake it there.', first: ['push2', 'push3', 'push4', ...HIGHS], show: [...HIGHS, 'wayHigh'], change: { ...go(1, HIGH), ...at({ push2: -4.1, push3: -7.9, push4: -13.6 }) }, lit: ['push2', 'push3', 'push4', ...HIGHS, 'cellsHigh'] },
    { do: 'Play a low note', then: 'Now the strip shakes near its far end', say: 'Far in, the strip is floppy. Slow pushes shake it there. So the place tells the brain how high the note is.', first: ['push2', 'push3', 'push4', 'high2', 'high3', 'wayHigh'], hide: ['push2', 'push3', 'push4', 'high2', 'high3', 'wayHigh'], show: ['wayLow'], change: ride(LOW), lit: ['high1', 'high4', 'cellsLow'] },
    { do: 'Tell the brain', then: 'Signals run along the hearing nerve', say: 'Where the strip shakes, tiny hairs on its cells bend. Each bend can set off a signal. The brain makes a sound of them.', hide: ['wayLow'], change: { signal: { go: 0.72 }, signal2: { go: 0.9 } }, lit: [] },
  ],
};
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(picture));
