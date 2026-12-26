// node make.mjs [picture.json] : writes the Earth's layers. In the ball 1 unit = 1000 km, its middle at 0,0; in the block 1 unit = 10 km, so 100 times as large.
// Where the facts come from: SOURCES.md
import { writeFileSync } from 'node:fs';
const r2 = (n) => +n.toFixed(2), at = (deg, r) => [r2(r * Math.cos((deg * Math.PI) / 180)), r2(r * Math.sin((deg * Math.PI) / 180))];
const R = 6.38, CORE = 3.48, INNER = 1.2; // radii: 6378 km; 2900 less; 2400 / 2
const ids = (list) => list.map((p) => p.id);

// The crust, all round: a thin floor under the sea, thick where there is a continent, which stands out of the sea. Far too thick here.
const LAND = [[74, 24, -12], [122, 13, 8], [187, 20, -6], [250, 11, 8], [345, 13, 14]]; // middle, half width, and how far it drifts, all in degrees; 1 degree is 111 km
const FLOOR = R - 0.1, UNDER = R - 0.38; // the ocean floor, and what is under it
const THICK = 0.72, MID = R - 0.22; // a continent: from 0.14 over the sea to 0.2 under the ocean crust
/** One continent: a bent strip. All are strips of one width, so that they go by the same name from near, however they are turned. */
const continent = ([m, h, d], after) => {
  const n = Math.round(h / 2.5), end = 1.6, up = 0.09; // the first and the last bit rise outwards: that slants the coasts, for an end is cut square across its line
  return [at(m + d * after - h, MID + up), ...Array.from({ length: n + 1 }, (_, i) => at(m + d * after - h + end + (2 * (h - end) * i) / n, MID)), at(m + d * after + h, MID + up)];
};
const lands = LAND.map((q, i) => ({ id: `land${i + 1}`, ...(i ? {} : { small: 'Continent', about: 'Thick, light crust. It rides on the mantle like a raft.' }), in: ['sea', 'crust', 'mantle'], shape: 'pipe', points: continent(q, 0), wide: THICK, deep: 2.2, cut: true, tone: 'grey' }));
const drift = LAND.map(([m, h, d], i) => { const s = Math.sign(d), a = m + d - s * 3; return { id: `drift${i + 1}`, hide: true, shape: 'arrow', points: Array.from({ length: 9 }, (_, k) => at(a - s * (i === 4 ? 27 : 9) + (s * 18 * k) / 8, R + 0.75)) }; });

/** One round of flow: up at one angle, along the top, down at the other, back along the bottom. Finely stepped. */
const loop = (up, down, low, high) => {
  const pts = [], mid = (low + high) / 2, half = (high - low) / 2, c = (up + down) / 2, w = (down - up) / 2;
  for (let i = 0; i < 48; i++) { // a round-cornered frame, bent round the middle of the Earth
    const a = Math.PI + (i / 48) * 2 * Math.PI, q = (v) => Math.sign(v) * Math.abs(v) ** 0.62;
    pts.push(at(c + w * q(Math.cos(a)), mid + half * q(-Math.sin(a))));
  }
  return [...pts, pts[0]];
};
/** The place at a share of the way round, and the piece of the way between two shares. */
const walk = (pts, share) => {
  const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), all = len.reduce((a, b) => a + b);
  let left = (((share % 1) + 1) % 1) * all, i = 0;
  while (left > len[i] && i < len.length - 1) left -= len[i++];
  const t = left / len[i];
  return [r2(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t), r2(pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t)];
};
const around = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
const piece = (pts, from, to, n) => Array.from({ length: n + 1 }, (_, i) => walk(pts, from + ((to - from) * i) / n));

// The mantle: three places where hot rock goes up, three where a cold plate goes down, a round of flow on either side of each.
const UP = [102, 220, 322], DOWN = [43, 161, 271];
const CELLS = [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3]].map(([u, d]) => [UP[u], d === 3 ? DOWN[0] + 360 : DOWN[d]]).map(([u, d]) => { const s = Math.sign(d - u) * 7; return loop(u + s, d - 1.4 * s, CORE + 0.53, R - 1.1); });
// The iron: three pairs of rounds.
const IRON = [0, 1, 2].flatMap((i) => [[90 + 120 * i, 90 + 120 * i - 60], [90 + 120 * i, 90 + 120 * i + 60]]).map(([u, d]) => { const s = Math.sign(d - u) * 9; return loop(u + s, d - s, INNER + 0.6, CORE - 0.55); });
const CREEP = 2; // 2000 km in 50 million years: 4 cm a year
const START = [0.03, 0.36, 0.62, 0.06, 0.04, 0.33], RUN = [0.05, 0.05, 0.4];

