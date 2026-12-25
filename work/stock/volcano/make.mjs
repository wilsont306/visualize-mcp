// node make.mjs [picture.json] : writes the volcano. x to the right, y up, the ground at 0; all outlines are of the cut.
// Sources (more in SOURCES.md): Physical Geology, chapter 11 Volcanism,
// https://raw.githubusercontent.com/paleolimbot/physical-geology/master/11-volcanism.Rmd ; USGS, Soda Bottle Volcano,
// https://pubs.usgs.gov/gip/19/downloads/Chapter_1/Activities/SodaBottle_volcano.pdf (read only as a search quoted it).
import { writeFileSync } from 'node:fs';
const r = (n) => +n.toFixed(2), both = (half) => [...half.map(([x, y]) => [r(-x), r(y)]), ...half.toReversed().map(([x, y]) => [r(x), r(y)])];
const HALF = [[9.1, 0], [7.5, 0.76], [5.9, 1.76], [4.35, 2.95], [3.15, 4.2], [2.3, 5.25], [1.7, 5.5]], RIM = 5.5;
/** The outside of the cone, so many times as large as at the start. */
const cone = (s) => both(HALF.map(([x, y]) => [x * s, y * s]));
const ASH = 1.14, LAVA = 1.25, TOP = 1.34; // after the first ash, over the lava, after the second ash
/** The lava on the slope: thick at the rim, thin where it ends. */
const run = (() => {
  const on = (s, less) => HALF.slice(3).map(([x, y]) => [x * s - less, y * s - less]);
  return [...both([[6.4, 2.3], [6.15, 2.75], ...on(LAVA, 0)]), ...both([[6.35, 2.15], ...on(ASH, 0.05)]).reverse()];
})();
const FOOT = -3.5; // where the vent begins: just under the chamber's roof, so that no part of the chamber counts as vent
const hole = (rim, s) => ({ vent: both([[1, FOOT], [1.05, 0.4], [1.15, r(rim - 1.75)]]), crater: both([[1.15, r(rim - 1.8)], [2 * s, rim], [2 * s + 0.6, rim + 1.2]]) });
const start = hole(RIM, 1), ashed = hole(r(RIM * ASH), ASH), lavaed = hole(r(RIM * LAVA), LAVA), topped = hole(r(RIM * TOP), TOP);
const plugged = (low, top) => both([...(low > 0.4 ? [[1.13, low], [1.14, low + 0.2]] : [[1.02, low], [1.05, 0.4]]), [1.15, top], [0.7, top + 0.45]]);
/** Magma that forces its way up through the cracks of the plug: wide below, to a point above. It rides up with the plug by 0.5. */
const cracks = [[[-0.72, 2.98], [-0.46, 3.24], [-0.62, 3.5], [-0.28, 4.05], [-0.42, 3.52], [-0.2, 3.27], [-0.3, 2.98]], [[0.34, 2.98], [0.42, 3.2], [0.24, 3.42], [0.5, 3.75], [0.42, 3.44], [0.62, 3.22], [0.6, 2.98]]].map((points, i) => ({ id: `crack${i + 1}`, in: 'plug', shape: 'path', points, hide: true, cut: true, tone: 'red' }));
/** The small cone on the slope. What is under the large one is not seen. */
const side = (top) => [[5.4, 0], [5.6, 0.45], [6.8, r(top - 0.13)], [7.05, top], [7.95, top], [8.2, r(top - 0.13)], [9.4, 0.45], [9.6, 0]];
const branch = [[0.8, -0.23], [3.6, 0.15], [6.2, 0.95], [7.5, 1.8], [7.5, 2.5]]; // set hard long ago: it ends a little over its small cone, and later ash buries it
const chamber = (s) => [[0, -6.6], [-2.2, -6.5], [-4.4, -6.05], [-5.7, -5.05], [-4.6, -4.05], [-2.2, -3.5], [0, -3.25], [2.2, -3.5], [4.6, -4.05], [5.7, -5.05], [4.4, -6.05], [2.2, -6.5]].map(([x, y]) => [r(x * s), r(-5 + (y + 5) * s)]);

