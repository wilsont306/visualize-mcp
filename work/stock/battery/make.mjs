// node make.mjs picture.json : writes the picture. Lengths in centimetres or so; the wire's length sets the electrons' places.
import { writeFileSync } from 'node:fs';
const r = (v) => Math.round(v * 1000) / 1000;
const LVL = 6.2, RIM = 7.9, X = 6.95, TOP = 11.3, FOOT = 2.7; // the water, the glass's rim, the strips' middle, top and foot
const LEG = 2.05, MOUTH = 4.9, BY = 9.45, UP = 2.35, WIDE = 2.3, BORE = 1.86, PLUG = 0.36; // the bridge, and how far it is lifted: a whole unit of air under its feet, and some over its top
const E = 1.5, I = 1.84, B = 1.66; // electrons, ions in the water, ions in the bridge

// A strip: its dry end 1.7 wide round `cx`, the wet part `w` wide round `wet`, with a worn or a knobbly edge.
const strip = (cx, w, rough = 0, wet = cx) => {
  const n = 7, ys = Array.from({ length: n }, (_, i) => LVL - 0.55 - (i * (LVL - 0.95 - FOOT)) / (n - 1));
  const P = [0.6, -0.9, 0.5, -1, 0.9, -0.6, 0.7], Q = [-0.7, 0.8, -1, 0.6, -0.5, 1, -0.8], half = w / 2, dry = 0.85;
  const right = ys.map((y, i) => [wet + half + rough * P[i], y]), left = ys.map((y, i) => [wet - half - rough * Q[i], y]).reverse();
  return [[cx + dry, TOP], [cx + dry, LVL + 0.1], ...right, [wet + half * 0.8, FOOT], [wet - half * 0.8, FOOT], ...left, [cx - dry, LVL + 0.1], [cx - dry, TOP]].map((p) => p.map(r));
};

// The bridge: two legs and half a circle. at(k): a place in it, so far along from its top, to the left with a minus.
const mid = BY - LEG;
const bridge = (up = 0) => [[-LEG, MOUTH], ...Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (1 - i / 24); return [LEG * Math.cos(a), mid + LEG * Math.sin(a)]; }), [LEG, MOUTH]].map(([x, y]) => [r(x), r(y + up)]);
const at = (k) => { const a = Math.min(Math.abs(k) / LEG, Math.PI / 2), down = Math.max(0, Math.abs(k) - (LEG * Math.PI) / 2); return [r(Math.sign(k) * LEG * Math.sin(a)), r(mid + LEG * Math.cos(a) - down)]; };

// The way of the electrons: up the zinc, over one gentle arch through the lamp, down the copper. Eleven, evenly along it: two in
// each strip and seven on the wire. The third stands where the wire leaves the strip.
const BEND = 11.95, APEX = 14.5, rise = APEX - BEND, R = (X * X + rise * rise) / (2 * rise), end = Math.asin(X / R), S = (2 * end * R) / 6;
const arch = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [r(R * Math.sin(a)), r(APEX - R + R * Math.cos(a))]; });
const way = [[-X, r(BEND - 2.5 * S)], ...arch(-end, end, 32), [X, r(BEND - 2.5 * S)]];
const hub = 0.8 / R;
const over = (from, to) => arch(from, to, 4).map(([x, y]) => [x, r(y + 1.45)]);
const N = 11, go = (slots) => ({ e: { go: r((0.5 + slots) / N) } });