const SWIRL = 0.6; // how much of a round the iron's paint goes. The real way is not known from a source that could be read: SOURCES.md
const TURN = [1, 4, 5]; // the rounds of iron that carry paint: they don't all turn the same way
const path = (id, way) => ({ id, shape: 'line', points: way, hide: true });
const paint = (id, on, size, more) => ({ id, ...more, shape: 'oval', along: on, size: [size, size], row: { n: 1 }, cut: false, tone: 'green' });
const rocks = CELLS.map((way, i) => paint(`rock${i + 1}`, `cell${i + 1}`, 0.68, { go: START[i], in: 'mantle', ...(i ? {} : { small: 'Painted rock', about: 'Solid all the time. It moves with the rock round it.' }) }));
const irons = RUN.map((go, i) => paint(`drop${i + 1}`, `turn${i + 1}`, 0.7, { go, in: ['outer', 'iron'], ...(i ? {} : { small: 'Painted iron', about: 'It swirls with the liquid round it.' }) }));
const trail = (id, way, go, by, gap) => ({ id, hide: true, shape: 'arrow', points: piece(way, go, go + by - gap / around(way), Math.ceil(24 * by)) });
const share = (way) => CREEP / around(way);
const crept = rocks.map((p, i) => trail(`crept${i + 1}`, CELLS[i], START[i], share(CELLS[i]), 0.5));
const ran = irons.map((p, i) => trail(`ran${i + 1}`, IRON[TURN[i]], RUN[i], SWIRL, 0.48));

const hot = UP.map((deg, i) => ({ id: `hot${i + 1}`, ...(i === 1 ? { small: 'Hot rock', about: 'Still solid, but warmer and lighter than the rock round it.' } : {}), in: 'mantle', shape: 'pipe', points: [at(deg, CORE), at(deg, CORE + 1.2), at(deg, UNDER)], wide: 0.6, cut: false, hide: true, tone: 'red' }));
// A cold plate is the ocean crust itself: as thick, in the same place, and then it bends down under the next continent. It hangs together, so it slides along as a whole.
const BENDS = [[29, 1, 1.6], [149, 1, 0.5], [284, -1, 0.8]]; // where it begins to bend, to which side it goes down, and how much of the floor before that belongs to it
const STEEP = 62, TURN_IN = 1.1, LONG = [2.1, 2.9]; // how steep it gets, over what length, and how long the piece under the crust is, before and after
const plate = ([deg, s, run], down) => {
  const pts = [], N = 16, all = run + down, fine = 400;
  let a = 0, r = (FLOOR + UNDER) / 2;
  const back = (run / r) * 57.3;
  for (let i = 0; i <= fine; i++) {
    const l = (all * i) / fine - run, dip = (Math.max(0, Math.min(1, l / TURN_IN)) * STEEP * Math.PI) / 180, d = all / fine;
    if (i % (fine / N) === 0) pts.push(at(deg + s * (a - back), r));
    a += ((Math.cos(dip) * d) / r) * 57.3; r -= Math.sin(dip) * d;
  }
  return pts;
};
const cold = BENDS.map((q, i) => ({ id: `slab${i + 1}`, ...(i === 0 ? { small: 'Cold plate', about: 'Crust with stiff mantle under it. It has cooled, so it is heavy and sinks.' } : {}), in: ['crust', 'mantle'], shape: 'pipe', points: plate(q, LONG[0]), wide: r2(FLOOR - UNDER), deep: 0.8, cut: true, hide: true, tone: 'violet' }));
const flow = CELLS.map((way, i) => ({ id: `flow${i + 1}`, hide: true, shape: 'arrow', points: piece(way, -0.12, 0.42, 24) }));
const turns = IRON.map((way, i) => ({ id: `flowing${i + 1}`, hide: true, shape: 'arrow', points: piece(way, -0.1, 0.62, 16) }));

