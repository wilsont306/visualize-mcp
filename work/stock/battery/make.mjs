import { writeFileSync } from 'node:fs';
const r = (v) => Math.round(v * 1000) / 1000;
const LVL = 5.9, RIM = 8.8, UP = 2.7, Z = -9.2, C = 9.2, TOP = 11.6, FOOT = 2.1;
// A strip: its dry end 1.6 wide, the wet part `w`, with a worn or a knobbly edge.
const strip = (cx, w, rough = 0) => {
  const n = 7, ys = Array.from({ length: n }, (_, i) => LVL - 0.55 - (i * (LVL - 0.95 - FOOT)) / (n - 1));
  const A = [0.6, -0.9, 0.5, -1, 0.9, -0.6, 0.7], B = [-0.7, 0.8, -1, 0.6, -0.5, 1, -0.8], half = w / 2;
  const right = ys.map((y, i) => [cx + half + rough * A[i], y]), left = ys.map((y, i) => [cx - half - rough * B[i], y]).reverse();
  return [[cx + 0.8, TOP], [cx + 0.8, LVL + 0.1], ...right, [cx + half * 0.8, FOOT], [cx - half * 0.8, FOOT], ...left, [cx - 0.8, LVL + 0.1], [cx - 0.8, TOP]].map((p) => p.map(r));
};
const arc = (cx, cy, rad, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [r(cx + rad * Math.cos(a)), r(cy + rad * Math.sin(a))]; });
const SH = +(process.argv[4] ?? 0), LEG = 3, BY = 9.9, R = 1.8, MOUTH = 3.5;
const bridge = (up = 0) => [[-LEG, MOUTH], ...arc(-LEG + R, BY - R, R, 180, 90, 5), ...arc(LEG - R, BY - R, R, 90, 0, 5), [LEG, MOUTH]].map(([x, y]) => [r(x + SH), r(y + up)]);

