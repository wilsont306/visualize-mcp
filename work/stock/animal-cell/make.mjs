// Writes picture.json beside it: node make.mjs [other.json]. Lengths are about micrometres; x to the right, y up.
import { writeFileSync } from 'node:fs';
const r2 = (v) => Math.round(v * 100) / 100;
const all = (points) => points.map((p) => p.map(r2));
const rad = (a) => (a * Math.PI) / 180;
const polar = ([x, y], r, a) => [x + r * Math.cos(rad(a)), y + r * Math.sin(rad(a))];
const arc = (c, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => polar(c, r, a + ((b - a) * i) / n));
/** A band of this width along a line, with round ends. */
function band(line, wide, ends = [true, true], round = 6) {
  const h = wide / 2;
  const way = line.map((_, i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]; return Math.atan2(b[1] - a[1], b[0] - a[0]) * (180 / Math.PI); });
  const side = (s) => line.map((p, i) => polar(p, h, way[i] + 90 * s));
  const cap = (p, a) => arc(p, h, a + 90, a - 90, round).slice(1, -1);
  return all([...side(1), ...(ends[1] ? cap(line.at(-1), way.at(-1)) : []), ...side(-1).reverse(), ...(ends[0] ? cap(line[0], way[0] + 180) : [])]);
}

// ---- The skin of the cell: an egg on its side
const A = 11.6, B = 8, WALL = 0.42;
/** How far right the skin is at this height, outside, and inside. */
const right = (y, inner) => { const [a, b] = inner ? [A - WALL, B - WALL] : [A, B]; return a * Math.sqrt(1 - (y / b) ** 2); };
/** For what moves twice in one step: a row of one. Its first move is that of "id.1", its second that of "id". */
const once = { row: { n: 1, step: 0 } };
// ---- The vesicle at the skin: shut, and laid flat in the skin
const V = { x: right(0, true) - 0.92, r: 0.92, thick: 0.26 };
const GAP = 1.6, SLIT = 0.03;
/** A bag as a ring that is open by nothing at its right. Its outline goes round once outside and back inside. Where it is shut on the left there are
 *  some points more in one place: with them it can bulge out of a wall there (see bud) and lie down in another one on its right (see laid). */