// The block: 60 km deep, all heights in one scale. Sea level at its TOP.
const X = 8.1, W = 5.6, TOP = 2.9, FOOT = -3.1, Y = (km) => r2(TOP - km / 10), E = r2(X + W);
const coast = [[X + 2.7, 0.2], [X + 3.0, 1], [X + 3.5, 3.6], [X + 4, 4], [E, 4]];
const hills = [[X, -1.4], [X + 0.4, -2.2], [X + 0.75, -1.6], [X + 1.15, -3], [X + 1.55, -1.4], [X + 2.1, -0.6], [X + 2.7, 0.2]];
const y = (list) => list.map(([a, km]) => [r2(a), Y(km)]);
const block = [
  { id: 'block', name: 'Stiff mantle', about: 'The stiff top of the mantle. It sticks to the crust: together they are a plate.', shape: 'path', points: y([...hills, ...coast, [E, 60], [X, 60]]), deep: 3.2, tone: 'rose' },
  { id: 'floor', name: 'Ocean crust', about: 'Under the sea it is only 5 to 10 km thick, and of heavier rock.', in: 'block', shape: 'path', points: y([[X + 2.9, 6], [X + 3.0, 1], ...coast.slice(2), [E, 11], [X + 3.6, 11]]), tone: 'violet' },
  { id: 'land', name: 'Continental crust', about: 'What we live on: mostly 30 to 50 km thick, more under high mountains.', in: 'block', shape: 'path', points: y([...hills, [X + 3.0, 1], [X + 3.5, 3.6], [X + 3.5, 11], [X + 3.0, 21], [X + 2.2, 34], [X + 1.2, 39], [X, 37]]), tone: 'grey' },
  { id: 'water', small: 'Sea', about: 'It fills the low places, where the crust is thin.', on: 'block', shape: 'path', points: y([[X + 2.7, 0.2], [E, 0.2], [E, 4], [X + 4, 4], [X + 3.5, 3.6], [X + 3.0, 1]]), deep: 3.2, tone: 'blue' },
];
const from = (after) => { const [m, h, d] = LAND[4]; return [at(m + h - 2 + d * after + 2, R + 0.25), [r2(X - 0.12), TOP], [r2(X - 0.12), FOOT], at(m + h - 2 + d * after - 2, R + 0.25)]; }; // it begins at a coast, and goes along with it
const zoom = { id: 'zoom', shape: 'path', points: from(0), deep: 0.1, tone: 'sky' };

// The magnet: field lines of a dipole that leans a little, from the edge of the core out and back.
const LEAN = 10, field = [1.2, 1.46].flatMap((L, k) => [1, -1].map((s) => {
  const top = Math.acos(Math.sqrt((CORE + 0.12) / R / L)), n = 24;
  return { id: `field${k + 1}${s > 0 ? 'r' : 'l'}`, hide: true, shape: 'arrow', points: Array.from({ length: n + 1 }, (_, i) => { const a = -top + (2 * top * i) / n, rr = R * L * Math.cos(a) ** 2; return at(s > 0 ? (a * 180) / Math.PI - LEAN : 180 - (a * 180) / Math.PI - LEAN, rr); }) };
}));

// The way down, layer by layer.
const way = (id, from, to) => ({ id, hide: true, shape: 'arrow', points: [[from, 0], [(from + to) / 2, 0], [to, 0]] });
const ways = [way('down1', R - 0.1, CORE + 0.05), way('down2', CORE - 0.05, INNER + 0.05), way('down3', INNER - 0.05, 0)];