const level = r((LVL - 0.45) / 9);
const EY = +(process.argv[3] ?? 6.95);
const E = 1.1, I = 1.5, B = 1.24;
const oval = (id, home, at, d, tone, print, more) => ({ id, in: home, shape: 'oval', at, size: [d, d], tone, print, ...more });
// ---- electrons: ten places along the wire, from the zinc to the copper; the first in line is the last to have come
// The wire is one gentle arch, so that an electron that goes on two places stays on it.
const APEX = 14.7, BIG = 16, HUB = APEX - BIG;
const on = (s, k) => [r(k * BIG * Math.sin(s / BIG)), r(HUB + BIG * Math.cos(s / BIG))]; // so far along the wire from its middle
const slot = [...[8.6, 6.95, 5.3, 3.65, 2].map((s) => on(s, -1)), ...[2, 3.65, 5.3, 6.95, 8.6].map((s) => on(s, 1))];
const END = BIG * Math.asin(9.2 / BIG);
const wire = (k) => Array.from({ length: 13 }, (_, i) => on(END - ((END - 0.85) * i) / 12, k));
const on2 = (s, k) => [on(s, k)[0], r(on(s, k)[1] + 1.55)];
let line = slot.map((_, i) => `e${i}`);
/** Two more come out of the zinc; the two at the other end go into the copper, to `to`. */
const go = (pair, to) => {
  const out = line.slice(-2);
  line = [...pair, ...line.slice(0, 8)];
  return { change: { ...Object.fromEntries(line.map((id, i) => [id, { at: slot[i] }])), ...Object.fromEntries(out.map((id) => [id, { at: to }])) }, out };
};
const all = ['wireL', 'wireR', 'zinc', 'copper', 'clipL', 'clipR'];
const spare = (id, first) => oval(id, first ? [first, ...all.filter((x) => x !== first)] : all, [Z, 9.8], E, 'blue', '−', { hide: true, row: { n: 2, step: 0 } });
const ray = (id, a, b, more) => ({ id, ...more, shape: 'pipe', points: [a, b], wide: 0.2, tone: 'straw' });
const L0 = 16.9; // the lamp's middle
const rays = [[90, ''], [142, 1], [38, 2], [180, 3], [0, 4]].map(([deg, i]) => { const [p, q] = [1.75, 2.5].map((d) => [r(d * Math.cos((deg * Math.PI) / 180)), r(L0 + 0.1 + d * Math.sin((deg * Math.PI) / 180))]); return ray(`ray${i}`, p, q, i ? { with: 'ray' } : {}); });
const parts = [
  { id: 'board', shape: 'box', at: [0, -0.4], size: [23, 0.8], deep: 11, tone: 'straw' },
  ...[['L', -1], ['R', 1]].flatMap(([s, k]) => [
    { id: `glass${s}`, shape: 'box', at: [6.2 * k, RIM / 2], size: [10, RIM], corner: 0.3, round: 'standing', tone: 'white' },
    { id: `room${s}`, empty: true, in: `glass${s}`, shape: 'box', at: [6.2 * k, 4.95], size: [9.3, 9] },
    s === 'L'
      ? { id: 'waterL', name: 'Zinc sulfate', about: 'Dissolved in water, clear. Its zinc ions become more while the lamp burns.', in: 'roomL', shape: 'fill', level, tone: 'sky' }
      : { id: 'waterR', name: 'Copper sulfate', about: 'Dissolved in water. Its copper ions make it blue, and they become fewer.', in: 'roomR', shape: 'fill', level, tone: 'blue' },
  ]),
  { id: 'zinc', name: 'Zinc', about: 'The minus side, or anode. It gives electrons away.', in: 'waterL', shape: 'path', points: strip(Z, 1.6), deep: 2.6, tone: 'grey' },
  { id: 'copper', name: 'Copper', about: 'The plus side, or cathode. It takes electrons in.', in: 'waterR', shape: 'path', points: strip(C, 1.6), deep: 2.6, tone: 'red' },
  { id: 'bridge', name: 'Salt bridge', about: 'A tube of salty jelly. Ions get through, but the two waters don’t mix.', in: ['waterL', 'waterR'], shape: 'pipe', points: bridge(), wide: 1.95, tone: 'white' },
  { id: 'bore', empty: true, in: 'bridge', shape: 'pipe', points: bridge(), wide: 1.5 },
  { id: 'jelly', in: 'bore', shape: 'pipe', points: bridge(), wide: 1.5, tone: 'cream' },
  { id: 'plugL', small: 'Plug', about: 'Cotton wool. It holds the jelly in and lets ions through.', in: 'jelly', shape: 'box', at: [SH - LEG, MOUTH + 0.25], size: [1.5, 0.5], tone: 'white' },
  { id: 'plugR', in: 'jelly', shape: 'box', at: [SH + LEG, MOUTH + 0.25], size: [1.5, 0.5], tone: 'white' },
  { id: 'wireL', small: 'Wire', about: 'Copper inside, plastic outside. Electrons can run through it, ions can’t.', shape: 'pipe', points: [[Z, 11.4], ...wire(-1)], wide: 0.5, tone: 'green' },
  { id: 'wireR', shape: 'pipe', points: [[C, 11.4], ...wire(1)], wide: 0.5, tone: 'green' },
  { id: 'clipL', in: ['zinc', 'wireL'], shape: 'box', at: [Z, 11.6], size: [1.3, 1.2], tone: 'white', print: '−' },
  { id: 'clipR', in: ['copper', 'wireR'], shape: 'box', at: [C, 11.6], size: [1.3, 1.2], tone: 'white', print: '+' },
  { id: 'socket', shape: 'box', at: [0, 14.8], size: [1.8, 1.3], round: 'standing', tone: 'grey' },
  { id: 'lamp', on: 'socket', shape: 'oval', x: 0, size: [2.9, 2.9], tone: 'white' },
  { id: 'glow', in: 'lamp', shape: 'oval', at: [0, L0], size: [2.5, 2.5], tone: 'straw' },
  { id: 'thread', in: ['glow', 'lamp'], shape: 'pipe', points: [[-0.45, L0 - 1.1], [-0.6, L0 + 0.1], [-0.3, L0 + 0.5], [-0.1, L0], [0.1, L0 + 0.5], [0.3, L0], [0.6, L0 + 0.4], [0.45, L0 - 1.1]], wide: 0.16, tone: 'red' },
  ...rays,
  ...slot.map((at, i) => oval(`e${i}`, all, at, E, 'blue', '−')),
  { ...oval('e', 'zinc', [Z, EY], E, 'blue'), name: 'Electron', about: 'Every metal holds some that can move. The wire is full of them from the start.' },
  oval('eC', 'copper', [C, EY], E, 'blue'),
  spare('eP'), spare('eQ'), spare('eR', 'zinc'),
  // ---- ions
  { ...oval('zn', 'waterL', [-7.2, 1.35], I, 'grey'), name: 'Zinc ion', about: 'A zinc atom that has left two electrons behind.' },
  oval('zn2', 'waterL', [-5.05, 5.0], I, 'grey', '2+'),
  ...[4.6, 3.2, 3.9, 4.8, 3].map((y, i) => oval(`zn${i + 3}`, 'waterL', [Z, y], I, 'grey', '2+', { hide: true })),
  { ...oval('cu', 'waterR', [5.0, 1.4], I, 'red'), name: 'Copper ion', about: 'A copper atom that lacks two electrons.' },
  ...[[6.95, 2.3], [5.0, 3.25], [6.9, 4.3], [5.05, 5.1]].map((at, i) => oval(`cu${i + 2}`, 'waterR', at, i === 1 ? 1.48 : I, 'red', '2+')), // the one that will settle: then it goes no longer by the name of the ions
  { ...oval('so', 'jelly', [SH - LEG, 4.95], B, 'straw', '2−'), small: 'Sulfate ion', about: 'It goes to the zinc side, where there is too much plus.' },
  oval('so2', 'jelly', [SH - 0.85, BY], B, 'straw', '2−'),
  { ...oval('na', 'jelly', [SH + LEG, 4.95], B, 'violet', '+'), small: 'Sodium ion', about: 'It goes to the copper side, where there is too much minus.' },
  oval('na2', 'jelly', [SH + LEG, 6.75], B, 'violet', '+'),
  oval('na3', 'jelly', [SH + 0.85, BY], B, 'violet', '+'),
  oval('na4', 'jelly', [SH - LEG, 6.75], B, 'violet', '+'),
  { id: 'way1', shape: 'arrow', points: [on2(7.2, -1), on2(3.4, -1)], hide: true },
  { id: 'way2', shape: 'arrow', points: [on2(3.4, 1), on2(7.2, 1)], hide: true },
];
const s1 = go(['eP.1', 'eP.2'], [C, 9.6]), s3 = go(['eR.1', 'eR.2'], [C, 9.6]), s6 = go(['eQ.1', 'eQ.2'], [C, 9.6]);
const lift = (up) => ({ bridge: { points: bridge(up) }, bore: { points: bridge(up) }, jelly: { points: bridge(up) } });
const out = { so: { at: [SH - LEG, 1.7] }, na: { at: [SH + LEG, 1.25] }, na2: { at: [SH + LEG, 2.7] } };
const stages = [
  { do: 'Let the lamp burn for some hours', then: 'The zinc gets thinner, the copper gets thicker', lit: ['zinc', 'copper'], show: ['eP', 'zn3', 'zn4'], hide: [...s1.out, 'cu2', 'cu4'],
    change: { zinc: { points: strip(Z, 0.95, 0.12) }, copper: { points: strip(C, 2.1, 0.07) }, ...s1.change, zn3: { at: [-5.0, 1.45] }, zn4: { at: [-7.15, 5.05] }, cu2: { at: [8.9, 2.9] }, cu4: { at: [8.9, 4.5] } } },
  { do: 'Look at one zinc atom', then: 'It goes into the water and leaves two electrons behind', say: 'Zinc holds its electrons only loosely. Without two of them the atom has too much plus: books call it a zinc ion.', show: ['zn5', 'eR'], lit: ['zn5', 'eR'],
    change: { zn5: { at: [-6.15, 3.2] }, 'eR.1': { at: [Z, 9.15] }, 'eR.2': { at: [Z, 10.35] } } },
  { do: 'Follow the two electrons', then: 'Two more reach the copper, and a copper ion takes them', say: 'The wire is full, so what goes in at one end pushes out at the other. With two electrons the ion is a copper atom again and settles on the strip.', show: ['way1', 'way2'], hide: s3.out, lit: ['eR', 'cu3'],
    change: { ...s3.change, cu3: { at: [7.45, 3.4], print: 'Cu' } } },
  { do: 'Look into the salt bridge', then: 'Yellow sulfate goes to the zinc, violet sodium to the copper', say: 'Each new zinc ion brings plus into its glass. Each copper ion that settles leaves minus behind. Ions from the bridge even this out.', hide: ['way1', 'way2'], lit: ['so', 'na', 'na2'], change: out },
  { do: 'Lift the bridge out', then: 'The lamp goes dark at once', say: 'Now nothing evens it out. The glass with the zinc has too much plus, and plus holds the electrons back. So a battery needs a way for ions, too.', hide: ['ray'], lit: ['bridge'], change: { ...lift(UP), ...out, glow: { tone: 'white' } } },
  { do: 'Put it back and let the lamp burn on', then: 'The blue fades, and in the end the lamp stays dark', say: 'Electrons go on only while copper ions wait for them. Now hardly any are left, and nothing pulls. Books say: the cell is at equilibrium.', show: ['eQ', 'zn6', 'zn7'], hide: [...s6.out, 'cu', 'cu3', 'cu5'], lit: ['waterR', 'zinc', 'copper'],
    change: { ...lift(0), ...out, ...s6.change, zinc: { points: strip(Z, 0.4, 0.1) }, copper: { points: strip(C, 2.45, 0.08) }, waterR: { tone: 'sky' }, zn5: { at: [-6.32, 3.2] }, zn6: { at: [-7.92, 3.2] }, zn7: { at: [-4.75, 3.2] }, cu: { at: [8.7, 2.9] }, cu5: { at: [8.7, 4.7] }, cu3: { at: [8.7, 3.4] } } },
];
writeFileSync(process.argv[2], JSON.stringify({
  v: 1, id: 'battery', caption: 'A simple battery (a galvanic cell), cut open: two metals, each in its own glass.',
  simplified: 'Ions and electrons are drawn far too large, and only a few of them. One real cell like this is too weak for a lamp.',
  guess: { q: 'The lamp burns for some hours. What has happened to the two metal strips by then?', options: ['{zinc} is thinner, {copper} is thicker', '{zinc} is thicker, {copper} is thinner', 'Both are thinner', 'Neither has changed: only charge moves'], answer: 0, because: 'Zinc atoms go into the water as ions and leave electrons behind. At {copper}, ions from the water take up electrons and settle as metal.', after: 1 },
  parts, stages,
}, null, 1));