const TURNS = [...Array.from({ length: 18 }, (_, i) => i / 36), ...Array(6).fill(0.5), ...Array.from({ length: 18 }, (_, i) => (i + 19) / 36)];
const ring = ([x, y], r, thick) => all([...TURNS.map((t) => polar([x, y], r, 360 * t)), ...[...TURNS].reverse().map((t) => polar([x, y], r - thick, 360 * t))]);
/** The bag, laid flat in a wall on its right: near and far say how far right the two faces of the wall are at each height. */
const laid = (near, far, h) => all([near, far].flatMap((face, i) => { const l = TURNS.map((t) => [face(h * (1 - 2 * t)), h * (1 - 2 * t)]); return i ? l.reverse() : l; }));
/** The bag before it bulges out of a wall on its left: a patch of that wall. The skin that will shut it lies in the room behind the wall, cut away by a door. */
const bud = (face, back, h) => {
  const side = (x, off) => { const top = Array.from({ length: 18 }, (_, i) => (h * i) / 17); return [...top.map((y) => [x(y), y]), ...Array.from({ length: 6 }, (_, i) => h * (1 - i / 2.5)).map((y) => [back(y) - off, y]), ...top.reverse().map((y) => [x(-y), -y])]; };
  return all([...side(face, 0.08), ...side(back, 0.04).reverse()]);
};
/** An opening in a wall, from one x to another at each height, so far up and down. */
const opening = (from, to, h) => { const ys = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((k) => k * h); return all([...ys.map((y) => [to(y), y]), ...ys.reverse().map((y) => [from(y), y])]); };
const skinIn = (y) => right(y, true), skinOut = (y) => right(y, false);
const shut = ring([V.x, 0], V.r, V.thick), flat = laid(skinIn, skinOut, GAP);
// Half-way: a bag as wide open as this, whose skin runs straight into that of the cell. Its skin is never thinner on the way there and on.
const HALF = 0.8, MR = 1.04, MX = skinIn(HALF) - Math.sqrt(MR ** 2 - HALF ** 2);
const open = all([[MR, Math.asin(HALF / MR) * (180 / Math.PI)], [MR - V.thick, 35]].flatMap(([radius, a], i) => { const l = TURNS.map((t) => polar([MX, 0], radius, a + (360 - 2 * a) * t)); return i ? l.reverse() : l; }));
const hole = (h) => opening((y) => skinIn(y) - 0.05, (y) => skinOut(y) + 0.05, h);
// ---- Nucleus and rough ER
const N = [-6, 0], RN = 2.8;
const RER = [3.6, 4.8, 6], SHEET = 0.8, LUMEN = 0.5, TOP = 50, LOW = -50;
const turn = (a, from, to, s) => arc(polar(N, (from + to) / 2, a), Math.abs(to - from) / 2, a + 180, a + 180 - 180 * s, 8).slice(1, -1);
const erLine = [polar(N, RN - 0.16, -57), polar(N, RN + 0.12, -57), polar(N, 3.22, -54), polar(N, 3.48, -49), ...arc(N, RER[0], -43, TOP, 14), ...turn(TOP, RER[0], RER[1], 1), ...arc(N, RER[1], TOP, LOW, 16), ...turn(LOW, RER[1], RER[2], -1), ...arc(N, RER[2], LOW, 46, 18)];
const line = (id, points) => ({ id, shape: 'line', hide: true, points: all(points) });
const SMALL = 0.36; // a ribosome
const ribo = (id, r, a, b, n, more = {}) => [line(`${id}line`, arc(N, r, a, b, 12)), { id, in: 'room', along: `${id}line`, shape: 'oval', round: 'standing', size: [SMALL, SMALL], tone: 'blue', row: { n }, ...more }];
const on = (i) => RER[i] + SHEET / 2 + SMALL / 2 - 0.03;
// ---- The ribosome at work, large: its two halves, and the copy of the plan between them
const WORK = 32, FACE = RER[2] + SHEET / 2;
const blob = (r, a, high, long) => all(arc([0, 0], 1, 0, 345, 23).map(([u, v]) => { const [x, y] = polar(N, r, a), [c, s] = [Math.cos(rad(a)), Math.sin(rad(a))]; const [p, q] = [(u * high) / 2, (v * long) / 2]; return [x + p * c - q * s, y + p * s + q * c]; }));
const copyLine = [[-7.6, 0.9], [-6.9, 1.5], [-6.1, 1.6], polar(N, 2.2, 82), polar(N, RN, 82), polar(N, 3.6, 83), polar(N, 4.8, 80), polar(N, 6, 73), polar(N, 6.9, 63), polar(N, 7.45, 53), ...arc(N, FACE + 1.24, 44, 8, 9)];
const long = (l) => l.slice(1).reduce((s, p, i) => [...s, s.at(-1) + Math.hypot(p[0] - l[i][0], p[1] - l[i][1])], [0]);
const goOf = (l, i) => long(l)[i] / long(l).at(-1);
const BEADS = 8, BEAD = 0.3, step = (BEAD * 0.92) / long(copyLine).at(-1);
const beads = (middle) => Object.fromEntries(Array.from({ length: BEADS }, (_, i) => [`copy${i + 1}`, { go: Math.round((middle + (i - (BEADS - 1) / 2) * step) * 1e4) / 1e4 }]));
const atWork = goOf(copyLine, 10) + (goOf(copyLine, 19) - goOf(copyLine, 10)) * ((44 - WORK) / 36);
// ---- From the ER to the Golgi: the first vesicle
const CARGO = 0.31, BALL = 0.44, OFF = 0.1; // OFF: how far a bag is from the wall it has just left
const BR = 0.78, BT = 0.2, BW = 2 * BR - BT; // BW: a patch of this radius has as much skin as the bag
const BUD = [N[0] + FACE + OFF + BR, 0];
const erOut = (y) => N[0] + Math.sqrt(FACE ** 2 - y * y), erIn = (y) => N[0] + Math.sqrt((RER[2] + LUMEN / 2) ** 2 - y * y);
const REST = [0.5, -0.5, 0]; // the heights at which three proteins wait in a sac
const inLumen = arc(N, RER[2], WORK - 5, -6, 14);
// ---- Golgi
const G = [10.4, 0], GR = [6.7, 5.75, 4.8, 3.85], GA = [30, 34, 38, 42], SAC = 0.76, SACIN = 0.46;
const sac = (i, wide) => band(arc(G, GR[i], 180 - GA[i], 180 + GA[i], 14), wide);
// Three places in it where skin joins or leaves: the wall of the first sac towards the ER, and that of the last towards the cell membrane.
const wall = (r) => (y) => G[0] - Math.sqrt(r * r - y * y);
const firstOut = wall(GR[0] + SAC / 2), firstIn = wall(GR[0] + SACIN / 2), lastOut = wall(GR[3] - SAC / 2), lastIn = wall(GR[3] - SACIN / 2);
const DOCK = [firstOut(0) - BR, 0], V2 = [lastOut(0) + OFF + V.r, 0], VW = 2 * V.r - V.thick;
const golgi = GR.flatMap((r, i) => [
  { id: `sac${i + 1}`, in: 'room', shape: 'path', points: sac(i, SAC), deep: 3.4, tone: 'straw', ...(i === 1 && { name: 'Golgi apparatus', about: 'A stack of flat sacs. It finishes, sorts and packs proteins.' }) },
  { id: `sac${i + 1}in`, empty: true, in: `sac${i + 1}`, shape: 'path', points: sac(i, SACIN) },
]);
// ---- Mitochondria: a capsule with folds
function mito(n, [x, y], long, thick, turned, more = {}) {
  const put = (points) => all(points.map(([a, b]) => { const [c, s] = [Math.cos(rad(turned)), Math.sin(rad(turned))]; return [x + a * c - b * s, y + a * s + b * c]; }));
  const l = (long - thick) / 2, w = 0.17, h = thick / 2 - w;
  const top = [], low = [], k = Math.round((2 * l + 0.5) / 0.44), step = (2 * l + 0.5) / k;
  for (let i = 0; i < k; i++) { const a = -l - 0.25 + step * (i + 0.5), g = 0.075; if (i % 2) top.push([a - g, h], [a - g, -h * 0.4], [a + g, -h * 0.4], [a + g, h]); else low.push([a - g, -h], [a - g, h * 0.4], [a + g, h * 0.4], [a + g, -h]); }
  return [
    { id: `mito${n}`, in: 'room', shape: 'path', points: put(band([[-l, 0], [l, 0]], thick, [true, true], 14)), deep: 1.3, tone: 'green', ...more },
    { id: `matrix${n}`, empty: true, in: `mito${n}`, shape: 'path', points: put([...low, ...arc([l, 0], h, -62, 62, 9), ...top.reverse(), ...arc([-l, 0], h, 118, 242, 9)]) },
  ];
}
// ---- Nucleus: two skins with pores, DNA
const PORES = [82, 152, 205, 268];
const pore = (a, i) => [
  { id: `rim${i}`, in: ['nucleus', 'inner'], shape: 'pipe', points: all([polar(N, RN - 0.62, a), polar(N, RN + 0.04, a)]), wide: 0.8, deep: 0.8, tone: 'red' },
  { id: `pore${i}`, empty: true, in: [`rim${i}`, 'nucleus', 'inner'], shape: 'pipe', points: all([polar(N, RN - 0.8, a), polar(N, RN + 0.2, a)]), wide: 0.42 },
];
// ---- Proteins
const three = ([x, y]) => [120, 240, 0].map((a) => polar([x, y], CARGO, a).map(r2));
const ball = (id, at, more = {}) => ({ id, in: 'room', shape: 'oval', round: 'standing', at: at.map(r2), size: [BALL, BALL], tone: 'violet', ...more });
const inSac = (i, a) => polar(G, GR[i], 180 + a);
/** The hole in the wall that a bag leaves, and the door in the bag: both shut with it. */
const mouth = (out, back, h) => opening((y) => back(y) - 0.04, (y) => out(y) + 0.04, h);
const door = (back, h) => opening((y) => back(y) - 0.1, (y) => back(y) - 0.02, h);
const doorShut = (x, thick) => opening(() => x - 0.05, () => x + thick + 0.05, 0);

