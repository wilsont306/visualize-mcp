// node make.mjs [picture.json] : writes the earthquake. x to the right, y up, the ground at 0; one unit is about a kilometre deep down.
// Sources: see SOURCES.md. Every place in the rock is moved by `to`: so the ground, the layers, the road and what stands on it bend and spring together.
import { writeFileSync } from 'node:fs';
const r2 = (v) => { const n = Math.round(v * 100) / 100; return n === 0 ? 0 : n; };
const all = (points) => points.map((p) => p.map(r2));
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// ---- The fault slants down to the right at 45 degrees: it leaves the ground at T, and what lies over it (right) is the hanging wall
const [L, R, BOTTOM, T, DEEP] = [-13, 14, -15.1, -5, 10];
const HALF = 0.22; // half the thickness of the fault
const on = (y) => T - y; // the fault's x at a height
const Q = Math.SQRT1_2;
const FOCUS = [2, -7];
/** How far each side has gone along the fault: slip, all of it alike; bent, only far from the fault, nothing at it. */
const REST = { slip: 0, bent: 0 }, BENT = { slip: 0, bent: 1 }, SLID = { slip: 1, bent: 0 }, AGAIN = { slip: 1, bent: 1 };
const D = 1; // each side by so much; the two against each other by twice as much
function to([x, y], side, { slip, bent }) {
  // all of it at the outer side, nothing at the fault
  const share = (at) => Math.tanh((Math.abs(at - on(y)) * Q) / 2.6);
  const u = side * D * (slip + (bent * share(x)) / share(side < 0 ? L : R));
  return [x - u * Q, y + u * Q];
}
const SIDES = { foot: -1, hang: 1 };
const edge = (k, y) => on(y) + SIDES[k] * (HALF * Math.SQRT2 - 0.02); // a hair under the fault, so that no slit is seen
/** A line that was level at height y, from the outside of a block to the fault. */
const level = (k, y, s, n = 12) => {
  const a = edge(k, y), b = k === 'foot' ? L : R;
  // closer together near the fault, where it bends most
  return range(0, 1, n).map((t) => to([a + (b - a) * t ** 1.6, y], SIDES[k], s));
};
const ends = (k) => (k === 'foot' ? L : R);
/** A block: its ground, its outer side, and a level bottom. */
const block = (k, s) => {
  const down = range(0, BOTTOM - 2, 60).map((y) => to([ends(k), y], SIDES[k], s));
  const side = range(down[0][1], BOTTOM, 6).slice(1).map((y) => { const i = down.findIndex((q) => q[1] <= y), [a, b] = [down[i - 1], down[i]]; return [a[0] + ((b[0] - a[0]) * (a[1] - y)) / (a[1] - b[1]), y]; });
  return all([...level(k, 0, s), ...side, [edge(k, BOTTOM), BOTTOM]]);
};
const bed = (k, high, low, s) => all([...level(k, high, s), ...level(k, low, s).reverse()]);
/** The height of the ground at a place that has already moved. */
const ground = (k, x, s) => { const line = level(k, 0, s, 60).sort((a, b) => a[0] - b[0]); const i = Math.max(1, Math.min(line.length - 1, line.findIndex((p) => p[0] >= x))); const [a, b] = [line[i - 1], line[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };

// ---- What stands on the ground: [x, width, height], moved with the ground under it and as steep as it
const place = (k, x, s) => { const [px, py] = to([x, 0], SIDES[k], s), e = 0.3; const [a, b] = [ground(k, px - e, s), ground(k, px + e, s)]; return { px, py, a: Math.atan2(b - a, 2 * e) }; };
const set = (k, x, shape, s, lean = 0) => { const { px, py, a } = place(k, x, s); const t = a * 0.8 + lean; return all(shape.map(([u, v]) => [px + u * Math.cos(t) - v * Math.sin(t), py + u * Math.sin(t) + v * Math.cos(t)])); };
const HOUSE = { body: [[-0.8, -0.02], [-0.8, 1.05], [0.8, 1.05], [0.8, -0.02]], roof: [[-1.02, 1.05], [0, 1.85], [1.02, 1.05]], stack: [[0.38, 1.6], [0.38, 2.15], [0.68, 2.15], [0.68, 1.35]] };
const TREE = { trunk: [[-0.13, 0], [-0.13, 0.7], [0.13, 0.7], [0.13, 0]], crown: [[-0.62, 0.65], [0, 2.1], [0.62, 0.65]] };

// ---- Waves: rings round the focus, one piece on each side of the fault. Every point keeps its angle in all steps, so a ring stays a
// ring on its way. What would be out of the block lies on its edge: there the ring has nothing left to show, and it is never open in the rock.
const W = 0.5, NEAR = HALF + 0.015; // a ring ends so far from the middle of the fault: it touches it
const RIM = 0.02;
function pressed(k, [x, y]) {
  const h = Math.max(BOTTOM + RIM, Math.min(SIDES[k] * D * Q - RIM, y)), beside = on(h) + SIDES[k] * NEAR * Math.SQRT2;
  // Under the lower ground the ring stays at the fault: there it is pressed towards the focus, and not straight down.
  const near = k === 'foot' && y > h ? FOCUS[0] + ((x - FOCUS[0]) * (h - FOCUS[1])) / (y - FOCUS[1]) : x;
  const across = Math.max(L + D * Q + RIM, Math.min(R - D * Q - RIM, near));
  return [k === 'hang' ? Math.max(beside, across) : Math.min(beside, across), h];
}
function arc(k, radius, wide = W) {
  const run = (q) => range(-1, 1, 48).map((t) => {
    // from one end at the fault to the other, seen from the middle of this side
    const half = Math.acos(Math.min(1, NEAR / q)), a = Math.PI / 4 + (k === 'foot' ? Math.PI : 0) + t * half;
    return pressed(k, [FOCUS[0] + q * Math.cos(a), FOCUS[1] + q * Math.sin(a)]);
  });
  return all([...run(radius), ...run(radius - wide).reverse()]);
}
// How far each has come in steps 3, 4 and 5; P 1.73 times as far as S. In step 5 all of them are out of the block.
const SMALL = 0.15; // they begin as the same rings, so small that the focus hides them
const FRONT = { p1: [5.6, 7.85, 11.25], p2: [4.3, 6.55, 9.95], s1: [3.23, 4.54, 7.75], s2: [1.93, 3.24, 6.45] };
const rings = Object.entries(FRONT).flatMap(([id, radii]) => ['foot', 'hang'].map((k) => ({ id: `${id}${k[0]}`, k, at: [arc(k, radii[0] * SMALL, W * SMALL), ...radii.map((q) => arc(k, q))] })));

const own = (id) => (id[0] === 'p'
  ? { tone: 'blue', ...(id === 'p1h' && { name: 'P-wave', about: 'Pushes and pulls the rock, like a jolt along a spring.' }) }
  : { tone: 'violet', ...(id === 's1f' && { name: 'S-wave', about: 'Shakes the rock from side to side, like a flicked rope.' }) });

const beds = [['turf', 0, -0.55, 'green'], ['bed1', -2.1, -3.6, 'cream'], ['mark', -5, -6.5, 'grey'], ['bed3', -8, -9.6, 'cream'], ['bed4', -11.2, -12.5, 'rose']];
const blocks = ['foot', 'hang'].flatMap((k) => [
  { id: k, name: k === 'foot' ? 'Footwall' : 'Hanging wall', about: k === 'foot' ? 'The block under the slanting fault.' : 'The block over the slanting fault. Miners gave it this name.', shape: 'path', points: (s) => block(k, s), deep: DEEP, tone: 'straw' },
  ...beds.map(([id, a, b, tone]) => ({ id: `${id}${k[0]}`, ...(id === 'mark' && k === 'foot' && { name: 'Rock layer', about: 'Once it was one flat sheet that went right across the fault.' }), in: k, shape: 'path', points: (s) => bed(k, a, b, s), deep: DEEP, tone })),
]);
const strip = (a, b, w = HALF) => { const q = w * Math.SQRT2; return all([[on(a) - q, a], [on(a) + q, a], [on(b) + q, b], [on(b) - q, b]]); };
const inside = (k) => [k, ...beds.map(([id]) => id + k[0])];
const star = ([x, y], big) => all(range(0, 15, 15).map((i) => { const a = Math.PI / 2 + (i * Math.PI) / 8, q = i % 2 ? big * 0.55 : big; return [x + q * Math.cos(a), y + q * Math.sin(a)]; }));

/** A road over the land, behind the cut and across the fault. */
const road = (k, s) => { const a = level(k, 0, s, 12); return all([...a.map(([x, y]) => [x, y + 0.1]), ...a.map(([x, y]) => [x, y - 0.02]).reverse()]); };
const moving = [
  ...blocks,
  ...['foot', 'hang'].map((k) => ({ id: `road${k[0]}`, on: k, shape: 'path', points: (s) => road(k, s), back: 7.5, deep: 1.3, tone: 'grey' })),
  { id: 'fault', name: 'Fault', about: 'A crack between two blocks that are pushed against each other.', shape: 'path', points: (s) => { const [b] = strip(BOTTOM, 0), q = HALF * Math.SQRT2, high = (k) => to([edge(k, 0), 0], SIDES[k], s)[1]; return all([b, [on(BOTTOM) + q, BOTTOM], [on(high('hang')) + q, high('hang')], [on(high('foot')) - q, high('foot')]]); }, deep: DEEP, tone: 'rose' },
];
const DOWN = -13.2, THIN = HALF; // so far down it slips: below that the fault keeps its colour, and its name points there
const BUMPS = [-2.5, -4.6, -7, -9.3, -11.3];
const still = [
  { id: 'break', in: 'fault', shape: 'path', points: strip(FOCUS[1] - 0.4, FOCUS[1] + 0.4, THIN), deep: DEEP, hide: true, tone: 'red' },
  ...BUMPS.map((y, i) => ({ id: `bump${i + 1}`, ...(i === 2 && { small: 'Bump' }), ...(i === 2 && { about: 'Holds the two sides together. Books call it an asperity.' }), in: ['fault', ...inside('foot'), ...inside('hang')], shape: 'oval', at: [r2(on(y)), y], size: [0.75, 0.75], deep: 0.5, tone: 'red' })),
];
const stand = [];
const house = (id, k, x, back) => { for (const [part, tone] of [['body', 'white'], ['roof', 'red'], ['stack', 'grey']]) stand.push({ id: `${id}${part}`, k, x, form: HOUSE[part], part, home: id, tone, back }); };
const tree = (id, k, x, back) => { for (const [part, tone] of [['trunk', 'straw'], ['crown', 'green']]) stand.push({ id: `${id}${part}`, k, x, form: TREE[part], part, tone, back }); };
house('h1', 'foot', -9.8); house('h2', 'hang', 8.06); house('h3', 'hang', 11.7, 5);
tree('t1', 'foot', -7.6); tree('t2', 'hang', 13.36); tree('t3', 'foot', -12.1, 4.5);

const S = [REST, BENT, SLID, SLID, SLID, SLID, AGAIN];
const depth = (p) => (p.part === 'body' ? 1.4 : p.part === 'roof' ? 1.7 : p.part === 'stack' ? 0.35 : p.part === 'trunk' ? 0.3 : 1.2);
const epi = [FOCUS[0], ground('hang', FOCUS[0], SLID)];
const pin = [[0, 0], [0.16, 0.5], [0.62, 1.15], [0.68, 1.5], [0.5, 1.9], [0.2, 2.08], [-0.2, 2.08], [-0.5, 1.9], [-0.68, 1.5], [-0.62, 1.15], [-0.16, 0.5]].map(([x, y]) => [epi[0] + x, epi[1] + y]);
/** Where a ball of this size round the focus meets the ground: a ring round the epicentre. */
const reach = (q) => Math.sqrt(q * q - (epi[1] - FOCUS[1]) ** 2);
/** A ring on the ground: a rounded ridge of this radius, and the hole in it. */
function ridge(a, high, wide) {
  const w = Math.min(wide, a / 2), h = (high * w) / wide, s = 0.36 * w;
  const slope = (from, to) => range(0, 1, 4).map((t) => [from + (to - from) * (1 - Math.cos((t * Math.PI) / 2)), h * Math.sin((t * Math.PI) / 2)]);
  const both = (half) => all([...half.map(([x, y]) => [epi[0] - x, epi[1] + y]), ...half.map(([x, y]) => [epi[0] + x, epi[1] + y]).reverse()]);
  const inner = slope(a - w, a - w + s).slice(1, -1);
  return { body: both(slope(a, a - s)), hole: both([[a - w, -0.02], ...inner, [a - w + s, h + 0.01]]) };
}
const ring = (id, { body, hole }, tone, more) => [
  { id, shape: 'path', points: body, round: 'standing', cut: true, hide: true, tone, ...more },
  { id: `${id}hole`, in: id, empty: true, shape: 'path', points: hole, round: 'standing' },
];
// The first surface wave appears where the front house begins, so that one doesn't lean before it is there. In the end the house stands between the
// first and the second. No other house stands within: on the page the hole of a ring would hide the feet of what is behind it.
const ROLL = [0.42, 0.75], rolls = ['roll1', 'roll2', 'roll3'], born = [4.5, 1.6, 0.2].map((a) => ridge(a, ...ROLL));
const rolled = Object.fromEntries([7.2, 4.3, 1.4].flatMap((a, i) => { const { body, hole } = ridge(a, ...ROLL); return [[rolls[i], { points: body }], [`${rolls[i]}hole`, { points: hole }]]; }));
const parts = [
  ...moving.map((p) => ({ ...p, points: p.points(REST) })),
  ...still,
  ...rings.map(({ id, k, at }) => ({ id, in: inside(k), shape: 'path', points: at[0], deep: 0.5, hide: true, ...own(id) })),
  { id: 'focus', name: 'Focus', about: 'Here the fault began to slip. Books also say hypocentre.', in: ['fault', ...inside('foot'), ...inside('hang')], shape: 'path', points: star(FOCUS, 0.86), deep: 0.6, hide: true, tone: 'red' },
  ...ring('gp', ridge(reach(FRONT.p1[1]), 0.14, 0.6), 'blue'),
  ...rolls.flatMap((id, i) => ring(id, born[i], 'green', i ? {} : { small: 'Surface wave', about: 'Rolls over the land like a wave over water.' })),
  { id: 'plumb', shape: 'line', points: all([[FOCUS[0], FOCUS[1] + 0.9], [epi[0], epi[1] - 0.1]]), hide: true },
  { id: 'epi', name: 'Epicentre', about: 'The place on the ground straight above the focus.', shape: 'path', points: all(pin), round: 'standing', hide: true, tone: 'red' },
  ...stand.map(({ id, k, x, form, part, tone, back }) => ({ id, ...(part === 'body' || part === 'trunk' ? { on: k } : { with: id.slice(0, 2) + (part === 'crown' ? 'trunk' : 'body') }), shape: 'path', points: set(k, x, form, REST), deep: depth({ part }), ...(back && { back }), tone })),
  { id: 'pushL', shape: 'arrow', points: [[-16.2, -7], [-13.6, -7]], hide: true },
  { id: 'pushR', shape: 'arrow', points: [[17.2, -7], [14.6, -7]], hide: true },
];
/** What moves on the way to stage n. */
const fallen = (p, n) => n >= 5 && p.id === 'h2stack'; // what fell stays down, and what leans goes on leaning
const shape = (p, n) => (fallen(p, n) ? set('hang', 10.45, [[-0.38, 0], [-0.38, 0.3], [0.28, 0.3], [0.38, 0]], S[n]) : set(p.k, p.x, p.form, S[n], tilt(p, n)));
const moves = (n) => Object.fromEntries([...moving.map((p) => [p.id, p.points(S[n]), p.points(S[n - 1])]), ...stand.map((p) => [p.id, shape(p, n), shape(p, n - 1)])].filter(([, a, b]) => JSON.stringify(a) !== JSON.stringify(b)).map(([id, points]) => [id, { points }]));
const tilt = (p, n) => (n >= 5 && p.home === 'h2' ? -0.1 : 0);
const waves = (what, i) => Object.fromEntries(rings.filter((q) => what.includes(q.id.slice(0, 2))).map((q) => [q.id, { points: q.at[i] }]));
const ids = (...what) => rings.filter((q) => what.includes(q.id.slice(0, 2))).map((q) => q.id);

const bumps = BUMPS.map((_, i) => `bump${i + 1}`);
const gone = Object.fromEntries(bumps.map((id) => [id, { size: [0.08, 0.08] }])), back = Object.fromEntries(bumps.map((id) => [id, { size: [0.75, 0.75] }]));
const stages = [
  { do: 'Push for a hundred years', then: 'The fault holds, so the rock beside it bends', say: 'Far away both sides creep on, a few centimetres a year. At the fault bumps hook into each other, and nothing slips. So the rock bends, like a ruler.', show: ['pushL', 'pushR'], lit: ['markf', 'markh'], change: moves(1) },
  { do: 'Wait until the fault gives way', then: 'The layers spring straight. Their ends no longer meet', show: ['focus', 'break'], hide: ['pushL', 'pushR', ...bumps], lit: ['markf', 'markh', 'focus'], first: ['focus', 'break', 'pushL', 'pushR', ...bumps], change: { break: { points: strip(DOWN, -D * Q - 0.05, THIN) }, ...gone, ...waves(['p1', 'p2', 's1', 's2'], 0), ...moves(2) } },
  { do: 'Look at the shaking', then: 'Waves race away from the focus on all sides', say: 'They set out the moment the rock gave way there. The P-wave is the fastest, so it is always ahead. The S-wave comes second.', show: ids('p1', 'p2', 's1', 's2'), lit: 'focus', change: waves(['p1', 'p2', 's1', 's2'], 1) },
  { do: 'Let the P-wave reach the ground', then: 'It gets to the epicentre first', say: 'From the focus the shortest way up is straight up. That is not where the fault comes out of the ground, because the fault slants.', show: ['epi', 'plumb', 'gp'], lit: ['epi', 'gp'], first: ids('p1', 'p2', 's1', 's2'), change: waves(['p1', 'p2', 's1', 's2'], 2) },
  { do: 'Let the ground roll', then: 'Surface waves run over the land, and a chimney falls', say: 'Where the P-wave and the S-wave meet the ground, surface waves begin: the rings on the land. They are slower, but usually they move the ground most and do the most damage.', show: rolls, hide: ['gp', ...ids('p1', 'p2', 's1', 's2')], lit: rolls, first: ['gp', ...ids('p1', 'p2', 's1', 's2')], change: { ...waves(['p1', 'p2', 's1', 's2'], 3), ...rolled, ...moves(5) } },
  { do: 'Push for another hundred years', then: 'The fault is stuck again, and the rock bends again', say: 'The sides never stop creeping. So one day it slips again. The longer the wait, the more the rock is bent, and the stronger the next earthquake can be.', show: ['pushL', 'pushR', ...bumps], hide: [...rolls, 'epi', 'plumb', 'focus', 'break'], lit: ['markf', 'markh'], first: [...rolls, 'epi', 'plumb', 'focus', 'break'], change: { ...back, ...moves(6) } },
];
const picture = {
  v: 1, id: 'earthquake-fault',
  checked: { on: '2026-12-26', sources: [
    { title: 'Physical Geology, chapter 12: Earthquakes', url: 'https://paleolimbot.github.io/physical-geology/earthquakes.html' },
    { title: 'Physical Geology, chapter 13: Geological Structures (kinds of faults)', url: 'https://paleolimbot.github.io/physical-geology/geological-structures-and-mountain-building.html' },
    { title: 'OpenStax, Astronomy 2e: 8.2 Earth’s Crust (fault zones)', url: 'https://openstax.org/books/astronomy-2e/pages/8-2-earths-crust' },
    { title: 'OpenStax, College Physics 2e: 17.2 Speed of Sound (P- and S-waves)', url: 'https://openstax.org/books/college-physics-2e/pages/17-2-speed-of-sound-frequency-and-wavelength' },
  ] },
  caption: 'Two blocks of rock, cut open, with a slanting crack between them.',
  simplified: 'Bends, slip and houses are far too big. The layers begin unbroken. Real slips take only a piece of a fault, and the step in the ground wears away.',
  guess: { q: 'The blocks are pushed together, but {fault} is stuck, so {markf} bends, like all the others. What do they do when {fault} slips at last?', options: ['They stay bent and slide past each other', 'They bend even further', 'They spring straight and no longer meet'], answer: 2, because: 'Bent rock is like a bent ruler: let go, and it springs straight. Both sides jump along the fault, so the ends of each layer now lie apart. Books call this elastic rebound.', after: 2 },
  parts, stages,
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), JSON.stringify(picture));
console.log(parts.length, 'parts');