const parts = [
  { id: 'sea', shape: 'oval', at: [0, 0], size: [2 * R, 2 * R], tone: 'blue' },
  { id: 'crust', name: 'Crust', about: 'The hard skin of rock. Here in the ball it is drawn far too thick.', in: 'sea', shape: 'oval', at: [0, 0], size: [2 * FLOOR, 2 * FLOOR], tone: 'violet' },
  { id: 'mantle', name: 'Mantle', about: 'Hot, solid rock, 2900 km thick. Over four fifths of the Earth’s volume.', in: 'crust', shape: 'oval', at: [0, 0], size: [2 * UNDER, 2 * UNDER], tone: 'rose' },
  ...lands,
  { id: 'outer', name: 'Outer core', about: 'Mostly liquid iron, about 2300 km thick and hotter than 3500 °C.', empty: true, in: 'mantle', shape: 'oval', at: [0, 0], size: [2 * CORE, 2 * CORE] },
  { id: 'iron', in: 'outer', shape: 'fill', level: 1, tone: 'straw' },
  { id: 'inner', name: 'Inner core', about: 'A solid ball, mostly iron. All that presses on it keeps it from melting.', in: ['outer', 'iron'], shape: 'oval', at: [0, 0], size: [2 * INNER, 2 * INNER], cut: false, tone: 'cream' },
  ...hot, ...cold, ...CELLS.map((way, i) => path(`cell${i + 1}`, way)), ...TURN.map((n, i) => path(`turn${i + 1}`, IRON[n])), ...rocks, ...irons, ...crept, ...ran, ...flow, ...turns, zoom, ...block, ...field, ...drift, ...ways,
];
const go = (list, from, by) => Object.fromEntries(list.map((p, i) => [p.id, { go: r2(from[i] + by(i)) }]));
const stages = [
  { do: 'Wait fifty million years', then: 'Both moved: the solid rock crept, the iron swirled', show: [...ids(crept), ...ids(ran)], change: { ...go(rocks, START, (i) => share(CELLS[i])), ...go(irons, RUN, () => SWIRL) } },
  { do: 'See what drives the rock', then: 'Hot rock rises from the bottom, cold plates sink', say: 'Like soup on a stove. The core heats the rock at the bottom: it swells, gets lighter and rises. Near the top it cools and sinks again. Books call this convection.',
    hide: [...ids(crept), ...ids(ran), ...ids(rocks), ...ids(irons)], show: ids([...hot, ...cold, ...flow]), lit: ids([...hot, ...cold]), first: ids(hot) },
  { do: 'See the crust move', then: 'The continents drift, a few centimetres a year', say: 'They did so all the while. Where plates part, hot rock wells up and new sea floor fills the gap. Where a plate sinks, old floor goes down with it: that sea gets narrower.',
    hide: ids(flow), show: ids(drift), lit: ids(lands), change: { ...Object.fromEntries(lands.map((p, i) => [p.id, { points: continent(LAND[i], 1) }])), ...Object.fromEntries(cold.map((p, i) => [p.id, { points: plate(BENDS[i], LONG[1]) }])), zoom: { points: from(1) } } },
  { do: 'See what the iron does', then: 'The swirling iron makes the Earth a magnet', say: 'The inner core heats the iron, so it turns over as well. Iron carries electric current, and when it moves it makes a magnetic field. That field turns the needle of a compass.',
    hide: [...ids(block), 'zoom', ...ids(drift)], show: [...ids(turns), ...ids(field)], lit: 'iron' },
  { do: 'Go down at 100 km an hour', then: 'Crust: under half an hour. Mantle: 29 hours', say: 'The outer core takes 23 hours more, the inner core 12. In under three days you would be in the middle. Under the sea the crust would be behind you in about five minutes.',
    hide: [...ids(turns), ...ids(field), ...ids(hot), ...ids(cold)], show: [...ids(block), 'zoom', ...ids(ways)], lit: [] },
];
const picture = {
  v: 1, id: 'earth-layers',
  checked: { on: '2026-12-26', sources: [
    { title: "Physical Geology, chapter 3: Earth's Interior", url: 'https://paleolimbot.github.io/physical-geology/earths-interior.html' },
    { title: 'OpenStax, Astronomy 2e: 8.1 The Global Perspective', url: 'https://openstax.org/books/astronomy-2e/pages/8-1-the-global-perspective' },
    { title: 'OpenStax, Astronomy 2e: 8.2 Earth’s Crust (how the plates move)', url: 'https://openstax.org/books/astronomy-2e/pages/8-2-earths-crust' },
  ] },
  caption: 'The Earth, cut in half through its middle. Beside it a piece of its skin, 100 times larger.',
  simplified: 'The ball’s crust, sea and plates are much too thick. The inner core is not cut. Real flow is less tidy, the iron’s way not to scale. Field lines are invisible.',
  guess: { q: '{mantle} is solid rock, {outer} is mostly liquid iron. The small circles are paint. Which paint has moved after fifty million years?', options: ['Only the paint in {outer}', 'Only the paint in {mantle}', 'The paint in both', 'Neither'], answer: 2,
    because: 'Rock can be solid and still creep. Toy putty snaps if you pull it fast, but left alone it sags. The rock of {mantle} creeps some centimetres a year. The iron in {outer} is liquid, so it swirls.', after: 1 },
  parts, stages,
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), JSON.stringify(picture));
console.log(parts.length, 'parts;', 'rounds of', CELLS.map((c) => r2(around(c))).join(' '));