// The three new proteins as they come out of the chain: how far along the way, how large; and where each comes to rest.
const goAt = (a) => Math.round(((WORK - 5 - a) / (WORK + 1)) * 1e4) / 1e4;
const NEW = [[goAt(WORK - 5), 0.14], [goAt(WORK - 15), 0.26], [goAt(WORK - 10), 0.2]];
const waits = REST.map((y) => goAt(Math.asin(y / RER[2]) * (180 / Math.PI)));

const parts = [
  { id: 'skin', name: 'Cell membrane', about: 'A very thin, soft skin round the whole cell. It keeps the inside in.', shape: 'oval', at: [0, 0], size: [2 * A, 2 * B], round: 'lying', tone: 'blue' },
  { id: 'room', empty: true, in: 'skin', shape: 'oval', at: [0, 0], size: [2 * (A - WALL), 2 * (B - WALL)] },
  { id: 'nucleus', name: 'Nucleus', about: 'It keeps the DNA, with the plans for the proteins.', in: 'room', shape: 'oval', at: N, size: [2 * RN, 2 * RN], tone: 'rose' },
  { id: 'between', empty: true, in: 'nucleus', shape: 'oval', at: N, size: [2 * RN - 0.4, 2 * RN - 0.4] },
  { id: 'inner', in: 'between', shape: 'oval', at: N, size: [2 * RN - 0.78, 2 * RN - 0.78], tone: 'rose' },
  { id: 'inside', empty: true, in: 'inner', shape: 'oval', at: N, size: [2 * RN - 1.18, 2 * RN - 1.18] },
  ...PORES.flatMap(pore),
  { id: 'core', small: 'Nucleolus', about: 'Here the parts of ribosomes are made.', in: 'inside', shape: 'oval', at: [-6.9, -0.7], size: [1.5, 1.5], tone: 'red' },
  { id: 'dna1', small: 'DNA', about: 'The plans, written on long threads.', in: 'inside', shape: 'pipe', points: [[-5.6, -1.9], [-5.1, -1.5], [-5.6, -1.1], [-5, -0.8], [-4.4, -1.3], [-4.2, -0.8], [-4.8, -0.35], [-4.2, 0]], smooth: true, wide: 0.2, tone: 'red' },
  { id: 'dna2', in: 'inside', shape: 'pipe', points: [[-7.9, 0.5], [-7.4, 0.35], [-7.5, 0.9], [-7, 0.75], [-7.1, 1.35], [-6.6, 1], [-6.6, 1.6]], smooth: true, wide: 0.2, tone: 'red' },
  { id: 'dna3', in: 'inside', shape: 'pipe', points: [[-6, 0.15], [-5.6, 0.55], [-6, 0.95], [-5.4, 1.15], [-5.1, 0.6], [-4.7, 0.9], [-4.9, 1.4], [-4.4, 1.3]], smooth: true, wide: 0.2, tone: 'red' },
  { id: 'er', name: 'Rough ER', about: 'Folded sacs, joined to the skin of the nucleus. ER: endoplasmic reticulum.', in: 'room', shape: 'path', points: band(erLine, SHEET, [false, true]), deep: 3.8, tone: 'sky' },
  { id: 'lumen', empty: true, in: ['er', 'nucleus'], shape: 'path', points: band([polar(N, RN - 0.3, -57), ...erLine.slice(1)], LUMEN, [false, true]), deep: 3.4 },
  ...ribo('ribA', RER[0] - SHEET / 2 - SMALL / 2 + 0.03, -36, 34, 6),
  ...ribo('ribB', on(0), -42, 38, 10),
  ...ribo('ribC', on(1), -46, 34, 13),
  ...ribo('ribD', on(2), -50, -10, 7),
  line('copyline', copyLine),
  { id: 'big', name: 'Ribosome', about: 'It builds proteins. The blue dots on the sacs are ribosomes too.', in: 'room', shape: 'path', points: blob(FACE + 0.53, WORK, 1.15, 1.5), round: 'all', tone: 'blue' },
  { id: 'little', in: 'room', shape: 'path', points: blob(FACE + 1.64, WORK, 0.55, 1.2), round: 'all', tone: 'blue' },
  ...golgi,
  ...mito(1, [2.6, 5.7], 3.2, 1.3, -6),
  ...mito(2, [-7.8, 4.05], 2.7, 1.2, 28),
  ...mito(3, [-10, -1], 2.4, 1.1, 82),
  ...mito(4, [0.9, -5.9], 3.1, 1.25, 4),
  ...mito(5, [7.15, -4.6], 2.9, 1.25, 28, { name: 'Mitochondrion', about: 'It turns the energy in food into fuel for all the work here.' }),
  { id: 'lyso', small: 'Lysosome', about: 'A bag of juices that take worn-out parts to bits.', in: 'room', shape: 'oval', at: [8.7, 3.5], size: [1.3, 1.3], tone: 'rose' },
  { id: 'scrap', in: 'lyso', shape: 'oval', at: [8.55, 3.4], size: [0.62, 0.4], tone: 'grey' },
  { id: 'cen1', small: 'Centrosome', about: 'Two tiny barrels. The rails that vesicles travel on start here.', in: 'room', shape: 'box', at: [1.6, -3.2], size: [1, 0.46], round: 'lying', tone: 'cream' },
  { id: 'cen2', in: 'room', shape: 'box', at: [2.65, -2.85], size: [0.46, 0.95], round: 'standing', tone: 'cream' },
  { id: 'shuttle1', in: 'room', shape: 'oval', round: 'standing', at: [6.05, 3.95], size: [0.55, 0.55], tone: 'straw' },
  { id: 'shuttle2', in: 'room', shape: 'oval', round: 'standing', at: [5.6, -3.95], size: [0.55, 0.55], tone: 'straw' },
  line('free1line', [[1.6, 1.2], [2.7, 1.7], [1.7, 2.8], [3.1, 3.2], [2.8, 4.3], [4, 4.4]]),
  { id: 'free1', in: 'room', along: 'free1line', shape: 'oval', round: 'standing', size: [SMALL, SMALL], tone: 'blue', row: { n: 4 } },
  line('free2line', [[-8.9, -3.9], [-8, -3.2], [-7.7, -4.6], [-6.7, -3.6], [-6.3, -5.4], [-4.9, -4.3], [-4.4, -6.1], [-3.3, -5.7]]),
  { id: 'free2', in: 'room', along: 'free2line', shape: 'oval', round: 'standing', size: [SMALL, SMALL], tone: 'blue', row: { n: 6 } },
  { id: 'gap', empty: true, in: ['skin'], hide: true, shape: 'path', points: hole(SLIT), ...once },
  { id: 'vesicle', name: 'Vesicle', about: 'A small bag, made at the Golgi. It brings proteins to the cell membrane.', in: ['room', 'gap'], shape: 'path', points: shut, round: 'lying', tone: 'straw', ...once },
  ...three([V.x, 0]).map((at, i) => ball(`p${i + 1}`, at, { in: ['room', 'sac4in'], ...once })),
  // ---- What comes in the steps
  ...Object.entries(beads(goOf(copyLine, 2))).map(([id, { go }], i) => ({ id, hide: true, ...(i === 3 && { small: 'mRNA', about: 'A copy of one plan. Its full name is messenger RNA.' }), in: ['inside', 'room'], along: 'copyline', go, shape: 'oval', round: 'standing', size: [BEAD, BEAD], tone: 'red' })),
  { id: 'slot', empty: true, hide: true, in: 'er', shape: 'pipe', points: all([polar(N, FACE + 0.1, WORK), polar(N, RER[2] + 0.1, WORK)]), wide: 0.34 },
  { id: 'chain', hide: true, in: ['lumen', 'slot'], shape: 'pipe', points: all([0.1, 0.07, 0.04, 0.02, 0].map((d) => polar(N, FACE + d, WORK))), wide: 0.17, tone: 'violet' },
  line('way', inLumen),
  ...NEW.map(([go, size], i) => ({ ...ball(`new${i + 1}`, [0, 0], { hide: true, in: ['lumen', 'room', 'sac1in'], ...(i === 0 && { small: 'Protein', about: 'A long chain, folded up into its own small shape.' }) }), at: undefined, along: 'way', go, size: [size, size], row: { n: 1 } })),
  { id: 'mouth1', empty: true, hide: true, in: 'er', shape: 'path', points: mouth(erOut, erIn, BW), round: 'lying' },
  { id: 'entry', empty: true, hide: true, in: 'sac1', shape: 'path', points: mouth(firstIn, firstOut, SLIT), round: 'lying' },
  { id: 'cab', hide: true, small: 'Transport vesicle', about: 'Made of the ER’s own skin. It carries proteins to the Golgi and joins it.', in: ['room', 'mouth1', 'entry'], shape: 'path', points: bud(erOut, erIn, BW), round: 'lying', tone: 'sky', ...once },
  { id: 'door1', empty: true, hide: true, in: 'cab', shape: 'path', points: door(erIn, BW + 0.04), round: 'lying' },
  { id: 'mouth2', empty: true, hide: true, in: 'sac4', shape: 'path', points: mouth(lastOut, lastIn, VW), round: 'lying' },
  { id: 'door2', empty: true, hide: true, in: 'vesicle', shape: 'path', points: door(lastIn, VW + 0.04), round: 'lying' },
  ...[[1, 12], [1, -9], [2, 7], [2, -14], [3, 20], [3, -19]].map(([i, a], n) => ball(`on${n + 1}`, inSac(i, a), { in: `sac${i + 1}in`, hide: true })),
];
const outside = [[12.6, 1.2], [12.45, 0.4], [13.2, 0.8]];
const ats = (id, list, copy = '') => Object.fromEntries(list.map((at, i) => [`${id}${i + 1}${copy}`, { at: at.map(r2) }]));
const ids = (id, n) => Array.from({ length: n }, (_, i) => `${id}${i + 1}`);
const inside = (r) => REST.map((y) => [wall(r)(y), y]);
const picture = {
  v: 1, id: 'animal-cell',
  checked: { on: '2026-12-25', sources: [
    { title: 'OpenStax, Anatomy and Physiology 2e: 3.1 The Cell Membrane, 3.2 The Cytoplasm and Cellular Organelles, 3.4 Protein Synthesis', url: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/3-1-the-cell-membrane' },
    { title: 'Gene Ontology: constitutive secretory pathway (GO:0045054), exocytosis (GO:0006887), joining of two membranes (GO:0005484)', url: 'https://amigo.geneontology.org/amigo/term/GO:0045054' },
    { title: 'OpenStax, Biology 2e: 4.4 The Endomembrane System and Proteins', url: 'https://openstax.org/books/biology-2e/pages/4-4-the-endomembrane-system-and-proteins' },
  ] },
  caption: 'An animal cell, cut open. It has made a protein and is about to send it out.',
  simplified: 'Far too big or thick: vesicles, proteins, skins, ribosomes, above all the named one. Too few of nearly all. Left out: smooth ER, inner threads, helper proteins.',
  guess: {
    q: '{vesicle}, full of finished protein, has reached {skin}. The protein now leaves the cell by exocytosis. What becomes of the vesicle’s own membrane?',
    options: ['It leaves the cell, still wrapped round the protein', 'It becomes a piece of {skin}', 'It is broken down inside the cell'], answer: 1,
    because: 'Helper proteins pull the two skins tight together until they run into one, like two drops of oil on soup. The bag opens and lies flat, as one more patch in {skin}. Only the protein leaves.', after: 1,
  },
  parts,
  stages: [
    { do: 'Let the vesicle open', then: 'The protein is out, and the bag lies flat in the membrane', first: ['vesicle.1', 'gap.1'], show: ['gap.1'], lit: ['vesicle', ...ids('p', 3)],
      change: { 'gap.1': { points: hole(HALF) }, 'vesicle.1': { points: open }, gap: { points: hole(GAP) }, vesicle: { points: flat }, ...ats('p', outside) } },
    { do: 'Go back: copy the plan', then: 'The copy leaves the nucleus and goes to a ribosome',
      say: 'How was this protein made? Its plan stays in the nucleus, like a book that no one may take home. So the cell copies one page and sends that out. Books call the copy messenger RNA.',
      show: ids('copy', BEADS), hide: ['vesicle', 'gap', ...ids('p', 3)], lit: ids('copy', BEADS), change: { ...beads(atWork - 1.2 * step) } },
    { do: 'Let the ribosome read it', then: 'A chain grows into the rough ER and folds up',
      say: 'The copy runs through the ribosome, as you read a recipe word by word. Each word adds one link to a chain. The chain goes into the ER and folds up into its own shape: a new protein.',
      first: ['slot', 'chain', ...ids('copy', BEADS)], show: ['slot', 'chain', ...ids('new', 3)], lit: ['big', 'little', 'chain', ...ids('new', 3)], change: {
        chain: { points: all([polar(N, FACE + 0.1, WORK), polar(N, RER[2] + 0.12, WORK), polar(N, RER[2] - 0.05, WORK - 1), polar(N, RER[2] + 0.06, WORK - 3), polar(N, RER[2], WORK - 5)]) }, ...beads(atWork + 1.5 * step),
        ...Object.fromEntries(waits.map((go, i) => [`new${i + 1}`, { go, size: [BALL, BALL] }])), vesicle: { points: bud(lastOut, lastIn, VW) }, ...ats('p', inside(GR[3])) } },
    { do: 'Pack it into a vesicle', then: 'The ER’s own skin bulges out round the protein and comes off',
      say: 'Folded up, a protein is too big to slip through a skin. So the cell wraps it up: a piece of the ER closes round it and comes off, as a soap bubble comes off its ring.',
      show: ['cab', 'mouth1', 'door1'], hide: ['chain', 'slot'], lit: ['cab', ...ids('new', 3)],
      change: { ...ats('new', three(BUD)), cab: { points: ring(BUD, BR, BT) }, mouth1: { points: mouth(erOut, erIn, 0) }, door1: { points: doorShut(BUD[0] - BR, BT) } } },
    { do: 'Send it through the Golgi', then: 'The bag joins the first sac; a new one leaves the last',
      say: 'The Golgi is like a post office. From sac to sac the proteins are finished, often with small chains of sugar. The last sac sorts and packs them. You see many proteins, each at another point.',
      first: ['cab.1', 'mouth1', 'door1', ...ids('new', 3).map((id) => `${id}.1`), ...ids('on', 6), ...ids('p', 3).map((id) => `${id}.1`)],
      show: ['vesicle', 'mouth2', 'door2', 'entry', ...ids('on', 6), ...ids('p', 3).map((id) => `${id}.1`)], hide: ['mouth1', 'door1'], lit: ['cab', 'vesicle', ...ids('p', 3), ...ids('new', 3), ...ids('on', 6)],
      change: { 'cab.1': { points: ring(DOCK, BR, BT) }, ...ats('new', three(DOCK), '.1'), cab: { points: laid(firstOut, firstIn, BW) }, ...ats('new', inside(GR[0])), entry: { points: mouth(firstIn, firstOut, BW) },
        vesicle: { points: ring(V2, V.r, V.thick) }, ...ats('p', three(V2)), mouth2: { points: mouth(lastOut, lastIn, 0) }, door2: { points: doorShut(V2[0] - V.r, V.thick) } } },
    { do: 'Send the vesicle to the edge', then: 'It waits at the cell membrane, full of protein',
      say: 'This is where you came in: next the two skins join. (Some bags open only for a moment and shut again.) Skin travels too: from the ER to the Golgi, and on to the edge of the cell.',
      hide: ['mouth2', 'door2'], lit: ['vesicle', ...ids('p', 3)], change: { vesicle: { points: shut }, ...ats('p', three([V.x, 0])) } },
  ],
};
writeFileSync(process.argv[2] ?? new URL('picture.json', import.meta.url), JSON.stringify(picture));
console.log(parts.length, 'parts');