// Bubbles: each one higher up is larger. Left and right in turn, as low as the ones below leave room.
const gas = [];
for (let i = 0; i < 14; i++) {
  const d = 0.2 * (1.3 / 0.2) ** (i / 13), wide = 1.03 - d / 2 - 0.06, x = i === 13 ? 0 : (i % 2 ? 1 : -1) * Math.min(wide, 0.16 + d * 0.62 + 0.3 * ((i * 7) % 5) / 5 * (1 - i / 13));
  let y = i ? gas[i - 1].at[1] : -3.35;
  while (gas.some((g) => Math.hypot(g.at[0] - x, g.at[1] - y) < (g.size[0] + d) / 2 + 0.12)) y += 0.02;
  gas.push({ id: `gas${i + 1}`, in: ['vent', 'mag'], shape: 'oval', at: [r(x), r(y)], size: [r(d), r(d)], hide: true, tone: 'sky' });
}
Object.assign(gas[13], { name: 'Gas bubbles', about: 'Mostly steam. High up less magma presses on them, so they swell.' });
const TORN = 0.364; // up to this share of the vent the magma still holds together when the froth bursts
const torn = FOOT + TORN * (RIM - 1.75 - FOOT), gone = gas.filter((g) => g.at[1] + g.size[0] / 2 > torn - 0.1).map((g) => g.id), left = gas.map((g) => g.id).filter((id) => !gone.includes(id));

const SHARD = [[0.1, 0.02], [0.45, -0.38], [0.97, -0.17], [1.3, -0.26], [1.15, 0.4], [0.73, 0.8], [0.54, 0.44], [0.17, 0.53]];
const shard = (x, y, s, flip) => SHARD.map(([a, b]) => [r(x + (a - 0.68) * s * (flip ? -1 : 1)), r(y + b * s)]);
const bits = [[0.45, 0.35, 0.58], [-0.48, 0.75, 0.5], [0.42, 1.25, 0.5], [-0.42, 1.7, 0.56], [0.5, 2.2, 0.42], [-0.45, 2.7, 0.46], [0.3, 3.15, 0.38]].map(([x, y, s], i) => ({ id: `bit${i + 1}`, in: 'jet', shape: 'path', points: shard(x, y, s, i % 2), deep: r(s * 0.7), tone: 'red' }));
const bombs = [[-3.5, 6.75, 0.62], [3.6, 6.5, 0.62], [-5.2, 5.7, 0.5], [5.5, 5.5, 0.5]].map(([x, y, s], i) => ({ id: `bomb${i + 1}`, shape: 'path', points: shard(x, y, s, i % 2), deep: r(s * 0.7), hide: true, tone: 'red' }));
const falling = [[4.4, 6.9, 0.42], [6.1, 7.4, 0.36], [7.9, 7.1, 0.42], [9.4, 7.5, 0.34], [5.5, 5.8, 0.36], [10.4, 6.2, 0.4], [6.6, 4.5, 0.34], [8.2, 4.5, 0.4], [10, 4.6, 0.34], [9.3, 3.3, 0.38], [11.3, 3.6, 0.34]].map(([x, y, s], i) => ({ id: `fall${i + 1}`, shape: 'path', points: shard(-x, y, s, i % 2), deep: r(s * 0.7), row: { n: 2, step: r(2 * x) }, hide: true, tone: 'grey' }));

