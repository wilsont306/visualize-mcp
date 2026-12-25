// node make.mjs picture.json : writes the picture. Lengths in centimetres or so; the wire's length sets the electrons' places.
import { writeFileSync } from 'node:fs';
const r = (v) => Math.round(v * 1000) / 1000;
const LVL = 6.2, RIM = 7.9, X = 6.95, TOP = 11.3, FOOT = 2.7; // the water, the glass's rim, the strips' middle, top and foot
const LEG = 2.05, MOUTH = 4.1, BY = 9.6, UP = 2.35, WIDE = 2.3, BORE = 1.86; // the bridge, and how far it is lifted
const E = 1.5, I = 1.84, B = 1.72; // electrons, ions in the water, ions in the bridge

// A strip: its dry end 1.7 wide, the wet part `w`, with a worn or a knobbly edge.
const strip = (cx, w, rough = 0) => {
  const n = 7, ys = Array.from({ length: n }, (_, i) => LVL - 0.55 - (i * (LVL - 0.95 - FOOT)) / (n - 1));
  const P = [0.6, -0.9, 0.5, -1, 0.9, -0.6, 0.7], Q = [-0.7, 0.8, -1, 0.6, -0.5, 1, -0.8], half = w / 2, dry = 0.85;
  const right = ys.map((y, i) => [cx + half + rough * P[i], y]), left = ys.map((y, i) => [cx - half - rough * Q[i], y]).reverse();
  return [[cx + dry, TOP], [cx + dry, LVL + 0.1], ...right, [cx + half * 0.8, FOOT], [cx - half * 0.8, FOOT], ...left, [cx - dry, LVL + 0.1], [cx - dry, TOP]].map((p) => p.map(r));
};

// The bridge: two legs and half a circle. at(k): a place in it, so far along from its top, to the left with a minus.
const mid = BY - LEG;
const bridge = (up = 0) => [[-LEG, MOUTH], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [LEG * Math.cos(a), mid + LEG * Math.sin(a)]; }), [LEG, MOUTH]].map(([x, y]) => [r(x), r(y + up)]);
const at = (k) => { const a = Math.min(Math.abs(k) / LEG, Math.PI / 2), down = Math.max(0, Math.abs(k) - (LEG * Math.PI) / 2); return [r(Math.sign(k) * LEG * Math.sin(a)), r(mid + LEG * Math.cos(a) - down)]; };

// The way of the electrons: up the zinc, over one gentle arch through the lamp, down the copper. Eleven, evenly along it: two in
// each strip and seven on the wire. The third stands where the wire leaves the strip.
const BEND = 11.95, APEX = 14.2, rise = APEX - BEND, R = (X * X + rise * rise) / (2 * rise), end = Math.asin(X / R), S = (2 * end * R) / 6;
const arch = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [r(R * Math.sin(a)), r(APEX - R + R * Math.cos(a))]; });
const way = [[-X, r(BEND - 2.5 * S)], ...arch(-end, end, 32), [X, r(BEND - 2.5 * S)]];
const hub = 0.8 / R;
const over = (from, to) => arch(from, to, 4).map(([x, y]) => [x, r(y + 1.45)]);
const N = 11, go = (slots) => ({ e: { go: r((0.5 + slots) / N) } });