const oval = (id, home, spot, d, tone, print, more) => ({ id, in: home, shape: 'oval', at: spot, size: [d, d], tone, print, ...more });
const L0 = APEX + 2.25; // the lamp's middle
// Lit, the rays stand round the lamp. When it goes out they draw back to it and are gone; when it comes on they grow again.
const RAYS = [90, 142, 38, 180, 0], ray = (deg, to) => [1.85, to].map((d) => [r(d * Math.cos((deg * Math.PI) / 180)), r(L0 + 0.1 + d * Math.sin((deg * Math.PI) / 180))]);
const beam = (to) => Object.fromEntries(RAYS.map((deg, i) => [`ray${i || ''}`, { points: ray(deg, to) }]));
const rays = RAYS.map((deg, i) => ({ id: `ray${i || ''}`, ...(i && { with: 'ray' }), shape: 'pipe', points: ray(deg, 2.6), wide: 0.24, tone: 'straw' }));
// The filament: a thin coil, seen from its side, between two posts.
const coil = [[-0.72, 0.02], ...Array.from({ length: 9 }, (_, i) => [-0.54 + 0.135 * i, i % 2 ? 0.1 : 0.6]), [0.72, 0.02]].map(([x, y]) => [r(x), r(L0 + y)]);
const post = (k) => [[0.3 * k, -1.15], [0.36 * k, -0.6], [0.72 * k, 0.02]].map(([x, y]) => [r(x), r(L0 + y)]);
const lit = { glow: { tone: 'straw' }, thread: { tone: 'red' }, ...beam(2.6) }, dark = { glow: { tone: 'grey' }, thread: { tone: 'grey' }, ...beam(1.95) };
const G = 4.45, W = 8.2;
// Places for ions, a little apart, so that they seem to swim. Not on the glass's middle line: there the tool makes a ball round with
// the glass, flat and too wide. Left: 0 under the strip (last: the line of "Zinc sulfate" goes there), 1 to its right, 2 and 3 beside the strip, 4 beside the bridge, 5 under it.
const ZN = [[-7.2, 1.45], [-5.15, 1.4], [-5.15, 3.4], [-3.25, 3.5], [-4.13, 5.24], [-3.15, 1.5]];
const CU = [[5.15, 1.4], [4.82, 3.36], [4.13, 5.24], [7.25, 1.45]], STUCK = [4.95, 4.6];
const parts = [
  { id: 'board', shape: 'box', at: [0, -0.4], size: [18, 0.8], deep: 9.4, tone: 'straw' },
  ...[['L', -1], ['R', 1]].flatMap(([s, k]) => [
    { id: `glass${s}`, shape: 'box', at: [G * k, RIM / 2], size: [W, RIM], corner: 0.3, round: 'standing', tone: 'white' },
    { id: `room${s}`, empty: true, in: `glass${s}`, shape: 'box', at: [G * k, 4.45], size: [W - 0.64, 8] },
    k < 0
      ? { id: 'waterL', name: 'Zinc sulfate', about: 'A salt in water, clear. While the lamp burns, more zinc ions come in.', in: 'roomL', shape: 'fill', level: r((LVL - 0.45) / 8), tone: 'sky' }
      : { id: 'waterR', name: 'Copper sulfate', about: 'A salt in water. Copper ions make it blue: the paler, the fewer are left.', in: 'roomR', shape: 'fill', level: r((LVL - 0.45) / 8), tone: 'blue' },
  ]),
  { id: 'zinc', name: 'Zinc', about: 'The minus side. It gives electrons away. Books call it the anode.', in: 'waterL', shape: 'path', points: strip(-X, 1.7), deep: 2.6, tone: 'grey' },
  { id: 'copper', name: 'Copper', about: 'The plus side. It takes electrons in. Books call it the cathode.', in: 'waterR', shape: 'path', points: strip(X, 1.7), deep: 2.6, tone: 'red' },
  { id: 'bridge', name: 'Salt bridge', about: 'A bent tube of salty jelly. Ions get through, but the two waters don’t mix.', in: ['waterL', 'waterR'], shape: 'pipe', points: bridge(), wide: WIDE, tone: 'white' },
  { id: 'bore', empty: true, in: 'bridge', shape: 'pipe', points: bridge(), wide: BORE },
  { id: 'jelly', in: 'bore', shape: 'pipe', points: bridge(), wide: BORE, tone: 'cream' },
  { id: 'plugL', small: 'Plug', about: 'Cotton wool. It holds the jelly in and lets ions through.', in: 'jelly', shape: 'box', at: [-LEG, MOUTH + PLUG / 2], size: [BORE, PLUG], tone: 'white' },
  { id: 'plugR', in: 'jelly', shape: 'box', at: [LEG, MOUTH + PLUG / 2], size: [BORE, PLUG], tone: 'white' },
  { id: 'wireL', small: 'Wire', about: 'Copper inside, plastic outside. Electrons can run through it, ions can’t.', shape: 'pipe', points: [[-X, 11], ...arch(-end, -hub, 14)], wide: 0.55, tone: 'green' },
  { id: 'wireR', shape: 'pipe', points: [[X, 11], ...arch(end, hub, 14)], wide: 0.55, tone: 'green' },
  { id: 'clipL', in: ['zinc', 'wireL'], shape: 'box', at: [-X, 10.68], size: [1.5, 1], tone: 'white', print: '−' },
  { id: 'clipR', in: ['copper', 'wireR'], shape: 'box', at: [X, 10.68], size: [1.5, 1], tone: 'white', print: '+' },
  { id: 'socket', shape: 'box', at: [0, APEX], size: [2.1, 1.7], round: 'standing', tone: 'grey' },
  { id: 'lamp', on: 'socket', shape: 'oval', x: 0, size: [3, 3], tone: 'white' },
  { id: 'glow', name: 'Lamp', about: 'It glows while electrons run through it.', in: 'lamp', shape: 'oval', at: [0, L0], size: [2.6, 2.6], tone: 'straw' },
  { id: 'thread', in: ['glow', 'lamp'], shape: 'pipe', points: coil, wide: 0.12, tone: 'red' },
  { id: 'postL', in: ['glow', 'lamp'], shape: 'pipe', points: post(-1), wide: 0.13, tone: 'grey' },
  { id: 'postR', in: ['glow', 'lamp'], shape: 'pipe', points: post(1), wide: 0.13, tone: 'grey' },
  ...rays,
  { id: 'way', shape: 'line', points: way, hide: true },
  { id: 'e', name: 'Electron', about: 'It carries minus. Every metal has some that can move, the wire too.', in: ['zinc', 'copper', 'wireL', 'wireR', 'clipL', 'clipR', 'socket'], shape: 'oval', size: [E, E], along: 'way', row: { n: N }, tone: 'blue', print: '−' },
  // ---- ions
  { ...oval('zn', 'waterL', ZN[5], I, 'grey', '2+'), small: 'Zinc ion', about: 'A zinc atom that has left two electrons behind, so it has too much plus.' },
  oval('zn2', 'waterL', ZN[4], I, 'grey', '2+'),
  ...[3, 3.4, 4.6, 2.8].map((y, i) => oval(`zn${i + 3}`, 'waterL', [-X, y], I, 'grey', '2+', { hide: true })),
  { ...oval('cu', 'waterR', CU[0], I, 'red', '2+'), small: 'Copper ion', about: 'A copper atom that lacks two electrons, so it has too much plus.' },
  ...[1, 2, 3].map((i) => oval(`cu${i + 1}`, 'waterR', CU[i], I, 'red', '2+')),
  { ...oval('atom', 'waterR', STUCK, r(I * 0.98), 'red', 'Cu', { hide: true }), small: 'Copper atom', about: 'It has taken two electrons. Now it is metal and sticks to the strip.' },
  { ...oval('so', 'jelly', at(-4.46), B, 'straw', '2−'), small: 'Sulfate ion', about: 'It carries minus. It goes to the zinc side, where there is too much plus.' },
  { ...oval('na', 'jelly', at(4.46), B, 'violet', '+'), small: 'Sodium ion', about: 'It carries plus. It goes to the copper side, where plus is missing.' },
  oval('na2', 'jelly', at(2.72), B, 'violet', '+'),
  oval('na3', 'jelly', at(-2.72), B, 'violet', '+'),
  oval('so2', 'jelly', at(-0.93), B, 'straw', '2−'),
  oval('na4', 'jelly', at(0.93), B, 'violet', '+'),
  { id: 'way1', shape: 'arrow', points: over(-0.74 * end, -0.3 * end), hide: true },
  { id: 'way2', shape: 'arrow', points: over(0.3 * end, 0.74 * end), hide: true },
];
const lift = (up) => Object.fromEntries(['bridge', 'bore', 'jelly'].map((id) => [id, { points: bridge(up) }]));
const stages = [
  { do: 'Let the lamp burn for a day', then: 'The zinc gets thinner, the copper gets thicker', lit: ['zinc', 'copper'], show: ['zn3', 'way1', 'way2'], hide: ['cu2'],
    change: { zinc: { points: strip(-X, 1.05, 0.13) }, copper: { points: strip(X, 2.2, 0.08, 6.88) }, ...go(N), zn3: { at: ZN[1] }, cu2: { at: [6.7, 3.4] } } },
  { do: 'Look at one zinc atom', then: 'It goes into the water and leaves two electrons behind', say: 'Electrons are tiny and carry minus. Zinc lets go of them more easily than copper does. Without two of them the atom has too much plus. Books call it a zinc ion.', show: ['zn4'], lit: ['zn4', 'e.1', 'e.2'],
    change: { zn4: { at: ZN[2] } } },
  { do: 'Follow the two electrons', then: 'They enter the wire. At the copper strip a 2+ ion takes two', say: 'The wire is like a full garden hose: push some in here, and some come out there. With two electrons the copper ion is a copper atom again. It sticks to the strip. The next zinc atoms send more.', first: ['e', 'cu3'], hide: ['cu3'], show: ['atom'], lit: ['e.1', 'e.2', 'atom'],
    change: { ...go(N + 2), cu3: { at: STUCK } } },
  { do: 'Lift the bridge out', then: 'The lamp goes dark at once', say: 'The left water has got plus, the right one has lost plus. That holds the electrons back. Only the bridge can even it out, and now it is out.', first: ['bridge', 'bore', 'jelly', 'way1', 'way2'], hide: ['ray', 'way1', 'way2'], lit: ['bridge'],
    change: { ...lift(UP), ...dark } },
  { do: 'Put it back and look inside', then: 'Sulfate (2−) goes to the zinc, sodium (+) to the copper', say: 'Minus goes left, plus goes right. Both waters are even again, and the lamp burns. In a battery from the shop a thin layer between its two sides lets ions through.', first: ['bridge', 'bore', 'jelly'], show: ['ray', 'way1', 'way2'], lit: ['so', 'na', 'na2'],
    change: { ...lift(0), so: { at: [-1.62, 2.6] }, na: { at: [2.45, 1.45] }, na2: { at: [1.7, 3.3] }, ...lit } },
  // The new zinc ion pushes the one before it on, so that none runs through another. Two of zinc come, two of copper go, four electrons run.
  { do: 'Let it burn on', then: 'The blue fades, and in the end the lamp goes dark', say: 'The blue came from copper ions. Now hardly any are left to take electrons, so nothing pulls on them. The battery is flat. Books say: the cell is at equilibrium.',
    first: ['e', 'waterR', 'zinc', 'copper', 'zn4', 'zn5', 'zn6', 'cu', 'cu4', 'atom', 'way1', 'way2'], show: ['zn5', 'zn6'], hide: ['cu', 'cu4', 'ray', 'way1', 'way2'], lit: ['waterR', 'zinc', 'copper'],
    change: { ...go(N + 6), zinc: { points: strip(-X, 0.5, 0.1) }, copper: { points: strip(X, 2.5, 0.09, 6.75) }, waterR: { tone: 'sky' }, zn4: { at: ZN[3] }, zn5: { at: ZN[2] }, zn6: { at: ZN[0] }, cu: { at: [6.3, 3.5] }, cu4: { at: [7.1, 5.25] }, atom: { at: [4.7, 4.6] }, ...dark } },
];
const picture = {
  v: 1, id: 'battery', caption: 'A simple battery, cut open: zinc on the left, copper on the right. Books call it a galvanic cell.',
  simplified: 'Ions and electrons are far too large; one stands for many. The sulfate in the water from the start is left out. One real cell like this is too weak for a lamp.',
  guess: { q: 'The lamp burns for a day. What has happened to the two metal strips, {zinc} and {copper}, by then?', options: ['{zinc} is thinner, {copper} is thicker', '{zinc} is thicker, {copper} is thinner', 'Both are thinner', 'Neither has changed: only charge moves'], answer: 0, because: 'Bit by bit {zinc} goes into the water and leaves electrons behind. They run through the wire to {copper}. There copper from the water takes them and becomes metal.', after: 1 },
  parts, stages,
};
const row = (list) => list.map((x) => `    ${JSON.stringify(x)}`).join(',\n');
writeFileSync(process.argv[2], `{\n${Object.entries(picture).map(([k, v]) => `  "${k}": ${k === 'parts' || k === 'stages' ? `[\n${row(v)}\n  ]` : JSON.stringify(v)}`).join(',\n')}\n}\n`);