/** One cloud: round humps along an outline, given as the places where two humps meet. */
const humps = (meet, high = 0.42) => meet.flatMap(([x, y], i) => {
  const [u, v] = meet[(i + 1) % meet.length], dx = u - x, dy = v - y, n = 7;
  return [...Array(n)].map((_, k) => { const a = (Math.PI * k) / n, along = (1 - Math.cos(a)) / 2, out = high * Math.sin(a); return [r(x + dx * along - dy * out), r(y + dy * along + dx * out)]; });
});
const top = [[-2.6, 8.75], [-4.3, 8.55], [-6.2, 8.8], [-7.9, 9.25], [-8.6, 10.2], [-7.4, 10.9], [-5.6, 11.35], [-3.5, 11.85], [-1.2, 12.15], [1.2, 12.1], [3.4, 11.8], [5.5, 11.4], [7.5, 10.95], [8.7, 10.1], [7.8, 9.2], [6, 8.75], [4.2, 8.6], [2.6, 8.75]];
const cloudy = [...humps(top).slice(0, -7), top.at(-1), [1.85, 8.2], [-1.85, 8.2]]; // it stands on the column
const column = both([[1.45, 4.5], [1.3, 5.5], [1.35, 6.4], [1.5, 7.4], [1.85, 8.2]]);
const flat = humps([...top, [0.9, 8.6], [-0.9, 8.55]]), high = flat.map(([x, y]) => [x, r(y + (y < 9 ? 0.75 : 0.5))]); // when no more comes up; over the higher mountain
const coat = (id, inside, s, tone, more) => ({ id, ...more, ...(inside ? { in: inside } : {}), shape: 'path', points: cone(s), round: 'standing', cut: true, tone });
const layers = ['coat2', 'coat1', 'run', 'lava1', 'ash1', 'lava2', 'ash2', 'lava3'], under = ['ground', 'bed1', 'bed2', 'soil'];
const bed = (id, high, low, tone, more) => ({ id, ...more, in: 'ground', shape: 'path', points: [...high.map((y, i) => [-12.6 + 4.2 * i, y]), ...low.map((y, i) => [-12.6 + 4.2 * i, y]).reverse()].map(([x, y]) => [r(x), y]), tone });
const parts = [
  { id: 'ground', shape: 'box', at: [0, -3.9], size: [25.2, 7.8], deep: 11.8, tone: 'straw' },
  bed('bed1', [-4.9, -4.7, -4.9, -5.2, -5.2, -4.9, -4.6], [-6.4, -6.7, -7, -6.9, -6.6, -6.5, -6.7], 'cream'),
  bed('bed2', [-1.8, -1.6, -1.7, -2, -1.9, -1.7, -1.5], [-2.9, -3.1, -3.4, -3.5, -3.2, -3, -3.2], 'cream', { small: 'Rock layers', about: 'Older than the volcano. Their weight presses on the magma.' }),
  bed('soil', [0, 0, 0, 0, 0, 0, 0], [-0.55, -0.5, -0.6, -0.6, -0.5, -0.55, -0.6], 'green'),
  { id: 'side', on: 'ground', shape: 'path', points: side(2.35), round: 'standing', tone: 'grey' },
  coat('coat2', null, 1, 'rose', { on: 'ground', with: 'side' }),
  coat('coat1', 'coat2', 1, 'rose'),
  { id: 'run', small: 'Lava flow', about: 'It ran out quietly, because most of its gas was gone.', hide: true, in: ['coat2', 'coat1'], shape: 'path', points: run, round: 'standing', cut: true, tone: 'red' },
  coat('lava1', 'coat1', 1, 'rose'),
  coat('ash1', 'lava1', 0.88, 'grey', { name: 'Ash layer', about: 'Ash and stones that fell from the cloud. What lies on top pressed them firm.' }),
  coat('lava2', 'ash1', 0.67, 'rose', { name: 'Lava layer', about: 'Lava that once ran down the outside and set hard.' }),
  coat('ash2', 'lava2', 0.46, 'grey'),
  coat('lava3', 'ash2', 0.29, 'rose'),
  { id: 'sill', small: 'Sill', about: 'Magma that squeezed in flat between rock layers and set hard.', in: ['ground', 'bed2'], shape: 'path', points: [[0.8, -2], [4, -2.2], [7.4, -2.1], [9.6, -1.7], [7.4, -1.5], [4, -1.65], [0.8, -1.4]], cut: true, tone: 'rose' },
  { id: 'dike', small: 'Dyke', about: 'A crack that magma filled. It never reached the top and set hard.', in: [...under, ...layers], shape: 'pipe', points: [[-3.2, -3.8], [-3.6, -1.6], [-4, 1.1]], wide: 0.42, cut: true, tone: 'rose' },
  { id: 'branch', name: 'Side vent', about: 'An old second way out. It built the small cone, then set hard.', in: ['ground', ...layers, 'side', 'bed1', 'bed2', 'soil'], shape: 'pipe', points: branch, wide: 0.6, smooth: true, cut: true, tone: 'rose' },
  { id: 'chamber', name: 'Magma chamber', about: 'Hot melted rock with gas in it, kilometres below the ground.', empty: true, in: [...under.slice(0, 3), 'dike'], shape: 'path', points: chamber(1), smooth: true, round: 'standing' },
  { id: 'feeder', empty: true, in: ['ground', 'bed1'], shape: 'pipe', points: [[-2.9, -7.8], [-2.5, -6.9], [-1.6, -5.9]], wide: 0.8 },
  { id: 'vent', name: 'Main vent', about: 'The way up, also called the conduit. After an eruption a plug shuts it.', empty: true, in: ['ground', 'branch', 'sill', ...layers, 'bed1', 'bed2', 'soil'], shape: 'path', points: start.vent, round: 'standing' },
  { id: 'crater', name: 'Crater', about: 'The bowl at the top, where the vent comes out.', empty: true, in: layers, shape: 'path', points: start.crater, round: 'standing' },
  { id: 'pool', in: 'chamber', shape: 'fill', level: 1, tone: 'red' },
  { id: 'feed', in: 'feeder', shape: 'fill', level: 1, tone: 'red' },
  { id: 'mag', in: 'vent', shape: 'fill', level: 0.2, tone: 'red' },
  { id: 'lake', in: 'crater', shape: 'fill', level: 0, tone: 'red' },
  { id: 'plug', small: 'Plug', about: 'Lava that set hard in the vent and shuts it, like a cork.', in: 'vent', shape: 'path', points: plugged(-2, RIM - 1.8), round: 'standing', cut: true, tone: 'rose' },
  ...cracks,
  ...gas,
  { id: 'jet', in: ['vent', 'crater', ...gone], hide: true, shape: 'path', points: both([[1.03, r(torn + 0.02)], [1.05, 0.4], [1.15, RIM - 1.8], [1.45, 4.5]]), round: 'standing', cut: true, tone: 'sky' },
  ...bits,
  { id: 'column', in: 'crater', hide: true, shape: 'path', points: column, round: 'standing', cut: true, tone: 'grey' },
  { id: 'cloud', on: 'column', name: 'Ash cloud', about: 'Hot gas with magma torn to tiny bits of glass and stone.', hide: true, shape: 'path', points: cloudy, round: 'all', deep: 5, tone: 'grey' },
  ...falling, ...bombs,
];
const ids = (list) => list.map(({ id }) => id), grown = { coat: (s, tone) => ({ points: cone(s), tone }) };
const stages = [
  { do: 'Let the magma climb', then: 'The old plug breaks. The higher the bubbles, the larger', show: [...ids(gas), ...ids(cracks)], lit: 'gas14', first: ['mag', 'plug'],
    change: { mag: { level: 0.961 }, plug: { points: plugged(RIM - 2.02, RIM - 1.3) } } },
  { do: 'Let the froth burst', then: 'Gas and torn magma shoot out as a cloud of ash', say: 'Near the top the bubbles crowd so close that the magma tears to bits. All the gas gets free at once and rushes out, as from a shaken bottle of cola.', show: ['jet', 'column', 'cloud', ...ids(bombs)], hide: ['plug', ...ids(cracks), ...gone], lit: ['cloud', 'column'], first: ['plug', ...gone],
    change: { plug: { points: plugged(RIM - 1.4, RIM - 0.68) }, mag: { level: TORN }, chamber: { points: chamber(0.93) } } },
  { do: 'Let the ash fall', then: 'It covers the cone all round: a new ash layer', say: 'It settles on every side, like snow. The chamber has given magma away, so it is a little smaller. The magma that comes now has little gas left.', show: ids(falling), hide: ['jet', 'column', ...ids(bombs), ...left], lit: 'coat1', first: ['jet', 'column', 'cloud', 'mag', ...ids(bombs), ...left],
    change: { mag: { level: 1 }, cloud: { points: flat }, coat1: grown.coat(ASH, 'grey'), coat2: grown.coat(ASH, 'grey'), vent: { points: ashed.vent }, crater: { points: ashed.crater }, side: { points: side(2.8) } } },
  { do: 'Let the rest flow out', then: 'Lava runs over the rim and down the slope', say: 'Cola that has gone flat does not foam: you can pour it. This magma lost its gas on the way up, so it just runs. Out here it is called lava.', show: 'run', hide: ['cloud', ...ids(falling)], lit: 'run', first: ['lake', 'crater', 'vent'],
    change: { lake: { level: 0.66 }, crater: { points: lavaed.crater }, vent: { points: lavaed.vent }, } },
  { do: 'Let the lava cool', then: 'It sets hard: a plug in the vent, a new lava layer outside', say: 'What was left in the crater sank back into the vent. There it hardens like candle wax. New magma from below fills the chamber again.', show: 'plug', lit: 'plug', first: ['lake'],
    change: { run: { tone: 'rose' }, lake: { level: 0 }, mag: { level: 0.21 }, plug: { points: plugged(-2, r(RIM * LAVA) - 1.8) }, chamber: { points: chamber(1) } } },
  { do: 'Wait, and let it erupt again', then: 'One more ash layer on top: the mountain has grown', say: 'It was all built like this, coat over coat, as a candle is made by dipping. That took tens of thousands of years or more. Books call it a composite volcano.', show: ['cloud', ...ids(falling)], hide: 'plug', lit: 'coat2', first: ['mag', 'plug', 'chamber'],
    change: { cloud: { points: high }, mag: { level: 1 }, plug: { points: plugged(r(RIM * LAVA - 2.02), r(RIM * LAVA - 1.3)) }, chamber: { points: chamber(0.93) }, coat2: grown.coat(TOP, 'grey'), vent: { points: topped.vent }, crater: { points: topped.crater }, side: { points: side(3.6) } } },
];
const picture = {
  v: 1, id: 'volcano', caption: 'A volcano, cut open from the top down to its magma.',
  simplified: 'Not to scale. A real vent is far thinner, most bubbles are tiny, the chamber lies kilometres down, slopes are gentler, and one eruption adds far less.',
  guess: { q: 'The magma in {chamber} holds dissolved gas. When it climbs up {vent}, where are its gas bubbles largest?', options: ['Down in {chamber}', 'Halfway up {vent}', 'Near the top of {vent}', 'The same size everywhere'], answer: 2,
    because: 'Shut cola has no bubbles. Open it: they come and swell. Magma does the same: the higher it climbs, the less presses on it. Each bubble grows, and the growing bubbles drive the magma up.', after: 1 },
  parts, stages,
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), JSON.stringify(picture));
console.log(parts.length, 'parts,', parts.reduce((n, p) => n + (p.row?.n ?? 1), 0), 'things; cloud', cloudy.length, 'points; bubbles gone', gone.length, gas.at(-1).at, gas.at(-1).size, 'top of magma', r(FOOT + 0.961 * (RIM - 1.75 - FOOT)));