const oval = (id, home, spot, d, tone, print, more) => ({ id, in: home, shape: 'oval', at: spot, size: [d, d], tone, print, ...more });
const L0 = 16.45; // the lamp's middle
const rays = [90, 142, 38, 180, 0].map((deg, i) => ({ id: `ray${i || ''}`, ...(i && { with: 'ray' }), shape: 'pipe', points: [1.85, 2.6].map((d) => [r(d * Math.cos((deg * Math.PI) / 180)), r(L0 + 0.1 + d * Math.sin((deg * Math.PI) / 180))]), wide: 0.24, tone: 'straw' }));
const G = 4.45, W = 8.2;
// Places for ions: three beside the strip, one under it, one under the bridge. Not on the glass's middle line: there the tool makes a ball round with the glass, flat and too wide.
const spot = (k, i) => [[4.12 * k, 1.5], [4.12 * k, 3.36], [4.12 * k, 5.22], [6.8 * k, 1.5], [2.25 * k, 1.5]][i];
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
  { id: 'plugL', small: 'Plug', about: 'Cotton wool. It holds the jelly in and lets ions through.', in: 'jelly', shape: 'box', at: [-LEG, MOUTH + 0.22], size: [BORE, 0.44], tone: 'white' },
  { id: 'plugR', in: 'jelly', shape: 'box', at: [LEG, MOUTH + 0.22], size: [BORE, 0.44], tone: 'white' },
  { id: 'wireL', small: 'Wire', about: 'Copper inside, plastic outside. Electrons can run through it, ions can’t.', shape: 'pipe', points: [[-X, 11], ...arch(-end, -hub, 14)], wide: 0.55, tone: 'green' },
  { id: 'wireR', shape: 'pipe', points: [[X, 11], ...arch(end, hub, 14)], wide: 0.55, tone: 'green' },
  { id: 'clipL', in: ['zinc', 'wireL'], shape: 'box', at: [-X, 10.68], size: [1.5, 1], tone: 'white', print: '−' },
  { id: 'clipR', in: ['copper', 'wireR'], shape: 'box', at: [X, 10.68], size: [1.5, 1], tone: 'white', print: '+' },
  { id: 'socket', shape: 'box', at: [0, 14.2], size: [2.1, 1.7], round: 'standing', tone: 'grey' },
  { id: 'lamp', on: 'socket', shape: 'oval', x: 0, size: [3, 3], tone: 'white' },
  { id: 'glow', name: 'Lamp', about: 'It glows while electrons run through it.', in: 'lamp', shape: 'oval', at: [0, L0], size: [2.6, 2.6], tone: 'straw' },
  { id: 'thread', in: ['glow', 'lamp'], shape: 'pipe', points: [[-0.45, -1.1], [-0.6, 0.1], [-0.3, 0.5], [-0.1, 0], [0.1, 0.5], [0.3, 0], [0.6, 0.4], [0.45, -1.1]].map(([x, y]) => [x, r(L0 + y)]), wide: 0.18, tone: 'red' },
  ...rays,
  { id: 'way', shape: 'line', points: way, hide: true },
  { id: 'e', name: 'Electron', about: 'It carries minus. Every metal has some that can move, the wire too.', in: ['zinc', 'copper', 'wireL', 'wireR', 'clipL', 'clipR', 'socket'], shape: 'oval', size: [E, E], along: 'way', row: { n: N }, tone: 'blue', print: '−' },
  // ---- ions
  { ...oval('zn', 'waterL', spot(-1, 0), I, 'grey', '2+'), small: 'Zinc ion', about: 'A zinc atom that has left two electrons behind, so it has too much plus.' },
  oval('zn2', 'waterL', spot(-1, 2), I, 'grey', '2+'),
  ...[3, 4.6, 3.6].map((y, i) => oval(`zn${i + 3}`, 'waterL', [-X, y], I, 'grey', '2+', { hide: true })),
  { ...oval('cu', 'waterR', spot(1, 0), I, 'red', '2+'), small: 'Copper ion', about: 'A copper atom that lacks two electrons, so it has too much plus.' },
  ...[1, 2, 3].map((i) => oval(`cu${i + 1}`, 'waterR', spot(1, i), I, 'red', '2+')),
  { ...oval('atom', 'waterR', [5.0, 4.6], I * 0.98, 'red', 'Cu', { hide: true }), small: 'Copper atom', about: 'It has taken two electrons. Now it is metal and sticks to the strip.' },
  { ...oval('so', 'jelly', at(-4.8), B, 'straw', '2−'), small: 'Sulfate ion', about: 'It carries minus. It goes to the zinc side, where there is too much plus.' },
  { ...oval('na', 'jelly', at(4.8), B, 'violet', '+'), small: 'Sodium ion', about: 'It carries plus. It goes to the copper side, where plus is missing.' },
  oval('na2', 'jelly', at(2.9), B, 'violet', '+'),
  oval('na3', 'jelly', at(-2.9), B, 'violet', '+'),
  oval('so2', 'jelly', at(-0.98), B, 'straw', '2−'),
  oval('na4', 'jelly', at(0.98), B, 'violet', '+'),
  { id: 'way1', shape: 'arrow', points: over(-0.74 * end, -0.3 * end), hide: true },
  { id: 'way2', shape: 'arrow', points: over(0.3 * end, 0.74 * end), hide: true },
];
const lift = (up) => Object.fromEntries(['bridge', 'bore', 'jelly'].map((id) => [id, { points: bridge(up) }]));
const out = { so: { at: [-2.2, 2.75] }, na: { at: [2.2, 1.4] }, na2: { at: [2.2, 3.15] } };
const stages = [
  { do: 'Let the lamp burn for a day', then: 'The zinc gets thinner, the copper gets thicker', lit: ['zinc', 'copper'], show: ['zn3', 'way1', 'way2'], hide: ['cu2'],
    change: { zinc: { points: strip(-X, 1.05, 0.13) }, copper: { points: strip(X, 2.2, 0.08) }, ...go(N), zn3: { at: spot(-1, 3) }, cu2: { at: [6.6, 3.8] } } },
  { do: 'Look at one zinc atom', then: 'It goes into the water and leaves two electrons behind', say: 'Electrons are tiny and carry minus. Zinc lets go of them more easily than copper does. Without two of them the atom has too much plus. Books call it a zinc ion.', show: ['zn4'], lit: ['zn4', 'e.1', 'e.2'],
    change: { zn4: { at: spot(-1, 1) } } },
  { do: 'Follow the two electrons', then: 'They go into the wire. At its end a red copper ion takes two', say: 'The wire is like a full garden hose: push some in here, and some come out there. With two electrons the copper ion is a copper atom again and sticks to the strip.', hide: ['cu3'], show: ['atom'], lit: ['e.1', 'e.2', 'atom'],
    change: { ...go(N + 2), cu3: { at: [5.0, 4.6] } } },
  { do: 'Look into the salt bridge', then: 'Yellow sulfate goes to the zinc, violet sodium to the copper', say: 'The left glass has got plus, the right glass has lost plus. That would soon hold the electrons back. So minus goes left, plus goes right, and it is even again.', lit: ['so', 'na', 'na2'], change: out },
  { do: 'Lift the bridge out', then: 'The lamp goes dark at once', say: 'Now nothing evens it out, and the electrons stop. A battery needs a way for ions, too. In one from the shop that is a thin layer between its two sides.', hide: ['ray', 'way1', 'way2'], lit: ['bridge'], change: { ...lift(UP), ...out, glow: { tone: 'white' } } },
  { do: 'Put it back and wait', then: 'The lamp burns on till the blue has faded, then stays dark', say: 'The blue came from copper ions. Now hardly any are left to take electrons, so nothing pulls on them. The battery is flat. Books say: the cell is at equilibrium.', show: ['zn5'], hide: ['cu', 'cu4', 'atom'], lit: ['waterR', 'zinc', 'copper'],
    change: { ...lift(0), ...out, ...go(2 * N + 2), zinc: { points: strip(-X, 0.5, 0.1) }, copper: { points: strip(X, 2.5, 0.09) }, waterR: { tone: 'sky' }, zn5: { at: spot(-1, 4) }, cu: { at: [6.6, 3.6] }, cu4: { at: [6.9, 3.6] }, atom: { at: [6.6, 4.6] }, so: { at: [-2.2, 3.22] } } },
];
const picture = {
  v: 1, id: 'battery', caption: 'A simple battery, cut open: zinc on the left, copper on the right. Books call it a galvanic cell.',
  simplified: 'Ions and electrons are drawn far too large and far too few, and the sulfate in the water not at all. One real cell like this is too weak for a lamp.',
  guess: { q: 'The lamp burns for a day. What has happened to the two metal strips, {zinc} and {copper}, by then?', options: ['{zinc} is thinner, {copper} is thicker', '{zinc} is thicker, {copper} is thinner', 'Both are thinner', 'Neither has changed: only charge moves'], answer: 0, because: 'Bit by bit {zinc} goes into the water and leaves electrons behind. They run through the wire to {copper}. There copper from the water takes them and becomes metal.', after: 1 },
  parts, stages,
};
const row = (list) => list.map((x) => `    ${JSON.stringify(x)}`).join(',\n');
writeFileSync(process.argv[2], `{\n${Object.entries(picture).map(([k, v]) => `  "${k}": ${k === 'parts' || k === 'stages' ? `[\n${row(v)}\n  ]` : JSON.stringify(v)}`).join(',\n')}\n}\n`);
